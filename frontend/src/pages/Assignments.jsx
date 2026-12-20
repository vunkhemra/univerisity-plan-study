import { useMemo, useState } from 'react';
import {
  ListChecks,
  Plus,
  Pencil,
  Trash2,
  Search,
  Paperclip,
  Flag,
  CalendarClock,
  CheckCircle2,
  Circle,
  Timer,
  RotateCcw,
  ArrowUpDown,
  X,
} from 'lucide-react';
import { assignmentsApi, attachmentsApi, subjectsApi } from '../services/resources.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge from '../components/common/Badge.jsx';
import AttachmentsPanel from '../components/common/AttachmentsPanel.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_STATUSES,
  PRIORITIES,
} from '../utils/constants.js';
import {
  formatDate,
  formatTime,
  relativeTime,
  daysUntil,
  toDateTimeInput,
  fromDateTimeInput,
} from '../utils/date.js';

const STATUS_ICON = {
  pending: Circle,
  in_progress: Timer,
  completed: CheckCircle2,
  overdue: Flag,
};

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
];

const CATEGORY_FILTERS = [
  { value: '', label: 'All categories' },
  ...Object.entries(ASSIGNMENT_CATEGORIES).map(([value, c]) => ({ value, label: c.short })),
];

const SORTS = [
  { value: 'deadline', label: 'Deadline' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title' },
  { value: 'created_at', label: 'Created' },
];

function effectiveStatus(item) {
  return item.effective_status || item.status;
}

function dueTone(item) {
  const status = effectiveStatus(item);
  if (status === 'overdue') return 'rose';
  if (status === 'completed') return 'emerald';
  const days = daysUntil(item.deadline);
  if (days === null) return 'slate';
  if (days <= 1) return 'rose';
  if (days <= 4) return 'amber';
  return 'blue';
}

/* --------------------------------------------------------------------------
 * Create / edit modal
 * -------------------------------------------------------------------------- */
function AssignmentFormModal({ onClose, assignment, subjects, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: assignment?.title || '',
    description: assignment?.description || '',
    subject_id: assignment?.subject_id ? String(assignment.subject_id) : '',
    category: assignment?.category || 'individual',
    deadline: toDateTimeInput(assignment?.deadline || new Date(Date.now() + 3 * 86400000).setHours(23, 59, 0, 0)),
    priority: assignment?.priority || 'medium',
    status: assignment?.status || 'pending',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'Title is required.';
    if (!form.deadline) local.deadline = 'Deadline is required.';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        category: form.category,
        deadline: fromDateTimeInput(form.deadline),
        priority: form.priority,
        status: form.status,
      };
      if (assignment) await assignmentsApi.update(assignment.id, payload);
      else await assignmentsApi.create(payload);
      toast.success(assignment ? 'Assignment updated.' : 'Assignment created.');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'Could not save the assignment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={assignment ? 'Edit assignment' : 'New assignment'}
      subtitle="Tasks work for individual assignments, group work, homework, projects and exams."
      icon={ListChecks}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="assignment-form" loading={busy}>{assignment ? 'Save changes' : 'Create assignment'}</Button>
        </>
      }
    >
      <form id="assignment-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Title" htmlFor="as-title" error={errors.title} required className="sm:col-span-2">
          <Input id="as-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="e.g. Algorithm Analysis Report" />
        </Field>
        <Field label="Subject" htmlFor="as-subject" error={errors.subject_id}>
          <Select id="as-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">General (no subject)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Category" htmlFor="as-category" error={errors.category}>
          <Select id="as-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {Object.entries(ASSIGNMENT_CATEGORIES).map(([value, c]) => (
              <option key={value} value={value}>{c.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="Deadline" htmlFor="as-deadline" error={errors.deadline} required>
          <Input id="as-deadline" type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} error={errors.deadline} />
        </Field>
        <Field label="Priority" htmlFor="as-priority" error={errors.priority}>
          <Select id="as-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {Object.entries(PRIORITIES).map(([value, p]) => (
              <option key={value} value={value}>{p.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="Status" htmlFor="as-status" error={errors.status} hint="Overdue is automatic when the deadline passes.">
          <Select id="as-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </Select>
        </Field>
        <Field label="Description" htmlFor="as-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="as-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What needs to be done?" />
        </Field>
      </form>
    </Modal>
  );
}

/* --------------------------------------------------------------------------
 * Detail modal (with attachments)
 * -------------------------------------------------------------------------- */
