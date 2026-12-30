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
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further indexes, each traced by the Python solution in alternate-traces.json:
// eleven chunks in four workspaces, where the best 4 of everything keep two of harbor's chunks and drop one each of
// two other workspaces, and quarry gets nothing though its three chunks rank fifth, seventh and tenth; then eight
// chunks in three workspaces, where the best 2 drop one chunk of ember and leave willow, listed second, nothing, so no
// factor under 4 works for every workspace. Each must replay its stored trace; its captions must say what its index gives; its rows, box, strikes,
// scan and flying chunks must move and stand as the lesson's do, at its own places; and every text must stay on the
// canvas and apart from the others.
import { refuse, EM, ID_X } from '../scenarios/filter-by-metadata-before-top-k/visuals/filterModel.js';

const alternateTraces = read('../scenarios/filter-by-metadata-before-top-k/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/filter-by-metadata-before-top-k/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const focusOf = (run) => run.trace.workspaces[0];
const droppedOf = (run) => run.trace.ranked.slice(0, run.trace.k).filter((chunk) => chunk.workspace !== focusOf(run).name);
const COLOUR = { ink: '#e9edf6', dim: '#9aa5bd', green: '#62d98a', amber: '#f0b94b', red: '#e2606c' };
// The captions an index gives, written again from the index alone, without the model's trace or timeline: the ranking
// sorted again by score (no drawable index has a tie), and both orders and every fetch read off that ranking.
const captionsFrom = (input) => {
  const { k: size, workspaces } = input;
  const ranking = [...input.chunks].sort((one, other) => other.score - one.score);
  const [focus] = workspaces;
  const of = (list, name) => list.filter((chunk) => chunk.workspace === name);
  const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
  const idsIn = (list) => say(list.map((chunk) => chunk.id));
  const WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  const places = (list) => say(list.map((chunk) => WORDS[ranking.indexOf(chunk)]));
  const top = ranking.slice(0, size);
  const lost = top.filter((chunk) => chunk.workspace !== focus);
  const left = of(top, focus);
  const mine = of(ranking, focus);
  const starved = workspaces.find((name) => of(top, name).length === 0);
  const fetched = (factor) => ranking.slice(0, size * factor);
  const works = (factor) => workspaces.every((name) => of(fetched(factor), name).slice(0, size).length === Math.min(size, of(ranking, name).length));
  const single = lost.length === 1;
  return [
    `${ranking.length} chunks in one shared index, ranked for one query. A search wants the best ${size} for the workspace ${focus}, which holds ${mine.length} of them.`,
    `What shipped ranked first: the best ${size} of everything are ${idsIn(top)}.`,
    `Then it filtered. ${idsIn(lost)} ${single ? 'belongs' : 'belong'} to ${new Set(lost.map((chunk) => chunk.workspace)).size === 1 ? 'another workspace' : 'other workspaces'} and ${single ? 'is' : 'are'} dropped. ${left.length === 1 ? '1 chunk is' : `${left.length} chunks are`} left, ${idsIn(left)}, where ${size} were wanted.`,
    `Now the other order. Filter first: keep the ${mine.length} chunks of ${focus}, wherever they rank.`,
    `Then rank: the best ${size} of those are ${idsIn(mine.slice(0, size))}. They rank ${places(mine.slice(0, size))} in the whole index.`,
    `The same holds for every workspace. For ${starved}, what shipped returns nothing at all, though it has ${of(ranking, starved).length} chunks: they rank ${places(of(ranking, starved))}.`,
    `Practice variation: an index that cannot filter first can fetch more. Fetching ${fetched(2).length} gives ${focus} ${idsIn(of(fetched(2), focus).slice(0, size))}. Fetching ${fetched(3).length} gives ${size === 2 ? 'both' : `all ${size}`}. The smallest factor that works for every workspace here is ${[1, 2, 3, 4].find(works)}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const chunkIn = (input, id) => input.chunks.find((chunk) => chunk.id === id);
const scored = (input, id, value) => edit(input, (out) => { chunkIn(out, id).score = value; });
const renamed = (input, id, value) => edit(input, (out) => { chunkIn(out, id).id = value; });
const moved = (input, id, workspace, listed = false) => edit(input, (out) => { chunkIn(out, id).workspace = workspace; if (listed) out.workspaces.push(workspace); });
const renamedWorkspace = (input, old, value) => edit(input, (out) => {
  out.workspaces = out.workspaces.map((name) => (name === old ? value : name));
  for (const chunk of out.chunks) if (chunk.workspace === old) chunk.workspace = value;
});
const added = (input, id, workspace, score) => edit(input, (out) => { out.chunks.push({ id, workspace, score }); });
const without = (input, id) => edit(input, (out) => { out.chunks = out.chunks.filter((chunk) => chunk.id !== id); });
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  "10 chunks in one shared index, ranked for one query. A search wants the best 3 for the workspace acme, which holds 4 of them.",
  "What shipped ranked first: the best 3 of everything are g3, g1 and a2.",
  "Then it filtered. g3 and g1 belong to another workspace and are dropped. 1 chunk is left, a2, where 3 were wanted.",
  "Now the other order. Filter first: keep the 4 chunks of acme, wherever they rank.",
  "Then rank: the best 3 of those are a2, a4 and a1. They rank third, fifth and seventh in the whole index.",
  "The same holds for every workspace. For initech, what shipped returns nothing at all, though it has 2 chunks: they rank fourth and eighth.",
  "Practice variation: an index that cannot filter first can fetch more. Fetching 6 gives acme a2 and a4. Fetching 9 gives all 3. The smallest factor that works for every workspace here is 3.",
];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its index gives`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '11 chunks in one shared index, ranked for one query. A search wants the best 4 for the workspace harbor, which holds 4 of them.',
    'What shipped ranked first: the best 4 of everything are h3, l2, h1 and n1.',
    'Then it filtered. l2 and n1 belong to other workspaces and are dropped. 2 chunks are left, h3 and h1, where 4 were wanted.',
    'Now the other order. Filter first: keep the 4 chunks of harbor, wherever they rank.',
    'Then rank: the best 4 of those are h3, h1, h4 and h2. They rank first, third, sixth and ninth in the whole index.',
    'The same holds for every workspace. For quarry, what shipped returns nothing at all, though it has 3 chunks: they rank fifth, seventh and tenth.',
    'Practice variation: an index that cannot filter first can fetch more. Fetching 8 gives harbor h3, h1 and h4. Fetching 11 gives all 4. The smallest factor that works for every workspace here is 3.',
  ], [
    '8 chunks in one shared index, ranked for one query. A search wants the best 2 for the workspace cobalt, which holds 3 of them.',
    'What shipped ranked first: the best 2 of everything are e2 and c1.',
    'Then it filtered. e2 belongs to another workspace and is dropped. 1 chunk is left, c1, where 2 were wanted.',
    'Now the other order. Filter first: keep the 3 chunks of cobalt, wherever they rank.',
    'Then rank: the best 2 of those are c1 and c3. They rank second and fifth in the whole index.',
    'The same holds for every workspace. For willow, what shipped returns nothing at all, though it has 2 chunks: they rank third and seventh.',
    'Practice variation: an index that cannot filter first can fetch more. Fetching 4 gives cobalt c1. Fetching 6 gives both. The smallest factor that works for every workspace here is 4.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  assert.deepEqual(everyRun.map((run) => [run.trace.ranked.length, run.trace.k, run.trace.workspaces.length, run.trace.practice.smallest]), [[10, 3, 3, 3], [11, 4, 4, 3], [8, 2, 3, 4]]);
  // Two chunks dropped from one other workspace, then two from two others, then one; one chunk left, then two, then one.
  assert.deepEqual(everyRun.map((run) => [ids(droppedOf(run)), new Set(droppedOf(run).map((chunk) => chunk.workspace)).size, focusOf(run).shipped.length]),
    [[['g3', 'g1'], 1, 1], [['l2', 'n1'], 2, 2], [['e2'], 1, 1]]);
  // The workspace left with nothing holds two chunks, then three, then two, and is listed last, then last, then second.
  const starvedOf = (run) => run.trace.workspaces.find((workspace) => workspace.shipped.length === 0);
  assert.deepEqual(everyRun.map((run) => [starvedOf(run).name, starvedOf(run).available, run.trace.workspaces.indexOf(starvedOf(run))]), [['initech', 2, 2], ['quarry', 3, 3], ['willow', 2, 1]]);
  // The workspace in focus holds one chunk more than a search returns, then exactly as many, then one more.
  assert.deepEqual(everyRun.map((run) => focusOf(run).available - run.trace.k), [1, 0, 1]);
  assert.equal(new Set(everyRun.flatMap((run) => ids(run.trace.ranked))).size, 29, 'no id is shared between inputs');
  assert.equal(new Set(everyRun.flatMap((run) => run.data.workspaces)).size, 10, 'nor a workspace');
  // The best chunk of the workspace in focus ranks third, then first, then second.
  assert.deepEqual(everyRun.map((run) => run.trace.ranked.findIndex((chunk) => chunk.workspace === focusOf(run).name)), [2, 0, 1]);
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at sixty characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  // An index at the limits: four names of eleven letters, ids of four characters wherever the key and the practice line
  // allow, eleven chunks and k = 4, three of the best 4 dropped. Its captions still read at sixty characters a second
  // in the steps' own time, so no drawable index stretches a step.
  const chunk = (id, workspace, score) => ({ id, workspace, score });
  const atLimits = { k: 4, factors: [1, 2, 3, 4], workspaces: ['harborfront', 'lighthouses', 'observatory', 'quarrystone'], chunks: [
    chunk('hf01', 'harborfront', 0.95), chunk('l1', 'lighthouses', 0.91), chunk('lh02', 'lighthouses', 0.88), chunk('ob01', 'observatory', 0.84),
    chunk('qs01', 'quarrystone', 0.8), chunk('hf02', 'harborfront', 0.77), chunk('lh03', 'lighthouses', 0.73), chunk('hf03', 'harborfront', 0.69),
    chunk('qs02', 'quarrystone', 0.65), chunk('hf4', 'harborfront', 0.61), chunk('ob02', 'observatory', 0.57)] };
  fits(atLimits, 'an index at the limits');
  const limitsRun = runOf(atLimits, 'an index at the limits');
  assert.deepEqual(limitsRun.timeline.beats.map((beat) => beat.caption), captionsFrom(atLimits));
  for (const run of [...everyRun, limitsRun]) for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= 60, `${run.label} ${beat.kind}: ${beat.caption.length} characters in ${beat.duration} s`);
  assert.deepEqual(limitsRun.timeline.beats.map((beat) => [beat.caption.length, beat.duration]), [[132, 3.6], [80, 3.4], [123, 3.8], [88, 3.6], [121, 3.6], [140, 4], [206, 3.6]], 'the practice step reads at 57.2');
  // A caption too long for its step at sixty characters a second holds that step longer, and only that step: here the
  // lesson's trace with a workspace name of 100 letters, which the figure would never draw.
  const stretched = structuredClone(trace);
  const name = 'w'.repeat(100);
  stretched.workspaces[0].name = name;
  for (const entry of stretched.practice.factors) entry.results[name] = entry.results.acme;
  const long = buildTimeline(stretched);
  assert.deepEqual(long.beats.map((beat) => beat.duration), long.beats.map((beat, index) => Math.max(timeline.beats[index].duration, beat.caption.length / 60)));
  assert.deepEqual(long.beats.map((beat) => beat.duration > timeline.beats[timeline.beats.findIndex((own) => own.kind === beat.kind)].duration), [true, false, false, false, false, false, true]);
  assert.ok(close(long.duration, long.beats.reduce((sum, beat) => sum + beat.duration, 0)));
  long.beats.forEach((beat, index) => { if (index > 0) assert.ok(close(beat.start, long.beats[index - 1].start + long.beats[index - 1].duration)); });
});

