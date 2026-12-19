#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { formatAnnotationAnchor } from './lib/annotation-label.mjs';
import { CRAFT_LAB_ROOT, resolveStudiesDir } from './lib/studies-dir.mjs';
import { readResearchStudy, researchId } from './lib/research.mjs';

const ROOT_DIR = CRAFT_LAB_ROOT;
const STUDIES_DIR = resolveStudiesDir();

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const slug = args.find((a) => !a.startsWith('-'));
const withDoc = args.includes('--doc');
if ((withDoc && !slug) || (slug && !researchId.test(slug)) || args.filter((arg) => !arg.startsWith('-')).length > 1 ||
    args.some((arg) => arg.startsWith('-') && !['--json', '--doc'].includes(arg))) {
  console.error('Usage: craft-lab context [slug] [--doc] [--json]');
  process.exit(1);
}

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

function summarizeCanvas(canvas) {
  if (canvas?.version !== 2 || typeof canvas.activePageId !== 'string' || !Array.isArray(canvas.pages) || !canvas.pages.length ||
      !canvas.pages.every((page) => typeof page?.id === 'string' && typeof page.name === 'string' &&
        [page.artboards, page.images, page.notes, page.groups].every(Array.isArray) &&
        page.notes.every((note) => typeof note?.id === 'string' && typeof note.title === 'string' && typeof note.body === 'string') &&
        page.groups.every((group) => typeof group?.id === 'string' && typeof group.title === 'string')) ||
      !canvas.pages.some((page) => page.id === canvas.activePageId)) return null;
  return {
    version: canvas.version,
    activePageId: canvas.activePageId,
    pageCount: canvas.pages.length,
    pages: canvas.pages.map((page) => ({
      id: page.id, name: page.name, artboardCount: page.artboards.length, imageCount: page.images.length,
      noteCount: page.notes.length, groupCount: page.groups.length,
      notes: page.notes.map(({ id, title, body, tone }) => ({ id, title, body, tone })),
      groups: page.groups.map(({ id, title, badge, tone }) => ({ id, title, badge, tone })),
    })),
  };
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
const shots = await listDirFiles(path.join(studyDir, 'shots'), /\.(png|jpe?g|webp|gif|svg)$/i);
const canvas = summarizeCanvas(await readJson(path.join(studyDir, 'canvas.json')));

// Resolve design systems referenced by this study.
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
const diagnostics = [];
const teardown = withDoc ? await readResearchStudy(STUDIES_DIR, slug, (path, message) => diagnostics.push({ path, message }), { verify: true }) : null;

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
  canvas,
  referenced,
  ...(withDoc && { research: { schemaVersion: 1, teardown, diagnostics } }),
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

if (canvas && (canvas.pageCount > 1 || canvas.pages.some((page) => page.noteCount || page.groupCount))) {
  lines.push('', '## Canvas');
  for (const page of canvas.pages) {
    lines.push(`- **${page.name}** (\`${page.id}\`${page.id === canvas.activePageId ? ', active' : ''}) — ${page.artboardCount} artboards, ${page.imageCount} images, ${page.noteCount} notes, ${page.groupCount} groups`);
    for (const note of page.notes) lines.push(`  - Note **${note.title}**${note.tone ? ` [${note.tone}]` : ''}: ${note.body.replace(/\r?\n/g, '\n    ')}`);
    for (const group of page.groups) lines.push(`  - Group **${group.title}**${group.badge ? ` [${group.badge}]` : ''}${group.tone ? ` (${group.tone})` : ''}`);
  }
}

lines.push('', `## Pending Annotations (${pendingAnnotations.length})`);
if (pendingAnnotations.length === 0) {
  lines.push('_None._');
} else {
  for (const a of pendingAnnotations) {
    const location = formatAnnotationAnchor(a);
    const target = a.targetLabel || a.selector;
    lines.push(`- **#${a.id}** [${a.tag}] @ ${location}${target ? ` (${target})` : ''}: ${a.note}`);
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

if (withDoc) {
  lines.push('', '## Teardown');
  if (teardown) {
    lines.push(teardown.path, teardown.intro);
    for (const section of teardown.sections) lines.push('', `${'#'.repeat(section.level + 1)} ${section.title} {#${section.id}}`, section.markdown);
    for (const snapshot of teardown.snapshots) lines.push(`- ${snapshot.title}: ${snapshot.path} ${snapshot.href}`);
  } else lines.push('_No teardown._');
  for (const diagnostic of diagnostics) lines.push(`- ${diagnostic.path}: ${diagnostic.message}`);
}
console.log(lines.join('\n'));
