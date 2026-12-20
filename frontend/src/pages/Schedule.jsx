import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  CalendarRange,
} from 'lucide-react';
import { academicYearsApi, schedulesApi, subjectsApi } from '../services/resources.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge from '../components/common/Badge.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import {
  addDays,
  monthGrid,
  monthLabel,
  sameDay,
  startOfWeek,
  toDateInput,
  formatTime,
  dayName,
  DAY_SHORT,
} from '../utils/date.js';
import { DAY_OPTIONS } from '../utils/constants.js';

const VIEWS = [
  { id: 'day', label: 'Daily' },
  { id: 'week', label: 'Weekly' },
  { id: 'month', label: 'Monthly' },
];

const EMPTY_FORM = {
  semester_id: '',
  subject_id: '',
  day_of_week: 1,
  start_time: '08:00',
  end_time: '09:30',
  teacher_name: '',
  classroom: '',
  notes: '',
};

function to12h(value) {
  const t = formatTime(value);
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

function ClassCard({ slot, onEdit, onDelete }) {
  const color = slot.subject_color || '#8b5cf6';
  return (
    <div
      className="rounded-xl border border-white/8 bg-night-900/50 p-3 transition hover:border-violet-400/30"
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-100">
            <span className="mr-1.5" style={{ color }}>{slot.subject_code}</span>
            {slot.subject_name}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3 w-3" /> {to12h(slot.start_time)} – {to12h(slot.end_time)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(slot)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title="Edit class"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(slot)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200"
            title="Delete class"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
        {slot.teacher_display ? (
          <span className="inline-flex items-center gap-1"><User className="h-3 w-3" />{slot.teacher_display}</span>
        ) : null}
        {slot.classroom ? (
          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{slot.classroom}</span>
        ) : null}
      </div>
      {slot.notes ? <p className="mt-1.5 text-[11px] text-slate-500">{slot.notes}</p> : null}
    </div>
  );
}

export default function Schedule() {
  const toast = useToast();
  const yearsState = useAsync(() => academicYearsApi.list(), []);
  const [semesterId, setSemesterId] = useState('');
  const [view, setView] = useState('week');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const years = yearsState.data || [];

  const semesters = useMemo(() => {
    return years.flatMap((year) =>
      (year.semesters || []).map((sem) => ({
        id: sem.id,
        label: `Year ${year.year_number} · ${sem.title}`,
        status: sem.status,
        yearId: year.id,
      })),
    );
  }, [years]);

  // Default semester: the active one.
  const activeSemester = semesters.find((s) => s.status === 'active') || semesters[semesters.length - 1];
  const effectiveSemesterId = semesterId || (activeSemester ? String(activeSemester.id) : '');

  const scheduleState = useAsync(
    () => schedulesApi.list({ semester_id: effectiveSemesterId || undefined }),
    [effectiveSemesterId, version],
  );
  const schedules = scheduleState.data || [];

  const subjectsState = useAsync(
    () => subjectsApi.list({ semester_id: effectiveSemesterId || undefined }),
    [effectiveSemesterId, version],
  );
  const subjects = subjectsState.data || [];

  const byDay = useMemo(() => {
    const map = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const slot of schedules) {
      const key = Number(slot.day_of_week);
      if (map[key]) map[key].push(slot);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    }
    return map;
  }, [schedules]);

  const weekStart = startOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const gridDays = monthGrid(anchorDate);

  const openCreate = (prefill = {}) => {
    setEditing(null);
    const firstSubject = subjects[0];
    setForm({
      ...EMPTY_FORM,
      semester_id: effectiveSemesterId || '',
      subject_id: firstSubject ? String(firstSubject.id) : '',
      ...prefill,
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (slot) => {
    setEditing(slot);
    setForm({
      semester_id: String(slot.semester_id),
      subject_id: String(slot.subject_id),
      day_of_week: Number(slot.day_of_week),
      start_time: formatTime(slot.start_time),
      end_time: formatTime(slot.end_time),
      teacher_name: slot.teacher_name || '',
      classroom: slot.classroom || '',
      notes: slot.notes || '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const formSubjects = useMemo(() => {
    // Use all subjects for the chosen semester. If the chosen semester differs
    // from the page filter, fetch-on-change is overkill: filter from `subjects`
    // when it matches, otherwise fall back to subjects already loaded.
    return subjects;
  }, [subjects]);

  const submit = async (event) => {
    event.preventDefault();
    const localErrors = {};
    if (!form.subject_id) localErrors.subject_id = 'Please choose a subject.';
    if (!form.start_time) localErrors.start_time = 'Start time is required.';
    if (!form.end_time) localErrors.end_time = 'End time is required.';
    if (localErrors.start_time === undefined && localErrors.end_time === undefined && form.end_time <= form.start_time) {
      localErrors.end_time = 'End time must be after the start time.';
    }
    if (Object.keys(localErrors).length) {
      setErrors(localErrors);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        subject_id: Number(form.subject_id),
        semester_id: Number(form.semester_id || effectiveSemesterId),
        day_of_week: Number(form.day_of_week),
        start_time: form.start_time,
        end_time: form.end_time,
        teacher_name: form.teacher_name.trim() || null,
        classroom: form.classroom.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (editing) {
        await schedulesApi.update(editing.id, payload);
        toast.success('Class updated.');
      } else {
        await schedulesApi.create(payload);
        toast.success('Class added to your timetable.');
      }
      setModalOpen(false);
      setVersion((v) => v + 1);
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'Could not save the class.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (slot) => {
    if (!window.confirm(`Delete ${slot.subject_code} on ${DAY_SHORT[slot.day_of_week]}?`)) return;
    try {
      await schedulesApi.remove(slot.id);
      toast.success('Class deleted.');
      setVersion((v) => v + 1);
    } catch (error) {
      toast.error(error.message || 'Could not delete the class.');
    }
  };

  const shift = (delta) => {
    if (view === 'day') setAnchorDate((d) => addDays(d, delta));
    else if (view === 'week') setAnchorDate((d) => addDays(d, delta * 7));
    else setAnchorDate((d) => {
      const next = new Date(d.getFullYear(), d.getMonth() + delta, 1);
      return next;
    });
  };

  const rangeLabel = useMemo(() => {
    if (view === 'day') {
      return `${dayName(anchorDate.getDay())}, ${anchorDate.getDate()} ${monthLabel(anchorDate)}`;
    }
    if (view === 'week') {
      const end = addDays(weekStart, 6);
      return `${weekStart.getDate()} ${monthLabel(weekStart)} – ${end.getDate()} ${monthLabel(end)}`;
    }
    return monthLabel(anchorDate);
  }, [anchorDate, view, weekStart]);

  if (yearsState.loading && !yearsState.data) return <LoadingState label="Loading schedule…" />;
  if (yearsState.error && !yearsState.data) return <ErrorState error={yearsState.error} onRetry={yearsState.reload} />;

  const anchorDow = anchorDate.getDay();

  return (
    <div>
      <PageHeader
        title="University Schedule"
        subtitle="Recurring weekly classes for each semester — view by day, week or month."
        icon={CalendarDays}
        actions={
          <Button icon={Plus} onClick={() => openCreate({ day_of_week: view === 'day' ? anchorDow : 1 })}>
            Add class
          </Button>
        }
      />

      {/* Controls */}
      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-400" htmlFor="schedule-semester">Semester</label>
          <Select
            id="schedule-semester"
            className="w-auto min-w-[220px] py-1.5 text-xs"
            value={effectiveSemesterId}
            onChange={(event) => setSemesterId(event.target.value)}
          >
            {semesters.map((sem) => (
              <option key={sem.id} value={sem.id}>
                {sem.label} {sem.status === 'active' ? '(active)' : ''}
              </option>
            ))}
          </Select>
          {activeSemester && effectiveSemesterId === String(activeSemester.id) ? (
            <Badge color="blue" dot>Current semester</Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-white/5 p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  view === v.id ? 'bg-violet-500/25 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => shift(-1)} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10"
            >
              Today
            </button>
            <button type="button" onClick={() => shift(1)} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">{rangeLabel}</h2>
        <p className="text-xs text-slate-400">{schedules.length} class slots this semester</p>
      </div>

      {scheduleState.loading && !scheduleState.data ? (
        <LoadingState label="Loading classes…" />
      ) : scheduleState.error ? (
        <ErrorState error={scheduleState.error} onRetry={scheduleState.reload} />
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No classes in this semester yet"
          description="Add your weekly class slots so they show up on the dashboard and in the daily/weekly/monthly views."
          action={<Button icon={Plus} onClick={() => openCreate()}>Add class</Button>}
        />
      ) : view === 'day' ? (
        <DayView
          anchorDate={anchorDate}
          slots={byDay[anchorDow] || []}
          onEdit={openEdit}
          onDelete={remove}
          onAdd={() => openCreate({ day_of_week: anchorDow })}
        />
      ) : view === 'week' ? (
        <WeekView
          weekDays={weekDays}
          byDay={byDay}
          onEdit={openEdit}
          onDelete={remove}
          onDayClick={(date) => {
            setAnchorDate(date);
            setView('day');
          }}
        />
      ) : (
        <MonthView
          gridDays={gridDays}
          anchorDate={anchorDate}
          byDay={byDay}
          onDayClick={(date) => {
            setAnchorDate(date);
            setView('day');
          }}
        />
      )}

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit class slot' : 'Add class slot'}
        subtitle="Recurring weekly class — applies every week in the selected semester."
        icon={CalendarDays}
        busy={busy}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="schedule-form" loading={busy}>
              {editing ? 'Save changes' : 'Add class'}
            </Button>
          </>
        }
      >
        <form id="schedule-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Semester" htmlFor="sched-semester" error={errors.semester_id} required>
            <Select
              id="sched-semester"
              value={form.semester_id}
              onChange={(event) => {
                const next = event.target.value;
                setForm((f) => ({
                  ...f,
                  semester_id: next,
                  subject_id: next === effectiveSemesterId && subjects[0] ? String(subjects[0].id) : f.subject_id,
                }));
              }}
            >
              {semesters.map((sem) => (
                <option key={sem.id} value={sem.id}>
                  {sem.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Subject" htmlFor="sched-subject" error={errors.subject_id} required>
            <Select
              id="sched-subject"
              value={form.subject_id}
              onChange={(event) => setForm((f) => ({ ...f, subject_id: event.target.value }))}
              error={errors.subject_id}
            >
              <option value="">Select subject…</option>
              {formSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </option>
              ))}
            </Select>
            {form.semester_id !== effectiveSemesterId ? (
              <p className="mt-1 text-[11px] text-amber-300">
                Showing subjects of the current page semester. Switch the page semester filter to pick from another.
              </p>
            ) : null}
          </Field>

          <Field label="Day of week" htmlFor="sched-day" error={errors.day_of_week} required>
            <Select
              id="sched-day"
              value={form.day_of_week}
              onChange={(event) => setForm((f) => ({ ...f, day_of_week: Number(event.target.value) }))}
            >
              {DAY_OPTIONS.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time" htmlFor="sched-start" error={errors.start_time} required>
              <Input
                id="sched-start"
                type="time"
                value={form.start_time}
                onChange={(event) => setForm((f) => ({ ...f, start_time: event.target.value }))}
                error={errors.start_time}
              />
            </Field>
            <Field label="End time" htmlFor="sched-end" error={errors.end_time} required>
              <Input
                id="sched-end"
                type="time"
                value={form.end_time}
                onChange={(event) => setForm((f) => ({ ...f, end_time: event.target.value }))}
                error={errors.end_time}
              />
            </Field>
          </div>

          <Field label="Teacher name" htmlFor="sched-teacher" error={errors.teacher_name} hint="Leave empty to use the subject's teacher">
            <Input
              id="sched-teacher"
              value={form.teacher_name}
              onChange={(event) => setForm((f) => ({ ...f, teacher_name: event.target.value }))}
              placeholder="e.g. Dr. Ananya Chaiyo"
            />
          </Field>

          <Field label="Classroom" htmlFor="sched-room" error={errors.classroom}>
            <Input
              id="sched-room"
              value={form.classroom}
              onChange={(event) => setForm((f) => ({ ...f, classroom: event.target.value }))}
              placeholder="e.g. B-401"
            />
          </Field>

          <Field label="Notes" htmlFor="sched-notes" error={errors.notes} className="sm:col-span-2">
            <Textarea
              id="sched-notes"
              rows={2}
              value={form.notes}
              onChange={(event) => setForm((f) => ({ ...f, notes: event.target.value }))}
              placeholder="Optional notes about this class"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}

function DayView({ anchorDate, slots, onEdit, onDelete, onAdd }) {
  return (
    <div className="space-y-3">
      {slots.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No classes on this day"
          description={`Nothing scheduled for ${DAY_SHORT[anchorDate.getDay()]}.`}
          action={<Button icon={Plus} size="sm" onClick={onAdd}>Add class</Button>}
        />
      ) : (
        slots.map((slot) => <ClassCard key={slot.id} slot={slot} onEdit={onEdit} onDelete={onDelete} />)
      )}
    </div>
  );
}

function WeekView({ weekDays, byDay, onEdit, onDelete, onDayClick }) {
  const today = new Date();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {weekDays.map((date) => {
        const dow = date.getDay();
        const isToday = sameDay(date, today);
        const slots = byDay[dow] || [];
        return (
          <div
            key={toDateInput(date)}
            className={`glass-card flex min-h-[140px] flex-col p-2.5 ${isToday ? 'border-violet-400/40' : ''}`}
          >
            <button
              type="button"
              onClick={() => onDayClick(date)}
              className="mb-2 flex items-baseline justify-between gap-2 text-left"
            >
              <span className={`text-xs font-semibold uppercase tracking-wide ${isToday ? 'text-violet-300' : 'text-slate-400'}`}>
                {DAY_SHORT[dow]}
              </span>
              <span className={`text-xs ${isToday ? 'text-violet-200' : 'text-slate-500'}`}>{date.getDate()}</span>
            </button>
            <div className="space-y-2">
              {slots.length === 0 ? (
                <p className="text-[11px] text-slate-600">Free day</p>
              ) : (
                slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="group rounded-lg border border-white/8 bg-night-900/60 p-2 text-[11px]"
                    style={{ borderLeft: `2px solid ${slot.subject_color || '#8b5cf6'}` }}
                  >
                    <p className="font-medium text-slate-100" style={{ color: slot.subject_color || '#a78bfa' }}>
                      {slot.subject_code}
                    </p>
                    <p className="truncate text-slate-300">{slot.subject_name}</p>
                    <p className="mt-0.5 text-slate-500">{to12h(slot.start_time)}–{to12h(slot.end_time)}</p>
                    {slot.classroom ? <p className="text-slate-500">{slot.classroom}</p> : null}
                    <div className="mt-1.5 hidden gap-1 group-hover:flex">
                      <button type="button" onClick={() => onEdit(slot)} className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200 hover:bg-white/20">
                        Edit
                      </button>
                      <button type="button" onClick={() => onDelete(slot)} className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200 hover:bg-rose-500/30">
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MonthView({ gridDays, anchorDate, byDay, onDayClick }) {
  const today = new Date();
  const month = anchorDate.getMonth();
  return (
    <Card className="p-3">
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
        {DAY_SHORT.map((name) => (
          <div key={name}>{name}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {gridDays.map((date) => {
          const inMonth = date.getMonth() === month;
          const isToday = sameDay(date, today);
          const slots = byDay[date.getDay()] || [];
          return (
            <button
              key={toDateInput(date)}
              type="button"
              onClick={() => onDayClick(date)}
              className={`min-h-[92px] rounded-xl border p-1.5 text-left transition hover:border-violet-400/40 hover:bg-violet-500/5 ${
                isToday ? 'border-violet-400/50 bg-violet-500/10' : 'border-white/6 bg-night-900/30'
              } ${inMonth ? '' : 'opacity-40'}`}
            >
              <span className={`text-xs font-medium ${isToday ? 'text-violet-200' : 'text-slate-400'}`}>
                {date.getDate()}
              </span>
              <div className="mt-1 space-y-1">
                {slots.slice(0, 3).map((slot) => (
                  <div
                    key={slot.id}
                    className="truncate rounded px-1 py-0.5 text-[10px] text-white/90"
                    style={{ backgroundColor: `${slot.subject_color || '#8b5cf6'}33`, borderLeft: `2px solid ${slot.subject_color || '#8b5cf6'}` }}
                    title={`${slot.subject_code} · ${to12h(slot.start_time)}`}
                  >
                    {slot.subject_code} {formatTime(slot.start_time)}
                  </div>
                ))}
                {slots.length > 3 ? (
                  <div className="text-[10px] text-slate-500">+{slots.length - 3} more</div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}