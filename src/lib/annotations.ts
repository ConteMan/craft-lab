import type { AnnotationAnchor, AnnotationItem } from '../types';

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function clampAnnotationPercent(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function sanitizeAnnotationAnchor(raw: unknown): AnnotationAnchor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const anchor = raw as Record<string, unknown>;
  if (anchor.kind === 'canvas') {
    const { pageId, x, y } = anchor;
    if (nonEmpty(pageId) && finite(x) && finite(y)) return { kind: 'canvas', pageId, x, y };
    return;
  }

  if (!finite(anchor.xPct) || !finite(anchor.yPct)) return;
  const xPct = clampAnnotationPercent(anchor.xPct);
  const yPct = clampAnnotationPercent(anchor.yPct);
  if (anchor.kind === 'node') {
    const { nodeType, pageId, nodeId, nodeTitle } = anchor;
    if (nodeType === 'image' && nonEmpty(pageId) && nonEmpty(nodeId)) {
      return { kind: 'node', nodeType, pageId, nodeId, ...(nonEmpty(nodeTitle) && { nodeTitle }), xPct, yPct };
    }
  }
  if (anchor.kind === 'dom') {
    const { view, selector, docX, docY, elXPct, elYPct, scrollY } = anchor;
    if (typeof view === 'string' && typeof selector === 'string') {
      return {
        kind: 'dom', view, selector, xPct, yPct,
        ...(finite(docX) && { docX }), ...(finite(docY) && { docY }),
        ...(finite(elXPct) && { elXPct: clampAnnotationPercent(elXPct) }),
        ...(finite(elYPct) && { elYPct: clampAnnotationPercent(elYPct) }),
        ...(finite(scrollY) && { scrollY }),
      };
    }
  }
}

export function getAnnotationAnchor(item: AnnotationItem): AnnotationAnchor {
  const { view, selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY } = item;
  return sanitizeAnnotationAnchor(item.anchor) ?? { kind: 'dom', view, selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY };
}

export const isDomAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'dom';
export const isImageAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'node';
export const isCanvasAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'canvas';
