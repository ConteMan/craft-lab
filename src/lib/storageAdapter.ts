import type { AnnotationItem, CalloutItem, StudyManifest, VerifyDocument } from '../types';
import { createEmptyVerifyDocument, parseVerifyDocument } from './verify';
import { isCalloutCardSize, type CanvasDocument } from './canvasLayout';
import { importCanvasImage, type ShotFile } from './canvasImageFiles';
import { moveAnnotationAnchor, type CanvasAnnotationAnchor } from './annotations';

export type AnnotationPayload = Omit<AnnotationItem, 'id' | 'status' | 'resolution' | 'createdAt' | 'updatedAt'>;
type AnnotationResponse = { annotation: AnnotationItem; annotations: AnnotationItem[] };
type AnnotationPatch = Partial<Pick<AnnotationItem, 'note' | 'tag' | 'status' | 'resolution'>> & {
  anchor?: CanvasAnnotationAnchor;
  expectedUpdatedAt?: string;
};
type CalloutCoordinates = { cardX?: number | null; cardY?: number | null };
export type CalloutPatch = Partial<Omit<CalloutItem, 'id' | 'cardX' | 'cardY' | 'cardHeight'>> & CalloutCoordinates & { cardHeight?: number | null };
export type CalloutPayload = Omit<CalloutItem, 'id' | 'cardX' | 'cardY'> & CalloutCoordinates & { id?: string };
type CalloutResponse = { callout: CalloutItem; callouts: CalloutItem[] };

export interface StudyStorageAdapter {
  loadCanvas(slug: string, initialCanvas?: unknown): Promise<unknown>;
  saveCanvas(slug: string, doc: CanvasDocument): Promise<boolean>;
  loadVerify(slug: string, initial?: VerifyDocument): Promise<VerifyDocument>;
  saveVerify(slug: string, doc: VerifyDocument): Promise<boolean>;
  loadAnnotations(slug: string, initial?: AnnotationItem[]): Promise<AnnotationItem[]>;
  createAnnotation(slug: string, payload: AnnotationPayload): Promise<AnnotationResponse | null>;
  updateAnnotation(slug: string, id: string, patch: AnnotationPatch): Promise<AnnotationResponse | null>;
  deleteAnnotation(slug: string, id: string): Promise<AnnotationItem[] | null>;
  loadCallouts(slug: string, initial?: CalloutItem[]): Promise<CalloutItem[]>;
  createCallout(slug: string, payload: CalloutPayload): Promise<CalloutResponse | null>;
  updateCallout(slug: string, id: string, patch: CalloutPatch): Promise<CalloutItem[] | null>;
  deleteCallout(slug: string, id: string): Promise<CalloutItem[] | null>;
  replaceCallouts(slug: string, callouts: CalloutItem[]): Promise<CalloutItem[] | null>;
  loadShots(slug: string, initial?: ShotFile[]): Promise<ShotFile[]>;
  uploadShot(slug: string, payload: File, options?: { verify: boolean }): Promise<{ shot: ShotFile; shots?: ShotFile[]; width: number; height: number } | null>;
  patchManifest(slug: string, patch: Partial<StudyManifest>): Promise<StudyManifest | null>;
}

function studyPath(slug: string, resource: string, id?: string) {
  return `/api/studies/${encodeURIComponent(slug)}/${resource}${id === undefined ? '' : `/${encodeURIComponent(id)}`}`;
}

