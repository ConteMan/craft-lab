import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEventHandler, type RefCallback, type RefObject } from 'react';
import { Check, Link2, RotateCcw, Trash2, X } from 'lucide-react';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import type { AnnotationItem, AnnotationTag } from '../types';
import { computeClampedPopoverPosition, TAG_META } from './AnnotationLayer';
import { CanvasTooltip } from './CanvasTooltip';

interface PinProps {
  zoom: number;
  position: Pick<CSSProperties, 'left' | 'top'>;
  pinRef?: RefCallback<HTMLElement>;
  onPointerDown: PointerEventHandler<HTMLElement>;
}

const pinClass = 'pointer-events-auto absolute z-40 grid size-6 touch-none cursor-grab select-none place-items-center rounded-full border-2 border-(--cl-surface-solid) text-(length:--cl-font-caption) font-semibold text-(color:--cl-inverse-text) shadow-(--cl-shadow-float) active:cursor-grabbing';

export function CanvasAnnotationDraftPin({ zoom, position, pinRef, onPointerDown }: PinProps) {
  const { t } = useI18n();
  return <CanvasTooltip label={t('canvas.moveAnnotationPin')}><span ref={pinRef} data-canvas-annotation-draft="true" data-annotation-ui="true"
    aria-label={t('canvas.moveAnnotationPin')} onPointerDown={onPointerDown} className={`${pinClass} bg-(--cl-accent-text)`}
    style={{ ...position, transform: `translate(-50%, -50%) scale(${1 / zoom})` }}>+</span></CanvasTooltip>;
}

interface CanvasAnnotationPinProps extends PinProps {
  item: AnnotationItem;
  number: number;
  nodeId?: string;
  selected: boolean;
  onSelect: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}

export function CanvasAnnotationPin({ item, number, nodeId, selected, onSelect, zoom, position, pinRef, onPointerDown }: CanvasAnnotationPinProps) {
  const resolved = item.status === 'resolved';
  return <CanvasTooltip label={item.note}><button ref={pinRef} type="button" data-annotation-ui="true"
    data-canvas-pin={nodeId ? 'image' : 'canvas'} data-annotation-id={item.id} data-pin-node-id={nodeId}
    aria-label={item.note} aria-expanded={selected} onClick={onSelect} onPointerDown={onPointerDown}
    className={`${pinClass} ${resolved ? 'bg-(--cl-success-text)' : selected ? 'bg-(--cl-accent-text)' : 'bg-(--cl-danger-text)'} ${selected ? 'ring-2 ring-(--cl-accent)' : ''}`}
    style={{ ...position, transform: `translate(-50%, -50%) scale(${1 / zoom})` }}>
    {resolved ? <Check aria-hidden="true" className="size-3" /> : number}
  </button></CanvasTooltip>;
}

type PopoverContent =
  | { kind: 'draft'; onSave: (tag: AnnotationTag, note: string) => Promise<AnnotationItem | undefined>; onSaved: (item: AnnotationItem) => void }
  | { kind: 'detail'; item: AnnotationItem; onToggleStatus: () => Promise<void>; onDelete: () => Promise<void>; onCopyLink?: (event?: ReactMouseEvent<HTMLButtonElement>) => void };

interface CanvasAnnotationPopoverProps {
  content: PopoverContent;
  label: string;
  pinRef: RefObject<HTMLElement | null>;
  viewportRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

const iconButton = 'rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)';

export function CanvasAnnotationPopover({ content, label, pinRef, viewportRef, onClose }: CanvasAnnotationPopoverProps) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const mounted = useRef(false);
  const [tag, setTag] = useState<AnnotationTag>('tweak');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const draft = content.kind === 'draft';
  const focusNote = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    closeRef.current = onClose;
    const panel = panelRef.current;
    const viewport = viewportRef.current;
    const pin = pinRef.current;
    if (!panel || !viewport || !pin) return;

    function place(panel: HTMLDivElement, viewport: HTMLDivElement, pin: HTMLElement) {
      const bounds = viewport.getBoundingClientRect();
      const point = pin.getBoundingClientRect();
      const margin = Math.min(12, bounds.width / 4, bounds.height / 4);
      panel.style.maxWidth = `${bounds.width - 2 * margin}px`;
      panel.style.maxHeight = `${bounds.height - 2 * margin}px`;
      const pinX = point.left + point.width / 2 - bounds.left;
      const pinY = point.top + point.height / 2 - bounds.top;
      const position = computeClampedPopoverPosition(
        pinX, pinY, bounds.width, bounds.height, panel.offsetWidth, panel.offsetHeight, margin,
      );
      if (position.left < point.right - bounds.left && position.left + panel.offsetWidth > point.left - bounds.left) {
        const above = point.top - bounds.top - 6;
        const below = point.bottom - bounds.top + 6;
        const spaceAbove = above - margin;
        const spaceBelow = bounds.height - below - margin;
        if (Math.max(spaceAbove, spaceBelow) > 0) {
          const placeBelow = spaceBelow >= panel.offsetHeight || spaceBelow >= spaceAbove;
          panel.style.maxHeight = `${placeBelow ? spaceBelow : spaceAbove}px`;
          position.top = placeBelow ? below : above - panel.offsetHeight;
        }
      }
      panel.style.left = `${position.left}px`;
      panel.style.top = `${position.top}px`;
    }

