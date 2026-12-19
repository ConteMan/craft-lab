import { useEffect, useState, type PointerEvent, type RefObject } from 'react';
import type { CanvasCamera, CanvasGuide } from '../lib/canvasLayout';

export const RULER_SIZE = 20;
const majorSteps = [5, 10, 25, 50, 100, 200, 500];

function rulerTicks(offset: number, zoom: number, length: number) {
  const targetStep = 90 / zoom;
  const scale = 10 ** Math.max(0, Math.floor(Math.log10(targetStep / 50)));
  const major = majorSteps.reduce((best, step) => Math.abs(step * scale - targetStep) < Math.abs(best - targetStep) ? step * scale : best,
    majorSteps[0] * scale);
  const minor = major / 5;
  const first = Math.ceil((RULER_SIZE - offset) / zoom / minor);
  const last = Math.floor((length - offset) / zoom / minor);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const tick = first + index;
    return { value: tick * minor, screen: Math.floor(tick * minor * zoom + offset - RULER_SIZE) + 0.5, major: tick % 5 === 0 };
  });
}

interface CanvasRulersProps {
  viewportRef: RefObject<HTMLDivElement | null>;
  width: number;
  height: number;
  camera: CanvasCamera;
  onStartGuide: (event: PointerEvent<HTMLElement>, axis: CanvasGuide['axis']) => void;
}

export function CanvasRulers({ viewportRef, width, height, camera, onStartGuide }: CanvasRulersProps) {
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const track = (event: globalThis.PointerEvent) => {
      const bounds = viewport.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      setPointer(x >= 0 && y >= 0 && x < bounds.width && y < bounds.height ? { x, y } : null);
    };
    const clear = () => setPointer(null);
    viewport.addEventListener('pointermove', track);
    viewport.addEventListener('pointerleave', clear);
    return () => {
      viewport.removeEventListener('pointermove', track);
      viewport.removeEventListener('pointerleave', clear);
    };
  }, [viewportRef]);

  const surface = 'absolute z-30 touch-none select-none overflow-hidden border-(--cl-border) bg-(--cl-surface-solid)';
  const ticks = 'stroke-(--cl-border-strong)';
  const labels = 'fill-(--cl-text-subtle) font-mono text-[9px] tabular-nums';
  const pointerTick = 'stroke-(--cl-accent) opacity-65';

  return <div aria-hidden="true">
    <div data-canvas-ruler="x" className={`${surface} top-0 right-0 cursor-ns-resize border-b`}
      style={{ left: RULER_SIZE, height: RULER_SIZE }} onPointerDown={(event) => onStartGuide(event, 'y')}>
      <svg width="100%" height="100%" shapeRendering="crispEdges" className="block pointer-events-none">
        {rulerTicks(camera.x, camera.zoom, width).map(({ value, screen, major }) => <g key={value}>
          <line x1={screen} x2={screen} y1={major ? 12 : 15} y2={RULER_SIZE} className={ticks} />
          {major && <text x={screen + 3} y={10} className={labels}>{value}</text>}
        </g>)}
        {pointer && <line x1={pointer.x - RULER_SIZE} x2={pointer.x - RULER_SIZE} y1={2} y2={RULER_SIZE} className={pointerTick} />}
      </svg>
    </div>
    <div data-canvas-ruler="y" className={`${surface} bottom-0 left-0 cursor-ew-resize border-r`}
      style={{ top: RULER_SIZE, width: RULER_SIZE }} onPointerDown={(event) => onStartGuide(event, 'x')}>
      <svg width="100%" height="100%" shapeRendering="crispEdges" className="block pointer-events-none">
        {rulerTicks(camera.y, camera.zoom, height).map(({ value, screen, major }) => <g key={value}>
          <line x1={major ? 12 : 15} x2={RULER_SIZE} y1={screen} y2={screen} className={ticks} />
          {major && <text transform={`translate(10 ${screen + 3}) rotate(90)`} className={labels}>{value}</text>}
        </g>)}
        {pointer && <line x1={2} x2={RULER_SIZE} y1={pointer.y - RULER_SIZE} y2={pointer.y - RULER_SIZE} className={pointerTick} />}
      </svg>
    </div>
    <div data-canvas-ruler-corner="true" className={`${surface} top-0 left-0 border-r border-b`}
      style={{ width: RULER_SIZE, height: RULER_SIZE }} />
  </div>;
}
