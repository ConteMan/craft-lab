import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const researchId = /^[a-z0-9][a-z0-9-]*$/;
const photoName = /^[a-z0-9][a-z0-9._-]*\.(?:png|jpe?g|webp)$/i;
const readingsName = /^[a-z0-9][a-z0-9._-]*\.json$/i;
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && Boolean(value.trim());
const positive = (value) => Number.isFinite(value) && value > 0;

async function entries(directory) {
  return (await fs.readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  })).sort((left, right) => left.name.localeCompare(right.name));
}

export function studyHref(slug, document = false, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => typeof value === 'string' && value));
  return `#/study/${encodeURIComponent(slug)}${document ? '/doc' : ''}${query.size ? `?${query}` : ''}`;
}

export function parseTeardown(markdown, report = () => {}) {
  const document = { intro: '', sections: [] };
  const ids = new Set();
  let pending = [];
  let section;
  let fence = false;
  const flush = () => {
    if (section) section.markdown = pending.join('\n').trim();
    else document.intro = pending.join('\n').trim();
    pending = [];
  };
  for (const line of markdown.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fence = !fence;
    const heading = !fence && line.match(/^(#{2,3})\s+(.+?)\s+\{#([a-z0-9][a-z0-9-]*)\}\s*$/);
    if (!heading) {
      pending.push(line);
      continue;
    }
    const [, level, title, id] = heading;
    if (ids.has(id)) {
      report(`Duplicate section ID: ${id}`);
      pending.push(`${level} ${title}`);
      continue;
    }
    flush();
    ids.add(id);
    section = { id, title, level: level.length, markdown: '' };
    document.sections.push(section);
  }
  flush();
  return document;
}

async function readSource(root, relative, report, optional = true) {
  try {
    const location = path.join(root, relative);
    const resolved = await fs.realpath(location);
    const expected = path.join(await fs.realpath(root), relative);
    if (resolved !== expected || !(await fs.stat(resolved)).isFile()) throw new Error('Expected a regular source file without symlinks');
    return await fs.readFile(resolved, 'utf8');
  } catch (error) {
    if (!optional || error.code !== 'ENOENT') report(relative, error.message);
    return null;
  }
}

async function readJson(root, relative, report, optional) {
  const contents = await readSource(root, relative, report, optional);
  if (contents === null) return null;
  try { return JSON.parse(contents); }
  catch (error) { report(relative, error.message); return null; }
}

export function evidenceFileNames(snapshot) {
  return [snapshot.image.file, snapshot.image.thumbnail, snapshot.readings.file].filter(Boolean);
}

export async function readEvidenceFile(root, slug, id, name) {
  if (!researchId.test(slug) || !researchId.test(id) || !(photoName.test(name) || readingsName.test(name))) return null;
  const relative = path.join(slug, 'evidence', id, name);
  try {
    const file = path.join(await fs.realpath(root), relative);
    if (await fs.realpath(file) !== file || !(await fs.stat(file)).isFile()) return null;
    return await fs.readFile(file);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
}

function validFile(entry, namePattern) {
  return object(entry) && text(entry.file) && namePattern.test(entry.file) && /^[a-f0-9]{64}$/.test(entry.sha256);
}

async function readSnapshots(root, slug, report, verify) {
  const snapshots = [];
  const evidenceDir = path.join(root, slug, 'evidence');
  if ((await fs.lstat(evidenceDir).catch(() => null))?.isSymbolicLink()) {
    report(`${slug}/evidence`, 'Evidence directory must not be a symlink');
    return snapshots;
  }
  for (const entry of await entries(evidenceDir)) {
    const id = entry.name;
    if (!entry.isDirectory() || !researchId.test(id)) continue;
    const file = `${slug}/evidence/${id}/snapshot.json`;
    const snapshot = await readJson(root, file, report, false);
    if (snapshot === null) continue;
    if (snapshot?.schemaVersion !== 1 || snapshot.id !== id || !text(snapshot.title) ||
        !text(snapshot.capturedAt) || !Number.isFinite(Date.parse(snapshot.capturedAt)) || !text(snapshot.state) ||
        !text(snapshot.source) || !text(snapshot.browser) || !positive(snapshot.viewport?.width) ||
        !positive(snapshot.viewport?.height) || !positive(snapshot.viewport?.dpr) ||
        !validFile(snapshot.image, photoName) || !positive(snapshot.image.width) || !positive(snapshot.image.height) ||
        (snapshot.image.thumbnail !== undefined && !photoName.test(snapshot.image.thumbnail)) ||
        !['viewport', 'full-page', 'crop'].includes(snapshot.image.scope) ||
        !(validFile(snapshot.readings, readingsName) || (snapshot.readings?.file === undefined && text(snapshot.readings?.unavailable)))) {
      report(file, 'Invalid snapshot metadata');
      continue;
    }
    const problems = [];
    for (const asset of [snapshot.image, snapshot.readings].filter((item) => item.file)) {
      const assetPath = `${slug}/evidence/${id}/${asset.file}`;
      const bytes = verify ? await readEvidenceFile(root, slug, id, asset.file) : undefined;
      let problem;
      if (bytes === null) problem = 'missing';
      else if (bytes && createHash('sha256').update(bytes).digest('hex') !== asset.sha256) problem = 'digest';
      else if (bytes && asset === snapshot.readings) {
        try { if (!object(JSON.parse(bytes.toString('utf8')))) problem = 'readings'; }
        catch { problem = 'readings'; }
      }
      if (problem) {
        problems.push(`${asset.file}: ${problem}`);
        report(assetPath, `Evidence verification: ${problem}`);
      }
    }
    if (verify && snapshot.image.thumbnail && !await readEvidenceFile(root, slug, id, snapshot.image.thumbnail)) {
      report(`${slug}/evidence/${id}/${snapshot.image.thumbnail}`, 'Evidence thumbnail is missing');
      delete snapshot.image.thumbnail;
    }
    snapshots.push({ ...snapshot, path: file, problems, href: studyHref(slug, true, { snapshot: id }) });
  }
  for (const snapshot of snapshots) {
    if (snapshot.supersedes && !snapshots.some((item) => item.id === snapshot.supersedes && item.id !== snapshot.id)) {
      report(snapshot.path, `Unknown superseded snapshot: ${snapshot.supersedes}`);
    }
  }
  return snapshots;
}

export async function readResearchStudy(root, slug, report = () => {}, { verify = false } = {}) {
  if (!researchId.test(slug)) return null;
  const file = `${slug}/teardown.md`;
  const contents = await readSource(root, file, report);
  if (contents === null) return null;
  const markdown = parseTeardown(contents, (message) => report(file, message));
  const snapshots = await readSnapshots(root, slug, report, verify);
  for (const match of contents.matchAll(/\]\(\.\/evidence\/([^/)]+)\/snapshot\.json\)/g)) {
    if (!snapshots.some((snapshot) => snapshot.id === match[1])) report(file, `Unknown evidence: ${match[1]}`);
  }
  return { ...markdown, path: file, href: studyHref(slug, true), snapshots };
}

function localized(value) {
  return text(value) || (object(value) && (text(value.en) || text(value['zh-CN'])));
}

export async function buildResearchIndex(root, { verify = false } = {}) {
  const diagnostics = [];
  const report = (file, message) => diagnostics.push({ path: file, message });
  const documents = Object.create(null);
  const modes = new Map();
  const patternsDirectory = path.join(root, '_patterns');
  const linkedPatterns = (await fs.lstat(patternsDirectory).catch(() => null))?.isSymbolicLink();
  if (linkedPatterns) report('_patterns', 'Pattern directory must not be a symlink');
  for (const entry of linkedPatterns ? [] : await entries(patternsDirectory)) {
    const id = entry.name.slice(0, -5);
    if (!entry.isFile() || !entry.name.endsWith('.json') || !researchId.test(id)) continue;
    const file = `_patterns/${entry.name}`;
    const definition = await readJson(root, file, report, false);
    if (definition?.schemaVersion !== 1 || definition.id !== id || !localized(definition.title) ||
        !localized(definition.question) || !localized(definition.conditions) || !Array.isArray(definition.dimensions) ||
        !definition.dimensions.length || !definition.dimensions.every((dimension) => text(dimension?.id) &&
          researchId.test(dimension.id) && localized(dimension.label)) ||
        new Set(definition.dimensions.map(({ id }) => id)).size !== definition.dimensions.length ||
        !Array.isArray(definition.findings)) {
      report(file, 'Invalid pattern definition');
      continue;
    }
    modes.set(id, { ...definition, path: file, href: `#/patterns/${id}`, members: [], productCount: 0 });
  }
  for (const entry of await entries(root)) {
    const slug = entry.name;
    if (!entry.isDirectory() || !researchId.test(slug)) continue;
    const manifest = await readJson(root, `${slug}/manifest.json`, report);
    if (!manifest) continue;
    const document = await readResearchStudy(root, slug, report, { verify });
    if (document) documents[slug] = document;
    const file = `${slug}/pattern-memberships.json`;
    const memberships = await readJson(root, file, report);
    if (memberships === null) continue;
    if (!document || !researchId.test(manifest.productId ?? '') || memberships.schemaVersion !== 1 || !Array.isArray(memberships.memberships)) {
      report(file, 'Pattern membership requires productId, teardown.md and a version 1 membership list');
      continue;
    }
    const [canvas, callouts] = await Promise.all([
      readJson(root, `${slug}/canvas.json`, report), readJson(root, `${slug}/callouts.json`, report),
    ]);
    for (const membership of memberships.memberships) {
      const pattern = modes.get(membership?.patternId);
      if (!pattern || !object(membership.comparisons) || pattern.members.some((member) => member.slug === slug)) {
        report(file, `Invalid, duplicate or unknown pattern: ${membership?.patternId}`);
        continue;
      }
      const comparisons = Object.create(null);
      for (const [dimension, observation] of Object.entries(membership.comparisons)) {
        if (!pattern.dimensions.some((item) => item.id === dimension) || !text(observation?.summary) ||
            !['observed', 'unverified', 'notApplicable'].includes(observation.status)) {
          report(file, `Invalid comparison: ${dimension}`);
          continue;
        }
        const section = document.sections.find((item) => item.id === observation.sectionId);
        const snapshotIds = Array.isArray(observation.snapshotIds) ? observation.snapshotIds : [];
        const snapshots = snapshotIds.map((id) => document.snapshots.find((item) => item.id === id));
        if ((observation.status === 'observed' || observation.sectionId) && !section || snapshots.some((item) => !item)) {
          report(file, `Invalid sources for ${pattern.id}/${dimension}`);
          continue;
        }
        const target = observation.canvas;
        const page = Array.isArray(canvas?.pages) && canvas.pages.find((item) => item?.id === target?.pageId);
        const board = page && Array.isArray(page.artboards) && page.artboards.find((item) => item?.id === target?.artboardId);
        const callout = Array.isArray(callouts) && callouts.find((item) => item?.id === target?.calloutId);
        const canvasValid = target && board && (!target.calloutId || (callout && (!callout.views?.length || callout.views.includes(board.viewId))));
        if (target && !canvasValid) report(file, `Unknown canvas target for ${pattern.id}/${dimension}`);
        comparisons[dimension] = {
          status: observation.status, summary: observation.summary,
          ...(section && { section: { id: section.id, path: document.path, href: studyHref(slug, true, { section: section.id }) } }),
          snapshots: snapshots.map(({ id, title, path, viewport, state, image }) => ({ id, title, path, viewport, state, preview: image.thumbnail,
            href: studyHref(slug, true, { section: section?.id, snapshot: id }) })),
          ...(canvasValid && { canvas: { ...target, href: studyHref(slug, false, { page: target.pageId, board: target.artboardId, callout: target.calloutId }) } }),
        };
      }
      pattern.members.push({ slug, path: file, productId: manifest.productId, locale: manifest.locale ?? 'en',
        title: manifest.title, version: manifest.version, href: document.href, comparisons });
    }
  }
  for (const pattern of modes.values()) {
    const observed = pattern.members.filter((member) => Object.values(member.comparisons).some((observation) => observation.status === 'observed'));
    pattern.productCount = new Set(observed.map(({ productId }) => productId)).size;
    pattern.findings = pattern.findings.flatMap((finding) => {
      if (!localized(finding?.text) || !Array.isArray(finding.sources) || !finding.sources.length) {
        report(pattern.path, 'Finding requires text and sources');
        return [];
      }
      const sources = finding.sources.flatMap((source) => {
        const matching = observed.filter((item) => item.productId === source?.productId && item.comparisons[source.dimension]?.status === 'observed');
        if (!matching.length) { report(pattern.path, `Unknown finding source: ${source?.productId}/${source?.dimension}`); return []; }
        return [{ productId: source.productId, dimension: source.dimension, references: matching.map(({ slug, locale, comparisons }) => ({ slug, locale, observation: comparisons[source.dimension] })) }];
      });
      return sources.length === finding.sources.length ? [{ text: finding.text, sources }] : [];
    });
  }
  return { schemaVersion: 1, patterns: [...modes.values()], documents, diagnostics };
}
