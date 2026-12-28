// The lesson animation must replay the real allocation and draws: its trace
// is compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, groupByLabel, allocate, allocateAtLeastOne, mix, W, H } from '../scenarios/stratified-sample-with-exact-allocation/visuals/sampleModel.js';
import { GRID_X, GRID_Y, ROW_PITCH, BOX_W, BOX_H, BOX_GAP, TABLE_X, TABLE_Y, COLUMNS, DROP, SLIDE, UNIT_X } from '../scenarios/stratified-sample-with-exact-allocation/visuals/sampleModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/stratified-sample-with-exact-allocation/python/fixtures/tickets.json');
const expected = read('../scenarios/stratified-sample-with-exact-allocation/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const SIZES = { account: 5, billing: 11, outage: 3, security: 1 };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const groups = groupByLabel(data.tickets);
  assert.deepEqual(Object.keys(groups), ['billing', 'account', 'outage', 'security']);
  assert.deepEqual(groups.outage, ['t05', 't13', 't18']);
  const result = allocate(SIZES, 6);
  assert.deepEqual(result.counts, { account: 2, billing: 3, outage: 1, security: 0 });
  assert.deepEqual(result.remainders, { account: 10, billing: 6, outage: 18, security: 6 });
  assert.deepEqual([result.left, result.order], [2, ['outage', 'account', 'billing', 'security']]);
  assert.deepEqual(allocate({ b: 1, a: 1 }, 1).counts, { b: 0, a: 1 }, 'equal remainders go to the earlier name');
  assert.deepEqual(allocate(SIZES, 20).counts, SIZES);
  assert.deepEqual(allocateAtLeastOne(SIZES, 6), { account: 2, billing: 2, outage: 1, security: 1 });
  assert.deepEqual(allocateAtLeastOne({ a: 1, b: 3 }, 4), { a: 1, b: 3 }, 'never more than a class holds');
  assert.equal(mix(data.draws.plain, data.tickets), 'account 1, billing 5, outage 0, security 0');
  assert.throws(() => allocate(SIZES, 21), /cannot draw 21 from 20/);
  assert.throws(() => allocate({}, 0), /cannot draw 0 from 0/);
  assert.throws(() => allocateAtLeastOne(SIZES, 3), /cannot give each of 4 classes one from a sample of 3/);
  const tampered = { ...data, draws: { ...data.draws, stratified: data.draws.plain } };
  assert.throws(() => buildTrace(tampered), /the stratified draw holds/, 'a recorded draw with the wrong mix is refused');
  assert.equal(data.tickets.length, 20, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'plain', 'shares', 'leftover', 'draw', 'compare', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 tickets in 4 classes: billing 11, account 5, outage 3, security 1. The regression set has room for 6',
    'What shipped drew 6 at random, seed 5: t01 t09 t12 t14 t17 t20. That is account 1, billing 5, outage 0, security 0',
    'A plain draw holds no outage ticket in 31.9% of all possible draws',
    'account 1 and 10 of 20; billing 3 and 6 of 20; outage 0 and 18 of 20; security 0 and 6 of 20. The whole parts add to 4',
    '2 units are left over. They go to the largest remainders: outage with 18 and account with 10. The counts are account 2, billing 3, outage 1, security 0: 6 in all',
    'draw inside each class with one seeded generator: 2 from account, 3 from billing and 1 from outage. The sample is t01 t09 t12 t13 t16 t19',
    'The same seed draws the same 6 tickets again',
    'Practice variation: security gets nothing from its share. Give every class one first and share the rest: account 2, billing 2, outage 1, security 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the plain draw is outlined in its own beat only, and holds what the caption says', () => {
  const plain = beatOf('plain');
  assert.equal(scene(plain.start - 0.1).plain, 0);
  const during = scene(plain.start + 2);
  assert.equal(during.plain, 1);
  const outlined = during.rows.map((row) => row.tickets.filter((ticket) => ticket.plain).length);
  assert.deepEqual(during.rows.map((row) => row.label), ['account', 'billing', 'outage', 'security']);
  assert.deepEqual(outlined, [1, 5, 0, 0]);
  assert.equal(scene(plain.start + plain.duration + 0.1).plain, 0);
  assert.ok(during.rows.every((row) => row.tickets.every((ticket) => !ticket.sample)), 'nothing is drawn by the stratified sample yet');
});

test('the table fills one class at a time, then the left-over units are handed out in order', () => {
  const shares = beatOf('shares');
  let previous = 0;
  for (let t = shares.start; t < shares.start + shares.duration; t += 0.05) {
    const shown = scene(t).rows.filter((row) => row.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1);
    previous = shown;
    assert.equal(scene(t).units, 0);
    assert.ok(scene(t).rows.every((row) => !row.counted), 'no count before the left-over units');
  }
  assert.equal(previous, 4);
  const leftover = beatOf('leftover');
  const first = scene(leftover.start + 0.8 + 0.1);
  assert.deepEqual(first.rows.filter((row) => row.unit).map((row) => row.label), ['outage'], 'the largest remainder first');
  const second = scene(leftover.start + 0.8 + 1.1 + 0.1);
  assert.deepEqual(second.rows.filter((row) => row.unit).map((row) => row.label), ['account', 'outage']);
  const end = scene(leftover.start + leftover.duration - 0.01);
  assert.ok(end.rows.every((row) => row.counted));
  assert.deepEqual(end.rows.map((row) => row.count), [2, 3, 1, 0]);
  assert.deepEqual(end.rows.map((row) => [row.whole, row.remainder]), [[1, 10], [3, 6], [0, 18], [0, 6]]);
});

test('the classes are drawn in name order, each with exactly its allocated number of tickets', () => {
  const draw = beatOf('draw');
  assert.equal(scene(draw.start + 0.2).classesDrawn, 0);
  let previous = 0;
  for (let t = draw.start; t < draw.start + draw.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.classesDrawn >= previous && at.classesDrawn - previous <= 1);
    previous = at.classesDrawn;
    at.rows.forEach((row, index) => {
      const green = row.tickets.filter((ticket) => ticket.sample).length;
      assert.equal(green, index < at.classesDrawn ? row.drawn : 0, `${row.label} at ${t}`);
    });
    if (at.sampleLine > 0) assert.equal(at.classesDrawn, 4, 'the mix is stated after the last class is drawn');
  }
  assert.equal(previous, 4);
  const end = scene(draw.start + draw.duration - 0.01);
  const taken = end.rows.flatMap((row) => row.tickets.filter((ticket) => ticket.sample).map((ticket) => ticket.id)).sort();
  assert.deepEqual(taken, expected.sample);
});