test('each further input: refuse() turns away what the figure cannot draw or its captions cannot state, and draws what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(data, 'the lesson');
  fits(second, 'input 2');
  fits(third, 'input 3');
  throws(edit(third, (out) => { out.workspaces.push('cobalt'); }), 'cobalt is listed twice; the table shows each workspace once');
  fits(moved(second, 'q3', 'lumen'));
  throws(moved(second, 'q3', 'zephyr'), 'q3 belongs to zephyr, which the table does not list');
  fits(renamed(second, 'q3', 'q4'));
  throws(renamed(second, 'q3', 'q1'), 'two chunks are called q1; a chunk is found by its id');
  fits(scored(second, 'l1', 0.01));
  throws(scored(second, 'l1', 0), 'l1 scores 0; its bar grows to its score inside its row');
  fits(scored(second, 'h3', 1));
  throws(scored(second, 'h3', 1.01), 'h3 scores 1.01; its bar grows to its score inside its row');
  fits(scored(second, 'l1', 0.22));
  throws(scored(second, 'l1', 0.215), 'l1 scores 0.215, not a whole number of hundredths; the ranking prints two decimals');
  fits(scored(second, 'q3', 0.69));
  throws(scored(second, 'q3', 0.7), 'h4 and q3 both score 0.70; the figure never shows how a tie is broken', 'level with h4');
  // Input 2 has the eleven rows there is room for.
  throws(added(second, 'l3', 'lumen', 0.1), '12 chunks; the ranking has room for 11 rows above the practice line');
  fits(moved(third, 'e3', 'zephyr', true), 'four workspaces fit');
  throws(moved(second, 'q3', 'zephyr', true), '5 workspaces; the table has room for 4 rows above the practice line');
  fits(renamed(second, 'q3', 'q333'));
  throws(renamed(second, 'q3', 'q3333'), 'the id q3333 would run into its workspace in the ranking');
  fits(renamedWorkspace(second, 'lumen', 'observatory'));
  throws(renamedWorkspace(second, 'lumen', 'planetariums'), 'the name planetariums would run into the scores in the ranking');
  // The key repeats the first chunk of another workspace in the ranking, l2 in input 2.
  fits(renamed(second, 'l2', 'l9'));
  throws(renamed(second, 'l2', 'l22'), 'the id l22, drawn in the key, would run into the words after it');
  // Without c2, cobalt holds the 2 a search returns; w2 at 0.79 is the edge of the best 2.
  fits(scored(without(third, 'c2'), 'c1', 0.8));
  throws(scored(without(third, 'c2'), 'c1', 0.78), 'what shipped keeps nothing of cobalt; the caption says what is left of it');
  // lumen's second chunk, l1, ranks eleventh, outside the best 4: without it what shipped returns all lumen has.
  throws(without(second, 'l1'), 'what shipped returns as much for lumen as filtering first; the caption says the same holds for every workspace');
  // q2 at 0.76 is fifth: below it h1 leaves the best 4 with one chunk of each workspace.
  fits(scored(second, 'h1', 0.77));
  throws(scored(second, 'h1', 0.75), 'what shipped leaves no workspace with nothing; the caption names one');
  // willow holds 2 chunks, the fewest "they rank" can name and the k = 2 a search returns; quarry's 3 lie between.
  throws(without(third, 'w1'), 'willow, left with nothing, holds only 1 chunk; the caption says "they rank"');
  throws(added(third, 'w3', 'willow', 0.45), 'willow, left with nothing, holds 3 chunks; the caption ranks every one of them, and filtering first returns 2');
  // q1 at 0.33 ranks tenth.
  fits(scored(second, 'l1', 0.32));
  throws(scored(second, 'l1', 0.34), 'q1 ranks number 11; the captions name ranks in words up to tenth');
  throws(edit(second, (out) => { out.factors = [1, 2, 3]; }), 'the factors are 1, 2, 3; the practice tries 1, 2, 3 and 4');
  // e1 at 0.73 is fourth, the last chunk twice as many fetched reach; w1 at 0.51 is seventh.
  fits(scored(third, 'c3', 0.72));
  throws(scored(third, 'c3', 0.74), 'fetching 4 already gives cobalt both; the practice shows twice as many coming back short');
  fits(scored(third, 'c3', 0.52));
  throws(scored(third, 'c3', 0.5), 'fetching 6 gives cobalt 1 of 2; the practice says it gives both');
  // With e4 at 0.45, c2 at 0.42 is eighth, the last chunk four times as many fetched reach.
  fits(scored(added(third, 'e4', 'ember', 0.45), 'w1', 0.44));
  throws(scored(added(third, 'e4', 'ember', 0.45), 'w1', 0.4), 'no factor up to 4 works for every workspace; the practice names the smallest that does');
  // harbor renamed to eleven characters and its ids to four: the practice line is 133 characters, the most that fit.
  const longer = (last) => renamed(renamed(renamed(renamed(renamedWorkspace(second, 'harbor', 'harborfront'), 'h1', 'hf01'), 'h3', 'hf03'), 'h4', 'hf04'), 'h2', last);
  fits(longer('hf2'));
  throws(longer('hf02'), 'the practice line would run off the canvas');
  // refuse() reads the trace it is given: a trace whose focus keeps nothing is turned away though the index is fine.
  const emptied = structuredClone(alternates[0].trace);
  emptied.workspaces[0].shipped = [];
  assert.throws(() => refuse(emptied, second), { message: because('what shipped keeps nothing of harbor; the caption says what is left of it') });
  assert.equal(EM, 0.62);
  assert.equal(ID_X, LEFT + 42);
});

