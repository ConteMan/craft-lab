import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FolderOpen,
  Hand,
  Image as ImageIcon,
  Layers,
  MessageSquarePlus,
  Moon,
  MousePointer2,
  Plus,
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
import {
  ARTBOARD_HEADER_HEIGHT, MIN_ZOOM, centerCameraOnWorldPoint, computeArtboardsBounds, computeFitCamera,
  createNextArtboard, loadStudyCanvasLayout, resolveViewLiveUrl, saveStudyCanvasLayout, zoomAtPoint,
  type ArtboardNode, type CanvasCamera, type CanvasTool,
} from '../lib/canvasLayout';
import { ArtboardCard } from './ArtboardCard';
import { CanvasMinimap } from './CanvasMinimap';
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

const initialCamera: CanvasCamera = { x: 0, y: 0, zoom: 1 };
const shortcuts: Partial<Record<string, StageMode>> = { '1': 'interact', '2': 'spec', '3': 'annotate', '4': 'diff', '5': 'bench' };
const canvasTools = [
  { id: 'select', label: 'stage.selectTool', Icon: MousePointer2 },
  { id: 'hand', label: 'stage.handTool', Icon: Hand },
] as const;

function zoomCanvasAtPoint(camera: CanvasCamera, nextZoom: number, x: number, y: number) {
  if (camera.zoom < MIN_ZOOM && nextZoom <= camera.zoom) return camera;
  return zoomAtPoint(camera, nextZoom, x, y);
}

