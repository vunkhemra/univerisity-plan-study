<?php
declare(strict_types=1);

/**
 * Group assignment management.
 *
 *   GET    /api/groups?search=&subject_id=
 *   POST   /api/groups
 *   GET    /api/groups/{id}
 *   PUT    /api/groups/{id}
 *   DELETE /api/groups/{id}
 *   POST   /api/groups/{id}/members
 *   PUT    /api/groups/{id}/members/{memberId}
 *   DELETE /api/groups/{id}/members/{memberId}
 */

const GROUP_STATUSES = ['planned', 'in_progress', 'completed'];

function group_select(): string
{
    return 'SELECT g.id, g.subject_id, g.name, g.project_title, g.description, g.deadline, g.shared_link,
                   g.progress, g.status, g.created_at, g.updated_at,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color,
                   (SELECT COUNT(*)::int FROM group_members m WHERE m.group_id = g.id) AS member_count,
                   (SELECT COUNT(*)::int FROM attachments at WHERE at.entity_type = \'group\' AND at.entity_id = g.id) AS attachment_count
              FROM groups g
              LEFT JOIN subjects sub ON sub.id = g.subject_id';
}

function validate_group_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->string('name', 140, true, 2)
        ->int('subject_id')
        ->string('project_title', 200)
        ->string('description', 4000)
        ->datetime('deadline')
        ->url('shared_link')
        ->int('progress', 0, 100, false, 0)
        ->enum('status', GROUP_STATUSES, false, 'in_progress');

    if ($existing !== null) {
        $raw = json_input();
        foreach (['name', 'subject_id', 'project_title', 'description', 'deadline', 'shared_link', 'progress', 'status'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->string('name', 140, true, 2)
            ->int('subject_id')
            ->string('project_title', 200)
            ->string('description', 4000)
            ->datetime('deadline')
            ->url('shared_link')
            ->int('progress', 0, 100, false, 0)
            ->enum('status', GROUP_STATUSES, false, $existing['status']);
    }

    $data = validate_input_or_fail($input);
    if ($data['subject_id'] !== null && !owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    return validate_input_or_fail($input);
}

function group_detail(int $id, int $userId): ?array
{
    $group = fetch_one(group_select() . ' WHERE g.id = :id AND g.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($group === null) {
        return null;
    }
    $group['members'] = fetch_all(
        'SELECT id, group_id, name, email, role, responsibility, created_at FROM group_members WHERE group_id = :group_id ORDER BY id ASC',
        ['group_id' => $id]
    );
    return with_attachments($group, 'group');
}

$router->get('/api/groups', function (): void {
    $userId = require_auth();
    $sql = group_select() . ' WHERE g.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($search = query_str('search')) !== null) {
        $sql .= ' AND (g.name ILIKE :search OR g.project_title ILIKE :search OR g.description ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND g.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    if (($status = query_str('status')) !== null && in_array($status, GROUP_STATUSES, true)) {
        $sql .= ' AND g.status = :status';
        $params['status'] = $status;
    }
    $sql .= " ORDER BY (g.status = 'completed') ASC, g.deadline ASC NULLS LAST, g.id DESC";
    json_response(fetch_all($sql, $params));
});

$router->post('/api/groups', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_group_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO groups (user_id, subject_id, name, project_title, description, deadline, shared_link, progress, status)
         VALUES (:user_id, :subject_id, :name, :project_title, :description, :deadline, :shared_link, :progress, :status)
         RETURNING id',
        [
            'user_id'       => $userId,
            'subject_id'    => $data['subject_id'],
            'name'          => $data['name'],
            'project_title' => $data['project_title'],
            'description'   => $data['description'],
            'deadline'      => $data['deadline'],
            'shared_link'   => $data['shared_link'],
            'progress'      => $data['progress'],
            'status'        => $data['status'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(group_detail($id, $userId), 201);
});

$router->get('/api/groups/{id}', function (int $id): void {
    $userId = require_auth();
    $group = group_detail($id, $userId);
    if ($group === null) {
        fail('Group not found.', 404);
    }
    json_response($group);
});

$router->put('/api/groups/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('groups', $id, $userId, 'Group');
    $input = new Input(json_input());
    $data = validate_group_payload($input, $userId, $existing);

    // Completing a group closes it at 100%.
    $progress = $data['progress'];
    $status = $data['status'];
    if ($status === 'completed') {
        $progress = 100;
    }

    run_sql(
        'UPDATE groups
            SET subject_id = :subject_id, name = :name, project_title = :project_title, description = :description,
                deadline = :deadline, shared_link = :shared_link, progress = :progress, status = :status, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'    => $data['subject_id'],
            'name'          => $data['name'],
            'project_title' => $data['project_title'],
            'description'   => $data['description'],
            'deadline'      => $data['deadline'],
            'shared_link'   => $data['shared_link'],
            'progress'      => $progress,
            'status'        => $status,
            'id'            => $id,
            'user_id'       => $userId,
        ]
    );
    json_response(group_detail($id, $userId));
});

$router->delete('/api/groups/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('groups', $id, $userId, 'Group');
    delete_attachments_for('group', $id, $userId);
    run_sql('DELETE FROM groups WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Group deleted.']);
});

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