test('each further input: the ranking appears one chunk at a time, best first', () => {
  for (const run of alternates) {
    const intro = beatIn(run, 'intro');
    let previous = 0;
    for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const shown = at.rows.filter((row) => row.shown).length;
      assert.ok(shown >= previous && shown - previous <= 1, `${run.label}: rows at ${t}`);
      assert.deepEqual(at.rows.map((row) => row.shown), at.rows.map((row, index) => index < shown), `${run.label}: from the top down`);
      assert.ok(at.rows.every((row) => row.struck === 0 && row.dim === 0 && row.picked === 0) && at.topBox === 0, `${run.label}: no marks yet`);
      previous = shown;
    }
    assert.equal(previous, run.trace.ranked.length);
    assert.deepEqual(sceneFor(run, 0).rows.map((row) => [row.rank, row.id]), run.stored.ranked.map((chunk, index) => [index + 1, chunk.id]));
  }
});

test('each further input: what shipped is shown in its two steps, the best k of everything and then the filter', () => {
  for (const run of alternates) {
    const focus = focusOf(run);
    const size = run.trace.k;
    const boxed = sceneFor(run, beatIn(run, 'shippedRank').start + 2);
    assert.equal(boxed.topBox, 1);
    assert.ok(boxed.rows.every((row) => row.struck === 0), `${run.label}: nothing is dropped before the filter step`);
    assert.ok(boxed.shippedSlots.every((slot) => slot.alpha === 0), `${run.label}: no result before the filter step`);
    const filtered = sceneFor(run, beatIn(run, 'shippedFilter').start + 2.5);
    assert.deepEqual(filtered.rows.filter((row) => row.struck === 1).map((row) => row.id), ids(droppedOf(run)), `${run.label}: the chunks of other workspaces among the best ${size}`);
    assert.deepEqual(filtered.shippedSlots.map((slot) => [slot.id, slot.alpha]), Array.from({ length: size }, (_, index) => [focus.shipped[index] ?? null, 1]));
    assert.equal(filtered.shippedCount, focus.shipped.length);
    assert.ok(filtered.firstSlots.every((slot) => slot.alpha === 0), `${run.label}: the other order has not started`);
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, beatIn(run, 'shippedFilter').start + 2.5).shippedSlots.map((slot) => slot.id)), [['h3', 'h1', null, null], ['c1', null]]);
});

