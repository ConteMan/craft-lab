import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { version } from './package.json';

const ROOT_DIR = process.cwd();

function resolveCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || 'dev';
  } catch {
    return 'dev';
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
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

function isSafeSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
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
  const tmpPath = `${filePath}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  await fs.rename(tmpPath, filePath);
}

function readRequestBody(req: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: import('node:http').ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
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
  return {
    name: 'craft-lab-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        const pathname = url.pathname;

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
          const [, slug, filename] = shotMatch;
          if (!isSafeSlug(slug) || filename.includes('..') || filename.includes('/')) {
            res.statusCode = 400;
            res.end('Bad request');
            return;
          }
          const filePath = path.join(STUDIES_DIR, slug, 'shots', decodeURIComponent(filename));
          try {
            const data = await fs.readFile(filePath);
            const ext = path.extname(filePath).toLowerCase();
            const mime =
              ext === '.png'
                ? 'image/png'
                : ext === '.jpg' || ext === '.jpeg'
                  ? 'image/jpeg'
                  : ext === '.webp'
                    ? 'image/webp'
                    : ext === '.svg'
                      ? 'image/svg+xml'
                      : 'application/octet-stream';
            res.setHeader('Content-Type', mime);
            res.end(data);
          } catch {
            res.statusCode = 404;
            res.end('Not found');
          }
          return;
        }

        // List shots for a study
        const shotsListMatch = pathname.match(/^\/api\/studies\/([^/]+)\/shots$/);
        if (shotsListMatch && req.method === 'GET') {
          const slug = shotsListMatch[1];
          if (!isSafeSlug(slug)) return sendJson(res, 400, { error: 'Invalid slug' });
          const shotsDir = path.join(STUDIES_DIR, slug, 'shots');
          try {
            const entries = await fs.readdir(shotsDir);
            const images = entries
              .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f))
              .sort()
              .map((filename) => ({
                filename,
                url: `/study-shots/${slug}/${encodeURIComponent(filename)}`,
              }));
            return sendJson(res, 200, { shots: images });
          } catch {
            return sendJson(res, 200, { shots: [] });
          }
        }

        // Manifest PATCH: /api/studies/:slug/manifest (status / title / subtitle)
        const manifestMatch = pathname.match(/^\/api\/studies\/([^/]+)\/manifest$/);
        if (manifestMatch && req.method === 'PATCH') {
          const slug = manifestMatch[1];
          if (!isSafeSlug(slug)) return sendJson(res, 400, { error: 'Invalid slug' });
          const filePath = path.join(STUDIES_DIR, slug, 'manifest.json');
          const body = JSON.parse((await readRequestBody(req)) || '{}');
          const current = await readJsonFile<Record<string, unknown>>(filePath, {});
          const updated = {
            ...current,
            ...(body.status !== undefined ? { status: String(body.status).trim() } : {}),
            ...(body.statusColor !== undefined ? { statusColor: String(body.statusColor).trim() } : {}),
            ...(body.kind !== undefined ? { kind: String(body.kind).trim() } : {}),
            ...(body.version !== undefined ? { version: String(body.version).trim() } : {}),
            ...(body.liveUrl !== undefined ? { liveUrl: String(body.liveUrl).trim() } : {}),
            ...(body.sourceRepo !== undefined ? { sourceRepo: String(body.sourceRepo).trim() } : {}),
            ...(body.title !== undefined ? { title: String(body.title) } : {}),
            ...(body.subtitle !== undefined ? { subtitle: String(body.subtitle) } : {}),
            updatedAt: new Date().toISOString().slice(0, 10),
          };
          await writeJsonAtomic(filePath, updated);
          return sendJson(res, 200, { manifest: updated });
        }

        // Callouts GET / PATCH: /api/studies/:slug/callouts(/:id)
        const calloutMatch = pathname.match(/^\/api\/studies\/([^/]+)\/callouts(?:\/([^/]+))?$/);
        if (calloutMatch) {
          const [, slug, id] = calloutMatch;
          if (!isSafeSlug(slug)) return sendJson(res, 400, { error: 'Invalid slug' });
          const filePath = path.join(STUDIES_DIR, slug, 'callouts.json');

          if (req.method === 'GET' && !id) {
            const callouts = await readJsonFile<unknown[]>(filePath, []);
            return sendJson(res, 200, { callouts });
          }

          if (req.method === 'PATCH' && id) {
            const body = JSON.parse((await readRequestBody(req)) || '{}');
            const callouts = await readJsonFile<Record<string, unknown>[]>(filePath, []);
            const idx = callouts.findIndex((c) => c.id === id);
            if (idx === -1) return sendJson(res, 404, { error: 'Not found' });
            callouts[idx] = {
              ...callouts[idx],
              ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
              ...(body.note !== undefined ? { note: String(body.note).trim() } : {}),
              ...(body.placement !== undefined ? { placement: String(body.placement) } : {}),
              ...(body.layer !== undefined ? { layer: String(body.layer) } : {}),
              ...(body.layerLabel !== undefined ? { layerLabel: String(body.layerLabel) } : {}),
            };
            await writeJsonAtomic(filePath, callouts);
            return sendJson(res, 200, { callout: callouts[idx], callouts });
          }
        }

        // Annotations CRUD: /api/studies/:slug/annotations(/:id)
        const annMatch = pathname.match(/^\/api\/studies\/([^/]+)\/annotations(?:\/([^/]+))?$/);
        if (annMatch) {
          const [, slug, id] = annMatch;
          if (!isSafeSlug(slug)) return sendJson(res, 400, { error: 'Invalid slug' });
          const filePath = path.join(STUDIES_DIR, slug, 'annotations.json');

          if (req.method === 'GET' && !id) {
            const annotations = await readJsonFile<unknown[]>(filePath, []);
            return sendJson(res, 200, { annotations });
          }

          if (req.method === 'POST' && !id) {
            const body = JSON.parse((await readRequestBody(req)) || '{}');
            const annotations = await readJsonFile<Record<string, unknown>[]>(filePath, []);
            const now = new Date().toISOString();
            const item = {
              id: `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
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
            if (!item.note) return sendJson(res, 400, { error: 'Note is required' });
            annotations.push(item);
            await writeJsonAtomic(filePath, annotations);
            return sendJson(res, 201, { annotation: item, annotations });
          }

          if (req.method === 'PATCH' && id) {
            const body = JSON.parse((await readRequestBody(req)) || '{}');
            const annotations = await readJsonFile<Record<string, unknown>[]>(filePath, []);
            const idx = annotations.findIndex((a) => a.id === id);
            if (idx === -1) return sendJson(res, 404, { error: 'Not found' });
            const current = annotations[idx];
            const updated = {
              ...current,
              ...(body.tag !== undefined ? { tag: String(body.tag) } : {}),
              ...(body.note !== undefined ? { note: String(body.note) } : {}),
              ...(body.status !== undefined ? { status: String(body.status) } : {}),
              ...(body.resolution !== undefined ? { resolution: String(body.resolution) } : {}),
              updatedAt: new Date().toISOString(),
            };
            annotations[idx] = updated;
            await writeJsonAtomic(filePath, annotations);
            return sendJson(res, 200, { annotation: updated, annotations });
          }

          if (req.method === 'DELETE' && id) {
            const annotations = await readJsonFile<Record<string, unknown>[]>(filePath, []);
            const nextList = annotations.filter((a) => a.id !== id);
            await writeJsonAtomic(filePath, nextList);
            return sendJson(res, 200, { annotations: nextList });
          }
        }

        // Open local study folder or .pen file on macOS
        if (pathname === '/api/open-local' && req.method === 'POST') {
          const body = JSON.parse((await readRequestBody(req)) || '{}');
          const relPath = String(body.relativePath ?? '');
          const resolved = path.resolve(STUDIES_DIR, relPath);
          if (!resolved.startsWith(STUDIES_DIR + path.sep)) {
            return sendJson(res, 400, { error: 'Path outside studies directory' });
          }
          try {
            await fs.access(resolved);
          } catch {
            return sendJson(res, 404, { error: 'File or directory not found' });
          }
          execFile('open', [resolved], (err) => {
            if (err) sendJson(res, 500, { error: err.message });
            else sendJson(res, 200, { opened: resolved });
          });
          return;
        }

        next();
      });
    },
  };
}

