import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { LoaderCircle, Trash2, X } from 'lucide-react';
import { useI18n, type MessageKey } from '../lib/i18n';
import type { StudyKind, StudyManifest } from '../types';
import { SelectField } from './SelectField';
import { CanvasTooltip } from './CanvasTooltip';

export type StudyNotice = 'gallery.created' | 'gallery.saved' | 'gallery.deleted';

type StudyModalProps = (
  | { mode: 'create'; manifest?: never }
  | { mode: 'edit'; manifest: StudyManifest }
) & {
  onClose: () => void;
  onComplete: (notice: StudyNotice, manifest?: StudyManifest) => void;
};

const controlClass = 'w-full min-w-0 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-3 py-2 text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-(--cl-accent) aria-invalid:border-(--cl-danger)';
const labelClass = 'grid content-start gap-1.5 font-medium';
const buttonClass = 'inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-(--cl-radius-control) px-3 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent) disabled:opacity-60';
const secondaryButtonClass = `${buttonClass} border border-(--cl-border-strong) hover:bg-(--cl-hover)`;
const apiErrors: Record<string, MessageKey> = {
  invalidSlug: 'studyModal.slugHint',
  invalidTitle: 'studyModal.titleRequired',
  invalidLiveUrl: 'studyModal.invalidLiveUrl',
  slugExists: 'studyModal.slugExists',
  studyMissing: 'studyModal.studyMissing',
  invalidRequest: 'studyModal.invalidRequest',
  invalidField: 'studyModal.invalidRequest',
};

function formValues(manifest?: StudyManifest) {
  return {
    title: manifest?.title ?? '',
    subtitle: manifest?.subtitle ?? '',
    status: manifest?.status ?? '',
    version: manifest?.version ?? '',
    liveUrl: manifest?.liveUrl ?? manifest?.views.find((view) => view.id === 'live')?.liveUrl
      ?? manifest?.views.find((view) => view.liveUrl)?.liveUrl ?? '',
    sourceRepo: manifest?.sourceRepo ?? '',
  };
}

