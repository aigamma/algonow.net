// The lesson animation must replay the real pairs: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, rankingPairs, hardestPairs, W, H, GRID_X, GRID_Y, CELL_W, CELL_H, PITCH_X, PITCH_Y, BAR } from '../scenarios/ranking-pairs-with-minimum-margin/visuals/pairMiningModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/ranking-pairs-with-minimum-margin/python/fixtures/scores.json');
const expected = read('../scenarios/ranking-pairs-with-minimum-margin/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { scores, minMargin } = data;
const names = (pairs) => pairs.map(([query, better, worse, margin]) => `${query} ${better}>${worse} ${margin}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const every = rankingPairs(scores, 0);
  assert.equal(every.length, 13);
  assert.deepEqual(names(every).slice(0, 4), ['q1 p2>p4 0.02', 'q1 p2>p1 0.37', 'q1 p2>p5 0.4', 'q1 p2>p3 0.82']);
  assert.deepEqual(names(every).slice(10), ['q2 p7>p6 0.4', 'q2 p7>p8 0.42', 'q2 p6>p8 0.02']);
  const kept = rankingPairs(scores, minMargin);
  assert.equal(kept.length, 10);
  assert.deepEqual(names(every).filter((name) => !names(kept).includes(name)), ['q1 p2>p4 0.02', 'q1 p1>p5 0.03', 'q2 p6>p8 0.02']);
  assert.equal(0.5 - 0.4 < 0.1, true, 'in floats this difference is a hair under 0.1');
  assert.deepEqual(rankingPairs({ q: [['a', 0.5], ['b', 0.4]] }, 0.1), [['q', 'a', 'b', 0.1]], 'and it is kept all the same');
  assert.deepEqual(names(rankingPairs({ q: [['b', 0.5], ['a', 0.5], ['c', 0.9]] }, 0)), ['q c>a 0.4', 'q c>b 0.4', 'q a>b 0'], 'equal scores go by id');
  assert.deepEqual(rankingPairs({ q: [['a', 0.9]] }, 0.1), []);
  assert.deepEqual(names(hardestPairs(scores, minMargin, 3)), ['q1 p4>p1 0.35', 'q1 p2>p1 0.37', 'q1 p4>p5 0.38', 'q2 p7>p6 0.4', 'q2 p7>p8 0.42']);
  assert.deepEqual(names(hardestPairs({ q: [['k', 0.3], ['a', 0.7], ['z', 0.9], ['m', 0.5]] }, 0.3, 1)), ['q z>m 0.4'], 'equal margins keep the order of the ranking');
  assert.equal(hardestPairs(scores, minMargin, 99).length, kept.length);
  assert.throws(() => rankingPairs(scores, -0.1), /min_margin must not be negative/);
  assert.throws(() => hardestPairs(scores, minMargin, 0), /per_query must be at least 1/);
  assert.deepEqual(scores.q1[0], ['p1', 0.55], 'the input keeps its order');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'pairs', 'shipped', 'noise', 'margin', 'balance', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['2 queries. For each one the teacher scored some passages: 5 for q1 and 3 for q2',
    'the best passage of q1 is p2 with 0.92',
    'Take every pair of passages of a query once, the better one first', 'That is 10 for q1 and 3 for q2',
    'What shipped trained the student on all 13 pairs',
    "the teacher's scores move by up to 0.03 between two runs. Two scores closer than 0.06 can swap, and 3 pairs are that close: 0.02, 0.03 and 0.02 apart",
    'Keep a pair only when its scores differ by at least 0.10. 10 pairs are kept, and the 3 that could swap are left out',
    'q1 still supplies 8 of the 10 pairs',
    'keep at most 3 pairs for each query, the ones with the smallest margins that pass. That leaves 3 for q1 and 2 for q2']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the pairs are written one at a time, each in the cell of its two passages', () => {
  assert.equal(scene(beatOf('intro').start + 3).written, 0);
  const pairs = beatOf('pairs');
  let previous = 0;
  for (let t = pairs.start; t < pairs.start + pairs.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.written >= previous && at.written - previous <= 1, `at ${t}`);
    assert.deepEqual(at.cells.map((cell) => cell.shown), at.cells.map((cell, index) => index < at.written), 'in the order the function builds them');
    assert.ok(at.cells.every((cell) => cell.shippedMark === 0 && cell.shakyMark === 0 && cell.decided === 0), 'no mark yet');
    if (at.lines.pairs > 0) assert.equal(at.written, 13, 'the count is written after the last pair');
    previous = at.written;
  }
  assert.equal(previous, 13);
  const cells = scene(pairs.start + pairs.duration - 0.01).cells;
  assert.deepEqual(cells.filter((cell) => cell.query === 'q1').map((cell) => [cell.row, cell.column]), [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [1, 3], [2, 2], [2, 3], [3, 3]], 'the upper triangle, row by row');
  assert.deepEqual(cells.filter((cell) => cell.query === 'q2').map((cell) => [cell.row, cell.column]), [[0, 0], [0, 1], [1, 1]]);
  assert.ok(cells.every((cell) => cell.column >= cell.row), 'no pair the other way round, and none with itself');
  assert.deepEqual(scene(0).queries.map((entry) => entry.ranked.map(([name]) => name)), [['p2', 'p4', 'p1', 'p5', 'p3'], ['p7', 'p6', 'p8']]);
});

test('what shipped marks every pair, the wobble marks three, and the margin keeps the other ten', () => {
  const shipped = scene(beatOf('shipped').start + 2);
  assert.equal(shipped.cells.filter((cell) => cell.shippedMark === 1).length, 13);
  assert.ok(shipped.cells.every((cell) => cell.shakyMark === 0 && cell.decided === 0));
  const noise = scene(beatOf('noise').start + 2);
  assert.deepEqual(noise.cells.filter((cell) => cell.shakyMark === 1).map((cell) => `${cell.better}>${cell.worse}`), ['p2>p4', 'p1>p5', 'p6>p8']);
  assert.equal(noise.cells.filter((cell) => cell.shippedMark === 1).length, 13, 'they are still pairs that shipped');
  const margin = scene(beatOf('margin').start + 2);
  assert.ok(margin.cells.every((cell) => cell.decided === 1 && cell.shippedMark === 0), 'the marks of what shipped give way to the decision');
  assert.equal(margin.cells.filter((cell) => cell.kept).length, 10);
  assert.deepEqual(margin.cells.filter((cell) => !cell.kept).map((cell) => cell.margin), [0.02, 0.03, 0.02]);
  assert.ok(margin.cells.every((cell) => cell.kept !== cell.shaky), 'here the pairs left out are exactly the ones that could swap');
});

test('the summary lines are written in the order of the steps', () => {
  const order = ['pairs', 'shipped', 'noise', 'margin', 'balance', 'practice'];
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const { lines } = scene(t);
    for (let index = 1; index < order.length; index += 1) {
      if (lines[order[index]] > 0) assert.equal(lines[order[index - 1]], 1, `${order[index]} follows ${order[index - 1]} at ${t}`);
    }
  }
  assert.equal(scene(beatOf('balance').start + 2).lines.balance, 1);
  assert.equal(scene(beatOf('practice').start + 0.3).lines.practice, 0);
  const practice = scene(beatOf('practice').start + 2);
  assert.deepEqual(practice.cells.filter((cell) => cell.practiceMark === 1).map((cell) => `${cell.better}>${cell.worse}`), ['p2>p1', 'p4>p1', 'p4>p5', 'p7>p6', 'p7>p8']);
});

test('the final scene holds every pair with its decision and the practice marks', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.minMargin, end.wobble, end.perQuery, end.written], [0.1, 0.03, 3, 13]);
  assert.deepEqual(end.lines, { pairs: 1, shipped: 1, noise: 1, margin: 1, balance: 1, practice: 1 });
  assert.deepEqual(end.queries.map((entry) => [entry.query, entry.pairs, entry.kept, entry.hardest, entry.shown]), [['q1', 10, 8, 3, 1], ['q2', 3, 2, 2, 1]]);
  assert.ok(end.cells.every((cell) => cell.shown && cell.decided === 1 && cell.shippedMark === 0));
  assert.equal(end.cells.filter((cell) => cell.practiceMark === 1).length, 5);
  assert.ok(end.cells.filter((cell) => cell.hardest).every((cell) => cell.kept), 'a hardest pair is always a kept pair');
});

test('every sampled moment is consistent: thirteen cells, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.cells.length, at.queries.length], [13, 2]);
    for (const cell of at.cells) for (const value of [cell.shippedMark, cell.shakyMark, cell.decided, cell.practiceMark]) assert.ok(value >= 0 && value <= 1);
    for (const value of Object.values(at.lines)) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.written >= 0 && at.written <= 13);
    if (at.cells.some((cell) => cell.shippedMark > 0 || cell.shakyMark > 0 || cell.decided > 0)) assert.equal(at.written, 13, 'marks only on a full grid');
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo', 'arc']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// The passages move from the order their scores came in to the order of their scores; each pair grows a bar as
// long as its margin as it is written down; every outline grows out of the middle of its cell; the pairs left out
// are struck through from one corner to the other; and the practice dots grow in the order the variation picks them.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const AMBER = '#f0b94b', GREEN = '#62d98a', RED = '#e2606c', DIM = '#9aa5bd';
const queryOf = (cell) => END.queries.findIndex((entry) => entry.query === cell.query);
const cornerOf = (cell) => [GRID_X[queryOf(cell)] + cell.column * PITCH_X, GRID_Y + cell.row * PITCH_Y];

test('the passages sort from the order their scores came in into the order of their scores, passing side by side, and then head the columns', () => {
  const intro = beatOf('intro');
  END.queries.forEach((entry, which) => {
    const arrived = scores[entry.query].map(([name]) => name);
    const rows = entry.ranked.map(([name]) => name).slice(0, -1);
    const columns = entry.ranked.map(([name]) => name).slice(1);
    const slotBefore = (name) => arrived.filter((other) => rows.includes(other)).indexOf(name);
    const rowY = (slot) => GRID_Y + slot * PITCH_Y + 21;
    const labelsAt = (t) => { const drawn = drawnAt(t); return rows.map((name) => drawn.texts.find((text) => text.text === name && text.align === 'left')); };
    const first = labelsAt(intro.start + 1.0);
    assert.deepEqual(first.map((text) => [text.x, text.y]), rows.map((name) => [GRID_X[which] - 90, rowY(slotBefore(name))]), `${entry.query}: the rows come in the order the scores came in`);
    const last = labelsAt(intro.start + intro.duration - 0.01);
    assert.deepEqual(last.map((text) => [micro(text.x), micro(text.y)]), rows.map((name, slot) => [GRID_X[which] - 90, micro(rowY(slot))]), `${entry.query}: and end in the order of the scores`);
    let moving = 0;
    for (const t of momentsOf(timeline, 'intro')) {
      const now = labelsAt(t);
      if (now.some((text) => !text)) continue;
      now.forEach((text, index) => {
        for (const other of now.slice(index + 1)) assert.ok(Math.abs(text.y - other.y) >= 12 || Math.abs(text.x - other.x) >= 16, `${text.text} and ${other.text} pass side by side, never on top of each other (${t})`);
        const [from, to] = [first[index].y, last[index].y];
        assert.ok(text.y >= Math.min(from, to) - 1e-9 && text.y <= Math.max(from, to) + 1e-9, `${text.text} keeps between where it came in and its place (${t})`);
      });
      if (now.some((text, index) => Math.abs(text.y - first[index].y) > 1 && Math.abs(text.y - last[index].y) > 1)) moving += 1;
      const heads = drawnAt(t).texts.filter((text) => text.align === 'center' && columns.includes(text.text));
      if (heads.length) assert.equal(scene(t).queries[which].sorted, 1, `${entry.query}: the columns come once the rows are sorted (${t})`);
      for (const text of heads) assert.ok(text.y >= GRID_Y - 26 - 10 - 1e-9 && text.y <= GRID_Y - 26 + 1e-9, `${text.text} drops into the head of its column (${t})`);
    }
    assert.ok(moving > 5, `${entry.query}: the passages are seen moving into the order of their scores`);
    const heads = drawnAt(intro.start + intro.duration - 0.01).texts.filter((text) => text.align === 'center' && columns.includes(text.text));
    assert.deepEqual(heads.map((text) => [text.text, text.x, text.y]), columns.map((name, column) => [name, GRID_X[which] + column * PITCH_X + CELL_W / 2, GRID_Y - 26]));
  });
});

test('each pair grows a bar as long as its margin as it is written down, and only the bars of kept pairs reach the margin needed', () => {
  const barOf = (drawn, cell) => { const [x, y] = cornerOf(cell); return drawn.rects.find((rect) => rect.color === DIM && rect.x === x + BAR.left && rect.y === y + BAR.y && rect.h === BAR.high); };
  let growing = 0;
  for (const t of momentsOf(timeline, 'pairs')) {
    const drawn = drawnAt(t);
    for (const cell of scene(t).cells.filter((item) => item.shown)) {
      const bar = barOf(drawn, cell);
      assert.ok(bar && bar.w >= 0 && bar.w <= BAR.per * cell.margin + 1e-9, `${cell.better}>${cell.worse} at ${t}`);
      if (bar.w > 0 && bar.w < BAR.per * cell.margin - 1e-6) growing += 1;
    }
  }
  assert.ok(growing > 10, 'the bars are seen growing');
  const done = drawnAt(beatOf('pairs').start + beatOf('pairs').duration - 0.01);
  assert.deepEqual(END.cells.map((cell) => micro(barOf(done, cell).w)), END.cells.map((cell) => micro(BAR.per * cell.margin)), 'every bar is as long as its margin');
  const end = drawnAt(timeline.duration);
  for (const cell of END.cells) {
    const [x, y] = cornerOf(cell);
    const tick = end.rects.find((rect) => rect.color === GREEN && within(rect.x, x + BAR.left + BAR.per * minMargin - 0.5) && within(rect.y, y + BAR.y + BAR.high / 2 - BAR.tick / 2) && rect.h === BAR.tick);
    assert.ok(tick, `${cell.better}>${cell.worse}: the margin needed is marked on its bar`);
    assert.equal(barOf(end, cell).w >= tick.x + 0.5 - (x + BAR.left), cell.kept, `${cell.better}>${cell.worse}: its bar reaches the tick exactly when it is kept`);
  }
});

test('every outline grows out of the middle of its cell, and the pairs left out are struck through from one corner to the other', () => {
  for (const [kind, color, inset, which] of [['shipped', AMBER, 0, () => true], ['noise', RED, 3, (cell) => cell.shaky], ['margin', GREEN, 0, (cell) => cell.kept]]) {
    let growing = 0;
    for (const t of momentsOf(timeline, kind)) {
      for (const stroke of drawnAt(t).strokes.filter((item) => item.color === color && item.y < 400)) {
        const cell = END.cells.find((item) => { const [x, y] = cornerOf(item); return within(stroke.x + stroke.w / 2, x + CELL_W / 2, 1e-6) && within(stroke.y + stroke.h / 2, y + CELL_H / 2, 1e-6); });
        assert.ok(cell && which(cell), `${kind}: centred on a cell it marks (${t})`);
        assert.ok(stroke.w <= CELL_W - 2 * inset - 1 + 1e-9 && within(stroke.h / (CELL_H - 2 * inset - 1), stroke.w / (CELL_W - 2 * inset - 1), 1e-9), `${kind}: in the shape of the cell`);
        if (stroke.w < CELL_W - 2 * inset - 2) growing += 1;
      }
    }
    assert.ok(growing > 3, `${kind}: the outlines are seen growing`);
  }
  let striking = 0;
  for (const t of momentsOf(timeline, 'margin')) {
    for (const path of drawnAt(t).paths.filter((item) => item.kind === 'stroke' && item.color === RED)) {
      const cell = END.cells.find((item) => { const [x, y] = cornerOf(item); return within(path.box[0], x + 8) && within(path.box[3], y + CELL_H - 8); });
      assert.ok(cell && !cell.kept, `a strike starts at the lower left corner of a pair left out (${t})`);
      const reach = (path.box[2] - path.box[0]) / (CELL_W - 16);
      assert.ok(within((path.box[3] - path.box[1]) / (CELL_H - 16), reach, 1e-9) && reach <= 1 + 1e-9, 'along the diagonal');
      if (reach < 1 - 1e-6) striking += 1;
    }
  }
  assert.ok(striking > 2, 'the strikes are seen being drawn');
});

test('the practice dots grow in the order the variation picks them, the smallest margins of each query first', () => {
  const picked = trace.practice.pairs.map(([query, better, worse]) => END.cells.find((cell) => cell.query === query && cell.better === better && cell.worse === worse));
  for (const query of ['q1', 'q2']) {
    const margins = picked.filter((cell) => cell.query === query).map((cell) => cell.margin);
    assert.deepEqual(margins, [...margins].sort((a, b) => a - b), `${query}: smallest margins first`);
  }
  const radius = (drawn, cell) => {
    const [x, y] = cornerOf(cell);
    const dot = drawn.paths.find((path) => path.kind === 'fill' && path.color === AMBER && within((path.box[0] + path.box[2]) / 2, x + CELL_W - 9) && within((path.box[1] + path.box[3]) / 2, y + 9));
    return dot ? (dot.box[2] - dot.box[0]) / 2 : 0;
  };
  let growing = 0;
  for (const t of momentsOf(timeline, 'practice')) {
    const drawn = drawnAt(t);
    const radii = picked.map((cell) => radius(drawn, cell));
    for (let rank = 1; rank < radii.length; rank += 1) assert.ok(radii[rank - 1] >= radii[rank] - 1e-9, `a dot grows only after the one picked before it (${t})`);
    if (radii.some((value) => value > 0 && value < 3.5 - 1e-6)) growing += 1;
  }
  assert.ok(growing > 5, 'the dots are seen growing');
  assert.deepEqual(picked.map((cell) => micro(radius(drawnAt(timeline.duration), cell))), [3.5, 3.5, 3.5, 3.5, 3.5]);
});

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further sets of scores, each traced by the Python solution in
// alternate-traces.json: seven passages of q3 and q4, where a wobble of 0.02 puts two pairs inside the 0.04 by which two
// scores can move, a margin of 0.05 keeps the other seven, and the practice keeps one pair for each query; then seven
// passages of q7 and q8, five and two, where a wobble of 0.05 puts four pairs inside 0.10, a margin of 0.15 keeps the
// other seven, and the practice keeps two and one. Each must replay its stored trace; its captions must say what its
// scores give; its passages, bars, outlines, strikes and dots must move and stand as the lesson's do, at its own
// places; and every text must stay on the canvas and apart from the others.
import { motionRecorder } from './helpers/lesson-motion.mjs';
import { EM, PACE } from '../scenarios/ranking-pairs-with-minimum-margin/visuals/pairMiningModel.js';

const alternateTraces = read('../scenarios/ranking-pairs-with-minimum-margin/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/ranking-pairs-with-minimum-margin/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run) => sceneFor(run, run.timeline.duration);
const cornerIn = (run, cell) => [GRID_X[run.trace.queries.findIndex((entry) => entry.query === cell.query)] + cell.column * PITCH_X, GRID_Y + cell.row * PITCH_Y];
const INK = '#e9edf6';
const f2 = (value) => value.toFixed(2);
const nameOf = (cell) => `${cell.query} ${cell.better}>${cell.worse}`;

// The captions a set of scores gives, written again from the scores alone, without the model's pairs, trace or
// timeline: every two passages of a query compared in whole hundredths, the higher score the better one.
const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const hundredth = (value) => Math.round(value * 100);
const two = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const captionsFrom = (input) => {
  const { scores: given, minMargin: margin, wobble, perQuery } = input;
  const queryNames = Object.keys(given);
  const pairsOf = (query) => {
    const order = [...given[query]].sort((a, b) => hundredth(b[1]) - hundredth(a[1]));
    const out = [];
    order.forEach(([better, high], at) => order.slice(at + 1).forEach(([worse, low]) => out.push({ better, worse, cents: hundredth(high) - hundredth(low) })));
    return out;
  };
  const all = queryNames.flatMap((query) => pairsOf(query));
  const shaky = all.filter((pair) => pair.cents < 2 * hundredth(wobble));
  const keptOf = (query) => pairsOf(query).filter((pair) => pair.cents >= hundredth(margin)).length;
  const kept = queryNames.reduce((sum, query) => sum + keptOf(query), 0);
  const [first] = queryNames;
  const [best] = [...given[first]].sort((a, b) => b[1] - a[1]);
  const most = perQuery === 1 ? 'keep at most 1 pair for each query, the one with the smallest margin that passes'
    : `keep at most ${perQuery} pairs for each query, the ones with the smallest margins that pass`;
  return [
    `${queryNames.length} queries. For each one the teacher scored some passages: ${say(queryNames.map((query) => `${given[query].length} for ${query}`))}. Sorted by score, the best passage of ${first} is ${best[0]} with ${two(hundredth(best[1]))}.`,
    `Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is ${say(queryNames.map((query) => `${pairsOf(query).length} for ${query}`))}.`,
    `What shipped trained the student on all ${all.length} pairs.`,
    `But the teacher's scores move by up to ${two(hundredth(wobble))} between two runs. Two scores closer than ${two(2 * hundredth(wobble))} can swap, and ${shaky.length} pairs are that close: ${say(shaky.map((pair) => two(pair.cents)))} apart.`,
    `Keep a pair only when its scores differ by at least ${two(hundredth(margin))}. ${kept} pairs are kept, and the ${all.length - kept} that could swap are left out.`,
    `${first} still supplies ${keptOf(first)} of the ${kept} pairs, because it has more passages. The margin does not change that.`,
    `Practice variation: ${most}. That leaves ${say(queryNames.map((query) => `${Math.min(perQuery, keptOf(query))} for ${query}`))}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const scored = (query, name, value) => (out) => { out.scores[query] = out.scores[query].map(([passage, score]) => [passage, passage === name ? value : score]); };
const renamed = (query, from, to) => (out) => { out.scores[query] = out.scores[query].map(([passage, score]) => [passage === from ? to : passage, score]); };
const requeried = (from, to) => (out) => { out.scores = Object.fromEntries(Object.entries(out.scores).map(([query, passages]) => [query === from ? to : query, passages])); };
const [second, third] = alternates.map((run) => run.data);
// The lesson's own captions and summary lines as published before the further inputs.
const PUBLISHED = [
  '2 queries. For each one the teacher scored some passages: 5 for q1 and 3 for q2. Sorted by score, the best passage of q1 is p2 with 0.92.',
  'Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is 10 for q1 and 3 for q2.',
  'What shipped trained the student on all 13 pairs.',
  "But the teacher's scores move by up to 0.03 between two runs. Two scores closer than 0.06 can swap, and 3 pairs are that close: 0.02, 0.03 and 0.02 apart.",
  'Keep a pair only when its scores differ by at least 0.10. 10 pairs are kept, and the 3 that could swap are left out.',
  'q1 still supplies 8 of the 10 pairs, because it has more passages. The margin does not change that.',
  'Practice variation: keep at most 3 pairs for each query, the ones with the smallest margins that pass. That leaves 3 for q1 and 2 for q2.',
];
// Each input's summary lines and the label of its key, as [text, x, y, color]; the lesson's first.
const LINES = [
  [['every pair once, with the gap between the two scores: 10 for q1, 3 for q2', 28, 308, INK], ['what shipped trained on all 13', 28, 328, AMBER],
    ['a score moves by up to 0.03 between runs, so 3 pairs under 0.06 can come out the other way round', 28, 348, RED],
    ['with a margin of at least 0.10: 10 kept, 3 left out', 28, 368, GREEN], ['kept pairs: 8 for q1, 2 for q2', 28, 388, GREEN],
    ['practice: at most 3 for each query, the smallest margins that pass: 3 for q1, 2 for q2', 28, 408, AMBER],
    ['a bar as long as the margin, a tick at 0.10', 594, 443, DIM]],
  [['every pair once, with the gap between the two scores: 6 for q3, 3 for q4', 28, 308, INK], ['what shipped trained on all 9', 28, 328, AMBER],
    ['a score moves by up to 0.02 between runs, so 2 pairs under 0.04 can come out the other way round', 28, 348, RED],
    ['with a margin of at least 0.05: 7 kept, 2 left out', 28, 368, GREEN], ['kept pairs: 5 for q3, 2 for q4', 28, 388, GREEN],
    ['practice: at most 1 for each query, the smallest margin that passes: 1 for q3, 1 for q4', 28, 408, AMBER],
    ['a bar as long as the margin, a tick at 0.05', 594, 443, DIM]],
  [['every pair once, with the gap between the two scores: 10 for q7, 1 for q8', 28, 308, INK], ['what shipped trained on all 11', 28, 328, AMBER],
    ['a score moves by up to 0.05 between runs, so 4 pairs under 0.10 can come out the other way round', 28, 348, RED],
    ['with a margin of at least 0.15: 7 kept, 4 left out', 28, 368, GREEN], ['kept pairs: 6 for q7, 1 for q8', 28, 388, GREEN],
    ['practice: at most 2 for each query, the smallest margins that pass: 2 for q7, 1 for q8', 28, 408, AMBER],
    ['a bar as long as the margin, a tick at 0.15', 594, 443, DIM]],
];
const linesIn = (drawn, lines) => lines.map(([text, x, y, color]) => drawn.texts.filter((item) => item.text === text && item.x === x && item.y === y && item.color === color && item.alpha === 1).length);

test('the further inputs replay what the Python solution does, and their captions say what each set of scores gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.trace, run.stored, run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the scores alone give the captions`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '2 queries. For each one the teacher scored some passages: 4 for q3 and 3 for q4. Sorted by score, the best passage of q3 is p12 with 0.71.',
    'Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is 6 for q3 and 3 for q4.',
    'What shipped trained the student on all 9 pairs.',
    "But the teacher's scores move by up to 0.02 between two runs. Two scores closer than 0.04 can swap, and 2 pairs are that close: 0.03 and 0.02 apart.",
    'Keep a pair only when its scores differ by at least 0.05. 7 pairs are kept, and the 2 that could swap are left out.',
    'q3 still supplies 5 of the 7 pairs, because it has more passages. The margin does not change that.',
    'Practice variation: keep at most 1 pair for each query, the one with the smallest margin that passes. That leaves 1 for q3 and 1 for q4.',
  ], [
    '2 queries. For each one the teacher scored some passages: 5 for q7 and 2 for q8. Sorted by score, the best passage of q7 is p19 with 0.66.',
    'Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is 10 for q7 and 1 for q8.',
    'What shipped trained the student on all 11 pairs.',
    "But the teacher's scores move by up to 0.05 between two runs. Two scores closer than 0.10 can swap, and 4 pairs are that close: 0.04, 0.08, 0.04 and 0.06 apart.",
    'Keep a pair only when its scores differ by at least 0.15. 7 pairs are kept, and the 4 that could swap are left out.',
    'q7 still supplies 6 of the 7 pairs, because it has more passages. The margin does not change that.',
    'Practice variation: keep at most 2 pairs for each query, the ones with the smallest margins that pass. That leaves 2 for q7 and 1 for q8.',
  ]]);
});

