<?php
declare(strict_types=1);

/**
 * Personal study planner: plans, to-do list, study goals and reminders.
 *
 * Plans:
 *   GET    /api/plans?from=&to=&plan_type=&status=&subject_id=
 *   POST   /api/plans
 *   PUT    /api/plans/{id}
 *   DELETE /api/plans/{id}
 *
 * To-dos:
 *   GET    /api/todos
 *   POST   /api/todos
 *   PUT    /api/todos/{id}
 *   DELETE /api/todos/{id}
 *
 * Goals:
 *   GET    /api/goals
 *   POST   /api/goals
 *   PUT    /api/goals/{id}
 *   DELETE /api/goals/{id}
 *
 * Reminders:
 *   GET    /api/reminders
 *   POST   /api/reminders
 *   PUT    /api/reminders/{id}
 *   DELETE /api/reminders/{id}
 */

const PLAN_TYPES = ['daily', 'weekly', 'monthly'];
const PLAN_CATEGORIES = ['study', 'revision', 'exam_prep', 'reading', 'practice', 'other'];
const PLAN_STATUSES = ['planned', 'in_progress', 'completed'];
const PRIORITIES = ['low', 'medium', 'high'];
const GOAL_STATUSES = ['active', 'completed', 'paused'];

function plan_select(): string
{
    return 'SELECT p.id, p.subject_id, p.title, p.description, p.plan_type, p.category, p.start_date, p.end_date,
                   p.start_time, p.end_time, p.priority, p.status, p.progress, p.created_at, p.updated_at,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color
              FROM study_plans p
              LEFT JOIN subjects sub ON sub.id = p.subject_id';
}

function validate_plan_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->string('title', 200, true, 2)
        ->int('subject_id')
        ->string('description', 2000)
        ->enum('plan_type', PLAN_TYPES, false, 'daily')
        ->enum('category', PLAN_CATEGORIES, false, 'study')
        ->date('start_date', true)
        ->date('end_date')
        ->time('start_time')
        ->time('end_time')
        ->enum('priority', PRIORITIES, false, 'medium')
        ->enum('status', PLAN_STATUSES, false, 'planned')
        ->int('progress', 0, 100, false, 0);

    if ($existing !== null) {
        $raw = json_input();
        foreach (['title', 'subject_id', 'description', 'plan_type', 'category', 'start_date', 'end_date', 'start_time', 'end_time', 'priority', 'status', 'progress'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->string('title', 200, true, 2)
            ->int('subject_id')
            ->string('description', 2000)
            ->enum('plan_type', PLAN_TYPES, false, $existing['plan_type'])
            ->enum('category', PLAN_CATEGORIES, false, $existing['category'])
            ->date('start_date', true)
            ->date('end_date')
            ->time('start_time')
            ->time('end_time')
            ->enum('priority', PRIORITIES, false, $existing['priority'])
            ->enum('status', PLAN_STATUSES, false, $existing['status'])
            ->int('progress', 0, 100, false, 0);
    }

    $data = validate_input_or_fail($input);
    $endDate = $data['end_date'] ?? $data['start_date'];
    if ($endDate < $data['start_date']) {
        $input->addError('end_date', 'End date cannot be before the start date.');
    }
    if ($data['start_time'] !== null && $data['end_time'] !== null && $data['end_time'] <= $data['start_time']) {
        $input->addError('end_time', 'End time must be after the start time.');
    }
    if ($data['subject_id'] !== null && !owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    $data = validate_input_or_fail($input);
    // A plan always covers at least its start day.
    $data['end_date'] = $endDate;
    return $data;
}

// ---------------------------------------------------------------------------
// Study plans
// ---------------------------------------------------------------------------

$router->get('/api/plans', function (): void {
    $userId = require_auth();
    $sql = plan_select() . ' WHERE p.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($from = query_str('from')) !== null) {
        $sql .= ' AND p.end_date >= CAST(:from_date AS date)';
        $params['from_date'] = $from;
    }
    if (($to = query_str('to')) !== null) {
        $sql .= ' AND p.start_date <= CAST(:to_date AS date)';
        $params['to_date'] = $to;
    }
    if (($planType = query_str('plan_type')) !== null && in_array($planType, PLAN_TYPES, true)) {
        $sql .= ' AND p.plan_type = :plan_type';
        $params['plan_type'] = $planType;
    }
    if (($status = query_str('status')) !== null && in_array($status, PLAN_STATUSES, true)) {
        $sql .= ' AND p.status = :status';
        $params['status'] = $status;
    }
    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND p.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    $sql .= " ORDER BY p.start_date ASC, p.start_time ASC NULLS LAST, CASE p.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC, p.id ASC";
    json_response(fetch_all($sql, $params));
});

$router->post('/api/plans', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_plan_payload($input, $userId);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    $stmt = run_sql(
        'INSERT INTO study_plans (user_id, subject_id, title, description, plan_type, category, start_date, end_date, start_time, end_time, priority, status, progress)
         VALUES (:user_id, :subject_id, :title, :description, :plan_type, :category, :start_date, :end_date, :start_time, :end_time, :priority, :status, :progress)
         RETURNING id',
        [
            'user_id'     => $userId,
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'description' => $data['description'],
            'plan_type'   => $data['plan_type'],
            'category'    => $data['category'],
            'start_date'  => $data['start_date'],
            'end_date'    => $data['end_date'],
            'start_time'  => $data['start_time'],
            'end_time'    => $data['end_time'],
            'priority'    => $data['priority'],
            'status'      => $data['status'],
            'progress'    => $progress,
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(plan_select() . ' WHERE p.id = :id', ['id' => $id]), 201);
});

$router->put('/api/plans/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('study_plans', $id, $userId, 'Study plan');
    $input = new Input(json_input());
    $data = validate_plan_payload($input, $userId, $existing);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    run_sql(
        'UPDATE study_plans
            SET subject_id = :subject_id, title = :title, description = :description, plan_type = :plan_type,
                category = :category, start_date = :start_date, end_date = :end_date, start_time = :start_time,
                end_time = :end_time, priority = :priority, status = :status, progress = :progress, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'description' => $data['description'],
            'plan_type'   => $data['plan_type'],
            'category'    => $data['category'],
            'start_date'  => $data['start_date'],
            'end_date'    => $data['end_date'],
            'start_time'  => $data['start_time'],
            'end_time'    => $data['end_time'],
            'priority'    => $data['priority'],
            'status'      => $data['status'],
            'progress'    => $progress,
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );
    json_response(fetch_one(plan_select() . ' WHERE p.id = :id', ['id' => $id]));
});

