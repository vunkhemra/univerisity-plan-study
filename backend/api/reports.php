<?php
declare(strict_types=1);

/**
 * Progress & reports analytics.
 *
 *   GET /api/reports
 *
 * Returns data shaped for Recharts on the frontend.
 */

$router->get('/api/reports', function (): void {
    $userId = require_auth();

    // 1. Assignment statistics by effective status.
    $statusCounts = fetch_one(
        "SELECT COUNT(*)::int AS pending,
                COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status <> 'completed' AND deadline < NOW())::int AS overdue,
                COUNT(*) FILTER (WHERE status = 'pending' AND deadline >= NOW())::int AS pending_ontime,
                COUNT(*)::int AS total
           FROM assignments WHERE user_id = :user_id",
        ['user_id' => $userId]
    );
    $assignmentByStatus = [
        ['name' => 'Pending',      'value' => (int) $statusCounts['pending_ontime'], 'key' => 'pending'],
        ['name' => 'In Progress',  'value' => (int) $statusCounts['in_progress'],   'key' => 'in_progress'],
        ['name' => 'Completed',    'value' => (int) $statusCounts['completed'],     'key' => 'completed'],
        ['name' => 'Overdue',      'value' => (int) $statusCounts['overdue'],       'key' => 'overdue'],
    ];

    // 2. Assignments by category.
    $rows = fetch_all(
        'SELECT category, COUNT(*)::int AS value FROM assignments WHERE user_id = :user_id GROUP BY category ORDER BY value DESC',
        ['user_id' => $userId]
    );
    $categoryLabels = ['individual' => 'Individual', 'group' => 'Group', 'homework' => 'Homework', 'project' => 'Project', 'exam' => 'Exam'];
    $assignmentByCategory = array_map(static fn (array $r): array => [
        'name'  => $categoryLabels[$r['category']] ?? ucfirst($r['category']),
        'key'   => $r['category'],
        'value' => (int) $r['value'],
    ], $rows);

    // 3. Completion trend: completed vs due per week for the last 8 weeks.
    $weeks = [];
    for ($i = 7; $i >= 0; $i--) {
        $start = (new DateTimeImmutable('monday this week'))->modify("-{$i} weeks")->format('Y-m-d');
        $end = (new DateTimeImmutable($start))->modify('+6 days')->format('Y-m-d');
        $weeks[] = ['start' => $start, 'end' => $end];
    }
    $completedPerWeek = fetch_all(
        "SELECT TO_CHAR(DATE_TRUNC('week', completed_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS week, COUNT(*)::int AS c
           FROM assignments
          WHERE user_id = :user_id AND status = 'completed' AND completed_at >= NOW() - INTERVAL '8 weeks'
          GROUP BY 1",
        ['user_id' => $userId]
    );
    $duePerWeek = fetch_all(
        "SELECT TO_CHAR(DATE_TRUNC('week', deadline AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS week, COUNT(*)::int AS c
           FROM assignments
          WHERE user_id = :user_id AND deadline >= NOW() - INTERVAL '8 weeks'
          GROUP BY 1",
        ['user_id' => $userId]
    );
    $completedMap = [];
    foreach ($completedPerWeek as $row) {
        $completedMap[$row['week']] = (int) $row['c'];
    }
    $dueMap = [];
    foreach ($duePerWeek as $row) {
        $dueMap[$row['week']] = (int) $row['c'];
    }
    $trend = [];
    foreach ($weeks as $week) {
        $label = (new DateTimeImmutable($week['start']))->format('M j');
        $trend[] = [
            'week'      => $label,
            'completed' => $completedMap[$week['start']] ?? 0,
            'due'       => $dueMap[$week['start']] ?? 0,
        ];
    }

    // 4. Subject grades (final score + credits).
    $subjectGrades = fetch_all(
        'SELECT sub.id, sub.code, sub.name, sub.credits, sub.color, sub.final_score::float AS final_score, sub.letter_grade,
                s.semester_number, y.year_number
           FROM subjects sub
           JOIN semesters s ON s.id = sub.semester_id
           JOIN academic_years y ON y.id = s.academic_year_id
          WHERE sub.user_id = :user_id
          ORDER BY y.year_number ASC, s.semester_number ASC, sub.code ASC',
        ['user_id' => $userId]
    );

    // 5. Semester performance.
    $semesterPerformance = fetch_all(
        'SELECT y.year_number, s.semester_number, s.id AS semester_id,
                ROUND(AVG(sub.final_score), 2)::float AS average_score,
                COALESCE(SUM(sub.credits), 0)::int AS credits,
                COUNT(sub.id)::int AS subject_count,
                COUNT(sub.final_score)::int AS graded_count
           FROM semesters s
           JOIN academic_years y ON y.id = s.academic_year_id
           LEFT JOIN subjects sub ON sub.semester_id = s.id
          WHERE y.user_id = :user_id
          GROUP BY y.year_number, s.semester_number, s.id
          ORDER BY y.year_number ASC, s.semester_number ASC',
        ['user_id' => $userId]
    );

    // 6. Academic year progress.
    $yearProgress = fetch_all(
        "SELECT y.id, y.year_number, y.title, y.status,
                COALESCE(SUM(sub.credits), 0)::int AS credits,
                COALESCE(SUM(sub.credits) FILTER (WHERE sub.final_score IS NOT NULL), 0)::int AS graded_credits,
                ROUND(AVG(sub.final_score), 2)::float AS average_score,
                COUNT(sub.id)::int AS subject_count,
                (SELECT COUNT(*)::int FROM assignments a JOIN subjects sub2 ON sub2.id = a.subject_id
                   JOIN semesters s2 ON s2.id = sub2.semester_id
                  WHERE s2.academic_year_id = y.id AND a.user_id = :user_id) AS assignment_count,
                (SELECT COUNT(*)::int FROM assignments a JOIN subjects sub2 ON sub2.id = a.subject_id
                   JOIN semesters s2 ON s2.id = sub2.semester_id
                  WHERE s2.academic_year_id = y.id AND a.user_id = :user_id AND a.status = 'completed') AS completed_assignments
           FROM academic_years y
           LEFT JOIN semesters s ON s.academic_year_id = y.id
           LEFT JOIN subjects sub ON sub.semester_id = s.id
          WHERE y.user_id = :user_id
          GROUP BY y.id
          ORDER BY y.year_number ASC",
        ['user_id' => $userId]
    );

    // 7. Study goal completion.
    $goals = fetch_all(
        "SELECT id, title, category, progress, status, target_date FROM study_goals
          WHERE user_id = :user_id ORDER BY (status = 'completed') ASC, progress DESC",
        ['user_id' => $userId]
    );
    $goalSummary = fetch_one(
        "SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'active')::int AS active,
                COUNT(*) FILTER (WHERE status = 'paused')::int AS paused,
                ROUND(AVG(progress), 0)::int AS average_progress
           FROM study_goals WHERE user_id = :user_id",
        ['user_id' => $userId]
    );

    // 8. Project progress.
    $projects = fetch_all(
        "SELECT p.id, p.title, p.status, p.progress, p.deadline, sub.code AS subject_code
           FROM projects p LEFT JOIN subjects sub ON sub.id = p.subject_id
          WHERE p.user_id = :user_id
          ORDER BY (p.status = 'completed') ASC, p.progress DESC",
        ['user_id' => $userId]
    );
    $projectSummary = fetch_one(
        "SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
                ROUND(AVG(progress), 0)::int AS average_progress
           FROM projects WHERE user_id = :user_id",
        ['user_id' => $userId]
    );

    // 9. Study planner completion by category.
    $planByCategory = fetch_all(
        "SELECT category, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
           FROM study_plans WHERE user_id = :user_id GROUP BY category ORDER BY total DESC",
        ['user_id' => $userId]
    );
    $planSummary = fetch_one(
        "SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
                COUNT(*) FILTER (WHERE status = 'planned')::int AS planned,
                COALESCE(SUM(EXTRACT(EPOCH FROM (end_time - start_time)) / 3600) FILTER (WHERE start_time IS NOT NULL AND end_time IS NOT NULL), 0)::float AS planned_hours
           FROM study_plans WHERE user_id = :user_id",
        ['user_id' => $userId]
    );

    // 10. Study time planned per subject (hours, from timed plans).
    $studyHoursBySubject = fetch_all(
        "SELECT COALESCE(sub.code, 'General') AS name, sub.color AS color,
                ROUND(COALESCE(SUM(EXTRACT(EPOCH FROM (p.end_time - p.start_time)) / 3600), 0)::numeric, 1)::float AS hours
           FROM study_plans p
           LEFT JOIN subjects sub ON sub.id = p.subject_id
          WHERE p.user_id = :user_id AND p.start_time IS NOT NULL AND p.end_time IS NOT NULL
          GROUP BY sub.code, sub.color
          ORDER BY hours DESC",
        ['user_id' => $userId]
    );

    // 11. Tuition payment summary.
    $paymentSummary = fetch_one(
        "SELECT COUNT(*)::int AS transactions,
                COUNT(*) FILTER (WHERE t.verification_status = 'verified')::int AS verified,
                COUNT(*) FILTER (WHERE t.verification_status = 'pending')::int AS pending,
                COUNT(*) FILTER (WHERE t.verification_status = 'rejected')::int AS rejected,
                COALESCE(SUM(t.amount), 0)::float AS total_paid,
                COALESCE(SUM(t.amount) FILTER (WHERE t.verification_status = 'verified'), 0)::float AS verified_paid
           FROM transactions t WHERE t.user_id = :user_id",
        ['user_id' => $userId]
    );
    $tuitionTotals = fetch_one(
        'SELECT COALESCE(SUM(tuition_amount), 0)::float AS total_tuition FROM enrollments WHERE user_id = :user_id',
        ['user_id' => $userId]
    );

    // 12. Overall academic summary.
    $overall = fetch_one(
        "SELECT COALESCE(SUM(credits), 0)::int AS total_credits,
                COALESCE(SUM(credits) FILTER (WHERE final_score IS NOT NULL), 0)::int AS graded_credits,
                ROUND(SUM(credits * final_score) FILTER (WHERE final_score IS NOT NULL) / NULLIF(SUM(credits) FILTER (WHERE final_score IS NOT NULL), 0), 2)::float AS weighted_average,
                COUNT(*)::int AS subject_count,
                COUNT(final_score)::int AS graded_subjects
           FROM subjects WHERE user_id = :user_id",
        ['user_id' => $userId]
    );
    $totalAssignments = (int) $statusCounts['total'];
    $completionRate = $totalAssignments > 0 ? round(((int) $statusCounts['completed'] / $totalAssignments) * 100, 1) : 0.0;

    json_response([
        'overall' => [
            'total_credits'     => (int) $overall['total_credits'],
            'graded_credits'    => (int) $overall['graded_credits'],
            'weighted_average'  => $overall['weighted_average'],
            'subject_count'     => (int) $overall['subject_count'],
            'graded_subjects'   => (int) $overall['graded_subjects'],
            'total_assignments' => $totalAssignments,
            'completed_assignments' => (int) $statusCounts['completed'],
            'completion_rate'   => $completionRate,
            'overdue_assignments' => (int) $statusCounts['overdue'],
            'pending_assignments' => (int) $statusCounts['pending_ontime'] + (int) $statusCounts['in_progress'],
        ],
        'assignments_by_status'   => $assignmentByStatus,
        'assignments_by_category' => $assignmentByCategory,
        'completion_trend'        => $trend,
        'subject_grades'          => $subjectGrades,
        'semester_performance'    => $semesterPerformance,
        'year_progress'           => $yearProgress,
        'goals'                   => $goals,
        'goals_summary'           => [
            'total'            => (int) $goalSummary['total'],
            'completed'        => (int) $goalSummary['completed'],
            'active'           => (int) $goalSummary['active'],
            'paused'           => (int) $goalSummary['paused'],
            'average_progress' => (int) $goalSummary['average_progress'],
        ],
        'projects'          => $projects,
        'project_summary'   => [
            'total'            => (int) $projectSummary['total'],
            'completed'        => (int) $projectSummary['completed'],
            'in_progress'      => (int) $projectSummary['in_progress'],
            'average_progress' => (int) $projectSummary['average_progress'],
        ],
        'plan_by_category'      => $planByCategory,
        'plan_summary'          => [
            'total'         => (int) $planSummary['total'],
            'completed'     => (int) $planSummary['completed'],
            'in_progress'   => (int) $planSummary['in_progress'],
            'planned'       => (int) $planSummary['planned'],
            'planned_hours' => round((float) $planSummary['planned_hours'], 1),
        ],
        'study_hours_by_subject' => $studyHoursBySubject,
        'payment_summary'        => [
            'transactions'    => (int) $paymentSummary['transactions'],
            'verified'        => (int) $paymentSummary['verified'],
            'pending'         => (int) $paymentSummary['pending'],
            'rejected'        => (int) $paymentSummary['rejected'],
            'total_paid'      => (float) $paymentSummary['total_paid'],
            'verified_paid'   => (float) $paymentSummary['verified_paid'],
            'total_tuition'   => (float) $tuitionTotals['total_tuition'],
        ],
    ]);
});