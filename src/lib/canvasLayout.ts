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

export type NoteTone = 'neutral' | 'accent' | 'warm' | 'mint';
export type GroupTone = 'neutral' | 'accent' | 'success' | 'warning';
export type GroupVerdict = '' | 'compare' | 'recommended' | 'pending';
export type ImageBlendMode = 'normal' | 'difference';

interface CanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasNoteNode extends Omit<CanvasRect, 'height'> {
  id: string;
  title: string;
  body: string;
  tone?: NoteTone;
  color?: string;
  height?: number;
}

export interface CanvasGroupNode extends CanvasRect {
  id: string;
  title: string;
  badge?: string;
  tone?: GroupTone;
}

export interface CanvasImageNode extends Omit<CanvasRect, 'height'> {
  id: string;
  url: string;
  filename: string;
  title?: string;
  opacity?: number;
  blendMode?: ImageBlendMode;
}

export interface CanvasGuide {
  id: string;
  axis: 'x' | 'y';
  position: number;
}

export interface CanvasPageDocument {
  id: string;
  name: string;
  artboards: ArtboardNode[];
  notes: CanvasNoteNode[];
  groups: CanvasGroupNode[];
  images: CanvasImageNode[];
  guides?: CanvasGuide[];
}

export interface CanvasDocument {
  version: 2;
  activePageId: string;
  pages: CanvasPageDocument[];
}

export type CanvasCameraMap = Record<string, CanvasCamera>;

export interface CanvasPage extends CanvasPageDocument {
  guides: CanvasGuide[];
  camera?: CanvasCamera;
}

export interface StudyCanvasLayout extends CanvasDocument {
  version: 2;
  activePageId: string;
  pages: CanvasPage[];
}

export function reorderCanvasPages(pages: readonly CanvasPage[], fromIndex: number, toIndex: number): CanvasPage[] {
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) || fromIndex === toIndex ||
      fromIndex < 0 || fromIndex >= pages.length || toIndex < 0 || toIndex >= pages.length) return pages as CanvasPage[];
  const reordered = [...pages];
  const [page] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, page);
  return reordered;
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
export const ARTBOARD_HEADER_HEIGHT = 32;
export const MIN_NOTE_WIDTH = 180;
export const MAX_NOTE_WIDTH = 640;
export const MIN_NOTE_HEIGHT = 88;
export const MAX_NOTE_HEIGHT = 720;
export const DEFAULT_NOTE_WIDTH = 280;
export const DEFAULT_NOTE_HEIGHT = 104;
export const MIN_IMAGE_WIDTH = 200;
export const MAX_IMAGE_WIDTH = 2400;
export const IMAGE_HEADER_HEIGHT = 30;
export const DEFAULT_IMAGE_HEIGHT = 640;
export const MIN_GROUP_WIDTH = 320;
export const MAX_GROUP_WIDTH = 4800;
export const MIN_GROUP_HEIGHT = 240;
export const MAX_GROUP_HEIGHT = 4800;
export const GROUP_HEADER_HEIGHT = 30;
export const GROUP_BADGE_MAX_LENGTH = 24;
export const NOTE_TONES: readonly NoteTone[] = ['neutral', 'accent', 'warm', 'mint'];
export const noteToneColors: Record<NoteTone, string> = {
  neutral: 'var(--cl-text-muted)', accent: 'var(--cl-accent)', warm: 'var(--cl-warning)', mint: 'var(--cl-success)',
};
export const GROUP_TONES: readonly GroupTone[] = ['neutral', 'accent', 'success', 'warning'];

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

export function clampNoteWidth(width: number) {
  return Math.round(Math.min(MAX_NOTE_WIDTH, Math.max(MIN_NOTE_WIDTH, width)));
}

export function clampNoteHeight(height: number) {
  return Math.round(Math.min(MAX_NOTE_HEIGHT, Math.max(MIN_NOTE_HEIGHT, height)));
}

export function parseNoteHex(value: unknown) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : undefined;
}

export function resolveNoteColor(tone?: NoteTone, color?: string) {
  return parseNoteHex(color) ?? noteToneColors[tone ?? 'neutral'];
}

export function noteSurface(color: string) {
  return color === noteToneColors.neutral ? 'var(--cl-surface-solid)' : `color-mix(in srgb, ${color} 9%, var(--cl-surface-solid))`;
}

