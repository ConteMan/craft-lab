#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { CRAFT_LAB_ROOT, resolveStudiesDir } from '../scripts/lib/studies-dir.mjs';
import { checkForUpdate, craftLabCacheDir } from '../scripts/lib/update-check.mjs';

const pkgRoot = CRAFT_LAB_ROOT;
const entryPath = process.argv[1];
const { version } = JSON.parse(readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
const cwd = process.cwd();
const updateOptions = { currentVersion: version, pkgRoot, entryPath };
const studyCommands = ['init-demo', 'new', 'context', 'patterns', 'inbox', 'resolve', 'audit', 'verify'];

function help() {
  console.log(`Craft Lab v${version}

Usage: craft-lab [command] [options]

  dev [--port 4330] [--host 127.0.0.1]  Start the workbench (default)
  init-demo [--force]                    Import the bundled Starter Showcase
  new <slug> [title] [options]           Create a study or upgrade project
  context [slug] [--doc] [--json]        Read study context and optional teardown
  patterns [id] [--json]                Compare independent products and trace findings
  inbox [--json]                         List pending annotations
  resolve <slug> <id> <resolution>       Resolve an annotation
  audit [--json] [--prune-unused]        Audit study assets
  verify <slug> [--json | --markdown]   Export design and implementation verification
  upgrade [--check]                     Check for or install an update
  -v, --version                          Display version
  -h, --help                             Display help

  --dir <path>                           Choose the studies directory
                                         (default: ./studies outside the package root)

Set CRAFT_LAB_NO_UPDATE_CHECK=1 to disable update checks.
https://craftlab.conteman.com`);
}

function takeOption(args, name) {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(`${name}=`));
  if (index === -1) return undefined;
  const flag = args[index];
  const value = flag === name ? args[index + 1] : flag.slice(name.length + 1);
  if (!value || value.startsWith('--')) throw new Error(`${name} requires a value`);
  args.splice(index, flag === name ? 2 : 1);
  return value;
}

function studiesDirectory(dir) {
  const configured = dir ?? (process.env.CRAFT_LAB_STUDIES_DIR || undefined);
  if (configured) return path.resolve(cwd, configured);
  if (realpathSync(cwd) !== realpathSync(pkgRoot)) return path.resolve(cwd, 'studies');
  return resolveStudiesDir();
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    const forward = (signal) => child.kill(signal);
    const onInterrupt = () => forward('SIGINT');
    const onTerminate = () => forward('SIGTERM');
    process.on('SIGINT', onInterrupt);
    process.on('SIGTERM', onTerminate);
    const cleanup = () => {
      process.off('SIGINT', onInterrupt);
      process.off('SIGTERM', onTerminate);
    };
    child.once('error', (error) => { cleanup(); reject(error); });
    child.once('exit', (code, signal) => { cleanup(); resolve(code ?? (signal === 'SIGINT' ? 130 : 1)); });
  });
}

async function upgrade(args) {
  if (args.some((arg) => arg !== '--check')) throw new Error('Usage: craft-lab upgrade [--check]');
  const update = await checkForUpdate({ ...updateOptions, force: true });
  console.log(`Craft Lab: v${version} → ${update.latestVersion ? `v${update.latestVersion}` : 'unavailable'}`);
  console.log(`Channel: ${update.channel} · ${update.upgradeCommand}`);
  if (update.disabled) console.log('Update checks are disabled.');
  else if (!update.latestVersion) console.log('Could not check for updates.');
  else if (!update.updateAvailable) console.log('Already up to date.');
  if (args.includes('--check') || !update.updateAvailable || ['git', 'npx'].includes(update.channel)) return 0;
  if (process.platform === 'win32') return run(update.upgradeCommand, [], { shell: true });
  const [command, ...commandArgs] = update.upgradeCommand.split(' ');
  return run(command, commandArgs);
}

async function main(args) {
  const dir = takeOption(args, '--dir');
  if (args.includes('--help') || args.includes('-h')) { help(); return 0; }
  if (args[0] === '--version' || args[0] === '-v') { console.log(version); return 0; }
  const command = args[0] && !args[0].startsWith('-') ? args.shift() : 'dev';
  if (command === 'upgrade') return upgrade(args);

  const studiesDir = studiesDirectory(dir);
  const env = { ...process.env, CRAFT_LAB_STUDIES_DIR: studiesDir };
  if (command === 'dev') {
    const port = takeOption(args, '--port') ?? '4330';
    const host = takeOption(args, '--host') ?? '127.0.0.1';
    if (args.length) throw new Error(`Unknown dev option: ${args[0]}`);
    if (!/^\d+$/.test(port) || Number(port) > 65535 || Number(port) === 0) throw new Error('Invalid port');
    mkdirSync(studiesDir, { recursive: true });
    const cacheKey = createHash('sha256').update(`${pkgRoot}\0${studiesDir}`).digest('hex').slice(0, 24);
    const require = createRequire(import.meta.url);
    const vite = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
    const server = run(process.execPath, [vite, '--config', path.join(pkgRoot, 'vite.config.ts'),
      '--configLoader', 'runner', '--host', host, '--port', port, '--clearScreen', 'false'], {
      cwd: pkgRoot,
      env: { ...env, CRAFT_LAB_ENTRY_PATH: entryPath, CRAFT_LAB_VITE_CACHE_DIR: path.join(craftLabCacheDir(), 'vite', cacheKey) },
    });
    void checkForUpdate(updateOptions).then((update) => {
      if (update.updateAvailable) console.log(`Craft Lab v${version} → v${update.latestVersion} · ${update.upgradeCommand}`);
    }).catch(() => {});
    return server;
  }
  if (!studyCommands.includes(command)) throw new Error(`Unknown command: ${command}. See craft-lab --help.`);
  return run(process.execPath, [path.join(pkgRoot, 'scripts', `study-${command}.mjs`), ...args], { cwd: pkgRoot, env });
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`Craft Lab: ${error.message}`);
  process.exitCode = 1;
}
