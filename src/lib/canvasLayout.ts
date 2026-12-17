import type { StudyManifest } from '../types';

export type CanvasTool = 'select' | 'hand';

export interface ViewportPreset {
  id: string;
  label: string;
  category: 'mobile' | 'tablet' | 'desktop';
  width: number;
  height: number;
}

export interface ArtboardNode {
  id: string;
  viewId: string;
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  heightAuto?: boolean;
  fullPageHeight?: boolean;
}

export interface CanvasCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface StudyCanvasLayout {
  version: 1;
  artboards: ArtboardNode[];
  camera?: CanvasCamera;
}

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2.4;
export const MIN_ARTBOARD_WIDTH = 320;
export const MAX_ARTBOARD_WIDTH = 2400;
export const MIN_ARTBOARD_HEIGHT = 320;
export const MAX_ARTBOARD_HEIGHT = 4800;
export const ARTBOARD_HEADER_HEIGHT = 36;

export const VIEWPORT_PRESETS: readonly ViewportPreset[] = [
  { id: 'iphone-se', label: 'iPhone SE', category: 'mobile', width: 375, height: 667 },
  { id: 'iphone-15', label: 'iPhone 15', category: 'mobile', width: 390, height: 844 },
  { id: 'iphone-pro-max', label: 'iPhone Pro Max', category: 'mobile', width: 430, height: 932 },
  { id: 'ipad', label: 'iPad', category: 'tablet', width: 768, height: 1024 },
  { id: 'laptop', label: 'Laptop', category: 'desktop', width: 1024, height: 768 },
  { id: 'desktop', label: 'Desktop', category: 'desktop', width: 1280, height: 820 },
  { id: 'wide', label: 'Wide', category: 'desktop', width: 1440, height: 900 },
];

