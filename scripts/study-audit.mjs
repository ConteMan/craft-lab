#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveStudiesDir } from './lib/studies-dir.mjs';
import { buildResearchIndex } from './lib/research.mjs';

const studiesDir = resolveStudiesDir();
const asJson = process.argv.includes('--json');
const pruneUnused = process.argv.includes('--prune-unused');
const largeFileThreshold = 500 * 1024;
const shotExtension = /\.(png|jpe?g|webp|gif|svg)$/i;
const referenceFiles = new Set(['canvas.json', 'manifest.json', 'annotations.json', 'callouts.json', 'verify.json']);

async function walkStudy(directory, relativeDir = '') {
  const files = [];
  const externalAttachments = [];
  const entries = await fs.readdir(path.join(directory, relativeDir), { withFileTypes: true });
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relativePath = path.join(relativeDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'design-lab') externalAttachments.push(`${relativePath}/`);
      const nested = await walkStudy(directory, relativePath);
      files.push(...nested.files);
      externalAttachments.push(...nested.externalAttachments);
    } else if (entry.isFile()) {
      const { size } = await fs.lstat(path.join(directory, relativePath));
      files.push({ path: relativePath, bytes: size });
      if (/\.pen$/i.test(entry.name)) externalAttachments.push(relativePath);
    }
  }
  return { files, externalAttachments };
}

function sumBytes(files) {
  return files.reduce((total, file) => total + file.bytes, 0);
}

async function auditStudy(slug) {
  const directory = path.join(studiesDir, slug);
  const { files, externalAttachments } = await walkStudy(directory);
  const shots = files.filter((file) => file.path.startsWith('shots/'));
  let unusedShots = shots.filter((file) => shotExtension.test(file.path));
  for (const file of files) {
    if (!unusedShots.length) break;
    if (!referenceFiles.has(file.path) && !/^(specimen|docs)\//.test(file.path)) continue;
    const contents = await fs.readFile(path.join(directory, file.path));
    unusedShots = unusedShots.filter((shot) => {
      const filename = path.basename(shot.path);
      return !contents.includes(filename) && !contents.includes(encodeURIComponent(filename));
    });
  }
  return {
    slug,
    totalBytes: sumBytes(files),
    shotsBytes: sumBytes(shots),
    evidenceBytes: sumBytes(files.filter((file) => file.path.startsWith('evidence/'))),
    largeFiles: files.filter((file) => file.bytes > largeFileThreshold),
    externalAttachments,
    unusedShots,
    unusedShotsBytes: sumBytes(unusedShots),
  };
}

const studies = [];
const entries = await fs.readdir(studiesDir, { withFileTypes: true }).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
  if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== '_patterns') studies.push(await auditStudy(entry.name));
}
const { diagnostics } = await buildResearchIndex(studiesDir, { verify: true });

const prunedShots = [];
if (pruneUnused) {
  for (const study of studies) {
    for (const shot of study.unusedShots) {
      await fs.unlink(path.join(studiesDir, study.slug, shot.path));
      prunedShots.push({ slug: study.slug, ...shot });
    }
  }
}

const totals = {
  studyCount: studies.length,
  totalBytes: studies.reduce((total, study) => total + study.totalBytes, 0),
  shotsBytes: studies.reduce((total, study) => total + study.shotsBytes, 0),
  evidenceBytes: studies.reduce((total, study) => total + study.evidenceBytes, 0),
  largeFileCount: studies.reduce((total, study) => total + study.largeFiles.length, 0),
  externalAttachmentCount: studies.reduce((total, study) => total + study.externalAttachments.length, 0),
  unusedShotCount: studies.reduce((total, study) => total + study.unusedShots.length, 0),
  unusedShotsBytes: studies.reduce((total, study) => total + study.unusedShotsBytes, 0),
  prunedShotCount: prunedShots.length,
  prunedBytes: sumBytes(prunedShots),
};

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

if (asJson) {
  console.log(JSON.stringify({ studiesDir, largeFileThreshold, pruneUnused, totals, studies, prunedShots, diagnostics }, null, 2));
} else {
  console.log(`Craft Lab asset audit — ${studiesDir}`);
  console.log(`${studies.length} studies · ${formatBytes(totals.totalBytes)} total · ${formatBytes(totals.shotsBytes)} shots`);
  console.table(studies.map((study) => ({
    Study: study.slug,
    Total: formatBytes(study.totalBytes),
    Shots: formatBytes(study.shotsBytes),
    Evidence: formatBytes(study.evidenceBytes),
    Large: study.largeFiles.length,
    External: study.externalAttachments.length,
    Unused: study.unusedShots.length,
    Reclaimable: formatBytes(study.unusedShotsBytes),
  })));
  for (const study of studies) {
    if (!study.largeFiles.length && !study.externalAttachments.length && !study.unusedShots.length) continue;
    console.log(`\n${study.slug}`);
    for (const file of study.largeFiles) console.log(`  Large    ${file.path} (${formatBytes(file.bytes)})`);
    for (const attachment of study.externalAttachments) console.log(`  External ${attachment}`);
    for (const shot of study.unusedShots) console.log(`  Unused   ${shot.path} (${formatBytes(shot.bytes)})`);
  }
  console.log(`\n${totals.largeFileCount} large files · ${totals.externalAttachmentCount} external attachments · ${totals.unusedShotCount} unused shots (${formatBytes(totals.unusedShotsBytes)})`);
  console.log(pruneUnused
    ? `Pruned ${totals.prunedShotCount} shots (${formatBytes(totals.prunedBytes)}). Sizes above are before pruning.`
    : 'Read-only audit. Use --prune-unused to delete unused shots.');
  for (const diagnostic of diagnostics) console.log(`${diagnostic.path}: ${diagnostic.message}`);
}
