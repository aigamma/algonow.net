// The lesson animation must replay the real gates: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, passes, gateShipped, gate, flips,
  X_NAME, X0, PITCH, CELL, ROW, X_AVERAGE, X_SHIPPED, X_GATE, CHIP, REASON_TOP, cellX, rowY, W, H, DROP, CLOSE_IN } from '../scenarios/gate-a-release-on-must-pass-cases/visuals/releaseGateModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/gate-a-release-on-must-pass-cases/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('runs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { must: MUST, other: OTHER, failed: FAILED, allowed: ALLOWED } = data;
const CASES = MUST.concat(OTHER);
const RUNS = ['baseline', 'A', 'B', 'C'];
const BROKEN = { A: ['c03', 'c05', 'c15'], B: ['c15'], C: ['c15'] };
const AVERAGE = { baseline: '83.3%', A: '87.5%', B: '87.5%', C: '79.2%' };
const SHIPPED = { A: 'release', B: 'release', C: 'block' };
const GATE = { A: 'block', B: 'release', C: 'release' };
const REASONS = { A: ['A  blocked: must-pass case c03 fails; must-pass case c05 fails', '#e2606c'],
  B: ['B  released: every must-pass case passes, and the count of the others changes by +1', '#62d98a'],
  C: ['C  released: every must-pass case passes, and the count of the others changes by -1', '#62d98a'] };