function AssignmentDetailModal({ assignmentId, onClose, onChanged, onEdit }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => assignmentsApi.get(assignmentId), [assignmentId, version]);
  const item = detail.data;

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const changeStatus = async (status) => {
    try {
      await assignmentsApi.setStatus(assignmentId, status);
      toast.success(`Marked as ${status.replace('_', ' ')}.`);
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not update the status.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={item ? item.title : 'Assignment'}
      subtitle={item ? `${item.subject_code ? item.subject_code + ' · ' : ''}${ASSIGNMENT_CATEGORIES[item.category]?.label || item.category}` : 'Loading…'}
      icon={ListChecks}
      size="lg"
      footer={
        item ? (
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(item)}>Edit</Button>
          </>
        ) : null
      }
    >
      {detail.loading && !item ? (
        <LoadingState label="Loading assignment…" />
      ) : detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : item ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={dueTone(item)}>{item.effective_status.replace('_', ' ')}</Badge>
            <Badge color={PRIORITIES[item.priority]?.color || 'slate'}>{PRIORITIES[item.priority]?.label || item.priority} priority</Badge>
            <Badge color="slate">
              <CalendarClock className="h-3 w-3" /> {formatDate(item.deadline)} · {formatTime(item.deadline)}
            </Badge>
            <Badge color="slate">{relativeTime(item.deadline)}</Badge>
          </div>

          {item.description ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{item.description}</p> : (
            <p className="text-sm text-slate-500">No description provided.</p>
          )}

          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">Change status</p>
            <div className="flex flex-wrap gap-2">
              {['pending', 'in_progress', 'completed'].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => changeStatus(status)}
                  className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                    item.status === status
                      ? 'border-violet-400/40 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {ASSIGNMENT_STATUSES[status].label}
                </button>
              ))}
              {effectiveStatus(item) === 'overdue' ? (
                <Badge color="rose">Overdue — deadline passed</Badge>
              ) : null}
            </div>
            {item.completed_at ? (
              <p className="mt-2 text-[11px] text-slate-500">
                Completed {formatDate(item.completed_at)} {formatTime(item.completed_at)}
              </p>
            ) : null}
          </div>

          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-300">Attachments</p>
            <AttachmentsPanel
              entityType="assignment"
              entityId={item.id}
              attachments={item.attachments || []}
              onChange={(attachments) => refresh()}
            />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/* --------------------------------------------------------------------------
 * Page
 * -------------------------------------------------------------------------- */
