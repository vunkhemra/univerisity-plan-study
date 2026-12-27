import { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Search,
  Star,
  Users,
  Mail,
  Phone,
  Building2,
  DoorOpen,
  GraduationCap,
  ClipboardList,
} from 'lucide-react';
import { academicYearsApi, gradesApi, subjectsApi, teachersApi } from '../services/resources.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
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
  ASSIGNMENT_STATUSES,
  GRADE_TYPES,
  LETTER_GRADES,
  SUBJECT_COLORS,
} from '../utils/constants.js';
import { formatDate } from '../utils/date.js';

function SubjectFormModal({ onClose, subject, semesters, teachers, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    semester_id: subject?.semester_id ? String(subject.semester_id) : semesters[0] ? String(semesters[0].id) : '',
    teacher_id: subject?.teacher_id ? String(subject.teacher_id) : '',
    code: subject?.code || '',
    name: subject?.name || '',
    credits: subject?.credits ?? 3,
    description: subject?.description || '',
    color: subject?.color || SUBJECT_COLORS[0],
    final_score: subject?.final_score ?? '',
    letter_grade: subject?.letter_grade || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.semester_id) local.semester_id = 'តម្រូវឱ្យជ្រើសរើសឆមាស។';
    if (!form.code.trim()) local.code = 'តម្រូវឱ្យបញ្ចូលកូដមុខវិជ្ជា។';
    if (!form.name.trim()) local.name = 'តម្រូវឱ្យបញ្ចូលឈ្មោះមុខវិជ្ជា។';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        semester_id: Number(form.semester_id),
        teacher_id: form.teacher_id ? Number(form.teacher_id) : null,
        code: form.code.trim(),
        name: form.name.trim(),
        credits: Number(form.credits) || 0,
        description: form.description.trim() || null,
        color: form.color,
        final_score: form.final_score === '' || form.final_score === null ? null : Number(form.final_score),
        letter_grade: form.letter_grade || null,
      };
      if (subject) await subjectsApi.update(subject.id, payload);
      else await subjectsApi.create(payload);
      toast.success(subject ? 'បានកែប្រែមុខវិជ្ជា។' : 'បានបន្ថែមមុខវិជ្ជា។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកមុខវិជ្ជាបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={subject ? `កែសម្រួល ${subject.code}` : 'បន្ថែមមុខវិជ្ជា'}
      subtitle="មុខវិជ្ជាស្ថិតនៅក្រោមឆមាសមួយ ហើយអាចភ្ជាប់ជាមួយគ្រូបង្រៀនបាន។"
      icon={BookOpen}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="subject-form" loading={busy}>{subject ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមមុខវិជ្ជា'}</Button>
        </>
      }
    >
      <form id="subject-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ឆមាស" htmlFor="subj-sem" error={errors.semester_id} required>
          <Select id="subj-sem" value={form.semester_id} onChange={(e) => setForm({ ...form, semester_id: e.target.value })} error={errors.semester_id}>
            {semesters.map((sem) => (
              <option key={sem.id} value={sem.id}>{sem.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="គ្រូបង្រៀន (ស្រេចចិត្ត)" htmlFor="subj-teacher" error={errors.teacher_id}>
          <Select id="subj-teacher" value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}>
            <option value="">គ្មានគ្រូបង្រៀន</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="កូដមុខវិជ្ជា" htmlFor="subj-code" error={errors.code} required>
          <Input id="subj-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} error={errors.code} placeholder="ឧ. CS208" />
        </Field>
        <Field label="ឈ្មោះមុខវិជ្ជា" htmlFor="subj-name" error={errors.name} required>
          <Input id="subj-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="ឧ. ប្រព័ន្ធមូលដ្ឋានទិន្នន័យ" />
        </Field>
        <Field label="ក្រេឌីត" htmlFor="subj-credits" error={errors.credits} required>
          <Input id="subj-credits" type="number" min="0" max="12" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} error={errors.credits} />
        </Field>
        <Field label="ពិន្ទុបញ្ចប់ (0-100)" htmlFor="subj-score" error={errors.final_score} hint="ទុកឱ្យទទេខណៈពេលមុខវិជ្ជាកំពុងសិក្សា។">
          <Input id="subj-score" type="number" min="0" max="100" step="0.01" value={form.final_score} onChange={(e) => setForm({ ...form, final_score: e.target.value })} error={errors.final_score} />
        </Field>
        <Field label="និទ្ទេស" htmlFor="subj-grade" error={errors.letter_grade}>
          <Select id="subj-grade" value={form.letter_grade} onChange={(e) => setForm({ ...form, letter_grade: e.target.value })}>
            <option value="">មិនទាន់ដាក់និទ្ទេស</option>
            {LETTER_GRADES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
        </Field>
        <Field label="ពណ៌" htmlFor="subj-color" error={errors.color}>
          <div className="flex items-center gap-2">
            <input
              id="subj-color"
              type="color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
            />
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm({ ...form, color })}
                  className={`h-6 w-6 rounded-full border transition ${form.color.toLowerCase() === color ? 'border-white ring-2 ring-violet-400/50' : 'border-white/20'}`}
                  style={{ backgroundColor: color }}
                  aria-label={`ប្រើពណ៌ ${color}`}
                />
              ))}
            </div>
          </div>
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="subj-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="subj-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function GradeFormModal({ onClose, subject, grade, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: grade?.title || '',
    grade_type: grade?.grade_type || 'assignment',
    score: grade?.score ?? '',
    max_score: grade?.max_score ?? 100,
    weight: grade?.weight ?? '',
    recorded_at: grade?.recorded_at || new Date().toISOString().slice(0, 10),
    notes: grade?.notes || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'តម្រូវឱ្យបញ្ចូលចំណងជើង។';
    if (form.score === '' || Number.isNaN(Number(form.score))) local.score = 'តម្រូវឱ្យបញ្ចូលពិន្ទុ។';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        subject_id: subject.id,
        title: form.title.trim(),
        grade_type: form.grade_type,
        score: Number(form.score),
        max_score: Number(form.max_score) || 100,
        weight: form.weight === '' ? 0 : Number(form.weight),
        recorded_at: form.recorded_at || null,
        notes: form.notes.trim() || null,
      };
      if (grade) await gradesApi.update(grade.id, payload);
      else await gradesApi.create(payload);
      toast.success(grade ? 'បានកែប្រែពិន្ទុ។' : 'បានបន្ថែមពិន្ទុ។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកពិន្ទុបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={grade ? 'កែសម្រួលពិន្ទុ' : `បន្ថែមពិន្ទុ — ${subject.code}`}
      subtitle="ពិន្ទុវាយតម្លៃលម្អិតដែលប្រើសម្រាប់វិភាគមុខវិជ្ជា។"
      icon={ClipboardList}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="grade-form" loading={busy}>{grade ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមពិន្ទុ'}</Button>
        </>
      }
    >
      <form id="grade-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="gr-title" error={errors.title} required className="sm:col-span-2">
          <Input id="gr-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. Quiz 2 — Greedy Algorithms" />
        </Field>
        <Field label="ប្រភេទ" htmlFor="gr-type" error={errors.grade_type}>
          <Select id="gr-type" value={form.grade_type} onChange={(e) => setForm({ ...form, grade_type: e.target.value })}>
            {Object.entries(GRADE_TYPES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="ថ្ងៃកត់ត្រា" htmlFor="gr-date" error={errors.recorded_at}>
          <Input id="gr-date" type="date" value={form.recorded_at || ''} onChange={(e) => setForm({ ...form, recorded_at: e.target.value })} />
        </Field>
        <Field label="ពិន្ទុ" htmlFor="gr-score" error={errors.score} required>
          <Input id="gr-score" type="number" min="0" step="0.01" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} error={errors.score} />
        </Field>
        <Field label="ពិន្ទុអតិបរមា" htmlFor="gr-max" error={errors.max_score}>
          <Input id="gr-max" type="number" min="1" step="0.01" value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} error={errors.max_score} />
        </Field>
        <Field label="ទម្ងន់ (%)" htmlFor="gr-weight" error={errors.weight}>
          <Input id="gr-weight" type="number" min="0" max="100" step="0.01" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} error={errors.weight} />
        </Field>
        <Field label="កំណត់ចំណាំ" htmlFor="gr-notes" error={errors.notes} className="sm:col-span-2">
          <Textarea id="gr-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function SubjectDetailModal({ onClose, subjectId, onChanged }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => subjectsApi.get(subjectId), [subjectId, version]);
  const [gradeTarget, setGradeTarget] = useState(null); // { grade: null | grade }

  const subject = detail.data;
  const grades = subject?.grades || [];
  const assignments = subject?.assignments || [];

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const removeGrade = async (grade) => {
    if (!window.confirm(`លុបពិន្ទុ "${grade.title}" មែនទេ?`)) return;
    try {
      await gradesApi.remove(grade.id);
      toast.success('បានលុបពិន្ទុ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបពិន្ទុបានទេ។');
    }
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={subject ? `${subject.code} — ${subject.name}` : 'ព័ត៌មានលម្អិតមុខវិជ្ជា'}
        subtitle={subject ? `ឆ្នាំទី ${subject.year_number} · ឆមាសទី ${subject.semester_number} · ${subject.credits} ក្រេឌីត` : 'កំពុងផ្ទុក…'}
        icon={BookOpen}
        size="lg"
      >
        {detail.loading && !subject ? (
          <LoadingState label="កំពុងផ្ទុកមុខវិជ្ជា…" />
        ) : detail.error ? (
          <ErrorState error={detail.error} onRetry={detail.reload} />
        ) : subject ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {subject.teacher_name ? <Badge color="violet">{subject.teacher_name}</Badge> : <Badge color="slate">គ្មានគ្រូបង្រៀន</Badge>}
              {subject.final_score !== null && subject.final_score !== undefined ? (
                <Badge color="emerald">ពិន្ទុបញ្ចប់ {Number(subject.final_score).toFixed(1)}% {subject.letter_grade ? `· ${subject.letter_grade}` : ''}</Badge>
              ) : (
                <Badge color="amber">មិនទាន់បញ្ចូលពិន្ទុបញ្ចប់</Badge>
              )}
              {subject.grade_average > 0 ? (
                <Badge color="blue">មធ្យមភាគវាយតម្លៃ {Number(subject.grade_average).toFixed(1)}%</Badge>
              ) : null}
            </div>

            {subject.description ? <p className="text-sm text-slate-300">{subject.description}</p> : null}

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'កិច្ចការសិក្សា', value: subject.assignment_count },
                { label: 'ម៉ោងរៀន', value: subject.schedule_count },
                { label: 'ពិន្ទុ', value: subject.grade_count },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/8 bg-night-900/40 p-3 text-center">
                  <p className="text-lg font-semibold text-white">{item.value ?? 0}</p>
                  <p className="text-[11px] text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>

            <div>
              <CardHeader
                title="ពិន្ទុ និងការវាយតម្លៃ"
                subtitle="ពិន្ទុដែលបានកត់ត្រាសម្រាប់មុខវិជ្ជានេះ"
                icon={ClipboardList}
                action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setGradeTarget({ grade: null })}>បន្ថែមពិន្ទុ</Button>}
              />
              {grades.length === 0 ? (
                <EmptyState icon={ClipboardList} title="មិនទាន់មានពិន្ទុនៅឡើយទេ" description="កត់ត្រាសំណួរខ្លី កិច្ចការ និងការប្រឡងដើម្បីមើលមធ្យមភាគរបស់អ្នក។" className="mt-3 py-6" />
              ) : (
                <ul className="mt-3 space-y-2">
                  {grades.map((grade) => {
                    const pct = grade.max_score > 0 ? (Number(grade.score) / Number(grade.max_score)) * 100 : 0;
                    return (
                      <li key={grade.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-slate-100">{grade.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {GRADE_TYPES[grade.grade_type] || grade.grade_type}
                            {grade.weight ? ` · ទម្ងន់ ${grade.weight}%` : ''}
                            {grade.recorded_at ? ` · ${formatDate(grade.recorded_at)}` : ''}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold text-white">{Number(grade.score)} / {Number(grade.max_score)}</p>
                          <p className="text-[11px] text-slate-400">{pct.toFixed(1)}%</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => setGradeTarget({ grade })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលពិន្ទុ">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => removeGrade(grade)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបពិន្ទុ">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <CardHeader title="កិច្ចការដែលពាក់ព័ន្ធ" subtitle="កិច្ចការដែលភ្ជាប់ជាមួយមុខវិជ្ជានេះ" icon={GraduationCap} />
              {assignments.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">គ្មានកិច្ចការសម្រាប់មុខវិជ្ជានេះទេ។</p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {assignments.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-night-900/40 px-3 py-2 text-xs">
                      <span className="truncate text-slate-200">{a.title}</span>
                      <Badge color={ASSIGNMENT_STATUSES[a.effective_status]?.color || 'slate'}>
                        {ASSIGNMENT_STATUSES[a.effective_status]?.label || a.effective_status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {gradeTarget && subject ? (
        <GradeFormModal
          key={gradeTarget.grade?.id ?? 'new'}
          subject={subject}
          grade={gradeTarget.grade}
          onClose={() => setGradeTarget(null)}
          onSaved={refresh}
        />
      ) : null}
    </>
  );
}

function TeacherFormModal({ onClose, teacher, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: teacher?.name || '',
    email: teacher?.email || '',
    phone: teacher?.phone || '',
    department: teacher?.department || '',
    office: teacher?.office || '',
    notes: teacher?.notes || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setErrors({ name: 'តម្រូវឱ្យបញ្ចូលឈ្មោះ។' });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        department: form.department.trim() || null,
        office: form.office.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (teacher) await teachersApi.update(teacher.id, payload);
      else await teachersApi.create(payload);
      toast.success(teacher ? 'បានកែប្រែព័ត៌មានគ្រូបង្រៀន។' : 'បានបន្ថែមគ្រូបង្រៀន។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកព័ត៌មានគ្រូបង្រៀនបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={teacher ? `កែសម្រួល ${teacher.name}` : 'បន្ថែមគ្រូបង្រៀន'}
      subtitle="ព័ត៌មានទំនាក់ទំនងគឺជាជម្រើសស្រេចចិត្ត។"
      icon={Users}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="teacher-form" loading={busy}>{teacher ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមគ្រូបង្រៀន'}</Button>
        </>
      }
    >
      <form id="teacher-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ឈ្មោះពេញ" htmlFor="tr-name" error={errors.name} required className="sm:col-span-2">
          <Input id="tr-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="ឧ. Dr. Somchai Prasert" />
        </Field>
        <Field label="អ៊ីមែល" htmlFor="tr-email" error={errors.email}>
          <Input id="tr-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        </Field>
        <Field label="លេខទូរស័ព្ទ" htmlFor="tr-phone" error={errors.phone}>
          <Input id="tr-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="ដេប៉ាតឺម៉ង់" htmlFor="tr-dept" error={errors.department}>
          <Input id="tr-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        </Field>
        <Field label="ការិយាល័យ" htmlFor="tr-office" error={errors.office}>
          <Input id="tr-office" value={form.office} onChange={(e) => setForm({ ...form, office: e.target.value })} placeholder="ឧ. បន្ទប់ B-412" />
        </Field>
        <Field label="កំណត់ចំណាំ" htmlFor="tr-notes" error={errors.notes} className="sm:col-span-2">
          <Textarea id="tr-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

export default function Subjects() {
  const toast = useToast();
  const yearsState = useAsync(() => academicYearsApi.list(), []);
  const [semesterId, setSemesterId] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 300);
  const [tab, setTab] = useState('subjects');
  const [version, setVersion] = useState(0);

  const years = yearsState.data || [];
  const semesters = useMemo(
    () =>
      years.flatMap((year) =>
        (year.semesters || []).map((sem) => ({
          id: sem.id,
          label: `ឆ្នាំទី ${year.year_number} · ${sem.title}`,
          status: sem.status,
        })),
      ),
    [years],
  );
  const activeSemester = semesters.find((s) => s.status === 'active') || semesters[semesters.length - 1];
  const effectiveSemesterId = semesterId || (activeSemester ? String(activeSemester.id) : '');

  const subjectsState = useAsync(
    () => subjectsApi.list({ semester_id: effectiveSemesterId || undefined, search: debouncedSearch || undefined }),
    [effectiveSemesterId, debouncedSearch, version],
  );
  const subjects = subjectsState.data || [];

  const teachersState = useAsync(() => teachersApi.list({ search: debouncedSearch || undefined }), [debouncedSearch, version]);
  const teachers = teachersState.data || [];

  const [subjectModal, setSubjectModal] = useState(null); // { subject }
  const [detailId, setDetailId] = useState(null);
  const [teacherModal, setTeacherModal] = useState(null); // { teacher }

  const refresh = () => setVersion((v) => v + 1);

  const removeSubject = async (subject) => {
    if (!window.confirm(`លុប ${subject.code} — ${subject.name} មែនទេ? កិច្ចការសិក្សានៅតែរក្សាទុក ប៉ុន្តែនឹងបាត់តំណភ្ជាប់ទៅមុខវិជ្ជានេះ។`)) return;
    try {
      await subjectsApi.remove(subject.id);
      toast.success('បានលុបមុខវិជ្ជា។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបមុខវិជ្ជាបានទេ។');
    }
  };

  const removeTeacher = async (teacher) => {
    if (!window.confirm(`លុប ${teacher.name} មែនទេ? មុខវិជ្ជាដែលបង្រៀនដោយគាត់នឹងនៅតែរក្សាទុកដោយគ្មានគ្រូ។`)) return;
    try {
      await teachersApi.remove(teacher.id);
      toast.success('បានលុបគ្រូបង្រៀន។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបគ្រូបង្រៀនបានទេ។');
    }
  };

  if (yearsState.loading && !yearsState.data) return <LoadingState label="កំពុងផ្ទុកមុខវិជ្ជា…" />;
  if (yearsState.error && !yearsState.data) return <ErrorState error={yearsState.error} onRetry={yearsState.reload} />;

  return (
    <div>
      <PageHeader
        title="មុខវិជ្ជា និងគ្រូបង្រៀន"
        subtitle="គ្រប់មុខវិជ្ជាក្នុងឆមាសទាំងអស់ ជាមួយគ្រូបង្រៀន ក្រេឌីត ពិន្ទុបញ្ចប់ និងពិន្ទុវាយតម្លៃលម្អិត។"
        icon={BookOpen}
        actions={
          <Button icon={Plus} onClick={() => setSubjectModal({ subject: null })}>
            បន្ថែមមុខវិជ្ជា
          </Button>
        }
      />

      {/* Controls */}
      <Card className="mb-5 flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <Input
              className="py-1.5 pl-8 text-xs"
              placeholder={tab === 'subjects' ? 'ស្វែងរកមុខវិជ្ជា…' : 'ស្វែងរកគ្រូបង្រៀន…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {tab === 'subjects' ? (
            <Select
              className="w-auto min-w-[200px] py-1.5 text-xs"
              value={effectiveSemesterId}
              onChange={(e) => setSemesterId(e.target.value)}
              aria-label="តម្រងឆមាស"
            >
              {semesters.map((sem) => (
                <option key={sem.id} value={sem.id}>
                  {sem.label} {sem.status === 'active' ? '(កំពុងសិក្សា)' : ''}
                </option>
              ))}
            </Select>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setTab('subjects')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === 'subjects' ? 'bg-violet-500/25 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              មុខវិជ្ជា ({subjects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('teachers')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === 'teachers' ? 'bg-violet-500/25 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              គ្រូបង្រៀន ({teachers.length})
            </button>
          </div>
          {tab === 'teachers' ? (
            <Button size="sm" icon={Plus} onClick={() => setTeacherModal({ teacher: null })}>
              បន្ថែមគ្រូបង្រៀន
            </Button>
          ) : null}
        </div>
      </Card>

      {tab === 'subjects' ? (
        subjectsState.loading && !subjectsState.data ? (
          <LoadingState label="កំពុងផ្ទុកមុខវិជ្ជា…" />
        ) : subjectsState.error ? (
          <ErrorState error={subjectsState.error} onRetry={subjectsState.reload} />
        ) : subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="មិនមានមុខវិជ្ជានៅទីនេះទេ"
            description="បន្ថែមមុខវិជ្ជាទៅក្នុងឆមាសនេះ ឬប្តូរតម្រងឆមាស។"
            action={<Button icon={Plus} onClick={() => setSubjectModal({ subject: null })}>បន្ថែមមុខវិជ្ជា</Button>}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {subjects.map((subject) => {
              const hasScore = subject.final_score !== null && subject.final_score !== undefined;
              return (
                <Card key={subject.id} hover className="flex flex-col p-4" style={{ borderTop: `3px solid ${subject.color || '#8b5cf6'}` }}>
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => setDetailId(subject.id)} className="min-w-0 flex-1 text-left">
                      <p className="text-xs font-semibold" style={{ color: subject.color || '#a78bfa' }}>{subject.code}</p>
                      <p className="mt-0.5 truncate text-sm font-medium text-slate-100">{subject.name}</p>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button type="button" onClick={() => setSubjectModal({ subject })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលមុខវិជ្ជា">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeSubject(subject)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបមុខវិជ្ជា">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    {subject.teacher_name || 'គ្មានគ្រូបង្រៀន'} · {subject.credits} ក្រេឌីត
                  </p>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-400">ឆ្នាំទី {subject.year_number} · ឆមាសទី {subject.semester_number}</span>
                    {hasScore ? (
                      <span className="font-semibold text-white">
                        {Number(subject.final_score).toFixed(1)}%{subject.letter_grade ? ` · ${subject.letter_grade}` : ''}
                      </span>
                    ) : (
                      <Badge color="slate">កំពុងសិក្សា</Badge>
                    )}
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={hasScore ? Number(subject.final_score) : subject.grade_average || 0} color={subject.color || 'violet'} height="h-1.5" />
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                    <span>{subject.assignment_count} កិច្ចការ · {subject.grade_count} ពិន្ទុ</span>
                    <button type="button" onClick={() => setDetailId(subject.id)} className="text-violet-300 hover:text-violet-200">
                      មើលព័ត៌មានលម្អិត →
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : teachersState.loading && !teachersState.data ? (
        <LoadingState label="កំពុងផ្ទុកគ្រូបង្រៀន…" />
      ) : teachersState.error ? (
        <ErrorState error={teachersState.error} onRetry={teachersState.reload} />
      ) : teachers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="រកមិនឃើញគ្រូបង្រៀនទេ"
          description="បន្ថែមគ្រូបង្រៀនរបស់អ្នកដើម្បីភ្ជាប់ទៅមុខវិជ្ជា។"
          action={<Button icon={Plus} onClick={() => setTeacherModal({ teacher: null })}>បន្ថែមគ្រូបង្រៀន</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {teachers.map((teacher) => (
            <Card key={teacher.id} hover className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-sm font-semibold text-violet-200">
                    {teacher.name.split(' ').filter(Boolean).slice(-1)[0]?.[0] || '?'}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-100">{teacher.name}</p>
                    <p className="text-xs text-slate-400">{teacher.department || 'គ្មានដេប៉ាតឺម៉ង់'}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => setTeacherModal({ teacher })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលគ្រូបង្រៀន">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => removeTeacher(teacher)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបគ្រូបង្រៀន">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
                {teacher.email ? <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-500" />{teacher.email}</li> : null}
                {teacher.phone ? <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-500" />{teacher.phone}</li> : null}
                {teacher.office ? <li className="flex items-center gap-2"><DoorOpen className="h-3.5 w-3.5 text-slate-500" />{teacher.office}</li> : null}
                <li className="flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-slate-500" />{teacher.subject_count} មុខវិជ្ជា</li>
              </ul>
            </Card>
          ))}
        </div>
      )}

      {subjectModal ? (
        <SubjectFormModal
          key={subjectModal.subject?.id ?? 'new'}
          subject={subjectModal.subject}
          semesters={semesters}
          teachers={teachers}
          onClose={() => setSubjectModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {detailId ? (
        <SubjectDetailModal
          subjectId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
        />
      ) : null}

      {teacherModal ? (
        <TeacherFormModal
          key={teacherModal.teacher?.id ?? 'new'}
          teacher={teacherModal.teacher}
          onClose={() => setTeacherModal(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}