test('each further input: the other order filters first, then outlines the best k of what is left, one at a time', () => {
  for (const run of alternates) {
    const focus = focusOf(run);
    const filtered = sceneFor(run, beatIn(run, 'filter').start + 2);
    assert.deepEqual([filtered.topBox, ...filtered.rows.map((row) => row.struck)], Array(run.trace.ranked.length + 1).fill(0), `${run.label}: the marks of the first order are gone`);
    assert.deepEqual(filtered.rows.filter((row) => row.dim === 1).map((row) => row.id), ids(run.trace.ranked.filter((chunk) => chunk.workspace !== focus.name)), `${run.label}: every chunk of another workspace is filtered out`);
    assert.ok(filtered.rows.every((row) => row.picked === 0));
    const rank = beatIn(run, 'rank');
    let previous = 0;
    for (let t = rank.start; t < rank.start + rank.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const done = at.rows.filter((row) => row.picked === 1).map((row) => row.id);
      assert.ok(done.length >= previous && done.length - previous <= 1, `${run.label} at ${t}`);
      previous = done.length;
      assert.deepEqual(at.firstSlots.filter((slot) => slot.alpha === 1).map((slot) => slot.id), focus.filterFirst.slice(0, done.length), `${run.label}: the slots fill in rank order`);
      assert.ok(at.rows.every((row) => row.picked === 0 || row.mine), `${run.label}: only chunks of the workspace are returned`);
    }
    assert.equal(previous, run.trace.k);
  }
  // harbor holds exactly the 4 returned; cobalt's third chunk, c2, is not returned.
  assert.deepEqual(alternates.map((run) => sceneFor(run, beatIn(run, 'rank').start + beatIn(run, 'rank').duration - 0.01).rows.filter((row) => row.mine && row.picked === 0).map((row) => row.id)), [[], ['c2']]);
});

