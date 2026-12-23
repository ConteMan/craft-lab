import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import ts from 'typescript';
import { loadConfigFromFile } from 'vite';
import { buildResearchIndex } from './lib/research.mjs';
import { CRAFT_LAB_ROOT as root } from './lib/studies-dir.mjs';
import { createEmptyVerifyDocument, parseVerifyDocument } from '../src/lib/verify-document.mjs';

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

const transpile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const wheelUrl = moduleUrl(transpile(await read('src/lib/wheelOwnership.ts')));
const wheelLayoutUrl = moduleUrl(transpile(await read('src/lib/canvasLayout.ts')));
const { specimenOwnsWheel, wheelBoxesFromComposedPath } = await import(wheelUrl);
const { zoomAtPoint } = await import(wheelLayoutUrl);
function stageFunctions(source, names) {
  const file = ts.createSourceFile('SpecimenStage.tsx', source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const found = new Map();
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && names.includes(node.name.text)) found.set(node.name.text, node.getText(file));
    ts.forEachChild(node, visit);
  };
  visit(file);
  for (const name of names) assert.ok(found.has(name), `stage wheel path missing ${name}`);
  return names.map((name) => found.get(name)).join('\n');
}
const stageSource = await read('src/components/SpecimenStage.tsx');
const { applySpecimenWheel } = await import(moduleUrl(transpile(
  `import { specimenOwnsWheel } from ${JSON.stringify(wheelUrl)};\nimport { MIN_ZOOM, zoomAtPoint } from ${JSON.stringify(wheelLayoutUrl)};\n${stageFunctions(stageSource, ['zoomCanvasAtPoint', 'applySpecimenWheel'])}\n`,
)));
const wheelBox = (fields) => ({
  overflowX: 'visible', overflowY: 'visible', clientWidth: 100, clientHeight: 100, scrollWidth: 100, scrollHeight: 100,
  specimenRoot: false, legacyOverflowAuto: false, ...fields,
});
const specimenRoot = wheelBox({
  specimenRoot: true, legacyOverflowAuto: true, clientWidth: 1000, clientHeight: 640, scrollWidth: 1000, scrollHeight: 640,
});
const nestedInner = wheelBox({ overflowX: 'auto', overflowY: 'auto', clientWidth: 300, clientHeight: 140, scrollWidth: 800, scrollHeight: 500 });
const shadowHost = wheelBox({ clientWidth: 210, clientHeight: 72, scrollWidth: 210, scrollHeight: 72 });
const shadowPort = wheelBox({ overflowX: 'auto', overflowY: 'auto', clientWidth: 210, clientHeight: 72, scrollWidth: 210, scrollHeight: 520 });
const wheelCamera = { x: 300, y: 174, zoom: 1 };
const trackedWheel = (deltaX, deltaY, fields = {}) => {
  const prevented = [];
  const event = {
    ctrlKey: false, metaKey: false, deltaX, deltaY, deltaMode: 0, cancelable: true, defaultPrevented: false,
    preventDefault() { prevented.push(true); },
    ...fields,
  };
  return { event, prevented };
};
const shadowPath = wheelBoxesFromComposedPath({ composedPath: () => [shadowPort, shadowHost, specimenRoot] }, (node) => node);
const shadow = trackedWheel(0, 69);
assert.equal(applySpecimenWheel(shadow.event, shadowPath, false, wheelCamera, 1000, 0, 0), undefined);
assert.deepEqual(shadow.prevented, []);
const nested = trackedWheel(0, 92);
const nestedPath = wheelBoxesFromComposedPath({ composedPath: () => [nestedInner, specimenRoot] }, (node) => node);
assert.equal(applySpecimenWheel(nested.event, nestedPath, false, wheelCamera, 1000, 0, 0), undefined);
assert.deepEqual(nested.prevented, []);
const hostOnly = trackedWheel(0, 69);
assert.deepEqual(applySpecimenWheel(hostOnly.event, [shadowHost, specimenRoot], false, wheelCamera, 1000, 0, 0), { x: 300, y: 105, zoom: 1 });
assert.deepEqual(hostOnly.prevented, [true]);
const drawer = trackedWheel(0, 146);
const unscrolledDrawer = wheelBox({ overflowX: 'auto', overflowY: 'auto', clientWidth: 438, clientHeight: 1209, scrollWidth: 438, scrollHeight: 1209 });
assert.deepEqual(applySpecimenWheel(drawer.event, [unscrolledDrawer, specimenRoot], false, { x: 172.545, y: 88, zoom: 1 }, 1000, 0, 0), { x: 172.545, y: -58, zoom: 1 });
assert.deepEqual(drawer.prevented, [true]);
const handed = trackedWheel(0, 69);
assert.deepEqual(applySpecimenWheel(handed.event, shadowPath, true, wheelCamera, 1000, 0, 0), { x: 300, y: 105, zoom: 1 });
assert.deepEqual(handed.prevented, [true]);
const zoomed = trackedWheel(0, -24, { ctrlKey: true });
assert.deepEqual(applySpecimenWheel(zoomed.event, shadowPath, false, wheelCamera, 1000, 12, 20), zoomAtPoint(wheelCamera, wheelCamera.zoom * Math.exp(-zoomed.event.deltaY * 1 * 0.006), 12, 20));
assert.deepEqual(zoomed.prevented, [true]);
const handled = trackedWheel(0, 85, { defaultPrevented: true });
assert.equal(applySpecimenWheel(handled.event, shadowPath, false, wheelCamera, 1000, 0, 0), undefined);
assert.deepEqual(handled.prevented, []);
const synthetic = trackedWheel(0, 87, { cancelable: false });
assert.equal(applySpecimenWheel(synthetic.event, [wheelBox(), specimenRoot], false, wheelCamera, 1000, 0, 0), undefined);
assert.deepEqual(synthetic.prevented, []);
assert.equal(specimenOwnsWheel([wheelBox({ overflowY: 'hidden', clientHeight: 72, scrollHeight: 520 }), specimenRoot], 0, 69), false);
assert.equal(specimenOwnsWheel([shadowPort], 0, 69), false);
assert.equal(specimenOwnsWheel([shadowPort, specimenRoot], 0, 0), false);
const overflowingRoot = wheelBox({ ...specimenRoot, scrollHeight: 900 });
assert.equal(specimenOwnsWheel([wheelBox(), overflowingRoot], 52, 0), true);
const { ACCENT_PRESETS, parseHex, readPreferences, savePreferences, resolveAccentTokens } =
  await import(moduleUrl(transpile(await read('src/lib/preferences.ts'))));
