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

// ------------------------------------------------------------------ further inputs
// After each rest the figure shares and draws two further sets of tickets, each traced by the Python solution in
// alternate-traces.json: twenty-one tickets in three classes with room for six, where billing's remainder of eighteen
// takes the first unit left over and outage ties account at twelve for the second and loses it by name, so outage gets
// nothing; then twenty-nine in five classes with room for eight, where the one unit left over goes to outage and login
// and security get nothing. Each must replay its stored trace; its captions must say what its tickets give; its
// tickets, outlines, table, units, green and lines must move and stand as the lesson's do, at its own places; and every
// text must stay on the canvas and apart from the others.
import { refuse, EM, PACE, drawDuration } from '../scenarios/stratified-sample-with-exact-allocation/visuals/sampleModel.js';

const alternateTraces = read('../scenarios/stratified-sample-with-exact-allocation/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: { classes: [], order: [], sample: [], plain: [], practice: { counts: {}, sample: [] } }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/stratified-sample-with-exact-allocation/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const rowsFor = (run) => sceneFor(run, 0).rows;
// Where each ticket's box rests in a run: its left edge and its top.
const boxesFor = (run) => Object.fromEntries(rowsFor(run).flatMap((row, index) => row.tickets.map((ticket, position) => [ticket.id, [GRID_X + position * (BOX_W + BOX_GAP), GRID_Y + index * ROW_PITCH]])));
const boxIn = (boxes, cx, cy) => Object.keys(boxes).find((id) => closeTo(cx, boxes[id][0] + BOX_W / 2) && closeTo(cy, boxes[id][1] + BOX_H / 2));
const captionsOf = (input) => buildTimeline(buildTrace(input)).beats.map((beat) => beat.caption);
// The captions an input's tickets give, written again from the tickets and the recorded draws alone, without the
// model's trace or timeline: each share by exact division, the units left over by largest remainder and then by name,
// the practice by the same rule over what each class holds beyond its one, and the chance that a plain draw misses
// outage as a product of fractions.
const captionsFrom = (input) => {
  const { tickets, sampleSize: n, seed, draws } = input;
  const population = tickets.length;
  const labelOf = Object.fromEntries(tickets);
  const labels = [...new Set(tickets.map(([, label]) => label))].sort();
  const size = Object.fromEntries(labels.map((label) => [label, tickets.filter(([, other]) => other === label).length]));
  const share = (weights, total) => {
    const sum = labels.reduce((acc, label) => acc + weights[label], 0);
    const whole = Object.fromEntries(labels.map((label) => [label, total === 0 ? 0 : Math.floor((weights[label] * total) / sum)]));
    const rem = Object.fromEntries(labels.map((label) => [label, total === 0 ? 0 : weights[label] * total - whole[label] * sum]));
    const left = total - labels.reduce((acc, label) => acc + whole[label], 0);
    const ranked = [...labels].sort((a, b) => rem[b] - rem[a] || (a < b ? -1 : 1));
    return { whole, rem, left, ranked, counts: Object.fromEntries(labels.map((label) => [label, whole[label] + (ranked.indexOf(label) < left ? 1 : 0)])) };
  };
  const { whole, rem, left, ranked, counts } = share(size, n);
  const extra = share(Object.fromEntries(labels.map((label) => [label, size[label] - 1])), n - labels.length).counts;
  const and = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
  const mixOf = (ids) => labels.map((label) => `${label} ${ids.filter((id) => labelOf[id] === label).length}`).join(', ');
  let chance = 1;
  for (let i = 0; i < n; i += 1) chance *= (population - size.outage - i) / (population - i);
  const winners = ranked.slice(0, left);
  const cut = rem[winners[winners.length - 1]];
  const tied = ranked.slice(left).filter((label) => rem[label] === cut);
  const nothing = labels.filter((label) => counts[label] === 0);
  const one = (items, singular, plural) => (items.length === 1 ? singular : plural);
  return [
    `${population} tickets in ${labels.length} classes: ${[...labels].sort((a, b) => size[b] - size[a] || (a < b ? -1 : 1)).map((label) => `${label} ${size[label]}`).join(', ')}. The regression set has room for ${n}.`,
    `What shipped drew ${n} at random, seed ${seed}: ${draws.plain.join(' ')}. That is ${mixOf(draws.plain)}. A plain draw holds no outage ticket in ${(chance * 100).toFixed(1)}% of all possible draws.`,
    `Share the ${n} in proportion to size. Each class gets a whole part and something left over: ${labels.map((label) => `${label} ${whole[label]} and ${rem[label]} of ${population}`).join('; ')}. The whole parts add to ${n - left}.`,
    `${left === 1 ? '1 unit is left over. It goes to the largest remainder' : `${left} units are left over. They go to the largest remainders`}: ${and(winners.map((label) => `${label} with ${rem[label]}`))}`
      + `${tied.length ? `; ${and(tied)} also ${one(tied, 'has', 'have')} ${cut} and ${one(tied, 'loses', 'lose')} the tie by name` : ''}. The counts are ${labels.map((label) => `${label} ${counts[label]}`).join(', ')}: ${n} in all.`,
    `Now draw inside each class with one seeded generator: ${and(labels.filter((label) => counts[label] > 0).map((label) => `${counts[label]} from ${label}`))}. The sample is ${draws.stratified.join(' ')}: ${mixOf(draws.stratified)}.`,
    `The same seed draws the same ${n} tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.`,
    `Practice variation: ${and(nothing)} ${one(nothing, 'gets nothing from its share', 'get nothing from their shares')}. Give every class one first and share the rest: ${labels.map((label) => `${label} ${1 + extra[label]}`).join(', ')}.`,
  ];
};
// An input made up for a rule neither further input shows: its tickets in order of label, and draws that take the first
// tickets of each class (the stratified and the practice draws) or of the whole list (the plain draw).
const synthetic = (sizes, sampleSize) => {
  const tickets = Object.entries(sizes).flatMap(([label, count]) => Array.from({ length: count }, () => label)).map((label, index) => [`t${String(index + 1).padStart(2, '0')}`, label]);
  const groups = groupByLabel(tickets);
  const sorted = Object.fromEntries(Object.keys(groups).sort().map((label) => [label, groups[label].length]));
  const take = (counts) => Object.keys(sorted).flatMap((label) => groups[label].slice(0, counts[label]));
  return { tickets, sampleSize, seed: 1, draws: { stratified: take(allocate(sorted, sampleSize).counts), plain: tickets.slice(0, sampleSize).map(([id]) => id), practice: take(allocateAtLeastOne(sorted, sampleSize)) } };
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const throws = (input, why, what) => assert.equal(refusal(input), `this input cannot be drawn truthfully: ${why}`, what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const tracedRefusal = (input, change) => {
  const edited = structuredClone(buildTrace(input));
  change(edited);
  try { refuse(edited, input); return null; } catch (error) { return error.message; }
};
const tracedThrows = (input, change, why, what) => assert.equal(tracedRefusal(input, change), `this input cannot be drawn truthfully: ${why}`, what);
const tracedFits = (input, change, what) => assert.equal(tracedRefusal(input, change), null, what);
const relabel = (old, label) => (input) => { input.tickets = input.tickets.map(([id, other]) => [id, other === old ? label : other]); };
const renumber = (old, id) => (input) => { input.tickets = input.tickets.map(([other, label]) => [other === old ? id : other, label]); };
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "20 tickets in 4 classes: billing 11, account 5, outage 3, security 1. The regression set has room for 6.",
    "What shipped drew 6 at random, seed 5: t01 t09 t12 t14 t17 t20. That is account 1, billing 5, outage 0, security 0. A plain draw holds no outage ticket in 31.9% of all possible draws.",
    "Share the 6 in proportion to size. Each class gets a whole part and something left over: account 1 and 10 of 20; billing 3 and 6 of 20; outage 0 and 18 of 20; security 0 and 6 of 20. The whole parts add to 4.",
    "2 units are left over. They go to the largest remainders: outage with 18 and account with 10. The counts are account 2, billing 3, outage 1, security 0: 6 in all.",
    "Now draw inside each class with one seeded generator: 2 from account, 3 from billing and 1 from outage. The sample is t01 t09 t12 t13 t16 t19: account 2, billing 3, outage 1, security 0.",
    "The same seed draws the same 6 tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.",
    "Practice variation: security gets nothing from its share. Give every class one first and share the rest: account 2, billing 2, outage 1, security 1."],
  [
    "21 tickets in 3 classes: billing 10, account 9, outage 2. The regression set has room for 6.",
    "What shipped drew 6 at random, seed 11: t07 t15 t17 t18 t19 t21. That is account 5, billing 1, outage 0. A plain draw holds no outage ticket in 50.0% of all possible draws.",
    "Share the 6 in proportion to size. Each class gets a whole part and something left over: account 2 and 12 of 21; billing 2 and 18 of 21; outage 0 and 12 of 21. The whole parts add to 4.",
    "2 units are left over. They go to the largest remainders: billing with 18 and account with 12; outage also has 12 and loses the tie by name. The counts are account 3, billing 3, outage 0: 6 in all.",
    "Now draw inside each class with one seeded generator: 3 from account and 3 from billing. The sample is t06 t08 t11 t16 t19 t21: account 3, billing 3, outage 0.",
    "The same seed draws the same 6 tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.",
    "Practice variation: outage gets nothing from its share. Give every class one first and share the rest: account 2, billing 3, outage 1."],
  [
    "29 tickets in 5 classes: account 11, billing 11, outage 5, login 1, security 1. The regression set has room for 8.",
    "What shipped drew 8 at random, seed 6: t01 t02 t03 t09 t16 t19 t26 t27. That is account 4, billing 4, login 0, outage 0, security 0. A plain draw holds no outage ticket in 17.1% of all possible draws.",
    "Share the 8 in proportion to size. Each class gets a whole part and something left over: account 3 and 1 of 29; billing 3 and 1 of 29; login 0 and 8 of 29; outage 1 and 11 of 29; security 0 and 8 of 29. The whole parts add to 7.",
    "1 unit is left over. It goes to the largest remainder: outage with 11. The counts are account 3, billing 3, login 0, outage 2, security 0: 8 in all.",
    "Now draw inside each class with one seeded generator: 3 from account, 3 from billing and 2 from outage. The sample is t02 t05 t10 t12 t21 t22 t25 t26: account 3, billing 3, login 0, outage 2, security 0.",
    "The same seed draws the same 8 tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.",
    "Practice variation: login and security get nothing from their shares. Give every class one first and share the rest: account 2, billing 2, login 1, outage 2, security 1."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "20 tickets in 4 classes: billing 11, account 5, outage 3, security 1. The regression set has room for 6.",
    "What shipped drew 6 at random, seed 5: t01 t09 t12 t14 t17 t20. That is account 1, billing 5, outage 0, security 0. A plain draw holds no outage ticket in 31.9% of all possible draws.",
    "Share the 6 in proportion to size. Each class gets a whole part and something left over: account 1 and 10 of 20; billing 3 and 6 of 20; outage 0 and 18 of 20; security 0 and 6 of 20. The whole parts add to 4.",
    "2 units are left over. They go to the largest remainders: outage with 18 and account with 10. The counts are account 2, billing 3, outage 1, security 0: 6 in all.",
    "Now draw inside each class with one seeded generator: 2 from account, 3 from billing and 1 from outage. The sample is t01 t09 t12 t13 t16 t19: account 2, billing 3, outage 1, security 0.",
    "The same seed draws the same 6 tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.",
    "Practice variation: security gets nothing from its share. Give every class one first and share the rest: account 2, billing 2, outage 1, security 1."];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the Python solution derives`);
    const { tickets, sampleSize, draws } = run.data;
    for (const ids of [draws.stratified, draws.plain, draws.practice]) assert.equal(new Set(ids).size, sampleSize, `${run.label}: each draw holds ${sampleSize} different tickets`);
    const counts = Object.fromEntries(run.trace.classes.map((entry) => [entry.label, entry.drawn]));
    assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), sampleSize, `${run.label}: the counts add up to the sample`);
    assert.equal(mix(draws.stratified, tickets), Object.entries(counts).map(([label, count]) => `${label} ${count}`).join(', '), `${run.label}: the sample holds its counts`);
    for (const entry of run.trace.classes) assert.equal(entry.whole * run.trace.population + entry.remainder, entry.size * sampleSize, `${run.label}: ${entry.label}'s share is its whole part and what is left over`);
  }
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => beat.caption)), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  runs.forEach((run, index) => assert.deepEqual(captionsFrom(run.data), CAPTIONS[index], `${run.label}: every caption written again from its tickets`));
  // What each further input shows that the lesson's own cannot: three classes and five, a tie at the last unit that
  // outage loses by name, one unit left over, two classes that get nothing, and a draw step for five classes.
  assert.deepEqual(runs.map((run) => [run.trace.population, run.trace.sampleSize, run.trace.seed, run.trace.classes.length]), [[20, 6, 5, 4], [21, 6, 11, 3], [29, 8, 6, 5]]);
  assert.deepEqual(runs.map((run) => [run.trace.left, run.trace.order]), [[2, ['outage', 'account', 'billing', 'security']], [2, ['billing', 'account', 'outage']], [1, ['outage', 'login', 'security', 'account', 'billing']]]);
  assert.deepEqual(alternates.map((run) => run.trace.classes.map((entry) => entry.remainder)), [[12, 18, 12], [1, 1, 8, 11, 8]]);
  assert.deepEqual(runs.map((run) => run.trace.classes.filter((entry) => entry.drawn === 0).map((entry) => entry.label)), [['security'], ['outage'], ['login', 'security']]);
  assert.deepEqual(runs.map((run) => run.trace.plainMix.includes('outage 0')), [true, true, true], 'every plain draw that shipped misses outage');
  assert.deepEqual(alternates.map((run) => run.trace.chance), [0.5, 0.171353]);
  assert.deepEqual(alternates.map((run) => run.trace.practice.counts), [{ account: 2, billing: 3, outage: 1 }, { account: 2, billing: 2, login: 1, outage: 2, security: 1 }]);
});

