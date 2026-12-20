<?php
declare(strict_types=1);

/**
 * Academic journey: academic years, semesters and manual progression.
 *
 *   GET    /api/academic-years
 *   POST   /api/academic-years
 *   GET    /api/academic-years/{id}
 *   PUT    /api/academic-years/{id}
 *   DELETE /api/academic-years/{id}
 *   POST   /api/academic-years/{id}/activate      manual progression
 *   PUT    /api/semesters/{id}
 *   POST   /api/semesters/{id}/status             manual semester progression
 */

const YEAR_STATUSES = ['upcoming', 'active', 'completed'];
const SEMESTER_STATUSES = ['upcoming', 'active', 'completed'];

/**
 * Loads years with nested semesters + summary statistics.
 */
function load_academic_years(int $userId): array
{
    $years = fetch_all(
        'SELECT id, year_number, title, start_date, end_date, status, description, created_at, updated_at
           FROM academic_years
          WHERE user_id = :user_id
          ORDER BY year_number ASC',
        ['user_id' => $userId]
    );
    if ($years === []) {
        return [];
    }

    $semesters = fetch_all(
        'SELECT s.id, s.academic_year_id, s.semester_number, s.title, s.start_date, s.end_date, s.status,
                COUNT(DISTINCT sub.id)::int AS subject_count,
                COALESCE(SUM(sub.credits), 0)::int AS credits,
                COUNT(sub.final_score)::int AS graded_count,
                AVG(sub.final_score)::float AS average_score
           FROM semesters s
           JOIN academic_years y ON y.id = s.academic_year_id
           LEFT JOIN subjects sub ON sub.semester_id = s.id
          WHERE y.user_id = :user_id
          GROUP BY s.id
          ORDER BY s.semester_number ASC',
        ['user_id' => $userId]
    );

    $achievementCounts = fetch_all(
        'SELECT academic_year_id, COUNT(*)::int AS c FROM achievements WHERE user_id = :user_id GROUP BY academic_year_id',
        ['user_id' => $userId]
    );
    $achMap = [];
    foreach ($achievementCounts as $row) {
        $achMap[(int) $row['academic_year_id']] = (int) $row['c'];
    }

    $byYear = [];
    foreach ($semesters as $semester) {
        $byYear[(int) $semester['academic_year_id']][] = $semester;
    }

    foreach ($years as &$year) {
        $year['id'] = (int) $year['id'];
        $year['year_number'] = (int) $year['year_number'];
        $year['semesters'] = $byYear[$year['id']] ?? [];
        $year['achievement_count'] = $achMap[$year['id']] ?? 0;

        $credits = 0;
        $weightedSum = 0.0;
        $gradedCredits = 0;
        foreach ($year['semesters'] as $semester) {
            $credits += (int) $semester['credits'];
            if ($semester['graded_count'] > 0 && $semester['average_score'] !== null) {
                $weightedSum += (float) $semester['average_score'] * (int) $semester['credits'];
                $gradedCredits += (int) $semester['credits'];
            }
        }
        $year['total_credits'] = $credits;
        $year['average_score'] = $gradedCredits > 0 ? round($weightedSum / $gradedCredits, 2) : null;
    }
    unset($year);

    return $years;
}

