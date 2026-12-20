<?php
declare(strict_types=1);

/**
 * Assignments, homework, exams and projects (task list).
 *
 *   GET    /api/assignments?search=&category=&status=&priority=&subject_id=&semester_id=&sort=&order=
 *   POST   /api/assignments
 *   GET    /api/assignments/{id}
 *   PUT    /api/assignments/{id}
 *   PATCH  /api/assignments/{id}/status
 *   DELETE /api/assignments/{id}
 *
 * Stored status: pending | in_progress | completed.
 * "overdue" is computed: not completed and deadline is in the past.
 */

const ASSIGNMENT_CATEGORIES = ['individual', 'group', 'homework', 'project', 'exam'];
const ASSIGNMENT_PRIORITIES = ['low', 'medium', 'high'];
const ASSIGNMENT_STATUSES = ['pending', 'in_progress', 'completed'];
const ASSIGNMENT_EFFECTIVE_STATUSES = ['pending', 'in_progress', 'completed', 'overdue'];

function assignment_select(): string
{
    return "SELECT a.id, a.subject_id, a.title, a.description, a.category, a.deadline, a.priority, a.status,
                   a.completed_at, a.created_at, a.updated_at,
                   CASE WHEN a.status <> 'completed' AND a.deadline < NOW() THEN 'overdue' ELSE a.status END AS effective_status,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color,
                   (SELECT COUNT(*)::int FROM attachments at WHERE at.entity_type = 'assignment' AND at.entity_id = a.id) AS attachment_count
              FROM assignments a
              LEFT JOIN subjects sub ON sub.id = a.subject_id";
}

function validate_assignment_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->int('subject_id')
        ->string('title', 200, true, 2)
        ->string('description', 4000)
        ->enum('category', ASSIGNMENT_CATEGORIES, false, 'individual')
        ->datetime('deadline', true)
        ->enum('priority', ASSIGNMENT_PRIORITIES, false, 'medium')
        ->enum('status', ASSIGNMENT_STATUSES, false, 'pending');

    if ($existing !== null) {
        // PUT is also used by inline edits that send the full form, so this is
        // only a safety net for partial payloads.
        $raw = json_input();
        foreach (['subject_id', 'title', 'description', 'category', 'deadline', 'priority', 'status'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->int('subject_id')
            ->string('title', 200, true, 2)
            ->string('description', 4000)
            ->enum('category', ASSIGNMENT_CATEGORIES, false, $existing['category'])
            ->datetime('deadline', true)
            ->enum('priority', ASSIGNMENT_PRIORITIES, false, $existing['priority'])
            ->enum('status', ASSIGNMENT_STATUSES, false, $existing['status']);
    }

    $data = validate_input_or_fail($input);
    if ($data['subject_id'] !== null && !owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/assignments', function (): void {
    $userId = require_auth();
    $sql = assignment_select() . ' WHERE a.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($search = query_str('search')) !== null) {
        $sql .= ' AND (a.title ILIKE :search OR a.description ILIKE :search OR sub.code ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    if (($category = query_str('category')) !== null && in_array($category, ASSIGNMENT_CATEGORIES, true)) {
        $sql .= ' AND a.category = :category';
        $params['category'] = $category;
    }
    if (($priority = query_str('priority')) !== null && in_array($priority, ASSIGNMENT_PRIORITIES, true)) {
        $sql .= ' AND a.priority = :priority';
        $params['priority'] = $priority;
    }
    if (($status = query_str('status')) !== null && in_array($status, ASSIGNMENT_EFFECTIVE_STATUSES, true)) {
        if ($status === 'overdue') {
            $sql .= " AND a.status <> 'completed' AND a.deadline < NOW()";
        } elseif ($status === 'completed') {
            $sql .= " AND a.status = 'completed'";
        } else {
            $sql .= " AND a.status = :status AND a.deadline >= NOW()";
            $params['status'] = $status;
        }
    }
    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND a.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    if (($semesterId = query_int('semester_id')) !== null) {
        $sql .= ' AND sub.semester_id = :semester_id';
        $params['semester_id'] = $semesterId;
    }

    // Whitelisted sort columns.
    $sort = query_str('sort', 'deadline');
    $order = strtoupper((string) query_str('order', 'asc')) === 'DESC' ? 'DESC' : 'ASC';
    $sortSql = match ($sort) {
        'title'      => 'a.title ' . $order,
        'priority'   => "CASE a.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END " . $order,
        'created_at' => 'a.created_at ' . $order,
        'status'     => 'a.status ' . $order,
        default      => 'a.deadline ' . $order,
    };
    $sql .= ' ORDER BY (a.status = \'completed\') ASC, ' . $sortSql . ', a.id DESC';

    json_response(fetch_all($sql, $params));
});

