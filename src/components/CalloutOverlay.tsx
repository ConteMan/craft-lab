import { useEffect, useMemo, useState } from 'react';
import type { RefObject } from 'react';
import { Check, Copy, Pencil, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { CalloutItem } from '../types';

interface MeasuredCallout {
  item: CalloutItem;
  box: { left: number; top: number; width: number; height: number };
  windowRect: { left: number; top: number; right: number; bottom: number };
}

interface PositionedCallout extends MeasuredCallout {
  placement: 'top' | 'bottom' | 'left' | 'right';
  cardX: number;
  cardY: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
}

interface CalloutOverlayProps {
  stageRef: RefObject<HTMLDivElement | null>;
  windowRef: RefObject<HTMLDivElement | null>;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  callouts: CalloutItem[];
  activeId: string | null;
  onHoverId: (id: string | null) => void;
  onUpdateCallout?: (id: string, patch: { title: string; note: string }) => Promise<void>;
  zoom?: number;
  layoutKey?: string | number;
}

const CARD_WIDTH = 244;
const HORIZ_GAP = 18;
const CARD_HEIGHT_EST = 108;
const VERT_GAP = 16;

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

  const observeSpecimen = () => {
    mutationObserver.disconnect();
    const specimen = winEl.querySelector(':scope > [data-specimen-content]');
    if (specimen) mutationObserver.observe(specimen, mutationOptions);
    onScroll();
  };
  const specimenObserver = new MutationObserver(observeSpecimen);

  if (iframeEl) {
    resizeObserver.observe(iframeEl);
    iframeEl.addEventListener('load', attachIframe);
    attachIframe();
  } else {
    specimenObserver.observe(winEl, { childList: true });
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

function resolve1D(positions: number[], minSpacing: number): number[] {
  if (positions.length <= 1) return [...positions];
  const out = [...positions];
  for (let i = 1; i < out.length; i++) {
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
  stageRef,
  windowRef,
  iframeRef,
  callouts,
  activeId,
  onHoverId,
  onUpdateCallout,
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

  useEffect(() => {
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

          if (iframeDoc && iframeEl) {
            const iTarget = iframeDoc.querySelector(item.selector);
            if (!iTarget) continue;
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
          }
        } catch {
          // ignore invalid selector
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

    for (const m of measured) {
      const side = m.item.placement || 'bottom';
      groups[side].push(m);
    }

    const result: PositionedCallout[] = [];

    for (const side of ['top', 'bottom'] as const) {
      const list = groups[side].sort(
        (a, b) => a.box.left + a.box.width / 2 - (b.box.left + b.box.width / 2)
      );
      const desiredXs = list.map((m) => m.box.left + m.box.width / 2);
      const resolvedXs = resolve1D(desiredXs, CARD_WIDTH + HORIZ_GAP);

      list.forEach((m, i) => {
        const cx = resolvedXs[i];
        const sx = m.box.left + m.box.width / 2;
        const sy = side === 'top' ? m.box.top : m.box.top + m.box.height;
        const ey = side === 'top' ? m.windowRect.top - 36 : m.windowRect.bottom + 36;
        result.push({
          ...m,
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
      const resolvedYs = resolve1D(desiredYs, CARD_HEIGHT_EST + VERT_GAP);

      list.forEach((m, i) => {
        const cy = resolvedYs[i];
        const sx = side === 'left' ? m.box.left : m.box.left + m.box.width;
        const sy = m.box.top + Math.min(m.box.height * 0.4, 72);
        const ex = side === 'left' ? m.windowRect.left - 34 : m.windowRect.right + 34;
        result.push({
          ...m,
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

    return result;
  }, [measured]);

  const handleCopy = (item: CalloutItem) => {
    const text = `**${item.title}**\n${item.note}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1400);
  };

  const startEdit = (item: CalloutItem) => {
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftNote(item.note);
  };

  const saveEdit = async () => {
    if (!editingId || !onUpdateCallout || !draftTitle.trim()) return;
    setSaving(true);
    try {
      await onUpdateCallout(editingId, {
        title: draftTitle.trim(),
        note: draftNote.trim(),
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  if (positioned.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-visible">
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {positioned.map(({ item }) => {
            const color = item.accent || 'var(--cl-danger)';
            return (
              <marker
                key={`arrow-${item.id}`}
                id={`arrow-${item.id}`}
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

        {positioned.map(({ item, placement, sx, sy, ex, ey }) => {
          const color = item.accent || 'var(--cl-danger)';
          const isActive = activeId === item.id || editingId === item.id;
          const dimmed = (activeId !== null || editingId !== null) && !isActive;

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
                d={`M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`}
                fill="none"
                stroke={color}
                strokeWidth={isActive ? 1.75 : 1.25}
                strokeDasharray="3 3"
                markerEnd={`url(#arrow-${item.id})`}
              />
            </g>
          );
        })}
      </svg>

      {positioned.map(({ item, box, placement, cardX, cardY }) => {
        const color = item.accent || 'var(--cl-danger)';
        const isEditing = editingId === item.id;
        const isActive = activeId === item.id || isEditing;
        const dimmed = (activeId !== null || editingId !== null) && !isActive;

        let cardStyle: React.CSSProperties = {};
        if (placement === 'top') {
          cardStyle = {
            left: cardX,
            top: cardY,
            width: CARD_WIDTH,
            transform: 'translate(-50%, -100%)',
          };
        } else if (placement === 'bottom') {
          cardStyle = {
            left: cardX,
            top: cardY,
            width: CARD_WIDTH,
            transform: 'translate(-50%, 0)',
          };
        } else if (placement === 'left') {
          cardStyle = {
            left: cardX,
            top: cardY,
            width: CARD_WIDTH,
            transform: 'translate(-100%, -50%)',
          };
        } else {
          cardStyle = {
            left: cardX,
            top: cardY,
            width: CARD_WIDTH,
            transform: 'translate(0, -50%)',
          };
        }

        return (
          <div key={item.id}>
            {/* Dashed highlight box around DOM target */}
            <div
              onMouseEnter={() => onHoverId(item.id)}
              onMouseLeave={() => onHoverId(null)}
              className="pointer-events-auto absolute rounded-md transition-opacity duration-150"
              style={{
                left: box.left - 2,
                top: box.top - 2,
                width: box.width + 4,
                height: box.height + 4,
                border: `1.5px dashed ${color}`,
                backgroundColor: isActive ? `color-mix(in srgb, ${color} 7%, transparent)` : 'transparent',
                opacity: dimmed ? 0.2 : 1,
              }}
            />

            {/* Floating spec note with copy & inline edit */}
            <div
              data-floating-ui="true"
              onMouseEnter={() => onHoverId(item.id)}
              onMouseLeave={() => {
                if (!isEditing) onHoverId(null);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="group pointer-events-auto absolute rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface) px-3 py-2 text-left transition-opacity duration-150 backdrop-blur-md"
              style={{
                ...cardStyle,
                opacity: dimmed ? 0.25 : 1,
                zIndex: isEditing ? 50 : isActive ? 30 : 20,
                boxShadow: isActive
                  ? `var(--cl-shadow-callout) color-mix(in srgb, ${color} 20%, transparent)`
                  : 'var(--cl-shadow-float)',
              }}
            >
              {isEditing ? (
                <div className="space-y-1.5">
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
                    className="w-full rounded-md border px-2 py-1 text-(length:--cl-font-body) font-semibold outline-none border-(--cl-border-strong) bg-(--cl-bg) focus:border-(--cl-accent)"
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
                    className="w-full resize-none rounded-md border px-2 py-1 text-(length:--cl-font-caption) leading-relaxed outline-none border-(--cl-border-strong) bg-(--cl-bg) focus:border-(--cl-accent)"
                  />
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded px-2 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
                    >
                      {t('callout.cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={saving || !draftTitle.trim()}
                      onClick={() => void saveEdit()}
                      className="rounded bg-(--cl-inverse) px-2 py-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) hover:opacity-90 disabled:opacity-40"
                    >
                      {t(saving ? 'callout.saving' : 'callout.save')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-0.5 flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="select-text text-(length:--cl-font-body) font-semibold leading-tight tracking-tight">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                        title={t('callout.copyTitle')}
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3 w-3 text-(color:--cl-success-text)" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      {onUpdateCallout && (
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                          title={t('callout.editTitle')}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p
                    className="select-text text-(length:--cl-font-caption) leading-[1.48] text-(color:--cl-text-subtle)"
                  >
                    {item.note}
                  </p>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
