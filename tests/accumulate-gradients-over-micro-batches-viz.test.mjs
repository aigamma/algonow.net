// The lesson animation must replay the real training loop: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, gradientSum, trainEpoch, trainEpochByExamples, shippedEpoch, six, AXIS, W, H } from '../scenarios/accumulate-gradients-over-micro-batches/visuals/accumulationModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/batches.json');
const expected = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(data.microBatches.map((batch) => gradientSum(0, batch)), [-15, -29, -18, -40, -15]);
  const first = trainEpoch(0, data.microBatches, 0.15, 4);
  assert.deepEqual(first.updates.map((u) => [u.step, u.examples]), [[4, 8], [5, 2]]);
  close(first.updates[0].gradient, -12.75);
  close(first.updates[0].weight, 1.9125);
  close(first.updates[1].weight, 2.3203125);
  close(shippedEpoch(0, data.microBatches, 0.15, 4).weight, 7.65);
  assert.equal(shippedEpoch(0, data.microBatches, 0.15, 4).updates.length, 1);
  assert.deepEqual(trainEpochByExamples(0, data.ragged, 0.15, 4).updates.map((u) => u.examples), [5, 5]);
  assert.deepEqual(trainEpochByExamples(0, data.ragged, 0.15, 6).updates.map((u) => u.examples), [6, 4]);
  assert.deepEqual(trainEpoch(0, data.microBatches, 0.15, 7).updates.map((u) => u.examples), [10], 'the last micro-batch always updates');
  assert.deepEqual(trainEpoch(1.5, [], 0.15, 4), { weight: 1.5, updates: [] });
  assert.throws(() => trainEpoch(0, data.microBatches, 0.15, 0), /accumulate must be at least 1, got 0/);
  assert.throws(() => trainEpoch(0, [[[1, 3]], []], 0.15, 2), /micro-batch 2 is empty/);
  assert.equal(six(2.3203125), 2.320312, 'a half goes to the even neighbour, as Python rounds it');
  assert.equal(six(0.0000015), 0.000002);
  assert.equal(six(-12.75), -12.75);
  assert.equal(data.microBatches.length, 5, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under a second and a half, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1.5 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'batch', 'batch', 'batch', 'batch', 'batch', 'epochs', 'shipped', 'practice']);
  const batches = timeline.beats.filter((beat) => beat.kind === 'batch');
  assert.deepEqual(batches.map((beat) => beat.update), [false, false, false, true, true]);
  assert.deepEqual(batches.map((beat) => [beat.held, beat.seen]), [[-15, 2], [-44, 4], [-62, 6], [-102, 8], [-5.4375, 2]]);
  assert.ok(batches[3].duration > batches[1].duration, 'the micro-batch that triggers the update gets more time than one that only adds');
});

test('captions state the measured sums, means, and weights', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 examples in 5 micro-batches of 2. The recipe wants batches of 8, so 4 micro-batches should count as one update',
    'Micro-batch 1 at weight 0.0000: gradient sum -15.0. Held -15.0 from 2 examples. No update yet',
    'Micro-batch 2 at weight 0.0000: gradient sum -29.0. Held -44.0 from 4 examples.',
    'Micro-batch 3 at weight 0.0000: gradient sum -18.0. Held -62.0 from 6 examples.',
    'Micro-batch 4 at weight 0.0000: gradient sum -40.0. Held -102.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -102.0 / 8 = -12.7500, weight 0.0000 - 0.15 x -12.7500 = 1.9125',
    'Micro-batch 5 at weight 1.9125: gradient sum -5.4375. Held -5.4375 from 2 examples. It is the last micro-batch, so it updates with what is waiting: mean -5.4375 / 2 = -2.7188, weight 1.9125 - 0.15 x -2.7188 = 2.3203',
    'Two more epochs: 2.7971, 2.8732, 3.0079, 3.0049. Training on batches of 8 and 2 directly gives the same 6 weights',
    'What shipped adds the 4 gradients and never divides: its first step lands on 7.6500, 4 times too far. Then -3.6338, then 13.0098, further out each time. It also never uses micro-batch 5',
    'Practice variation: micro-batches of 3, 2, 1, 2, 2 examples, updating when at least 4 are waiting. The updates use 5 and 5 examples, and the weight goes to 1.7400, then 2.5182']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what is held grows one micro-batch at a time, and the weight waits for the fourth', () => {
  const fourth = beatOf('batch', '4');
  let previousSeen = 0;
  for (let t = 0; t < fourth.start + 1.4; t += 0.05) {
    const at = scene(t);
    assert.equal(at.weight, 0, `the weight has not moved at ${t}`);
    assert.equal(at.move, null);
    assert.deepEqual(at.reached, []);
    assert.ok(at.seen >= previousSeen && at.seen - previousSeen <= 2, 'two examples at a time');
    previousSeen = at.seen;
    assert.equal(at.cards.filter((card) => card.added).length * 2, at.seen, 'the examples seen are the examples of the cards added');
    const sum = at.cards.filter((card) => card.added).reduce((total, card) => total + card.sum, 0);
    assert.equal(at.held, sum, 'the held sum is the sum written on those cards');
  }
  assert.deepEqual([scene(fourth.start + 1.4).held, scene(fourth.start + 1.4).seen], [-102, 8]);
  const moving = scene(fourth.start + 1.9);
  assert.ok(moving.weight > 0 && moving.weight < 1.9125, 'the marker is on its way');
  assert.deepEqual([moving.move.from, moving.move.to, moving.move.held, moving.move.seen, moving.move.gradient], [0, 1.9125, -102, 8, -12.75]);
  assert.deepEqual([moving.held, moving.seen], [-102, 8], 'still held while the update is being made');
  const done = scene(fourth.start + fourth.duration - 0.01);
  assert.equal(done.weight, 1.9125);
  assert.deepEqual([done.held, done.seen], [0, 0], 'reset after the update');
  assert.deepEqual(done.reached, [1.9125]);
});

