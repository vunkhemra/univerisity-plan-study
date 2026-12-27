import { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  Search,
  Link2,
  UserPlus,
  Mail,
  Shield,
  ListTodo,
  ExternalLink,
  CalendarClock,
  User as UserIcon,
} from 'lucide-react';
import { groupsApi, subjectsApi } from '../services/resources.js';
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
import { GROUP_STATUSES } from '../utils/constants.js';
import { formatDate, formatTime, relativeTime, toDateTimeInput, fromDateTimeInput } from '../utils/date.js';

function GroupFormModal({ onClose, group, subjects, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: group?.name || '',
    project_title: group?.project_title || '',
    subject_id: group?.subject_id ? String(group.subject_id) : '',
    description: group?.description || '',
    deadline: group?.deadline ? toDateTimeInput(group.deadline) : '',
    shared_link: group?.shared_link || '',
    progress: group?.progress ?? 0,
    status: group?.status || 'in_progress',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.name.trim()) local.name = 'តម្រូវឱ្យបញ្ចូលឈ្មោះក្រុម។';
    if (form.shared_link && !/^https?:\/\//i.test(form.shared_link.trim())) {
      local.shared_link = 'តំណត្រូវតែចាប់ផ្តើមដោយ http:// ឬ https://';
    }
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        project_title: form.project_title.trim() || null,
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        description: form.description.trim() || null,
        deadline: form.deadline ? fromDateTimeInput(form.deadline) : null,
        shared_link: form.shared_link.trim() || null,
        progress: Number(form.progress) || 0,
        status: form.status,
      };
      if (group) await groupsApi.update(group.id, payload);
      else await groupsApi.create(payload);
      toast.success(group ? 'បានកែប្រែក្រុម។' : 'បានបង្កើតក្រុម។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកក្រុមបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={group ? `កែសម្រួល ${group.name}` : 'ក្រុមថ្មី'}
      subtitle="កិច្ចការក្រុម សមាជិក ទំនួលខុសត្រូវ និងតំណចែករំលែក។"
      icon={Users}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="group-form" loading={busy}>{group ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតក្រុម'}</Button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ឈ្មោះក្រុម" htmlFor="grp-name" error={errors.name} required>
          <Input id="grp-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="ឧ. Team Nebula" />
        </Field>
        <Field label="ចំណងជើងគម្រោង" htmlFor="grp-title" error={errors.project_title}>
          <Input id="grp-title" value={form.project_title} onChange={(e) => setForm({ ...form, project_title: e.target.value })} placeholder="ឧ. វេទិកាព្រឹត្តិការណ៍សាកលវិទ្យាល័យ" />
        </Field>
        <Field label="មុខវិជ្ជា" htmlFor="grp-subject" error={errors.subject_id}>
          <Select id="grp-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">គ្មានមុខវិជ្ជា</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="កាលបរិច្ឆេទកំណត់" htmlFor="grp-deadline" error={errors.deadline}>
          <Input id="grp-deadline" type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        </Field>
        <Field label="តំណចែករំលែក" htmlFor="grp-link" error={errors.shared_link} hint="GitHub, Google Docs, Drive — តំណ http(s) ណាមួយ។">
          <Input id="grp-link" value={form.shared_link} onChange={(e) => setForm({ ...form, shared_link: e.target.value })} error={errors.shared_link} placeholder="https://…" />
        </Field>
        <Field label="ស្ថានភាព" htmlFor="grp-status" error={errors.status}>
          <Select id="grp-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(GROUP_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
        </Field>
        <Field label={`វឌ្ឍនភាព — ${form.progress}%`} htmlFor="grp-progress" error={errors.progress} className="sm:col-span-2">
          <input
            id="grp-progress"
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </Field>
        <Field label="ការពិពណ៌នា" htmlFor="grp-desc" error={errors.description} className="sm:col-span-2">
          <Textarea id="grp-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function MemberFormModal({ onClose, groupId, member, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: member?.name || '',
    email: member?.email || '',
    role: member?.role || '',
    responsibility: member?.responsibility || '',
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
        role: form.role.trim() || null,
        responsibility: form.responsibility.trim() || null,
      };
      if (member) await groupsApi.updateMember(groupId, member.id, payload);
      else await groupsApi.addMember(groupId, payload);
      toast.success(member ? 'បានកែប្រែសមាជិក។' : 'បានបន្ថែមសមាជិក។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកសមាជិកបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={member ? `កែសម្រួល ${member.name}` : 'បន្ថែមសមាជិកក្រុម'}
      subtitle="សមាជិក តួនាទី និងទំនួលខុសត្រូវត្រូវបានរក្សាទុកជាមួយក្រុម។"
      icon={UserPlus}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="member-form" loading={busy}>{member ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមសមាជិក'}</Button>
        </>
      }
    >
      <form id="member-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ឈ្មោះ" htmlFor="mem-name" error={errors.name} required>
          <Input id="mem-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
        </Field>
        <Field label="អ៊ីមែល" htmlFor="mem-email" error={errors.email}>
          <Input id="mem-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        </Field>
        <Field label="តួនាទី" htmlFor="mem-role" error={errors.role} hint="ឧ. ប្រធានក្រុម, អ្នកអភិវឌ្ឍន៍, អ្នករចនា">
          <Input id="mem-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
        </Field>
        <Field label="ទំនួលខុសត្រូវ" htmlFor="mem-resp" error={errors.responsibility}>
          <Input id="mem-resp" value={form.responsibility} onChange={(e) => setForm({ ...form, responsibility: e.target.value })} placeholder="តើពួកគេទទួលខុសត្រូវលើអ្វី?" />
        </Field>
      </form>
    </Modal>
  );
}

