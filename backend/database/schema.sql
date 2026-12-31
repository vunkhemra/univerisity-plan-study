-- University Hub - PostgreSQL schema
-- Run with: psql -U postgres -p 5433 -d university_hub -f backend/database/schema.sql
-- or simply: php backend/database/seed.php --reset

BEGIN;

DROP TABLE IF EXISTS
    sessions, remember_tokens, attachments, achievements, reminders, study_goals, grades, notes, todos,
    study_plans, transactions, enrollments, projects, group_members, groups,
    assignments, class_schedules, subjects, teachers, semesters,
    academic_years, users
CASCADE;

-- ---------------------------------------------------------------------------
-- Users (single-student application, but structured for proper authentication)
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    university    VARCHAR(160),
    major         VARCHAR(160),
    student_id    VARCHAR(60),
    year_level    SMALLINT CHECK (year_level BETWEEN 1 AND 6),
    phone         VARCHAR(40),
    location      VARCHAR(160),
    bio           TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX idx_users_email_lower ON users (LOWER(email));

-- ---------------------------------------------------------------------------
-- PHP sessions (database-backed so a login survives container restarts)
-- ---------------------------------------------------------------------------
CREATE TABLE sessions (
    id            TEXT PRIMARY KEY,
    data          TEXT NOT NULL,
    last_activity TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_last_activity ON sessions (last_activity);

-- ---------------------------------------------------------------------------
-- "Stay signed in" tokens (long-lived remember cookie, hashed)
-- ---------------------------------------------------------------------------
CREATE TABLE remember_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_remember_tokens_user ON remember_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Academic years & semesters (Year 1 - Year 4 academic journey)
-- ---------------------------------------------------------------------------
CREATE TABLE academic_years (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    year_number SMALLINT NOT NULL CHECK (year_number BETWEEN 1 AND 4),
    title       VARCHAR(140) NOT NULL,
    start_date  DATE,
    end_date    DATE,
    status      VARCHAR(12) NOT NULL DEFAULT 'upcoming'
                CHECK (status IN ('upcoming', 'active', 'completed')),
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT academic_years_unique UNIQUE (user_id, year_number)
);

CREATE TABLE semesters (
    id              SERIAL PRIMARY KEY,
    academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester_number SMALLINT NOT NULL CHECK (semester_number IN (1, 2)),
    title           VARCHAR(100) NOT NULL,
    start_date      DATE,
    end_date        DATE,
    status          VARCHAR(12) NOT NULL DEFAULT 'upcoming'
                    CHECK (status IN ('upcoming', 'active', 'completed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT semesters_unique UNIQUE (academic_year_id, semester_number)
);

-- ---------------------------------------------------------------------------
-- Teachers & subjects
-- ---------------------------------------------------------------------------
CREATE TABLE teachers (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(140) NOT NULL,
    email      VARCHAR(160),
    phone      VARCHAR(40),
    department VARCHAR(140),
    office     VARCHAR(80),
    notes      TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE subjects (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    teacher_id  INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
    code        VARCHAR(30) NOT NULL,
    name        VARCHAR(160) NOT NULL,
    credits     SMALLINT NOT NULL DEFAULT 3 CHECK (credits BETWEEN 0 AND 12),
    description TEXT,
    color       VARCHAR(9) NOT NULL DEFAULT '#8b5cf6',
    final_score NUMERIC(5,2) CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 100)),
    letter_grade VARCHAR(3),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT subjects_unique_code UNIQUE (semester_id, code)
);

-- ---------------------------------------------------------------------------
-- Class schedules (recurring weekly slots)
-- day_of_week follows JavaScript: 0 = Sunday, 1 = Monday ... 6 = Saturday
-- ---------------------------------------------------------------------------
CREATE TABLE class_schedules (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id   INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    semester_id  INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time   TIME NOT NULL,
    end_time     TIME NOT NULL,
    teacher_name VARCHAR(140),
    classroom    VARCHAR(80),
    notes        TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time > start_time)
);

-- ---------------------------------------------------------------------------
-- Assignments & homework
-- Stored status is pending / in_progress / completed.
-- "overdue" is derived in queries when deadline < NOW() and not completed.
-- ---------------------------------------------------------------------------
CREATE TABLE assignments (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id   INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    title        VARCHAR(200) NOT NULL,
    description  TEXT,
    category     VARCHAR(16) NOT NULL DEFAULT 'individual'
                 CHECK (category IN ('individual', 'group', 'homework', 'project', 'exam')),
    deadline     TIMESTAMPTZ NOT NULL,
    priority     VARCHAR(8) NOT NULL DEFAULT 'medium'
                 CHECK (priority IN ('low', 'medium', 'high')),
    status       VARCHAR(12) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'in_progress', 'completed')),
    completed_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Group assignments
