import {
  useLayoutEffect, useRef, useState,
  type ComponentProps, type ComponentType, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent,
} from 'react';
import { AppWindow, Check, ChevronDown, Copy, Globe, GripVertical, Link2, Maximize2, Minimize2, RefreshCw, Trash2 } from 'lucide-react';
import type { SpecimenProps, StageMode, StudyManifest } from '../types';
import {
  ARTBOARD_HEADER_HEIGHT, clampArtboardHeight, clampArtboardWidth, createDefaultLayout,
  MIN_ARTBOARD_WIDTH, MAX_ARTBOARD_WIDTH, MIN_ARTBOARD_HEIGHT, MAX_ARTBOARD_HEIGHT,
  resizeHandleStyle, resolveViewLiveUrl, VIEWPORT_PRESETS, type ArtboardNode, type CanvasCamera,
} from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { canvasHref, copyDeepLink } from '../lib/research-routes';
import { AnnotationLayer } from './AnnotationLayer';
import { CalloutOverlay } from './CalloutOverlay';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';
import type { StartCanvasDrag } from './CanvasNoteCard';

type AnnotationProps = Pick<ComponentProps<typeof AnnotationLayer>,
  'viewportRef' | 'annotations' | 'selectedId' | 'onSelectId' | 'onCreate' | 'onToggleStatus' | 'onDelete' | 'onCopyLink'>;
type CalloutProps = Omit<ComponentProps<typeof CalloutOverlay>, 'stageRef' | 'windowRef' | 'iframeRef' | 'zoom' | 'layoutKey'>;
type GestureKind = 'move' | 'width' | 'height' | 'both';

export interface FrameInput {
  onWheel: (event: WheelEvent, frame: HTMLIFrameElement) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onKeyUp: (event: KeyboardEvent) => void;
  onMiddlePan: (event: PointerEvent) => void;
  onPaste: (event: ClipboardEvent) => void;
}

interface ArtboardCardProps {
  node: ArtboardNode;
  pageId: string;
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
  onPickTarget?: ComponentProps<typeof AnnotationLayer>['onPickTarget'];
  callout?: CalloutProps;
  frameInput: FrameInput;
  onActivate: () => void;
  onChange: (patch: Partial<ArtboardNode>) => void;
  onViewChange: (viewId: string) => void;
  onMeasure: (id: string, height: number) => void;
  onDrag: StartCanvasDrag;
  onDuplicate: () => void;
  onRemove: () => void;
}

