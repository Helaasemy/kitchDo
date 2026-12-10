/**
 * Ask Pip prompt resolution (no Jest). Run: node scripts/pip-tests.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = mkdtempSync(join(tmpdir(), 'kdo-pip-'));

function transpile(rel, outName) {
  const source = readFileSync(join(root, rel), 'utf8')
    .replaceAll("from '@/features/catalog/search'", "from './search.mjs'")
    .replaceAll("from '@/features/catalog/types'", "from './types-stub.mjs'");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const file = join(tmpDir, outName);
  writeFileSync(file, outputText);
  return file;
}

writeFileSync(join(tmpDir, 'types-stub.mjs'), 'export {};\n');

const searchSource = readFileSync(join(root, 'src/features/catalog/search.ts'), 'utf8');
writeFileSync(
  join(tmpDir, 'search.mjs'),
  ts.transpileModule(searchSource, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText,
);

transpile('src/features/pip/resolvePrompt.ts', 'resolve.mjs');
const {
  canSubmitPrompt,
  draftFromPrompt,
  resolvePrompt,
  CATALOG_MATCH_MIN_SCORE,
} = await import(pathToFileURL(join(tmpDir, 'resolve.mjs')).href);

let passed = 0;
const test = (name, fn) => {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
};

test('short prompts cannot submit', () => {
  assert.equal(canSubmitPrompt('hi'), false);
  assert.equal(canSubmitPrompt('weekend trip packing'), true);
});

test('pasted lines become title + tasks', () => {
  const draft = draftFromPrompt('Trip\nPassport\nCharger');
  assert.equal(draft.title, 'Trip');
  assert.deepEqual(draft.tasks, ['Passport', 'Charger']);
  assert.equal(draft.frequency, 'once');
});

test('travel wish gets packing starters', () => {
  const draft = draftFromPrompt('weekend trip to Lisbon');
  assert.match(draft.title, /Lisbon|weekend/i);
  assert.ok(draft.tasks.length >= 4);
  assert.ok(draft.tasks.some((t) => /passport|pack|charger|house/i.test(t)));
});

test('strong catalog title match adopts the preset', () => {
  const catalog = {
    categories: [],
    presets: [
      {
        id: 'H01',
        category: 'home',
        group: 'home_cleaning',
        title: 'Evening kitchen reset',
        cadence: 'Daily',
        frequency: 'daily',
        searchTerms: ['dishes', 'tidy kitchen'],
        aliases: [],
        sections: [{ title: null, tasks: ['Wipe counters'] }],
        notes: [],
      },
    ],
  };
  const hit = resolvePrompt('Evening kitchen reset', catalog);
  assert.equal(hit.kind, 'catalog');
  assert.equal(hit.preset.id, 'H01');
  assert.ok(hit.score >= CATALOG_MATCH_MIN_SCORE);
});

test('unrelated wish stays a draft', () => {
  const catalog = {
    categories: [],
    presets: [
      {
        id: 'H01',
        category: 'home',
        group: 'g',
        title: 'Evening kitchen reset',
        cadence: 'Daily',
        frequency: 'daily',
        searchTerms: [],
        aliases: [],
        sections: [{ title: null, tasks: ['A'] }],
        notes: [],
      },
    ],
  };
  const hit = resolvePrompt('weekend trip packing for Lisbon', catalog);
  assert.equal(hit.kind, 'draft');
  assert.ok(hit.draft.tasks.length >= 3);
});

transpile('src/features/pip/suggestions.ts', 'suggestions.mjs');
const { suggestionsForMode } = await import(
  pathToFileURL(join(tmpDir, 'suggestions.mjs')).href
);

test('household suggestions lean home, business lean shifts', () => {
  assert.deepEqual(
    suggestionsForMode('home').map((s) => s.id),
    ['travel', 'evening', 'weekly'],
  );
  assert.deepEqual(
    suggestionsForMode('business').map((s) => s.id),
    ['close', 'open', 'prep'],
  );
});

transpile('src/features/pip/scope.ts', 'scope.mjs');
const { shouldRefusePrompt } = await import(
  pathToFileURL(join(tmpDir, 'scope.mjs')).href
);

test('math and trivia prompts are refused locally', () => {
  assert.equal(shouldRefusePrompt('10*11'), true);
  assert.equal(shouldRefusePrompt('result for 10*11'), true);
  assert.equal(shouldRefusePrompt('what is the capital of France'), true);
  assert.equal(shouldRefusePrompt('tell me a joke'), true);
});

test('checklist-shaped prompts are not refused locally', () => {
  assert.equal(shouldRefusePrompt('weekend trip packing'), false);
  assert.equal(shouldRefusePrompt('closing checklist for cafe'), false);
  assert.equal(shouldRefusePrompt('what packing list for ski trip'), false);
});

test('localized chip fills stay checklist-shaped', () => {
  assert.equal(shouldRefusePrompt('liste de bagages pour un week-end'), false);
  assert.equal(shouldRefusePrompt('Packliste fürs Wochenende'), false);
  assert.equal(shouldRefusePrompt('週末旅行の荷造りリスト'), false);
});

console.log(`${passed} passed`);
