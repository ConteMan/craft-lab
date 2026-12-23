import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, DragEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  GripVertical,
  Group,
  Hand,
  Image as ImageIcon,
  ImagePlus,
  Inbox,
  Info,
  Languages,
  Layers,
  LayoutGrid,
  MapPin,
  Maximize,
  MessageSquarePlus,
  Monitor,
  Moon,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Scan,
  Settings,
  Sliders,
  StickyNote,
  Sun,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { UpdateInfo } from '../../scripts/lib/update-check.mjs';
import type {
  AnnotationItem,
  CalloutItem,
  LoadedStudy,
  SpecimenProps,
  StageMode,
  StudyStatus,
} from '../types';
import { annotationLocation, clampAnnotationPercent, getAnnotationAnchor, type CanvasAnnotationAnchor as CanvasAnchor } from '../lib/annotations';
import type { CanvasTarget } from '../lib/research-types';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import { getPresetsForKind, getStatusMeta, normalizeStatus } from '../lib/status';
import { useShellTheme } from '../lib/theme';
import {
  DEFAULT_NOTE_HEIGHT, IMAGE_HEADER_HEIGHT, MIN_ZOOM, alignImageToArtboard, centerCameraOnWorldPoint, computeFitCamera, computeGroupFitRect, computePageBounds,
  clampImageWidth, createCanvasGuide, createDefaultPage, createNextArtboard, createNextGroup, createNextImage, createNextNote, createNextPage, imageRect, isRectInsideGroup,
  loadLegacyLocalCanvas, loadLocalActivePage, loadLocalCameras, mergeCanvasDocumentWithCameras, parseCanvasDocument, parseNoteHex, reorderCanvasPages, resolveNoteColor, resolveViewLiveUrl, saveLocalActivePage, saveLocalCameras, toCanvasDocument, zoomAtPoint,
  type ArtboardNode, type CanvasCamera, type CanvasDocument, type CanvasGroupNode, type CanvasGuide, type CanvasImageNode, type CanvasNoteNode, type CanvasPage, type CanvasTool, type StudyCanvasLayout,
} from '../lib/canvasLayout';
import { applyCanvasSnapshot, captureCanvasSnapshot, createCanvasHistory, pushCanvasHistory, redoCanvasHistory, snapshotsEqual, undoCanvasHistory,
  type CanvasHistory, type CanvasHistorySnapshot } from '../lib/canvasHistory';
import { computeMoveSnap, computeResizeSnap, type Rect, type SnapLine } from '../lib/canvasSnap';
import { AboutModal } from './AboutModal';
import { ArtboardCard } from './ArtboardCard';
import { CanvasAnnotationDraftPin, CanvasAnnotationPin, CanvasAnnotationPopover } from './CanvasAnnotationPopover';
import { CanvasGroupFrame } from './CanvasGroupFrame';
import { CanvasImageCard } from './CanvasImageCard';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasNoteCard, type StartCanvasDrag } from './CanvasNoteCard';
import { calloutTone } from './CalloutOverlay';
import type { PickedCalloutTarget } from './AnnotationLayer';
import { CanvasPageSwitcher } from './CanvasPageSwitcher';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasRulers, RULER_SIZE } from './CanvasRulers';
import { CanvasTooltip } from './CanvasTooltip';
import { SpecDocDrawer, type SpecDocTab } from './SpecDocDrawer';
import { VerifyPanel } from './VerifyPanel';
import { VerifyStage } from './VerifyStage';
import { useVerifyDocument } from '../lib/useVerifyDocument';
import type { VerifyCheckItem, VerifyEntry } from '../types';
import { ResearchSplitPanel } from './ResearchSplitPanel';
import { TeardownReader } from './TeardownReader';
import { PatternInsights, type PatternFocus } from './PatternInsights';
import { patternGroupId, type PatternCanvas } from '../lib/patternCanvas';
import { canvasHref, copyDeepLink, readRoute, replaceRouteHash, teardownHref } from '../lib/research-routes';
import { EvidenceViewer } from './EvidenceViewer';
import { EvidenceLightbox } from './EvidenceLightbox';
import { getStudyBySlug } from '../lib/registry';
import { reviewCopy } from './review-copy';
import { BrandLogo } from './BrandLogo';
import { handleQuickGuideShortcut, QuickGuideModal } from './QuickGuideModal';
import { handleSettingsShortcut } from './SettingsModal';
import { SiteHomeLink, siteHomeEnabled } from './SiteHomeLink';
import { StudyModal } from './StudyModal';
import { isImageTransfer, resolveStudyAssetUrl, type ShotFile } from '../lib/canvasImageFiles';
import { clearLocalCanvasDraft, defaultStudyStorage, loadLocalCanvasDraft, saveLocalCanvasDraft, type AnnotationPayload, type CalloutPatch } from '../lib/storageAdapter';
import { specimenOwnsWheel, wheelBoxesFromComposedPath, type WheelBox } from '../lib/wheelOwnership';

interface SpecimenStageProps {
  study: LoadedStudy;
  update: UpdateInfo | null;
  onBack: () => void;
  backLabel?: string;
  docHref?: string;
  canvasTarget?: CanvasTarget;
  readerParams?: URLSearchParams;
  readerAlternate?: string;
  canvasLinks?: { section: string; href: string }[];
  patternCanvas?: PatternCanvas;
}

const initialCamera: CanvasCamera = { x: 0, y: 0, zoom: 1 };
const shortcuts: Partial<Record<string, StageMode>> = { '1': 'interact', '2': 'spec', '3': 'annotate', '4': 'bench', c: 'annotate', s: 'spec', b: 'bench' };
const modeTools = [
  { id: 'annotate', label: 'stage.annotateTool', hint: 'stage.annotateHint', shortcut: 'C', Icon: MessageSquarePlus },
  { id: 'spec', label: 'stage.specTool', hint: 'stage.specHint', shortcut: 'S', Icon: Layers },
  { id: 'bench', label: 'stage.benchTool', hint: 'stage.benchTitle', shortcut: 'B', Icon: Sliders },
] as const;
const topControl = 'inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) aria-pressed:bg-(--cl-accent-soft) aria-pressed:text-(color:--cl-accent-text) aria-expanded:bg-(--cl-hover)';
const toolControl = `${topControl} w-6 max-[479px]:w-5 max-[359px]:w-[17px] sm:w-7`;
const sideControl = `${topControl} w-6 max-[479px]:w-5 max-[379px]:w-[18px] max-[359px]:w-4 sm:w-7`;
const primaryControl = `${topControl} border border-(--cl-border) bg-(--cl-bg)/70 px-1.5 font-medium aria-pressed:border-(--cl-accent)`;
const auxiliaryControl = `${topControl} size-7`;
const menuHeading = 'px-2 pb-0.5 pt-1.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle)';
const statusItemClass = 'flex w-full items-center justify-between gap-2 rounded-(--cl-radius-control) px-2 py-1.5 text-left text-(length:--cl-font-body) transition-colors hover:bg-(--cl-hover) active:bg-(--cl-pressed) focus-visible:bg-(--cl-hover) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--cl-accent)';
const emptyAction = `${topControl} border border-(--cl-border) bg-(--cl-bg) px-2`;
const textInput = 'input, textarea, select, [role="textbox"], [contenteditable]';
const annotationBackgroundExclusions = '[data-artboard], [data-canvas-image], [data-canvas-note], [data-canvas-group], [data-annotation-ui], header, button, input, textarea';
const annotationClickDistance = 5;
const annotationPinDragDistance = 4;
const dockStorageKey = 'craft-lab:dock-position:v1';

type CanvasNodeKind = 'artboard' | 'note' | 'image' | 'group';
type GuideDrag = { pointerId: number; guide: CanvasGuide; isNew: boolean; start: number; offset: number; moved: boolean; beforeSnapshot: CanvasHistorySnapshot };
type LayoutChange = (current: StudyCanvasLayout) => StudyCanvasLayout;
type GuidePreview = { guide: CanvasGuide; x: number; y: number };
type CalloutPickState = { kind: 'create' } | { kind: 'attach-note'; noteId: string } | { kind: 'retarget-callout'; calloutId: string };

type DockPosition = { x: number; y: number };

function loadDockPosition(): DockPosition | null {
  try {
    const position = JSON.parse(window.localStorage.getItem(dockStorageKey) ?? 'null') as DockPosition | null;
    return position && Number.isFinite(position.x) && Number.isFinite(position.y) ? position : null;
  } catch {
    return null;
  }
}

function clampDockPosition(position: DockPosition, dock: HTMLElement): DockPosition {
  const { clientWidth, clientHeight } = dock.parentElement ?? document.documentElement;
  return {
    x: Math.max(12, Math.min(position.x, clientWidth - dock.offsetWidth - 12)),
    y: Math.max(12, Math.min(position.y, clientHeight - dock.offsetHeight - 12)),
  };
}

type ImageAnchor = Extract<CanvasAnchor, { kind: 'node' }>;
type CanvasAnnotation = { item: AnnotationItem; anchor: CanvasAnchor; number: number };
type AnnotationPinDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  image?: HTMLImageElement;
  anchor: CanvasAnchor;
  item?: AnnotationItem;
  moved: boolean;
};

function zoomCanvasAtPoint(camera: CanvasCamera, nextZoom: number, x: number, y: number) {
  if (camera.zoom < MIN_ZOOM && nextZoom <= camera.zoom) return camera;
  return zoomAtPoint(camera, nextZoom, x, y);
}

// The stage listener applies this result and does not decide the wheel again.
// A scrollport yield returns before preventDefault. Pan and zoom return the next camera.
export function applySpecimenWheel(
  event: WheelEvent,
  path: readonly WheelBox[],
  handActive: boolean,
  camera: CanvasCamera,
  viewportHeight: number,
  zoomX: number,
  zoomY: number,
): CanvasCamera | undefined {
  if (!event.cancelable || event.defaultPrevented) return;
  if (!event.ctrlKey && !event.metaKey && !handActive && specimenOwnsWheel(path, event.deltaX, event.deltaY)) return;
  event.preventDefault();
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewportHeight : 1;
  if (event.ctrlKey || event.metaKey) {
    return zoomCanvasAtPoint(camera, camera.zoom * Math.exp(-event.deltaY * factor * 0.006), zoomX, zoomY);
  }
  return { ...camera, x: camera.x - event.deltaX * factor, y: camera.y - event.deltaY * factor };
}

function boxFromElement(element: HTMLElement): WheelBox {
  const style = getComputedStyle(element);
  return {
    overflowX: style.overflowX,
    overflowY: style.overflowY,
    clientWidth: element.clientWidth,
    clientHeight: element.clientHeight,
    scrollWidth: element.scrollWidth,
    scrollHeight: element.scrollHeight,
    specimenRoot: element.hasAttribute('data-specimen-content'),
    legacyOverflowAuto: element.classList.contains('overflow-auto'),
  };
}

function restoreCanvas(study: LoadedStudy, raw: unknown, useLocal = true): StudyCanvasLayout {
  const manifest = study.manifest;
  const document = parseCanvasDocument(raw, manifest);
  const cameras = useLocal ? loadLocalCameras(manifest.slug) : {};
  if (document) {
    const localPage = useLocal ? loadLocalActivePage(manifest.slug) : null;
    const activePageId = localPage && document.pages.some((page) => page.id === localPage) ? localPage : document.activePageId;
    return mergeCanvasDocumentWithCameras({ ...document, activePageId }, cameras);
  }
  const legacy = useLocal ? loadLegacyLocalCanvas(manifest) : null;
  if (legacy) {
    const legacyCameras = Object.fromEntries(legacy.pages.flatMap(({ id, camera }) => camera ? [[id, camera]] : []));
    return mergeCanvasDocumentWithCameras(toCanvasDocument(legacy), { ...legacyCameras, ...cameras });
  }
  const page = createDefaultPage(manifest);
  return mergeCanvasDocumentWithCameras({ version: 2, activePageId: page.id, pages: [page] }, cameras);
}

function samePageContent(left: CanvasPage[], right: CanvasPage[]) {
  return left.length === right.length && left.every((page, index) => {
    const other = right[index];
    return page.id === other.id && page.name === other.name && page.artboards === other.artboards &&
      page.notes === other.notes && page.groups === other.groups && page.images === other.images && page.guides === other.guides;
  });
}

