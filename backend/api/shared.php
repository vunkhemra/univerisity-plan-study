<?php
declare(strict_types=1);

/**
 * Helpers shared by API modules: small query wrappers, ownership checks and
 * attachment helpers. All SQL uses bound parameters.
 */

/**
 * pdo_pgsql returns FLOAT4/FLOAT8/NUMERIC columns as strings (e.g. "30000").
 * Convert them back to PHP floats so the JSON API exposes real numbers and
 * strict comparisons in JavaScript behave as expected.
 */
function normalize_pg_row(PDOStatement $stmt, array $row): array
{
    for ($i = 0, $n = $stmt->columnCount(); $i < $n; $i++) {
        $meta = $stmt->getColumnMeta($i);
        if ($meta === false || !isset($meta['name'])) {
            continue;
        }
        $name = $meta['name'];
        if (in_array((string) ($meta['native_type'] ?? ''), ['float4', 'float8', 'numeric'], true)
            && isset($row[$name]) && is_string($row[$name]) && is_numeric($row[$name])) {
            $row[$name] = (float) $row[$name];
        }
    }
    return $row;
}

function fetch_all(string $sql, array $params = []): array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    return array_map(static fn (array $row): array => normalize_pg_row($stmt, $row), $rows);
}

function fetch_one(string $sql, array $params = []): ?array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();
    return $row === false ? null : normalize_pg_row($stmt, $row);
}

function run_sql(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

/**
 * PDO's PostgreSQL driver treats PHP `false` as an empty string, which fails
 * for boolean columns. Always pass booleans as 't' / 'f' strings and cast in SQL.
 */
function pg_bool(bool $value): string
{
    return $value ? 't' : 'f';
}

/** Fetch a row that belongs to the signed-in student or stop with 404. */
function owned_row(string $table, int $id, int $userId, string $label): array
{
    $row = fetch_one(
        "SELECT * FROM {$table} WHERE id = :id AND user_id = :user_id",
        ['id' => $id, 'user_id' => $userId]
    );
    if ($row === null) {
        fail("{$label} not found.", 404);
    }
    return $row;
}

function owns_row(string $table, int $id, int $userId): bool
{
    return fetch_one(
        "SELECT 1 FROM {$table} WHERE id = :id AND user_id = :user_id",
        ['id' => $id, 'user_id' => $userId]
    ) !== null;
}

function owns_semester(int $semesterId, int $userId): bool
{
    return fetch_one(
        'SELECT 1
           FROM semesters s
           JOIN academic_years y ON y.id = s.academic_year_id
          WHERE s.id = :id AND y.user_id = :user_id',
        ['id' => $semesterId, 'user_id' => $userId]
    ) !== null;
}

function owns_academic_year(int $yearId, int $userId): bool
{
    return owns_row('academic_years', $yearId, $userId);
}

/**
 * Escape LIKE wildcards so user search input is matched literally.
 */
function like_pattern(string $search): string
{
    return '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search) . '%';
}

/**
 * Attach the list of uploaded files to a single entity row.
 */
function with_attachments(array $row, string $entityType): array
{
    $row['attachments'] = fetch_all(
        'SELECT id, entity_type, entity_id, original_name, mime_type, size_bytes, created_at
           FROM attachments
          WHERE entity_type = :type AND entity_id = :id
          ORDER BY created_at ASC',
        ['type' => $entityType, 'id' => (int) $row['id']]
    );
    return $row;
}

function attachment_url(int $id, bool $inline = false): string
{
    return '/api/attachments/' . $id . '/download' . ($inline ? '?inline=1' : '');
}

/**
 * Maps attachment entity types to the table that holds the owning record.
 */
function attachment_entity_table(string $entityType): ?string
{
    return [
        'assignment'  => 'assignments',
        'transaction' => 'transactions',
        'project'     => 'projects',
        'group'       => 'groups',
        'note'        => 'notes',
    ][$entityType] ?? null;
}

/**
 * Attachment bytes live in PostgreSQL (attachment_blobs) rather than on the
 * container disk: a PaaS (Render) filesystem is wiped on every redeploy and
 * spin-down, which left rows pointing at files that no longer existed.
 * Rows uploaded before this table existed still fall back to backend/uploads.
 */
function attachment_blob_db(): PDO
{
    static $ready = false;
    if (!$ready) {
        try {
            db()->query('SELECT 1 FROM attachment_blobs LIMIT 1');
        } catch (PDOException $e) {
            if ((string) $e->getCode() !== '42P01') {
                throw $e;
            }
            db()->exec(
                'CREATE TABLE IF NOT EXISTS attachment_blobs (
                    attachment_id INTEGER PRIMARY KEY REFERENCES attachments(id) ON DELETE CASCADE,
                    data          BYTEA NOT NULL
                )'
            );
        }
        $ready = true;
    }
    return db();
}

