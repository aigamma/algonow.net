// After npm run build, run node scripts/qa/traffic.mjs to audit all public HTML.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { LIVE_SCENARIOS } from '../../src/data/engineering.js';
import { LIVE_PUZZLES } from '../../src/data/puzzles.js';
import { atlasGroup, categories } from '../../public/stats/traffic.js';

const expected = new Map([
  ['index.html', 'Home'], ['legacy/index.html', 'Legacy lessons'],
  ['atlas/index.html', 'Atlas'], ['stats/index.html', 'Stats'],
  ...LIVE_SCENARIOS.map(s => [s.html, 'AI scenarios']),
  ...LIVE_PUZZLES.map(p => [p.html, 'Legacy lessons']),
]);
const atlas = new Map([
  ['algo', 'Algorithms'], ['problem', 'Problems'], ['topic', 'Topics'], ['category', 'Categories'],
]);
const seen = new Set();
let pages = 0;
let redirects = 0;
for (const file of readdirSync('dist', { recursive: true })) {
  if (!file.endsWith('.html')) continue;
  const name = file.replaceAll('\\', '/');
  const html = readFileSync('dist/' + file, 'utf8');
  const scripts = html.match(/<script\b[^>]*src="\/stats\/track\.js"[^>]*>/g) ?? [];
  if (name === '404.html' || /<meta http-equiv="refresh"/i.test(html)) {
    assert.equal(scripts.length, 0, name);
    if (name !== '404.html') redirects++;
    continue;
  }
  const label = expected.get(name) ?? atlas.get(name.split('/')[0]);
  assert.ok(categories.has(label), 'Unclassified page ' + name);
  assert.equal(scripts.length, 1, name);
  const embedded = scripts[0].match(/data-page-group="([^"]+)"/)?.[1];
  assert.equal(embedded ?? atlasGroup('/' + name), label, name);
  assert.ok(scripts[0].includes('type="module"'), name);
  if (name === 'index.html' || name === 'legacy/index.html' || atlas.has(name.split('/')[0])) {
    assert.ok(html.includes('href="/stats/">Stats</a>'), name);
  }
  expected.delete(name);
  seen.add(label);
  pages++;
}
assert.deepEqual([...expected.keys()], []);
assert.deepEqual(seen, categories);
console.log('PASS traffic coverage:', pages, 'pages in', seen.size, 'groups,', redirects, 'redirects skipped');