$router->post('/api/assignments', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_assignment_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO assignments (user_id, subject_id, title, description, category, deadline, priority, status, completed_at)
         VALUES (:user_id, :subject_id, :title, :description, :category, :deadline, :priority, :status, :completed_at)
         RETURNING id',
        [
            'user_id'      => $userId,
            'subject_id'   => $data['subject_id'],
            'title'        => $data['title'],
            'description'  => $data['description'],
            'category'     => $data['category'],
            'deadline'     => $data['deadline'],
            'priority'     => $data['priority'],
            'status'       => $data['status'],
            'completed_at' => $data['status'] === 'completed' ? now_utc() : null,
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(assignment_select() . ' WHERE a.id = :id', ['id' => $id]), 201);
});

$router->get('/api/assignments/{id}', function (int $id): void {
    $userId = require_auth();
    $row = fetch_one(assignment_select() . ' WHERE a.id = :id AND a.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($row === null) {
        fail('Assignment not found.', 404);
    }
    json_response(with_attachments($row, 'assignment'));
});

$router->put('/api/assignments/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('assignments', $id, $userId, 'Assignment');
    $input = new Input(json_input());
    $data = validate_assignment_payload($input, $userId, $existing);

    $completedAt = $existing['completed_at'];
    if ($data['status'] === 'completed' && $data['status'] !== $existing['status']) {
        $completedAt = now_utc();
    } elseif ($data['status'] !== 'completed') {
        $completedAt = null;
    }

    run_sql(
        'UPDATE assignments
            SET subject_id = :subject_id, title = :title, description = :description, category = :category,
                deadline = :deadline, priority = :priority, status = :status, completed_at = :completed_at, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'   => $data['subject_id'],
            'title'        => $data['title'],
            'description'  => $data['description'],
            'category'     => $data['category'],
            'deadline'     => $data['deadline'],
            'priority'     => $data['priority'],
            'status'       => $data['status'],
            'completed_at' => $completedAt,
            'id'           => $id,
            'user_id'      => $userId,
        ]
    );
    json_response(fetch_one(assignment_select() . ' WHERE a.id = :id', ['id' => $id]));
});

$router->patch('/api/assignments/{id}/status', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('assignments', $id, $userId, 'Assignment');

    $input = new Input(json_input());
    $input->enum('status', ASSIGNMENT_STATUSES, true);
    $data = validate_input_or_fail($input);

    $completedAt = null;
    if ($data['status'] === 'completed') {
        $completedAt = $existing['completed_at'] ?? now_utc();
    }

    run_sql(
        'UPDATE assignments SET status = :status, completed_at = :completed_at, updated_at = NOW() WHERE id = :id AND user_id = :user_id',
        ['status' => $data['status'], 'completed_at' => $completedAt, 'id' => $id, 'user_id' => $userId]
    );
    json_response(fetch_one(assignment_select() . ' WHERE a.id = :id', ['id' => $id]));
});

$router->delete('/api/assignments/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('assignments', $id, $userId, 'Assignment');
    delete_attachments_for('assignment', $id, $userId);
    run_sql('DELETE FROM assignments WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Assignment deleted.']);
});