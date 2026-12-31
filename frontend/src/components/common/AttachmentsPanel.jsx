import { useEffect, useState } from 'react';
import { Trash2, Upload, Download, Loader2, Eye } from 'lucide-react';
import { attachmentsApi } from '../../services/resources.js';
import { attachmentDownloadUrl } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../utils/date.js';
import DocumentViewerModal, { AttachmentFileIcon } from './DocumentViewerModal.jsx';

function prettySize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Reusable attachment list + uploader + inline viewer for any attachment entity
 * (assignment, transaction, project, group, note).
 */
export default function AttachmentsPanel({ entityType, entityId, attachments = [], onChange, compact = false }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState(attachments);
  const [viewerIndex, setViewerIndex] = useState(null);

  useEffect(() => setList(attachments), [attachments]);

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const created = await attachmentsApi.upload(entityType, entityId, file);
      const next = [...list, created];
      setList(next);
      onChange?.(next);
      toast.success(`បានផ្ទុកឡើង ${created.original_name}`);
    } catch (error) {
      toast.error(error.message || 'ការផ្ទុកឡើងបានបរាជ័យ។');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (attachment) => {
    if (!window.confirm(`លុប ${attachment.original_name} មែនទេ?`)) return;
    try {
      await attachmentsApi.remove(attachment.id);
      const next = list.filter((item) => item.id !== attachment.id);
      setList(next);
      setViewerIndex((current) => {
        if (current === null) return null;
        if (next.length === 0) return null;
        return Math.min(current, next.length - 1);
      });
      onChange?.(next);
      toast.success('បានលុបឯកសារភ្ជាប់។');
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបឯកសារភ្ជាប់បានទេ។');
    }
  };

  return (
    <div className={compact ? '' : 'space-y-2'}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-white/10">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {busy ? 'កំពុងផ្ទុកឡើង…' : 'ផ្ទុកឯកសារឡើង'}
          <input type="file" className="hidden" onChange={upload} disabled={busy} />
        </label>
        <span className="text-[11px] text-slate-500">PDF, រូបភាព, ឯកសារ Office, txt, zip · អតិបរមា 10 MB</span>
      </div>
      {list.length === 0 ? (
        <p className="text-xs text-slate-500">មិនទាន់មានឯកសារភ្ជាប់នៅឡើយទេ។</p>
      ) : (
        <ul className="space-y-1.5">
          {list.map((item, idx) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-white/8 bg-night-900/40 px-2.5 py-2 text-xs transition hover:border-white/15"
            >
              <AttachmentFileIcon attachment={item} />
              <button
                type="button"
                onClick={() => setViewerIndex(idx)}
                className="min-w-0 flex-1 truncate text-left text-slate-200 transition hover:text-violet-200 hover:underline"
                title={`មើល ${item.original_name}`}
              >
                {item.original_name}
              </button>
              <span className="hidden shrink-0 text-[11px] text-slate-500 sm:inline">
                {prettySize(item.size_bytes)} · {formatDate(item.created_at)}
              </span>
              <button
                type="button"
                onClick={() => setViewerIndex(idx)}
                className="rounded p-1 text-slate-300 transition hover:bg-violet-500/20 hover:text-violet-200"
                title="មើលឯកសារ"
                aria-label="មើលឯកសារ"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <a
                href={attachmentDownloadUrl(item.id)}
                className="rounded p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="ទាញយក"
                aria-label="ទាញយក"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => remove(item)}
                className="rounded p-1 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200"
                title="លុបឯកសារភ្ជាប់"
                aria-label="លុបឯកសារភ្ជាប់"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {viewerIndex !== null && list.length > 0 ? (
        <DocumentViewerModal
          attachments={list}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      ) : null}
    </div>
  );
}