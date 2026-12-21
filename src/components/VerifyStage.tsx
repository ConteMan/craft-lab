import { useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronsLeftRight, RotateCw } from 'lucide-react';
import { resolveStudyAssetUrl, isStoredCanvasImage, readStoredCanvasImage } from '../lib/canvasImageFiles';
import { resolveViewLiveUrl, type ArtboardNode } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { verifyModes } from '../lib/verify';
import type { SpecimenProps, StudyManifest, VerifyCompareMode, VerifyEntry } from '../types';
import type { ShotFile } from '../lib/canvasImageFiles';
import { getProxiedUrl } from './ArtboardCard';
import { CanvasTooltip } from './CanvasTooltip';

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

export function VerifyStage({ manifest, entry, board, shot, Specimen, specimenProps, onModeChange, onBack }: VerifyStageProps) {
  const { t } = useI18n();
  const areaRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [opacity, setOpacity] = useState(50);
  const [divider, setDivider] = useState(50);
  const [refresh, setRefresh] = useState(0);
  const mode = entry.defaultMode ?? 'side-by-side';
  const split = mode === 'side-by-side';
  const view = manifest.views.find(({ id }) => id === entry.viewId);
  const width = board?.width ?? manifest.defaultWidth ?? 1100;
  const height = board?.height ?? 820;
  const scale = Math.max(0, Math.min(1, (split ? (area.width - 24) / 2 : area.width) / width, area.height / height));
  const liveUrl = view && resolveViewLiveUrl(manifest, view.id);
  const actualUrl = entry.actual?.kind === 'url' ? entry.actual.url : undefined;

  useLayoutEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    const measure = () => setArea({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const design = !view || (entry.artboardId && !board) ? <PreviewMessage>{t('verify.designMissing')}</PreviewMessage>
    : liveUrl ? <iframe src={getProxiedUrl(liveUrl, manifest.slug)} title={t('verify.design')} className="block size-full border-0" />
    : Specimen ? <div data-specimen-content={specimenProps.theme} className="flow-root size-full overflow-auto">
        <Specimen {...specimenProps} view={view.id} />
      </div>
    : <PreviewMessage>{t('stage.loadingSpecimen')}</PreviewMessage>;
  const actual = actualUrl ? <iframe key={`${actualUrl}:${refresh}`} src={actualUrl} title={entry.actual?.label || t('verify.actual')}
      sandbox="allow-scripts" referrerPolicy="no-referrer" className="block size-full border-0" />
    : shot ? <ShotPreview key={shot.url} shot={shot} label={entry.actual?.label || t('verify.actual')} />
    : <PreviewMessage>{t(entry.actual ? 'verify.shotMissing' : 'verify.noSource')}</PreviewMessage>;
  const frameStyle = { width: width * scale, height: height * scale };
  const layerStyle = { width, height, transform: `scale(${scale})`, transformOrigin: 'top left' };

  return <main data-verify-stage aria-label={t('verify.modes')} className="absolute inset-0 flex min-w-0 flex-col gap-3 overflow-hidden bg-(--cl-canvas) p-4">
    <div className="flex flex-wrap items-center gap-3">
      <CanvasTooltip label={t('verify.back')}>
        <button type="button" aria-label={t('verify.back')} className="grid size-7 place-items-center rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text)" onClick={onBack}>
          <ArrowLeft size={14} aria-hidden="true" />
        </button>
      </CanvasTooltip>
      <div role="group" aria-label={t('verify.modes')} className="inline-flex gap-1 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) p-0.5">
        {verifyModes.map((option) => <button key={option} type="button" aria-pressed={mode === option}
          className="rounded px-2.5 py-1 text-xs whitespace-nowrap text-(color:--cl-text-subtle) transition-colors hover:text-(color:--cl-text) aria-pressed:bg-(--cl-hover) aria-pressed:font-medium aria-pressed:text-(color:--cl-text)"
          onClick={() => onModeChange(option)}>{t(`verify.${option}`)}</button>)}
      </div>
      {mode === 'overlay' && <label className="flex items-center gap-2 text-xs text-(color:--cl-text-subtle)">
        {t('verify.opacity')}
        <input type="range" min={0} max={100} value={opacity} onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)} className="w-24 accent-(--cl-text)" />
        <span aria-hidden="true" className="w-9 text-right font-mono tabular-nums">{opacity}%</span>
      </label>}
    </div>
    <div className={`grid items-center gap-6 border-b border-(--cl-border) pb-2 text-xs ${split ? 'grid-cols-2' : 'grid-cols-[auto_minmax(0,1fr)]'}`}>
      <span className="min-w-0 truncate font-medium">{t('verify.design')}<span className="ml-2 font-normal text-(color:--cl-text-subtle)">{board?.title ?? view?.label}</span></span>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 truncate font-medium">{t('verify.actual')}<span className="ml-2 font-normal text-(color:--cl-text-subtle)">{entry.actual?.kind === 'shot' ? entry.actual.file : actualUrl ?? t('verify.noSource')}</span></span>
        {actualUrl && <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <CanvasTooltip label={t('verify.refresh')}><button type="button" className="research-control research-icon" aria-label={t('verify.refresh')} onClick={() => setRefresh((value) => value + 1)}><RotateCw size={14} aria-hidden="true" /></button></CanvasTooltip>
          <CanvasTooltip label={t('verify.openExternal')}><a className="research-control research-icon" aria-label={t('verify.openExternal')} href={actualUrl} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={14} aria-hidden="true" /></a></CanvasTooltip>
        </div>}
      </div>
    </div>
    <div ref={areaRef} className={`grid min-h-0 flex-1 content-center justify-items-center gap-6 ${split ? 'grid-cols-2' : ''}`}>
      <div style={frameStyle} className="relative overflow-hidden bg-(--cl-surface-solid) ring-1 ring-(--cl-border-strong)">
        <div style={layerStyle} className="absolute inset-0">{design}</div>
        {!split && <div style={mode === 'overlay' ? { opacity: opacity / 100 } : { clipPath: `inset(0 0 0 ${divider}%)` }}
          className="pointer-events-none absolute inset-0 overflow-hidden bg-(--cl-surface-solid)" inert>
          <div style={layerStyle} className="absolute inset-0">{actual}</div>
        </div>}
        {mode === 'slider' && <div className="absolute inset-0 focus-within:ring-2 focus-within:ring-inset focus-within:ring-(--cl-text)">
          <div aria-hidden="true" style={{ left: `${divider}%` }} className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_#0006]">
            <span className="absolute top-1/2 left-1/2 grid size-7 -translate-1/2 place-items-center rounded-full border border-neutral-400 bg-white text-neutral-900"><ChevronsLeftRight size={16} /></span>
          </div>
          <input type="range" min={0} max={100} value={divider} aria-label={t('verify.divider')} onChange={(event) => setDivider(event.currentTarget.valueAsNumber)}
            className="absolute inset-0 m-0 size-full cursor-ew-resize touch-none opacity-0" />
        </div>}
      </div>
      {split && <div style={frameStyle} className="relative overflow-hidden bg-(--cl-surface-solid) ring-1 ring-(--cl-border-strong)">
        <div style={layerStyle} className="absolute inset-0">{actual}</div>
      </div>}
    </div>
    {actualUrl && <p className="text-xs text-(color:--cl-text-subtle)">{t('verify.previewHint')}</p>}
  </main>;
}
