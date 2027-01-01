import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RotateCw,
  WrapText,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { attachmentDownloadUrl } from '../../services/api.js';
import { formatDate } from '../../utils/date.js';

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);
const TEXT_EXTS = new Set(['txt', 'md', 'csv']);
const ARCHIVE_EXTS = new Set(['zip']);
const OFFICE_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']);

export function getFileExtension(filename) {
  if (!filename || typeof filename !== 'string') return '';
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

export function getAttachmentKind(attachment) {
  if (!attachment) return 'other';
  const mime = String(attachment.mime_type || '').toLowerCase();
  const ext = getFileExtension(attachment.original_name);

  if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) return 'image';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (
    mime === 'text/plain' ||
    mime === 'text/markdown' ||
    mime === 'text/x-markdown' ||
    mime === 'text/csv' ||
    mime === 'application/csv' ||
    TEXT_EXTS.has(ext)
  ) {
    return 'text';
  }
  if (mime.includes('zip') || ARCHIVE_EXTS.has(ext)) return 'archive';
  if (OFFICE_EXTS.has(ext)) return 'office';
  return 'other';
}

export function AttachmentFileIcon({ attachment, className = 'h-3.5 w-3.5 shrink-0' }) {
  const kind = getAttachmentKind(attachment);
  if (kind === 'image') return <ImageIcon className={`${className} text-sky-300`} />;
  if (kind === 'pdf') return <FileText className={`${className} text-rose-300`} />;
  if (kind === 'text') return <FileText className={`${className} text-emerald-300`} />;
  if (kind === 'archive') return <FileArchive className={`${className} text-amber-300`} />;
  if (kind === 'office') return <FileText className={`${className} text-indigo-300`} />;
  return <Paperclip className={`${className} text-violet-300`} />;
}

function prettySize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function ImagePreview({ src, name, zoom, rotation, onToggleZoom, onBackdropClick }) {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    setStatus('loading');
  }, [src]);

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-auto p-4 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBackdropClick?.();
      }}
    >
      {status === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
          <span className="text-xs">កំពុងផ្ទុករូបភាព…</span>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="glass-card flex max-w-sm flex-col items-center gap-3 p-6 text-center">
          <ImageIcon className="h-10 w-10 text-slate-500" />
          <p className="text-sm text-slate-300">មិនអាចបង្ហាញរូបភាពនេះបានទេ។</p>
          <p className="text-xs text-slate-500">សូមសាកល្បងទាញយកឯកសារជំនួសវិញ។</p>
        </div>
      ) : (
        <img
          src={src}
          alt={name}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          onDoubleClick={onToggleZoom}
          draggable={false}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
          }}
          className={`max-h-full max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-150 select-none ${
            zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
          } ${status === 'loading' ? 'opacity-0' : 'opacity-100'}`}
        />
      )}
    </div>
  );
}

