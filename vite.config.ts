import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { defineConfig, normalizePath, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { version } from './package.json';
import type { CalloutItem, StudyManifest, StudyViewDef } from './src/types';
import { moveAnnotationAnchor, sanitizeAnnotationAnchor } from './src/lib/annotations';
import { isCalloutCardSize } from './src/lib/canvasLayout';
import { createEmptyVerifyDocument, parseVerifyDocument } from './src/lib/verify-document.mjs';
import { importStarter, starterSlug } from './scripts/lib/import-starter.mjs';
import { checkForUpdate } from './scripts/lib/update-check.mjs';
import { AnnotationStoreError, mutateAnnotations, readAnnotations, updateAnnotation } from './scripts/lib/annotation-store.mjs';
import { buildResearchIndex, evidenceFileNames, readEvidenceFile, readResearchStudy } from './scripts/lib/research.mjs';

const ROOT_DIR = process.cwd();

function resolveCommit(): string {
  try {
    if (fsSync.existsSync(path.join(ROOT_DIR, '.git'))) {
      return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    }
    const commit = fsSync.readFileSync(path.join(ROOT_DIR, 'build-revision.txt'), 'utf8').trim();
    return /^[a-f0-9]{7,}$/.test(commit) ? commit : '';
  } catch {
    return '';
  }
}

function resolveStudiesDir(): string {
  if (process.env.CRAFT_LAB_STUDIES_DIR) {
    return path.resolve(ROOT_DIR, process.env.CRAFT_LAB_STUDIES_DIR);
  }
  const sibling = path.resolve(ROOT_DIR, '..', 'craft-lab-studies');
  if (fsSync.existsSync(sibling)) {
    return sibling;
  }
  return path.join(ROOT_DIR, 'studies');
}

const STUDIES_DIR = resolveStudiesDir();
const REAL_STUDIES_DIR = normalizePath(fsSync.existsSync(STUDIES_DIR) ? fsSync.realpathSync(STUDIES_DIR) : STUDIES_DIR);
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const STUDIES_MODULE_ID = '\0virtual:craft-lab-studies';

function isSafeSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && SLUG_RE.test(slug);
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await fs.rename(tmpPath, filePath);
  } finally {
    await fs.rm(tmpPath, { force: true });
  }
}

async function readVerify(filePath: string) {
  try {
    return parseVerifyDocument(JSON.parse(await fs.readFile(filePath, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return createEmptyVerifyDocument();
    throw error;
  }
}

function readRequestBody(req: NodeJS.ReadableStream, maxBytes = Infinity): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk) => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > maxBytes) {
        chunks.length = 0;
        reject(new StudyRequestError(413, 'imageTooLarge', 'Image exceeds 20 MB'));
      } else chunks.push(bytes);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: import('node:http').ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

class StudyRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const manifestTextFields = [
  'title', 'subtitle', 'category', 'platform', 'status', 'statusColor', 'version', 'liveUrl', 'sourceRepo',
] as const;

function isValidLiveUrl(value: string): boolean {
  if (!value || /^\/(?:_local|_live)\//.test(value)) return true;
  try {
    return ['http:', 'https:', 'file:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function parseManifestFields(body: Record<string, unknown>): Partial<StudyManifest> {
  const fields: Partial<StudyManifest> = {};
  for (const key of manifestTextFields) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== 'string') throw new StudyRequestError(400, 'invalidField', `Invalid ${key}`);
    fields[key] = value.trim();
  }
  if (fields.title === '') throw new StudyRequestError(400, 'invalidTitle', 'Title is required');
  if (fields.liveUrl !== undefined && !isValidLiveUrl(fields.liveUrl)) {
    throw new StudyRequestError(400, 'invalidLiveUrl', 'Invalid live URL');
  }
  if (body.kind !== undefined) {
    if (body.kind !== 'study' && body.kind !== 'upgrade') {
      throw new StudyRequestError(400, 'invalidField', 'Invalid kind');
    }
    fields.kind = body.kind;
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || !body.tags.every((tag): tag is string => typeof tag === 'string')) {
      throw new StudyRequestError(400, 'invalidField', 'Invalid tags');
    }
    fields.tags = [...new Set(body.tags.map((tag) => tag.trim()).filter(Boolean))];
  }
  return fields;
}

function studyDirectory(slug: unknown): string {
  if (isSafeSlug(slug)) {
    const directory = path.resolve(STUDIES_DIR, slug);
    if (path.dirname(directory) === STUDIES_DIR) return directory;
  }
  throw new StudyRequestError(400, 'invalidSlug', 'Invalid slug');
}

async function statIfPresent(filePath: string) {
  try {
    return await fs.lstat(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

async function resolveStudyDirectory(slug: string) {
  const directory = studyDirectory(slug);
  if ((await statIfPresent(path.join(directory, 'manifest.json')))?.isFile()) return directory;
  const example = path.join(ROOT_DIR, 'examples', slug);
  return (await statIfPresent(path.join(example, 'manifest.json')))?.isFile() ? example : directory;
}

function parseCalloutFields(body: Record<string, unknown>, create: boolean) {
  const fields: Partial<Omit<CalloutItem, 'id'>> = {};
  const invalid = (key: string) => new StudyRequestError(400, 'invalidCallout', `Invalid callout ${key}`);
  for (const key of ['selector', 'layer', 'title', 'note', 'layerLabel', 'accent'] as const) {
    const value = body[key];
    if (value === undefined && (!create || !['selector', 'layer', 'title', 'note'].includes(key))) continue;
    if (typeof value !== 'string' || (['selector', 'layer'].includes(key) && !value.trim())) throw invalid(key);
    fields[key] = key === 'title' || key === 'note' ? value : value.trim();
  }
  if (body.views !== undefined) {
    if (!Array.isArray(body.views) || body.views.some((value) => typeof value !== 'string' || !value.trim())) throw invalid('views');
    fields.views = Array.from(new Set(body.views.map((value: string) => value.trim())));
  }
  const { placement } = body;
  if (placement !== undefined) {
    if (placement !== 'top' && placement !== 'bottom' && placement !== 'left' && placement !== 'right') throw invalid('placement');
    fields.placement = placement;
  }
  for (const key of ['cardX', 'cardY'] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value))) throw invalid(key);
    fields[key] = value === null ? undefined : value;
  }
  for (const key of ['cardWidth', 'cardHeight'] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (key === 'cardHeight' && value === null) fields.cardHeight = undefined;
    else if (isCalloutCardSize(key, value)) fields[key] = value;
    else throw invalid(key);
  }
  return fields;
}

function parseCalloutArray(raw: unknown): CalloutItem[] {
  if (!Array.isArray(raw)) throw new StudyRequestError(400, 'invalidCallout', 'Expected a callout array');
  const ids = new Set<string>();
  return raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
      throw new StudyRequestError(400, 'invalidCallout', 'Invalid or duplicate callout ID');
    }
    ids.add(item.id);
    parseCalloutFields(item, true);
    const callout = { ...item };
    if (callout.cardX === null) delete callout.cardX;
    if (callout.cardY === null) delete callout.cardY;
    if (callout.cardHeight === null) delete callout.cardHeight;
    return callout;
  });
}

