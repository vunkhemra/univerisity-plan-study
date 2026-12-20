<?php
declare(strict_types=1);

/**
 * Academic achievements shown on the journey timeline.
 *
 *   GET    /api/achievements?academic_year_id=
 *   POST   /api/achievements
 *   PUT    /api/achievements/{id}
 *   DELETE /api/achievements/{id}
 */

const ACHIEVEMENT_CATEGORIES = ['award', 'scholarship', 'certification', 'honor', 'competition', 'other'];

$router->get('/api/achievements', function (): void {
    $userId = require_auth();
    $sql = 'SELECT a.id, a.academic_year_id, a.semester_id, a.title, a.description, a.category, a.achieved_date, a.created_at,
                   y.year_number, s.semester_number
              FROM achievements a
              JOIN academic_years y ON y.id = a.academic_year_id
              LEFT JOIN semesters s ON s.id = a.semester_id
             WHERE a.user_id = :user_id';
    $params = ['user_id' => $userId];
    if (($yearId = query_int('academic_year_id')) !== null) {
        $sql .= ' AND a.academic_year_id = :year_id';
        $params['year_id'] = $yearId;
    }
    $sql .= ' ORDER BY y.year_number ASC, a.achieved_date DESC NULLS LAST, a.id DESC';
    json_response(fetch_all($sql, $params));
});

$router->post('/api/achievements', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->int('academic_year_id', 1, null, true)
        ->int('semester_id')
        ->string('title', 200, true, 2)
        ->string('description', 2000)
        ->enum('category', ACHIEVEMENT_CATEGORIES, false, 'award')
        ->date('achieved_date');
    $data = validate_input_or_fail($input);

    if (!owns_row('academic_years', (int) $data['academic_year_id'], $userId)) {
        $input->addError('academic_year_id', 'The selected academic year was not found.');
    }
    if ($data['semester_id'] !== null) {
        $semester = fetch_one('SELECT * FROM semesters WHERE id = :id', ['id' => $data['semester_id']]);
        if ($semester === null || (int) $semester['academic_year_id'] !== (int) $data['academic_year_id']) {
            $input->addError('semester_id', 'The selected semester does not belong to that academic year.');
        }
    }
    $data = validate_input_or_fail($input);

    $stmt = run_sql(
        'INSERT INTO achievements (user_id, academic_year_id, semester_id, title, description, category, achieved_date)
         VALUES (:user_id, :academic_year_id, :semester_id, :title, :description, :category, :achieved_date) RETURNING id',
        [
            'user_id'          => $userId,
            'academic_year_id' => $data['academic_year_id'],
            'semester_id'      => $data['semester_id'],
            'title'            => $data['title'],
            'description'      => $data['description'],
            'category'         => $data['category'],
            'achieved_date'    => $data['achieved_date'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    json_response(fetch_one('SELECT * FROM achievements WHERE id = :id', ['id' => $id]), 201);
});

$router->put('/api/achievements/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('achievements', $id, $userId, 'Achievement');

    $raw = json_input();
    foreach (['academic_year_id', 'semester_id', 'title', 'description', 'category', 'achieved_date'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $existing[$field];
        }
    }
    $input = new Input($raw);
    $input->int('academic_year_id', 1, null, true)
        ->int('semester_id')
        ->string('title', 200, true, 2)
        ->string('description', 2000)
        ->enum('category', ACHIEVEMENT_CATEGORIES, false, $existing['category'])
        ->date('achieved_date');
    $data = validate_input_or_fail($input);

    if (!owns_row('academic_years', (int) $data['academic_year_id'], $userId)) {
        $input->addError('academic_year_id', 'The selected academic year was not found.');
    }
    if ($data['semester_id'] !== null) {
        $semester = fetch_one('SELECT * FROM semesters WHERE id = :id', ['id' => $data['semester_id']]);
        if ($semester === null || (int) $semester['academic_year_id'] !== (int) $data['academic_year_id']) {
            $input->addError('semester_id', 'The selected semester does not belong to that academic year.');
        }
    }
    $data = validate_input_or_fail($input);

    run_sql(
        'UPDATE achievements
            SET academic_year_id = :academic_year_id, semester_id = :semester_id, title = :title,
                description = :description, category = :category, achieved_date = :achieved_date, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'academic_year_id' => $data['academic_year_id'],
            'semester_id'      => $data['semester_id'],
            'title'            => $data['title'],
            'description'      => $data['description'],
            'category'         => $data['category'],
            'achieved_date'    => $data['achieved_date'],
            'id'               => $id,
            'user_id'          => $userId,
        ]
    );
    json_response(fetch_one('SELECT * FROM achievements WHERE id = :id', ['id' => $id]));
});

$router->delete('/api/achievements/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('achievements', $id, $userId, 'Achievement');
    run_sql('DELETE FROM achievements WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Achievement deleted.']);
});