// The lesson animation must replay the real merge: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, matmul, apply, merge, adapterForward, W, H } from '../scenarios/merge-lora-adapter-into-base-weight/visuals/loraModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/matrices.json');
const expected = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(matmul(data.B, data.A), [[0.5, 0, 0.5], [0, 0.5, -0.25], [-0.5, 1, -1]]);
  assert.deepEqual(merge(data.W, data.B, data.A, 4), [[2, 0, 3], [0, 2, -1.5], [2, 3, -2]]);
  assert.deepEqual(adapterForward(data.W, data.B, data.A, 4, data.x), [11, -0.5, 2]);
  assert.deepEqual(apply(merge(data.W, data.B, data.A, 4), data.x), [11, -0.5, 2]);
  assert.deepEqual(apply(merge(data.W, data.B, data.A, 2), data.x), [9, -0.75, 3.5], 'what shipped: a scale of one');
  assert.deepEqual(merge(data.W, [[0, 0], [0, 0], [0, 0]], data.A, 4), data.W, 'B all zeros changes nothing');
  assert.deepEqual(merge(merge(data.W, data.B, data.A, 4), data.B, data.A, -4), data.W, 'the adapter taken back out');
  assert.throws(() => matmul(data.B, [[1, 0]]), /cannot multiply 3x2 by 1x2/);
  assert.throws(() => merge(data.W, data.B.slice(0, 2), data.A, 4), /the adapter is 2x3 and the weight is 3x3/);
  assert.throws(() => apply(data.W, [1, 2]), /shorter/);
  assert.deepEqual(data.W, [[1, 0, 2], [0, 1, -1], [3, 1, 0]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'cell', 'cells', 'add', 'forward', 'shipped', 'counts', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A frozen 3 by 3 weight W and an adapter of rank 2: B is 3 by 2 and A is 2 by 3',
    'With alpha 4.0 and rank 2 the scale is 2.0',
    'The first cell of B A is row 1 of B times column 1 of A: 0.50 x 1.00 + 0.00 x 0.00 = 0.50',
    'The other 8 cells the same way, each one row of B times one column of A. The last row comes out as -0.50, 1.00, -1.00',
    'Scale B A by 2.0 and add it to W, cell by cell. The last row is 3.00 - 1.00, 1.00 + 2.00, 0.00 - 2.00: 2.00, 3.00, -2.00',
    'For x = 1.0, 2.0, 3.0, the adapter gave 11.0, -0.5, 2.0 during training. The merged weight gives 11.0, -0.5, 2.0',
    'What shipped added B A without the scale and gives 9.0, -0.75, 3.5. With a scale of 2.0, leaving it out applies half of the adapter',
    'At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 3 by 3 it trains 12 against 9',
    'Practice variation: take the adapter back out, merged - 2.0 B A']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the product is written one cell at a time in reading order, with the right row and column lit', () => {
  const first = beatOf('cell');
  const early = scene(first.start + 1);
  assert.deepEqual([early.filled, early.focus], [0, { row: 0, column: 0 }], 'the first cell is worked before it is written');
  assert.equal(scene(first.start + first.duration - 0.01).filled, 1);
  const rest = beatOf('cells');
  let previous = 1;
  const lit = [];
  for (let t = rest.start; t < rest.start + rest.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.filled >= previous && at.filled - previous <= 1, `one more cell at a time (${t})`);
    previous = at.filled;
    assert.equal(at.rows, 0, 'the merged weight waits for the whole product');
    if (at.focus) {
      const cell = at.focus.row * 3 + at.focus.column;
      assert.equal(cell, at.filled - 1, 'the lit row and column belong to the cell just written');
      if (lit[lit.length - 1] !== cell) lit.push(cell);
    }
  }
  assert.equal(previous, 9);
  assert.deepEqual(lit, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(scene(rest.start + rest.duration - 0.01).focus, null, 'nothing is lit once the product is complete');
});

test('the merged weight is written a row at a time, then the outputs appear in order', () => {
  const add = beatOf('add');
  assert.equal(scene(add.start + 0.2).rows, 0);
  let previous = 0;
  for (let t = add.start; t < add.start + add.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.rows >= previous && at.rows - previous <= 1);
    previous = at.rows;
    assert.equal(at.filled, 9);
    assert.deepEqual([at.trained, at.served, at.shipped], [0, 0, 0]);
  }
  assert.equal(previous, 3);
  const forward = beatOf('forward');
  const middle = scene(forward.start + 1.2);
  assert.deepEqual([middle.trained, middle.served], [1, 0], 'the adapter first, then the merged weight');
  assert.equal(scene(forward.start + forward.duration - 0.01).served, 1);
  assert.equal(scene(forward.start + forward.duration - 0.01).shipped, 0);
  const shipped = beatOf('shipped');
  assert.equal(scene(shipped.start + shipped.duration - 0.01).shipped, 1);
  assert.equal(scene(shipped.start + shipped.duration - 0.01).counts, 0);
});

test('the final scene holds every cell, every output line, and the practice line', () => {
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.filled, end.rows, end.focus], [9, 3, null]);
  assert.deepEqual([end.fade, end.lower, end.trained, end.served, end.shipped, end.counts, end.practice], [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(end.trace, expected);
  assert.deepEqual(end.trace.practice.recovered, data.W);
});

test('every sampled moment is consistent: values in range, nothing shown before its turn', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.ok(at.filled >= 0 && at.filled <= 9 && at.rows >= 0 && at.rows <= 3);
    for (const value of [at.fade, at.lower, at.trained, at.served, at.shipped, at.counts, at.practice]) assert.ok(value >= 0 && value <= 1);
    if (at.rows > 0) assert.equal(at.filled, 9);
    if (at.served > 0) assert.equal(at.trained, 1);
    if (at.shipped > 0) assert.equal(at.served, 1);
    if (at.lower === 0) assert.equal(at.rows, 0);
    if (at.focus) assert.ok(at.focus.row >= 0 && at.focus.row < 3 && at.focus.column >= 0 && at.focus.column < 3);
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