function attachment_store_blob(int $attachmentId, string $data): void
{
    $stmt = attachment_blob_db()->prepare(
        'INSERT INTO attachment_blobs (attachment_id, data) VALUES (:id, :data)'
    );
    $stmt->bindValue(':id', $attachmentId, PDO::PARAM_INT);
    $stmt->bindValue(':data', $data, PDO::PARAM_LOB);
    $stmt->execute();
}

/** Returns the stored bytes, or false when the attachment has no blob row. */
function attachment_load_blob(int $attachmentId): string|false
{
    $stmt = attachment_blob_db()->prepare(
        'SELECT data FROM attachment_blobs WHERE attachment_id = :id'
    );
    $stmt->execute(['id' => $attachmentId]);
    $data = $stmt->fetchColumn();
    if ($data === false) {
        return false;
    }
    // pdo_pgsql streams BYTEA columns as a resource.
    if (is_resource($data)) {
        $data = stream_get_contents($data);
    }
    return is_string($data) ? $data : false;
}

/** Delete attachment rows (and their files) for an entity that is being removed. */
function delete_attachments_for(string $entityType, int $entityId, int $userId): void
{
    $files = fetch_all(
        'SELECT id, stored_name FROM attachments
          WHERE entity_type = :type AND entity_id = :id AND user_id = :user_id',
        ['type' => $entityType, 'id' => $entityId, 'user_id' => $userId]
    );
    if ($files === []) {
        return;
    }
    $uploadRoot = realpath((string) config('uploads.dir'));
    foreach ($files as $file) {
        if ($uploadRoot !== false) {
            $path = $uploadRoot . DIRECTORY_SEPARATOR . $userId . DIRECTORY_SEPARATOR . $entityType . DIRECTORY_SEPARATOR . $file['stored_name'];
            if (is_file($path)) {
                @unlink($path);
            }
        }
    }
    run_sql(
        'DELETE FROM attachments WHERE entity_type = :type AND entity_id = :id AND user_id = :user_id',
        ['type' => $entityType, 'id' => $entityId, 'user_id' => $userId]
    );
}

/**
 * Validates that an optional/required foreign-key id (subject, teacher,
 * semester, ...) exists and belongs to the signed-in student.
 */
function check_owned_reference(Input $input, array $data, string $key, string $table, int $userId, bool $required = false): void
{
    $value = $data[$key] ?? null;
    if ($value === null) {
        if ($required) {
            $input->addError($key, ucfirst(str_replace('_', ' ', $key)) . ' is required.');
        }
        return;
    }
    if (!owns_row($table, (int) $value, $userId)) {
        $input->addError($key, 'The selected ' . str_replace('_', ' ', $key) . ' was not found.');
    }
}

function check_owned_semester_reference(Input $input, array $data, string $key, int $userId, bool $required = false): void
{
    $value = $data[$key] ?? null;
    if ($value === null) {
        if ($required) {
            $input->addError($key, ucfirst(str_replace('_', ' ', $key)) . ' is required.');
        }
        return;
    }
    if (!owns_semester((int) $value, $userId)) {
        $input->addError($key, 'The selected semester was not found.');
    }
}

function validate_input_or_fail(Input $input, string $message = 'Please check the highlighted fields.'): array
{
    if ($input->fails()) {
        fail($message, 422, $input->errors());
    }
    return $input->validated();
}

/**
 * Reusable "timeline order" description for a semester select.
 */
function semester_label_sql(string $alias = 's'): string
{
    return "('Year ' || y.year_number || ' · Semester ' || {$alias}.semester_number)";
}