const INK = '#e9edf6', BG = '#0d1119', PASS = '#3a4560', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The gate another way: the failures as sets, and the count of the others as a difference of two sizes.
function gateAnotherWay(baseline, candidate, allowed, ran = null) {
  const failed = new Set(candidate);
  const reasons = [];
  for (const name of MUST) {
    if (ran !== null && !new Set(ran).has(name)) reasons.push(`must-pass case ${name} did not run`);
    else if (failed.has(name)) reasons.push(`must-pass case ${name} fails`);
  }
  const lost = OTHER.filter((name) => failed.has(name)).length - OTHER.filter((name) => new Set(baseline).has(name)).length;
  if (lost > allowed) reasons.push(`the other cases pass ${lost} fewer, and ${allowed} is allowed`);
  return reasons;
}
// A context that writes down the text, the rectangles, and the outlines that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The cells of one row from left to right, and the verdict in one column of one row: the color of its box and the word in it.
const cellsOf = (picture, place) => picture.rects.filter((rect) => rect.w === CELL && rect.h === CELL && near(rect.y, rowY(place))).sort((one, other) => one.x - other.x);
function chipAt(picture, x, place) {
  const box = picture.rects.find((rect) => rect.w === CHIP && rect.h === 20 && near(rect.x, x) && near(rect.y, rowY(place) - 1));
  if (!box) return null;
  const word = picture.written.find((entry) => near(entry.x, x + CHIP / 2) && near(entry.y, rowY(place) + 13));
  return [box.color, word.text, word.color];
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const baseline = FAILED.baseline;
  assert.deepEqual(RUNS.map((name) => [passes(FAILED[name], CASES), passes(FAILED[name], MUST), passes(FAILED[name], OTHER)]), [[20, 6, 14], [21, 4, 17], [21, 6, 15], [19, 6, 13]]);
  assert.deepEqual(['A', 'B', 'C'].map((name) => gateShipped(baseline, FAILED[name], CASES)), [true, true, false]);
  assert.deepEqual([gate(baseline, FAILED.A, MUST, OTHER, ALLOWED), gate(baseline, FAILED.B, MUST, OTHER, ALLOWED), gate(baseline, FAILED.C, MUST, OTHER, ALLOWED), gate(baseline, FAILED.C, MUST, OTHER, 0)],
    [['must-pass case c03 fails', 'must-pass case c05 fails'], [], [], ['the other cases pass 1 fewer, and 0 is allowed']]);
  const low = ['c07', 'c08', 'c09', 'c10', 'c11', 'c12'];
  const runs = [[FAILED.A, null], [FAILED.B, null], [FAILED.C, null], [['c05', 'c03'], null], [['c03'].concat(low), null], [baseline.concat(['c01', 'c02']), null], [low, null], [[], null],
    [data.practice.failed, data.practice.ran], [['c03'], MUST.slice(0, 5).concat(OTHER)], [['c06'], MUST.slice(0, 5).concat(OTHER)], [[], []], [low, MUST]];
  for (const [run, ran] of runs) {
    for (const allowed of [0, 1, 2]) assert.deepEqual(gate(baseline, run, MUST, OTHER, allowed, ran), gateAnotherWay(baseline, run, allowed, ran), `${run.join(' ')} with ${allowed} allowed`);
  }
  assert.deepEqual(gate(baseline, data.practice.failed, MUST, OTHER, ALLOWED, data.practice.ran), ['must-pass case c06 did not run']);
  assert.deepEqual(gate(baseline, data.practice.failed, MUST, OTHER, ALLOWED), [], 'without the list of what ran, the run that stopped early is released');
  assert.deepEqual(['A', 'B', 'C'].map((name) => flips(baseline, FAILED[name], CASES)), [[['c03', 'c05', 'c15'], ['c10', 'c13', 'c17', 'c21']], [['c15'], ['c10', 'c17']], [['c15'], []]]);
  assert.deepEqual([CASES.length, MUST.length, FAILED.A], [24, 6, ['c03', 'c05', 'c15']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'candidates', 'shipped', 'must', 'others', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['24 cases: 6 that must pass, and 18 others. The baseline fails 4 of the others, and none that must pass', 'fails now: 3 in A, 1 in B, and 1 in C',
    'A and B have 87.5%, above the 83.3% of the baseline, and are released. C has 79.2% and is blocked', 'A fails 2 of them, and is blocked whatever its average',
    'may pass 1 fewer. For B the count changes by +1 and for C by -1, so both are released', 'A and B have one average and two verdicts', 'a run that stopped after 19 of 24 cases']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['24 cases: 6 that must pass, and 18 others, which may pass 1 fewer; one case of the others is 5.6 points', 'baseline  83.3%    6 of 6     14 of 18',
    'A         87.5%    4 of 6     17 of 18  c03 c05 c15   c10 c13 c17 c21  release     block', 'C         79.2%    6 of 6     13 of 18  c15                            block       release',
    'A is blocked: must-pass case c03 fails; must-pass case c05 fails', 'B is released: every must-pass case passes, and the count of the others changes by +1',
    'C is released: every must-pass case passes, and the count of the others changes by -1']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the run of D stopped early: 19 of 24 cases ran, and 1 of them failed', 'counted without the list of what ran, D passes 23 of 24, 95.8%',
    'with the list, D is blocked: must-pass case c06 did not run', '  A  block', '  B  release', '  C  release']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every run is a row of 24 cells, red where the run fails, with a white edge where a case passed in the baseline and fails now', () => {
  const end = drawn(timeline.duration);
  RUNS.forEach((name, place) => {
    const cells = cellsOf(end, place);
    assert.equal(cells.length, 24, `${name}: one cell for each case`);
    CASES.forEach((id, index) => {
      assert.ok(near(cells[index].x, cellX(index)), `${name}: cell ${id} in its column`);
      assert.equal(cells[index].color, FAILED[name].includes(id) ? RED : PASS, `${name}: the color of ${id}`);
    });
    const edges = end.outlines.filter((entry) => entry.w === CELL + 4 && entry.h === CELL + 4 && near(entry.y, rowY(place) - 2));
    assert.deepEqual(edges.map((entry) => [entry.x, entry.color, entry.width]), (BROKEN[name] || []).map((id) => [cellX(CASES.indexOf(id)) - 2, INK, 2]), `${name}: the cases that went from pass to fail`);
    assert.ok(end.written.some((entry) => entry.text === name && near(entry.x, X_NAME) && near(entry.y, rowY(place) + 13)), `${name}: named`);
  });
  assert.deepEqual([cellX(0), cellX(23) + CELL < X_AVERAGE, PITCH > CELL, rowY(1) - rowY(0), cellX(6) - cellX(5) > PITCH, cellX(7) - cellX(6)], [X0, true, true, ROW, true, PITCH], 'a gap sets the must-pass columns apart');
  CASES.forEach((id, index) => assert.ok(end.written.some((entry) => entry.text === id.slice(1) && near(entry.x, cellX(index) + CELL / 2)), `the number of ${id} above its column`));
  // The frame holds the six columns that must pass, for all four rows, and no seventh.
  const frame = end.outlines.filter((entry) => entry.h > 100);
  assert.equal(frame.length, 1);
  assert.ok(frame[0].x < cellX(0) && frame[0].x + frame[0].w > cellX(5) + CELL && frame[0].x + frame[0].w < cellX(6), 'around the must-pass columns only');
  assert.ok(frame[0].y < rowY(0) && frame[0].y + frame[0].h > rowY(3) + CELL, 'for every run');
  const early = drawn(endOf('intro'));
  assert.deepEqual([cellsOf(early, 0).length, cellsOf(early, 1).length, early.outlines.filter((entry) => entry.y < 400).length], [24, 0, 0], 'at first there is only the baseline');
});

