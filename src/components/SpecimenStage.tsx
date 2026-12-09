import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Columns2,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Maximize,
  MessageSquarePlus,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import type {
  AnnotationItem,
  AnnotationTag,
  CalloutItem,
  LoadedStudy,
  SpecimenProps,
  StageMode,
  StudyStatus,
} from '../types';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import { getPresetsForKind, getStatusMeta, normalizeStatus } from '../lib/status';
import { CalloutOverlay } from './CalloutOverlay';
import { AnnotationLayer } from './AnnotationLayer';
import { SpecDocDrawer } from './SpecDocDrawer';
import { BrandLogo } from './BrandLogo';
import { LocaleToggle } from './LocaleToggle';

interface ShotFile {
  filename: string;
  url: string;
}

type DiffLayout = 'side-by-side' | 'overlay' | 'difference';

interface SpecimenStageProps {
  study: LoadedStudy;
  onBack: () => void;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.0;

function clampZoom(z: number): number {
  return Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z)) * 100) / 100;
}

export function SpecimenStage({ study, onBack }: SpecimenStageProps) {
  const { t } = useI18n();
  const { manifest } = study;

  const [SpecimenComp, setSpecimenComp] = useState<ComponentType<SpecimenProps> | null>(null);
  const [status, setStatus] = useState<StudyStatus>(() => normalizeStatus(manifest.status));
  const [statusMenuOpen, setStatusMenuOpen] = useState<boolean>(false);
  const [customStatusInput, setCustomStatusInput] = useState<string>('');
  const [iframeNonce, setIframeNonce] = useState<number>(0);
  const [liveFavicon, setLiveFavicon] = useState<string | null>(null);

  const [mode, setMode] = useState<StageMode>('spec');
  const [view, setView] = useState<string>(manifest.views[0]?.id ?? 'main');
  const [theme, setTheme] = useState<'light' | 'dark'>(manifest.defaultTheme ?? 'dark');
  const [windowWidth, setWindowWidth] = useState<number>(manifest.defaultWidth ?? 1100);
  const [windowHeight, setWindowHeight] = useState<number>(820);
  const [fullPageHeight, setFullPageHeight] = useState<boolean>(false);
  const [isResizingHeight, setIsResizingHeight] = useState<boolean>(false);
  const resizeStartRef = useRef<{ clientY: number; startHeight: number } | null>(null);
  const [windowFocused, setWindowFocused] = useState<boolean>(true);
  const [activeLayer, setActiveLayer] = useState<string>('all');
  const [hoverCalloutId, setHoverCalloutId] = useState<string | null>(null);

  const [callouts, setCallouts] = useState<CalloutItem[]>(study.callouts);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>(study.initialAnnotations);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [docDrawerOpen, setDocDrawerOpen] = useState<boolean>(false);

  // Scalable dock popovers when views or layers are numerous
  const [dockPopover, setDockPopover] = useState<'views' | 'layers' | null>(null);

  const [shots, setShots] = useState<ShotFile[]>([]);
  const [activeShotUrl, setActiveShotUrl] = useState<string>('');
  const [diffLayout, setDiffLayout] = useState<DiffLayout>('side-by-side');
  const [diffOpacity, setDiffOpacity] = useState<number>(0.45);

  // Pan & Zoom state (Artideck-style infinite canvas)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(0.88);
  const [spacePressed, setSpacePressed] = useState<boolean>(false);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const defaultTokens = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of manifest.tokens ?? []) {
      map[t.key] = t.defaultValue;
    }
    return map;
  }, [manifest.tokens]);

  const [tokens, setTokens] = useState<Record<string, number>>(defaultTokens);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const windowRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const isSideBySide = mode === 'diff' && diffLayout === 'side-by-side' && Boolean(activeShotUrl);

  const fitToScreen = useCallback(
    (sideBySideOverride?: boolean, heightOverride?: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vpW = vp.clientWidth;
      const vpH = vp.clientHeight;
      const sbs = sideBySideOverride ?? isSideBySide;
      const targetH = heightOverride ?? windowHeight;
      const contentW = sbs ? windowWidth * 2 + 120 : windowWidth + (mode === 'spec' ? 540 : 120);
      const contentH = Math.max(targetH, 660) + (mode === 'spec' ? 320 : 160);
      const scale = clampZoom(Math.min((vpW - 80) / contentW, (vpH - 140) / contentH, 1));
      setZoom(scale);
      setPan({ x: 0, y: -12 });
    },
    [isSideBySide, windowWidth, windowHeight, mode]
  );

  useEffect(() => {
    const raf = requestAnimationFrame(() => fitToScreen(false));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifest.slug]);

  useEffect(() => {
    if (mode === 'diff' && diffLayout === 'side-by-side' && activeShotUrl) {
      fitToScreen(true);
    }
  }, [mode, diffLayout, activeShotUrl, fitToScreen]);

  // Load specimen component
  useEffect(() => {
    let mounted = true;
    study.loadSpecimen().then((mod) => {
      if (mounted) setSpecimenComp(() => mod.default);
    });
    return () => {
      mounted = false;
    };
  }, [study]);

  // Fetch live annotations, callouts, and shots from local Vite dev API
  useEffect(() => {
    fetch(`/api/studies/${manifest.slug}/annotations`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.annotations) setAnnotations(data.annotations);
      })
      .catch(() => {});

    fetch(`/api/studies/${manifest.slug}/callouts`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.callouts) setCallouts(data.callouts);
      })
      .catch(() => {});

    fetch(`/api/studies/${manifest.slug}/shots`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.shots) {
          setShots(data.shots);
          if (data.shots.length > 0) setActiveShotUrl(data.shots[0].url);
        }
      })
      .catch(() => {});
  }, [manifest.slug]);

  // Non-passive wheel listener for smooth trackpad pan + pinch-to-zoom
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-floating-ui]')) return;

      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        const rect = vp.getBoundingClientRect();
        const cursorX = e.clientX - rect.left - rect.width / 2;
        const cursorY = e.clientY - rect.top - rect.height / 2;

        setZoom((prevZoom) => {
          const factor = Math.exp(-e.deltaY * 0.006);
          const nextZoom = clampZoom(prevZoom * factor);
          const ratio = nextZoom / prevZoom;
          setPan((prevPan) => ({
            x: cursorX - (cursorX - prevPan.x) * ratio,
            y: cursorY - (cursorY - prevPan.y) * ratio,
          }));
          return nextZoom;
        });
      } else {
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, []);

  // Keyboard shortcuts: 1-5 modes, D doc drawer, Space pan, 0/F reset/fit, +/- zoom
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      const editable = target instanceof HTMLElement ? target : target.closest<HTMLElement>('[contenteditable]');
      return Boolean(target.closest('input, textarea, select') || editable?.isContentEditable);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;

      if (e.code === 'Space') {
        if (e.target instanceof Element && e.target.closest('button, [role="button"]')) return;
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key === 'Escape') {
        setDockPopover(null);
        setStatusMenuOpen(false);
        return;
      }

      if (e.key === '1') setMode('interact');
      else if (e.key === '2') setMode('spec');
      else if (e.key === '3') setMode('annotate');
      else if (e.key === '4') setMode('diff');
      else if (e.key === '5') setMode('bench');
      else if (e.key === 'd' || e.key === 'D') setDocDrawerOpen((v) => !v);
      else if (e.key === 'f' || e.key === 'F') fitToScreen();
      else if (e.key === '=' || e.key === '+') setZoom((z) => clampZoom(z + 0.1));
      else if (e.key === '-') setZoom((z) => clampZoom(z - 0.1));
      else if (e.key === '0') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onBlur = () => setSpacePressed(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [fitToScreen]);

  // Pointer drag panning
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-floating-ui]')) return;

    setDockPopover(null);
    setStatusMenuOpen(false);

    const isInsideSpecimen = Boolean(target.closest('[data-specimen-frame]'));
    const shouldPan = e.button === 1 || spacePressed || !isInsideSpecimen;
    if (!shouldPan) return;

    e.preventDefault();
    setIsPanning(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.clientX;
    const dy = e.clientY - panStartRef.current.clientY;
    setPan({
      x: panStartRef.current.panX + dx,
      y: panStartRef.current.panY + dy,
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    setIsPanning(false);
    panStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const calloutLayers = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of callouts) {
      if (!map.has(c.layer)) {
        map.set(c.layer, c.layerLabel || c.layer);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [callouts]);

  const visibleCallouts = useMemo(() => {
    return callouts.filter((c) => {
      const matchView = !c.views || c.views.length === 0 || c.views.includes(view);
      const matchLayer = activeLayer === 'all' || c.layer === activeLayer;
      return matchView && matchLayer;
    });
  }, [callouts, view, activeLayer]);

  const pendingCount = annotations.filter((a) => a.status === 'pending').length;
  const isDarkCanvas = theme === 'dark';
  const studyKind = manifest.kind || 'study';
  const statusPresets = getPresetsForKind(t, studyKind);
  const currentStatusMeta = getStatusMeta(status, t);

  const activeViewDef = useMemo(
    () => manifest.views.find((v) => v.id === view),
    [manifest.views, view]
  );
  const activeLiveUrl = activeViewDef?.liveUrl || (view === 'live' ? manifest.liveUrl : undefined);
  const proxiedLiveUrl = useMemo(() => {
    if (!activeLiveUrl) return undefined;
    if (activeLiveUrl.startsWith('/_local/') || activeLiveUrl.startsWith('/_live/')) {
      return activeLiveUrl;
    }
    try {
      const u = new URL(activeLiveUrl);
      if (u.protocol === 'file:') {
        const fileName = u.pathname.split('/').pop() || 'index.html';
        return `/_local/${manifest.slug}/${fileName}`;
      }
      return `/_live/${manifest.slug}${u.pathname}${u.search}${u.hash}`;
    } catch {
      return activeLiveUrl;
    }
  }, [activeLiveUrl, manifest.slug]);
  const iframeKey = `${proxiedLiveUrl}-${iframeNonce}`;
  const canvasLayoutKey = `${windowHeight}:${fullPageHeight}:${windowWidth}:${view}:${iframeKey}`;

  const handleChangeStatus = async (next: StudyStatus) => {
    setStatus(next);
    setStatusMenuOpen(false);
    await fetch(`/api/studies/${manifest.slug}/manifest`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    }).catch(() => {});
  };

  const handleUpdateCallout = async (id: string, patch: { title: string; note: string }) => {
    const res = await fetch(`/api/studies/${manifest.slug}/callouts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.callouts) setCallouts(data.callouts);
    }
  };

  const handleFocusCalloutFromDoc = (item: CalloutItem) => {
    setMode('spec');
    if (item.views && item.views.length > 0 && !item.views.includes(view)) {
      setView(item.views[0]);
    }
    if (activeLayer !== 'all' && activeLayer !== item.layer) {
      setActiveLayer('all');
    }
    setHoverCalloutId(item.id);
    setTimeout(() => {
      setHoverCalloutId((prev) => (prev === item.id ? null : prev));
    }, 2200);
  };

  const handleCreateAnnotation = async (payload: {
    view: string;
    selector: string;
    targetLabel: string;
    xPct: number;
    yPct: number;
    docX?: number;
    docY?: number;
    elXPct?: number;
    elYPct?: number;
    scrollY?: number;
    tag: AnnotationTag;
    note: string;
  }) => {
    const res = await fetch(`/api/studies/${manifest.slug}/annotations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setAnnotations(data.annotations);
      setSelectedAnnId(data.annotation.id);
    }
  };

  const handleToggleStatus = async (item: AnnotationItem) => {
    const nextStatus = item.status === 'resolved' ? 'pending' : 'resolved';
    const res = await fetch(`/api/studies/${manifest.slug}/annotations/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setAnnotations(data.annotations);
    }
  };

  const handleDeleteAnnotation = async (id: string) => {
    const res = await fetch(`/api/studies/${manifest.slug}/annotations/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      setAnnotations(data.annotations);
      if (selectedAnnId === id) setSelectedAnnId(null);
    }
  };

  const handleHeightResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setFullPageHeight(false);
    setIsResizingHeight(true);
    resizeStartRef.current = {
      clientY: e.clientY,
      startHeight: windowHeight,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHeightResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingHeight || !resizeStartRef.current) return;
    e.stopPropagation();
    const dy = (e.clientY - resizeStartRef.current.clientY) / (zoom > 0 ? zoom : 1);
    const next = Math.round(Math.max(460, Math.min(3600, resizeStartRef.current.startHeight + dy)));
    setWindowHeight(next);
  };

  const handleHeightResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingHeight) return;
    setIsResizingHeight(false);
    resizeStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleToggleFullPageHeight = () => {
    if (fullPageHeight) {
      setFullPageHeight(false);
      setWindowHeight(820);
      setPan((prev) => ({ x: prev.x, y: -12 }));
      return;
    }
    let nextHeight = 1400;
    const iframeEl = iframeRef.current;
    if (iframeEl) {
      try {
        const doc = iframeEl.contentDocument;
        let maxH = Math.max(
          doc?.documentElement?.scrollHeight ?? 0,
          doc?.body?.scrollHeight ?? 0
        );
        // Also inspect inner scroll containers (e.g. app shells with height: 100% + overflow-y: auto)
        if (doc?.body) {
          const candidates = doc.body.querySelectorAll('main, section, div, aside');
          const limit = Math.min(candidates.length, 160);
          for (let i = 0; i < limit; i++) {
            const el = candidates[i] as HTMLElement;
            if (el.scrollHeight > el.clientHeight + 24 && el.clientHeight > 120) {
              const rect = el.getBoundingClientRect();
              const expanded = Math.round(rect.top + el.scrollHeight + 24);
              if (expanded > maxH) maxH = expanded;
            }
          }
        }
        if (maxH > 460) {
          nextHeight = Math.min(4800, maxH + 36);
        }
      } catch {
        // ignore cross-origin
      }
    }
    setWindowHeight(nextHeight);
    setFullPageHeight(true);
    // Keep the top edge of the tall window visible inside the viewport instead of centering it off-screen
    const vp = viewportRef.current;
    if (vp) {
      const vpH = vp.clientHeight;
      const scaledH = nextHeight * zoom;
      if (scaledH > vpH - 140) {
        const desiredPanY = Math.round((scaledH - vpH) / 2 + 72);
        setPan((prev) => ({ x: prev.x, y: desiredPanY }));
      }
    }
  };

  const handleIframeLoad = () => {
    const iframeEl = iframeRef.current;
    if (!iframeEl) return;
    try {
      const doc = iframeEl.contentDocument;
      const iconLink = doc?.querySelector(
        'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
      ) as HTMLLinkElement | null;
      const rawHref = iconLink?.getAttribute('href');
      if (rawHref) {
        if (rawHref.startsWith('http://') || rawHref.startsWith('https://') || rawHref.startsWith('data:')) {
          setLiveFavicon(rawHref);
        } else {
          const normalized = rawHref.startsWith('/') ? rawHref : `/${rawHref}`;
          setLiveFavicon(`/_live/${manifest.slug}${normalized}`);
        }
        return;
      }
    } catch {
      // ignore cross-origin
    }
    setLiveFavicon(`/_live/${manifest.slug}/favicon.ico`);
  };

  const handleOpenDesign = async () => {
    await fetch('/api/open-local', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relativePath: manifest.designFile || manifest.slug }),
    }).catch(() => {});
  };

  const miniBox = useMemo(() => {
    const scale = 0.045;
    const w = Math.max(18, Math.min(84, (900 / zoom) * scale));
    const h = Math.max(12, Math.min(52, (600 / zoom) * scale));
    const cx = 56 - pan.x * 0.025;
    const cy = 34 - pan.y * 0.025;
    return {
      left: Math.max(4, Math.min(112 - w - 4, cx - w / 2)),
      top: Math.max(4, Math.min(68 - h - 4, cy - h / 2)),
      width: w,
      height: h,
    };
  }, [pan, zoom]);

  // Scalable dock logic: collapse into compact upward dropdown when > 3 items or combined > 5
  const compactViews =
    manifest.views.length > 3 ||
    (mode === 'spec' && manifest.views.length + calloutLayers.length > 5);
  const compactLayers =
    calloutLayers.length > 3 ||
    (mode === 'spec' && manifest.views.length + calloutLayers.length > 5);

  const currentViewLabel =
    manifest.views.find((v) => v.id === view)?.label ?? view;
  const currentLayerLabel =
    activeLayer === 'all'
      ? t('stage.allCalloutsCount', { count: callouts.length })
      : calloutLayers.find((l) => l.id === activeLayer)?.label ?? activeLayer;

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden transition-colors duration-200 studio-canvas"
    >
      {/* Top minimal floating header */}
      <header
        data-floating-ui="true"
        className="relative z-30 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b px-4 py-0.5 backdrop-blur-md sm:flex-nowrap border-(--cl-border) bg-(--cl-surface)"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-(--cl-radius-control) px-2 py-1 text-(length:--cl-font-body) font-medium transition text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <BrandLogo size={18} className="shrink-0" />
            <span>{t('stage.backGallery')}</span>
          </button>
          <span className="h-3.5 w-px bg-(--cl-border-strong)" />

          <h1 className="truncate text-(length:--cl-font-body) font-semibold tracking-tight">{manifest.title}</h1>

          {/* Interactive Status Switcher (persists to manifest.json) */}
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              className="inline-flex h-7 max-w-36 items-center gap-1.5 rounded-(--cl-radius-control) border px-2.5 text-(length:--cl-font-body) font-medium transition border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)"
              title={t('stage.statusSwitchTitle')}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${currentStatusMeta.dot}`} />
              <span className="truncate">{currentStatusMeta.label}</span>
              <ChevronDown className="h-3 w-3 shrink-0 text-(color:--cl-text-subtle)" />
            </button>

            {statusMenuOpen && (
              <div
                className="absolute left-0 top-8 z-50 w-76 rounded-(--cl-radius-window) border p-1.5 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
              >
                <div className="px-2.5 py-1.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle)">
                  {t(studyKind === 'upgrade' ? 'stage.statusMenuUpgrade' : 'stage.statusMenuStudy')}
                </div>
                {statusPresets.map((opt) => {
                  const isCurrent = normalizeStatus(status) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => void handleChangeStatus(opt.value)}
                      className={`flex w-full items-start gap-2.5 rounded-(--cl-radius-control) px-2.5 py-1.5 text-left transition ${
                        isCurrent
                          ? 'bg-(--cl-hover)'
                          : 'hover:bg-(--cl-hover)'
                      }`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${opt.dot}`} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-(length:--cl-font-body) font-semibold">
                          <span>{opt.label}</span>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-(color:--cl-success-text)" />}
                        </div>
                        <p className="mt-0.5 text-(length:--cl-font-caption) leading-snug text-(color:--cl-text-subtle)">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
                {/* Custom status input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = customStatusInput.trim();
                    if (!trimmed) return;
                    setCustomStatusInput('');
                    void handleChangeStatus(trimmed);
                  }}
                  className="mt-1.5 flex items-center gap-1.5 border-t border-(--cl-border) px-2 pt-2"
                >
                  <input
                    type="text"
                    value={customStatusInput}
                    onChange={(e) => setCustomStatusInput(e.target.value)}
                    placeholder={t('stage.statusCustomPlaceholder')}
                    className="flex-1 rounded-md border px-2 py-1 text-(length:--cl-font-caption) outline-none border-(--cl-border-strong) bg-(--cl-bg) placeholder:text-(color:--cl-text-subtle) focus:border-(--cl-accent)"
                  />
                  <button
                    type="submit"
                    disabled={!customStatusInput.trim()}
                    className="rounded-md bg-(--cl-inverse) px-2 py-1 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) disabled:opacity-35"
                  >
                    {t('stage.statusApply')}
                  </button>
                </form>
                <div className="mt-1.5 border-t border-(--cl-border) px-2.5 py-1.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                  {t('stage.progressLabel')}{' '}
                  {t(shots.length > 0 ? 'stage.progressShotsDone' : 'stage.progressShotsEmpty')} ·{' '}
                  {t(callouts.length > 0 ? 'stage.progressCalloutsDone' : 'stage.progressCalloutsEmpty', { count: callouts.length })} ·{' '}
                  {t(study.designSystem ? 'stage.progressSystemDone' : 'stage.progressSystemEmpty')} ·{' '}
                  {t(pendingCount === 0 ? 'stage.progressInboxClear' : 'stage.progressInboxPending', { count: pendingCount })}
                </div>
              </div>
            )}
          </div>

          {/* Spec Doc & Design System Drawer Toggle */}
          <button
            type="button"
            onClick={() => setDocDrawerOpen((v) => !v)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-(--cl-radius-control) border px-2.5 text-(length:--cl-font-body) font-medium transition ${
              docDrawerOpen
                ? 'border-(--cl-danger)/40 bg-(--cl-danger)/12 text-(color:--cl-danger-text)'
                : 'border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)'
            }`}
            title={t('stage.docsOpenTitle')}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">{t('stage.docsButton')}</span>
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {/* Width presets */}
          <div
            className="hidden h-7 items-center rounded-(--cl-radius-control) border p-0.5 text-(length:--cl-font-caption) lg:flex border-(--cl-border) bg-(--cl-surface)"
          >
            {[920, 1080, 1220].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowWidth(w)}
                className={`flex h-full items-center rounded-md px-2 font-mono transition ${
                  windowWidth === w
                    ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text)'
                    : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Window Focus Simulator */}
          <button
            type="button"
            onClick={() => setWindowFocused((v) => !v)}
            className="inline-flex h-7 items-center gap-1 rounded-(--cl-radius-control) border px-2 text-(length:--cl-font-body) transition border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)"
            title={t('stage.focusToggleTitle')}
          >
            {windowFocused ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-(color:--cl-text-subtle)" />
            )}
            <span className="hidden sm:inline">{t(windowFocused ? 'stage.focused' : 'stage.blurred')}</span>
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-(--cl-radius-control) border transition border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)"
            title={t('stage.themeToggleTitle')}
            aria-label={t('stage.themeToggleTitle')}
          >
            {isDarkCanvas ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Open local design / pen.dev folder */}
          <button
            type="button"
            onClick={() => void handleOpenDesign()}
            className="inline-flex h-7 items-center gap-1 rounded-(--cl-radius-control) border px-2 text-(length:--cl-font-body) transition border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)"
            title={t('stage.openDesignTitle')}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('stage.designLabel')}</span>
          </button>

          {/* Annotation drawer toggle */}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-(--cl-radius-control) border px-2.5 text-(length:--cl-font-body) font-medium transition ${
              drawerOpen
                ? 'border-(--cl-accent)/40 bg-(--cl-accent-soft) text-(color:--cl-accent-text)'
                : 'border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)'
            }`}
          >
            <span>{t('stage.inboxButton')}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-(length:--cl-font-caption) ${
                pendingCount > 0
                  ? 'bg-(--cl-danger-text) text-(color:--cl-inverse-text)'
                  : 'bg-(--cl-hover) text-(color:--cl-text-subtle)'
              }`}
            >
              {pendingCount > 0 ? pendingCount : annotations.length}
            </span>
          </button>
          <LocaleToggle className="h-7" />
        </div>
      </header>

      {/* Infinite Pan & Zoom Canvas Viewport */}
      <main
        ref={viewportRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className={`relative flex flex-1 items-center justify-center overflow-hidden ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
          className="relative flex items-center justify-center"
        >
          <div
            ref={stageRef}
            className="relative flex items-start justify-center gap-10 px-64 py-36"
          >
            {/* Side-by-Side Reference Screenshot Card */}
            {isSideBySide && (
              <div data-specimen-frame="true" className="flex cursor-default flex-col gap-2.5">
                <div className="flex items-center justify-between px-1 text-(length:--cl-font-body)">
                  <span className="inline-flex items-center gap-1.5 font-medium text-(color:--cl-text-subtle)">
                    <ImageIcon className="h-3.5 w-3.5" />
                    {t('stage.referenceShot')}
                  </span>
                  <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                    {shots.find((s) => s.url === activeShotUrl)?.filename}
                  </span>
                </div>
                <div
                  className="overflow-hidden rounded-(--cl-radius-window) ring-1 ring-(--cl-border) shadow-(--cl-shadow-window)"
                  style={{ width: windowWidth }}
                >
                  <img
                    src={activeShotUrl}
                    alt={t('stage.shotAlt')}
                    draggable={false}
                    className="block w-full select-none"
                  />
                </div>
              </div>
            )}

            {/* Live Specimen Window Column */}
            <div className="flex flex-col gap-2.5">
              {isSideBySide && (
                <div className="flex items-center justify-between px-1 text-(length:--cl-font-body)">
                  <span className="inline-flex items-center gap-1.5 font-medium text-(color:--cl-text-subtle)">
                    <Columns2 className="h-3.5 w-3.5" />
                    {t('stage.liveReplica')}
                  </span>
                  <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                    {windowWidth}px · {t(isDarkCanvas ? 'stage.themeDark' : 'stage.themeLight')}
                  </span>
                </div>
              )}

              <div
                ref={windowRef}
                data-specimen-frame="true"
                className={`relative overflow-hidden rounded-(--cl-radius-window) transition-shadow duration-200 ${
                  spacePressed ? 'pointer-events-none' : 'cursor-default'
                } ring-1 ring-(--cl-border) shadow-(--cl-shadow-window)`}
                style={{ width: windowWidth }}
              >
                {activeLiveUrl ? (
                  <div
                    className="flex flex-col bg-(--cl-surface-solid)"
                    style={{ height: windowHeight }}
                  >
                    <div
                      data-annotation-ui="true"
                      className="flex h-8 shrink-0 items-center justify-between border-b px-3 text-(length:--cl-font-caption) border-(--cl-border) bg-(--cl-surface-solid) text-(color:--cl-text-subtle)"
                    >
                      <div className="flex items-center gap-2 font-mono">
                        {liveFavicon ? (
                          <img
                            src={liveFavicon}
                            alt=""
                            onError={() => setLiveFavicon(null)}
                            className="h-3.5 w-3.5 shrink-0 rounded-[2px] object-contain"
                          />
                        ) : (
                          <Globe className="h-3 w-3 text-(color:--cl-success-text)" />
                        )}
                        <span>{activeLiveUrl}</span>
                        <span className="text-(color:--cl-text-subtle)">
                          {windowWidth}×{windowHeight}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleToggleFullPageHeight}
                          className={`rounded px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium transition ${
                            fullPageHeight
                              ? 'bg-(--cl-accent-soft) text-(color:--cl-accent-text)'
                              : 'hover:bg-(--cl-hover)'
                          }`}
                          title={t('stage.expandPageTitle')}
                        >
                          {t(fullPageHeight ? 'stage.restoreHeight' : 'stage.expandPage')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIframeNonce((n) => n + 1)}
                          className="rounded p-1 hover:bg-(--cl-hover)"
                          title={t('stage.refreshPreviewTitle')}
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <iframe
                      ref={iframeRef}
                      data-live-specimen
                      key={iframeKey}
                      src={proxiedLiveUrl}
                      onLoad={handleIframeLoad}
                      title={manifest.title}
                      className={`w-full flex-1 border-0 ${
                        mode === 'annotate' || isResizingHeight ? 'pointer-events-none' : ''
                      }`}
                    />
                  </div>
                ) : SpecimenComp ? (
                  <div data-specimen-content={theme}>
                    <SpecimenComp
                      view={view}
                      theme={theme}
                      tokens={tokens}
                      windowFocused={windowFocused}
                    />
                  </div>
                ) : (
                  <div className="flex h-[620px] items-center justify-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                    {t('stage.loadingSpecimen')}
                  </div>
                )}

                {/* Overlay / Difference Screenshot Layer */}
                {mode === 'diff' && diffLayout !== 'side-by-side' && activeShotUrl && (
                  <img
                    src={activeShotUrl}
                    alt={t('stage.overlayAlt')}
                    draggable={false}
                    className="pointer-events-none absolute inset-0 z-25 h-full w-full object-contain object-top"
                    style={{
                      opacity: diffOpacity,
                      mixBlendMode: diffLayout === 'difference' ? 'difference' : 'normal',
                    }}
                  />
                )}

                {/* Live DOM Annotation Layer */}
                <AnnotationLayer
                  windowRef={windowRef}
                  viewportRef={viewportRef}
                  iframeRef={activeLiveUrl ? iframeRef : undefined}
                  iframeKey={iframeKey}
                  active={mode === 'annotate'}
                  suspended={spacePressed}
                  showPins={mode === 'annotate' || drawerOpen}
                  view={view}
                  zoom={zoom}
                  pan={pan}
                  annotations={annotations}
                  selectedId={selectedAnnId}
                  onSelectId={setSelectedAnnId}
                  onCreate={handleCreateAnnotation}
                  onToggleStatus={handleToggleStatus}
                  onDelete={handleDeleteAnnotation}
                />
              </div>

              {/* Bottom-edge drag handle to freely resize Live URL height */}
              {activeLiveUrl && (
                <div
                  data-floating-ui="true"
                  onPointerDown={handleHeightResizeStart}
                  onPointerMove={handleHeightResizeMove}
                  onPointerUp={handleHeightResizeEnd}
                  onPointerCancel={handleHeightResizeEnd}
                  title={t('stage.resizeHeightTitle')}
                  className="group relative -mt-1 flex h-4 cursor-ns-resize items-center justify-center"
                >
                  <div
                    className={`h-1 w-16 rounded-full transition-all ${
                      isResizingHeight
                        ? 'w-28 bg-(--cl-accent)'
                        : 'bg-(--cl-border-strong) group-hover:w-24 group-hover:bg-(--cl-text-faint)'
                    }`}
                  />
                  {isResizingHeight && (
                    <span className="absolute top-4 rounded-md bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)">
                      {windowWidth} × {windowHeight}px
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Ian-style Anti-Overlap Spatial Spec Callout Overlay (with inline edit & copy) */}
            {mode === 'spec' && (
              <CalloutOverlay
                stageRef={stageRef}
                windowRef={windowRef}
                iframeRef={activeLiveUrl ? iframeRef : undefined}
                callouts={visibleCallouts}
                activeId={hoverCalloutId}
                onHoverId={setHoverCalloutId}
                onUpdateCallout={handleUpdateCallout}
                zoom={zoom}
                layoutKey={canvasLayoutKey}
              />
            )}
          </div>
        </div>
      </main>

      {/* Left-side Combined Spec Doc & Design System Drawer */}
      <SpecDocDrawer
        open={docDrawerOpen}
        onClose={() => setDocDrawerOpen(false)}
        studyTitle={manifest.title}
        callouts={callouts}
        designSystem={study.designSystem}
                onFocusCallout={handleFocusCalloutFromDoc}
        onUpdateCallout={handleUpdateCallout}
      />

      {/* Diff Control Popover */}
      {mode === 'diff' && (
        <div
          data-floating-ui="true"
          className="fixed right-5 top-16 z-30 w-68 rounded-(--cl-radius-panel) border p-3.5 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
        >
          <div className="mb-2.5 flex items-center justify-between text-(length:--cl-font-body) font-semibold">
            <span>{t('stage.diffTitle')}</span>
            <ImageIcon className="h-3.5 w-3.5 text-(color:--cl-text-subtle)" />
          </div>
          {shots.length === 0 ? (
            <p className="text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text-subtle)">
              {t('stage.diffEmpty', { path: `studies/${manifest.slug}/shots/` })}
            </p>
          ) : (
            <div className="space-y-3">
              <div
                className="grid grid-cols-3 gap-1 rounded-(--cl-radius-control) border p-0.5 text-(length:--cl-font-caption) font-medium border-(--cl-border) bg-(--cl-surface)"
              >
                {(
                  [
                    { id: 'side-by-side', label: t('stage.diffSideBySide') },
                    { id: 'overlay', label: t('stage.diffOverlay') },
                    { id: 'difference', label: t('stage.diffDifference') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDiffLayout(opt.id)}
                    className={`rounded-md py-1 transition ${
                      diffLayout === opt.id
                        ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text) shadow-(--cl-shadow-small)'
                        : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                value={activeShotUrl}
                onChange={(e) => setActiveShotUrl(e.target.value)}
                className="w-full rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-transparent px-2 py-1 text-(length:--cl-font-body)"
              >
                {shots.map((s) => (
                  <option key={s.filename} value={s.url} className="text-(color:--cl-text)">
                    {s.filename}
                  </option>
                ))}
              </select>

              {diffLayout !== 'side-by-side' && (
                <div>
                  <div className="mb-1 flex justify-between text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                    <span>{t('stage.diffOpacity')}</span>
                    <span className="font-mono">{Math.round(diffOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={diffOpacity}
                    onChange={(e) => setDiffOpacity(Number(e.target.value))}
                    className="w-full accent-(--cl-accent)"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Token Bench Popover */}
      {mode === 'bench' && (
        <div
          data-floating-ui="true"
          className="fixed right-5 top-16 z-30 w-68 rounded-(--cl-radius-panel) border p-3.5 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-(length:--cl-font-body) font-semibold">{t('stage.benchTitle')}</span>
            <button
              type="button"
              onClick={() => setTokens(defaultTokens)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            >
              <RotateCcw className="h-3 w-3" />
              {t('stage.benchReset')}
            </button>
          </div>
          {(manifest.tokens ?? []).length === 0 ? (
            <p className="text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('stage.benchEmpty')}
            </p>
          ) : (
            <div className="space-y-3">
              {(manifest.tokens ?? []).map((ctrl) => {
                const val = tokens[ctrl.key] ?? ctrl.defaultValue;
                return (
                  <div key={ctrl.key}>
                    <div className="mb-1 flex items-center justify-between text-(length:--cl-font-body)">
                      <span className="text-(color:--cl-text-subtle)">{ctrl.label}</span>
                      <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                        {val}
                        {ctrl.unit || ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) =>
                        setTokens((prev) => ({
                          ...prev,
                          [ctrl.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-(--cl-danger)"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Right-side Annotation Inbox Drawer */}
      {drawerOpen && (
        <aside
          data-floating-ui="true"
          className="fixed bottom-32 right-5 top-16 z-35 flex w-80 flex-col rounded-(--cl-radius-panel) border shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
        >
          <div className="flex items-center justify-between border-b border-(--cl-border) px-4 py-3">
            <div>
              <div className="text-(length:--cl-font-body) font-semibold">{t('stage.inboxTitle')}</div>
              <div className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                {t('stage.inboxCliHint')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={t('app.close')}
              className="rounded-md p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {annotations.length === 0 ? (
              <div className="py-12 text-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                {t('stage.inboxEmpty')}
              </div>
            ) : (
              annotations.map((ann, idx) => (
                <div
                  key={ann.id}
                  onClick={() => {
                    setView(ann.view);
                    setSelectedAnnId(ann.id);
                  }}
                  className={`cursor-pointer rounded-(--cl-radius-window) border p-2.5 transition ${
                    selectedAnnId === ann.id
                      ? 'border-(--cl-accent)/60 bg-(--cl-accent-soft)'
                      : 'border-(--cl-border) hover:border-(--cl-border-strong)'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-(length:--cl-font-caption)">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-(length:--cl-font-caption) font-bold text-(color:--cl-inverse-text) ${
                          ann.status === 'resolved' ? 'bg-(--cl-success-text)' : 'bg-(--cl-danger-text)'
                        }`}
                      >
                        {ann.status === 'resolved' ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                      </span>
                      <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{ann.view}</span>
                    </div>
                    <span className="text-(color:--cl-text-subtle)">{t(annotationTagKeys[ann.tag] ?? annotationTagKeys.tweak)}</span>
                  </div>
                  <p className="text-(length:--cl-font-body) leading-relaxed">{ann.note}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Artideck-style Bottom-Right Minimap & Zoom Control */}
      <div
        data-floating-ui="true"
        className="fixed bottom-5 right-5 z-40 flex flex-col overflow-hidden rounded-(--cl-radius-window) border shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
      >
        <div
          onClick={() => fitToScreen()}
          title={t('stage.minimapFitTitle')}
          className="relative h-[68px] w-[112px] cursor-pointer overflow-hidden border-b border-(--cl-border) bg-(--cl-info)/8"
        >
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-(--cl-info)/55 bg-(--cl-info)/25"
            style={{
              width: isSideBySide ? 54 : 34,
              height: 22,
            }}
          />
          <div
            className="absolute rounded-[2px] border border-(--cl-info)/75 bg-(--cl-info)/15 transition-all duration-75"
            style={{
              left: miniBox.left,
              top: miniBox.top,
              width: miniBox.width,
              height: miniBox.height,
            }}
          />
        </div>

        <div className="flex items-center justify-between px-1.5 py-1 text-(length:--cl-font-caption)">
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - 0.1))}
            className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            title={t('stage.zoomOutTitle').replace('⌘', '')}
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="rounded px-1 font-mono font-medium text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            title={t('stage.zoomResetTitle').replace('⌘', '')}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + 0.1))}
            className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            title={t('stage.zoomInTitle').replace('⌘', '')}
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => fitToScreen()}
            className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            title={t('stage.zoomFitTitle')}
          >
            <Maximize className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Scalable Floating Two-Row Bottom Pill Dock */}
      <div
        data-floating-ui="true"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
      >
        <div
          className="pointer-events-auto relative flex max-w-[min(92vw,680px)] flex-col items-center gap-1.5 rounded-(--cl-radius-panel) border p-1.5 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
        >
          {/* Top contextual row: Auto-collapses into upward Popovers when items > 3 or combined > 5 */}
          {(manifest.views.length > 1 || (mode === 'spec' && calloutLayers.length > 0)) && (
            <div className="flex w-full items-center justify-center gap-1.5 border-b border-(--cl-border) px-1 pb-1.5">
              {/* View Switcher (inline pills or compact upward popover) */}
              {manifest.views.length > 1 &&
                (compactViews ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setDockPopover((p) => (p === 'views' ? null : 'views'))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-(--cl-radius-control) px-2.5 py-1 text-(length:--cl-font-body) font-medium transition ${
                        dockPopover === 'views'
                          ? 'bg-(--cl-hover) text-(color:--cl-text)'
                          : 'bg-(--cl-hover) hover:bg-(--cl-bg)'
                      }`}
                    >
                      <span className="text-(color:--cl-text-subtle)">{t('stage.dockViews')}</span>
                      <span>{currentViewLabel}</span>
                      <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                        ({manifest.views.length})
                      </span>
                      <ChevronDown className="h-3 w-3 text-(color:--cl-text-subtle)" />
                    </button>

                    {dockPopover === 'views' && (
                      <div
                        className="absolute bottom-10 left-0 z-50 max-h-64 w-56 overflow-y-auto rounded-(--cl-radius-window) border p-1 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
                      >
                        {manifest.views.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setView(v.id);
                              setDockPopover(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-(--cl-radius-control) px-2.5 py-1.5 text-left text-(length:--cl-font-body) transition ${
                              view === v.id
                                ? 'bg-(--cl-hover) font-medium text-(color:--cl-text)'
                                : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                            }`}
                          >
                            <span className="truncate">{v.label}</span>
                            {view === v.id && <Check className="h-3.5 w-3.5 text-(color:--cl-accent-text)" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-0.5">
                    {manifest.views.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setView(v.id)}
                        className={`rounded-(--cl-radius-control) px-2.5 py-1 text-(length:--cl-font-body) font-medium transition ${
                          view === v.id
                            ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text)'
                            : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                ))}

              {/* Callout Layer Filter (inline pills or compact upward popover) */}
              {mode === 'spec' && calloutLayers.length > 0 && (
                <>
                  {manifest.views.length > 1 && (
                    <span className="h-3 w-px bg-(--cl-border-strong)" />
                  )}
                  {compactLayers ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setDockPopover((p) => (p === 'layers' ? null : 'layers'))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-(--cl-radius-control) px-2.5 py-1 text-(length:--cl-font-body) font-medium transition ${
                          activeLayer !== 'all' || dockPopover === 'layers'
                            ? 'bg-(--cl-danger)/15 text-(color:--cl-danger-text)'
                            : 'bg-(--cl-hover) hover:bg-(--cl-bg)'
                        }`}
                      >
                        <span className="text-(color:--cl-text-subtle)">{t('stage.dockCallouts')}</span>
                        <span>{currentLayerLabel}</span>
                        <ChevronDown className="h-3 w-3 text-(color:--cl-text-subtle)" />
                      </button>

                      {dockPopover === 'layers' && (
                        <div
                          className="absolute bottom-10 right-0 z-50 max-h-64 w-52 overflow-y-auto rounded-(--cl-radius-window) border p-1 shadow-(--cl-shadow-float) backdrop-blur-xl border-(--cl-border) bg-(--cl-surface)"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLayer('all');
                              setDockPopover(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-(--cl-radius-control) px-2.5 py-1.5 text-left text-(length:--cl-font-body) ${
                              activeLayer === 'all'
                                ? 'bg-(--cl-danger)/12 font-medium text-(color:--cl-danger-text)'
                                : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover)'
                            }`}
                          >
                            <span>{t('stage.allCalloutsCount', { count: callouts.length })}</span>
                            {activeLayer === 'all' && <Check className="h-3.5 w-3.5" />}
                          </button>
                          {calloutLayers.map((l) => {
                            const count = callouts.filter((c) => c.layer === l.id).length;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => {
                                  setActiveLayer(l.id);
                                  setDockPopover(null);
                                }}
                                className={`flex w-full items-center justify-between rounded-(--cl-radius-control) px-2.5 py-1.5 text-left text-(length:--cl-font-body) ${
                                  activeLayer === l.id
                                    ? 'bg-(--cl-danger)/12 font-medium text-(color:--cl-danger-text)'
                                    : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover)'
                                }`}
                              >
                                <span className="truncate">{l.label}</span>
                                <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{count}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setActiveLayer('all')}
                        className={`rounded-(--cl-radius-control) px-2 py-1 text-(length:--cl-font-caption) transition ${
                          activeLayer === 'all'
                            ? 'bg-(--cl-danger)/15 font-medium text-(color:--cl-danger-text)'
                            : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                        }`}
                      >
                        {t('stage.allCallouts')}
                      </button>
                      {calloutLayers.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setActiveLayer(l.id)}
                          className={`rounded-(--cl-radius-control) px-2 py-1 text-(length:--cl-font-caption) transition ${
                            activeLayer === l.id
                              ? 'bg-(--cl-danger)/15 font-medium text-(color:--cl-danger-text)'
                              : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Bottom primary row: 5 stage modes */}
          <div className="flex items-center gap-1">
            {[
              { id: 'interact' as const, label: t('stage.modeInteract'), icon: MousePointer2, keyHint: t('stage.modeKeyInteract') },
              { id: 'spec' as const, label: t('stage.modeSpec'), icon: Layers, keyHint: t('stage.modeKeySpec') },
              { id: 'annotate' as const, label: t('stage.modeAnnotate'), icon: MessageSquarePlus, keyHint: t('stage.modeKeyAnnotate') },
              { id: 'diff' as const, label: t('stage.modeDiff'), icon: ImageIcon, keyHint: t('stage.modeKeyDiff') },
              { id: 'bench' as const, label: t('stage.modeBench'), icon: Sliders, keyHint: t('stage.modeKeyBench') },
            ].map((item) => {
              const Icon = item.icon;
              const isOn = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMode(item.id);
                    setDockPopover(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-(--cl-radius-window) px-3 py-1.5 text-(length:--cl-font-body) font-medium transition ${
                    isOn
                      ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text) shadow-(--cl-shadow-small)'
                      : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  <span className="hidden font-mono text-(length:--cl-font-caption) sm:inline">
                    {item.keyHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
