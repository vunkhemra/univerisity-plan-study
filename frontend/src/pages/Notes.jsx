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
    if (!form.title.trim()) local.title = 'Title is required.';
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
      toast.success(note ? 'Note updated.' : 'Note created.');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'Could not save the note.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={note ? 'Edit note' : 'New note'}
      subtitle="Personal notes for a subject or general study remarks, with tags and attachments."
      icon={StickyNote}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="note-form" loading={busy}>{note ? 'Save changes' : 'Create note'}</Button>
        </>
      }
    >
      <form id="note-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Title" htmlFor="nt-title" error={errors.title} required className="sm:col-span-2">
          <Input id="nt-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} placeholder="e.g. Big-O cheatsheet" />
        </Field>
        <Field label="Subject" htmlFor="nt-subject" error={errors.subject_id}>
          <Select id="nt-subject" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">General</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Tags" htmlFor="nt-tags" error={errors.tags} hint="Comma separated, e.g. exam, formulas">
          <Input id="nt-tags" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </Field>
        <Field label="Content" htmlFor="nt-content" error={errors.content} className="sm:col-span-2">
          <Textarea id="nt-content" rows={8} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Write your notes…" />
        </Field>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
            className="h-4 w-4 rounded border-white/20 bg-night-900 accent-violet-500"
          />
          Pin this note to the top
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
      toast.success(note.pinned ? 'Note unpinned.' : 'Note pinned.');
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not update the note.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={note ? note.title : 'Note'}
      subtitle={note ? `${note.subject_code ? `${note.subject_code} · ` : ''}Updated ${relativeTime(note.updated_at)}` : 'Loading…'}
      icon={StickyNote}
      size="lg"
      footer={
        note ? (
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button variant="secondary" icon={note.pinned ? PinOff : Pin} onClick={togglePin}>
              {note.pinned ? 'Unpin' : 'Pin'}
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(note)}>Edit</Button>
          </>
        ) : null
      }
    >
      {detail.loading && !note ? (
        <LoadingState label="Loading note…" />
      ) : detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : note ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {note.subject_code ? (
              <Badge color="violet"><BookOpen className="h-3 w-3" /> {note.subject_code} · {note.subject_name}</Badge>
            ) : <Badge color="slate">General</Badge>}
            {note.pinned ? <Badge color="amber"><Pin className="h-3 w-3" /> Pinned</Badge> : null}
            {(note.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => (
              <Badge key={tag} color="cyan"><Tag className="h-3 w-3" /> {tag}</Badge>
            ))}
          </div>

          {note.content ? (
            <div className="whitespace-pre-wrap rounded-xl border border-white/8 bg-night-900/40 p-4 text-sm leading-relaxed text-slate-200">
              {note.content}
            </div>
          ) : (
            <p className="text-sm text-slate-500">This note has no content yet.</p>
          )}

          <p className="text-[11px] text-slate-500">
            Created {formatDate(note.created_at)} · Updated {formatDate(note.updated_at)}
          </p>

          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-300">Attachments</p>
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
      toast.success(note.pinned ? 'Note unpinned.' : 'Note pinned.');
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not update the note.');
    }
  };

  const remove = async (note, event) => {
    event.stopPropagation();
    if (!window.confirm(`Delete note "${note.title}"? Attachments are removed too.`)) return;
    try {
      await notesApi.remove(note.id);
      toast.success('Note deleted.');
      refresh();
    } catch (error) {
      toast.error(error.message || 'Could not delete the note.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Notes"
        subtitle="Personal study notes with subject links, tags, pinning and attachments."
        icon={StickyNote}
        actions={<Button icon={Plus} onClick={() => setModal({ note: null })}>New note</Button>}
      />

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            className="py-2 pl-8 text-sm"
            placeholder="Search titles, content or tags…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Select className="w-auto py-2 text-xs" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Subject filter">
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </Select>
          <span className="text-xs text-slate-400">{notes.length} note{notes.length === 1 ? '' : 's'}</span>
        </div>
      </Card>

      {listState.loading && !listState.data ? (
        <LoadingState label="Loading notes…" />
      ) : listState.error ? (
        <ErrorState error={listState.error} onRetry={listState.reload} />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title={search || subjectFilter ? 'No notes match your search' : 'No notes yet'}
          description={search || subjectFilter ? 'Try a different search or clear the subject filter.' : 'Write your first note — formulas, summaries, reminders for a subject.'}
          action={
            search || subjectFilter ? (
              <Button size="sm" variant="secondary" onClick={() => { setSearch(''); setSubjectFilter(''); }}>
                Clear filters
              </Button>
            ) : (
              <Button icon={Plus} onClick={() => setModal({ note: null })}>New note</Button>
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
                    {note.pinned ? <Badge color="amber"><Pin className="h-3 w-3" /> Pinned</Badge> : null}
                    {note.subject_code ? <Badge color="violet">{note.subject_code}</Badge> : null}
                  </div>
                  <h3 className="mt-2 truncate text-sm font-semibold text-slate-100">{note.title}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(event) => togglePin(note, event)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-amber-200"
                    title={note.pinned ? 'Unpin note' : 'Pin note'}
                  >
                    {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); setModal({ note }); }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    title="Edit note"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(event) => remove(note, event)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                    title="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {note.content ? (
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{note.content}</p>
              ) : (
                <p className="mt-2 text-xs italic text-slate-600">No content</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1">
                {(note.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 4).map((tag) => (
                  <Badge key={tag} color="cyan"><Tag className="h-2.5 w-2.5" /> {tag}</Badge>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                <span>Updated {relativeTime(note.updated_at)}</span>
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