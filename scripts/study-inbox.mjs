#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { annotationHref, formatAnnotationAnchor } from './lib/annotation-label.mjs';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const asJson = process.argv.includes('--json');
const studiesDir = resolveStudiesDir();

let slugs = [];
try {
  const entries = await fs.readdir(studiesDir, { withFileTypes: true });
  slugs = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
} catch {
  slugs = [];
}

const pending = [];
for (const slug of slugs) {
  const annPath = path.join(studiesDir, slug, 'annotations.json');
  try {
    const raw = await fs.readFile(annPath, 'utf8');
    const items = JSON.parse(raw);
    for (const item of items) {
      if (item.status === 'pending') {
        const href = annotationHref(slug, item);
        pending.push({ ...item, slug, ...(href && { href }) });
      }
    }
  } catch {
    // ignore missing
  }
}

if (asJson) {
  console.log(JSON.stringify({ count: pending.length, pending }, null, 2));
  process.exit(0);
}

if (pending.length === 0) {
  console.log('No pending annotations across all studies.');
  process.exit(0);
}

console.log(`Pending annotations (${pending.length}):\n`);
for (const item of pending) {
  console.log(`- [${item.slug}] (${item.tag}) #${item.id} @ ${formatAnnotationAnchor(item)}`);
  if (item.targetLabel || item.selector) {
    console.log(`  target: ${item.targetLabel || item.selector}`);
  }
  console.log(`  note: ${item.note}`);
  if (item.href) console.log(`  ${item.href}`);
}