export function SpecimenStage({ study, onBack }: SpecimenStageProps) {
  const { t } = useI18n();
  const { manifest } = study;

  const [SpecimenComp, setSpecimenComp] = useState<ComponentType<SpecimenProps> | null>(null);
  const [status, setStatus] = useState<StudyStatus>(() => normalizeStatus(manifest.status));
  const [statusMenuOpen, setStatusMenuOpen] = useState<boolean>(false);
  const [customStatusInput, setCustomStatusInput] = useState<string>('');

  const [mode, setMode] = useState<StageMode>('spec');
  const [theme, setTheme] = useState<'light' | 'dark'>(manifest.defaultTheme ?? 'dark');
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

  const [layout, setLayout] = useState(() => loadStudyCanvasLayout(manifest));
  const { artboards, camera = initialCamera } = layout;
  const [activeArtboardId, setActiveArtboardId] = useState(artboards[0].id);
  const activeArtboard = artboards.find((node) => node.id === activeArtboardId) ?? artboards[0];
  const view = activeArtboard.viewId;
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [canvasTool, setCanvasTool] = useState<CanvasTool>('select');
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [boardGesture, setBoardGesture] = useState(false);
  const [shotMenuOpen, setShotMenuOpen] = useState(false);
  const [shotRatio, setShotRatio] = useState<{ url: string; ratio: number } | null>(null);
  const cameraUsed = useRef(Boolean(layout.camera));
  const viewportRef = useRef<HTMLDivElement>(null);
  const gesturePointer = useRef<number | null>(null);
  const panStart = useRef<{ pointerId: number; screenX: number; screenY: number; camera: CanvasCamera } | null>(null);
  const followingBoard = useRef<{ id: string; viewId: string } | null>(null);
  const compareFitKey = useRef('');
  const handActive = canvasTool === 'hand' || spacePressed;

  const reference = mode === 'diff' && diffLayout === 'side-by-side' && activeShotUrl ? {
    id: 'reference',
    viewId: view,
    x: activeArtboard.x - activeArtboard.width - 48,
    y: activeArtboard.y,
    width: activeArtboard.width,
    height: shotRatio?.url === activeShotUrl ? activeArtboard.width * shotRatio.ratio : activeArtboard.height,
  } : null;
  const visibleBoards = reference ? [...artboards, reference] : artboards;
  const bounds = computeArtboardsBounds(visibleBoards, measuredHeights);
  const { minX, minY, maxX, maxY } = bounds;
  const { width: viewportWidth, height: viewportHeight } = viewport;

  const defaultTokens = useMemo(() => Object.fromEntries(
    (manifest.tokens ?? []).map((token) => [token.key, token.defaultValue]),
  ), [manifest.tokens]);
  const [tokens, setTokens] = useState<Record<string, number>>(defaultTokens);

  const updateCamera = useCallback((change: (current: CanvasCamera) => CanvasCamera) => {
    cameraUsed.current = true;
    followingBoard.current = null;
    setLayout((current) => ({ ...current, camera: change(current.camera ?? initialCamera) }));
  }, []);

  const fitAll = useCallback(() => {
    if (!viewportWidth || !viewportHeight) return;
    const next = computeFitCamera({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
      viewportWidth, viewportHeight, 76);
    updateCamera(() => next);
  }, [minX, minY, maxX, maxY, viewportWidth, viewportHeight, updateCamera]);

  function centerArtboard(node: ArtboardNode, reset = false) {
    const height = measuredHeights[node.id] ?? node.height;
    updateCamera((current) => centerCameraOnWorldPoint(reset ? { ...current, zoom: 1 } : current,
      node.x + node.width / 2, node.y + (height + ARTBOARD_HEADER_HEIGHT) / 2, viewportWidth, viewportHeight));
  }

  function zoomBy(delta: number) {
    updateCamera((current) => zoomCanvasAtPoint(current, current.zoom + delta, viewportWidth / 2, viewportHeight / 2));
  }

  function activateArtboard(id: string) {
    if (id === activeArtboard.id) return;
    followingBoard.current = null;
    setActiveArtboardId(id);
    setSelectedAnnId(null);
    setHoverCalloutId(null);
  }

  function updateArtboard(id: string, patch: Partial<ArtboardNode>) {
    setLayout((current) => ({ ...current,
      artboards: current.artboards.map((node) => node.id === id ? { ...node, ...patch } : node),
    }));
  }

  function changeArtboardView(node: ArtboardNode, viewId: string) {
    if (viewId === node.viewId || !manifest.views.some((entry) => entry.id === viewId)) return;
    followingBoard.current = null;
    const live = Boolean(resolveViewLiveUrl(manifest, viewId));
    const wasLive = Boolean(resolveViewLiveUrl(manifest, node.viewId));
    updateArtboard(node.id, { viewId, heightAuto: !live && (wasLive || node.heightAuto), fullPageHeight: false });
    setSelectedAnnId(null);
  }

  function addArtboard(duplicate?: ArtboardNode) {
    const node = createNextArtboard(artboards, manifest, { base: duplicate ?? activeArtboard, duplicate: Boolean(duplicate) });
    setLayout((current) => ({ ...current, artboards: [...current.artboards, node] }));
    activateArtboard(node.id);
    centerArtboard(node);
  }

  function removeArtboard(id: string) {
    if (artboards.length < 2) return;
    const index = artboards.findIndex((node) => node.id === id);
    const remaining = artboards.filter((node) => node.id !== id);
    setLayout((current) => ({ ...current, artboards: remaining }));
    setMeasuredHeights((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
    if (activeArtboard.id === id) {
      const next = remaining[Math.min(index, remaining.length - 1)];
      activateArtboard(next.id);
      centerArtboard(next);
    }
  }

  function focusView(viewId: string) {
    const node = activeArtboard.viewId === viewId ? activeArtboard : artboards.find((board) => board.viewId === viewId);
    if (node) {
      activateArtboard(node.id);
      centerArtboard(node);
    } else if (manifest.views.some((entry) => entry.id === viewId)) {
      changeArtboardView(activeArtboard, viewId);
      centerArtboard(activeArtboard);
      followingBoard.current = { id: activeArtboard.id, viewId };
    }
  }

  const measureArtboard = useCallback((id: string, height: number) => {
    setMeasuredHeights((current) => current[id] === height ? current : { ...current, [id]: height });
  }, []);

  const activeHeight = measuredHeights[activeArtboard.id] ?? activeArtboard.height;
  useLayoutEffect(() => {
    const following = followingBoard.current;
    if (following?.id !== activeArtboard.id || following.viewId !== activeArtboard.viewId || !viewportWidth || !viewportHeight) return;
    setLayout((current) => {
      const next = centerCameraOnWorldPoint(current.camera ?? initialCamera,
        activeArtboard.x + activeArtboard.width / 2,
        activeArtboard.y + (activeHeight + ARTBOARD_HEADER_HEIGHT) / 2,
        viewportWidth, viewportHeight);
      return { ...current, camera: next };
    });
  }, [activeArtboard, activeHeight, viewportWidth, viewportHeight]);

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => setViewport({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (cameraUsed.current || !viewportWidth || !viewportHeight) return;
    const next = computeFitCamera({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
      viewportWidth, viewportHeight, 76);
    setLayout((current) => ({ ...current, camera: next }));
  }, [minX, minY, maxX, maxY, viewportWidth, viewportHeight]);

  const currentCompareFitKey = reference ? `${activeShotUrl}:${shotRatio?.url === activeShotUrl ? shotRatio.ratio : ''}` : '';
  useEffect(() => {
    if (compareFitKey.current === currentCompareFitKey) return;
    compareFitKey.current = currentCompareFitKey;
    if (currentCompareFitKey) fitAll();
  }, [currentCompareFitKey, fitAll]);

  useLayoutEffect(() => {
    if (!boardGesture && !isPanning && layout.camera) {
      saveStudyCanvasLayout(manifest.slug, layout.camera.zoom < MIN_ZOOM ? { ...layout, camera: undefined } : layout);
    }
  }, [boardGesture, isPanning, layout, manifest.slug]);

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

  const handleWheel = useCallback((event: WheelEvent, frame?: HTMLIFrameElement) => {
    const element = viewportRef.current;
    const target = event.target;
    if (!element || gesturePointer.current !== null || panStart.current ||
        (target instanceof Element && target.closest('[data-floating-ui]'))) return;
    if (!event.ctrlKey && !event.metaKey && !handActive && target instanceof Element) {
      const scrollFrame = target.closest<HTMLElement>('[data-specimen-content].overflow-auto');
      if (scrollFrame && (scrollFrame.scrollHeight > scrollFrame.clientHeight || scrollFrame.scrollWidth > scrollFrame.clientWidth)) return;
    }
    event.preventDefault();
    const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1;
    if (event.ctrlKey || event.metaKey) {
      const rect = element.getBoundingClientRect();
      const frameRect = frame?.getBoundingClientRect();
      const frameScale = frame && frameRect ? frameRect.width / frame.clientWidth : 1;
      const x = (frameRect?.left ?? 0) + event.clientX * frameScale - rect.left;
      const y = (frameRect?.top ?? 0) + event.clientY * frameScale - rect.top;
      updateCamera((current) => zoomCanvasAtPoint(current, current.zoom * Math.exp(-event.deltaY * factor * 0.006), x, y));
    } else {
      updateCamera((current) => ({ ...current, x: current.x - event.deltaX * factor, y: current.y - event.deltaY * factor }));
    }
  }, [handActive, updateCamera]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => handleWheel(event);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [handleWheel]);

  function handleKeyDown(event: KeyboardEvent) {
    const target = event.target as Element | null;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (event.key === 'Escape') {
      setDockPopover(null);
      setStatusMenuOpen(false);
      setShotMenuOpen(false);
      setSelectedAnnId(null);
      return;
    }
    if (target?.closest?.('input, textarea, select') || (target as HTMLElement | null)?.isContentEditable) return;
    if (event.code === 'Space') {
      if (target?.closest?.('button, [role="button"]')) return;
      event.preventDefault();
      setSpacePressed(true);
      return;
    }

    const key = event.key.toLowerCase();
    const nextMode = shortcuts[key];
    if (nextMode) {
      setMode(nextMode);
      setDockPopover(null);
      setShotMenuOpen(false);
    } else if (key === 'd' && !event.repeat) setDocDrawerOpen((open) => !open);
    else if (key === 'f') fitAll();
    else if (key === '0') centerArtboard(activeArtboard, true);
    else if (key === 'v') setCanvasTool('select');
    else if (key === 'h') setCanvasTool('hand');
    else if (key === '+' || key === '=') zoomBy(0.1);
    else if (key === '-') zoomBy(-0.1);
    else return;
    event.preventDefault();
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.code === 'Space') setSpacePressed(false);
  }

  useEffect(() => {
    const blur = () => setSpacePressed(false);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', blur);
    };
  });

  function startPan(pointerId: number, screenX: number, screenY: number) {
    if (panStart.current || gesturePointer.current !== null) return false;
    cameraUsed.current = true;
    followingBoard.current = null;
    panStart.current = { pointerId, screenX, screenY, camera };
    setIsPanning(true);
    return true;
  }

  function movePan(pointerId: number, screenX: number, screenY: number) {
    const start = panStart.current;
    if (start?.pointerId !== pointerId) return;
    updateCamera(() => ({ ...start.camera, x: start.camera.x + screenX - start.screenX,
      y: start.camera.y + screenY - start.screenY }));
  }

  function endPan(pointerId: number) {
    if (panStart.current?.pointerId !== pointerId) return;
    panStart.current = null;
    setIsPanning(false);
  }

  function handleCanvasPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element) || target.closest('[data-floating-ui]')) return;
    setDockPopover(null);
    setStatusMenuOpen(false);
    setShotMenuOpen(false);
    const onBoard = target.closest('[data-artboard], [data-canvas-reference]');
    const shouldPan = event.button === 1 || (event.button === 0 &&
      (spacePressed || (!target.closest('[data-artboard] button') && (handActive || !onBoard))));
    if (!shouldPan || !startPan(event.pointerId, event.screenX, event.screenY)) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleFrameMiddlePan(event: PointerEvent) {
    if (event.type === 'pointerdown') {
      if (startPan(event.pointerId, event.screenX, event.screenY)) event.preventDefault();
      return;
    }
    if (event.type === 'pointermove' || event.type === 'pointerup') movePan(event.pointerId, event.screenX, event.screenY);
    if (event.type !== 'pointermove') endPan(event.pointerId);
  }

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

  const dotSpacing = Math.max(8, 20 * camera.zoom);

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
    focusView(item.views?.length && !item.views.includes(view) ? item.views[0] : view);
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

  const handleOpenDesign = async () => {
    await fetch('/api/open-local', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relativePath: manifest.designFile || manifest.slug }),
    }).catch(() => {});
  };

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
      className="relative flex h-screen flex-col overflow-hidden bg-(--cl-canvas) transition-colors duration-200"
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
          <div className="flex h-7 items-center rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface) p-0.5">
            {canvasTools.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => setCanvasTool(id)}
                title={t(label)} aria-label={t(label)} aria-pressed={canvasTool === id}
                className={`flex h-full w-7 items-center justify-center rounded-md ${canvasTool === id
                  ? 'bg-(--cl-accent-soft) text-(color:--cl-accent-text)'
                  : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover)'}`}>
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => addArtboard()} title={t('stage.addArtboard')} aria-label={t('stage.addArtboard')}
            className="inline-flex h-7 items-center gap-1 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface) px-2 text-(length:--cl-font-body) font-medium text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)">
            <Plus className="size-3.5" />
            <span className="hidden whitespace-nowrap md:inline">{t('stage.addArtboard')}</span>
          </button>

          {/* Window Focus Simulator */}
          <button
            type="button"
            onClick={() => setWindowFocused((v) => !v)}
            className="inline-flex h-7 items-center gap-1 rounded-(--cl-radius-control) border px-2 text-(length:--cl-font-body) transition border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) hover:bg-(--cl-bg) hover:text-(color:--cl-text)"
            title={t('stage.focusToggleTitle')}
            aria-label={t('stage.focusToggleTitle')}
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
            aria-label={t('stage.openDesignTitle')}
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

      <main
        ref={viewportRef}
        onPointerDownCapture={handleCanvasPointerDown}
        onPointerMove={(event) => movePan(event.pointerId, event.screenX, event.screenY)}
        onPointerUp={(event) => {
          movePan(event.pointerId, event.screenX, event.screenY);
          endPan(event.pointerId);
        }}
        onPointerCancel={(event) => endPan(event.pointerId)}
        onLostPointerCapture={(event) => endPan(event.pointerId)}
        className={`studio-canvas relative min-h-0 flex-1 overflow-clip ${isPanning ? 'cursor-grabbing' : handActive ? 'touch-none cursor-grab' : ''}`}
        style={{ backgroundPosition: `${camera.x}px ${camera.y}px`,
          backgroundSize: `${dotSpacing}px ${dotSpacing}px` }}
      >
        <div className="absolute inset-0 touch-none" aria-hidden="true" />
        <div
          data-canvas-world="true"
          className="absolute left-0 top-0 origin-top-left"
          style={{ transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})` }}
        >
          {reference && (
            <div data-canvas-reference="true" className="absolute select-none" style={{ left: reference.x, top: reference.y, width: reference.width }}>
              <div className="flex items-center justify-between gap-2 px-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)" style={{ height: ARTBOARD_HEADER_HEIGHT }}>
                <span className="inline-flex shrink-0 items-center gap-1.5 font-medium">
                  <ImageIcon className="size-3.5" />{t('stage.referenceShot')}
                </span>
                <span className="truncate font-mono">{shots.find((shot) => shot.url === activeShotUrl)?.filename}</span>
              </div>
              <img src={activeShotUrl} alt={t('stage.shotAlt')} draggable={false}
                className="block w-full rounded-(--cl-radius-window) ring-1 ring-(--cl-border) shadow-(--cl-shadow-window)"
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  if (naturalWidth) setShotRatio({ url: activeShotUrl, ratio: naturalHeight / naturalWidth });
                }} />
            </div>
          )}
          {artboards.map((node) => (
            <ArtboardCard
              key={node.id}
              node={node}
              manifest={manifest}
              camera={camera}
              Specimen={SpecimenComp}
              specimenProps={{ theme, tokens, windowFocused }}
              mode={mode}
              active={node.id === activeArtboard.id}
              canRemove={artboards.length > 1}
              inputSuspended={handActive || isPanning || boardGesture}
              showPins={mode === 'annotate' || drawerOpen}
              annotation={{
                viewportRef, annotations, selectedId: node.id === activeArtboard.id ? selectedAnnId : null,
                onSelectId: (id) => { activateArtboard(node.id); setSelectedAnnId(id); },
                onCreate: handleCreateAnnotation, onToggleStatus: handleToggleStatus, onDelete: handleDeleteAnnotation,
              }}
              callout={mode === 'spec' && node.id === activeArtboard.id ? {
                callouts: visibleCallouts, activeId: hoverCalloutId, onHoverId: setHoverCalloutId,
                onUpdateCallout: handleUpdateCallout,
              } : undefined}
              overlay={mode === 'diff' && diffLayout !== 'side-by-side' && activeShotUrl && node.id === activeArtboard.id
                ? { url: activeShotUrl, opacity: diffOpacity, difference: diffLayout === 'difference' } : undefined}
              frameInput={{ onWheel: handleWheel, onKeyDown: handleKeyDown, onKeyUp: handleKeyUp, onMiddlePan: handleFrameMiddlePan }}
              onActivate={() => activateArtboard(node.id)}
              onChange={(patch) => updateArtboard(node.id, patch)}
              onViewChange={(viewId) => changeArtboardView(node, viewId)}
              onMeasure={measureArtboard}
              onGestureStart={(pointerId) => {
                if (gesturePointer.current !== null || panStart.current) return false;
                cameraUsed.current = true;
                followingBoard.current = null;
                gesturePointer.current = pointerId;
                setBoardGesture(true);
                return true;
              }}
              onGestureEnd={(pointerId) => {
                if (gesturePointer.current !== pointerId) return;
                gesturePointer.current = null;
                setBoardGesture(false);
              }}
              onDuplicate={() => addArtboard(node)}
              onRemove={() => removeArtboard(node.id)}
            />
          ))}
        </div>
        <CanvasMinimap artboards={visibleBoards} activeId={activeArtboard.id} measuredHeights={measuredHeights}
          bounds={bounds} camera={camera} viewportWidth={viewportWidth} viewportHeight={viewportHeight}
          onNavigateWorld={(x, y) => updateCamera((current) => centerCameraOnWorldPoint(current, x, y, viewportWidth, viewportHeight))}
          onZoom={zoomBy} onReset={() => centerArtboard(activeArtboard, true)} onFitAll={fitAll} />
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

              <div className="relative">
                <button type="button" aria-expanded={shotMenuOpen} onClick={() => setShotMenuOpen((open) => !open)}
                  title={t('stage.chooseShot')} aria-label={t('stage.chooseShot')}
                  className="flex w-full items-center justify-between gap-2 rounded-(--cl-radius-control) border border-(--cl-border-strong) px-2 py-1 text-left text-(length:--cl-font-body) hover:bg-(--cl-hover)">
                  <span className="truncate">{shots.find((shot) => shot.url === activeShotUrl)?.filename}</span>
                  <ChevronDown className="size-3.5 shrink-0 text-(color:--cl-text-muted)" />
                </button>
                {shotMenuOpen && <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-auto rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) p-1 shadow-(--cl-shadow-float)">
                  {shots.map((shot) => (
                    <button key={shot.url} type="button" aria-pressed={shot.url === activeShotUrl}
                      onClick={() => { setActiveShotUrl(shot.url); setShotMenuOpen(false); }}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-(length:--cl-font-body) hover:bg-(--cl-hover)">
                      <span className="truncate">{shot.filename}</span>
                      {activeShotUrl === shot.url && <Check className="size-3.5 shrink-0 text-(color:--cl-accent-text)" />}
                    </button>
                  ))}
                </div>}
              </div>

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
              title={t('app.close')}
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
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => {
                    focusView(ann.view);
                    setSelectedAnnId(ann.id);
                  }}
                  className={`block w-full rounded-(--cl-radius-window) border p-2.5 text-left transition ${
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
                </button>
              ))
            )}
          </div>
        </aside>
      )}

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
                              changeArtboardView(activeArtboard, v.id);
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
                        onClick={() => changeArtboardView(activeArtboard, v.id)}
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