$router->delete('/api/plans/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('study_plans', $id, $userId, 'Study plan');
    run_sql('DELETE FROM study_plans WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Study plan deleted.']);
});

// ---------------------------------------------------------------------------
// To-dos
// ---------------------------------------------------------------------------

$router->get('/api/todos', function (): void {
    $userId = require_auth();
    $rows = fetch_all(
        "SELECT id, title, is_done, due_date, priority, created_at, updated_at
           FROM todos
          WHERE user_id = :user_id
          ORDER BY is_done ASC, CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC, due_date ASC NULLS LAST, id DESC",
        ['user_id' => $userId]
    );
    json_response($rows);
});

$router->post('/api/todos', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->string('title', 200, true, 2)
        ->bool('is_done', false)
        ->date('due_date')
        ->enum('priority', PRIORITIES, false, 'medium');
    $data = validate_input_or_fail($input);

    $stmt = run_sql(
        'INSERT INTO todos (user_id, title, is_done, due_date, priority)
         VALUES (:user_id, :title, CAST(:is_done AS boolean), :due_date, :priority) RETURNING id',
        [
            'user_id'  => $userId,
            'title'    => $data['title'],
            'is_done'  => pg_bool($data['is_done']),
            'due_date' => $data['due_date'],
            'priority' => $data['priority'],
        ]
    );
    json_response(fetch_one('SELECT * FROM todos WHERE id = :id', ['id' => (int) $stmt->fetchColumn()]), 201);
});

$router->put('/api/todos/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('todos', $id, $userId, 'To-do');
    $raw = json_input();
    foreach (['title', 'is_done', 'due_date', 'priority'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $existing[$field];
        }
    }
    $input = new Input($raw);
    $input->string('title', 200, true, 2)
        ->bool('is_done', (bool) $existing['is_done'])
        ->date('due_date')
        ->enum('priority', PRIORITIES, false, $existing['priority']);
    $data = validate_input_or_fail($input);

    run_sql(
        'UPDATE todos SET title = :title, is_done = CAST(:is_done AS boolean), due_date = :due_date, priority = :priority, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'title'    => $data['title'],
            'is_done'  => pg_bool($data['is_done']),
            'due_date' => $data['due_date'],
            'priority' => $data['priority'],
            'id'       => $id,
            'user_id'  => $userId,
        ]
    );
    json_response(fetch_one('SELECT * FROM todos WHERE id = :id', ['id' => $id]));
});

$router->delete('/api/todos/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('todos', $id, $userId, 'To-do');
    run_sql('DELETE FROM todos WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'To-do deleted.']);
});

// ---------------------------------------------------------------------------
// Study goals
// ---------------------------------------------------------------------------

