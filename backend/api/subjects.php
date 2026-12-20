<?php
declare(strict_types=1);

/**
 * Subjects
 *
 *   GET    /api/subjects?semester_id=&academic_year_id=&search=&teacher_id=
 *   POST   /api/subjects
 *   GET    /api/subjects/{id}
 *   PUT    /api/subjects/{id}
 *   DELETE /api/subjects/{id}
 */

const LETTER_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

function validate_subject_payload(Input $input, int $userId, ?array $existing = null): array
{
    $raw = json_input();
    if ($existing !== null) {
        // Partial update: missing fields keep their stored values.
        foreach (['semester_id', 'teacher_id', 'code', 'name', 'credits', 'description', 'color', 'final_score', 'letter_grade'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
    }
    if (!array_key_exists('color', $raw) || trim((string) $raw['color']) === '') {
        $raw['color'] = '#8b5cf6';
    }
    $input = new Input($raw);
    $input->int('semester_id', 1, null, true)
        ->int('teacher_id')
        ->string('code', 30, true, 2)
        ->string('name', 160, true, 2)
        ->int('credits', 0, 12, false, 3)
        ->string('description', 2000)
        ->string('color', 9, true)
        ->number('final_score', 0, 100)
        ->enum('letter_grade', LETTER_GRADES);

    $data = validate_input_or_fail($input);
    if (!preg_match('/^#[0-9a-fA-F]{6}$/', (string) $data['color'])) {
        $input->addError('color', 'Color must be a hex value such as #8b5cf6.');
    }

    $semester = fetch_one(
        'SELECT s.id FROM semesters s JOIN academic_years y ON y.id = s.academic_year_id WHERE s.id = :id AND y.user_id = :user_id',
        ['id' => $data['semester_id'], 'user_id' => $userId]
    );
    if ($semester === null) {
        $input->addError('semester_id', 'The selected semester was not found.');
    }

    if ($data['teacher_id'] !== null && !owns_row('teachers', (int) $data['teacher_id'], $userId)) {
        $input->addError('teacher_id', 'The selected teacher was not found.');
    }

    $ignoreId = $existing !== null ? (int) $existing['id'] : null;
    $duplicate = fetch_one(
        'SELECT id FROM subjects WHERE semester_id = :semester_id AND LOWER(code) = LOWER(:code)',
        ['semester_id' => $data['semester_id'], 'code' => $data['code']]
    );
    if ($duplicate !== null && (int) $duplicate['id'] !== $ignoreId) {
        $input->addError('code', 'This subject code already exists in the selected semester.');
    }

    return validate_input_or_fail($input);
}

function subject_base_select(): string
{
    return 'SELECT sub.id, sub.semester_id, sub.teacher_id, sub.code, sub.name, sub.credits, sub.description, sub.color,
                   sub.final_score::float AS final_score, sub.letter_grade, sub.created_at, sub.updated_at,
                   t.name AS teacher_name, t.email AS teacher_email,
                   s.semester_number, s.title AS semester_title, s.status AS semester_status,
                   s.academic_year_id, y.year_number, y.title AS year_title,
                   (SELECT COUNT(*)::int FROM assignments a WHERE a.subject_id = sub.id) AS assignment_count,
                   (SELECT COUNT(*)::int FROM class_schedules cs WHERE cs.subject_id = sub.id)::int AS schedule_count,
                   (SELECT COUNT(*)::int FROM grades g WHERE g.subject_id = sub.id)::int AS grade_count,
                   (SELECT COALESCE(AVG((g.score / g.max_score) * 100), 0)::float FROM grades g WHERE g.subject_id = sub.id) AS grade_average
              FROM subjects sub
              JOIN semesters s ON s.id = sub.semester_id
              JOIN academic_years y ON y.id = s.academic_year_id
              LEFT JOIN teachers t ON t.id = sub.teacher_id';
}

$router->get('/api/subjects', function (): void {
    $userId = require_auth();

    $sql = subject_base_select() . ' WHERE sub.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($semesterId = query_int('semester_id')) !== null) {
        $sql .= ' AND sub.semester_id = :semester_id';
        $params['semester_id'] = $semesterId;
    }
    if (($yearId = query_int('academic_year_id')) !== null) {
        $sql .= ' AND s.academic_year_id = :year_id';
        $params['year_id'] = $yearId;
    }
    if (($teacherId = query_int('teacher_id')) !== null) {
        $sql .= ' AND sub.teacher_id = :teacher_id';
        $params['teacher_id'] = $teacherId;
    }
    if (($search = query_str('search')) !== null) {
        $sql .= ' AND (sub.code ILIKE :search OR sub.name ILIKE :search OR t.name ILIKE :search)';
        $params['search'] = like_pattern($search);
    }
    $sql .= ' ORDER BY y.year_number ASC, s.semester_number ASC, sub.code ASC';

    json_response(fetch_all($sql, $params));
});

$router->post('/api/subjects', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_subject_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO subjects (user_id, semester_id, teacher_id, code, name, credits, description, color, final_score, letter_grade)
         VALUES (:user_id, :semester_id, :teacher_id, :code, :name, :credits, :description, :color, :final_score, :letter_grade)
         RETURNING id',
        [
            'user_id'      => $userId,
            'semester_id'  => $data['semester_id'],
            'teacher_id'   => $data['teacher_id'],
            'code'         => strtoupper($data['code']),
            'name'         => $data['name'],
            'credits'      => $data['credits'],
            'description'  => $data['description'],
            'color'        => $data['color'],
            'final_score'  => $data['final_score'],
            'letter_grade' => $data['letter_grade'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(subject_base_select() . ' WHERE sub.id = :id', ['id' => $id]), 201);
});

$router->get('/api/subjects/{id}', function (int $id): void {
    $userId = require_auth();
    $subject = fetch_one(subject_base_select() . ' WHERE sub.id = :id AND sub.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($subject === null) {
        fail('Subject not found.', 404);
    }
    $subject['grades'] = fetch_all(
        'SELECT id, subject_id, title, grade_type, score::float AS score, max_score::float AS max_score, weight::float AS weight,
                recorded_at, notes, created_at
           FROM grades WHERE subject_id = :subject_id ORDER BY recorded_at DESC NULLS LAST, id DESC',
        ['subject_id' => $id]
    );
    $subject['assignments'] = fetch_all(
        "SELECT id, title, category, deadline, priority, status, completed_at,
                CASE WHEN status <> 'completed' AND deadline < NOW() THEN 'overdue' ELSE status END AS effective_status
           FROM assignments WHERE subject_id = :subject_id AND user_id = :user_id
          ORDER BY deadline ASC",
        ['subject_id' => $id, 'user_id' => $userId]
    );
    json_response($subject);
});

$router->put('/api/subjects/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('subjects', $id, $userId, 'Subject');
    $input = new Input(json_input());
    $data = validate_subject_payload($input, $userId, $existing);

    run_sql(
        'UPDATE subjects
            SET semester_id = :semester_id, teacher_id = :teacher_id, code = :code, name = :name,
                credits = :credits, description = :description, color = :color,
                final_score = :final_score, letter_grade = :letter_grade, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'semester_id'  => $data['semester_id'],
            'teacher_id'   => $data['teacher_id'],
            'code'         => strtoupper($data['code']),
            'name'         => $data['name'],
            'credits'      => $data['credits'],
            'description'  => $data['description'],
            'color'        => $data['color'],
            'final_score'  => $data['final_score'],
            'letter_grade' => $data['letter_grade'],
            'id'           => $id,
            'user_id'      => $userId,
        ]
    );
    // Keep schedules pointing at the subject's (possibly new) semester.
    run_sql('UPDATE class_schedules SET semester_id = :semester_id, updated_at = NOW() WHERE subject_id = :subject_id', [
        'semester_id' => $data['semester_id'],
        'subject_id'  => $id,
    ]);

    json_response(fetch_one(subject_base_select() . ' WHERE sub.id = :id', ['id' => $id]));
});

$router->delete('/api/subjects/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('subjects', $id, $userId, 'Subject');

    // Assignments are kept by the FK (subject_id -> NULL); clean up their files first.
    $assignments = fetch_all('SELECT id FROM assignments WHERE subject_id = :subject_id AND user_id = :user_id', [
        'subject_id' => $id,
        'user_id'    => $userId,
    ]);
    foreach ($assignments as $row) {
        delete_attachments_for('assignment', (int) $row['id'], $userId);
    }

    run_sql('DELETE FROM subjects WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Subject deleted. Related assignments are kept without a subject.']);
});