const preferencesStore = new Map();
const preferencesStorage = { getItem: (key) => preferencesStore.get(key) ?? null, setItem: (key, value) => preferencesStore.set(key, value) };
const defaultPreferences = { accentPreset: 'monochrome', customHex: '#4f5d75', defaultSpecimenTheme: 'light', defaultShowRulers: false, enableSnap: true };
assert.deepEqual(readPreferences(preferencesStorage), defaultPreferences);
assert.deepEqual(readPreferences({ getItem() { throw new Error('Storage unavailable'); } }), defaultPreferences);
assert.equal(parseHex('  #Ab12CD '), '#ab12cd');
for (const invalid of ['#abc', 'abcdef', '#12345678', '#gggggg', '#12345', 'red', '']) assert.equal(parseHex(invalid), null);
assert.deepEqual(ACCENT_PRESETS, {
  monochrome: { light: '#171717', dark: '#ededed' }, slate: { light: '#52778b', dark: '#8eafc2' },
  forest: { light: '#3f7a5c', dark: '#7eb899' }, amber: { light: '#a66d32', dark: '#d4a36a' }, rose: { light: '#9a5560', dark: '#d4949e' },
});
for (const [preset, colors] of Object.entries(ACCENT_PRESETS)) {
  for (const theme of ['light', 'dark']) {
    const tokens = resolveAccentTokens(preset, '#123456', theme);
    assert.equal(tokens['--cl-accent'], colors[theme]);
    if (preset === 'monochrome') {
      assert.equal(tokens['--cl-accent-text'], colors[theme]);
      assert.equal(tokens['--cl-accent-soft'], theme === 'dark' ? 'rgb(255 255 255 / 0.10)' : 'rgb(0 0 0 / 0.06)');
    } else assert.match(tokens['--cl-accent-soft'], /color-mix/);
  }
}
const customLight = resolveAccentTokens('custom', '#AABBCC', 'light');
const customDark = resolveAccentTokens('custom', '#AABBCC', 'dark');
for (const key of ['--cl-accent', '--cl-accent-soft', '--cl-accent-text']) {
  assert.match(customLight[key], /color-mix.*#aabbcc/);
  assert.match(customDark[key], /color-mix.*#aabbcc/);
  assert.notEqual(customLight[key], customDark[key]);
}
preferencesStore.set('craft-lab:show-rulers:v1', 'true');
assert.equal(readPreferences(preferencesStorage).defaultShowRulers, true);
preferencesStore.set('craft-lab-shell-theme', 'system');
preferencesStore.set('craft-lab-locale', 'en');
const customPreferences = { accentPreset: 'custom', customHex: '#123456', defaultSpecimenTheme: 'dark', defaultShowRulers: true, enableSnap: false };
savePreferences(preferencesStorage, customPreferences);
assert.deepEqual(readPreferences(preferencesStorage), customPreferences);
assert.equal(preferencesStore.get('craft-lab-shell-theme'), 'system');
assert.equal(preferencesStore.get('craft-lab-locale'), 'en');
preferencesStore.set('craft-lab-accent-preset', 'unknown');
preferencesStore.set('craft-lab-accent-custom', 'invalid');
assert.equal(readPreferences(preferencesStorage).accentPreset, 'monochrome');
assert.equal(readPreferences(preferencesStorage).customHex, defaultPreferences.customHex);
const { buildUniqueSelector } = await import(moduleUrl(transpile(await read('src/lib/annotationTarget.ts')) + '\nconst CSS = { escape: (value) => value };'));

function annotationElement(localName, parentElement, attributes = {}, textContent = '') {
  const element = {
    localName, parentElement, textContent, children: [], classList: [], id: attributes.id ?? '',
    matches(selector) {
      return selector.split(', ').some((part) => part === localName ||
        (part === '[role="button"]' && attributes.role === 'button') ||
        (part === '[data-callout]' && this.hasAttribute('data-callout')));
    },
    closest(selector) { return this.matches(selector) ? this : parentElement?.closest(selector) ?? null; },
    hasAttribute(name) { return Object.hasOwn(attributes, name); },
    getAttribute(name) { return attributes[name] ?? null; },
  };
  parentElement?.children.push(element);
  return element;
}

const specimen = annotationElement('main', null);
const snapshot = annotationElement('section', specimen, { 'data-callout': 'overview-snapshot' });
const heading = annotationElement('h2', snapshot, {}, 'Overview');
const actions = annotationElement('div', snapshot);
const firstButton = annotationElement('button', actions, {}, 'Open');
const iconWrapper = annotationElement('span', firstButton);
const icon = annotationElement('svg', iconWrapper);
const iconPath = annotationElement('path', icon);
const secondButton = annotationElement('button', actions, {}, 'Edit');
const link = annotationElement('a', actions, {}, 'History');
const linkText = annotationElement('span', link, {}, 'History');
const badge = annotationElement('span', snapshot, {}, 'Ready');
const graphic = annotationElement('svg', snapshot);
const graphicPath = annotationElement('path', graphic);
const calloutPrefix = '[data-callout="overview-snapshot"]';
const targets = new Map([
  [calloutPrefix, snapshot], [`${calloutPrefix} > h2`, heading], [`${calloutPrefix} > div > button:nth-of-type(1)`, firstButton],
  [`${calloutPrefix} > div > button:nth-of-type(2)`, secondButton], [`${calloutPrefix} > div > a`, link],
  [`${calloutPrefix} > span`, badge], [`${calloutPrefix} > svg`, graphic],
]);
Object.assign(specimen, {
  contains(element) { return element === this || (element.parentElement && this.contains(element.parentElement)); },
  querySelectorAll(selector) { return targets.has(selector) ? [targets.get(selector)] : []; },
});
for (const [hit, expected] of [[snapshot, snapshot], [heading, heading], [iconPath, firstButton], [secondButton, secondButton],
  [linkText, link], [badge, badge], [graphicPath, graphic]]) {
  const { anchor, selector } = buildUniqueSelector(hit, specimen);
  assert.equal(anchor, expected);
  assert.equal(targets.get(selector), expected, `Selector must identify the picked ${expected.localName}`);
}

const [sharedChangelog, websiteChangelog] = await Promise.all([read('src/lib/changelog.ts'), read('website/src/changelog.ts')]);
assert.match(websiteChangelog.trim(), /^export \* from ['"]\.\.\/\.\.\/src\/lib\/changelog['"];?$/, 'Website must re-export the shared changelog');
const { releases } = await import(moduleUrl(transpile(sharedChangelog)));
assert.ok(releases.length >= 5, 'About needs five recent releases');
for (const { version, summary } of releases) {
  assert.ok(summary.en?.trim() && summary['zh-CN']?.trim(), `Release ${version} must have both summaries`);
}
const layoutUrl = moduleUrl(transpile(await read('src/lib/canvasLayout.ts')));
const { clampNoteWidth, clampNoteHeight, noteSurface, parseNoteHex, resolveNoteColor, parseCanvasDocument, reorderCanvasPages, toCanvasDocument } = await import(layoutUrl);
const { applyCanvasSnapshot, captureCanvasSnapshot, createCanvasHistory, pushCanvasHistory, redoCanvasHistory, undoCanvasHistory } =
  await import(moduleUrl(transpile(await read('src/lib/canvasHistory.ts')).replace("'./canvasLayout'", JSON.stringify(layoutUrl))));
const pages = Object.freeze(['first', 'active', 'last'].map((id) => ({
  id, name: id, artboards: [], images: [], notes: [], groups: [], guides: [],
})));
assert.deepEqual(reorderCanvasPages(pages, 0, 2), [pages[1], pages[2], pages[0]]);
assert.deepEqual(reorderCanvasPages(pages, 2, 0), [pages[2], pages[0], pages[1]]);
for (const [from, to] of [[-1, 1], [0, -1], [3, 0], [0, 3], [1, 1], [0.5, 1], [0, Number.NaN]]) {
  assert.equal(reorderCanvasPages(pages, from, to), pages);
}
const emptyPages = [];
assert.equal(reorderCanvasPages(emptyPages, 0, 1), emptyPages);

const camera = { x: 120, y: -40, zoom: 0.8 };
const layout = { version: 2, activePageId: 'active', pages: [pages[0], { ...pages[1], camera }, pages[2]] };
const reorderedLayout = { ...layout, pages: reorderCanvasPages(layout.pages, 1, 2) };
assert.equal(reorderedLayout.pages[2], layout.pages[1]);
assert.equal(toCanvasDocument(reorderedLayout).activePageId, 'active');
assert.deepEqual(toCanvasDocument(reorderedLayout).pages.map(({ id }) => id), ['first', 'last', 'active']);
const beforeReorder = captureCanvasSnapshot(layout, []);
const afterReorder = captureCanvasSnapshot(reorderedLayout, []);
const reorderHistory = pushCanvasHistory(createCanvasHistory(), beforeReorder, afterReorder);
const undone = undoCanvasHistory(reorderHistory, afterReorder);
const redone = redoCanvasHistory(undone.history, undone.snapshot);
assert.deepEqual(applyCanvasSnapshot(reorderedLayout, undone.snapshot), layout);
assert.deepEqual(applyCanvasSnapshot(layout, redone.snapshot), reorderedLayout);

assert.deepEqual([120, 216.8, 900].map(clampNoteWidth), [180, 217, 640]);
assert.deepEqual([0, 125.4, 900].map(clampNoteHeight), [88, 125, 720]);
assert.equal(parseNoteHex('#1ab23F'), '#1AB23F');
for (const invalid of ['#abcd', '#badhex', 'FFFFFF', '#000000\n', null, 123456]) assert.equal(parseNoteHex(invalid), undefined);
assert.equal(resolveNoteColor('mint', 'invalid'), 'var(--cl-success)');
assert.equal(noteSurface(resolveNoteColor()), 'var(--cl-surface-solid)');
assert.equal(noteSurface(resolveNoteColor('mint', '#1ab23f')), 'color-mix(in srgb, #1AB23F 9%, var(--cl-surface-solid))');
const legacyNote = { id: 'test-note', x: 7, y: 11, width: 240, title: 'Card', body: 'Description', tone: 'warm' };
const resizedNote = { ...legacyNote, width: 320, height: 145, color: '#1AB23F' };
const noteLayout = { ...layout, pages: [{ ...layout.pages[0], notes: [resizedNote, { ...legacyNote, id: 'legacy' }] }, ...layout.pages.slice(1)] };
const noteDocument = toCanvasDocument(noteLayout);
const noteManifest = JSON.parse(await read('examples/starter-showcase/manifest.json'));
const savedNotes = parseCanvasDocument(JSON.parse(JSON.stringify(noteDocument)), noteManifest).pages[0].notes;
assert.deepEqual(savedNotes, noteLayout.pages[0].notes, 'Fixed size and custom note color survive a canvas round trip');

async function checkStudyPersistence(directory) {
  const previousDirectory = process.env.CRAFT_LAB_STUDIES_DIR;
  let config;
  try {
    process.env.CRAFT_LAB_STUDIES_DIR = directory;
    config = await loadConfigFromFile({ command: 'serve', mode: 'development' }, path.join(root, 'vite.config.ts'), root, 'silent', undefined, 'runner');
  } finally {
    if (previousDirectory === undefined) delete process.env.CRAFT_LAB_STUDIES_DIR;
    else process.env.CRAFT_LAB_STUDIES_DIR = previousDirectory;
  }
  const plugin = config.config.plugins.find((entry) => entry.name === 'craft-lab-api');
  let middleware;
  plugin.configureServer({ middlewares: { use: (handler) => { middleware = handler; } }, config: { logger: console },
    moduleGraph: { onFileChange() {}, getModuleById() {} } });
  const slug = 'starter-showcase';
  async function request(method, resource, body, expectedStatus = 200) {
    const req = Object.assign(Readable.from(body === undefined ? [] : [JSON.stringify(body)]), { method, url: `/api/studies/${slug}/${resource}` });
    const res = { setHeader() {}, end(payload) { this.body = JSON.parse(payload); } };
    await middleware(req, res, () => assert.fail(`Missing handler for ${method} ${resource}`));
    assert.equal(res.statusCode, expectedStatus, JSON.stringify(res.body));
    return res.body;
  }
  await request('PUT', 'canvas', noteDocument);
  const { canvas } = await request('GET', 'canvas');
  assert.deepEqual(parseCanvasDocument(canvas, noteManifest).pages[0].notes, savedNotes);

  const { callouts: original } = await request('GET', 'callouts');
  const { callout: created } = await request('POST', 'callouts', {
    selector: '#note-target', layer: 'notes', title: resizedNote.title, note: resizedNote.body,
    accent: resizedNote.color, cardWidth: resizedNote.width, cardHeight: resizedNote.height,
  }, 201);
  assert.deepEqual([created.cardWidth, created.cardHeight, created.accent], [320, 145, '#1AB23F']);
  const resource = `callouts/${created.id}`;
  const { callout: resized, callouts } = await request('PATCH', resource, { cardWidth: 180, cardHeight: 720, accent: '#89ABCD' });
  assert.deepEqual(resized, { ...created, cardWidth: 180, cardHeight: 720, accent: '#89ABCD' });
  await request('PATCH', resource, { cardWidth: 179 }, 400);
  await request('PUT', 'callouts', { callouts: [{ ...resized, cardHeight: 721 }] }, 400);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, slug, 'callouts.json'), 'utf8')), callouts);

  const { callout: fitted } = await request('PATCH', resource, { cardHeight: null });
  assert.equal(Object.hasOwn(fitted, 'cardHeight'), false);
  assert.deepEqual([fitted.cardWidth, fitted.accent], [180, '#89ABCD']);
  const attachedLayout = { ...noteLayout, pages: [{ ...noteLayout.pages[0], notes: savedNotes.slice(1) }, ...noteLayout.pages.slice(1)] };
  const beforeAttach = captureCanvasSnapshot(noteLayout, original);
  const afterAttach = captureCanvasSnapshot(attachedLayout, [...original, created]);
  const attachHistory = pushCanvasHistory(createCanvasHistory(), beforeAttach, afterAttach);
  const beforeResize = afterAttach;
  const afterResize = captureCanvasSnapshot(attachedLayout, callouts);
  const resizeHistory = pushCanvasHistory(attachHistory, beforeResize, afterResize);
  const undoResize = undoCanvasHistory(resizeHistory, afterResize);
  const undoAttach = undoCanvasHistory(undoResize.history, undoResize.snapshot);
  assert.deepEqual(applyCanvasSnapshot(attachedLayout, undoAttach.snapshot).pages[0].notes, savedNotes);
  const redoResize = redoCanvasHistory(undoResize.history, undoResize.snapshot);
  await request('PUT', 'callouts', { callouts: redoResize.snapshot.callouts });
  assert.deepEqual((await request('GET', 'callouts')).callouts, callouts);

  const freeAnchor = { kind: 'canvas', pageId: 'active', x: 10, y: 20 };
  const imageAnchor = { kind: 'node', nodeType: 'image', pageId: 'active', nodeId: 'image', nodeTitle: 'Reference', xPct: 0.1, yPct: 0.2 };
  const { annotation: freePin } = await request('POST', 'annotations', { note: 'Free pin', anchor: freeAnchor }, 201);
  const { annotation: imagePin } = await request('POST', 'annotations', { note: 'Image pin', anchor: imageAnchor }, 201);
  const freePath = `annotations/${freePin.id}`;
  const imagePath = `annotations/${imagePin.id}`;
  const movedFreeAnchor = { ...freeAnchor, x: -120.25, y: 400.5 };
  const { annotation: movedFreePin } = await request('PATCH', freePath, { anchor: movedFreeAnchor, expectedUpdatedAt: freePin.updatedAt });
  const movedImageAnchor = { ...imageAnchor, xPct: 0.75, yPct: 1 };
  const { annotation: movedImagePin } = await request('PATCH', imagePath, { anchor: { ...movedImageAnchor, yPct: 1.4, nodeTitle: 'Ignored' } });
  assert.deepEqual(movedFreePin, { ...freePin, anchor: movedFreeAnchor, updatedAt: movedFreePin.updatedAt });
  assert.deepEqual(movedImagePin, { ...imagePin, anchor: movedImageAnchor, xPct: 0.75, yPct: 1, updatedAt: movedImagePin.updatedAt });
  assert.ok(movedFreePin.updatedAt > freePin.updatedAt);
  await request('PATCH', freePath, { anchor: freeAnchor, expectedUpdatedAt: freePin.updatedAt }, 409);
  for (const anchor of [null, { ...freeAnchor, x: '10' }, { ...freeAnchor, pageId: 'other' }, imageAnchor]) {
    await request('PATCH', freePath, { anchor }, 400);
  }
  for (const anchor of [{ ...imageAnchor, nodeId: 'other' }, { ...imageAnchor, yPct: undefined }]) {
    await request('PATCH', imagePath, { anchor }, 400);
  }
  const { annotations } = await request('GET', 'annotations');
  assert.deepEqual(annotations.filter(({ id }) => id === freePin.id || id === imagePin.id), [movedFreePin, movedImagePin]);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, slug, 'annotations.json'), 'utf8')), annotations);
}

