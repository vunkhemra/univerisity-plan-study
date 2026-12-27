import { useMemo, useState } from 'react';
import {
  GraduationCap,
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  PlayCircle,
  Award,
  BookOpen,
  CalendarRange,
  Star,
  Trophy,
} from 'lucide-react';
import { academicYearsApi, achievementsApi } from '../services/resources.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge from '../components/common/Badge.jsx';
import ProgressBar from '../components/common/ProgressBar.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import {
  ACHIEVEMENT_CATEGORIES,
  YEAR_STATUSES,
  LETTER_GRADES,
} from '../utils/constants.js';
import { formatDate, toDateInput } from '../utils/date.js';

const ACHIEVEMENT_COLORS = {
  award: 'violet',
  scholarship: 'emerald',
  certification: 'blue',
  honor: 'amber',
  competition: 'cyan',
  other: 'slate',
};

function YearStatusBadge({ status }) {
  const entry = YEAR_STATUSES[status] || { label: status, color: 'slate' };
  return <Badge color={entry.color} dot>{entry.label}</Badge>;
}

function YearEditModal({ onClose, year, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: year.title || '',
    start_date: year.start_date || '',
    end_date: year.end_date || '',
    description: year.description || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await academicYearsApi.update(year.id, {
        title: form.title.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        description: form.description.trim() || null,
      });
      toast.success(`បានកែប្រែឆ្នាំទី ${year.year_number}។`);
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចកែប្រែឆ្នាំសិក្សាបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`កែសម្រួលឆ្នាំទី ${year.year_number}`}
      subtitle="ប្តូរឈ្មោះឆ្នាំ កែសម្រួលកាលបរិច្ឆេទ ឬធ្វើបច្ចុប្បន្នភាពការពិពណ៌នា។"
      icon={Pencil}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="year-edit-form" loading={busy}>រក្សាទុកការផ្លាស់ប្តូរ</Button>
        </>
      }
    >
      <form id="year-edit-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="ye-title" error={errors.title} required className="sm:col-span-2">
          <Input id="ye-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} />
        </Field>
        <Field label="ថ្ងៃចាប់ផ្តើម" htmlFor="ye-start" error={errors.start_date}>
          <Input id="ye-start" type="date" value={form.start_date || ''} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
        </Field>
        <Field label="ថ្ងៃបញ្ចប់" htmlFor="ye-end" error={errors.end_date}>
          <Input id="ye-end" type="date" value={form.end_date || ''} onChange={(e) => setForm({ ...form, end_date: e.target.value })} error={errors.end_date} />
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="ye-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="ye-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function SemesterEditModal({ onClose, semester, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: semester.title || '',
    start_date: semester.start_date || '',
    end_date: semester.end_date || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await academicYearsApi.updateSemester(semester.id, {
        title: form.title.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      });
      toast.success('បានកែប្រែឆមាស។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចកែប្រែឆមាសបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`កែសម្រួល ${semester.title}`}
      subtitle="ចំណងជើង និងកាលបរិច្ឆេទឆមាស។"
      icon={Pencil}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="sem-edit-form" loading={busy}>រក្សាទុកការផ្លាស់ប្តូរ</Button>
        </>
      }
    >
      <form id="sem-edit-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="se-title" error={errors.title} required className="sm:col-span-2">
          <Input id="se-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} />
        </Field>
        <Field label="ថ្ងៃចាប់ផ្តើម" htmlFor="se-start" error={errors.start_date}>
          <Input id="se-start" type="date" value={form.start_date || ''} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
        </Field>
        <Field label="ថ្ងៃបញ្ចប់" htmlFor="se-end" error={errors.end_date}>
          <Input id="se-end" type="date" value={form.end_date || ''} onChange={(e) => setForm({ ...form, end_date: e.target.value })} error={errors.end_date} />
        </Field>
      </form>
    </Modal>
  );
}