test('the final scene holds the table, the sample, and the practice line', () => {
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.fade, end.plain, end.plainLine, end.sampleLine, end.compare, end.practice], [1, 0, 1, 1, 1, 1]);
  assert.deepEqual([end.units, end.classesDrawn], [2, 4]);
  assert.deepEqual(end.rows.map((row) => [row.label, row.size, row.count]), [['account', 5, 2], ['billing', 11, 3], ['outage', 3, 1], ['security', 1, 0]]);
  assert.equal(end.sampleMix, expected.sampleMix);
  assert.equal(end.practiceMix, 'account 2, billing 2, outage 1, security 1');
  assert.equal(end.rows.flatMap((row) => row.tickets).length, 20);
});

test('every sampled moment is consistent: four rows, twenty tickets, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 4);
    assert.equal(at.rows.reduce((sum, row) => sum + row.tickets.length, 0), 20);
    for (const value of [at.fade, at.plain, at.plainLine, at.sampleLine, at.compare, at.practice]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.units >= 0 && at.units <= 2 && at.classesDrawn >= 0 && at.classesDrawn <= 4);
    if (at.classesDrawn > 0) assert.equal(at.units, 2, 'drawing starts after the allocation is complete');
    for (const row of at.rows) assert.ok(row.count >= row.whole && row.count <= row.whole + 1);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const closeTo = (one, other) => Math.abs(one - other) < 1e-6;
const ROWS = scene(0).rows;
// Where each ticket's box rests: its left edge and its top.
const BOX = Object.fromEntries(ROWS.flatMap((row, index) => row.tickets.map((ticket, position) => [ticket.id, [GRID_X + position * (BOX_W + BOX_GAP), GRID_Y + index * ROW_PITCH]])));
const boxAt = (cx, cy) => Object.keys(BOX).find((id) => closeTo(cx, BOX[id][0] + BOX_W / 2) && closeTo(cy, BOX[id][1] + BOX_H / 2));
const tableY = (index) => TABLE_Y + 15 + index * ROW_PITCH;

test('the tickets drop into their rows, the leftmost first, so that each row reaches its length', () => {
  assert.ok(DROP < ROW_PITCH - BOX_H, 'a ticket dropping in never reaches the row above');
  const landed = {};
  const heights = Object.fromEntries(Object.keys(BOX).map((id) => [id, new Set()]));
  for (const t of momentsOf(timeline, 'intro')) {
    const drawn = drawnAt(t);
    for (const [id, [x, top]] of Object.entries(BOX)) {
      const boxes = drawn.rects.filter((rect) => rect.color === '#141b2b' && near(rect.x, x) && rect.w === BOX_W && rect.y >= top - DROP - 1e-9 && rect.y <= top + 1e-9);
      if (boxes.length === 0) continue;
      assert.equal(boxes.length, 1, `one box for ${id}`);
      assert.equal(drawn.texts.filter((entry) => entry.text === id.slice(1) && near(entry.x, x + BOX_W / 2) && closeTo(entry.y, boxes[0].y + 15)).length, 1, `${id}: the number drops with its box at ${t.toFixed(2)}`);
      if (!(id in landed)) landed[id] = t;
      if (boxes[0].y < top - 1e-6) heights[id].add(boxes[0].y.toFixed(2));
    }
  }
  for (const row of ROWS) {
    for (const [position, ticket] of row.tickets.entries()) {
      assert.ok(heights[ticket.id].size >= 3, `${ticket.id} is seen dropping: ${heights[ticket.id].size} heights`);
      if (position > 0) assert.ok(landed[ticket.id] > landed[row.tickets[position - 1].id], `${ticket.id} comes after the ticket to its left`);
    }
  }
  const rest = drawnAt(beatOf('intro').start + beatOf('intro').duration - 0.01);
  ROWS.forEach((row, index) => assert.equal(rest.rects.filter((rect) => rect.color === '#141b2b' && rect.w === BOX_W && near(rect.y, GRID_Y + index * ROW_PITCH)).length, row.tickets.length, `the ${row.label} row rests with its ${row.tickets.length} tickets`));
});

test('the plain draw outlines its tickets one after another, in the order it drew them, each outline growing out of the middle of its box', () => {
  const first = {};
  const sizes = new Set();
  for (const t of momentsOf(timeline, 'plain')) {
    const drawn = drawnAt(t);
    const amber = drawn.strokes.filter((rect) => rect.color === '#f0b94b' && rect.y < 440);
    for (const rect of amber) {
      const id = boxAt(rect.x + rect.w / 2, rect.y + rect.h / 2);
      assert.ok(id && trace.plain.includes(id), `an amber outline is centred on a ticket of the plain draw at ${t.toFixed(2)}`);
      assert.ok(closeTo(rect.w * (BOX_H + 3), rect.h * (BOX_W + 3)) && rect.w <= BOX_W + 3 + 1e-9, 'in the shape of its box, and never larger than at the end');
      if (!(id in first)) first[id] = t;
      if (rect.w < BOX_W + 3 - 1e-6) sizes.add(rect.w.toFixed(2));
    }
    if (scene(t).plainLine > 0) assert.equal(amber.length, trace.plain.length, `what the plain draw holds is said after its last ticket is outlined, at ${t.toFixed(2)}`);
  }
  const times = trace.plain.map((id) => first[id]);
  assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `in the order of the draw, ${trace.plain.join(' ')}: ${times.map((moment) => moment.toFixed(2))}`);
  assert.ok(sizes.size >= 5, `the outlines are seen growing: ${sizes.size} sizes`);
});

