import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

export class AnnotationStoreError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function readAnnotations(file) {
  const info = await fs.lstat(file).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!info) return [];
  if (!info.isFile()) throw new AnnotationStoreError(409, 'Annotations must be a regular file');
  const raw = await fs.readFile(file, 'utf8');
  let items;
  try { items = JSON.parse(raw); } catch { throw new AnnotationStoreError(409, 'Malformed annotations JSON'); }
  if (!Array.isArray(items) || items.some((item) => !item || typeof item.id !== 'string') ||
      new Set(items.map(({ id }) => id)).size !== items.length) {
    throw new AnnotationStoreError(409, 'Invalid annotation records');
  }
  return items;
}

export function updateAnnotation(items, id, changes, moveAnchor) {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) throw new AnnotationStoreError(404, `Annotation not found: ${id}`);
  const current = items[index];
  if (changes.expectedUpdatedAt !== undefined && changes.expectedUpdatedAt !== (current.updatedAt ?? current.createdAt)) {
    throw new AnnotationStoreError(409, 'Annotation has changed. Reload before editing.');
  }
  const updated = { ...current };
  if (changes.anchor !== undefined) {
    const anchor = moveAnchor?.(current.anchor, changes.anchor);
    if (!anchor) throw new AnnotationStoreError(400, 'Invalid annotation anchor');
    updated.anchor = anchor;
    if (anchor.kind === 'node') {
      updated.xPct = anchor.xPct;
      updated.yPct = anchor.yPct;
    }
  }
  for (const key of ['tag', 'note', 'status', 'resolution']) {
    if (changes[key] === undefined) continue;
    if (typeof changes[key] !== 'string') throw new AnnotationStoreError(400, `Invalid ${key}`);
    updated[key] = changes[key].trim();
  }
  if (!updated.note || !['pending', 'resolved'].includes(updated.status)) throw new AnnotationStoreError(400, 'Invalid note or status');
  const now = new Date(Math.max(Date.now(), (Date.parse(current.updatedAt ?? current.createdAt) || 0) + 1)).toISOString();
  if (updated.status === 'pending') delete updated.resolvedAt;
  else updated.resolvedAt = current.status === 'resolved' ? current.resolvedAt ?? now : now;
  updated.updatedAt = now;
  items[index] = updated;
  return updated;
}

export async function mutateAnnotations(file, change) {
  const lock = `${file}.lock`;
  const deadline = Date.now() + 4000;
  for (;;) {
    try { await fs.mkdir(lock); break; }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (Date.now() >= deadline) throw new AnnotationStoreError(409, `Annotations are locked: ${lock}`);
      await setTimeout(40);
    }
  }
  const temporary = path.join(path.dirname(file), `annotations.${randomUUID()}.tmp`);
  try {
    const annotations = await readAnnotations(file);
    const annotation = change(annotations);
    await fs.writeFile(temporary, JSON.stringify(annotations, null, 2) + '\n', { flag: 'wx' });
    await fs.rename(temporary, file);
    return { annotation, annotations };
  } finally {
    try { await fs.rm(temporary, { force: true }); }
    finally { await fs.rmdir(lock); }
  }
}
