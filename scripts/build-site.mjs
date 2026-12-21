import { execFileSync } from 'node:child_process';
import { copyFile, lstat, mkdir, mkdtemp, readdir, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CRAFT_LAB_ROOT } from './lib/studies-dir.mjs';
import { buildResearchIndex, evidenceFileNames } from './lib/research.mjs';

const vite = path.join(CRAFT_LAB_ROOT, 'node_modules/vite/bin/vite.js');

function build(args, env = process.env) {
  execFileSync(process.execPath, [vite, 'build', ...args], {
    cwd: CRAFT_LAB_ROOT,
    env,
    stdio: 'inherit',
  });
}

const examples = await realpath(path.join(CRAFT_LAB_ROOT, 'examples'));
const publicPattern = '_patterns/stable-timer-position.json';
const publicStudies = {
  'starter-showcase': ['tokens.json', 'verify.json', 'shots/pulse-reference.svg'],
  'starter-showcase-zh': ['tokens.json', 'verify.json', 'shots/pulse-reference-zh.svg'],
  'parallel-timers': [],
  'parallel-timers-zh': [],
};
const studyFiles = ['manifest.json', 'canvas.json', 'callouts.json', 'annotations.json', 'teardown.md', 'pattern-memberships.json', 'specimen/index.tsx'];
const snapshotIds = ['timer-paused-desktop', 'timer-paused-mobile'];
const studiesDir = await mkdtemp(path.join(os.tmpdir(), 'craft-lab-site-'));
const demoDir = path.join(CRAFT_LAB_ROOT, 'website/dist/demo');

async function copyPublicFile(relative) {
  const source = path.join(examples, relative);
  if (await realpath(source) !== source || !(await lstat(source)).isFile()) throw new Error(`Invalid public source: ${relative}`);
  const destination = path.join(studiesDir, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

try {
  await copyPublicFile(publicPattern);
  for (const [slug, extra] of Object.entries(publicStudies)) {
    const evidence = snapshotIds.flatMap((id) => ['snapshot.json', 'original.png', 'preview.webp', 'readings.json'].map((name) => `evidence/${id}/${name}`));
    await Promise.all([...studyFiles, ...extra, ...evidence].map((file) => copyPublicFile(`${slug}/${file}`)));
  }
  const research = await buildResearchIndex(studiesDir, { verify: true });
  if (research.diagnostics.length) throw new Error(research.diagnostics.map(({ path: file, message }) => `${file}: ${message}`).join('\n'));
  if (research.patterns[0]?.productCount !== 2 || Object.keys(research.documents).length !== 4) throw new Error('Incomplete public comparison');
  build(['--config', 'website/vite.config.ts']);
  build(['--base=/demo/', `--outDir=${demoDir}`, '--emptyOutDir'], {
    ...process.env,
    CRAFT_LAB_STUDIES_DIR: studiesDir,
    VITE_ASSET_BASE_URL: '',
    VITE_SITE_HOME_URL: '/',
  });
  const expected = new Set(Object.entries(research.documents).flatMap(([slug, doc]) => [
    `study-documents/${slug}.json`,
    ...doc.snapshots.flatMap((snapshot) => evidenceFileNames(snapshot).map((name) => `study-evidence/${slug}/${snapshot.id}/${name}`)),
    ...publicStudies[slug].filter((file) => file.startsWith('shots/')).map((file) => `study-shots/${slug}/${path.basename(file)}`),
  ]));
  const published = (await readdir(demoDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile()).map((entry) => path.relative(demoDir, path.join(entry.parentPath, entry.name)))
    .filter((file) => /^study-/.test(file));
  if (published.length !== expected.size || published.some((file) => !expected.has(file))) throw new Error('Unexpected public demo assets');
} finally {
  await rm(studiesDir, { recursive: true, force: true });
}
