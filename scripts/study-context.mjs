#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { CRAFT_LAB_ROOT, resolveStudiesDir } from './lib/studies-dir.mjs';

const ROOT_DIR = CRAFT_LAB_ROOT;
const STUDIES_DIR = resolveStudiesDir();

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const slug = args.find((a) => !a.startsWith('-'));

async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function listDirFiles(dirPath, filterRe) {
  try {
    const entries = await fs.readdir(dirPath);
    return entries
      .filter((f) => (!filterRe ? true : filterRe.test(f)))
      .sort()
      .map((f) => path.join(dirPath, f));
  } catch {
    return [];
  }
}

if (!slug) {
  // List all available studies
  const entries = await fs.readdir(STUDIES_DIR, { withFileTypes: true }).catch(() => []);
  const studies = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const manifest = await readJson(path.join(STUDIES_DIR, e.name, 'manifest.json'));
    const annotations = await readJson(path.join(STUDIES_DIR, e.name, 'annotations.json'), []);
    if (!manifest) continue;
    studies.push({
      slug: e.name,
      kind: manifest.kind || 'study',
      title: manifest.title,
      status: manifest.status,
      version: manifest.version || null,
      sourceRepo: manifest.sourceRepo || null,
      pendingAnnotations: annotations.filter((a) => a.status === 'pending').length,
    });
  }
  if (asJson) {
    console.log(JSON.stringify({ rootDir: ROOT_DIR, studies }, null, 2));
  } else {
    console.log(`craft-lab studies (${studies.length}):\n`);
    for (const s of studies) {
      console.log(
        `- ${s.slug} [${s.kind}] (${s.status}${s.version ? ` · ${s.version}` : ''}) — ${s.title} | pending: ${s.pendingAnnotations}`
      );
    }
    console.log('\nUsage: node scripts/study-context.mjs <slug> [--json]');
  }
  process.exit(0);
}

const studyDir = path.join(STUDIES_DIR, slug);
const manifest = await readJson(path.join(studyDir, 'manifest.json'));
if (!manifest) {
  console.error(`Study not found: ${slug}`);
  process.exit(1);
}

const callouts = await readJson(path.join(studyDir, 'callouts.json'), []);
const annotations = await readJson(path.join(studyDir, 'annotations.json'), []);
const designSystem = await readJson(path.join(studyDir, 'tokens.json'), null);
const shots = await listDirFiles(path.join(studyDir, 'shots'), /\.(png|jpe?g|webp|gif)$/i);
const designFiles = await listDirFiles(path.join(studyDir, 'design'), /\.pen$/i);

// Resolve referenced studies (e.g. Ceave upgrade referencing Rex study)
const referenced = [];
for (const refSlug of manifest.references || []) {
  const refDir = path.join(STUDIES_DIR, refSlug);
  const refManifest = await readJson(path.join(refDir, 'manifest.json'));
  const refTokens = await readJson(path.join(refDir, 'tokens.json'), null);
  const refCallouts = await readJson(path.join(refDir, 'callouts.json'), []);
  if (refManifest) {
    referenced.push({
      slug: refSlug,
      title: refManifest.title,
      principles: refTokens?.principles || [],
      colors: refTokens?.colors || [],
      radii: refTokens?.radii || [],
      spacing: refTokens?.spacing || [],
      callouts: refCallouts.map((c) => ({ title: c.title, note: c.note, layer: c.layerLabel || c.layer })),
    });
  }
}

const pendingAnnotations = annotations.filter((a) => a.status === 'pending');
const resolvedAnnotations = annotations.filter((a) => a.status === 'resolved');

const payload = {
  rootDir: ROOT_DIR,
  studyDir,
  specimenPath: path.join(studyDir, 'specimen', 'index.tsx'),
  manifest,
  callouts,
  pendingAnnotations,
  resolvedAnnotationsCount: resolvedAnnotations.length,
  designSystem,
  shots,
  designFiles,
  referenced,
};

if (asJson) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

// Human & LLM-friendly Markdown briefing
const lines = [
  `# craft-lab Context: ${manifest.title} (\`${slug}\`)`,
  '',
  `- **Kind**: ${manifest.kind || 'study'}`,
  `- **Status**: ${manifest.status}${manifest.version ? ` (${manifest.version})` : ''}`,
  `- **Study Dir**: ${studyDir}`,
  `- **Specimen**: ${payload.specimenPath}`,
];
if (manifest.sourceRepo) lines.push(`- **Source Repo**: ${manifest.sourceRepo}`);
if (manifest.liveUrl) lines.push(`- **Live URL**: ${manifest.liveUrl}`);
if (manifest.references?.length) lines.push(`- **References**: ${manifest.references.join(', ')}`);
if (shots.length) lines.push(`- **Shots (${shots.length})**: ${shots.join(', ')}`);
if (designFiles.length) lines.push(`- **pen.dev Files**: ${designFiles.join(', ')}`);

lines.push('', `## Pending Annotations (${pendingAnnotations.length})`);
if (pendingAnnotations.length === 0) {
  lines.push('_None._');
} else {
  for (const a of pendingAnnotations) {
    lines.push(`- **#${a.id}** [${a.tag}] @ \`${a.view}\` (${a.targetLabel || a.selector || 'canvas'}): ${a.note}`);
  }
}

lines.push('', `## Spatial Callouts (${callouts.length})`);
for (const c of callouts) {
  lines.push(`- **[${c.layerLabel || c.layer}] ${c.title}** (\`${c.selector}\`): ${c.note}`);
}

if (designSystem?.principles?.length) {
  lines.push('', '## Design System Principles');
  for (const p of designSystem.principles) lines.push(`- ${p}`);
}

if (referenced.length > 0) {
  lines.push('', '## Referenced Studies');
  for (const r of referenced) {
    lines.push(`### ${r.title} (\`${r.slug}\`)`);
    for (const p of r.principles) lines.push(`- Principle: ${p}`);
  }
}

console.log(lines.join('\n'));