test('each row of the table is written in, the share, then the whole part, then what is left over, each sliding in from the left', () => {
  const first = ROWS.map(() => [Infinity, Infinity, Infinity]);
  const offsets = new Set();
  for (const t of momentsOf(timeline, 'shares', 0.02)) {
    const drawn = drawnAt(t);
    ROWS.forEach((row, index) => {
      const parts = [[2, ((row.size * trace.sampleSize) / trace.population).toFixed(2)], [3, String(row.whole)], [4, `${row.remainder} of ${trace.population}`]];
      parts.forEach(([column, text], order) => {
        const right = TABLE_X + COLUMNS[column];
        const found = drawn.texts.filter((entry) => entry.text === text && near(entry.y, tableY(index)) && entry.x >= right - SLIDE - 1e-9 && entry.x <= right + 1e-9);
        if (found.length === 0) return;
        assert.equal(found.length, 1, `one ${text} in the row of ${row.label}`);
        first[index][order] = Math.min(first[index][order], t);
        if (found[0].x < right - 1e-6) offsets.add((right - found[0].x).toFixed(2));
      });
    });
  }
  ROWS.forEach((row, index) => {
    assert.ok(first[index][0] < first[index][1] && first[index][1] < first[index][2], `${row.label}: the share, then the whole part, then what is left over`);
    if (index > 0) assert.ok(first[index][0] > first[index - 1][2], `${row.label} is written after the class above it is complete`);
  });
  assert.ok(offsets.size >= 8, `the entries are seen sliding in: ${offsets.size} places`);
  const rest = drawnAt(beatOf('shares').start + beatOf('shares').duration - 0.01);
  ROWS.forEach((row, index) => assert.ok(rest.texts.some((entry) => entry.text === `${row.remainder} of ${trace.population}` && near(entry.x, TABLE_X + COLUMNS[4]) && near(entry.y, tableY(index))), `${row.label}: what is left over rests in its column`));
});

