<?php
declare(strict_types=1);

/**
 * Class schedules (weekly recurring time slots).
 *
 *   GET    /api/schedules?semester_id=&day_of_week=&academic_year_id=
 *   POST   /api/schedules
 *   PUT    /api/schedules/{id}
 *   DELETE /api/schedules/{id}
 */

function schedule_select(): string
{
    return 'SELECT cs.id, cs.subject_id, cs.semester_id, cs.day_of_week, cs.start_time, cs.end_time,
                   cs.teacher_name, cs.classroom, cs.notes, cs.created_at, cs.updated_at,
                   sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color, sub.credits,
                   COALESCE(NULLIF(cs.teacher_name, \'\'), t.name) AS teacher_display,
                   s.semester_number, s.title AS semester_title, s.academic_year_id, y.year_number
              FROM class_schedules cs
              JOIN subjects sub ON sub.id = cs.subject_id
              JOIN semesters s ON s.id = cs.semester_id
              JOIN academic_years y ON y.id = s.academic_year_id
              LEFT JOIN teachers t ON t.id = sub.teacher_id';
}

function validate_schedule_payload(Input $input, int $userId, ?int $ignoreId = null): array
{
    $input->int('subject_id', 1, null, true)
        ->int('semester_id')
        ->int('day_of_week', 0, 6, true)
        ->time('start_time', true)
        ->time('end_time', true)
        ->string('teacher_name', 140)
        ->string('classroom', 80)
        ->string('notes', 1000);

    $data = validate_input_or_fail($input);
    if ($data['end_time'] <= $data['start_time']) {
        $input->addError('end_time', 'End time must be after the start time.');
    }

    $subject = fetch_one(
        'SELECT id, semester_id FROM subjects WHERE id = :id AND user_id = :user_id',
        ['id' => $data['subject_id'], 'user_id' => $userId]
    );
    if ($subject === null) {
        $input->addError('subject_id', 'The selected subject was not found.');
    } elseif ($data['semester_id'] !== null && (int) $data['semester_id'] !== (int) $subject['semester_id']) {
        $input->addError('semester_id', 'The selected subject does not belong to that semester.');
    }
    $data = validate_input_or_fail($input);
    $data['semester_id'] = (int) $subject['semester_id'];

    // Prevent overlapping classes on the same day within the same semester.
    $conflict = fetch_one(
        'SELECT cs.id, cs.start_time, cs.end_time, sub.code AS subject_code
           FROM class_schedules cs
           JOIN subjects sub ON sub.id = cs.subject_id
          WHERE cs.user_id = :user_id
            AND cs.semester_id = :semester_id
            AND cs.day_of_week = :day_of_week
            AND cs.start_time < CAST(:end_time AS time)
            AND cs.end_time > CAST(:start_time AS time)
            AND (CAST(:ignore_id AS integer) IS NULL OR cs.id <> CAST(:ignore_id AS integer))
          LIMIT 1',
        [
            'user_id'     => $userId,
            'semester_id' => $data['semester_id'],
            'day_of_week' => $data['day_of_week'],
            'end_time'    => $data['end_time'],
            'start_time'  => $data['start_time'],
            'ignore_id'   => $ignoreId,
        ]
    );
    if ($conflict !== null) {
        $input->addError(
            'start_time',
            'This slot overlaps with ' . $conflict['subject_code'] . ' (' . substr((string) $conflict['start_time'], 0, 5) . '–' . substr((string) $conflict['end_time'], 0, 5) . ').'
        );
    }
    // validate_input_or_fail() returns the validated copy built from the raw
    // input, where semester_id was still optional/null. Overwrite it with the
    // semester derived from the chosen subject.
    $clean = validate_input_or_fail($input);
    $clean['semester_id'] = (int) $subject['semester_id'];
    return $clean;
}

$router->get('/api/schedules', function (): void {
    $userId = require_auth();
    $sql = schedule_select() . ' WHERE cs.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($semesterId = query_int('semester_id')) !== null) {
        $sql .= ' AND cs.semester_id = :semester_id';
        $params['semester_id'] = $semesterId;
    }
    if (($yearId = query_int('academic_year_id')) !== null) {
        $sql .= ' AND s.academic_year_id = :year_id';
        $params['year_id'] = $yearId;
    }
    if (($day = query_int('day_of_week')) !== null) {
        $sql .= ' AND cs.day_of_week = :day_of_week';
        $params['day_of_week'] = $day;
    }
    // Only the latest semester is shown by default when a filter is missing?
    // No: return everything; the frontend picks the active semester by default.
    $sql .= ' ORDER BY cs.day_of_week ASC, cs.start_time ASC';
    json_response(fetch_all($sql, $params));
});

$router->post('/api/schedules', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_schedule_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO class_schedules (user_id, subject_id, semester_id, day_of_week, start_time, end_time, teacher_name, classroom, notes)
         VALUES (:user_id, :subject_id, :semester_id, :day_of_week, :start_time, :end_time, :teacher_name, :classroom, :notes)
         RETURNING id',
        [
            'user_id'      => $userId,
            'subject_id'   => $data['subject_id'],
            'semester_id'  => $data['semester_id'],
            'day_of_week'  => $data['day_of_week'],
            'start_time'   => $data['start_time'],
            'end_time'     => $data['end_time'],
            'teacher_name' => $data['teacher_name'],
            'classroom'    => $data['classroom'],
            'notes'        => $data['notes'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(schedule_select() . ' WHERE cs.id = :id', ['id' => $id]), 201);
});

$router->put('/api/schedules/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('class_schedules', $id, $userId, 'Schedule');
    $input = new Input(json_input());
    $data = validate_schedule_payload($input, $userId, $id);

    run_sql(
        'UPDATE class_schedules
            SET subject_id = :subject_id, semester_id = :semester_id, day_of_week = :day_of_week,
                start_time = :start_time, end_time = :end_time, teacher_name = :teacher_name,
                classroom = :classroom, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'   => $data['subject_id'],
            'semester_id'  => $data['semester_id'],
            'day_of_week'  => $data['day_of_week'],
            'start_time'   => $data['start_time'],
            'end_time'     => $data['end_time'],
            'teacher_name' => $data['teacher_name'],
            'classroom'    => $data['classroom'],
            'notes'        => $data['notes'],
            'id'           => $id,
            'user_id'      => $userId,
        ]
    );
    json_response(fetch_one(schedule_select() . ' WHERE cs.id = :id', ['id' => $id]));
});

$router->delete('/api/schedules/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('class_schedules', $id, $userId, 'Schedule');
    run_sql('DELETE FROM class_schedules WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Schedule deleted.']);
});