test("the lesson's own captions and summary lines are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'and its scores alone give them');
  assert.deepEqual(linesIn(drawnFor(lessonRun, timeline.duration), LINES[0]), [1, 1, 1, 1, 1, 1, 1]);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const featuresOf = (run) => {
    const { queries, pairs, practice, minMargin, wobble } = run.trace;
    const [first] = queries;
    const picks = practice.pairs.map(([query, better, worse]) => pairs.findIndex((pair) => pair.query === query && pair.better === better && pair.worse === worse));
    const rowsFrom = sceneFor(run, 0).queries.map((entry) => entry.rowFrom);
    return [queries.map((entry) => entry.ranked.length), queries.map((entry) => entry.pairs), queries.map((entry) => entry.kept),
      queries.map((entry) => pairs.filter((pair) => pair.query === entry.query && pair.shaky).length), minMargin, wobble, practice.perQuery,
      queries.map((entry) => entry.hardest), `${first.ranked[0][0]} ${first.ranked[0][1]}`, rowsFrom,
      picks.every((index, at) => at === 0 || index > picks[at - 1]) ? 'picked in the order of the grid' : 'picked out of the order of the grid'];
  };
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [[5, 3], [10, 3], [8, 2], [2, 1], 0.1, 0.03, 3, [3, 2], 'p2 0.92', [[1, 2, 0, 3], [1, 0]], 'picked out of the order of the grid']);
  assert.deepEqual(others, [
    [[4, 3], [6, 3], [5, 2], [1, 1], 0.05, 0.02, 1, [1, 1], 'p12 0.71', [[2, 0, 1], [1, 0]], 'picked in the order of the grid'],
    [[5, 2], [10, 1], [6, 1], [4, 0], 0.15, 0.05, 2, [2, 1], 'p19 0.66', [[2, 3, 0, 1], [0]], 'picked out of the order of the grid'],
  ]);
  // Every feature but the last differs from the lesson's in each further input, and the last, the order in which the
  // practice picks, in input 2.
  others.forEach((features, which) => features.slice(0, -1).forEach((value, index) => assert.notDeepEqual(value, own[index], `input ${which + 2}, feature ${index}`)));
  assert.notDeepEqual(others[0].at(-1), own.at(-1));
  // No name of a query or a passage is shared, and no two shaky margins are listed alike.
  const namesOf = (run) => run.trace.queries.flatMap((entry) => [entry.query, ...entry.ranked.map(([name]) => name)]);
  const all = [lessonRun, ...alternates].flatMap(namesOf);
  assert.equal(new Set(all).size, all.length);
  const shakyOf = (run) => run.trace.pairs.filter((pair) => pair.shaky).map((pair) => pair.margin);
  assert.deepEqual(alternates.map(shakyOf), [[0.03, 0.02], [0.04, 0.08, 0.04, 0.06]]);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

