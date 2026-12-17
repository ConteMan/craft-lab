import {
  useEffect, useLayoutEffect, useRef, useState,
  type ComponentProps, type ComponentType, type PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, ChevronDown, Copy, Globe, GripVertical, Maximize2, Minimize2, RefreshCw, Trash2 } from 'lucide-react';
import type { SpecimenProps, StageMode, StudyManifest } from '../types';
import {
  ARTBOARD_HEADER_HEIGHT, clampArtboardHeight, clampArtboardWidth, createDefaultLayout,
  resolveViewLiveUrl, VIEWPORT_PRESETS, type ArtboardNode, type CanvasCamera,
} from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { AnnotationLayer } from './AnnotationLayer';
import { CalloutOverlay } from './CalloutOverlay';

type AnnotationProps = Pick<ComponentProps<typeof AnnotationLayer>,
  'viewportRef' | 'annotations' | 'selectedId' | 'onSelectId' | 'onCreate' | 'onToggleStatus' | 'onDelete'>;
type CalloutProps = Pick<ComponentProps<typeof CalloutOverlay>, 'callouts' | 'activeId' | 'onHoverId' | 'onUpdateCallout'>;
type GestureKind = 'move' | 'width' | 'height' | 'both';

export interface FrameInput {
  onWheel: (event: WheelEvent, frame: HTMLIFrameElement) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onKeyUp: (event: KeyboardEvent) => void;
  onMiddlePan: (event: PointerEvent) => void;
}