function craftLabStudiesPlugin(): Plugin {
  const virtualId = 'virtual:craft-lab-studies';
  const resolvedId = '\0' + virtualId;

  return {
    name: 'craft-lab-studies',
    async resolveId(id, importer) {
      if (id === virtualId) return resolvedId;
      if (
        importer &&
        importer.startsWith(STUDIES_DIR) &&
        !id.startsWith('.') &&
        !id.startsWith('/') &&
        !id.startsWith('\0')
      ) {
        return this.resolve(id, path.join(ROOT_DIR, 'src', 'main.tsx'), { skipSelf: true });
      }
    },
    async load(id) {
      if (id !== resolvedId) return;
      let entries: import('node:fs').Dirent[] = [];
      try {
        entries = await fs.readdir(STUDIES_DIR, { withFileTypes: true });
      } catch {
        entries = [];
      }

      const imports: string[] = [];
      const items: string[] = [];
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

        imports.push(`import ${mVar} from ${JSON.stringify(manifestPath)};`);

        const calloutsPath = path.join(dir, 'callouts.json');
        const hasCallouts = fsSync.existsSync(calloutsPath);
        if (hasCallouts) imports.push(`import ${cVar} from ${JSON.stringify(calloutsPath)};`);

        const annotationsPath = path.join(dir, 'annotations.json');
        const hasAnnotations = fsSync.existsSync(annotationsPath);
        if (hasAnnotations) imports.push(`import ${aVar} from ${JSON.stringify(annotationsPath)};`);

        const tokensPath = path.join(dir, 'tokens.json');
        const hasTokens = fsSync.existsSync(tokensPath);
        if (hasTokens) imports.push(`import ${tVar} from ${JSON.stringify(tokensPath)};`);

        const specimenPath = path.join(dir, 'specimen', 'index.tsx');
        const hasSpecimen = fsSync.existsSync(specimenPath);

        items.push(`  {
    manifest: ${mVar},
    callouts: ${hasCallouts ? cVar : '[]'},
    initialAnnotations: ${hasAnnotations ? aVar : '[]'},
    designSystem: ${hasTokens ? tVar : 'undefined'},
    loadSpecimen: ${
      hasSpecimen
        ? `() => import(${JSON.stringify(specimenPath)})`
        : `async () => ({ default: () => null })`
    },
  }`);
        idx += 1;
      }

      return `${imports.join('\n')}\n\nexport const studies = [\n${items.join(',\n')}\n];\n`;
    },
    configureServer(server) {
      server.watcher.add(STUDIES_DIR);
      const reloadStudies = (filePath: string) => {
        if (!filePath.startsWith(STUDIES_DIR)) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'full-reload' });
        }
      };
      server.watcher.on('add', reloadStudies);
      server.watcher.on('unlink', reloadStudies);
    },
  };
}

export default defineConfig({
  define: {
    __CRAFT_LAB_VERSION__: JSON.stringify(version),
    __CRAFT_LAB_COMMIT__: JSON.stringify(resolveCommit()),
  },
  plugins: [react(), tailwindcss(), craftLabStudiesPlugin(), craftLabApiPlugin()],
  resolve: {
    alias: {
      '@craft-lab/types': path.resolve(ROOT_DIR, 'src/types.ts'),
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