test('each further input: the table of workspaces is written row by row, then the practice line', () => {
  for (const run of alternates) {
    const others = beatIn(run, 'others');
    assert.ok(sceneFor(run, others.start - 0.01).table.every((row) => row.alpha === 0));
    let previous = 0;
    for (let t = others.start; t < others.start + others.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const written = at.table.filter((row) => row.alpha === 1).length;
      assert.ok(written >= previous && written - previous <= 1, `${run.label} at ${t}`);
      assert.deepEqual(at.table.map((row) => row.alpha === 1), at.table.map((row, index) => index < written), `${run.label}: from the top down at ${t}`);
      previous = written;
      assert.equal(at.practice, 0);
    }
    assert.equal(previous, run.trace.workspaces.length);
    assert.equal(sceneFor(run, beatIn(run, 'practice').start + 0.3).practice, 0);
    assert.equal(sceneFor(run, beatIn(run, 'practice').start + 2).practice, 1);
  }
});

test('each further input: the final scene holds the filtered ranking, both results, the table, and the practice line', () => {
  for (const run of alternates) {
    const focus = focusOf(run);
    const size = run.trace.k;
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.k, end.focus, end.topBox, end.practice, end.smallest], [size, focus.name, 0, 1, run.trace.practice.smallest]);
    assert.deepEqual(end.rows.filter((row) => row.picked === 1).map((row) => row.id), focus.filterFirst);
    assert.equal(end.rows.filter((row) => row.dim === 1).length, run.trace.ranked.length - focus.available);
    assert.deepEqual(end.shippedSlots.map((slot) => slot.id), Array.from({ length: size }, (_, index) => focus.shipped[index] ?? null));
    assert.deepEqual(end.firstSlots.map((slot) => slot.id), focus.filterFirst);
    assert.deepEqual([end.shippedCount, end.firstCount], [focus.shipped.length, size]);
    assert.deepEqual(end.table.map((row) => [row.name, row.available, row.filterFirst, row.shipped, row.alpha]), run.trace.workspaces.map((one) => [one.name, one.available, one.filterFirst, one.shipped, 1]));
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, run.timeline.duration).factors.map((entry) => [entry.factor, entry.fetched])), [[[1, 4], [2, 8], [3, 11], [4, 11]], [[1, 2], [2, 4], [3, 6], [4, 8]]]);
});

