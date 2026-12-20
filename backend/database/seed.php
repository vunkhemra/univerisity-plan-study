<?php
declare(strict_types=1);

/**
 * Creates the PostgreSQL schema and loads a realistic demo dataset.
 *
 * Usage (from the university-hub folder):
 *   php backend/database/seed.php --reset     drop + recreate everything, then seed
 *   php backend/database/seed.php --schema    create schema only (no demo data)
 *
 * The demo data is generated relative to today's date so the dashboard always
 * has classes, upcoming deadlines, overdue tasks, study plans, etc.
 * All seeded facts are fictional sample data meant for UI previews.
 */

if (PHP_SAPI !== 'cli') {
    exit("This script can only be run from the command line.\n");
}

require dirname(__DIR__) . '/config/config.php';
require dirname(__DIR__) . '/config/database.php';

date_default_timezone_set((string) config('app.timezone', 'Asia/Bangkok'));

$options = $argv ?? [];
$reset = in_array('--reset', $options, true);
$schemaOnly = !$reset && in_array('--schema', $options, true);

$pdo = db();

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
if ($schemaOnly) {
    $sql = file_get_contents(__DIR__ . '/schema.sql');
    if ($sql === false) {
        fwrite(STDERR, "Could not read schema.sql\n");
        exit(1);
    }
    $pdo->exec($sql);
    echo "Schema created.\n";
    exit(0);
}

// With --reset (or on an empty database) rebuild from schema.sql.
$existingTables = (int) $pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users'")->fetchColumn();
if (!$reset && $existingTables > 0) {
    $users = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($users > 0) {
        fwrite(STDERR, "The database already has data. Re-run with --reset to wipe and reseed it.\n");
        exit(1);
    }
}
$pdo->exec((string) file_get_contents(__DIR__ . '/schema.sql'));

// ---------------------------------------------------------------------------
// Helpers for generating dates relative to "now"
// ---------------------------------------------------------------------------
$tz = new DateTimeZone((string) config('app.timezone', 'Asia/Bangkok'));
$now = new DateTimeImmutable('now', $tz);
$today = $now->setTime(0, 0);

function d(DateTimeImmutable $base, int $days): string
{
    return $base->modify(($days >= 0 ? '+' : '') . $days . ' days')->format('Y-m-d');
}