// Every shape the limits allow, 4 and 2 passages, 4 and 3, 5 and 2, and 5 and 3, each built with names of 6
// characters and as many pairs that could swap as the limits allow: the first query keeps only two pairs and the
// second one, so the noise step lists every other margin.
const SHAPES = [[4, 2], [4, 3], [5, 2], [5, 3]];
const shapeInput = ([first, rest]) => {
  const firstScores = { 4: [0.57, 0.53, 0.5, 0.49], 5: [0.57, 0.53, 0.52, 0.5, 0.49] }[first];
  const restScores = { 2: [0.4, 0.3], 3: [0.4, 0.36, 0.33] }[rest];
  return { scores: { queryA: firstScores.map((score, n) => [`pas00${n}`, score]), queryB: restScores.map((score, n) => [`pas10${n}`, score]) },
    minMargin: 0.07, wobble: 0.03, perQuery: 1 };
};

test("each further input: its timeline is the lesson's, and every caption of every shape the limits allow reads at sixty characters a second or less, with every text on the canvas and apart", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  let fastest = ['', 0];
  for (const shape of SHAPES) {
    const run = runOf(shapeInput(shape), `${shape[0]} and ${shape[1]} passages`);
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    const pairs = shape[0] * (shape[0] - 1) / 2 + shape[1] * (shape[1] - 1) / 2;
    assert.deepEqual([run.trace.queries.map((entry) => entry.kept), run.trace.pairs.filter((pair) => pair.shaky).length], [[2, 1], pairs - 3], run.label);
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= PACE, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[1]) fastest = [beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual([fastest[0], fastest[1].toFixed(1)], ['noise', '51.8'], 'the fastest caption lists ten margins');
  for (const run of [lessonRun, ...alternates]) {
    for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= fastest[1], `${run.label}, ${beat.kind}`);
  }
});

