import { useRef, useState, type PointerEvent } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { ARTBOARD_HEADER_HEIGHT, DEFAULT_NOTE_HEIGHT, imageRect, type ArtboardNode, type CanvasCamera,
  type CanvasGroupNode, type CanvasImageNode, type CanvasNoteNode, type WorldBounds } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { groupToneColors } from './CanvasGroupFrame';
import { noteToneColors } from './CanvasNoteCard';
import { CanvasTooltip } from './CanvasTooltip';

interface CanvasMinimapProps {
  artboards: readonly ArtboardNode[];
  notes: readonly CanvasNoteNode[];
  groups: readonly CanvasGroupNode[];
  images: readonly CanvasImageNode[];
  activeId: string | null;
  measuredHeights: Readonly<Record<string, number>>;
  measuredNoteHeights: Readonly<Record<string, number>>;
  measuredImageHeights: Readonly<Record<string, number>>;
  bounds: WorldBounds;
  camera: CanvasCamera;
  viewportWidth: number;
  viewportHeight: number;
  onNavigateWorld: (x: number, y: number) => void;
  onZoom: (delta: number) => void;
  onReset: () => void;
  onFitAll: () => void;
}

const MAP_WIDTH = 176;
const MAP_HEIGHT = 108;
const MAP_PADDING = 8;
const controlClass = 'flex h-6 min-w-6 items-center justify-center rounded-(--cl-radius-control) px-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)';

