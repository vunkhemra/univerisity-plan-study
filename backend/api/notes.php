<?php
declare(strict_types=1);

/**
 * Personal notes
 *
 *   GET    /api/notes?search=&subject_id=
 *   POST   /api/notes
 *   GET    /api/notes/{id}
 *   PUT    /api/notes/{id}
 *   DELETE /api/notes/{id}
 */

function note_select(): string
{
    return 'SELECT n.id, n.subject_id, n.title, n.content, n.tags, n.pinned, n.created_at, n.updated_at,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color
              FROM notes n
              LEFT JOIN subjects sub ON sub.id = n.subject_id';
}

function validate_note_payload(Input $input, int $userId): array
{
    $input->string('title', 200, true, 2)
        ->int('subject_id')
        ->string('content', 20000)
        ->string('tags', 255)
        ->bool('pinned', false);
    $data = validate_input_or_fail($input);
    if ($data['subject_id'] !== null && !owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/notes', function (): void {
    $userId = require_auth();
    $sql = note_select() . ' WHERE n.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($search = query_str('search')) !== null) {
        $sql .= ' AND (n.title ILIKE :search OR n.content ILIKE :search OR n.tags ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND n.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    $sql .= ' ORDER BY n.pinned DESC, n.updated_at DESC';
    $rows = fetch_all($sql, $params);
    foreach ($rows as &$row) {
        $row['pinned'] = (bool) $row['pinned'];
        $row['attachment_count'] = (int) fetch_one(
            "SELECT COUNT(*)::int AS c FROM attachments WHERE entity_type = 'note' AND entity_id = :id AND user_id = :user_id",
            ['id' => (int) $row['id'], 'user_id' => $userId]
        )['c'];
    }
    unset($row);
    json_response($rows);
});

$router->post('/api/notes', function (): void {
    $userId = require_auth();
    $data = validate_note_payload(new Input(json_input()), $userId);

    $stmt = run_sql(
        'INSERT INTO notes (user_id, subject_id, title, content, tags, pinned)
         VALUES (:user_id, :subject_id, :title, :content, :tags, CAST(:pinned AS boolean)) RETURNING id',
        [
            'user_id'    => $userId,
            'subject_id' => $data['subject_id'],
            'title'      => $data['title'],
            'content'    => $data['content'],
            'tags'       => $data['tags'],
            'pinned'     => pg_bool($data['pinned']),
        ]
    );
    $id = (int) $stmt->fetchColumn();
    $row = fetch_one(note_select() . ' WHERE n.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'note'), 201);
});

$router->get('/api/notes/{id}', function (int $id): void {
    $userId = require_auth();
    $row = fetch_one(note_select() . ' WHERE n.id = :id AND n.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($row === null) {
        fail('Note not found.', 404);
    }
    json_response(with_attachments($row, 'note'));
});

$router->put('/api/notes/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('notes', $id, $userId, 'Note');

    $raw = json_input();
    foreach (['title', 'subject_id', 'content', 'tags', 'pinned'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $existing[$field];
        }
    }
    $data = validate_note_payload(new Input($raw), $userId);

    run_sql(
        'UPDATE notes
            SET subject_id = :subject_id, title = :title, content = :content, tags = :tags,
                pinned = CAST(:pinned AS boolean), updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id' => $data['subject_id'],
            'title'      => $data['title'],
            'content'    => $data['content'],
            'tags'       => $data['tags'],
            'pinned'     => pg_bool($data['pinned']),
            'id'         => $id,
            'user_id'    => $userId,
        ]
    );
    $row = fetch_one(note_select() . ' WHERE n.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'note'));
});

$router->delete('/api/notes/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('notes', $id, $userId, 'Note');
    delete_attachments_for('note', $id, $userId);
    run_sql('DELETE FROM notes WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Note deleted.']);
});