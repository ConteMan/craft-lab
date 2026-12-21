import { useRef, useState, type FormEvent } from 'react';
import { ChevronDown, Copy, Download, FileDown, Pencil, Play, Plus, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { CanvasPage } from '../lib/canvasLayout';
import type { ShotFile } from '../lib/canvasImageFiles';
import type { useVerifyDocument } from '../lib/useVerifyDocument';
import { computeVerifyStats, formatVerifyJson, formatVerifyMarkdown, isVerifyUrl, verifyStatuses } from '../lib/verify';
import type { AnnotationItem, StudyManifest, VerifyCheckItem, VerifyEntry, VerifyStatus } from '../types';
import { CanvasPopover, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';
import { SelectField } from './SelectField';

const statusColor: Record<VerifyStatus, string> = {
  aligned: 'var(--cl-success-text)', diff: 'var(--cl-danger-text)', followup: 'var(--cl-warning-text)',
};
const fieldClass = 'w-full min-w-0 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-(--cl-accent)';
const fieldLabel = 'grid min-w-0 gap-1 text-xs text-(color:--cl-text-subtle)';

interface VerifyPanelProps {
  manifest: StudyManifest;
  pages: CanvasPage[];
  activeBoard?: { id: string; viewId: string } | null;
  shots: ShotFile[];
  annotations: AnnotationItem[];
  model: ReturnType<typeof useVerifyDocument>;
  entry?: VerifyEntry;
  comparing: boolean;
  onSelect: (id: string) => void;
  onCompare: () => void;
  onUpload: (file: File) => Promise<ShotFile | undefined>;
  onAnnotate: (entry: VerifyEntry, check: VerifyCheckItem) => Promise<void>;
  onLocate: (annotation: AnnotationItem) => void;
}

function DetailsForm({ title, note, noteLabel, onSave, onCancel }: {
  title: string; note: string; noteLabel: string; onSave: (title: string, note: string) => void; onCancel: () => void;
}) {
  const { t } = useI18n();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const nextTitle = String(fields.get('title')).trim();
    if (nextTitle) onSave(nextTitle, String(fields.get('note')).trim());
  }
  return <form className="grid gap-2" onSubmit={submit}>
    <label className={fieldLabel}>{t('verify.title')}<input className={fieldClass} name="title" defaultValue={title} required autoFocus /></label>
    <label className={fieldLabel}>{noteLabel}<textarea className={fieldClass} name="note" rows={2} defaultValue={note} /></label>
    <div className="flex justify-end gap-1.5">
      <button className="research-control" type="button" onClick={onCancel}>{t('doc.cancel')}</button>
      <button className="research-control research-primary" type="submit">{t('doc.save')}</button>
    </div>
  </form>;
}

function SourceFields({ entry, shots, onUpdate, onUpload }: {
  entry: VerifyEntry; shots: ShotFile[]; onUpdate: (patch: Partial<VerifyEntry>) => void; onUpload: VerifyPanelProps['onUpload'];
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [enteringUrl, setEnteringUrl] = useState(entry.actual?.kind === 'url');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<'verify.uploadFailed' | 'verify.urlInvalid'>();
  const actual = entry.actual;
  const sourceValue = enteringUrl ? 'url' : actual?.kind === 'shot' ? `shot:${actual.file}` : '';
  const options = [
    { value: '', label: t('verify.noSource') },
    { value: 'url', label: t('verify.url') },
    ...shots.map(({ filename }) => ({ value: `shot:${filename}`, label: filename })),
  ];
  if (actual?.kind === 'shot' && !shots.some(({ filename }) => filename === actual.file)) options.push({ value: `shot:${actual.file}`, label: actual.file });

  async function upload(file: File) {
    setUploading(true);
    setError(undefined);
    try {
      const shot = await onUpload(file);
      if (!shot) { setError('verify.uploadFailed'); return; }
      setEnteringUrl(false);
      onUpdate({ actual: { kind: 'shot', file: shot.filename } });
    } finally {
      setUploading(false);
    }
  }

  return <div className="grid gap-2">
    <span className="text-xs text-(color:--cl-text-subtle)">{t('verify.source')}</span>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <SelectField ariaLabel={t('verify.source')} value={sourceValue} options={options} disabled={uploading} onChange={(value) => {
        setEnteringUrl(value === 'url');
        setError(undefined);
        if (value !== 'url') onUpdate({ actual: value ? { kind: 'shot', file: value.slice(5) } : undefined });
      }} />
      <button type="button" className="research-control" disabled={uploading} onClick={() => input.current?.click()}><Upload size={14} aria-hidden="true" />{t(uploading ? 'verify.uploading' : 'verify.upload')}</button>
      <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void upload(file);
      }} />
    </div>
    {enteringUrl && <form className="flex gap-2" onSubmit={(event) => {
      event.preventDefault();
      const url = String(new FormData(event.currentTarget).get('url')).trim();
      if (!isVerifyUrl(url)) { setError('verify.urlInvalid'); return; }
      setError(undefined);
      onUpdate({ actual: { kind: 'url', url, label: actual?.kind === 'url' ? actual.label : undefined } });
    }}>
      <input name="url" key={actual?.kind === 'url' ? actual.url : ''} type="url" required disabled={uploading} placeholder="https://" aria-label={t('verify.url')}
        defaultValue={actual?.kind === 'url' ? actual.url : ''} className={fieldClass} />
      <button type="submit" disabled={uploading} className="research-control shrink-0">{t('doc.save')}</button>
    </form>}
    {error && <p role="alert" className="text-xs text-(color:--cl-danger-text)">{t(error)}</p>}
  </div>;
}

