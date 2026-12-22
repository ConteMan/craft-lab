import type { AnnotationAnchor, AnnotationItem } from '../types';

export type CanvasAnnotationAnchor = Extract<AnnotationAnchor, { kind: 'canvas' | 'node' }>;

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
  const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
  if (anchor.kind === 'document') {
    const { sectionId, quote } = anchor;
    if (sectionId !== undefined && !validId(sectionId)) return;
    if (quote !== undefined && (!sectionId || !nonEmpty(quote) || quote.length > 240)) return;
    return { kind: 'document', ...(sectionId && { sectionId }), ...(quote && { quote }) };
  }
  if (anchor.kind === 'evidence') {
    const { snapshotId, xPct, yPct } = anchor;
    if (!validId(snapshotId)) return;
    if (xPct === undefined && yPct === undefined) return { kind: 'evidence', snapshotId };
    if (finite(xPct) && finite(yPct)) return { kind: 'evidence', snapshotId, xPct: clampAnnotationPercent(xPct), yPct: clampAnnotationPercent(yPct) };
    return;
  }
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

export function moveAnnotationAnchor(previous: unknown, proposed: unknown): CanvasAnnotationAnchor | undefined {
  const current = sanitizeAnnotationAnchor(previous);
  const next = sanitizeAnnotationAnchor(proposed);
  if (current?.kind === 'canvas' && next?.kind === 'canvas' && current.pageId === next.pageId) {
    return { ...current, x: next.x, y: next.y };
  }
  if (current?.kind === 'node' && next?.kind === 'node' && current.pageId === next.pageId && current.nodeId === next.nodeId) {
    return { ...current, xPct: next.xPct, yPct: next.yPct };
  }
}

export function getAnnotationAnchor(item: AnnotationItem): AnnotationAnchor | { kind: 'unknown' } {
  const { view, selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY } = item;
  if (item.anchor !== undefined) return sanitizeAnnotationAnchor(item.anchor) ?? { kind: 'unknown' };
  return { kind: 'dom', view, selector, xPct, yPct, docX, docY, elXPct, elYPct, scrollY };
}

export function annotationLocation(anchor: ReturnType<typeof getAnnotationAnchor>, id: string) {
  const query = new URLSearchParams({ annotation: id });
  if (anchor.kind === 'document' && anchor.sectionId) query.set('section', anchor.sectionId);
  if (anchor.kind === 'evidence') query.set('snapshot', anchor.snapshotId);
  return query.toString();
}

export const isDomAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'dom';
export const isImageAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'node';
export const isCanvasAnnotation = (item: AnnotationItem) => getAnnotationAnchor(item).kind === 'canvas';
