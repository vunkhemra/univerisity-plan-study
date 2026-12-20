<?php
declare(strict_types=1);

/**
 * Teachers
 *
 *   GET    /api/teachers?search=
 *   POST   /api/teachers
 *   PUT    /api/teachers/{id}
 *   DELETE /api/teachers/{id}
 */

function validate_teacher_payload(Input $input): array
{
    $input->string('name', 140, true, 2)
        ->email('email', false)
        ->string('phone', 40)
        ->string('department', 140)
        ->string('office', 80)
        ->string('notes', 2000);
    return validate_input_or_fail($input);
}

$router->get('/api/teachers', function (): void {
    $userId = require_auth();
    $search = query_str('search');

    $sql = 'SELECT t.id, t.name, t.email, t.phone, t.department, t.office, t.notes, t.created_at, t.updated_at,
                   COUNT(sub.id)::int AS subject_count
              FROM teachers t
              LEFT JOIN subjects sub ON sub.teacher_id = t.id
             WHERE t.user_id = :user_id';
    $params = ['user_id' => $userId];
    if ($search !== null) {
        $sql .= ' AND (t.name ILIKE :search OR t.department ILIKE :search OR t.email ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    $sql .= ' GROUP BY t.id ORDER BY t.name ASC';

    json_response(fetch_all($sql, $params));
});

$router->post('/api/teachers', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_teacher_payload($input);

    $stmt = run_sql(
        'INSERT INTO teachers (user_id, name, email, phone, department, office, notes)
         VALUES (:user_id, :name, :email, :phone, :department, :office, :notes) RETURNING id',
        [
            'user_id'    => $userId,
            'name'       => $data['name'],
            'email'      => $data['email'],
            'phone'      => $data['phone'],
            'department' => $data['department'],
            'office'     => $data['office'],
            'notes'      => $data['notes'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one('SELECT * FROM teachers WHERE id = :id', ['id' => $id]), 201);
});

$router->put('/api/teachers/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('teachers', $id, $userId, 'Teacher');
    $input = new Input(json_input());
    $data = validate_teacher_payload($input);

    run_sql(
        'UPDATE teachers
            SET name = :name, email = :email, phone = :phone, department = :department,
                office = :office, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'name'       => $data['name'],
            'email'      => $data['email'],
            'phone'      => $data['phone'],
            'department' => $data['department'],
            'office'     => $data['office'],
            'notes'      => $data['notes'],
            'id'         => $id,
            'user_id'    => $userId,
        ]
    );
    json_response(fetch_one('SELECT * FROM teachers WHERE id = :id', ['id' => $id]));
});

$router->delete('/api/teachers/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('teachers', $id, $userId, 'Teacher');
    // Subjects keep existing; their teacher_id is set to NULL by the FK rule.
    run_sql('DELETE FROM teachers WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Teacher deleted.']);
});