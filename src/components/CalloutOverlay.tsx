import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent, RefObject } from 'react';
import { Check, Copy, Crosshair, FoldVertical, Link2, Pencil, Trash2, Unlink2 } from 'lucide-react';
import { clampNoteHeight, clampNoteWidth, DEFAULT_NOTE_WIDTH, MIN_NOTE_HEIGHT, NOTE_TONES, noteSurface, noteToneColors, parseNoteHex } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { canvasHref, copyDeepLink } from '../lib/research-routes';
import type { CalloutItem } from '../types';
import type { CalloutPatch } from '../lib/storageAdapter';
import { CanvasCardMenuItem, CanvasCardResizeHandles, CanvasCardToolbar, noteActionClass, noteBodyClass, noteCardClass, noteFieldClass, noteTitleClass, type CardResizeAxis } from './CanvasCardControls';
import { CanvasTooltip } from './CanvasTooltip';

interface MeasuredCallout {
  item: CalloutItem;
  box: { left: number; top: number; width: number; height: number };
  windowRect: { left: number; top: number; right: number; bottom: number };
  missing?: boolean;
}

interface PositionedCallout extends MeasuredCallout {
  placement: 'top' | 'bottom' | 'left' | 'right';
  cardX: number;
  cardY: number;
  width: number;
  fixedHeight?: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  manual?: boolean;
}

type CardPosition = { cardX: number; cardY: number };
type DragPreview = CardPosition & { id: string; cardWidth?: number; cardHeight?: number };
type CardDrag = { id: string; pointerId: number; startX: number; startY: number; origin: CardPosition;
  width: number; height: number; axis?: CardResizeAxis; moved: boolean };

interface CalloutOverlayProps {
  slug: string;
  pageId: string;
  boardId: string;
  stageRef: RefObject<HTMLDivElement | null>;
  windowRef: RefObject<HTMLDivElement | null>;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  callouts: CalloutItem[];
  activeId: string | null;
  hoverId: string | null;
  onActivate: (id: string) => void;
  onHoverId: (id: string | null) => void;
  onUpdateCallout: (id: string, patch: CalloutPatch) => Promise<boolean>;
  onDragStart: (pointerId: number) => boolean;
  onDragEnd: (pointerId: number, id: string, patch?: CalloutPatch) => Promise<boolean>;
  onRetarget: (id: string) => void;
  onDetach: (item: CalloutItem, rect: DOMRect) => void;
  onDelete: (id: string) => void;
  reveal?: { id: string; edit: boolean };
  onReveal: (rect: DOMRect) => void;
  picking: boolean;
  busy: boolean;
  handActive: boolean;
  zoom?: number;
  layoutKey?: string | number;
}

const HORIZ_GAP = 18;
const CARD_HEIGHT_EST = 108;
const VERT_GAP = 16;

export function calloutTone(item: CalloutItem) {
  return NOTE_TONES.find((tone) => noteToneColors[tone] === item.accent) ?? 'neutral';
}

export function getIframeTargetClip(target: Element, iframeEl: HTMLIFrameElement) {
  const clip = { left: 0, top: 0, right: iframeEl.clientWidth, bottom: iframeEl.clientHeight };
  const iframeWin = target.ownerDocument.defaultView;
  if (!iframeWin) return clip;

  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    if (parent === target.ownerDocument.documentElement) break;
    const style = iframeWin.getComputedStyle(parent);
    if (style.display === 'contents') continue;
    const clipsX = style.overflowX !== 'visible';
    const clipsY = style.overflowY !== 'visible';
    if (!clipsX && !clipsY) continue;

    const rect = parent.getBoundingClientRect();
    if (clipsX) {
      clip.left = Math.max(clip.left, rect.left + parent.clientLeft);
      clip.right = Math.min(clip.right, rect.left + parent.clientLeft + parent.clientWidth);
    }
    if (clipsY) {
      clip.top = Math.max(clip.top, rect.top + parent.clientTop);
      clip.bottom = Math.min(clip.bottom, rect.top + parent.clientTop + parent.clientHeight);
    }
  }

  return clip;
}

