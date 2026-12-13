import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { publishedSource, publishedScenariosPlugin } from '../scripts/published-scenarios.mjs';
import { SCENARIOS, LIVE_SCENARIOS } from '../src/data/engineering.js';

const path = fileURLToPath(new URL('../src/data/engineering.js', import.meta.url));
const original = readFileSync(path, 'utf8');

test('browser registry exposes only published scenario metadata', async () => {
  const plugin = publishedScenariosPlugin();
  const result = plugin.transform(original, path.replaceAll('\\', '/') + '?v=1');
  const client = await import('data:text/javascript;base64,' + Buffer.from(result.code).toString('base64'));
  assert.deepEqual(client.LIVE_SCENARIOS, LIVE_SCENARIOS);
  assert.deepEqual(client.SCENARIOS, SCENARIOS.filter(row => row.status === 'published'));
  for (const row of SCENARIOS.filter(r => r.status === 'draft')) {
    assert.equal(result.code.includes(row.slug), false);
  }
  assert.equal(plugin.transform(original, path + '.unrelated'), undefined);
  assert.equal(readFileSync(path, 'utf8'), original);
});

const fixture = row => 'export const SCENARIOS = Object.freeze([' + row + '].map(Object.freeze));';

test('an entire private catalog builds an empty client list', () => {
  const source = fixture("{ status: 'draft', title: 'private title' }");
  assert.equal(publishedSource(source), fixture(''));
});

test('a changed registry shape cannot silently expose a draft', () => {
  for (const row of ['entry', '{...entry}', '{}', "{status:'other'}",
                     "{status:'published', status:'draft'}", "{status:'published', ...entry}"]) {
    assert.throws(() => publishedSource(fixture(row)));
  }
  assert.throws(() => publishedSource('export const SCENARIOS = [];'));
});