test('each further input: every sampled moment is consistent: its rows, k slots each, values in range', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.rows.length, run.trace.ranked.length);
      assert.deepEqual([at.shippedSlots.length, at.firstSlots.length, at.table.length], [run.trace.k, run.trace.k, run.trace.workspaces.length]);
      for (const row of at.rows) for (const value of [row.struck, row.dim, row.picked, row.enter, row.sweep]) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      for (const value of [at.topBox, at.practice, at.boxGrow, ...at.table.map((row) => row.alpha), ...at.shippedSlots.map((slot) => slot.alpha), ...at.firstSlots.map((slot) => slot.alpha)]) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      assert.ok(at.rows.every((row) => row.struck === 0 || !row.mine), `${run.label}: a chunk of the workspace is never struck out`);
      assert.ok(at.rows.every((row) => row.dim === 0 || !row.mine), `${run.label}: a chunk of the workspace is never filtered out`);
    }
  }
});

test('each further input: each row slides into the ranking as its score bar grows to its score, every row seen on its way', () => {
  for (const run of alternates) {
    const ranked = sceneFor(run, run.timeline.duration).rows;
    const frames = momentsOf(run.timeline, 'intro').map((t) => [t, drawnFor(run, t)]);
    const last = new Map();
    const growing = new Set();
    for (const [t, drawn] of frames) for (const rect of drawn.rects.filter((item) => close(item.x, LEFT + 208) && item.h === 8)) {
      const index = Math.round((micro(rect.y) + 9 - LIST_Y) / ROW_H);
      assert.ok(rect.w <= ranked[index].score * 92 + 1e-9 && rect.w >= (last.get(index) ?? 0) - 1e-9, `${run.label}: the bar of ${ranked[index].id} only grows, to its score, at ${t}`);
      if (rect.w > 1e-9 && rect.w < ranked[index].score * 92 - 1e-6) growing.add(index);
      last.set(index, rect.w);
    }
    ranked.forEach((row, index) => assert.ok(close(last.get(index), row.score * 92), `${run.label}: ${row.id} ends at ${row.score}`));
    assert.deepEqual([...growing].sort((a, b) => a - b), ranked.map((row, index) => index), `${run.label}: every bar is seen growing`);
    for (const row of ranked) assert.ok(frames.some(([, drawn]) => drawn.texts.some((entry) => entry.text === row.id && entry.align === 'left' && entry.x < ID_X - 1)), `${run.label}: ${row.id} is seen sliding in`);
  }
});

test('each further input: what shipped: the box of the best k grows down over them, then the strikes sweep across the chunks of other workspaces', () => {
  for (const run of alternates) {
    const size = run.trace.k;
    const ranked = sceneFor(run, run.timeline.duration).rows;
    let tall = 0;
    let grew = 0;
    for (const t of momentsOf(run.timeline, 'shippedRank')) {
      for (const box of drawnFor(run, t).strokes.filter((entry) => entry.color === COLOUR.amber && close(entry.x, LEFT - 3.5))) {
        assert.ok(box.h >= tall - 1e-9 && box.h <= size * ROW_H + 1e-9, `${run.label}: the box only grows at ${t}`);
        if (box.h > 1e-9 && box.h < size * ROW_H - 1) grew += 1;
        tall = box.h;
      }
    }
    assert.ok(close(tall, size * ROW_H), `${run.label}: over the best ${size}`);
    assert.ok(grew > 2, `${run.label}: the box is seen growing down`);
    const strikes = (t) => drawnFor(run, t).paths.filter((path) => path.kind === 'stroke' && path.color === COLOUR.red && path.box[1] < 400).map((path) => [Math.round((path.box[1] + 4.5 - LIST_Y) / ROW_H), micro(path.box[2] - path.box[0])]);
    const end = strikes(beatIn(run, 'shippedFilter').start + 2.5);
    assert.deepEqual(end.map(([index]) => ranked[index].id), ids(droppedOf(run)), run.label);
    assert.ok(end.every(([, w]) => close(w, 266)), `${run.label}: each strike runs the width of its row`);
    assert.ok(momentsOf(run.timeline, 'shippedFilter').some((t) => strikes(t).some(([, w]) => w > 0 && w < 266)), `${run.label}: a strike is seen sweeping`);
  }
});