function PdfPreview({ src, downloadUrl, name }) {
  const [state, setState] = useState({ status: 'loading', blobUrl: null, isMissing: false, error: null });

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = null;
    setState({ status: 'loading', blobUrl: null, isMissing: false, error: null });

    fetch(src, { credentials: 'include', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          let message = `HTTP ${res.status}`;
          try {
            const payload = await res.json();
            if (payload && typeof payload.message === 'string' && payload.message.trim()) {
              message = payload.message.trim();
            }
          } catch {
            // Keep HTTP status fallback when the error body isn't JSON.
          }
          const err = new Error(message);
          err.status = res.status;
          throw err;
        }
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!contentType.includes('application/pdf')) {
          throw new Error('ឯកសារដែលទទួលបានមិនមែនជាទម្រង់ PDF ត្រឹមត្រូវទេ។');
        }
        const blob = await res.blob();
        const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(pdfBlob);
        if (!controller.signal.aborted) {
          setState({ status: 'loaded', blobUrl: objectUrl, isMissing: false, error: null });
        } else {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState({
          status: 'error',
          blobUrl: null,
          isMissing: err.status === 404,
          error: err.message || 'បរាជ័យ',
        });
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (state.status === 'loading') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-950/60 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
        <span className="text-xs">កំពុងផ្ទុកឯកសារ PDF…</span>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-950/60 p-6">
        <div className="glass-card flex max-w-md flex-col items-center gap-3 p-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-500/10">
            <FileText className="h-7 w-7 text-rose-300" />
          </span>
          <p className="text-sm font-medium text-slate-200">
            {state.isMissing
              ? `រកមិនឃើញឯកសារ PDF «${name}» នៅលើម៉ាស៊ីនមេទេ។`
              : `មិនអាចផ្ទុកឯកសារ PDF «${name}» បានទេ។`}
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            {state.isMissing
              ? 'ឯកសារនេះប្រហែលជាត្រូវបានបង្ហោះមុនពេលប្រព័ន្ធរក្សាទុកក្នុងមូលដ្ឋានទិន្នន័យ។ សូមលុប ហើយបង្ហោះឯកសារនេះឡើងវិញ។'
              : 'សូមសាកល្បងបើកក្នុងផ្ទាំងថ្មី ឬទាញយកឯកសារជំនួសវិញ។'}
          </p>
          {state.error ? <p className="text-[11px] text-slate-500">{state.error}</p> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col bg-slate-950/60">
      <iframe
        key={state.blobUrl}
        src={state.blobUrl}
        title={name}
        className="h-full w-full flex-1 border-0 bg-white/95"
      />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-night-900/95 px-4 py-2.5 text-xs text-slate-300 sm:hidden">
        <span>ប្រសិនបើមិនឃើញ PDF ពេញលេញ សូមបើកខាងក្រៅ៖</span>
        <div className="flex items-center gap-2">
          <a
            href={src}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            បើក
          </a>
          <a
            href={downloadUrl || src}
            className="inline-flex items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/20 px-2.5 py-1.5 text-violet-100"
          >
            <Download className="h-3.5 w-3.5" />
            ទាញយក
          </a>
        </div>
      </div>
    </div>
  );
}

function TextPreview({ src, name, wrap }) {
  const [state, setState] = useState({ status: 'loading', content: '', error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', content: '', error: null });

    fetch(src, { credentials: 'include', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        setState({ status: 'loaded', content: text, error: null });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState({ status: 'error', content: '', error: err.message || 'បរាជ័យ' });
      });

    return () => controller.abort();
  }, [src]);

  if (state.status === 'loading') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
        <span className="text-xs">កំពុងផ្ទុកខ្លឹមសារឯកសារ…</span>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <div className="glass-card flex max-w-sm flex-col items-center gap-3 p-6 text-center">
          <FileText className="h-10 w-10 text-slate-500" />
          <p className="text-sm text-slate-300">មិនអាចផ្ទុកឯកសារ «{name}» បានទេ។</p>
          <p className="text-xs text-slate-500">{state.error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-auto p-4 sm:p-6">
      <div className="mx-auto max-w-5xl rounded-xl border border-white/10 bg-night-950/80 p-4 shadow-inner sm:p-6">
        <pre
          className={`font-mono text-xs leading-relaxed text-slate-200 sm:text-sm ${
            wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-x-auto'
          }`}
        >
          {state.content || '（ឯកសារទទេ）'}
        </pre>
      </div>
    </div>
  );
}

export default function DocumentViewerModal({ attachments = [], initialIndex = 0, onClose }) {
  const safeInitial = Math.min(Math.max(0, initialIndex), Math.max(0, attachments.length - 1));
  const [index, setIndex] = useState(safeInitial);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [wrapText, setWrapText] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIndex(safeInitial);
  }, [safeInitial]);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setCopied(false);
  }, [index]);

  const current = attachments[index];
  const hasMultiple = attachments.length > 1;
  const kind = useMemo(() => getAttachmentKind(current), [current]);
  const isPreviewable = kind === 'image' || kind === 'pdf' || kind === 'text';

  const inlineUrl = current ? attachmentDownloadUrl(current.id, true) : '';
  const downloadUrl = current ? attachmentDownloadUrl(current.id, false) : '';

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setIndex((i) => (i - 1 + attachments.length) % attachments.length);
  }, [hasMultiple, attachments.length]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setIndex((i) => (i + 1) % attachments.length);
  }, [hasMultiple, attachments.length]);

  const zoomIn = useCallback(() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100)), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100)), []);
  const toggleZoom = useCallback(() => setZoom((z) => (z > 1 ? 1 : 2)), []);
  const rotate = useCallback(() => setRotation((r) => (r + 90) % 360), []);

  const copyTextFile = useCallback(async () => {
    if (!inlineUrl) return;
    try {
      const res = await fetch(inlineUrl, { credentials: 'include' });
      if (!res.ok) return;
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures gracefully.
    }
  }, [inlineUrl]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Capture phase ensures Escape closes this viewer without also closing
    // an underlying Modal that listens on document bubble phase.
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
      } else if (event.key === 'ArrowLeft' && hasMultiple) {
        event.preventDefault();
        event.stopPropagation();
        goPrev();
      } else if (event.key === 'ArrowRight' && hasMultiple) {
        event.preventDefault();
        event.stopPropagation();
        goNext();
      } else if (kind === 'image' && (event.key === '+' || event.key === '=')) {
        event.preventDefault();
        zoomIn();
      } else if (kind === 'image' && event.key === '-') {
        event.preventDefault();
        zoomOut();
      } else if (kind === 'image' && event.key === '0') {
        event.preventDefault();
        setZoom(1);
        setRotation(0);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, hasMultiple, goPrev, goNext, kind, zoomIn, zoomOut]);

  if (!current) return null;

  const ext = getFileExtension(current.original_name).toUpperCase();

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950/90 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`មើលឯកសារ ${current.original_name}`}
    >
      {/* Top toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-night-900/90 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
            <AttachmentFileIcon attachment={current} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-white" title={current.original_name}>
              {current.original_name}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
              <span>{prettySize(current.size_bytes)}</span>
              {current.created_at ? (
                <>
                  <span>·</span>
                  <span>{formatDate(current.created_at)}</span>
                </>
              ) : null}
              {hasMultiple ? (
                <>
                  <span>·</span>
                  <span className="font-medium text-violet-300">
                    {index + 1} / {attachments.length}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {kind === 'image' ? (
            <div className="mr-1 hidden items-center gap-0.5 rounded-lg border border-white/10 bg-white/5 p-0.5 sm:flex">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 0.5}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                title="បង្រួម (-)"
                aria-label="បង្រួម"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setRotation(0);
                }}
                className="min-w-[3rem] rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
                title="កំណត់ទំហំដើមឡើងវិញ (0)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 4}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                title="ពង្រីក (+)"
                aria-label="ពង្រីក"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={rotate}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="បង្វិល 90°"
                aria-label="បង្វិល 90°"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {kind === 'text' ? (
            <div className="mr-1 hidden items-center gap-0.5 rounded-lg border border-white/10 bg-white/5 p-0.5 sm:flex">
              <button
                type="button"
                onClick={() => setWrapText((w) => !w)}
                className={`rounded-md p-1.5 transition ${
                  wrapText ? 'bg-violet-500/25 text-violet-200' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title="រុំបន្ទាត់"
                aria-label="រុំបន្ទាត់"
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={copyTextFile}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title={copied ? 'បានចម្លង' : 'ចម្លងអត្ថបទ'}
                aria-label="ចម្លងអត្ថបទ"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ) : null}

          {isPreviewable ? (
            <a
              href={inlineUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-white/10 hover:text-white"
              title="បើកក្នុងផ្ទាំងថ្មី"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden md:inline">បើកផ្ទាំងថ្មី</span>
            </a>
          ) : null}

          <a
            href={downloadUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/20 px-2.5 py-1.5 text-xs text-violet-100 transition hover:bg-violet-500/30"
            title="ទាញយក"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">ទាញយក</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title="បិទ (Esc)"
            aria-label="បិទ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main viewer area */}
      <div
        className="relative flex-1 overflow-hidden"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose?.();
        }}
      >
        {kind === 'image' ? (
          <ImagePreview
            src={inlineUrl}
            name={current.original_name}
            zoom={zoom}
            rotation={rotation}
            onToggleZoom={toggleZoom}
            onBackdropClick={onClose}
          />
        ) : kind === 'pdf' ? (
          <PdfPreview src={inlineUrl} downloadUrl={downloadUrl} name={current.original_name} />
        ) : kind === 'text' ? (
          <TextPreview src={inlineUrl} name={current.original_name} wrap={wrapText} />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6">
            <div className="glass-card flex max-w-md flex-col items-center gap-4 p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                <AttachmentFileIcon attachment={current} className="h-8 w-8" />
              </span>
              <div className="space-y-1">
                <p className="break-all text-base font-semibold text-white">{current.original_name}</p>
                <p className="text-xs text-slate-400">
                  {ext ? `ឯកសារ .${ext} · ` : ''}
                  {prettySize(current.size_bytes)}
                </p>
              </div>
              <p className="text-sm text-slate-300">
                ប្រភេទឯកសារនេះមិនអាចមើលផ្ទាល់នៅក្នុងកម្មវិធីរុករកបានទេ។ សូមទាញយកដើម្បីបើកមើលនៅលើឧបករណ៍របស់អ្នក។
              </p>
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/25 px-4 py-2 text-sm font-medium text-white transition hover:bg-violet-500/35"
              >
                <Download className="h-4 w-4" />
                ទាញយកឯកសារ
              </a>
            </div>
          </div>
        )}

        {/* Prev / Next arrows for multiple attachments */}
        {hasMultiple ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full border border-white/15 bg-night-900/80 p-2.5 text-slate-200 shadow-xl backdrop-blur-sm transition hover:bg-night-800 hover:text-white sm:left-5"
              title="ឯកសារមុន (←)"
              aria-label="ឯកសារមុន"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full border border-white/15 bg-night-900/80 p-2.5 text-slate-200 shadow-xl backdrop-blur-sm transition hover:bg-night-800 hover:text-white sm:right-5"
              title="ឯកសារបន្ទាប់ (→)"
              aria-label="ឯកសារបន្ទាប់"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>

      {/* Bottom mobile controls for images */}
      {kind === 'image' ? (
        <div className="flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-night-900/90 px-4 py-2 sm:hidden">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= 0.5}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-200 disabled:opacity-40"
            aria-label="បង្រួម"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setRotation(0);
            }}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= 4}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-200 disabled:opacity-40"
            aria-label="ពង្រីក"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={rotate}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-200"
            aria-label="បង្វិល 90°"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>,
    document.body
  );
}
