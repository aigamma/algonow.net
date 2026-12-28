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
