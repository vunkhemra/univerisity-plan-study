import { useMemo, useState } from 'react';
import {
  FolderKanban,
  Plus,
  Pencil,
  Trash2,
  Search,
  GitBranch,
  FileText,
  ExternalLink,
  CalendarClock,
  TrendingUp,
} from 'lucide-react';
import { projectsApi, subjectsApi } from '../services/resources.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge, { StatusBadge } from '../components/common/Badge.jsx';
import ProgressBar from '../components/common/ProgressBar.jsx';
import AttachmentsPanel from '../components/common/AttachmentsPanel.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { formatDate, relativeTime, toDateTimeInput, fromDateTimeInput } from '../utils/date.js';

function ProjectFormModal({ onClose, project, subjects, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: project?.title || '',
    description: project?.description || '',
    subject_id: project?.subject_id ? String(project.subject_id) : '',
    status: project?.status || 'planned',
    progress: project?.progress ?? 0,
    deadline: project?.deadline ? toDateTimeInput(project.deadline) : '',
    github_link: project?.github_link || '',
    doc_link: project?.doc_link || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'តម្រូវឱ្យបញ្ចូលចំណងជើង។';
    for (const key of ['github_link', 'doc_link']) {
      if (form[key] && !/^https?:\/\//i.test(form[key].trim())) {
        local[key] = 'តំណត្រូវតែចាប់ផ្តើមដោយ http:// ឬ https://';
      }
    }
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
        status: form.status,
        progress: Number(form.progress) || 0,
        deadline: form.deadline ? fromDateTimeInput(form.deadline) : null,
        github_link: form.github_link.trim() || null,
        doc_link: form.doc_link.trim() || null,
      };
      if (project) await projectsApi.update(project.id, payload);
      else await projectsApi.create(payload);
      toast.success(project ? 'បានកែប្រែគម្រោង។' : 'បានបង្កើតគម្រោង។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកគម្រោងបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={project ? `កែសម្រួល ${project.title}` : 'គម្រោងថ្មី'}
      subtitle="គម្រោងមុខវិជ្ជា ឬផ្ទាល់ខ្លួនជាមួយវឌ្ឍនភាព កាលបរិច្ឆេទកំណត់ និងតំណ។"
      icon={FolderKanban}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="project-form" loading={busy}>{project ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតគម្រោង'}</Button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="pr-title" error={errors.title} required className="sm:col-span-2">
          <Input id="pr-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. កម្មវិធីបង្ហាញក្បួនដោះស្រាយ" />
        </Field>
        <Field label="មុខវិជ្ជា" htmlFor="pr-subject" error={errors.subject_id}>
          <Select id="pr-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">គម្រោងផ្ទាល់ខ្លួន</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="ស្ថានភាព" htmlFor="pr-status" error={errors.status}>
          <Select id="pr-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(PROJECT_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="កាលបរិច្ឆេទកំណត់" htmlFor="pr-deadline" error={errors.deadline}>
          <Input id="pr-deadline" type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        </Field>
        <Field label={`វឌ្ឍនភាព — ${form.progress}%`} htmlFor="pr-progress" error={errors.progress}>
          <input
            id="pr-progress"
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
            className="mt-1 w-full accent-violet-500"
          />
        </Field>
        <Field label="តំណ GitHub" htmlFor="pr-github" error={errors.github_link}>
          <Input id="pr-github" value={form.github_link} onChange={(e) => setForm({ ...form, github_link: e.target.value })} error={errors.github_link} placeholder="https://github.com/…" />
        </Field>
        <Field label="តំណឯកសារ" htmlFor="pr-doc" error={errors.doc_link}>
          <Input id="pr-doc" value={form.doc_link} onChange={(e) => setForm({ ...form, doc_link: e.target.value })} error={errors.doc_link} placeholder="https://docs.google.com/…" />
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="pr-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="pr-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function ProjectDetailModal({ projectId, onClose, onChanged, onEdit }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => projectsApi.get(projectId), [projectId, version]);
  const project = detail.data;

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const setProgress = async (progress) => {
    try {
      await projectsApi.update(projectId, { progress });
      toast.success(`បានកំណត់វឌ្ឍនភាពទៅ ${progress}%។`);
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែវឌ្ឍនភាពបានទេ។');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={project ? project.title : 'គម្រោង'}
      subtitle={project?.subject_code ? `${project.subject_code} — ${project.subject_name}` : 'គម្រោងផ្ទាល់ខ្លួន'}
      icon={FolderKanban}
      size="lg"
      footer={
        project ? (
          <>
            <Button variant="ghost" onClick={onClose}>បិទ</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(project)}>កែសម្រួល</Button>
          </>
        ) : null
      }
    >
      {detail.loading && !project ? (
        <LoadingState label="កំពុងផ្ទុកគម្រោង…" />
      ) : detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : project ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge map={PROJECT_STATUSES} value={project.status} />
            {project.deadline ? (
              <Badge color="slate">
                <CalendarClock className="h-3 w-3" /> {formatDate(project.deadline)} ({relativeTime(project.deadline)})
              </Badge>
            ) : null}
          </div>

          {project.description ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{project.description}</p> : (
            <p className="text-sm text-slate-500">គ្មានការពិពណ៌នាទេ។</p>
          )}

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">វឌ្ឍនភាព</span>
              <span className="font-semibold text-white">{project.progress}%</span>
            </div>
            <div className="mt-1.5">
              <ProgressBar value={project.progress} color={project.subject_color || 'violet'} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[0, 25, 50, 75, 100].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProgress(p)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                    Number(project.progress) === p
                      ? 'border-violet-400/40 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>

          {(project.github_link || project.doc_link) ? (
            <div className="flex flex-wrap gap-2">
              {project.github_link ? (
                <a href={project.github_link} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10">
                  <GitBranch className="h-3.5 w-3.5" /> GitHub <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {project.doc_link ? (
                <a href={project.doc_link} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10">
                  <FileText className="h-3.5 w-3.5" /> ឯកសារ <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-300">ឯកសារភ្ជាប់</p>
            <AttachmentsPanel
              entityType="project"
              entityId={project.id}
              attachments={project.attachments || []}
              onChange={() => refresh()}
            />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function Projects() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { project }
  const [detailId, setDetailId] = useState(null);

  const subjectsState = useAsync(() => subjectsApi.list(), []);
  const subjects = subjectsState.data || [];

  const query = useMemo(
    () => ({ search: debouncedSearch || undefined, status: statusFilter || undefined }),
    [debouncedSearch, statusFilter],
  );
  const listState = useAsync(() => projectsApi.list(query), [query, version]);
  const projects = listState.data || [];

  const refresh = () => setVersion((v) => v + 1);

  const remove = async (project) => {
    if (!window.confirm(`លុបគម្រោង "${project.title}" មែនទេ? ឯកសារភ្ជាប់ក៏នឹងត្រូវលុបផងដែរ។`)) return;
    try {
      await projectsApi.remove(project.id);
      toast.success('បានលុបគម្រោង។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបគម្រោងបានទេ។');
    }
  };

  const speedProgress = async (project, value) => {
    try {
      await projectsApi.update(project.id, { progress: value });
      toast.success(`${project.title} → ${value}%`);
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែវឌ្ឍនភាពបានទេ។');
    }
  };

  return (
    <div>
      <PageHeader
        title="គម្រោង"
        subtitle="គម្រោងមុខវិជ្ជា និងផ្ទាល់ខ្លួនជាមួយការតាមដានវឌ្ឍនភាព កាលបរិច្ឆេទកំណត់ តំណ GitHub និងឯកសារ។"
        icon={FolderKanban}
        actions={<Button icon={Plus} onClick={() => setModal({ project: null })}>គម្រោងថ្មី</Button>}
      />

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            className="py-2 pl-8 text-sm"
            placeholder="ស្វែងរកគម្រោង…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Select className="w-auto py-2 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="តម្រងស្ថានភាព">
            <option value="">គ្រប់ស្ថានភាព</option>
            {Object.entries(PROJECT_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
          <span className="text-xs text-slate-400">{projects.length} គម្រោង</span>
        </div>
      </Card>

      {listState.loading && !listState.data ? (
        <LoadingState label="កំពុងផ្ទុកគម្រោង…" />
      ) : listState.error ? (
        <ErrorState error={listState.error} onRetry={listState.reload} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="មិនទាន់មានគម្រោងនៅឡើយទេ"
          description="បង្កើតគម្រោងដើម្បីតាមដានវឌ្ឍនភាព និងរក្សាទុកតំណនៅកន្លែងតែមួយ។"
          action={<Button icon={Plus} onClick={() => setModal({ project: null })}>គម្រោងថ្មី</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} hover className="flex flex-col p-4" style={{ borderTop: `3px solid ${project.subject_color || '#8b5cf6'}` }}>
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => setDetailId(project.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge map={PROJECT_STATUSES} value={project.status} />
                    {project.subject_code ? <Badge color="violet">{project.subject_code}</Badge> : <Badge color="slate">ផ្ទាល់ខ្លួន</Badge>}
                  </div>
                  <p className="mt-2 text-base font-semibold text-white">{project.title}</p>
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => setModal({ project })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលគម្រោង">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => remove(project)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបគម្រោង">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {project.description ? <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">{project.description}</p> : null}

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-400"><TrendingUp className="h-3 w-3" /> វឌ្ឍនភាព</span>
                  <span className="font-semibold text-white">{project.progress}%</span>
                </div>
                <div className="mt-1.5">
                  <ProgressBar value={project.progress} color={project.status === 'completed' ? 'emerald' : project.subject_color || 'violet'} height="h-1.5" />
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[25, 50, 75, 100].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => speedProgress(project, p)}
                      className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400 transition hover:bg-white/10 hover:text-white"
                      title={`កំណត់វឌ្ឍនភាពទៅ ${p}%`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                {project.deadline ? (
                  <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" /> {formatDate(project.deadline)} · {relativeTime(project.deadline)}</span>
                ) : (
                  <span className="text-slate-500">គ្មានកាលបរិច្ឆេទកំណត់</span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  {project.github_link ? <GitBranch className="h-3.5 w-3.5 text-slate-400" /> : null}
                  {project.doc_link ? <FileText className="h-3.5 w-3.5 text-slate-400" /> : null}
                  <span>ឯកសារភ្ជាប់ {project.attachment_count}</span>
                </div>
                <button type="button" onClick={() => setDetailId(project.id)} className="text-violet-300 hover:text-violet-200">
                  បើកគម្រោង →
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modal ? (
        <ProjectFormModal
          key={modal.project?.id ?? 'new'}
          project={modal.project}
          subjects={subjects}
          onClose={() => setModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {detailId ? (
        <ProjectDetailModal
          projectId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
          onEdit={(project) => {
            setDetailId(null);
            setModal({ project });
          }}
        />
      ) : null}
    </div>
  );
}