# University Hub — Personal Academic Management System

A complete, modern, single-student academic management web app for **Year 1 → Year 4** of university life:
university schedule, academic journey, subjects & teachers, assignments, group work, projects,
enrollment & tuition tracking, study planner, notes, achievements and visual reports.

- **Frontend:** React 19 + Vite + Tailwind CSS 4 + Recharts + lucide-react
- **Backend:** PHP 8 REST API (plain PHP, no framework, no Composer)
- **Database:** PostgreSQL

```
university-hub/
├── backend/                 PHP REST API
│   ├── index.php            front controller (/api/... → api/*.php)
│   ├── api/                 one file per resource (auth, assignments, subjects, …)
│   ├── config/              config, database, helpers, router
│   ├── middleware/auth.php  session auth + CSRF check on unsafe methods
│   ├── database/            schema.sql + seed.php (demo data relative to today)
│   ├── tests/api_smoke.mjs  end-to-end API smoke test (143 assertions)
│   └── uploads/             private attachments (never served directly)
├── frontend/                React app (Vite dev server proxies /api → :8001)
└── scripts/                 Windows helper scripts (start-postgres, start-api, start-frontend, seed-db, smoke-test)
```

## Features

| Module | What it does |
| --- | --- |
| **Dashboard** | Greeting, completion ring, today's classes, upcoming deadlines, pending homework, active projects, study goals, today's plans, reminders, quick actions |
| **University Schedule** | Daily / weekly / monthly timetable with room, teacher, time and semester filters |
| **Academic Journey** | Year 1–4 timeline with semesters, manual progression (activate / complete), achievements |
| **Subjects & Teachers** | Subjects per semester, credits, final score & letter grade, weighted grades by type, teachers directory |
| **Assignments** | Individual / group / homework / project / exam categories, priority, status, search, filters, sort, attachments; auto "overdue" status |
| **Group Work** | Groups with members, roles, responsibilities, shared links, deadline, progress, attachments |
| **Projects** | Course & personal projects with progress slider, deadlines, GitHub/doc links, attachments |
| **Enrollment & Tuition** | One enrollment per semester with tuition amount; payment transactions with manual verification |
| **Study Planner** | Daily / weekly / monthly study plans, to-dos, goals, reminders |
| **Notes** | Subject-linked notes with tags, pinning and attachments |
| **Reports** | Recharts analytics: completion trend, status/category pies, subject grades, semester performance, year progress, goals, projects, study hours, tuition summary |
| **Profile** | Student details and password change |

## Security model

- Single student account: password hashing (`password_hash`), server-side sessions (`HttpOnly`, `SameSite=Lax` cookie).
- **CSRF:** every POST / PUT / PATCH / DELETE requires the `X-CSRF-Token` header (issued at login / `/api/auth/me`, rotated on password change).
- **Ownership checks:** every resource query is scoped to the signed-in user (`owned_row`).
- **Attachments are private:** files live in `backend/uploads/` outside the web root and are streamed only through an ownership-checked download endpoint.
- **Manual tuition verification only:** the app never asks for bank passwords, PINs or OTPs. A pasted transaction link is just a reference — the user marks payments *verified* or *rejected* themselves.
- The API rejects unexpected banking-secret fields outright.
- React never touches the database directly; all access goes through the PHP REST API.

## Prerequisites

