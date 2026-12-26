// The lesson animation must replay the real gates: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, passes, gateShipped, gate, flips,
  X_NAME, X0, PITCH, CELL, ROW, X_AVERAGE, X_SHIPPED, X_GATE, CHIP, REASON_TOP, cellX, rowY, W, H } from '../scenarios/gate-a-release-on-must-pass-cases/visuals/releaseGateModel.js';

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