async function request<Result>(url: string, method = 'GET', body?: unknown): Promise<Result | null> {
  try {
    const response = await fetch(url, {
      method,
      ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!response.ok || !response.headers.get('Content-Type')?.includes('application/json')) return null;
    return await response.json() as Result;
  } catch {
    return null;
  }
}

function draftKey(slug: string) {
  return `craft-lab:canvas-draft:v2:${slug}`;
}

export function loadLocalCanvasDraft(slug: string): unknown {
  try {
    return JSON.parse(globalThis.localStorage.getItem(draftKey(slug)) ?? 'null');
  } catch {
    return null;
  }
}

export function saveLocalCanvasDraft(slug: string, doc: CanvasDocument) {
  try {
    globalThis.localStorage.setItem(draftKey(slug), JSON.stringify(doc));
  } catch {
    return;
  }
}

export function clearLocalCanvasDraft(slug: string, doc: unknown) {
  try {
    if (globalThis.localStorage.getItem(draftKey(slug)) === JSON.stringify(doc)) {
      globalThis.localStorage.removeItem(draftKey(slug));
    }
  } catch {
    return;
  }
}

const localCallouts = new Map<string, CalloutItem[]>();
const sessionVerify = new Map<string, VerifyDocument>();
const sessionVerifyShots = new Map<string, ShotFile[]>();
const sessionAnnotations = new Map<string, AnnotationItem[]>();
const localCalloutKey = (slug: string) => `craft-lab:callouts:v1:${slug}`;

function storeLocalCallouts(slug: string, items: CalloutItem[]) {
  localCallouts.set(slug, items);
  try {
    globalThis.localStorage.setItem(localCalloutKey(slug), JSON.stringify(items));
  } catch {
    return items;
  }
  return items;
}

function applyCalloutPatch(item: CalloutItem, patch: CalloutPatch): CalloutItem {
  const { cardX, cardY, cardHeight, ...fields } = patch;
  const next = { ...item, ...fields };
  if (cardX === null) delete next.cardX;
  else if (cardX !== undefined) next.cardX = cardX;
  if (cardY === null) delete next.cardY;
  else if (cardY !== undefined) next.cardY = cardY;
  if (cardHeight === null) delete next.cardHeight;
  else if (cardHeight !== undefined) next.cardHeight = cardHeight;
  return next;
}

function validCalloutSize(fields: Pick<CalloutPatch, 'cardWidth' | 'cardHeight'>) {
  return (fields.cardWidth === undefined || isCalloutCardSize('cardWidth', fields.cardWidth)) &&
    (fields.cardHeight == null || isCalloutCardSize('cardHeight', fields.cardHeight));
}

export const defaultStudyStorage: StudyStorageAdapter = {
  async loadCanvas(slug, initialCanvas) {
    const result = await request<{ canvas: unknown }>(studyPath(slug, 'canvas'));
    if (result && Object.hasOwn(result, 'canvas')) return result.canvas;
    return initialCanvas;
  },
  async saveCanvas(slug, doc) {
    const response = await request<{ canvas: unknown }>(studyPath(slug, 'canvas'), 'PUT', doc);
    return Boolean(response?.canvas);
  },
  async loadVerify(slug, initial = createEmptyVerifyDocument()) {
    if (import.meta.env.PROD) return sessionVerify.get(slug) ?? initial;
    return parseVerifyDocument(await request(studyPath(slug, 'verify')));
  },
  async saveVerify(slug, doc) {
    if (import.meta.env.PROD) {
      sessionVerify.set(slug, doc);
      return true;
    }
    return Boolean(await request(studyPath(slug, 'verify'), 'PUT', doc));
  },
  async loadAnnotations(slug, initial = []) {
    if (import.meta.env.PROD) {
      const items = sessionAnnotations.get(slug) ?? initial;
      sessionAnnotations.set(slug, items);
      return items;
    }
    const result = await request<{ annotations: AnnotationItem[] }>(studyPath(slug, 'annotations'));
    return Array.isArray(result?.annotations) ? result.annotations : initial;
  },
  createAnnotation(slug, payload) {
    return request<AnnotationResponse>(studyPath(slug, 'annotations'), 'POST', payload);
  },
  async updateAnnotation(slug, id, patch) {
    if (import.meta.env.PROD && patch.anchor) {
      const items = sessionAnnotations.get(slug);
      const current = items?.find((item) => item.id === id);
      if (!items || !current || (patch.expectedUpdatedAt !== undefined && patch.expectedUpdatedAt !== (current.updatedAt ?? current.createdAt))) return null;
      const anchor = moveAnnotationAnchor(current.anchor, patch.anchor);
      if (!anchor) return null;
      const annotation = { ...current, anchor, ...(anchor.kind === 'node' && { xPct: anchor.xPct, yPct: anchor.yPct }) };
      const annotations = items.map((item) => item.id === id ? annotation : item);
      sessionAnnotations.set(slug, annotations);
      return { annotation, annotations };
    }
    return request<AnnotationResponse>(studyPath(slug, 'annotations', id), 'PATCH', patch);
  },
  async deleteAnnotation(slug, id) {
    const result = await request<{ annotations: AnnotationItem[] }>(studyPath(slug, 'annotations', id), 'DELETE');
    return result?.annotations ?? null;
  },
  async loadCallouts(slug, initial = []) {
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts'));
    if (Array.isArray(result?.callouts)) {
      localCallouts.delete(slug);
      return result.callouts;
    }
    if (!import.meta.env.PROD) return initial;
    let items = localCallouts.get(slug) ?? initial;
    try {
      const saved = JSON.parse(globalThis.localStorage.getItem(localCalloutKey(slug)) ?? 'null');
      if (Array.isArray(saved)) items = saved;
    } catch {
      // Keep the in-memory list when storage is unavailable.
    }
    localCallouts.set(slug, items);
    return items;
  },
  async createCallout(slug, payload) {
    if (!validCalloutSize(payload)) return null;
    const local = localCallouts.get(slug);
    if (!local) return request<CalloutResponse>(studyPath(slug, 'callouts'), 'POST', payload);
    const { cardX, cardY, ...fields } = payload;
    const callout = applyCalloutPatch({ ...fields, id: payload.id ?? `callout-${crypto.randomUUID()}` }, { cardX, cardY });
    if (local.some((item) => item.id === callout.id)) return null;
    return { callout, callouts: storeLocalCallouts(slug, [...local, callout]) };
  },
  async updateCallout(slug, id, patch) {
    if (!validCalloutSize(patch)) return null;
    const local = localCallouts.get(slug);
    if (local) return local.some((item) => item.id === id)
      ? storeLocalCallouts(slug, local.map((item) => item.id === id ? applyCalloutPatch(item, patch) : item)) : null;
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts', id), 'PATCH', patch);
    return result?.callouts ?? null;
  },
  async deleteCallout(slug, id) {
    const local = localCallouts.get(slug);
    if (local) return local.some((item) => item.id === id)
      ? storeLocalCallouts(slug, local.filter((item) => item.id !== id)) : null;
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts', id), 'DELETE');
    return result?.callouts ?? null;
  },
  async replaceCallouts(slug, callouts) {
    if (callouts.some((item) => !validCalloutSize(item))) return null;
    if (localCallouts.has(slug)) return storeLocalCallouts(slug, callouts);
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts'), 'PUT', { callouts });
    return result?.callouts ?? null;
  },
  async loadShots(slug, initial = []) {
    if (import.meta.env.PROD) return [...initial, ...(sessionVerifyShots.get(slug) ?? [])];
    const result = await request<{ shots: ShotFile[] }>(studyPath(slug, 'shots'));
    return Array.isArray(result?.shots) ? result.shots : initial;
  },
  async uploadShot(slug, payload, options) {
    try {
      const uploaded = await importCanvasImage(slug, payload, options?.verify ? (import.meta.env.PROD ? 'verify-demo' : 'verify-disk') : undefined);
      if (options?.verify && import.meta.env.PROD) {
        const shot = { ...uploaded.shot, filename: `${crypto.randomUUID().slice(0, 8)}-${uploaded.shot.filename}` };
        sessionVerifyShots.set(slug, [...(sessionVerifyShots.get(slug) ?? []), shot]);
        return { ...uploaded, shot };
      }
      return uploaded;
    } catch {
      return null;
    }
  },
  async patchManifest(slug, patch) {
    const result = await request<{ manifest: StudyManifest }>(studyPath(slug, 'manifest'), 'PATCH', patch);
    return result?.manifest ?? null;
  },
};
