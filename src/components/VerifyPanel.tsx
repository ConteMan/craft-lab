import { useRef, useState, type FormEvent } from 'react';
import { AppWindow, Check, Columns2, Copy, Crosshair, Download, FileDown, Image, MessageSquarePlus, Monitor, Pencil, Plus, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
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
const fieldClass = 'w-full min-w-0 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-2 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-(--cl-accent)';
const fieldLabel = 'grid min-w-0 gap-1 text-xs text-(color:--cl-text-subtle)';
const iconBtn = 'grid size-7 shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) disabled:opacity-40 aria-pressed:bg-(--cl-hover) aria-pressed:text-(color:--cl-text)';
const rowIconBtn = 'grid size-6 shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) disabled:opacity-40';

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

function DetailsForm({ title, note, noteLabel, status, onSave, onCancel }: {
  title: string; note: string; noteLabel: string; status?: VerifyStatus;
  onSave: (title: string, note: string, status?: VerifyStatus) => void; onCancel: () => void;
}) {
  const { t } = useI18n();
  const [nextStatus, setNextStatus] = useState<VerifyStatus>(status ?? 'followup');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const nextTitle = String(fields.get('title')).trim();
    if (nextTitle) onSave(nextTitle, String(fields.get('note')).trim(), status !== undefined ? nextStatus : undefined);
  }
  return <form className="grid gap-2 pt-1" onSubmit={submit}>
    <label className={fieldLabel}>{t('verify.title')}<input className={fieldClass} name="title" defaultValue={title} required autoFocus /></label>
    {status !== undefined && <div className={fieldLabel}>{t('verify.status')}
      <SelectField ariaLabel={t('verify.status')} value={nextStatus}
        options={verifyStatuses.map((item) => ({ value: item, label: t(`verify.${item}`) }))}
        onChange={(value) => setNextStatus(value as VerifyStatus)} />
    </div>}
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

  return <div className="grid gap-1.5">
    <span className="text-xs text-(color:--cl-text-subtle)">{t('verify.actual')}</span>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5">
      <SelectField ariaLabel={t('verify.actual')} value={sourceValue} options={options} disabled={uploading} onChange={(value) => {
        setEnteringUrl(value === 'url');
        setError(undefined);
        if (value !== 'url') onUpdate({ actual: value ? { kind: 'shot', file: value.slice(5) } : undefined });
      }} />
      <CanvasTooltip label={t(uploading ? 'verify.uploading' : 'verify.upload')}>
        <button type="button" className={iconBtn} aria-label={t('verify.upload')} disabled={uploading} onClick={() => input.current?.click()}>
          <Upload size={14} aria-hidden="true" />
        </button>
      </CanvasTooltip>
      <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void upload(file);
      }} />
    </div>
    {enteringUrl && <form className="flex gap-1.5" onSubmit={(event) => {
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
  const [configuring, setConfiguring] = useState(false);
  const [pendingCheck, setPendingCheck] = useState<string>();
  const [annotationError, setAnnotationError] = useState<string>();
  const [clipboard, setClipboard] = useState<'doc.copied' | 'verify.exportFailed'>();
  const [undo, setUndo] = useState<{ run: () => void }>();
  const stats = computeVerifyStats(doc);
  const viewOptions = manifest.views.map((view) => ({ value: `view:${view.id}`, label: view.label }));
  const boards = pages.flatMap((page) => page.artboards.map((board) => ({ board, page })));
  const boardOptions = boards.map(({ board, page }) => ({ value: `board:${page.id}:${board.id}`, label: `${page.name} · ${board.title ?? board.viewId}` }));
  const boundBoard = entry?.artboardId && boards.find(({ board }) => board.id === entry.artboardId && board.viewId === entry.viewId);
  const boundView = entry && manifest.views.find(({ id }) => id === entry.viewId);
  const designValue = entry?.artboardId ? (boundBoard ? `board:${boundBoard.page.id}:${boundBoard.board.id}` : 'missing') : `view:${entry?.viewId}`;
  const designLabel = boundBoard ? (boundBoard.board.title ?? boundBoard.board.viewId) : (boundView?.label ?? t('verify.designMissing'));
  const actualLabel = entry?.actual?.kind === 'shot' ? entry.actual.file : entry?.actual?.kind === 'url' ? entry.actual.url : t('verify.noSource');
  const designOptions = [...viewOptions, ...boardOptions];
  if (entry && !designOptions.some(({ value }) => value === designValue)) designOptions.unshift({ value: designValue, label: t('verify.designMissing') });
  const ready = loadState === 'ready';
  const showConfig = configuring || Boolean(entry && !entry.actual);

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
    <div className="grid gap-2 border-b border-(--cl-border) px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs">
          {verifyStatuses.map((status) => <span key={status} className="inline-flex items-center gap-1.5 text-(color:--cl-text-subtle)">
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: statusColor[status] }} />
            <span>{t(`verify.${status}`)}</span>
            <strong className="font-mono font-medium tabular-nums text-(color:--cl-text)">{stats[status]}</strong>
          </span>)}
        </div>
        <CanvasPopover align="right" tooltip={{ label: t('verify.export') }} trigger={
          <button type="button" className={iconBtn} aria-label={t('verify.export')} disabled={!ready}>
            <FileDown size={15} aria-hidden="true" />
          </button>
        }>
          {(close) => <div className="grid gap-0.5">
            {([['markdown', 'verify.copyMarkdown', Copy], ['json', 'verify.copyJson', Copy], ['download', 'verify.downloadJson', Download]] as const).map(([kind, label, Icon]) =>
              <button key={kind} type="button" data-menu-item className={`${menuItemClass} justify-start!`} onClick={() => { close(); void exportSummary(kind); }}>
                <Icon size={14} aria-hidden="true" className="shrink-0" />{t(label)}
              </button>)}
          </div>}
        </CanvasPopover>
      </div>
      {clipboard && <span role="status" className="text-xs text-(color:--cl-text-subtle)">{t(clipboard)}</span>}
      {(loadState === 'failed' || saveState === 'failed') && <div role="alert" className="flex items-center justify-between gap-2 text-xs text-(color:--cl-danger-text)">
        {t(loadState === 'failed' ? 'verify.loadFailed' : 'verify.saveFailed')}<button type="button" className="research-control" onClick={retry}>{t('verify.retry')}</button>
      </div>}
      {undo && <button type="button" className="research-control justify-self-start" onClick={() => { undo.run(); setUndo(undefined); }}>{t('verify.undo')}</button>}
    </div>

    <div className="research-reader-scroll flex-1 space-y-4 px-3 py-3">
      {ready && <>
        <div className="flex items-center gap-1.5">
          <div className="min-w-0 flex-1">
            {entry ? <SelectField ariaLabel={t('verify.entry')} value={entry.id} options={doc.entries.map((item) => ({ value: item.id, label: item.title }))} onChange={onSelect} />
              : <span className="text-sm text-(color:--cl-text-subtle)">{t('verify.empty')}</span>}
          </div>
          {entry && <CanvasTooltip label={t(comparing ? 'verify.back' : 'verify.compare')}>
            <button type="button" className={iconBtn} aria-label={t(comparing ? 'verify.back' : 'verify.compare')} aria-pressed={comparing} onClick={onCompare}>
              <Columns2 size={15} aria-hidden="true" />
            </button>
          </CanvasTooltip>}
          {entry && <CanvasTooltip label={t('verify.configureSource')}>
            <button type="button" className={iconBtn} aria-label={t('verify.configureSource')} aria-pressed={showConfig} onClick={() => setConfiguring((value) => !value)}>
              <SlidersHorizontal size={14} aria-hidden="true" />
            </button>
          </CanvasTooltip>}
          <CanvasTooltip label={t('verify.newEntry')}>
            <button type="button" className={iconBtn} aria-label={t('verify.newEntry')} disabled={!manifest.views.length} onClick={() => {
              const id = crypto.randomUUID();
              const viewId = activeBoard?.viewId ?? manifest.views[0].id;
              update((items, updatedAt) => [...items, { id, title: t('verify.newEntry'), viewId, artboardId: activeBoard?.id, checks: [], updatedAt }]);
              onSelect(id);
              setConfiguring(true);
              setEditing(id);
            }}>
              <Plus size={15} aria-hidden="true" />
            </button>
          </CanvasTooltip>
        </div>

        {entry && <section key={entry.id} className="group/entry grid gap-2.5 border-b border-(--cl-border) pb-3">
          {editing === entry.id ? <DetailsForm title={entry.title} note={entry.summary ?? ''} noteLabel={t('verify.summary')}
            onCancel={() => setEditing(undefined)} onSave={(title, summary) => { patchEntry(entry.id, { title, summary }); setEditing(undefined); }} />
            : <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 space-y-2">
                  {entry.summary && <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-(color:--cl-text-subtle)">{entry.summary}</p>}
                  {!showConfig && <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 rounded-(--cl-radius-control) bg-(--cl-hover)/75 px-2.5 py-2 text-xs">
                    <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-(color:--cl-text-muted)">
                      <AppWindow size={12} aria-hidden="true" />{t('verify.design')}
                    </dt>
                    <dd className="truncate font-medium text-(color:--cl-text)">{designLabel}</dd>
                    <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-(color:--cl-text-muted)">
                      {entry.actual?.kind === 'url' ? <Monitor size={12} aria-hidden="true" /> : <Image size={12} aria-hidden="true" />}{t('verify.actual')}
                    </dt>
                    <dd className="truncate font-mono text-[11px] font-medium text-(color:--cl-text)">{actualLabel}</dd>
                  </dl>}
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover/entry:opacity-100 group-focus-within/entry:opacity-100">
                  <CanvasTooltip label={t('verify.editEntry')}><button className={rowIconBtn} type="button" aria-label={t('verify.editEntry')} onClick={() => setEditing(entry.id)}><Pencil size={13} aria-hidden="true" /></button></CanvasTooltip>
                  <CanvasTooltip label={t('verify.removeEntry')}><button className={`${rowIconBtn} hover:text-(color:--cl-danger-text)`} type="button" aria-label={t('verify.removeEntry')} disabled={Boolean(pendingCheck)} onClick={() => {
                    const index = doc.entries.indexOf(entry);
                    update((items) => items.filter(({ id }) => id !== entry.id));
                    setUndo({ run: () => {
                      update((items) => [...items.slice(0, index), entry, ...items.slice(index)]);
                      onSelect(entry.id);
                    } });
                  }}><Trash2 size={13} aria-hidden="true" /></button></CanvasTooltip>
                </div>
              </div>}

          {showConfig && <div className="grid gap-2.5 rounded-(--cl-radius-control) bg-(--cl-hover) p-2.5">
            <div className={fieldLabel}>{t('verify.design')}
              <SelectField ariaLabel={t('verify.design')} value={designValue} options={designOptions} onChange={(value) => {
                if (value.startsWith('view:')) patchEntry(entry.id, { viewId: value.slice(5), artboardId: undefined });
                const target = boards.find(({ page, board }) => value === `board:${page.id}:${board.id}`);
                if (target) patchEntry(entry.id, { viewId: target.board.viewId, artboardId: target.board.id });
              }} />
            </div>
            <SourceFields entry={entry} shots={shots} onUpdate={(patch) => patchEntry(entry.id, patch)} onUpload={onUpload} />
          </div>}
        </section>}

        {entry && <section className="grid gap-1" aria-label={t('verify.checks')}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-(color:--cl-text-muted)">{t('verify.checks')}</h3>
            <CanvasTooltip label={t('verify.newCheck')}>
              <button type="button" className={rowIconBtn} aria-label={t('verify.newCheck')} onClick={() => setEditing(`new:${entry.id}`)}>
                <Plus size={14} aria-hidden="true" />
              </button>
            </CanvasTooltip>
          </div>
          {editing === `new:${entry.id}` && <div className="mb-2 rounded-(--cl-radius-control) bg-(--cl-hover) p-2.5">
            <DetailsForm title="" note="" status="followup" noteLabel={t('verify.note')} onCancel={() => setEditing(undefined)} onSave={(title, note, status) => {
              const id = crypto.randomUUID();
              changeEntry(entry.id, (item, updatedAt) => ({ ...item, checks: [...item.checks, { id, title, note, status: status ?? 'followup', updatedAt }] }));
              setEditing(undefined);
            }} />
          </div>}
          {entry.checks.map((check) => {
            const linked = annotations.find(({ id }) => id === check.annotationId);
            return <article key={check.id} className="group/check grid gap-1.5 rounded-(--cl-radius-control) px-2 py-2 transition-colors hover:bg-(--cl-hover)/60">
              <div className="flex items-center gap-2">
                <CanvasPopover align="left" tooltip={{ label: t('verify.status') }} trigger={
                  <button type="button" aria-label={`${check.title} · ${t(`verify.${check.status}`)}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-(--cl-radius-control) px-1.5 py-0.5 text-[11px] font-medium text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text)">
                    <span className="size-1.5 rounded-full" aria-hidden="true" style={{ background: statusColor[check.status] }} />
                    {t(`verify.${check.status}`)}
                  </button>
                }>
                  {(close) => <div className="grid gap-0.5">
                    {verifyStatuses.map((status) => <button key={status} type="button" data-menu-item className={menuItemClass}
                      aria-pressed={check.status === status}
                      onClick={() => { if (status !== check.status) patchCheck(entry.id, check.id, { status }); close(); }}>
                      <span className="inline-flex items-center gap-2">
                        <span className="size-1.5 rounded-full" aria-hidden="true" style={{ background: statusColor[status] }} />
                        {t(`verify.${status}`)}
                      </span>
                      {check.status === status && <Check size={13} aria-hidden="true" className="shrink-0" />}
                    </button>)}
                  </div>}
                </CanvasPopover>
                <h4 className="min-w-0 flex-1 truncate text-[13px] font-medium text-(color:--cl-text)">{check.title}</h4>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover/check:opacity-100 group-focus-within/check:opacity-100">
                  {linked ? <CanvasTooltip label={t('verify.locate')}>
                    <button type="button" className={rowIconBtn} aria-label={t('verify.locate')} onClick={() => onLocate(linked)}>
                      <Crosshair size={13} aria-hidden="true" />
                    </button>
                  </CanvasTooltip>
                    : import.meta.env.DEV && check.status !== 'aligned' && <CanvasTooltip label={t('verify.annotate')}>
                      <button type="button" className={rowIconBtn} aria-label={t('verify.annotate')} disabled={Boolean(pendingCheck)} onClick={() => void annotate(entry, check)}>
                        <MessageSquarePlus size={13} aria-hidden="true" />
                      </button>
                    </CanvasTooltip>}
                  <CanvasTooltip label={t('verify.editNote')}><button type="button" className={rowIconBtn} aria-label={t('verify.editNote')} onClick={() => setEditing(check.id)}><Pencil size={13} aria-hidden="true" /></button></CanvasTooltip>
                  <CanvasTooltip label={t('verify.removeCheck')}><button type="button" className={`${rowIconBtn} hover:text-(color:--cl-danger-text)`} aria-label={t('verify.removeCheck')} disabled={pendingCheck === check.id} onClick={() => {
                    const index = entry.checks.indexOf(check);
                    changeEntry(entry.id, (item) => ({ ...item, checks: item.checks.filter(({ id }) => id !== check.id) }));
                    setUndo({ run: () => changeEntry(entry.id, (item) => ({ ...item, checks: [...item.checks.slice(0, index), check, ...item.checks.slice(index)] })) });
                  }}><Trash2 size={13} aria-hidden="true" /></button></CanvasTooltip>
                </div>
              </div>
              {editing === check.id ? <DetailsForm title={check.title} note={check.note ?? ''} status={check.status} noteLabel={t('verify.note')} onCancel={() => setEditing(undefined)}
                onSave={(title, note, status) => { patchCheck(entry.id, check.id, { title, note, ...(status ? { status } : {}) }); setEditing(undefined); }} />
                : check.note && <p className="whitespace-pre-wrap break-words pl-1.5 text-xs leading-relaxed text-(color:--cl-text-subtle)">{check.note}</p>}
              {check.annotationId && !linked && <p className="pl-1.5 text-[11px] text-(color:--cl-text-muted)">{t('verify.annotationMissing')}</p>}
              {annotationError === check.id && <p role="alert" className="pl-1.5 text-[11px] text-(color:--cl-danger-text)">{t('verify.annotationFailed')}</p>}
            </article>;
          })}
        </section>}
        {import.meta.env.PROD && <p className="pt-1 text-[11px] text-(color:--cl-text-muted)">{t('verify.static')}</p>}
      </>}
    </div>
  </div>;
}