const routeUrl = moduleUrl(transpile(routeCode.replace('import.meta.env.BASE_URL', "'/'")));
const { readRoute } = await import(routeUrl);
const patternCode = await read('src/lib/patternCanvas.ts');
const { buildPatternCanvas, patternGroupId, patternNoteId, patternImageId } = await import(moduleUrl(transpile(patternCode).replace("'./research-routes'", JSON.stringify(routeUrl))));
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
  for (const locale of ['en', 'zh-CN']) {
    const canvas = buildPatternCanvas(pattern, locale, index.documents);
    const page = canvas.study.initialCanvas.pages[0];
    assert.equal(canvas.members.length, pattern.productCount);
    assert.equal(new Set(canvas.members.map((member) => member.productId)).size, pattern.productCount);
    assert.ok(canvas.members.every((member) => member.locale === locale));
    assert.equal(page.groups.length, pattern.productCount);
    assert.equal(page.notes.length, pattern.productCount * pattern.dimensions.length);
    assert.equal(page.images.length, 4);
    const ids = [...page.groups, ...page.notes, ...page.images].map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length);
    for (const member of canvas.members) {
      const group = page.groups.find(({ id }) => id === patternGroupId(member));
      assert.ok(group);
      for (const dimension of pattern.dimensions) assert.ok(page.notes.some(({ id }) => id === patternNoteId(member, dimension.id)));
      for (const snapshot of index.documents[member.slug].snapshots) {
        const id = patternImageId(member, snapshot.id);
        const node = page.images.find((image) => image.id === id);
        assert.ok(node && node.url.endsWith(`/${snapshot.id}/${snapshot.image.file}`));
        assert.equal(canvas.evidence[id].slug, member.slug);
        assert.equal(canvas.evidence[id].snapshot.image.sha256, snapshot.image.sha256);
        assert.ok(node.x >= group.x && node.x + node.width <= group.x + group.width);
      }
    }
  }
  assert.notEqual(spawnSync(process.execPath, cli(examples, 'patterns', 'missing-pattern')).status, 0);
  const { research: { teardown } } = json(examples, 'context', 'starter-showcase', '--doc');
  assert.equal(teardown.snapshots.length, 2);
  assert.equal(json(examples, 'audit').diagnostics.length, 0);
  const sandbox = path.join(temp, 'examples');
  await cp(examples, sandbox, { recursive: true });
  await checkStudyPersistence(sandbox);
  await cp(path.join(examples, 'starter-showcase'), path.join(sandbox, 'starter-showcase'), { recursive: true });
  for (const [slug, heading] of [['starter-showcase', 'Differences and follow-up'], ['starter-showcase-zh', '差异与待跟进']]) {
    const doc = parseVerifyDocument(JSON.parse(await read(`examples/${slug}/verify.json`)));
    const manifest = JSON.parse(await read(`examples/${slug}/manifest.json`));
    const canvas = JSON.parse(await read(`examples/${slug}/canvas.json`));
    const [entry] = doc.entries;
    assert.ok(manifest.views.some(({ id }) => id === entry.viewId));
    assert.ok(canvas.pages.some(({ artboards }) => artboards.some(({ id, viewId }) => id === entry.artboardId && viewId === entry.viewId)));
    await read(`examples/${slug}/shots/${entry.actual.file}`);
    const report = json(examples, 'verify', slug);
    assert.deepEqual(report.entries, doc.entries);
    assert.deepEqual(report.stats, { entryCount: 1, total: 3, aligned: 1, diff: 1, followup: 1 });
    assert.deepEqual(report.outstanding.map(({ status }) => status), ['diff', 'followup']);
    assert.ok(run(examples, 'verify', slug, '--markdown').includes(`## ${heading}`));
    for (const actual of [{ kind: 'shot', file: '../outside.svg' }, { kind: 'url', url: 'javascript:alert(1)' }, { kind: 'url', url: 'https://user:secret@example.com' }]) {
      assert.throws(() => parseVerifyDocument({ ...doc, entries: [{ ...entry, actual }] }), /Invalid verify.json/);
    }
    const canvasPath = path.join(sandbox, slug, 'canvas.json');
    const verifyPath = path.join(sandbox, slug, 'verify.json');
    const verifyOnlyShot = 'verify-only.svg';
    await writeFile(path.join(sandbox, slug, 'shots', verifyOnlyShot), await read(`examples/${slug}/shots/${entry.actual.file}`));
    await writeFile(verifyPath, JSON.stringify({ ...doc, entries: [{ ...entry, actual: { kind: 'shot', file: verifyOnlyShot } }] }));
    assert.ok(!(await readFile(canvasPath, 'utf8')).includes(verifyOnlyShot));
    assert.ok(!json(sandbox, 'audit').studies.find((study) => study.slug === slug).unusedShots.some((shot) => shot.path.endsWith(verifyOnlyShot)));
    await writeFile(verifyPath, JSON.stringify({ ...doc, entries: [entry, entry] }));
    assert.notEqual(spawnSync(process.execPath, cli(sandbox, 'verify', slug, '--json')).status, 0);
  }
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
  const emptyReport = spawnSync(process.execPath, cli(empty, 'verify', 'selftest', '--json'), { encoding: 'utf8' });
  assert.equal(emptyReport.status, 0);
  assert.match(emptyReport.stderr, /no verify\.json yet/);
  const { schemaVersion, entries, stats } = JSON.parse(emptyReport.stdout);
  assert.deepEqual({ schemaVersion, entries }, createEmptyVerifyDocument());
  assert.deepEqual(stats, { entryCount: 0, total: 0, aligned: 0, diff: 0, followup: 0 });
  run(empty, 'init-demo');
  assert.equal(json(empty, 'audit').diagnostics.length, 0);
  assert.deepEqual(json(empty, 'patterns').patterns, []);
  console.log('Global preferences and accent tokens, page reordering and history, annotation target selection and pin persistence, research flow map, native comparison canvas, public evidence, CLI review, Verify, and stage wheel disposition passed.');
} finally {
  await rm(temp, { recursive: true, force: true });
}
