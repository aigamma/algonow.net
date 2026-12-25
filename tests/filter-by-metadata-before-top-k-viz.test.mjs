// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, inWorkspace, topK, filterThenRank, rankThenFilter, overfetchThenFilter, W, H } from '../scenarios/filter-by-metadata-before-top-k/visuals/filterModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/filter-by-metadata-before-top-k/python/fixtures/index.json');
const expected = read('../scenarios/filter-by-metadata-before-top-k/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const ids = (chunks) => chunks.map((chunk) => chunk.id);
const { chunks, k } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(ids(topK(chunks, 10)), ['g3', 'g1', 'a2', 'i2', 'a4', 'g4', 'a1', 'i1', 'a3', 'g2']);
  assert.deepEqual(ids(topK(chunks, 99)), ids(topK(chunks, 10)), 'asking for more than there is returns everything');
  const tied = [{ id: 'b', workspace: 'w', score: 0.5 }, { id: 'a', workspace: 'w', score: 0.5 }, { id: 'c', workspace: 'w', score: 0.9 }];
  assert.deepEqual(ids(topK(tied, 3)), ['c', 'a', 'b'], 'equal scores go by id');
  assert.deepEqual(ids(inWorkspace(chunks, 'acme')), ['a1', 'a2', 'a3', 'a4']);
  assert.deepEqual(inWorkspace([{ id: 'x1', workspace: 'acme' }, { id: 'x2', workspace: 'acme-eu' }], 'acme').length, 1, 'the whole name is compared');
  assert.deepEqual(['acme', 'globex', 'initech'].map((name) => ids(filterThenRank(chunks, name, k))), [['a2', 'a4', 'a1'], ['g3', 'g1', 'g4'], ['i2', 'i1']]);
  assert.deepEqual(['acme', 'globex', 'initech'].map((name) => ids(rankThenFilter(chunks, name, k))), [['a2'], ['g3', 'g1'], []]);
  assert.deepEqual(ids(overfetchThenFilter(chunks, 'acme', k, 2)), ['a2', 'a4']);
  assert.deepEqual(ids(overfetchThenFilter(chunks, 'acme', k, 3)), ['a2', 'a4', 'a1'], 'four are found and three are kept');
  for (const name of data.workspaces) {
    assert.deepEqual(overfetchThenFilter(chunks, name, k, 1), rankThenFilter(chunks, name, k));
    assert.deepEqual(overfetchThenFilter(chunks, name, k, 4), filterThenRank(chunks, name, k));
  }
  assert.throws(() => topK(chunks, 0), /k must be at least 1/);
  assert.throws(() => filterThenRank(chunks, 'acme', -1), /k must be at least 1/);
  assert.throws(() => overfetchThenFilter(chunks, 'acme', k, 0), /factor must be at least 1/);
  assert.deepEqual(ids(chunks), ['a1', 'a2', 'a3', 'a4', 'g1', 'g2', 'g3', 'g4', 'i1', 'i2'], 'the index keeps its order');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shippedRank', 'shippedFilter', 'filter', 'rank', 'others', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 chunks in one shared index, ranked for one query. A search wants the best 3 for the workspace acme, which holds 4 of them',
    'What shipped ranked first: the best 3 of everything are g3, g1 and a2',
    'Then it filtered. g3 and g1 belong to another workspace and are dropped. 1 chunk is left, a2, where 3 were wanted',
    'Filter first: keep the 4 chunks of acme, wherever they rank',
    'Then rank: the best 3 of those are a2, a4 and a1. They rank third, fifth and seventh in the whole index',
    'For initech, what shipped returns nothing at all, though it has 2 chunks: they rank fourth and eighth',
    'Fetching 6 gives acme a2 and a4. Fetching 9 gives all 3. The smallest factor that works for every workspace here is 3']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the ranking appears one chunk at a time, best first', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.rows.filter((row) => row.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `rows at ${t}`);
    assert.deepEqual(at.rows.map((row) => row.shown), at.rows.map((row, index) => index < shown), 'from the top down');
    assert.ok(at.rows.every((row) => row.struck === 0 && row.dim === 0 && row.picked === 0) && at.topBox === 0, 'no marks yet');
    previous = shown;
  }
  assert.equal(previous, 10);
  assert.deepEqual(scene(0).rows.map((row) => [row.rank, row.id]), expected.ranked.map((chunk, index) => [index + 1, chunk.id]));
});

test('what shipped is shown in its two steps: the best three of everything, then the filter', () => {
  const rank = beatOf('shippedRank');
  const boxed = scene(rank.start + 2);
  assert.equal(boxed.topBox, 1);
  assert.ok(boxed.rows.every((row) => row.struck === 0), 'nothing is dropped before the filter step');
  assert.ok(boxed.shippedSlots.every((slot) => slot.alpha === 0), 'no result before the filter step');
  const filter = beatOf('shippedFilter');
  const filtered = scene(filter.start + 2.5);
  assert.deepEqual(filtered.rows.filter((row) => row.struck === 1).map((row) => row.id), ['g3', 'g1'], 'the chunks of another workspace among the best three');
  assert.deepEqual(filtered.shippedSlots.map((slot) => [slot.id, slot.alpha]), [['a2', 1], [null, 1], [null, 1]]);
  assert.equal(filtered.shippedCount, 1);
  assert.ok(filtered.firstSlots.every((slot) => slot.alpha === 0), 'the other order has not started');
});