    const update = () => place(panel, viewport, pin);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    observer.observe(viewport);
    return () => observer.disconnect();
  });

  useLayoutEffect(() => {
    mounted.current = true;
    focusNote.current?.focus({ preventScroll: true });
    let frame = 0;

    function closeOutside(event: PointerEvent) {
      const path = event.composedPath();
      if (panelRef.current && path.includes(panelRef.current)) return;
      if (pinRef.current && path.includes(pinRef.current)) return;
      closeRef.current();
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      closeRef.current();
    }

    function checkFrameFocus() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement instanceof HTMLIFrameElement) closeRef.current();
      });
    }

    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    window.addEventListener('blur', checkFrameFocus);
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
      window.removeEventListener('blur', checkFrameFocus);
    };
  }, [pinRef]);

  async function save() {
    if (content.kind !== 'draft' || saving || !note.trim()) return;
    setSaving(true);
    setSaveFailed(false);
    const item = await content.onSave(tag, note.trim());
    if (!mounted.current) return;
    setSaving(false);
    if (item) content.onSaved(item);
    else setSaveFailed(true);
  }

  const detail = content.kind === 'detail' ? content.item : undefined;
  const detailMeta = detail ? TAG_META[detail.tag] ?? TAG_META.tweak : undefined;
  const closeButton = <CanvasTooltip label={t('app.close')}><button type="button" className={iconButton} aria-label={t('app.close')} onClick={onClose}>
    <X aria-hidden="true" className="size-3.5" />
  </button></CanvasTooltip>;

  return <div ref={panelRef} role="dialog" aria-label={label}
    data-canvas-annotation-composer={draft ? 'true' : undefined}
    data-canvas-annotation-popover={draft ? undefined : 'true'}
    data-annotation-ui="true" data-floating-ui="true"
    className={`absolute z-40 overflow-auto overscroll-contain rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-3 text-(color:--cl-text) shadow-(--cl-shadow-float) ${draft ? 'w-72' : 'w-64'}`}>
    {draft ? <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <CanvasTooltip label={label}><span className="truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{label}</span></CanvasTooltip>
        {closeButton}
      </div>
      <div className="mb-2 flex flex-wrap gap-1">
        {(Object.keys(TAG_META) as AnnotationTag[]).map((option) => {
          const meta = TAG_META[option];
          return <button key={option} type="button" aria-pressed={tag === option} onClick={() => setTag(option)}
            className={`rounded-md border px-2 py-0.5 text-(length:--cl-font-caption) font-medium transition ${tag === option
              ? `${meta.bg} ${meta.color}` : 'border-(--cl-border) text-(color:--cl-text-subtle) hover:bg-(--cl-bg)'}`}>
            {t(annotationTagKeys[option])}
          </button>;
        })}
      </div>
      <textarea ref={focusNote} rows={3} value={note} aria-label={t('canvas.annotationNote')}
        placeholder={t('canvas.annotationPlaceholder')} onChange={(event) => setNote(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void save();
          }
        }}
        className="w-full resize-none rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg) p-2 text-(length:--cl-font-body) outline-none focus:border-(--cl-accent) focus:bg-(--cl-surface-solid)" />
      {saveFailed && <p role="alert" className="mt-1 text-(length:--cl-font-caption) text-(color:--cl-danger-text)">{t('canvas.annotationSaveFailed')}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
        <button type="button" onClick={onClose} className="rounded-md px-2.5 py-1 text-(length:--cl-font-body) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)">{t('annotation.cancel')}</button>
        <button type="button" disabled={saving || !note.trim()} onClick={() => void save()}
          className="rounded-md bg-(--cl-inverse) px-3 py-1 text-(length:--cl-font-body) font-medium text-(color:--cl-inverse-text) hover:opacity-90 disabled:opacity-40">
          {t(saving ? 'annotation.saving' : 'annotation.save')}
        </button>
      </div>
    </> : detail && detailMeta && <>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className={`rounded-md border px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium ${detailMeta.bg} ${detailMeta.color}`}>
          {t(annotationTagKeys[detail.tag] ?? annotationTagKeys.tweak)}
        </span>
        <div className="flex items-center gap-1">
          {import.meta.env.DEV && <>
          <CanvasTooltip label={t(detail.status === 'resolved' ? 'annotation.reopenTitle' : 'annotation.resolveTitle')}>
          <button type="button" className={iconButton} onClick={() => void content.onToggleStatus()}
            aria-label={t(detail.status === 'resolved' ? 'annotation.reopenTitle' : 'annotation.resolveTitle')}>
            {detail.status === 'resolved' ? <RotateCcw aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
          </button></CanvasTooltip>
          <CanvasTooltip label={t('annotation.deleteTitle')}><button type="button" className={iconButton} onClick={() => void content.onDelete()}
            aria-label={t('annotation.deleteTitle')}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          </>}
          {content.kind === 'detail' && content.onCopyLink && <CanvasTooltip label={t('annotation.copyLinkTitle')}><button type="button" data-copy-annotation-link="true" className={iconButton}
            onClick={(event) => { void Promise.resolve(content.onCopyLink?.(event)).then(() => { setCopiedLink(true); window.setTimeout(() => setCopiedLink(false), 1400); }); }} aria-label={t('annotation.copyLinkTitle')}>
            {copiedLink ? <Check aria-hidden="true" className="size-3.5" /> : <Link2 aria-hidden="true" className="size-3.5" />}
          </button></CanvasTooltip>}
          {closeButton}
        </div>
      </div>
      <CanvasTooltip label={label}><div className="mb-1 truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{label}</div></CanvasTooltip>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-(length:--cl-font-body) leading-relaxed">{detail.note}</p>
      {detail.resolution && <div className="mt-2 rounded-md bg-(--cl-success)/10 p-2 [overflow-wrap:anywhere] text-(length:--cl-font-caption) text-(color:--cl-success-text)">
        <span className="font-medium">{t('annotation.resolutionPrefix')}</span>{detail.resolution}
      </div>}
    </>}
  </div>;
}