function validate_year_payload(Input $input, int $userId, ?array $existing = null): array
{
    if ($existing !== null) {
        // Partial update: missing fields keep their stored values.
        $raw = json_input();
        foreach (['year_number', 'title', 'start_date', 'end_date', 'status', 'description'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->int('year_number', 1, 4, true)
            ->string('title', 140, true, 2)
            ->date('start_date')
            ->date('end_date')
            ->enum('status', YEAR_STATUSES, false, $existing['status'])
            ->string('description', 2000);
    } else {
        $input->int('year_number', 1, 4, true)
            ->string('title', 140, true, 2)
            ->date('start_date')
            ->date('end_date')
            ->enum('status', YEAR_STATUSES, false, 'upcoming')
            ->string('description', 2000);
    }

    $data = validate_input_or_fail($input);
    if ($data['start_date'] !== null && $data['end_date'] !== null && $data['end_date'] < $data['start_date']) {
        $input->addError('end_date', 'End date must be after the start date.');
    }
    $ignoreId = $existing !== null ? (int) $existing['id'] : null;
    $duplicate = fetch_one(
        'SELECT id FROM academic_years WHERE user_id = :user_id AND year_number = :year_number',
        ['user_id' => $userId, 'year_number' => $data['year_number']]
    );
    if ($duplicate !== null && (int) $duplicate['id'] !== $ignoreId) {
        $input->addError('year_number', 'Year ' . $data['year_number'] . ' already exists in your journey.');
    }
    return validate_input_or_fail($input);
}

/**
 * Makes a year (and optionally one of its semesters) the active one, closing
 * earlier active items so only one thing is "current" at a time.
 */
function activate_year(PDO $pdo, int $userId, int $yearId, ?int $semesterId = null): void
{
    $year = owned_row('academic_years', $yearId, $userId, 'Academic year');

    // Callers such as the semester-status endpoint may already have opened a
    // transaction; only commit when we own it.
    $ownTransaction = !$pdo->inTransaction();
    if ($ownTransaction) {
        $pdo->beginTransaction();
    }
    try {
        // Earlier years that were still active become completed.
        run_sql(
            "UPDATE academic_years
                SET status = 'completed', updated_at = NOW()
              WHERE user_id = :user_id AND id <> :id AND status = 'active' AND year_number < :year_number",
            ['user_id' => $userId, 'id' => $yearId, 'year_number' => $year['year_number']]
        );
        run_sql(
            "UPDATE academic_years SET status = 'active', updated_at = NOW() WHERE id = :id AND user_id = :user_id",
            ['id' => $yearId, 'user_id' => $userId]
        );

        // All semesters in this year: pick the active one.
        $semesters = fetch_all(
            'SELECT id, semester_number FROM semesters WHERE academic_year_id = :year_id ORDER BY semester_number ASC',
            ['year_id' => $yearId]
        );
        $activeSemesterId = $semesterId;
        if ($activeSemesterId === null && $semesters !== []) {
            $activeSemesterId = (int) $semesters[0]['id'];
        }
        foreach ($semesters as $semester) {
            $semId = (int) $semester['id'];
            if ($semId === $activeSemesterId) {
                run_sql("UPDATE semesters SET status = 'active', updated_at = NOW() WHERE id = :id", ['id' => $semId]);
            } elseif ($activeSemesterId !== null) {
                $target = fetch_one('SELECT semester_number FROM semesters WHERE id = :id', ['id' => $activeSemesterId]);
                $newStatus = (int) $semester['semester_number'] < (int) $target['semester_number'] ? 'completed' : 'upcoming';
                run_sql('UPDATE semesters SET status = :status, updated_at = NOW() WHERE id = :id', ['status' => $newStatus, 'id' => $semId]);
            }
        }
        if ($ownTransaction) {
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($ownTransaction && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

$router->get('/api/academic-years', function (): void {
    $userId = require_auth();
    json_response(load_academic_years($userId));
});

$router->post('/api/academic-years', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_year_payload($input, $userId);

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = run_sql(
            'INSERT INTO academic_years (user_id, year_number, title, start_date, end_date, status, description)
             VALUES (:user_id, :year_number, :title, :start_date, :end_date, :status, :description)
             RETURNING id',
            [
                'user_id'     => $userId,
                'year_number' => $data['year_number'],
                'title'       => $data['title'],
                'start_date'  => $data['start_date'],
                'end_date'    => $data['end_date'],
                'status'      => $data['status'],
                'description' => $data['description'],
            ]
        );
        $yearId = (int) $stmt->fetchColumn();

        // Every academic year contains Semester 1 and Semester 2.
        foreach ([1, 2] as $number) {
            run_sql(
                'INSERT INTO semesters (academic_year_id, semester_number, title, status) VALUES (:year_id, :number, :title, :status)',
                [
                    'year_id' => $yearId,
                    'number'  => $number,
                    'title'   => 'Semester ' . $number,
                    'status'  => $data['status'] === 'completed' ? 'completed' : ($data['status'] === 'active' && $number === 1 ? 'active' : 'upcoming'),
                ]
            );
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    if ($data['status'] === 'active') {
        activate_year(db(), $userId, $yearId);
    }

    $years = load_academic_years($userId);
    foreach ($years as $year) {
        if ($year['id'] === $yearId) {
            json_response($year, 201);
        }
    }
    fail('Academic year was created but could not be loaded.', 500);
});

$router->get('/api/academic-years/{id}', function (int $id): void {
    $userId = require_auth();
    $years = load_academic_years($userId);
    foreach ($years as $year) {
        if ($year['id'] !== $id) {
            continue;
        }
        $year['achievements'] = fetch_all(
            'SELECT id, academic_year_id, semester_id, title, description, category, achieved_date, created_at
               FROM achievements WHERE academic_year_id = :year_id AND user_id = :user_id
              ORDER BY achieved_date DESC NULLS LAST, id DESC',
            ['year_id' => $id, 'user_id' => $userId]
        );
        $year['subjects'] = fetch_all(
            'SELECT sub.id, sub.code, sub.name, sub.credits, sub.color, sub.final_score::float AS final_score, sub.letter_grade,
                    sub.semester_id, s.semester_number, t.name AS teacher_name
               FROM subjects sub
               JOIN semesters s ON s.id = sub.semester_id
               LEFT JOIN teachers t ON t.id = sub.teacher_id
              WHERE s.academic_year_id = :year_id AND sub.user_id = :user_id
              ORDER BY s.semester_number ASC, sub.code ASC',
            ['year_id' => $id, 'user_id' => $userId]
        );
        $year['project_count'] = (int) fetch_one(
            'SELECT COUNT(*)::int AS c FROM projects p
               JOIN subjects sub ON sub.id = p.subject_id
               JOIN semesters s ON s.id = sub.semester_id
              WHERE s.academic_year_id = :year_id AND p.user_id = :user_id',
            ['year_id' => $id, 'user_id' => $userId]
        )['c'];
        $year['assignment_count'] = (int) fetch_one(
            'SELECT COUNT(*)::int AS c FROM assignments a
               JOIN subjects sub ON sub.id = a.subject_id
               JOIN semesters s ON s.id = sub.semester_id
              WHERE s.academic_year_id = :year_id AND a.user_id = :user_id',
            ['year_id' => $id, 'user_id' => $userId]
        )['c'];
        json_response($year);
    }
    fail('Academic year not found.', 404);
});

$router->put('/api/academic-years/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('academic_years', $id, $userId, 'Academic year');
    $input = new Input(json_input());
    $data = validate_year_payload($input, $userId, $existing);

    run_sql(
        'UPDATE academic_years
            SET year_number = :year_number, title = :title, start_date = :start_date, end_date = :end_date,
                status = :status, description = :description, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'year_number' => $data['year_number'],
            'title'       => $data['title'],
            'start_date'  => $data['start_date'],
            'end_date'    => $data['end_date'],
            'status'      => $data['status'],
            'description' => $data['description'],
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );

    if ($data['status'] === 'active') {
        activate_year(db(), $userId, $id);
    }

    $years = load_academic_years($userId);
    foreach ($years as $year) {
        if ($year['id'] === $id) {
            json_response($year);
        }
    }
    fail('Academic year not found.', 404);
});

$router->delete('/api/academic-years/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('academic_years', $id, $userId, 'Academic year');

    // Collect attachment entity ids that will be removed by cascade so files can be cleaned up.
    $assignments = fetch_all(
        'SELECT a.id FROM assignments a JOIN subjects sub ON sub.id = a.subject_id
           JOIN semesters s ON s.id = sub.semester_id WHERE s.academic_year_id = :yid AND a.user_id = :uid',
        ['yid' => $id, 'uid' => $userId]
    );
    foreach ($assignments as $row) {
        delete_attachments_for('assignment', (int) $row['id'], $userId);
    }
    $projects = fetch_all(
        'SELECT p.id FROM projects p JOIN subjects sub ON sub.id = p.subject_id
           JOIN semesters s ON s.id = sub.semester_id WHERE s.academic_year_id = :yid AND p.user_id = :uid',
        ['yid' => $id, 'uid' => $userId]
    );
    foreach ($projects as $row) {
        delete_attachments_for('project', (int) $row['id'], $userId);
    }

    run_sql('DELETE FROM academic_years WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Academic year deleted.']);
});

$router->post('/api/academic-years/{id}/activate', function (int $id): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->int('semester_id');
    $data = validate_input_or_fail($input);

    $semesterId = $data['semester_id'] ?? null;
    if ($semesterId !== null) {
        $semester = fetch_one('SELECT * FROM semesters WHERE id = :id', ['id' => $semesterId]);
        if ($semester === null || (int) $semester['academic_year_id'] !== $id) {
            fail('The selected semester does not belong to this academic year.', 422, ['semester_id' => 'Invalid semester.']);
        }
    }

    activate_year(db(), $userId, $id, $semesterId !== null ? (int) $semesterId : null);

    foreach (load_academic_years($userId) as $year) {
        if ($year['id'] === $id) {
            json_response(['message' => 'Academic progression updated.', 'year' => $year]);
        }
    }
    fail('Academic year not found.', 404);
});

$router->put('/api/semesters/{id}', function (int $id): void {
    $userId = require_auth();
    $semester = fetch_one(
        'SELECT s.* FROM semesters s JOIN academic_years y ON y.id = s.academic_year_id WHERE s.id = :id AND y.user_id = :user_id',
        ['id' => $id, 'user_id' => $userId]
    );
    if ($semester === null) {
        fail('Semester not found.', 404);
    }

    $raw = json_input();
    foreach (['title', 'start_date', 'end_date', 'status'] as $field) {
        if (!array_key_exists($field, $raw)) {
            $raw[$field] = $semester[$field];
        }
    }
    $input = new Input($raw);
    $input->string('title', 100, true, 2)
        ->date('start_date')
        ->date('end_date')
        ->enum('status', SEMESTER_STATUSES, false, $semester['status']);
    $data = validate_input_or_fail($input);

    if ($data['start_date'] !== null && $data['end_date'] !== null && $data['end_date'] < $data['start_date']) {
        fail('End date must be after the start date.', 422, ['end_date' => 'End date must be after the start date.']);
    }

    run_sql(
        'UPDATE semesters SET title = :title, start_date = :start_date, end_date = :end_date, status = :status, updated_at = NOW() WHERE id = :id',
        [
            'title'      => $data['title'],
            'start_date' => $data['start_date'],
            'end_date'   => $data['end_date'],
            'status'     => $data['status'],
            'id'         => $id,
        ]
    );
    json_response(fetch_one('SELECT * FROM semesters WHERE id = :id', ['id' => $id]));
});

$router->post('/api/semesters/{id}/status', function (int $id): void {
    $userId = require_auth();
    $semester = fetch_one(
        'SELECT s.*, y.year_number FROM semesters s JOIN academic_years y ON y.id = s.academic_year_id WHERE s.id = :id AND y.user_id = :user_id',
        ['id' => $id, 'user_id' => $userId]
    );
    if ($semester === null) {
        fail('Semester not found.', 404);
    }
    $input = new Input(json_input());
    $input->enum('status', SEMESTER_STATUSES, true);
    $data = validate_input_or_fail($input);

    $pdo = db();
    $pdo->beginTransaction();
    try {
        if ($data['status'] === 'active') {
            // Activating a semester makes its year the current year. Earlier
            // semesters in that year become completed, later ones upcoming.
            activate_year($pdo, $userId, (int) $semester['academic_year_id'], $id);
        } else {
            run_sql('UPDATE semesters SET status = :status, updated_at = NOW() WHERE id = :id', ['status' => $data['status'], 'id' => $id]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    json_response(['message' => 'Semester status updated.']);
});