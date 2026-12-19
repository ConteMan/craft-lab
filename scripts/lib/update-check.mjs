import { existsSync, realpathSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const cacheTtl = 24 * 60 * 60 * 1000;
const requestTimeout = 2500;
const upgradeCommands = {
  homebrew: 'brew upgrade craft-lab',
  scoop: 'scoop update craft-lab',
  npx: 'npx craft-lab@latest',
  'pnpm-global': 'pnpm add -g craft-lab@latest',
  'npm-global': 'npm install -g craft-lab@latest',
  git: 'git pull && pnpm install',
};

export function detectInstallChannel(pkgRoot, entryPath = '') {
  const paths = [pkgRoot, entryPath].flatMap((location) => {
    try {
      return [location, realpathSync(location)];
    } catch {
      return [location];
    }
  }).map((location) => location.replaceAll('\\', '/').toLowerCase());
  const matches = (pattern) => paths.some((location) => pattern.test(location));

  if (matches(/\/(?:opt\/homebrew|usr\/local\/cellar|home\/linuxbrew)\//)) return 'homebrew';
  if (matches(/(?:^|\/)scoop\/apps\/craft-lab(?:\/|$)/)) return 'scoop';
  if (matches(/(?:^|\/)(?:_npx|dlx)\//)) return 'npx';
  if (matches(/(?:^|\/)pnpm\/global\//)) return 'pnpm-global';
  if (existsSync(path.join(pkgRoot, '.git'))) return 'git';
  if (matches(/(?:^|\/)node_modules\/craft-lab(?:\/|$)/)) return 'npm-global';
  return 'npx';
}

function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-[\w.-]+)?(?:\+[\w.-]+)?$/i.exec(value.trim());
  return match ? { text: value.trim().replace(/^v/i, ''), parts: match.slice(1, 4).map(Number) } : null;
}

export function compareSemver(current, latest) {
  const left = parseVersion(current);
  const right = parseVersion(latest);
  if (!left || !right) throw new TypeError('Expected semantic versions');
  for (let index = 0; index < left.parts.length; index += 1) {
    if (left.parts[index] !== right.parts[index]) return Math.sign(left.parts[index] - right.parts[index]);
  }
  return 0;
}

export function craftLabCacheDir() {
  const base = process.platform === 'win32'
    ? process.env.LOCALAPPDATA || os.homedir()
    : process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache');
  return path.join(base, 'craft-lab');
}

async function readCache(file) {
  try {
    const cache = JSON.parse(await readFile(file, 'utf8'));
    const age = Date.now() - cache.checkedAt;
    if (age >= 0 && age < cacheTtl && (cache.latestVersion === null || parseVersion(cache.latestVersion))) return cache;
  } catch {}
  return null;
}

async function writeCache(file, latestVersion) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(temporary, JSON.stringify({ checkedAt: Date.now(), latestVersion }) + '\n');
    await rename(temporary, file);
  } catch {} finally {
    await rm(temporary, { force: true }).catch(() => {});
  }
}

async function fetchLatestVersion() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeout);
  try {
    for (const [url, field] of [
      ['https://api.github.com/repos/ConteMan/craft-lab/releases/latest', 'tag_name'],
      ['https://registry.npmjs.org/craft-lab/latest', 'version'],
    ]) {
      if (controller.signal.aborted) break;
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json', 'User-Agent': 'craft-lab-update-check' },
        });
        if (!response.ok) continue;
        const version = parseVersion((await response.json())[field]);
        if (version) return version.text;
      } catch {}
    }
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const inFlight = new Map();

export async function checkForUpdate({ force = false, currentVersion, pkgRoot, entryPath = '' }) {
  const channel = detectInstallChannel(pkgRoot, entryPath);
  const result = { currentVersion, channel, upgradeCommand: upgradeCommands[channel], latestVersion: null, updateAvailable: false };
  if (process.env.CRAFT_LAB_NO_UPDATE_CHECK === '1') return { ...result, disabled: true };

  const file = path.join(craftLabCacheDir(), 'update-check.json');
  const cache = force ? null : await readCache(file);
  let latestVersion = cache?.latestVersion ?? null;
  if (!cache) {
    let pending = force ? undefined : inFlight.get(file);
    if (!pending) {
      pending = fetchLatestVersion().then(async (latest) => {
        await writeCache(file, latest);
        return latest;
      });
      if (!force) {
        inFlight.set(file, pending);
        void pending.finally(() => inFlight.delete(file));
      }
    }
    latestVersion = await pending;
  }
  return { ...result, latestVersion, updateAvailable: latestVersion !== null && compareSemver(currentVersion, latestVersion) < 0 };
}
