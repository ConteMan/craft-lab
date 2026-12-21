import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react';
import { Check, Link2, Trash2, X } from 'lucide-react';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import type { AnnotationItem, AnnotationTag, CalloutItem } from '../types';
import { getAnnotationAnchor } from '../lib/annotations';
import type { AnnotationPayload } from '../lib/storageAdapter';
import { getIframeTargetClip, observeCanvasContent } from './CalloutOverlay';
import { CanvasTooltip } from './CanvasTooltip';

export const TAG_META: Record<AnnotationTag, { color: string; bg: string }> = {
  tweak: { color: 'text-(color:--cl-danger-text)', bg: 'bg-(--cl-danger)/10 border-(--cl-danger)/25' },
  adopt: { color: 'text-(color:--cl-success-text)', bg: 'bg-(--cl-success)/10 border-(--cl-success)/25' },
  question: { color: 'text-(color:--cl-warning-text)', bg: 'bg-(--cl-warning)/10 border-(--cl-warning)/25' },
  pattern: { color: 'text-(color:--cl-accent-text)', bg: 'bg-(--cl-accent-soft) border-(--cl-accent)/25' },
};

function findUniqueTarget(root: HTMLElement | Document, selector: string) {
  if (!selector) return null;
  try {
    const matches = root.querySelectorAll(selector);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}

function buildUniqueSelector(
  el: Element,
  root: HTMLElement | Document
): { selector: string; label: string; anchor: Element } {
  const calloutEl = el.closest('[data-callout]');
  if (calloutEl && root.contains(calloutEl)) {
    const key = calloutEl.getAttribute('data-callout') || '';
    const selector = `[data-callout="${CSS.escape(key)}"]`;
    if (findUniqueTarget(root, selector) === calloutEl) {
      return { selector, label: key, anchor: calloutEl };
    }
  }

  const tag = el.tagName.toLowerCase();
  const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const shortClasses = Array.from(el.classList)
    .filter((c) => c && !c.startsWith('__') && c.length < 32)
    .slice(0, 2);
  const shortDesc = shortClasses.length > 0 ? `${tag}.${shortClasses.join('.')}` : tag;
  const label = text ? `${shortDesc} · "${text}"` : shortDesc;

  if (el.id) {
    const selector = `#${CSS.escape(el.id)}`;
    if (findUniqueTarget(root, selector) === el) {
      return { selector, label: `${tag}#${el.id}`, anchor: el };
    }
  }

  // Walk up to build a unique CSS selector within root
  const parts: string[] = [];
  let cur: Element | null = el;
  const stopNode = 'body' in root ? root.documentElement : root;

  while (cur && cur !== stopNode && cur.tagName !== 'HTML') {
    const curTag = cur.tagName.toLowerCase();
    const cls = Array.from(cur.classList)
      .filter((c) => c && !c.startsWith('__') && c.length < 32)
      .slice(0, 2)
      .map(CSS.escape);

    const id = cur.id && `#${CSS.escape(cur.id)}`;
    let seg = id || (cls.length > 0 ? `${curTag}.${cls.join('.')}` : curTag);

    const parent: HTMLElement | null = cur.parentElement;
    if (parent) {
      const sameTagSiblings = Array.from(parent.children).filter(
        (child) => child.tagName === cur!.tagName
      );
      if (sameTagSiblings.length > 1) {
        const idx = sameTagSiblings.indexOf(cur) + 1;
        seg += `:nth-of-type(${idx})`;
      }
    }

    parts.unshift(seg);
    const candidate = parts.join(' > ');
    if (findUniqueTarget(root, candidate) === el) return { selector: candidate, label, anchor: el };
    cur = parent;
  }

  return { selector: parts.join(' > ') || shortDesc, label, anchor: el };
}

export interface PickedCalloutTarget {
  selector: string;
  placement: NonNullable<CalloutItem['placement']>;
}

interface AnnotationLayerProps {
  windowRef: RefObject<HTMLDivElement | null>;
  viewportRef: RefObject<HTMLDivElement | null>;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  iframeKey: string;
  pan: { x: number; y: number };
  active: boolean;
  suspended: boolean;
  showPins: boolean;
  onPickTarget?: (target: PickedCalloutTarget) => void;
  view: string;
  zoom?: number;
  annotations: AnnotationItem[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onCreate: (payload: AnnotationPayload) => Promise<void>;
  onToggleStatus: (item: AnnotationItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCopyLink?: (item: AnnotationItem, event?: ReactMouseEvent<HTMLButtonElement>) => void;
}

type PinAnchor = Pick<AnnotationItem, 'selector' | 'xPct' | 'yPct' | 'docX' | 'docY' | 'elXPct' | 'elYPct'>;

interface DraftPin extends PinAnchor, PinPosition {
  targetLabel: string;
  scrollY?: number;
}

interface PinPosition {
  leftPx: number;
  topPx: number;
  visible: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function computeClampedPopoverPosition(
  pinX: number, pinY: number, boxW: number, boxH: number, popW: number, popH: number, margin = 12
) {
  const maxLeft = boxW - popW - margin;
  const maxTop = boxH - popH - margin;
  const left = pinX + 18 <= maxLeft ? pinX + 18 : pinX - 18 - popW;
  const top = pinY - 12 <= maxTop ? pinY - 12 : pinY + 12 - popH;
  return {
    left: clamp(left, margin, Math.max(margin, maxLeft)),
    top: clamp(top, margin, Math.max(margin, maxTop)),
  };
}

function getElementAnchorPoint(rect: DOMRect, clientX: number, clientY: number) {
  return {
    elXPct: rect.width > 0 ? clamp((clientX - rect.left) / rect.width, 0, 1) : 0.5,
    elYPct: rect.height > 0 ? clamp((clientY - rect.top) / rect.height, 0, 1) : 0.5,
  };
}

interface AnnotationPopoverProps {
  layerRef: RefObject<HTMLDivElement | null>;
  viewportRef: AnnotationLayerProps['viewportRef'];
  position: PinPosition;
  pan: AnnotationLayerProps['pan'];
  zoom: number;
  width: 256 | 288;
  children: ReactNode;
}

function AnnotationPopover({ layerRef, viewportRef, position, pan, zoom, width, children }: AnnotationPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    const viewport = viewportRef.current;
    const popover = popoverRef.current;
    if (!layer || !popover) return;

    const place = () => {
      const layerRect = layer.getBoundingClientRect();
      const clipRect = viewport?.getBoundingClientRect() ?? layerRect;
      const left = Math.max(0, (clipRect.left - layerRect.left) / zoom);
      const top = Math.max(0, (clipRect.top - layerRect.top) / zoom);
      const boxW = Math.max(0, Math.min(layer.clientWidth, (clipRect.right - layerRect.left) / zoom) - left);
      const boxH = Math.max(0, Math.min(layer.clientHeight, (clipRect.bottom - layerRect.top) / zoom) - top);
      const margin = Math.min(12, boxW / 4, boxH / 4);
      popover.style.maxWidth = `${boxW - 2 * margin}px`;
      popover.style.maxHeight = `${boxH - 2 * margin}px`;
      const clamped = computeClampedPopoverPosition(
        position.leftPx - left, position.topPx - top, boxW, boxH, popover.offsetWidth, popover.offsetHeight, margin
      );
      popover.style.left = `${left + clamped.left}px`;
      popover.style.top = `${top + clamped.top}px`;
    };

    place();
    const resizeObserver = new ResizeObserver(place);
    resizeObserver.observe(layer);
    resizeObserver.observe(popover);
    if (viewport) resizeObserver.observe(viewport);
    return () => resizeObserver.disconnect();
  }, [layerRef, viewportRef, position.leftPx, position.topPx, pan, zoom]);

  return (
    <div
      ref={popoverRef}
      data-annotation-ui="true"
      data-floating-ui="true"
      onClick={(event) => event.stopPropagation()}
      className="pointer-events-auto absolute z-50 overflow-auto overscroll-contain rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-3 text-(color:--cl-text) shadow-(--cl-shadow-float)"
      style={{ width }}
    >
      {children}
    </div>
  );
}

export function AnnotationLayer({
  windowRef,
  viewportRef,
  iframeRef,
  iframeKey,
  pan,
  active,
  suspended,
  showPins,
  onPickTarget,
  view,
  zoom = 1,
  annotations,
  selectedId,
  onSelectId,
  onCreate,
  onToggleStatus,
  onDelete,
  onCopyLink,
}: AnnotationLayerProps) {
  const { t } = useI18n();
  const [hoverBox, setHoverBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    label: string;
  } | null>(null);
  const [draft, setDraft] = useState<DraftPin | null>(null);
  const [tag, setTag] = useState<AnnotationTag>('tweak');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [pinPositions, setPinPositions] = useState<Record<string, PinPosition>>({});
  const [measuredDraft, setMeasuredDraft] = useState<{ draft: DraftPin; position: PinPosition } | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const selectedFromPin = useRef<string | null>(null);
  const focusNote = useCallback((element: HTMLTextAreaElement | null) => {
    element?.focus({ preventScroll: true });
  }, []);

  const viewAnnotations = useMemo(() => annotations.flatMap((item) => {
    const anchor = getAnnotationAnchor(item);
    return anchor.kind === 'dom' && item.view === view ? [{ ...item, ...anchor }] : [];
  }), [annotations, view]);
  const selectedItem = viewAnnotations.find((item) => item.id === selectedId);
  const selectedSelector = selectedItem?.selector;
  const selectedDocY = selectedItem?.docY;
  const selectedPosition = selectedId ? pinPositions[selectedId] : undefined;
  const draftPosition = measuredDraft && measuredDraft.draft === draft ? measuredDraft.position : draft;

  // Compute scroll-aware pin positions for all annotations in this view
  useEffect(() => {
    const winEl = windowRef.current;
    if (!winEl) return;
    const iframeEl = iframeRef?.current;

    const recompute = () => {
      const wRect = winEl.getBoundingClientRect();
      const inv = zoom > 0 ? 1 / zoom : 1;
      const iframeDoc = iframeEl?.contentDocument;
      const iframeWin = iframeDoc?.defaultView;
      const iframeRect = iframeEl?.getBoundingClientRect();

      const locate = (item: PinAnchor): PinPosition => {
        if (iframeEl && iframeRect && iframeDoc && iframeWin) {
          const target = findUniqueTarget(iframeDoc, item.selector);
          const rect = target?.getBoundingClientRect();
          let localX: number | undefined;
          let localY: number | undefined;
          if (rect) {
            localX = rect.left + rect.width * (item.elXPct ?? 0.5);
            localY = rect.top + rect.height * (item.elYPct ?? 0.5);
          } else if (item.docX !== undefined && item.docY !== undefined) {
            localX = item.docX - iframeWin.scrollX;
            localY = item.docY - iframeWin.scrollY;
          }

          if (localX !== undefined && localY !== undefined) {
            const clip = target ? getIframeTargetClip(target, iframeEl) : {
              left: 0, top: 0, right: iframeEl.clientWidth, bottom: iframeEl.clientHeight,
            };
            return {
              leftPx: (iframeRect.left - wRect.left) * inv + localX,
              topPx: (iframeRect.top - wRect.top) * inv + localY,
              visible: localX >= clip.left && localX <= clip.right &&
                localY >= clip.top && localY <= clip.bottom &&
                (!rect || rect.width > 0 || rect.height > 0),
            };
          }
        } else if (!iframeEl && item.elXPct !== undefined && item.elYPct !== undefined) {
          const target = findUniqueTarget(winEl, item.selector);
          if (target) {
            const rect = target.getBoundingClientRect();
            const leftPx = (rect.left + rect.width * item.elXPct - wRect.left) * inv;
            const topPx = (rect.top + rect.height * item.elYPct - wRect.top) * inv;
            return {
              leftPx,
              topPx,
              visible: leftPx >= 0 && leftPx <= winEl.clientWidth &&
                topPx >= 0 && topPx <= winEl.clientHeight && (rect.width > 0 || rect.height > 0),
            };
          }
        }

        return {
          leftPx: item.xPct * winEl.clientWidth,
          topPx: item.yPct * winEl.clientHeight,
          visible: true,
        };
      };

      setPinPositions(Object.fromEntries(viewAnnotations.map((item) => [item.id, locate(item)])));
      setMeasuredDraft(draft ? { draft, position: locate(draft) } : null);
    };

    let frame: number | null = null;
    const onScroll = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        recompute();
      });
    };
    const stopObserving = observeCanvasContent(winEl, iframeEl, onScroll);

    return () => {
      stopObserving();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [windowRef, iframeRef, iframeKey, viewAnnotations, draft, zoom]);

  // Auto-scroll iframe to selected annotation when picked from the right-side inbox drawer
  useEffect(() => {
    const clickedPin = selectedFromPin.current;
    selectedFromPin.current = null;
    if (!selectedId || clickedPin === selectedId) return;
    const iframeEl = iframeRef?.current;
    if (!iframeEl) return;

    try {
      const iframeDoc = iframeEl.contentDocument;
      const iframeWin = iframeEl.contentWindow;
      if (!iframeDoc || !iframeWin) return;

      const target = findUniqueTarget(iframeDoc, selectedSelector ?? '');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (selectedDocY !== undefined) {
        const targetTop = Math.max(0, selectedDocY - iframeEl.clientHeight * 0.4);
        iframeWin.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    } catch {
      // ignore cross-origin
    }
  }, [selectedId, iframeRef, selectedSelector, selectedDocY]);

  // Hover & click inspection in annotate mode
  useEffect(() => {
    if (!active) setDraft(null);
    if (!active && !onPickTarget) {
      setHoverBox(null);
      return;
    }
    if (suspended) {
      setHoverBox(null);
      return;
    }

    const winEl = windowRef.current;
    if (!winEl) return;

    const inspectAtPoint = (clientX: number, clientY: number, fallbackTarget: Element) => {
      const wRect = winEl.getBoundingClientRect();
      const inv = zoom > 0 ? 1 / zoom : 1;
      const iframeEl = iframeRef?.current;

      if (iframeEl) {
        try {
          const iframeDoc = iframeEl.contentDocument;
          const iframeWin = iframeEl.contentWindow;
          const iRect = iframeEl.getBoundingClientRect();
          if (
            iframeDoc &&
            iframeWin &&
            clientX >= iRect.left &&
            clientX <= iRect.right &&
            clientY >= iRect.top &&
            clientY <= iRect.bottom
          ) {
            const scaleX = iRect.width > 0 ? iframeEl.clientWidth / iRect.width : inv;
            const scaleY = iRect.height > 0 ? iframeEl.clientHeight / iRect.height : inv;
            const ix = (clientX - iRect.left) * scaleX;
            const iy = (clientY - iRect.top) * scaleY;
            const hit = iframeDoc.elementFromPoint(ix, iy);
            if (hit && hit.tagName !== 'HTML') {
              const { selector, label, anchor } = buildUniqueSelector(hit, iframeDoc);
              const hRect = anchor.getBoundingClientRect();
              const clip = onPickTarget ? getIframeTargetClip(anchor, iframeEl) : hRect;
              const left = Math.max(hRect.left, clip.left);
              const top = Math.max(hRect.top, clip.top);
              const offsetX = (iRect.left - wRect.left) * inv;
              const offsetY = (iRect.top - wRect.top) * inv;
              return {
                selector,
                label,
                docX: Math.round(ix + iframeWin.scrollX),
                docY: Math.round(iy + iframeWin.scrollY),
                ...getElementAnchorPoint(hRect, ix, iy),
                scrollY: Math.round(iframeWin.scrollY),
                box: {
                  left: offsetX + left,
                  top: offsetY + top,
                  width: Math.min(hRect.right, clip.right) - left,
                  height: Math.min(hRect.bottom, clip.bottom) - top,
                  label,
                },
              };
            }
          }
        } catch {
          // Cross-origin iframe fallback
        }
      }

      const content = winEl.querySelector<HTMLElement>(':scope > [data-specimen-content]');
      if (onPickTarget && (iframeEl || !content || fallbackTarget === content || !content.contains(fallbackTarget))) return null;
      const { selector, label, anchor } = buildUniqueSelector(fallbackTarget, onPickTarget && content ? content : winEl);
      const tRect = anchor.getBoundingClientRect();
      const elementPoint = iframeEl ? null : getElementAnchorPoint(tRect, clientX, clientY);
      return {
        selector,
        label,
        docX: undefined,
        docY: undefined,
        elXPct: elementPoint?.elXPct,
        elYPct: elementPoint?.elYPct,
        scrollY: undefined,
        box: {
          left: (tRect.left - wRect.left) * inv,
          top: (tRect.top - wRect.top) * inv,
          width: tRect.width * inv,
          height: tRect.height * inv,
          label,
        },
      };
    };

    const handleMove = (e: MouseEvent) => {
      if (draft) return;
      const target = e.target as Element | null;
      if (!target || !winEl.contains(target) || target.closest('[data-annotation-ui]')) {
        setHoverBox(null);
        return;
      }
      const res = inspectAtPoint(e.clientX, e.clientY, target);
      setHoverBox(res?.box ?? null);
    };

    const clearHover = () => setHoverBox(null);
    const handlePointer = (event: PointerEvent) => {
      if (onPickTarget && event.button === 0) event.stopPropagation();
    };
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || !winEl.contains(target) || target.closest('[data-annotation-ui]')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const wRect = winEl.getBoundingClientRect();
      const xPct = clamp((e.clientX - wRect.left) / wRect.width, 0, 1);
      const yPct = clamp((e.clientY - wRect.top) / wRect.height, 0, 1);
      const res = inspectAtPoint(e.clientX, e.clientY, target);
      if (!res) return;
      if (onPickTarget) {
        const { box, selector } = res;
        if (!selector || box.width <= 0 || box.height <= 0) return;
        const edges = [
          { placement: 'top', distance: box.top },
          { placement: 'bottom', distance: winEl.clientHeight - box.top - box.height },
          { placement: 'left', distance: box.left },
          { placement: 'right', distance: winEl.clientWidth - box.left - box.width },
        ] as const;
        const nearest = edges.reduce((closest, edge) => edge.distance < closest.distance ? edge : closest);
        setHoverBox(null);
        onPickTarget({ selector, placement: nearest.placement });
        return;
      }
      onSelectId(null);
      setDraft({
        xPct,
        yPct,
        leftPx: xPct * winEl.clientWidth,
        topPx: yPct * winEl.clientHeight,
        visible: true,
        docX: res.docX,
        docY: res.docY,
        elXPct: res.elXPct,
        elYPct: res.elYPct,
        scrollY: res.scrollY,
        selector: res.selector,
        targetLabel: res.label,
      });
      setNote('');
      setTag('tweak');
      setHoverBox(null);
    };

    winEl.addEventListener('mousemove', handleMove, true);
    winEl.addEventListener('mouseleave', clearHover);
    winEl.addEventListener('pointerdown', handlePointer, true);
    winEl.addEventListener('pointerup', handlePointer, true);
    winEl.addEventListener('click', handleClick, true);
    return () => {
      winEl.removeEventListener('mousemove', handleMove, true);
      winEl.removeEventListener('mouseleave', clearHover);
      winEl.removeEventListener('pointerdown', handlePointer, true);
      winEl.removeEventListener('pointerup', handlePointer, true);
      winEl.removeEventListener('click', handleClick, true);
    };
  }, [active, suspended, draft, windowRef, iframeRef, onSelectId, onPickTarget, zoom]);

  const handleSave = async () => {
    if (!draft || saving || !note.trim()) return;
    setSaving(true);
    try {
      const { selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY } = draft;
      const position = { view, selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY };
      await onCreate({ ...position, anchor: { kind: 'dom', ...position }, targetLabel: draft.targetLabel, tag, note: note.trim() });
      setDraft(null);
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  const selectedMeta = selectedItem ? TAG_META[selectedItem.tag] || TAG_META.tweak : null;
  const selectedIsResolved = selectedItem?.status === 'resolved';

  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 z-30">
      {/* Hover element highlight in annotate mode */}
      {(active || onPickTarget) && hoverBox && (
        <div
          className="pointer-events-none absolute rounded border-[1.5px] border-(--cl-accent) bg-(--cl-accent-soft) transition-all duration-75"
          style={{
            left: hoverBox.left,
            top: hoverBox.top,
            width: hoverBox.width,
            height: hoverBox.height,
          }}
        >
          <span className={`absolute ${hoverBox.top < 24 ? 'top-1' : '-top-5'} left-0 max-w-[320px] truncate rounded bg-(--cl-accent-text) px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) shadow-(--cl-shadow-small) whitespace-nowrap`}>
            {hoverBox.label}
          </span>
        </div>
      )}

      {/* Existing pins (scroll-aware) */}
      {showPins &&
        viewAnnotations.map((item, idx) => {
          const pos = pinPositions[item.id];
          if (!pos?.visible) return null;

          const isSelected = selectedId === item.id;
          const isResolved = item.status === 'resolved';
          return (
            <div
              key={item.id}
              data-annotation-ui="true"
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: pos.leftPx, top: pos.topPx }}
            >
              <CanvasTooltip label={item.note}><button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraft(null);
                  selectedFromPin.current = isSelected ? null : item.id;
                  onSelectId(isSelected ? null : item.id);
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-(--cl-surface-solid) text-(length:--cl-font-caption) font-semibold text-(color:--cl-inverse-text) shadow-(--cl-shadow-float) transition-transform hover:scale-110 ${
                  isResolved
                    ? 'bg-(--cl-success-text)'
                    : isSelected
                      ? 'scale-110 bg-(--cl-accent-text)'
                      : 'bg-(--cl-danger-text)'
                }`}
                aria-label={item.note}
              >
                {isResolved ? <Check className="h-3 w-3" /> : idx + 1}
              </button></CanvasTooltip>
            </div>
          );
        })}

      {showPins && selectedItem && selectedMeta && selectedPosition?.visible && (
        <AnnotationPopover
          layerRef={layerRef}
          viewportRef={viewportRef}
          position={selectedPosition}
          pan={pan}
          zoom={zoom}
          width={256}
        >
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-md border px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium ${selectedMeta.bg} ${selectedMeta.color}`}
            >
              {t(annotationTagKeys[selectedItem.tag] ?? annotationTagKeys.tweak)}
            </span>
            <div className="flex items-center gap-1">
              {import.meta.env.DEV && <>
              <CanvasTooltip label={t(selectedIsResolved ? 'annotation.reopenTitle' : 'annotation.resolveTitle')}><button
                type="button"
                onClick={() => onToggleStatus(selectedItem)}
                className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-success-text)"
                aria-label={t(selectedIsResolved ? 'annotation.reopenTitle' : 'annotation.resolveTitle')}
              >
                <Check className="h-3.5 w-3.5" />
              </button></CanvasTooltip>
              <CanvasTooltip label={t('annotation.deleteTitle')}><button
                type="button"
                onClick={() => onDelete(selectedItem.id)}
                className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-danger-text)"
                aria-label={t('annotation.deleteTitle')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button></CanvasTooltip>
              </>}
              {onCopyLink && <CanvasTooltip label={t('annotation.copyLinkTitle')}><button
                type="button"
                data-copy-annotation-link="true"
                onClick={(event) => { void Promise.resolve(onCopyLink(selectedItem, event)).then(() => { setCopiedLinkId(selectedItem.id); window.setTimeout(() => setCopiedLinkId((current) => current === selectedItem.id ? null : current), 1400); }); }}
                className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                aria-label={t('annotation.copyLinkTitle')}
              >
                {copiedLinkId === selectedItem.id ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              </button></CanvasTooltip>}
              <CanvasTooltip label={t('app.close')}><button
                type="button"
                onClick={() => onSelectId(null)}
                aria-label={t('app.close')}
                className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
              >
                <X className="h-3.5 w-3.5" />
              </button></CanvasTooltip>
            </div>
          </div>
          {selectedItem.targetLabel && (
            <div className="mb-1 truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
              {selectedItem.targetLabel}
            </div>
          )}
          <p className="[overflow-wrap:anywhere] text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text)">
            {selectedItem.note}
          </p>
          {selectedItem.resolution && (
            <div className="mt-2 rounded-md bg-(--cl-success)/10 p-2 [overflow-wrap:anywhere] text-(length:--cl-font-caption) text-(color:--cl-success-text)">
              <span className="font-medium">{t('annotation.resolutionPrefix')}</span>
              {selectedItem.resolution}
            </div>
          )}
        </AnnotationPopover>
      )}

      {/* New pin composer */}
      {active && draftPosition?.visible && (
        <div
          data-annotation-ui="true"
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: draftPosition.leftPx, top: draftPosition.topPx }}
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-(--cl-surface-solid) bg-(--cl-accent-text) text-(length:--cl-font-caption) font-bold text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)">
            +
          </div>
        </div>
      )}
      {active && draft && draftPosition && (
        <AnnotationPopover
          layerRef={layerRef}
          viewportRef={viewportRef}
          position={draftPosition}
          pan={pan}
          zoom={zoom}
          width={288}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
              {draft.targetLabel}
            </span>
            <CanvasTooltip label={t('app.close')}><button
              type="button"
              onClick={() => setDraft(null)}
              aria-label={t('app.close')}
              className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
            >
              <X className="h-3.5 w-3.5" />
            </button></CanvasTooltip>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {(Object.keys(TAG_META) as AnnotationTag[]).map((tagOption) => {
              const meta = TAG_META[tagOption];
              return (
                <button
                  key={tagOption}
                  type="button"
                  onClick={() => setTag(tagOption)}
                  className={`rounded-md border px-2 py-0.5 text-(length:--cl-font-caption) font-medium transition ${
                    tag === tagOption
                      ? `${meta.bg} ${meta.color}`
                      : 'border-(--cl-border) text-(color:--cl-text-subtle) hover:bg-(--cl-bg)'
                  }`}
                >
                  {t(annotationTagKeys[tagOption])}
                </button>
              );
            })}
          </div>
          <textarea
            ref={focusNote}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSave();
              } else if (e.key === 'Escape') {
                setDraft(null);
              }
            }}
            placeholder={t('annotation.notePlaceholder')}
            className="w-full resize-none rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg) p-2 text-(length:--cl-font-body) text-(color:--cl-text) outline-none focus:border-(--cl-accent) focus:bg-(--cl-surface-solid)"
          />
          <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-md px-2.5 py-1 text-(length:--cl-font-body) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
            >
              {t('annotation.cancel')}
            </button>
            <button
              type="button"
              disabled={saving || !note.trim()}
              onClick={() => void handleSave()}
              className="rounded-md bg-(--cl-inverse) px-3 py-1 text-(length:--cl-font-body) font-medium text-(color:--cl-inverse-text) hover:opacity-90 disabled:opacity-40"
            >
              {t(saving ? 'annotation.saving' : 'annotation.save')}
            </button>
          </div>
        </AnnotationPopover>
      )}
    </div>
  );
}