/** Returns a UTC timestamp string for a local date + time (e.g. "2026-12-20 23:59"). */
function local_dt(DateTimeImmutable $base, int $days, string $time): string
{
    $local = new DateTimeImmutable($base->modify(($days >= 0 ? '+' : '') . $days . ' days')->format('Y-m-d') . ' ' . $time, $base->getTimezone());
    return $local->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

function ins(PDO $pdo, string $table, array $data): int
{
    $cols = array_keys($data);
    $placeholders = array_map(static fn (string $c): string => ':' . $c, $cols);
    $sql = "INSERT INTO {$table} (" . implode(', ', $cols) . ') VALUES (' . implode(', ', $placeholders) . ') RETURNING id';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($data);
    return (int) $stmt->fetchColumn();
}

// ---------------------------------------------------------------------------
// Student profile
// ---------------------------------------------------------------------------
$userId = ins($pdo, 'users', [
    'name'          => (string) config('seed.name', 'Alex Rayu'),
    'email'         => (string) config('seed.email', 'student@universityhub.local'),
    'password_hash' => password_hash((string) config('seed.password', 'UniversityHub2026!'), PASSWORD_DEFAULT),
    'university'    => 'Bangkok Institute of Technology',
    'major'         => 'B.Sc. Computer Science',
    'student_id'    => 'CS-2023-0148',
    'year_level'    => 2,
    'phone'         => '+66 80 000 0000',
    'location'      => 'Bangkok, Thailand',
    'bio'           => 'Second-year Computer Science student passionate about full-stack development, data structures and building tools that make studying easier.',
]);

$pdo->beginTransaction();

// ---------------------------------------------------------------------------
// Years 1-4: Year 1-2 completed/historical data, Year 2 active...
// Our student is in Year 2 (Semester 1 completed, Semester 2 active).
// ---------------------------------------------------------------------------
$years = [];
foreach ([1, 2, 3, 4] as $number) {
    $status = $number === 1 ? 'completed' : ($number === 2 ? 'active' : 'upcoming');
    $years[$number] = ins($pdo, 'academic_years', [
        'user_id'     => $userId,
        'year_number' => $number,
        'title'       => 'Year ' . $number . ' — ' . [1 => 'Foundations', 2 => 'Core Computing', 3 => 'Advanced Systems', 4 => 'Specialisation & Capstone'][$number],
        'start_date'  => d($today, ($number - 1) * 365 - 120),
        'end_date'    => d($today, $number * 365 - 120),
        'status'      => $status,
        'description' => [1 => 'First year foundation courses.', 2 => 'Core computing subjects and first big projects.', 3 => 'Advanced electives and systems.', 4 => 'Capstone project and specialisation.'][$number],
    ]);
}

$semesters = [];
foreach ($years as $number => $yearId) {
    foreach ([1, 2] as $sn) {
        if ($number === 1) {
            $status = 'completed';
        } elseif ($number === 2) {
            $status = $sn === 1 ? 'completed' : 'active';
        } else {
            $status = 'upcoming';
        }
        $semesters[$number][$sn] = ins($pdo, 'semesters', [
            'academic_year_id' => $yearId,
            'semester_number'  => $sn,
            'title'            => 'Semester ' . $sn,
            'start_date'       => d($today, -200 + ($number - 1) * 365 + ($sn - 1) * 150),
            'end_date'         => d($today, -50 + ($number - 1) * 365 + ($sn - 1) * 150),
            'status'           => $status,
        ]);
    }
}

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------
$teachers = [];
$teacherData = [
    ['Dr. Somchai Prasert', 'somchai.p@bit.example', 'Computer Science', 'Room B-412'],
    ['Dr. Ananya Chaiyo', 'ananya.c@bit.example', 'Computer Science', 'Room B-408'],
    ['Prof. Daniel Wright', 'daniel.w@bit.example', 'Mathematics', 'Room A-210'],
    ['Dr. Nattapong Srisuk', 'nattapong.s@bit.example', 'Computer Science', 'Room B-415'],
    ['Dr. Maria Lopez', 'maria.l@bit.example', 'Software Engineering', 'Room C-301'],
    ['Dr. Pimchanok Rattan', 'pimchanok.r@bit.example', 'Physics', 'Room A-105'],
    ['Dr. Kevin Nguyen', 'kevin.n@bit.example', 'Information Systems', 'Room C-305'],
    ['Dr. Siriporn Kaew', 'siriporn.k@bit.example', 'English', 'Room D-102'],
];
foreach ($teacherData as [$name, $email, $dept, $office]) {
    $teachers[$name] = ins($pdo, 'teachers', [
        'user_id' => $userId, 'name' => $name, 'email' => $email, 'department' => $dept, 'office' => $office,
    ]);
}

// ---------------------------------------------------------------------------
// Subjects per semester
// ---------------------------------------------------------------------------
$subjects = [];
$subjectPlan = [
    // Year 1 Semester 1 (completed)
    [1, 1, 'CS101', 'Introduction to Programming', 4, 'Dr. Somchai Prasert', '#8b5cf6', 88.5, 'A-'],
    [1, 1, 'MA101', 'Calculus I', 4, 'Prof. Daniel Wright', '#3b82f6', 81.0, 'B+'],
    [1, 1, 'EN101', 'Academic English I', 3, 'Dr. Siriporn Kaew', '#06b6d4', 85.0, 'A-'],
    [1, 1, 'PH101', 'Physics for Computing', 3, 'Dr. Pimchanok Rattan', '#a78bfa', 79.5, 'B+'],
    // Year 1 Semester 2 (completed)
    [1, 2, 'CS102', 'Data Structures', 4, 'Dr. Ananya Chaiyo', '#8b5cf6', 86.0, 'A-'],
    [1, 2, 'MA102', 'Discrete Mathematics', 3, 'Prof. Daniel Wright', '#3b82f6', 90.0, 'A'],
    [1, 2, 'CS103', 'Object-Oriented Programming', 4, 'Dr. Somchai Prasert', '#10b981', 91.5, 'A'],
    [1, 2, 'EN102', 'Academic English II', 3, 'Dr. Siriporn Kaew', '#06b6d4', 84.0, 'A-'],
    // Year 2 Semester 1 (completed)
    [2, 1, 'CS201', 'Database Systems', 4, 'Dr. Ananya Chaiyo', '#8b5cf6', 93.0, 'A'],
    [2, 1, 'CS202', 'Web Application Development', 4, 'Dr. Nattapong Srisuk', '#3b82f6', 95.0, 'A'],
    [2, 1, 'CS203', 'Computer Architecture', 3, 'Dr. Somchai Prasert', '#10b981', 82.5, 'B+'],
    [2, 1, 'MA201', 'Linear Algebra', 3, 'Prof. Daniel Wright', '#f59e0b', 78.0, 'B+'],
    // Year 2 Semester 2 (active)
    [2, 2, 'CS204', 'Algorithms & Complexity', 4, 'Dr. Ananya Chaiyo', '#8b5cf6', null, null],
    [2, 2, 'CS205', 'Software Engineering', 4, 'Dr. Maria Lopez', '#3b82f6', null, null],
    [2, 2, 'CS206', 'Operating Systems', 4, 'Dr. Somchai Prasert', '#10b981', null, null],
    [2, 2, 'IS210', 'Information Security Basics', 3, 'Dr. Kevin Nguyen', '#f59e0b', null, null],
    [2, 2, 'CS207', 'UI/UX Design Fundamentals', 3, 'Dr. Maria Lopez', '#06b6d4', null, null],
];
foreach ($subjectPlan as [$yn, $sn, $code, $name, $credits, $teacher, $color, $score, $grade]) {
    $subjects[$code] = ins($pdo, 'subjects', [
        'user_id'      => $userId,
        'semester_id'  => $semesters[$yn][$sn],
        'teacher_id'   => $teachers[$teacher],
        'code'         => $code,
        'name'         => $name,
        'credits'      => $credits,
        'color'        => $color,
        'final_score'  => $score,
        'letter_grade' => $grade,
        'description'  => $name . ' — ' . ($yn . '/' . $sn),
    ]);
}

// ---------------------------------------------------------------------------
// Grades for active semester assessments (so Reports has current data)
// ---------------------------------------------------------------------------
$gradeRows = [
    ['CS204', 'Quiz 1 — Big-O Analysis', 'quiz', 18, 20, 10],
    ['CS204', 'Assignment 1 — Divide & Conquer', 'assignment', 42, 50, 20],
    ['CS204', 'Midterm Exam', 'midterm', 39, 50, 30],
    ['CS205', 'Sprint 1 Review', 'project', 45, 50, 25],
    ['CS205', 'Requirement Specification', 'assignment', 88, 100, 15],
    ['CS206', 'Lab 1 — Processes', 'assignment', 19, 25, 15],
    ['CS206', 'Midterm Exam', 'midterm', 35, 50, 30],
    ['IS210', 'CIA Triad Case Study', 'assignment', 27, 30, 20],
    ['CS207', 'Wireframe Critique', 'project', 46, 50, 20],
];
foreach ($gradeRows as [$code, $title, $type, $score, $max, $weight]) {
    ins($pdo, 'grades', [
        'user_id' => $userId, 'subject_id' => $subjects[$code], 'title' => $title, 'grade_type' => $type,
        'score' => $score, 'max_score' => $max, 'weight' => $weight, 'recorded_at' => d($today, -10),
    ]);
}

// ---------------------------------------------------------------------------
// Class schedules for the active semester (Year 2 · Semester 2)
// ---------------------------------------------------------------------------
$activeSemester = $semesters[2][2];
$schedulePlan = [
    // day_of_week: 1=Mon ... 6=Sat
    ['CS204', 1, '08:00', '10:00', 'Dr. Ananya Chaiyo', 'B-401'],
    ['CS205', 1, '10:15', '12:15', 'Dr. Maria Lopez', 'C-301'],
    ['CS207', 1, '13:00', '15:00', 'Dr. Maria Lopez', 'D-204'],
    ['CS206', 2, '08:00', '10:00', 'Dr. Somchai Prasert', 'B-310'],
    ['IS210', 2, '10:15', '12:15', 'Dr. Kevin Nguyen', 'C-305'],
    ['CS204', 3, '08:00', '09:30', 'Dr. Ananya Chaiyo', 'B-401'],
    ['CS205', 3, '10:00', '12:00', 'Dr. Maria Lopez', 'C-301'],
    ['CS206', 4, '09:00', '11:00', 'Dr. Somchai Prasert', 'B-310'],
    ['CS207', 4, '13:00', '15:00', 'Dr. Maria Lopez', 'D-204'],
    ['IS210', 5, '08:00', '10:00', 'Dr. Kevin Nguyen', 'C-305'],
    ['CS204', 5, '10:15', '11:45', 'Dr. Ananya Chaiyo', 'B-401'],
];
foreach ($schedulePlan as [$code, $day, $start, $end, $teacher, $room]) {
    ins($pdo, 'class_schedules', [
        'user_id' => $userId, 'subject_id' => $subjects[$code], 'semester_id' => $activeSemester,
        'day_of_week' => $day, 'start_time' => $start, 'end_time' => $end,
        'teacher_name' => $teacher, 'classroom' => $room,
    ]);
}

// ---------------------------------------------------------------------------
// Assignments (spread across categories, priorities, statuses and dates)
// ---------------------------------------------------------------------------
$assignmentPlan = [
    // [code, title, description, category, due_days_from_today, time, priority, status, completed_days_ago (null if not)]
    ['CS204', 'Algorithm Analysis Report', 'Analyse time and space complexity of three sorting algorithms with benchmark results.', 'individual', 2, '23:59', 'high', 'in_progress', null],
    ['CS205', 'Sprint 2 Backlog & Demo', 'Complete sprint backlog items and prepare a 5-minute demo for the team review.', 'group', 4, '17:00', 'high', 'in_progress', null],
    ['CS206', 'Lab 3 — Thread Synchronization', 'Implement producer-consumer with semaphores and document the results.', 'homework', 1, '23:59', 'medium', 'pending', null],
    ['IS210', 'Cryptography Worksheet', 'Work through the RSA and hashing exercises from week 6.', 'homework', 5, '23:59', 'medium', 'pending', null],
    ['CS204', 'Dynamic Programming Problem Set', 'Solve 6 DP problems on the course platform and submit the write-up.', 'homework', -2, '23:59', 'high', 'pending', null],
    ['CS207', 'Usability Test Plan', 'Draft a usability testing plan for the campus mobile app concept.', 'individual', 7, '23:59', 'medium', 'pending', null],
    ['CS205', 'Software Requirement Specification', 'Write the SRS document for the group project with use-case diagrams.', 'project', 10, '23:59', 'high', 'pending', null],
    ['CS206', 'Midterm Exam', 'Covers scheduling, synchronization, memory management and file systems.', 'exam', 12, '09:00', 'high', 'pending', null],
    ['IS210', 'Midterm Exam', 'Covers cryptography foundations, access control and network security.', 'exam', 15, '13:00', 'medium', 'pending', null],
    ['CS204', 'Quiz 2 — Greedy Algorithms', 'In-class quiz on greedy strategy and exchange arguments.', 'exam', 8, '08:00', 'medium', 'pending', null],
    ['CS204', 'Research Summary — UI Trends', 'Summarize two HCI research papers on modern dashboard interfaces.', 'homework', -1, '23:59', 'low', 'pending', null],
    ['CS204', 'Divide & Conquer Assignment', 'Implement merge sort and closest pair of points.', 'individual', -14, '23:59', 'high', 'completed', 12],
    ['CS205', 'Requirement Specification Draft', 'Initial version of the requirement specification.', 'project', -12, '23:59', 'high', 'completed', 11],
    ['CS206', 'Lab 2 — Process Scheduling', 'Simulate FCFS, SJF and round-robin schedulers.', 'homework', -10, '23:59', 'medium', 'completed', 9],
    ['IS210', 'Security Policy Review', 'Review the sample company security policy and list gaps.', 'individual', -9, '23:59', 'low', 'completed', 8],
    ['CS207', 'Heuristic Evaluation', 'Evaluate the university portal using Nielsen heuristics.', 'individual', -7, '23:59', 'medium', 'completed', 6],
    ['CS204', 'Quiz 1 — Big-O Analysis', 'Short quiz covering asymptotic notation.', 'exam', -16, '08:00', 'medium', 'completed', 16],
    ['CS205', 'Team Charter', 'Agree on roles, communication and tools with the group.', 'group', -20, '17:00', 'low', 'completed', 19],
    ['CS206', 'Lab 1 — Processes', 'Fork/join exercises and process state diagrams.', 'homework', -21, '23:59', 'medium', 'completed', 20],
    ['CS204', 'Graph Traversal Practice', 'BFS/DFS practice problems for revision.', 'homework', -24, '23:59', 'low', 'completed', 22],
];
foreach ($assignmentPlan as [$code, $title, $description, $category, $dueDays, $time, $priority, $status, $completedAgo]) {
    ins($pdo, 'assignments', [
        'user_id'     => $userId,
        'subject_id'  => $subjects[$code],
        'title'       => $title,
        'description' => $description,
        'category'    => $category,
        'deadline'    => local_dt($today, $dueDays, $time),
        'priority'    => $priority,
        'status'      => $status,
        'completed_at' => $completedAgo !== null ? local_dt($today, -$completedAgo, '15:30') : null,
    ]);
}

// ---------------------------------------------------------------------------
// Groups & members
// ---------------------------------------------------------------------------
$groupId = ins($pdo, 'groups', [
    'user_id' => $userId, 'subject_id' => $subjects['CS205'], 'name' => 'Team Nebula',
    'project_title' => 'Campus Event Management Platform',
    'description' => 'A web platform where student clubs can publish events, manage registrations and track attendance.',
    'deadline' => local_dt($today, 21, '23:59'), 'shared_link' => 'https://github.com/university-hub-demo/campus-events',
    'progress' => 45, 'status' => 'in_progress',
]);
$memberPlan = [
    ['Alex Rayu', 'student@universityhub.local', 'Developer', 'Backend API and database design'],
    ['Maya Tan', 'maya.tan@bit.example', 'Team Lead', 'Coordination, sprint planning, documentation'],
    ['Jordan Lim', 'jordan.lim@bit.example', 'UI/UX Designer', 'Wireframes, design system, usability testing'],
    ['Sofia Reyes', 'sofia.reyes@bit.example', 'QA & DevOps', 'Testing, CI pipeline, deployment'],
];
foreach ($memberPlan as [$name, $email, $role, $responsibility]) {
    ins($pdo, 'group_members', ['group_id' => $groupId, 'name' => $name, 'email' => $email, 'role' => $role, 'responsibility' => $responsibility]);
}

$groupId2 = ins($pdo, 'groups', [
    'user_id' => $userId, 'subject_id' => $subjects['IS210'], 'name' => 'Cipher Squad',
    'project_title' => 'Password Manager Security Audit',
    'description' => 'Audit an open-source password manager against OWASP guidelines and present findings.',
    'deadline' => local_dt($today, 30, '23:59'), 'shared_link' => 'https://docs.google.com/document/d/cipher-squad-demo',
    'progress' => 20, 'status' => 'in_progress',
]);
foreach ([
    ['Alex Rayu', 'student@universityhub.local', 'Researcher', 'Threat model and encryption review'],
    ['Priya Nair', 'priya.nair@bit.example', 'Writer', 'Report structure and presentation'],
    ['Ethan Wong', 'ethan.wong@bit.example', 'Tester', 'Hands-on testing and evidence screenshots'],
] as [$name, $email, $role, $responsibility]) {
    ins($pdo, 'group_members', ['group_id' => $groupId2, 'name' => $name, 'email' => $email, 'role' => $role, 'responsibility' => $responsibility]);
}

ins($pdo, 'groups', [
    'user_id' => $userId, 'subject_id' => $subjects['CS202'], 'name' => 'Pair Programmers',
    'project_title' => 'Campus Recipe Sharing App', 'description' => 'Year 2 Semester 1 web app project (completed).',
    'deadline' => local_dt($today, -80, '23:59'), 'shared_link' => 'https://github.com/university-hub-demo/recipe-app',
    'progress' => 100, 'status' => 'completed',
]);

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------
$projectPlan = [
    ['CS205', 'Campus Event Management Platform', 'Full-stack platform for student club events: registrations, QR check-in and analytics.', 'in_progress', 60, 18, 'https://github.com/university-hub-demo/campus-events', 'https://docs.google.com/document/d/campus-events-doc'],
    ['CS204', 'Algorithm Visualizer', 'Interactive visualizer for sorting and graph algorithms with step-by-step playback.', 'in_progress', 35, 25, 'https://github.com/university-hub-demo/algo-visualizer', null],
    ['CS202', 'Personal Portfolio Website', 'Responsive portfolio showcasing projects from Year 1 and 2.', 'completed', 100, -45, 'https://github.com/university-hub-demo/portfolio', 'https://portfolio.demo.example'],
    ['IS210', 'Phishing Awareness Mini-Site', 'Educational microsite with quizzes about recognising phishing emails.', 'planned', 0, 40, null, null],
];
foreach ($projectPlan as [$code, $title, $description, $status, $progress, $dueDays, $github, $doc]) {
    ins($pdo, 'projects', [
        'user_id' => $userId, 'subject_id' => $subjects[$code], 'title' => $title, 'description' => $description,
        'status' => $status, 'progress' => $progress, 'deadline' => local_dt($today, $dueDays, '23:59'),
        'github_link' => $github, 'doc_link' => $doc,
    ]);
}

// ---------------------------------------------------------------------------
// Enrollments & transactions (manual verification demo)
// ---------------------------------------------------------------------------
$enrollPlan = [
    [1, 1, -380, 28000.00, 'Completed first semester'],
    [1, 2, -230, 28000.00, 'Completed second semester'],
    [2, 1, -80, 30000.00, 'Completed Year 2 Semester 1'],
    [2, 2, 5, 30000.00, 'Current semester enrollment'],
];
$enrollments = [];
foreach ($enrollPlan as [$yn, $sn, $enrollDays, $amount, $notes]) {
    $enrollments[$yn . '-' . $sn] = ins($pdo, 'enrollments', [
        'user_id' => $userId, 'academic_year_id' => $years[$yn], 'semester_id' => $semesters[$yn][$sn],
        'enrollment_date' => d($today, $enrollDays), 'tuition_amount' => $amount, 'notes' => $notes,
    ]);
}
$txPlan = [
    ['1-1', 28000.00, -375, 'Bangkok Bank', 'BBK-2024-000181', 'https://www.bangkokbank.com/en/business-banking/demo-receipt-000181', 'verified', -374, null],
    ['1-2', 28000.00, -225, 'Kasikorn Bank', 'KB-2024-000742', 'https://www.kasikornbank.com/en/demo-receipt-000742', 'verified', -224, null],
    ['2-1', 30000.00, -75, 'Bangkok Bank', 'BBK-2025-001305', 'https://www.bangkokbank.com/en/business-banking/demo-receipt-001305', 'verified', -74, null],
    ['2-2', 15000.00, -3, 'Krungthai Bank', 'KTB-2026-000244', 'https://www.krungthai.com/en/demo-receipt-000244', 'verified', -2, 'First installment, verified against the bank statement.'],
    ['2-2', 15000.00, -1, 'Kasikorn Bank', 'KB-2026-000918', 'https://www.kasikornbank.com/en/demo-receipt-000918', 'pending', null, 'Second installment submitted, waiting for manual review.'],
];
foreach ($txPlan as [$key, $amount, $days, $bank, $ref, $link, $status, $verifiedDays, $notes]) {
    ins($pdo, 'transactions', [
        'user_id' => $userId, 'enrollment_id' => $enrollments[$key], 'amount' => $amount, 'payment_date' => d($today, $days),
        'bank_name' => $bank, 'reference' => $ref, 'transaction_link' => $link, 'verification_status' => $status,
        'verified_at' => $verifiedDays !== null ? local_dt($today, $verifiedDays, '10:00') : null, 'notes' => $notes,
    ]);
}

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------
$reminderPlan = [
    ['Ask Dr. Ananya about DP problem 4', 'Clarify whether memoization is required for the shortest-path variant.', 0, '16:00'],
    ['Print group project consent form', 'All four members need to sign before Friday.', 1, '09:00'],
    ['Library book due', 'Return “Introduction to Algorithms” at the main library.', 2, '17:00'],
    ['Enrollment payment reminder', 'Check the pending Kasikorn installment on the enrollment page.', 4, '10:00'],
];
foreach ($reminderPlan as [$title, $notes, $days, $time]) {
    ins($pdo, 'reminders', [
        'user_id' => $userId, 'title' => $title, 'notes' => $notes, 'remind_at' => local_dt($today, $days, $time),
    ]);
}

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------
$notePlan = [
    ['Big-O Quick Reference', "O(1) — constant\nO(log n) — binary search\nO(n) — single pass\nO(n log n) — merge sort, heap sort\nO(n^2) — bubble, insertion (worst)\nO(2^n) — subsets\nO(n!) — permutations", 'CS204', 'algorithms,cheat-sheet', true],
    ['Sprint Retro — Team Nebula', "What went well:\n- API endpoints done ahead of schedule\n- Good communication on Discord\n\nWhat to improve:\n- Start UI integration earlier\n- Keep the board updated daily", 'CS205', 'group,retro', false],
    ['OS Midterm Study Outline', "1. Process management\n2. Threads & concurrency\n3. CPU scheduling\n4. Synchronization\n5. Deadlocks\n6. Memory management\n7. Virtual memory\n8. File systems", 'CS206', 'exam,os', false],
    ['Security Basics: CIA Triad', "Confidentiality — only authorised people can access data.\nIntegrity — data is accurate and has not been altered.\nAvailability — systems are accessible when needed.\n\nDefence in depth: multiple layers of controls.", 'IS210', 'security,notes', false],
    ['UI Design Checklist', "- Clear visual hierarchy\n- Consistent spacing scale\n- Accessible contrast (WCAG AA)\n- Feedback for every action\n- Mobile-first responsive layout", 'CS207', 'ux,design', false],
    ['Weekend Study Routine', "Saturday morning: algorithms practice\nSaturday afternoon: group project\nSunday morning: OS revision\nSunday evening: plan next week", null, 'habits', false],
];
foreach ($notePlan as [$title, $content, $code, $tags, $pinned]) {
    ins($pdo, 'notes', [
        'user_id' => $userId, 'subject_id' => $code !== null ? $subjects[$code] : null,
        'title' => $title, 'content' => $content, 'tags' => $tags, 'pinned' => $pinned ? 't' : 'f',
    ]);
}

// ---------------------------------------------------------------------------
// Study goals
// ---------------------------------------------------------------------------
$goalPlan = [
    ['Finish Algorithms midterm revision', 'Cover DP, greedy and graph algorithms with one practice paper.', 'Exam preparation', 12, 65, 'active'],
    ['Reach 200 solved algorithm problems', 'At least 10 problems per week on the practice platform.', 'Practice', 90, 42, 'active'],
    ['Read one technical book per month', 'Currently reading: Clean Code by Robert C. Martin.', 'Reading', 20, 55, 'active'],
    ['Complete the Campus Events project', 'Ship MVP with event publishing and QR check-in.', 'Project', 18, 60, 'active'],
    ['Maintain a 3.7+ GPA this year', 'Keep coursework grades above 85% on average.', 'Academic', 150, 80, 'active'],
    ['Complete Year 1 with strong grades', 'Finished Year 1 with an average above 85%.', 'Academic', -300, 100, 'completed'],
];
foreach ($goalPlan as [$title, $description, $category, $targetDays, $progress, $status]) {
    ins($pdo, 'study_goals', [
        'user_id' => $userId, 'title' => $title, 'description' => $description, 'category' => $category,
        'target_date' => d($today, $targetDays), 'progress' => $progress, 'status' => $status,
    ]);
}

// ---------------------------------------------------------------------------
// To-dos
// ---------------------------------------------------------------------------
$todoPlan = [
    ['Revise graph algorithms for quiz', false, 0, 'high'],
    ['Update sprint board with new tasks', false, 1, 'medium'],
    ['Buy OS textbook chapter 5 notes', false, 2, 'low'],
    ['Send meeting notes to Team Nebula', false, 3, 'medium'],
    ['Backup project repository', false, 5, 'low'],
    ['Submit library book before due date', false, 2, 'high'],
    ['Plan next week study sessions', true, -1, 'medium'],
    ['Finish OS lab 2', true, -4, 'medium'],
];
foreach ($todoPlan as [$title, $done, $days, $priority]) {
    ins($pdo, 'todos', [
        'user_id' => $userId, 'title' => $title, 'is_done' => $done ? 't' : 'f',
        'due_date' => d($today, $days), 'priority' => $priority,
    ]);
}

// ---------------------------------------------------------------------------
// Study plans: daily, weekly and monthly examples
// ---------------------------------------------------------------------------
$planData = [
    // title, description, type, category, startOffset, endOffset, startTime, endTime, priority, status, progress, subjectCode
    ['Graph Traversal Practice', 'Solve BFS/DFS problems: shortest path in grid, islands, topological sort.', 'daily', 'practice', 0, 0, '16:00', '18:00', 'high', 'in_progress', 50, 'CS204'],
    ['Revise OS Scheduling', 'Read slides on FCFS, SJF, round-robin and redo class examples.', 'daily', 'revision', 0, 0, '19:00', '20:30', 'medium', 'planned', 0, 'CS206'],
    ['Group Project Sprint Work', 'Implement event registration endpoint and connect to the dashboard.', 'daily', 'study', 0, 0, '20:30', '22:00', 'high', 'planned', 0, 'CS205'],
    ['Security Reading', 'Chapter 4: access control models and OAuth basics.', 'daily', 'reading', 1, 1, '09:00', '10:30', 'medium', 'planned', 0, 'IS210'],
    ['Sprint 2 Integration Week', 'Daily 1.5h focused blocks for group sprint tasks.', 'weekly', 'study', 0, 6, '14:00', '15:30', 'high', 'in_progress', 45, 'CS205'],
    ['Algorithms Weekly Practice', '10 problems across greedy, DP and graphs.', 'weekly', 'practice', 0, 6, '16:00', '17:30', 'high', 'in_progress', 40, 'CS204'],
    ['OS Weekly Revision', 'Review each week\'s lecture and summarize key concepts.', 'weekly', 'revision', 0, 6, '18:00', '19:00', 'medium', 'planned', 0, 'CS206'],
    ['UX Assignment Workshop', 'Design and test prototypes for user research assignment.', 'weekly', 'study', 0, 6, '13:00', '14:30', 'medium', 'planned', 0, 'CS207'],
    ['Midterm Preparation Month', 'Cover all 5 subjects with weekly revision cycles and mock questions.', 'monthly', 'exam_prep', -5, 25, '17:00', '18:30', 'high', 'in_progress', 30, null],
    ['Capstone Project Research', 'Research event management platforms and write feature comparison.', 'monthly', 'reading', 0, 30, '10:00', '11:00', 'medium', 'planned', 0, 'CS205'],
    ['Weekly Quiz Preparation', 'Past quiz practice and self-assessment.', 'weekly', 'exam_prep', -4, 2, '10:00', '11:30', 'high', 'completed', 100, 'CS204'],
];
foreach ($planData as [$title, $description, $type, $category, $startOff, $endOff, $startTime, $endTime, $priority, $status, $progress, $code]) {
    ins($pdo, 'study_plans', [
        'user_id' => $userId, 'subject_id' => $code !== null ? $subjects[$code] : null, 'title' => $title,
        'description' => $description, 'plan_type' => $type, 'category' => $category,
        'start_date' => d($today, $startOff), 'end_date' => d($today, $endOff),
        'start_time' => $startTime, 'end_time' => $endTime, 'priority' => $priority, 'status' => $status, 'progress' => $progress,
    ]);
}

// ---------------------------------------------------------------------------
// Achievements (timeline extras)
// ---------------------------------------------------------------------------
$achievementPlan = [
    [1, 1, 'Dean’s List — Semester 1', 'Achieved a semester GPA above 3.5.', 'honor', -330],
    [1, 2, 'Programming Contest — 2nd Place', 'Second place in the freshman coding challenge.', 'competition', -250],
    [1, 2, 'Dean’s List — Semester 2', 'Achieved a semester GPA above 3.5.', 'honor', -180],
    [2, 1, 'Academic Excellence Scholarship', 'Awarded a partial merit scholarship for Year 2.', 'scholarship', -110],
    [2, 1, 'Best Web App Project', 'Class award for the best Web Application Development project.', 'award', -85],
    [2, 2, 'AWS Cloud Practitioner Essentials', 'Completed the introductory cloud certification course.', 'certification', -15],
];
foreach ($achievementPlan as [$yn, $sn, $title, $description, $category, $days]) {
    ins($pdo, 'achievements', [
        'user_id' => $userId, 'academic_year_id' => $years[$yn], 'semester_id' => $semesters[$yn][$sn],
        'title' => $title, 'description' => $description, 'category' => $category, 'achieved_date' => d($today, $days),
    ]);
}

$pdo->commit();

echo "Database seeded successfully.\n";
echo "Login: " . config('seed.email') . " / " . config('seed.password') . "\n";
echo "Records created: 1 user, 4 academic years, 8 semesters, " . count($subjects) . " subjects, "
    . count($assignmentPlan) . " assignments, " . count($projectPlan) . " projects, " . count($planData) . " study plans.\n";