test('beside every row stand its average and the verdict of each gate, and under the grid the reasons', () => {
  const end = drawn(timeline.duration);
  RUNS.forEach((name, place) => {
    assert.deepEqual(end.written.filter((entry) => near(entry.x, X_AVERAGE) && near(entry.y, rowY(place) + 13)).map((entry) => entry.text), [AVERAGE[name]], `${name}: its average`);
    if (place === 0) {
      assert.deepEqual([chipAt(end, X_SHIPPED, 0), chipAt(end, X_GATE, 0)], [null, null], 'the baseline is not judged');
      return;
    }
    assert.deepEqual(chipAt(end, X_SHIPPED, place), [SHIPPED[name] === 'release' ? GREEN : RED, SHIPPED[name], BG], `${name}: as shipped`);
    assert.deepEqual(chipAt(end, X_GATE, place), [GATE[name] === 'release' ? GREEN : RED, GATE[name], BG], `${name}: with the gate`);
    const line = end.written.filter((entry) => near(entry.x, X_NAME) && near(entry.y, REASON_TOP + (place - 1) * 18));
    assert.deepEqual(line.map((entry) => [entry.text, entry.color]), [REASONS[name]], `${name}: the reasons`);
  });
  assert.ok(X_SHIPPED + CHIP < X_GATE && X_GATE + CHIP < W);
});

test('the steps come in order: the baseline, the candidates, the average and what shipped, the must-pass cases, and then the others', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.candidateRows > 0) assert.equal(now.baseRow, 1, where);
    if (now.averages > 0) assert.ok(near(now.candidateRows, 3), where);
    if (now.shippedRows > 0) assert.ok(near(now.averages, 4), `every average is written before a verdict ${where}`);
    if (now.frame > 0) assert.ok(near(now.shippedRows, 3) && now.shippedLine === 1, where);
    if (now.gateRows > 0) assert.equal(now.frame, 1, where);
    if (now.gateRows > 1) assert.equal(now.beatIndex >= kinds.indexOf('others'), true, `B and C are judged after the others are counted ${where}`);
    if (now.ruleLine > 0) assert.ok(near(now.gateRows, 3), where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(chipAt(shipped, X_SHIPPED, 1) && chipAt(shipped, X_GATE, 1) === null, 'no verdict of the gate while what shipped is told');
  assert.equal(shipped.outlines.filter((entry) => entry.h > 100).length, 0, 'and no frame yet');
  const must = drawn(endOf('must'));
  assert.deepEqual([chipAt(must, X_GATE, 1)[1], chipAt(must, X_GATE, 2), chipAt(must, X_GATE, 3)], ['block', null, null], 'A is judged by its must-pass cases, before the others are counted');
});