test('the other order filters first, then outlines the best three of what is left, one at a time', () => {
  const filter = beatOf('filter');
  const filtered = scene(filter.start + 2);
  assert.deepEqual([filtered.topBox, ...filtered.rows.map((row) => row.struck)], Array(11).fill(0), 'the marks of the first order are gone');
  assert.deepEqual(filtered.rows.filter((row) => row.dim === 1).map((row) => row.id), ['g3', 'g1', 'i2', 'g4', 'i1', 'g2'], 'every chunk of another workspace is filtered out');
  assert.deepEqual(filtered.rows.filter((row) => row.mine).map((row) => row.id), ['a2', 'a4', 'a1', 'a3']);
  assert.ok(filtered.rows.every((row) => row.picked === 0));
  const rank = beatOf('rank');
  let previous = 0;
  for (let t = rank.start; t < rank.start + rank.duration; t += 0.05) {
    const at = scene(t);
    const done = at.rows.filter((row) => row.picked === 1).map((row) => row.id);
    assert.ok(done.length >= previous && done.length - previous <= 1, `at ${t}`);
    previous = done.length;
    assert.deepEqual(at.firstSlots.filter((slot) => slot.alpha === 1).map((slot) => slot.id), ['a2', 'a4', 'a1'].slice(0, done.length), 'the slots fill in rank order');
    assert.ok(at.rows.every((row) => row.picked === 0 || row.mine), 'only chunks of the workspace are returned');
  }
  assert.equal(previous, 3);
  assert.equal(scene(rank.start + rank.duration - 0.01).rows.find((row) => row.id === 'a3').picked, 0, 'the fourth chunk of acme is not returned');
});

test('the table of workspaces is written row by row, then the practice line', () => {
  const others = beatOf('others');
  assert.ok(scene(others.start - 0.01).table.every((row) => row.alpha === 0));
  let previous = 0;
  for (let t = others.start; t < others.start + others.duration; t += 0.05) {
    const written = scene(t).table.filter((row) => row.alpha === 1).length;
    assert.ok(written >= previous && written - previous <= 1);
    previous = written;
    assert.equal(scene(t).practice, 0);
  }
  assert.equal(previous, 3);
  assert.equal(scene(beatOf('practice').start + 0.3).practice, 0);
  assert.equal(scene(beatOf('practice').start + 2).practice, 1);
});

test('the final scene holds the filtered ranking, both results, the table, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.k, end.focus, end.topBox, end.practice, end.smallest], [3, 'acme', 0, 1, 3]);
  assert.deepEqual(end.rows.filter((row) => row.picked === 1).map((row) => row.id), ['a2', 'a4', 'a1']);
  assert.equal(end.rows.filter((row) => row.dim === 1).length, 6);
  assert.deepEqual(end.shippedSlots.map((slot) => slot.id), ['a2', null, null]);
  assert.deepEqual(end.firstSlots.map((slot) => slot.id), ['a2', 'a4', 'a1']);
  assert.deepEqual([end.shippedCount, end.firstCount], [1, 3]);
  assert.deepEqual(end.table.map((row) => [row.name, row.available, row.filterFirst.join(' '), row.shipped.join(' '), row.alpha]),
    [['acme', 4, 'a2 a4 a1', 'a2', 1], ['globex', 4, 'g3 g1 g4', 'g3 g1', 1], ['initech', 2, 'i2 i1', '', 1]]);
  assert.deepEqual(end.factors.map((entry) => [entry.factor, entry.fetched]), [[1, 3], [2, 6], [3, 9], [4, 10]]);
});

test('every sampled moment is consistent: ten rows, three slots each, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 10);
    assert.deepEqual([at.shippedSlots.length, at.firstSlots.length, at.table.length], [3, 3, 3]);
    for (const row of at.rows) for (const value of [row.struck, row.dim, row.picked]) assert.ok(value >= 0 && value <= 1);
    for (const value of [at.topBox, at.practice, ...at.table.map((row) => row.alpha), ...at.shippedSlots.map((slot) => slot.alpha), ...at.firstSlots.map((slot) => slot.alpha)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.rows.every((row) => row.struck === 0 || !row.mine), 'a chunk of the workspace is never struck out');
    assert.ok(at.rows.every((row) => row.dim === 0 || !row.mine), 'a chunk of the workspace is never filtered out');
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'setLineDash', 'lineTo']) assert.ok(calls.has(needed), needed);
});