test('the further inputs: refuse() turns away scores the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  fits(second, 'input 2');
  fits(third, 'input 3');
  // Names of a letter and up to five more letters or digits, checked first.
  fits(edit(second, renamed('q3', 'p9', 'p12345')), 'six characters');
  throws(edit(second, renamed('q3', 'p9', 'p123456')), 'the name "p123456" is not a letter and up to five more letters or digits: a longer one runs into its score');
  fits(edit(second, requeried('q3', 'query3')), 'a query of six characters');
  throws(edit(second, requeried('q3', 'query33')), 'the name "query33" is not a letter and up to five more letters or digits: a longer one runs into its score');
  throws(edit(second, requeried('q4', '12')), 'the name "12" is not a letter and up to five more letters or digits: a longer one runs into its score', 'and before its key moves first');
  // Two queries, each with 2 to 5 passages, the first with more.
  throws(edit(second, (out) => { out.scores.q5 = [['p30', 0.9], ['p31', 0.2]]; }), '3 queries: the figure has a grid for each of 2');
  throws(edit(second, (out) => { delete out.scores.q4; }), '1 query: the figure has a grid for each of 2');
  throws(edit(third, (out) => { out.scores.q7.push(['p23', 0.95]); }), 'q7 has 6 passages: a grid has room for 2 to 5, above the lines');
  throws(edit(third, (out) => { out.scores.q8.pop(); }), 'q8 has 1 passage: a grid has room for 2 to 5, above the lines');
  throws(edit(second, (out) => { out.scores.q4.push(['p16', 0.9]); }), 'q3 has no more passages than q4: the captions say it supplies more pairs because it has more passages');
  // At most 14 pairs: 5 and 3 passages make 13, and 5 and 4 make 16.
  fits(edit(third, (out) => { out.scores.q8.push(['p23', 0.37]); }), '13 pairs');
  throws(edit(third, (out) => { out.scores.q8.push(['p23', 0.37], ['p24', 0.85]); }), '16 pairs: the pairs step writes one every 0.28 s and has room for 14');
  throws(edit(second, renamed('q3', 'p9', 'p10')), 'q3 names a passage twice');
  // Scores in whole hundredths from 0 to 1, no two alike in a query.
  fits(edit(third, scored('q8', 'p22', 1)), 'a score of 1');
  throws(edit(third, scored('q8', 'p22', 1.01)), 'the score 1.01 of p22 is not a whole hundredth from 0 to 1: the figure writes two decimals and draws a margin of 1 as a full bar');
  fits(edit(second, scored('q4', 'p14', 0)), 'a score of 0');
  throws(edit(second, scored('q4', 'p14', -0.01)), 'the score -0.01 of p14 is not a whole hundredth from 0 to 1: the figure writes two decimals and draws a margin of 1 as a full bar');
  throws(edit(second, scored('q3', 'p10', 0.345)), 'the score 0.345 of p10 is not a whole hundredth from 0 to 1: the figure writes two decimals and draws a margin of 1 as a full bar');
  fits(edit(third, scored('q7', 'p16', 0.61)), 'scores 0.01 apart');
  throws(edit(third, scored('q7', 'p16', 0.62)), 'p16 and p20 have the same score: neither is the better one');
  // A wobble and a margin in whole hundredths, the margin above two wobbles.
  throws(edit(second, (out) => { out.wobble = 0; }), 'a wobble of 0 is not a whole hundredth above 0');
  throws(edit(second, (out) => { out.wobble = 0.021; }), 'a wobble of 0.021 is not a whole hundredth above 0');
  fits(edit(second, (out) => { out.wobble = 0.01; scored('q3', 'p12', 0.69)(out); scored('q4', 'p15', 0.46)(out); }), 'a wobble of 0.01');
  throws(edit(second, (out) => { out.minMargin = 0.051; }), 'a margin of 0.051 is not a whole hundredth: the figure writes two decimals');
  throws(edit(second, (out) => { out.minMargin = 0.04; }), 'a margin of 0.04 is not above two wobbles, 0.04: the lesson sets it above them, because each of the two scores can move');
  // The margin leaves out exactly the pairs that could swap, at least two of them.
  fits(edit(second, (out) => { out.minMargin = 0.22; }), 'a margin of 0.22 keeps the pair 0.22 apart');
  throws(edit(second, (out) => { out.minMargin = 0.23; }), 'the pair p10 and p11, 0.22 apart, is left out though it could not swap: the captions say the margin leaves out exactly the pairs that could swap');
  throws(edit(second, scored('q3', 'p12', 0.73)), '1 pair could swap: the captions speak of pairs that are that close');
  // Each query keeps a pair, the first more than the second.
  fits(edit(third, scored('q8', 'p22', 0.55)), 'the second query keeps its pair 0.15 apart');
  throws(edit(third, scored('q8', 'p22', 0.45)), 'q8 keeps no pair: the balance step compares what the two queries supply');
  const close = (out) => { out.scores.q3 = [['p9', 0.69], ['p10', 0.68], ['p11', 0.12], ['p12', 0.71]]; };
  fits(edit(second, close), 'the first query keeps 3 pairs and the second 2');
  throws(edit(second, (out) => { close(out); scored('q4', 'p15', 0.71)(out); }), 'q3 keeps no more pairs than q4: the captions say it still supplies more');
  // The practice keeps fewer pairs than the first query has, a whole number of them, with no tie at its cut.
  fits(edit(third, (out) => { out.perQuery = 5; }), 'at most 5 of 6');
  throws(edit(third, (out) => { out.perQuery = 6; }), 'at most 6 pairs for each query keeps all 6 of q7: the practice is there to keep fewer');
  throws(edit(third, (out) => { out.perQuery = 1.5; }), 'at most 1.5 pairs for each query is not a whole number');
  assert.throws(() => buildTrace(edit(third, (out) => { out.perQuery = 0; })), /per_query must be at least 1/);
  fits(edit(third, scored('q7', 'p18', 0.25)), 'no tie at the cut');
  throws(edit(third, scored('q7', 'p18', 0.26)), "two pairs of q7 are 0.32 apart at the practice's cut: the captions do not say which one the variation keeps");
});