export function observeCanvasContent(
  winEl: HTMLDivElement,
  iframeEl: HTMLIFrameElement | null | undefined,
  onScroll: () => void
) {
  const resizeObserver = new ResizeObserver(onScroll);
  const mutationObserver = new MutationObserver(onScroll);
  const mutationOptions = { subtree: true, childList: true, attributes: true, characterData: true };
  resizeObserver.observe(winEl);
  winEl.addEventListener('scroll', onScroll, { passive: true, capture: true });
  winEl.addEventListener('load', onScroll, true);

  let detachIframe = () => {};
  const attachIframe = () => {
    detachIframe();
    onScroll();

    const iframeDoc = iframeEl?.contentDocument;
    const iWin = iframeDoc?.defaultView;
    if (!iframeDoc || !iWin) return;

    const body = iframeDoc.body;
    iframeDoc.addEventListener('scroll', onScroll, { passive: true, capture: true });
    iframeDoc.addEventListener('load', onScroll, true);
    iWin.addEventListener('resize', onScroll);
    if (body) {
      resizeObserver.observe(body);
      mutationObserver.observe(body, mutationOptions);
    }
    detachIframe = () => {
      iframeDoc.removeEventListener('scroll', onScroll, true);
      iframeDoc.removeEventListener('load', onScroll, true);
      iWin.removeEventListener('resize', onScroll);
      if (body) resizeObserver.unobserve(body);
      mutationObserver.disconnect();
    };
  };

  let observedSpecimen: Element | null = null;
  const observeSpecimen = () => {
    const specimen = winEl.querySelector(':scope > [data-specimen-content]');
    if (specimen !== observedSpecimen) {
      mutationObserver.disconnect();
      if (specimen) mutationObserver.observe(specimen, mutationOptions);
      observedSpecimen = specimen;
    }
    onScroll();
  };
  const specimenObserver = new MutationObserver(observeSpecimen);

  if (iframeEl) {
    resizeObserver.observe(iframeEl);
    iframeEl.addEventListener('load', attachIframe);
    attachIframe();
  } else {
    specimenObserver.observe(winEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-specimen-content'] });
    observeSpecimen();
  }

  return () => {
    iframeEl?.removeEventListener('load', attachIframe);
    detachIframe();
    winEl.removeEventListener('scroll', onScroll, true);
    winEl.removeEventListener('load', onScroll, true);
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    specimenObserver.disconnect();
  };
}

function customPosition(item: CalloutItem): CardPosition | undefined {
  return typeof item.cardX === 'number' && Number.isFinite(item.cardX) &&
    typeof item.cardY === 'number' && Number.isFinite(item.cardY)
    ? { cardX: item.cardX, cardY: item.cardY } : undefined;
}

function manualConnector(position: CardPosition, width: number, height: number, box: MeasuredCallout['box']) {
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const { cardX, cardY } = position;
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const targetX = box.left + box.width / 2;
  const targetY = box.top + box.height / 2;
  const centerX = cardX + width / 2;
  const centerY = cardY + height / 2;
  const candidates = [
    { x: cardX, y: centerY, outward: targetX <= cardX },
    { x: cardX + width, y: centerY, outward: targetX >= cardX + width },
    { x: centerX, y: cardY, outward: targetY <= cardY },
    { x: centerX, y: cardY + height, outward: targetY >= cardY + height },
  ];
  const nearestEdge = (x: number, y: number) => {
    const edges = [
      { x: box.left, y: clamp(y, box.top, bottom) },
      { x: right, y: clamp(y, box.top, bottom) },
      { x: clamp(x, box.left, right), y: box.top },
      { x: clamp(x, box.left, right), y: bottom },
    ];
    return edges.reduce((best, edge) => Math.hypot(edge.x - x, edge.y - y) < Math.hypot(best.x - x, best.y - y) ? edge : best);
  };
  const outward = candidates.filter((point) => point.outward);
  const connections = (outward.length ? outward : candidates).map((start) => {
    const end = nearestEdge(start.x, start.y);
    return { sx: start.x, sy: start.y, ex: end.x, ey: end.y, distance: Math.hypot(end.x - start.x, end.y - start.y) };
  });
  const { sx, sy, ex, ey } = connections.reduce((best, next) => next.distance < best.distance ? next : best);
  return { sx, sy, ex, ey };
}

function resolve1D(positions: number[], sizes: number[], gap: number): number[] {
  if (positions.length <= 1) return [...positions];
  const out = [...positions];
  for (let i = 1; i < out.length; i++) {
    const minSpacing = (sizes[i - 1] + sizes[i]) / 2 + gap;
    if (out[i] - out[i - 1] < minSpacing) {
      out[i] = out[i - 1] + minSpacing;
    }
  }
  const origMean = positions.reduce((a, b) => a + b, 0) / positions.length;
  const newMean = out.reduce((a, b) => a + b, 0) / out.length;
  const shift = origMean - newMean;
  return out.map((v) => v + shift);
}

export function CalloutOverlay({
  slug, pageId, boardId, stageRef,
  windowRef,
  iframeRef,
  callouts,
  activeId,
  hoverId,
  onActivate,
  onHoverId,
  onUpdateCallout,
  onDragStart,
  onDragEnd,
  onRetarget,
  onDetach,
  onDelete,
  reveal,
  onReveal,
  picking,
  busy,
  handActive,
  zoom = 1,
  layoutKey,
}: CalloutOverlayProps) {
  const { t } = useI18n();
  const [measured, setMeasured] = useState<MeasuredCallout[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftNote, setDraftNote] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const [cardHeights, setCardHeights] = useState<Record<string, number>>({});
  const drag = useRef<CardDrag | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const endDragRef = useRef(onDragEnd);
  const markerId = useId();
  const revealCard = useRef<HTMLElement>(null);

  useLayoutEffect(() => { endDragRef.current = onDragEnd; }, [onDragEnd]);
  useEffect(() => () => {
    if (drag.current) void endDragRef.current(drag.current.pointerId, drag.current.id);
  }, []);

  useLayoutEffect(() => {
    const stageEl = stageRef.current;
    const winEl = windowRef.current;
    if (!stageEl || !winEl) return;

    const measure = () => {
      const sRect = stageEl.getBoundingClientRect();
      const wRect = winEl.getBoundingClientRect();
      const inv = zoom > 0 ? 1 / zoom : 1;

      const relWin = {
        left: (wRect.left - sRect.left) * inv,
        top: (wRect.top - sRect.top) * inv,
        right: (wRect.right - sRect.left) * inv,
        bottom: (wRect.bottom - sRect.top) * inv,
      };

      const next: MeasuredCallout[] = [];
      const specimenEl = winEl.querySelector(':scope > [data-specimen-content]');
      const iframeEl = iframeRef?.current ?? null;
      let iframeDoc: Document | null = null;
      let iframeOffsetX = 0;
      let iframeOffsetY = 0;
      if (iframeEl) {
        try {
          iframeDoc = iframeEl.contentDocument;
          const iRect = iframeEl.getBoundingClientRect();
          iframeOffsetX = (iRect.left - sRect.left) * inv;
          iframeOffsetY = (iRect.top - sRect.top) * inv;
        } catch {
          iframeDoc = null;
        }
      }

      for (const item of callouts) {
        const addMissing = () => next.push({ item, windowRect: relWin, missing: true,
          box: { left: relWin.left, top: relWin.top, width: relWin.right - relWin.left, height: relWin.bottom - relWin.top } });
        try {
          const target = (specimenEl ?? winEl).querySelector(item.selector);
          if (target) {
            const tRect = target.getBoundingClientRect();
            if (tRect.width === 0 && tRect.height === 0) continue;
            next.push({
              item,
              box: {
                left: (tRect.left - sRect.left) * inv,
                top: (tRect.top - sRect.top) * inv,
                width: tRect.width * inv,
                height: tRect.height * inv,
              },
              windowRect: relWin,
            });
            continue;
          }

          const iTarget = iframeDoc?.querySelector(item.selector);
          if (iTarget && iframeEl) {
            const tRect = iTarget.getBoundingClientRect();
            const clip = getIframeTargetClip(iTarget, iframeEl);
            const left = Math.max(tRect.left, clip.left);
            const top = Math.max(tRect.top, clip.top);
            const width = Math.min(tRect.right, clip.right) - left;
            const height = Math.min(tRect.bottom, clip.bottom) - top;
            if (width <= 0 || height <= 0) continue;
            next.push({
              item,
              box: {
                left: iframeOffsetX + left,
                top: iframeOffsetY + top,
                width,
                height,
              },
              windowRect: relWin,
            });
          } else addMissing();
        } catch {
          addMissing();
        }
      }
      setMeasured(next);
    };

    let frame: number | null = null;
    const scheduleMeasure = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };
    measure();
    const stopObserving = observeCanvasContent(winEl, iframeRef?.current, scheduleMeasure);
    const resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(stageEl);
    window.addEventListener('resize', scheduleMeasure);

    const followUpFrame = requestAnimationFrame(() => {
      scheduleMeasure();
    });
    const settleTimeout = window.setTimeout(scheduleMeasure, 120);

    return () => {
      cancelAnimationFrame(followUpFrame);
      if (frame !== null) cancelAnimationFrame(frame);
      window.clearTimeout(settleTimeout);
      stopObserving();
      resizeObserver.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [stageRef, windowRef, iframeRef, callouts, zoom, layoutKey]);

  const positioned = useMemo<PositionedCallout[]>(() => {
    if (measured.length === 0) return [];

    const groups: Record<'top' | 'bottom' | 'left' | 'right', MeasuredCallout[]> = {
      top: [],
      bottom: [],
      left: [],
      right: [],
    };

    const result: PositionedCallout[] = [];
    const cardHeight = (item: CalloutItem) => item.cardHeight ?? cardHeights[item.id] ?? CARD_HEIGHT_EST;
    for (const m of measured) {
      const placement = m.item.placement;
      const side = placement && Object.hasOwn(groups, placement) ? placement : 'bottom';
      const preview = dragPreview?.id === m.item.id ? dragPreview : undefined;
      const position = preview ?? customPosition(m.item);
      if (position) {
        const width = preview?.cardWidth ?? m.item.cardWidth ?? DEFAULT_NOTE_WIDTH;
        const fixedHeight = preview?.cardHeight ?? m.item.cardHeight;
        result.push({ ...m, placement: side, cardX: position.cardX, cardY: position.cardY, width, fixedHeight, manual: true,
          ...manualConnector(position, width, fixedHeight ?? cardHeight(m.item), m.box) });
      } else groups[side].push(m);
    }

    for (const side of ['top', 'bottom'] as const) {
      const list = groups[side].sort(
        (a, b) => a.box.left + a.box.width / 2 - (b.box.left + b.box.width / 2)
      );
      const desiredXs = list.map((m) => m.box.left + m.box.width / 2);
      const resolvedXs = resolve1D(desiredXs, list.map(({ item }) => item.cardWidth ?? DEFAULT_NOTE_WIDTH), HORIZ_GAP);

      list.forEach((m, i) => {
        const cx = resolvedXs[i];
        const sx = m.box.left + m.box.width / 2;
        const sy = side === 'top' ? m.box.top : m.box.top + m.box.height;
        const ey = side === 'top' ? m.windowRect.top - 36 : m.windowRect.bottom + 36;
        result.push({
          ...m,
          width: m.item.cardWidth ?? DEFAULT_NOTE_WIDTH,
          fixedHeight: m.item.cardHeight,
          placement: side,
          cardX: cx,
          cardY: side === 'top' ? ey - 6 : ey + 6,
          sx,
          sy,
          ex: cx,
          ey,
        });
      });
    }

    for (const side of ['left', 'right'] as const) {
      const list = groups[side].sort(
        (a, b) => a.box.top + a.box.height / 2 - (b.box.top + b.box.height / 2)
      );
      const desiredYs = list.map((m) => m.box.top + Math.min(m.box.height * 0.4, 72));
      const resolvedYs = resolve1D(desiredYs, list.map(({ item }) => cardHeight(item)), VERT_GAP);

      list.forEach((m, i) => {
        const cy = resolvedYs[i];
        const sx = side === 'left' ? m.box.left : m.box.left + m.box.width;
        const sy = m.box.top + Math.min(m.box.height * 0.4, 72);
        const ex = side === 'left' ? m.windowRect.left - 34 : m.windowRect.right + 34;
        result.push({
          ...m,
          width: m.item.cardWidth ?? DEFAULT_NOTE_WIDTH,
          fixedHeight: m.item.cardHeight,
          placement: side,
          cardX: side === 'left' ? ex - 6 : ex + 6,
          cardY: cy,
          sx,
          sy,
          ex,
          ey: cy,
        });
      });
    }

    const positions = new Map(result.map((entry) => [entry.item.id, entry]));
    return measured.map((entry) => positions.get(entry.item.id)!);
  }, [measured, dragPreview, cardHeights]);

  useLayoutEffect(() => {
    const cards = overlayRef.current?.querySelectorAll<HTMLElement>('[data-callout-card]');
    if (!cards?.length) return;
    const measure = () => {
      const heights = Object.fromEntries(Array.from(cards, (card) => [card.dataset.calloutCard!, card.offsetHeight]));
      setCardHeights((current) => Object.keys(current).length === Object.keys(heights).length &&
        Object.entries(heights).every(([id, height]) => current[id] === height) ? current : heights);
    };
    measure();
    const observer = new ResizeObserver(measure);
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [measured]);

  function startCardDrag(event: PointerEvent<HTMLElement>, item: CalloutItem, axis?: CardResizeAxis) {
    if (event.button !== 0 || busy || picking || handActive) return;
    const card = event.currentTarget.closest<HTMLElement>('[data-callout-card]');
    const stage = stageRef.current;
    if (!card || !stage || !onDragStart(event.pointerId)) return;
    const rect = card.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const origin = { cardX: (rect.left - stageRect.left) / zoom, cardY: (rect.top - stageRect.top) / zoom };
    drag.current = { id: item.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin,
      width: item.cardWidth ?? DEFAULT_NOTE_WIDTH, height: item.cardHeight ?? rect.height / zoom, axis, moved: false };
    const handle = (event.target as Element).closest<HTMLElement>('[data-card-grip]') ?? event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function dragGeometry(event: PointerEvent<HTMLElement>, current: CardDrag): Omit<DragPreview, 'id'> | undefined {
    const dx = (event.clientX - current.startX) / zoom;
    const dy = (event.clientY - current.startY) / zoom;
    if (!current.axis) return dx || dy ? { cardX: current.origin.cardX + dx, cardY: current.origin.cardY + dy } : undefined;
    const width = clampNoteWidth(current.width + dx);
    const height = clampNoteHeight(current.height + dy);
    const cardWidth = current.axis !== 'height' && dx !== 0 && width !== current.width ? width : undefined;
    const cardHeight = current.axis !== 'width' && dy !== 0 && height !== Math.round(current.height) ? height : undefined;
    return cardWidth !== undefined || cardHeight !== undefined ? { ...current.origin, cardWidth, cardHeight } : undefined;
  }

  function moveCardDrag(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) >= 3) current.moved = true;
    if (!current.moved) return;
    const geometry = dragGeometry(event, current);
    setDragPreview(geometry ? { id: current.id, ...geometry } : null);
  }

  async function finishCardDrag(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    const geometry = event.type === 'pointerup' && (current.moved ||
      Math.hypot(event.clientX - current.startX, event.clientY - current.startY) >= 3) ? dragGeometry(event, current) : undefined;
    setDragPreview(geometry ? { id: current.id, ...geometry } : null);
    try {
      await onDragEnd(current.pointerId, current.id, geometry);
    } finally {
      setDragPreview(null);
    }
  }

  const handleCopy = (item: CalloutItem) => {
    const text = `**${item.title}**\n${item.note}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1400);
  };

  const handleCopyLink = (item: CalloutItem, relative: boolean) => {
    void copyDeepLink(canvasHref(slug, { page: pageId, board: boardId, callout: item.id }), relative ? 'relative' : 'absolute').then(() => {
      setCopiedLinkId(item.id);
      setTimeout(() => setCopiedLinkId((current) => current === item.id ? null : current), 1400);
    }).catch(() => {});
  };

  function startEdit(item: CalloutItem) {
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftNote(item.note);
  }

  useLayoutEffect(() => {
    const card = revealCard.current;
    const item = positioned.find((entry) => entry.item.id === reveal?.id)?.item;
    if (!card || !item || !reveal) return;
    if (reveal.edit && editingId !== item.id) startEdit(item);
    else onReveal(card.getBoundingClientRect());
  }, [editingId, onReveal, positioned, reveal]);

  const saveEdit = async () => {
    if (!editingId || saving || busy) return;
    setSaving(true);
    try {
      if (await onUpdateCallout(editingId, { title: draftTitle, note: draftNote })) setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  if (positioned.length === 0) return null;

  const highlightedId = activeId ?? hoverId;

  return (
    <div ref={overlayRef} className={`pointer-events-none absolute inset-0 z-20 overflow-visible ${picking ? 'invisible' : ''}`}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {positioned.map(({ item, missing }, index) => {
            if (missing) return null;
            const color = item.accent || 'var(--cl-text-muted)';
            return (
              <marker
                key={`arrow-${item.id}`}
                id={`${markerId}-${index}`}
                viewBox="0 0 8 8"
                refX="6"
                refY="4"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path
                  d="M 1 1.5 L 6.5 4 L 1 6.5"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            );
          })}
        </defs>

        {positioned.map(({ item, placement, sx, sy, ex, ey, missing, manual }, index) => {
          if (missing) return null;
          const color = item.accent || 'var(--cl-text-muted)';
          const isActive = highlightedId === item.id;
          const dimmed = highlightedId !== null && !isActive;

          const c1x = placement === 'top' || placement === 'bottom' ? sx : (sx + ex) / 2;
          const c1y = placement === 'top' || placement === 'bottom' ? (sy + ey) / 2 : sy;
          const c2x = placement === 'top' || placement === 'bottom' ? ex : (sx + ex) / 2;
          const c2y = placement === 'top' || placement === 'bottom' ? (sy + ey) / 2 : ey;

          return (
            <g
              key={`line-${item.id}`}
              style={{
                opacity: dimmed ? 0.2 : 0.92,
                transition: 'opacity 180ms ease',
              }}
            >
              <circle cx={sx} cy={sy} r={2.5} fill={color} />
              <path
                d={manual ? `M ${sx} ${sy} L ${ex} ${ey}` : `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`}
                fill="none"
                stroke={color}
                strokeWidth={isActive ? 1.75 : 1.25}
                strokeDasharray="3 3"
                markerEnd={`url(#${markerId}-${index})`}
              />
            </g>
          );
        })}
      </svg>

      {positioned.map(({ item, box, placement, cardX, cardY, width, fixedHeight, missing, manual }) => {
        const color = parseNoteHex(item.accent) ?? (item.accent || noteToneColors.neutral);
        const tone = calloutTone(item);
        const selectedTone = color === noteToneColors[tone] ? tone : undefined;
        const isEditing = editingId === item.id;
        const isActive = activeId === item.id;
        const highlighted = highlightedId === item.id;
        const dimmed = highlightedId !== null && !highlighted;
        const disabled = busy || picking;
        const fitHeight = () => {
          if (!disabled && item.cardHeight !== undefined) void onUpdateCallout(item.id, { cardHeight: null });
        };
        const transform = { top: 'translate(-50%, -100%)', bottom: 'translateX(-50%)',
          left: 'translate(-100%, -50%)', right: 'translateY(-50%)' }[placement];

        return (
          <div key={item.id}>
            {/* Dashed highlight box around DOM target */}
            {!missing && <div
              onMouseEnter={() => onHoverId(item.id)}
              onMouseLeave={() => onHoverId(null)}
              className={`${picking ? 'pointer-events-none' : 'pointer-events-auto'} absolute rounded-md transition-opacity duration-150`}
              style={{
                left: box.left - 2,
                top: box.top - 2,
                width: box.width + 4,
                height: box.height + 4,
                border: `1.5px dashed ${color}`,
                backgroundColor: highlighted ? `color-mix(in srgb, ${color} 7%, transparent)` : 'transparent',
                opacity: dimmed ? 0.2 : 1,
              }}
            />}

            {/* Floating spec note with copy & inline edit */}
            <article
              ref={reveal?.id === item.id ? revealCard : undefined}
              data-callout-card={item.id}
              data-tone={selectedTone}
              data-floating-ui="true"
              tabIndex={0}
              onMouseEnter={() => onHoverId(item.id)}
              onMouseLeave={() => onHoverId(null)}
              onFocus={() => onActivate(item.id)}
              onPointerDown={(event) => {
                if (event.button !== 0 || handActive) return;
                event.stopPropagation();
                onActivate(item.id);
                if (event.target === event.currentTarget) startCardDrag(event, item);
              }}
              onPointerMove={moveCardDrag} onPointerUp={finishCardDrag}
              onPointerCancel={finishCardDrag} onLostPointerCapture={finishCardDrag}
              className={`pointer-events-auto ${noteCardClass} flex flex-col text-left focus:outline-none ${isEditing || isActive ? 'z-40' : 'z-20 hover:z-30'}`}
              style={{
                left: cardX, top: cardY, width, height: fixedHeight,
                transform: manual ? undefined : transform,
                minHeight: MIN_NOTE_HEIGHT,
                backgroundColor: noteSurface(color),
                borderColor: isActive ? color : undefined,
              }}
            >
              <CanvasCardToolbar visible={isActive || isEditing} color={color} disabled={disabled} moveLabel={t('callout.moveCard')}
                onMove={(event) => startCardDrag(event, item)}
                onResetPosition={() => { if (!disabled && !handActive && customPosition(item)) void onUpdateCallout(item.id, { cardX: null, cardY: null }); }}
                onColor={({ tone: nextTone, color: hex }) => void onUpdateCallout(item.id, { accent: hex ?? noteToneColors[nextTone ?? 'neutral'] })}
                primary={<CanvasTooltip label={t('callout.editTitle')}><button type="button" className={noteActionClass} aria-label={t('callout.editTitle')}
                  disabled={disabled || isEditing} onClick={() => startEdit(item)}><Pencil aria-hidden="true" className="size-3.5" /></button></CanvasTooltip>}
                more={(close) => <>
                  <CanvasCardMenuItem onClick={() => handleCopy(item)}>{copiedId === item.id ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}{t('callout.copyTitle')}</CanvasCardMenuItem>
                  <CanvasCardMenuItem data-copy-callout-link="true" onClick={(event) => handleCopyLink(item, event.altKey)}>
                    {copiedLinkId === item.id ? <Check aria-hidden="true" className="size-3.5" /> : <Link2 aria-hidden="true" className="size-3.5" />}{t('callout.copyLinkTitle')}
                  </CanvasCardMenuItem>
                  <CanvasCardMenuItem data-callout-retarget="true" disabled={disabled || isEditing} onClick={() => { close(); onRetarget(item.id); }}>
                    <Crosshair aria-hidden="true" className="size-3.5" />{t('callout.retarget')}
                  </CanvasCardMenuItem>
                  <CanvasCardMenuItem data-callout-detach="true" disabled={disabled || isEditing} onClick={() => {
                    const card = overlayRef.current?.querySelector<HTMLElement>(`[data-callout-card="${CSS.escape(item.id)}"]`);
                    if (!card) return;
                    close();
                    onDetach(item, card.getBoundingClientRect());
                  }}><Unlink2 aria-hidden="true" className="size-3.5" />{t('callout.detach')}</CanvasCardMenuItem>
                  <CanvasCardMenuItem disabled={disabled || fixedHeight === undefined} onClick={() => { close(); fitHeight(); }}>
                    <FoldVertical aria-hidden="true" className="size-3.5" />{t('canvas.fitNoteHeight')}
                  </CanvasCardMenuItem>
                  <CanvasCardMenuItem data-callout-delete="true" disabled={disabled || isEditing} danger onClick={() => { close(); onDelete(item.id); }}>
                    <Trash2 aria-hidden="true" className="size-3.5" />{t('callout.delete')}
                  </CanvasCardMenuItem>
                </>} />
              {missing && <p className="px-1.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{t('callout.targetMissing')}</p>}
              {isEditing ? (
                <div className={`flex flex-col gap-1 ${fixedHeight === undefined ? '' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain'}`}>
                  <input
                    autoFocus
                    type="text"
                    aria-label={t('callout.titleField')}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void saveEdit();
                      else if (e.key === 'Escape') setEditingId(null);
                    }}
                    className={`${noteFieldClass} ${noteTitleClass} shrink-0`}
                  />
                  <textarea
                    rows={3}
                    aria-label={t('callout.noteField')}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void saveEdit();
                      else if (e.key === 'Escape') setEditingId(null);
                    }}
                    className={`${noteFieldClass} ${noteBodyClass} ${fixedHeight === undefined ? 'resize-y' : 'min-h-6 flex-1 resize-none overscroll-contain'}`}
                  />
                  <div className="flex shrink-0 items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded px-2 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
                    >
                      {t('callout.cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={saving || busy}
                      onClick={() => void saveEdit()}
                      className="rounded bg-(--cl-inverse) px-2 py-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) hover:opacity-90 disabled:opacity-40"
                    >
                      {t(saving ? 'callout.saving' : 'callout.save')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className={`${noteTitleClass} shrink-0 select-text [overflow-wrap:anywhere] ${fixedHeight === undefined ? '' : 'line-clamp-1'}`}>{item.title}</h3>
                  <p className={`${noteBodyClass} select-text whitespace-pre-wrap [overflow-wrap:anywhere] ${fixedHeight === undefined ? '' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain'}`}>{item.note}</p>
                </>
              )}
              <CanvasCardResizeHandles zoom={zoom} disabled={picking || handActive} onResize={(event, axis) => startCardDrag(event, item, axis)} onFitHeight={fitHeight} />
            </article>
          </div>
        );
      })}
    </div>
  );
}