-- ---------------------------------------------------------------------------
CREATE TABLE groups (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id    INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    name          VARCHAR(140) NOT NULL,
    project_title VARCHAR(200),
    description   TEXT,
    deadline      TIMESTAMPTZ,
    shared_link   TEXT,
    progress      SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    status        VARCHAR(12) NOT NULL DEFAULT 'in_progress'
                  CHECK (status IN ('planned', 'in_progress', 'completed')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE group_members (
    id           SERIAL PRIMARY KEY,
    group_id     INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    name         VARCHAR(140) NOT NULL,
    email        VARCHAR(160),
    role         VARCHAR(100),
    responsibility TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Personal / course projects
-- ---------------------------------------------------------------------------
CREATE TABLE projects (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id  INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    status      VARCHAR(12) NOT NULL DEFAULT 'planned'
                CHECK (status IN ('planned', 'in_progress', 'completed', 'on_hold')),
    progress    SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    deadline    TIMESTAMPTZ,
    github_link TEXT,
    doc_link    TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Enrollment & tuition payments
-- NOTE: bank passwords, PINs and OTPs must never be stored in this database.
-- Payment verification is always a manual action performed by the student.
-- ---------------------------------------------------------------------------
CREATE TABLE enrollments (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester_id     INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    enrollment_date DATE NOT NULL,
    tuition_amount  NUMERIC(12, 2) NOT NULL CHECK (tuition_amount >= 0),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT enrollments_unique UNIQUE (user_id, semester_id)
);

CREATE TABLE transactions (
    id                  SERIAL PRIMARY KEY,
    user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrollment_id       INTEGER NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
    amount              NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_date        DATE NOT NULL,
    bank_name           VARCHAR(120) NOT NULL,
    reference           VARCHAR(120),
    transaction_link    TEXT,
    verification_status VARCHAR(12) NOT NULL DEFAULT 'pending'
                        CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verified_at         TIMESTAMPTZ,
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Personal study planner
-- ---------------------------------------------------------------------------
CREATE TABLE study_plans (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id  INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    plan_type   VARCHAR(8) NOT NULL DEFAULT 'daily' CHECK (plan_type IN ('daily', 'weekly', 'monthly')),
    category    VARCHAR(12) NOT NULL DEFAULT 'study'
                CHECK (category IN ('study', 'revision', 'exam_prep', 'reading', 'practice', 'other')),
    start_date  DATE NOT NULL,
    end_date    DATE,
    start_time  TIME,
    end_time    TIME,
    priority    VARCHAR(8) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status      VARCHAR(12) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed')),
    progress    SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time > start_time)
);

CREATE TABLE todos (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    is_done    BOOLEAN NOT NULL DEFAULT FALSE,
    due_date   DATE,
    priority   VARCHAR(8) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notes (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    title      VARCHAR(200) NOT NULL,
    content    TEXT,
    tags       VARCHAR(255),
    pinned     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Grades: detailed assessment marks per subject
-- (the final subject score / letter grade lives on the subjects table)
-- ---------------------------------------------------------------------------
CREATE TABLE grades (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id  INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title       VARCHAR(160) NOT NULL,
    grade_type  VARCHAR(12) NOT NULL DEFAULT 'assignment'
                CHECK (grade_type IN ('assignment', 'quiz', 'midterm', 'final', 'project', 'other')),
    score       NUMERIC(6, 2) NOT NULL CHECK (score >= 0),
    max_score   NUMERIC(6, 2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
    weight      NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (weight BETWEEN 0 AND 100),
    recorded_at DATE,
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE study_goals (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    category    VARCHAR(60),
    target_date DATE,
    progress    SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    status      VARCHAR(10) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'completed', 'paused')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reminders (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    notes      TEXT,
    remind_at  TIMESTAMPTZ NOT NULL,
    is_done    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Academic achievements (shown in the Academic Journey timeline)
-- ---------------------------------------------------------------------------
CREATE TABLE achievements (
    id               SERIAL PRIMARY KEY,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    semester_id      INTEGER REFERENCES semesters(id) ON DELETE SET NULL,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    category         VARCHAR(14) NOT NULL DEFAULT 'award'
                     CHECK (category IN ('award', 'scholarship', 'certification', 'honor', 'competition', 'other')),
    achieved_date    DATE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Attachments (polymorphic: assignments, transactions, projects, groups, notes)
-- Files live in backend/uploads/{userId}/{entityType}/ and are served only
-- through an authenticated download endpoint.
-- ---------------------------------------------------------------------------
CREATE TABLE attachments (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity_type   VARCHAR(16) NOT NULL
                  CHECK (entity_type IN ('assignment', 'transaction', 'project', 'group', 'note')),
    entity_id     INTEGER NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name   VARCHAR(255) NOT NULL,
    mime_type     VARCHAR(120) NOT NULL,
    size_bytes    BIGINT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_academic_years_user ON academic_years (user_id);
CREATE INDEX idx_semesters_year ON semesters (academic_year_id);
CREATE INDEX idx_teachers_user ON teachers (user_id);
CREATE INDEX idx_subjects_user ON subjects (user_id);
CREATE INDEX idx_subjects_semester ON subjects (semester_id);
CREATE INDEX idx_subjects_teacher ON subjects (teacher_id);
CREATE INDEX idx_schedules_user_semester ON class_schedules (user_id, semester_id);
CREATE INDEX idx_schedules_subject ON class_schedules (subject_id);
CREATE INDEX idx_schedules_day ON class_schedules (day_of_week);
CREATE INDEX idx_assignments_user ON assignments (user_id);
CREATE INDEX idx_assignments_deadline ON assignments (deadline);
CREATE INDEX idx_assignments_subject ON assignments (subject_id);
CREATE INDEX idx_assignments_status ON assignments (status);
CREATE INDEX idx_groups_user ON groups (user_id);
CREATE INDEX idx_groups_subject ON groups (subject_id);
CREATE INDEX idx_group_members_group ON group_members (group_id);
CREATE INDEX idx_projects_user ON projects (user_id);
CREATE INDEX idx_projects_subject ON projects (subject_id);
CREATE INDEX idx_enrollments_user ON enrollments (user_id);
CREATE INDEX idx_enrollments_semester ON enrollments (semester_id);
CREATE INDEX idx_transactions_user ON transactions (user_id);
CREATE INDEX idx_transactions_enrollment ON transactions (enrollment_id);
CREATE INDEX idx_transactions_status ON transactions (verification_status);
CREATE INDEX idx_study_plans_user ON study_plans (user_id);
CREATE INDEX idx_study_plans_dates ON study_plans (start_date, end_date);
CREATE INDEX idx_study_plans_subject ON study_plans (subject_id);
CREATE INDEX idx_todos_user ON todos (user_id);
CREATE INDEX idx_notes_user ON notes (user_id);
CREATE INDEX idx_notes_subject ON notes (subject_id);
CREATE INDEX idx_grades_user ON grades (user_id);
CREATE INDEX idx_grades_subject ON grades (subject_id);
CREATE INDEX idx_goals_user ON study_goals (user_id);
CREATE INDEX idx_reminders_user ON reminders (user_id);
CREATE INDEX idx_achievements_user ON achievements (user_id);
CREATE INDEX idx_achievements_year ON achievements (academic_year_id);
CREATE INDEX idx_attachments_user ON attachments (user_id);
CREATE INDEX idx_attachments_entity ON attachments (entity_type, entity_id);

COMMIT;