async function readCallouts(filePath: string): Promise<CalloutItem[]> {
  try {
    const callouts = JSON.parse(await fs.readFile(filePath, 'utf8'));
    if (!Array.isArray(callouts)) throw new Error('Expected a callout array');
    return callouts;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

async function readStudyRequest(req: NodeJS.ReadableStream, maxBytes?: number): Promise<Record<string, unknown>> {
  try {
    const body: unknown = JSON.parse(await readRequestBody(req, maxBytes));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof StudyRequestError) throw error;
    throw new StudyRequestError(400, 'invalidRequest', 'Invalid JSON body');
  }
  throw new StudyRequestError(400, 'invalidRequest', 'Expected a JSON object');
}

const maxShotBytes = 20 * 1024 * 1024;
const shotExtensions = { png: '.png', jpeg: '.jpg', jpg: '.jpg', webp: '.webp', gif: '.gif', 'svg+xml': '.svg' } as const;
const shotMimeTypes: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml',
};

function parseShot({ filename, dataUrl }: Record<string, unknown>) {
  const invalid = () => new StudyRequestError(400, 'invalidImage', 'Expected a valid image data URL');
  if (typeof dataUrl !== 'string' || (filename !== undefined && typeof filename !== 'string')) throw invalid();
  const header = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.exec(dataUrl);
  if (!header) throw invalid();
  const encoded = dataUrl.slice(header[0].length);
  if (encoded.length > Math.ceil(maxShotBytes / 3) * 4) {
    throw new StudyRequestError(413, 'imageTooLarge', 'Image exceeds 20 MB');
  }
  if (!encoded || encoded.length % 4 || /[^A-Za-z0-9+/=]/.test(encoded)) throw invalid();
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > maxShotBytes) throw new StudyRequestError(413, 'imageTooLarge', 'Image exceeds 20 MB');
  if (bytes.toString('base64') !== encoded) throw invalid();
  const extension = shotExtensions[header[1].toLowerCase() as keyof typeof shotExtensions];
  const signature = bytes.subarray(0, 12);
  const isImage = extension === '.png' ? signature.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : extension === '.jpg' ? signature.subarray(0, 3).toString('hex') === 'ffd8ff'
    : extension === '.gif' ? /^GIF8[79]a/.test(signature.toString('ascii'))
    : extension === '.webp' ? /^RIFF[\s\S]{4}WEBP/.test(signature.toString('latin1'))
    : /^\s*(?:(?:<\?xml\s[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE\s+svg[^>]*>)\s*)*<svg(?=\s|[/>])/.test(bytes.toString('utf8'));
  if (!isImage) throw invalid();
  const basename = (filename ?? '').split(/[\\/]/).pop() ?? '';
  const stem = basename.slice(0, basename.length - path.extname(basename).length)
    .normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '');
  return { bytes, extension, stem: Array.from(stem).slice(0, 50).join('') || 'reference' };
}

function shotEntry(slug: string, filename: string) {
  return { filename, url: `/study-shots/${slug}/${encodeURIComponent(filename)}` };
}