export function VerifyPanel({ manifest, pages, activeBoard, shots, annotations, model, entry, comparing, onSelect, onCompare, onUpload, onAnnotate, onLocate }: VerifyPanelProps) {
  const { t } = useI18n();
  const { doc, update, loadState, saveState, retry } = model;
  const [editing, setEditing] = useState<string>();
  const [pendingCheck, setPendingCheck] = useState<string>();
  const [annotationError, setAnnotationError] = useState<string>();
  const [clipboard, setClipboard] = useState<'doc.copied' | 'verify.exportFailed'>();
  const [undo, setUndo] = useState<{ run: () => void }>();
  const stats = computeVerifyStats(doc);
  const viewOptions = manifest.views.map((view) => ({ value: `view:${view.id}`, label: view.label }));
  const boards = pages.flatMap((page) => page.artboards.map((board) => ({ board, page })));
  const boardOptions = boards.map(({ board, page }) => ({ value: `board:${page.id}:${board.id}`, label: `${page.name} · ${board.title ?? board.viewId}` }));
  const boundBoard = entry?.artboardId && boards.find(({ board }) => board.id === entry.artboardId && board.viewId === entry.viewId);
  const designValue = entry?.artboardId ? (boundBoard ? `board:${boundBoard.page.id}:${boundBoard.board.id}` : 'missing') : `view:${entry?.viewId}`;
  const designOptions = [...viewOptions, ...boardOptions];
  if (entry && !designOptions.some(({ value }) => value === designValue)) designOptions.unshift({ value: designValue, label: t('verify.designMissing') });
  const ready = loadState === 'ready';

  function changeEntry(id: string, change: (entry: VerifyEntry, updatedAt: string) => VerifyEntry) {
    update((entries, updatedAt) => entries.map((item) => item.id === id ? { ...change(item, updatedAt), updatedAt } : item));
  }

  function patchEntry(id: string, patch: Partial<VerifyEntry>) {
    changeEntry(id, (item) => ({ ...item, ...patch }));
  }

  function patchCheck(entryId: string, id: string, patch: Partial<VerifyCheckItem>) {
    changeEntry(entryId, (item, updatedAt) => ({ ...item, checks: item.checks.map((check) => check.id === id ? { ...check, ...patch, updatedAt } : check) }));
  }

  async function exportSummary(kind: 'markdown' | 'json' | 'download') {
    const text = kind === 'markdown' ? formatVerifyMarkdown(manifest, doc) : `${JSON.stringify(formatVerifyJson(manifest, doc), null, 2)}\n`;
    if (kind === 'download') {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${manifest.slug}-verify.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    try { await navigator.clipboard.writeText(text); setClipboard('doc.copied'); }
    catch { setClipboard('verify.exportFailed'); }
  }

  async function annotate(item: VerifyEntry, check: VerifyCheckItem) {
    setPendingCheck(check.id);
    setAnnotationError(undefined);
    try { await onAnnotate(item, check); }
    catch { setAnnotationError(check.id); }
    finally { setPendingCheck(undefined); }
  }

  return <div data-verify-panel className="flex min-h-0 flex-1 flex-col text-(color:--cl-text)">
    <div className="grid gap-2 border-b border-(--cl-border) px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {verifyStatuses.map((status) => <span key={status} className="flex items-center gap-1 text-(color:--cl-text-subtle)">
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: statusColor[status] }} />{t(`verify.${status}`)} <strong className="font-mono font-medium tabular-nums text-(color:--cl-text)">{stats[status]}</strong>
          </span>)}
        </div>
        <CanvasPopover align="right" trigger={<button type="button" className="research-control" disabled={!ready}>
          <FileDown size={14} aria-hidden="true" />{t('verify.export')}<ChevronDown size={12} aria-hidden="true" />
        </button>}>
          {(close) => ([['markdown', 'verify.copyMarkdown', Copy], ['json', 'verify.copyJson', Copy], ['download', 'verify.downloadJson', Download]] as const).map(([kind, label, Icon]) =>
            <button key={kind} type="button" data-menu-item className={`${menuItemClass} justify-start!`} onClick={() => { close(); void exportSummary(kind); }}>
              <Icon size={14} aria-hidden="true" className="shrink-0" />{t(label)}
            </button>)}
        </CanvasPopover>
      </div>
      {clipboard && <span role="status" className="text-xs text-(color:--cl-text-subtle)">{t(clipboard)}</span>}
      {(loadState === 'failed' || saveState === 'failed') && <div role="alert" className="flex items-center justify-between gap-2 text-xs text-(color:--cl-danger-text)">
        {t(loadState === 'failed' ? 'verify.loadFailed' : 'verify.saveFailed')}<button type="button" className="research-control" onClick={retry}>{t('verify.retry')}</button>
      </div>}
      {undo && <button type="button" className="research-control justify-self-start" onClick={() => { undo.run(); setUndo(undefined); }}>{t('verify.undo')}</button>}
    </div>
    <div className="research-reader-scroll flex-1 space-y-3 px-3 py-3">
      {ready && <>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          {entry ? <SelectField ariaLabel={t('verify.entry')} value={entry.id} options={doc.entries.map((item) => ({ value: item.id, label: item.title }))} onChange={onSelect} />
            : <span className="text-sm text-(color:--cl-text-subtle)">{t('verify.empty')}</span>}
          <button type="button" className="research-control" disabled={!manifest.views.length} onClick={() => {
            const id = crypto.randomUUID();
            const viewId = activeBoard?.viewId ?? manifest.views[0].id;
            update((items, updatedAt) => [...items, { id, title: t('verify.newEntry'), viewId, artboardId: activeBoard?.id, checks: [], updatedAt }]);
            onSelect(id);
            setEditing(id);
          }}><Plus size={14} aria-hidden="true" />{t('verify.newEntry')}</button>
        </div>
        {entry && <section key={entry.id} className="grid gap-3 rounded-(--cl-radius-control) border border-(--cl-border) p-2.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className="research-control" aria-pressed={comparing} onClick={onCompare}><Play size={13} aria-hidden="true" />{t(comparing ? 'verify.back' : 'verify.compare')}</button>
            <div className="ml-auto flex gap-0.5">
              <CanvasTooltip label={t('verify.editEntry')}><button className="research-control research-icon" type="button" aria-label={t('verify.editEntry')} onClick={() => setEditing(entry.id)}><Pencil size={13} aria-hidden="true" /></button></CanvasTooltip>
              <CanvasTooltip label={t('verify.removeEntry')}><button className="research-control research-icon" type="button" aria-label={t('verify.removeEntry')} disabled={Boolean(pendingCheck)} onClick={() => {
                const index = doc.entries.indexOf(entry);
                update((items) => items.filter(({ id }) => id !== entry.id));
                setUndo({ run: () => {
                  update((items) => [...items.slice(0, index), entry, ...items.slice(index)]);
                  onSelect(entry.id);
                } });
              }}><Trash2 size={13} aria-hidden="true" /></button></CanvasTooltip>
            </div>
          </div>
          {editing === entry.id ? <DetailsForm title={entry.title} note={entry.summary ?? ''} noteLabel={t('verify.summary')}
            onCancel={() => setEditing(undefined)} onSave={(title, summary) => { patchEntry(entry.id, { title, summary }); setEditing(undefined); }} />
            : entry.summary && <p className="whitespace-pre-wrap break-words text-sm text-(color:--cl-text-subtle)">{entry.summary}</p>}
          <div className={fieldLabel}>{t('verify.designView')}
            <SelectField ariaLabel={t('verify.designView')} value={designValue} options={designOptions} onChange={(value) => {
              if (value.startsWith('view:')) patchEntry(entry.id, { viewId: value.slice(5), artboardId: undefined });
              const target = boards.find(({ page, board }) => value === `board:${page.id}:${board.id}`);
              if (target) patchEntry(entry.id, { viewId: target.board.viewId, artboardId: target.board.id });
            }} />
          </div>
          <SourceFields entry={entry} shots={shots} onUpdate={(patch) => patchEntry(entry.id, patch)} onUpload={onUpload} />
        </section>}
        {entry && <section className="grid gap-2" aria-label={t('verify.checks')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t('verify.checks')}</h3>
            <button type="button" className="research-control" onClick={() => setEditing(`new:${entry.id}`)}><Plus size={14} aria-hidden="true" />{t('verify.newCheck')}</button>
          </div>
          {editing === `new:${entry.id}` && <DetailsForm title="" note="" noteLabel={t('verify.note')} onCancel={() => setEditing(undefined)} onSave={(title, note) => {
            const id = crypto.randomUUID();
            changeEntry(entry.id, (item, updatedAt) => ({ ...item, checks: [...item.checks, { id, title, note, status: 'followup', updatedAt }] }));
            setEditing(undefined);
          }} />}
          {entry.checks.map((check) => {
            const linked = annotations.find(({ id }) => id === check.annotationId);
            return <article key={check.id} className="grid gap-2 border-t border-(--cl-border) py-2">
              <div className="flex items-start gap-1">
                <h4 className="min-w-0 flex-1 break-words py-1 text-sm font-medium">{check.title}</h4>
                <CanvasTooltip label={t('verify.editNote')}><button type="button" className="research-control research-icon" aria-label={t('verify.editNote')} onClick={() => setEditing(check.id)}><Pencil size={13} aria-hidden="true" /></button></CanvasTooltip>
                <CanvasTooltip label={t('verify.removeCheck')}><button type="button" className="research-control research-icon" aria-label={t('verify.removeCheck')} disabled={pendingCheck === check.id} onClick={() => {
                  const index = entry.checks.indexOf(check);
                  changeEntry(entry.id, (item) => ({ ...item, checks: item.checks.filter(({ id }) => id !== check.id) }));
                  setUndo({ run: () => changeEntry(entry.id, (item) => ({ ...item, checks: [...item.checks.slice(0, index), check, ...item.checks.slice(index)] })) });
                }}><Trash2 size={13} aria-hidden="true" /></button></CanvasTooltip>
              </div>
              {editing === check.id ? <DetailsForm title={check.title} note={check.note ?? ''} noteLabel={t('verify.note')} onCancel={() => setEditing(undefined)}
                onSave={(title, note) => { patchCheck(entry.id, check.id, { title, note }); setEditing(undefined); }} />
                : check.note && <p className="whitespace-pre-wrap break-words text-sm text-(color:--cl-text-subtle)">{check.note}</p>}
              <div role="group" aria-label={`${check.title} · ${t('verify.status')}`} className="flex flex-wrap gap-0.5">
                {verifyStatuses.map((status) => <button key={status} type="button" className="research-control" aria-pressed={check.status === status}
                  onClick={() => { if (status !== check.status) patchCheck(entry.id, check.id, { status }); }}>
                  <span className="size-1.5 rounded-full" aria-hidden="true" style={{ background: statusColor[status] }} />{t(`verify.${status}`)}
                </button>)}
              </div>
              {check.annotationId && !linked && <p className="text-xs text-(color:--cl-text-subtle)">{t('verify.annotationMissing')}</p>}
              {linked ? <button type="button" className="research-control justify-self-start" onClick={() => onLocate(linked)}>{t('verify.locate')}</button>
                : import.meta.env.DEV && check.status !== 'aligned' && <button type="button" className="research-control justify-self-start" disabled={Boolean(pendingCheck)}
                  onClick={() => void annotate(entry, check)}>{t('verify.annotate')}</button>}
              {annotationError === check.id && <p role="alert" className="text-xs text-(color:--cl-danger-text)">{t('verify.annotationFailed')}</p>}
            </article>;
          })}
        </section>}
        {import.meta.env.PROD && <p className="text-xs text-(color:--cl-text-subtle)">{t('verify.static')}</p>}
      </>}
    </div>
  </div>;
}