export function clampZoom(zoom: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function clampArtboardWidth(width: number) {
  return Math.round(Math.min(MAX_ARTBOARD_WIDTH, Math.max(MIN_ARTBOARD_WIDTH, width)));
}

export function clampArtboardHeight(height: number) {
  return Math.round(Math.min(MAX_ARTBOARD_HEIGHT, Math.max(MIN_ARTBOARD_HEIGHT, height)));
}

export function getCanvasStorageKey(slug: string) {
  return `craft-lab:canvas-layout:v1:${slug}`;
}

export function resolveViewLiveUrl(manifest: StudyManifest, viewId: string) {
  const viewDef = manifest.views.find((view) => view.id === viewId);
  return viewDef?.liveUrl || (viewId === 'live' ? manifest.liveUrl : undefined);
}

function defaultView(manifest: StudyManifest) {
  return manifest.views[0]?.id ?? (manifest.liveUrl ? 'live' : 'main');
}

function defaultSize(manifest: StudyManifest, viewId: string) {
  return {
    width: clampArtboardWidth(manifest.defaultWidth ?? 1100),
    height: 820,
    heightAuto: !resolveViewLiveUrl(manifest, viewId),
  };
}

export function createDefaultLayout(manifest: StudyManifest): StudyCanvasLayout {
  const viewId = defaultView(manifest);
  return { version: 1, artboards: [{ id: 'ab_default', viewId, x: 0, y: 0, ...defaultSize(manifest, viewId) }] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCoordinate(value: unknown): value is number {
  return isFiniteNumber(value) && Math.abs(value) < Number.MAX_SAFE_INTEGER;
}

export function loadStudyCanvasLayout(manifest: StudyManifest): StudyCanvasLayout {
  const fallback = createDefaultLayout(manifest);
  try {
    const raw = globalThis.localStorage.getItem(getCanvasStorageKey(manifest.slug));
    const saved: unknown = raw && JSON.parse(raw);
    if (!isRecord(saved) || saved.version !== 1 || !Array.isArray(saved.artboards)) return fallback;

    const seen = new Set<string>();
    const artboards: ArtboardNode[] = [];
    for (const item of saved.artboards as unknown[]) {
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim() || seen.has(item.id) ||
          typeof item.viewId !== 'string' || !isCoordinate(item.x) || !isCoordinate(item.y) ||
          !isFiniteNumber(item.width) || !isFiniteNumber(item.height)) continue;

      const viewId = manifest.views.some((view) => view.id === item.viewId) ? item.viewId : defaultView(manifest);
      const live = Boolean(resolveViewLiveUrl(manifest, viewId));
      artboards.push({
        id: item.id,
        viewId,
        x: item.x,
        y: item.y,
        width: clampArtboardWidth(item.width),
        height: clampArtboardHeight(item.height),
        ...(typeof item.title === 'string' ? { title: item.title } : {}),
        heightAuto: !live && (typeof item.heightAuto === 'boolean' ? item.heightAuto : true),
        ...(live && item.fullPageHeight === true ? { fullPageHeight: true } : {}),
      });
      seen.add(item.id);
    }

    if (artboards.length === 0) return fallback;
    const camera = saved.camera;
    return isRecord(camera) && isCoordinate(camera.x) && isCoordinate(camera.y) && isFiniteNumber(camera.zoom)
      ? { version: 1, artboards, camera: { x: camera.x, y: camera.y, zoom: clampZoom(camera.zoom) } }
      : { version: 1, artboards };
  } catch {
    return fallback;
  }
}

export function saveStudyCanvasLayout(slug: string, layout: StudyCanvasLayout) {
  try {
    globalThis.localStorage.setItem(getCanvasStorageKey(slug), JSON.stringify(layout));
  } catch {
    return;
  }
}

export function createNextArtboard(
  existing: readonly ArtboardNode[],
  manifest: StudyManifest,
  options?: { base?: ArtboardNode; duplicate?: boolean },
): ArtboardNode {
  const rightmost = existing.reduce<ArtboardNode | undefined>((right, node) =>
    !right || node.x + node.width > right.x + right.width ? node : right, undefined);
  const base = options?.base ?? rightmost;
  const duplicate = options?.duplicate ? base : undefined;
  const anchor = rightmost ?? base;
  const usedViews = new Set(existing.map((node) => node.viewId));
  const viewId = duplicate?.viewId ?? manifest.views.find((view) => !usedViews.has(view.id))?.id ??
    base?.viewId ?? defaultView(manifest);
  const prefix = `ab_${Date.now().toString(36)}`;
  const usedIds = new Set(existing.map((node) => node.id));
  let suffix = 0;
  while (usedIds.has(`${prefix}_${suffix}`)) suffix += 1;
  return {
    ...(duplicate ?? defaultSize(manifest, viewId)),
    id: `${prefix}_${suffix}`,
    viewId,
    x: anchor ? anchor.x + anchor.width + 72 : 0,
    y: anchor?.y ?? 0,
  };
}

export function computeArtboardsBounds(
  artboards: readonly ArtboardNode[],
  measuredHeights?: Readonly<Record<string, number>>,
): WorldBounds {
  if (!artboards.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of artboards) {
    const height = measuredHeights?.[node.id] ?? node.height;
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + ARTBOARD_HEADER_HEIGHT + height);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function computeFitCamera(bounds: WorldBounds, viewportW: number, viewportH: number, padding = 56): CanvasCamera {
  const availableWidth = Math.max(1, viewportW - 2 * Math.min(padding, viewportW / 4));
  const availableHeight = Math.max(1, viewportH - 2 * Math.min(padding, viewportH / 4));
  const zoom = Math.min(1, availableWidth / Math.max(1, bounds.width), availableHeight / Math.max(1, bounds.height));
  return centerCameraOnWorldPoint({ x: 0, y: 0, zoom },
    bounds.minX + bounds.width / 2, bounds.minY + bounds.height / 2, viewportW, viewportH);
}

export function zoomAtPoint(camera: CanvasCamera, nextZoom: number, vpX: number, vpY: number): CanvasCamera {
  const zoom = clampZoom(nextZoom);
  const ratio = zoom / camera.zoom;
  return { x: vpX - (vpX - camera.x) * ratio, y: vpY - (vpY - camera.y) * ratio, zoom };
}

export function centerCameraOnWorldPoint(
  camera: CanvasCamera, worldX: number, worldY: number, viewportW: number, viewportH: number,
): CanvasCamera {
  return { x: viewportW / 2 - worldX * camera.zoom, y: viewportH / 2 - worldY * camera.zoom, zoom: camera.zoom };
}
