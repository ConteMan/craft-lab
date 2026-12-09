#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const STUDIES_DIR = resolveStudiesDir();

const [slug, id, ...rest] = process.argv.slice(2);
const resolution = rest.join(' ').trim();

if (!slug || !id || !resolution) {
  console.error('Usage: node scripts/study-resolve.mjs <slug> <annotationId> "<resolution>"');
  process.exit(1);
}

const filePath = path.join(STUDIES_DIR, slug, 'annotations.json');
const raw = await fs.readFile(filePath, 'utf8');
const list = JSON.parse(raw);

const idx = list.findIndex((a) => a.id === id);
if (idx === -1) {
  console.error(`Annotation not found: ${id} in studies/${slug}/annotations.json`);
  process.exit(1);
}

const now = new Date().toISOString();
list[idx] = {
  ...list[idx],
  status: 'resolved',
  resolution,
  resolvedAt: now,
  updatedAt: now,
};

const tmpPath = `${filePath}.${Date.now()}.tmp`;
await fs.writeFile(tmpPath, JSON.stringify(list, null, 2) + '\n', 'utf8');
await fs.rename(tmpPath, filePath);

console.log(`Resolved ${id} in studies/${slug}/annotations.json`);