test('the final scene holds every row, every verdict, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.baseRow, end.candidateRows, end.averages, end.shippedRows, end.frame, end.gateRows, end.shippedLine, end.ruleLine, end.practiceLine, end.allowed], [1, 3, 4, 3, 1, 3, 1, 1, 1, 1]);
  assert.deepEqual(end.runs.map((run) => [run.name, run.average, run.must, run.other, run.shipped, run.gate]),
    [['baseline', '83.3%', 6, 14, undefined, undefined], ['A', '87.5%', 4, 17, 'release', 'block'], ['B', '87.5%', 6, 15, 'release', 'release'], ['C', '79.2%', 6, 13, 'block', 'release']]);
  assert.deepEqual(end.practice, { ran: 19, failed: 1, passed: 23, reasons: ['must-pass case c06 did not run'] });
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.baseRow, now.candidateRows, now.averages, now.shippedRows, now.frame, now.gateRows, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['24 cases and four runs: what each run fails, and what each gate decides', 'must pass', 'the others', 'average', 'as shipped', 'with the gate',
    'as shipped: the average releases A and B and blocks C; the baseline has 83.3%',
    'with the gate: A is blocked for 2 must-pass cases, and B and C are released',
    'practice: a run that stopped after 19 of 24 cases is blocked, because must-pass case c06 did not run',
    'passes', 'fails', 'passed in the baseline, and fails now']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'release').length, texts.filter((text) => text === 'block').length], [4, 2], 'six verdicts: two as shipped and two of the gate release');
});

// ---------------------------------------------------------------- motion

const AMBER = '#f0b94b';
const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the frames of a step: when it is drawn, and where.
const track = (frames, pick) => frames.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.5) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
const settles = (frames, find, rest, what, below = false, soon = 0.5) => settlesOn(track(frames, (picture) => picture.texts.find((item) => item.alpha > 0 && find(item))), rest, what, below, soon);
// A text that fades in from little to full, never back.
const fades = (frames, find, what) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of a cell, 5 px out; of the six cells that must pass, 4 px out; and of a verdict, 2 px out.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 11, text.length * 6.3 + 2 * pad, 15];
const cellBox = (index, place) => [cellX(index) - 5, rowY(place) - 5, CELL + 10, CELL + 10];
const mustBox = (place) => [cellX(0) - 4, rowY(place) - 4, 5 * PITCH + CELL + 8, CELL + 8];
const verdictBox = (x, place) => [x - 2, rowY(place) - 3, CHIP + 4, 24];
// A text found by its text and where it rests, anywhere from DROP px above it; a cell and a white edge the same way.
const dropping = (text, x, y) => (item) => item.text === text && within(item.x, x, 1e-6) && item.y <= y && item.y >= y - DROP;
const cellIn = (index, place) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === CELL && rect.h === CELL && within(rect.x, cellX(index)) && rect.y <= rowY(place) && rect.y >= rowY(place) - DROP);
const edgeIn = (index, place) => (picture) => picture.strokes.find((item) => item.alpha > 0 && item.w === CELL + 4 && within(item.x, cellX(index) - 2) && item.y <= rowY(place) - 2 && item.y >= rowY(place) - 2 - DROP);

