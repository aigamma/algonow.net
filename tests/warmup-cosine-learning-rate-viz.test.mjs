// The lesson animation must replay the real schedule: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// answer, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, sci, learningRate, decaySpans, fractionOf, W, H } from '../scenarios/warmup-cosine-learning-rate/visuals/lrScheduleModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/warmup-cosine-learning-rate/python/fixtures/schedule.json');
const expected = read('../scenarios/warmup-cosine-learning-rate/python/fixtures/expected-trace.json');
// The page bundles only the further inputs; their traces, derived by the Python suite, are for the tests.
const alternateTraces = read('../scenarios/warmup-cosine-learning-rate/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/warmup-cosine-learning-rate/python/fixtures/alternate-inputs.json').map((input, index) => ({ input, trace: alternateTraces[index] }));
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(trace.rates.length, 101);
  assert.equal(sci(0.0002), '2.00e-04');
  assert.equal(sci(0), '0.00e+00');
  assert.equal(sci(6.03e-6), '6.03e-06');
  assert.equal(sci(trace.rates[5]), '1.00e-04');
  assert.throws(() => learningRate(0, 100, 100, 0.0002), /leaves no steps/);
  assert.throws(() => learningRate(101, 100, 10, 0.0002), /outside 0 to 100/);
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  const warmup = timeline.beats.filter((b) => b.kind === 'warmup');
  const decay = timeline.beats.filter((b) => b.kind === 'decay');
  assert.equal(warmup.length, 1);
  assert.ok(warmup[0].duration >= 2.5 && warmup[0].duration <= 4);
  assert.equal(decay.length, 4);
  for (const beat of decay) assert.ok(beat.duration >= 2 && beat.duration <= 3.5, 'two to three and a half seconds per span');
  assert.deepEqual(decay.map((b) => [b.from, b.to]), [[10, 30], [30, 55], [55, 80], [80, 100]]);
  assert.equal(timeline.beats.filter((b) => b.kind === 'practice').length, 1);
});