test('the leftover micro-batch updates too, then the later epochs and the shipped loop appear in their own beats', () => {
  const fifth = beatOf('batch', '5');
  const start = scene(fifth.start + 0.1);
  assert.deepEqual([start.held, start.seen, start.weight], [0, 0, 1.9125]);
  assert.equal(start.cards[4].active, true);
  assert.equal(start.cards[4].weight, 1.9125, 'the fifth micro-batch is computed at the updated weight');
  const added = scene(fifth.start + 1.0);
  assert.deepEqual([added.held, added.seen], [-5.4375, 2]);
  const end = scene(fifth.start + fifth.duration - 0.01);
  assert.equal(end.weight, 2.320312);
  assert.deepEqual(end.reached, [1.9125, 2.320312]);
  assert.deepEqual(end.shipped, []);
  assert.equal(end.direct, 0);

  const epochs = beatOf('epochs');
  let shown = 2;
  for (let t = epochs.start; t < epochs.start + epochs.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.reached.length >= shown && at.reached.length - shown <= 1, 'one more weight at a time');
    shown = at.reached.length;
    assert.deepEqual(at.reached, expected.accumulated.slice(0, shown));
    assert.equal(at.weight, at.reached[at.reached.length - 1], 'the marker stands on the latest weight');
    assert.deepEqual(at.shipped, []);
    if (at.direct > 0) assert.equal(shown, 6, 'the note about the large batch waits for all six weights');
  }
  assert.equal(shown, 6);

  const shipped = beatOf('shipped');
  assert.deepEqual(scene(shipped.start + 0.2).shipped, []);
  let jumps = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.shipped.length >= jumps && at.shipped.length - jumps <= 1);
    jumps = at.shipped.length;
    assert.deepEqual(at.shipped, expected.shipped.slice(0, jumps));
    assert.equal(at.reached.length, 6, 'the accumulated loop stays as it ended');
    if (at.shippedNote > 0) assert.equal(jumps, 3);
  }
  assert.equal(jumps, 3);
  for (const value of expected.shipped) assert.ok(value > AXIS.low && value < AXIS.high, 'every swing fits on the weight line');
});

test('the final scene holds every weight, the shipped loop, and the practice line', () => {
  const practice = beatOf('practice');
  assert.equal(scene(practice.start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.reached, expected.accumulated);
  assert.deepEqual(end.shipped, expected.shipped);
  assert.deepEqual([end.direct, end.shippedNote, end.practice], [1, 1, 1]);
  assert.equal(end.weight, expected.accumulated[5]);
  assert.deepEqual([end.held, end.seen, end.move], [0, 0, null]);
  assert.ok(end.cards.every((card) => card.added && !card.active && card.alpha === 1));
  assert.deepEqual(end.practiceRun, expected.practice);
});

test('every sampled moment is consistent: five cards, values in range, a weight on the line', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.cards.length, 5);
    assert.ok(at.cards.filter((card) => card.active).length <= 1);
    for (const value of [at.direct, at.shippedNote, at.practice, ...at.cards.map((card) => card.alpha)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.weight >= 0 && at.weight < 3.1, `weight ${at.weight}`);
    assert.ok(at.seen >= 0 && at.seen <= 8);
    assert.ok(at.reached.length <= 6 && at.shipped.length <= 3);
    if (at.beat === 'intro') assert.ok(at.cards.every((card) => !card.added && !card.active));
    if (at.practice > 0 && !at.finished) assert.equal(at.shipped.length, 3);
  }
  const intro = beatOf('intro');
  const visible = [];
  for (let t = 0; t < intro.duration; t += 0.05) visible.push(scene(t).cards.filter((card) => card.alpha > 0).length);
  assert.deepEqual(visible.slice().sort((a, b) => a - b), visible, 'the cards appear left to right and stay');
  assert.equal(scene(intro.duration - 0.01).cards.every((card) => card.alpha === 1), true);
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'arc', 'setLineDash', 'lineTo']) assert.ok(calls.has(needed), needed);
});