export function isCalloutCardSize(key: 'cardWidth' | 'cardHeight', value: unknown): value is number {
  const [min, max] = key === 'cardWidth' ? [MIN_NOTE_WIDTH, MAX_NOTE_WIDTH] : [MIN_NOTE_HEIGHT, MAX_NOTE_HEIGHT];
  return isFiniteNumber(value) && value >= min && value <= max;
}

export function clampImageWidth(width: number) {
  return Math.round(Math.min(MAX_IMAGE_WIDTH, Math.max(MIN_IMAGE_WIDTH, width)));
}

export function clampImageOpacity(opacity: number) {
  return Math.round(Math.min(1, Math.max(0.1, opacity)) * 100) / 100;
}

export function clampGroupWidth(width: number) {
  return Math.round(Math.min(MAX_GROUP_WIDTH, Math.max(MIN_GROUP_WIDTH, width)));
}

export function clampGroupHeight(height: number) {
  return Math.round(Math.min(MAX_GROUP_HEIGHT, Math.max(MIN_GROUP_HEIGHT, height)));
}

export function getCanvasStorageKey(slug: string) {
  return `craft-lab:canvas-layout:v1:${slug}`;
}

export function getCanvasStorageKeyV2(slug: string) {
  return `craft-lab:canvas-layout:v2:${slug}`;
}