function GroupDetailModal({ groupId, onClose, onChanged }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => groupsApi.get(groupId), [groupId, version]);
  const [memberTarget, setMemberTarget] = useState(null); // { member: null|member }

  const group = detail.data;
  const members = group?.members || [];

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const removeMember = async (member) => {
    if (!window.confirm(`ដក ${member.name} ចេញពីក្រុមមែនទេ?`)) return;
    try {
      await groupsApi.removeMember(groupId, member.id);
      toast.success('បានដកសមាជិកចេញ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចដកសមាជិកចេញបានទេ។');
    }
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={group ? group.name : 'ព័ត៌មានលម្អិតក្រុម'}
        subtitle={group?.project_title || 'កិច្ចការក្រុម'}
        icon={Users}
        size="lg"
      >
        {detail.loading && !group ? (
          <LoadingState label="កំពុងផ្ទុកក្រុម…" />
        ) : detail.error ? (
          <ErrorState error={detail.error} onRetry={detail.reload} />
        ) : group ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge map={GROUP_STATUSES} value={group.status} />
              {group.subject_code ? (
                <Badge color="violet">{group.subject_code} · {group.subject_name}</Badge>
              ) : null}
              {group.deadline ? (
                <Badge color="slate">
                  <CalendarClock className="h-3 w-3" /> {formatDate(group.deadline)} · {formatTime(group.deadline)} ({relativeTime(group.deadline)})
                </Badge>
              ) : null}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">វឌ្ឍនភាពក្រុម</span>
                <span className="font-semibold text-white">{group.progress}%</span>
              </div>
              <div className="mt-1.5">
                <ProgressBar value={group.progress} color={group.status === 'completed' ? 'emerald' : 'violet'} />
              </div>
            </div>

            {group.description ? <p className="whitespace-pre-wrap text-sm text-slate-300">{group.description}</p> : null}

            {group.shared_link ? (
              <a
                href={group.shared_link}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-500/20"
              >
                <Link2 className="h-3.5 w-3.5" /> តំណចែករំលែក <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            <div>
              <CardHeader
                title="សមាជិក"
                subtitle={`${members.length} នាក់`}
                icon={Users}
                action={<Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setMemberTarget({ member: null })}>បន្ថែមសមាជិក</Button>}
              />
              {members.length === 0 ? (
                <EmptyState icon={Users} title="មិនទាន់មានសមាជិកនៅឡើយទេ" description="បន្ថែមសមាជិកក្នុងក្រុមរបស់អ្នក និងទំនួលខុសត្រូវរបស់ពួកគេ។" className="mt-3 py-6" />
              ) : (
                <ul className="mt-3 space-y-2">
                  {members.map((member) => (
                    <li key={member.id} className="flex items-start gap-3 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/25 bg-violet-500/15 text-[11px] font-semibold text-violet-200">
                        {member.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-slate-100">{member.name}</p>
                          {member.role ? (
                            <Badge color="blue"><Shield className="h-3 w-3" /> {member.role}</Badge>
                          ) : null}
                        </div>
                        {member.email ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Mail className="h-3 w-3" /> {member.email}
                          </p>
                        ) : null}
                        {member.responsibility ? (
                          <p className="mt-1 inline-flex items-start gap-1 text-xs text-slate-300">
                            <ListTodo className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" /> {member.responsibility}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button type="button" onClick={() => setMemberTarget({ member })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលសមាជិក">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removeMember(member)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="ដកសមាជិក">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-white/8 pt-4">
              <p className="mb-2 text-xs font-medium text-slate-300">ឯកសារភ្ជាប់</p>
              <AttachmentsPanel
                entityType="group"
                entityId={group.id}
                attachments={group.attachments || []}
                onChange={() => refresh()}
              />
            </div>
          </div>
        ) : null}
      </Modal>

      {memberTarget && group ? (
        <MemberFormModal
          key={memberTarget.member?.id ?? 'new'}
          groupId={group.id}
          member={memberTarget.member}
          onClose={() => setMemberTarget(null)}
          onSaved={refresh}
        />
      ) : null}
    </>
  );
}

export default function Groups() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { group }
  const [detailId, setDetailId] = useState(null);

  const subjectsState = useAsync(() => subjectsApi.list(), []);
  const subjects = subjectsState.data || [];

  const query = useMemo(
    () => ({ search: debouncedSearch || undefined, status: statusFilter || undefined }),
    [debouncedSearch, statusFilter],
  );
  const listState = useAsync(() => groupsApi.list(query), [query, version]);
  const groups = listState.data || [];

  const refresh = () => setVersion((v) => v + 1);

  const remove = async (group) => {
    if (!window.confirm(`លុបក្រុម "${group.name}" មែនទេ? សមាជិក និងឯកសារភ្ជាប់ក៏នឹងត្រូវលុបផងដែរ។`)) return;
    try {
      await groupsApi.remove(group.id);
      toast.success('បានលុបក្រុម។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបក្រុមបានទេ។');
    }
  };

  return (
    <div>
      <PageHeader
        title="កិច្ចការក្រុម"
        subtitle="តាមដានកិច្ចការក្រុម៖ បង្កើតក្រុម បន្ថែមសមាជិក កំណត់ទំនួលខុសត្រូវ កាលបរិច្ឆេទកំណត់ តំណចែករំលែក និងវឌ្ឍនភាព។"
        icon={Users}
        actions={<Button icon={Plus} onClick={() => setModal({ group: null })}>ក្រុមថ្មី</Button>}
      />

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            className="py-2 pl-8 text-sm"
            placeholder="ស្វែងរកក្រុម គម្រោង ឬការពិពណ៌នា…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Select className="w-auto py-2 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="តម្រងស្ថានភាព">
            <option value="">គ្រប់ស្ថានភាព</option>
            {Object.entries(GROUP_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>{s.label}</option>
            ))}
          </Select>
          <span className="text-xs text-slate-400">{groups.length} ក្រុម</span>
        </div>
      </Card>

      {listState.loading && !listState.data ? (
        <LoadingState label="កំពុងផ្ទុកក្រុម…" />
      ) : listState.error ? (
        <ErrorState error={listState.error} onRetry={listState.reload} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="មិនទាន់មានក្រុមនៅឡើយទេ"
          description="បង្កើតក្រុមសម្រាប់កិច្ចការក្រុមបន្ទាប់របស់អ្នក ហើយបន្ថែមសមាជិក។"
          action={<Button icon={Plus} onClick={() => setModal({ group: null })}>ក្រុមថ្មី</Button>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.id} hover className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={() => setDetailId(group.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge map={GROUP_STATUSES} value={group.status} />
                    {group.subject_code ? <Badge color="violet">{group.subject_code}</Badge> : null}
                  </div>
                  <p className="mt-2 text-base font-semibold text-white">{group.name}</p>
                  {group.project_title ? <p className="text-sm text-slate-300">{group.project_title}</p> : null}
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => setModal({ group })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលក្រុម">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => remove(group)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបក្រុម">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {group.description ? <p className="mt-2 line-clamp-2 text-xs text-slate-400">{group.description}</p> : null}

              <div className="mt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">វឌ្ឍនភាព</span>
                  <span className="font-semibold text-white">{group.progress}%</span>
                </div>
                <div className="mt-1.5">
                  <ProgressBar value={group.progress} color={group.status === 'completed' ? 'emerald' : group.subject_color || 'violet'} height="h-1.5" />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1"><UserIcon className="h-3 w-3" /> សមាជិក {group.member_count} នាក់</span>
                {group.deadline ? (
                  <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" /> {formatDate(group.deadline)} · {relativeTime(group.deadline)}</span>
                ) : null}
                {group.shared_link ? <span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" /> តំណចែករំលែក</span> : null}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                <span>ឯកសារភ្ជាប់ {group.attachment_count}</span>
                <button type="button" onClick={() => setDetailId(group.id)} className="text-violet-300 hover:text-violet-200">
                  បើកក្រុម →
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modal ? (
        <GroupFormModal
          key={modal.group?.id ?? 'new'}
          group={modal.group}
          subjects={subjects}
          onClose={() => setModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {detailId ? (
        <GroupDetailModal
          groupId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
        />
      ) : null}
    </div>
  );
}