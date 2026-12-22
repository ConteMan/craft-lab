import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { AppWindow, ArrowUpRight, ChevronsLeftRight, GripVertical, Image, Monitor, RotateCw } from 'lucide-react';
import { resolveStudyAssetUrl, isStoredCanvasImage, readStoredCanvasImage } from '../lib/canvasImageFiles';
import { resolveViewLiveUrl, type ArtboardNode } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { verifyModes } from '../lib/verify';
import type { SpecimenProps, StudyManifest, VerifyCompareMode, VerifyEntry } from '../types';
import type { ShotFile } from '../lib/canvasImageFiles';
import { getProxiedUrl } from './ArtboardCard';
import { CanvasTooltip } from './CanvasTooltip';

const VERIFY_DOCK_KEY = 'craft-lab:verify-dock-pos';

interface VerifyStageProps {
  manifest: StudyManifest;
  entry: VerifyEntry;
  board?: ArtboardNode;
  shot?: ShotFile;
  Specimen: ComponentType<SpecimenProps> | null;
  specimenProps: Omit<SpecimenProps, 'view'>;
  onModeChange: (mode: VerifyCompareMode) => void;
  onBack: () => void;
}

function PreviewMessage({ children }: { children: ReactNode }) {
  return <div className="grid size-full place-items-center p-6 text-center text-sm text-(color:--cl-text-subtle)">{children}</div>;
}

