/**
 * First-run helpers (no Jest). Run: node scripts/onboarding-tests.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = mkdtempSync(join(tmpdir(), 'kdo-onboarding-'));

function load(rel) {
  const source = readFileSync(join(root, rel), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const file = join(tmpDir, rel.replaceAll('/', '_'));
  writeFileSync(file, outputText);
  return import(pathToFileURL(file).href);
}

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`ok - ${name}`);
};

const { onboardingPhase, isFirstRunComplete, withLocalTutorialPending } = await load(
  'src/features/onboarding/phase.ts',
);
const { starterPresets } = await load('src/features/onboarding/starterPresets.ts');
const {
  TUTORIAL_STEPS,
  isTemplateEditorPath,
  isTodayPath,
  tutorialIndexAfterPath,
} = await load('src/features/onboarding/tutorial.ts');

function preset(id, category) {
  return {
    id,
    category,
    group: 'g',
    title: id,
    cadence: 'Daily',
    frequency: 'daily',
    searchTerms: [],
    aliases: [],
    sections: [],
    notes: [],
  };
}

function catalog({ featuredHome = [], featuredKitchen = [], presets = [] } = {}) {
  return {
    source: 'test',
    categories: [
      { key: 'home', label: 'Home', icon: 'h', featured: featuredHome, groups: [] },
      { key: 'kitchen', label: 'Kitchen', icon: 'k', featured: featuredKitchen, groups: [] },
    ],
    presets,
  };
}

await test('fork is the start-own / join chooser', () => {
  assert.equal(
    onboardingPhase({
      fork: 'choose',
      createStep: 'type',
    }),
    'fork',
  );
});

await test('start-own opens household or business, then names', () => {
  assert.equal(
    onboardingPhase({
      fork: 'create',
      createStep: 'type',
    }),
    'type',
  );
  assert.equal(
    onboardingPhase({
      fork: 'create',
      createStep: 'names',
    }),
    'names',
  );
});

await test('kitchen complete is past first-run even if the tick tutorial is still on', () => {
  assert.equal(isFirstRunComplete({ completed: true }), true);
  assert.equal(isFirstRunComplete({ completed: true, tutorialPending: true }), true);
  assert.equal(isFirstRunComplete({ completed: true, tutorialPending: false }), true);
  assert.equal(isFirstRunComplete({ completed: false, tutorialPending: true }), false);
  assert.equal(isFirstRunComplete(null), false);
});

await test('keeps tutorialPending only for the kitchen just created on this device', () => {
  assert.equal(
    withLocalTutorialPending(
      { kitchenId: 'k1' },
      { kitchenId: 'k1', tutorialPending: true, tutorialItemId: 't1' },
    ),
    true,
  );
  assert.equal(
    withLocalTutorialPending(
      { kitchenId: 'k2' },
      { kitchenId: 'k1', tutorialPending: true, tutorialItemId: 't1' },
    ),
    false,
  );
  assert.equal(
    withLocalTutorialPending({ kitchenId: 'k1' }, { kitchenId: 'k1' }),
    false,
  );
  assert.equal(withLocalTutorialPending({ kitchenId: 'k1' }, null), false);
});

await test('one starter list is the first featured preset for the kitchen mode', () => {
  const data = catalog({
    featuredHome: ['H02', 'H03', 'H12'],
    featuredKitchen: ['B02', 'B03', 'B04'],
    presets: [
      preset('H02', 'home'),
      preset('H03', 'home'),
      preset('H12', 'home'),
      preset('B02', 'kitchen'),
      preset('B03', 'kitchen'),
      preset('B04', 'kitchen'),
    ],
  });
  assert.deepEqual(
    starterPresets(data, 'home', 1).map((p) => p.id),
    ['H02'],
  );
  assert.deepEqual(
    starterPresets(data, 'business', 1).map((p) => p.id),
    ['B02'],
  );
});

await test('missing featured ids are skipped and the same category fills the rest', () => {
  const data = catalog({
    featuredHome: ['gone', 'H02'],
    presets: [preset('H99', 'home'), preset('H02', 'home'), preset('B02', 'kitchen')],
  });
  assert.deepEqual(
    starterPresets(data, 'home').map((p) => p.id),
    ['H02', 'H99'],
  );
});

await test('empty catalog yields no starter presets', () => {
  assert.deepEqual(starterPresets(catalog(), 'home'), []);
});

await test('coach-mark order is templates → create → add → assign → today', () => {
  assert.deepEqual(
    TUTORIAL_STEPS.map((step) => step.id),
    ['templatesTab', 'createList', 'addTask', 'assign', 'todayTab'],
  );
});

await test('editor path is a list builder, not the catalog or the templates tab', () => {
  assert.equal(isTemplateEditorPath('/templates'), false);
  assert.equal(isTemplateEditorPath('/templates/catalog'), false);
  assert.equal(isTemplateEditorPath('/templates/new'), true);
  assert.equal(isTemplateEditorPath('/templates/abc'), true);
  assert.equal(isTemplateEditorPath('/templates/abc/hub'), true);
  assert.equal(isTodayPath('/today'), true);
  assert.equal(isTodayPath('/templates'), false);
});

await test('tapping through a highlighted screen advances the overlay', () => {
  assert.equal(tutorialIndexAfterPath('templatesTab', '/templates'), 1);
  assert.equal(tutorialIndexAfterPath('createList', '/templates'), null);
  assert.equal(tutorialIndexAfterPath('createList', '/templates/new'), 2);
  assert.equal(tutorialIndexAfterPath('addTask', '/templates/abc'), null);
  assert.equal(tutorialIndexAfterPath('assign', '/today'), 4);
  assert.equal(tutorialIndexAfterPath('todayTab', '/today'), null);
});

console.log(`${passed} passed`);