test('in motion the baseline drops into its row as it fades in, its name and its cells together; then a green ring closes on the six cases that must pass, and a red ring on each case that it fails, in turn', () => {
  const frames = framesOf(beatOf('intro'));
  const name = settles(frames, dropping('baseline', X_NAME, rowY(0) + 13), rowY(0) + 13, 'the name baseline', false, 1.25);
  fades(frames, dropping('baseline', X_NAME, rowY(0) + 13), 'the name baseline');
  CASES.forEach((id, index) => assert.ok(within(settlesOn(track(frames, cellIn(index, 0)), rowY(0), `the cell ${id}`, false, 1.25), name), `the cell ${id} drops with the name`));
  assert.ok(within(name, when('intro', 0.4), 0.03), 'as the step begins to fill');
  const must = closesOn(frames, GREEN, mustBox(0), 'the six cases that must pass');
  const failing = FAILED.baseline.map((id) => closesOn(frames, RED, cellBox(CASES.indexOf(id), 0), `the failing case ${id}`));
  oneWay(failing, 'the failing cases, from the left');
  assert.ok(must > name + 1.2 && failing[0] > must + 0.5 && howMany(failing) === 4, 'the row, then the cases that must pass, then each case that it fails');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion each candidate drops into its row as it fades in, its name, its cells, and their white edges together, one after another; then a white ring closes on each case that passed in the baseline and fails now, in turn, while the baseline stands still', () => {
  const frames = framesOf(beatOf('candidates'));
  const came = ['A', 'B', 'C'].map((name, k) => {
    const place = k + 1;
    const own = settles(frames, dropping(name, X_NAME, rowY(place) + 13), rowY(place) + 13, `the name ${name}`, false, 0.65);
    fades(frames, dropping(name, X_NAME, rowY(place) + 13), `the name ${name}`);
    CASES.forEach((id, index) => assert.ok(within(settlesOn(track(frames, cellIn(index, place)), rowY(place), `the cell ${id} of ${name}`, false, 0.65), own), `the cell ${id} of ${name} drops with its name`));
    BROKEN[name].forEach((id) => assert.ok(within(settlesOn(track(frames, edgeIn(CASES.indexOf(id), place)), rowY(place) - 2, `the white edge of ${id} in ${name}`, false, 0.65), own), 'its white edge with it'));
    return own;
  });
  assert.ok(came.every((own, k) => within(own, when('candidates', 0.5 + 0.6 * k), 0.03)), 'one row after another');
  const broken = ['A', 'B', 'C'].flatMap((name, k) => BROKEN[name].map((id) => closesOn(frames, INK, cellBox(CASES.indexOf(id), k + 1), `${id} in ${name}`)));
  oneWay(broken, 'the broken cases, row by row');
  assert.ok(broken.length === 5 && howMany(broken) === 5 && broken[0] > came[2] + 0.6, 'five cases, one after another, once every row stands');
  assert.ok(frames.every(([, picture]) => picture.rects.filter((rect) => rect.w === CELL && rect.h === CELL && rect.y < rowY(0) + ROW / 2).every((rect) => within(rect.y, rowY(0)))), 'the baseline stands still');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion each average drops into its place as it fades in, one after another, and then each verdict as shipped, box and word together, the names of the columns with the first; a white ring closes on the average of the baseline, and as each verdict lands a ring closes on it and on its average, green for a release and red for a block; then the line as shipped rises in, and a red ring closes on what the average decides', () => {
  const frames = framesOf(beatOf('shipped'));
  const averages = RUNS.map((name, place) => {
    const own = settles(frames, dropping(AVERAGE[name], X_AVERAGE, rowY(place) + 13), rowY(place) + 13, `the average of ${name}`);
    fades(frames, dropping(AVERAGE[name], X_AVERAGE, rowY(place) + 13), `the average of ${name}`);
    return own;
  });
  oneWay(averages, 'the averages, from the top');
  assert.ok(howMany(averages) === 4 && within(averages[0], when('shipped', 0.4), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping('average', X_AVERAGE, 62), 62, 'the name average'), averages[0]), 'the name drops with the first');
  fades(frames, dropping('average', X_AVERAGE, 62), 'the name average');
  const verdicts = ['A', 'B', 'C'].map((name, k) => {
    const place = k + 1, find = dropping(SHIPPED[name], X_SHIPPED + CHIP / 2, rowY(place) + 13);
    const own = settles(frames, find, rowY(place) + 13, `the verdict of ${name} as shipped`);
    frames.forEach(([, picture]) => {
      const word = picture.texts.find((item) => item.alpha > 0 && find(item));
      if (word) assert.ok(picture.rects.some((rect) => rect.w === CHIP && within(rect.x, X_SHIPPED) && within(rect.y, word.y - 14) && within(rect.alpha, word.alpha)), `the box of ${name} drops and fades with its word`);
    });
    return own;
  });
  oneWay(verdicts, 'the verdicts, from the top');
  assert.ok(howMany(verdicts) === 3 && within(verdicts[0], when('shipped', 1.6), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping('as shipped', X_SHIPPED, 62), 62, 'the name as shipped'), verdicts[0]), 'the name drops with the first verdict');
  const base = closesOn(frames, INK, partBox(X_AVERAGE, rowY(0) + 13, '', AVERAGE.baseline, 2), 'the average of the baseline');
  const rings = ['A', 'B', 'C'].map((name, k) => {
    const color = SHIPPED[name] === 'release' ? GREEN : RED;
    const own = closesOn(frames, color, verdictBox(X_SHIPPED, k + 1), `the verdict of ${name} as shipped`);
    assert.ok(within(closesOn(frames, color, partBox(X_AVERAGE, rowY(k + 1) + 13, '', AVERAGE[name], 2), `the average of ${name}`), own), 'its average with it');
    assert.ok(own - verdicts[k] > 0.37 && own - verdicts[k] < 0.5, `${name} is ringed as its verdict lands`);
    return own;
  });
  const line = settles(frames, (item) => item.text === 'as shipped: the average releases A and B and blocks C; the baseline has 83.3%' && item.x === X_NAME, 348, 'the line as shipped', true, 0.6);
  const said = closesOn(frames, RED, partBox(X_NAME, 348, 'as shipped: ', 'the average releases A and B and blocks C', 2), 'what the average decides');
  assert.ok(base > averages[3] && rings[0] > base && line > rings[2] && said > line + 0.3, 'the averages, the baseline, each verdict, the line, and then its ring');
  assert.equal(ringsOf(frames).length, 8, 'eight rings in this step');
});

