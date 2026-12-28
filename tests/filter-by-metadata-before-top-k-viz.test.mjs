// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, inWorkspace, topK, filterThenRank, rankThenFilter, overfetchThenFilter, W, H, LEFT, LIST_Y, ROW_H, PANEL_X, SLOT_W, SLOT_PITCH, rowIdAt, slotIdAt } from '../scenarios/filter-by-metadata-before-top-k/visuals/filterModel.js';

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

// ---------------------------------------------------------------- the motion
// The rows slide in as their bars grow, the box of the best three grows down over them, the strikes sweep across, a
// scan goes down the list when the filter runs first and dims each chunk of another workspace as it passes, and the
// chunks that a result keeps fly from the ranking to their slots.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const RANKED = scene(timeline.duration).rows;

test('each row slides into the ranking as its score bar grows to its score', () => {
  const bars = (t) => drawnAt(t).rects.filter((rect) => close(rect.x, LEFT + 208) && rect.h === 8).map((rect) => [micro(rect.y), rect.w]);
  const last = new Map();
  for (const t of momentsOf(timeline, 'intro')) for (const [y, w] of bars(t)) {
    const index = Math.round((y + 9 - LIST_Y) / ROW_H);
    assert.ok(w <= RANKED[index].score * 92 + 1e-9 && w >= (last.get(index) ?? 0) - 1e-9, `the bar of ${RANKED[index].id} only grows, to its score, at ${t}`);
    last.set(index, w);
  }
  RANKED.forEach((row, index) => assert.ok(close(last.get(index), row.score * 92), `${row.id} ends at ${row.score}`));
  assert.ok(momentsOf(timeline, 'intro').some((t) => drawnAt(t).texts.some((entry) => entry.text === RANKED[0].id && entry.x < LEFT + 42 - 1)), 'a row is seen sliding in');
});

test('what shipped: the box of the best three grows down over them, then the strikes sweep across the two of another workspace', () => {
  const boxes = (t) => drawnAt(t).strokes.filter((entry) => entry.color === '#f0b94b' && close(entry.x, LEFT - 3.5)).map((entry) => entry.h);
  let tall = 0;
  for (const t of momentsOf(timeline, 'shippedRank')) for (const h of boxes(t)) { assert.ok(h >= tall - 1e-9 && h <= 3 * ROW_H + 1e-9, `the box only grows at ${t}`); tall = h; }
  assert.ok(close(tall, 3 * ROW_H), 'over the best three');
  const strikes = (t) => drawnAt(t).paths.filter((path) => path.kind === 'stroke' && path.color === '#e2606c' && path.box[1] < 400).map((path) => [Math.round((path.box[1] + 4.5 - LIST_Y) / ROW_H), micro(path.box[2] - path.box[0])]);
  const end = strikes(beatOf('shippedFilter').start + 2.5);
  assert.deepEqual(end.map(([index]) => RANKED[index].id), ['g3', 'g1']);
  assert.ok(end.every(([, w]) => close(w, 266)), 'each strike runs the width of its row');
  assert.ok(momentsOf(timeline, 'shippedFilter').some((t) => strikes(t).some(([, w]) => w > 0 && w < 266)), 'a strike is seen sweeping');
});

test('filtering first, a scan goes down the list and each chunk of another workspace dims once the scan has passed it', () => {
  let scanned = -1;
  for (const t of momentsOf(timeline, 'filter')) {
    const now = scene(t);
    if (now.scan === null) continue;
    assert.ok(now.scan > scanned, `the scan goes down at ${t}`);
    scanned = now.scan;
    now.rows.forEach((row, index) => { if (row.dim > 0) assert.ok(!row.mine && index < now.scan, `${row.id} dims only after the scan passed it, at ${t}`); });
    const line = drawnAt(t).rects.find((rect) => rect.color === '#62d98a' && rect.h === 2 && rect.w === 318);
    assert.ok(line && close(line.y, LIST_Y + now.scan * ROW_H - 18), `the scan is drawn where it stands at ${t}`);
  }
  assert.ok(scanned > 9, 'the scan reaches the last chunk');
});

test('a chunk that a result keeps flies from its row to its slot, and the slots fill in rank order', () => {
  const ids = (t, y) => drawnAt(t).texts.filter((entry) => entry.align === 'center' && /^[agi]\d$/.test(entry.text)).map((entry) => [entry.text, micro(entry.x), micro(entry.y)]);
  for (const [slotRow, kind, kept] of [[LIST_Y, 'shippedFilter', ['a2']], [LIST_Y + 66, 'rank', ['a2', 'a4', 'a1']]]) {
    kept.forEach((id, index) => {
      const from = rowIdAt(RANKED.findIndex((row) => row.id === id), id);
      const to = slotIdAt(slotRow, index);
      let seen = 0;
      for (const t of momentsOf(timeline, kind)) for (const [text, x, y] of ids(t)) {
        if (text !== id || (close(x, micro(to.x)) && close(y, micro(to.y)))) continue;
        const share = (x - from.x) / (to.x - from.x);
        if (!(share > 0 && share < 1)) continue;
        assert.ok(close(y, micro(from.y + (to.y - from.y) * share), 1e-4), `${id} keeps to its straight way at ${t}`);
        seen += 1;
      }
      assert.ok(seen > 2, `${id} is seen on its way to slot ${index + 1}`);
      const end = drawnAt(beatOf(kind).start + beatOf(kind).duration - 0.01);
      assert.ok(end.texts.some((entry) => entry.text === id && close(entry.x, to.x) && close(entry.y, to.y)) && end.strokes.some((entry) => close(entry.x, PANEL_X + index * SLOT_PITCH + 0.5) && close(entry.y, slotRow + 10.5)), `${id} rests in its slot at the end`);
    });
  }
});
