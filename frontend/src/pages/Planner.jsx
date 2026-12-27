import { useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Circle,
  Target,
  Bell,
  ListTodo,
  Clock,
  BookOpen,
  Repeat,
  GraduationCap,
  Flag,
} from 'lucide-react';
import {
  goalsApi,
  plansApi,
  remindersApi,
  subjectsApi,
  todosApi,
} from '../services/resources.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge, { StatusBadge } from '../components/common/Badge.jsx';
import ProgressBar from '../components/common/ProgressBar.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import {
  GOAL_STATUSES,
  PLAN_CATEGORIES,
  PLAN_STATUSES,
  PLAN_TYPES,
  PRIORITIES,
} from '../utils/constants.js';
import {
  formatDate,
  formatTime,
  relativeTime,
  toDateInput,
  toDateTimeInput,
  fromDateTimeInput,
  startOfWeek,
  addDays,
  sameDay,
  toDateInput as dateInput,
} from '../utils/date.js';

const TABS = [
  { id: 'plans', label: 'ផែនការសិក្សា', icon: CalendarClock },
  { id: 'todos', label: 'បញ្ជីការងារ', icon: ListTodo },
  { id: 'goals', label: 'គោលដៅ', icon: Target },
  { id: 'reminders', label: 'ការរំលឹក', icon: Bell },
];

/* ---------------------------------- Plans --------------------------------- */