$router->get('/api/goals', function (): void {
    $userId = require_auth();
    $rows = fetch_all(
        "SELECT id, title, description, category, target_date, progress, status, created_at, updated_at
           FROM study_goals WHERE user_id = :user_id
          ORDER BY (status = 'completed') ASC, target_date ASC NULLS LAST, id DESC",
        ['user_id' => $userId]
    );
    json_response($rows);
});

$router->post('/api/goals', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->string('title', 200, true, 2)
        ->string('description', 2000)
        ->string('category', 60)
        ->date('target_date')
        ->int('progress', 0, 100, false, 0)
        ->enum('status', GOAL_STATUSES, false, 'active');
    $data = validate_input_or_fail($input);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    $stmt = run_sql(
        'INSERT INTO study_goals (user_id, title, description, category, target_date, progress, status)
         VALUES (:user_id, :title, :description, :category, :target_date, :progress, :status) RETURNING id',
        [
            'user_id'     => $userId,
            'title'       => $data['title'],
            'description' => $data['description'],
            'category'    => $data['category'],
            'target_date' => $data['target_date'],
            'progress'    => $progress,
            'status'      => $data['status'],
        ]
    );
    json_response(fetch_one('SELECT * FROM study_goals WHERE id = :id', ['id' => (int) $stmt->fetchColumn()]), 201);
});

$router->put('/api/goals/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('study_goals', $id, $userId, 'Study goal');
    $raw = json_input();
    foreach (['title', 'description', 'category', 'target_date', 'progress', 'status'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $existing[$field];
        }
    }
    $input = new Input($raw);
    $input->string('title', 200, true, 2)
        ->string('description', 2000)
        ->string('category', 60)
        ->date('target_date')
        ->int('progress', 0, 100, false, 0)
        ->enum('status', GOAL_STATUSES, false, $existing['status']);
    $data = validate_input_or_fail($input);

    $progress = $data['status'] === 'completed' ? 100 : $data['progress'];
    run_sql(
        'UPDATE study_goals
            SET title = :title, description = :description, category = :category, target_date = :target_date,
                progress = :progress, status = :status, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'title'       => $data['title'],
            'description' => $data['description'],
            'category'    => $data['category'],
            'target_date' => $data['target_date'],
            'progress'    => $progress,
            'status'      => $data['status'],
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );
    json_response(fetch_one('SELECT * FROM study_goals WHERE id = :id', ['id' => $id]));
});

$router->delete('/api/goals/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('study_goals', $id, $userId, 'Study goal');
    run_sql('DELETE FROM study_goals WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Study goal deleted.']);
});

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------

$router->get('/api/reminders', function (): void {
    $userId = require_auth();
    $rows = fetch_all(
        'SELECT id, title, notes, remind_at, is_done, created_at, updated_at
           FROM reminders WHERE user_id = :user_id
          ORDER BY is_done ASC, remind_at ASC, id DESC',
        ['user_id' => $userId]
    );
    json_response($rows);
});

$router->post('/api/reminders', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->string('title', 200, true, 2)
        ->string('notes', 1000)
        ->datetime('remind_at', true)
        ->bool('is_done', false);
    $data = validate_input_or_fail($input);

    $stmt = run_sql(
        'INSERT INTO reminders (user_id, title, notes, remind_at, is_done)
         VALUES (:user_id, :title, :notes, :remind_at, CAST(:is_done AS boolean)) RETURNING id',
        [
            'user_id'   => $userId,
            'title'     => $data['title'],
            'notes'     => $data['notes'],
            'remind_at' => $data['remind_at'],
            'is_done'   => pg_bool($data['is_done']),
        ]
    );
    json_response(fetch_one('SELECT * FROM reminders WHERE id = :id', ['id' => (int) $stmt->fetchColumn()]), 201);
});

$router->put('/api/reminders/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('reminders', $id, $userId, 'Reminder');
    $raw = json_input();
    foreach (['title', 'notes', 'remind_at', 'is_done'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $existing[$field];
        }
    }
    $input = new Input($raw);
    $input->string('title', 200, true, 2)
        ->string('notes', 1000)
        ->datetime('remind_at', true)
        ->bool('is_done', (bool) $existing['is_done']);
    $data = validate_input_or_fail($input);

    run_sql(
        'UPDATE reminders SET title = :title, notes = :notes, remind_at = :remind_at, is_done = CAST(:is_done AS boolean), updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'title'     => $data['title'],
            'notes'     => $data['notes'],
            'remind_at' => $data['remind_at'],
            'is_done'   => pg_bool($data['is_done']),
            'id'        => $id,
            'user_id'   => $userId,
        ]
    );
    json_response(fetch_one('SELECT * FROM reminders WHERE id = :id', ['id' => $id]));
});

$router->delete('/api/reminders/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('reminders', $id, $userId, 'Reminder');
    run_sql('DELETE FROM reminders WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Reminder deleted.']);
});