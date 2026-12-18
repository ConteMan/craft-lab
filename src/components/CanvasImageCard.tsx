import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Copy, GripHorizontal, Image as ImageIcon, Layers, Scan, Trash2 } from 'lucide-react';
import { clampImageOpacity, clampImageWidth, DEFAULT_IMAGE_HEIGHT, IMAGE_HEADER_HEIGHT,
  type CanvasImageNode, type ImageBlendMode } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { isStoredCanvasImage, readStoredCanvasImage } from '../lib/canvasImageFiles';
import type { StartCanvasDrag } from './CanvasNoteCard';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

interface CanvasImageCardProps {
  node: CanvasImageNode;
  active: boolean;
  onActivate: () => void;
  onChange: (patch: Partial<CanvasImageNode>) => void;
  onMeasure: (id: string, height: number) => void;
  onDrag: StartCanvasDrag;
  onAlign?: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

const action = 'grid size-6 shrink-0 place-items-center rounded-(--cl-radius-control) hover:bg-(--cl-hover)';
const blendModes: readonly ImageBlendMode[] = ['normal', 'difference'];
const handles = [
  { id: 'width', className: 'inset-y-1 -right-1.5 w-3 cursor-ew-resize' },
  { id: 'both', className: '-bottom-2 -right-2 size-4 cursor-nwse-resize' },
] as const;

export function CanvasImageCard({ node, active, onActivate, onChange, onMeasure, onDrag, onAlign, onDuplicate, onRemove }: CanvasImageCardProps) {
  const { t } = useI18n();
  const imageRef = useRef<HTMLImageElement>(null);
  const [height, setHeight] = useState(DEFAULT_IMAGE_HEIGHT);
  const [resizing, setResizing] = useState(false);
  const [storedImage, setStoredImage] = useState<{ url: string; dataUrl: string }>();
  const opacity = node.opacity ?? 1;
  const blendMode = node.blendMode ?? 'normal';
  const overlay = opacity < 1 || blendMode === 'difference';
  const layer = overlay ? (active ? 35 : 25) : (active ? 20 : 10);
  const title = node.title || node.filename;
  const src = isStoredCanvasImage(node.url) ? storedImage?.url === node.url ? storedImage.dataUrl : undefined : node.url;

  useEffect(() => {
    if (!isStoredCanvasImage(node.url)) return;
    let active = true;
    readStoredCanvasImage(node.url).then((dataUrl) => {
      if (active && dataUrl) setStoredImage({ url: node.url, dataUrl });
    }).catch(() => {});
    return () => { active = false; };
  }, [node.url]);

  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    const measure = () => {
      if (!image.naturalWidth || !image.offsetHeight) return;
      setHeight(image.offsetHeight);
      onMeasure(node.id, image.offsetHeight);
    };
    measure();
    image.addEventListener('load', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(image);
    return () => {
      observer.disconnect();
      image.removeEventListener('load', measure);
    };
  }, [node.id, node.url, onMeasure]);

  function moveImage(event: PointerEvent<HTMLElement>) {
    if ((event.target as Element).closest('button, [data-floating-ui]')) return;
    onDrag(event, (dx, dy) => onChange({ x: node.x + dx, y: node.y + dy }));
  }