function AchievementModal({ onClose, year, achievement, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: achievement?.title || '',
    description: achievement?.description || '',
    category: achievement?.category || 'award',
    achieved_date: achievement?.achieved_date || '',
    semester_id: achievement?.semester_id ? String(achievement.semester_id) : '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setErrors({ title: 'តម្រូវឱ្យបញ្ចូលចំណងជើង។' });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        academic_year_id: year.id,
        semester_id: form.semester_id ? Number(form.semester_id) : null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        achieved_date: form.achieved_date || null,
      };
      if (achievement) await achievementsApi.update(achievement.id, payload);
      else await achievementsApi.create(payload);
      toast.success(achievement ? 'បានកែប្រែសមិទ្ធផល។' : 'បានបន្ថែមសមិទ្ធផល។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកសមិទ្ធផលបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={achievement ? 'កែសម្រួលសមិទ្ធផល' : 'បន្ថែមសមិទ្ធផល'}
      subtitle={`រក្សាទុកក្រោមឆ្នាំទី ${year.year_number} ក្នុងដំណើរសិក្សារបស់អ្នក។`}
      icon={Award}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="achievement-form" loading={busy}>{achievement ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមសមិទ្ធផល'}</Button>
        </>
      }
    >
      <form id="achievement-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="ach-title" error={errors.title} required className="sm:col-span-2">
          <Input id="ach-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. បញ្ជីកិត្តិយស — ឆមាសទី 1" />
        </Field>
        <Field label="ប្រភេទ" htmlFor="ach-cat" error={errors.category}>
          <Select id="ach-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {Object.entries(ACHIEVEMENT_CATEGORIES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="ថ្ងៃទទួលបាន" htmlFor="ach-date" error={errors.achieved_date}>
          <Input id="ach-date" type="date" value={form.achieved_date || ''} onChange={(e) => setForm({ ...form, achieved_date: e.target.value })} />
        </Field>
        <Field label="ឆមាស (ស្រេចចិត្ត)" htmlFor="ach-sem" error={errors.semester_id} className="sm:col-span-2">
          <Select id="ach-sem" value={form.semester_id} onChange={(e) => setForm({ ...form, semester_id: e.target.value })}>
            <option value="">ពេញមួយឆ្នាំ</option>
            {(year.semesters || []).map((sem) => (
              <option key={sem.id} value={sem.id}>{sem.title}</option>
            ))}
          </Select>
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="ach-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="ach-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

export default function Journey() {
  const toast = useToast();
  const { data: years, loading, error, reload } = useAsync(() => academicYearsApi.list(), []);
  const [selectedYearId, setSelectedYearId] = useState(null);
  const [detailVersion, setDetailVersion] = useState(0);

  const list = years || [];
  const activeYear = list.find((y) => y.status === 'active');
  const effectiveSelectedId = selectedYearId || activeYear?.id || list[0]?.id || null;

  const detail = useAsync(
    () => (effectiveSelectedId ? academicYearsApi.get(effectiveSelectedId) : Promise.resolve(null)),
    [effectiveSelectedId, detailVersion],
  );

  const [yearEditTarget, setYearEditTarget] = useState(null);
  const [semesterEditTarget, setSemesterEditTarget] = useState(null);
  const [achievementTarget, setAchievementTarget] = useState(null); // { mode: 'add'|'edit', item }
  const [busyAction, setBusyAction] = useState(null);

  const refresh = () => {
    reload();
    setDetailVersion((v) => v + 1);
  };

  const activateYear = async (year) => {
    if (!window.confirm(`កំណត់ឆ្នាំទី ${year.year_number} ជាឆ្នាំសិក្សាបច្ចុប្បន្នមែនទេ? ឆ្នាំដែលកំពុងសិក្សាមុននេះនឹងប្តូរទៅជាបានបញ្ចប់។`)) return;
    setBusyAction(`activate-${year.id}`);
    try {
      await academicYearsApi.activate(year.id);
      toast.success(`ឆ្នាំទី ${year.year_number} ឥឡូវនេះកំពុងសិក្សា។`);
      refresh();
    } catch (err) {
      toast.error(err.message || 'មិនអាចដំណើរការឆ្នាំសិក្សាបានទេ។');
    } finally {
      setBusyAction(null);
    }
  };

  const activateSemester = async (semester) => {
    setBusyAction(`sem-${semester.id}`);
    try {
      await academicYearsApi.setSemesterStatus(semester.id, 'active');
      toast.success(`${semester.title} ឥឡូវនេះជាឆមាសកំពុងសិក្សា។`);
      refresh();
    } catch (err) {
      toast.error(err.message || 'មិនអាចកែប្រែស្ថានភាពឆមាសបានទេ។');
    } finally {
      setBusyAction(null);
    }
  };

  const markSemesterCompleted = async (semester) => {
    setBusyAction(`sem-${semester.id}`);
    try {
      await academicYearsApi.setSemesterStatus(semester.id, 'completed');
      toast.success(`បានសម្គាល់ ${semester.title} ថាបានបញ្ចប់។`);
      refresh();
    } catch (err) {
      toast.error(err.message || 'មិនអាចកែប្រែស្ថានភាពឆមាសបានទេ។');
    } finally {
      setBusyAction(null);
    }
  };

  const removeAchievement = async (achievement) => {
    if (!window.confirm(`លុបសមិទ្ធផល "${achievement.title}" មែនទេ?`)) return;
    try {
      await achievementsApi.remove(achievement.id);
      toast.success('បានលុបសមិទ្ធផល។');
      refresh();
    } catch (err) {
      toast.error(err.message || 'មិនអាចលុបសមិទ្ធផលបានទេ។');
    }
  };

  const selectedYearDetail = detail.data;
  const achievements = selectedYearDetail?.achievements || [];
  const detailSubjects = selectedYearDetail?.subjects || [];

  const timeline = useMemo(() => list.slice().sort((a, b) => a.year_number - b.year_number), [list]);

  if (loading && !years) return <LoadingState label="កំពុងផ្ទុកដំណើរសិក្សារបស់អ្នក…" />;
  if (error && !years) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div>
      <PageHeader
        title="ដំណើរសិក្សា"
        subtitle="ពេលវេលាសិក្សាទាំងមូលរបស់អ្នកពីឆ្នាំទី 1 ដល់ឆ្នាំទី 4 — ឆមាស មុខវិជ្ជា ពិន្ទុ គម្រោង និងសមិទ្ធផល។"
        icon={GraduationCap}
      />

      {timeline.length === 0 ? (
        <EmptyState icon={CalendarRange} title="មិនទាន់មានឆ្នាំសិក្សានៅឡើយទេ" description="ឆ្នាំសិក្សាត្រូវបានបង្កើតនៅពេល seed មូលដ្ឋានទិន្នន័យ។" />
      ) : (
        <div className="space-y-4">
          {timeline.map((year) => {
            const isSelected = year.id === effectiveSelectedId;
            const isActive = year.status === 'active';
            const avg = year.average_score !== null && year.average_score !== undefined ? Number(year.average_score) : null;
            return (
              <Card key={year.id} className={`overflow-hidden transition ${isSelected ? 'border-violet-400/35' : ''}`}>
                {/* Year header */}
                <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedYearId(isSelected ? null : year.id)}
                    className="flex flex-1 items-start gap-3 text-left"
                  >
                    <span className={`mt-0.5 rounded-xl border p-2 ${isActive ? 'border-violet-400/40 bg-violet-500/20 text-violet-200' : 'border-white/10 bg-white/5 text-slate-400'}`}>
                      {isSelected ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-semibold tracking-wide text-violet-300/80">ឆ្នាំទី {year.year_number}</p>
                        <YearStatusBadge status={year.status} />
                      </div>
                      <h2 className="mt-1 text-lg font-semibold text-white">{year.title}</h2>
                      <p className="mt-1 text-xs text-slate-400">
                        {year.start_date ? formatDate(year.start_date) : '—'} → {year.end_date ? formatDate(year.end_date) : '—'}
                        {' · '}
                        {year.total_credits} ក្រេឌីត · {year.achievement_count} សមិទ្ធផល
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <div className="mr-2 hidden min-w-[130px] sm:block">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>មធ្យមភាគ</span>
                        <span className="font-medium text-slate-200">{avg !== null ? `${avg.toFixed(1)}%` : '—'}</span>
                      </div>
                      <div className="mt-1">
                        <ProgressBar value={avg ?? 0} color={isActive ? 'violet' : year.status === 'completed' ? 'emerald' : 'blue'} height="h-1.5" />
                      </div>
                    </div>
                    {!isActive ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={PlayCircle}
                        loading={busyAction === `activate-${year.id}`}
                        onClick={() => activateYear(year)}
                      >
                        កំណត់ជាបច្ចុប្បន្ន
                      </Button>
                    ) : (
                      <Badge color="violet" dot>ឆ្នាំបច្ចុប្បន្ន</Badge>
                    )}
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setYearEditTarget(year)}>
                      កែ
                    </Button>
                  </div>
                </div>

                {/* Semester strip (always visible when collapsed) */}
                <div className="grid gap-3 border-t border-white/6 px-4 py-3 sm:grid-cols-2 sm:px-5">
                  {(year.semesters || []).map((sem) => {
                    const semAvg = sem.average_score !== null && sem.average_score !== undefined ? Number(sem.average_score) : null;
                    return (
                      <div key={sem.id} className="rounded-xl border border-white/8 bg-night-900/40 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-100">
                              <span>{sem.title}</span>
                              <YearStatusBadge status={sem.status} />
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {sem.start_date ? formatDate(sem.start_date) : '—'} → {sem.end_date ? formatDate(sem.end_date) : '—'}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {sem.subject_count} មុខវិជ្ជា · {sem.credits} ក្រេឌីត · បានដាក់ពិន្ទុ {sem.graded_count}
                              {semAvg !== null ? ` · មធ្យម ${semAvg.toFixed(1)}%` : ''}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSemesterEditTarget(sem)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                              title="កែសម្រួលឆមាស"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {sem.status !== 'active' ? (
                              <button
                                type="button"
                                disabled={busyAction === `sem-${sem.id}`}
                                onClick={() => activateSemester(sem)}
                                className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-500/20 disabled:opacity-50"
                              >
                                កំណត់កំពុងសិក្សា
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction === `sem-${sem.id}`}
                                onClick={() => markSemesterCompleted(sem)}
                                className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                              >
                                សម្គាល់ថាបានបញ្ចប់
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expanded detail */}
                {isSelected ? (
                  <div className="animate-fade-in border-t border-white/8 p-4 sm:p-5">
                    {detail.loading && !selectedYearDetail ? (
                      <LoadingState label="កំពុងផ្ទុកព័ត៌មានលម្អិតឆ្នាំសិក្សា…" />
                    ) : detail.error ? (
                      <ErrorState error={detail.error} onRetry={detail.reload} />
                    ) : selectedYearDetail ? (
                      <div className="grid gap-5 lg:grid-cols-2">
                        <div className="space-y-5">
                          {/* Subjects */}
                          <div>
                            <CardHeader title="មុខវិជ្ជា" subtitle={`${detailSubjects.length} មុខវិជ្ជា · ${selectedYearDetail.total_credits} ក្រេឌីត`} icon={BookOpen} />
                            {detailSubjects.length === 0 ? (
                              <p className="mt-3 text-xs text-slate-500">មិនទាន់មានមុខវិជ្ជាសម្រាប់ឆ្នាំនេះនៅឡើយទេ។</p>
                            ) : (
                              <ul className="mt-3 space-y-2">
                                {detailSubjects.map((subject) => (
                                  <li key={subject.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5">
                                    <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: subject.color || '#8b5cf6' }} />
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm text-slate-100">
                                        <span className="mr-1.5 font-medium text-violet-300">{subject.code}</span>
                                        {subject.name}
                                      </p>
                                      <p className="text-[11px] text-slate-400">
                                        {subject.teacher_name || 'គ្មានគ្រូបង្រៀន'} · ឆមាសទី {subject.semester_number} · {subject.credits} ក្រេឌីត
                                      </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                      {subject.final_score !== null && subject.final_score !== undefined ? (
                                        <>
                                          <p className="text-sm font-semibold text-white">{Number(subject.final_score).toFixed(1)}%</p>
                                          <p className="text-[11px] text-slate-400">{subject.letter_grade || ''}</p>
                                        </>
                                      ) : (
                                        <Badge color="slate">កំពុងសិក្សា</Badge>
                                      )}
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* Summary stats */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
                              <p className="text-[11px] text-slate-400">កិច្ចការសិក្សា</p>
                              <p className="mt-1 text-xl font-semibold text-white">{selectedYearDetail.assignment_count ?? 0}</p>
                              <p className="text-[11px] text-slate-500">ភ្ជាប់ទៅមុខវិជ្ជាឆ្នាំនេះ</p>
                            </div>
                            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
                              <p className="text-[11px] text-slate-400">គម្រោង</p>
                              <p className="mt-1 text-xl font-semibold text-white">{selectedYearDetail.project_count ?? 0}</p>
                              <p className="text-[11px] text-slate-500">ភ្ជាប់ទៅមុខវិជ្ជាឆ្នាំនេះ</p>
                            </div>
                          </div>
                        </div>

                        {/* Achievements */}
                        <div>
                          <CardHeader
                            title="សមិទ្ធផល"
                            subtitle="ពានរង្វាន់ អាហារូបករណ៍ និងវិញ្ញាបនបត្រ"
                            icon={Trophy}
                            action={
                              <Button size="sm" variant="secondary" icon={Plus} onClick={() => setAchievementTarget({ mode: 'add', item: null })}>
                                បន្ថែម
                              </Button>
                            }
                          />
                          {achievements.length === 0 ? (
                            <EmptyState
                              icon={Award}
                              title="មិនទាន់មានសមិទ្ធផលនៅឡើយទេ"
                              description="បន្ថែមពានរង្វាន់ អាហារូបករណ៍ ឬវិញ្ញាបនបត្រដែលទទួលបានក្នុងឆ្នាំនេះ។"
                              className="mt-3 py-6"
                              action={<Button size="sm" icon={Plus} onClick={() => setAchievementTarget({ mode: 'add', item: null })}>បន្ថែមសមិទ្ធផល</Button>}
                            />
                          ) : (
                            <ul className="mt-3 space-y-2">
                              {achievements.map((achievement) => (
                                <li key={achievement.id} className="flex items-start gap-3 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5">
                                  <span className="mt-0.5 rounded-lg border border-white/10 bg-white/5 p-1.5 text-violet-300">
                                    <Star className="h-3.5 w-3.5" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-medium text-slate-100">{achievement.title}</p>
                                      <Badge color={ACHIEVEMENT_COLORS[achievement.category] || 'slate'}>
                                        {ACHIEVEMENT_CATEGORIES[achievement.category] || achievement.category}
                                      </Badge>
                                    </div>
                                    {achievement.description ? <p className="mt-1 text-xs text-slate-400">{achievement.description}</p> : null}
                                    <p className="mt-1 text-[11px] text-slate-500">
                                      {achievement.achieved_date ? formatDate(achievement.achieved_date) : 'គ្មានកាលបរិច្ឆេទ'}
                                      {achievement.semester_id ? ` · ឆមាសទី ${(selectedYearDetail.semesters || []).find((s) => s.id === achievement.semester_id)?.semester_number ?? ''}` : ''}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button type="button" onClick={() => setAchievementTarget({ mode: 'edit', item: achievement })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលសមិទ្ធផល">
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button type="button" onClick={() => removeAchievement(achievement)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបសមិទ្ធផល">
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {year.description ? (
                          <p className="text-xs italic text-slate-500 lg:col-span-2">{year.description}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {yearEditTarget ? (
        <YearEditModal
          key={yearEditTarget.id}
          year={yearEditTarget}
          onClose={() => setYearEditTarget(null)}
          onSaved={refresh}
        />
      ) : null}
      {semesterEditTarget ? (
        <SemesterEditModal
          key={semesterEditTarget.id}
          semester={semesterEditTarget}
          onClose={() => setSemesterEditTarget(null)}
          onSaved={refresh}
        />
      ) : null}
      {achievementTarget && selectedYearDetail ? (
        <AchievementModal
          key={`${achievementTarget.mode}-${achievementTarget.item?.id ?? 'new'}-${selectedYearDetail.id}`}
          year={selectedYearDetail}
          achievement={achievementTarget.item}
          onClose={() => setAchievementTarget(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}
