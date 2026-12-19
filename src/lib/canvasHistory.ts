import { mergeCanvasDocumentWithCameras, toCanvasDocument, type CanvasDocument, type StudyCanvasLayout } from './canvasLayout';
import type { CalloutItem } from '../types';

export const MAX_CANVAS_HISTORY = 50;

export type CanvasHistorySnapshot = Pick<CanvasDocument, 'activePageId' | 'pages'> & { callouts: CalloutItem[] };

export interface CanvasHistory {
  past: CanvasHistorySnapshot[];
  future: CanvasHistorySnapshot[];
}

export function createCanvasHistory(): CanvasHistory {
  return { past: [], future: [] };
}

export function captureCanvasSnapshot(layout: StudyCanvasLayout, callouts: CalloutItem[]): CanvasHistorySnapshot {
  const { activePageId, pages } = toCanvasDocument(layout);
  return structuredClone({ activePageId, pages, callouts });
}

export function snapshotsEqual(left: unknown, right: unknown): boolean {
  const serialize = (snapshot: unknown) => JSON.stringify(snapshot, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]])) : value);
  return serialize(left) === serialize(right);
}

export function pushCanvasHistory(history: CanvasHistory, before: CanvasHistorySnapshot, after: CanvasHistorySnapshot,
  max = MAX_CANVAS_HISTORY): CanvasHistory {
  if (snapshotsEqual(before, after)) return history;
  const past = [...history.past, before];
  return { past: past.slice(Math.max(0, past.length - max)), future: [] };
}

export function undoCanvasHistory(history: CanvasHistory, current: CanvasHistorySnapshot) {
  const snapshot = history.past.at(-1);
  if (!snapshot) return { history, snapshot: null };
  return {
    history: { past: history.past.slice(0, -1), future: [...history.future, current] },
    snapshot,
  };
}

export function redoCanvasHistory(history: CanvasHistory, current: CanvasHistorySnapshot) {
  const snapshot = history.future.at(-1);
  if (!snapshot) return { history, snapshot: null };
  return {
    history: { past: [...history.past, current], future: history.future.slice(0, -1) },
    snapshot,
  };
}

export function applyCanvasSnapshot(current: StudyCanvasLayout, snapshot: CanvasHistorySnapshot): StudyCanvasLayout {
  const cameras = Object.fromEntries(current.pages.flatMap(({ id, camera }) => camera ? [[id, camera]] : []));
  const { activePageId, pages } = structuredClone(snapshot);
  return mergeCanvasDocumentWithCameras({ version: 2, activePageId, pages }, cameras);
}