function PlanFormModal({ onClose, plan, subjects, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: plan?.title || '',
    subject_id: plan?.subject_id ? String(plan.subject_id) : '',
    description: plan?.description || '',
    plan_type: plan?.plan_type || 'daily',
    category: plan?.category || 'study',
    start_date: plan?.start_date || toDateInput(new Date()),
    end_date: plan?.end_date || '',
    start_time: plan?.start_time ? formatTime(plan.start_time) : '',
    end_time: plan?.end_time ? formatTime(plan.end_time) : '',
    priority: plan?.priority || 'medium',
    status: plan?.status || 'planned',
    progress: plan?.progress ?? 0,
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'តម្រូវឱ្យបញ្ចូលចំណងជើង។';
    if (!form.start_date) local.start_date = 'តម្រូវឱ្យបញ្ចូលថ្ងៃចាប់ផ្តើម។';
    if (form.end_date && form.end_date < form.start_date) local.end_date = 'ថ្ងៃបញ្ចប់មិនអាចនៅមុនថ្ងៃចាប់ផ្តើមបានទេ។';
    if (form.start_time && form.end_time && form.end_time <= form.start_time) local.end_time = 'ម៉ោងបញ្ចប់ត្រូវតែនៅក្រោយម៉ោងចាប់ផ្តើម។';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        description: form.description.trim() || null,
        plan_type: form.plan_type,
        category: form.category,
        start_date: form.start_date,
        end_date: form.end_date || null,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        priority: form.priority,
        status: form.status,
        progress: Number(form.progress) || 0,
      };
      if (plan) await plansApi.update(plan.id, payload);
      else await plansApi.create(payload);
      toast.success(plan ? 'បានកែប្រែផែនការសិក្សា។' : 'បានបន្ថែមវគ្គសិក្សាទៅក្នុងផែនការរបស់អ្នក។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកផែនការសិក្សាបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={plan ? 'កែសម្រួលផែនការសិក្សា' : 'ផែនការសិក្សាថ្មី'}
      subtitle="វគ្គសិក្សាប្រចាំថ្ងៃ ប្រចាំសប្តាហ៍ ឬប្រចាំខែជាមួយម៉ោង និងមុខវិជ្ជាស្រេចចិត្ត។"
      icon={CalendarClock}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="plan-form" loading={busy}>{plan ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមទៅផែនការ'}</Button>
        </>
      }
    >
      <form id="plan-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="pl-title" error={errors.title} required className="sm:col-span-2">
          <Input id="pl-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. រំលឹកមេរៀន graph algorithms" />
        </Field>
        <Field label="ប្រភេទផែនការ" htmlFor="pl-type" error={errors.plan_type}>
          <Select id="pl-type" value={form.plan_type} onChange={(e) => setForm({ ...form, plan_type: e.target.value })}>
            {Object.entries(PLAN_TYPES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="ក្រុមសកម្មភាព" htmlFor="pl-cat" error={errors.category}>
          <Select id="pl-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {Object.entries(PLAN_CATEGORIES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="មុខវិជ្ជា" htmlFor="pl-subject" error={errors.subject_id}>
          <Select id="pl-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">ទូទៅ</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="អាទិភាព" htmlFor="pl-priority" error={errors.priority}>
          <Select id="pl-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {Object.entries(PRIORITIES).map(([value, p]) => (
              <option key={value} value={value}>{p.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="ថ្ងៃចាប់ផ្តើម" htmlFor="pl-start" error={errors.start_date} required>
          <Input id="pl-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} error={errors.start_date} />
        </Field>
        <Field label="ថ្ងៃបញ្ចប់" htmlFor="pl-end" error={errors.end_date} hint="ទុកឱ្យទទេសម្រាប់ថ្ងៃតែមួយ។">
          <Input id="pl-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} error={errors.end_date} />
        </Field>
        <Field label="ម៉ោងចាប់ផ្តើម (ស្រេចចិត្ត)" htmlFor="pl-stime" error={errors.start_time}>
          <Input id="pl-stime" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} error={errors.start_time} />
        </Field>
        <Field label="ម៉ោងបញ្ចប់ (ស្រេចចិត្ត)" htmlFor="pl-etime" error={errors.end_time}>
          <Input id="pl-etime" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} error={errors.end_time} />
        </Field>
        <Field label="ស្ថានភាព" htmlFor="pl-status" error={errors.status}>
          <Select id="pl-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(PLAN_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
        </Field>
        <Field label={`វឌ្ឍនភាព — ${form.progress}%`} htmlFor="pl-progress" error={errors.progress}>
          <input
            id="pl-progress"
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
            className="mt-1 w-full accent-violet-500"
          />
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="pl-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="pl-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

/* ---------------------------------- Todos --------------------------------- */

function TodoFormModal({ onClose, todo, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: todo?.title || '',
    due_date: todo?.due_date || '',
    priority: todo?.priority || 'medium',
    is_done: Boolean(todo?.is_done),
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
        title: form.title.trim(),
        due_date: form.due_date || null,
        priority: form.priority,
        is_done: form.is_done,
      };
      if (todo) await todosApi.update(todo.id, payload);
      else await todosApi.create(payload);
      toast.success(todo ? 'បានកែប្រែការងារ។' : 'បានបន្ថែមការងារ។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកការងារបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={todo ? 'កែសម្រួលការងារ' : 'ការងារថ្មី'}
      subtitle="កិច្ចការរហ័សដែលមិនភ្ជាប់ជាមួយមុខវិជ្ជាណាមួយ។"
      icon={ListTodo}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="todo-form" loading={busy}>{todo ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមការងារ'}</Button>
        </>
      }
    >
      <form id="todo-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="td-title" error={errors.title} required className="sm:col-span-2">
          <Input id="td-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. បោះពុម្ពរបាយការណ៍មន្ទីរពិសោធន៍" />
        </Field>
        <Field label="ថ្ងៃកំណត់ (ស្រេចចិត្ត)" htmlFor="td-date" error={errors.due_date}>
          <Input id="td-date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
        </Field>
        <Field label="អាទិភាព" htmlFor="td-priority" error={errors.priority}>
          <Select id="td-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {Object.entries(PRIORITIES).map(([value, p]) => (
              <option key={value} value={value}>{p.label}</option>
            ))}
          </Select>
        </Field>
      </form>
    </Modal>
  );
}

/* ---------------------------------- Goals --------------------------------- */

