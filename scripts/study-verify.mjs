#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createEmptyVerifyDocument, formatVerifyJson, formatVerifyMarkdown, parseVerifyDocument } from '../src/lib/verify-document.mjs';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

try {
  const [slug, format, ...extra] = process.argv.slice(2);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug ?? '') || extra.length || (format && !['--json', '--markdown'].includes(format))) {
    throw new Error('Usage: craft-lab [--dir <path>] verify <slug> [--json | --markdown]');
  }
  const directory = path.join(resolveStudiesDir(), slug);
  const manifest = JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8'));
  const raw = await readFile(path.join(directory, 'verify.json'), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  const doc = raw === undefined ? createEmptyVerifyDocument() : parseVerifyDocument(JSON.parse(raw));
  if (format === '--json') {
    if (raw === undefined) console.error(`${slug}: no verify.json yet`);
    console.log(JSON.stringify(formatVerifyJson(manifest, doc), null, 2));
  } else {
    process.stdout.write(formatVerifyMarkdown(manifest, doc));
  }
} catch (error) {
  console.error(`Craft Lab verify: ${error.message}`);
  process.exitCode = 1;
}
