import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CRAFT_LAB_ROOT } from './lib/studies-dir.mjs';

const vite = path.join(CRAFT_LAB_ROOT, 'node_modules/vite/bin/vite.js');

function build(args, env = process.env) {
  execFileSync(process.execPath, [vite, 'build', ...args], {
    cwd: CRAFT_LAB_ROOT,
    env,
    stdio: 'inherit',
  });
}

build(['--config', 'website/vite.config.ts']);

const studiesDir = mkdtempSync(path.join(os.tmpdir(), 'craft-lab-site-'));
try {
  for (const slug of ['starter-showcase', 'starter-showcase-zh']) {
    cpSync(path.join(CRAFT_LAB_ROOT, 'examples', slug), path.join(studiesDir, slug), { recursive: true });
  }
  build(['--base=/demo/', `--outDir=${path.join(CRAFT_LAB_ROOT, 'website/dist/demo')}`, '--emptyOutDir'], {
    ...process.env,
    CRAFT_LAB_STUDIES_DIR: studiesDir,
    VITE_ASSET_BASE_URL: '',
    VITE_SITE_HOME_URL: '/',
  });
} finally {
  rmSync(studiesDir, { recursive: true, force: true });
}