test('each further input: the passages sort from the order their scores came in into the order of their scores, passing side by side, and then head the columns', () => {
  for (const run of alternates) {
    const intro = beatIn(run, 'intro');
    endOf(run).queries.forEach((entry, which) => {
      const what = `${run.label} ${entry.query}`;
      const arrived = run.data.scores[entry.query].map(([name]) => name);
      const rows = entry.ranked.map(([name]) => name).slice(0, -1);
      const columns = entry.ranked.map(([name]) => name).slice(1);
      const slotBefore = (name) => arrived.filter((other) => rows.includes(other)).indexOf(name);
      const rowY = (slot) => GRID_Y + slot * PITCH_Y + 21;
      const labelsAt = (t) => { const drawn = drawnFor(run, t); return rows.map((name) => drawn.texts.find((text) => text.text === name && text.align === 'left')); };
      const first = labelsAt(intro.start + 1.0);
      assert.deepEqual(first.map((text) => [text.x, text.y]), rows.map((name) => [GRID_X[which] - 90, rowY(slotBefore(name))]), `${what}: the rows come in the order the scores came in`);
      const last = labelsAt(intro.start + intro.duration - 0.01);
      assert.deepEqual(last.map((text) => [micro(text.x), micro(text.y)]), rows.map((name, slot) => [GRID_X[which] - 90, micro(rowY(slot))]), `${what}: and end in the order of the scores`);
      let moving = 0;
      for (const t of momentsOf(run.timeline, 'intro')) {
        const now = labelsAt(t);
        if (now.some((text) => !text)) continue;
        now.forEach((text, index) => {
          for (const other of now.slice(index + 1)) assert.ok(Math.abs(text.y - other.y) >= 12 || Math.abs(text.x - other.x) >= 16, `${what}: ${text.text} and ${other.text} pass side by side (${t})`);
          const [from, to] = [first[index].y, last[index].y];
          assert.ok(text.y >= Math.min(from, to) - 1e-9 && text.y <= Math.max(from, to) + 1e-9, `${what}: ${text.text} keeps between where it came in and its place (${t})`);
        });
        if (now.some((text, index) => Math.abs(text.y - first[index].y) > 1 && Math.abs(text.y - last[index].y) > 1)) moving += 1;
        const heads = drawnFor(run, t).texts.filter((text) => text.align === 'center' && columns.includes(text.text));
        if (heads.length) assert.equal(sceneFor(run, t).queries[which].sorted, 1, `${what}: the columns come once the rows are sorted (${t})`);
        for (const text of heads) assert.ok(text.y >= GRID_Y - 26 - 10 - 1e-9 && text.y <= GRID_Y - 26 + 1e-9, `${what}: ${text.text} drops into the head of its column (${t})`);
      }
      const moves = rows.some((name, slot) => slotBefore(name) !== slot);
      assert.equal(moving > 5, moves, `${what}: the passages are seen moving exactly when they arrived out of order`);
      const heads = drawnFor(run, intro.start + intro.duration - 0.01).texts.filter((text) => text.align === 'center' && columns.includes(text.text));
      assert.deepEqual(heads.map((text) => [text.text, text.x, text.y]), columns.map((name, column) => [name, GRID_X[which] + column * PITCH_X + CELL_W / 2, GRID_Y - 26]), what);
    });
    assert.ok(endOf(run).queries.some((entry) => entry.rowFrom.some((slot, row) => slot !== row)), `${run.label}: some passages arrive out of order`);
  }
});