export function SpecimenStage({ study, update, onBack, backLabel, docHref, canvasTarget, readerParams, readerAlternate, canvasLinks = [], patternCanvas }: SpecimenStageProps) {
  const { t, locale, setLocale } = useI18n();
  const shell = useShellTheme();
  const { preferences, settingsOpen, setSettingsOpen, updatePreferences } = shell;
  const [manifest, setManifest] = useState(study.manifest);
  const [editingStudy, setEditingStudy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const [SpecimenComp, setSpecimenComp] = useState<ComponentType<SpecimenProps> | null>(null);
  const status = normalizeStatus(manifest.status);
  const [customStatusInput, setCustomStatusInput] = useState<string>('');

  const [mode, setMode] = useState<StageMode>('spec');
  const [theme, setTheme] = useState<'light' | 'dark'>(preferences.defaultSpecimenTheme);
  const [windowFocused, setWindowFocused] = useState<boolean>(true);
  const [activeLayer, setActiveLayer] = useState<string>('all');
  const [hoverCalloutId, setHoverCalloutId] = useState<string | null>(null);

  const [callouts, setCallouts] = useState<CalloutItem[]>(study.callouts);
  const calloutsRef = useRef(callouts);
  const [calloutsReady, setCalloutsReady] = useState(false);
  const [calloutPickState, setCalloutPickState] = useState<CalloutPickState | null>(null);
  const [calloutBusy, setCalloutBusy] = useState(false);
  const [calloutReveal, setCalloutReveal] = useState<{ id: string; edit: boolean; boardId: string }>();
  const [deepLinkMissing, setDeepLinkMissing] = useState(false);
  const [deepLinkBoard, setDeepLinkBoard] = useState<ArtboardNode>();
  const calloutWriting = useRef(false);
  const convertingNote = useRef(false);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>(study.initialAnnotations);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [draftAnchor, setDraftAnchor] = useState<CanvasAnchor | null>(null);
  const [pinPositions, setPinPositions] = useState(() => new Map<string, CanvasAnchor>());
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [docDrawerOpen, setDocDrawerOpen] = useState(Boolean(readerParams || patternCanvas));
  const [docTab, setDocTab] = useState<SpecDocTab>(readerParams ? 'teardown' : 'callouts');
  const verifyModel = useVerifyDocument(patternCanvas ? undefined : manifest.slug, study.initialVerify);
  const [verifyEntryId, setVerifyEntryId] = useState<string>();
  const verifyEntry = verifyModel.doc.entries.find(({ id }) => id === verifyEntryId) ?? verifyModel.doc.entries[0];
  const [verifyOpen, setVerifyOpen] = useState(false);
  const comparing = Boolean(verifyOpen && docDrawerOpen && docTab === 'verify' && verifyEntry);
  const verifyAnnotations = useRef(new Set<string>());
  const [evidenceId, setEvidenceId] = useState<string>();
  const [evidenceAnnotations, setEvidenceAnnotations] = useState<AnnotationItem[]>([]);
  const initialTarget = useRef(canvasTarget);
  const lastTargetKey = useRef(canvasTarget && JSON.stringify(canvasTarget));
  const initialTargetPending = useRef(Boolean(canvasTarget?.artboardId || canvasTarget?.calloutId || canvasTarget?.annotationId));
  const routeSyncReady = useRef(false);
  const [movingToTarget, setMovingToTarget] = useState(false);
  const focusTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const readerKey = readerParams?.toString();
  useEffect(() => {
    if (readerParams) { setDocDrawerOpen(true); setDrawerOpen(false); setDocTab('teardown'); setVerifyOpen(false); }
  }, [readerKey, Boolean(readerParams)]);
  const closeDocs = () => {
    setDocDrawerOpen(false);
    setVerifyOpen(false);
    setSelectedAnnId(null);
    replaceRouteHash(canvasHref(manifest.slug, { page: layoutRef.current.activePageId }));
  };
  function toggleDocs() { if (docDrawerOpen) closeDocs(); else { setDrawerOpen(false); setDocDrawerOpen(true); } }
  useEffect(() => {
    const source = evidenceId && patternCanvas?.evidence[evidenceId];
    if (!source) return;
    const initial = getStudyBySlug(source.slug)?.initialAnnotations ?? [];
    setEvidenceAnnotations(initial);
    let mounted = true;
    void defaultStudyStorage.loadAnnotations(source.slug, initial).then((items) => { if (mounted) setEvidenceAnnotations(items); });
    return () => { mounted = false; };
  }, [evidenceId, patternCanvas]);
  useEffect(() => () => clearTimeout(focusTimer.current), []);

  const [shots, setShots] = useState<ShotFile[]>(study.initialShots ?? []);
  const [referenceMenuOpen, setReferenceMenuOpen] = useState(false);
  const [draggingImages, setDraggingImages] = useState(false);
  const [imageImportFailed, setImageImportFailed] = useState(false);
  const [canvasNotice, setCanvasNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragDepth = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const canvasFileInput = useRef<HTMLInputElement>(null);

  const [layout, setLayout] = useState(() => restoreCanvas(study,
    (!canvasTarget && parseCanvasDocument(loadLocalCanvasDraft(manifest.slug), manifest)) || study.initialCanvas, !canvasTarget));
  const layoutRef = useRef(layout);
  const [history, setHistory] = useState(createCanvasHistory);
  const historyRef = useRef(history);
  const [canvasReady, setCanvasReady] = useState(false);
  const lastPages = useRef(layout.pages);
  const lastContent = useRef(JSON.stringify(toCanvasDocument(layout).pages));
  const pendingDocument = useRef<CanvasDocument | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef(Promise.resolve());
  const wasBoardGesture = useRef(false);
  const { activePageId, pages } = layout;
  const page = pages.find((entry) => entry.id === activePageId) ?? pages[0];
  const { artboards, notes, groups, images, guides, camera = initialCamera } = page;
  const showRulers = preferences.defaultShowRulers;
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [guidePreview, setGuidePreview] = useState<GuidePreview | null>(null);
  const [snapLines, setSnapLines] = useState<SnapLine[]>([]);
  useEffect(() => { setTheme(preferences.defaultSpecimenTheme); }, [preferences.defaultSpecimenTheme]);
  const [activeArtboardId, setActiveArtboardId] = useState<string | null>(artboards[0]?.id ?? null);
  const activeArtboard = artboards.find((node) => node.id === activeArtboardId) ?? artboards[0] ?? null;
  const view = activeArtboard?.viewId ?? manifest.views[0]?.id ?? '';

  function verifyTarget(entry: VerifyEntry) {
    for (const targetPage of [page, ...pages.filter(({ id }) => id !== page.id)]) {
      const board = targetPage.artboards.find((item) => item.viewId === entry.viewId && (!entry.artboardId || item.id === entry.artboardId));
      if (board) return { page: targetPage, board };
    }
  }

  async function uploadVerifyShot(file: File) {
    const uploaded = await defaultStudyStorage.uploadShot(manifest.slug, file, { verify: true });
    if (!uploaded) return;
    setShots((items) => [...new Map([...items, ...(uploaded.shots ?? [uploaded.shot])].map((shot) => [shot.filename, shot])).values()]);
    return uploaded.shot;
  }
  const emptyPage = !artboards.length && !notes.length && !groups.length && !images.length;
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const [measuredNoteHeights, setMeasuredNoteHeights] = useState<Record<string, number>>({});
  const [measuredImageHeights, setMeasuredImageHeights] = useState<Record<string, number>>({});
  const [activeNode, setActiveNode] = useState<{ kind: 'note' | 'group' | 'image' | 'callout'; id: string } | null>(null);
  const [focusNoteId, setFocusNoteId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [dockPosition, setDockPosition] = useState(loadDockPosition);
  const dockRef = useRef<HTMLDivElement>(null);
  const dockDrag = useRef<{ pointerId: number; startX: number; startY: number; position: DockPosition; moved: boolean } | null>(null);
  const [canvasTool, setCanvasTool] = useState<CanvasTool>('select');
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [boardGesture, setBoardGesture] = useState(false);
  const cameraUsed = useRef(Boolean(page.camera));
  const viewportRef = useRef<HTMLDivElement>(null);
  const gesturePointer = useRef<number | null>(null);
  const nodeDrag = useRef<{ pointerId: number; x: number; y: number; beforeSnapshot: CanvasHistorySnapshot; delta?: { dx: number; dy: number };
    move: (dx: number, dy: number, disabled: boolean) => void } | null>(null);
  const guideDrag = useRef<GuideDrag | null>(null);
  const applyingDrag = useRef(false);
  const deferredChanges = useRef<LayoutChange[]>([]);
  const panStart = useRef<{ pointerId: number; screenX: number; screenY: number; camera: CanvasCamera } | null>(null);
  const annotationPress = useRef<{ pointerId: number; x: number; y: number; screenX: number; screenY: number; image: HTMLImageElement | null; moved: boolean } | null>(null);
  const annotationPinDrag = useRef<AnnotationPinDrag | null>(null);
  const draggedPinClick = useRef<string | null>(null);
  const savingPinPositions = useRef(new Set<string>());
  const annotationPin = useRef<HTMLElement | null>(null);
  const bindAnnotationPin = useCallback((element: HTMLElement | null) => { annotationPin.current = element; }, []);
  const followingBoard = useRef<{ id: string; viewId: string; fit?: boolean } | null>(null);
  const followingImagePin = useRef<ImageAnchor | null>(null);
  const handActive = canvasTool === 'hand' || spacePressed;
  const annotatingCanvas = mode === 'annotate' && !calloutPickState && !handActive && !isPanning && !boardGesture;
  const showPins = !calloutPickState && (mode === 'annotate' || drawerOpen);
  const pageAnnotations = useMemo(() => annotations.flatMap<CanvasAnnotation>((item, index) => {
    const anchor = getAnnotationAnchor(item);
    return (anchor.kind === 'node' || anchor.kind === 'canvas') && anchor.pageId === page.id ? [{ item, anchor, number: index + 1 }] : [];
  }), [annotations, page.id]);
  const selectedCanvasAnnotation = showPins ? pageAnnotations.find(({ item, anchor }) => item.id === selectedAnnId &&
    (anchor.kind === 'canvas' || images.some((node) => node.id === anchor.nodeId))) : undefined;

  const bounds = computePageBounds(artboards, notes, groups, measuredHeights, measuredNoteHeights, images, measuredImageHeights);
  const { minX, minY, maxX, maxY } = bounds;
  const { width: viewportWidth, height: viewportHeight } = viewport;

  const defaultTokens = useMemo(() => Object.fromEntries(
    (manifest.tokens ?? []).map((token) => [token.key, token.defaultValue]),
  ), [manifest.tokens]);
  const [tokens, setTokens] = useState<Record<string, number>>(defaultTokens);

  const replaceLayout = useCallback((next: StudyCanvasLayout) => {
    layoutRef.current = next;
    setLayout(next);
  }, []);

  const replaceCallouts = useCallback((next: CalloutItem[]) => {
    calloutsRef.current = next;
    setCallouts(next);
  }, []);

  const replaceHistory = useCallback((next: CanvasHistory) => {
    if (next === historyRef.current) return;
    historyRef.current = next;
    setHistory(next);
  }, []);

  const recordHistory = useCallback((before: CanvasHistorySnapshot, after: CanvasHistorySnapshot) => {
    replaceHistory(pushCanvasHistory(historyRef.current, before, after));
  }, [replaceHistory]);

  const updateLayout = useCallback((change: LayoutChange, record = true) => {
    if (record && (gesturePointer.current !== null || convertingNote.current)) {
      deferredChanges.current.push(change);
      return;
    }
    const current = layoutRef.current;
    const next = change(current);
    if (record) recordHistory(captureCanvasSnapshot(current, calloutsRef.current), captureCanvasSnapshot(next, calloutsRef.current));
    replaceLayout(next);
  }, [recordHistory, replaceLayout]);

  const updatePage = useCallback((change: (current: CanvasPage) => CanvasPage, record = !applyingDrag.current) => {
    updateLayout((current) => ({ ...current, pages: current.pages.map((entry) => entry.id === activePageId ? change(entry) : entry) }), record);
  }, [activePageId, updateLayout]);

  const updateCamera = useCallback((change: (current: CanvasCamera) => CanvasCamera) => {
    cameraUsed.current = true;
    followingBoard.current = null;
    followingImagePin.current = null;
    updatePage((current) => ({ ...current, camera: change(current.camera ?? initialCamera) }), false);
  }, [updatePage]);

  const fitAll = useCallback(() => {
    if (!viewportWidth || !viewportHeight) return;
    const next = emptyPage ? initialCamera : computeFitCamera({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
      viewportWidth, viewportHeight);
    if (emptyPage && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      viewportRef.current?.animate([
        { backgroundPosition: `${camera.x}px ${camera.y}px`, backgroundSize: `${Math.max(8, 20 * camera.zoom)}px` },
        { backgroundPosition: '0px 0px', backgroundSize: '20px' },
      ], { duration: 180, easing: 'ease-out' });
    }
    updateCamera(() => next);
  }, [emptyPage, minX, minY, maxX, maxY, viewportWidth, viewportHeight, camera, updateCamera]);

  function worldPoint(x = viewportWidth / 2, y = viewportHeight / 2) {
    return { x: (x - camera.x) / camera.zoom, y: (y - camera.y) / camera.zoom };
  }

  function centeredPosition(width: number, height: number) {
    const center = worldPoint();
    return { x: center.x - width / 2, y: center.y - height / 2 };
  }

  function centerArtboard(node: ArtboardNode, reset = false) {
    const height = measuredHeights[node.id] ?? node.height;
    updateCamera((current) => centerCameraOnWorldPoint(reset ? { ...current, zoom: 1 } : current,
      node.x + node.width / 2, node.y + height / 2, viewportWidth, viewportHeight));
  }

  function zoomBy(delta: number) {
    updateCamera((current) => zoomCanvasAtPoint(current, current.zoom + delta, viewportWidth / 2, viewportHeight / 2));
  }

  function resetZoom() {
    if (activeArtboard) centerArtboard(activeArtboard, true);
    else updateCamera((current) => zoomCanvasAtPoint(current, 1, viewportWidth / 2, viewportHeight / 2));
  }

  function activateArtboard(id: string | null) {
    setActiveNode(null);
    setFocusNoteId(null);
    if (id === activeArtboard?.id) return;
    followingBoard.current = null;
    setActiveArtboardId(id);
    setSelectedAnnId(null);
    setHoverCalloutId(null);
  }

  function updateArtboard(id: string, patch: Partial<ArtboardNode>) {
    updatePage((current) => ({ ...current,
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

  function addArtboard(duplicate?: ArtboardNode, viewId?: string) {
    const node = createNextArtboard(artboards, manifest, { base: duplicate ?? activeArtboard ?? undefined, duplicate: Boolean(duplicate), viewId });
    updatePage((current) => ({ ...current, artboards: [...current.artboards, node] }));
    activateArtboard(node.id);
    if (artboards.length) centerArtboard(node);
    else {
      cameraUsed.current = true;
      followingBoard.current = { id: node.id, viewId: node.viewId, fit: true };
    }
  }

  function removeArtboard(id: string) {
    const index = artboards.findIndex((node) => node.id === id);
    const remaining = artboards.filter((node) => node.id !== id);
    updatePage((current) => ({ ...current, artboards: current.artboards.filter((node) => node.id !== id) }));
    setMeasuredHeights((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
    if (activeArtboard?.id === id) {
      const next = remaining[Math.min(index, remaining.length - 1)];
      activateArtboard(next?.id ?? null);
      if (next) centerArtboard(next);
    }
  }

  function resetPageInteraction(next: CanvasPage) {
    cameraUsed.current = Boolean(next.camera);
    followingBoard.current = null;
    followingImagePin.current = null;
    nodeDrag.current = null;
    guideDrag.current = null;
    setSnapLines([]);
    setGuidePreview(null);
    setSelectedGuideId(null);
    gesturePointer.current = null;
    panStart.current = null;
    annotationPress.current = null;
    const draggedItem = annotationPinDrag.current?.item;
    if (draggedItem) previewPinPosition(draggedItem.id);
    annotationPinDrag.current = null;
    setBoardGesture(false);
    setIsPanning(false);
    setSpacePressed(false);
    setActiveArtboardId(next.artboards[0]?.id ?? null);
    setActiveNode(null);
    setFocusNoteId(null);
    setSelectedAnnId(null);
    setDraftAnchor(null);
    setHoverCalloutId(null);
    setCalloutPickState(null);
    setCalloutReveal(undefined);
    setDrawerOpen(false);
    setMode((current) => current === 'bench' ? 'spec' : current);
    setReferenceMenuOpen(false);
    setMeasuredHeights({});
    setMeasuredNoteHeights({});
    setMeasuredImageHeights({});
  }

  function switchPage(next: CanvasPage, changePages = (current: CanvasPage[]) => current, record = false) {
    if (next.id === activePageId || gesturePointer.current !== null || convertingNote.current) return;
    resetPageInteraction(next);
    updateLayout((current) => ({ ...current, activePageId: next.id, pages: changePages(current.pages) }), record);
  }

  function addPage(duplicate?: CanvasPage) {
    const next = createNextPage(pages, { duplicate, defaultNamePrefix: t('canvas.pagePrefix') });
    switchPage(next, (current) => [...current, next], true);
  }

  function removePage(id: string) {
    if (pages.length < 2 || convertingNote.current) return;
    const remaining = pages.filter((entry) => entry.id !== id);
    if (id === activePageId) {
      switchPage(remaining[Math.min(pages.findIndex((entry) => entry.id === id), remaining.length - 1)],
        (current) => current.filter((entry) => entry.id !== id), true);
    } else {
      updateLayout((current) => ({ ...current, pages: current.pages.filter((entry) => entry.id !== id) }));
    }
  }

  function restoreHistory(direction: 'undo' | 'redo') {
    if (!canvasReady || !calloutsReady || gesturePointer.current !== null || calloutWriting.current) return;
    const current = captureCanvasSnapshot(layoutRef.current, calloutsRef.current);
    const step = direction === 'undo' ? undoCanvasHistory : redoCanvasHistory;
    const result = step(historyRef.current, current);
    const snapshot = result.snapshot;
    if (!snapshot) return;
    if (!snapshotsEqual(current.callouts, snapshot.callouts)) {
      void withCalloutWrite(async () => {
        const items = await defaultStudyStorage.replaceCallouts(manifest.slug, snapshot.callouts);
        if (!items) return false;
        replaceCallouts(items);
        applyHistory(snapshot, result.history);
        return true;
      }, true);
    } else applyHistory(snapshot, result.history);
  }

  function applyHistory(snapshot: CanvasHistorySnapshot, nextHistory: CanvasHistory) {
    const current = layoutRef.current;
    const pagesChanged = !snapshotsEqual(toCanvasDocument(current).pages, snapshot.pages);
    const next = pagesChanged || current.activePageId !== snapshot.activePageId ? applyCanvasSnapshot(current, snapshot) : current;
    const targetPage = next.pages.find((entry) => entry.id === next.activePageId)!;
    setCalloutPickState(null);
    setCalloutReveal(undefined);
    if (next.activePageId !== current.activePageId) {
      resetPageInteraction(targetPage);
    } else {
      setSelectedGuideId((id) => targetPage.guides.some((guide) => guide.id === id) ? id : null);
      setActiveArtboardId((id) => targetPage.artboards.some((node) => node.id === id) ? id : targetPage.artboards[0]?.id ?? null);
      setActiveNode((selected) => {
        if (!selected) return null;
        const nodes = selected.kind === 'callout' ? snapshot.callouts : targetPage[`${selected.kind}s`];
        return nodes.some(({ id }) => id === selected.id) ? selected : null;
      });
      setFocusNoteId((id) => targetPage.notes.some((node) => node.id === id) ? id : null);
      setSelectedAnnId(null);
      setDraftAnchor(null);
      setHoverCalloutId(null);
    }
    cameraUsed.current = Boolean(targetPage.camera);
    followingBoard.current = null;
    followingImagePin.current = null;
    replaceHistory(nextHistory);
    if (pagesChanged) pendingDocument.current = toCanvasDocument(next);
    replaceLayout(next);
  }

  function updateNote(id: string, patch: Partial<CanvasNoteNode>) {
    updatePage((current) => ({ ...current, notes: current.notes.map((node) => node.id === id ? { ...node, ...patch } : node) }));
  }

  function addNote(source?: CanvasNoteNode) {
    const placement = createNextNote(notes, artboards, activeArtboard ?? undefined, { defaultTitle: t('canvas.defaultNote') });
    const node = source ? { ...source, id: placement.id, x: placement.x, y: source.y }
      : activeArtboard ? placement : { ...placement, ...centeredPosition(placement.width, DEFAULT_NOTE_HEIGHT) };
    updatePage((current) => ({ ...current, notes: [...current.notes, node] }));
    setActiveNode({ kind: 'note', id: node.id });
    setFocusNoteId(node.id);
    setCanvasTool('select');
    updateCamera((current) => {
      const height = node.height ?? (source ? measuredNoteHeights[source.id] : undefined) ?? DEFAULT_NOTE_HEIGHT;
      const zoom = Math.min(Math.max(current.zoom, 0.75), (viewportWidth - 24) / node.width, (viewportHeight - 24) / height);
      return centerCameraOnWorldPoint({ ...current, zoom: zoom > 0 ? zoom : current.zoom },
        node.x + node.width / 2, node.y + height / 2, viewportWidth, viewportHeight);
    });
  }

  function updateGroup(id: string, patch: Partial<CanvasGroupNode>) {
    updatePage((current) => ({ ...current, groups: current.groups.map((node) => node.id === id ? { ...node, ...patch } : node) }));
  }

  function activateImage(id: string) {
    setActiveNode({ kind: 'image', id });
    setFocusNoteId(null);
  }

  function updateImage(id: string, patch: Partial<CanvasImageNode>) {
    updatePage((current) => ({ ...current, images: current.images.map((node) => node.id === id ? { ...node, ...patch } : node) }));
  }

  function addImage(shot: ShotFile, options?: { overlay?: boolean; duplicate?: CanvasImageNode }) {
    const placement = createNextImage(images, artboards, activeArtboard ?? undefined, shot, options);
    const node = activeArtboard || options?.duplicate ? placement
      : { ...placement, ...centeredPosition(placement.width, imageRect(placement).height) };
    activateImage(node.id);
    setCanvasTool('select');
    followingBoard.current = null;
    if (!activeArtboard && !options?.duplicate) {
      cameraUsed.current = true;
      updatePage((current) => ({ ...current, images: [...current.images, node] }));
      return;
    }
    cameraUsed.current = false;
    updatePage((current) => {
      const nextImages = [...current.images, node];
      const nextBounds = computePageBounds(current.artboards, current.notes, current.groups,
        measuredHeights, measuredNoteHeights, nextImages, measuredImageHeights);
      return { ...current, images: nextImages,
        camera: viewportWidth && viewportHeight ? computeFitCamera(nextBounds, viewportWidth, viewportHeight) : current.camera };
    });
  }

  async function importImages(files: readonly File[], drop?: { x: number; y: number }) {
    if (patternCanvas || !files.length) return;
    cameraUsed.current = true;
    followingBoard.current = null;
    setImageImportFailed(false);
    const origin = drop ?? worldPoint();
    let nextLeft: number | undefined = drop?.x;
    for (const file of files) {
      try {
        const uploaded = await defaultStudyStorage.uploadShot(manifest.slug, file);
        if (!uploaded) throw new Error('Image import failed');
        const { shot, shots: updatedShots, width: naturalWidth, height } = uploaded;
        if (updatedShots) {
          setShots((current) => Array.from(new Map([...current, ...updatedShots].map((entry) => [entry.url, entry])).values())
            .sort((left, right) => left.filename.localeCompare(right.filename)));
        }
        const width = clampImageWidth(Math.min(naturalWidth, (viewportWidth - 64) / camera.zoom,
          ((viewportHeight - 64 - IMAGE_HEADER_HEIGHT) / camera.zoom) * naturalWidth / height));
        const x = nextLeft ?? origin.x - width / 2;
        const y = drop?.y ?? origin.y - height * width / naturalWidth / 2;
        updatePage((current) => ({ ...current, images: [...current.images,
          { ...createNextImage(current.images, [], undefined, shot), width, x, y }] }));
        nextLeft = x + width + 24;
      } catch {
        setImageImportFailed(true);
      }
    }
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (patternCanvas || !isImageTransfer(event.dataTransfer)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDraggingImages(true);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (patternCanvas || (!dragDepth.current && !isImageTransfer(event.dataTransfer))) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave() {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDraggingImages(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    const hasImages = isImageTransfer(event.dataTransfer);
    dragDepth.current = 0;
    setDraggingImages(false);
    if (!hasImages || patternCanvas) return;
    event.preventDefault();
    const { left, top } = event.currentTarget.getBoundingClientRect();
    void importImages(Array.from(event.dataTransfer.files), worldPoint(event.clientX - left, event.clientY - top));
  }

  function handlePaste(event: ClipboardEvent) {
    const target = event.target as HTMLElement | null;
    if (comparing || patternCanvas || target?.closest?.('[data-research-panel]') || !canvasReady || editingStudy || guideOpen || aboutOpen || settingsOpen || event.defaultPrevented || target?.closest?.(textInput) || target?.isContentEditable) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const files = Array.from(clipboard.files).filter((file) => file.type.startsWith('image/'));
    if (!files.length) {
      for (const item of Array.from(clipboard.items)) {
        if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (!files.length) return;
    event.preventDefault();
    void importImages(files);
  }

  function addGroup() {
    const image = activeNode?.kind === 'image' ? images.find((node) => node.id === activeNode.id) : undefined;
    const placement = createNextGroup(groups, artboards, activeArtboard ?? undefined, measuredHeights,
      { defaultTitle: t('canvas.defaultGroup'), image, measuredImageHeights });
    const node = activeArtboard || image ? placement
      : { ...placement, ...centeredPosition(placement.width, placement.height) };
    updatePage((current) => ({ ...current, groups: [...current.groups, node] }));
    setActiveNode({ kind: 'group', id: node.id });
    setCanvasTool('select');
    if ((activeArtboard || image) && viewportWidth && viewportHeight) {
      updateCamera(() => computeFitCamera(computePageBounds([], [], [node]), viewportWidth, viewportHeight));
    }
  }

  function startBoardGesture(pointerId: number) {
    if (gesturePointer.current !== null || panStart.current || calloutWriting.current || !calloutsReady) return false;
    cameraUsed.current = true;
    followingBoard.current = null;
    followingImagePin.current = null;
    gesturePointer.current = pointerId;
    setBoardGesture(true);
    return true;
  }

  function endBoardGesture(pointerId: number) {
    if (gesturePointer.current !== pointerId) return;
    gesturePointer.current = null;
    setBoardGesture(false);
    const changes = deferredChanges.current.splice(0);
    for (const change of changes) updateLayout(change);
  }

  function finishHistoryGesture(drag: { pointerId: number; beforeSnapshot: CanvasHistorySnapshot }) {
    recordHistory(drag.beforeSnapshot, captureCanvasSnapshot(layoutRef.current, calloutsRef.current));
    endBoardGesture(drag.pointerId);
  }

  function startNodeDrag(kind: CanvasNodeKind, id: string, movingGroup?: CanvasGroupNode): StartCanvasDrag {
    return (event, rect, drag) => {
      if (event.button !== 0 || !startBoardGesture(event.pointerId)) return false;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const targets = ([
        ['artboard', artboards.map((node) => ({ ...node, height: measuredHeights[node.id] ?? node.height }))],
        ['note', notes.map((node) => ({ ...node, height: node.height ?? measuredNoteHeights[node.id] ?? DEFAULT_NOTE_HEIGHT }))],
        ['image', images.map((node) => ({ id: node.id, ...imageRect(node, measuredImageHeights) }))],
        ['group', groups],
      ] as const).flatMap(([targetKind, nodes]) => nodes.filter((node) => {
        if (targetKind === kind && node.id === id) return false;
        if (!movingGroup) return true;
        if (targetKind !== 'group') return !isRectInsideGroup(node, movingGroup);
        return node.x < movingGroup.x || node.y < movingGroup.y ||
          node.x + node.width > movingGroup.x + movingGroup.width || node.y + node.height > movingGroup.y + movingGroup.height;
      }));
      const { zoom } = camera;
      const apply = (first: number, second: number) => {
        applyingDrag.current = true;
        try {
          drag.apply(first, second);
        } finally {
          applyingDrag.current = false;
        }
      };
      nodeDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY,
        beforeSnapshot: captureCanvasSnapshot(layoutRef.current, calloutsRef.current),
        move: (screenDx, screenDy, disabled) => {
          const dx = screenDx / zoom;
          const dy = screenDy / zoom;
          if (drag.kind === 'move') {
            const result = computeMoveSnap({ ...rect, x: rect.x + dx, y: rect.y + dy }, targets, guides, zoom, disabled);
            apply(result.x, result.y);
            setSnapLines(result.lines);
            return;
          }
          const { right, bottom, aspectRatio } = drag;
          const widthDelta = aspectRatio ? (dx + dy * aspectRatio) / (1 + aspectRatio ** 2) : dx;
          const width = right ? right(rect.width + widthDelta) : rect.width;
          const height = aspectRatio ? width * aspectRatio : bottom ? bottom(rect.height + dy) : rect.height;
          const snapped = computeResizeSnap({ ...rect, width, height }, { right: !!right, bottom: !!(bottom || aspectRatio) },
            targets, guides, zoom, disabled);
          const useBottomSnap = aspectRatio && snapped.lines.some((line) => line.axis === 'y') &&
            (!snapped.lines.some((line) => line.axis === 'x') || Math.abs(snapped.height - height) < Math.abs(snapped.width - width));
          const snappedWidth = aspectRatio && useBottomSnap ? snapped.height / aspectRatio : snapped.width;
          const nextWidth = right ? right(snappedWidth) : width;
          const nextHeight = aspectRatio ? nextWidth * aspectRatio : bottom ? bottom(snapped.height) : height;
          apply(nextWidth, nextHeight);
          setSnapLines(snapped.lines.filter((line) => line.axis === 'x'
            ? Math.abs(rect.x + nextWidth - line.position) <= 0.5
            : Math.abs(rect.y + nextHeight - line.position) <= (aspectRatio ?? 1) / 2));
        } };
      return true;
    };
  }

  function moveNodeDrag(event: React.PointerEvent) {
    const start = nodeDrag.current;
    if (start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dx && !dy && !start.delta) return;
    start.delta = { dx, dy };
    start.move(dx, dy, !preferences.enableSnap || event.altKey);
  }

  function endNodeDrag(event: React.PointerEvent) {
    const drag = nodeDrag.current;
    if (drag?.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') moveNodeDrag(event);
    nodeDrag.current = null;
    setSnapLines([]);
    finishHistoryGesture(drag);
  }

  function startGroupMove(event: Parameters<StartCanvasDrag>[0], group: CanvasGroupNode) {
    const memberBoards = new Map(artboards.filter((node) => isRectInsideGroup({ ...node,
      height: measuredHeights[node.id] ?? node.height }, group)).map((node) => [node.id, node]));
    const memberNotes = new Map(notes.filter((node) => isRectInsideGroup({ ...node,
      height: node.height ?? measuredNoteHeights[node.id] ?? DEFAULT_NOTE_HEIGHT }, group)).map((node) => [node.id, node]));
    const memberImages = new Map(images.filter((node) => isRectInsideGroup(imageRect(node, measuredImageHeights), group)).map((node) => [node.id, node]));
    startNodeDrag('group', group.id, group)(event, group, { kind: 'move', apply: (x, y) => {
      const dx = x - group.x;
      const dy = y - group.y;
      function moved<T extends { id: string; x: number; y: number }>(node: T, members: ReadonlyMap<string, T>) {
        const from = members.get(node.id);
        return from ? { ...node, x: from.x + dx, y: from.y + dy } : node;
      }
      updatePage((current) => ({ ...current,
        groups: current.groups.map((node) => node.id === group.id ? { ...node, x, y } : node),
        artboards: current.artboards.map((node) => moved(node, memberBoards)),
        notes: current.notes.map((node) => moved(node, memberNotes)),
        images: current.images.map((node) => moved(node, memberImages)),
      }));
    } });
  }

  function guidePointer(event: React.PointerEvent) {
    const bounds = viewportRef.current!.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function startGuideDrag(event: React.PointerEvent<HTMLElement>, axis: CanvasGuide['axis'], existing?: CanvasGuide) {
    if (!canvasReady || event.button !== 0 || !startBoardGesture(event.pointerId)) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const start = guidePointer(event)[axis];
    const pointerWorld = (start - camera[axis]) / camera.zoom;
    const guide = existing ?? createCanvasGuide(guides, axis, Math.round(pointerWorld));
    setSelectedGuideId(existing?.id ?? null);
    guideDrag.current = { pointerId: event.pointerId, guide, isNew: !existing, start,
      offset: existing ? guide.position - pointerWorld : 0, moved: false,
      beforeSnapshot: captureCanvasSnapshot(layoutRef.current, calloutsRef.current) };
  }

  function previewGuide(drag: GuideDrag, point: { x: number; y: number }): GuidePreview {
    const { axis } = drag.guide;
    const position = Math.round((point[axis] - camera[axis]) / camera.zoom + drag.offset);
    return { ...point, guide: { ...drag.guide, position } };
  }

  function moveGuideDrag(event: React.PointerEvent) {
    const drag = guideDrag.current;
    if (drag?.pointerId !== event.pointerId) return;
    const point = guidePointer(event);
    if (Math.abs(point[drag.guide.axis] - drag.start) >= 2) drag.moved = true;
    if (drag.moved) setGuidePreview(previewGuide(drag, point));
  }

  function removeGuide(id: string, record = true) {
    updatePage((current) => ({ ...current, guides: current.guides.filter((guide) => guide.id !== id) }), record);
    setSelectedGuideId(null);
  }

  function endGuideDrag(event: React.PointerEvent) {
    const drag = guideDrag.current;
    if (drag?.pointerId !== event.pointerId) return;
    guideDrag.current = null;
    setGuidePreview(null);
    try {
      if (event.type !== 'pointerup') return;
      const point = guidePointer(event);
      const { axis, id } = drag.guide;
      if (!drag.moved && Math.abs(point[axis] - drag.start) < 2) return;
      if (point.x < 0 || point.y < 0 || point.x >= viewportWidth || point.y >= viewportHeight) return;
      const inset = showRulers ? RULER_SIZE : 0;
      const cross = axis === 'x' ? 'y' : 'x';
      if (point[axis] < inset && point[cross] >= inset && !drag.isNew) removeGuide(id, false);
      if (point.x < inset || point.y < inset) return;
      const { guide } = previewGuide(drag, point);
      updatePage((current) => ({ ...current, guides: drag.isNew ? [...current.guides, guide]
        : current.guides.map((entry) => entry.id === id ? guide : entry) }), false);
      setSelectedGuideId(id);
    } finally {
      finishHistoryGesture(drag);
    }
  }

  function toggleRulers() {
    if (!guideDrag.current) updatePreferences({ defaultShowRulers: !showRulers });
  }

  function renderGuide(guide: CanvasGuide, preview = false) {
    const vertical = guide.axis === 'x';
    const selected = guide.id === selectedGuideId || preview;
    const screen = guide.position * camera.zoom + camera[guide.axis];
    return <button key={guide.id} type="button" data-canvas-guide={guide.axis} data-guide-id={guide.id}
      aria-hidden={preview || undefined} tabIndex={preview ? -1 : 0} aria-pressed={selected}
      aria-label={`${guide.axis.toUpperCase()}: ${guide.position}`}
      onPointerDown={preview ? undefined : (event) => startGuideDrag(event, guide.axis, guide)}
      onFocus={preview ? undefined : () => setSelectedGuideId(guide.id)}
      onClick={preview ? undefined : () => setSelectedGuideId(guide.id)}
      className={`absolute z-10 touch-none focus-visible:outline-none ${preview || isPanning || handActive ? 'pointer-events-none' : ''}
        ${vertical ? 'inset-y-0 w-[7px] cursor-ew-resize' : 'inset-x-0 h-[7px] cursor-ns-resize'}`}
      style={vertical ? { left: screen - 3 } : { top: screen - 3 }}>
      <span className={`pointer-events-none absolute bg-(--cl-info) ${selected ? 'opacity-100 ring-1 ring-(--cl-info)/25' : 'opacity-75'}
        ${vertical ? 'inset-y-0 left-[3px] w-px' : 'inset-x-0 top-[3px] h-px'}`} />
    </button>;
  }

  function focusView(viewId: string) {
    const node = activeArtboard?.viewId === viewId ? activeArtboard : artboards.find((board) => board.viewId === viewId);
    if (node) {
      activateArtboard(node.id);
      centerArtboard(node);
    } else if (manifest.views.some((entry) => entry.id === viewId)) {
      if (!activeArtboard) { addArtboard(undefined, viewId); return; }
      changeArtboardView(activeArtboard, viewId);
      centerArtboard(activeArtboard);
      followingBoard.current = { id: activeArtboard.id, viewId };
    }
  }

  const measureArtboard = useCallback((id: string, height: number) => {
    setMeasuredHeights((current) => current[id] === height ? current : { ...current, [id]: height });
  }, []);

  const measureNote = useCallback((id: string, height: number) => {
    setMeasuredNoteHeights((current) => current[id] === height ? current : { ...current, [id]: height });
  }, []);

  const measureImage = useCallback((id: string, height: number) => {
    setMeasuredImageHeights((current) => current[id] === height ? current : { ...current, [id]: height });
  }, []);

  useLayoutEffect(() => {
    const anchor = followingImagePin.current;
    if (!anchor || anchor.pageId !== page.id || !selectedCanvasAnnotation) return;
    const node = images.find((entry) => entry.id === anchor.nodeId);
    const height = measuredImageHeights[anchor.nodeId];
    if (!node || height === undefined) return;
    updateCamera((current) => centerCameraOnWorldPoint(current, node.x + node.width * anchor.xPct,
      node.y + height * anchor.yPct, viewportWidth, viewportHeight));
  }, [page.id, selectedCanvasAnnotation, images, measuredImageHeights, updateCamera, viewportWidth, viewportHeight]);

  const activeHeight = activeArtboard ? measuredHeights[activeArtboard.id] ?? activeArtboard.height : 0;
  useLayoutEffect(() => {
    const following = followingBoard.current;
    if (!activeArtboard || following?.id !== activeArtboard.id || following.viewId !== activeArtboard.viewId || !viewportWidth || !viewportHeight) return;
    updatePage((current) => {
      const next = following.fit
        ? computeFitCamera(computePageBounds([activeArtboard], [], [], { [activeArtboard.id]: activeHeight }), viewportWidth, viewportHeight)
        : centerCameraOnWorldPoint(current.camera ?? initialCamera, activeArtboard.x + activeArtboard.width / 2,
          activeArtboard.y + activeHeight / 2, viewportWidth, viewportHeight);
      return { ...current, camera: next };
    }, false);
  }, [activeArtboard, activeHeight, viewportWidth, viewportHeight, updatePage]);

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
    const dock = dockRef.current;
    if (!dock) return;
    const clampPosition = () => setDockPosition((current) => {
      if (!current) return current;
      const next = clampDockPosition(current, dock);
      return next.x === current.x && next.y === current.y ? current : next;
    });
    clampPosition();
    const observer = new ResizeObserver(clampPosition);
    observer.observe(dock);
    if (dock.parentElement) observer.observe(dock.parentElement);
    window.addEventListener('resize', clampPosition);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', clampPosition);
    };
  }, []);

  useEffect(() => {
    try {
      if (dockPosition) window.localStorage.setItem(dockStorageKey, JSON.stringify(dockPosition));
      else window.localStorage.removeItem(dockStorageKey);
    } catch {
      return;
    }
  }, [dockPosition]);

  function startDockDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || dockDrag.current || !dockRef.current) return;
    const { left, top } = dockRef.current.getBoundingClientRect();
    const parent = viewportRef.current!.getBoundingClientRect();
    dockDrag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      position: { x: left - parent.left, y: top - parent.top }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDockDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dockDrag.current;
    const dock = dockRef.current;
    if (!dock || drag?.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && dx === 0 && dy === 0) return;
    drag.moved = true;
    setDockPosition(clampDockPosition({ x: drag.position.x + dx, y: drag.position.y + dy }, dock));
  }

  function stopDockDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (dockDrag.current?.pointerId === event.pointerId) dockDrag.current = null;
  }

  useLayoutEffect(() => {
    if (cameraUsed.current || !viewportWidth || !viewportHeight) return;
    const next = emptyPage ? initialCamera : computeFitCamera({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
      viewportWidth, viewportHeight);
    updatePage((current) => ({ ...current, camera: next }), false);
  }, [canvasReady, emptyPage, minX, minY, maxX, maxY, viewportWidth, viewportHeight, updatePage]);

  const flushCanvas = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const doc = pendingDocument.current;
    if (!doc) return;
    pendingDocument.current = null;
    const slug = study.manifest.slug;
    saveLocalCanvasDraft(slug, doc);
    if (patternCanvas) return;
    saveQueue.current = saveQueue.current.then(async () => {
      if (await defaultStudyStorage.saveCanvas(slug, doc)) clearLocalCanvasDraft(slug, doc);
    });
  }, [study.manifest.slug, patternCanvas]);

  useEffect(() => {
    let mounted = true;
    const slug = study.manifest.slug;
    const canvasTarget = initialTarget.current;
    const source = import.meta.env.DEV && !patternCanvas ? defaultStudyStorage.loadCanvas(slug, study.initialCanvas) : Promise.resolve(study.initialCanvas);
    void source.then((raw) => {
      if (!mounted) return;
      const document = parseCanvasDocument(raw, study.manifest);
      const rawDraft = canvasTarget ? null : loadLocalCanvasDraft(slug);
      const draft = parseCanvasDocument(rawDraft, study.manifest);
      const legacy = !canvasTarget && !document && !draft && raw == null ? loadLegacyLocalCanvas(study.manifest) : null;
      let next = restoreCanvas(study, draft ?? document, !canvasTarget);
      const targetPage = canvasTarget && document?.pages.find((entry) => entry.id === (canvasTarget.pageId || document.activePageId));
      const targetBoard = targetPage && (canvasTarget?.artboardId ? targetPage.artboards.find((entry) => entry.id === canvasTarget.artboardId) : targetPage.artboards[0]);
      if (targetPage) next = { ...next, activePageId: targetPage.id };
      if (canvasTarget) setDeepLinkMissing(!targetPage || Boolean((canvasTarget.artboardId || canvasTarget.calloutId) && !targetBoard));
      lastPages.current = next.pages;
      lastContent.current = JSON.stringify(toCanvasDocument(next).pages);
      if (legacy || (draft && JSON.stringify(draft) !== JSON.stringify(document))) {
        pendingDocument.current = toCanvasDocument(next);
      } else if (draft && document && !patternCanvas) {
        clearLocalCanvasDraft(slug, rawDraft);
      }
      const active = next.pages.find((entry) => entry.id === next.activePageId)!;
      cameraUsed.current = Boolean(targetBoard || active.camera);
      if (targetBoard) {
        followingBoard.current = { id: targetBoard.id, viewId: targetBoard.viewId, fit: true };
        setDeepLinkBoard(targetBoard);
      }
      if (!canvasTarget?.calloutId && !canvasTarget?.annotationId) initialTargetPending.current = false;
      setActiveArtboardId(targetBoard?.id ?? active.artboards[0]?.id ?? null);
      replaceHistory(createCanvasHistory());
      replaceLayout(next);
      setCanvasReady(true);
    });
    return () => { mounted = false; };
  }, [study, patternCanvas, replaceHistory, replaceLayout]);

  useEffect(() => {
    const id = initialTarget.current?.calloutId;
    if (!id || !deepLinkBoard || !calloutsReady) return;
    const item = calloutsRef.current.find((entry) => entry.id === id && (!entry.views?.length || entry.views.includes(deepLinkBoard.viewId)));
    if (!item) { setDeepLinkMissing(true); return; }
    selectCallout(id);
    setCalloutReveal({ id, edit: false, boardId: deepLinkBoard.id });
    initialTargetPending.current = false;
  }, [calloutsReady, deepLinkBoard]);

  useLayoutEffect(() => {
    if (!canvasReady) return;
    if (!initialTarget.current) {
      if (!boardGesture && !isPanning) saveLocalCameras(manifest.slug, layout);
      saveLocalActivePage(manifest.slug, layout.activePageId);
    }
    const gestureEnded = wasBoardGesture.current && !boardGesture;
    wasBoardGesture.current = boardGesture;
    if (!samePageContent(lastPages.current, layout.pages)) {
      const doc = toCanvasDocument(layout);
      const content = JSON.stringify(doc.pages);
      if (content !== lastContent.current) {
        lastContent.current = content;
        pendingDocument.current = doc;
        if (saveTimer.current !== null) clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    }
    lastPages.current = layout.pages;
    if (boardGesture) {
      if (saveTimer.current !== null) clearTimeout(saveTimer.current);
      saveTimer.current = null;
    } else if (pendingDocument.current) {
      pendingDocument.current = { ...pendingDocument.current, activePageId: layout.activePageId };
      if (gestureEnded) flushCanvas();
      else if (saveTimer.current === null) saveTimer.current = setTimeout(flushCanvas, 250);
    }
  }, [canvasReady, boardGesture, isPanning, layout, manifest.slug, canvasTarget, flushCanvas]);

  useEffect(() => {
    window.addEventListener('pagehide', flushCanvas);
    return () => {
      window.removeEventListener('pagehide', flushCanvas);
      flushCanvas();
    };
  }, [flushCanvas]);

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

  useEffect(() => {
    let mounted = true;
    const slug = study.manifest.slug;
    if (patternCanvas) { setCalloutsReady(true); return; }
    void defaultStudyStorage.loadAnnotations(slug, study.initialAnnotations).then((items) => {
      if (mounted) setAnnotations(items);
    });
    const calloutSource = canvasTarget && !import.meta.env.DEV ? Promise.resolve(study.callouts) : defaultStudyStorage.loadCallouts(slug, study.callouts);
    void calloutSource.then((items) => {
      if (!mounted) return;
      const currentHistory = historyRef.current;
      const hydrate = (snapshot: CanvasHistorySnapshot) => ({ ...snapshot, callouts: structuredClone(items) });
      replaceHistory({ past: currentHistory.past.map(hydrate), future: currentHistory.future.map(hydrate) });
      replaceCallouts(items);
      setCalloutsReady(true);
    });
    void defaultStudyStorage.loadShots(slug, study.initialShots).then((items) => {
      if (mounted) setShots((current) => Array.from(new Map([...items, ...current].map((entry) => [entry.url, entry])).values()));
    });
    return () => { mounted = false; };
  }, [study, patternCanvas, replaceCallouts, replaceHistory]);

  const handleWheel = useCallback((event: WheelEvent, frame?: HTMLIFrameElement) => {
    const element = viewportRef.current;
    const target = event.target;
    const hit = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
    if (!element || gesturePointer.current !== null || panStart.current || annotationPinDrag.current ||
        hit?.closest('[data-floating-ui], [data-canvas-note] textarea')) return;
    // Outside an open shadow tree, event.target is the host. composedPath still
    // lists the inner scrollport. Stop at the hit specimen root so a port
    // outside that root cannot claim the wheel.
    const path = wheelBoxesFromComposedPath(event, (node) => node instanceof HTMLElement ? boxFromElement(node) : null);
    const rect = element.getBoundingClientRect();
    const frameRect = frame?.getBoundingClientRect();
    const frameScale = frame && frameRect ? frameRect.width / frame.clientWidth : 1;
    const x = (frameRect?.left ?? 0) + event.clientX * frameScale - rect.left;
    const y = (frameRect?.top ?? 0) + event.clientY * frameScale - rect.top;
    const active = layoutRef.current.pages.find((entry) => entry.id === layoutRef.current.activePageId);
    const next = applySpecimenWheel(event, path, handActive, active?.camera ?? initialCamera, element.clientHeight, x, y);
    if (next) updateCamera(() => next);
  }, [handActive, updateCamera]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => handleWheel(event);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [handleWheel]);

  function usePointerTool() {
    setCanvasTool('select');
    setDraftAnchor(null);
    setMode((current) => current === 'annotate' ? 'interact' : current);
  }

  function changeMode(next: StageMode) {
    if (next === 'annotate' && !import.meta.env.DEV) return;
    setCalloutPickState(null);
    if (next !== 'spec') setActiveNode((node) => node?.kind === 'callout' ? null : node);
    if (next === 'annotate' || next === 'interact') setCanvasTool('select');
    if (next !== 'annotate') setDraftAnchor(null);
    setMode(next);
  }

  function handleKeyDown(event: KeyboardEvent) {
    const target = event.target as Element | null;
    if (aboutOpen || settingsOpen || guideOpen || editingStudy || evidenceId) return;
    if (handleSettingsShortcut(event, () => { setSpacePressed(false); setSettingsOpen(true); })) return;
    if (comparing) return;
    if (event.key === 'Alt' && nodeDrag.current?.delta) {
      const { delta, move } = nodeDrag.current;
      move(delta.dx, delta.dy, true);
    }
    if (target?.closest?.('[data-research-panel]') || event.defaultPrevented || event.altKey || event.isComposing) return;
    if (event.key === 'Escape' && calloutPickState) {
      event.preventDefault();
      setCalloutPickState(null);
      return;
    }
    if (handleQuickGuideShortcut(event, () => { setSpacePressed(false); setGuideOpen(true); })) return;
    if (!canvasReady) return;
    const key = event.key.toLowerCase();
    const zoomKey = key === '0' || key === '+' || key === '=' || key === '-';
    if ((event.metaKey || event.ctrlKey) && (key === 'z' || (event.ctrlKey && key === 'y'))) {
      if (target?.closest?.(textInput) || (target as HTMLElement | null)?.isContentEditable) return;
      event.preventDefault();
      restoreHistory(event.shiftKey || key === 'y' ? 'redo' : 'undo');
      return;
    }
    if ((event.metaKey || event.ctrlKey) && !zoomKey) return;
    if (event.key === 'Escape') {
      if (target?.closest?.('[data-canvas-note] input, [data-canvas-note] textarea, [data-canvas-group] input')) {
        (target as HTMLElement).blur();
      }
      setSelectedAnnId(null);
      setSelectedGuideId(null);
      setActiveNode((node) => node?.kind === 'callout' ? null : node);
      return;
    }
    if (target?.closest?.(textInput) || (target as HTMLElement | null)?.isContentEditable) return;
    if (gesturePointer.current !== null) return;
    if (key === 'r' && event.shiftKey && !event.repeat) {
      toggleRulers();
      event.preventDefault();
      return;
    }
    if (!patternCanvas && key === 'i' && !event.repeat && (!target?.closest?.('[role="dialog"][data-floating-ui]') ||
        target?.closest?.('.canvas-reference-menu'))) {
      event.preventDefault();
      setReferenceMenuOpen((open) => !open);
      return;
    }
    if (target?.closest?.('[role="dialog"][data-floating-ui]')) return;
    if (selectedGuideId && !guideDrag.current && (key === 'delete' || key === 'backspace')) {
      removeGuide(selectedGuideId);
      event.preventDefault();
      return;
    }
    const selectedGuide = guides.find((guide) => guide.id === selectedGuideId);
    const direction = selectedGuide?.axis === 'x' ? ['arrowleft', 'arrowright'] : ['arrowup', 'arrowdown'];
    if (selectedGuide && direction.includes(key)) {
      event.preventDefault();
      const delta = (key === direction[0] ? -1 : 1) * (event.shiftKey ? 10 : 1);
      updatePage((current) => ({ ...current, guides: current.guides.map((guide) => guide.id === selectedGuide.id
        ? { ...guide, position: guide.position + delta } : guide) }));
      return;
    }
    if (event.code === 'Space') {
      if (target?.closest?.('button, [role="button"]')) return;
      event.preventDefault();
      setSpacePressed(true);
      return;
    }

    const nextMode = shortcuts[key];
    if (nextMode && !patternCanvas) {
      changeMode(nextMode);
    } else if (key === 'd' && !event.repeat) toggleDocs();
    else if (key === 'n' && !event.repeat) addNote();
    else if (key === 'g' && !event.repeat) addGroup();
    else if (key === 'f') fitAll();
    else if (key === '0') resetZoom();
    else if (key === 'v') usePointerTool();
    else if (key === 'h') setCanvasTool('hand');
    else if (key === '+' || key === '=') zoomBy(0.1);
    else if (key === '-') zoomBy(-0.1);
    else return;
    event.preventDefault();
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.code === 'Space') setSpacePressed(false);
    if (event.key === 'Alt' && !settingsOpen && nodeDrag.current?.delta) {
      const { delta, move } = nodeDrag.current;
      move(delta.dx, delta.dy, !preferences.enableSnap || event.altKey);
    }
  }

  useEffect(() => {
    const blur = () => setSpacePressed(false);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', blur);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('paste', handlePaste);
    };
  });

  function startPan(pointerId: number, screenX: number, screenY: number) {
    if (panStart.current || gesturePointer.current !== null || annotationPinDrag.current) return false;
    cameraUsed.current = true;
    followingBoard.current = null;
    followingImagePin.current = null;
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

  function handleCanvasPointerDown(event: React.PointerEvent<HTMLElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const floating = target.closest('[data-floating-ui]');
    if (floating && (!floating.matches('[data-callout-card]') ||
        !(event.button === 1 || (handActive && !target.closest('input, textarea, button'))))) return;
    if (target.closest('[data-canvas-guide], [data-canvas-ruler], [data-canvas-ruler-corner]')) return;
    if (event.button === 0) setSelectedGuideId(null);
    if (event.button === 0 && (annotationPinDrag.current || target.closest('[data-canvas-pin], [data-canvas-annotation-draft]'))) return;
    if (event.button === 0 && event.isPrimary && annotatingCanvas && !annotationPress.current && !panStart.current && gesturePointer.current === null) {
      const image = target.closest<HTMLImageElement>('img[data-canvas-image-content]');
      const bounds = event.currentTarget.getBoundingClientRect();
      const point = worldPoint(event.clientX - bounds.left, event.clientY - bounds.top);
      const inGroup = groups.some((group) => point.x >= group.x && point.x <= group.x + group.width &&
        point.y >= group.y && point.y <= group.y + group.height);
      if (image || (!target.closest(annotationBackgroundExclusions) && !inGroup)) {
        annotationPress.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY,
          screenX: event.screenX, screenY: event.screenY, image, moved: false };
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
    }
    if (event.button === 0 && target.closest('[data-canvas-note], [data-canvas-group], [data-canvas-image]') &&
        (!handActive || target.closest('input, textarea, button'))) return;
    const onBoard = target.closest('[data-artboard], [data-canvas-image]');
    const shouldPan = event.button === 1 || (event.button === 0 &&
      (spacePressed || (!target.closest('[data-artboard] button') && (handActive || !onBoard))));
    if (!shouldPan || !startPan(event.pointerId, event.screenX, event.screenY)) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest('[data-canvas-note], [data-canvas-group]')) {
      document.activeElement.blur();
    }
    setActiveNode(null);
    setFocusNoteId(null);
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveAnnotationPress(event: React.PointerEvent<HTMLElement>) {
    const press = annotationPress.current;
    if (press?.pointerId !== event.pointerId || press.moved) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < annotationClickDistance) return;
    press.moved = true;
    if (!press.image && startPan(event.pointerId, press.screenX, press.screenY)) {
      setActiveNode(null);
      setFocusNoteId(null);
    }
  }

  function endAnnotationPress(event: React.PointerEvent<HTMLElement>) {
    const press = annotationPress.current;
    if (press?.pointerId !== event.pointerId) return;
    annotationPress.current = null;
    if (event.type !== 'pointerup' || !annotatingCanvas || press.moved ||
        Math.hypot(event.clientX - press.x, event.clientY - press.y) >= annotationClickDistance) return;

    if (press.image) {
      const nodeId = press.image.closest<HTMLElement>('[data-canvas-image]')?.dataset.canvasImage;
      const node = images.find((entry) => entry.id === nodeId);
      const rect = press.image.getBoundingClientRect();
      if (!node || !rect.width || !rect.height) return;
      activateImage(node.id);
      setDraftAnchor({ kind: 'node', nodeType: 'image', pageId: page.id, nodeId: node.id, nodeTitle: node.title || node.filename,
        xPct: clampAnnotationPercent((event.clientX - rect.left) / rect.width),
        yPct: clampAnnotationPercent((event.clientY - rect.top) / rect.height) });
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      setActiveNode(null);
      setFocusNoteId(null);
      setDraftAnchor({ kind: 'canvas', pageId: page.id, ...worldPoint(event.clientX - rect.left, event.clientY - rect.top) });
    }
    setSelectedAnnId(null);
  }

  function startAnnotationPinDrag(event: React.PointerEvent<HTMLElement>, anchor: CanvasAnchor, item?: AnnotationItem) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    draggedPinClick.current = null;
    if (annotationPinDrag.current || panStart.current || gesturePointer.current !== null || (item && savingPinPositions.current.has(item.id))) return;

    const pin = event.currentTarget;
    const rect = pin.getBoundingClientRect();
    const image = anchor.kind === 'node'
      ? pin.closest('[data-canvas-image]')?.querySelector<HTMLImageElement>('[data-canvas-image-content]') ?? undefined
      : undefined;
    followingImagePin.current = null;
    annotationPinDrag.current = {
      pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      offsetX: rect.left + rect.width / 2 - event.clientX, offsetY: rect.top + rect.height / 2 - event.clientY,
      image, anchor, item, moved: false,
    };
    event.preventDefault();
    pin.setPointerCapture(event.pointerId);
  }

  function movedPinAnchor(event: React.PointerEvent<HTMLElement>, drag: AnnotationPinDrag): CanvasAnchor | undefined {
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < annotationPinDragDistance) return;
    drag.moved = true;
    const clientX = event.clientX + drag.offsetX;
    const clientY = event.clientY + drag.offsetY;
    const { anchor } = drag;
    if (anchor.kind === 'node') {
      const bounds = drag.image?.getBoundingClientRect();
      if (!bounds?.width || !bounds.height) return;
      return { ...anchor, xPct: clampAnnotationPercent((clientX - bounds.left) / bounds.width),
        yPct: clampAnnotationPercent((clientY - bounds.top) / bounds.height) };
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    return { ...anchor, ...worldPoint(clientX - bounds.left, clientY - bounds.top) };
  }

  function previewPinPosition(id: string, anchor?: CanvasAnchor) {
    setPinPositions((current) => {
      if (!anchor && !current.has(id)) return current;
      const next = new Map(current);
      if (anchor) next.set(id, anchor);
      else next.delete(id);
      return next;
    });
  }

  function moveAnnotationPin(event: React.PointerEvent<HTMLElement>) {
    const drag = annotationPinDrag.current;
    if (drag?.pointerId !== event.pointerId) return;
    const anchor = movedPinAnchor(event, drag);
    if (!anchor) return;
    if (drag.item) previewPinPosition(drag.item.id, anchor);
    else setDraftAnchor((current) => current && anchor);
  }

  async function persistPinPosition(item: AnnotationItem, anchor: CanvasAnchor) {
    savingPinPositions.current.add(item.id);
    try {
      const result = await defaultStudyStorage.updateAnnotation(manifest.slug, item.id, { anchor, expectedUpdatedAt: item.updatedAt ?? item.createdAt });
      if (result) setAnnotations((items) => items.map((entry) => entry.id === item.id ? result.annotation : entry));
      else showCanvasNotice('error', t('canvas.annotationSaveFailed'));
    } finally {
      savingPinPositions.current.delete(item.id);
      previewPinPosition(item.id);
    }
  }

  function endAnnotationPinDrag(event: React.PointerEvent<HTMLElement>) {
    const drag = annotationPinDrag.current;
    if (drag?.pointerId !== event.pointerId) return;
    annotationPinDrag.current = null;
    const anchor = event.type === 'pointerup' ? movedPinAnchor(event, drag) : undefined;
    if (!drag.moved) return;
    if (!drag.item) {
      setDraftAnchor((current) => current && (anchor ?? drag.anchor));
      return;
    }
    draggedPinClick.current = drag.item.id;
    previewPinPosition(drag.item.id, anchor);
    if (anchor) void persistPinPosition(drag.item, anchor);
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
    const layers = new Map<string, { id: string; label: string; count: number }>();
    for (const callout of callouts) {
      const layer = layers.get(callout.layer);
      if (layer) layer.count += 1;
      else layers.set(callout.layer, { id: callout.layer, label: callout.layerLabel || callout.layer, count: 1 });
    }
    return Array.from(layers.values());
  }, [callouts]);

  const visibleCallouts = useMemo(() => {
    return callouts.filter((c) => {
      const matchView = !c.views || c.views.length === 0 || c.views.includes(view);
      const matchLayer = activeLayer === 'all' || c.layer === activeLayer;
      return matchView && matchLayer;
    });
  }, [callouts, view, activeLayer]);

  const pendingCount = annotations.filter((a) => a.status === 'pending').length;
  const studyKind = manifest.kind || 'study';
  const statusPresets = getPresetsForKind(t, studyKind);
  const currentStatusMeta = getStatusMeta(status, t);

  const dotSpacing = Math.max(8, 20 * camera.zoom);

  const handleChangeStatus = async (next: StudyStatus) => {
    setManifest((current) => ({ ...current, status: next }));
    await defaultStudyStorage.patchManifest(manifest.slug, { status: next });
  };

  async function withCalloutWrite(write: () => Promise<boolean>, blockLayout = false) {
    if (!canvasReady || !calloutsReady || calloutWriting.current || gesturePointer.current !== null) return false;
    calloutWriting.current = true;
    convertingNote.current = blockLayout;
    setCalloutBusy(true);
    try {
      if (await write()) return true;
      showCanvasNotice('error', t('callout.writeFailed'));
      return false;
    } catch {
      showCanvasNotice('error', t('callout.writeFailed'));
      return false;
    } finally {
      calloutWriting.current = false;
      convertingNote.current = false;
      setCalloutBusy(false);
      const changes = deferredChanges.current.splice(0);
      for (const change of changes) updateLayout(change);
    }
  }

  function writeCallouts(write: () => Promise<CalloutItem[] | null>, convert?: () => void) {
    return withCalloutWrite(async () => {
      const items = await write();
      if (!items) return false;
      const before = captureCanvasSnapshot(layoutRef.current, calloutsRef.current);
      convert?.();
      replaceCallouts(items);
      recordHistory(before, captureCanvasSnapshot(layoutRef.current, items));
      return true;
    }, Boolean(convert));
  }

  function handleUpdateCallout(id: string, patch: CalloutPatch) {
    return writeCallouts(() => defaultStudyStorage.updateCallout(manifest.slug, id, patch));
  }

  function selectCallout(id: string) {
    setActiveNode({ kind: 'callout', id });
    setFocusNoteId(null);
  }

  function finishCalloutDrag(pointerId: number, id: string, patch?: CalloutPatch) {
    if (gesturePointer.current !== pointerId) return Promise.resolve(false);
    endBoardGesture(pointerId);
    return patch ? handleUpdateCallout(id, patch) : Promise.resolve(true);
  }

  function beginCalloutPick(intent: CalloutPickState) {
    if (!canvasReady || !calloutsReady || !artboards.length || calloutWriting.current) return;
    setCanvasTool('select');
    if (document.activeElement instanceof HTMLIFrameElement) document.activeElement.blur();
    setSpacePressed(false);
    setDraftAnchor(null);
    setSelectedAnnId(null);
    setDrawerOpen(false);
    closeDocs();
    setHoverCalloutId(null);
    setCalloutPickState(intent);
  }

  function changeConvertedNotes(change: (current: CanvasPage) => CanvasPage) {
    updateLayout((current) => ({ ...current, pages: current.pages.map((entry) => entry.id === page.id ? change(entry) : entry) }), false);
    pendingDocument.current = toCanvasDocument(layoutRef.current);
    flushCanvas();
  }

  function pickCalloutTarget(board: ArtboardNode, target: PickedCalloutTarget) {
    const intent = calloutPickState;
    if (!intent || calloutWriting.current) return;
    const note = intent.kind === 'attach-note' ? layoutRef.current.pages.find((entry) => entry.id === page.id)
      ?.notes.find((entry) => entry.id === intent.noteId) : undefined;
    changeMode('spec');
    if (intent.kind === 'attach-note' && !note) return;
    activateArtboard(board.id);
    setActiveLayer('all');

    const anchor = { ...target, views: [board.viewId] };
    const reveal = (id: string, edit: boolean) => {
      if (layoutRef.current.activePageId !== page.id) return;
      selectCallout(id);
      setCalloutReveal({ id, edit, boardId: board.id });
    };
    void writeCallouts(async () => {
      if (intent.kind === 'retarget-callout') {
        const items = await defaultStudyStorage.updateCallout(manifest.slug, intent.calloutId, anchor);
        if (items) reveal(intent.calloutId, false);
        return items;
      }
      const result = await defaultStudyStorage.createCallout(manifest.slug, {
        ...anchor, layer: 'notes', layerLabel: t('callout.notesLayer'),
        title: note?.title ?? t('canvas.defaultNote'), note: note?.body ?? '',
        accent: note ? resolveNoteColor(note.tone, note.color) : undefined,
        cardWidth: note?.width,
        cardHeight: note?.height,
      });
      if (!result) return null;
      reveal(result.callout.id, intent.kind === 'create');
      return result.callouts;
    }, note ? () => changeConvertedNotes((current) => ({ ...current, notes: current.notes.filter((entry) => entry.id !== note.id) })) : undefined);
  }

  function detachCallout(item: CalloutItem, rect: DOMRect) {
    const viewportRect = viewportRef.current?.getBoundingClientRect();
    if (!viewportRect) return;
    const position = worldPoint(rect.left - viewportRect.left, rect.top - viewportRect.top);
    void writeCallouts(async () => {
      const items = await defaultStudyStorage.deleteCallout(manifest.slug, item.id);
      if (!items) return null;
      setHoverCalloutId((id) => id === item.id ? null : id);
      return items;
    }, () => {
      let newNote: CanvasNoteNode | undefined;
      changeConvertedNotes((current) => {
        const placement = createNextNote(current.notes, current.artboards);
        newNote = { ...placement, ...position,
          title: item.title, body: item.note, tone: calloutTone(item), color: parseNoteHex(item.accent),
          width: item.cardWidth ?? placement.width, height: item.cardHeight };
        return { ...current, notes: [...current.notes, newNote] };
      });
      if (newNote && layoutRef.current.activePageId === page.id) setActiveNode({ kind: 'note', id: newNote.id });
    });
  }

  function revealCallout(rect: DOMRect) {
    setCalloutReveal(undefined);
    const viewportRect = viewportRef.current?.getBoundingClientRect();
    if (!viewportRect) return;
    const margin = 24;
    const dx = Math.max(viewportRect.left + margin - rect.left, Math.min(0, viewportRect.right - margin - rect.right));
    const dy = Math.max(viewportRect.top + margin - rect.top, Math.min(0, viewportRect.bottom - margin - rect.bottom));
    if (dx || dy) updateCamera((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  }

  function animateTarget() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    clearTimeout(focusTimer.current);
    setMovingToTarget(true);
    focusTimer.current = setTimeout(() => setMovingToTarget(false), 380);
  }

  function focusResearchTarget(target: CanvasTarget) {
    const current = layoutRef.current;
    const targetPage = current.pages.find((entry) => entry.id === (target.pageId || current.activePageId));
    const node = targetPage?.artboards.find((entry) => target.artboardId ? entry.id === target.artboardId : true);
    if (!targetPage || !node) { setDeepLinkMissing(true); return; }
    const matchingCallout = target.calloutId && calloutsRef.current.find((item) => item.id === target.calloutId && (!item.views?.length || item.views.includes(node.viewId)));
    setHoverCalloutId(null);
    setActiveNode(null);
    setCalloutReveal(undefined);
    setDeepLinkMissing(false);
    animateTarget();
    if (targetPage.id !== current.activePageId) switchPage(targetPage);
    cameraUsed.current = true;
    setActiveArtboardId(node.id);
    setMode('spec');
    setActiveLayer('all');
    followingBoard.current = { id: node.id, viewId: node.viewId, fit: true };
    if (targetPage.id === current.activePageId) {
      const height = measuredHeights[node.id] ?? node.height;
      updatePage((entry) => ({ ...entry, camera: computeFitCamera(computePageBounds([node], [], [], { [node.id]: height }), viewportWidth, viewportHeight) }), false);
    }
    if (matchingCallout) {
      selectCallout(matchingCallout.id);
      setCalloutReveal({ id: matchingCallout.id, edit: false, boardId: node.id });
    } else if (target.calloutId) setDeepLinkMissing(true);
  }

  const targetKey = canvasTarget && JSON.stringify(canvasTarget);
  useEffect(() => {
    if (!canvasReady || !calloutsReady || targetKey === lastTargetKey.current) return;
    lastTargetKey.current = targetKey;
    if (canvasTarget) focusResearchTarget(canvasTarget);
  }, [targetKey, canvasReady, calloutsReady]);

  const focusPattern: PatternFocus = (kind, id) => {
    const group = groups.find((node) => node.id === id);
    const note = notes.find((node) => node.id === id);
    const image = images.find((node) => node.id === id);
    const rect = group ?? (note && { ...note, height: note.height ?? measuredNoteHeights[id] ?? DEFAULT_NOTE_HEIGHT }) ?? (image && imageRect(image, measuredImageHeights));
    if (!rect) { setDeepLinkMissing(true); return; }
    setDeepLinkMissing(false);
    animateTarget();
    setActiveNode({ kind: group ? 'group' : note ? 'note' : kind, id });
    updateCamera(() => computeFitCamera({ minX: rect.x, minY: rect.y, maxX: rect.x + rect.width, maxY: rect.y + rect.height, width: rect.width, height: rect.height }, viewportWidth, viewportHeight));
  };

  const handleFocusCalloutFromDoc = (item: CalloutItem) => {
    animateTarget();
    setMode('spec');
    const targetView = item.views?.length && !item.views.includes(view) ? item.views[0] : view;
    if (targetView) focusView(targetView);
    if (activeLayer !== 'all' && activeLayer !== item.layer) {
      setActiveLayer('all');
    }
    setHoverCalloutId(item.id);
    setTimeout(() => {
      setHoverCalloutId((prev) => (prev === item.id ? null : prev));
    }, 2200);
  };

  const saveAnnotation = async (payload: AnnotationPayload) => {
    const data = await defaultStudyStorage.createAnnotation(manifest.slug, payload);
    if (data) {
      setAnnotations(data.annotations);
      return data.annotation;
    }
  };

  async function annotateVerifyCheck(entry: VerifyEntry, check: VerifyCheckItem) {
    const key = `${entry.id}:${check.id}`;
    if (verifyAnnotations.current.has(key)) return;
    verifyAnnotations.current.add(key);
    const target = verifyTarget(entry);
    try {
      const annotation = await saveAnnotation({
        anchor: { kind: 'canvas', pageId: target?.page.id ?? page.id,
          x: target ? target.board.x + target.board.width / 2 : 0,
          y: target ? target.board.y + target.board.height / 2 : 0 },
        view: '', selector: '', xPct: 0.5, yPct: 0.5, targetLabel: entry.title,
        tag: check.status === 'diff' ? 'tweak' : 'question', note: [check.title, check.note].filter(Boolean).join('\n\n'),
      });
      if (!annotation) throw new Error('Could not create annotation');
      verifyModel.update((entries, updatedAt) => entries.map((item) => item.id !== entry.id ? item : {
        ...item, updatedAt, checks: item.checks.map((point) => point.id !== check.id ? point : { ...point, annotationId: annotation.id, updatedAt }),
      }));
    } finally {
      verifyAnnotations.current.delete(key);
    }
  }

  const handleCreateAnnotation = async (payload: AnnotationPayload) => {
    const item = await saveAnnotation(payload);
    if (item) setSelectedAnnId(item.id);
  };

  function copyAnnotationLink(item: AnnotationItem, pageId?: string, boardId?: string, relative = false) {
    const anchor = getAnnotationAnchor(item);
    const domView = anchor.kind === 'dom' ? anchor.view : undefined;
    const domPage = anchor.kind === 'dom'
      ? pages.find((entry) => entry.artboards.some((node) => node.viewId === domView))
      : undefined;
    const domBoard = domPage?.artboards.find((node) => node.viewId === domView);
    const hash = anchor.kind === 'document' || anchor.kind === 'evidence'
      ? teardownHref(manifest.slug, {
          section: anchor.kind === 'document' ? anchor.sectionId : undefined,
          snapshot: anchor.kind === 'evidence' ? anchor.snapshotId : undefined,
          annotation: item.id,
        })
      : canvasHref(manifest.slug, {
          page: anchor.kind === 'dom' ? domPage?.id : (anchor.kind === 'node' || anchor.kind === 'canvas' ? anchor.pageId : pageId),
          board: anchor.kind === 'dom' ? domBoard?.id : boardId,
          annotation: item.id,
        });
    return copyDeepLink(hash, relative ? 'relative' : 'absolute').catch(() => {
      showCanvasNotice('error', t('research.linkCopyFailed'));
    });
  }

  const handleToggleStatus = async (item: AnnotationItem) => {
    const nextStatus = item.status === 'resolved' ? 'pending' : 'resolved';
    const data = await defaultStudyStorage.updateAnnotation(manifest.slug, item.id, { status: nextStatus, expectedUpdatedAt: item.updatedAt ?? item.createdAt });
    if (data) {
      setAnnotations(data.annotations);
    }
  };

  const handleDeleteAnnotation = async (id: string) => {
    const items = await defaultStudyStorage.deleteAnnotation(manifest.slug, id);
    if (items) {
      setAnnotations(items);
      setSelectedAnnId((current) => current === id ? null : current);
    }
  };

  function closeCanvasAnnotation() {
    followingImagePin.current = null;
    setDraftAnchor(null);
    setSelectedAnnId(null);
  }

  function selectCanvasPin(item: AnnotationItem, event: React.MouseEvent<HTMLButtonElement>) {
    if (event.detail > 0 && draggedPinClick.current === item.id) return;
    followingImagePin.current = null;
    setDraftAnchor(null);
    setSelectedAnnId(selectedAnnId === item.id ? null : item.id);
  }

  function canvasAnchorLabel(anchor: CanvasAnchor, item?: AnnotationItem) {
    const pageTitle = pages.find((entry) => entry.id === anchor.pageId)?.name ?? anchor.pageId;
    if (anchor.kind === 'canvas') return `${t('canvas.freePinTarget')} · ${pageTitle}`;
    const title = anchor.nodeTitle || item?.targetLabel || t('canvas.imagePinTarget');
    return anchor.pageId === page.id ? title : `${title} · ${pageTitle}`;
  }

  function focusAnnotation(item: AnnotationItem) {
    const anchor = getAnnotationAnchor(item);
    closeCanvasAnnotation();
    if (anchor.kind === 'dom') {
      const otherPage = artboards.some((node) => node.viewId === item.view) ? undefined
        : pages.find((entry) => entry.id !== page.id && entry.artboards.some((node) => node.viewId === item.view));
      const node = otherPage?.artboards.find((entry) => entry.viewId === item.view);
      if (otherPage && node) {
        switchPage(otherPage);
        cameraUsed.current = true;
        followingBoard.current = { id: node.id, viewId: node.viewId };
        setActiveArtboardId(node.id);
      } else {
        focusView(item.view);
      }
    } else if (anchor.kind === 'node' || anchor.kind === 'canvas') {
      const targetPage = pages.find((entry) => entry.id === anchor.pageId);
      if (!targetPage) return;
      const samePage = targetPage.id === page.id;
      const focusPoint = (x: number, y: number) => {
        const nextCamera = centerCameraOnWorldPoint(camera, x, y, viewportWidth, viewportHeight);
        if (samePage) updateCamera(() => nextCamera);
        else switchPage({ ...targetPage, camera: nextCamera }, (current) => current.map((entry) =>
          entry.id === targetPage.id ? { ...entry, camera: nextCamera } : entry));
      };
      if (anchor.kind === 'canvas') {
        focusPoint(anchor.x, anchor.y);
      } else {
        const node = targetPage.images.find((entry) => entry.id === anchor.nodeId);
        if (!node) return;
        const heights = samePage ? measuredImageHeights : undefined;
        focusPoint(node.x + node.width * anchor.xPct, node.y + imageRect(node, heights).height * anchor.yPct);
        if (heights?.[node.id] === undefined) followingImagePin.current = anchor;
        activateImage(node.id);
      }
    } else {
      setDrawerOpen(false);
      setDocDrawerOpen(true);
      replaceRouteHash(`#/study/${encodeURIComponent(manifest.slug)}/doc?${annotationLocation(anchor, item.id)}`);
      initialTargetPending.current = false;
      return;
    }
    setDrawerOpen(true);
    setSelectedAnnId(item.id);
    initialTargetPending.current = false;
  }

  const showCanvasNotice = useCallback((tone: 'info' | 'error', text: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setCanvasNotice({ tone, text });
    noticeTimer.current = setTimeout(() => {
      noticeTimer.current = null;
      setCanvasNotice(null);
    }, 2800);
  }, []);

  useEffect(() => {
    if (!canvasReady || !calloutsReady || initialTargetPending.current) return;
    routeSyncReady.current = true;
    initialTarget.current = undefined;
  }, [canvasReady, calloutsReady]);

  useEffect(() => {
    if (!canvasReady || !calloutsReady || initialTargetPending.current || patternCanvas) return;
    routeSyncReady.current = true;
    if (docDrawerOpen) {
      const params = readerParams ? {
        section: readerParams.get('section') ?? undefined,
        snapshot: readerParams.get('snapshot') ?? undefined,
        annotation: readerParams.get('annotation') ?? (selectedAnnId ?? undefined),
      } : { annotation: selectedAnnId ?? undefined };
      replaceRouteHash(teardownHref(manifest.slug, params));
      return;
    }
    replaceRouteHash(canvasHref(manifest.slug, {
      page: activePageId,
      board: calloutReveal?.boardId ?? activeArtboardId ?? undefined,
      callout: calloutReveal?.id,
      annotation: selectedAnnId ?? undefined,
    }));
  }, [canvasReady, calloutsReady, activePageId, activeArtboardId, selectedAnnId, calloutReveal, docDrawerOpen, readerKey, patternCanvas, manifest.slug]);

  useEffect(() => {
    const id = canvasTarget?.annotationId;
    if (!canvasReady || !calloutsReady || !id || initialTargetPending.current === false) return;
    const item = annotations.find((entry) => entry.id === id);
    if (!item) {
      setDeepLinkMissing(true);
      showCanvasNotice('info', t('research.deepLinkFallback'));
      initialTargetPending.current = false;
      return;
    }
    initialTargetPending.current = false;
    focusAnnotation(item);
  }, [annotations, canvasReady, calloutsReady, canvasTarget?.annotationId]);

  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const handleSaveCanvasAs = async () => {
    const doc = toCanvasDocument(layout);
    const date = new Date().toISOString().slice(0, 10);
    const filename = `${manifest.slug}-canvas-${date}.json`;
    const payload = {
      format: 'craft-lab-canvas',
      studySlug: manifest.slug,
      exportedAt: new Date().toISOString(),
      ...doc,
    };
    const contents = `${JSON.stringify(payload, null, 2)}\n`;
    const picker = (window as Window & {
      showSaveFilePicker?: (options?: {
        suggestedName?: string;
        types?: { description?: string; accept: Record<string, string[]> }[];
      }) => Promise<{ name: string; createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }> }>;
    }).showSaveFilePicker;
    if (typeof picker === 'function') {
      try {
        const handle = await picker.call(window, {
          suggestedName: filename,
          types: [{ description: 'Craft Lab Canvas JSON', accept: { 'application/json': ['.json'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(contents);
        await writable.close();
        showCanvasNotice('info', t('canvas.documentSaved', { filename: handle.name }));
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
        showCanvasNotice('error', t('canvas.documentSaveFailed'));
      }
      return;
    }
    const blob = new Blob([contents], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showCanvasNotice('info', t('canvas.documentSaved', { filename }));
  };

  const handleOpenCanvasFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (convertingNote.current) {
        showCanvasNotice('error', t('callout.conversionPending'));
        return;
      }
      const document = parseCanvasDocument(parsed, manifest);
      if (!document) {
        showCanvasNotice('error', t('canvas.documentInvalid'));
        return;
      }
      const restored = mergeCanvasDocumentWithCameras(document, {});
      const doc = toCanvasDocument(restored);
      const targetPage = restored.pages.find((entry) => entry.id === restored.activePageId) ?? restored.pages[0];
      const drag = nodeDrag.current ?? guideDrag.current;
      if (drag) {
        nodeDrag.current = null;
        guideDrag.current = null;
        setSnapLines([]);
        setGuidePreview(null);
        finishHistoryGesture(drag);
      }
      if (targetPage.id !== layoutRef.current.activePageId) resetPageInteraction(targetPage);
      cameraUsed.current = false;
      followingBoard.current = null;
      followingImagePin.current = null;
      updateLayout(() => restored);
      pendingDocument.current = doc;
      setActiveArtboardId(targetPage.artboards[0]?.id ?? null);
      setActiveNode(null);
      setFocusNoteId(null);
      setSelectedAnnId(null);
      setSelectedGuideId(null);
      setDraftAnchor(null);
      showCanvasNotice('info', t('canvas.documentLoaded', { count: doc.pages.length }));
    } catch {
      showCanvasNotice('error', t('canvas.documentInvalid'));
    }
  };

  const layerOptions = [
    { id: 'all', label: t('stage.allCallouts'), count: callouts.length }, ...calloutLayers,
  ];
  const currentLayer = layerOptions.find((layer) => layer.id === activeLayer) ?? layerOptions[0];
  const shellThemeValue = t(shell.mode === 'system' ? 'stage.themeSystem' : shell.mode === 'dark' ? 'stage.themeDark' : 'stage.themeLight');
  const ShellThemeIcon = shell.mode === 'system' ? Monitor : shell.mode === 'dark' ? Moon : Sun;
  const projectsLabel = backLabel ?? t('stage.backGallery');

  return (
    <div
      inert={!canvasReady}
      className="relative flex h-dvh flex-col overflow-hidden bg-(--cl-canvas) transition-colors duration-200"
    >
      <header data-floating-ui="true"
        className="relative z-40 grid h-11 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 border-b border-(--cl-border) bg-(--cl-surface) px-1 sm:gap-3 sm:px-3">
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
          <CanvasPopover panelClassName="w-72" tooltip={{ label: t('stage.mainMenu') }} trigger={
            <button type="button" aria-label={t('stage.mainMenu')} data-settings-return className={`${topControl} gap-0.5 px-1`}>
              <BrandLogo size={18} className="shrink-0" />
              <ChevronDown size={12} aria-hidden="true" className="shrink-0" />
            </button>
          }>
            {(close) => <>
              <button type="button" data-menu-item className={menuItemClass} onClick={() => { close(); onBack(); }}>
                {backLabel
                  ? <ArrowLeft aria-hidden="true" className="size-3.5 shrink-0" />
                  : <LayoutGrid size={15} aria-hidden="true" className="shrink-0" />}
                <span className="mr-auto">{projectsLabel}</span>
              </button>
              <div className="mt-1 border-t border-(--cl-border) pt-1">
                <div className={menuHeading}>{t('canvas.documentSection')}</div>
                <button type="button" data-menu-item className={menuItemClass}
                  onClick={() => { void handleSaveCanvasAs(); close(); }}>
                  <Download aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('canvas.saveDocumentAs')}</span>
                  <span className="font-mono text-(color:--cl-text-subtle)">.json</span>
                </button>
                <button type="button" data-menu-item className={menuItemClass}
                  onClick={() => { close(); canvasFileInput.current?.click(); }}>
                  <Upload aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('canvas.openDocument')}</span>
                  <span className="font-mono text-(color:--cl-text-subtle)">.json</span>
                </button>
              </div>
              <div className="mt-1 border-t border-(--cl-border) pt-1">
                <div className={menuHeading}>{t('stage.menuPreferences')}</div>
                <button type="button" data-menu-item className={menuItemClass} aria-haspopup="dialog" aria-keyshortcuts=","
                  onClick={() => { close(); setSpacePressed(false); setSettingsOpen(true); }}>
                  <Settings aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('settings.title')}</span>
                  <kbd className="font-mono text-(color:--cl-text-subtle)">,</kbd>
                </button>
                <button type="button" data-menu-item className={menuItemClass} onClick={() => shell.cycleTheme()}>
                  <ShellThemeIcon aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('stage.workbenchTheme')}</span>
                  <span className="text-(color:--cl-text-subtle)">{shellThemeValue}</span>
                </button>
                <button type="button" data-menu-item className={menuItemClass}
                  onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); close(); }}>
                  {theme === 'dark' ? <Moon aria-hidden="true" className="size-3.5 shrink-0" /> : <Sun aria-hidden="true" className="size-3.5 shrink-0" />}
                  <span className="mr-auto">{t('stage.specimenTheme')}</span>
                  <span className="text-(color:--cl-text-subtle)">{t(theme === 'dark' ? 'stage.themeDark' : 'stage.themeLight')}</span>
                </button>
                <button type="button" data-menu-item className={menuItemClass}
                  onClick={() => { setWindowFocused(!windowFocused); close(); }}>
                  {windowFocused ? <Eye aria-hidden="true" className="size-3.5 shrink-0" /> : <EyeOff aria-hidden="true" className="size-3.5 shrink-0" />}
                  <span className="mr-auto">{t('stage.windowFocus')}</span>
                  <span className="text-(color:--cl-text-subtle)">{t(windowFocused ? 'stage.focused' : 'stage.blurred')}</span>
                </button>
                <button type="button" data-menu-item className={menuItemClass}
                  onClick={() => { setLocale(locale === 'en' ? 'zh-CN' : 'en'); close(); }}>
                  <Languages className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="mr-auto">{t('stage.language')}</span>
                  <span className="text-(color:--cl-text-subtle)">{t('stage.languageName')}</span>
                </button>
                <button type="button" data-menu-item className={menuItemClass} aria-pressed={showRulers} aria-keyshortcuts="Shift+R"
                  onClick={() => { toggleRulers(); close(); }}>
                  <Ruler aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('canvas.showRulers')}</span>
                  <kbd className="font-mono text-(color:--cl-text-subtle)">⇧R</kbd>
                  {showRulers && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                </button>
                {guides.length > 0 && <button type="button" data-menu-item className={`${menuItemClass} pl-7 text-(color:--cl-text-subtle)`}
                  onClick={() => {
                    if (!guideDrag.current) {
                      updatePage((current) => ({ ...current, guides: [] }));
                      setSelectedGuideId(null);
                    }
                    close();
                  }}>
                  {t('canvas.clearPageGuides')}
                </button>}
              </div>
              <div className="mt-1 border-t border-(--cl-border) pt-1">
                <div className={menuHeading}>{t('stage.menuHelp')}</div>
                <button type="button" data-menu-item aria-haspopup="dialog" aria-keyshortcuts="?" className={menuItemClass}
                  onClick={() => { close(); setSpacePressed(false); setGuideOpen(true); }}>
                  <CircleHelp aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('guide.title')}</span>
                  <kbd className="font-mono text-(color:--cl-text-subtle)">?</kbd>
                </button>
                <button type="button" data-menu-item aria-haspopup="dialog" className={menuItemClass}
                  onClick={() => { close(); setSpacePressed(false); setAboutOpen(true); }}>
                  <Info aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="mr-auto">{t('about.title')}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-(color:--cl-text-subtle)">
                    v{__CRAFT_LAB_VERSION__}
                    {update && <span role="img" aria-label={t('about.updateAvailable')} className="size-1.5 rounded-full bg-(--cl-accent)" />}
                  </span>
                </button>
              </div>
            </>}
          </CanvasPopover>
          <CanvasTooltip label={projectsLabel}><button type="button" onClick={onBack} aria-label={projectsLabel} className={auxiliaryControl}>
            {backLabel ? <ArrowLeft aria-hidden="true" className="size-3.5" /> : <LayoutGrid size={15} aria-hidden="true" />}
          </button></CanvasTooltip>
          <span aria-hidden="true" className="mx-0.5 h-3.5 w-px shrink-0 bg-(--cl-border)" />
          <div className="group/identity flex min-w-0 items-center gap-1">
            <h1 className="min-w-0 truncate text-(length:--cl-font-body) font-semibold tracking-tight max-[359px]:sr-only">{manifest.title}</h1>
            {manifest.version && <span className="hidden shrink-0 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-faint) lg:inline">
              {/^[vV]/.test(manifest.version) ? manifest.version : `v${manifest.version}`}
            </span>}
            {!patternCanvas && <CanvasTooltip label={t('stage.editProject')}><button type="button"
              className={`${sideControl} opacity-40 group-hover/identity:opacity-100 group-focus-within/identity:opacity-100 pointer-coarse:opacity-80`}
              onClick={() => setEditingStudy(true)} aria-label={t('stage.editProject')}>
              <Pencil aria-hidden="true" className="size-3.5" />
            </button></CanvasTooltip>}
            {!patternCanvas && <CanvasPopover panelClassName="w-64" tooltip={{ label: t('stage.statusSwitchTitle') }} trigger={
              <button type="button" aria-label={t('stage.statusCurrent', { status: currentStatusMeta.label })}
                className={`${canvasPillClass} h-6 max-w-32 shrink-0 max-sm:px-1`}>
                <span className={`size-1.5 shrink-0 rounded-full ${currentStatusMeta.dot}`} />
                <span className="hidden truncate text-(length:--cl-font-caption) font-medium sm:inline">{currentStatusMeta.label}</span>
                <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
              </button>
            }>
              {(close) => <>
                <div className={menuHeading}>{t('stage.statusTitle')}</div>
                {statusPresets.map((option) => {
                  const isCurrent = normalizeStatus(status) === option.value;
                  return (
                    <button key={option.value} type="button" data-menu-item aria-current={isCurrent ? 'true' : undefined}
                      onClick={() => { void handleChangeStatus(option.value); close(); }}
                      className={`${statusItemClass} ${isCurrent ? 'font-medium text-(color:--cl-text)' : ''}`}>
                      <span className={`size-1.5 shrink-0 rounded-full ${option.dot}`} />
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {isCurrent && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                    </button>
                  );
                })}
                <form onSubmit={(event) => {
                  event.preventDefault();
                  const trimmed = customStatusInput.trim();
                  if (!trimmed) return;
                  setCustomStatusInput('');
                  void handleChangeStatus(trimmed);
                  close();
                }} className="mt-1 flex items-center gap-1.5 border-t border-(--cl-border) px-2 pt-2">
                  <input type="text" value={customStatusInput} onChange={(event) => setCustomStatusInput(event.target.value)}
                    aria-label={t('stage.statusCustomLabel')} placeholder={t('stage.statusCustomPlaceholder')}
                    className="min-w-0 flex-1 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-2 py-1 text-(length:--cl-font-caption) outline-none focus:border-(--cl-accent)" />
                  <button type="submit" disabled={!customStatusInput.trim()}
                    className="rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-1 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) disabled:opacity-35">
                    {t('stage.statusApply')}
                  </button>
                </form>
              </>}
            </CanvasPopover>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div data-topbar-primary="true" className="flex items-center gap-1">
            <CanvasTooltip label={t('stage.docsHint')} shortcut="D"><button type="button" onClick={toggleDocs} aria-pressed={docDrawerOpen}
              aria-label={t('stage.docsOpenTitle')}
              className={primaryControl}>
              <BookOpen aria-hidden="true" className="size-3.5" />
              <span className="hidden whitespace-nowrap text-(length:--cl-font-body) md:inline">{patternCanvas ? (locale === 'en' ? 'Insights' : '洞察') : t('stage.docsButton')}</span>
            </button></CanvasTooltip>
            {!patternCanvas && <CanvasTooltip label={t('stage.inboxPending', { count: pendingCount })}><button type="button" onClick={() => { if (!drawerOpen) closeDocs(); setDrawerOpen((value) => !value); }} aria-pressed={drawerOpen}
              aria-label={t('stage.inboxPending', { count: pendingCount })}
              className={`${primaryControl} relative`}>
              <Inbox aria-hidden="true" className="size-3.5" />
              <span className="hidden whitespace-nowrap text-(length:--cl-font-body) md:inline">{t('stage.inboxButton')}</span>
              <span aria-hidden="true" className={`absolute -right-0.5 top-0 min-w-2.5 rounded-full px-0.5 text-center font-mono text-[8px] leading-none sm:static sm:px-1 sm:text-(length:--cl-font-caption) sm:leading-tight ${pendingCount > 0
                ? 'bg-(--cl-accent-soft) text-(color:--cl-accent-text)' : 'bg-(--cl-bg) text-(color:--cl-text-subtle)'}`}>
                {pendingCount > 99 ? '99+' : pendingCount}
              </span>
            </button></CanvasTooltip>}
          </div>
          {siteHomeEnabled && <>
            <span aria-hidden="true" className="h-4 w-px bg-(--cl-border)" />
            <SiteHomeLink compact />
          </>}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 research-stage-split">
      <div className="relative flex min-h-0 min-w-0 flex-1">
      <main
        ref={viewportRef}
        inert={comparing}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onPointerDownCapture={handleCanvasPointerDown}
        onPointerMove={(event) => {
          moveAnnotationPin(event);
          moveAnnotationPress(event);
          moveNodeDrag(event);
          moveGuideDrag(event);
          movePan(event.pointerId, event.screenX, event.screenY);
        }}
        onPointerUp={(event) => {
          endAnnotationPinDrag(event);
          endAnnotationPress(event);
          endNodeDrag(event);
          endGuideDrag(event);
          movePan(event.pointerId, event.screenX, event.screenY);
          endPan(event.pointerId);
        }}
        onPointerCancel={(event) => { endAnnotationPinDrag(event); endAnnotationPress(event); endNodeDrag(event); endGuideDrag(event); endPan(event.pointerId); }}
        onLostPointerCapture={(event) => { endAnnotationPinDrag(event); endAnnotationPress(event); endNodeDrag(event); endGuideDrag(event); endPan(event.pointerId); }}
        className={`studio-canvas relative min-h-0 min-w-0 flex-1 overflow-clip ${isPanning ? 'cursor-grabbing' : handActive ? 'touch-none cursor-grab' : annotatingCanvas ? 'cursor-crosshair' : ''}`}
        style={{ visibility: comparing ? 'hidden' : undefined, backgroundPosition: `${camera.x}px ${camera.y}px`,
          backgroundSize: `${dotSpacing}px ${dotSpacing}px` }}
      >
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => {
          void importImages(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }} />
        <input ref={canvasFileInput} type="file" accept=".json,application/json" hidden onChange={(event) => {
          void handleOpenCanvasFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }} />
        <div className="absolute inset-0 touch-none" aria-hidden="true" />
        {calloutPickState && <div className="pointer-events-none absolute inset-x-2 top-5 z-40 flex justify-center">
          <div data-callout-pick={calloutPickState.kind} data-floating-ui="true" role="status"
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-(--cl-border) bg-(--cl-surface-solid) px-3 py-1 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-float)">
            <Crosshair aria-hidden="true" className="size-3.5 shrink-0" />
            <span>{t('callout.pickHint')}</span>
            <CanvasTooltip label={t('callout.cancelPick')} shortcut="Esc"><button type="button" className={toolControl}
              aria-label={t('callout.cancelPick')} onClick={() => setCalloutPickState(null)}>
              <X aria-hidden="true" className="size-3.5" />
            </button></CanvasTooltip>
          </div>
        </div>}
        {emptyPage && <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
          <div data-canvas-empty data-floating-ui="true" className="pointer-events-auto max-w-full rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-3 text-center text-(length:--cl-font-body) shadow-(--cl-shadow-float)">
            <p className="mb-2 text-(color:--cl-text-subtle)">{t('canvas.emptyPage')}</p>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button type="button" className={emptyAction} onClick={() => addArtboard()}><Plus aria-hidden="true" className="size-3.5" />{t('stage.addArtboard')}</button>
              <button type="button" className={emptyAction} onClick={() => fileInput.current?.click()}><Upload aria-hidden="true" className="size-3.5" />{t('canvas.emptyUpload')}</button>
              <button type="button" className={emptyAction} onClick={() => addNote()}><Plus aria-hidden="true" className="size-3.5" />{t('canvas.addNoteHint')}</button>
            </div>
          </div>
        </div>}
        <div
          key={`world:${activePageId}`}
          data-canvas-world="true"
          className={`absolute left-0 top-0 origin-top-left ${calloutPickState ? '[&>[data-canvas-note]]:invisible [&>[data-canvas-image]]:invisible' : ''}`}
          style={{ transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`, transition: movingToTarget ? 'transform 360ms cubic-bezier(.2,.8,.2,1)' : undefined }}
        >
          {groups.map((node) => <CanvasGroupFrame key={node.id} node={node} zoom={camera.zoom}
            member={patternCanvas?.members.find((item) => patternGroupId(item) === node.id)}
            active={activeNode?.kind === 'group' && activeNode.id === node.id}
            onActivate={() => { setActiveNode({ kind: 'group', id: node.id }); setFocusNoteId(null); }}
            onChange={(patch) => updateGroup(node.id, patch)} onDrag={startNodeDrag('group', node.id)} onMove={(event) => startGroupMove(event, node)}
            onFit={() => {
              const rect = computeGroupFitRect(node, artboards, notes, measuredHeights, measuredNoteHeights, images, measuredImageHeights);
              if (rect) updateGroup(node.id, rect);
            }}
            onRemove={() => {
              updatePage((current) => ({ ...current, groups: current.groups.filter((entry) => entry.id !== node.id) }));
              setActiveNode(null);
            }} />)}
          {artboards.map((node) => (
            <ArtboardCard
              key={node.id}
              node={node}
              pageId={page.id}
              manifest={manifest}
              camera={camera}
              Specimen={SpecimenComp}
              specimenProps={{ theme, tokens, windowFocused }}
              mode={mode}
              active={node.id === activeArtboard?.id}
              canRemove={true}
              inputSuspended={handActive || isPanning || boardGesture}
              showPins={showPins}
              onPickTarget={calloutPickState ? (target) => pickCalloutTarget(node, target) : undefined}
              annotation={{
                viewportRef, annotations, selectedId: node.id === activeArtboard?.id ? selectedAnnId : null,
                onSelectId: (id) => { activateArtboard(node.id); setSelectedAnnId(id); },
                onCreate: handleCreateAnnotation, onToggleStatus: handleToggleStatus, onDelete: handleDeleteAnnotation,
                onCopyLink: (item, event) => copyAnnotationLink(item, page.id, node.id, Boolean(event?.altKey)),
              }}
              callout={mode === 'spec' && node.id === activeArtboard?.id ? {
                slug: manifest.slug, pageId: page.id, boardId: node.id,
                callouts: visibleCallouts, activeId: activeNode?.kind === 'callout' ? activeNode.id : null,
                hoverId: activeNode && activeNode.kind !== 'callout' ? null : hoverCalloutId,
                onActivate: selectCallout, onHoverId: setHoverCalloutId,
                onUpdateCallout: handleUpdateCallout,
                onDragStart: startBoardGesture, onDragEnd: finishCalloutDrag,
                onRetarget: (calloutId) => beginCalloutPick({ kind: 'retarget-callout', calloutId }),
                onDetach: detachCallout,
                onDelete: (id) => void writeCallouts(async () => {
                  const items = await defaultStudyStorage.deleteCallout(manifest.slug, id);
                  if (items) {
                    setHoverCalloutId((current) => current === id ? null : current);
                    setActiveNode((node) => node?.kind === 'callout' && node.id === id ? null : node);
                  }
                  return items;
                }),
                reveal: calloutReveal?.boardId === node.id ? calloutReveal : undefined,
                onReveal: revealCallout, picking: Boolean(calloutPickState), busy: calloutBusy || !canvasReady || !calloutsReady, handActive,
              } : undefined}
              frameInput={{ onWheel: handleWheel, onKeyDown: handleKeyDown, onKeyUp: handleKeyUp, onMiddlePan: handleFrameMiddlePan, onPaste: handlePaste }}
              onActivate={() => activateArtboard(node.id)}
              onChange={(patch) => updateArtboard(node.id, patch)}
              onViewChange={(viewId) => changeArtboardView(node, viewId)}
              onMeasure={measureArtboard}
              onDrag={startNodeDrag('artboard', node.id)}
              onDuplicate={() => addArtboard(node)}
              onRemove={() => removeArtboard(node.id)}
            />
          ))}
          {notes.map((node) => <CanvasNoteCard key={node.id} node={node} zoom={camera.zoom}
            active={activeNode?.kind === 'note' && activeNode.id === node.id} autoFocus={focusNoteId === node.id} handActive={handActive}
            onActivate={() => {
              setActiveNode({ kind: 'note', id: node.id });
              if (focusNoteId !== node.id) setFocusNoteId(null);
            }}
            onChange={(patch) => updateNote(node.id, patch)} onDrag={startNodeDrag('note', node.id)} onMeasure={measureNote}
            onAttach={() => beginCalloutPick({ kind: 'attach-note', noteId: node.id })}
            attachDisabled={!artboards.length || !calloutsReady || calloutBusy}
            onDuplicate={() => addNote(node)} onRemove={() => {
              updatePage((current) => ({ ...current, notes: current.notes.filter((entry) => entry.id !== node.id) }));
              setActiveNode(null);
              setFocusNoteId(null);
            }} />)}
          {images.map((node) => <CanvasImageCard key={node.id} node={node} zoom={camera.zoom}
            active={activeNode?.kind === 'image' && activeNode.id === node.id}
            annotating={annotatingCanvas}
            onOpen={patternCanvas?.evidence[node.id] ? () => setEvidenceId(node.id) : undefined}
            onActivate={() => activateImage(node.id)} onChange={(patch) => updateImage(node.id, patch)}
            onDrag={startNodeDrag('image', node.id)} onMeasure={measureImage}
            onAlign={activeArtboard ? () => {
              updateImage(node.id, { ...alignImageToArtboard(activeArtboard), opacity: (node.opacity ?? 1) === 1 ? 0.45 : node.opacity });
              centerArtboard(activeArtboard);
            } : undefined}
            onDuplicate={() => addImage(node, { duplicate: node })}
            onRemove={() => {
              updatePage((current) => ({ ...current, images: current.images.filter((entry) => entry.id !== node.id) }));
              setMeasuredImageHeights((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== node.id)));
              setActiveNode(null);
            }}>
            {showPins && pageAnnotations.map(({ item, anchor: savedAnchor, number }) => {
              const anchor = pinPositions.get(item.id) ?? savedAnchor;
              return anchor.kind === 'node' && anchor.nodeId === node.id && (
                <CanvasAnnotationPin key={item.id} item={item} nodeId={node.id} number={number} zoom={camera.zoom}
                  position={{ left: `${anchor.xPct * 100}%`, top: `${anchor.yPct * 100}%` }}
                  selected={selectedAnnId === item.id} pinRef={selectedAnnId === item.id ? bindAnnotationPin : undefined}
                  onPointerDown={(event) => startAnnotationPinDrag(event, anchor, item)} onSelect={(event) => selectCanvasPin(item, event)} />
              );
            })}
            {draftAnchor?.kind === 'node' && draftAnchor.nodeId === node.id && (
              <CanvasAnnotationDraftPin zoom={camera.zoom} pinRef={bindAnnotationPin}
                onPointerDown={(event) => startAnnotationPinDrag(event, draftAnchor)}
                position={{ left: `${draftAnchor.xPct * 100}%`, top: `${draftAnchor.yPct * 100}%` }} />
            )}
          </CanvasImageCard>)}
          {showPins && pageAnnotations.map(({ item, anchor: savedAnchor, number }) => {
            const anchor = pinPositions.get(item.id) ?? savedAnchor;
            return anchor.kind === 'canvas' && (
              <CanvasAnnotationPin key={item.id} item={item} number={number} zoom={camera.zoom}
                position={{ left: anchor.x, top: anchor.y }} selected={selectedAnnId === item.id}
                pinRef={selectedAnnId === item.id ? bindAnnotationPin : undefined}
                onPointerDown={(event) => startAnnotationPinDrag(event, anchor, item)} onSelect={(event) => selectCanvasPin(item, event)} />
            );
          })}
          {draftAnchor?.kind === 'canvas' && <CanvasAnnotationDraftPin zoom={camera.zoom} pinRef={bindAnnotationPin}
            onPointerDown={(event) => startAnnotationPinDrag(event, draftAnchor)}
            position={{ left: draftAnchor.x, top: draftAnchor.y }} />}
        </div>
        {guides.map((guide) => renderGuide(guidePreview?.guide.id === guide.id ? guidePreview.guide : guide))}
        {guidePreview && guideDrag.current?.isNew && renderGuide(guidePreview.guide, true)}
        {!!snapLines.length && <div aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-[11] origin-top-left"
          style={{ transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`, transition: movingToTarget ? 'transform 360ms cubic-bezier(.2,.8,.2,1)' : undefined }}>
          {snapLines.map((line) => {
            const vertical = line.axis === 'x';
            const crossOffset = vertical ? camera.y : camera.x;
            const crossLength = vertical ? viewportHeight : viewportWidth;
            const start = Math.max(line.start, -crossOffset / camera.zoom);
            const end = Math.min(line.end, (crossLength - crossOffset) / camera.zoom);
            const hairline = 1 / camera.zoom;
            const position = (Math.round(line.position * camera.zoom + camera[line.axis]) - camera[line.axis]) / camera.zoom;
            if (end <= start) return null;
            return <div key={`${line.axis}:${line.position}`} data-snap-line={line.axis} aria-hidden="true"
              className="pointer-events-none absolute z-50" style={{
                backgroundColor: line.kind === 'guide' ? 'var(--cl-info)' : 'var(--cl-danger)',
                ...(vertical ? { left: position, top: start, width: hairline, height: end - start }
                  : { left: start, top: position, height: hairline, width: end - start }),
              }} />;
          })}
        </div>}
        {(() => {
          const selectedGuide = !guidePreview && selectedGuideId ? guides.find((entry) => entry.id === selectedGuideId) ?? null : null;
          const badge = guidePreview
            ? {
                guide: guidePreview.guide,
                left: Math.max(24, Math.min(guidePreview.x + 12, viewportWidth - 90)),
                top: Math.max(24, Math.min(guidePreview.y + 12, viewportHeight - 24)),
              }
            : selectedGuide
              ? (() => {
                  const vertical = selectedGuide.axis === 'x';
                  const edge = showRulers ? RULER_SIZE + 8 : 10;
                  const screen = Math.round(selectedGuide.position * camera.zoom + camera[selectedGuide.axis]);
                  if (screen < (showRulers ? RULER_SIZE : 0) || screen > (vertical ? viewportWidth : viewportHeight)) return null;
                  return {
                    guide: selectedGuide,
                    left: vertical ? Math.max(edge, Math.min(screen + 8, viewportWidth - 88)) : edge,
                    top: vertical ? edge : Math.max(edge, Math.min(screen + 8, viewportHeight - 28)),
                  };
                })()
              : null;
          return badge ? <div data-canvas-guide-coordinate className="pointer-events-none absolute z-[26] whitespace-nowrap rounded-(--cl-radius-control) bg-(--cl-inverse) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-inverse-text) shadow-(--cl-shadow-small)"
            style={{ left: badge.left, top: badge.top }}>
            {badge.guide.axis.toUpperCase()}: {badge.guide.position}
          </div> : null;
        })()}
        {showRulers && <CanvasRulers viewportRef={viewportRef} width={viewportWidth} height={viewportHeight}
          camera={camera} onStartGuide={startGuideDrag} />}
        {draftAnchor && <CanvasAnnotationPopover key="draft" pinRef={annotationPin} viewportRef={viewportRef}
          label={draftAnchor.kind === 'node'
            ? `${canvasAnchorLabel(draftAnchor)} (${Math.round(draftAnchor.xPct * 100)}%, ${Math.round(draftAnchor.yPct * 100)}%)`
            : canvasAnchorLabel(draftAnchor)} onClose={closeCanvasAnnotation}
          content={{ kind: 'draft', onSave: (tag, note) => saveAnnotation({
            anchor: draftAnchor, targetLabel: canvasAnchorLabel(draftAnchor), view: '', selector: '', tag, note,
            xPct: draftAnchor.kind === 'node' ? draftAnchor.xPct : 0.5, yPct: draftAnchor.kind === 'node' ? draftAnchor.yPct : 0.5,
          }), onSaved: (item) => { setDraftAnchor(null); setSelectedAnnId(item.id); } }} />}
        {selectedCanvasAnnotation && <CanvasAnnotationPopover key={selectedCanvasAnnotation.item.id} pinRef={annotationPin} viewportRef={viewportRef}
          label={selectedCanvasAnnotation.item.targetLabel || canvasAnchorLabel(selectedCanvasAnnotation.anchor, selectedCanvasAnnotation.item)}
          onClose={closeCanvasAnnotation}
          content={{ kind: 'detail', item: selectedCanvasAnnotation.item,
            onToggleStatus: () => handleToggleStatus(selectedCanvasAnnotation.item),
            onDelete: () => handleDeleteAnnotation(selectedCanvasAnnotation.item.id),
            onCopyLink: (event) => copyAnnotationLink(selectedCanvasAnnotation.item, page.id, activeArtboard?.id, Boolean(event?.altKey)),
          }} />}
        <div key={`page-controls:${activePageId}`} data-floating-ui="true"
          className={`absolute z-20 flex items-center gap-2 ${showRulers ? 'left-8 top-8 max-w-[calc(100%-2.75rem)]' : 'left-3 top-3 max-w-[calc(100%-1.5rem)]'}`}>
          <CanvasPageSwitcher pages={pages} activePageId={activePageId} onAdd={addPage} onRemove={removePage}
            onSelect={(id) => { const next = pages.find((entry) => entry.id === id); if (next) switchPage(next); }}
            onReorder={(fromIndex, toIndex) => updateLayout((current) => ({ ...current, pages: reorderCanvasPages(current.pages, fromIndex, toIndex) }), true)}
            onRename={(id, name) => updateLayout((current) => ({ ...current, pages: current.pages.map((entry) => entry.id === id ? { ...entry, name } : entry) }))}
            slug={manifest.slug} />
          {activeArtboard && mode === 'spec' && calloutLayers.length > 0 && (
            <CanvasPopover panelClassName="w-52" tooltip={{ label: t('stage.layerFilter') }} trigger={
              <button type="button" aria-label={t('stage.layerFilterCurrent', { layer: currentLayer.label, count: currentLayer.count })}
                className={`${canvasPillClass} h-6 max-w-48 text-(length:--cl-font-caption)`}>
                <Layers aria-hidden="true" className="size-3 shrink-0" />
                <span className="truncate">{currentLayer.label}</span>
                <span className="font-mono tabular-nums">{currentLayer.count}</span>
                <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
              </button>
            }>
              {(close) => layerOptions.map((layer) => (
                <button key={layer.id} type="button" data-menu-item className={menuItemClass} aria-pressed={currentLayer.id === layer.id}
                  onClick={() => {
                    setActiveLayer(layer.id);
                    setHoverCalloutId(null);
                    setActiveNode((node) => node?.kind === 'callout' ? null : node);
                    close();
                  }}>
                  <span className="mr-auto truncate">{layer.label}</span>
                  <span className="font-mono tabular-nums">{layer.count}</span>
                  {currentLayer.id === layer.id && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                </button>
              ))}
            </CanvasPopover>
          )}
        </div>
        <CanvasMinimap key={`minimap:${activePageId}`} artboards={artboards} notes={notes} groups={groups} images={images}
          activeId={activeArtboard?.id ?? null} measuredHeights={measuredHeights} measuredNoteHeights={measuredNoteHeights} measuredImageHeights={measuredImageHeights}
          bounds={bounds} camera={camera} viewportWidth={viewportWidth} viewportHeight={viewportHeight}
          onNavigateWorld={(x, y) => updateCamera((current) => centerCameraOnWorldPoint(current, x, y, viewportWidth, viewportHeight))}
          onZoom={zoomBy} onReset={resetZoom} onFitAll={fitAll} />
        <div ref={dockRef} role="group" aria-label={t('stage.canvasTools')} data-floating-dock="true" data-floating-ui="true"
          className="absolute z-30 flex select-none items-center gap-0.5 rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface)/95 p-1 shadow-(--cl-shadow-float) backdrop-blur-xl sm:gap-1 sm:p-1.5"
          style={dockPosition ? { left: dockPosition.x, top: dockPosition.y } : { left: '50%', bottom: 24, transform: 'translateX(-50%)' }}>
          <CanvasTooltip label={t('stage.dockDragHint')} side="top"><button type="button" data-dock-grip="true" aria-label={t('stage.dockDragHint')}
            className={`${toolControl} touch-none cursor-grab active:cursor-grabbing`}
            onPointerDown={startDockDrag} onPointerMove={moveDockDrag} onPointerUp={stopDockDrag}
            onPointerCancel={stopDockDrag} onLostPointerCapture={stopDockDrag}
            onDoubleClick={() => setDockPosition(null)} onClick={(event) => { if (event.detail === 0) setDockPosition(null); }}>
            <GripVertical className="size-3.5" aria-hidden="true" />
          </button></CanvasTooltip>
          <CanvasTooltip side="top" label={t('stage.selectHint')} shortcut="V"><button type="button" className={toolControl} onClick={usePointerTool} aria-pressed={canvasTool === 'select' && mode !== 'annotate'}
            aria-label={t('stage.selectTool')}>
            <MousePointer2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip side="top" label={t('stage.handHint')} shortcut="H"><button type="button" className={toolControl} onClick={() => setCanvasTool('hand')} aria-pressed={canvasTool === 'hand'}
            aria-label={t('stage.handTool')}>
            <Hand aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          {modeTools.filter(({ id }) => !patternCanvas && (id !== 'annotate' || import.meta.env.DEV)).map(({ id, label, hint, shortcut, Icon }) => (
            <CanvasTooltip key={id} side="top" label={t(hint)} shortcut={shortcut}><button type="button" className={toolControl} onClick={() => changeMode(mode === id ? 'interact' : id)}
              aria-pressed={mode === id} aria-label={t(label)}>
              <Icon aria-hidden="true" className="size-3.5" />
            </button></CanvasTooltip>
          ))}
          <span aria-hidden="true" className="h-3 w-px bg-(--cl-border-strong)" />
          {!patternCanvas && <><CanvasTooltip side="top" label={t('stage.addArtboard')}><button type="button" className={toolControl} onClick={() => addArtboard()} aria-label={t('stage.addArtboard')}>
            <Plus aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasPopover open={referenceMenuOpen} onOpenChange={setReferenceMenuOpen} align="center" panelClassName="canvas-reference-menu w-72"
            tooltip={{ label: t('canvas.referenceImages'), shortcut: 'I', side: 'top' }} trigger={
            <button type="button" className={toolControl} aria-label={t('canvas.addImage')}>
              <ImagePlus aria-hidden="true" className="size-3.5" />
            </button>
          }>
            {(close) => <>
              <div className={menuHeading}>{t('canvas.referenceImages')}</div>
              <button type="button" data-menu-item className={`${menuItemClass} justify-start`}
                onClick={() => { close(); fileInput.current?.click(); }}>
                <Upload aria-hidden="true" className="size-3.5 shrink-0" />{t('canvas.uploadImage')}
              </button>
              {shots.length === 0 ? <p className="px-2 py-2 text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text-subtle)">
                {t('canvas.imageEmpty', { path: `studies/${manifest.slug}/shots/` })}
              </p> : shots.map((shot) => (
                <div key={shot.url} className="flex items-center gap-1">
                  <button type="button" data-menu-item
                    aria-label={t('canvas.placeImage', { filename: shot.filename })} className={`${menuItemClass} min-w-0 flex-1`}
                    onClick={() => { addImage(shot); close(); }}>
                    <img src={resolveStudyAssetUrl(shot.url)} alt="" draggable={false} className="h-9 w-12 shrink-0 rounded-(--cl-radius-control) bg-(--cl-bg) object-contain" />
                    <span className="mr-auto truncate">{shot.filename}</span>
                  </button>
                  {activeArtboard && <CanvasTooltip side="top" label={t('canvas.overlayImage', { filename: shot.filename })}>
                    <button type="button" data-menu-item className={`${topControl} w-7`}
                      aria-label={t('canvas.overlayImage', { filename: shot.filename })}
                    onClick={() => { addImage(shot, { overlay: true }); close(); }}>
                    <Scan aria-hidden="true" className="size-3.5" />
                    </button>
                  </CanvasTooltip>}
                </div>
              ))}
            </>}
          </CanvasPopover></>}
          <CanvasTooltip side="top" label={t('canvas.addNoteHint')} shortcut="N"><button type="button" className={toolControl} onClick={() => addNote()} aria-label={t('canvas.addNote')}>
            <StickyNote aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          {!patternCanvas && <CanvasTooltip side="top" label={t('callout.add')}><button type="button" className={`${toolControl} disabled:opacity-40`}
            data-canvas-add-callout="true" aria-label={t('callout.add')} aria-pressed={Boolean(calloutPickState)}
            disabled={!artboards.length || !canvasReady || !calloutsReady || calloutBusy}
            onClick={() => calloutPickState ? setCalloutPickState(null) : beginCalloutPick({ kind: 'create' })}>
            <Crosshair aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>}
          <CanvasTooltip side="top" label={t('canvas.addGroupHint')} shortcut="G"><button type="button" className={toolControl} onClick={addGroup} aria-label={t('canvas.addGroup')}>
            <Group aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('stage.zoomFitHint')} shortcut="F" side="top"><button type="button" className={toolControl} onClick={fitAll} aria-label={t('stage.zoomFitTitle')}>
            <Maximize aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <span aria-hidden="true" className="h-3 w-px bg-(--cl-border-strong)" />
          <CanvasTooltip label={t('canvas.undo')} shortcut="⌘Z" side="top"><button type="button" data-canvas-undo="true"
            className={`${toolControl} disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent`}
            disabled={!history.past.length || boardGesture || calloutBusy || !calloutsReady} onClick={() => restoreHistory('undo')} aria-label={t('canvas.undo')} aria-keyshortcuts="Meta+Z Control+Z">
            <Undo2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasTooltip label={t('canvas.redo')} shortcut="⌘⇧Z" side="top"><button type="button" data-canvas-redo="true"
            className={`${toolControl} disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent`}
            disabled={!history.future.length || boardGesture || calloutBusy || !calloutsReady} onClick={() => restoreHistory('redo')} aria-label={t('canvas.redo')} aria-keyshortcuts="Meta+Shift+Z Control+Shift+Z Control+Y">
            <Redo2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
        </div>
        {draggingImages && <div data-canvas-image-drop className="pointer-events-none absolute inset-2 z-30 grid place-items-center rounded-(--cl-radius-panel) border-2 border-dashed border-(--cl-accent) bg-(--cl-accent-soft)/30">
          <span className="rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) px-3 py-1.5 text-(length:--cl-font-body) font-medium text-(color:--cl-text) shadow-(--cl-shadow-float)">{t('canvas.dropImages')}</span>
        </div>}
        {imageImportFailed && <div data-floating-ui="true" role="alert" className="absolute bottom-4 left-3 z-30 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) px-2 py-1 text-(length:--cl-font-caption) text-(color:--cl-danger-text) shadow-(--cl-shadow-float)">
          {t('canvas.imageImportFailed')}
          <CanvasTooltip label={t('app.close')} side="top"><button type="button" className={topControl} aria-label={t('app.close')} onClick={() => setImageImportFailed(false)}><X aria-hidden="true" className="size-3.5" /></button></CanvasTooltip>
        </div>}
      </main>
      {comparing && verifyEntry && <VerifyStage key={verifyEntry.id} manifest={manifest} entry={verifyEntry} board={verifyTarget(verifyEntry)?.board}
        shot={verifyEntry.actual?.kind === 'shot' ? shots.find(({ filename }) => verifyEntry.actual?.kind === 'shot' && filename === verifyEntry.actual.file) : undefined}
        Specimen={SpecimenComp} specimenProps={{ theme, tokens, windowFocused }} onBack={() => setVerifyOpen(false)}
        onModeChange={(defaultMode) => verifyModel.update((entries, updatedAt) => entries.map((item) => item.id === verifyEntry.id ? { ...item, defaultMode, updatedAt } : item))} />}
      </div>
      {docDrawerOpen && <ResearchSplitPanel>
        {patternCanvas ? <PatternInsights canvas={patternCanvas} onFocus={focusPattern} onClose={closeDocs} /> : <SpecDocDrawer
          open={docDrawerOpen} onClose={closeDocs} studyTitle={manifest.title} callouts={callouts} designSystem={study.designSystem}
          tab={docTab} onTabChange={(next) => { setDocTab(next); if (next !== 'verify') setVerifyOpen(false); }}
          verifyCount={verifyModel.doc.entries.length}
          verify={<VerifyPanel manifest={manifest} pages={pages} activeBoard={activeArtboard} shots={shots} annotations={annotations}
            model={verifyModel} entry={verifyEntry} comparing={comparing} onSelect={setVerifyEntryId}
            onCompare={() => { setSpacePressed(false); setVerifyOpen((value) => !value); }} onUpload={uploadVerifyShot}
            onAnnotate={annotateVerifyCheck} onLocate={(annotation) => { closeDocs(); focusAnnotation(annotation); }} />}
          onFocusCallout={handleFocusCalloutFromDoc} onUpdateCallout={handleUpdateCallout}
          reader={docHref && <TeardownReader study={study} params={readerParams ?? new URLSearchParams()} alternate={readerAlternate} canvasLinks={canvasLinks}
            annotations={annotations} onAnnotationsChange={setAnnotations} onLocateCanvas={(href) => { const target = readRoute(href).canvasTarget; if (target) focusResearchTarget(target); }} />} />}
      </ResearchSplitPanel>}
      </div>
      {evidenceId && patternCanvas?.evidence[evidenceId] && <EvidenceLightbox label={patternCanvas.evidence[evidenceId].snapshot.title} onClose={() => setEvidenceId(undefined)}>
        <EvidenceViewer slug={patternCanvas.evidence[evidenceId].slug} snapshot={patternCanvas.evidence[evidenceId].snapshot} annotations={evidenceAnnotations}
          writable={false} onAnnotate={() => {}} onClose={() => setEvidenceId(undefined)} />
        <a className="research-control" href={teardownHref(patternCanvas.evidence[evidenceId].slug, { snapshot: patternCanvas.evidence[evidenceId].snapshot.id })}>{reviewCopy[locale].review}</a>
      </EvidenceLightbox>}
      {guideOpen && <QuickGuideModal onClose={() => setGuideOpen(false)} />}
      {aboutOpen && <AboutModal update={update} onClose={() => setAboutOpen(false)} />}
      {editingStudy && <StudyModal mode="edit" manifest={manifest} onClose={() => setEditingStudy(false)}
        onComplete={(notice, updatedManifest) => {
          setEditingStudy(false);
          if (notice === 'gallery.deleted') onBack();
          else if (updatedManifest) setManifest(updatedManifest);
        }} />}

      {/* Token Bench Popover */}
      {mode === 'bench' && (
        <div
          data-floating-ui="true"
          className="fixed right-4 top-22 z-30 max-h-[calc(100dvh-6.5rem)] w-68 max-w-[calc(100vw-2rem)] overflow-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-3.5 shadow-(--cl-shadow-float)"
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
          className="fixed bottom-41 right-4 top-22 z-35 flex w-80 max-w-[calc(100vw-2rem)] flex-col rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) shadow-(--cl-shadow-float)"
        >
          <div className="flex items-center justify-between border-b border-(--cl-border) px-4 py-3">
            <div>
              <div className="text-(length:--cl-font-body) font-semibold">{t('stage.inboxTitle')}</div>
              <div className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                {t('stage.inboxCliHint')}
              </div>
            </div>
            <CanvasTooltip label={t('app.close')}><button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={t('app.close')}
              className="rounded-md p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            >
              <X className="h-4 w-4" />
            </button></CanvasTooltip>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {annotations.length === 0 ? (
              <div className="py-12 text-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                {t('stage.inboxEmpty')}
              </div>
            ) : (
              annotations.map((ann, idx) => {
                const anchor = getAnnotationAnchor(ann);
                const label = anchor.kind === 'dom' ? anchor.view : anchor.kind === 'node' || anchor.kind === 'canvas' ? canvasAnchorLabel(anchor, ann)
                  : ann.targetLabel || (anchor.kind === 'evidence' ? reviewCopy[locale].evidence : reviewCopy[locale].read);
                const Icon = anchor.kind === 'node' ? ImageIcon : MapPin;
                return (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => focusAnnotation(ann)}
                    className={`block w-full rounded-(--cl-radius-window) border p-2.5 text-left transition ${
                      selectedAnnId === ann.id
                        ? 'border-(--cl-accent)/60 bg-(--cl-accent-soft)'
                        : 'border-(--cl-border) hover:border-(--cl-border-strong)'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-(length:--cl-font-caption)">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`flex size-4 shrink-0 items-center justify-center rounded-full text-(length:--cl-font-caption) font-bold text-(color:--cl-inverse-text) ${
                            ann.status === 'resolved' ? 'bg-(--cl-success-text)' : 'bg-(--cl-danger-text)'
                          }`}
                        >
                          {ann.status === 'resolved' ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                        </span>
                        {anchor.kind !== 'dom' && <Icon aria-hidden="true" className="size-3 shrink-0 text-(color:--cl-text-subtle)" />}
                        <span className="truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{label}</span>
                      </div>
                      <span className="shrink-0 text-(color:--cl-text-subtle)">{t(annotationTagKeys[ann.tag] ?? annotationTagKeys.tweak)}</span>
                    </div>
                    <p className="text-(length:--cl-font-body) leading-relaxed">{ann.note}</p>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      )}

      {deepLinkMissing && <p role="status" className="absolute top-13 left-1/2 z-30 -translate-x-1/2 rounded-md border border-(--cl-border) bg-(--cl-surface-solid) px-3 py-1.5 text-sm">
        {locale === 'en' ? 'The linked canvas target is unavailable.' : '链接指向的画布目标已不可用。'}
      </p>}
      {canvasNotice && (
        <div
          role="status"
          data-canvas-toast={canvasNotice.tone}
          data-floating-ui="true"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-(--cl-radius-window) border px-3 py-1.5 text-(length:--cl-font-body) shadow-(--cl-shadow-float) ${
            canvasNotice.tone === 'error'
              ? 'border-(--cl-danger)/40 bg-(--cl-surface-solid) text-(color:--cl-danger-text)'
              : 'border-(--cl-border) bg-(--cl-surface-solid) text-(color:--cl-text)'
          }`}
        >
          {canvasNotice.text}
        </div>
      )}
    </div>
  );
}
