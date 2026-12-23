export interface WheelBox {
  overflowX: string;
  overflowY: string;
  clientWidth: number;
  clientHeight: number;
  scrollWidth: number;
  scrollHeight: number;
  specimenRoot: boolean;
  legacyOverflowAuto: boolean;
}

const scrollableOverflow = new Set(['auto', 'scroll', 'overlay']);

function scrollsOn(box: WheelBox, axis: 'x' | 'y') {
  const overflow = axis === 'x' ? box.overflowX : box.overflowY;
  if (!scrollableOverflow.has(overflow)) return false;
  return axis === 'x' ? box.scrollWidth > box.clientWidth : box.scrollHeight > box.clientHeight;
}

/** True when the wheel should keep the browser default instead of panning the canvas. */
export function specimenOwnsWheel(path: readonly WheelBox[], deltaX: number, deltaY: number) {
  const rootIndex = path.findIndex((node) => node.specimenRoot);
  if (rootIndex < 0) return false;
  const root = path[rootIndex];
  if (root.legacyOverflowAuto && (root.scrollHeight > root.clientHeight || root.scrollWidth > root.clientWidth)) return true;
  if (deltaX === 0 && deltaY === 0) return false;
  for (let index = 0; index < rootIndex; index += 1) {
    const node = path[index];
    if ((deltaY !== 0 && scrollsOn(node, 'y')) || (deltaX !== 0 && scrollsOn(node, 'x'))) return true;
  }
  return false;
}

/** Read the open-shadow composed path and stop at the hit specimen root. */
export function wheelBoxesFromComposedPath<T>(
  event: { composedPath(): readonly T[] },
  read: (node: T) => WheelBox | null,
): WheelBox[] {
  const boxes: WheelBox[] = [];
  for (const node of event.composedPath()) {
    const box = read(node);
    if (!box) continue;
    boxes.push(box);
    if (box.specimenRoot) break;
  }
  return boxes;
}