test('each further input: its pairs are written one at a time in the order the function builds them, each in the cell of its two passages, growing a bar as long as its margin, and only the bars of kept pairs reach the tick', () => {
  for (const run of alternates) {
    const count = run.trace.pairs.length;
    const end = endOf(run);
    const barOf = (drawn, cell) => { const [x, y] = cornerIn(run, cell); return drawn.rects.find((rect) => rect.color === DIM && rect.x === x + BAR.left && rect.y === y + BAR.y && rect.h === BAR.high); };
    assert.equal(sceneFor(run, beatIn(run, 'intro').start + 3).written, 0, run.label);
    let previous = 0;
    let growing = 0;
    for (const t of momentsOf(run.timeline, 'pairs')) {
      const at = sceneFor(run, t);
      assert.ok(at.written >= previous && at.written - previous <= 1, `${run.label} at ${t}`);
      assert.deepEqual(at.cells.map((cell) => cell.shown), at.cells.map((cell, index) => index < at.written), `${run.label}: in the order the function builds them`);
      assert.ok(at.cells.every((cell) => cell.shippedMark === 0 && cell.shakyMark === 0 && cell.decided === 0), `${run.label}: no mark yet`);
      if (at.lines.pairs > 0) assert.equal(at.written, count, `${run.label}: the count is written after the last pair`);
      previous = at.written;
      const drawn = drawnFor(run, t);
      for (const cell of at.cells.filter((item) => item.shown)) {
        const bar = barOf(drawn, cell);
        assert.ok(bar && bar.w >= 0 && bar.w <= BAR.per * cell.margin + 1e-9, `${run.label} ${nameOf(cell)} at ${t}`);
        if (bar.w > 0 && bar.w < BAR.per * cell.margin - 1e-6) growing += 1;
        const [x, y] = cornerIn(run, cell);
        assert.equal(drawn.texts.filter((text) => text.text === f2(cell.margin) && text.x === x + CELL_W / 2 && text.y === y + 22).length, 1, `${run.label} ${nameOf(cell)}: its margin in its cell`);
      }
    }
    assert.equal(previous, count, run.label);
    assert.ok(growing > 10, `${run.label}: the bars are seen growing`);
    for (const entry of end.queries) {
      const triangle = [];
      for (let row = 0; row < entry.ranked.length - 1; row += 1) for (let column = row; column < entry.ranked.length - 1; column += 1) triangle.push([row, column]);
      assert.deepEqual(end.cells.filter((cell) => cell.query === entry.query).map((cell) => [cell.row, cell.column]), triangle, `${run.label} ${entry.query}: the upper triangle, row by row`);
      for (const cell of end.cells.filter((item) => item.query === entry.query)) {
        assert.deepEqual([entry.ranked[cell.row][0], entry.ranked[cell.column + 1][0]], [cell.better, cell.worse], `${run.label}: ${nameOf(cell)} in the row of the better and the column of the worse`);
        assert.equal(cell.margin, Number((entry.ranked[cell.row][1] - entry.ranked[cell.column + 1][1]).toFixed(6)));
      }
    }
    const done = drawnFor(run, beatIn(run, 'pairs').start + beatIn(run, 'pairs').duration - 0.01);
    assert.deepEqual(end.cells.map((cell) => micro(barOf(done, cell).w)), end.cells.map((cell) => micro(BAR.per * cell.margin)), `${run.label}: every bar is as long as its margin`);
    const last = drawnFor(run, run.timeline.duration);
    for (const cell of end.cells) {
      const [x, y] = cornerIn(run, cell);
      const tick = last.rects.find((rect) => rect.color === GREEN && within(rect.x, x + BAR.left + BAR.per * run.data.minMargin - 0.5) && within(rect.y, y + BAR.y + BAR.high / 2 - BAR.tick / 2) && rect.h === BAR.tick);
      assert.ok(tick, `${run.label} ${nameOf(cell)}: the margin needed is marked on its bar`);
      assert.equal(barOf(last, cell).w >= tick.x + 0.5 - (x + BAR.left), cell.kept, `${run.label} ${nameOf(cell)}: its bar reaches the tick exactly when it is kept`);
    }
  }
});

