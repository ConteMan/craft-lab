import type { AnnotationItem, CalloutItem, StudyManifest } from '../types';
import type { CanvasDocument } from './canvasLayout';
import { importCanvasImage, type ShotFile } from './canvasImageFiles';

export type AnnotationPayload = Omit<AnnotationItem, 'id' | 'status' | 'resolution' | 'createdAt' | 'updatedAt'>;
type AnnotationResponse = { annotation: AnnotationItem; annotations: AnnotationItem[] };

export interface StudyStorageAdapter {
  loadCanvas(slug: string, initialCanvas?: unknown): Promise<unknown>;
  saveCanvas(slug: string, doc: CanvasDocument): Promise<boolean>;
  loadAnnotations(slug: string, initial?: AnnotationItem[]): Promise<AnnotationItem[]>;
  createAnnotation(slug: string, payload: AnnotationPayload): Promise<AnnotationResponse | null>;
  updateAnnotation(slug: string, id: string, patch: Partial<AnnotationItem>): Promise<AnnotationResponse | null>;
  deleteAnnotation(slug: string, id: string): Promise<AnnotationItem[] | null>;
  loadCallouts(slug: string, initial?: CalloutItem[]): Promise<CalloutItem[]>;
  updateCallout(slug: string, id: string, patch: Partial<CalloutItem>): Promise<CalloutItem[] | null>;
  loadShots(slug: string, initial?: ShotFile[]): Promise<ShotFile[]>;
  uploadShot(slug: string, payload: File): Promise<{ shot: ShotFile; shots?: ShotFile[]; width: number; height: number } | null>;
  patchManifest(slug: string, patch: Partial<StudyManifest>): Promise<StudyManifest | null>;
  openDesign(relativePath: string): Promise<void>;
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
  async loadAnnotations(slug, initial = []) {
    const result = await request<{ annotations: AnnotationItem[] }>(studyPath(slug, 'annotations'));
    return Array.isArray(result?.annotations) ? result.annotations : initial;
  },
  createAnnotation(slug, payload) {
    return request<AnnotationResponse>(studyPath(slug, 'annotations'), 'POST', payload);
  },
  updateAnnotation(slug, id, patch) {
    return request<AnnotationResponse>(studyPath(slug, 'annotations', id), 'PATCH', patch);
  },
  async deleteAnnotation(slug, id) {
    const result = await request<{ annotations: AnnotationItem[] }>(studyPath(slug, 'annotations', id), 'DELETE');
    return result?.annotations ?? null;
  },
  async loadCallouts(slug, initial = []) {
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts'));
    return Array.isArray(result?.callouts) ? result.callouts : initial;
  },
  async updateCallout(slug, id, patch) {
    const result = await request<{ callouts: CalloutItem[] }>(studyPath(slug, 'callouts', id), 'PATCH', patch);
    return result?.callouts ?? null;
  },
  async loadShots(slug, initial = []) {
    const result = await request<{ shots: ShotFile[] }>(studyPath(slug, 'shots'));
    return Array.isArray(result?.shots) ? result.shots : initial;
  },
  async uploadShot(slug, payload) {
    try {
      return await importCanvasImage(slug, payload);
    } catch {
      return null;
    }
  },
  async patchManifest(slug, patch) {
    const result = await request<{ manifest: StudyManifest }>(studyPath(slug, 'manifest'), 'PATCH', patch);
    return result?.manifest ?? null;
  },
  async openDesign(relativePath) {
    await request('/api/open-local', 'POST', { relativePath });
  },
};
