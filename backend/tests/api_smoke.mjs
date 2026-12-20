/**
 * University Hub - API smoke test.
 *
 * Usage: node backend/tests/api_smoke.mjs [baseUrl]
 * Default baseUrl: http://127.0.0.1:8000
 *
 * Requires the seeded demo database and the PHP dev server running.
 * The script creates and removes its own records; run seed.php --reset afterwards
 * to get back the pristine demo data.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const baseUrl = (process.argv[2] || 'http://127.0.0.1:8000').replace(/\/$/, '');
const here = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(here, '..', '.env');
const env = Object.fromEntries(
  readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => {
      const idx = line.indexOf('=');
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
    }),
);

let cookie = '';
let csrf = '';
let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, label, detail = '') {
  if (condition) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(`${label}${detail ? ' — ' + detail : ''}`);
    console.log(`  ✗ ${label}${detail ? ' — ' + detail : ''}`);
  }
}

async function api(method, url, { body, headers = {}, raw = false, skipCsrf = false } = {}) {
  const finalHeaders = { ...headers };
  if (cookie) finalHeaders.Cookie = cookie;
  if (method !== 'GET' && csrf && !skipCsrf) finalHeaders['X-CSRF-Token'] = csrf;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(baseUrl + url, { method, headers: finalHeaders, body: payload, redirect: 'manual' });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    const pair = c.split(';')[0];
    if (pair.startsWith('university_hub_session=')) {
      cookie = pair.endsWith('=') ? '' : pair;
    }
  }
  if (raw) return { status: res.status, res };
  let json = null;
  const text = await res.text();
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: res.status, body: json };
}

async function login(email, password) {
  const r = await api('POST', '/api/auth/login', { body: { email, password }, skipCsrf: true });
  if (r.status === 200 && r.body?.data?.csrfToken) csrf = r.body.data.csrfToken;
  return r;
}

function section(name) { console.log(`\n[${name}]`); }

// ---------------------------------------------------------------------------
// 1. Public endpoints / unauthenticated behaviour
// ---------------------------------------------------------------------------
section('Public + unauthenticated');
{
  const health = await api('GET', '/api');
  assert(health.status === 200 && health.body?.success === true, 'GET /api returns API info');

  const notFound = await api('GET', '/api/does-not-exist');
  assert(notFound.status === 404, 'unknown endpoint returns 404', `got ${notFound.status}`);

  const me = await api('GET', '/api/auth/me');
  assert(me.status === 200 && me.body?.data?.authenticated === false, 'GET /api/auth/me unauthenticated');

  const dash = await api('GET', '/api/dashboard');
  assert(dash.status === 401, 'GET /api/dashboard without session returns 401', `got ${dash.status}`);

  const reg = await api('POST', '/api/auth/register', { body: { name: 'Sneaky', email: 'sneaky@example.com', password: 'longenough1' }, skipCsrf: true });
  assert(reg.status === 403, 'registration closed once a user exists', `got ${reg.status}`);
}

// ---------------------------------------------------------------------------
// 2. Login / CSRF
// ---------------------------------------------------------------------------
section('Authentication');
{
  const bad = await login(env.SEED_USER_EMAIL, 'wrong-password');
  assert(bad.status === 401, 'wrong password rejected with 401', `got ${bad.status}`);

  const res = await login(env.SEED_USER_EMAIL, env.SEED_USER_PASSWORD);
  assert(res.status === 200 && res.body?.data?.user?.email === env.SEED_USER_EMAIL, 'login succeeds');
  assert(Boolean(csrf) && csrf.length === 64, 'login returns CSRF token');

  const me = await api('GET', '/api/auth/me');
  assert(me.body?.data?.authenticated === true && me.body.data.user.email === env.SEED_USER_EMAIL, 'GET /api/auth/me authenticated');

  const noCsrf = await api('POST', '/api/assignments', { body: { title: 'No CSRF' }, skipCsrf: true });
  assert(noCsrf.status === 403, 'POST without CSRF token rejected with 403', `got ${noCsrf.status}`);

  const badCsrf = await api('POST', '/api/assignments', { body: { title: 'Bad CSRF' }, headers: { 'X-CSRF-Token': 'nope' }, skipCsrf: true });
  assert(badCsrf.status === 403, 'POST with wrong CSRF token rejected with 403', `got ${badCsrf.status}`);
}

// ---------------------------------------------------------------------------
// 3. Reads
// ---------------------------------------------------------------------------
section('Read endpoints');
let state = {};
{
  const dash = await api('GET', '/api/dashboard');
  assert(dash.status === 200 && dash.body?.data?.user?.email === env.SEED_USER_EMAIL, 'dashboard loads');
  const d = dash.body?.data;
  assert(d?.current_year?.year_number === 2, 'dashboard current year is Year 2', JSON.stringify(d?.current_year));
  assert(Array.isArray(d?.assignment_counts) === false && d?.assignment_counts?.total === 20, 'dashboard assignment counts total = 20', JSON.stringify(d?.assignment_counts));
  assert(d?.academic_progress?.total_credits > 0, 'dashboard academic progress has credits');

  const years = await api('GET', '/api/academic-years');
  state.years = years.body?.data || [];
  assert(years.status === 200 && state.years.length === 4, 'academic years returns 4');
  assert(state.years.every((y) => y.semesters.length === 2), 'every academic year has 2 semesters');
  const y2 = state.years.find((y) => y.year_number === 2);
  assert(y2?.status === 'active', 'year 2 is active');
  const y2s2 = y2?.semesters.find((s) => s.semester_number === 2);
  assert(y2s2?.status === 'active', 'year 2 semester 2 is active');
  state.activeSemester = y2s2;

  const yearDetail = await api('GET', `/api/academic-years/${y2.id}`);
  assert(yearDetail.status === 200 && yearDetail.body.data.subjects.length > 0 && yearDetail.body.data.achievements.length > 0, 'academic year detail includes subjects + achievements');

  const subjects = await api('GET', '/api/subjects');
  state.subjects = subjects.body?.data || [];
  assert(subjects.status === 200 && state.subjects.length === 17, 'subjects returns 17', `got ${state.subjects.length}`);
  const activeSubjects = await api('GET', `/api/subjects?semester_id=${state.activeSemester.id}`);
  state.activeSubjects = activeSubjects.body?.data || [];
  assert(state.activeSubjects.length === 5, 'active semester has 5 subjects', `got ${state.activeSubjects.length}`);
  const cs204 = state.activeSubjects.find((s) => s.code === 'CS204');
  state.cs204 = cs204;

  const subjectDetail = await api('GET', `/api/subjects/${cs204.id}`);
  assert(subjectDetail.status === 200 && subjectDetail.body.data.grades.length >= 3, 'subject detail includes grades');
  assert(subjectDetail.body.data.assignments.length >= 1, 'subject detail includes assignments');

  const teachers = await api('GET', '/api/teachers');
  assert(teachers.status === 200 && teachers.body.data.length === 8, 'teachers returns 8');

  const schedules = await api('GET', `/api/schedules?semester_id=${state.activeSemester.id}`);
  state.schedules = schedules.body?.data || [];
  assert(schedules.status === 200 && state.schedules.length === 11, 'active semester schedules return 11', `got ${state.schedules.length}`);

  const assignments = await api('GET', '/api/assignments');
  state.assignments = assignments.body?.data || [];
  assert(assignments.status === 200 && state.assignments.length === 20, 'assignments returns 20', `got ${state.assignments.length}`);
  const overdue = state.assignments.filter((a) => a.effective_status === 'overdue');
  assert(overdue.length === 2, 'two seeded assignments are overdue', `got ${overdue.length}`);
  const filtered = await api('GET', '/api/assignments?category=homework&status=pending');
  assert(filtered.body.data.every((a) => a.category === 'homework' && a.status === 'pending' && a.effective_status !== 'overdue'), 'assignment status filter works');
  const searched = await api('GET', '/api/assignments?search=midterm');
  assert(searched.body.data.length >= 2, 'assignment search works');
  const sorted = await api('GET', '/api/assignments?sort=priority&order=desc');
  assert(sorted.body.data[0].priority === 'high', 'assignment sort by priority works');

  const groups = await api('GET', '/api/groups');
  state.groups = groups.body?.data || [];
  assert(groups.status === 200 && state.groups.length === 3, 'groups returns 3');
  const groupDetail = await api('GET', `/api/groups/${state.groups[0].id}`);
  assert(groupDetail.body.data.members.length >= 3, 'group detail includes members');

  const projects = await api('GET', '/api/projects');
  state.projects = projects.body?.data || [];
  assert(projects.status === 200 && state.projects.length === 4, 'projects returns 4');

  const enrollments = await api('GET', '/api/enrollments');
  state.enrollments = enrollments.body?.data || [];
  assert(enrollments.status === 200 && state.enrollments.length === 4, 'enrollments returns 4');
  const currentEnrollment = state.enrollments.find((e) => e.semester_id === state.activeSemester.id);
  state.currentEnrollment = currentEnrollment;
  assert(currentEnrollment?.paid_amount === 30000 && currentEnrollment?.verified_amount === 15000, 'enrollment paid/verified totals are correct', JSON.stringify(currentEnrollment));

  const txs = await api('GET', '/api/transactions');
  state.transactions = txs.body?.data || [];
  assert(txs.status === 200 && state.transactions.length === 5, 'transactions returns 5');

  const plans = await api('GET', '/api/plans');
  state.plans = plans.body?.data || [];
  assert(plans.status === 200 && state.plans.length === 11, 'plans returns 11');

  const todos = await api('GET', '/api/todos');
  state.todos = todos.body?.data || [];
  assert(todos.status === 200 && state.todos.length === 8, 'todos returns 8');

  const goals = await api('GET', '/api/goals');
  state.goals = goals.body?.data || [];
  assert(goals.status === 200 && state.goals.length === 6, 'goals returns 6');

  const reminders = await api('GET', '/api/reminders');
  assert(reminders.status === 200 && reminders.body.data.length === 4, 'reminders returns 4');

  const notes = await api('GET', '/api/notes');
  state.notes = notes.body?.data || [];
  assert(notes.status === 200 && state.notes.length === 6, 'notes returns 6');
  assert(state.notes[0].pinned === true, 'pinned note comes first');

  const grades = await api('GET', '/api/grades');
  assert(grades.status === 200 && grades.body.data.length === 9, 'grades returns 9');

  const achievements = await api('GET', '/api/achievements');
  assert(achievements.status === 200 && achievements.body.data.length === 6, 'achievements returns 6');

  const reports = await api('GET', '/api/reports');
  state.reports = reports.body?.data;
  assert(reports.status === 200 && state.reports?.overall?.total_assignments === 20, 'reports overall totals');
  assert(state.reports?.completion_trend?.length === 8, 'reports completion trend has 8 weeks');
  assert(state.reports?.subject_grades?.length === 17, 'reports subject grades has 17 subjects');
  assert(state.reports?.semester_performance?.length === 8, 'reports semester performance has 8 semesters');
  assert(state.reports?.year_progress?.length === 4, 'reports year progress has 4 years');
  assert(state.reports?.assignments_by_status?.length === 4, 'reports assignment status chart data');
  assert(state.reports?.payment_summary?.verified === 4, 'reports payment summary');
}

// ---------------------------------------------------------------------------
// 4. Assignment CRUD + validation
// ---------------------------------------------------------------------------
section('Assignment CRUD');
{
  const bad = await api('POST', '/api/assignments', { body: { title: '', category: 'nope' } });
  assert(bad.status === 422 && bad.body?.errors?.title && bad.body?.errors?.category && bad.body?.errors?.deadline, 'assignment validation returns 422 with field errors', JSON.stringify(bad.body?.errors));

  const created = await api('POST', '/api/assignments', {
    body: {
      title: 'Smoke Test Assignment',
      description: 'Created by api_smoke.mjs',
      subject_id: state.cs204.id,
      category: 'homework',
      deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
      priority: 'high',
      status: 'pending',
    },
  });
  assert(created.status === 201 && created.body?.data?.title === 'Smoke Test Assignment', 'create assignment returns 201');
  const id = created.body.data.id;
  state.testAssignment = created.body.data;

  const updated = await api('PUT', `/api/assignments/${id}`, { body: { title: 'Smoke Test Assignment (edited)', priority: 'low', status: 'in_progress' } });
  assert(updated.status === 200 && updated.body.data.title === 'Smoke Test Assignment (edited)' && updated.body.data.priority === 'low' && updated.body.data.status === 'in_progress', 'partial PUT keeps other fields and updates', JSON.stringify(updated.body));

  const patched = await api('PATCH', `/api/assignments/${id}/status`, { body: { status: 'completed' } });
  assert(patched.status === 200 && patched.body.data.status === 'completed' && patched.body.data.completed_at !== null, 'PATCH status to completed sets completed_at');

  const reopened = await api('PATCH', `/api/assignments/${id}/status`, { body: { status: 'pending' } });
  assert(reopened.status === 200 && reopened.body.data.completed_at === null, 'reopening clears completed_at');

  const expired = await api('POST', '/api/assignments', {
    body: { title: 'Expired Smoke Test', deadline: new Date(Date.now() - 86400000).toISOString(), category: 'exam' },
  });
  assert(expired.status === 201 && expired.body.data.effective_status === 'overdue', 'past deadline becomes overdue');

  // Attachment upload / download / delete
  const form = new FormData();
  form.append('entity_type', 'assignment');
  form.append('entity_id', String(id));
  form.append('file', new Blob(['Hello University Hub attachment'], { type: 'text/plain' }), 'smoke-note.txt');
  const upload = await api('POST', '/api/attachments', { body: form });
  assert(upload.status === 201 && upload.body?.data?.original_name === 'smoke-note.txt', 'upload attachment returns 201', JSON.stringify(upload.body));
  const attachmentId = upload.body?.data?.id;

  const detail = await api('GET', `/api/assignments/${id}`);
  assert(detail.status === 200 && detail.body.data.attachments.length === 1, 'assignment detail lists the uploaded attachment');

  const download = await api('GET', `/api/attachments/${attachmentId}/download`, { raw: true });
  const downloadText = await download.res.text();
  assert(download.status === 200 && downloadText === 'Hello University Hub attachment', 'attachment download returns the stored content', `status ${download.status}`);
  assert((download.res.headers.get('content-disposition') || '').startsWith('attachment;'), 'download is sent as attachment');

  const evil = new FormData();
  evil.append('entity_type', 'assignment');
  evil.append('entity_id', String(id));
  evil.append('file', new Blob(['<?php echo 1; ?>'], { type: 'text/plain' }), 'evil.php');
  const evilUpload = await api('POST', '/api/attachments', { body: evil });
  assert(evilUpload.status === 422, 'upload of .php file rejected with 422', `got ${evilUpload.status}`);

  const mismatched = new FormData();
  mismatched.append('entity_type', 'assignment');
  mismatched.append('entity_id', String(id));
  mismatched.append('file', new Blob(['not really an image'], { type: 'text/plain' }), 'fake.png');
  const mismatchUpload = await api('POST', '/api/attachments', { body: mismatched });
  assert(mismatchUpload.status === 422, 'upload with mismatched content/extension rejected', `got ${mismatchUpload.status}`);

  const delAttachment = await api('DELETE', `/api/attachments/${attachmentId}`);
  assert(delAttachment.status === 200, 'delete attachment works');

  const after = await api('GET', `/api/assignments/${id}`);
  assert(after.body.data.attachments.length === 0, 'attachment removed after delete');

  const del = await api('DELETE', `/api/assignments/${id}`);
  assert(del.status === 200, 'delete assignment works');
  const gone = await api('GET', `/api/assignments/${id}`);
  assert(gone.status === 404, 'deleted assignment returns 404');

  const delExpired = await api('DELETE', `/api/assignments/${expired.body.data.id}`);
  assert(delExpired.status === 200, 'cleanup expired assignment');
}

// ---------------------------------------------------------------------------
// 5. Schedule CRUD + overlap protection
// ---------------------------------------------------------------------------
section('Schedule CRUD');
{
  const overlap = await api('POST', '/api/schedules', {
    body: { subject_id: state.activeSubjects[1].id, day_of_week: 1, start_time: '09:00', end_time: '11:00' },
  });
  assert(overlap.status === 422 && overlap.body?.errors?.start_time, 'overlapping schedule rejected with 422', JSON.stringify(overlap.body?.errors));

  const badTime = await api('POST', '/api/schedules', {
    body: { subject_id: state.activeSubjects[1].id, day_of_week: 6, start_time: '11:00', end_time: '10:00' },
  });
  assert(badTime.status === 422 && badTime.body?.errors?.end_time, 'end before start rejected');

  const created = await api('POST', '/api/schedules', {
    body: { subject_id: state.activeSubjects[1].id, day_of_week: 6, start_time: '09:00', end_time: '10:30', classroom: 'Z-101' },
  });
  assert(created.status === 201 && created.body.data.semester_id === state.activeSemester.id && created.body.data.classroom === 'Z-101', 'create schedule returns 201 with subject semester', JSON.stringify(created.body));
  const id = created.body.data.id;

  const updated = await api('PUT', `/api/schedules/${id}`, { body: { subject_id: state.activeSubjects[1].id, day_of_week: 6, start_time: '09:30', end_time: '11:00', classroom: 'Z-102', teacher_name: 'Guest Lecturer' } });
  assert(updated.status === 200 && updated.body.data.start_time === '09:30:00' && updated.body.data.classroom === 'Z-102', 'update schedule works', JSON.stringify(updated.body));

  const del = await api('DELETE', `/api/schedules/${id}`);
  assert(del.status === 200, 'delete schedule works');
}

// ---------------------------------------------------------------------------
// 6. Subjects / teachers / grades
// ---------------------------------------------------------------------------
section('Subjects, teachers, grades');
{
  const teacher = await api('POST', '/api/teachers', { body: { name: 'Dr. Test Teacher', email: 'test.teacher@bit.example', department: 'Testing' } });
  assert(teacher.status === 201, 'create teacher returns 201');
  const teacherId = teacher.body.data.id;

  const subject = await api('POST', '/api/subjects', { body: { semester_id: state.activeSemester.id, teacher_id: teacherId, code: 'tt101', name: 'Testing 101', credits: 2, final_score: 87.5, letter_grade: 'A-' } });
  assert(subject.status === 201 && subject.body.data.code === 'TT101' && subject.body.data.teacher_name === 'Dr. Test Teacher' && subject.body.data.color === '#8b5cf6', 'create subject normalises code and defaults color', JSON.stringify(subject.body));
  const subjectId = subject.body.data.id;

  const dup = await api('POST', '/api/subjects', { body: { semester_id: state.activeSemester.id, code: 'TT101', name: 'Duplicate' } });
  assert(dup.status === 422 && dup.body?.errors?.code, 'duplicate subject code in same semester rejected');

  const badColor = await api('PUT', `/api/subjects/${subjectId}`, { body: { color: 'purple' } });
  assert(badColor.status === 422 && badColor.body?.errors?.color, 'invalid color rejected');

  const updated = await api('PUT', `/api/subjects/${subjectId}`, { body: { name: 'Testing 101 Advanced', credits: 3, color: '#22c55e' } });
  assert(updated.status === 200 && updated.body.data.name === 'Testing 101 Advanced' && updated.body.data.credits === 3 && updated.body.data.color === '#22c55e', 'update subject works', JSON.stringify(updated.body));

  const grade = await api('POST', '/api/grades', { body: { subject_id: subjectId, title: 'Smoke Quiz', grade_type: 'quiz', score: 8, max_score: 10, weight: 20, recorded_at: '2026-12-01' } });
  assert(grade.status === 201 && grade.body.data.percentage === 80, 'create grade computes percentage');
  const gradeId = grade.body.data.id;

  const badGrade = await api('POST', '/api/grades', { body: { subject_id: subjectId, title: 'Impossible', score: 12, max_score: 10 } });
  assert(badGrade.status === 422 && badGrade.body?.errors?.score, 'score greater than max rejected');

  const delGrade = await api('DELETE', `/api/grades/${gradeId}`);
  assert(delGrade.status === 200, 'delete grade works');

  const delSubject = await api('DELETE', `/api/subjects/${subjectId}`);
  assert(delSubject.status === 200, 'delete subject works');

  const delTeacher = await api('DELETE', `/api/teachers/${teacherId}`);
  assert(delTeacher.status === 200, 'delete teacher works');
}

// ---------------------------------------------------------------------------
// 7. Groups & members / projects
// ---------------------------------------------------------------------------
section('Groups and projects');
{
  const group = await api('POST', '/api/groups', {
    body: { name: 'Smoke Team', project_title: 'Smoke Project', subject_id: state.cs204.id, deadline: new Date(Date.now() + 7 * 86400000).toISOString(), shared_link: 'https://example.com/shared', progress: 10 },
  });
  assert(group.status === 201 && group.body.data.name === 'Smoke Team' && group.body.data.deadline !== null, 'create group returns 201', JSON.stringify(group.body));
  const groupId = group.body.data.id;

  const badLink = await api('POST', '/api/groups', { body: { name: 'Bad Link Team', shared_link: 'javascript:alert(1)' } });
  assert(badLink.status === 422 && badLink.body?.errors?.shared_link, 'javascript: link rejected');

  const member = await api('POST', `/api/groups/${groupId}/members`, { body: { name: 'Test Member', email: 'member@example.com', role: 'Tester', responsibility: 'Testing' } });
  assert(member.status === 201 && member.body.data.name === 'Test Member', 'add group member');
  const memberId = member.body.data.id;

  const memberUpdated = await api('PUT', `/api/groups/${groupId}/members/${memberId}`, { body: { responsibility: 'Testing everything' } });
  assert(memberUpdated.status === 200 && memberUpdated.body.data.responsibility === 'Testing everything', 'update group member');

  const groupUpdated = await api('PUT', `/api/groups/${groupId}`, { body: { name: 'Smoke Team Renamed', status: 'completed' } });
  assert(groupUpdated.status === 200 && groupUpdated.body.data.progress === 100 && groupUpdated.body.data.status === 'completed', 'completing group sets progress 100', JSON.stringify(groupUpdated.body.data));
  assert(groupUpdated.body.data.members.length === 1, 'group detail returns members');

  const delMember = await api('DELETE', `/api/groups/${groupId}/members/${memberId}`);
  assert(delMember.status === 200, 'remove group member');
  const delGroup = await api('DELETE', `/api/groups/${groupId}`);
  assert(delGroup.status === 200, 'delete group');

  const project = await api('POST', '/api/projects', {
    body: { title: 'Smoke Project', description: 'Testing project CRUD', subject_id: state.cs204.id, github_link: 'https://github.com/example/smoke', status: 'in_progress', progress: 25, deadline: new Date(Date.now() + 10 * 86400000).toISOString() },
  });
  assert(project.status === 201 && project.body.data.progress === 25 && project.body.data.github_link === 'https://github.com/example/smoke', 'create project', JSON.stringify(project.body));
  const projectId = project.body.data.id;

  const projectCompleted = await api('PUT', `/api/projects/${projectId}`, { body: { status: 'completed' } });
  assert(projectCompleted.status === 200 && projectCompleted.body.data.progress === 100, 'completed project sets progress to 100');

  const delProject = await api('DELETE', `/api/projects/${projectId}`);
  assert(delProject.status === 200, 'delete project');
}

// ---------------------------------------------------------------------------
// 8. Enrollment + transactions (manual verification, no banking secrets)
// ---------------------------------------------------------------------------
section('Enrollment and transactions');
{
  const dupEnrollment = await api('POST', '/api/enrollments', {
    body: { academic_year_id: state.years[1].id, semester_id: state.activeSemester.id, enrollment_date: '2026-12-01', tuition_amount: 30000 },
  });
  assert(dupEnrollment.status === 422 && dupEnrollment.body?.errors?.semester_id, 'duplicate enrollment rejected');

  const mismatch = await api('POST', '/api/enrollments', {
    body: { academic_year_id: state.years[0].id, semester_id: state.activeSemester.id, enrollment_date: '2026-12-01', tuition_amount: 30000 },
  });
  assert(mismatch.status === 422 && mismatch.body?.errors?.semester_id, 'semester must belong to the academic year');

  const tx = await api('POST', '/api/transactions', {
    body: { enrollment_id: state.currentEnrollment.id, amount: 500, payment_date: '2026-12-18', bank_name: 'Test Bank', reference: 'SMOKE-001', transaction_link: 'https://bank.example/receipt/smoke-001' },
  });
  assert(tx.status === 201 && tx.body.data.verification_status === 'pending', 'new transaction starts as pending', JSON.stringify(tx.body));
  const txId = tx.body.data.id;

  const secret = await api('POST', '/api/transactions', {
    body: { enrollment_id: state.currentEnrollment.id, amount: 500, payment_date: '2026-12-18', bank_name: 'Test Bank', otp_code: '123456' },
  });
  assert(secret.status === 422, 'banking secret fields (OTP/PIN/password) rejected', `got ${secret.status}`);

  const verified = await api('PATCH', `/api/transactions/${txId}/verification`, { body: { verification_status: 'verified', notes: 'Checked bank statement manually' } });
  assert(verified.status === 200 && verified.body.data.verification_status === 'verified' && verified.body.data.verified_at !== null, 'manual verification marks verified with timestamp', JSON.stringify(verified.body));

  const rejected = await api('PATCH', `/api/transactions/${txId}/verification`, { body: { verification_status: 'rejected' } });
  assert(rejected.status === 200 && rejected.body.data.verified_at === null && rejected.body.data.notes === 'Checked bank statement manually', 'rejected clears timestamp and keeps notes');

  const updateTx = await api('PUT', `/api/transactions/${txId}`, { body: { amount: 750, reference: 'SMOKE-002' } });
  assert(updateTx.status === 200 && updateTx.body.data.amount === 750, 'update transaction (verification status untouched)', JSON.stringify(updateTx.body.data));

  const receivable = await api('GET', `/api/enrollments`);
  const current = receivable.body.data.find((e) => e.id === state.currentEnrollment.id);
  assert(current.paid_amount === 30750, 'enrollment paid total reflects new transaction', JSON.stringify(current));

  const badLinkTx = await api('POST', '/api/transactions', {
    body: { enrollment_id: state.currentEnrollment.id, amount: 100, payment_date: '2026-12-18', bank_name: 'Bank', transaction_link: 'ftp://bank.example/x' },
  });
  assert(badLinkTx.status === 422 && badLinkTx.body?.errors?.transaction_link, 'non-http transaction link rejected');

  const delTx = await api('DELETE', `/api/transactions/${txId}`);
  assert(delTx.status === 200, 'delete transaction');

  // Enrollment CRUD using Year 3 (has no enrollment yet)
  const y3 = state.years[2];
  const createdEnrollment = await api('POST', '/api/enrollments', {
    body: { academic_year_id: y3.id, semester_id: y3.semesters[0].id, enrollment_date: '2027-06-01', tuition_amount: 32000 },
  });
  assert(createdEnrollment.status === 201 && createdEnrollment.body.data.tuition_amount === 32000, 'create enrollment for Year 3');
  const enrollmentId = createdEnrollment.body.data.id;

  const updatedEnrollment = await api('PUT', `/api/enrollments/${enrollmentId}`, { body: { tuition_amount: 32500, notes: 'Adjusted fee' } });
  assert(updatedEnrollment.status === 200 && updatedEnrollment.body.data.tuition_amount === 32500, 'update enrollment');

  const delEnrollment = await api('DELETE', `/api/enrollments/${enrollmentId}`);
  assert(delEnrollment.status === 200, 'delete enrollment');
}

// ---------------------------------------------------------------------------
// 9. Study planner + notes + goals + reminders
// ---------------------------------------------------------------------------
section('Study planner, notes, goals, reminders');
{
  const plan = await api('POST', '/api/plans', {
    body: { title: 'Smoke Study Session', plan_type: 'daily', category: 'study', start_date: '2026-12-18', start_time: '08:00', end_time: '09:30', subject_id: state.cs204.id, priority: 'high' },
  });
  assert(plan.status === 201 && plan.body.data.end_date === '2026-12-18' && plan.body.data.start_time === '08:00:00', 'create plan defaults end_date to start_date', JSON.stringify(plan.body));
  const planId = plan.body.data.id;

  const badPlan = await api('POST', '/api/plans', { body: { title: 'Bad Dates', start_date: '2026-12-18', end_date: '2026-12-10' } });
  assert(badPlan.status === 422 && badPlan.body?.errors?.end_date, 'plan with end_date before start_date rejected');

  const planUpdated = await api('PUT', `/api/plans/${planId}`, { body: { status: 'completed' } });
  assert(planUpdated.status === 200 && planUpdated.body.data.progress === 100, 'completed plan sets progress 100');

  const planList = await api('GET', '/api/plans?from=2026-12-18&to=2026-12-18');
  assert(planList.body.data.some((p) => p.id === planId), 'plan date-range filter finds the plan');
  await api('DELETE', `/api/plans/${planId}`);

  const todo = await api('POST', '/api/todos', { body: { title: 'Smoke Todo', priority: 'high', due_date: '2026-12-20' } });
  assert(todo.status === 201 && todo.body.data.is_done === false, 'create todo');
  const todoId = todo.body.data.id;
  const todoDone = await api('PUT', `/api/todos/${todoId}`, { body: { is_done: true } });
  assert(todoDone.status === 200 && todoDone.body.data.is_done === true && todoDone.body.data.title === 'Smoke Todo', 'toggle todo done');
  await api('DELETE', `/api/todos/${todoId}`);

  const goal = await api('POST', '/api/goals', { body: { title: 'Smoke Goal', category: 'Testing', progress: 30, target_date: '2027-01-01' } });
  assert(goal.status === 201 && goal.body.data.progress === 30, 'create goal');
  const goalId = goal.body.data.id;
  const goalDone = await api('PUT', `/api/goals/${goalId}`, { body: { status: 'completed' } });
  assert(goalDone.status === 200 && goalDone.body.data.progress === 100, 'completed goal sets progress 100');
  await api('DELETE', `/api/goals/${goalId}`);

  const reminder = await api('POST', '/api/reminders', { body: { title: 'Smoke Reminder', remind_at: '2026-12-20T09:00:00+07:00' } });
  assert(reminder.status === 201 && reminder.body.data.remind_at.endsWith('Z'), 'create reminder stores UTC ISO timestamp', reminder.body?.data?.remind_at);
  const reminderId = reminder.body.data.id;
  const reminderDone = await api('PUT', `/api/reminders/${reminderId}`, { body: { is_done: true } });
  assert(reminderDone.status === 200 && reminderDone.body.data.is_done === true, 'complete reminder');
  await api('DELETE', `/api/reminders/${reminderId}`);

  const note = await api('POST', '/api/notes', { body: { title: 'Smoke Note', content: 'Line one\nLine two', tags: 'test,smoke', pinned: true, subject_id: state.cs204.id } });
  assert(note.status === 201 && note.body.data.pinned === true && note.body.data.subject_code === 'CS204', 'create note', JSON.stringify(note.body));
  const noteId = note.body.data.id;
  const noteUpdated = await api('PUT', `/api/notes/${noteId}`, { body: { title: 'Smoke Note Edited', pinned: false } });
  assert(noteUpdated.status === 200 && noteUpdated.body.data.content === 'Line one\nLine two' && noteUpdated.body.data.pinned === false, 'update note keeps content');
  const noteSearch = await api('GET', '/api/notes?search=Smoke');
  assert(noteSearch.body.data.some((n) => n.id === noteId), 'note search works');
  await api('DELETE', `/api/notes/${noteId}`);
}

// ---------------------------------------------------------------------------
// 10. Achievements + academic progression
// ---------------------------------------------------------------------------
section('Achievements and academic progression');
{
  const y2 = state.years[1];
  const ach = await api('POST', '/api/achievements', { body: { academic_year_id: y2.id, semester_id: state.activeSemester.id, title: 'Smoke Achievement', category: 'award', achieved_date: '2026-12-18' } });
  assert(ach.status === 201 && ach.body.data.title === 'Smoke Achievement', 'create achievement');
  const achId = ach.body.data.id;
  const achBad = await api('POST', '/api/achievements', { body: { academic_year_id: y2.id, semester_id: state.years[0].semesters[0].id, title: 'Mismatch' } });
  assert(achBad.status === 422 && achBad.body?.errors?.semester_id, 'achievement semester must belong to the year');
  await api('DELETE', `/api/achievements/${achId}`);

  // Activate Year 3 manually: Year 2 should become completed, Year 3 active.
  const activate = await api('POST', `/api/academic-years/${state.years[2].id}/activate`, { body: {} });
  assert(activate.status === 200 && activate.body.data.year.status === 'active', 'activate Year 3 works', JSON.stringify(activate.body));
  assert(activate.body.data.year.semesters.find((s) => s.semester_number === 1).status === 'active', 'Year 3 Semester 1 becomes active');

  const yearsAfter = (await api('GET', '/api/academic-years')).body.data;
  assert(yearsAfter.find((y) => y.year_number === 2).status === 'completed', 'previous active Year 2 becomes completed');
  assert(yearsAfter.find((y) => y.year_number === 3).status === 'active', 'Year 3 is active');

  // Move to Year 3 Semester 2 via semester status endpoint.
  const y3s2 = yearsAfter.find((y) => y.year_number === 3).semesters.find((s) => s.semester_number === 2);
  const s2 = await api('POST', `/api/semesters/${y3s2.id}/status`, { body: { status: 'active' } });
  assert(s2.status === 200, 'set Year 3 Semester 2 active');
  const yearsAfter2 = (await api('GET', '/api/academic-years')).body.data;
  const y3After = yearsAfter2.find((y) => y.year_number === 3);
  assert(y3After.semesters.find((s) => s.semester_number === 1).status === 'completed' && y3After.semesters.find((s) => s.semester_number === 2).status === 'active', 'semester progression marks S1 completed and S2 active');

  // Restore: activate Year 2 (Semester 2 stays the active one explicitly).
  const restore = await api('POST', `/api/academic-years/${y2.id}/activate`, { body: { semester_id: state.activeSemester.id } });
  assert(restore.status === 200 && restore.body.data.year.status === 'active', 'restore Year 2 active');
  const yearsRestored = (await api('GET', '/api/academic-years')).body.data;
  const y2r = yearsRestored.find((y) => y.year_number === 2);
  assert(y2r.status === 'active' && y2r.semesters.find((s) => s.semester_number === 2).status === 'active' && y2r.semesters.find((s) => s.semester_number === 1).status === 'completed', 'Year 2 Semester 2 restored as active');

  // Semester metadata edit
  const semEdit = await api('PUT', `/api/semesters/${state.activeSemester.id}`, { body: { title: 'Semester 2', start_date: '2026-11-02', end_date: '2027-03-06' } });
  assert(semEdit.status === 200 && semEdit.body.data.start_date === '2026-11-02', 'semester metadata update works');

  // Academic year CRUD validation (all 4 years exist, so duplicate must be rejected)
  const dupYear = await api('POST', '/api/academic-years', { body: { year_number: 1, title: 'Duplicate Year 1' } });
  assert(dupYear.status === 422 && dupYear.body?.errors?.year_number, 'duplicate academic year rejected');

  const y4 = yearsRestored.find((y) => y.year_number === 4);
  const yearUpdate = await api('PUT', `/api/academic-years/${y4.id}`, { body: { title: 'Year 4 — Capstone & Specialisation', description: 'Final year' } });
  assert(yearUpdate.status === 200 && yearUpdate.body.data.title === 'Year 4 — Capstone & Specialisation', 'update academic year works');
}

// ---------------------------------------------------------------------------
// 11. Profile + password
// ---------------------------------------------------------------------------
section('Profile');
{
  const profile = await api('PUT', '/api/auth/profile', { body: { name: 'Alex Rayu', university: 'Bangkok Institute of Technology', major: 'B.Sc. Computer Science', student_id: 'CS-2023-0148', year_level: 2, phone: '+66 80 000 0000', location: 'Bangkok, Thailand', bio: 'Updated by smoke test.' } });
  assert(profile.status === 200 && profile.body.data.bio === 'Updated by smoke test.', 'profile update works');

  const badProfile = await api('PUT', '/api/auth/profile', { body: { name: '' } });
  assert(badProfile.status === 422 && badProfile.body?.errors?.name, 'profile validation rejects empty name');

  const wrongPw = await api('PUT', '/api/auth/password', { body: { current_password: 'nope', new_password: 'newpassword123' } });
  assert(wrongPw.status === 422 && wrongPw.body?.errors?.current_password, 'wrong current password rejected');

  const changed = await api('PUT', '/api/auth/password', { body: { current_password: env.SEED_USER_PASSWORD, new_password: 'TempPassword2026!' } });
  assert(changed.status === 200 && changed.body?.data?.csrfToken, 'password change returns new CSRF token');
  csrf = changed.body.data.csrfToken;

  // change it back
  const back = await api('PUT', '/api/auth/password', { body: { current_password: 'TempPassword2026!', new_password: env.SEED_USER_PASSWORD } });
  assert(back.status === 200, 'password changed back');
  csrf = back.body.data.csrfToken;
}

// ---------------------------------------------------------------------------
// 12. Reports reflect the cleaned-up dataset
// ---------------------------------------------------------------------------
section('Reports after cleanup');
{
  const reports = await api('GET', '/api/reports');
  assert(reports.status === 200 && reports.body.data.overall.total_assignments === 20, 'assignment count back to 20 after cleanup');
  assert(reports.body.data.subject_grades.length === 17, 'subject count back to 17 after cleanup');
}

// ---------------------------------------------------------------------------
// 13. Logout
// ---------------------------------------------------------------------------
section('Logout');
{
  const out = await api('POST', '/api/auth/logout');
  assert(out.status === 200, 'logout succeeds');
  csrf = '';
  const dash = await api('GET', '/api/dashboard');
  assert(dash.status === 401, 'dashboard returns 401 after logout', `got ${dash.status}`);
}

console.log(`\n================ RESULT ================`);
console.log(`Passed: ${passed}  Failed: ${failed}`);
if (failed > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(' - ' + f);
  process.exitCode = 1;
}