#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { mutateAnnotations, updateAnnotation } from './lib/annotation-store.mjs';
import { researchId } from './lib/research.mjs';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const [slug, id, ...rest] = process.argv.slice(2);
const resolution = rest.join(' ').trim();
if (!slug || !researchId.test(slug) || !id || !resolution) {
  console.error('Usage: craft-lab resolve <slug> <annotationId> "<resolution>"');
  process.exit(1);
}

try {
  const directory = path.join(await fs.realpath(resolveStudiesDir()), slug);
  if (!(await fs.lstat(directory)).isDirectory()) throw new Error(`Invalid study directory: ${slug}`);
  await mutateAnnotations(path.join(directory, 'annotations.json'), (items) => updateAnnotation(items, id, { status: 'resolved', resolution }));
  console.log(`Resolved ${id} in ${path.join(directory, 'annotations.json')}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
