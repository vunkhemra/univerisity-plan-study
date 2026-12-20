<?php
declare(strict_types=1);

/**
 * Personal / course projects.
 *
 *   GET    /api/projects?search=&status=&subject_id=
 *   POST   /api/projects
 *   GET    /api/projects/{id}
 *   PUT    /api/projects/{id}
 *   DELETE /api/projects/{id}
 */

const PROJECT_STATUSES = ['planned', 'in_progress', 'completed', 'on_hold'];

function project_select(): string
{
    return 'SELECT p.id, p.subject_id, p.title, p.description, p.status, p.progress, p.deadline,
                   p.github_link, p.doc_link, p.created_at, p.updated_at,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color,
                   (SELECT COUNT(*)::int FROM attachments at WHERE at.entity_type = \'project\' AND at.entity_id = p.id) AS attachment_count
              FROM projects p
              LEFT JOIN subjects sub ON sub.id = p.subject_id';
}

function validate_project_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->string('title', 200, true, 2)
        ->int('subject_id')
        ->string('description', 4000)
        ->enum('status', PROJECT_STATUSES, false, 'planned')
        ->int('progress', 0, 100, false, 0)
        ->datetime('deadline')
        ->url('github_link')
        ->url('doc_link');

    if ($existing !== null) {
        $raw = json_input();
        foreach (['title', 'subject_id', 'description', 'status', 'progress', 'deadline', 'github_link', 'doc_link'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->string('title', 200, true, 2)
            ->int('subject_id')
            ->string('description', 4000)
            ->enum('status', PROJECT_STATUSES, false, $existing['status'])
            ->int('progress', 0, 100, false, 0)
            ->datetime('deadline')
            ->url('github_link')
            ->url('doc_link');
    }

    $data = validate_input_or_fail($input);
    if ($data['subject_id'] !== null && !owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/projects', function (): void {
    $userId = require_auth();
    $sql = project_select() . ' WHERE p.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($search = query_str('search')) !== null) {
        $sql .= ' AND (p.title ILIKE :search OR p.description ILIKE :search OR sub.code ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    if (($status = query_str('status')) !== null && in_array($status, PROJECT_STATUSES, true)) {
        $sql .= ' AND p.status = :status';
        $params['status'] = $status;
    }
    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND p.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    $sql .= " ORDER BY (p.status = 'completed') ASC, p.deadline ASC NULLS LAST, p.id DESC";
    json_response(fetch_all($sql, $params));
});

$router->post('/api/projects', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_project_payload($input, $userId);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    $stmt = run_sql(
        'INSERT INTO projects (user_id, subject_id, title, description, status, progress, deadline, github_link, doc_link)
         VALUES (:user_id, :subject_id, :title, :description, :status, :progress, :deadline, :github_link, :doc_link)
         RETURNING id',
        [
            'user_id'     => $userId,
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'description' => $data['description'],
            'status'      => $data['status'],
            'progress'    => $progress,
            'deadline'    => $data['deadline'],
            'github_link' => $data['github_link'],
            'doc_link'    => $data['doc_link'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    $row = fetch_one(project_select() . ' WHERE p.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'project'), 201);
});

$router->get('/api/projects/{id}', function (int $id): void {
    $userId = require_auth();
    $row = fetch_one(project_select() . ' WHERE p.id = :id AND p.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($row === null) {
        fail('Project not found.', 404);
    }
    json_response(with_attachments($row, 'project'));
});

$router->put('/api/projects/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('projects', $id, $userId, 'Project');
    $input = new Input(json_input());
    $data = validate_project_payload($input, $userId, $existing);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    run_sql(
        'UPDATE projects
            SET subject_id = :subject_id, title = :title, description = :description, status = :status,
                progress = :progress, deadline = :deadline, github_link = :github_link, doc_link = :doc_link, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'description' => $data['description'],
            'status'      => $data['status'],
            'progress'    => $progress,
            'deadline'    => $data['deadline'],
            'github_link' => $data['github_link'],
            'doc_link'    => $data['doc_link'],
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );
    $row = fetch_one(project_select() . ' WHERE p.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'project'));
});

$router->delete('/api/projects/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('projects', $id, $userId, 'Project');
    delete_attachments_for('project', $id, $userId);
    run_sql('DELETE FROM projects WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Project deleted.']);
});