export function getProxiedUrl(url: string, slug: string) {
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
const sizeInputClass = 'h-7 w-full min-w-0 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-1.5 font-mono tabular-nums outline-none focus:border-(--cl-accent)';
const categories = ['mobile', 'tablet', 'desktop'] as const;
const presetLabels = { laptop: 'stage.preset.laptop', desktop: 'stage.preset.desktop', wide: 'stage.preset.wide' } as const;

const resizeHandles = [
  { kind: 'width', label: 'stage.resizeWidth', className: 'inset-y-0 cursor-ew-resize' },
  { kind: 'height', label: 'stage.resizeHeightTitle', className: 'inset-x-0 cursor-ns-resize' },
  { kind: 'both', label: 'stage.resizeBoth', className: 'cursor-nwse-resize' },
] as const;

export function ArtboardCard({
  node, pageId, manifest, camera, Specimen, specimenProps, mode, active, canRemove, inputSuspended,
  showPins, annotation, onPickTarget, callout, frameInput, onActivate, onChange, onViewChange, onMeasure,
  onDrag, onDuplicate, onRemove,
}: ArtboardCardProps) {
  const { t } = useI18n();
  const { zoom } = camera;
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [sizeDraft, setSizeDraft] = useState({ width: '', height: '' });
  const [nonce, setNonce] = useState(0);
  const [favicon, setFavicon] = useState<{ key: string; url: string } | null>(null);
  const [pageHeight, setPageHeight] = useState<{ key: string; height: number } | null>(null);
  const [contentHeight, setContentHeight] = useState(node.height);
  const [copiedLink, setCopiedLink] = useState(false);
  const [gesture, setGesture] = useState<GestureKind | null>(null);
  const liveUrl = resolveViewLiveUrl(manifest, node.viewId);
  const invZoom = zoom > 0 ? 1 / zoom : 1;
  const screenWidth = node.width * zoom;
  const compactSize = screenWidth < (liveUrl ? 275 : 200);
  const compactActions = screenWidth < 210;
  const url = liveUrl ? getProxiedUrl(liveUrl, manifest.slug) : undefined;
  const iframeKey = `${node.viewId}:${url}:${nonce}`;
  const autoHeight = !liveUrl && node.heightAuto;
  const displayHeight = autoHeight ? contentHeight :
    node.fullPageHeight && pageHeight?.key === iframeKey ? pageHeight.height : node.height;
  const viewLabel = manifest.views.find((view) => view.id === node.viewId)?.label ?? node.viewId;
  const title = node.title ?? viewLabel;
  const copyBoardLink = (relative: boolean) => {
    void copyDeepLink(canvasHref(manifest.slug, { page: pageId, board: node.id }), relative ? 'relative' : 'absolute').then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1400);
    }).catch(() => {});
  };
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

  function handleFrameLoad(frame: HTMLIFrameElement) {
    detachFrame.current?.();
    const icon = readFavicon(frame, manifest.slug);
    setFavicon(icon ? { key: iframeKey, url: icon } : null);
    if (node.fullPageHeight) setPageHeight({ key: iframeKey, height: readPageHeight(frame, node.height) });
    const doc = frame.contentDocument;
    const frameWindow = frame.contentWindow;
    if (!doc || !frameWindow) return;

    const onDown = (event: PointerEvent) => {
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
    const onPaste = (event: ClipboardEvent) => frameListeners.current.frameInput.onPaste(event);
    doc.addEventListener('pointerdown', onDown, true);
    doc.addEventListener('pointermove', onPan, true);
    doc.addEventListener('pointerup', onPan, true);
    doc.addEventListener('pointercancel', onPan, true);
    doc.addEventListener('lostpointercapture', onPan, true);
    doc.addEventListener('wheel', onWheel, { passive: false });
    frameWindow.addEventListener('keydown', onKeyDown);
    frameWindow.addEventListener('keyup', onKeyUp);
    frameWindow.addEventListener('paste', onPaste);
    detachFrame.current = () => {
      doc.removeEventListener('pointerdown', onDown, true);
      doc.removeEventListener('pointermove', onPan, true);
      doc.removeEventListener('pointerup', onPan, true);
      doc.removeEventListener('pointercancel', onPan, true);
      doc.removeEventListener('lostpointercapture', onPan, true);
      doc.removeEventListener('wheel', onWheel);
      frameWindow.removeEventListener('keydown', onKeyDown);
      frameWindow.removeEventListener('keyup', onKeyUp);
      frameWindow.removeEventListener('paste', onPaste);
    };
  }

  function startGesture(event: ReactPointerEvent<HTMLElement>, kind: GestureKind) {
    if (inputSuspended || (kind === 'move' && event.target instanceof Element && event.target.closest('button, [data-floating-ui]'))) return;
    const started = onDrag(event, { ...node, height: displayHeight }, kind === 'move'
      ? { kind: 'move', apply: (x, y) => onChange({ x, y }) }
      : { kind: 'resize', right: kind === 'height' ? undefined : clampArtboardWidth,
        bottom: kind === 'width' ? undefined : clampArtboardHeight,
        apply: (width, height) => onChange({ ...(kind !== 'height' && { width }),
          ...(kind !== 'width' && { height, heightAuto: false, fullPageHeight: false }) }) });
    if (started) setGesture(kind);
  }

  const blockFrameInput = inputSuspended || mode === 'annotate' || Boolean(onPickTarget);
  const pan = { x: camera.x + node.x * zoom, y: camera.y + node.y * zoom };
  const layoutKey = `${iframeKey}:${node.width}:${displayHeight}:${Boolean(Specimen)}`;

  function applySize(width: number, height: number) {
    onChange({ width: clampArtboardWidth(width), height: clampArtboardHeight(height), heightAuto: false, fullPageHeight: false });
  }

  function toggleFullPageHeight() {
    if (!node.fullPageHeight) setPageHeight({ key: iframeKey, height: readPageHeight(iframeRef.current, node.height) });
    onChange({ fullPageHeight: !node.fullPageHeight });
  }

  const actions = [
    ...(liveUrl ? [
      { label: t(node.fullPageHeight ? 'stage.restoreHeight' : 'stage.expandPage'), Icon: node.fullPageHeight ? Minimize2 : Maximize2,
        run: toggleFullPageHeight, pressed: Boolean(node.fullPageHeight) },
      { label: t('stage.refreshPreviewTitle'), Icon: RefreshCw, run: () => setNonce((value) => value + 1) },
    ] : []),
    { label: t('stage.duplicateArtboard'), Icon: Copy, run: onDuplicate },
    { label: t('stage.copyArtboardLink'), Icon: copiedLink ? Check : Link2, run: (event?: ReactMouseEvent<HTMLButtonElement>) => copyBoardLink(Boolean(event?.altKey)), attrs: { 'data-copy-board-link': 'true' } },
    ...(canRemove ? [{ label: t('stage.removeArtboard'), Icon: Trash2, run: onRemove }] : []),
  ];

  return (
    <div
      ref={stageRef}
      data-artboard={node.id}
      data-active={active}
      className={`absolute overflow-visible ${active ? 'z-10' : 'z-0'}`}
      style={{ left: node.x, top: node.y, width: node.width }}
      onPointerDownCapture={(event) => {
        const target = event.target as Element;
        if (event.button === 0 && !onPickTarget && event.currentTarget.contains(target) && !target.closest('[data-callout-card]')) onActivate();
      }}
      onFocus={(event) => {
        const target = event.target;
        if (event.currentTarget.contains(target) && !target.closest('[data-callout-card]')) onActivate();
      }}
    >
      <header
        data-annotation-ui="true"
        onPointerDown={(event) => startGesture(event, 'move')}
        onLostPointerCapture={() => setGesture(null)}
        className={`group/header absolute bottom-full left-0 z-40 flex touch-none select-none items-center gap-1 px-1.5 text-(length:--cl-font-caption) ${gesture === 'move' ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ width: screenWidth, height: ARTBOARD_HEADER_HEIGHT, transform: `scale(${invZoom})`, transformOrigin: 'bottom left' }}
      >
        {screenWidth >= 135 && <CanvasTooltip label={t('stage.moveArtboard')}><span className="shrink-0 text-(color:--cl-text-faint)"><GripVertical aria-hidden="true" className="size-3.5" /></span></CanvasTooltip>}
        {screenWidth >= 260 && (liveUrl ? (favicon?.key === iframeKey
          ? <img src={favicon.url} alt="" onError={() => setFavicon(null)} draggable={false} className="size-3 shrink-0 rounded-[2px] object-contain" />
          : <Globe aria-hidden="true" className="size-3 shrink-0 text-(color:--cl-text-faint)" />)
          : <AppWindow aria-hidden="true" className="size-3 shrink-0 text-(color:--cl-text-faint)" />)}
        {manifest.views.length > 1 ? (
          <CanvasPopover panelClassName="w-56" tooltip={{ label: t('stage.artboardView', { view: title }) }} trigger={
            <button type="button" className={`${controlClass} min-w-0 flex-1 shrink! justify-start! font-medium aria-expanded:bg-(--cl-hover)`}
              aria-label={t('stage.artboardView', { view: title })}>
              <span className="min-w-0 truncate">{title}</span>{screenWidth >= 100 && <ChevronDown aria-hidden="true" className="size-3 shrink-0" />}
            </button>
          }>
            {(close) => manifest.views.map((view) => (
              <button key={view.id} type="button" data-menu-item className={menuItemClass} aria-pressed={view.id === node.viewId}
                onClick={() => { onViewChange(view.id); close(); }}>
                <span className="truncate">{view.label}</span>
                {view.id === node.viewId && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
              </button>
            ))}
          </CanvasPopover>
        ) : <CanvasTooltip label={title}><span className="min-w-0 flex-1 truncate px-1 font-medium text-(color:--cl-text-subtle)">{title}</span></CanvasTooltip>}
        <CanvasPopover panelClassName="w-68 text-(length:--cl-font-caption)" tooltip={{ label: t('stage.artboardSize') }} onOpenChange={(nextOpen) => {
          if (nextOpen) setSizeDraft({ width: String(node.width), height: String(displayHeight) });
        }} trigger={
          <button type="button" className={`${canvasPillClass} h-5 shrink-0 font-mono tabular-nums ${screenWidth < 135 && !active ? 'hidden group-hover/header:inline-flex group-focus-within/header:inline-flex aria-expanded:inline-flex' : ''} ${compactSize ? 'px-1!' : ''}`}
            aria-label={t('stage.artboardSizeCurrent', { width: node.width, height: displayHeight })}>
            {compactSize ? <Maximize2 aria-hidden="true" className="size-3" /> : <>{node.width} × {displayHeight}<ChevronDown aria-hidden="true" className="size-3" /></>}
          </button>
        }>
          {(close) => <>
            <form noValidate aria-label={t('stage.customArtboardSize')} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-end gap-1.5 border-b border-(--cl-border) px-1.5 pb-2 pt-1"
              onSubmit={(event) => {
                event.preventDefault();
                const width = Number(sizeDraft.width);
                const height = Number(sizeDraft.height);
                if (!sizeDraft.width || !sizeDraft.height || !Number.isFinite(width) || !Number.isFinite(height)) return;
                applySize(width, height);
                close();
              }}>
              <label className="grid min-w-0 gap-0.5">
                <span className="text-(color:--cl-text-subtle)">{t('stage.widthShort')}</span>
                <input type="number" min={MIN_ARTBOARD_WIDTH} max={MAX_ARTBOARD_WIDTH} value={sizeDraft.width}
                  aria-label={t('stage.artboardWidth')} className={sizeInputClass}
                  onChange={(event) => setSizeDraft({ ...sizeDraft, width: event.target.value })} />
              </label>
              <span aria-hidden="true" className="self-end pb-1.5 text-(color:--cl-text-faint)">×</span>
              <label className="grid min-w-0 gap-0.5">
                <span className="text-(color:--cl-text-subtle)">{t('stage.heightShort')}</span>
                <input type="number" min={MIN_ARTBOARD_HEIGHT} max={MAX_ARTBOARD_HEIGHT} value={sizeDraft.height}
                  aria-label={t('stage.artboardHeight')} className={sizeInputClass}
                  onChange={(event) => setSizeDraft({ ...sizeDraft, height: event.target.value })} />
              </label>
              <button type="submit" disabled={!sizeDraft.width || !sizeDraft.height}
                className="h-7 rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 font-medium text-(color:--cl-inverse-text) disabled:opacity-35">
                {t('stage.applyArtboardSize')}
              </button>
            </form>
            {categories.map((category) => (
              <div key={category} role="group" aria-label={t(`stage.viewport.${category}`)}>
                <div className="px-2 pb-0.5 pt-1.5 font-medium text-(color:--cl-text-subtle)">{t(`stage.viewport.${category}`)}</div>
                {VIEWPORT_PRESETS.filter((preset) => preset.category === category).map((preset) => {
                  const matches = preset.width === node.width && preset.height === displayHeight;
                  const label = presetLabels[preset.id as keyof typeof presetLabels];
                  return <button key={preset.id} type="button" data-menu-item className={menuItemClass} aria-pressed={matches}
                    onClick={() => { applySize(preset.width, preset.height); close(); }}>
                    <span className="mr-auto">{label ? t(label) : preset.label}</span>
                    <span className="font-mono text-(length:--cl-font-caption) tabular-nums">{preset.width} × {preset.height}</span>
                    {matches && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                  </button>;
                })}
              </div>
            ))}
            <div className="mt-1 border-t border-(--cl-border) pt-1">
              <button type="button" data-menu-item className={menuItemClass} onClick={() => {
                const defaultNode = createDefaultLayout(manifest).artboards[0];
                onChange({ width: defaultNode.width, height: defaultNode.height, heightAuto: !liveUrl, fullPageHeight: false });
                close();
              }}>
                {t('stage.restoreArtboardSize')}
              </button>
            </div>
            {compactActions && <div className="mt-1 border-t border-(--cl-border) pt-1">
              {actions.map(({ label, Icon, run, attrs, ...state }) => <button key={label} type="button" data-menu-item className={menuItemClass} {...attrs}
                aria-pressed={'pressed' in state ? state.pressed : undefined} onClick={() => { close(); run(); }}>
                <Icon aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{label}</span>
              </button>)}
            </div>}
          </>}
        </CanvasPopover>

        {!compactActions && <div className="ml-auto flex shrink-0 gap-0.5 opacity-75 transition-opacity group-hover/header:opacity-100 focus-within:opacity-100" onPointerDown={(event) => event.stopPropagation()}>
          {actions.map(({ label, Icon, run, attrs, ...state }) => <CanvasTooltip key={label} label={label}>
            <button type="button" className={controlClass} {...attrs} onClick={(event) => run(event)} aria-label={label} aria-pressed={'pressed' in state ? state.pressed : undefined}>
              <Icon aria-hidden="true" className="size-3.5" />
            </button>
          </CanvasTooltip>)}
        </div>}

      </header>

      <div className={`relative rounded-(--cl-radius-window) bg-(--cl-surface-solid) shadow-(--cl-shadow-window) outline ${active ? 'outline-(--cl-accent)/55' : 'outline-(--cl-border)'}`}
        style={{ outlineWidth: invZoom }}>
        <div ref={windowRef} data-specimen-frame="true"
          className="relative overflow-clip rounded-(--cl-radius-window)"
          style={autoHeight && Specimen ? undefined : { height: autoHeight ? node.height : displayHeight }}>
          {liveUrl ? (
            <iframe ref={iframeRef} data-live-specimen key={iframeKey} src={url} aria-label={title}
              onLoad={(event) => handleFrameLoad(event.currentTarget)}
              className={`block size-full border-0 ${blockFrameInput ? 'pointer-events-none' : ''}`}
              tabIndex={blockFrameInput ? -1 : undefined} />
          ) : Specimen ? (
            <div key="specimen" data-specimen-content={specimenProps.theme} className={`flow-root ${autoHeight ? '' : 'h-full overflow-auto'}`}>
              <Specimen {...specimenProps} view={node.viewId} />
            </div>
          ) : (
            <div key="loading" className="flex size-full items-center justify-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('stage.loadingSpecimen')}
            </div>
          )}
          <AnnotationLayer {...annotation} key={node.viewId} windowRef={windowRef}
            iframeRef={liveUrl ? iframeRef : undefined} iframeKey={iframeKey} active={active && mode === 'annotate' && !onPickTarget}
            onPickTarget={onPickTarget} suspended={inputSuspended} showPins={showPins && !onPickTarget} view={node.viewId} zoom={zoom} pan={pan} />
        </div>
        {resizeHandles.map(({ kind, label, className }) => (
          <CanvasTooltip key={kind} label={t(label)}><div data-resize-handle={kind}
            className={`absolute z-35 touch-none ${className}`} style={resizeHandleStyle(kind, zoom)}
            onPointerDown={(event) => startGesture(event, kind)} onLostPointerCapture={() => setGesture(null)} /></CanvasTooltip>
        ))}
        {gesture && gesture !== 'move' && (
          <span className="pointer-events-none absolute right-0 top-full z-35 whitespace-nowrap rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)"
            style={{ marginTop: 8 * invZoom, transform: `scale(${invZoom})`, transformOrigin: 'top right' }}>
            {node.width} × {displayHeight}px
          </span>
        )}
      </div>
      {callout && (liveUrl || Specimen) && <CalloutOverlay {...callout} stageRef={stageRef} windowRef={windowRef}
        iframeRef={liveUrl ? iframeRef : undefined} zoom={zoom} layoutKey={layoutKey} />}
    </div>
  );
}
