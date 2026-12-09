import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import type { AnnotationItem, AnnotationTag } from '../types';

const TAG_META: Record<AnnotationTag, { color: string; bg: string }> = {
  tweak: { color: 'text-(color:--cl-danger-text)', bg: 'bg-(--cl-danger)/10 border-(--cl-danger)/25' },
  adopt: { color: 'text-(color:--cl-success-text)', bg: 'bg-(--cl-success)/10 border-(--cl-success)/25' },
  question: { color: 'text-(color:--cl-warning-text)', bg: 'bg-(--cl-warning)/10 border-(--cl-warning)/25' },
  pattern: { color: 'text-(color:--cl-accent-text)', bg: 'bg-(--cl-accent-soft) border-(--cl-accent)/25' },
};

function cssEscapeSimple(str: string): string {
  return str.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

function buildUniqueSelector(
  el: HTMLElement,
  root: HTMLElement | Document
): { selector: string; label: string } {
  const calloutEl = el.closest('[data-callout]') as HTMLElement | null;
  if (calloutEl && (root === document || root.contains(calloutEl))) {
    const key = calloutEl.getAttribute('data-callout') || '';
    return {
      selector: `[data-callout="${key}"]`,
      label: key,
    };
  }

  const tag = el.tagName.toLowerCase();
  const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const shortClasses = Array.from(el.classList)
    .filter((c) => c && !c.startsWith('__') && c.length < 32)
    .slice(0, 2);
  const shortDesc = shortClasses.length > 0 ? `${tag}.${shortClasses.join('.')}` : tag;
  const label = text ? `${shortDesc} · "${text}"` : shortDesc;

  if (el.id) {
    return { selector: `#${cssEscapeSimple(el.id)}`, label: `${tag}#${el.id}` };
  }

  // Walk up to build a unique CSS selector within root
  const parts: string[] = [];
  let cur: HTMLElement | null = el;
  const stopNode = root instanceof Document ? root.body : root;

  while (cur && cur !== stopNode && cur.tagName !== 'HTML') {
    const curTag = cur.tagName.toLowerCase();
    if (cur.id) {
      parts.unshift(`#${cssEscapeSimple(cur.id)}`);
      break;
    }

    const cls = Array.from(cur.classList)
      .filter((c) => c && !c.startsWith('__') && c.length < 32)
      .slice(0, 2)
      .map(cssEscapeSimple);

    let seg = cls.length > 0 ? `${curTag}.${cls.join('.')}` : curTag;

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
    try {
      if (root.querySelectorAll(candidate).length === 1) {
        return { selector: candidate, label };
      }
    } catch {
      // keep walking
    }
    cur = parent;
    if (parts.length >= 6) break;
  }

  return { selector: parts.join(' > ') || shortDesc, label };
}

interface AnnotationLayerProps {
  windowRef: RefObject<HTMLDivElement | null>;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  active: boolean;
  showPins: boolean;
  view: string;
  zoom?: number;
  annotations: AnnotationItem[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onCreate: (payload: {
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
  }) => Promise<void>;
  onToggleStatus: (item: AnnotationItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

interface DraftPin {
  xPct: number;
  yPct: number;
  docX?: number;
  docY?: number;
  elXPct?: number;
  elYPct?: number;
  scrollY?: number;
  selector: string;
  targetLabel: string;
}

interface PinPosition {
  leftPx?: number;
  topPx?: number;
  xPct: number;
  yPct: number;
  visible: boolean;
}

export function AnnotationLayer({
  windowRef,
  iframeRef,
  active,
  showPins,
  view,
  zoom = 1,
  annotations,
  selectedId,
  onSelectId,
  onCreate,
  onToggleStatus,
  onDelete,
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

  const viewAnnotations = annotations.filter((a) => a.view === view);

  // Compute scroll-aware pin positions for all annotations in this view
  useEffect(() => {
    const winEl = windowRef.current;
    if (!winEl) return;

    const recompute = () => {
      const iframeEl = iframeRef?.current ?? null;
      const wRect = winEl.getBoundingClientRect();
      const inv = zoom > 0 ? 1 / zoom : 1;

      let iframeDoc: Document | null = null;
      let iframeWin: Window | null = null;
      let iframeOffsetX = 0;
      let iframeOffsetY = 0;

      if (iframeEl) {
        try {
          iframeDoc = iframeEl.contentDocument;
          iframeWin = iframeEl.contentWindow;
          const iRect = iframeEl.getBoundingClientRect();
          iframeOffsetX = (iRect.left - wRect.left) * inv;
          iframeOffsetY = (iRect.top - wRect.top) * inv;
        } catch {
          iframeDoc = null;
          iframeWin = null;
        }
      }

      const next: Record<string, PinPosition> = {};
      for (const item of viewAnnotations) {
        // 1. Live iframe DOM-anchored or document-coordinate positioning
        if (iframeDoc && iframeWin && iframeEl) {
          let placed = false;

          // Priority A: Anchor directly to the DOM element if selector matches uniquely
          if (item.selector) {
            try {
              const matches = iframeDoc.querySelectorAll(item.selector);
              if (matches.length === 1) {
                const el = matches[0] as HTMLElement;
                const r = el.getBoundingClientRect();
                const pxX = r.left + r.width * (item.elXPct ?? 0.5);
                const pxY = r.top + r.height * (item.elYPct ?? 0.5);
                const inViewport = pxY >= -8 && pxY <= iframeEl.clientHeight + 8;
                next[item.id] = {
                  leftPx: iframeOffsetX + pxX,
                  topPx: iframeOffsetY + pxY,
                  xPct: item.xPct,
                  yPct: item.yPct,
                  visible: inViewport,
                };
                placed = true;
              }
            } catch {
              // invalid selector, fall through
            }
          }

          // Priority B: Document coordinates (docX / docY) minus current iframe scroll
          if (!placed && item.docX !== undefined && item.docY !== undefined) {
            const pxX = item.docX - iframeWin.scrollX;
            const pxY = item.docY - iframeWin.scrollY;
            const inViewport = pxY >= -8 && pxY <= iframeEl.clientHeight + 8;
            next[item.id] = {
              leftPx: iframeOffsetX + pxX,
              topPx: iframeOffsetY + pxY,
              xPct: item.xPct,
              yPct: item.yPct,
              visible: inViewport,
            };
            placed = true;
          }

          if (placed) continue;
        }

        // 2. Fallback: percentage coordinates relative to windowRef
        next[item.id] = {
          xPct: item.xPct,
          yPct: item.yPct,
          visible: true,
        };
      }
      setPinPositions(next);
    };

    const raf = requestAnimationFrame(recompute);
    const resizeObs = new ResizeObserver(() => requestAnimationFrame(recompute));
    resizeObs.observe(winEl);

    const iframeEl = iframeRef?.current;
    let detachScroll: (() => void) | null = null;
    const attachIframe = () => {
      detachScroll?.();
      try {
        const iWin = iframeEl?.contentWindow;
        if (!iWin) return;
        const onScroll = () => requestAnimationFrame(recompute);
        iWin.addEventListener('scroll', onScroll, { passive: true });
        iWin.addEventListener('resize', onScroll, { passive: true });
        detachScroll = () => {
          iWin.removeEventListener('scroll', onScroll);
          iWin.removeEventListener('resize', onScroll);
        };
      } catch {
        // ignore
      }
      requestAnimationFrame(recompute);
    };

    if (iframeEl) {
      iframeEl.addEventListener('load', attachIframe);
      attachIframe();
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObs.disconnect();
      detachScroll?.();
      if (iframeEl) iframeEl.removeEventListener('load', attachIframe);
    };
  }, [windowRef, iframeRef, annotations, view, zoom]);

  // Auto-scroll iframe to selected annotation when picked from the right-side inbox drawer
  useEffect(() => {
    if (!selectedId) return;
    const iframeEl = iframeRef?.current;
    if (!iframeEl) return;
    const item = viewAnnotations.find((a) => a.id === selectedId);
    if (!item) return;

    try {
      const iframeDoc = iframeEl.contentDocument;
      const iframeWin = iframeEl.contentWindow;
      if (!iframeDoc || !iframeWin) return;

      if (item.selector) {
        const matches = iframeDoc.querySelectorAll(item.selector);
        if (matches.length === 1) {
          (matches[0] as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
      }
      if (item.docY !== undefined) {
        const targetTop = Math.max(0, item.docY - iframeEl.clientHeight * 0.4);
        iframeWin.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    } catch {
      // ignore cross-origin
    }
  }, [selectedId, iframeRef, viewAnnotations]);

  // Hover & click inspection in annotate mode
  useEffect(() => {
    if (!active) {
      setHoverBox(null);
      setDraft(null);
      return;
    }

    const winEl = windowRef.current;
    if (!winEl) return;

    const inspectAtPoint = (clientX: number, clientY: number, fallbackTarget: HTMLElement) => {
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
            const hit = iframeDoc.elementFromPoint(ix, iy) as HTMLElement | null;
            if (hit && hit.tagName !== 'HTML') {
              const hRect = hit.getBoundingClientRect();
              const offsetX = (iRect.left - wRect.left) * inv;
              const offsetY = (iRect.top - wRect.top) * inv;
              const { selector, label } = buildUniqueSelector(hit, iframeDoc);
              const elXPct =
                hRect.width > 0 ? Math.max(0, Math.min(1, (ix - hRect.left) / hRect.width)) : 0.5;
              const elYPct =
                hRect.height > 0 ? Math.max(0, Math.min(1, (iy - hRect.top) / hRect.height)) : 0.5;
              return {
                selector,
                label,
                docX: Math.round(ix + iframeWin.scrollX),
                docY: Math.round(iy + iframeWin.scrollY),
                elXPct: Math.round(elXPct * 1000) / 1000,
                elYPct: Math.round(elYPct * 1000) / 1000,
                scrollY: Math.round(iframeWin.scrollY),
                box: {
                  left: offsetX + hRect.left,
                  top: offsetY + hRect.top,
                  width: hRect.width,
                  height: hRect.height,
                  label,
                },
              };
            }
          }
        } catch {
          // Cross-origin iframe fallback
        }
      }

      const tRect = fallbackTarget.getBoundingClientRect();
      const { selector, label } = buildUniqueSelector(fallbackTarget, winEl);
      return {
        selector,
        label,
        docX: undefined,
        docY: undefined,
        elXPct: undefined,
        elYPct: undefined,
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
      const target = e.target as HTMLElement | null;
      if (!target || !winEl.contains(target) || target.closest('[data-annotation-ui]')) {
        setHoverBox(null);
        return;
      }
      const res = inspectAtPoint(e.clientX, e.clientY, target);
      setHoverBox(res.box);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !winEl.contains(target) || target.closest('[data-annotation-ui]')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const wRect = winEl.getBoundingClientRect();
      const xPct = Math.max(0.02, Math.min(0.98, (e.clientX - wRect.left) / wRect.width));
      const yPct = Math.max(0.02, Math.min(0.98, (e.clientY - wRect.top) / wRect.height));
      const res = inspectAtPoint(e.clientX, e.clientY, target);
      onSelectId(null);
      setDraft({
        xPct,
        yPct,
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
    winEl.addEventListener('click', handleClick, true);
    return () => {
      winEl.removeEventListener('mousemove', handleMove, true);
      winEl.removeEventListener('click', handleClick, true);
    };
  }, [active, draft, windowRef, iframeRef, onSelectId, zoom]);

  const handleSave = async () => {
    if (!draft || !note.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        view,
        selector: draft.selector,
        targetLabel: draft.targetLabel,
        xPct: draft.xPct,
        yPct: draft.yPct,
        docX: draft.docX,
        docY: draft.docY,
        elXPct: draft.elXPct,
        elYPct: draft.elYPct,
        scrollY: draft.scrollY,
        tag,
        note: note.trim(),
      });
      setDraft(null);
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {/* Hover element highlight in annotate mode */}
      {active && hoverBox && (
        <div
          className="pointer-events-none absolute rounded border-[1.5px] border-(--cl-accent) bg-(--cl-accent-soft) transition-all duration-75"
          style={{
            left: hoverBox.left,
            top: hoverBox.top,
            width: hoverBox.width,
            height: hoverBox.height,
          }}
        >
          <span className="absolute -top-5 left-0 max-w-[320px] truncate rounded bg-(--cl-accent-text) px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text) shadow-(--cl-shadow-small) whitespace-nowrap">
            {hoverBox.label}
          </span>
        </div>
      )}

      {/* Existing pins (scroll-aware) */}
      {showPins &&
        viewAnnotations.map((item, idx) => {
          const pos = pinPositions[item.id] ?? {
            xPct: item.xPct,
            yPct: item.yPct,
            visible: true,
          };
          if (!pos.visible) return null;

          const isSelected = selectedId === item.id;
          const isResolved = item.status === 'resolved';
          const meta = TAG_META[item.tag] || TAG_META.tweak;
          return (
            <div
              key={item.id}
              data-annotation-ui="true"
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
              style={
                pos.leftPx !== undefined && pos.topPx !== undefined
                  ? { left: pos.leftPx, top: pos.topPx }
                  : { left: `${pos.xPct * 100}%`, top: `${pos.yPct * 100}%` }
              }
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraft(null);
                  onSelectId(isSelected ? null : item.id);
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-(--cl-surface-solid) text-(length:--cl-font-caption) font-semibold text-(color:--cl-inverse-text) shadow-(--cl-shadow-float) transition-transform hover:scale-110 ${
                  isResolved
                    ? 'bg-(--cl-success-text)'
                    : isSelected
                      ? 'scale-110 bg-(--cl-accent-text)'
                      : 'bg-(--cl-danger-text)'
                }`}
                title={item.note}
              >
                {isResolved ? <Check className="h-3 w-3" /> : idx + 1}
              </button>

              {isSelected && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-8 top-0 z-40 w-64 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-3 text-(color:--cl-text) shadow-(--cl-shadow-float)"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-(length:--cl-font-caption) font-medium ${meta.bg} ${meta.color}`}
                    >
                      {t(annotationTagKeys[item.tag] ?? annotationTagKeys.tweak)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(item)}
                        className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-success-text)"
                        title={t(isResolved ? 'annotation.reopenTitle' : 'annotation.resolveTitle')}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-danger-text)"
                        title={t('annotation.deleteTitle')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectId(null)}
                        aria-label={t('app.close')}
                        className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {item.targetLabel && (
                    <div className="mb-1 truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                      {item.targetLabel}
                    </div>
                  )}
                  <p className="text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text)">{item.note}</p>
                  {item.resolution && (
                    <div className="mt-2 rounded-md bg-(--cl-success)/10 p-2 text-(length:--cl-font-caption) text-(color:--cl-success-text)">
                      <span className="font-medium">{t('annotation.resolutionPrefix')}</span>
                      {item.resolution}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

      {/* New pin composer */}
      {active && draft && (
        <div
          data-annotation-ui="true"
          className="pointer-events-auto absolute z-50 -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${draft.xPct * 100}%`,
            top: `${draft.yPct * 100}%`,
          }}
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-(--cl-surface-solid) bg-(--cl-accent-text) text-(length:--cl-font-caption) font-bold text-(color:--cl-inverse-text) shadow-(--cl-shadow-float)">
            +
          </div>
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-8 top-0 w-72 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-3 text-(color:--cl-text) shadow-(--cl-shadow-float)"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                {draft.targetLabel}
              </span>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label={t('app.close')}
                className="rounded p-0.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {(Object.keys(TAG_META) as AnnotationTag[]).map((k) => {
                const m = TAG_META[k];
                const isOn = tag === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTag(k)}
                    className={`rounded-md border px-2 py-0.5 text-(length:--cl-font-caption) font-medium transition ${
                      isOn
                        ? `${m.bg} ${m.color}`
                        : 'border-(--cl-border) text-(color:--cl-text-subtle) hover:bg-(--cl-bg)'
                    }`}
                  >
                    {t(annotationTagKeys[k])}
                  </button>
                );
              })}
            </div>
            <textarea
              autoFocus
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
            <div className="mt-2 flex items-center justify-end gap-1.5">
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
          </div>
        </div>
      )}
    </div>
  );
}
