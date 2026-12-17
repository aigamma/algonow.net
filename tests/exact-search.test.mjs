import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import handle, { config } from '../netlify/functions/search.mjs';
import { exactIndex, exactMatches, publicRows } from '../netlify/retrieval/exact.mjs';
import { buildRecords } from '../scripts/embed-atlas.mjs';
import { validateQuery } from '../netlify/retrieval/atlas.mjs';

execFileSync(process.execPath, ['scripts/build-exact.mjs']);
const get = params => handle(new Request('https://algonow.net/api/search?' + new URLSearchParams(params)));

test('direct search covers the entire published atlas and respects filter intersections', () => {
  const records = buildRecords();
  const rows = publicRows(records);
  const index = exactIndex(rows);
  assert.deepEqual(JSON.parse(readFileSync('build/atlas-exact.json', 'utf8')), rows);
  for (const { algorithm, aliases, topic, category, tier, url } of rows) {
    const args = validateQuery({ query: algorithm, topic, category, tier });
    const matches = exactMatches(index, args);
    assert.ok(matches.some(row => row.url === url), algorithm);
    assert.ok(matches.every(row => row.topic === topic && row.category === category && row.tier === tier));
    for (const alias of aliases) {
      assert.ok(exactMatches(index, { ...args, query: alias, top_k: rows.length }).some(row => row.url === url));
    }
  }
  assert.equal(exactMatches(index, { query: rows[0].algorithm, category: 'no-category', top_k: 12 }).length, 0);
});

test('exact lookup preserves meaningful symbols, prioritizes canonical names and caps matches', () => {
  const index = exactIndex([
    { algorithm: 'A', aliases: ['A*', 'A*'] },
    { algorithm: 'A*', aliases: ['A star'] },
    { algorithm: 'A+', aliases: [] },
  ]);
  const find = (query, top_k = 12) => exactMatches(index, { query, top_k }).map(r => r.algorithm);
  assert.deepEqual(find(' A* '), ['A*', 'A']);
  assert.deepEqual(find('a*', 1), ['A*']);
  assert.deepEqual(find('a   STAR'), ['A*']);
  assert.deepEqual(find('A+'), ['A+']);
  assert.deepEqual(find('A'), ['A']);
});

test('recent names work without a provider, and a semantic-only request still exercises the original path', async t => {
  let reads = 0;
  const old = globalThis.Netlify;
  globalThis.Netlify = { env: { get() { reads++; return undefined; } } };
  t.after(() => { globalThis.Netlify = old; });
  const network = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected vendor call'); });
  for (const q of ['Imai-Iri algorithm', 'Kittler-Illingworth thresholding', 'Line segment detector',
    'Radial distance simplification', 'Theil-Sen estimator']) {
    const response = await get({ q });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.ranking, 'catalog_exact');
    assert.equal(data.results[0].algorithm, q);
    assert.match(data.results[0].url, /^\/algo\/[a-z0-9-]+\/$/);
    assert.equal('source_file' in data.results[0], false);
  }
  assert.equal((await get({ q: 'x'.repeat(301) })).status, 400);
  assert.equal((await get({ q: 'A*', tier: '4' })).status, 400);
  assert.equal(reads, 0);
  assert.equal((await (await get({ q: 'Imai-Iri algorithm', mode: 'semantic' })).json()).available, false);
  assert.ok(reads > 0);
  assert.equal(network.mock.callCount(), 0);
  assert.deepEqual(config.rateLimit, { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] });
});