export function getCanvasCameraStorageKey(slug: string) {
  return `craft-lab:canvas-camera:v1:${slug}`;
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

export function createDefaultLayout(manifest: StudyManifest) {
  const viewId = defaultView(manifest);
  return { version: 1 as const, artboards: [{ id: 'ab_default', viewId, x: 0, y: 0, ...defaultSize(manifest, viewId) }] };
}

export function createDefaultPage(manifest: StudyManifest, name = 'Page 1', id = 'page_default'): CanvasPage {
  return { id, name, artboards: createDefaultLayout(manifest).artboards, notes: [], groups: [], images: [], guides: [] };
}

function nextId(prefix: string, existing: readonly { id: string }[]) {
  const base = `${prefix}_${Date.now().toString(36)}`;
  const ids = new Set(existing.map((node) => node.id));
  let suffix = 0;
  while (ids.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}

export function createCanvasGuide(guides: readonly CanvasGuide[], axis: CanvasGuide['axis'], position: number): CanvasGuide {
  return { id: nextId('guide', guides), axis, position };
}

export function createNextPage(
  existingPages: readonly CanvasPage[],
  options?: { duplicate?: CanvasPage; defaultNamePrefix?: string },
): CanvasPage {
  const id = nextId('page', existingPages);
  const prefix = options?.defaultNamePrefix ?? 'Page';
  const names = new Set(existingPages.map((page) => page.name));
  let index = existingPages.length + 1;
  while (names.has(`${prefix} ${index}`)) index += 1;
  const name = `${prefix} ${index}`;
  const source = options?.duplicate;
  if (!source) return { id, name, artboards: [], notes: [], groups: [], images: [], guides: [] };
  return { id, name, artboards: source.artboards.map((node) => ({ ...node })),
    notes: source.notes.map((node) => ({ ...node })), groups: source.groups.map((node) => ({ ...node })),
    images: source.images.map((node) => ({ ...node })),
    guides: source.guides.map((guide) => ({ ...guide })),
    ...(source.camera && { camera: { ...source.camera } }) };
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

function isId(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim());
}

function readGuides(value: unknown): CanvasGuide[] {
  const guides = new Map<string, CanvasGuide>();
  if (Array.isArray(value)) {
    for (const guide of value) {
      if (isRecord(guide) && isId(guide.id) && (guide.axis === 'x' || guide.axis === 'y') &&
          isFiniteNumber(guide.position) && !guides.has(guide.id)) {
        guides.set(guide.id, { id: guide.id, axis: guide.axis, position: guide.position });
      }
    }
  }
  return [...guides.values()];
}

function isPositioned(value: unknown): value is Record<string, unknown> & { id: string; x: number; y: number } {
  return isRecord(value) && isId(value.id) && isCoordinate(value.x) && isCoordinate(value.y);
}

function isArtboard(value: unknown): value is ArtboardNode {
  return isPositioned(value) && isId(value.viewId) && isFiniteNumber(value.width) && isFiniteNumber(value.height) &&
    (value.title === undefined || typeof value.title === 'string') &&
    (value.heightAuto === undefined || typeof value.heightAuto === 'boolean') &&
    (value.fullPageHeight === undefined || typeof value.fullPageHeight === 'boolean');
}

function isNote(value: unknown): value is CanvasNoteNode {
  return isPositioned(value) && typeof value.title === 'string' && typeof value.body === 'string' &&
    isFiniteNumber(value.width) && (value.tone === undefined || NOTE_TONES.some((tone) => tone === value.tone));
}

function isGroup(value: unknown): value is CanvasGroupNode {
  return isPositioned(value) && typeof value.title === 'string' && isFiniteNumber(value.width) && isFiniteNumber(value.height) &&
    (value.badge === undefined || (typeof value.badge === 'string' && value.badge.length <= GROUP_BADGE_MAX_LENGTH)) &&
    (value.tone === undefined || GROUP_TONES.some((tone) => tone === value.tone));
}

function isImage(value: unknown): value is CanvasImageNode {
  return isPositioned(value) && isId(value.url) && isId(value.filename) && isFiniteNumber(value.width) &&
    (value.title === undefined || typeof value.title === 'string') &&
    (value.opacity === undefined || isFiniteNumber(value.opacity)) &&
    (value.blendMode === undefined || value.blendMode === 'normal' || value.blendMode === 'difference');
}

function isCamera(value: unknown): value is CanvasCamera {
  return isRecord(value) && isCoordinate(value.x) && isCoordinate(value.y) &&
    isFiniteNumber(value.zoom) && value.zoom > 0 && value.zoom <= MAX_ZOOM;
}

function uniqueIds(nodes: readonly { id: string }[]) {
  return new Set(nodes.map((node) => node.id)).size === nodes.length;
}

function normalizeArtboard(node: ArtboardNode, manifest: StudyManifest): ArtboardNode {
  const viewId = manifest.views.some((view) => view.id === node.viewId) ? node.viewId : defaultView(manifest);
  const { id, x, y, title, heightAuto, fullPageHeight } = node;
  const normalized = { id, x, y, ...(title !== undefined && { title }), ...(heightAuto !== undefined && { heightAuto }),
    ...(fullPageHeight !== undefined && { fullPageHeight }), viewId,
    width: clampArtboardWidth(node.width), height: clampArtboardHeight(node.height) };
  if (viewId === node.viewId) return normalized;
  return { ...normalized, heightAuto: !resolveViewLiveUrl(manifest, viewId), fullPageHeight: false };
}

function readPage(value: unknown, manifest: StudyManifest, legacyCoordinates: boolean, legacy = false): CanvasPage | undefined {
  if (!isRecord(value) || !isId(value.id) || !isId(value.name) ||
      !Array.isArray(value.artboards) || !value.artboards.every(isArtboard) || !uniqueIds(value.artboards) ||
      !Array.isArray(value.notes) || !value.notes.every(isNote) || !uniqueIds(value.notes) ||
      !Array.isArray(value.groups) || !value.groups.every(isGroup) || !uniqueIds(value.groups) ||
      ((!legacy || value.images !== undefined) && (!Array.isArray(value.images) || !value.images.every(isImage) || !uniqueIds(value.images))) ||
      (legacy && value.camera !== undefined && !isCamera(value.camera))) return;
  return {
    id: value.id, name: value.name, ...(legacy && isCamera(value.camera) && { camera: value.camera }),
    guides: readGuides(value.guides),
    artboards: value.artboards.map((node) => normalizeArtboard({ ...node, y: node.y + (legacyCoordinates ? 36 : 0) }, manifest)),
    notes: value.notes.map(({ id, x, y, title, body, tone, width, height, color }) => {
      const hex = parseNoteHex(color);
      return { id, x, y, title, body, ...(tone !== undefined && { tone }), width: clampNoteWidth(width),
        ...(isFiniteNumber(height) && { height: clampNoteHeight(height) }), ...(hex && { color: hex }) };
    }),
    groups: value.groups.map(({ id, x, y, title, badge, tone, width, height }) => ({ id, x, y, title,
      ...(badge !== undefined && { badge }), ...(tone !== undefined && { tone }),
      width: clampGroupWidth(width), height: clampGroupHeight(height) })),
    images: (value.images ?? []).map(({ id, x, y, title, filename, url, width, opacity, blendMode }) => ({ id, x,
      y: y + (legacyCoordinates ? 32 : 0), ...(title !== undefined && { title }), filename, url, width: clampImageWidth(width),
      opacity: clampImageOpacity(opacity ?? 1), blendMode: blendMode ?? 'normal' })),
  };
}

function readLayout(raw: unknown, manifest: StudyManifest, legacy = false): StudyCanvasLayout | null {
  if (!isRecord(raw) || raw.version !== 2 || !Array.isArray(raw.pages) || !isId(raw.activePageId)) return null;
  const pages: CanvasPage[] = [];
  for (const item of raw.pages) {
    const parsed = readPage(item, manifest, legacy && raw.coordinateSpace !== 'content', legacy);
    if (!parsed) return null;
    pages.push(parsed);
  }
  return uniqueIds(pages) && pages.some((page) => page.id === raw.activePageId)
    ? { version: 2, activePageId: raw.activePageId, pages } : null;
}

export function parseCanvasDocument(raw: unknown, manifest: StudyManifest): CanvasDocument | null {
  return readLayout(raw, manifest);
}

export function toCanvasDocument(layout: StudyCanvasLayout): CanvasDocument {
  return { version: 2, activePageId: layout.activePageId, pages: layout.pages.map(({ id, name, artboards, images, notes, groups, guides }) =>
    ({ id, name, artboards, images, notes, groups, ...(guides.length && { guides }) })) };
}

export function mergeCanvasDocumentWithCameras(doc: CanvasDocument, cameras: CanvasCameraMap): StudyCanvasLayout {
  return { ...doc, pages: doc.pages.map((page) => ({ ...page, guides: page.guides ?? [],
    ...(Object.hasOwn(cameras, page.id) && isCamera(cameras[page.id]) && { camera: cameras[page.id] }) })) };
}

export function loadLocalCameras(slug: string): CanvasCameraMap {
  try {
    const raw: unknown = JSON.parse(globalThis.localStorage.getItem(getCanvasCameraStorageKey(slug)) ?? 'null');
    if (isRecord(raw)) return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, CanvasCamera] => isCamera(entry[1])));
  } catch {
    return {};
  }
  return {};
}