function GoalFormModal({ onClose, goal, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: goal?.title || '',
    description: goal?.description || '',
    category: goal?.category || '',
    target_date: goal?.target_date || '',
    progress: goal?.progress ?? 0,
    status: goal?.status || 'active',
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
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        target_date: form.target_date || null,
        progress: Number(form.progress) || 0,
        status: form.status,
      };
      if (goal) await goalsApi.update(goal.id, payload);
      else await goalsApi.create(payload);
      toast.success(goal ? 'បានកែប្រែគោលដៅ។' : 'បានបង្កើតគោលដៅសិក្សា។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកគោលដៅបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={goal ? 'កែសម្រួលគោលដៅសិក្សា' : 'គោលដៅសិក្សាថ្មី'}
      subtitle="គោលដៅរយៈពេលវែងជាមួយការតាមដានវឌ្ឍនភាព។"
      icon={Target}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="goal-form" loading={busy}>{goal ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតគោលដៅ'}</Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="gl-title" error={errors.title} required className="sm:col-span-2">
          <Input id="gl-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. សម្រេចបាន GPA 3.7 ក្នុងឆមាសនេះ" />
        </Field>
        <Field label="ប្រភេទ" htmlFor="gl-cat" error={errors.category} hint="ឧ. GPA, ជំនាញ, ប្រឡង">
          <Input id="gl-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="ឧ. GPA" />
        </Field>
        <Field label="ថ្ងៃគោលដៅ" htmlFor="gl-target" error={errors.target_date}>
          <Input id="gl-target" type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} />
        </Field>
        <Field label="ស្ថានភាព" htmlFor="gl-status" error={errors.status}>
          <Select id="gl-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(GOAL_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
        </Field>
        <Field label={`វឌ្ឍនភាព — ${form.progress}%`} htmlFor="gl-progress" error={errors.progress}>
          <input
            id="gl-progress"
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
            className="mt-1 w-full accent-violet-500"
          />
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="gl-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="gl-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

/* -------------------------------- Reminders ------------------------------- */

function ReminderFormModal({ onClose, reminder, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: reminder?.title || '',
    notes: reminder?.notes || '',
    remind_at: reminder?.remind_at
      ? toDateTimeInput(reminder.remind_at)
      : toDateTimeInput(new Date(Date.now() + 86400000).setHours(9, 0, 0, 0)),
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'តម្រូវឱ្យបញ្ចូលចំណងជើង។';
    if (!form.remind_at) local.remind_at = 'តម្រូវឱ្យបញ្ចូលកាលបរិច្ឆេទ និងម៉ោងរំលឹក។';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        notes: form.notes.trim() || null,
        remind_at: fromDateTimeInput(form.remind_at),
      };
      if (reminder) await remindersApi.update(reminder.id, payload);
      else await remindersApi.create(payload);
      toast.success(reminder ? 'បានកែប្រែការរំលឹក។' : 'បានបង្កើតការរំលឹក។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកការរំលឹកបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={reminder ? 'កែសម្រួលការរំលឹក' : 'ការរំលឹកថ្មី'}
      subtitle="ការរំលឹកតូចមួយដែលរក្សាទុកសម្រាប់អ្នក — ពិនិត្យមើលក្នុងផ្ទាំងគ្រប់គ្រង និងផែនការសិក្សា។"
      icon={Bell}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="reminder-form" loading={busy}>{reminder ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតការរំលឹក'}</Button>
        </>
      }
    >
      <form id="reminder-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="ចំណងជើង" htmlFor="rm-title" error={errors.title} required>
          <Input id="rm-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. ដាក់ពាក្យអាហារូបករណ៍" />
        </Field>
        <Field label="រំលឹកខ្ញុំនៅម៉ោង" htmlFor="rm-at" error={errors.remind_at} required>
          <Input id="rm-at" type="datetime-local" value={form.remind_at} onChange={(e) => setForm({ ...form, remind_at: e.target.value })} error={errors.remind_at} />
        </Field>
        <Field label="កំណត់ចំណាំ" htmlFor="rm-notes" error={errors.notes}>
          <Textarea id="rm-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

/* ----------------------------------- Page --------------------------------- */

export default function Planner() {
  const toast = useToast();
  const [tab, setTab] = useState('plans');
  const [version, setVersion] = useState(0);
  const [planModal, setPlanModal] = useState(null); // { plan }
  const [todoModal, setTodoModal] = useState(null);
  const [goalModal, setGoalModal] = useState(null);
  const [reminderModal, setReminderModal] = useState(null);
  const [rangeFilter, setRangeFilter] = useState('all'); // all | today | week | upcoming

  const subjectsState = useAsync(() => subjectsApi.list(), []);
  const subjects = subjectsState.data || [];

  const plansState = useAsync(() => plansApi.list(), [version]);
  const plans = plansState.data || [];
  const todosState = useAsync(() => todosApi.list(), [version]);
  const todos = todosState.data || [];
  const goalsState = useAsync(() => goalsApi.list(), [version]);
  const goals = goalsState.data || [];
  const remindersState = useAsync(() => remindersApi.list(), [version]);
  const reminders = remindersState.data || [];

  const refresh = () => setVersion((v) => v + 1);

  const today = toDateInput(new Date());
  const weekStart = toDateInput(startOfWeek(new Date()));
  const weekEnd = toDateInput(addDays(startOfWeek(new Date()), 6));

  const filteredPlans = useMemo(() => {
    if (rangeFilter === 'all') return plans;
    return plans.filter((plan) => {
      const start = plan.start_date;
      const end = plan.end_date || plan.start_date;
      if (rangeFilter === 'today') return start <= today && end >= today;
      if (rangeFilter === 'week') return start <= weekEnd && end >= weekStart;
      if (rangeFilter === 'upcoming') return start > today;
      return true;
    });
  }, [plans, rangeFilter, today, weekStart, weekEnd]);

  const planStats = useMemo(() => {
    const total = plans.length;
    const completed = plans.filter((p) => p.status === 'completed').length;
    const hours = plans.reduce((sum, p) => {
      if (!p.start_time || !p.end_time) return sum;
      const [sh, sm] = formatTime(p.start_time).split(':').map(Number);
      const [eh, em] = formatTime(p.end_time).split(':').map(Number);
      return sum + Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
    }, 0);
    return { total, completed, hours: Math.round(hours * 10) / 10 };
  }, [plans]);

  const openTodoCount = todos.filter((t) => !t.is_done).length;
  const activeGoalCount = goals.filter((g) => g.status === 'active').length;
  const openReminderCount = reminders.filter((r) => !r.is_done).length;

  const toggleTodo = async (todo) => {
    try {
      await todosApi.update(todo.id, { is_done: !todo.is_done });
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែការងារបានទេ។');
    }
  };

  const removeTodo = async (todo) => {
    try {
      await todosApi.remove(todo.id);
      toast.success('បានលុបការងារ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបការងារបានទេ។');
    }
  };

  const removePlan = async (plan) => {
    if (!window.confirm(`លុបផែនការសិក្សា "${plan.title}" មែនទេ?`)) return;
    try {
      await plansApi.remove(plan.id);
      toast.success('បានលុបផែនការសិក្សា។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបផែនការសិក្សាបានទេ។');
    }
  };

  const setPlanStatus = async (plan, status) => {
    try {
      await plansApi.update(plan.id, { status });
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែផែនការសិក្សាបានទេ។');
    }
  };

  const removeGoal = async (goal) => {
    if (!window.confirm(`លុបគោលដៅ "${goal.title}" មែនទេ?`)) return;
    try {
      await goalsApi.remove(goal.id);
      toast.success('បានលុបគោលដៅ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបគោលដៅបានទេ។');
    }
  };

  const setGoalStatus = async (goal, status) => {
    try {
      await goalsApi.update(goal.id, { status });
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែគោលដៅបានទេ។');
    }
  };

  const toggleReminder = async (reminder) => {
    try {
      await remindersApi.update(reminder.id, { is_done: !reminder.is_done });
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែការរំលឹកបានទេ។');
    }
  };

  const removeReminder = async (reminder) => {
    try {
      await remindersApi.remove(reminder.id);
      toast.success('បានលុបការរំលឹក។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបការរំលឹកបានទេ។');
    }
  };

  const anyLoading = plansState.loading && !plansState.data;

  return (
    <div>
      <PageHeader
        title="ផែនការសិក្សាផ្ទាល់ខ្លួន"
        subtitle="ផែនការសិក្សាប្រចាំថ្ងៃ ប្រចាំសប្តាហ៍ និងប្រចាំខែ បញ្ជីការងារ គោលដៅសិក្សា និងការរំលឹក — ប្រព័ន្ធផលិតភាពពេញលេញរបស់អ្នក។"
        icon={CalendarClock}
        actions={
          <Button
            icon={Plus}
            onClick={() => {
              if (tab === 'plans') setPlanModal({ plan: null });
              else if (tab === 'todos') setTodoModal({ todo: null });
              else if (tab === 'goals') setGoalModal({ goal: null });
              else setReminderModal({ reminder: null });
            }}
          >
            {tab === 'plans' ? 'ផែនការថ្មី' : tab === 'todos' ? 'ការងារថ្មី' : tab === 'goals' ? 'គោលដៅថ្មី' : 'ការរំលឹកថ្មី'}
          </Button>
        }
      />

      {/* Summary strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { key: 'plans', label: 'ផែនការសិក្សា', value: planStats.total, sub: `បានបញ្ចប់ ${planStats.completed} · ${planStats.hours} ម៉ោង`, icon: CalendarClock, tone: 'text-violet-300' },
          { key: 'todos', label: 'ការងារមិនទាន់ធ្វើ', value: openTodoCount, sub: `សរុប ${todos.length}`, icon: ListTodo, tone: 'text-sky-300' },
          { key: 'goals', label: 'គោលដៅកំពុងដំណើរការ', value: activeGoalCount, sub: `បានបញ្ចប់ ${goals.filter((g) => g.status === 'completed').length}`, icon: Target, tone: 'text-emerald-300' },
          { key: 'reminders', label: 'ការរំលឹកមិនទាន់បញ្ចប់', value: openReminderCount, sub: `សរុប ${reminders.length}`, icon: Bell, tone: 'text-amber-300' },
        ].map(({ key, label, value, sub, icon: Icon, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className="glass-card glass-card-hover p-3 text-left transition"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-slate-400">{label}</p>
              <Icon className={`h-4 w-4 ${tone}`} />
            </div>
            <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-xl border border-white/10 bg-white/5 p-0.5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === id ? 'bg-violet-500/25 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        {tab === 'plans' ? (
          <Select className="w-auto py-1.5 text-xs" value={rangeFilter} onChange={(e) => setRangeFilter(e.target.value)} aria-label="តម្រងរយៈពេលផែនការ">
            <option value="all">ផែនការទាំងអស់</option>
            <option value="today">ថ្ងៃនេះ</option>
            <option value="week">សប្តាហ៍នេះ</option>
            <option value="upcoming">ខាងមុខ</option>
          </Select>
        ) : null}
      </div>

      {/* ------------------------------- PLANS ------------------------------- */}
      {tab === 'plans' ? (
        anyLoading ? (
          <LoadingState label="កំពុងផ្ទុកផែនការសិក្សា…" />
        ) : plansState.error ? (
          <ErrorState error={plansState.error} onRetry={plansState.reload} />
        ) : filteredPlans.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title={rangeFilter === 'all' ? 'មិនទាន់មានផែនការសិក្សានៅឡើយទេ' : 'គ្មានផែនការសិក្សាក្នុងរយៈពេលនេះទេ'}
            description="រៀបចំវគ្គសិក្សាដែលផ្តោតអារម្មណ៍៖ ជ្រើសរើសមុខវិជ្ជា ថ្ងៃ ម៉ោង និងប្រភេទ។"
            action={<Button icon={Plus} onClick={() => setPlanModal({ plan: null })}>ផែនការថ្មី</Button>}
          />
        ) : (
          <div className="space-y-3">
            {Object.entries(
              filteredPlans.reduce((groups, plan) => {
                const key = plan.start_date;
                (groups[key] = groups[key] || []).push(plan);
                return groups;
              }, {}),
            )
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, dayPlans]) => (
                <div key={date}>
                  <div className="mb-2 flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-violet-300/80">
                      {sameDay(date, new Date()) ? 'ថ្ងៃនេះ' : formatDate(date, { year: false })}
                    </h3>
                    <span className="text-[11px] text-slate-500">{formatDate(date)}</span>
                    <span className="h-px flex-1 bg-white/6" />
                  </div>
                  <ul className="space-y-2">
                    {dayPlans.map((plan) => {
                      const done = plan.status === 'completed';
                      return (
                        <li key={plan.id} className="glass-card glass-card-hover flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
                          <button
                            type="button"
                            onClick={() => setPlanStatus(plan, done ? 'planned' : 'completed')}
                            className={`shrink-0 self-start rounded-xl border p-2 transition sm:self-center ${
                              done ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300' : 'border-white/10 bg-white/5 text-slate-300 hover:border-violet-400/30'
                            }`}
                            title={done ? 'សម្គាល់ថាបានរៀបចំផែនការ' : 'សម្គាល់ថាបានបញ្ចប់'}
                          >
                            {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-sm font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-100'}`}>{plan.title}</span>
                              {plan.subject_code ? (
                                <span className="text-xs font-medium" style={{ color: plan.subject_color || '#a78bfa' }}>{plan.subject_code}</span>
                              ) : null}
                              <Badge color={plan.category === 'exam_prep' ? 'rose' : plan.category === 'revision' ? 'amber' : 'violet'}>
                                {PLAN_CATEGORIES[plan.category] || plan.category}
                              </Badge>
                              <Badge color="slate"><Repeat className="h-3 w-3" /> {PLAN_TYPES[plan.plan_type] || plan.plan_type}</Badge>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                              {plan.start_time ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" /> {formatTime(plan.start_time)}{plan.end_time ? ` – ${formatTime(plan.end_time)}` : ''}
                                </span>
                              ) : (
                                <span>គ្មានម៉ោងកំណត់</span>
                              )}
                              {plan.end_date && plan.end_date !== plan.start_date ? (
                                <span>រហូតដល់ {formatDate(plan.end_date)}</span>
                              ) : null}
                              {plan.description ? <span className="truncate">{plan.description}</span> : null}
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <ProgressBar value={plan.progress} color={done ? 'emerald' : 'violet'} height="h-1.5" className="max-w-[200px]" />
                              <span className="text-[11px] text-slate-400">{plan.progress}%</span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                            <StatusBadge map={PLAN_STATUSES} value={plan.status} />
                            <Badge color={PRIORITIES[plan.priority]?.color || 'slate'}>{PRIORITIES[plan.priority]?.label || plan.priority}</Badge>
                            <button type="button" onClick={() => setPlanModal({ plan })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលផែនការ">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removePlan(plan)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបផែនការ">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
          </div>
        )
      ) : null}

      {/* ------------------------------- TODOS ------------------------------- */}
      {tab === 'todos' ? (
        todosState.loading && !todosState.data ? (
          <LoadingState label="កំពុងផ្ទុកបញ្ជីការងារ…" />
        ) : todosState.error ? (
          <ErrorState error={todosState.error} onRetry={todosState.reload} />
        ) : todos.length === 0 ? (
          <EmptyState
            icon={ListTodo}
            title="មិនទាន់មានការងារនៅឡើយទេ"
            description="បន្ថែមការងារតូចៗដែលមិនភ្ជាប់ជាមួយមុខវិជ្ជា — បោះពុម្ពកំណត់ចំណាំ បង់ថ្លៃសិក្សា ផ្ញើអ៊ីមែលទៅទីប្រឹក្សា។"
            action={<Button icon={Plus} onClick={() => setTodoModal({ todo: null })}>ការងារថ្មី</Button>}
          />
        ) : (
          <ul className="space-y-2">
            {todos.map((todo) => (
              <li key={todo.id} className="glass-card flex items-center gap-3 p-3">
                <button
                  type="button"
                  onClick={() => toggleTodo(todo)}
                  className={`shrink-0 rounded-lg p-1.5 transition ${todo.is_done ? 'text-emerald-300' : 'text-slate-400 hover:text-violet-300'}`}
                  title={todo.is_done ? 'សម្គាល់ថាមិនទាន់រួច' : 'សម្គាល់ថារួចរាល់'}
                >
                  {todo.is_done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${todo.is_done ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{todo.title}</p>
                  {todo.due_date ? (
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      កំណត់ {formatDate(todo.due_date)}
                      {!todo.is_done && todo.due_date <= toDateInput(new Date()) ? ' · ត្រូវយកចិត្តទុកដាក់' : ''}
                    </p>
                  ) : null}
                </div>
                <Badge color={PRIORITIES[todo.priority]?.color || 'slate'}>{PRIORITIES[todo.priority]?.label || todo.priority}</Badge>
                <button type="button" onClick={() => setTodoModal({ todo })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលការងារ">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => removeTodo(todo)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបការងារ">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {/* ------------------------------- GOALS ------------------------------- */}
      {tab === 'goals' ? (
        goalsState.loading && !goalsState.data ? (
          <LoadingState label="កំពុងផ្ទុកគោលដៅសិក្សា…" />
        ) : goalsState.error ? (
          <ErrorState error={goalsState.error} onRetry={goalsState.reload} />
        ) : goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="មិនទាន់មានគោលដៅសិក្សានៅឡើយទេ"
            description="កំណត់គោលដៅដូចជា GPA វិញ្ញាបនបត្រ ឬការបញ្ចប់មេរៀនណាមួយ។"
            action={<Button icon={Plus} onClick={() => setGoalModal({ goal: null })}>គោលដៅថ្មី</Button>}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {goals.map((goal) => (
              <Card key={goal.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge map={GOAL_STATUSES} value={goal.status} />
                      {goal.category ? <Badge color="slate"><Flag className="h-3 w-3" /> {goal.category}</Badge> : null}
                    </div>
                    <p className="mt-2 text-sm font-medium text-slate-100">{goal.title}</p>
                    {goal.description ? <p className="mt-1 text-xs text-slate-400">{goal.description}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button type="button" onClick={() => setGoalModal({ goal })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលគោលដៅ">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => removeGoal(goal)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបគោលដៅ">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">វឌ្ឍនភាព</span>
                    <span className="font-semibold text-white">{goal.progress}%</span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={goal.progress} color={goal.status === 'completed' ? 'emerald' : goal.status === 'paused' ? 'amber' : 'violet'} height="h-1.5" />
                  </div>
                  {goal.target_date ? <p className="mt-1.5 text-[11px] text-slate-500">គោលដៅ {formatDate(goal.target_date)}</p> : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/6 pt-3">
                  {goal.status !== 'completed' ? (
                    <button type="button" onClick={() => setGoalStatus(goal, 'completed')} className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20">
                      សម្គាល់ថាបានបញ្ចប់
                    </button>
                  ) : (
                    <button type="button" onClick={() => setGoalStatus(goal, 'active')} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10">
                      បើកឡើងវិញ
                    </button>
                  )}
                  {goal.status === 'active' ? (
                    <button type="button" onClick={() => setGoalStatus(goal, 'paused')} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10">
                      ផ្អាក
                    </button>
                  ) : null}
                  {goal.status === 'paused' ? (
                    <button type="button" onClick={() => setGoalStatus(goal, 'active')} className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/20">
                      បន្តឡើងវិញ
                    </button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {/* ----------------------------- REMINDERS ----------------------------- */}
      {tab === 'reminders' ? (
        remindersState.loading && !remindersState.data ? (
          <LoadingState label="កំពុងផ្ទុកការរំលឹក…" />
        ) : remindersState.error ? (
          <ErrorState error={remindersState.error} onRetry={remindersState.reload} />
        ) : reminders.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="មិនទាន់មានការរំលឹកនៅឡើយទេ"
            description="រំលឹកខ្លួនឯងអំពីកាលបរិច្ឆេទអាហារូបករណ៍ ថ្ងៃប្រឡង ឬការបង់ថ្លៃសិក្សា។"
            action={<Button icon={Plus} onClick={() => setReminderModal({ reminder: null })}>ការរំលឹកថ្មី</Button>}
          />
        ) : (
          <ul className="space-y-2">
            {reminders.map((reminder) => (
              <li key={reminder.id} className={`glass-card flex items-center gap-3 p-3 ${reminder.is_done ? 'opacity-60' : ''}`}>
                <button
                  type="button"
                  onClick={() => toggleReminder(reminder)}
                  className={`shrink-0 rounded-lg p-1.5 transition ${reminder.is_done ? 'text-emerald-300' : 'text-slate-400 hover:text-violet-300'}`}
                  title={reminder.is_done ? 'សម្គាល់ថាមិនទាន់រួច' : 'សម្គាល់ថារួចរាល់'}
                >
                  {reminder.is_done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${reminder.is_done ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{reminder.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatDate(reminder.remind_at)} · {formatTime(reminder.remind_at)}</span>
                    <Badge color={reminder.is_done ? 'slate' : 'violet'}>{relativeTime(reminder.remind_at)}</Badge>
                    {reminder.notes ? <span className="truncate">{reminder.notes}</span> : null}
                  </p>
                </div>
                <button type="button" onClick={() => setReminderModal({ reminder })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលការរំលឹក">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => removeReminder(reminder)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបការរំលឹក">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {planModal ? (
        <PlanFormModal
          key={planModal.plan?.id ?? 'new'}
          plan={planModal.plan}
          subjects={subjects}
          onClose={() => setPlanModal(null)}
          onSaved={refresh}
        />
      ) : null}
      {todoModal ? (
        <TodoFormModal
          key={todoModal.todo?.id ?? 'new'}
          todo={todoModal.todo}
          onClose={() => setTodoModal(null)}
          onSaved={refresh}
        />
      ) : null}
      {goalModal ? (
        <GoalFormModal
          key={goalModal.goal?.id ?? 'new'}
          goal={goalModal.goal}
          onClose={() => setGoalModal(null)}
          onSaved={refresh}
        />
      ) : null}
      {reminderModal ? (
        <ReminderFormModal
          key={reminderModal.reminder?.id ?? 'new'}
          reminder={reminderModal.reminder}
          onClose={() => setReminderModal(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}