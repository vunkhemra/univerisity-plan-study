import { useMemo, useState } from 'react';
import {
  StickyNote,
  Plus,
  Pencil,
  Trash2,
  Search,
  Pin,
  PinOff,
  Tag,
  Paperclip,
  BookOpen,
} from 'lucide-react';
import { notesApi, subjectsApi } from '../services/resources.js';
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
import { formatDate, relativeTime } from '../utils/date.js';

function NoteFormModal({ onClose, note, subjects, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    title: note?.title || '',
    subject_id: note?.subject_id ? String(note.subject_id) : '',
    content: note?.content || '',
    tags: note?.tags || '',
    pinned: Boolean(note?.pinned),
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.title.trim()) local.title = 'តម្រូវឱ្យបញ្ចូលចំណងជើង។';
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
        content: form.content,
        tags: form.tags.trim() || null,
        pinned: form.pinned,
      };
      if (note) await notesApi.update(note.id, payload);
      else await notesApi.create(payload);
      toast.success(note ? 'បានកែប្រែកំណត់ចំណាំ។' : 'បានបង្កើតកំណត់ចំណាំ។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកកំណត់ចំណាំបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={note ? 'កែសម្រួលកំណត់ចំណាំ' : 'កំណត់ចំណាំថ្មី'}
      subtitle="កំណត់ចំណាំផ្ទាល់ខ្លួនសម្រាប់មុខវិជ្ជា ឬការសិក្សាទូទៅ ជាមួយស្លាក និងឯកសារភ្ជាប់។"
      icon={StickyNote}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="note-form" loading={busy}>{note ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតកំណត់ចំណាំ'}</Button>
        </>
      }
    >
      <form id="note-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ចំណងជើង" htmlFor="nt-title" error={errors.title} required className="sm:col-span-2">
          <Input id="nt-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="ឧ. សង្ខេបរូបមន្ត Big-O" />
        </Field>
        <Field label="មុខវិជ្ជា" htmlFor="nt-subject" error={errors.subject_id}>
          <Select id="nt-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">ទូទៅ</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="ស្លាក (Tags)" htmlFor="nt-tags" error={errors.tags} hint="បំបែកដោយក្បៀស ឧ. ប្រឡង, រូបមន្ត">
          <Input id="nt-tags" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </Field>
        <Field label="ខ្លឹមសារ" htmlFor="nt-content" error={errors.content} className="sm:col-span-2">
          <Textarea id="nt-content" rows={8} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="សរសេរកំណត់ចំណាំរបស់អ្នក…" />
        </Field>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
            className="h-4 w-4 rounded border-white/20 bg-night-900 accent-violet-500"
          />
          ខ្ទាស់កំណត់ចំណាំនេះនៅខាងលើ
        </label>
      </form>
    </Modal>
  );
}

