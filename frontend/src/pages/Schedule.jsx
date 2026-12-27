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
  dayFullName,
  DAY_SHORT,
} from '../utils/date.js';
import { DAY_OPTIONS } from '../utils/constants.js';

const VIEWS = [
  { id: 'day', label: 'ប្រចាំថ្ងៃ' },
  { id: 'week', label: 'ប្រចាំសប្តាហ៍' },
  { id: 'month', label: 'ប្រចាំខែ' },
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
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold" style={{ color }}>{slot.subject_code}</span>
            {slot.credits ? (
              <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                {slot.credits} ក្រេឌីត
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 break-words text-sm font-medium leading-snug text-slate-100">
            {slot.subject_name}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3 w-3 shrink-0" /> {to12h(slot.start_time)} – {to12h(slot.end_time)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(slot)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title="កែសម្រួលម៉ោងរៀន"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(slot)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200"
            title="លុបម៉ោងរៀន"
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
        label: `ឆ្នាំទី ${year.year_number} · ${sem.title}`,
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
    if (!form.subject_id) localErrors.subject_id = 'សូមជ្រើសរើសមុខវិជ្ជា។';
    if (!form.start_time) localErrors.start_time = 'តម្រូវឱ្យបញ្ចូលម៉ោងចាប់ផ្តើម។';
    if (!form.end_time) localErrors.end_time = 'តម្រូវឱ្យបញ្ចូលម៉ោងបញ្ចប់។';
    if (localErrors.start_time === undefined && localErrors.end_time === undefined && form.end_time <= form.start_time) {
      localErrors.end_time = 'ម៉ោងបញ្ចប់ត្រូវតែនៅក្រោយម៉ោងចាប់ផ្តើម។';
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
        toast.success('បានកែប្រែម៉ោងរៀន។');
      } else {
        await schedulesApi.create(payload);
        toast.success('បានបន្ថែមម៉ោងរៀនទៅក្នុងកាលវិភាគរបស់អ្នក។');
      }
      setModalOpen(false);
      setVersion((v) => v + 1);
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកម៉ោងរៀនបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (slot) => {
    if (!window.confirm(`លុប ${slot.subject_code} នៅថ្ងៃ${DAY_SHORT[slot.day_of_week]} មែនទេ?`)) return;
    try {
      await schedulesApi.remove(slot.id);
      toast.success('បានលុបម៉ោងរៀន។');
      setVersion((v) => v + 1);
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបម៉ោងរៀនបានទេ។');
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
      return `${dayFullName(anchorDate.getDay())}, ${anchorDate.getDate()} ${monthLabel(anchorDate)}`;
    }
    if (view === 'week') {
      const end = addDays(weekStart, 6);
      return `${weekStart.getDate()} ${monthLabel(weekStart)} – ${end.getDate()} ${monthLabel(end)}`;
    }
    return monthLabel(anchorDate);
  }, [anchorDate, view, weekStart]);

  if (yearsState.loading && !yearsState.data) return <LoadingState label="កំពុងផ្ទុកកាលវិភាគ…" />;
  if (yearsState.error && !yearsState.data) return <ErrorState error={yearsState.error} onRetry={yearsState.reload} />;

  const anchorDow = anchorDate.getDay();

  return (
    <div>
      <PageHeader
        title="កាលវិភាគសាកលវិទ្យាល័យ"
        subtitle="ម៉ោងរៀនប្រចាំសប្តាហ៍សម្រាប់ឆមាសនីមួយៗ — មើលតាមថ្ងៃ សប្តាហ៍ ឬខែ។"
        icon={CalendarDays}
        actions={
          <Button icon={Plus} onClick={() => openCreate({ day_of_week: view === 'day' ? anchorDow : 1 })}>
            បន្ថែមម៉ោងរៀន
          </Button>
        }
      />

      {/* Controls */}
      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-400" htmlFor="schedule-semester">ឆមាស</label>
          <Select
            id="schedule-semester"
            className="w-auto min-w-[220px] py-1.5 text-xs"
            value={effectiveSemesterId}
            onChange={(event) => setSemesterId(event.target.value)}
          >
            {semesters.map((sem) => (
              <option key={sem.id} value={sem.id}>
                {sem.label} {sem.status === 'active' ? '(កំពុងសិក្សា)' : ''}
              </option>
            ))}
          </Select>
          {activeSemester && effectiveSemesterId === String(activeSemester.id) ? (
            <Badge color="blue" dot>ឆមាសបច្ចុប្បន្ន</Badge>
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
            <button type="button" onClick={() => shift(-1)} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" aria-label="មុន">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10"
            >
              ថ្ងៃនេះ
            </button>
            <button type="button" onClick={() => shift(1)} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" aria-label="បន្ទាប់">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">{rangeLabel}</h2>
        <p className="text-xs text-slate-400">{schedules.length} ម៉ោងរៀនក្នុងឆមាសនេះ</p>
      </div>

      {scheduleState.loading && !scheduleState.data ? (
        <LoadingState label="កំពុងផ្ទុកម៉ោងរៀន…" />
      ) : scheduleState.error ? (
        <ErrorState error={scheduleState.error} onRetry={scheduleState.reload} />
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="មិនទាន់មានម៉ោងរៀនក្នុងឆមាសនេះទេ"
          description="បន្ថែមម៉ោងរៀនប្រចាំសប្តាហ៍របស់អ្នក ដើម្បីឱ្យបង្ហាញនៅលើផ្ទាំងគ្រប់គ្រង និងទិដ្ឋភាពប្រចាំថ្ងៃ/សប្តាហ៍/ខែ។"
          action={<Button icon={Plus} onClick={() => openCreate()}>បន្ថែមម៉ោងរៀន</Button>}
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
        title={editing ? 'កែសម្រួលម៉ោងរៀន' : 'បន្ថែមម៉ោងរៀន'}
        subtitle="ម៉ោងរៀនប្រចាំសប្តាហ៍ — អនុវត្តរៀងរាល់សប្តាហ៍ក្នុងឆមាសដែលបានជ្រើសរើស។"
        icon={CalendarDays}
        busy={busy}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={busy}>
              បោះបង់
            </Button>
            <Button type="submit" form="schedule-form" loading={busy}>
              {editing ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមម៉ោងរៀន'}
            </Button>
          </>
        }
      >
        <form id="schedule-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="ឆមាស" htmlFor="sched-semester" error={errors.semester_id} required>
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

          <Field label="មុខវិជ្ជា" htmlFor="sched-subject" error={errors.subject_id} required>
            <Select
              id="sched-subject"
              value={form.subject_id}
              onChange={(event) => setForm((f) => ({ ...f, subject_id: event.target.value }))}
              error={errors.subject_id}
            >
              <option value="">ជ្រើសរើសមុខវិជ្ជា…</option>
              {formSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </option>
              ))}
            </Select>
            {form.semester_id !== effectiveSemesterId ? (
              <p className="mt-1 text-[11px] text-amber-300">
                កំពុងបង្ហាញមុខវិជ្ជានៃឆមាសបច្ចុប្បន្ន។ សូមប្តូរតម្រងឆមាសលើទំព័រដើម្បីជ្រើសរើសពីឆមាសផ្សេងទៀត។
              </p>
            ) : null}
          </Field>

          <Field label="ថ្ងៃក្នុងសប្តាហ៍" htmlFor="sched-day" error={errors.day_of_week} required>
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
            <Field label="ម៉ោងចាប់ផ្តើម" htmlFor="sched-start" error={errors.start_time} required>
              <Input
                id="sched-start"
                type="time"
                value={form.start_time}
                onChange={(event) => setForm((f) => ({ ...f, start_time: event.target.value }))}
                error={errors.start_time}
              />
            </Field>
            <Field label="ម៉ោងបញ្ចប់" htmlFor="sched-end" error={errors.end_time} required>
              <Input
                id="sched-end"
                type="time"
                value={form.end_time}
                onChange={(event) => setForm((f) => ({ ...f, end_time: event.target.value }))}
                error={errors.end_time}
              />
            </Field>
          </div>

          <Field label="ឈ្មោះគ្រូបង្រៀន" htmlFor="sched-teacher" error={errors.teacher_name} hint="ទុកឱ្យទទេដើម្បីប្រើគ្រូបង្រៀនរបស់មុខវិជ្ជា">
            <Input
              id="sched-teacher"
              value={form.teacher_name}
              onChange={(event) => setForm((f) => ({ ...f, teacher_name: event.target.value }))}
              placeholder="ឧ. Dr. Ananya Chaiyo"
            />
          </Field>

          <Field label="បន្ទប់រៀន" htmlFor="sched-room" error={errors.classroom}>
            <Input
              id="sched-room"
              value={form.classroom}
              onChange={(event) => setForm((f) => ({ ...f, classroom: event.target.value }))}
              placeholder="ឧ. B-401"
            />
          </Field>

          <Field label="កំណត់ចំណាំ" htmlFor="sched-notes" error={errors.notes} className="sm:col-span-2">
            <Textarea
              id="sched-notes"
              rows={2}
              value={form.notes}
              onChange={(event) => setForm((f) => ({ ...f, notes: event.target.value }))}
              placeholder="កំណត់ចំណាំបន្ថែមអំពីម៉ោងរៀននេះ"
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
          title="គ្មានម៉ោងរៀននៅថ្ងៃនេះទេ"
          description={`គ្មានកាលវិភាគសម្រាប់ថ្ងៃ${DAY_SHORT[anchorDate.getDay()]}។`}
          action={<Button icon={Plus} size="sm" onClick={onAdd}>បន្ថែមម៉ោងរៀន</Button>}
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
    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
      {weekDays.map((date) => {
        const dow = date.getDay();
        const isToday = sameDay(date, today);
        const slots = byDay[dow] || [];
        return (
          <div
            key={toDateInput(date)}
            className={`glass-card flex min-h-[140px] min-w-0 flex-col p-2.5 ${isToday ? 'border-violet-400/40' : ''}`}
          >
            <button
              type="button"
              onClick={() => onDayClick(date)}
              className="mb-2 flex items-baseline justify-between gap-2 text-left"
            >
              <span className={`text-xs font-semibold ${isToday ? 'text-violet-300' : 'text-slate-400'}`}>
                {DAY_SHORT[dow]}
              </span>
              <span className={`text-xs ${isToday ? 'text-violet-200' : 'text-slate-500'}`}>{date.getDate()}</span>
            </button>
            <div className="space-y-2">
              {slots.length === 0 ? (
                <p className="text-[11px] text-slate-600">ថ្ងៃទំនេរ</p>
              ) : (
                slots.map((slot) => {
                  const color = slot.subject_color || '#8b5cf6';
                  return (
                    <div
                      key={slot.id}
                      className="min-w-0 rounded-lg border border-white/8 bg-night-900/60 p-2.5 text-[11px] transition hover:border-violet-400/30"
                      style={{ borderLeft: `3px solid ${color}` }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="font-semibold" style={{ color }}>
                          {slot.subject_code}
                        </p>
                        {slot.credits ? (
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {slot.credits} ក្រេឌីត
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 break-words font-medium leading-snug text-slate-100">
                        {slot.subject_name}
                      </p>
                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-400">
                        <p className="flex items-start gap-1.5">
                          <Clock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                          <span>{to12h(slot.start_time)}–{to12h(slot.end_time)}</span>
                        </p>
                        {slot.classroom ? (
                          <p className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                            <span className="break-words">{slot.classroom}</span>
                          </p>
                        ) : null}
                        {slot.teacher_display ? (
                          <p className="flex items-start gap-1.5">
                            <User className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                            <span className="break-words">{slot.teacher_display}</span>
                          </p>
                        ) : null}
                      </div>
                      {slot.notes ? (
                        <p className="mt-1.5 break-words border-t border-white/6 pt-1.5 text-[11px] leading-snug text-slate-500">
                          {slot.notes}
                        </p>
                      ) : null}
                      <div className="mt-2 flex gap-1.5 border-t border-white/6 pt-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(slot)}
                          className="inline-flex items-center gap-1 rounded bg-white/8 px-2 py-0.5 text-[10px] text-slate-200 transition hover:bg-white/15"
                        >
                          <Pencil className="h-2.5 w-2.5" /> កែ
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(slot)}
                          className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-200 transition hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-2.5 w-2.5" /> លុប
                        </button>
                      </div>
                    </div>
                  );
                })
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
  const mondayFirstDays = [1, 2, 3, 4, 5, 6, 0].map((d) => DAY_SHORT[d]);
  return (
    <Card className="p-3">
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
        {mondayFirstDays.map((name) => (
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
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="break-words rounded px-1 py-0.5 text-[10px] leading-snug text-white/90"
                    style={{ backgroundColor: `${slot.subject_color || '#8b5cf6'}33`, borderLeft: `2px solid ${slot.subject_color || '#8b5cf6'}` }}
                    title={[
                      `${slot.subject_code} — ${slot.subject_name}`,
                      `${to12h(slot.start_time)}–${to12h(slot.end_time)}`,
                      slot.classroom,
                      slot.teacher_display,
                      slot.credits ? `${slot.credits} ក្រេឌីត` : null,
                      slot.notes,
                    ].filter(Boolean).join(' · ')}
                  >
                    <span className="font-medium">{slot.subject_code}</span> {formatTime(slot.start_time)}
                    {slot.classroom ? <span className="text-slate-300/80"> · {slot.classroom}</span> : null}
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}