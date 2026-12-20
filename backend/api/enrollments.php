<?php
declare(strict_types=1);

/**
 * Enrollment records (which year/semester is enrolled and the tuition amount).
 *
 *   GET    /api/enrollments
 *   POST   /api/enrollments
 *   PUT    /api/enrollments/{id}
 *   DELETE /api/enrollments/{id}
 */

function enrollment_select(): string
{
    return 'SELECT e.id, e.academic_year_id, e.semester_id, e.enrollment_date, e.tuition_amount::float AS tuition_amount,
                   e.notes, e.created_at, e.updated_at,
                   y.year_number, y.title AS year_title, s.semester_number,
                   (SELECT COALESCE(SUM(t.amount), 0)::float FROM transactions t WHERE t.enrollment_id = e.id) AS paid_amount,
                   (SELECT COALESCE(SUM(t.amount), 0)::float FROM transactions t WHERE t.enrollment_id = e.id AND t.verification_status = \'verified\') AS verified_amount,
                   (SELECT COUNT(*)::int FROM transactions t WHERE t.enrollment_id = e.id) AS transaction_count
              FROM enrollments e
              JOIN academic_years y ON y.id = e.academic_year_id
              JOIN semesters s ON s.id = e.semester_id';
}

function validate_enrollment_payload(Input $input, int $userId, ?array $existing = null): array
{
    if ($existing !== null) {
        // Partial update: missing fields keep their stored values.
        $raw = json_input();
        foreach (['academic_year_id', 'semester_id', 'enrollment_date', 'tuition_amount', 'notes'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
    }
    $input->int('academic_year_id', 1, null, true)
        ->int('semester_id', 1, null, true)
        ->date('enrollment_date', true)
        ->number('tuition_amount', 0, 999999999, true)
        ->string('notes', 1000);

    $data = validate_input_or_fail($input);
    if (!owns_row('academic_years', (int) $data['academic_year_id'], $userId)) {
        $input->addError('academic_year_id', 'The selected academic year was not found.');
    }
    $semester = fetch_one('SELECT * FROM semesters WHERE id = :id', ['id' => $data['semester_id']]);
    if ($semester === null || (int) $semester['academic_year_id'] !== (int) $data['academic_year_id']) {
        $input->addError('semester_id', 'The selected semester does not belong to that academic year.');
    }
    $ignoreId = $existing !== null ? (int) $existing['id'] : null;
    $duplicate = fetch_one('SELECT id FROM enrollments WHERE user_id = :user_id AND semester_id = :semester_id', [
        'user_id'     => $userId,
        'semester_id' => $data['semester_id'],
    ]);
    if ($duplicate !== null && (int) $duplicate['id'] !== $ignoreId) {
        $input->addError('semester_id', 'An enrollment for this year and semester already exists.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/enrollments', function (): void {
    $userId = require_auth();
    $rows = fetch_all(
        enrollment_select() . ' WHERE e.user_id = :user_id ORDER BY y.year_number ASC, s.semester_number ASC',
        ['user_id' => $userId]
    );
    json_response($rows);
});

$router->post('/api/enrollments', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_enrollment_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO enrollments (user_id, academic_year_id, semester_id, enrollment_date, tuition_amount, notes)
         VALUES (:user_id, :academic_year_id, :semester_id, :enrollment_date, :tuition_amount, :notes) RETURNING id',
        [
            'user_id'          => $userId,
            'academic_year_id' => $data['academic_year_id'],
            'semester_id'      => $data['semester_id'],
            'enrollment_date'  => $data['enrollment_date'],
            'tuition_amount'   => $data['tuition_amount'],
            'notes'            => $data['notes'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(enrollment_select() . ' WHERE e.id = :id', ['id' => $id]), 201);
});

$router->put('/api/enrollments/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('enrollments', $id, $userId, 'Enrollment');
    $input = new Input(json_input());
    $data = validate_enrollment_payload($input, $userId, $existing);

    run_sql(
        'UPDATE enrollments
            SET academic_year_id = :academic_year_id, semester_id = :semester_id, enrollment_date = :enrollment_date,
                tuition_amount = :tuition_amount, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'academic_year_id' => $data['academic_year_id'],
            'semester_id'      => $data['semester_id'],
            'enrollment_date'  => $data['enrollment_date'],
            'tuition_amount'   => $data['tuition_amount'],
            'notes'            => $data['notes'],
            'id'               => $id,
            'user_id'          => $userId,
        ]
    );
    // Transactions belong to the enrollment; keep their year/semester in sync
    // because they read it through the enrollment join.
    json_response(fetch_one(enrollment_select() . ' WHERE e.id = :id', ['id' => $id]));
});

$router->delete('/api/enrollments/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('enrollments', $id, $userId, 'Enrollment');

    $txs = fetch_all('SELECT id FROM transactions WHERE enrollment_id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    foreach ($txs as $tx) {
        delete_attachments_for('transaction', (int) $tx['id'], $userId);
    }
    run_sql('DELETE FROM enrollments WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Enrollment and its transactions were deleted.']);
});