function NoteDetailModal({ noteId, onClose, onChanged, onEdit }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => notesApi.get(noteId), [noteId, version]);
  const note = detail.data;

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const togglePin = async () => {
    try {
      await notesApi.update(note.id, { pinned: !note.pinned });
      toast.success(note.pinned ? 'បានដកខ្ទាស់កំណត់ចំណាំ។' : 'បានខ្ទាស់កំណត់ចំណាំ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែកំណត់ចំណាំបានទេ។');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={note ? note.title : 'កំណត់ចំណាំ'}
      subtitle={note ? `${note.subject_code ? `${note.subject_code} · ` : ''}បានធ្វើបច្ចុប្បន្នភាព ${relativeTime(note.updated_at)}` : 'កំពុងផ្ទុក…'}
      icon={StickyNote}
      size="lg"
      footer={
        note ? (
          <>
            <Button variant="ghost" onClick={onClose}>បិទ</Button>
            <Button variant="secondary" icon={note.pinned ? PinOff : Pin} onClick={togglePin}>
              {note.pinned ? 'ដកខ្ទាស់' : 'ខ្ទាស់'}
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(note)}>កែសម្រួល</Button>
          </>
        ) : null
      }
    >
      {detail.loading && !note ? (
        <LoadingState label="កំពុងផ្ទុកកំណត់ចំណាំ…" />
      ) : detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : note ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {note.subject_code ? (
              <Badge color="violet"><BookOpen className="h-3 w-3" /> {note.subject_code} · {note.subject_name}</Badge>
            ) : <Badge color="slate">ទូទៅ</Badge>}
            {note.pinned ? <Badge color="amber"><Pin className="h-3 w-3" /> បានខ្ទាស់</Badge> : null}
            {(note.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => (
              <Badge key={tag} color="cyan"><Tag className="h-3 w-3" /> {tag}</Badge>
            ))}
          </div>

          {note.content ? (
            <div className="whitespace-pre-wrap rounded-xl border border-white/8 bg-night-900/40 p-4 text-sm leading-relaxed text-slate-200">
              {note.content}
            </div>
          ) : (
            <p className="text-sm text-slate-500">កំណត់ចំណាំនេះមិនទាន់មានខ្លឹមសារទេ។</p>
          )}

          <p className="text-[11px] text-slate-500">
            បង្កើតនៅ {formatDate(note.created_at)} · កែប្រែនៅ {formatDate(note.updated_at)}
          </p>

          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-300">ឯកសារភ្ជាប់</p>
            <AttachmentsPanel
              entityType="note"
              entityId={note.id}
              attachments={note.attachments || []}
              onChange={() => refresh()}
            />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function Notes() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 300);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { note }
  const [detailId, setDetailId] = useState(null);

  const subjectsState = useAsync(() => subjectsApi.list(), []);
  const subjects = subjectsState.data || [];

  const query = useMemo(
    () => ({ search: debouncedSearch || undefined, subject_id: subjectFilter || undefined }),
    [debouncedSearch, subjectFilter],
  );
  const listState = useAsync(() => notesApi.list(query), [query, version]);
  const notes = listState.data || [];

  const refresh = () => setVersion((v) => v + 1);

  const togglePin = async (note, event) => {
    event.stopPropagation();
    try {
      await notesApi.update(note.id, { pinned: !note.pinned });
      toast.success(note.pinned ? 'បានដកខ្ទាស់កំណត់ចំណាំ។' : 'បានខ្ទាស់កំណត់ចំណាំ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែកំណត់ចំណាំបានទេ។');
    }
  };

  const remove = async (note, event) => {
    event.stopPropagation();
    if (!window.confirm(`លុបកំណត់ចំណាំ "${note.title}" មែនទេ? ឯកសារភ្ជាប់ក៏នឹងត្រូវលុបផងដែរ។`)) return;
    try {
      await notesApi.remove(note.id);
      toast.success('បានលុបកំណត់ចំណាំ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបកំណត់ចំណាំបានទេ។');
    }
  };

  return (
    <div>
      <PageHeader
        title="កំណត់ចំណាំ"
        subtitle="កំណត់ចំណាំការសិក្សាផ្ទាល់ខ្លួនជាមួយតំណភ្ជាប់មុខវិជ្ជា ស្លាក ការខ្ទាស់ និងឯកសារភ្ជាប់។"
        icon={StickyNote}
        actions={<Button icon={Plus} onClick={() => setModal({ note: null })}>កំណត់ចំណាំថ្មី</Button>}
      />

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            className="py-2 pl-8 text-sm"
            placeholder="ស្វែងរកចំណងជើង ខ្លឹមសារ ឬស្លាក…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Select className="w-auto py-2 text-xs" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="តម្រងមុខវិជ្ជា">
            <option value="">គ្រប់មុខវិជ្ជា</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
          <span className="text-xs text-slate-400">{notes.length} កំណត់ចំណាំ</span>
        </div>
      </Card>

      {listState.loading && !listState.data ? (
        <LoadingState label="កំពុងផ្ទុកកំណត់ចំណាំ…" />
      ) : listState.error ? (
        <ErrorState error={listState.error} onRetry={listState.reload} />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title={search || subjectFilter ? 'គ្មានកំណត់ចំណាំត្រូវនឹងការស្វែងរករបស់អ្នកទេ' : 'មិនទាន់មានកំណត់ចំណាំនៅឡើយទេ'}
          description={search || subjectFilter ? 'សាកល្បងស្វែងរកផ្សេង ឬសម្អាតតម្រងមុខវិជ្ជា។' : 'សរសេរកំណត់ចំណាំដំបូងរបស់អ្នក — រូបមន្ត សង្ខេប ឬការរំលឹកសម្រាប់មុខវិជ្ជា។'}
          action={
            search || subjectFilter ? (
              <Button size="sm" variant="secondary" onClick={() => { setSearch(''); setSubjectFilter(''); }}>
                សម្អាតតម្រង
              </Button>
            ) : (
              <Button icon={Plus} onClick={() => setModal({ note: null })}>កំណត់ចំណាំថ្មី</Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {notes.map((note) => (
            <Card
              key={note.id}
              hover
              as="article"
              className={`flex cursor-pointer flex-col p-4 ${note.pinned ? 'border-amber-400/30' : ''}`}
              onClick={() => setDetailId(note.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {note.pinned ? <Badge color="amber"><Pin className="h-3 w-3" /> បានខ្ទាស់</Badge> : null}
                    {note.subject_code ? <Badge color="violet">{note.subject_code}</Badge> : null}
                  </div>
                  <h3 className="mt-2 truncate text-sm font-semibold text-slate-100">{note.title}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(event) => togglePin(note, event)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-amber-200"
                    title={note.pinned ? 'ដកខ្ទាស់កំណត់ចំណាំ' : 'ខ្ទាស់កំណត់ចំណាំ'}
                  >
                    {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); setModal({ note }); }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    title="កែសម្រួលកំណត់ចំណាំ"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(event) => remove(note, event)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                    title="លុបកំណត់ចំណាំ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {note.content ? (
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{note.content}</p>
              ) : (
                <p className="mt-2 text-xs italic text-slate-600">គ្មានខ្លឹមសារ</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1">
                {(note.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 4).map((tag) => (
                  <Badge key={tag} color="cyan"><Tag className="h-2.5 w-2.5" /> {tag}</Badge>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                <span>បានកែប្រែ {relativeTime(note.updated_at)}</span>
                <span className="inline-flex items-center gap-1">
                  {note.attachment_count > 0 ? <><Paperclip className="h-3 w-3" /> {note.attachment_count}</> : null}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modal ? (
        <NoteFormModal
          key={modal.note?.id ?? 'new'}
          note={modal.note}
          subjects={subjects}
          onClose={() => setModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {detailId ? (
        <NoteDetailModal
          noteId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
          onEdit={(note) => {
            setDetailId(null);
            setModal({ note });
          }}
        />
      ) : null}
    </div>
  );
}