function ShotPreview({ shot, label }: { shot: ShotFile; label: string }) {
  const { t } = useI18n();
  const stored = isStoredCanvasImage(shot.url);
  const [data, setData] = useState<string>();
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    if (!stored) return;
    let active = true;
    void readStoredCanvasImage(shot.url).then((url) => {
      if (active) { setData(url); setFailed(!url); }
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [shot.url, stored]);
  const src = stored ? data : resolveStudyAssetUrl(shot.url);
  if (failed) return <PreviewMessage>{t('verify.shotMissing')}</PreviewMessage>;
  return src && <img src={src} alt={label} onError={() => setFailed(true)} className="block size-full object-contain object-top" draggable={false} />;
}

function readDockPosition(): { x: number; y: number } | null {
  try {
    const raw = window.localStorage.getItem(VERIFY_DOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') return parsed;
  } catch {
    return null;
  }
  return null;
}

export function VerifyStage({ manifest, entry, board, shot, Specimen, specimenProps, onModeChange }: VerifyStageProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const dockDrag = useRef<{ pointerId: number; startX: number; startY: number; origin: { x: number; y: number } } | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [opacity, setOpacity] = useState(50);
  const [divider, setDivider] = useState(50);
  const [refresh, setRefresh] = useState(0);
  const [dockPos, setDockPos] = useState<{ x: number; y: number } | null>(() => readDockPosition());

  const mode = entry.defaultMode ?? 'side-by-side';
  const split = mode === 'side-by-side';
  const view = manifest.views.find(({ id }) => id === entry.viewId);
  const width = board?.width ?? manifest.defaultWidth ?? 1100;
  const height = board?.height ?? 820;
  const headerAllowance = 36;
  const availableWidth = split ? Math.max(0, (area.width - 28) / 2) : Math.max(0, area.width);
  const availableHeight = Math.max(0, area.height - headerAllowance);
  const scale = Math.max(0, Math.min(1, availableWidth / width, availableHeight / height));
  const liveUrl = view && resolveViewLiveUrl(manifest, view.id);
  const actualUrl = entry.actual?.kind === 'url' ? entry.actual.url : undefined;
  const designTitle = board?.title ?? view?.label ?? t('verify.designMissing');
  const actualName = entry.actual?.kind === 'shot' ? entry.actual.file : actualUrl ?? t('verify.noSource');

  useLayoutEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    const measure = () => setArea({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      if (dockPos) window.localStorage.setItem(VERIFY_DOCK_KEY, JSON.stringify(dockPos));
      else window.localStorage.removeItem(VERIFY_DOCK_KEY);
    } catch {
      return;
    }
  }, [dockPos]);

  function clampDock(x: number, y: number) {
    const stage = stageRef.current;
    const dock = dockRef.current;
    if (!stage || !dock) return { x, y };
    const margin = 12;
    return {
      x: Math.max(margin, Math.min(x, stage.clientWidth - dock.offsetWidth - margin)),
      y: Math.max(margin, Math.min(y, stage.clientHeight - dock.offsetHeight - margin)),
    };
  }

  function startDockDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !stageRef.current || !dockRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const dockRect = dockRef.current.getBoundingClientRect();
    dockDrag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { x: dockRect.left - stageRect.left, y: dockRect.top - stageRect.top },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDockDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dockDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (dx === 0 && dy === 0) return;
    setDockPos(clampDock(drag.origin.x + dx, drag.origin.y + dy));
  }

  function stopDockDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (dockDrag.current?.pointerId === event.pointerId) dockDrag.current = null;
  }

  const design = !view || (entry.artboardId && !board) ? <PreviewMessage>{t('verify.designMissing')}</PreviewMessage>
    : liveUrl ? <iframe src={getProxiedUrl(liveUrl, manifest.slug)} aria-label={designTitle} className="block size-full border-0" />
    : Specimen ? <div data-specimen-content={specimenProps.theme} className="flow-root size-full overflow-auto">
        <Specimen {...specimenProps} view={view.id} />
      </div>
    : <PreviewMessage>{t('stage.loadingSpecimen')}</PreviewMessage>;

  const actual = actualUrl ? <iframe key={`${actualUrl}:${refresh}`} src={actualUrl} aria-label={actualName}
      sandbox="allow-scripts" referrerPolicy="no-referrer" className="block size-full border-0" />
    : shot ? <ShotPreview key={shot.url} shot={shot} label={actualName} />
    : <PreviewMessage>{t(entry.actual ? 'verify.shotMissing' : 'verify.noSource')}</PreviewMessage>;

  const frameStyle = { width: width * scale, height: height * scale };
  const layerStyle = { width, height, transform: `scale(${scale})`, transformOrigin: 'top left' };

  const actualActions = actualUrl && <div className="ml-auto flex shrink-0 items-center gap-0.5">
    <CanvasTooltip label={t('verify.refresh')}>
      <button type="button" className="grid size-6 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
        aria-label={t('verify.refresh')} onClick={() => setRefresh((value) => value + 1)}>
        <RotateCw size={13} aria-hidden="true" />
      </button>
    </CanvasTooltip>
    <CanvasTooltip label={t('verify.openExternal')}>
      <a className="grid size-6 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
        aria-label={t('verify.openExternal')} href={actualUrl} target="_blank" rel="noopener noreferrer">
        <ArrowUpRight size={13} aria-hidden="true" />
      </a>
    </CanvasTooltip>
  </div>;

  return <main ref={stageRef} data-verify-stage aria-label={t('verify.modes')}
    className="studio-canvas absolute inset-0 flex min-w-0 flex-col overflow-hidden p-5 pb-20">
    <div ref={areaRef} className={`grid min-h-0 flex-1 content-center justify-items-center gap-7 ${split ? 'grid-cols-2' : ''}`}>
      <div className="flex flex-col gap-2" style={{ width: frameStyle.width }}>
        <div className="flex h-6 items-center gap-2 px-0.5 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-(color:--cl-text-subtle)">
            <AppWindow size={13} aria-hidden="true" className="shrink-0 opacity-75" />
            <span className="truncate">{designTitle}</span>
          </span>
          {!split && <>
            <span className="text-(color:--cl-border-strong)" aria-hidden="true">/</span>
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-(color:--cl-text-subtle)">
              {actualUrl ? <Monitor size={13} aria-hidden="true" className="shrink-0 opacity-75" /> : <Image size={13} aria-hidden="true" className="shrink-0 opacity-75" />}
              <span className="shrink-0 font-medium text-(color:--cl-text)">{t('verify.actual')}</span>
              <span className="truncate font-mono text-[11px]">{actualName}</span>
            </span>
            {actualActions}
          </>}
        </div>
        <div style={frameStyle} className="relative overflow-hidden rounded-(--cl-radius-window) bg-(--cl-surface-solid) shadow-(--cl-shadow-window) ring-1 ring-(--cl-border)">
          <div style={layerStyle} className="absolute inset-0">{design}</div>
          {!split && <div style={mode === 'overlay' ? { opacity: opacity / 100 } : { clipPath: `inset(0 0 0 ${divider}%)` }}
            className="pointer-events-none absolute inset-0 overflow-hidden bg-(--cl-surface-solid)" inert>
            <div style={layerStyle} className="absolute inset-0">{actual}</div>
          </div>}
          {mode === 'slider' && <div className="absolute inset-0 focus-within:ring-2 focus-within:ring-inset focus-within:ring-(--cl-text)">
            <div aria-hidden="true" style={{ left: `${divider}%` }} className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_#0006]">
              <span className="absolute top-1/2 left-1/2 grid size-7 -translate-1/2 place-items-center rounded-full border border-neutral-400 bg-white text-neutral-900 shadow-(--cl-shadow-small)">
                <ChevronsLeftRight size={15} />
              </span>
            </div>
            <input type="range" min={0} max={100} value={divider} aria-label={t('verify.divider')} onChange={(event) => setDivider(event.currentTarget.valueAsNumber)}
              className="absolute inset-0 m-0 size-full cursor-ew-resize touch-none opacity-0" />
          </div>}
        </div>
      </div>

      {split && <div className="flex flex-col gap-2" style={{ width: frameStyle.width }}>
        <div className="flex h-6 items-center gap-1.5 px-0.5 text-xs text-(color:--cl-text-subtle)">
          {actualUrl ? <Monitor size={13} aria-hidden="true" className="shrink-0 opacity-75" /> : <Image size={13} aria-hidden="true" className="shrink-0 opacity-75" />}
          <span className="shrink-0 font-medium text-(color:--cl-text)">{t('verify.actual')}</span>
          <span className="min-w-0 truncate font-mono text-[11px]">{actualName}</span>
          {actualActions}
        </div>
        <div style={frameStyle} className="relative overflow-hidden rounded-(--cl-radius-window) bg-(--cl-surface-solid) shadow-(--cl-shadow-window) ring-1 ring-(--cl-border)">
          <div style={layerStyle} className="absolute inset-0">{actual}</div>
        </div>
      </div>}
    </div>

    {actualUrl && <p className="mt-2 text-center text-[11px] text-(color:--cl-text-muted)">{t('verify.previewHint')}</p>}

    <div ref={dockRef} data-verify-dock="true"
      className={`absolute z-30 flex items-center gap-1 rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface) p-1 shadow-(--cl-shadow-float) backdrop-blur-md ${dockPos ? '' : 'bottom-5 left-1/2 -translate-x-1/2'}`}
      style={dockPos ? { left: dockPos.x, top: dockPos.y } : undefined}>
      <CanvasTooltip label={t('stage.dockDragHint')}>
        <button type="button" data-dock-grip="true" aria-label={t('stage.dockDragHint')}
          onPointerDown={startDockDrag} onPointerMove={moveDockDrag} onPointerUp={stopDockDrag} onPointerCancel={stopDockDrag}
          onDoubleClick={() => setDockPos(null)}
          className="grid h-7 w-5 touch-none cursor-grab place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-muted) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:cursor-grabbing">
          <GripVertical size={13} aria-hidden="true" />
        </button>
      </CanvasTooltip>
      <div role="group" aria-label={t('verify.modes')} className="inline-flex items-center gap-1">
        {verifyModes.map((option) => <button key={option} type="button" aria-pressed={mode === option}
          className="rounded-(--cl-radius-control) px-2.5 py-1 text-xs whitespace-nowrap text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) aria-pressed:bg-(--cl-hover) aria-pressed:font-medium aria-pressed:text-(color:--cl-text)"
          onClick={() => onModeChange(option)}>{t(`verify.${option}`)}</button>)}
      </div>
      {mode === 'overlay' && <>
        <span className="mx-1 h-4 w-px bg-(--cl-border)" aria-hidden="true" />
        <label className="flex items-center gap-2 pr-1.5 text-xs text-(color:--cl-text-subtle)">
          <input type="range" min={0} max={100} value={opacity} aria-label={t('verify.opacity')}
            onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)} className="w-20 accent-(--cl-text)" />
          <span aria-hidden="true" className="w-8 text-right font-mono text-[11px] tabular-nums">{opacity}%</span>
        </label>
      </>}
    </div>
  </main>;
}