export function saveLocalCameras(slug: string, layout: StudyCanvasLayout) {
  try {
    const cameras = Object.fromEntries(layout.pages.flatMap(({ id, camera }) =>
      isCamera(camera) ? [[id, camera]] : []));
    globalThis.localStorage.setItem(getCanvasCameraStorageKey(slug), JSON.stringify(cameras));
  } catch {
    return;
  }
}

export function loadLocalActivePage(slug: string): string | null {
  try {
    return globalThis.localStorage.getItem(`craft-lab:canvas-active-page:v1:${slug}`);
  } catch {
    return null;
  }
}

export function saveLocalActivePage(slug: string, pageId: string) {
  try {
    globalThis.localStorage.setItem(`craft-lab:canvas-active-page:v1:${slug}`, pageId);
  } catch {
    return;
  }
}

export function loadLegacyLocalCanvas(manifest: StudyManifest): StudyCanvasLayout | null {
  const page = createDefaultPage(manifest);
  try {
    const rawV2 = globalThis.localStorage.getItem(getCanvasStorageKeyV2(manifest.slug));
    if (rawV2 !== null) {
      return readLayout(JSON.parse(rawV2), manifest, true);
    }

    const rawV1 = globalThis.localStorage.getItem(getCanvasStorageKey(manifest.slug));
    const legacy: unknown = rawV1 && JSON.parse(rawV1);
    if (!isRecord(legacy) || legacy.version !== 1 || !Array.isArray(legacy.artboards)) return null;
    const seen = new Set<string>();
    const artboards = legacy.artboards.filter(isArtboard).flatMap((node) => {
      if (seen.has(node.id)) return [];
      seen.add(node.id);
      const normalized = normalizeArtboard({ ...node, y: node.y + 36 }, manifest);
      return [normalized.heightAuto === undefined ? { ...normalized, heightAuto: !resolveViewLiveUrl(manifest, normalized.viewId) } : normalized];
    });
    if (!artboards.length) return null;
    const camera = isCamera(legacy.camera) ? legacy.camera : undefined;
    return { version: 2, activePageId: page.id, pages: [{ ...page, artboards, ...(camera && { camera }) }] };
  } catch {
    return null;
  }
}

export function loadStudyCanvasLayout(manifest: StudyManifest): StudyCanvasLayout {
  const page = createDefaultPage(manifest);
  return loadLegacyLocalCanvas(manifest) ?? { version: 2, activePageId: page.id, pages: [page] };
}

export function saveStudyCanvasLayout(slug: string, layout: StudyCanvasLayout) {
  try {
    globalThis.localStorage.setItem(getCanvasStorageKeyV2(slug), JSON.stringify({ ...layout, coordinateSpace: 'content' }));
  } catch {
    return;
  }
}