test('each further input: what shipped marks every pair, the wobble marks the pairs closer than two wobbles one after another, and the margin keeps the rest', () => {
  for (const run of alternates) {
    const count = run.trace.pairs.length;
    const shipped = sceneFor(run, beatIn(run, 'shipped').start + 2);
    assert.equal(shipped.cells.filter((cell) => cell.shippedMark === 1).length, count, run.label);
    assert.ok(shipped.cells.every((cell) => cell.shakyMark === 0 && cell.decided === 0), run.label);
    const close = run.trace.pairs.filter((pair) => pair.margin < 2 * run.data.wobble).map(nameOf);
    const firstSeen = new Map();
    for (const t of momentsOf(run.timeline, 'noise')) {
      const at = sceneFor(run, t);
      for (const cell of at.cells.filter((item) => item.shakyMark > 0)) if (!firstSeen.has(nameOf(cell))) firstSeen.set(nameOf(cell), t);
      assert.ok(at.cells.every((cell) => cell.shippedMark === 1), `${run.label}: they are still pairs that shipped (${t})`);
    }
    assert.deepEqual([...firstSeen.keys()], close, `${run.label}: each pair closer than two wobbles turns red`);
    const seen = [...firstSeen.values()];
    for (let index = 1; index < seen.length; index += 1) assert.ok(seen[index] > seen[index - 1] + 0.1, `${run.label}: one after another`);
    let sweeping = 0;
    for (const t of momentsOf(run.timeline, 'margin')) {
      const values = sceneFor(run, t).cells.map((cell) => cell.decided);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index] - 1e-12, `${run.label}: decided in the order of the pairs (${t})`);
      if (values.some((value, index) => index > 0 && values[index - 1] > value + 1e-6)) sweeping += 1;
    }
    assert.ok(sweeping > 3, `${run.label}: the decision is seen sweeping from the first pair to the last`);
    const noise = sceneFor(run, beatIn(run, 'noise').start + beatIn(run, 'noise').duration - 0.01);
    assert.deepEqual(noise.cells.filter((cell) => cell.shakyMark === 1).map(nameOf), close, run.label);
    const margin = sceneFor(run, beatIn(run, 'margin').start + beatIn(run, 'margin').duration - 0.01);
    assert.ok(margin.cells.every((cell) => cell.decided === 1 && cell.shippedMark === 0), `${run.label}: the marks of what shipped give way to the decision`);
    assert.deepEqual(margin.cells.filter((cell) => !cell.kept).map(nameOf), close, `${run.label}: the pairs left out are exactly the ones that could swap`);
    assert.ok(margin.cells.filter((cell) => cell.kept).every((cell) => cell.margin >= run.data.minMargin), run.label);
  }
});

test('each further input: every outline grows out of the middle of its cell, and the pairs left out are struck through from one corner to the other', () => {
  for (const run of alternates) {
    const end = endOf(run);
    const cellAt = (stroke) => end.cells.find((item) => { const [x, y] = cornerIn(run, item); return within(stroke.x + stroke.w / 2, x + CELL_W / 2, 1e-6) && within(stroke.y + stroke.h / 2, y + CELL_H / 2, 1e-6); });
    for (const [kind, color, inset, which] of [['shipped', AMBER, 0, () => true], ['noise', RED, 3, (cell) => cell.shaky], ['margin', GREEN, 0, (cell) => cell.kept]]) {
      let growing = 0;
      const marked = new Set();
      for (const t of momentsOf(run.timeline, kind)) {
        for (const stroke of drawnFor(run, t).strokes.filter((item) => item.color === color && item.y < 400)) {
          const cell = cellAt(stroke);
          assert.ok(cell && which(cell), `${run.label} ${kind}: centred on a cell it marks (${t})`);
          assert.ok(stroke.w <= CELL_W - 2 * inset - 1 + 1e-9 && within(stroke.h / (CELL_H - 2 * inset - 1), stroke.w / (CELL_W - 2 * inset - 1), 1e-9), `${run.label} ${kind}: in the shape of the cell`);
          if (stroke.w < CELL_W - 2 * inset - 2) growing += 1;
          marked.add(nameOf(cell));
        }
      }
      assert.ok(growing > 3, `${run.label} ${kind}: the outlines are seen growing`);
      assert.deepEqual([...marked].sort(), end.cells.filter(which).map(nameOf).sort(), `${run.label} ${kind}: every cell it marks is outlined`);
    }
    let striking = 0;
    const struck = new Set();
    for (const t of momentsOf(run.timeline, 'margin')) {
      for (const path of drawnFor(run, t).paths.filter((item) => item.kind === 'stroke' && item.color === RED)) {
        const cell = end.cells.find((item) => { const [x, y] = cornerIn(run, item); return within(path.box[0], x + 8) && within(path.box[3], y + CELL_H - 8); });
        assert.ok(cell && !cell.kept, `${run.label}: a strike starts at the lower left corner of a pair left out (${t})`);
        const reach = (path.box[2] - path.box[0]) / (CELL_W - 16);
        assert.ok(within((path.box[3] - path.box[1]) / (CELL_H - 16), reach, 1e-9) && reach <= 1 + 1e-9, `${run.label}: along the diagonal`);
        if (reach < 1 - 1e-6) striking += 1;
        struck.add(nameOf(cell));
      }
    }
    assert.ok(striking > 2, `${run.label}: the strikes are seen being drawn`);
    assert.deepEqual([...struck].sort(), end.cells.filter((cell) => !cell.kept).map(nameOf).sort(), `${run.label}: every pair left out is struck`);
  }
});

