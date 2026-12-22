import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { Copy, Crosshair, FoldVertical, Trash2 } from 'lucide-react';
import { clampNoteHeight, clampNoteWidth, DEFAULT_NOTE_HEIGHT, MIN_NOTE_HEIGHT, noteSurface, resolveNoteColor, type CanvasNoteNode } from '../lib/canvasLayout';
import type { Rect } from '../lib/canvasSnap';
import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';
import { CanvasCardMenuItem, CanvasCardResizeHandles, CanvasCardToolbar, noteActionClass, noteBodyClass, noteCardClass, noteFieldClass, noteTitleClass, type CardResizeAxis } from './CanvasCardControls';

type ClampSize = (size: number) => number;
type CanvasDrag = { kind: 'move'; apply: (x: number, y: number) => void } | {
  kind: 'resize'; right?: ClampSize; bottom?: ClampSize; aspectRatio?: number;
  apply: (width: number, height: number) => void;
};

export type StartCanvasDrag = (event: PointerEvent<HTMLElement>, rect: Rect, drag: CanvasDrag) => boolean;

interface CanvasNoteCardProps {
  node: CanvasNoteNode;
  zoom: number;
  active: boolean;
  autoFocus: boolean;
  handActive: boolean;
  onActivate: () => void;
  onChange: (patch: Partial<CanvasNoteNode>) => void;
  onMeasure: (id: string, height: number) => void;
  onDrag: StartCanvasDrag;
  onAttach: () => void;
  attachDisabled: boolean;
  onDuplicate: () => void;
  onRemove: () => void;
}

export function CanvasNoteCard({ node, zoom, active, autoFocus, handActive, onActivate, onChange, onMeasure, onDrag, onAttach, attachDisabled, onDuplicate, onRemove }: CanvasNoteCardProps) {
  const { t } = useI18n();
  const cardRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const color = resolveNoteColor(node.tone, node.color);
  const fixedHeight = node.height !== undefined;

  useLayoutEffect(() => {
    if (!autoFocus) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.select();
  }, [autoFocus]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.style.height = '';
    if (!fixedHeight) body.style.height = `${body.scrollHeight}px`;
  }, [node.body, node.width, fixedHeight]);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => onMeasure(node.id, card.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [node.id, onMeasure]);

  const dragRect = () => ({ ...node, height: node.height ?? cardRef.current?.offsetHeight ?? DEFAULT_NOTE_HEIGHT });
  const move = (event: PointerEvent<HTMLElement>) => {
    if (!handActive) onDrag(event, dragRect(), { kind: 'move', apply: (x, y) => onChange({ x, y }) });
  };
  const resize = (event: PointerEvent<HTMLElement>, axis: CardResizeAxis) => {
    const right = axis === 'height' ? undefined : clampNoteWidth;
    const bottom = axis === 'width' ? undefined : clampNoteHeight;
    onDrag(event, dragRect(), { kind: 'resize', right, bottom, apply: (width, height) =>
      onChange({ ...(right && { width }), ...(bottom && { height }) }) });
  };
  const fitHeight = () => { if (fixedHeight) onChange({ height: undefined }); };

  return (
    <article ref={cardRef} data-canvas-note={node.id} data-tone={node.color ? undefined : node.tone ?? 'neutral'}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        if (!handActive || (event.target as Element).closest('button, input, textarea')) onActivate();
        if (event.target === event.currentTarget) move(event);
      }} onFocus={onActivate}
      className={`${noteCardClass} flex flex-col ${active ? 'z-30' : 'z-20 hover:z-25'}`}
      style={{ left: node.x, top: node.y, width: node.width, height: node.height, minHeight: MIN_NOTE_HEIGHT,
        backgroundColor: noteSurface(color), borderColor: active ? color : undefined }}>
      <CanvasCardToolbar visible={active} color={color} moveLabel={t('canvas.moveNote')} onMove={move}
        onColor={({ tone, color: hex }) => onChange({ ...(tone && { tone }), color: hex })}
        primary={<CanvasTooltip label={t('canvas.attachNote')}><button type="button" className={noteActionClass} aria-label={t('canvas.attachNote')}
          data-note-attach="true" disabled={attachDisabled} onClick={onAttach}>
          <Crosshair aria-hidden="true" className="size-3.5" />
        </button></CanvasTooltip>}
        more={(close) => <>
          <CanvasCardMenuItem onClick={() => { close(); onDuplicate(); }}><Copy aria-hidden="true" className="size-3.5" />{t('canvas.duplicateNote')}</CanvasCardMenuItem>
          <CanvasCardMenuItem disabled={!fixedHeight} onClick={() => { close(); fitHeight(); }}><FoldVertical aria-hidden="true" className="size-3.5" />{t('canvas.fitNoteHeight')}</CanvasCardMenuItem>
          <CanvasCardMenuItem danger onClick={() => { close(); onRemove(); }}><Trash2 aria-hidden="true" className="size-3.5" />{t('canvas.removeNote')}</CanvasCardMenuItem>
        </>} />
      <input ref={titleRef} className={`${noteFieldClass} ${noteTitleClass} shrink-0`}
        aria-label={t('canvas.noteTitle')} placeholder={t('canvas.noteTitle')} value={node.title}
        onChange={(event) => onChange({ title: event.target.value })} />
      <textarea ref={bodyRef} rows={2} className={`${noteFieldClass} ${noteBodyClass} resize-none ${fixedHeight ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : 'overflow-hidden'}`}
        aria-label={t('canvas.noteBody')} placeholder={t('canvas.noteBody')} value={node.body}
        onChange={(event) => onChange({ body: event.target.value })} />
      <CanvasCardResizeHandles zoom={zoom} disabled={handActive} onResize={resize} onFitHeight={fitHeight} />
    </article>
  );
}