test('each further input: filtering first, a scan goes down the list and each chunk of another workspace dims once the scan has passed it', () => {
  for (const run of alternates) {
    let scanned = -1;
    for (const t of momentsOf(run.timeline, 'filter')) {
      const now = sceneFor(run, t);
      if (now.scan === null) continue;
      assert.ok(now.scan > scanned, `${run.label}: the scan goes down at ${t}`);
      scanned = now.scan;
      now.rows.forEach((row, index) => { if (row.dim > 0) assert.ok(!row.mine && index < now.scan, `${run.label}: ${row.id} dims only after the scan passed it, at ${t}`); });
      const line = drawnFor(run, t).rects.find((rect) => rect.color === COLOUR.green && rect.h === 2 && rect.w === 318);
      assert.ok(line && close(line.y, LIST_Y + now.scan * ROW_H - 18), `${run.label}: the scan is drawn where it stands at ${t}`);
    }
    assert.ok(scanned > run.trace.ranked.length - 1, `${run.label}: the scan reaches the last chunk`);
  }
});

test('each further input: a chunk that a result keeps flies from its row to its slot, and the slots fill in rank order', () => {
  for (const run of alternates) {
    const focus = focusOf(run);
    const ranked = sceneFor(run, run.timeline.duration).rows;
    const known = new Set(ids(run.trace.ranked));
    for (const [slotRow, kind, kept] of [[LIST_Y, 'shippedFilter', focus.shipped], [LIST_Y + 66, 'rank', focus.filterFirst]]) {
      const flying = momentsOf(run.timeline, kind).map((t) => [t, drawnFor(run, t).texts.filter((entry) => entry.align === 'center' && known.has(entry.text)).map((entry) => [entry.text, micro(entry.x), micro(entry.y)])]);
      kept.forEach((id, index) => {
        const from = rowIdAt(ranked.findIndex((row) => row.id === id), id);
        const to = slotIdAt(slotRow, index);
        let seen = 0;
        for (const [t, texts] of flying) for (const [text, x, y] of texts) {
          if (text !== id || (close(x, micro(to.x)) && close(y, micro(to.y)))) continue;
          const share = (x - from.x) / (to.x - from.x);
          if (!(share > 0 && share < 1)) continue;
          assert.ok(close(y, micro(from.y + (to.y - from.y) * share), 1e-4), `${run.label}: ${id} keeps to its straight way at ${t}`);
          seen += 1;
        }
        assert.ok(seen > 2, `${run.label}: ${id} is seen on its way to slot ${index + 1}`);
        const end = drawnFor(run, beatIn(run, kind).start + beatIn(run, kind).duration - 0.01);
        assert.ok(end.texts.some((entry) => entry.text === id && close(entry.x, to.x) && close(entry.y, to.y)) && end.strokes.some((entry) => close(entry.x, PANEL_X + index * SLOT_PITCH + 0.5) && close(entry.y, slotRow + 10.5)), `${run.label}: ${id} rests in its slot at the end`);
      });
    }
  }
});

