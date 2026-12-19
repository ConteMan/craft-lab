import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { buildResearchIndex } from './lib/research.mjs';
import { CRAFT_LAB_ROOT as root } from './lib/studies-dir.mjs';

const read = (file) => readFile(path.join(root, file), 'utf8');
const [map, routeCode, cliCode, types] = await Promise.all([
  read('docs/research-flow.md'), read('src/lib/research-routes.ts'), read('bin/craft-lab.mjs'), read('src/types.ts'),
]);
assert.ok(map.trimEnd().split('\n').length <= 150);
const names = (section) => [...section.matchAll(/^\| `([^`]+)` \|/gm)].map((match) => match[1]);
const [researchMap, reviewMap] = map.split(/^## Review /m);
const routesMap = researchMap.slice(0, researchMap.indexOf('| CLI |'));
const cliMap = researchMap.slice(researchMap.indexOf('| CLI |'));
const dispatched = cliCode.match(/const studyCommands = \[(.*?)\]/)[1].match(/'[^']+'/g).map((value) => value.slice(1, -1));
assert.deepEqual(names(cliMap).sort(), dispatched.sort(), 'CLI map drift');
const anchorUnion = types.split('export type AnnotationAnchor =')[1].split('export ')[0];
const anchors = [...anchorUnion.matchAll(/kind: '([^']+)'/g)].map((match) => match[1]);
assert.deepEqual(names(reviewMap).sort(), anchors.sort(), 'Anchor map drift');

const routeModule = ts.transpileModule(routeCode, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { readRoute } = await import(`data:text/javascript;base64,${Buffer.from(routeModule.outputText).toString('base64')}`);
const routeCases = {
  gallery: (route) => !route.study && !route.patterns,
  patterns: (route) => route.patterns && !route.pattern,
  pattern: (route) => route.pattern === 'stable-timer-position',
  canvas: (route) => route.study === 'starter-showcase' && route.canvasTarget?.calloutId === 'stable-countdown',
  teardown: (route) => route.teardown && route.params.get('section') === 'timer-states' && route.params.has('snapshot'),
};
assert.deepEqual(names(routesMap).sort(), Object.keys(routeCases).sort(), 'Route map drift');
const routeRows = [...routesMap.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|/gm)];
const routeMatchers = [...routeCode.matchAll(/path\.match\((\/.*\/)\);/g)].map((match) => match[1]);
const matched = new Set();
for (const [, name, href] of routeRows) {
  assert.ok(routeCases[name](readRoute(href)), `Invalid ${name} example: ${href}`);
  for (const pattern of routeMatchers) if (new RegExp(pattern.slice(1, -1)).test(href.split('?')[0])) matched.add(pattern);
}
assert.equal(matched.size, routeMatchers.length, 'Router includes an undocumented matcher');

const temp = await mkdtemp(path.join(os.tmpdir(), 'craft-lab-selftest-'));
const examples = path.join(root, 'examples');
const cli = (dir, ...args) => [path.join(root, 'bin/craft-lab.mjs'), '--dir', dir, ...args];
const run = (dir, ...args) => execFileSync(process.execPath, cli(dir, ...args), { encoding: 'utf8' });
const json = (dir, ...args) => JSON.parse(run(dir, ...args, '--json'));
try {
  const index = await buildResearchIndex(examples, { verify: true });
  assert.deepEqual(index.diagnostics, []);
  const { pattern } = json(examples, 'patterns', 'stable-timer-position');
  assert.equal(JSON.stringify(pattern), JSON.stringify(index.patterns[0]));
  assert.equal(json(examples, 'patterns').patterns[0].productCount, 2);
  assert.equal(pattern.members.length, 4);
  assert.notEqual(spawnSync(process.execPath, cli(examples, 'patterns', 'missing-pattern')).status, 0);
  const { research: { teardown } } = json(examples, 'context', 'starter-showcase', '--doc');
  assert.equal(teardown.snapshots.length, 2);
  assert.equal(json(examples, 'audit').diagnostics.length, 0);
  const sandbox = path.join(temp, 'examples');
  await cp(examples, sandbox, { recursive: true });
  const pulsePath = path.join(sandbox, 'starter-showcase', 'annotations.json');
  const pulseNotes = JSON.parse(await readFile(pulsePath, 'utf8'));
  const evidenceNote = pulseNotes.find((item) => item.anchor?.kind === 'evidence');
  evidenceNote.status = 'pending';
  await writeFile(pulsePath, JSON.stringify(pulseNotes));
  const { pending } = json(sandbox, 'inbox');
  const docNote = pending.find((item) => item.anchor?.kind === 'document');
  assert.ok(readRoute(docNote.href).params.has('annotation'));
  assert.ok(pending.some((item) => item.anchor?.kind === 'evidence' && readRoute(item.href).params.has('snapshot')));
  run(sandbox, 'resolve', docNote.slug, docNote.id, 'Verified by selftest');
  assert.ok(!json(sandbox, 'inbox').pending.some((item) => item.id === docNote.id && item.slug === docNote.slug));
  const records = JSON.parse(await readFile(path.join(sandbox, docNote.slug, 'annotations.json'), 'utf8'));
  assert.equal(records.find((item) => item.id === docNote.id).resolution, 'Verified by selftest');
  const empty = path.join(temp, 'new');
  run(empty, 'new', 'selftest');
  run(empty, 'init-demo');
  assert.equal(json(empty, 'audit').diagnostics.length, 0);
  assert.deepEqual(json(empty, 'patterns').patterns, []);
  console.log('Research flow map, public evidence and CLI review passed.');
} finally {
  await rm(temp, { recursive: true, force: true });
}