interface ArtboardCardProps {
  node: ArtboardNode;
  manifest: StudyManifest;
  camera: CanvasCamera;
  Specimen: ComponentType<SpecimenProps> | null;
  specimenProps: Omit<SpecimenProps, 'view'>;
  mode: StageMode;
  active: boolean;
  canRemove: boolean;
  inputSuspended: boolean;
  showPins: boolean;
  annotation: AnnotationProps;
  callout?: CalloutProps;
  overlay?: { url: string; opacity: number; difference: boolean };
  frameInput: FrameInput;
  onActivate: () => void;
  onChange: (patch: Partial<ArtboardNode>) => void;
  onViewChange: (viewId: string) => void;
  onMeasure: (id: string, height: number) => void;
  onGestureStart: (pointerId: number) => boolean;
  onGestureEnd: (pointerId: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function getProxiedUrl(url: string, slug: string) {
  if (url.startsWith('/_local/') || url.startsWith('/_live/')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'file:') {
      return `/_local/${slug}/${parsed.pathname.split('/').pop() || 'index.html'}`;
    }
    return `/_live/${slug}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

function readFavicon(frame: HTMLIFrameElement, slug: string) {
  const doc = frame.contentDocument;
  const link = doc?.querySelector<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]');
  const href = link?.getAttribute('href');
  if (!href) return frame.getAttribute('src')?.startsWith('/_live/') ? `/_live/${slug}/favicon.ico` : null;
  if (href.startsWith('/') && !href.startsWith('//') && frame.getAttribute('src')?.startsWith('/_live/')) {
    return `/_live/${slug}${href}`;
  }
  return link?.href ?? null;
}

function readPageHeight(frame: HTMLIFrameElement | null, baseHeight: number) {
  const doc = frame?.contentDocument;
  if (!doc?.body || !doc.documentElement) return clampArtboardHeight(Math.max(baseHeight, 1400));
  let height = Math.max(baseHeight, doc.documentElement.scrollHeight, doc.body.scrollHeight);
  for (const element of Array.from(doc.body.querySelectorAll('main, section, div, aside')).slice(0, 160)) {
    if (element.clientHeight > 120 && element.scrollHeight > element.clientHeight + 24) {
      height = Math.max(height, element.getBoundingClientRect().top + element.scrollHeight + 24);
    }
  }
  return clampArtboardHeight(Math.ceil(height));
}

const controlClass = 'flex h-6 shrink-0 items-center justify-center gap-1 rounded-(--cl-radius-control) px-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)';
const optionClass = 'flex w-full items-center justify-between gap-2 rounded-(--cl-radius-control) px-2 py-1.5 text-left text-(length:--cl-font-body) hover:bg-(--cl-hover)';
const categories = ['mobile', 'tablet', 'desktop'] as const;

const resizeHandles = [
  { kind: 'width', label: 'stage.resizeWidth', className: 'inset-y-0 -right-1.5 w-3 cursor-ew-resize' },
  { kind: 'height', label: 'stage.resizeHeightTitle', className: 'inset-x-0 -bottom-1.5 h-3 cursor-ns-resize' },
  { kind: 'both', label: 'stage.resizeBoth', className: '-bottom-2 -right-2 size-4 cursor-nwse-resize' },
] as const;

export function ArtboardCard({
  node, manifest, camera, Specimen, specimenProps, mode, active, canRemove, inputSuspended,
  showPins, annotation, callout, overlay, frameInput, onActivate, onChange, onViewChange, onMeasure,
  onGestureStart, onGestureEnd, onDuplicate, onRemove,
}: ArtboardCardProps) {
  const { t } = useI18n();
  const { zoom } = camera;
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState<'views' | 'sizes' | null>(null);
  const [nonce, setNonce] = useState(0);
  const [favicon, setFavicon] = useState<{ key: string; url: string } | null>(null);
  const [pageHeight, setPageHeight] = useState<{ key: string; height: number } | null>(null);
  const [contentHeight, setContentHeight] = useState(node.height);
  const [gesture, setGesture] = useState<GestureKind | null>(null);
  const gestureStart = useRef<{ pointerId: number; kind: GestureKind; clientX: number; clientY: number; node: ArtboardNode; height: number; zoom: number; moved: boolean } | null>(null);
  const liveUrl = resolveViewLiveUrl(manifest, node.viewId);
  const url = liveUrl ? getProxiedUrl(liveUrl, manifest.slug) : undefined;
  const iframeKey = `${node.viewId}:${url}:${nonce}`;
  const autoHeight = !liveUrl && node.heightAuto;
  const displayHeight = autoHeight ? contentHeight :
    node.fullPageHeight && pageHeight?.key === iframeKey ? pageHeight.height : node.height;
  const viewLabel = manifest.views.find((view) => view.id === node.viewId)?.label ?? node.viewId;
  const title = node.title ?? viewLabel;
  const frameListeners = useRef({ onActivate, frameInput });
  const detachFrame = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    frameListeners.current = { onActivate, frameInput };
  });
  useLayoutEffect(() => () => detachFrame.current?.(), [iframeKey]);

  useLayoutEffect(() => {
    const frame = windowRef.current;
    if (!frame) return;
    const measure = () => {
      const height = frame.offsetHeight;
      setContentHeight(height);
      onMeasure(node.id, height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [node.id, onMeasure]);

  useEffect(() => {
    if (!menu) return;
    const closeOutside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [menu]);

  function handleFrameLoad(frame: HTMLIFrameElement) {
    detachFrame.current?.();
    const icon = readFavicon(frame, manifest.slug);
    setFavicon(icon ? { key: iframeKey, url: icon } : null);
    if (node.fullPageHeight) setPageHeight({ key: iframeKey, height: readPageHeight(frame, node.height) });
    const doc = frame.contentDocument;
    const frameWindow = frame.contentWindow;
    if (!doc || !frameWindow) return;

    const onDown = (event: PointerEvent) => {
      setMenu(null);
      frameListeners.current.onActivate();
      if (event.button === 1) {
        const target = event.target;
        if (target && 'setPointerCapture' in target && typeof target.setPointerCapture === 'function') {
          target.setPointerCapture(event.pointerId);
        }
        frameListeners.current.frameInput.onMiddlePan(event);
      }
    };
    const onPan = (event: PointerEvent) => frameListeners.current.frameInput.onMiddlePan(event);
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) frameListeners.current.frameInput.onWheel(event, frame);
    };
    const onKeyDown = (event: KeyboardEvent) => frameListeners.current.frameInput.onKeyDown(event);
    const onKeyUp = (event: KeyboardEvent) => frameListeners.current.frameInput.onKeyUp(event);
    doc.addEventListener('pointerdown', onDown, true);
    doc.addEventListener('pointermove', onPan, true);
    doc.addEventListener('pointerup', onPan, true);
    doc.addEventListener('pointercancel', onPan, true);
    doc.addEventListener('lostpointercapture', onPan, true);
    doc.addEventListener('wheel', onWheel, { passive: false });
    frameWindow.addEventListener('keydown', onKeyDown);
    frameWindow.addEventListener('keyup', onKeyUp);
    detachFrame.current = () => {
      doc.removeEventListener('pointerdown', onDown, true);
      doc.removeEventListener('pointermove', onPan, true);
      doc.removeEventListener('pointerup', onPan, true);
      doc.removeEventListener('pointercancel', onPan, true);
      doc.removeEventListener('lostpointercapture', onPan, true);
      doc.removeEventListener('wheel', onWheel);
      frameWindow.removeEventListener('keydown', onKeyDown);
      frameWindow.removeEventListener('keyup', onKeyUp);
    };
  }

  function startGesture(event: ReactPointerEvent<HTMLElement>, kind: GestureKind) {
    if (event.button !== 0 || gestureStart.current || inputSuspended ||
        (kind === 'move' && event.target instanceof Element && event.target.closest('button, [data-floating-ui]')) ||
        !onGestureStart(event.pointerId)) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureStart.current = { pointerId: event.pointerId, kind, clientX: event.clientX,
      clientY: event.clientY, node, height: displayHeight, zoom, moved: false };
    setGesture(kind);
    setMenu(null);
  }

  function moveGesture(event: ReactPointerEvent<HTMLElement>) {
    const start = gestureStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = (event.clientX - start.clientX) / start.zoom;
    const dy = (event.clientY - start.clientY) / start.zoom;
    if (!dx && !dy && !start.moved) return;
    start.moved = true;
    if (start.kind === 'move') {
      onChange({ x: start.node.x + dx, y: start.node.y + dy });
      return;
    }
    const patch: Partial<ArtboardNode> = {};
    if (start.kind !== 'height') patch.width = clampArtboardWidth(start.node.width + dx);
    if (start.kind !== 'width') {
      patch.height = clampArtboardHeight(start.height + dy);
      patch.heightAuto = false;
      patch.fullPageHeight = false;
    }
    onChange(patch);
  }

  function endGesture(event: ReactPointerEvent<HTMLElement>) {
    if (gestureStart.current?.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') moveGesture(event);
    gestureStart.current = null;
    setGesture(null);
    onGestureEnd(event.pointerId);
  }

  const gestureEvents = {
    onPointerMove: moveGesture, onPointerUp: endGesture,
    onPointerCancel: endGesture, onLostPointerCapture: endGesture,
  };

  const blockFrameInput = inputSuspended || mode === 'annotate';
  const pan = { x: camera.x + node.x * zoom, y: camera.y + node.y * zoom };
  const layoutKey = `${iframeKey}:${node.width}:${displayHeight}`;

  return (
    <div
      ref={stageRef}
      data-artboard={node.id}
      data-active={active}
      className={`absolute overflow-visible ${active ? 'z-10' : 'z-0'}`}
      style={{ left: node.x, top: node.y, width: node.width }}
      onPointerDownCapture={(event) => { if (event.button === 0) onActivate(); }}
    >
      <header
        ref={headerRef}
        data-annotation-ui="true"
        onPointerDown={(event) => startGesture(event, 'move')}
        {...gestureEvents}
        className={`relative z-40 flex touch-none select-none items-center gap-1 px-1.5 text-(length:--cl-font-caption) ${gesture === 'move' ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ height: ARTBOARD_HEADER_HEIGHT }}
      >
        <span title={t('stage.moveArtboard')} className="text-(color:--cl-text-faint)"><GripVertical aria-hidden="true" className="size-3.5" /></span>
        {liveUrl && (favicon?.key === iframeKey
          ? <img src={favicon.url} alt="" onError={() => setFavicon(null)} draggable={false} className="size-3 shrink-0 rounded-[2px] object-contain" />
          : <Globe aria-hidden="true" className="size-3 shrink-0 text-(color:--cl-text-faint)" />)}
        {manifest.views.length > 1 ? (
          <button type="button" className={`${controlClass} min-w-0 shrink! font-medium`}
            title={t('stage.artboardView', { view: title })} aria-label={t('stage.artboardView', { view: title })}
            aria-expanded={menu === 'views'} onClick={() => setMenu(menu === 'views' ? null : 'views')}>
            <span className="truncate">{title}</span><ChevronDown aria-hidden="true" className="size-3 shrink-0" />
          </button>
        ) : <span title={title} className="min-w-0 truncate px-1 font-medium text-(color:--cl-text-subtle)">{title}</span>}
        <button type="button" className={`${controlClass} h-5 border border-(--cl-border) bg-(--cl-surface) font-mono tabular-nums`}
          title={t('stage.artboardSize')} aria-label={t('stage.artboardSize')}
          aria-expanded={menu === 'sizes'} onClick={() => setMenu(menu === 'sizes' ? null : 'sizes')}>
          {node.width} × {displayHeight}
        </button>

        <div className="ml-auto flex shrink-0 gap-0.5" onPointerDown={(event) => event.stopPropagation()}>
          {liveUrl && (
            <>
              <button type="button" className={controlClass} aria-pressed={Boolean(node.fullPageHeight)}
                title={t(node.fullPageHeight ? 'stage.restoreHeight' : 'stage.expandPage')}
                aria-label={t(node.fullPageHeight ? 'stage.restoreHeight' : 'stage.expandPage')}
                onClick={() => {
                  if (!node.fullPageHeight) setPageHeight({ key: iframeKey, height: readPageHeight(iframeRef.current, node.height) });
                  onChange({ fullPageHeight: !node.fullPageHeight });
                }}>
                {node.fullPageHeight ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              </button>
              <button type="button" className={controlClass} onClick={() => setNonce((value) => value + 1)}
                title={t('stage.refreshPreviewTitle')} aria-label={t('stage.refreshPreviewTitle')}>
                <RefreshCw className="size-3.5" />
              </button>
            </>
          )}
          <button type="button" className={controlClass} onClick={onDuplicate} title={t('stage.duplicateArtboard')} aria-label={t('stage.duplicateArtboard')}>
            <Copy className="size-3.5" />
          </button>
          {canRemove && <button type="button" className={controlClass} onClick={onRemove} title={t('stage.removeArtboard')} aria-label={t('stage.removeArtboard')}>
            <Trash2 className="size-3.5" />
          </button>}
        </div>

        {menu && active && (
          <div data-floating-ui="true" className="absolute left-2 top-full z-50 max-h-84 w-62 cursor-default overflow-auto overscroll-contain rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-1 shadow-(--cl-shadow-float)">
            {menu === 'views' ? manifest.views.map((view) => (
              <button key={view.id} type="button" className={optionClass} aria-pressed={view.id === node.viewId}
                onClick={() => { onViewChange(view.id); setMenu(null); }}>
                <span className="truncate">{view.label}</span>
                {view.id === node.viewId && <Check className="size-3.5 shrink-0 text-(color:--cl-accent-text)" />}
              </button>
            )) : (
              <>
                {categories.map((category) => (
                  <div key={category} role="group" aria-label={t(`stage.viewport.${category}`)}>
                    <div className="px-2 pt-1.5 text-(color:--cl-text-muted)">{t(`stage.viewport.${category}`)}</div>
                    {VIEWPORT_PRESETS.filter((preset) => preset.category === category).map((preset) => (
                      <button key={preset.id} type="button" className={optionClass}
                        onClick={() => {
                          onChange({ width: preset.width, height: preset.height, heightAuto: false, fullPageHeight: false });
                          setMenu(null);
                        }}>
                        <span>{preset.label}</span>
                        <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-muted)">{preset.width} × {preset.height}</span>
                      </button>
                    ))}
                  </div>
                ))}
                <button type="button" className={`${optionClass} mt-1 border-t border-(--cl-border)`}
                  onClick={() => {
                    const defaultNode = createDefaultLayout(manifest).artboards[0];
                    onChange({ width: defaultNode.width, height: defaultNode.height, heightAuto: !liveUrl, fullPageHeight: false });
                    setMenu(null);
                  }}>
                  {t('stage.restoreArtboardSize')}
                </button>
              </>
            )}
          </div>
        )}
      </header>

      <div className={`relative rounded-(--cl-radius-window) bg-(--cl-surface-solid) shadow-(--cl-shadow-window) ring-1 ${active ? 'ring-(--cl-accent)/55' : 'ring-(--cl-border)'}`}>
        <div ref={windowRef} data-specimen-frame="true"
          className="relative overflow-clip rounded-(--cl-radius-window)"
          style={autoHeight && Specimen ? undefined : { height: autoHeight ? node.height : displayHeight }}>
          {liveUrl ? (
            <iframe ref={iframeRef} data-live-specimen key={iframeKey} src={url} title={title}
              onLoad={(event) => handleFrameLoad(event.currentTarget)}
              className={`block size-full border-0 ${blockFrameInput ? 'pointer-events-none' : ''}`}
              tabIndex={blockFrameInput ? -1 : undefined} />
          ) : Specimen ? (
            <div data-specimen-content={specimenProps.theme} className={`flow-root ${autoHeight ? '' : 'h-full overflow-auto'}`}>
              <Specimen {...specimenProps} view={node.viewId} />
            </div>
          ) : (
            <div className="flex size-full items-center justify-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('stage.loadingSpecimen')}
            </div>
          )}
          {overlay && <img src={overlay.url} alt={t('stage.overlayAlt')} draggable={false}
            className="pointer-events-none absolute inset-0 z-25 size-full object-contain object-top"
            style={{ opacity: overlay.opacity, mixBlendMode: overlay.difference ? 'difference' : 'normal' }} />}
          <AnnotationLayer {...annotation} key={node.viewId} windowRef={windowRef}
            iframeRef={liveUrl ? iframeRef : undefined} iframeKey={iframeKey} active={active && mode === 'annotate'}
            suspended={inputSuspended} showPins={showPins} view={node.viewId} zoom={zoom} pan={pan} />
        </div>
        {resizeHandles.map(({ kind, label, className }) => (
          <div key={kind} data-resize-handle={kind} title={t(label)}
            className={`absolute z-35 touch-none ${className}`}
            onPointerDown={(event) => startGesture(event, kind)} {...gestureEvents} />
        ))}
        {gesture && gesture !== 'move' && (
          <span className="pointer-events-none absolute -bottom-8 right-0 z-35 rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)">
            {node.width} × {displayHeight}px
          </span>
        )}
      </div>
      {callout && <CalloutOverlay {...callout} stageRef={stageRef} windowRef={windowRef}
        iframeRef={liveUrl ? iframeRef : undefined} zoom={zoom} layoutKey={layoutKey} />}
    </div>
  );
}