test('in motion the frame closes in on the cases that must pass as it fades in; then a red ring closes on each of them that A fails, in turn; then the verdict of A with the gate drops in with its reasons, and red rings close on both', () => {
  const frames = framesOf(beatOf('must'));
  const full = [cellX(0) - 5, rowY(0) - 6, 5 * PITCH + CELL + 10, 3 * ROW + CELL + 12];
  const outlines = track(frames, (picture) => picture.strokes.find((item) => item.alpha > 0 && item.h > 100));
  const widths = outlines.map(([, item]) => item.w);
  oneWay(widths.map((w) => -w), 'the frame, closing in');
  assert.ok(howMany(widths) >= 5 && within(widths[0], full[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), full[2]), 'the frame closes in from 6 px out');
  smooth(widths.map((w) => -w), 'the frame');
  const last = outlines.at(-1)[1];
  assert.deepEqual([last.x, last.y, last.w, last.h], full, 'and stands where it rests');
  assert.ok(outlines.every(([, item]) => within(item.x + item.w / 2, full[0] + full[2] / 2) && within(item.y + item.h / 2, full[1] + full[3] / 2)), 'about its own centre');
  const alphas = outlines.map(([, item]) => item.alpha);
  oneWay(alphas, 'the frame, fading in');
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && within(outlines.find(([, item]) => within(item.w, full[2]))[0], outlines.find(([, item]) => item.alpha === 1)[0]), 'it fades in as it closes, and is closed as it is whole');
  const cells = ['c03', 'c05'].map((id) => closesOn(frames, RED, cellBox(CASES.indexOf(id), 1), `the must-pass case ${id} that A fails`));
  const chip = settles(frames, dropping('block', X_GATE + CHIP / 2, rowY(1) + 13), rowY(1) + 13, 'the verdict of A with the gate', false, 0.65);
  const reasons = settles(frames, dropping(REASONS.A[0], X_NAME, REASON_TOP), REASON_TOP, 'the reasons of A', false, 0.65);
  fades(frames, dropping(REASONS.A[0], X_NAME, REASON_TOP), 'the reasons of A');
  assert.ok(within(settles(frames, dropping('with the gate', X_GATE, 62), 62, 'the name with the gate', false, 0.65), chip), 'the name drops with it');
  const ring = closesOn(frames, RED, verdictBox(X_GATE, 1), 'the verdict of A with the gate');
  assert.ok(within(closesOn(frames, RED, partBox(X_NAME, REASON_TOP, 'A  blocked: ', 'must-pass case c03 fails; must-pass case c05 fails', 2), 'the reasons of A'), ring), 'its reasons with it');
  assert.ok(within(outlines[0][0], when('must', 0.4), 0.03) && cells[0] > outlines[0][0] + 0.6 && within(cells[1] - cells[0], 0.15, 0.03) && within(chip, reasons) && ring > chip + 0.6, 'the frame, the cases, the verdict and its reasons, and then their rings');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion the verdicts of B and C with the gate drop in with their reasons, one after the other, and as each lands green rings close on its verdict and on the change in the count of the others; then the line of the rule rises in, and a green ring closes on what it says', () => {
  const frames = framesOf(beatOf('others'));
  const came = ['B', 'C'].map((name, k) => {
    const place = k + 2, y = REASON_TOP + (place - 1) * 18;
    const own = settles(frames, dropping(GATE[name], X_GATE + CHIP / 2, rowY(place) + 13), rowY(place) + 13, `the verdict of ${name} with the gate`, false, 0.65);
    assert.ok(within(settles(frames, dropping(REASONS[name][0], X_NAME, y), y, `the reasons of ${name}`, false, 0.65), own), `the reasons of ${name} with its verdict`);
    fades(frames, dropping(REASONS[name][0], X_NAME, y), `the reasons of ${name}`);
    const ring = closesOn(frames, GREEN, verdictBox(X_GATE, place), `the verdict of ${name} with the gate`);
    const change = name === 'B' ? '+1' : '-1';
    assert.ok(within(closesOn(frames, GREEN, partBox(X_NAME, y, `${name}  released: every must-pass case passes, and the count of the others `, `changes by ${change}`, 2), `the change for ${name}`), ring), 'and on the change, with it');
    assert.ok(ring - own > 0.57 && ring - own < 0.7, `${name} is ringed as it lands`);
    return own;
  });
  assert.ok(within(came[0], when('others', 0.8), 0.03) && within(came[1] - came[0], 0.6, 0.03), 'B, and C 0.6 seconds later');
  const line = settles(frames, (item) => item.text === 'with the gate: A is blocked for 2 must-pass cases, and B and C are released' && item.x === X_NAME, 366, 'the line of the rule', true, 0.6);
  const said = closesOn(frames, GREEN, partBox(X_NAME, 366, 'with the gate: ', 'A is blocked for 2 must-pass cases, and B and C are released', 2), 'what the line of the rule says');
  assert.ok(line > came[1] + 0.6 && said > line + 0.3, 'the verdicts, the line, and then its ring');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion nothing moves but the rings: white rings close on the one average of A and B, then rings on their two verdicts of the gate, red and green; then a red ring on the lowest average, that of C, and green rings on its verdict and on what it keeps', () => {
  const frames = framesOf(beatOf('totals'));
  const same = ['A', 'B'].map((name, k) => closesOn(frames, INK, partBox(X_AVERAGE, rowY(k + 1) + 13, '', AVERAGE[name], 2), `the average of ${name}`));
  const gates = ['A', 'B'].map((name, k) => closesOn(frames, GATE[name] === 'release' ? GREEN : RED, verdictBox(X_GATE, k + 1), `the verdict of ${name} with the gate`));
  const lowest = closesOn(frames, RED, partBox(X_AVERAGE, rowY(3) + 13, '', AVERAGE.C, 2), 'the lowest average');
  const keeps = closesOn(frames, GREEN, verdictBox(X_GATE, 3), 'the verdict of C with the gate');
  assert.ok(within(closesOn(frames, GREEN, partBox(X_NAME, REASON_TOP + 36, 'C  released: ', 'every must-pass case passes', 2), 'what C keeps'), keeps), 'with what it keeps');
  assert.ok(within(same[0], same[1]) && within(gates[0], gates[1]) && within(same[0], when('totals', 0.6), 0.03) && gates[0] > same[0] + 0.6 && lowest > gates[0] + 0.8 && keeps > lowest + 0.6, 'the one average, the two verdicts, the lowest average, and what it keeps');
  const still = restingAt(endOf('totals'));
  const rest = JSON.stringify([still.texts, still.rects, still.strokes]);
  assert.ok(frames.every(([, picture]) => JSON.stringify([picture.texts, picture.rects, picture.strokes]) === rest), 'nothing else moves');
  assert.equal(ringsOf(frames).length, 7, 'seven rings in this step');
});