test('each further input: its timeline is a reading pace, one step for each part of the allocation', () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => beat.kind), kinds, `${run.label}: the lesson's steps`);
    for (let index = 1; index < run.timeline.markers.length; index += 1) assert.ok(run.timeline.markers[index] > run.timeline.markers[index - 1]);
    for (const beat of run.timeline.beats) {
      assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
      assert.ok(beat.caption.length / beat.duration <= PACE + 1e-9, `${run.label}: ${beat.kind} asks for ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.equal(beatIn(run, 'draw').duration, drawDuration(run.trace.classes.length), `${run.label}: the draw step has time for every class`);
  }
  assert.deepEqual([lessonRun, ...alternates].map((run) => beatIn(run, 'draw').duration), [4.4, 4.4, 5.2], 'four classes or fewer in 4.4 seconds, five in 5.2');
  assert.deepEqual([lessonRun, ...alternates].map((run) => run.timeline.duration.toFixed(2)), ['27.00', '27.00', '27.80']);
});

test('each further input: refuse() turns away what the canvas has no room for, and draws what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(third, 'five classes, two rows of eleven tickets, a label of eight characters');
  tracedThrows(third, (t) => t.classes.push({ label: 'spam', size: 1, whole: 0, remainder: 8, drawn: 0 }), '6 classes; the figure has room for 5 rows of tickets above the key');
  tracedFits(second, (t) => { t.classes[1].size = 11; }, 'a row of eleven');
  tracedThrows(second, (t) => { t.classes[1].size = 12; }, 'billing has 12 tickets; a row has room for 11 before the table');
  fits(edit(third, relabel('security', 'securityx')), 'a label of nine characters');
  throws(edit(third, relabel('security', 'securityxy')), 'the label "securityxy", 10 characters, would run into its first ticket');
  // Ticket t04 is in none of the third input's draws, so only its id changes.
  fits(edit(third, renumber('t04', 't99')), 't99');
  throws(edit(third, renumber('t04', 't4')), 'the ticket id "t4" is not a t and two digits, as its box shows');
  throws(edit(third, renumber('t04', 't100')), 'the ticket id "t100" is not a t and two digits, as its box shows');
  throws(edit(third, renumber('t04', 't03')), 'two tickets share an id');
  tracedFits(second, (t) => { t.sampleSize = 12; }, 'twelve outlines in the plain draw step');
  tracedThrows(second, (t) => { t.sampleSize = 13; }, "a sample of 13; the plain draw's outlines and its line have time for 12 in their step");
  // The room each limit stands for, measured on the third input's finished picture.
  const end = drawnFor(alternates[1], alternates[1].timeline.duration);
  const label = end.texts.find((item) => item.text === 'security' && item.x < GRID_X && near(item.y, GRID_Y + 4 * ROW_PITCH + 15));
  assert.ok(9 * EM * 12 <= GRID_X - label.x - 4 && 10 * EM * 12 > GRID_X - label.x - 4, 'at 0.62 em nine characters of 12 px fit before the first ticket and ten do not');
  assert.equal(GRID_X + 11 * (BOX_W + BOX_GAP) - BOX_GAP, TABLE_X - 40, "a row of eleven ends 40 px before the table, as the lesson's own billing row does");
  const practice = end.texts.find((item) => item.text === 'practice: one from every class');
  assert.equal(practice.y, GRID_Y + 5 * ROW_PITCH + 126, 'the practice line stands below the fifth row');
  const key = end.texts.find((item) => item.text === 'drawn by the plain draw');
  assert.ok(key.y - 0.78 * 10.5 - (practice.y + 0.22 * 12) > 40, 'with five rows it ends over 40 px above the key');
  assert.ok(key.y - 0.78 * 10.5 - (practice.y + ROW_PITCH + 0.22 * 12) < 6.5, 'a sixth row would leave it barely 6 px above the key');
  // The widest line five labels of nine characters and counts of two digits can make still ends inside the canvas.
  assert.ok(practice.x + 220 + (5 * 9 + 5 * 3 + 4 * 2) * EM * 12 <= W - 8);
});

test('each further input: refuse() turns away what the captions cannot state truthfully, and keeps what they can', () => {
  const [second, third] = alternates.map((run) => run.data);
  throws(edit(second, relabel('outage', 'incident')), 'no outage class; the line under the plain draw names outage');
  throws(synthetic({ account: 10, billing: 5, outage: 6 }, 7), "outage's share is a whole number; the caption says each class has something left over", '6 x 7 / 21 is 2');
  tracedThrows(second, (t) => { t.left = 0; }, 'no unit is left over; the step hands out the units left over');
  throws(synthetic({ account: 4, billing: 4, outage: 4, security: 1 }, 6), '3 units left over; the counts would still be sliding in when the step ends', 'three remainders of 11 of 13');
  tracedThrows(second, (t) => { t.left = 3; }, '3 units left over; the counts would still be sliding in when the step ends');
  throws(synthetic({ account: 10, billing: 5, outage: 7 }, 7), 'every class gets a share; the practice caption names the classes that get nothing');
  tracedThrows(second, (t) => { t.classes[2].drawn = 1; }, 'every class gets a share; the practice caption names the classes that get nothing');
  tracedFits(third, (t) => { t.classes[2].drawn = 1; }, 'security still gets nothing');
  tracedFits(second, (t) => { t.population = 40; }, '9 x 6 / 40 is 1.35');
  tracedThrows(second, (t) => { t.population = 40; t.sampleSize = 5; }, "account's share, 1.125, sits on a rounding tie at two decimals");
  tracedFits(second, (t) => { t.chance = 0.433503; }, 'the chance prints 43.4%');
  tracedThrows(second, (t) => { t.chance = 0.433501; }, 'the chance 0.433501 sits on a rounding tie at one decimal of a percent');
  // Security's sixth ticket ends turning green at 0.5 + 4 x 0.8 + 5 x 0.2 + 0.38 = 5.08 seconds into a draw step of 5.2.
  assert.equal(drawDuration(5), 5.2);
  tracedFits(third, (t) => { t.classes[4].drawn = 6; }, 'six security tickets');
  tracedThrows(third, (t) => { t.classes[4].drawn = 7; }, '7 security tickets would still be turning green when the draw step ends');
  assert.equal(refusal(data), null, "the lesson's own tickets");
});

test('the captions neither further input shows are written by the same rules', () => {
  // One unit left over with one class tied behind it; one with two tied behind it; and labels of nine characters,
  // three classes tied at the cut, and a caption long enough that its step waits for the reader.
  const single = synthetic({ account: 1, billing: 5, outage: 1 }, 3);
  const pair = synthetic({ account: 10, billing: 10, outage: 1 }, 7);
  const long = synthetic({ accountxx: 2, billingxx: 7, loginxxxx: 1, outage: 7, securityx: 1 }, 6);
  for (const input of [single, pair, long]) assert.deepEqual(captionsOf(input), captionsFrom(input));
  assert.ok(captionsOf(single)[3].startsWith('1 unit is left over. It goes to the largest remainder: account with 3; outage also has 3 and loses the tie by name.'), captionsOf(single)[3]);
  assert.ok(captionsOf(pair)[3].startsWith('1 unit is left over. It goes to the largest remainder: account with 7; billing and outage also have 7 and lose the tie by name.'), captionsOf(pair)[3]);
  const leftover = buildTimeline(buildTrace(long)).beats.find((beat) => beat.kind === 'leftover');
  assert.ok(leftover.caption.includes('accountxx with 12 and billingxx with 6; loginxxxx, outage and securityx also have 6 and lose the tie by name'), leftover.caption);
  assert.deepEqual([leftover.caption.length, leftover.duration], [254, 4.24], 'a step of 4.0 seconds holds until its caption can be read at 60 characters a second');
});

test('each further input: the tickets drop into their rows, the leftmost first, so that each row reaches its length', () => {
  for (const run of alternates) {
    const rows = rowsFor(run);
    const boxes = boxesFor(run);
    const landed = {};
    const heights = Object.fromEntries(Object.keys(boxes).map((id) => [id, new Set()]));
    for (const t of momentsOf(run.timeline, 'intro')) {
      const drawn = drawnFor(run, t);
      for (const [id, [x, top]] of Object.entries(boxes)) {
        const found = drawn.rects.filter((rect) => rect.color === '#141b2b' && near(rect.x, x) && rect.w === BOX_W && rect.y >= top - DROP - 1e-9 && rect.y <= top + 1e-9);
        if (found.length === 0) continue;
        assert.equal(found.length, 1, `${run.label}: one box for ${id}`);
        assert.equal(drawn.texts.filter((entry) => entry.text === id.slice(1) && near(entry.x, x + BOX_W / 2) && closeTo(entry.y, found[0].y + 15)).length, 1, `${run.label}: ${id}: the number drops with its box at ${t.toFixed(2)}`);
        if (!(id in landed)) landed[id] = t;
        if (found[0].y < top - 1e-6) heights[id].add(found[0].y.toFixed(2));
      }
    }
    for (const row of rows) {
      for (const [position, ticket] of row.tickets.entries()) {
        assert.ok(heights[ticket.id].size >= 3, `${run.label}: ${ticket.id} is seen dropping: ${heights[ticket.id].size} heights`);
        if (position > 0) assert.ok(landed[ticket.id] > landed[row.tickets[position - 1].id], `${run.label}: ${ticket.id} comes after the ticket to its left`);
      }
    }
    const intro = beatIn(run, 'intro');
    const rest = drawnFor(run, intro.start + intro.duration - 0.01);
    rows.forEach((row, index) => assert.equal(rest.rects.filter((rect) => rect.color === '#141b2b' && rect.w === BOX_W && near(rect.y, GRID_Y + index * ROW_PITCH)).length, row.tickets.length, `${run.label}: the ${row.label} row rests with its ${row.tickets.length} tickets`));
  }
  assert.deepEqual(alternates.map((run) => rowsFor(run).map((row) => row.tickets.length)), [[9, 10, 2], [11, 11, 1, 5, 1]]);
});

test('each further input: the plain draw outlines its tickets one after another, in the order it drew them, each outline growing out of the middle of its box', () => {
  for (const run of alternates) {
    const boxes = boxesFor(run);
    const first = {};
    const sizes = new Set();
    for (const t of momentsOf(run.timeline, 'plain')) {
      const drawn = drawnFor(run, t);
      const amber = drawn.strokes.filter((rect) => rect.color === '#f0b94b' && rect.y < 440);
      for (const rect of amber) {
        const id = boxIn(boxes, rect.x + rect.w / 2, rect.y + rect.h / 2);
        assert.ok(id && run.trace.plain.includes(id), `${run.label}: an amber outline is centred on a ticket of the plain draw at ${t.toFixed(2)}`);
        assert.ok(closeTo(rect.w * (BOX_H + 3), rect.h * (BOX_W + 3)) && rect.w <= BOX_W + 3 + 1e-9, 'in the shape of its box, and never larger than at the end');
        if (!(id in first)) first[id] = t;
        if (rect.w < BOX_W + 3 - 1e-6) sizes.add(rect.w.toFixed(2));
      }
      if (sceneFor(run, t).plainLine > 0) assert.equal(amber.length, run.trace.plain.length, `${run.label}: what the plain draw holds is said after its last ticket is outlined, at ${t.toFixed(2)}`);
    }
    const times = run.trace.plain.map((id) => first[id]);
    assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `${run.label}: in the order of the draw, ${run.trace.plain.join(' ')}: ${times.map((moment) => moment.toFixed(2))}`);
    assert.ok(sizes.size >= 5, `${run.label}: the outlines are seen growing: ${sizes.size} sizes`);
  }
});

test('each further input: each row of the table is written in, the share, then the whole part, then what is left over, each sliding in from the left', () => {
  for (const run of alternates) {
    const rows = rowsFor(run);
    const first = rows.map(() => [Infinity, Infinity, Infinity]);
    const offsets = new Set();
    for (const t of momentsOf(run.timeline, 'shares', 0.02)) {
      const drawn = drawnFor(run, t);
      rows.forEach((row, index) => {
        const parts = [[2, ((row.size * run.trace.sampleSize) / run.trace.population).toFixed(2)], [3, String(row.whole)], [4, `${row.remainder} of ${run.trace.population}`]];
        parts.forEach(([column, text], order) => {
          const right = TABLE_X + COLUMNS[column];
          const found = drawn.texts.filter((entry) => entry.text === text && near(entry.y, tableY(index)) && entry.x >= right - SLIDE - 1e-9 && entry.x <= right + 1e-9);
          if (found.length === 0) return;
          assert.equal(found.length, 1, `${run.label}: one ${text} in the row of ${row.label}`);
          first[index][order] = Math.min(first[index][order], t);
          if (found[0].x < right - 1e-6) offsets.add(`${index}:${column}:${(right - found[0].x).toFixed(2)}`);
        });
      });
    }
    rows.forEach((row, index) => {
      assert.ok(first[index][0] < first[index][1] && first[index][1] < first[index][2], `${run.label}: ${row.label}: the share, then the whole part, then what is left over`);
      if (index > 0) assert.ok(first[index][0] > first[index - 1][2], `${run.label}: ${row.label} is written after the class above it is complete`);
    });
    assert.ok(offsets.size >= 3 * rows.length * 3, `${run.label}: every entry is seen sliding in: ${offsets.size} places`);
    const shares = beatIn(run, 'shares');
    const rest = drawnFor(run, shares.start + shares.duration - 0.01);
    rows.forEach((row, index) => assert.ok(rest.texts.some((entry) => entry.text === `${row.remainder} of ${run.trace.population}` && near(entry.x, TABLE_X + COLUMNS[4]) && near(entry.y, tableY(index))), `${run.label}: ${row.label}: what is left over rests in its column`));
  }
});

test('each further input: each left-over unit drops down its lane to its class, in the order of the remainders, and the remainder turns amber only once the unit has landed', () => {
  for (const run of alternates) {
    const rows = rowsFor(run);
    const targets = run.trace.order.slice(0, run.trace.left).map((label) => tableY(rows.findIndex((row) => row.label === label)));
    targets.forEach((y, order) => order === 0 || assert.ok(y < targets[order - 1], `${run.label}: each later unit lands above the one before, so none passes another in the lane`));
    const heights = targets.map(() => new Set());
    const last = targets.map(() => -Infinity);
    const landedAt = targets.map(() => Infinity);
    const slid = new Set();
    for (const t of momentsOf(run.timeline, 'leftover', 0.02)) {
      const drawn = drawnFor(run, t);
      const where = `${run.label} at ${t.toFixed(2)}`;
      const units = drawn.texts.filter((entry) => entry.text === '+1');
      assert.ok(units.length <= run.trace.left, `at most ${run.trace.left} units ${where}`);
      for (const unit of units) assert.ok(near(unit.x, UNIT_X) && unit.color === '#f0b94b', `a unit keeps to its lane ${where}`);
      units.map((unit) => unit.y).sort((one, other) => other - one).forEach((y, order) => {
        assert.ok(y >= TABLE_Y - 14 - 1e-9 && y <= targets[order] + 1e-9, `unit ${order + 1} keeps between the head of the table and its class ${where}`);
        assert.ok(y >= last[order] - 1e-9, `unit ${order + 1} only drops ${where}`);
        last[order] = y;
        if (y < targets[order] - 1e-6) heights[order].add(y.toFixed(2));
        else landedAt[order] = Math.min(landedAt[order], t);
      });
      rows.forEach((row, index) => {
        const remainder = drawn.texts.find((entry) => entry.text === `${row.remainder} of ${run.trace.population}` && near(entry.y, tableY(index)));
        const landed = units.some((unit) => near(unit.y, tableY(index)));
        assert.equal(remainder.color === '#f0b94b', landed, `${row.label}: amber exactly when its unit has landed ${where}`);
        const count = drawn.texts.filter((entry) => entry.text === String(row.drawn) && near(entry.y, tableY(index)) && entry.x >= TABLE_X + COLUMNS[5] - SLIDE - 1e-9 && entry.x <= TABLE_X + COLUMNS[5] + 1e-9);
        if (count.length > 0) {
          assert.ok(units.length === run.trace.left && targets.every((y) => units.some((unit) => near(unit.y, y))), `the counts come after every unit has landed ${where}`);
          if (count[0].x < TABLE_X + COLUMNS[5] - 1e-6) slid.add(count[0].x.toFixed(2));
        }
      });
    }
    heights.forEach((set, order) => assert.ok(set.size >= 3, `${run.label}: unit ${order + 1} is seen dropping: ${set.size} heights`));
    landedAt.forEach((moment, order) => assert.ok(Number.isFinite(moment) && (order === 0 || moment > landedAt[order - 1]), `${run.label}: unit ${order + 1} lands, after the one before`));
    assert.ok(slid.size >= 3, `${run.label}: the counts are seen sliding in: ${slid.size} places`);
  }
  assert.deepEqual(alternates.map((run) => run.trace.order.slice(0, run.trace.left)), [['billing', 'account'], ['outage']]);
});

test('each further input: inside each class, the tickets drawn take their green one after another, the green growing out of the middle of the box', () => {
  for (const run of alternates) {
    const rows = rowsFor(run);
    const boxes = boxesFor(run);
    const first = {};
    const sizes = new Set();
    for (const t of momentsOf(run.timeline, 'draw', 0.02)) {
      const now = sceneFor(run, t);
      for (const rect of drawnFor(run, t).rects.filter((item) => item.color === '#62d98a' && item.y < 440)) {
        const id = boxIn(boxes, rect.x + rect.w / 2, rect.y + rect.h / 2);
        assert.ok(id && run.trace.sample.includes(id), `${run.label}: green only on a ticket of the sample, centred on it, at ${t.toFixed(2)}`);
        assert.ok(now.rows.some((row) => row.tickets.some((ticket) => ticket.id === id && ticket.sample)), `${run.label}: ${id} is green only once the draw has reached its class`);
        assert.ok(closeTo(rect.w * BOX_H, rect.h * BOX_W) && rect.w <= BOX_W + 1e-9, 'in the shape of its box, and never larger');
        if (!(id in first)) first[id] = t;
        if (rect.w < BOX_W - 1e-6) sizes.add(rect.w.toFixed(2));
      }
    }
    const order = rows.flatMap((row) => run.trace.sample.filter((id) => row.tickets.some((ticket) => ticket.id === id)));
    assert.equal(order.length, run.trace.sampleSize);
    const times = order.map((id) => first[id]);
    assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `${run.label}: class by class, one ticket after another: ${order.join(' ')}`);
    assert.ok(sizes.size >= 8, `${run.label}: the green is seen growing: ${sizes.size} sizes`);
    const draw = beatIn(run, 'draw');
    const end = drawnFor(run, draw.start + draw.duration - 1e-6);
    assert.equal(end.rects.filter((item) => item.color === '#62d98a' && item.y < 440 && near(item.w, BOX_W, 1e-6)).length, run.trace.sampleSize, `${run.label}: every ticket of the sample is wholly green when the step ends`);
  }
});

test('each further input: the lines under the tickets fade in below its own last row, each once what it reports is shown, and say its own numbers', () => {
  for (const run of alternates) {
    const rows = rowsFor(run);
    const base = GRID_Y + rows.length * ROW_PITCH + 26;
    const { seed, plainMix, sampleMix, chance, practice } = run.trace;
    const lines = [
      ['plain', base, `plain draw, seed ${seed}`, plainMix, '#f0b94b'],
      ['plain', base + 22, 'it holds no outage ticket in', `${(chance * 100).toFixed(1)}% of all possible draws`, '#9aa5bd'],
      ['draw', base + 50, `stratified, seed ${seed}`, sampleMix, '#62d98a'],
      ['compare', base + 72, 'another seed', 'other tickets, the same mix', '#9aa5bd'],
      ['practice', base + 100, 'practice: one from every class', practice.mix, '#f0b94b'],
    ];
    for (const [kind, y, title, text, color] of lines) {
      const shown = (t) => {
        const drawn = drawnFor(run, t);
        const head = drawn.texts.find((entry) => entry.text === title && near(entry.x, 28) && near(entry.y, y));
        const value = drawn.texts.find((entry) => entry.text === text && near(entry.x, 248) && near(entry.y, y) && entry.color === color);
        assert.equal(Boolean(head), Boolean(value), `${run.label}: "${title}" and "${text}" come together, at ${y}`);
        return head ? head.alpha : 0;
      };
      const beat = beatIn(run, kind);
      assert.equal(shown(beat.start - 0.05), 0, `${run.label}: "${title}" is not there before its step`);
      let last = 0;
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const alpha = shown(t);
        assert.ok(alpha >= last - 1e-9, `${run.label}: "${title}" only fades in`);
        if (alpha > 0 && last === 0 && kind === 'draw') assert.equal(sceneFor(run, t).classesDrawn, rows.length, `${run.label}: the sample is reported once every class has had its turn`);
        last = alpha;
      }
      assert.equal(last, 1, `${run.label}: "${title}" stands by the end of its step`);
      assert.equal(shown(run.timeline.duration), 1, `${run.label}: "${title}" is in the finished picture`);
    }
  }
  assert.deepEqual(alternates.map((run) => GRID_Y + rowsFor(run).length * ROW_PITCH + 26), [230, 310], 'below three rows and below five');
});

test('each further input: every sampled moment is consistent: its rows and tickets, values in range, nothing shown before its turn', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.1) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `caption at ${t}`);
      assert.equal(at.rows.length, run.trace.classes.length);
      assert.equal(at.rows.reduce((sum, row) => sum + row.tickets.length, 0), run.trace.population);
      for (const value of [at.fade, at.plain, at.plainLine, at.sampleLine, at.compare, at.practice]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.units >= 0 && at.units <= run.trace.left && at.classesDrawn >= 0 && at.classesDrawn <= run.trace.classes.length);
      if (at.classesDrawn > 0) assert.equal(at.units, run.trace.left, 'drawing starts after the allocation is complete');
      for (const row of at.rows) assert.ok(row.count >= row.whole && row.count <= row.whole + 1);
    }
  }
});

test('each further input: the finished picture holds the table, the sample in green, the amber remainders that took a unit, and the counts', () => {
  for (const run of alternates) {
    assert.equal(sceneFor(run, beatIn(run, 'practice').start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.fade, end.plain, end.plainLine, end.sampleLine, end.compare, end.practice], [1, 0, 1, 1, 1, 1]);
    assert.deepEqual([end.units, end.classesDrawn], [run.trace.left, run.trace.classes.length]);
    assert.deepEqual(end.rows.map((row) => [row.label, row.size, row.count]), run.stored.classes.map((entry) => [entry.label, entry.size, entry.drawn]));
    assert.deepEqual([end.sampleMix, end.practiceMix], [run.stored.sampleMix, run.stored.practice.mix]);
    const drawn = drawnFor(run, run.timeline.duration);
    const boxes = boxesFor(run);
    const green = drawn.rects.filter((rect) => rect.color === '#62d98a' && rect.y < 440).map((rect) => boxIn(boxes, rect.x + rect.w / 2, rect.y + rect.h / 2));
    assert.deepEqual(green.sort(), [...run.trace.sample].sort(), `${run.label}: green on the sample's tickets and nowhere else`);
    const winners = run.trace.order.slice(0, run.trace.left);
    end.rows.forEach((row, index) => {
      const remainder = drawn.texts.find((entry) => entry.text === `${row.remainder} of ${run.trace.population}` && near(entry.y, tableY(index)));
      assert.equal(remainder.color === '#f0b94b', winners.includes(row.label), `${run.label}: ${row.label}'s remainder is amber exactly when it took a unit`);
      const count = drawn.texts.find((entry) => entry.text === String(row.drawn) && near(entry.x, TABLE_X + COLUMNS[5]) && near(entry.y, tableY(index)));
      assert.equal(count.color, row.drawn === 0 ? '#e2606c' : '#62d98a', `${run.label}: ${row.label}'s count, red at nothing`);
    });
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, run.timeline.duration).rows.map((row) => [row.label, row.size, row.count])),
    [[['account', 9, 3], ['billing', 10, 3], ['outage', 2, 0]], [['account', 11, 3], ['billing', 11, 3], ['login', 1, 0], ['outage', 5, 2], ['security', 1, 0]]]);
});

// ------------------------------------------------------------------ layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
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
  // text copied a little aside: 3 px to the right it overlaps itself, a line lower it meets nothing, and past the right
  // edge it leaves the canvas.
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  const title = end.texts.find((item) => item.text === 'plain draw, seed 5');
  const withCopy = (dx, dy) => ({ ...end, texts: [...end.texts, { ...title, x: title.x + dx, y: title.y + dy }] });
  assert.deepEqual(crowdedIn(withCopy(3, 0)), ['"plain draw, seed 5" overlaps "plain draw, seed 5"']);
  assert.deepEqual(strictIn(withCopy(3, 0)), ['"plain draw, seed 5" meets "plain draw, seed 5"']);
  assert.deepEqual([crowdedIn(withCopy(0, 11)), strictIn(withCopy(0, 11))], [[], []]);
  assert.deepEqual(crowdedIn(withCopy(W, 0)), ['"plain draw, seed 5" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