export default function Assignments() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 300);
  const [filters, setFilters] = useState({ category: '', status: '', priority: '', sort: 'deadline', order: 'asc' });
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { assignment }
  const [detailId, setDetailId] = useState(null);

  const subjectsState = useAsync(() => subjectsApi.list(), []);
  const subjects = subjectsState.data || [];

  const query = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      category: filters.category || undefined,
      status: filters.status || undefined,
      priority: filters.priority || undefined,
      sort: filters.sort,
      order: filters.order,
    }),
    [debouncedSearch, filters],
  );

  const listState = useAsync(() => assignmentsApi.list(query), [query, version]);
  const items = listState.data || [];

  const counts = useMemo(() => {
    const result = { pending: 0, in_progress: 0, completed: 0, overdue: 0, total: items.length };
    for (const item of items) {
      const s = effectiveStatus(item);
      if (result[s] !== undefined) result[s] += 1;
    }
    return result;
  }, [items]);

  const refresh = () => setVersion((v) => v + 1);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  const cycleStatus = async (item) => {
    const next = item.status === 'pending' ? 'in_progress' : item.status === 'in_progress' ? 'completed' : 'pending';
    try {
      await assignmentsApi.setStatus(item.id, next);
      toast.success(`${item.title} → ${ASSIGNMENT_STATUSES[next].label}`);
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not update the status.');
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? This also removes its attachments.`)) return;
    try {
      await assignmentsApi.remove(item.id);
      toast.success('Assignment deleted.');
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not delete the assignment.');
    }
  };

  const hasActiveFilters = Boolean(search || filters.category || filters.status || filters.priority);

  return (
    <div>
      <PageHeader
        title="Assignments & Homework"
        subtitle="Track every individual assignment, group task, homework, project and exam — with deadlines, priorities, statuses and attachments."
        icon={ListChecks}
        actions={
          <Button icon={Plus} onClick={() => setModal({ assignment: null })}>
            New assignment
          </Button>
        }
      />

      {/* Quick status cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { key: 'pending', label: 'Pending', tone: 'amber' },
          { key: 'in_progress', label: 'In Progress', tone: 'blue' },
          { key: 'completed', label: 'Completed', tone: 'emerald' },
          { key: 'overdue', label: 'Overdue', tone: 'rose' },
        ].map(({ key, label, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter('status', filters.status === key ? '' : key)}
            className={`glass-card glass-card-hover p-3 text-left transition ${filters.status === key ? 'border-violet-400/40 ring-1 ring-violet-400/30' : ''}`}
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-400">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-white">{counts[key] ?? 0}</p>
            <p className={`mt-0.5 text-[11px] text-${tone}-300`}>{filters.status === key ? 'Filtering by this' : 'Click to filter'}</p>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            className="py-2 pl-8 text-sm"
            placeholder="Search by title, description or subject code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-auto py-2 text-xs" value={filters.category} onChange={(e) => setFilter('category', e.target.value)} aria-label="Category filter">
            {CATEGORY_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>
          <Select className="w-auto py-2 text-xs" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status filter">
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>
          <Select className="w-auto py-2 text-xs" value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Priority filter">
            <option value="">All priorities</option>
            {Object.entries(PRIORITIES).map(([value, p]) => (
              <option key={value} value={value}>{p.label}</option>
            ))}
          </Select>
          <div className="flex items-center gap-1">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
            <Select className="w-auto py-2 text-xs" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort by">
              {SORTS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </Select>
            <button
              type="button"
              onClick={() => setFilter('order', filters.order === 'asc' ? 'desc' : 'asc')}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-xs text-slate-300 hover:bg-white/10"
              title={filters.order === 'asc' ? 'Ascending — click for descending' : 'Descending — click for ascending'}
            >
              {filters.order === 'asc' ? '↑' : '↓'}
            </button>
          </div>
          {hasActiveFilters ? (
            <Button
              size="sm"
              variant="ghost"
              icon={X}
              onClick={() => {
                setSearch('');
                setFilters({ category: '', status: '', priority: '', sort: 'deadline', order: 'asc' });
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </Card>

      <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
        <span>{items.length} assignment{items.length === 1 ? '' : 's'} shown</span>
        {listState.loading ? <span className="text-violet-300">Refreshing…</span> : null}
      </div>

      {listState.loading && !listState.data ? (
        <LoadingState label="Loading assignments…" />
      ) : listState.error ? (
        <ErrorState error={listState.error} onRetry={listState.reload} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={hasActiveFilters ? 'No assignments match your filters' : 'No assignments yet'}
          description={hasActiveFilters ? 'Try clearing the search or filters.' : 'Create your first assignment to start tracking deadlines.'}
          action={
            hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={() => { setSearch(''); setFilters({ category: '', status: '', priority: '', sort: 'deadline', order: 'asc' }); }}>
                Clear filters
              </Button>
            ) : (
              <Button icon={Plus} onClick={() => setModal({ assignment: null })}>New assignment</Button>
            )
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const status = effectiveStatus(item);
            const StatusIcon = STATUS_ICON[status] || Circle;
            return (
              <li
                key={item.id}
                className="glass-card glass-card-hover flex flex-col gap-3 p-3.5 transition sm:flex-row sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => cycleStatus(item)}
                  title={`Status: ${ASSIGNMENT_STATUSES[status]?.label || status}. Click to cycle.`}
                  className={`shrink-0 self-start rounded-xl border p-2 transition sm:self-center ${
                    status === 'completed'
                      ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                      : status === 'overdue'
                        ? 'border-rose-400/30 bg-rose-500/15 text-rose-300'
                        : status === 'in_progress'
                          ? 'border-sky-400/30 bg-sky-500/15 text-sky-300'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-violet-400/30'
                  }`}
                >
                  <StatusIcon className="h-4 w-4" />
                </button>

                <button type="button" onClick={() => setDetailId(item.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-medium ${status === 'completed' ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                      {item.title}
                    </span>
                    {item.subject_code ? (
                      <span className="text-xs font-medium" style={{ color: item.subject_color || '#a78bfa' }}>
                        {item.subject_code}
                      </span>
                    ) : null}
                    {item.attachment_count > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Paperclip className="h-3 w-3" /> {item.attachment_count}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    <span>{ASSIGNMENT_CATEGORIES[item.category]?.short || item.category}</span>
                    <span className={`inline-flex items-center gap-1 ${status === 'overdue' ? 'text-rose-300' : ''}`}>
                      <CalendarClock className="h-3 w-3" /> {formatDate(item.deadline)} · {formatTime(item.deadline)}
                    </span>
                    <Badge color={dueTone(item)}>{relativeTime(item.deadline)}</Badge>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <Badge color={PRIORITIES[item.priority]?.color || 'slate'}>{PRIORITIES[item.priority]?.label || item.priority}</Badge>
                  <Badge color={ASSIGNMENT_STATUSES[status]?.color || 'slate'}>{ASSIGNMENT_STATUSES[status]?.label || status}</Badge>
                  <button type="button" onClick={() => setModal({ assignment: item })} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white" title="Edit assignment">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => remove(item)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200" title="Delete assignment">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {modal ? (
        <AssignmentFormModal
          key={modal.assignment?.id ?? 'new'}
          assignment={modal.assignment}
          subjects={subjects}
          onClose={() => setModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {detailId ? (
        <AssignmentDetailModal
          assignmentId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
          onEdit={(item) => {
            setDetailId(null);
            setModal({ assignment: item });
          }}
        />
      ) : null}
    </div>
  );
}