test('each left-over unit drops down its lane to its class, outage first and then account, and the remainder turns amber only once the unit has landed', () => {
  const targets = trace.order.slice(0, trace.left).map((label) => tableY(ROWS.findIndex((row) => row.label === label)));
  assert.deepEqual(trace.order.slice(0, trace.left), ['outage', 'account']);
  const heights = targets.map(() => new Set());
  const last = targets.map(() => -Infinity);
  const slid = new Set();
  for (const t of momentsOf(timeline, 'leftover', 0.02)) {
    const drawn = drawnAt(t);
    const where = `at ${t.toFixed(2)}`;
    const units = drawn.texts.filter((entry) => entry.text === '+1');
    assert.ok(units.length <= trace.left, `at most ${trace.left} units ${where}`);
    for (const unit of units) assert.ok(near(unit.x, UNIT_X), `a unit keeps to its lane ${where}`);
    units.map((unit) => unit.y).sort((one, other) => other - one).forEach((y, order) => {
      assert.ok(y >= TABLE_Y - 14 - 1e-9 && y <= targets[order] + 1e-9, `unit ${order + 1} keeps between the head of the table and its class ${where}`);
      assert.ok(y >= last[order] - 1e-9, `unit ${order + 1} only drops ${where}`);
      last[order] = y;
      if (y < targets[order] - 1e-6) heights[order].add(y.toFixed(2));
    });
    ROWS.forEach((row, index) => {
      const remainder = drawn.texts.find((entry) => entry.text === `${row.remainder} of ${trace.population}` && near(entry.y, tableY(index)));
      const landed = units.some((unit) => near(unit.y, tableY(index)));
      assert.equal(remainder.color === '#f0b94b', landed, `${row.label}: amber exactly when its unit has landed ${where}`);
      const count = drawn.texts.filter((entry) => entry.text === String(row.drawn) && near(entry.y, tableY(index)) && entry.x >= TABLE_X + COLUMNS[5] - SLIDE - 1e-9 && entry.x <= TABLE_X + COLUMNS[5] + 1e-9);
      if (count.length > 0) {
        assert.ok(units.length === trace.left && targets.every((y) => units.some((unit) => near(unit.y, y))), `the counts come after both units have landed ${where}`);
        if (count[0].x < TABLE_X + COLUMNS[5] - 1e-6) slid.add(count[0].x.toFixed(2));
      }
    });
  }
  heights.forEach((set, order) => assert.ok(set.size >= 3, `unit ${order + 1} is seen dropping: ${set.size} heights`));
  assert.ok(slid.size >= 3, `the counts are seen sliding in: ${slid.size} places`);
});

test('inside each class, the tickets drawn take their green one after another, the green growing out of the middle of the box', () => {
  const first = {};
  const sizes = new Set();
  for (const t of momentsOf(timeline, 'draw', 0.02)) {
    const now = scene(t);
    for (const rect of drawnAt(t).rects.filter((item) => item.color === '#62d98a' && item.y < 440)) {
      const id = boxAt(rect.x + rect.w / 2, rect.y + rect.h / 2);
      assert.ok(id && trace.sample.includes(id), `green only on a ticket of the sample, centred on it, at ${t.toFixed(2)}`);
      assert.ok(now.rows.some((row) => row.tickets.some((ticket) => ticket.id === id && ticket.sample)), `${id} is green only once the draw has reached its class`);
      assert.ok(closeTo(rect.w * BOX_H, rect.h * BOX_W) && rect.w <= BOX_W + 1e-9, 'in the shape of its box, and never larger');
      if (!(id in first)) first[id] = t;
      if (rect.w < BOX_W - 1e-6) sizes.add(rect.w.toFixed(2));
    }
  }
  const order = ROWS.flatMap((row) => trace.sample.filter((id) => row.tickets.some((ticket) => ticket.id === id)));
  const times = order.map((id) => first[id]);
  assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `class by class, one ticket after another: ${order.join(' ')}`);
  assert.ok(sizes.size >= 8, `the green is seen growing: ${sizes.size} sizes`);
});