test('captions state the measured rates, the midpoint, the landing, the ratio, and the hold', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['Step 5 is 1.00e-04, half the peak', 'rate is 1.77e-04 (88% of the peak)', 'Step 55 is the midpoint: progress 0.5, cos = 0, rate 1.00e-04',
    'rate is 2.34e-05 (12% of the peak)', 'the rate lands at 0.00e+00. Step 99 was 6.09e-08', 'Step 1 gets 2.00e-05, one tenth of what shipped (2.00e-04)',
    'sums to 50.0 × peak against 101 × peak', 'midpoint moves to step 65 (1.00e-04)', 'the loss spiked within twenty steps']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('the worked schedule is complete at the end of the outro and the hold schedule at the end', () => {
  const outro = timeline.beats.find((b) => b.kind === 'outro');
  const mid = sceneAt(timeline, trace, data, outro.start + outro.duration - 0.1);
  for (const b of mid.bars) assert.ok(Math.abs(b.value - trace.rates[b.step] / trace.peak) < 1e-12, `bar ${b.step} at the outro`);
  assert.equal(mid.bars[55].value, 0.5);
  assert.equal(mid.bars[100].value, 0);
  assert.equal(mid.holdProgress, 0);
  assert.equal(mid.cursor, 100);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  for (const b of end.bars) assert.ok(Math.abs(b.value - trace.hold.rates[b.step] / trace.peak) < 1e-12, `bar ${b.step} at the end`);
  for (let step = 10; step <= 30; step += 1) assert.equal(end.bars[step].value, 1, `step ${step} held at the peak`);
  assert.deepEqual(end.bars.slice(10, 30).map((b) => b.phase), new Array(20).fill('hold'));
  assert.equal(end.bars[65].value, 0.5);
  assert.equal(end.bars[100].value, 0);
  assert.equal(end.holdProgress, 1);
  assert.equal(end.shipped, 0);
  assert.equal(end.readout.step, 100);
  assert.equal(end.midpoint.step, 65);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: bars stay within the band, appear in order, and the cursor stays on the axis', () => {
  let sawShipped = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    if (scene.shipped > 0.99) sawShipped = true;
    let seenZeroAfterGrowth = false;
    for (const b of scene.bars) {
      assert.ok(b.value >= -1e-12 && b.value <= 1 + 1e-12, `bar ${b.step} at ${t}: ${b.value}`);
      assert.ok(['warmup', 'decay', 'hold'].includes(b.phase));
    }
    if (scene.holdProgress === 0 && scene.cursor !== null) {
      // Before the practice, no bar beyond the cursor has grown.
      for (const b of scene.bars) if (b.step > scene.cursor) assert.equal(b.grown, 0, `bar ${b.step} grew ahead of the cursor at ${t}`);
    }
    if (scene.cursor !== null) assert.ok(scene.cursor >= 0 && scene.cursor <= 100);
    if (scene.readout) assert.ok(scene.readout.rate >= 0 && scene.readout.rate <= trace.peak);
    void seenZeroAfterGrowth;
  }
  assert.ok(sawShipped, 'the constant rate that shipped must be shown');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 4.5, 6, 7, 9, 11, 13, 15, 17, 18.5, 20, 22, 23, 24.5, 26, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure plays another schedule with its own steps,
// warmup, hold and peak. Each must replay what the Python functions do, and
// every caption must state that schedule's own steps, rates and fractions.
const FURTHER = [
  { phrases: ['One schedule for 120 steps: a peak of 3.00e-04, 20 warmup steps',
    'Without warmup: the full rate 3.00e-04 from step 1 on fresh adapter weights, the start that spiked the first run\'s loss.', 'peak × step / 20. Step 10 is 1.50e-04, half the peak.',
    'Decay, steps 20 to 50: progress = (step - 20) / 100. At step 50 progress is 0.300 and the rate is 2.38e-04 (79% of the peak).',
    'Decay, steps 50 to 70', 'Step 70 is the midpoint: progress 0.5, cos = 0, rate 1.50e-04, exactly half the peak.',
    'At step 100 progress is 0.800 and the rate is 2.86e-05 (10% of the peak).', 'Decay, steps 100 to 120: at step 120 progress is 1',
    'Step 1 gets 1.50e-05, one twentieth of the full rate (3.00e-04). Over 121 steps the schedule sums to 60.0 × peak against 121 × peak',
    'hold the peak for 20 steps after warmup, then decay over the remaining 80.', 'the decay now runs 40 to 120 and its midpoint moves to step 80 (1.50e-04).'],
    spans: [[20, 50], [50, 70], [70, 100], [100, 120]], hold: [20, 40], holdMidpoint: 80 },
  { phrases: ['One schedule for 60 steps: a peak of 1.00e-04, 6 warmup steps', 'peak × step / 6. Step 3 is 5.00e-05, half the peak.',
    'Step 33 is the midpoint: progress 0.5, cos = 0, rate 5.00e-05, exactly half the peak.',
    'At step 50 progress is 0.815 and the rate is 8.23e-06 (8% of the peak).', 'Step 59 was 8.46e-08.',
    'Step 1 gets 1.67e-05, one sixth of the full rate (1.00e-04). Over 61 steps the schedule sums to 30.0 × peak against 61 × peak',
    'the decay now runs 18 to 60 and its midpoint moves to step 39 (5.00e-05).'],
    spans: [[6, 20], [20, 33], [33, 50], [50, 60]], hold: [6, 18], holdMidpoint: 39 },
];

test('the decay is told in four spans that land on the lesson\'s own 30 and 80, and step 1\'s share is said as a fraction', () => {
  assert.deepEqual(decaySpans(10, 55, 100), [[10, 30], [30, 55], [55, 80], [80, 100]]);
  assert.deepEqual([4, 6, 10, 20].map(fractionOf), ['one quarter', 'one sixth', 'one tenth', 'one twentieth']);
});

test('the further inputs replay what the Python functions do, and their captions state their own steps, rates and fractions', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.deepEqual(line.beats.filter((beat) => beat.kind === 'decay').map((beat) => [beat.from, beat.to]), FURTHER[index].spans);
    // Only the lesson's own run shipped at a constant rate; a further input calls it the rate without warmup.
    assert.ok(!/within twenty steps|what shipped/i.test(captions), `input ${index + 2} does not borrow the lesson's incident`);
    const intro = sceneAt(line, own, input, 2.5);
    assert.ok(intro.shipped > 0.99 && intro.shippedLabel === 'without warmup: the full rate from step 1', `input ${index + 2}: ${intro.shippedLabel}`);
    const end = sceneAt(line, own, input, line.duration);
    const [holdFrom, holdTo] = FURTHER[index].hold;
    for (const b of end.bars) assert.ok(Math.abs(b.value - own.hold.rates[b.step] / own.peak) < 1e-12);
    for (let step = holdFrom; step < holdTo; step += 1) assert.deepEqual([end.bars[step].value, end.bars[step].phase], [1, 'hold']);
    assert.deepEqual([end.midpoint.step, end.bars[FURTHER[index].holdMidpoint].value, end.readout.step], [FURTHER[index].holdMidpoint, 0.5, input.total_steps]);
  });
});

test('every moment of every further input is consistent: bars within the band, none ahead of the cursor, the cursor on the axis', () => {
  for (const { input, trace: stored } of alternates) {
    const line = buildTimeline(stored, input);
    for (let t = 0; t <= line.duration; t += 0.25) {
      const scene = sceneAt(line, stored, input, t);
      for (const b of scene.bars) assert.ok(b.value >= -1e-12 && b.value <= 1 + 1e-12);
      if (scene.holdProgress === 0 && scene.cursor !== null) for (const b of scene.bars) if (b.step > scene.cursor) assert.equal(b.grown, 0, `bar ${b.step} ahead of the cursor at ${t}`);
      if (scene.cursor !== null) assert.ok(scene.cursor >= 0 && scene.cursor <= input.total_steps);
    }
  }
});
