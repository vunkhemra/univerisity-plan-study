<?php
declare(strict_types=1);

/**
 * Dashboard summary - one request that powers the home dashboard.
 *
 *   GET /api/dashboard
 */

$router->get('/api/dashboard', function (): void {
    $userId = require_auth();

    $user = fetch_one(
        'SELECT id, name, email, university, major, student_id, year_level, phone, location, bio
           FROM users WHERE id = :id',
        ['id' => $userId]
    );

    // Current academic year: the active one, otherwise the latest by number.
    $currentYear = fetch_one(
        "SELECT id, year_number, title, status, start_date, end_date, description
           FROM academic_years
          WHERE user_id = :user_id
          ORDER BY (status = 'active') DESC, year_number DESC
          LIMIT 1",
        ['user_id' => $userId]
    );
    if ($currentYear !== null) {
        $currentYear['id'] = (int) $currentYear['id'];
        $currentYear['year_number'] = (int) $currentYear['year_number'];
    }

    $currentSemester = null;
    if ($currentYear !== null) {
        $currentSemester = fetch_one(
            "SELECT id, academic_year_id, semester_number, title, status, start_date, end_date
               FROM semesters
              WHERE academic_year_id = :year_id
              ORDER BY (status = 'active') DESC, semester_number ASC
              LIMIT 1",
            ['year_id' => $currentYear['id']]
        );
        if ($currentSemester !== null) {
            $currentSemester['id'] = (int) $currentSemester['id'];
            $currentSemester['academic_year_id'] = (int) $currentSemester['academic_year_id'];
            $currentSemester['semester_number'] = (int) $currentSemester['semester_number'];
        }
    }

    // Today's schedule comes from the current semester.
    $todayClasses = [];
    if ($currentSemester !== null) {
        $todayClasses = fetch_all(
            'SELECT cs.id, cs.subject_id, cs.day_of_week, cs.start_time, cs.end_time, cs.classroom,
                    COALESCE(NULLIF(cs.teacher_name, \'\'), t.name) AS teacher_display,
                    sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color
               FROM class_schedules cs
               JOIN subjects sub ON sub.id = cs.subject_id
               LEFT JOIN teachers t ON t.id = sub.teacher_id
              WHERE cs.user_id = :user_id
                AND cs.semester_id = :semester_id
                AND cs.day_of_week = CAST(EXTRACT(DOW FROM NOW()) AS integer)
              ORDER BY cs.start_time ASC',
            ['user_id' => $userId, 'semester_id' => $currentSemester['id']]
        );
    }

    // Assignment statistics (effective status includes "overdue").
    $assignmentCounts = fetch_one(
        "SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'pending' AND deadline >= NOW())::int AS pending,
                COUNT(*) FILTER (WHERE status = 'in_progress' AND deadline >= NOW())::int AS in_progress,
                COUNT(*) FILTER (WHERE status <> 'completed' AND deadline < NOW())::int AS overdue
           FROM assignments WHERE user_id = :user_id",
        ['user_id' => $userId]
    );

    $assignmentSelect = "SELECT a.id, a.subject_id, a.title, a.category, a.deadline, a.priority, a.status,
                                CASE WHEN a.status <> 'completed' AND a.deadline < NOW() THEN 'overdue' ELSE a.status END AS effective_status,
                                sub.code AS subject_code, sub.name AS subject_name, sub.color AS subject_color
                           FROM assignments a
                           LEFT JOIN subjects sub ON sub.id = a.subject_id
                          WHERE a.user_id = :user_id";

    $upcomingAssignments = fetch_all(
        $assignmentSelect . " AND a.status <> 'completed' AND a.deadline >= NOW()
                             ORDER BY a.deadline ASC LIMIT 5",
        ['user_id' => $userId]
    );

    $upcomingDeadlines = fetch_all(
        $assignmentSelect . " AND a.status <> 'completed'
                             ORDER BY a.deadline ASC LIMIT 6",
        ['user_id' => $userId]
    );

    $pendingHomework = fetch_one(
        "SELECT COUNT(*)::int AS count
           FROM assignments
          WHERE user_id = :user_id AND category = 'homework' AND status <> 'completed'",
        ['user_id' => $userId]
    )['count'];

    $homeworkItems = fetch_all(
        $assignmentSelect . " AND a.category = 'homework' AND a.status <> 'completed'
                             ORDER BY a.deadline ASC LIMIT 4",
        ['user_id' => $userId]
    );

    // Today's overdue items.
    $overdueAssignments = fetch_all(
        $assignmentSelect . " AND a.status <> 'completed' AND a.deadline < NOW()
                             ORDER BY a.deadline ASC LIMIT 5",
        ['user_id' => $userId]
    );

    // Projects that are currently being worked on.
    $activeProjects = fetch_all(
        "SELECT p.id, p.title, p.status, p.progress, p.deadline,
                sub.code AS subject_code, sub.color AS subject_color
           FROM projects p
           LEFT JOIN subjects sub ON sub.id = p.subject_id
          WHERE p.user_id = :user_id AND p.status IN ('in_progress', 'planned')
          ORDER BY (p.status = 'in_progress') DESC, p.deadline ASC NULLS LAST LIMIT 5",
        ['user_id' => $userId]
    );

    // Study goals.
    $goals = fetch_all(
        "SELECT id, title, category, target_date, progress, status
           FROM study_goals WHERE user_id = :user_id AND status = 'active'
          ORDER BY target_date ASC NULLS LAST, id DESC LIMIT 5",
        ['user_id' => $userId]
    );

    // Today's study plan items.
    $todayPlans = fetch_all(
        "SELECT p.id, p.title, p.plan_type, p.category, p.start_time, p.end_time, p.status, p.priority, p.progress,
                sub.code AS subject_code, sub.color AS subject_color
           FROM study_plans p
           LEFT JOIN subjects sub ON sub.id = p.subject_id
          WHERE p.user_id = :user_id AND p.start_date <= CURRENT_DATE AND p.end_date >= CURRENT_DATE
          ORDER BY p.start_time ASC NULLS LAST, p.id ASC",
        ['user_id' => $userId]
    );

    // Upcoming incomplete reminders.
    $reminders = fetch_all(
        'SELECT id, title, notes, remind_at, is_done
           FROM reminders
          WHERE user_id = :user_id AND is_done = FALSE
          ORDER BY remind_at ASC LIMIT 5',
        ['user_id' => $userId]
    );

    // Academic progress overview.
    $creditStats = fetch_one(
        "SELECT COALESCE(SUM(sub.credits), 0)::int AS total_credits,
                COALESCE(SUM(sub.credits) FILTER (WHERE sub.final_score IS NOT NULL), 0)::int AS graded_credits,
                COALESCE(SUM((sub.credits * sub.final_score) / NULLIF(100, 0)) FILTER (WHERE sub.final_score IS NOT NULL), 0)::float AS quality_points,
                COALESCE(AVG(sub.final_score), 0)::float AS average_score,
                COUNT(*)::int AS subject_count
           FROM subjects sub
          WHERE sub.user_id = :user_id",
        ['user_id' => $userId]
    );
    $averageScore = $creditStats['graded_credits'] > 0
        ? round($creditStats['quality_points'] / $creditStats['graded_credits'] * 100, 2)
        : null;

    // Progress by year (for a compact overview list).
    $yearProgress = fetch_all(
        "SELECT y.id, y.year_number, y.title, y.status,
                COUNT(sub.id)::int AS subject_count,
                COALESCE(SUM(sub.credits), 0)::int AS credits,
                COUNT(sub.final_score)::int AS graded_count,
                AVG(sub.final_score)::float AS average_score
           FROM academic_years y
           LEFT JOIN semesters s ON s.academic_year_id = y.id
           LEFT JOIN subjects sub ON sub.semester_id = s.id
          WHERE y.user_id = :user_id
          GROUP BY y.id
          ORDER BY y.year_number ASC",
        ['user_id' => $userId]
    );

    $totalGoals = fetch_one(
        "SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
           FROM study_goals WHERE user_id = :user_id",
        ['user_id' => $userId]
    );

    $today = fetch_one(
        "SELECT CURRENT_DATE::text AS date, TRIM(TO_CHAR(NOW(), 'Day')) AS day_name, CAST(EXTRACT(DOW FROM NOW()) AS integer) AS day_of_week"
    );

    json_response([
        'user'                => $user,
        'today'               => $today,
        'current_year'        => $currentYear,
        'current_semester'    => $currentSemester,
        'today_classes'       => $todayClasses,
        'assignment_counts'   => $assignmentCounts,
        'upcoming_assignments' => $upcomingAssignments,
        'upcoming_deadlines'  => $upcomingDeadlines,
        'overdue_assignments' => $overdueAssignments,
        'pending_homework'    => (int) $pendingHomework,
        'homework_items'      => $homeworkItems,
        'active_projects'     => $activeProjects,
        'study_goals'         => $goals,
        'today_plans'         => $todayPlans,
        'reminders'           => $reminders,
        'academic_progress'   => [
            'total_credits'   => (int) $creditStats['total_credits'],
            'graded_credits'  => (int) $creditStats['graded_credits'],
            'average_score'   => $averageScore,
            'subject_count'   => (int) $creditStats['subject_count'],
            'years'           => $yearProgress,
        ],
        'goals_summary'       => [
            'total'     => (int) $totalGoals['total'],
            'completed' => (int) $totalGoals['completed'],
        ],
    ]);
});