test('each further input: the practice dots grow in the order the variation picks them, the smallest margins of each query first', () => {
  for (const run of alternates) {
    const end = endOf(run);
    const picked = run.trace.practice.pairs.map(([query, better, worse]) => end.cells.find((cell) => cell.query === query && cell.better === better && cell.worse === worse));
    for (const entry of end.queries) {
      const kept = end.cells.filter((cell) => cell.query === entry.query && cell.kept);
      const mine = picked.filter((cell) => cell.query === entry.query);
      assert.equal(mine.length, Math.min(run.data.perQuery, kept.length), `${run.label} ${entry.query}`);
      const margins = mine.map((cell) => cell.margin);
      assert.deepEqual(margins, [...margins].sort((a, b) => a - b), `${run.label} ${entry.query}: smallest margins first`);
      assert.ok(kept.filter((cell) => !mine.includes(cell)).every((cell) => cell.margin > Math.max(...margins)), `${run.label} ${entry.query}: every pair passed over is further apart`);
    }
    const radius = (drawn, cell) => {
      const [x, y] = cornerIn(run, cell);
      const dot = drawn.paths.find((path) => path.kind === 'fill' && path.color === AMBER && within((path.box[0] + path.box[2]) / 2, x + CELL_W - 9) && within((path.box[1] + path.box[3]) / 2, y + 9));
      return dot ? (dot.box[2] - dot.box[0]) / 2 : 0;
    };
    let growing = 0;
    for (const t of momentsOf(run.timeline, 'practice')) {
      const drawn = drawnFor(run, t);
      const radii = picked.map((cell) => radius(drawn, cell));
      for (let rank = 1; rank < radii.length; rank += 1) assert.ok(radii[rank - 1] >= radii[rank] - 1e-9, `${run.label}: a dot grows only after the one picked before it (${t})`);
      if (radii.some((value) => value > 0 && value < 3.5 - 1e-6)) growing += 1;
      assert.ok(end.cells.filter((cell) => !picked.includes(cell)).every((cell) => radius(drawn, cell) === 0), `${run.label}: no dot on a pair the variation does not pick (${t})`);
    }
    assert.ok(growing > 5, `${run.label}: the dots are seen growing`);
    const moments = momentsOf(run.timeline, 'practice').map((t) => drawnFor(run, t));
    for (let rank = 1; rank < picked.length; rank += 1) {
      assert.ok(moments.some((drawn) => radius(drawn, picked[rank - 1]) > 0 && radius(drawn, picked[rank]) === 0), `${run.label}: dot ${rank + 1} starts after dot ${rank}`);
    }
    assert.deepEqual(picked.map((cell) => micro(radius(drawnFor(run, run.timeline.duration), cell))), picked.map(() => 3.5), run.label);
  }
});

test('each further input: the final scene holds every pair with its decision, its own passages, summary lines and key, and the practice marks', () => {
  alternates.forEach((run, which) => {
    const end = endOf(run);
    assert.equal(end.finished, true);
    assert.deepEqual([end.minMargin, end.wobble, end.perQuery, end.written], [run.data.minMargin, run.data.wobble, run.data.perQuery, run.trace.pairs.length], run.label);
    assert.deepEqual(end.lines, { pairs: 1, shipped: 1, noise: 1, margin: 1, balance: 1, practice: 1 }, run.label);
    assert.ok(end.cells.every((cell) => cell.shown && cell.decided === 1 && cell.shippedMark === 0 && cell.grow === 1), run.label);
    assert.deepEqual(end.cells.filter((cell) => cell.practiceMark === 1).map(nameOf).sort(), end.cells.filter((cell) => cell.hardest).map(nameOf).sort(), run.label);
    const drawn = drawnFor(run, run.timeline.duration);
    assert.deepEqual(linesIn(drawn, LINES[which + 1]), [1, 1, 1, 1, 1, 1, 1], run.label);
    end.queries.forEach((entry, index) => {
      const x = GRID_X[index];
      const at = (text, tx, ty, color) => drawn.texts.filter((item) => item.text === text && micro(item.x) === micro(tx) && micro(item.y) === micro(ty) && item.color === color && item.alpha === 1).length;
      assert.equal(at(`${entry.query}: ${entry.ranked.length} passages, best first`, x - 90, GRID_Y - 48, INK), 1, `${run.label} ${entry.query}: its header`);
      entry.ranked.slice(0, -1).forEach(([name, score], row) => {
        assert.equal(at(name, x - 90, GRID_Y + row * PITCH_Y + 21, INK) + at(f2(score), x - 10, GRID_Y + row * PITCH_Y + 21, DIM), 2, `${run.label}: ${name} in row ${row}`);
      });
      entry.ranked.slice(1).forEach(([name, score], column) => {
        const middle = x + column * PITCH_X + CELL_W / 2;
        assert.equal(at(name, middle, GRID_Y - 26, INK) + at(f2(score), middle, GRID_Y - 10, DIM), 2, `${run.label}: ${name} heads column ${column}`);
      });
    });
    for (const cell of end.cells) {
      const [x, y] = cornerIn(run, cell);
      const text = drawn.texts.find((item) => item.text === f2(cell.margin) && item.x === x + CELL_W / 2 && item.y === y + 22);
      assert.equal(text.color, cell.shaky ? RED : INK, `${run.label} ${nameOf(cell)}: red exactly when it could swap`);
      assert.ok(within(text.alpha, cell.kept ? 1 : 0.7), `${run.label} ${nameOf(cell)}: a pair left out is drawn fainter`);
    }
    const tick = drawn.rects.find((rect) => rect.color === GREEN && rect.y === 439 - BAR.tick / 2);
    assert.ok(tick && within(tick.x, 564 + BAR.per * run.data.minMargin - 0.5), `${run.label}: the key's tick at the input's margin`);
  });
});

test('each further input: every sampled moment is consistent, its cells and summary lines in order and every value in range', () => {
  const order = ['pairs', 'shipped', 'noise', 'margin', 'balance', 'practice'];
  for (const run of alternates) {
    const count = run.trace.pairs.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.deepEqual([at.cells.length, at.queries.length], [count, 2], run.label);
      for (const cell of at.cells) for (const value of [cell.shippedMark, cell.shakyMark, cell.decided, cell.practiceMark, cell.grow, cell.shipping]) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      for (const value of Object.values(at.lines)) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      assert.ok(at.written >= 0 && at.written <= count, `${run.label} at ${t}`);
      if (at.cells.some((cell) => cell.shippedMark > 0 || cell.shakyMark > 0 || cell.decided > 0)) assert.equal(at.written, count, `${run.label}: marks only on a full grid (${t})`);
      for (let index = 1; index < order.length; index += 1) {
        if (at.lines[order[index]] > 0) assert.equal(at.lines[order[index - 1]], 1, `${run.label}: ${order[index]} follows ${order[index - 1]} at ${t}`);
      }
      assert.ok(at.cells.every((cell) => (cell.shakyMark === 0 || cell.shaky) && (cell.practiceMark === 0 || cell.hardest)), `${run.label} at ${t}`);
      for (const entry of at.queries) assert.ok(entry.shown >= 0 && entry.shown <= 1 && entry.sorted >= 0 && entry.sorted <= 1, `${run.label} at ${t}`);
    }
  }
});

test("the layout detectors, proven on made-up texts, find nothing in the lesson's own frames at the end of any step", () => {
  const made = (items) => ({ texts: items.map(([text, x, y, align = 'left']) => ({ text, x, y, align, alpha: 1, font: `12px ${'mono'}` })) });
  assert.deepEqual(touching(made([['p12', 100, 100], ['0.71', 140, 100]])), [], 'apart along the line');
  assert.deepEqual(touching(made([['p12', 100, 100], ['0.71', 120, 104]])), ['p12 / 0.71']);
  assert.deepEqual(touching(made([['p12', 100, 100], ['0.71', 100, 112]])), [], 'apart across the lines');
  assert.deepEqual(touching(made([['p12', 100, 100], ['0.71', 140, 100, 'right']])), ['p12 / 0.71'], 'measured from where it is aligned');
  assert.deepEqual(offCanvas(made([['p12', W - 10, 100]])), ['p12']);
  assert.deepEqual(offCanvas(made([['p12', 10, 5]])), ['p12']);
  assert.deepEqual(offCanvas(made([['p12', W - 30, 100]])), []);
  for (const t of restingMoments(lessonRun)) {
    const drawn = drawnFor(lessonRun, t);
    assert.deepEqual(touching(drawn), [], `at ${t.toFixed(2)}`);
    assert.deepEqual(offCanvas(drawn), [], `at ${t.toFixed(2)}`);
  }
});

test('each further input: at the end of every step no text touches another and every text is on the canvas', () => {
  for (const run of alternates) {
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
});