test('each further input: the ranking, the slots, the table, the practice line and the key say its own chunks', () => {
  const textsAt = (run) => drawnFor(run, run.timeline.duration).texts;
  const region = (keep) => alternates.map((run) => textsAt(run).filter(keep).map((item) => item.text));
  assert.deepEqual(region((item) => item.x < PANEL_X && item.y >= LIST_Y && item.y < 360), [
    ['1', 'h3', 'harbor', '0.93', '2', 'l2', 'lumen', '0.89', '3', 'h1', 'harbor', '0.86', '4', 'n1', 'nimbus', '0.81', '5', 'q2', 'quarry', '0.76', '6', 'h4', 'harbor', '0.70',
      '7', 'q3', 'quarry', '0.64', '8', 'n2', 'nimbus', '0.55', '9', 'h2', 'harbor', '0.47', '10', 'q1', 'quarry', '0.33', '11', 'l1', 'lumen', '0.21'],
    ['1', 'e2', 'ember', '0.94', '2', 'c1', 'cobalt', '0.87', '3', 'w2', 'willow', '0.79', '4', 'e1', 'ember', '0.73', '5', 'c3', 'cobalt', '0.68', '6', 'e3', 'ember', '0.59',
      '7', 'w1', 'willow', '0.51', '8', 'c2', 'cobalt', '0.42'],
  ]);
  // At rest every chunk of another workspace stands dimmed, its four texts at 0.38.
  assert.deepEqual(region((item) => item.x === ID_X && item.y >= LIST_Y && item.y < 360 && item.alpha < 1), [['l2', 'n1', 'q2', 'q3', 'n2', 'q1', 'l1'], ['e2', 'w2', 'e1', 'e3', 'w1']]);
  assert.deepEqual(alternates.map((run) => textsAt(run).filter((item) => item.x < PANEL_X && item.y >= LIST_Y && item.y < 360).map((item) => item.alpha).filter((alpha) => alpha !== 1 && alpha !== 0.38)), [[], []]);
  assert.deepEqual(region((item) => item.x >= PANEL_X && item.y < 230), [
    ['for the workspace harbor, the best 4', 'rank, then filter (what shipped)', 'h3', 'h1', '2 of 4', 'filter, then rank', 'h3', 'h1', 'h4', 'h2', '4 of 4'],
    ['for the workspace cobalt, the best 2', 'rank, then filter (what shipped)', 'c1', '1 of 2', 'filter, then rank', 'c1', 'c3', '2 of 2'],
  ]);
  assert.deepEqual(region((item) => item.x >= PANEL_X && item.y >= 230 && item.y < 360), [
    ['workspace', 'in index', 'filter, then rank', 'what shipped', 'harbor', '4', 'h3 h1 h4 h2', 'h3 h1', 'lumen', '2', 'l2 l1', 'l2', 'nimbus', '2', 'n1 n2', 'n1', 'quarry', '3', 'q2 q3 q1', '(none)'],
    ['workspace', 'in index', 'filter, then rank', 'what shipped', 'cobalt', '3', 'c1 c3', 'c1', 'willow', '2', 'w2 w1', '(none)', 'ember', '3', 'e2 e1', 'e2'],
  ]);
  // Each workspace keeps one colour in the ranking and the table, a different one from every other workspace.
  for (const run of alternates) {
    const texts = textsAt(run);
    const tints = run.trace.workspaces.map((one) => new Set(texts.filter((item) => item.text === one.name).map((item) => item.color)));
    assert.ok(tints.every((set) => set.size === 1), `${run.label}: one colour each`);
    assert.equal(new Set(tints.map((set) => [...set][0])).size, run.trace.workspaces.length, `${run.label}: no two alike`);
    assert.deepEqual(texts.filter((item) => item.text === '(none)').map((item) => item.color), [COLOUR.red]);
  }
  assert.deepEqual(region((item) => item.y >= 360), [
    ['practice: fetch 8, then filter: harbor gets h3 h1 h4. fetch 11: h3 h1 h4 h2. smallest factor for every workspace: 3', 'the best 4 of everything: where what shipped starts',
      'returned by filtering first', 'dropped afterwards by what shipped', 'l2', 'another workspace, filtered out first'],
    ['practice: fetch 4, then filter: cobalt gets c1. fetch 6: c1 c3. smallest factor for every workspace: 4', 'the best 2 of everything: where what shipped starts',
      'returned by filtering first', 'dropped afterwards by what shipped', 'e2', 'another workspace, filtered out first'],
  ]);
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (one, other) => Math.min(one[2], other[2]) > Math.max(one[0], other[0]) && Math.min(one[3], other[3]) > Math.max(one[1], other[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  assert.deepEqual(restingOf(lessonRun).flatMap((t) => strictIn(drawnFor(lessonRun, t))), []);
  // The lesson's own figure never crowds a text, so the detectors are shown firing on its finished picture with one
  // text copied a little aside: 3 px to the right the table's heading "what shipped" overlaps itself; 14 px lower it
  // touches "a2" under it, which only the strict rule counts (they share under 2 px of height); 12 px higher, in the
  // gap above the table, it meets nothing; and past the right edge it leaves the canvas.
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  const heading = end.texts.find((item) => item.text === 'what shipped');
  const withCopy = (dx, dy) => ({ ...end, texts: [...end.texts, { ...heading, x: heading.x + dx, y: heading.y + dy }] });
  assert.deepEqual(crowdedIn(withCopy(3, 0)), ['"what shipped" overlaps "what shipped"']);
  assert.deepEqual(strictIn(withCopy(3, 0)), ['"what shipped" meets "what shipped"']);
  assert.deepEqual([crowdedIn(withCopy(0, 14)), strictIn(withCopy(0, 14))], [[], ['"a2" meets "what shipped"']]);
  assert.deepEqual([crowdedIn(withCopy(0, -12)), strictIn(withCopy(0, -12))], [[], []]);
  assert.deepEqual(crowdedIn(withCopy(W, 0)), ['"what shipped" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
