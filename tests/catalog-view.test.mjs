// Which cards Home's catalog shows from what it has in hand
// (src/data/catalog-view.js). The rule is pure: the cards of a view are the
// first cards that belong in it until the areas it needs have loaded, and then
// every card of the view, in the order of the registry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINEERING_TRACKS, LIVE_SCENARIOS, publishedScenarios } from '../src/data/engineering.js';
import { CATALOG, FIRST_CARDS, catalogOf } from '../src/data/catalog.js';
import { catalogView, matches } from '../src/data/catalog-view.js';

// Fixture rows for the rule only: not lessons and not catalog entries.
const TRACKS = ['rag', 'serving', 'evaluation'];
const rows = Array.from({ length: FIRST_CARDS + 9 }, (_, index) => ({
  slug: `unit-view-${index}`, title: `View fixture ${index}`, description: index % 4 === 0 ? 'mentions a teacher' : 'plain',
  track: TRACKS[index % 3], difficulty: 'core', durationMinutes: 30, skills: [`skill-${index % 5}`], status: 'published',
}));
const catalog = catalogOf(publishedScenarios(rows));
const all = (track) => rows.filter((row) => track === 'all' || row.track === track).map((row) => row.slug);
const slugs = (view) => view.cards.map((card) => card.slug);
const loadedAll = async () => Object.fromEntries(await Promise.all(TRACKS.map(async (id) => [id, await catalog.load(id)])));

test('the first view is the first cards and loads nothing', () => {
  const view = catalogView(catalog, {}, {}, ENGINEERING_TRACKS);
  assert.deepEqual(slugs(view), all('all').slice(0, FIRST_CARDS));
  assert.deepEqual(view.missing, []);
  assert.equal(view.complete, false, 'more scenarios than first cards');
  assert.deepEqual(view.populated, ENGINEERING_TRACKS.map((area) => area.id).filter((id) => TRACKS.includes(id)), 'populated areas in the order of areas');
});

test('every card needs every populated area, and then shows all of them in the order of the registry', async () => {
  const waiting = catalogView(catalog, {}, { everything: true }, ENGINEERING_TRACKS);
  assert.deepEqual(waiting.missing.sort(), [...TRACKS].sort());
  assert.deepEqual(slugs(waiting), all('all').slice(0, FIRST_CARDS), 'the first cards stay up while the others load');
  assert.equal(waiting.complete, false);
  const partly = catalogView(catalog, { serving: await catalog.load('serving') }, { everything: true }, ENGINEERING_TRACKS);
  assert.deepEqual(partly.missing.sort(), ['evaluation', 'rag']);
  assert.deepEqual(slugs(partly), all('all').filter((slug, i) => i < FIRST_CARDS || rows[i].track === 'serving'), 'a loaded area joins in its places');
  const done = catalogView(catalog, await loadedAll(), { everything: true }, ENGINEERING_TRACKS);
  assert.deepEqual(slugs(done), all('all'));
  assert.deepEqual([done.missing, done.complete], [[], true]);
});

test('an area needs only itself', async () => {
  const waiting = catalogView(catalog, {}, { track: 'evaluation' }, ENGINEERING_TRACKS);
  assert.deepEqual(waiting.missing, ['evaluation']);
  assert.deepEqual(slugs(waiting), all('evaluation').filter((slug) => all('all').indexOf(slug) < FIRST_CARDS));
  const done = catalogView(catalog, { evaluation: await catalog.load('evaluation') }, { track: 'evaluation' }, ENGINEERING_TRACKS);
  assert.deepEqual(slugs(done), all('evaluation'));
  assert.equal(done.complete, true);
  // Back on every area, without asking for every card, the view is the first cards again.
  const back = catalogView(catalog, { evaluation: await catalog.load('evaluation') }, { track: 'all' }, ENGINEERING_TRACKS);
  assert.deepEqual([slugs(back), back.complete], [all('all').slice(0, FIRST_CARDS), false]);
});

test('a search over every area needs every area; a search inside an area needs that area', async () => {
  const query = '  TEACHER ';
  const hits = rows.filter((row) => matches(row, query)).map((row) => row.slug);
  assert.ok(hits.length > 2 && hits.length < rows.length);
  const waiting = catalogView(catalog, {}, { query }, ENGINEERING_TRACKS);
  assert.deepEqual(waiting.missing.sort(), [...TRACKS].sort());
  assert.deepEqual(slugs(waiting), hits.filter((slug) => all('all').indexOf(slug) < FIRST_CARDS));
  const done = catalogView(catalog, await loadedAll(), { query }, ENGINEERING_TRACKS);
  assert.deepEqual([slugs(done), done.complete], [hits, true]);
  const inside = catalogView(catalog, {}, { query, track: 'rag' }, ENGINEERING_TRACKS);
  assert.deepEqual(inside.missing, ['rag']);
  const insideDone = catalogView(catalog, { rag: await catalog.load('rag') }, { query, track: 'rag' }, ENGINEERING_TRACKS);
  assert.deepEqual(slugs(insideDone), hits.filter((slug) => rows.find((row) => row.slug === slug).track === 'rag'));
  assert.equal(catalogView(catalog, await loadedAll(), { query: 'no such words' }, ENGINEERING_TRACKS).cards.length, 0);
});

test('a catalog whose first cards are all of it is complete from the start', () => {
  const small = catalogOf(publishedScenarios(rows.slice(0, 5)));
  const view = catalogView(small, {}, {}, ENGINEERING_TRACKS);
  assert.deepEqual([slugs(view), view.missing, view.complete], [all('all').slice(0, 5), [], true]);
  const empty = catalogView(catalogOf([]), {}, {}, ENGINEERING_TRACKS);
  assert.deepEqual([empty.cards, empty.missing, empty.complete, empty.populated], [[], [], true, []]);
});

test("the registry's catalog counts every published scenario and places each in the order of the registry", async () => {
  assert.equal(CATALOG.total, LIVE_SCENARIOS.length);
  assert.deepEqual(CATALOG.first.map((s) => s.slug), LIVE_SCENARIOS.slice(0, FIRST_CARDS).map((s) => s.slug));
  let seen = 0;
  for (const area of ENGINEERING_TRACKS) {
    const records = await CATALOG.load(area.id);
    assert.equal(records.length, CATALOG.byTrack[area.id], area.id);
    assert.deepEqual(records.map((s) => s.slug), LIVE_SCENARIOS.filter((s) => s.track === area.id).map((s) => s.slug));
    for (const record of records) assert.equal(LIVE_SCENARIOS[record.place].slug, record.slug);
    seen += records.length;
  }
  assert.equal(seen, LIVE_SCENARIOS.length, 'every published scenario is in exactly one area');
});