async function listShots(slug: string, directory: string) {
  try {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile() && Object.hasOwn(shotMimeTypes, path.extname(entry.name).toLowerCase()))
      .map((entry) => entry.name).sort().map((filename) => shotEntry(slug, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

async function writeShot(directory: string, { bytes, extension, stem }: ReturnType<typeof parseShot>) {
  await fs.mkdir(directory, { recursive: true });
  if (!(await fs.lstat(directory)).isDirectory()) throw new StudyRequestError(400, 'invalidRequest', 'Invalid shots directory');
  const digest = createHash('sha256').update(bytes).digest('hex');
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !Object.hasOwn(shotMimeTypes, path.extname(entry.name).toLowerCase())) continue;
    const existing = path.join(directory, entry.name);
    const stat = await statIfPresent(existing);
    if (!stat?.isFile() || stat.size !== bytes.length) continue;
    const existingDigest = createHash('sha256').update(await fs.readFile(existing)).digest('hex');
    if (existingDigest === digest) return { filename: entry.name, deduplicated: true };
  }
  const temporary = path.join(directory, `.${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporary, bytes, { flag: 'wx' });
    let filename = `${stem}${extension}`;
    let suffix = 2;
    while (fsSync.lstatSync(path.join(directory, filename), { throwIfNoEntry: false })) {
      filename = `${stem}-${suffix++}${extension}`;
    }
    fsSync.renameSync(temporary, path.join(directory, filename));
    return { filename, deduplicated: false };
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

async function createStudy(directory: string, manifest: StudyManifest): Promise<void> {
  if (await statIfPresent(directory)) throw new StudyRequestError(409, 'slugExists', 'Study already exists');
  await fs.mkdir(STUDIES_DIR, { recursive: true });
  const staging = await fs.mkdtemp(path.join(STUDIES_DIR, '.craft-lab-new-'));
  try {
    await fs.mkdir(path.join(staging, 'shots'));
    await fs.writeFile(path.join(staging, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await fs.writeFile(path.join(staging, 'callouts.json'), '[]\n');
    await fs.writeFile(path.join(staging, 'annotations.json'), '[]\n');
    try {
      if (fsSync.lstatSync(directory, { throwIfNoEntry: false })) {
        throw new StudyRequestError(409, 'slugExists', 'Study already exists');
      }
      fsSync.renameSync(staging, directory);
    } catch (error) {
      if (['EEXIST', 'ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code ?? '')) {
        throw new StudyRequestError(409, 'slugExists', 'Study already exists');
      }
      throw error;
    }
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

function syncLiveView(views: StudyViewDef[], liveUrl: string): StudyViewDef[] {
  const liveIndex = views.findIndex((view) => view.id === 'live');
  const first = liveIndex === -1 ? views.findIndex((view) => Boolean(view.liveUrl)) : liveIndex;
  if (first === -1) return liveUrl ? [{ id: 'live', label: 'Live', liveUrl }, ...views] : views;
  return views.map((view, index) => index === first ? { ...view, liveUrl: liveUrl || undefined } : view);
}

function invalidateStudies(server: ViteDevServer, filePath: string): boolean {
  server.moduleGraph.onFileChange(normalizePath(filePath));
  const module = server.moduleGraph.getModuleById(STUDIES_MODULE_ID);
  if (!module) return false;
  server.moduleGraph.invalidateModule(module);
  return true;
}

async function resolveLiveOrigin(slug: string): Promise<string | null> {
  if (!isSafeSlug(slug)) return null;
  const manifestPath = path.join(STUDIES_DIR, slug, 'manifest.json');
  const manifest = await readJsonFile<{ liveUrl?: string; views?: { liveUrl?: string }[] }>(
    manifestPath,
    {}
  );
  const raw = manifest.liveUrl || manifest.views?.find((v) => v.liveUrl)?.liveUrl;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function proxyRequest(
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
  targetOrigin: string,
  targetPath: string
) {
  const targetUrl = new URL(targetPath, targetOrigin);
  const client = targetUrl.protocol === 'https:' ? https : http;
  const headers: Record<string, string | string[] | undefined> = {
    ...req.headers,
    host: targetUrl.host,
    origin: targetUrl.origin,
    referer: targetUrl.href,
  };
  delete headers['accept-encoding'];

  const proxyReq = client.request(
    targetUrl,
    {
      method: req.method,
      headers,
    },
    (proxyRes) => {
      const resHeaders: Record<string, string | string[] | undefined> = { ...proxyRes.headers };
      delete resHeaders['x-frame-options'];
      delete resHeaders['content-security-policy'];
      delete resHeaders['content-security-policy-report-only'];
      res.writeHead(proxyRes.statusCode ?? 502, resHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(`craft-lab live proxy error: ${err.message}`);
    }
  });

  req.pipe(proxyReq);
}

function craftLabApiPlugin(): Plugin {
  let lastLiveSlug = '';
  const studyMutations = new Map<string, Promise<void>>();
  return {
    name: 'craft-lab-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        const pathname = url.pathname;

        const documentMatch = pathname.match(/^\/api\/studies\/([a-z0-9-]+)\/teardown$/);
        const evidenceMatch = pathname.match(/^\/study-evidence\/([a-z0-9-]+)\/([a-z0-9-]+)\/([^/]+)$/);
        if (req.method === 'GET' && (documentMatch || evidenceMatch)) {
          try {
            const slug = (documentMatch ?? evidenceMatch)![1];
            if (!isSafeSlug(slug) || !(await statIfPresent(studyDirectory(slug)))?.isDirectory()) return sendJson(res, 404, { error: 'Study not found' });
            const document = await readResearchStudy(STUDIES_DIR, slug, undefined, { verify: Boolean(documentMatch) });
            if (documentMatch) return sendJson(res, document ? 200 : 404, document ?? { error: 'Document not found' });
            const [, , id, name] = evidenceMatch!;
            const snapshot = document?.snapshots.find((item) => item.id === id);
            const bytes = snapshot && evidenceFileNames(snapshot).includes(name) && await readEvidenceFile(STUDIES_DIR, slug, id, name);
            if (!bytes) return sendJson(res, 404, { error: 'Evidence not found' });
            const extension = path.extname(name).toLowerCase();
            res.setHeader('Content-Type', extension === '.json' ? 'application/json' : `image/${extension === '.jpg' ? 'jpeg' : extension.slice(1)}`);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.end(bytes);
            return;
          } catch (error) {
            server.config.logger.error(`Research request failed: ${error}`);
            return sendJson(res, 500, { error: 'Research request failed' });
          }
        }

        if (pathname === '/api/meta/update' && req.method === 'GET') {
          const update = await checkForUpdate({ currentVersion: version, pkgRoot: ROOT_DIR, entryPath: process.env.CRAFT_LAB_ENTRY_PATH });
          return sendJson(res, 200, update);
        }

        if (pathname === '/api/studies/import-starter' && req.method === 'POST') {
          try {
            const created = importStarter(STUDIES_DIR);
            invalidateStudies(server, path.join(STUDIES_DIR, starterSlug, 'manifest.json'));
            return sendJson(res, created ? 201 : 200, created
              ? { slug: starterSlug, created }
              : { slug: starterSlug, created, exists: true });
          } catch (error) {
            server.config.logger.error(`Starter import failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Starter import failed', code: 'requestFailed' });
          }
        }

        // Same-origin local static folder mount: /_local/<slug>/... -> serves manifest.sourceRepo
        const localMatch = pathname.match(/^\/_local\/([^/]+)(\/.*)?$/);
        if (localMatch && req.method === 'GET') {
          const slug = localMatch[1];
          if (!isSafeSlug(slug)) {
            res.statusCode = 400;
            res.end('Invalid slug');
            return;
          }
          const manifestPath = path.join(STUDIES_DIR, slug, 'manifest.json');
          const manifest = await readJsonFile<{ sourceRepo?: string }>(manifestPath, {});
          if (!manifest.sourceRepo) {
            res.statusCode = 404;
            res.end(`No sourceRepo configured for study "${slug}"`);
            return;
          }
          const repoRoot = path.resolve(ROOT_DIR, manifest.sourceRepo);
          const relSub = decodeURIComponent((localMatch[2] || '/index.html').replace(/^\/+/, '')) || 'index.html';
          const targetFile = path.resolve(repoRoot, relSub);
          if (!targetFile.startsWith(repoRoot + path.sep) && targetFile !== repoRoot) {
            res.statusCode = 403;
            res.end('Forbidden');
            return;
          }
          try {
            const stat = await fs.stat(targetFile);
            const finalFile = stat.isDirectory() ? path.join(targetFile, 'index.html') : targetFile;
            const data = await fs.readFile(finalFile);
            const ext = path.extname(finalFile).toLowerCase();
            const mimeMap: Record<string, string> = {
              '.html': 'text/html; charset=utf-8',
              '.css': 'text/css; charset=utf-8',
              '.js': 'application/javascript; charset=utf-8',
              '.mjs': 'application/javascript; charset=utf-8',
              '.json': 'application/json; charset=utf-8',
              '.svg': 'image/svg+xml',
              '.png': 'image/png',
              '.jpg': 'image/jpeg',
              '.jpeg': 'image/jpeg',
              '.webp': 'image/webp',
              '.gif': 'image/gif',
              '.ico': 'image/x-icon',
              '.woff2': 'font/woff2',
              '.woff': 'font/woff',
            };
            res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
            res.setHeader('Cache-Control', 'no-store');
            res.end(data);
          } catch {
            res.statusCode = 404;
            res.end('Not found');
          }
          return;
        }

        // Same-origin live proxy: /_live/<slug>/... -> study's liveUrl origin
        const liveMatch = pathname.match(/^\/_live\/([^/]+)(\/.*)?$/);
        if (liveMatch) {
          const slug = liveMatch[1];
          const restPath = (liveMatch[2] || '/') + url.search;
          const origin = await resolveLiveOrigin(slug);
          if (!origin) {
            res.statusCode = 404;
            res.end(`No liveUrl configured for study "${slug}"`);
            return;
          }
          lastLiveSlug = slug;
          proxyRequest(req, res, origin, restPath);
          return;
        }

        // Transparently proxy root-relative assets requested by a live-proxied iframe (e.g. /_next/*, /files/*, /favicon.ico)
        const isCraftLabInternal =
          pathname === '/' ||
          pathname === '/index.html' ||
          pathname.startsWith('/src/') ||
          pathname.startsWith('/@') ||
          pathname.startsWith('/node_modules/') ||
          pathname.startsWith('/api/') ||
          pathname.startsWith('/studies/') ||
          pathname.startsWith('/study-shots/');

        if (!isCraftLabInternal) {
          const referer = String(req.headers.referer || '');
          const refMatch = referer.match(/\/_live\/([^/]+)/);
          const slug = refMatch?.[1] || lastLiveSlug;
          if (slug) {
            const origin = await resolveLiveOrigin(slug);
            if (origin) {
              proxyRequest(req, res, origin, pathname + url.search);
              return;
            }
          }
        }

        // Serve study screenshots from studies/<slug>/shots/<filename>
        const shotMatch = pathname.match(/^\/study-shots\/([^/]+)\/([^/]+)$/);
        if (shotMatch && req.method === 'GET') {
          const [, slug, encodedFilename] = shotMatch;
          const filename = (() => {
            try { return decodeURIComponent(encodedFilename); } catch { return ''; }
          })();
          if (!isSafeSlug(slug) || !filename || /[\\/\0]/.test(filename) || filename === '.' || filename === '..') {
            res.statusCode = 400;
            res.end('Bad request');
            return;
          }
          try {
            const directory = path.join(await resolveStudyDirectory(slug), 'shots');
            const filePath = path.join(directory, filename);
            if (!(await statIfPresent(path.dirname(directory)))?.isDirectory() ||
                !(await statIfPresent(directory))?.isDirectory() || !(await statIfPresent(filePath))?.isFile()) {
              res.statusCode = 404;
              return res.end('Not found');
            }
            const data = await fs.readFile(filePath);
            const ext = path.extname(filePath).toLowerCase();
            res.setHeader('Content-Type', shotMimeTypes[ext] ?? 'application/octet-stream');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            if (ext === '.svg') res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
            res.end(data);
          } catch {
            res.statusCode = 404;
            res.end('Not found');
          }
          return;
        }

        const shotsListMatch = pathname.match(/^\/api\/studies\/([^/]+)\/shots$/);
        if (shotsListMatch && (req.method === 'GET' || req.method === 'POST')) {
          const slug = shotsListMatch[1];
          try {
            const directory = await resolveStudyDirectory(slug);
            const shotsDir = path.join(directory, 'shots');
            if (req.method === 'GET') {
              const exists = (await statIfPresent(directory))?.isDirectory() && (await statIfPresent(shotsDir))?.isDirectory();
              return sendJson(res, 200, { shots: exists ? await listShots(slug, shotsDir) : [] });
            }
            if (!(await statIfPresent(directory))?.isDirectory()) {
              throw new StudyRequestError(404, 'studyMissing', 'Study directory not found');
            }
            const image = parseShot(await readStudyRequest(req, Math.ceil(maxShotBytes / 3) * 4 + 4096));
            const previous = studyMutations.get(directory) ?? Promise.resolve();
            const mutation = previous.catch(() => {}).then(async () => {
              if (!(await statIfPresent(directory))?.isDirectory()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study directory not found');
              }
              const { filename, deduplicated } = await writeShot(shotsDir, image);
              sendJson(res, deduplicated ? 200 : 201, { shot: shotEntry(slug, filename), shots: await listShots(slug, shotsDir), deduplicated });
            });
            studyMutations.set(directory, mutation);
            try {
              await mutation;
            } finally {
              if (studyMutations.get(directory) === mutation) studyMutations.delete(directory);
            }
          } catch (error) {
            if (error instanceof StudyRequestError) return sendJson(res, error.status, { error: error.message, code: error.code });
            server.config.logger.error(`Shot request failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Shot request failed', code: 'requestFailed' });
          }
          return;
        }

        const verifyMatch = pathname.match(/^\/api\/studies\/([^/]+)\/verify$/);
        if (verifyMatch) {
          try {
            const directory = await resolveStudyDirectory(verifyMatch[1]);
            const manifestFile = path.join(directory, 'manifest.json');
            if (!(await statIfPresent(manifestFile))?.isFile()) {
              throw new StudyRequestError(404, 'studyMissing', 'Study not found');
            }
            const filePath = path.join(directory, 'verify.json');
            if (req.method === 'GET') return sendJson(res, 200, await readVerify(filePath));
            if (req.method !== 'PUT') return sendJson(res, 405, { error: 'Method not allowed' });
            const body = await readStudyRequest(req);
            let doc;
            try {
              doc = parseVerifyDocument(body);
            } catch (error) {
              throw new StudyRequestError(400, 'invalidVerify', (error as Error).message);
            }
            const previous = studyMutations.get(directory) ?? Promise.resolve();
            const mutation = previous.catch(() => {}).then(async () => {
              if (!(await statIfPresent(manifestFile))?.isFile()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study not found');
              }
              await writeJsonAtomic(filePath, doc);
            });
            studyMutations.set(directory, mutation);
            try {
              await mutation;
              return sendJson(res, 200, doc);
            } finally {
              if (studyMutations.get(directory) === mutation) studyMutations.delete(directory);
            }
          } catch (error) {
            if (error instanceof StudyRequestError) return sendJson(res, error.status, { error: error.message, code: error.code });
            server.config.logger.error(`Verify request failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Verify request failed', code: 'requestFailed' });
          }
        }

        const canvasMatch = pathname.match(/^\/api\/studies\/([^/]+)\/canvas$/);
        if (canvasMatch && (req.method === 'GET' || req.method === 'PUT')) {
          try {
            const directory = await resolveStudyDirectory(canvasMatch[1]);
            if (!(await statIfPresent(directory))?.isDirectory()) {
              throw new StudyRequestError(404, 'studyMissing', 'Study directory not found');
            }
            const filePath = path.join(directory, 'canvas.json');
            if (req.method === 'GET') return sendJson(res, 200, { canvas: await readJsonFile(filePath, null) });
            const body = await readStudyRequest(req);
            if (body.version !== 2 || !Array.isArray(body.pages) || !body.pages.length) {
              throw new StudyRequestError(400, 'invalidCanvas', 'Expected a version 2 canvas with pages');
            }
            delete body.camera;
            for (const page of body.pages) {
              if (page && typeof page === 'object' && !Array.isArray(page)) delete page.camera;
            }
            const previous = studyMutations.get(directory) ?? Promise.resolve();
            const mutation = previous.catch(() => {}).then(async () => {
              if (!(await statIfPresent(directory))?.isDirectory()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study directory not found');
              }
              await writeJsonAtomic(filePath, body);
              sendJson(res, 200, { canvas: body });
            });
            studyMutations.set(directory, mutation);
            try {
              await mutation;
            } finally {
              if (studyMutations.get(directory) === mutation) studyMutations.delete(directory);
            }
          } catch (error) {
            if (error instanceof StudyRequestError) return sendJson(res, error.status, { error: error.message, code: error.code });
            server.config.logger.error(`Canvas request failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Canvas request failed', code: 'requestFailed' });
          }
          return;
        }

        const studyMatch = pathname.match(/^\/api\/studies\/([^/]+)$/);
        const manifestMatch = pathname.match(/^\/api\/studies\/([^/]+)\/manifest$/);
        const create = pathname === '/api/studies' && req.method === 'POST';
        const edit = manifestMatch && req.method === 'PATCH';
        const remove = studyMatch && req.method === 'DELETE';
        if (create || edit || remove) {
          try {
            const body = remove ? {} : await readStudyRequest(req);
            const slug = create ? body.slug : (manifestMatch ?? studyMatch)?.[1];
            const directory = studyDirectory(slug);
            const filePath = path.join(directory, 'manifest.json');
            const fields = parseManifestFields(body);
            const previous = studyMutations.get(directory) ?? Promise.resolve();
            const mutation = previous.catch(() => {}).then(async () => {
              const updatedAt = new Date().toISOString().slice(0, 10);
              if (create) {
                if (!fields.title) throw new StudyRequestError(400, 'invalidTitle', 'Title is required');
                if (!fields.kind) throw new StudyRequestError(400, 'invalidField', 'Kind is required');
                const { liveUrl } = fields;
                const manifest: StudyManifest = {
                  subtitle: '', category: '', platform: '', tags: [],
                  ...fields,
                  slug: path.basename(directory),
                  title: fields.title,
                  kind: fields.kind,
                  status: fields.status || (fields.kind === 'upgrade' ? '现状诊断' : '拆解中'),
                  updatedAt,
                  views: liveUrl ? [{ id: 'live', label: 'Live', liveUrl }] : [{ id: 'overview', label: 'Overview' }],
                };
                await createStudy(directory, manifest);
                invalidateStudies(server, filePath);
                return sendJson(res, 201, { slug: manifest.slug, manifest });
              }
              if (!(await statIfPresent(directory))?.isDirectory()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study directory not found');
              }
              if (remove) {
                await fs.rm(directory, { recursive: true });
                invalidateStudies(server, filePath);
                return sendJson(res, 200, { deleted: slug });
              }
              if (!(await statIfPresent(filePath))?.isFile()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study manifest not found');
              }
              const current: StudyManifest = JSON.parse(await fs.readFile(filePath, 'utf8'));
              const manifest = { ...current, ...fields, updatedAt };
              if (fields.liveUrl !== undefined) manifest.views = syncLiveView(current.views ?? [], fields.liveUrl);
              await writeJsonAtomic(filePath, manifest);
              invalidateStudies(server, filePath);
              return sendJson(res, 200, { manifest });
            });
            studyMutations.set(directory, mutation);
            try {
              await mutation;
            } finally {
              if (studyMutations.get(directory) === mutation) studyMutations.delete(directory);
            }
          } catch (error) {
            if (error instanceof StudyRequestError) {
              return sendJson(res, error.status, { error: error.message, code: error.code });
            }
            server.config.logger.error(`Study mutation failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Study mutation failed', code: 'requestFailed' });
          }
          return;
        }

        const calloutMatch = pathname.match(/^\/api\/studies\/([^/]+)\/callouts(?:\/([^/]+))?$/);
        if (calloutMatch) {
          const [, slug, encodedId] = calloutMatch;
          const method = req.method;
          const create = method === 'POST' && !encodedId;
          const read = method === 'GET' && !encodedId;
          const replace = method === 'PUT' && !encodedId;
          if (!read && !create && !replace && !(encodedId && (method === 'PATCH' || method === 'DELETE'))) return next();
          try {
            let id: string | undefined;
            try {
              id = encodedId === undefined ? undefined : decodeURIComponent(encodedId);
            } catch {
              throw new StudyRequestError(400, 'invalidCallout', 'Invalid callout ID');
            }
            const directory = await resolveStudyDirectory(slug);
            const manifestFile = path.join(directory, 'manifest.json');
            const filePath = path.join(directory, 'callouts.json');
            if (read) return sendJson(res, 200, { callouts: await readCallouts(filePath) });

            const body = method === 'DELETE' ? {} : await readStudyRequest(req);
            const replacement = replace ? parseCalloutArray(body.callouts) : undefined;
            const fields = replace ? {} : parseCalloutFields(body, create);
            if (create) {
              if (body.id !== undefined && (typeof body.id !== 'string' || !body.id.trim())) {
                throw new StudyRequestError(400, 'invalidCallout', 'Invalid callout ID');
              }
              id = typeof body.id === 'string' ? body.id.trim() : `callout-${randomUUID()}`;
            }
            const previous = studyMutations.get(directory) ?? Promise.resolve();
            const mutation = previous.catch(() => {}).then(async () => {
              if (!(await statIfPresent(manifestFile))?.isFile()) {
                throw new StudyRequestError(404, 'studyMissing', 'Study not found');
              }
              if (replacement) {
                await writeJsonAtomic(filePath, replacement);
                return sendJson(res, 200, { callouts: replacement });
              }
              const callouts = await readCallouts(filePath);
              const index = callouts.findIndex((item) => item?.id === id);
              if (create && index !== -1) throw new StudyRequestError(409, 'calloutExists', 'Callout ID already exists');
              if (!create && index === -1) throw new StudyRequestError(404, 'calloutMissing', 'Callout not found');
              const callout = create ? { ...fields, id } : { ...callouts[index], ...fields };
              if (create) callouts.push(callout as CalloutItem);
              else if (method === 'DELETE') callouts.splice(index, 1);
              else callouts[index] = callout as CalloutItem;
              await writeJsonAtomic(filePath, callouts);
              sendJson(res, create ? 201 : 200, method === 'DELETE' ? { callouts } : { callout, callouts });
            });
            studyMutations.set(directory, mutation);
            try {
              await mutation;
            } finally {
              if (studyMutations.get(directory) === mutation) studyMutations.delete(directory);
            }
          } catch (error) {
            if (error instanceof StudyRequestError) return sendJson(res, error.status, { error: error.message, code: error.code });
            server.config.logger.error(`Callout request failed: ${error instanceof Error ? error.message : error}`);
            return sendJson(res, 500, { error: 'Callout request failed', code: 'requestFailed' });
          }
          return;
        }

        // Annotations CRUD: /api/studies/:slug/annotations(/:id)
        const annMatch = pathname.match(/^\/api\/studies\/([^/]+)\/annotations(?:\/([^/]+))?$/);
        if (annMatch) {
          const [, slug, id] = annMatch;
          if (!isSafeSlug(slug)) return sendJson(res, 400, { error: 'Invalid slug' });
          try {
            const directory = await resolveStudyDirectory(slug);
            if (!(await statIfPresent(directory))?.isDirectory() || !(await statIfPresent(path.join(directory, 'manifest.json')))?.isFile()) {
              return sendJson(res, 404, { error: 'Study not found' });
            }
            const filePath = path.join(directory, 'annotations.json');
            if (req.method === 'GET' && !id) return sendJson(res, 200, { annotations: await readAnnotations(filePath) });
            const create = req.method === 'POST' && !id;
            const remove = req.method === 'DELETE' && id;
            const patch = req.method === 'PATCH' && id;
            if (!create && !remove && !patch) return sendJson(res, 405, { error: 'Method not allowed' });
            const body = remove ? {} : JSON.parse(await readRequestBody(req));
            if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res, 400, { error: 'Invalid annotation' });
            const result = await mutateAnnotations(filePath, (annotations) => {
              if (create) {
                const anchor = sanitizeAnnotationAnchor(body.anchor);
                if (body.anchor !== undefined && !anchor) throw new AnnotationStoreError(400, 'Invalid annotation anchor');
                const now = new Date().toISOString();
                const item = {
                  id: `ann_${randomUUID()}`,
                  ...(anchor && { anchor }),
                  view: String(body.view ?? 'main'),
                  selector: String(body.selector ?? ''),
                  targetLabel: String(body.targetLabel ?? ''),
                  xPct: Number(body.xPct ?? 0.5),
                  yPct: Number(body.yPct ?? 0.5),
                  ...(body.docX !== undefined ? { docX: Number(body.docX) } : {}),
                  ...(body.docY !== undefined ? { docY: Number(body.docY) } : {}),
                  ...(body.elXPct !== undefined ? { elXPct: Number(body.elXPct) } : {}),
                  ...(body.elYPct !== undefined ? { elYPct: Number(body.elYPct) } : {}),
                  ...(body.scrollY !== undefined ? { scrollY: Number(body.scrollY) } : {}),
                  tag: String(body.tag ?? 'tweak'),
                  note: String(body.note ?? '').trim(),
                  status: 'pending',
                  resolution: '',
                  createdAt: now,
                  updatedAt: now,
                };
                if (!item.note) throw new AnnotationStoreError(400, 'Note is required');
                annotations.push(item);
                return item;
              }
              if (patch) return updateAnnotation(annotations, id, body, moveAnnotationAnchor);
              const index = annotations.findIndex((item) => item.id === id);
              if (index >= 0) annotations.splice(index, 1);
            });
            invalidateStudies(server, filePath);
            return sendJson(res, create ? 201 : 200, result);
          } catch (error) {
            if (error instanceof AnnotationStoreError || error instanceof StudyRequestError) return sendJson(res, error.status, { error: error.message });
            if (error instanceof SyntaxError) return sendJson(res, 400, { error: 'Malformed request JSON' });
            server.config.logger.error(`Annotation request failed: ${error}`);
            return sendJson(res, 500, { error: 'Annotation request failed' });
          }
        }

        next();
      });
    },
  };
}

