import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAGE_ONLY_FIELDS, publishedSource, publishedScenariosPlugin, recordSource, scenarioRecordModule } from '../scripts/published-scenarios.mjs';
import { SCENARIOS, LIVE_SCENARIOS, scenarioPaths } from '../src/data/engineering.js';

const path = fileURLToPath(new URL('../src/data/engineering.js', import.meta.url));
const metaUrl = new URL('../src/data/engineering-meta.js', import.meta.url).href;
const original = readFileSync(path, 'utf8');
// A module made of source text, loaded as the browser would get it. The
// registry's one relative import has to be absolute for that.
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code.replaceAll("'./engineering-meta.js'", JSON.stringify(metaUrl))).toString('base64'));
const withoutPageFields = (row) => Object.fromEntries(Object.entries(row).filter(([key]) => !PAGE_ONLY_FIELDS.includes(key)));
// A summary that reads the same inside any string literal: no quote and no backslash.
const plain = (text) => !/['"\\`]/.test(text);

test('browser registry exposes only published scenario metadata', async () => {
  const plugin = publishedScenariosPlugin();
  const result = plugin.transform(original, path.replaceAll('\\', '/') + '?v=1');
  const client = await load(result.code);
  assert.deepEqual(client.LIVE_SCENARIOS, LIVE_SCENARIOS.map(withoutPageFields));
  assert.deepEqual(client.SCENARIOS, SCENARIOS.filter(row => row.status === 'published').map(withoutPageFields));
  for (const row of SCENARIOS.filter(r => r.status === 'draft')) {
    assert.equal(result.code.includes(row.slug), false);
  }
  assert.equal(plugin.transform(original, path + '.unrelated'), undefined);
  assert.equal(readFileSync(path, 'utf8'), original);
});

test('the catalog that Home downloads carries what its cards show, and no summary', async () => {
  assert.deepEqual(PAGE_ONLY_FIELDS, ['summary', 'pageTitle']);
  const code = publishedSource(original);
  const client = await load(code);
  for (const row of client.SCENARIOS) {
    assert.deepEqual([typeof row.summary, typeof row.pageTitle], ['undefined', 'undefined'], row.slug);
    for (const key of ['slug', 'title', 'description', 'track', 'difficulty']) assert.equal(typeof row[key], 'string', `${row.slug}: ${key}`);
    assert.ok(Array.isArray(row.skills) && row.skills.length >= 1 && Number.isInteger(row.durationMinutes), row.slug);
    assert.ok(Object.isFrozen(row));
  }
  const checked = SCENARIOS.filter(row => row.status === 'published' && plain(row.summary));
  assert.ok(checked.length >= 10, `${checked.length} published summaries without a quote to look for`);
  for (const row of checked) {
    assert.ok(original.includes(row.summary), `${row.slug}: the summary is in the registry as written`);
    assert.equal(code.includes(row.summary), false, `${row.slug}: and not in the catalog`);
  }
  assert.ok(code.length < original.length * 0.6, 'published rows without their summaries are well under the registry');
});

test('a scenario page gets its own complete record, and nothing of the catalog', async () => {
  const published = SCENARIOS.filter(row => row.status === 'published');
  for (const row of [published[0], published[published.length - 1], published[published.length >> 1]]) {
    const code = scenarioRecordModule(original, row.slug, metaUrl);
    const page = await load(code);
    assert.deepEqual(Object.keys(page).sort(), ['SCENARIOS', 'scenarioPaths']);
    assert.deepEqual(page.SCENARIOS, [row], 'the whole record, with its summary and its page title');
    assert.ok(Object.isFrozen(page.SCENARIOS) && Object.isFrozen(page.SCENARIOS[0]));
    assert.deepEqual(page.scenarioPaths(row.slug), scenarioPaths(row.slug));
    // The entry finds its record as it does in the registry.
    assert.equal(page.SCENARIOS.find(scenario => scenario.slug === row.slug).summary, row.summary);
    for (const other of SCENARIOS) if (other.slug !== row.slug) assert.equal(code.includes(`'${other.slug}'`), false, `${row.slug}: no record of ${other.slug}`);
    const literal = recordSource(original, row.slug);
    assert.ok(literal.startsWith('{') && literal.endsWith('}') && literal.includes(`slug: '${row.slug}'`) && original.includes(literal), 'the record as it is written in the registry');
  }
  const draft = SCENARIOS.find(row => row.status === 'draft');
  if (draft) assert.throws(() => recordSource(original, draft.slug), /is not published: its record does not ship/);
  assert.throws(() => recordSource(original, 'no-such-scenario'), /Expected one registry record for no-such-scenario, found 0/);
  assert.throws(() => scenarioRecordModule(original, 'no-such-scenario'), /found 0/);
});

test('the build answers a scenario entry, and only a scenario entry, with that module', async () => {
  const plugin = publishedScenariosPlugin();
  assert.equal(plugin.apply, 'build', 'the dev server reads the real registry');
  const registry = path.replaceAll('\\', '/');
  const resolving = (target) => ({ resolve: async () => (target ? { id: target } : null) });
  const entry = 'D:/site/scenarios/retry-with-backoff/main.jsx';
  assert.equal(await plugin.resolveId.call(resolving(registry), '../../src/data/engineering.js', entry), '\0scenario-record:retry-with-backoff');
  assert.equal(await plugin.resolveId.call(resolving(registry + '?v=2'), '../../src/data/engineering.js', entry.replaceAll('/', '\\')), '\0scenario-record:retry-with-backoff');
  assert.equal(await plugin.resolveId.call(resolving(registry), '../data/engineering.js', 'D:/site/src/pages/Home.jsx'), null, 'Home gets the catalog');
  assert.equal(await plugin.resolveId.call(resolving(registry), '../../src/data/engineering.js', 'D:/site/scenarios/retry-with-backoff/content.jsx'), null, 'only the entry file');
  assert.equal(await plugin.resolveId.call(resolving(registry), '../../src/data/engineering-meta.js', entry), null);
  assert.equal(await plugin.resolveId.call(resolving('D:/elsewhere/src/data/engineering.js'), '../../src/data/engineering.js', entry), null, 'another file of that name');
  assert.equal(await plugin.resolveId.call(resolving(null), '../../src/data/engineering.js', entry), null);
  assert.equal(await plugin.resolveId.call(resolving(registry), '../../src/data/engineering.js', undefined), null);
  const watched = [];
  const slug = LIVE_SCENARIOS[0].slug;
  const code = plugin.load.call({ addWatchFile: (file) => watched.push(file) }, '\0scenario-record:' + slug);
  assert.deepEqual(watched, [registry]);
  assert.ok(code.includes(`slug: '${slug}'`) && code.startsWith('export { scenarioPaths } from "'));
  assert.equal(plugin.load.call({ addWatchFile() {} }, registry), null);
});

test('every scenario entry imports exactly the two names that module provides', () => {
  const root = fileURLToPath(new URL('../scenarios/', import.meta.url));
  let entries = 0;
  for (const slug of readdirSync(root)) {
    const file = `${root}${slug}/main.jsx`;
    if (!existsSync(file)) continue;
    entries += 1;
    const imports = readFileSync(file, 'utf8').split(/\r?\n/).filter(line => /from '..\/..\/src\/data\/engineering(-meta)?\.js'/.test(line));
    assert.deepEqual(imports, ["import { SCENARIOS, scenarioPaths } from '../../src/data/engineering.js';"], `${slug}/main.jsx`);
  }
  assert.ok(entries >= LIVE_SCENARIOS.length, `${entries} entries for ${LIVE_SCENARIOS.length} published scenarios`);
  assert.equal(pathToFileURL(path).href.endsWith('/src/data/engineering.js'), true);
});

const fixture = row => 'export const SCENARIOS = Object.freeze([' + row + '].map(Object.freeze));';

test('an entire private catalog builds an empty client list', () => {
  const source = fixture("{ status: 'draft', title: 'private title' }");
  assert.equal(publishedSource(source), fixture(''));
});

test('a published row loses its page-only fields and keeps the others as written', () => {
  const source = fixture("{ slug: 'a', title: 'T', pageTitle: 'P', description: 'D', summary: 'S, with a comma', status: 'published', skills: ['x', 'y'] }, { slug: 'b', status: 'draft', summary: 'private' }");
  assert.equal(publishedSource(source), fixture("{ slug: 'a', title: 'T', description: 'D', status: 'published', skills: ['x', 'y'] }"));
  const untouched = "{ slug: 'c', status: 'published',   title:  'spacing kept' }";
  assert.equal(publishedSource(fixture(untouched)), fixture(untouched), 'a row without those fields is copied as it stands');
  assert.equal(recordSource(source, 'a'), "{ slug: 'a', title: 'T', pageTitle: 'P', description: 'D', summary: 'S, with a comma', status: 'published', skills: ['x', 'y'] }");
  assert.throws(() => recordSource(source, 'b'), /b is not published/);
  assert.throws(() => recordSource(fixture("{ slug: 'a', status: 'published' }, { slug: 'a', status: 'published' }"), 'a'), /found 2/);
});

test('a changed registry shape cannot silently expose a draft', () => {
  for (const row of ['entry', '{...entry}', '{}', "{status:'other'}",
                     "{status:'published', status:'draft'}", "{status:'published', ...entry}"]) {
    assert.throws(() => publishedSource(fixture(row)));
    assert.throws(() => recordSource(fixture(row), 'a'));
  }
  assert.throws(() => publishedSource('export const SCENARIOS = [];'));
});