$router->post('/api/groups/{id}/members', function (int $id): void {
    $userId = require_auth();
    owned_row('groups', $id, $userId, 'Group');

    $input = new Input(json_input());
    $input->string('name', 140, true, 2)
        ->email('email', false)
        ->string('role', 100)
        ->string('responsibility', 500);
    $data = validate_input_or_fail($input);

    $stmt = run_sql(
        'INSERT INTO group_members (group_id, name, email, role, responsibility)
         VALUES (:group_id, :name, :email, :role, :responsibility) RETURNING id',
        [
            'group_id'       => $id,
            'name'           => $data['name'],
            'email'          => $data['email'],
            'role'           => $data['role'],
            'responsibility' => $data['responsibility'],
        ]
    );
    $memberId = (int) $stmt->fetchColumn();
    json_response(fetch_one('SELECT * FROM group_members WHERE id = :id', ['id' => $memberId]), 201);
});

$router->put('/api/groups/{id}/members/{memberId}', function (int $id, int $memberId): void {
    $userId = require_auth();
    owned_row('groups', $id, $userId, 'Group');
    $member = fetch_one('SELECT * FROM group_members WHERE id = :id AND group_id = :group_id', ['id' => $memberId, 'group_id' => $id]);
    if ($member === null) {
        fail('Group member not found.', 404);
    }

    $raw = json_input();
    foreach (['name', 'email', 'role', 'responsibility'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $member[$field];
        }
    }
    $input = new Input($raw);
    $input->string('name', 140, true, 2)
        ->email('email', false)
        ->string('role', 100)
        ->string('responsibility', 500);
    $data = validate_input_or_fail($input);

    run_sql(
        'UPDATE group_members SET name = :name, email = :email, role = :role, responsibility = :responsibility WHERE id = :id',
        [
            'name'           => $data['name'],
            'email'          => $data['email'],
            'role'           => $data['role'],
            'responsibility' => $data['responsibility'],
            'id'             => $memberId,
        ]
    );
    json_response(fetch_one('SELECT * FROM group_members WHERE id = :id', ['id' => $memberId]));
});

$router->delete('/api/groups/{id}/members/{memberId}', function (int $id, int $memberId): void {
    $userId = require_auth();
    owned_row('groups', $id, $userId, 'Group');
    $member = fetch_one('SELECT id FROM group_members WHERE id = :id AND group_id = :group_id', ['id' => $memberId, 'group_id' => $id]);
    if ($member === null) {
        fail('Group member not found.', 404);
    }
    run_sql('DELETE FROM group_members WHERE id = :id', ['id' => $memberId]);
    json_response(['message' => 'Member removed.']);
});