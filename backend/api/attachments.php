<?php
declare(strict_types=1);

/**
 * Secure file uploads / downloads.
 *
 *   GET    /api/attachments?entity_type=assignment&entity_id=1
 *   POST   /api/attachments                      (multipart/form-data: entity_type, entity_id, file)
 *   GET    /api/attachments/{id}/download        (?inline=1 for preview)
 *   DELETE /api/attachments/{id}
 *
 * Uploads are stored in PostgreSQL (attachment_blobs) and are only reachable
 * through the authenticated download endpoint above. Rows created before blob
 * storage still fall back to files under backend/uploads.
 */

const ATTACHMENT_ENTITIES = ['assignment', 'transaction', 'project', 'group', 'note'];

/**
 * Allowed extensions mapped to the MIME types we accept for them.
 */
function attachment_allowed_types(): array
{
    return [
        'pdf'  => ['application/pdf'],
        'png'  => ['image/png'],
        'jpg'  => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'gif'  => ['image/gif'],
        'webp' => ['image/webp'],
        'txt'  => ['text/plain'],
        'md'   => ['text/plain', 'text/markdown', 'text/x-markdown'],
        'csv'  => ['text/plain', 'text/csv', 'application/csv'],
        'doc'  => ['application/msword', 'application/CDFV2', 'application/x-ole-storage'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
        'xls'  => ['application/vnd.ms-excel', 'application/CDFV2', 'application/x-ole-storage'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
        'ppt'  => ['application/vnd.ms-powerpoint', 'application/CDFV2', 'application/x-ole-storage'],
        'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip'],
        'zip'  => ['application/zip', 'application/x-zip-compressed'],
    ];
}

function attachment_entity_owned(string $entityType, int $entityId, int $userId): bool
{
    $table = attachment_entity_table($entityType);
    if ($table === null) {
        return false;
    }
    return owns_row($table, $entityId, $userId);
}

function handle_upload(int $userId, string $entityType, int $entityId): array
{
    if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
        fail('No file was uploaded. Use the "file" form field.', 422, ['file' => 'Please choose a file to upload.']);
    }
    $file = $_FILES['file'];

    if ((int) $file['error'] !== UPLOAD_ERR_OK) {
        $message = match ((int) $file['error']) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'The file is larger than the server allows.',
            UPLOAD_ERR_PARTIAL => 'The file upload was interrupted. Please try again.',
            UPLOAD_ERR_NO_FILE => 'Please choose a file to upload.',
            default => 'The file could not be uploaded.',
        };
        fail($message, 422, ['file' => $message]);
    }

    $maxBytes = (int) config('uploads.max_mb', 10) * 1024 * 1024;
    $size = (int) $file['size'];
    if ($size <= 0) {
        fail('The uploaded file is empty.', 422, ['file' => 'The file is empty.']);
    }
    if ($size > $maxBytes) {
        $mb = (int) config('uploads.max_mb', 10);
        fail("The file exceeds the {$mb} MB upload limit.", 422, ['file' => "Maximum size is {$mb} MB."]);
    }

    $originalName = basename((string) $file['name']);
    $originalName = preg_replace('/[\x00-\x1F\x7F]/u', '', $originalName) ?? 'file';
    $originalName = mb_substr($originalName, 0, 200);
    $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    $allowed = attachment_allowed_types();
    if (!array_key_exists($extension, $allowed)) {
        fail('This file type is not allowed.', 422, ['file' => 'Allowed types: ' . implode(', ', array_keys($allowed)) . '.']);
    }

    if (!is_uploaded_file($file['tmp_name'])) {
        fail('Invalid upload.', 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detectedMime = (string) $finfo->file($file['tmp_name']);
    $mime = $detectedMime;

    $trustedZipBased = ['docx', 'xlsx', 'pptx', 'zip'];
    $matches = in_array($detectedMime, $allowed[$extension], true);
    // Office Open XML files and zip archives are all "zip containers"; accept
    // them when the detected MIME is zip/octet-stream so valid documents work.
    if (!$matches && in_array($extension, $trustedZipBased, true) && in_array($detectedMime, ['application/zip', 'application/octet-stream'], true)) {
        $matches = true;
        $mime = $allowed[$extension][0];
    }
    if (!$matches && in_array($detectedMime, ['application/octet-stream', 'text/plain'], true) && in_array($extension, ['md', 'txt', 'csv', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'], true)) {
        // Older Office files and markdown are sometimes detected as generic types.
        $matches = true;
        $mime = $allowed[$extension][0];
    }
    if (!$matches) {
        fail('The file contents do not match its extension.', 422, ['file' => "The file doesn't look like a valid .{$extension} file."]);
    }

    $contents = file_get_contents($file['tmp_name']);
    if ($contents === false || strlen($contents) !== $size) {
        fail('The file could not be read. Please try again.', 500);
    }

    // The bytes live in PostgreSQL so they survive container restarts and
    // redeploys (Render's disk is ephemeral; the database is not).
    $storedName = bin2hex(random_bytes(16)) . '.' . $extension;
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = run_sql(
            'INSERT INTO attachments (user_id, entity_type, entity_id, original_name, stored_name, mime_type, size_bytes)
             VALUES (:user_id, :entity_type, :entity_id, :original_name, :stored_name, :mime_type, :size_bytes)
             RETURNING id, entity_type, entity_id, original_name, mime_type, size_bytes, created_at',
            [
                'user_id'       => $userId,
                'entity_type'   => $entityType,
                'entity_id'     => $entityId,
                'original_name' => $originalName,
                'stored_name'   => $storedName,
                'mime_type'     => $mime,
                'size_bytes'    => $size,
            ]
        );
        $attachment = $stmt->fetch();
        attachment_store_blob((int) $attachment['id'], $contents);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
    return $attachment;
}

$router->get('/api/attachments', function (): void {
    $userId = require_auth();
    $entityType = query_str('entity_type');
    $entityId = query_int('entity_id');
    if ($entityType === null || !in_array($entityType, ATTACHMENT_ENTITIES, true)) {
        fail('A valid entity_type is required.', 422);
    }
    if ($entityId === null) {
        fail('A valid entity_id is required.', 422);
    }
    $rows = fetch_all(
        'SELECT id, entity_type, entity_id, original_name, mime_type, size_bytes, created_at
           FROM attachments
          WHERE user_id = :user_id AND entity_type = :type AND entity_id = :entity_id
          ORDER BY created_at ASC',
        ['user_id' => $userId, 'type' => $entityType, 'entity_id' => $entityId]
    );
    json_response($rows);
});

$router->post('/api/attachments', function (): void {
    $userId = require_auth();
    $entityType = (string) ($_POST['entity_type'] ?? '');
    $entityId = filter_var($_POST['entity_id'] ?? '', FILTER_VALIDATE_INT);

    if (!in_array($entityType, ATTACHMENT_ENTITIES, true)) {
        fail('A valid entity_type is required.', 422, ['entity_type' => 'Invalid entity type.']);
    }
    if ($entityId === false) {
        fail('A valid entity_id is required.', 422, ['entity_id' => 'Invalid entity id.']);
    }
    if (!attachment_entity_owned($entityType, (int) $entityId, $userId)) {
        fail('The related record was not found.', 404);
    }

    $attachment = handle_upload($userId, $entityType, (int) $entityId);
    json_response($attachment, 201);
});

$router->get('/api/attachments/{id}/download', function (int $id): void {
    $userId = require_auth();
    $file = fetch_one(
        'SELECT id, user_id, entity_type, original_name, stored_name, mime_type, size_bytes
           FROM attachments WHERE id = :id AND user_id = :user_id',
        ['id' => $id, 'user_id' => $userId]
    );
    if ($file === null) {
        fail('Attachment not found.', 404);
    }

    $data = attachment_load_blob((int) $file['id']);
    if ($data === false) {
        // Rows uploaded before files moved into PostgreSQL still live on disk.
        $uploadRoot = realpath((string) config('uploads.dir'));
        $realPath = $uploadRoot === false ? false : realpath(
            $uploadRoot . DIRECTORY_SEPARATOR . $userId . DIRECTORY_SEPARATOR . $file['entity_type'] . DIRECTORY_SEPARATOR . $file['stored_name']
        );
        if ($realPath === false || !str_starts_with($realPath, $uploadRoot) || !is_file($realPath)) {
            fail('Attachment file is missing.', 404);
        }
        $data = file_get_contents($realPath);
        if ($data === false) {
            fail('Attachment file is missing.', 404);
        }
    }

    $inlineTextTypes = ['text/plain', 'text/markdown', 'text/x-markdown', 'text/csv', 'application/csv'];
    $inlineTypes = array_merge(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'], $inlineTextTypes);
    $inline = isset($_GET['inline']) && $_GET['inline'] === '1' && in_array($file['mime_type'], $inlineTypes, true);
    $disposition = $inline ? 'inline' : 'attachment';
    $contentType = ($inline && in_array($file['mime_type'], $inlineTextTypes, true))
        ? 'text/plain; charset=utf-8'
        : $file['mime_type'];

    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    header('Content-Type: ' . $contentType);
    header('Content-Length: ' . (string) strlen($data));
    header('Content-Disposition: ' . $disposition . '; filename="' . addcslashes($file['original_name'], '"\\') . '"; filename*=UTF-8\'\'' . rawurlencode($file['original_name']));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    echo $data;
    exit;
});

$router->delete('/api/attachments/{id}', function (int $id): void {
    $userId = require_auth();
    $file = fetch_one('SELECT * FROM attachments WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($file === null) {
        fail('Attachment not found.', 404);
    }

    $uploadRoot = realpath((string) config('uploads.dir'));
    if ($uploadRoot !== false) {
        $path = $uploadRoot . DIRECTORY_SEPARATOR . $userId . DIRECTORY_SEPARATOR . $file['entity_type'] . DIRECTORY_SEPARATOR . $file['stored_name'];
        $realPath = realpath($path);
        if ($realPath !== false && str_starts_with($realPath, $uploadRoot) && is_file($realPath)) {
            @unlink($realPath);
        }
    }
    run_sql('DELETE FROM attachments WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Attachment deleted.']);
});