export function CanvasMinimap({
  artboards, notes, groups, images, activeId, measuredHeights, measuredNoteHeights, measuredImageHeights, bounds, camera, viewportWidth, viewportHeight,
  onNavigateWorld, onZoom, onReset, onFitAll,
}: CanvasMinimapProps) {
  const { t } = useI18n();
  const viewportX = -camera.x / camera.zoom;
  const viewportY = -camera.y / camera.zoom;
  const visibleWidth = viewportWidth / camera.zoom;
  const visibleHeight = viewportHeight / camera.zoom;
  const minX = Math.min(bounds.minX, viewportX);
  const minY = Math.min(bounds.minY, viewportY);
  const worldWidth = Math.max(1, Math.max(bounds.maxX, viewportX + visibleWidth) - minX);
  const worldHeight = Math.max(1, Math.max(bounds.maxY, viewportY + visibleHeight) - minY);
  const scale = Math.min((MAP_WIDTH - 2 * MAP_PADDING) / worldWidth, (MAP_HEIGHT - 2 * MAP_PADDING) / worldHeight);
  const [dragMap, setDragMap] = useState<{ scale: number; originX: number; originY: number } | null>(null);
  const pointer = useRef<number | null>(null);
  const map = dragMap ?? {
    scale,
    originX: (MAP_WIDTH - worldWidth * scale) / 2 - minX * scale,
    originY: (MAP_HEIGHT - worldHeight * scale) / 2 - minY * scale,
  };

  function navigate(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const mapX = Math.min(MAP_WIDTH, Math.max(0, (event.clientX - rect.left) * MAP_WIDTH / rect.width));
    const mapY = Math.min(MAP_HEIGHT, Math.max(0, (event.clientY - rect.top) * MAP_HEIGHT / rect.height));
    onNavigateWorld((mapX - map.originX) / map.scale, (mapY - map.originY) / map.scale);
  }

  function stopNavigation(event: PointerEvent<HTMLButtonElement>) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    setDragMap(null);
  }

  function mapRect(x: number, y: number, width: number, height: number) {
    return { left: map.originX + x * map.scale, top: map.originY + y * map.scale,
      width: width * map.scale, height: height * map.scale };
  }

  return (
    <div data-floating-ui="true" className="absolute bottom-4 right-4 z-20 overflow-hidden rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface) shadow-(--cl-shadow-float) backdrop-blur-xl">
      <CanvasTooltip label={t('stage.minimapNavigate')} side="top"><button
        type="button"
        aria-label={t('stage.minimapNavigate')}
        className={`relative block touch-none overflow-hidden bg-(--cl-canvas) ${dragMap ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}
        onPointerDown={(event) => {
          if (event.button !== 0 || pointer.current !== null) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragMap(map);
          navigate(event);
        }}
        onPointerMove={(event) => { if (pointer.current === event.pointerId) navigate(event); }}
        onPointerUp={stopNavigation}
        onPointerCancel={stopNavigation}
        onLostPointerCapture={stopNavigation}
        onClick={(event) => { if (event.detail === 0) onFitAll(); }}
        onDoubleClick={onFitAll}
      >
        {groups.map((node) => (
          <span key={node.id} data-minimap-group={node.id} aria-hidden="true"
            className="pointer-events-none absolute rounded-[2px] border border-dashed"
            style={{ ...mapRect(node.x, node.y, node.width, node.height),
              borderColor: `color-mix(in srgb, ${groupToneColors[node.tone ?? 'neutral']} 60%, transparent)` }} />
        ))}
        {artboards.map((node) => (
          <span
            key={node.id}
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-[2px] border ${node.id === activeId
              ? 'border-(--cl-accent)/70 bg-(--cl-accent-soft)'
              : 'border-(--cl-border-strong) bg-(--cl-hover)'}`}
            style={mapRect(node.x, node.y, node.width, ARTBOARD_HEADER_HEIGHT + (measuredHeights[node.id] ?? node.height))}
          />
        ))}
        {notes.map((node) => (
          <span key={node.id} data-minimap-note={node.id} aria-hidden="true"
            className="pointer-events-none absolute rounded-[2px]"
            style={{ ...mapRect(node.x, node.y, node.width, measuredNoteHeights[node.id] ?? DEFAULT_NOTE_HEIGHT),
              backgroundColor: `color-mix(in srgb, ${noteToneColors[node.tone ?? 'neutral']} 60%, transparent)` }} />
        ))}
        {images.map((node) => (
          <span key={node.id} data-minimap-image={node.id} aria-hidden="true"
            className="pointer-events-none absolute rounded-[2px] border border-(--cl-info)/75 bg-(--cl-info)/20"
            style={mapRect(node.x, node.y, node.width, imageRect(node, measuredImageHeights).height)} />
        ))}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[2px] border border-(--cl-info)/75 bg-(--cl-info)/10"
          style={mapRect(viewportX, viewportY, visibleWidth, visibleHeight)}
        />
      </button></CanvasTooltip>
      <div className="flex items-center justify-between gap-1 border-t border-(--cl-border) px-1.5 py-0.5 text-(length:--cl-font-caption)">
        <CanvasTooltip label={t('stage.zoomOutHint')} shortcut="-" side="top"><button type="button" className={controlClass} onClick={() => onZoom(-0.1)} aria-label={t('stage.zoomOutTitle')}>
          <Minus className="size-3.5" />
        </button></CanvasTooltip>
        <CanvasTooltip label={t('stage.zoomResetHint')} shortcut="0" side="top"><button type="button" className={`${controlClass} font-mono tabular-nums`} onClick={onReset} aria-label={t('stage.zoomResetTitle')}>
          {Math.round(camera.zoom * 100)}%
        </button></CanvasTooltip>
        <CanvasTooltip label={t('stage.zoomInHint')} shortcut="+ / =" side="top"><button type="button" className={controlClass} onClick={() => onZoom(0.1)} aria-label={t('stage.zoomInTitle')}>
          <Plus className="size-3.5" />
        </button></CanvasTooltip>
        <CanvasTooltip label={t('stage.zoomFitHint')} shortcut="F" side="top"><button type="button" className={controlClass} onClick={onFitAll} aria-label={t('stage.zoomFitTitle')}>
          <Maximize className="size-3.5" />
        </button></CanvasTooltip>
      </div>
    </div>
  );
}
