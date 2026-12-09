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
import { getPresetsForKind, getStatusMeta, normalizeStatus } from '../lib/status';
import { CalloutOverlay } from './CalloutOverlay';
import { AnnotationLayer } from './AnnotationLayer';
import { SpecDocDrawer } from './SpecDocDrawer';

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
    (sideBySideOverride?: boolean) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vpW = vp.clientWidth;
      const vpH = vp.clientHeight;
      const sbs = sideBySideOverride ?? isSideBySide;
      const contentW = sbs ? windowWidth * 2 + 120 : windowWidth + (mode === 'spec' ? 540 : 120);
      const contentH = 660 + (mode === 'spec' ? 320 : 160);
      const scale = clampZoom(Math.min((vpW - 80) / contentW, (vpH - 140) / contentH, 1));
      setZoom(scale);
      setPan({ x: 0, y: -12 });
    },
    [isSideBySide, windowWidth, mode]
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
      const el = target as HTMLElement | null;
      return Boolean(
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key === 'Escape') {
        setDockPopover(null);
        setStatusMenuOpen(false);
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom((z) => clampZoom(z + 0.1));
        } else if (e.key === '-') {
          e.preventDefault();
          setZoom((z) => clampZoom(z - 0.1));
        } else if (e.key === '0') {
          e.preventDefault();
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }
        return;
      }

      if (e.altKey) return;
      if (e.key === '1') setMode('interact');
      else if (e.key === '2') setMode('spec');
      else if (e.key === '3') setMode('annotate');
      else if (e.key === '4') setMode('diff');
      else if (e.key === '5') setMode('bench');
      else if (e.key === 'd' || e.key === 'D') setDocDrawerOpen((v) => !v);
      else if (e.key === 'f' || e.key === 'F') fitToScreen();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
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
  const statusPresets = useMemo(() => getPresetsForKind(studyKind), [studyKind]);
  const currentStatusMeta = useMemo(() => getStatusMeta(status), [status]);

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
      return;
    }
    const iframeEl = iframeRef.current;
    if (iframeEl) {
      try {
        const doc = iframeEl.contentDocument;
        const h = Math.max(
          doc?.documentElement?.scrollHeight ?? 0,
          doc?.body?.scrollHeight ?? 0
        );
        if (h > 460) {
          setWindowHeight(Math.min(4800, h + 36));
          setFullPageHeight(true);
          return;
        }
      } catch {
        // ignore cross-origin
      }
    }
    setWindowHeight(1400);
    setFullPageHeight(true);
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
      ? `全部标注 (${callouts.length})`
      : calloutLayers.find((l) => l.id === activeLayer)?.label ?? activeLayer;

  return (
    <div
      className={`relative flex h-screen flex-col overflow-hidden transition-colors duration-200 ${
        isDarkCanvas ? 'studio-canvas-dark text-zinc-100' : 'studio-canvas text-zinc-900'
      }`}
    >
      {/* Top minimal floating header */}
      <header
        data-floating-ui="true"
        className={`relative z-30 flex h-12 shrink-0 items-center justify-between border-b px-4 backdrop-blur-md ${
          isDarkCanvas
            ? 'border-white/[0.07] bg-[#0e1013]/85'
            : 'border-zinc-900/[0.07] bg-[#f1f2f4]/85'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium transition ${
              isDarkCanvas
                ? 'text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-100'
                : 'text-zinc-600 hover:bg-zinc-900/[0.06] hover:text-zinc-900'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>画廊</span>
          </button>
          <span className="h-3.5 w-px bg-current opacity-15" />

          <h1 className="text-[13.5px] font-semibold tracking-tight">{manifest.title}</h1>

          {/* Interactive Status Switcher (persists to manifest.json) */}
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition ${
                isDarkCanvas
                  ? 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/10'
                  : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
              }`}
              title="切换研究阶段（自动写入 manifest.json）"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${currentStatusMeta.dot}`} />
              <span>{currentStatusMeta.label}</span>
              <ChevronDown className="h-3 w-3 opacity-50" />
            </button>

            {statusMenuOpen && (
              <div
                className={`absolute left-0 top-8 z-50 w-76 rounded-xl border p-1.5 shadow-2xl backdrop-blur-xl ${
                  isDarkCanvas
                    ? 'border-white/12 bg-zinc-900/96 text-zinc-100'
                    : 'border-zinc-900/10 bg-white/98 text-zinc-900'
                }`}
              >
                <div className="px-2.5 py-1.5 text-[10.5px] font-medium opacity-50">
                  {studyKind === 'upgrade' ? '项目升级阶段' : '外部拆解阶段'}（支持自定义 · 写入 manifest.json）
                </div>
                {statusPresets.map((opt) => {
                  const isCurrent = normalizeStatus(status) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => void handleChangeStatus(opt.value)}
                      className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition ${
                        isCurrent
                          ? isDarkCanvas
                            ? 'bg-white/10'
                            : 'bg-zinc-100'
                          : 'hover:bg-current/[0.05]'
                      }`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${opt.dot}`} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-[12px] font-semibold">
                          <span>{opt.label}</span>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-snug opacity-60">{opt.desc}</p>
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
                  className="mt-1.5 flex items-center gap-1.5 border-t border-current/10 px-2 pt-2"
                >
                  <input
                    type="text"
                    value={customStatusInput}
                    onChange={(e) => setCustomStatusInput(e.target.value)}
                    placeholder="输入自定义状态，回车保存…"
                    className={`flex-1 rounded-md border px-2 py-1 text-[11px] outline-none ${
                      isDarkCanvas
                        ? 'border-white/15 bg-white/[0.05] text-white placeholder:text-zinc-500 focus:border-indigo-400'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!customStatusInput.trim()}
                    className="rounded-md bg-zinc-900 px-2 py-1 text-[10.5px] font-medium text-white disabled:opacity-35 dark:bg-white dark:text-zinc-950"
                  >
                    设定
                  </button>
                </form>
                <div className="mt-1.5 border-t border-current/10 px-2.5 py-1.5 font-mono text-[10px] opacity-55">
                  进度：{shots.length > 0 ? '✓ 截图' : '○ 截图'} ·{' '}
                  {callouts.length > 0 ? `✓ ${callouts.length} 标注` : '○ 标注'} ·{' '}
                  {study.designSystem ? '✓ 设计系统' : '○ 设计系统'} ·{' '}
                  {pendingCount === 0 ? '✓ 批注清零' : `${pendingCount} 待处理`}
                </div>
              </div>
            )}
          </div>

          {/* Spec Doc & Design System Drawer Toggle */}
          <button
            type="button"
            onClick={() => setDocDrawerOpen((v) => !v)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition ${
              docDrawerOpen
                ? 'border-rose-500/40 bg-rose-500/12 text-rose-500'
                : isDarkCanvas
                  ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                  : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
            }`}
            title="打开标注文档与设计系统规范 (快捷键 D)"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>文档 · 规范</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Width presets */}
          <div
            className={`hidden h-7 items-center rounded-lg border p-0.5 text-[11px] lg:flex ${
              isDarkCanvas ? 'border-white/10 bg-white/[0.04]' : 'border-zinc-900/10 bg-white/70'
            }`}
          >
            {[920, 1080, 1220].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowWidth(w)}
                className={`flex h-full items-center rounded-md px-2 font-mono transition ${
                  windowWidth === w
                    ? isDarkCanvas
                      ? 'bg-white/15 text-white'
                      : 'bg-zinc-900 text-white'
                    : 'opacity-55 hover:opacity-100'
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
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11.5px] transition ${
              isDarkCanvas
                ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
            }`}
            title="模拟 macOS 窗口激活 / 失焦态"
          >
            {windowFocused ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 opacity-60" />
            )}
            <span className="hidden sm:inline">{windowFocused ? '聚焦态' : '失焦态'}</span>
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              isDarkCanvas
                ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
            }`}
            title="切换深浅色"
          >
            {isDarkCanvas ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Open local design / pen.dev folder */}
          <button
            type="button"
            onClick={() => void handleOpenDesign()}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11.5px] transition ${
              isDarkCanvas
                ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
            }`}
            title="在 Finder / pen.dev 中打开设计目录"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.pen</span>
          </button>

          {/* Annotation drawer toggle */}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition ${
              drawerOpen
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-400'
                : isDarkCanvas
                  ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                  : 'border-zinc-900/10 bg-white/80 text-zinc-700 hover:bg-white'
            }`}
          >
            <span>批注清单</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                pendingCount > 0
                  ? 'bg-rose-500 text-white'
                  : isDarkCanvas
                    ? 'bg-white/10 text-zinc-400'
                    : 'bg-zinc-200 text-zinc-600'
              }`}
            >
              {pendingCount > 0 ? pendingCount : annotations.length}
            </span>
          </button>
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
                <div className="flex items-center justify-between px-1 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 font-medium opacity-75">
                    <ImageIcon className="h-3.5 w-3.5" />
                    原版参考图
                  </span>
                  <span className="font-mono text-[11px] opacity-45">
                    {shots.find((s) => s.url === activeShotUrl)?.filename}
                  </span>
                </div>
                <div
                  className={`overflow-hidden rounded-xl ${
                    isDarkCanvas
                      ? 'ring-1 ring-white/[0.12] shadow-[0_28px_80px_-16px_rgba(0,0,0,0.75)]'
                      : 'ring-1 ring-zinc-900/[0.10] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)]'
                  }`}
                  style={{ width: windowWidth }}
                >
                  <img
                    src={activeShotUrl}
                    alt="Original reference screenshot"
                    draggable={false}
                    className="block w-full select-none"
                  />
                </div>
              </div>
            )}

            {/* Live Specimen Window Column */}
            <div className="flex flex-col gap-2.5">
              {isSideBySide && (
                <div className="flex items-center justify-between px-1 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 font-medium opacity-75">
                    <Columns2 className="h-3.5 w-3.5" />
                    实时复刻
                  </span>
                  <span className="font-mono text-[11px] opacity-45">
                    {windowWidth}px · {theme}
                  </span>
                </div>
              )}

              <div
                ref={windowRef}
                data-specimen-frame="true"
                className={`relative overflow-hidden rounded-xl transition-shadow duration-200 ${
                  spacePressed ? 'pointer-events-none' : 'cursor-default'
                } ${
                  isDarkCanvas
                    ? 'ring-1 ring-white/[0.12] shadow-[0_28px_80px_-16px_rgba(0,0,0,0.75)]'
                    : 'ring-1 ring-zinc-900/[0.10] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)]'
                }`}
                style={{ width: windowWidth }}
              >
                {activeLiveUrl ? (
                  <div
                    className="flex flex-col bg-white dark:bg-zinc-950"
                    style={{ height: windowHeight }}
                  >
                    <div
                      className={`flex h-8 shrink-0 items-center justify-between border-b px-3 text-[11px] ${
                        isDarkCanvas
                          ? 'border-white/10 bg-zinc-900 text-zinc-400'
                          : 'border-zinc-200 bg-zinc-100/80 text-zinc-500'
                      }`}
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
                          <Globe className="h-3 w-3 text-emerald-500" />
                        )}
                        <span>{activeLiveUrl}</span>
                        <span className="opacity-45">
                          {windowWidth}×{windowHeight}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleToggleFullPageHeight}
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium transition ${
                            fullPageHeight
                              ? 'bg-indigo-500/15 text-indigo-500'
                              : 'hover:bg-current/10'
                          }`}
                          title="一键展开或还原整页高度"
                        >
                          {fullPageHeight ? '还原高度' : '展开整页'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIframeNonce((n) => n + 1)}
                          className="rounded p-1 hover:bg-current/10"
                          title="刷新实时预览"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <iframe
                      ref={iframeRef}
                      key={`${proxiedLiveUrl}-${iframeNonce}`}
                      src={proxiedLiveUrl}
                      onLoad={handleIframeLoad}
                      title={manifest.title}
                      className={`w-full flex-1 border-0 ${
                        mode === 'annotate' || isResizingHeight ? 'pointer-events-none' : ''
                      }`}
                    />
                  </div>
                ) : SpecimenComp ? (
                  <SpecimenComp
                    view={view}
                    theme={theme}
                    tokens={tokens}
                    windowFocused={windowFocused}
                  />
                ) : (
                  <div className="flex h-[620px] items-center justify-center text-xs opacity-50">
                    加载复刻组件…
                  </div>
                )}

                {/* Overlay / Difference Screenshot Layer */}
                {mode === 'diff' && diffLayout !== 'side-by-side' && activeShotUrl && (
                  <img
                    src={activeShotUrl}
                    alt="Reference screenshot"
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
                  iframeRef={activeLiveUrl ? iframeRef : undefined}
                  active={mode === 'annotate' && !spacePressed}
                  showPins={mode === 'annotate' || drawerOpen}
                  view={view}
                  zoom={zoom}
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
                  title="上下拖拽自由拉伸窗口高度"
                  className="group relative -mt-1 flex h-4 cursor-ns-resize items-center justify-center"
                >
                  <div
                    className={`h-1 w-16 rounded-full transition-all ${
                      isResizingHeight
                        ? 'w-28 bg-indigo-500'
                        : isDarkCanvas
                          ? 'bg-white/20 group-hover:w-24 group-hover:bg-white/45'
                          : 'bg-zinc-900/15 group-hover:w-24 group-hover:bg-zinc-900/35'
                    }`}
                  />
                  {isResizingHeight && (
                    <span className="absolute top-4 rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-[10.5px] text-white shadow-md">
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
                isDarkCanvas={isDarkCanvas}
                zoom={zoom}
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
        isDarkCanvas={isDarkCanvas}
        onFocusCallout={handleFocusCalloutFromDoc}
        onUpdateCallout={handleUpdateCallout}
      />

      {/* Diff Control Popover */}
      {mode === 'diff' && (
        <div
          data-floating-ui="true"
          className={`fixed right-5 top-16 z-30 w-68 rounded-2xl border p-3.5 shadow-xl backdrop-blur-xl ${
            isDarkCanvas
              ? 'border-white/12 bg-zinc-900/90 text-zinc-100'
              : 'border-zinc-900/10 bg-white/92 text-zinc-800'
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between text-[12px] font-semibold">
            <span>参考图对照</span>
            <ImageIcon className="h-3.5 w-3.5 opacity-60" />
          </div>
          {shots.length === 0 ? (
            <p className="text-[11.5px] leading-relaxed opacity-60">
              将原软件截图放入{' '}
              <code className="rounded bg-current/10 px-1 py-0.5 text-[10.5px]">
                studies/{manifest.slug}/shots/
              </code>{' '}
              即可在此并排或叠加对照。
            </p>
          ) : (
            <div className="space-y-3">
              <div
                className={`grid grid-cols-3 gap-1 rounded-lg border p-0.5 text-[11px] font-medium ${
                  isDarkCanvas
                    ? 'border-white/10 bg-white/[0.04]'
                    : 'border-zinc-900/10 bg-zinc-100/80'
                }`}
              >
                {(
                  [
                    { id: 'side-by-side', label: '并排' },
                    { id: 'overlay', label: '叠加' },
                    { id: 'difference', label: '反差' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDiffLayout(opt.id)}
                    className={`rounded-md py-1 transition ${
                      diffLayout === opt.id
                        ? isDarkCanvas
                          ? 'bg-white text-zinc-950 shadow-xs'
                          : 'bg-white text-zinc-900 shadow-xs'
                        : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                value={activeShotUrl}
                onChange={(e) => setActiveShotUrl(e.target.value)}
                className="w-full rounded-lg border border-current/15 bg-transparent px-2 py-1 text-[11.5px]"
              >
                {shots.map((s) => (
                  <option key={s.filename} value={s.url} className="text-zinc-900">
                    {s.filename}
                  </option>
                ))}
              </select>

              {diffLayout !== 'side-by-side' && (
                <div>
                  <div className="mb-1 flex justify-between text-[11px] opacity-70">
                    <span>叠加透明度</span>
                    <span className="font-mono">{Math.round(diffOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={diffOpacity}
                    onChange={(e) => setDiffOpacity(Number(e.target.value))}
                    className="w-full accent-indigo-500"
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
          className={`fixed right-5 top-16 z-30 w-68 rounded-2xl border p-3.5 shadow-xl backdrop-blur-xl ${
            isDarkCanvas
              ? 'border-white/12 bg-zinc-900/90 text-zinc-100'
              : 'border-zinc-900/10 bg-white/92 text-zinc-800'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[12px] font-semibold">实时参数实验台</span>
            <button
              type="button"
              onClick={() => setTokens(defaultTokens)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] opacity-60 hover:bg-current/10 hover:opacity-100"
            >
              <RotateCcw className="h-3 w-3" />
              重置
            </button>
          </div>
          {(manifest.tokens ?? []).length === 0 ? (
            <p className="text-[11.5px] opacity-60">
              在 manifest.json 的 tokens 中添加滑块定义即可实时调参。
            </p>
          ) : (
            <div className="space-y-3">
              {(manifest.tokens ?? []).map((ctrl) => {
                const val = tokens[ctrl.key] ?? ctrl.defaultValue;
                return (
                  <div key={ctrl.key}>
                    <div className="mb-1 flex items-center justify-between text-[11.5px]">
                      <span className="opacity-80">{ctrl.label}</span>
                      <span className="font-mono text-[11px] opacity-60">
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
                      className="w-full accent-rose-500"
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
          className={`fixed bottom-32 right-5 top-16 z-35 flex w-80 flex-col rounded-2xl border shadow-2xl backdrop-blur-xl ${
            isDarkCanvas
              ? 'border-white/12 bg-zinc-900/94 text-zinc-100'
              : 'border-zinc-900/10 bg-white/95 text-zinc-900'
          }`}
        >
          <div className="flex items-center justify-between border-b border-current/10 px-4 py-3">
            <div>
              <div className="text-[12.5px] font-semibold">批注收件箱</div>
              <div className="font-mono text-[10px] opacity-50">
                pnpm study:inbox 供 Agent 读取
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-md p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {annotations.length === 0 ? (
              <div className="py-12 text-center text-[12px] opacity-50">
                切换到底栏「批注」模式，点击活界面任意区域即可留下批注。
              </div>
            ) : (
              annotations.map((ann, idx) => (
                <div
                  key={ann.id}
                  onClick={() => {
                    setView(ann.view);
                    setSelectedAnnId(ann.id);
                  }}
                  className={`cursor-pointer rounded-xl border p-2.5 transition ${
                    selectedAnnId === ann.id
                      ? 'border-indigo-500/60 bg-indigo-500/10'
                      : 'border-current/10 hover:border-current/20'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-bold text-white ${
                          ann.status === 'resolved' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      >
                        {ann.status === 'resolved' ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                      </span>
                      <span className="font-mono text-[10px] opacity-55">{ann.view}</span>
                    </div>
                    <span className="opacity-50">{ann.tag}</span>
                  </div>
                  <p className="text-[12px] leading-relaxed">{ann.note}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Artideck-style Bottom-Right Minimap & Zoom Control */}
      <div
        data-floating-ui="true"
        className={`fixed bottom-5 right-5 z-40 flex flex-col overflow-hidden rounded-xl border shadow-lg backdrop-blur-xl ${
          isDarkCanvas
            ? 'border-white/[0.12] bg-zinc-900/88 text-zinc-200'
            : 'border-zinc-900/[0.10] bg-white/92 text-zinc-700'
        }`}
      >
        <div
          onClick={() => fitToScreen()}
          title="点击自适应居中 (快捷键 F)"
          className={`relative h-[68px] w-[112px] cursor-pointer overflow-hidden border-b ${
            isDarkCanvas
              ? 'border-white/[0.08] bg-zinc-950/60'
              : 'border-zinc-900/[0.06] bg-sky-50/60'
          }`}
        >
          <div
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border ${
              isDarkCanvas
                ? 'border-white/25 bg-white/12'
                : 'border-sky-400/40 bg-sky-200/45'
            }`}
            style={{
              width: isSideBySide ? 54 : 34,
              height: 22,
            }}
          />
          <div
            className="absolute rounded-[2px] border border-sky-500/75 bg-sky-400/15 transition-all duration-75"
            style={{
              left: miniBox.left,
              top: miniBox.top,
              width: miniBox.width,
              height: miniBox.height,
            }}
          />
        </div>

        <div className="flex items-center justify-between px-1.5 py-1 text-[10.5px]">
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - 0.1))}
            className="rounded p-0.5 opacity-65 hover:bg-current/10 hover:opacity-100"
            title="缩小 (⌘-)"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="rounded px-1 font-mono font-medium opacity-80 hover:bg-current/10 hover:opacity-100"
            title="重置为 100% (⌘0)"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + 0.1))}
            className="rounded p-0.5 opacity-65 hover:bg-current/10 hover:opacity-100"
            title="放大 (⌘+)"
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => fitToScreen()}
            className="rounded p-0.5 opacity-65 hover:bg-current/10 hover:opacity-100"
            title="自适应画布 (F)"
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
          className={`pointer-events-auto relative flex max-w-[min(92vw,680px)] flex-col items-center gap-1.5 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-xl ${
            isDarkCanvas
              ? 'border-white/[0.12] bg-zinc-900/88 text-zinc-200'
              : 'border-zinc-900/[0.10] bg-white/90 text-zinc-700'
          }`}
        >
          {/* Top contextual row: Auto-collapses into upward Popovers when items > 3 or combined > 5 */}
          {(manifest.views.length > 1 || (mode === 'spec' && calloutLayers.length > 0)) && (
            <div className="flex w-full items-center justify-center gap-1.5 border-b border-current/[0.08] px-1 pb-1.5">
              {/* View Switcher (inline pills or compact upward popover) */}
              {manifest.views.length > 1 &&
                (compactViews ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setDockPopover((p) => (p === 'views' ? null : 'views'))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition ${
                        dockPopover === 'views'
                          ? isDarkCanvas
                            ? 'bg-white/18 text-white'
                            : 'bg-zinc-900/10 text-zinc-900'
                          : isDarkCanvas
                            ? 'bg-white/8 text-zinc-100 hover:bg-white/14'
                            : 'bg-zinc-900/[0.05] text-zinc-800 hover:bg-zinc-900/10'
                      }`}
                    >
                      <span className="opacity-50">视图</span>
                      <span>{currentViewLabel}</span>
                      <span className="font-mono text-[10px] opacity-45">
                        ({manifest.views.length})
                      </span>
                      <ChevronDown className="h-3 w-3 opacity-55" />
                    </button>

                    {dockPopover === 'views' && (
                      <div
                        className={`absolute bottom-10 left-0 z-50 max-h-64 w-56 overflow-y-auto rounded-xl border p-1 shadow-2xl backdrop-blur-xl ${
                          isDarkCanvas
                            ? 'border-white/12 bg-zinc-900/96 text-zinc-100'
                            : 'border-zinc-900/10 bg-white/98 text-zinc-800'
                        }`}
                      >
                        {manifest.views.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setView(v.id);
                              setDockPopover(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] transition ${
                              view === v.id
                                ? isDarkCanvas
                                  ? 'bg-white/12 font-medium text-white'
                                  : 'bg-zinc-100 font-medium text-zinc-900'
                                : 'opacity-75 hover:bg-current/[0.06] hover:opacity-100'
                            }`}
                          >
                            <span className="truncate">{v.label}</span>
                            {view === v.id && <Check className="h-3.5 w-3.5 text-indigo-500" />}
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
                        className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition ${
                          view === v.id
                            ? isDarkCanvas
                              ? 'bg-white/15 text-white'
                              : 'bg-zinc-900/8 text-zinc-900'
                            : 'opacity-55 hover:opacity-100'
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
                    <span className="h-3 w-px bg-current opacity-15" />
                  )}
                  {compactLayers ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setDockPopover((p) => (p === 'layers' ? null : 'layers'))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition ${
                          activeLayer !== 'all' || dockPopover === 'layers'
                            ? 'bg-rose-500/15 text-rose-500'
                            : isDarkCanvas
                              ? 'bg-white/8 text-zinc-200 hover:bg-white/14'
                              : 'bg-zinc-900/[0.05] text-zinc-800 hover:bg-zinc-900/10'
                        }`}
                      >
                        <span className="opacity-60">标注</span>
                        <span>{currentLayerLabel}</span>
                        <ChevronDown className="h-3 w-3 opacity-55" />
                      </button>

                      {dockPopover === 'layers' && (
                        <div
                          className={`absolute bottom-10 right-0 z-50 max-h-64 w-52 overflow-y-auto rounded-xl border p-1 shadow-2xl backdrop-blur-xl ${
                            isDarkCanvas
                              ? 'border-white/12 bg-zinc-900/96 text-zinc-100'
                              : 'border-zinc-900/10 bg-white/98 text-zinc-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLayer('all');
                              setDockPopover(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] ${
                              activeLayer === 'all'
                                ? 'bg-rose-500/12 font-medium text-rose-500'
                                : 'opacity-75 hover:bg-current/[0.06]'
                            }`}
                          >
                            <span>全部标注 ({callouts.length})</span>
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
                                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] ${
                                  activeLayer === l.id
                                    ? 'bg-rose-500/12 font-medium text-rose-500'
                                    : 'opacity-75 hover:bg-current/[0.06]'
                                }`}
                              >
                                <span className="truncate">{l.label}</span>
                                <span className="font-mono text-[10.5px] opacity-55">{count}</span>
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
                        className={`rounded-lg px-2 py-1 text-[11px] transition ${
                          activeLayer === 'all'
                            ? 'bg-rose-500/15 font-medium text-rose-500'
                            : 'opacity-55 hover:opacity-100'
                        }`}
                      >
                        全部标注
                      </button>
                      {calloutLayers.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setActiveLayer(l.id)}
                          className={`rounded-lg px-2 py-1 text-[11px] transition ${
                            activeLayer === l.id
                              ? 'bg-rose-500/15 font-medium text-rose-500'
                              : 'opacity-55 hover:opacity-100'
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
              { id: 'interact' as const, label: '交互', icon: MousePointer2, keyHint: '1' },
              { id: 'spec' as const, label: '拆解', icon: Layers, keyHint: '2' },
              { id: 'annotate' as const, label: '批注', icon: MessageSquarePlus, keyHint: '3' },
              { id: 'diff' as const, label: '对照', icon: ImageIcon, keyHint: '4' },
              { id: 'bench' as const, label: '调参', icon: Sliders, keyHint: '5' },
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
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-medium transition ${
                    isOn
                      ? isDarkCanvas
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'bg-zinc-900 text-white shadow-sm'
                      : 'opacity-65 hover:bg-current/[0.06] hover:opacity-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  <span className="hidden font-mono text-[9.5px] opacity-45 sm:inline">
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