export function StudyModal({ mode, manifest, onClose, onComplete }: StudyModalProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const returnToDelete = useRef(false);
  const headingId = useId();
  const slugHintId = useId();
  const tagsHintId = useId();
  const errorId = useId();
  const [operation, setOperation] = useState<'save' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kind, setKind] = useState<StudyKind>('study');
  const [error, setError] = useState<MessageKey | null>(null);
  const initial = formValues(manifest);
  const initialTags = manifest?.tags?.join(', ') ?? '';
  const editing = mode === 'edit';
  const titleInvalid = error === 'studyModal.titleRequired';
  const slugInvalid = error === 'studyModal.slugHint' || error === 'studyModal.slugExists';
  const liveUrlInvalid = error === 'studyModal.invalidLiveUrl';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    titleRef.current?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  useEffect(() => {
    if (confirmDelete) {
      returnToDelete.current = true;
      cancelDeleteRef.current?.focus();
    } else if (returnToDelete.current) {
      returnToDelete.current = false;
      deleteRef.current?.focus();
    }
  }, [confirmDelete]);

  const setDeleteConfirmation = (show: boolean) => {
    setError(null);
    setConfirmDelete(show);
  };

  const close = () => {
    if (!operation) onClose();
  };

  const request = async (method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>) => {
    if (operation) return;
    setError(null);
    setOperation(method === 'DELETE' ? 'delete' : 'save');
    const studyPath = `/api/studies/${encodeURIComponent(manifest?.slug ?? '')}`;
    const url = method === 'POST' ? '/api/studies' : method === 'PATCH' ? `${studyPath}/manifest` : studyPath;
    try {
      const response = await fetch(url, {
        method,
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(Object.hasOwn(apiErrors, result?.code) ? apiErrors[result.code] : 'studyModal.requestFailed');
        return;
      }
      onComplete(method === 'POST' ? 'gallery.created' : method === 'PATCH' ? 'gallery.saved' : 'gallery.deleted', result.manifest);
    } catch {
      setError('studyModal.requestFailed');
    } finally {
      setOperation(null);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (operation || confirmDelete) return;
    const data = new FormData(event.currentTarget);
    const fields: Record<string, unknown> = {};
    for (const field of Object.keys(initial) as (keyof typeof initial)[]) {
      const value = data.get(field);
      if (typeof value === 'string' && (!editing || value !== initial[field])) fields[field] = value.trim();
    }
    if (!String(data.get('title') ?? '').trim()) {
      setError('studyModal.titleRequired');
      titleRef.current?.focus();
      return;
    }
    const rawTags = String(data.get('tags') ?? '');
    if (!editing || rawTags !== initialTags) fields.tags = rawTags.split(',').map((tag) => tag.trim()).filter(Boolean);
    if (!editing) {
      const slug = String(data.get('slug') ?? '').trim();
      if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
        setError('studyModal.slugHint');
        event.currentTarget.querySelector<HTMLInputElement>('[name="slug"]')?.focus();
        return;
      }
      fields.slug = slug;
      fields.kind = data.get('kind');
    }
    if (Object.keys(fields).length === 0) {
      onClose();
      return;
    }
    void request(editing ? 'PATCH' : 'POST', fields);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-0 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-window) backdrop:bg-(--cl-canvas)/75 backdrop:backdrop-blur-[2px]"
    >
      <form onSubmit={submit} onChange={() => error && setError(null)} noValidate aria-busy={Boolean(operation)} className="px-5 py-4 sm:px-6 sm:py-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={headingId} className="text-(length:--cl-font-display) font-semibold tracking-tight">
            {t(editing ? 'studyModal.edit' : 'studyModal.create')}
          </h2>
          <CanvasTooltip label={t('studyModal.close')}><button type="button" onClick={close} disabled={Boolean(operation)} aria-label={t('studyModal.close')} className={`${buttonClass} size-9 px-0 text-(color:--cl-text-subtle) hover:bg-(--cl-hover)`}>
            <X size={16} aria-hidden="true" />
          </button></CanvasTooltip>
        </div>

        <fieldset disabled={Boolean(operation) || confirmDelete} className="grid gap-3 disabled:opacity-60 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>
            {t('studyModal.title')}
            <input ref={titleRef} name="title" defaultValue={initial.title} required aria-invalid={titleInvalid} aria-describedby={titleInvalid ? errorId : undefined} className={controlClass} />
          </label>
          {!editing && (
            <>
              <div className={labelClass}>
                <span>{t('studyModal.kind')}</span>
                <SelectField
                  name="kind"
                  value={kind}
                  onChange={setKind}
                  ariaLabel={t('studyModal.kind')}
                  options={[
                    { value: 'study', label: t('studyModal.study') },
                    { value: 'upgrade', label: t('studyModal.upgrade') },
                  ]}
                  triggerClassName={`${controlClass} flex items-center justify-between gap-2 text-left hover:bg-(--cl-hover)`}
                  panelClassName="w-48"
                />
              </div>
              <label className={labelClass}>
                {t('studyModal.slug')}
                <input name="slug" required autoCapitalize="none" spellCheck={false} aria-invalid={slugInvalid} aria-describedby={slugInvalid ? errorId : slugHintId} className={`${controlClass} font-mono`} />
                <span id={slugHintId} className="font-normal text-(color:--cl-text-subtle)">{t('studyModal.slugHint')}</span>
              </label>
            </>
          )}
          <label className={`${labelClass} sm:col-span-2`}>
            {t('studyModal.subtitle')}
            <input name="subtitle" defaultValue={initial.subtitle} className={controlClass} />
          </label>
          {editing && (
            <>
              <label className={labelClass}>
                {t('studyModal.status')}
                <input name="status" defaultValue={initial.status} className={controlClass} />
              </label>
              <label className={labelClass}>
                {t('studyModal.version')}
                <input name="version" defaultValue={initial.version} className={`${controlClass} font-mono`} />
              </label>
            </>
          )}
          <label className={`${labelClass} sm:col-span-2`}>
            {t('studyModal.liveUrl')}
            <input name="liveUrl" defaultValue={initial.liveUrl} inputMode="url" autoCapitalize="none" spellCheck={false} aria-invalid={liveUrlInvalid} aria-describedby={liveUrlInvalid ? errorId : undefined} className={`${controlClass} font-mono`} />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            {t('studyModal.sourceRepo')}
            <input name="sourceRepo" defaultValue={initial.sourceRepo} autoCapitalize="none" spellCheck={false} className={`${controlClass} font-mono`} />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            {t('studyModal.tags')}
            <input name="tags" defaultValue={initialTags} aria-describedby={tagsHintId} className={controlClass} />
            <span id={tagsHintId} className="font-normal text-(color:--cl-text-subtle)">{t('studyModal.tagsHint')}</span>
          </label>
        </fieldset>

        {error && <p role="alert" id={errorId} className="mt-3 text-(color:--cl-danger-text)">{t(error)}</p>}

        {confirmDelete && (
          <div className="mt-4 rounded-(--cl-radius-control) border border-(--cl-danger)/30 bg-(--cl-danger)/10 p-3">
            <p className="break-words text-(color:--cl-danger-text)">{t('studyModal.deletePrompt', { title: manifest?.title ?? '' })}</p>
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              <button ref={cancelDeleteRef} type="button" onClick={() => setDeleteConfirmation(false)} disabled={Boolean(operation)} className={secondaryButtonClass}>
                {t('studyModal.cancel')}
              </button>
              <button type="button" onClick={() => void request('DELETE')} disabled={Boolean(operation)} className={`${buttonClass} border border-(--cl-danger)/40 bg-(--cl-danger)/10 text-(color:--cl-danger-text) hover:bg-(--cl-danger)/20`}>
                {operation === 'delete' ? <LoaderCircle size={15} aria-hidden="true" className="motion-safe:animate-spin" /> : <Trash2 size={15} aria-hidden="true" />}
                {t(operation === 'delete' ? 'studyModal.deleting' : 'studyModal.confirmDelete')}
              </button>
            </div>
          </div>
        )}

        {!confirmDelete && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-(--cl-border) pt-3">
            {editing && (
              <button ref={deleteRef} type="button" onClick={() => setDeleteConfirmation(true)} disabled={Boolean(operation)} className={`${buttonClass} text-(color:--cl-danger-text) hover:bg-(--cl-danger)/10`}>
                <Trash2 size={15} aria-hidden="true" />
                {t('studyModal.delete')}
              </button>
            )}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={close} disabled={Boolean(operation)} className={secondaryButtonClass}>
                {t('studyModal.cancel')}
              </button>
              <button type="submit" disabled={Boolean(operation)} className={`${buttonClass} bg-(--cl-inverse) text-(color:--cl-inverse-text) hover:opacity-90`}>
                {operation === 'save' && <LoaderCircle size={15} aria-hidden="true" className="motion-safe:animate-spin" />}
                {t(operation === 'save' ? 'studyModal.saving' : editing ? 'studyModal.save' : 'studyModal.create')}
              </button>
            </div>
          </div>
        )}
      </form>
    </dialog>
  );
}
