import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Copy, Expand, GripHorizontal, Image as ImageIcon, Layers, Scan, Trash2 } from 'lucide-react';
import { clampImageOpacity, clampImageWidth, DEFAULT_IMAGE_HEIGHT, IMAGE_HEADER_HEIGHT, resizeHandleStyle,
  type CanvasImageNode, type ImageBlendMode } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { isStoredCanvasImage, readStoredCanvasImage, resolveStudyAssetUrl } from '../lib/canvasImageFiles';
import type { StartCanvasDrag } from './CanvasNoteCard';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

interface CanvasImageCardProps {
  node: CanvasImageNode;
  zoom: number;
  active: boolean;
  annotating: boolean;
  children?: ReactNode;
  onActivate: () => void;
  onOpen?: () => void;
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
  { id: 'width', className: 'inset-y-1 cursor-ew-resize' },
  { id: 'both', className: 'cursor-nwse-resize' },
] as const;

export function CanvasImageCard({ node, zoom, active, annotating, children, onActivate, onChange, onMeasure, onDrag, onAlign, onDuplicate, onRemove, onOpen }: CanvasImageCardProps) {
  const { t, locale } = useI18n();
  const imageRef = useRef<HTMLImageElement>(null);
  const [height, setHeight] = useState(DEFAULT_IMAGE_HEIGHT);
  const [resizing, setResizing] = useState(false);
  const [storedImage, setStoredImage] = useState<{ url: string; dataUrl: string }>();
  const opacity = node.opacity ?? 1;
  const blendMode = node.blendMode ?? 'normal';
  const invZoom = zoom > 0 ? 1 / zoom : 1;
  const screenWidth = node.width * zoom;
  const compactActions = screenWidth < 200;
  const compactOverlay = screenWidth < 150 || (!compactActions && screenWidth < 240);
  const overlay = opacity < 1 || blendMode === 'difference';
  const layer = overlay ? (active ? 35 : 25) : (active ? 20 : 10);
  const title = node.title || node.filename;
  const src = isStoredCanvasImage(node.url) ? storedImage?.url === node.url ? storedImage.dataUrl : undefined : resolveStudyAssetUrl(node.url);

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
      const renderedHeight = parseFloat(getComputedStyle(image).height);
      setHeight(Math.round(renderedHeight));
      onMeasure(node.id, renderedHeight);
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
    const rect = { ...node, height: imageRef.current?.offsetHeight || height };
    onDrag(event, rect, { kind: 'move', apply: (x, y) => onChange({ x, y }) });
  }

  return (
    <article data-canvas-image={node.id} data-active={active} className="group/image absolute"
      style={{ left: node.x, top: node.y, width: node.width }}
      onPointerDown={(event) => { if (event.button === 0) onActivate(); }} onFocus={onActivate}>
      <header data-canvas-image-grip onPointerDown={moveImage}
        className="group/header absolute bottom-full left-0 flex touch-none cursor-grab select-none items-center gap-1 rounded-t-(--cl-radius-window) bg-(--cl-surface-solid) px-1.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) active:cursor-grabbing"
        style={{ width: screenWidth, height: IMAGE_HEADER_HEIGHT, zIndex: layer, transform: `scale(${invZoom})`, transformOrigin: 'bottom left' }}>
        {screenWidth >= 120 && <CanvasTooltip label={t('canvas.moveImage')}><span className="shrink-0"><GripHorizontal aria-hidden="true" className="size-3.5 text-(color:--cl-text-faint)" /></span></CanvasTooltip>}
        {screenWidth >= 240 && <ImageIcon aria-hidden="true" className="size-3.5 shrink-0" />}
        <CanvasTooltip label={title}><span className="min-w-0 flex-1 truncate font-medium">{title}</span></CanvasTooltip>
        {onOpen && <CanvasTooltip label={locale === 'en' ? 'View original evidence' : '查看原始证据'}><button type="button" className={action} aria-label={locale === 'en' ? 'View original evidence' : '查看原始证据'} onClick={onOpen}><Expand size={14} /></button></CanvasTooltip>}
        <CanvasPopover align="right" panelClassName="w-60" tooltip={{ label: t('canvas.imageOverlay') }} trigger={
          <button type="button" aria-label={t('canvas.imageOverlay')}
            className={`${canvasPillClass} h-5 shrink-0 font-mono tabular-nums ${screenWidth < 120 && !active ? 'hidden group-hover/header:inline-flex group-focus-within/header:inline-flex aria-expanded:inline-flex' : ''} ${compactOverlay ? 'px-1!' : ''}`}>
            <Layers aria-hidden="true" className="size-3 shrink-0" />
            {!compactOverlay && <>{Math.round(opacity * 100)}%{blendMode === 'difference' && <span>Diff</span>}</>}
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
            {compactActions && <div className="mt-1 border-t border-(--cl-border) pt-1">
              <button type="button" data-menu-item className={menuItemClass} onClick={() => { close(); onDuplicate(); }}>
                <Copy aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{t('canvas.duplicateImage')}</span>
              </button>
              <button type="button" data-menu-item className={menuItemClass} onClick={() => { close(); onRemove(); }}>
                <Trash2 aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{t('canvas.removeImage')}</span>
              </button>
            </div>}
          </>}
        </CanvasPopover>
        {!compactActions && <div className={`flex shrink-0 ${active ? '' : 'opacity-40 group-hover/image:opacity-100 group-focus-within/image:opacity-100'}`}>
          <CanvasTooltip label={t('canvas.duplicateImage')}><button type="button" className={action} aria-label={t('canvas.duplicateImage')} onClick={onDuplicate}>
            <Copy aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('canvas.removeImage')}><button type="button" className={`${action} hover:text-(color:--cl-danger-text)`} aria-label={t('canvas.removeImage')} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
        </div>}
      </header>
      <div className="relative">
        <img ref={imageRef} src={src} alt={title} draggable={false} data-canvas-image-content="true" onPointerDown={annotating ? undefined : moveImage} onDoubleClick={onOpen}
          className={`relative block h-auto w-full touch-none select-none ${annotating ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'} ${overlay
            ? '' : 'rounded-(--cl-radius-window) shadow-(--cl-shadow-window)'}`}
          style={{ opacity, mixBlendMode: blendMode, zIndex: layer }} />
        {(active || !overlay) && <div aria-hidden="true" className={`pointer-events-none absolute inset-0 outline ${active ? 'outline-(--cl-accent)/55' : 'outline-(--cl-border)'} ${overlay ? '' : 'rounded-(--cl-radius-window)'}`}
          style={{ zIndex: layer, outlineWidth: invZoom }} />}
        {handles.map(({ id, className }) => (
          <div key={id} data-canvas-image-resize={id} aria-label={t('canvas.resizeImage')}
            className={`absolute touch-none ${className}`} style={{ zIndex: layer + 1, ...resizeHandleStyle(id, zoom) }}
            onGotPointerCapture={() => setResizing(true)} onLostPointerCapture={() => setResizing(false)}
            onPointerDown={(event) => {
              const { naturalWidth = 0, naturalHeight = 0 } = imageRef.current ?? {};
              const aspectRatio = naturalWidth && naturalHeight ? naturalHeight / naturalWidth : undefined;
              onDrag(event, { ...node, height: aspectRatio ? node.width * aspectRatio : height }, {
                kind: 'resize', right: clampImageWidth, aspectRatio: id === 'both' ? aspectRatio : undefined,
                apply: (width) => onChange({ width }),
              });
            }} />
        ))}
        {resizing && <span className="pointer-events-none absolute top-full right-0 whitespace-nowrap rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)"
          style={{ zIndex: layer + 1, marginTop: 8 * invZoom, transform: `scale(${invZoom})`, transformOrigin: 'top right' }}>{node.width} × {height}px</span>}
        {children}
      </div>
    </article>
  );
}