function craftLabStudiesPlugin(): Plugin {
  const virtualId = 'virtual:craft-lab-studies';
  let build = false;

  return {
    name: 'craft-lab-studies',
    configResolved(config) { build = config.command === 'build'; },
    async resolveId(id, importer) {
      if (id === virtualId) return STUDIES_MODULE_ID;
      if (
        importer &&
        (importer.startsWith(`${normalizePath(STUDIES_DIR)}/`) || importer.startsWith(`${REAL_STUDIES_DIR}/`)) &&
        !id.startsWith('.') &&
        !id.startsWith('/') &&
        !id.startsWith('\0')
      ) {
        return this.resolve(id, path.join(ROOT_DIR, 'src', 'main.tsx'), { skipSelf: true });
      }
    },
    async load(id) {
      if (id !== STUDIES_MODULE_ID) return;
      let entries: import('node:fs').Dirent[] = [];
      try {
        entries = await fs.readdir(STUDIES_DIR, { withFileTypes: true });
      } catch {
        entries = [];
      }

      const imports: string[] = [];
      const items: string[] = [];
      const research = await buildResearchIndex(STUDIES_DIR, { verify: build });
      if (build) {
        for (const [slug, document] of Object.entries(research.documents)) {
          this.emitFile({ type: 'asset', fileName: `study-documents/${slug}.json`, source: JSON.stringify(document) });
          for (const snapshot of document.snapshots) {
            for (const name of evidenceFileNames(snapshot)) {
              const bytes = await readEvidenceFile(STUDIES_DIR, slug, snapshot.id, name);
              if (bytes) this.emitFile({ type: 'asset', fileName: `study-evidence/${slug}/${snapshot.id}/${name}`, source: bytes });
            }
          }
        }
      }
      let idx = 0;

      for (const entry of entries) {
        if (!entry.isDirectory() || !isSafeSlug(entry.name)) continue;
        const slug = entry.name;
        const dir = path.join(STUDIES_DIR, slug);
        const manifestPath = path.join(dir, 'manifest.json');
        if (!fsSync.existsSync(manifestPath)) continue;

        const mVar = `manifest_${idx}`;
        const cVar = `callouts_${idx}`;
        const aVar = `annotations_${idx}`;
        const tVar = `tokens_${idx}`;
        const canvasVar = `canvas_${idx}`;

        imports.push(`import ${mVar} from ${JSON.stringify(normalizePath(manifestPath))};`);

        const calloutsPath = path.join(dir, 'callouts.json');
        const hasCallouts = fsSync.existsSync(calloutsPath);
        if (hasCallouts && build) imports.push(`import ${cVar} from ${JSON.stringify(normalizePath(calloutsPath))};`);
        const calloutsSource = build && hasCallouts ? cVar : JSON.stringify(await readJsonFile(calloutsPath, []));

        const annotationsPath = path.join(dir, 'annotations.json');
        const hasAnnotations = fsSync.existsSync(annotationsPath);
        if (hasAnnotations && build) imports.push(`import ${aVar} from ${JSON.stringify(normalizePath(annotationsPath))};`);
        const annotationsSource = hasAnnotations && build ? aVar : JSON.stringify(await readJsonFile(annotationsPath, []));

        const tokensPath = path.join(dir, 'tokens.json');
        const hasTokens = fsSync.existsSync(tokensPath);
        if (hasTokens) imports.push(`import ${tVar} from ${JSON.stringify(normalizePath(tokensPath))};`);

        const canvasPath = path.join(dir, 'canvas.json');
        const canvas = await readJsonFile(canvasPath, null);
        if (canvas !== null && build) imports.push(`import ${canvasVar} from ${JSON.stringify(normalizePath(canvasPath))};`);
        const canvasSource = canvas === null ? 'undefined' : build ? canvasVar : JSON.stringify(canvas);
        const verify = build ? await readVerify(path.join(dir, 'verify.json')) : undefined;

        const shotsDir = path.join(dir, 'shots');
        const shots = build ? await listShots(slug, shotsDir) : [];
        if (build) {
          for (const shot of shots) {
            this.emitFile({ type: 'asset', fileName: `study-shots/${slug}/${shot.filename}`,
              source: await fs.readFile(path.join(shotsDir, shot.filename)) });
          }
        }

        const specimenPath = path.join(dir, 'specimen', 'index.tsx');
        const hasSpecimen = fsSync.existsSync(specimenPath);

        items.push(`  {
    manifest: ${mVar},
    callouts: ${calloutsSource},
    initialAnnotations: ${annotationsSource},
    initialCanvas: ${canvasSource},
    initialVerify: ${verify ? JSON.stringify(verify) : 'undefined'},
    initialShots: ${JSON.stringify(shots)},
    designSystem: ${hasTokens ? tVar : 'undefined'},
    loadSpecimen: ${
      hasSpecimen
        ? `() => import(${JSON.stringify(normalizePath(specimenPath))})`
        : `async () => ({ default: () => null })`
    },
  }`);
        idx += 1;
      }

      const summaries = { documents: Object.keys(research.documents), patterns: research.patterns, diagnostics: research.diagnostics };
      return `${imports.join('\n')}\n\nexport const studies = [\n${items.join(',\n')}\n];\nexport const research = ${JSON.stringify(summaries)};\n`;
    },
    configureServer(server) {
      server.watcher.add(STUDIES_DIR);
      const isResearchFile = (slug: string, entry: string) => slug === '_patterns' || ['teardown.md', 'pattern-memberships.json', 'evidence'].includes(entry);
      const reloadStudies = (filePath: string) => {
        const [slug, entry] = path.relative(STUDIES_DIR, filePath).split(path.sep);
        if ((!isSafeSlug(slug) && slug !== '_patterns') || ['shots', 'canvas.json', 'annotations.json', 'verify.json'].includes(entry) || filePath.endsWith('.tmp')) return;
        if (invalidateStudies(server, filePath) && entry !== 'callouts.json') {
          server.ws.send({ type: 'full-reload' });
        }
      };
      server.watcher.on('add', reloadStudies);
      server.watcher.on('unlink', reloadStudies);
      server.watcher.on('change', (filePath: string) => {
        const rel = path.relative(STUDIES_DIR, filePath);
        const [slug, fileName] = rel.split(path.sep);
        if ((!isSafeSlug(slug) && slug !== '_patterns') || filePath.endsWith('.tmp')) return;
        if (isResearchFile(slug, fileName)) reloadStudies(filePath);
        if (['manifest.json', 'annotations.json', 'callouts.json', 'canvas.json'].includes(fileName)) {
          invalidateStudies(server, filePath);
        }
      });
    },
  };
}

export default defineConfig({
  cacheDir: process.env.CRAFT_LAB_VITE_CACHE_DIR,
  define: {
    __CRAFT_LAB_VERSION__: JSON.stringify(version),
    __CRAFT_LAB_COMMIT__: JSON.stringify(resolveCommit()),
  },
  plugins: [react(), tailwindcss(), craftLabStudiesPlugin(), craftLabApiPlugin()],
  resolve: {
    alias: {
      '@craft-lab/types': path.resolve(ROOT_DIR, 'src/types.ts'),
      '@craft-lab/parallel-timers': path.resolve(ROOT_DIR, 'src/components/ParallelTimers.tsx'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4330,
    fs: {
      allow: [ROOT_DIR, STUDIES_DIR],
    },
  },
});
