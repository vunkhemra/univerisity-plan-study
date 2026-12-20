<?php
declare(strict_types=1);

/**
 * Detailed grade entries per subject (quizzes, midterms, finals, ...).
 *
 *   GET    /api/grades?subject_id=
 *   POST   /api/grades
 *   PUT    /api/grades/{id}
 *   DELETE /api/grades/{id}
 */

const GRADE_TYPES = ['assignment', 'quiz', 'midterm', 'final', 'project', 'other'];

function grade_select(): string
{
    return 'SELECT g.id, g.subject_id, g.title, g.grade_type, g.score::float AS score, g.max_score::float AS max_score,
                   g.weight::float AS weight, g.recorded_at, g.notes, g.created_at, g.updated_at,
                   ROUND((g.score / g.max_score) * 100, 2)::float AS percentage,
                   sub.code AS subject_code, sub.name AS subject_name
              FROM grades g
              JOIN subjects sub ON sub.id = g.subject_id';
}

function validate_grade_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->int('subject_id', 1, null, true)
        ->string('title', 160, true, 2)
        ->enum('grade_type', GRADE_TYPES, false, 'assignment')
        ->number('score', 0, 1000, true)
        ->number('max_score', 1, 1000, false, 100.0)
        ->number('weight', 0, 100, false, 0.0)
        ->date('recorded_at')
        ->string('notes', 1000);

    if ($existing !== null) {
        // Missing fields on update keep the stored values.
        $raw = json_input();
        if (!array_key_exists('subject_id', $raw)) {
            $raw['subject_id'] = $existing['subject_id'];
        }
        if (!array_key_exists('title', $raw)) {
            $raw['title'] = $existing['title'];
        }
        if (!array_key_exists('grade_type', $raw)) {
            $raw['grade_type'] = $existing['grade_type'];
        }
        if (!array_key_exists('score', $raw)) {
            $raw['score'] = $existing['score'];
        }
        if (!array_key_exists('max_score', $raw)) {
            $raw['max_score'] = $existing['max_score'];
        }
        if (!array_key_exists('weight', $raw)) {
            $raw['weight'] = $existing['weight'];
        }
        $input = new Input($raw);
        $input->int('subject_id', 1, null, true)
            ->string('title', 160, true, 2)
            ->enum('grade_type', GRADE_TYPES, false, $existing['grade_type'])
            ->number('score', 0, 1000, true)
            ->number('max_score', 1, 1000, false, 100.0)
            ->number('weight', 0, 100, false, 0.0)
            ->date('recorded_at')
            ->string('notes', 1000);
    }

    $data = validate_input_or_fail($input);
    if ($data['score'] > $data['max_score']) {
        $input->addError('score', 'Score cannot be greater than the maximum score.');
    }
    if (!owns_row('subjects', (int) $data['subject_id'], $userId)) {
        $input->addError('subject_id', 'The selected subject was not found.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/grades', function (): void {
    $userId = require_auth();
    $sql = grade_select() . ' WHERE sub.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($subjectId = query_int('subject_id')) !== null) {
        $sql .= ' AND g.subject_id = :subject_id';
        $params['subject_id'] = $subjectId;
    }
    $sql .= ' ORDER BY g.recorded_at DESC NULLS LAST, g.id DESC';
    json_response(fetch_all($sql, $params));
});

$router->post('/api/grades', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_grade_payload($input, $userId);

    $stmt = run_sql(
        'INSERT INTO grades (user_id, subject_id, title, grade_type, score, max_score, weight, recorded_at, notes)
         VALUES (:user_id, :subject_id, :title, :grade_type, :score, :max_score, :weight, :recorded_at, :notes)
         RETURNING id',
        [
            'user_id'     => $userId,
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'grade_type'  => $data['grade_type'],
            'score'       => $data['score'],
            'max_score'   => $data['max_score'],
            'weight'      => $data['weight'],
            'recorded_at' => $data['recorded_at'],
            'notes'       => $data['notes'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one(grade_select() . ' WHERE g.id = :id', ['id' => $id]), 201);
});

$router->put('/api/grades/{id}', function (int $id): void {
    $userId = require_auth();
    $row = owned_row('grades', $id, $userId, 'Grade');
    $input = new Input(json_input());
    $data = validate_grade_payload($input, $userId, $row);

    run_sql(
        'UPDATE grades
            SET subject_id = :subject_id, title = :title, grade_type = :grade_type, score = :score,
                max_score = :max_score, weight = :weight, recorded_at = :recorded_at, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'subject_id'  => $data['subject_id'],
            'title'       => $data['title'],
            'grade_type'  => $data['grade_type'],
            'score'       => $data['score'],
            'max_score'   => $data['max_score'],
            'weight'      => $data['weight'],
            'recorded_at' => $data['recorded_at'],
            'notes'       => $data['notes'],
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );
    json_response(fetch_one(grade_select() . ' WHERE g.id = :id', ['id' => $id]));
});

$router->delete('/api/grades/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('grades', $id, $userId, 'Grade');
    run_sql('DELETE FROM grades WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Grade deleted.']);
});