  return (
    <article data-canvas-image={node.id} data-active={active} className="group/image absolute"
      style={{ left: node.x, top: node.y, width: node.width }}
      onPointerDown={(event) => { if (event.button === 0) onActivate(); }} onFocus={onActivate}>
      <header data-canvas-image-grip onPointerDown={moveImage}
        className="relative flex touch-none cursor-grab select-none items-center gap-1 rounded-t-(--cl-radius-window) bg-(--cl-surface-solid) px-1.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) active:cursor-grabbing"
        style={{ height: IMAGE_HEADER_HEIGHT, zIndex: layer }}>
        <span title={t('canvas.moveImage')} className="shrink-0"><GripHorizontal aria-hidden="true" className="size-3.5 text-(color:--cl-text-faint)" /></span>
        <ImageIcon aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-medium" title={title}>{title}</span>
        <CanvasPopover align="right" panelClassName="w-60" tooltip={{ label: t('canvas.imageOverlay') }} trigger={
          <button type="button" aria-label={t('canvas.imageOverlay')}
            className={`${canvasPillClass} h-5 shrink-0 font-mono tabular-nums`}>
            <Layers aria-hidden="true" className="size-3" />
            {Math.round(opacity * 100)}%{blendMode === 'difference' && <span>Diff</span>}
          </button>
        }>
          {(close) => <>
            <label className="grid gap-1 px-2 py-1.5 text-(length:--cl-font-caption)">
              <span className="flex justify-between text-(color:--cl-text-subtle)">
                {t('canvas.imageOpacity')}<span className="font-mono tabular-nums">{Math.round(opacity * 100)}%</span>
              </span>
              <input type="range" min={0.1} max={1} step={0.05} value={opacity} aria-label={t('canvas.imageOpacity')}
                className="w-full accent-(--cl-accent)" onChange={(event) => onChange({ opacity: clampImageOpacity(Number(event.target.value)) })} />
            </label>
            <div role="group" aria-label={t('canvas.imageBlendMode')} className="border-t border-(--cl-border) p-1">
              <div className="px-1 pb-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{t('canvas.imageBlendMode')}</div>
              <div className="grid grid-cols-2 gap-1">
                {blendModes.map((option) => <button key={option} type="button" data-menu-item aria-pressed={blendMode === option}
                  className={`${menuItemClass} justify-center`} onClick={() => onChange({ blendMode: option })}>
                  {t(`canvas.imageBlend.${option}`)}
                </button>)}
              </div>
            </div>
            <div className="border-t border-(--cl-border) pt-1">
              {onAlign && <button type="button" data-menu-item className={menuItemClass} onClick={() => { onAlign(); close(); }}>
                <Scan aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{t('canvas.alignImage')}</span>
              </button>}
              <button type="button" data-menu-item className={menuItemClass}
                onClick={() => { onChange({ opacity: 1, blendMode: 'normal' }); close(); }}>
                {t('canvas.restoreImageOpacity')}
              </button>
            </div>
          </>}
        </CanvasPopover>
        <div className={`flex shrink-0 ${active ? '' : 'opacity-40 group-hover/image:opacity-100 group-focus-within/image:opacity-100'}`}>
          <CanvasTooltip label={t('canvas.duplicateImage')}><button type="button" className={action} aria-label={t('canvas.duplicateImage')} onClick={onDuplicate}>
            <Copy aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('canvas.removeImage')}><button type="button" className={`${action} hover:text-(color:--cl-danger-text)`} aria-label={t('canvas.removeImage')} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
        </div>
      </header>
      <div className="relative">
        <img ref={imageRef} src={src} alt={title} draggable={false} onPointerDown={moveImage}
          className={`relative block h-auto w-full touch-none cursor-grab select-none active:cursor-grabbing ${overlay
            ? (active ? 'ring-1 ring-(--cl-accent)/50' : '')
            : 'rounded-(--cl-radius-window) ring-1 ring-(--cl-border) shadow-(--cl-shadow-window)'}`}
          style={{ opacity, mixBlendMode: blendMode, zIndex: layer }} />
        {handles.map(({ id, className }) => (
          <div key={id} data-canvas-image-resize={id} title={t('canvas.resizeImage')}
            className={`absolute touch-none ${className}`} style={{ zIndex: layer + 1 }}
            onGotPointerCapture={() => setResizing(true)} onLostPointerCapture={() => setResizing(false)}
            onPointerDown={(event) => onDrag(event, (dx) => onChange({ width: clampImageWidth(node.width + dx) }))} />
        ))}
        {resizing && <span className="pointer-events-none absolute -bottom-8 right-0 rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)"
          style={{ zIndex: layer + 1 }}>{node.width} × {height}px</span>}
      </div>
    </article>
  );
}