export function createNextArtboard(
  existing: readonly ArtboardNode[],
  manifest: StudyManifest,
  options?: { base?: ArtboardNode; duplicate?: boolean; viewId?: string },
): ArtboardNode {
  const rightmost = existing.reduce<ArtboardNode | undefined>((right, node) =>
    !right || node.x + node.width > right.x + right.width ? node : right, undefined);
  const base = options?.base ?? rightmost;
  const duplicate = options?.duplicate ? base : undefined;
  const anchor = rightmost ?? base;
  const usedViews = new Set(existing.map((node) => node.viewId));
  const viewId = duplicate?.viewId ?? options?.viewId ?? manifest.views.find((view) => !usedViews.has(view.id))?.id ??
    base?.viewId ?? defaultView(manifest);
  return {
    ...(duplicate ?? defaultSize(manifest, viewId)),
    id: nextId('ab', existing),
    viewId,
    x: anchor ? anchor.x + anchor.width + 72 : 0,
    y: anchor?.y ?? 0,
  };
}

type Heights = Readonly<Record<string, number>>;

function artboardRect(node: ArtboardNode, heights?: Heights): CanvasRect {
  return { ...node, height: heights?.[node.id] ?? node.height };
}

function noteRect(node: CanvasNoteNode, heights?: Heights): CanvasRect {
  return { ...node, height: node.height ?? heights?.[node.id] ?? DEFAULT_NOTE_HEIGHT };
}

export function imageRect(node: CanvasImageNode, heights?: Heights): CanvasRect {
  return { ...node, height: heights?.[node.id] ?? DEFAULT_IMAGE_HEIGHT };
}

