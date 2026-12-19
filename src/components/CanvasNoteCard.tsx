import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { Copy, Crosshair, GripHorizontal, Trash2 } from 'lucide-react';
import { clampNoteWidth, DEFAULT_NOTE_HEIGHT, NOTE_TONES, resizeHandleStyle, type CanvasNoteNode, type NoteTone } from '../lib/canvasLayout';
import type { Rect } from '../lib/canvasSnap';
import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';

type ClampSize = (size: number) => number;
type CanvasDrag = { kind: 'move'; apply: (x: number, y: number) => void } | {
  kind: 'resize'; right?: ClampSize; bottom?: ClampSize; aspectRatio?: number;
  apply: (width: number, height: number) => void;
};

export type StartCanvasDrag = (event: PointerEvent<HTMLElement>, rect: Rect, drag: CanvasDrag) => boolean;

export const noteToneColors: Record<NoteTone, string> = {
  neutral: 'var(--cl-text-muted)', accent: 'var(--cl-accent)', warm: 'var(--cl-warning)', mint: 'var(--cl-success)',
};

interface CanvasNoteCardProps {
  node: CanvasNoteNode;
  zoom: number;
  active: boolean;
  autoFocus: boolean;
  onActivate: () => void;
  onChange: (patch: Partial<CanvasNoteNode>) => void;
  onMeasure: (id: string, height: number) => void;
  onDrag: StartCanvasDrag;
  onAttach: () => void;
  attachDisabled: boolean;
  onDuplicate: () => void;
  onRemove: () => void;
}

export const noteActionClass = 'grid size-6 shrink-0 place-items-center rounded-(--cl-radius-control) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) disabled:opacity-40';
export const noteFieldClass = 'block w-full min-w-0 rounded-(--cl-radius-control) bg-transparent px-1.5 outline-none focus:bg-(--cl-hover) focus-visible:ring-1 focus-visible:ring-(--cl-accent) placeholder:text-(color:--cl-text-muted)';
export const noteCardClass = 'absolute rounded-(--cl-radius-window) border p-2 text-(color:--cl-text) shadow-(--cl-shadow-small)';
export const noteTitleClass = 'mt-1 px-1.5 py-0.5 text-(length:--cl-font-title) font-semibold';
export const noteBodyClass = 'mt-0.5 px-1.5 text-(length:--cl-font-body) leading-relaxed';

export function noteSurface(tone: NoteTone | undefined, color = noteToneColors[tone ?? 'neutral']) {
  return tone === 'neutral' ? 'var(--cl-surface-solid)' : `color-mix(in srgb, ${color} 8%, var(--cl-surface-solid))`;
}

export function NoteTonePicker({ tone, onChange, disabled }: { tone: NoteTone | undefined; onChange: (tone: NoteTone) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return <div className="flex shrink-0 items-center gap-0.5">
    {NOTE_TONES.map((option) => {
      const label = t(`canvas.tone.${option}`);
      return <CanvasTooltip key={option} label={label}><button type="button" className={noteActionClass} aria-label={label}
        data-note-tone={option} aria-pressed={tone === option} disabled={disabled} onClick={() => onChange(option)}>
        <span className="size-2 rounded-full" style={{ backgroundColor: noteToneColors[option],
          outline: tone === option ? `1px solid ${noteToneColors[option]}` : undefined, outlineOffset: 2 }} />
      </button></CanvasTooltip>;
    })}
  </div>;
}

export function CanvasNoteCard({ node, zoom, active, autoFocus, onActivate, onChange, onMeasure, onDrag, onAttach, attachDisabled, onDuplicate, onRemove }: CanvasNoteCardProps) {
  const { t } = useI18n();
  const cardRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const tone = node.tone ?? 'neutral';

  useLayoutEffect(() => {
    if (!autoFocus) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.select();
  }, [autoFocus]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.style.height = 'auto';
    body.style.height = `${body.scrollHeight}px`;
  }, [node.body, node.width]);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => onMeasure(node.id, card.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [node.id, onMeasure]);

  return (
    <article ref={cardRef} data-canvas-note={node.id} data-tone={tone} onPointerDown={onActivate} onFocus={onActivate}
      className={`group/note ${noteCardClass} ${active ? 'z-30' : 'z-20 border-(--cl-border-strong)'}`}
      style={{ left: node.x, top: node.y, width: node.width, minHeight: DEFAULT_NOTE_HEIGHT,
        backgroundColor: noteSurface(tone), borderColor: active ? noteToneColors[tone] : undefined }}>
      <div data-canvas-note-grip className="flex min-h-6 flex-wrap touch-none cursor-grab select-none items-center justify-between text-(color:--cl-text-subtle) active:cursor-grabbing"
        onPointerDown={(event) => {
          if ((event.target as Element).closest('button')) return;
          onDrag(event, { ...node, height: cardRef.current?.offsetHeight ?? DEFAULT_NOTE_HEIGHT },
            { kind: 'move', apply: (x, y) => onChange({ x, y }) });
        }}>
        <CanvasTooltip label={t('canvas.moveNote')}><span><GripHorizontal aria-hidden="true" className="size-4" /></span></CanvasTooltip>
        <NoteTonePicker tone={tone} onChange={(next) => { if (next !== tone) onChange({ tone: next }); }} />
        <div className={`flex items-center gap-0.5 transition-opacity ${active ? '' : 'opacity-70 group-hover/note:opacity-100 group-focus-within/note:opacity-100 pointer-coarse:opacity-100'}`}>
          <CanvasTooltip label={t('canvas.attachNote')}><button type="button" className={noteActionClass} aria-label={t('canvas.attachNote')}
            data-note-attach="true" disabled={attachDisabled} onClick={onAttach}>
            <Crosshair aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('canvas.duplicateNote')}><button type="button" className={noteActionClass} aria-label={t('canvas.duplicateNote')} onClick={onDuplicate}>
            <Copy aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('canvas.removeNote')}><button type="button" className={`${noteActionClass} hover:text-(color:--cl-danger-text)`} aria-label={t('canvas.removeNote')} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
        </div>
      </div>
      <input ref={titleRef} className={`${noteFieldClass} ${noteTitleClass}`}
        aria-label={t('canvas.noteTitle')} placeholder={t('canvas.noteTitle')} value={node.title}
        onChange={(event) => onChange({ title: event.target.value })} />
      <textarea ref={bodyRef} rows={2} className={`${noteFieldClass} ${noteBodyClass} resize-none overflow-hidden`}
        aria-label={t('canvas.noteBody')} placeholder={t('canvas.noteBody')} value={node.body}
        onChange={(event) => onChange({ body: event.target.value })} />
      <CanvasTooltip label={t('canvas.resizeNote')}><div data-canvas-note-resize className="absolute inset-y-1 touch-none cursor-ew-resize" style={resizeHandleStyle('width', zoom)}
        onPointerDown={(event) => onDrag(event, { ...node, height: cardRef.current?.offsetHeight ?? DEFAULT_NOTE_HEIGHT },
          { kind: 'resize', right: clampNoteWidth, apply: (width) => onChange({ width }) })} /></CanvasTooltip>
    </article>
  );
}