- PHP **8.2+** with `pdo_pgsql` (XAMPP's PHP works: `C:\xampp\php\php.exe`)
- PostgreSQL **14+** (developed on PostgreSQL 18)
- Node.js **20+** and npm

## 1. Database & API setup

```bat
cd university-hub
copy backend\.env.example backend\.env
```

Edit `backend/.env` so `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` match your PostgreSQL server.
Create the database once (e.g. `createdb -U postgres -p 5433 university_hub`), then create tables + demo data:

```bat
php backend\database\seed.php --reset
```

`--reset` drops and recreates every table and loads a realistic demo dataset generated **relative to today**
(so the dashboard always shows classes, deadlines, overdue tasks, plans, …). Use `--schema` to create empty tables only.

Seed data summary: 1 user, 4 academic years, 8 semesters, 17 subjects, 20 assignments, 4 projects, 11 study plans, grades, notes, goals, reminders, groups and tuition transactions.

**Demo account**

```
email:    student@universityhub.local
password: UniversityHub2026!
```

Start the API:

```bat
php -S 127.0.0.1:8001 backend\index.php
```

Verify it (optional, mutates data — reseed afterwards):

```bat
node backend\tests\api_smoke.mjs http://127.0.0.1:8001
```

## 2. Frontend setup

```bat
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173** and sign in with the demo account.
Vite proxies `/api` to `http://127.0.0.1:8001`, so cookies and CSRF work same-origin.

Production preview:

```bat
npm run build
npm run preview     → http://127.0.0.1:4173  (also proxies /api → :8001)
```

## 3. Quick run scripts (Windows)

From `university-hub\`:

| Script | Purpose |
| --- | --- |
| `scripts\start-postgres.cmd` | Start a project-local PostgreSQL cluster in `.pgdata` on port **5433** (default password `university_hub_local`) |
| `scripts\start-api.cmd` | Start the PHP API on `127.0.0.1:8001` |
| `scripts\start-frontend.cmd` | `npm install` (if needed) + `npm run dev` on `127.0.0.1:5173` |
| `scripts\seed-db.cmd` | Run `php backend\database\seed.php --reset` |
| `scripts\smoke-test.cmd` | Run the API smoke test against `127.0.0.1:8001` |

Typical order: `start-postgres.cmd` → `seed-db.cmd` (first time) → `start-api.cmd` → `start-frontend.cmd`.

> The local cluster is optional. If you already have a PostgreSQL server running, just point `backend\.env` at it and skip `start-postgres.cmd`.
> Port **5433** is used so the project never collides with a system PostgreSQL service on 5432.

## API overview

Base URL: `http://127.0.0.1:8001/api`. Responses use `{ "success": true, "data": … }`; errors use `{ "success": false, "message": "…", "errors": { field: "…" } }` (HTTP 422 for validation).

| Resource | Endpoints |
| --- | --- |
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/profile`, `POST /auth/change-password` |
| Academic years | `GET/POST /academic-years`, `GET/PUT/DELETE /academic-years/{id}`, `POST /academic-years/{id}/activate`, `PUT /semesters/{id}`, `PATCH /semesters/{id}/status` |
| Subjects / Teachers / Grades | `/subjects`, `/teachers`, `/subjects/{id}/grades`, `/grades/{id}` |
| Schedule | `GET/POST /schedules`, `PUT/DELETE /schedules/{id}` |
| Assignments | `GET/POST /assignments`, `GET/PUT/DELETE /assignments/{id}`, `PATCH /assignments/{id}/status` |
| Groups | `/groups`, `/groups/{id}/members`, `/groups/{id}/members/{memberId}` |
| Projects | `/projects` CRUD |
| Enrollment & tuition | `/enrollments` CRUD, `/transactions` CRUD, `PATCH /transactions/{id}/verification` |
| Study planner | `/plans`, `/todos`, `/goals`, `/reminders` CRUD |
| Notes / Achievements | `/notes`, `/achievements` CRUD |
| Attachments | `GET /attachments?entity_type=&entity_id=`, `POST /attachments` (multipart), `GET /attachments/{id}/download`, `DELETE /attachments/{id}` |
| Dashboard & Reports | `GET /dashboard`, `GET /reports` |

Attachment entity types: `assignment`, `group`, `project`, `transaction`, `note`.

## Notes for reviewers

- Seeded facts (names, grades, banks, amounts) are fictional sample data for UI previews.
- Dates are stored in UTC; the API normalizes PostgreSQL `NUMERIC`/float strings to JSON numbers.
- `frontend/dist/` is build output and is not committed; run `npm run build` to regenerate.