function computeBounds(rects: readonly CanvasRect[]): WorldBounds {
  if (!rects.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of rects) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function computeArtboardsBounds(artboards: readonly ArtboardNode[], measuredHeights?: Heights): WorldBounds {
  return computeBounds(artboards.map((node) => artboardRect(node, measuredHeights)));
}

export function createNextNote(
  existingNotes: readonly CanvasNoteNode[], artboards: readonly ArtboardNode[], activeArtboard?: ArtboardNode,
  options?: { defaultTitle?: string },
): CanvasNoteNode {
  const anchor = activeArtboard ?? artboards[0];
  const right = [...artboards, ...existingNotes].reduce((edge, node) => Math.max(edge, node.x + node.width), -Infinity);
  return { id: nextId('note', existingNotes), title: options?.defaultTitle ?? 'Note', body: '',
    x: Number.isFinite(right) ? right + 48 : 0, y: anchor?.y ?? 0, width: DEFAULT_NOTE_WIDTH };
}

export function alignImageToArtboard(artboard: ArtboardNode) {
  return { x: artboard.x, y: artboard.y, width: artboard.width };
}

export function createNextImage(
  existingImages: readonly CanvasImageNode[], artboards: readonly ArtboardNode[], activeArtboard: ArtboardNode | undefined,
  shot: { url: string; filename: string }, options?: { overlay?: boolean; duplicate?: CanvasImageNode },
): CanvasImageNode {
  const id = nextId('image', existingImages);
  const source = options?.duplicate;
  if (source) return { ...source, id, x: source.x + 36, y: source.y + 36 };
  const anchor = activeArtboard ?? artboards[0];
  if (anchor && options?.overlay) return { ...shot, id, ...alignImageToArtboard(anchor), opacity: 0.45, blendMode: 'normal' };
  const width = clampImageWidth(anchor?.width ?? 1100);
  let x = anchor ? anchor.x - width - 48 : 0;
  const y = anchor?.y ?? 0;
  while (existingImages.some((node) => node.x === x && node.y === y)) x -= 36;
  return { ...shot, id, x, y, width, opacity: 1, blendMode: 'normal' };
}

function paddedGroupRect(bounds: WorldBounds, padding: number): CanvasRect {
  return { x: bounds.minX - padding, y: bounds.minY - padding,
    width: clampGroupWidth(bounds.width + padding * 2), height: clampGroupHeight(bounds.height + padding * 2) };
}

export function createNextGroup(
  existingGroups: readonly CanvasGroupNode[], artboards: readonly ArtboardNode[], activeArtboard?: ArtboardNode,
  measuredHeights?: Heights, options?: { defaultTitle?: string; image?: CanvasImageNode; measuredImageHeights?: Heights },
): CanvasGroupNode {
  const anchor = activeArtboard ?? artboards[0];
  const nearby = anchor ? artboards.filter((node) => node.id !== anchor.id).sort((left, right) => {
    const distance = (node: ArtboardNode) => Math.hypot(node.x + node.width / 2 - anchor.x - anchor.width / 2,
      node.y + node.height / 2 - anchor.y - anchor.height / 2);
    return distance(left) - distance(right);
  }) : [];
  const boards = anchor ? [anchor] : [];
  let bounds = computeArtboardsBounds(boards, measuredHeights);
  for (const node of nearby) {
    const candidate = computeArtboardsBounds([...boards, node], measuredHeights);
    if (candidate.width + 80 > MAX_GROUP_WIDTH || candidate.height + 80 > MAX_GROUP_HEIGHT) continue;
    boards.push(node);
    bounds = candidate;
    if (boards.length === 3) break;
  }
  const imageBounds = options?.image && computeBounds([...boards.map((node) => artboardRect(node, measuredHeights)),
    imageRect(options.image, options.measuredImageHeights)]);
  if (imageBounds && imageBounds.width + 80 <= MAX_GROUP_WIDTH && imageBounds.height + 80 <= MAX_GROUP_HEIGHT) {
    bounds = imageBounds;
  } else if (anchor && boards.length === 1) bounds.width = anchor.width * 2 + 72;
  return { id: nextId('group', existingGroups), title: options?.defaultTitle ?? 'Comparison group',
    ...paddedGroupRect(bounds, 40) };
}

export function isRectInsideGroup(rect: CanvasRect, group: CanvasGroupNode): boolean {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return centerX >= group.x && centerX <= group.x + group.width && centerY >= group.y && centerY <= group.y + group.height;
}

export function computeGroupFitRect(
  group: CanvasGroupNode, artboards: readonly ArtboardNode[], notes: readonly CanvasNoteNode[],
  measuredArtboardHeights?: Heights, measuredNoteHeights?: Heights,
  images: readonly CanvasImageNode[] = [], measuredImageHeights?: Heights,
): CanvasRect | undefined {
  const members = [...artboards.map((node) => artboardRect(node, measuredArtboardHeights)),
    ...notes.map((node) => noteRect(node, measuredNoteHeights)),
    ...images.map((node) => imageRect(node, measuredImageHeights))].filter((rect) => isRectInsideGroup(rect, group));
  return members.length ? paddedGroupRect(computeBounds(members), 36) : undefined;
}

export function computePageBounds(
  artboards: readonly ArtboardNode[], notes: readonly CanvasNoteNode[], groups: readonly CanvasGroupNode[],
  measuredArtboardHeights?: Heights, measuredNoteHeights?: Heights,
  images: readonly CanvasImageNode[] = [], measuredImageHeights?: Heights,
): WorldBounds {
  return computeBounds([...artboards.map((node) => artboardRect(node, measuredArtboardHeights)),
    ...notes.map((node) => noteRect(node, measuredNoteHeights)), ...images.map((node) => imageRect(node, measuredImageHeights)), ...groups]);
}

type FitPadding = { top: number; right: number; bottom: number; left: number };

export function computeFitCamera(bounds: WorldBounds, viewportW: number, viewportH: number,
  padding: number | FitPadding = { top: 88, right: 56, bottom: 56, left: 56 }): CanvasCamera {
  const sides = typeof padding === 'number' ? { top: padding, right: padding, bottom: padding, left: padding } : padding;
  const left = Math.min(sides.left, viewportW / 4);
  const right = Math.min(sides.right, viewportW / 4);
  const top = Math.min(sides.top, viewportH / 2);
  const bottom = Math.min(sides.bottom, viewportH / 4);
  const availableWidth = Math.max(1, viewportW - left - right);
  const availableHeight = Math.max(1, viewportH - top - bottom);
  const zoom = Math.min(1, availableWidth / Math.max(1, bounds.width), availableHeight / Math.max(1, bounds.height));
  return { x: left + (availableWidth - bounds.width * zoom) / 2 - bounds.minX * zoom,
    y: top + (availableHeight - bounds.height * zoom) / 2 - bounds.minY * zoom, zoom };
}

export function resizeHandleStyle(kind: 'width' | 'height' | 'both', zoom: number) {
  const edge = Math.max(8, Math.round(10 / zoom));
  const corner = Math.max(12, Math.round(14 / zoom));
  if (kind === 'width') return { width: edge, right: -edge / 2 };
  if (kind === 'height') return { height: edge, bottom: -edge / 2 };
  return { width: corner, height: corner, right: -corner / 2, bottom: -corner / 2 };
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