test('in motion the line of the practice rises in; then amber rings close on the run that stopped early, and then on why it is blocked', () => {
  const frames = framesOf(beatOf('practice'));
  const text = 'practice: a run that stopped after 19 of 24 cases is blocked, because must-pass case c06 did not run';
  const line = settles(frames, (item) => item.text === text && item.x === X_NAME, 384, 'the line of the practice', true, 0.6);
  fades(frames, (item) => item.text === text && item.x === X_NAME, 'the line of the practice');
  const stopped = closesOn(frames, AMBER, partBox(X_NAME, 384, 'practice: ', 'a run that stopped after 19 of 24 cases', 2), 'the run that stopped early');
  const why = closesOn(frames, AMBER, partBox(X_NAME, 384, 'practice: a run that stopped after 19 of 24 cases is blocked, because ', 'must-pass case c06 did not run', 2), 'why it is blocked');
  assert.ok(stopped > line + 0.5 && why > stopped + 0.8, 'the line, the run, and then why');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.averages, ...motion.shipped, ...motion.gated, motion.frame, ...Object.values(motion.texts)];
    assert.ok(values.length === 4 + 4 + 3 + 3 + 1 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other runs too every step ends on the picture at rest; a baseline that fails a must-pass case has that ring in red, and a candidate blocked by the count of the others is ringed in red with its reason', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variant = (given) => { const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const weak = variant({ ...data, failed: { ...FAILED, baseline: ['c02', ...FAILED.baseline] } });
  const counted = variant({ ...data, allowed: 0 });
  for (const given of [weak, counted]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (given, kind) => framesOf(given.line.beats.find((beat) => beat.kind === kind), given.of);
  const intro = framesIn(weak, 'intro');
  closesOn(intro, RED, mustBox(0), 'the cases that must pass, one of which the baseline fails');
  for (const id of ['c02', ...FAILED.baseline]) closesOn(intro, RED, cellBox(CASES.indexOf(id), 0), `the failing case ${id}`);
  assert.deepEqual(ringsOf(intro).map((ring) => ring.color), Array(6).fill(RED), 'six red rings');
  assert.deepEqual(counted.traced.runs.slice(1).map((run) => [run.name, run.gate, run.reasons]), [['A', 'block', ['must-pass case c03 fails', 'must-pass case c05 fails']], ['B', 'release', []], ['C', 'block', ['the other cases pass 1 fewer, and 0 is allowed']]]);
  const others = framesIn(counted, 'others');
  closesOn(others, RED, verdictBox(X_GATE, 3), 'the verdict of C with the gate');
  closesOn(others, RED, partBox(X_NAME, REASON_TOP + 36, 'C  blocked: ', 'the other cases pass 1 fewer, and 0 is allowed', 2), 'the reason of C');
  closesOn(others, GREEN, verdictBox(X_GATE, 2), 'the verdict of B with the gate');
  assert.equal(ringsOf(others).length, 5, 'the verdicts and the reasons of B and C, and the line');
  const totals = framesIn(counted, 'totals');
  closesOn(totals, RED, verdictBox(X_GATE, 3), 'the verdict of C, the lowest');
  closesOn(totals, RED, partBox(X_NAME, REASON_TOP + 36, 'C  blocked: ', 'the other cases pass 1 fewer, and 0 is allowed', 2), 'what C breaks');
});
