import type { CanvasGuide } from './canvasLayout';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapLine {
  axis: 'x' | 'y';
  position: number;
  start: number;
  end: number;
  kind: 'node' | 'guide';
}

type Axis = SnapLine['axis'];
type Match = { position: number; target?: Rect };

function anchors(rect: Rect, axis: Axis) {
  const size = axis === 'x' ? rect.width : rect.height;
  return [rect[axis], rect[axis] + size / 2, rect[axis] + size];
}

function findMatches(axis: Axis, moving: number[], targets: readonly Rect[], guides: readonly CanvasGuide[], threshold: number) {
  let distance = Infinity;
  let offset = 0;
  let matches: Match[] = [];
  const epsilon = 1e-8;

  function compare(position: number, target?: Rect) {
    for (const anchor of moving) {
      const candidateOffset = position - anchor;
      const candidateDistance = Math.abs(candidateOffset);
      if (candidateDistance > threshold) continue;
      if (candidateDistance < distance - epsilon) {
        distance = candidateDistance;
        offset = candidateOffset;
        matches = [];
      }
      if (Math.abs(candidateOffset - offset) <= epsilon) matches.push({ position, target });
    }
  }

  for (const guide of guides) if (guide.axis === axis) compare(guide.position);
  for (const target of targets) for (const position of anchors(target, axis)) compare(position, target);
  return { offset, matches };
}

function snapLines(axis: Axis, rect: Rect, matches: Match[]): SnapLine[] {
  const cross = axis === 'x' ? 'y' : 'x';
  const size = axis === 'x' ? 'height' : 'width';
  const lines = new Map<number, SnapLine>();
  for (const { position, target } of matches) {
    const previous = lines.get(position);
    lines.set(position, target ? {
      axis, position, kind: previous?.kind ?? 'node',
      start: Math.min(rect[cross], target[cross], previous?.start ?? Infinity),
      end: Math.max(rect[cross] + rect[size], target[cross] + target[size], previous?.end ?? -Infinity),
    } : { axis, position, kind: 'guide', start: -Infinity, end: Infinity });
  }
  return [...lines.values()];
}

export function computeMoveSnap(moving: Rect, targets: readonly Rect[], guides: readonly CanvasGuide[], zoom: number, disabled = false) {
  if (disabled) return { x: moving.x, y: moving.y, lines: [] };
  const threshold = 6 / Math.max(zoom, 0.2);
  const horizontal = findMatches('x', anchors(moving, 'x'), targets, guides, threshold);
  const vertical = findMatches('y', anchors(moving, 'y'), targets, guides, threshold);
  const rect = { ...moving, x: moving.x + horizontal.offset, y: moving.y + vertical.offset };
  return { x: rect.x, y: rect.y, lines: [...snapLines('x', rect, horizontal.matches), ...snapLines('y', rect, vertical.matches)] };
}

export function computeResizeSnap(rect: Rect, edges: { right?: boolean; bottom?: boolean },
  targets: readonly Rect[], guides: readonly CanvasGuide[], zoom: number, disabled = false) {
  if (disabled) return { width: rect.width, height: rect.height, lines: [] };
  const threshold = 6 / Math.max(zoom, 0.2);
  const horizontal = edges.right ? findMatches('x', [rect.x + rect.width], targets, guides, threshold) : { offset: 0, matches: [] };
  const vertical = edges.bottom ? findMatches('y', [rect.y + rect.height], targets, guides, threshold) : { offset: 0, matches: [] };
  const resized = { ...rect, width: rect.width + horizontal.offset, height: rect.height + vertical.offset };
  return { width: resized.width, height: resized.height,
    lines: [...snapLines('x', resized, horizontal.matches), ...snapLines('y', resized, vertical.matches)] };
}
