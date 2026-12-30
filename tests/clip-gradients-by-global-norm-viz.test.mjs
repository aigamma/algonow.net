// The lesson animation must replay the real clipping: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, globalNorm, clipByGlobalNorm, applyUpdate, W, H } from '../scenarios/clip-gradients-by-global-norm/visuals/gradClipModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/clip-gradients-by-global-norm/python/fixtures/gradients.json');
const expected = read('../scenarios/clip-gradients-by-global-norm/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(globalNorm([[3, 4]]), 5);
  assert.throws(() => clipByGlobalNorm(data.grads, 0), /must be positive/);
  assert.throws(() => applyUpdate(data.params, [[3, 4], [12], [1]], 0.1), /parameter group 2 has 2 values but 1 gradients/);
  const small = clipByGlobalNorm(data.small_grads, data.max_norm);
  assert.equal(small.scale, 1);
  assert.deepEqual(small.clipped, data.small_grads);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => !['intro', 'practice-intro', 'practice'].includes(b.kind))) assert.ok(beat.duration >= 2.5 && beat.duration <= 3.2, `${beat.kind}: about three seconds per decision`);
  assert.deepEqual(kinds, ['intro', 'squares', 'scale', 'clip', 'step', 'ordinary', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the per-group result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['moved the parameters 1.3038', 'ordinary step of 0.1304', '9 + 16 + 0 + 144 + 1 = 170', 'square root is 13.0384', '5.0 / 13.0384 = 0.3835',
    '3.0 becomes 1.1504', '12.0 becomes 4.6018', 'norm is now 5.0000', '1.3038 without clipping, 0.5000 with clipping', 'global norm 1.3038 is under the max',
    'scaled by 0.4167 to [0.0000, 5.0000]', 'Together the norm is 7.1414', 'the step is 0.7141']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.beat, 'practice');
  assert.deepEqual(end.practice.groups.map((g) => +g.shown.toFixed(4)), [5, 5, 1]);
  assert.equal(end.practice.combined, expected.per_group.global_norm_after);
  assert.deepEqual(end.rows.map((row) => +row.shown.toFixed(4)), [3, 4, 0, 5, 1]);
  assert.equal(end.finished, true);
});

test('the shrink walks the real trace: at the end of the clip beat every bar shows its clipped value', () => {
  const clip = beatOf('clip');
  const scene = sceneAt(timeline, trace, data, clip.start + clip.duration - 0.01);
  assert.deepEqual(scene.rows.map((row) => +row.shown.toFixed(6)), expected.batches[0].clipped.flat());
  assert.ok(Math.abs(scene.normBar.length - expected.batches[0].norm * expected.batches[0].scale) < 1e-6);
  const step = beatOf('step');
  const stepScene = sceneAt(timeline, trace, data, step.start + step.duration - 0.01);
  assert.deepEqual([+stepScene.arrows.without.toFixed(6), +stepScene.arrows.with.toFixed(6)], [expected.batches[0].step_without, expected.batches[0].step_with]);
  const ordinary = beatOf('ordinary');
  const ordinaryScene = sceneAt(timeline, trace, data, ordinary.start + ordinary.duration - 0.01);
  assert.equal(ordinaryScene.batchName, 'ordinary');
  assert.deepEqual(ordinaryScene.rows.map((row) => row.shown), data.small_grads.flat());
  assert.equal(ordinaryScene.readout.scale, 1);
});

test('every sampled moment is consistent: bars stay between the clipped and original values, the norm bar never exceeds the norm, captions present', () => {
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.rows.length, 5);
    for (const row of scene.rows) {
      const low = Math.min(row.value, row.clipped, 0), high = Math.max(row.value, row.clipped);
      assert.ok(row.shown >= low - 1e-9 && row.shown <= high + 1e-9, `row ${row.group}.${row.index} at ${t}: ${row.shown}`);
    }
    assert.ok(scene.normBar.length >= -1e-9 && scene.normBar.length <= scene.normBar.full + 1e-9, `norm bar at ${t}`);
    if (scene.practice) for (const g of scene.practice.groups) assert.ok(g.shown <= g.norm + 1e-9 && g.shown >= Math.min(g.norm, data.max_norm) - 1e-5, `group bar at ${t}: ${g.shown}`);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 5, 6.5, 9, 10.5, 12.5, 14, 16, 18, 20, 21.5, 23, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure clips another run's bad batch. Each must replay
// what the Python functions do, its captions must state its own values, norms,
// scales and steps, every bar must end on its clipped value, the with-clipping
// step must end on the dashed max-step line, and at every rest no label may be
// crossed by a dashed max line or hidden under the readout panel.
import { motionRecorder } from './helpers/lesson-motion.mjs';
const alternateTraces = read('../scenarios/clip-gradients-by-global-norm/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/clip-gradients-by-global-norm/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const sceneOf = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run, kind) => { const beat = beatIn(run, kind); return beat.start + beat.duration - 0.01; };
// The recorder, with rounded rectangles recorded as rectangles.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneOf(run, seconds));
  return out;
};
const X0 = 150, PX = 34, STEP_PX = 200, READOUT = [636, 70, 290], LEGEND_X = 648, AMBER = '#f0b94b', BLUE = '#5da2ff';
const boxOf = (item) => {
  const px = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * px * 0.61;
  const left = item.align === 'right' ? item.x - width : item.x;
  return { left, right: left + width, top: item.y - px * 0.8, bottom: item.y + 2 };
};
const f4 = (x) => x.toFixed(4);
const FURTHER = [
  ['3 parameter groups and 5 gradient values from the bad batch: [3], [7, 8], [1, 2]. Max norm 6.5, learning rate 0.1.',
    'This batch moved the parameters 1.1269, ten times an ordinary step of 0.1127, and the loss went to NaN.',
    'square every value and add them up, 9 + 49 + 64 + 1 + 4 = 127; the square root is 11.2694.',
    'The max norm 6.5 is less than 11.2694, so the scale is 6.5 / 11.2694 = 0.5768.',
    'Every value times 0.5768: 3.0 becomes 1.7303, 7.0 becomes 4.0375, 8.0 becomes 4.6143, 1.0 becomes 0.5768, 2.0 becomes 1.1536. The norm is now 6.5000 and the direction is unchanged.',
    'Parameter step: 1.1269 without clipping, 0.6500 with clipping, along the same direction.',
    'An ordinary batch: global norm 1.1269 is under the max, so the scale is 1.0 and the gradients pass through unchanged; the step is 0.1127.',
    'The bad batch becomes a step of 0.6500 and an ordinary batch is untouched.',
    'Per group: group 1 at norm 3.0000 stays, group 2 is scaled by 0.6115 to [4.2803, 4.8917], group 3 stays. Together the norm is 7.5000, over the max of 6.5: each group is bounded, the whole is not; the step is 0.7500.'],
  ['3 parameter groups and 5 gradient values from the bad batch: [1, 4], [8], [2, 5]. Max norm 7.0, learning rate 0.2.',
    'This batch moved the parameters 2.0976, ten times an ordinary step of 0.2098, and the loss went to NaN.',
    'square every value and add them up, 1 + 16 + 64 + 4 + 25 = 110; the square root is 10.4881.',
    'The max norm 7.0 is less than 10.4881, so the scale is 7.0 / 10.4881 = 0.6674.',
    'Every value times 0.6674: 1.0 becomes 0.6674, 4.0 becomes 2.6697, 8.0 becomes 5.3394, 2.0 becomes 1.3348, 5.0 becomes 3.3371. The norm is now 7.0000 and the direction is unchanged.',
    'Parameter step: 2.0976 without clipping, 1.4000 with clipping, along the same direction.',
    'An ordinary batch: global norm 1.0488 is under the max, so the scale is 1.0 and the gradients pass through unchanged; the step is 0.2098.',
    'The bad batch becomes a step of 1.4000 and an ordinary batch is untouched.',
    'Per group: group 1 at norm 4.1231 stays, group 2 is scaled by 0.8750 to [7.0000], group 3 stays. Together the norm is 9.7468, over the max of 7.0: each group is bounded, the whole is not; the step is 1.9494.'],
];

test('the further inputs replay what the Python solution does, and their captions and title state their own values, norms, scales and steps', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/\[3, 4\], \[0, 12\]|13\.0384|0\.3835|12\.0 becomes|Max norm 5\.0|0\.5000/.test(captions), `input ${index + 2} borrows nothing from the lesson's batch`);
    const title = drawnFor(alt, 1).texts.find((item) => item.y === 36);
    assert.equal(title.text, `clip gradients by their global norm: max norm ${alt.data.max_norm.toFixed(1)}, learning rate ${alt.data.learning_rate}`);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
  });
});

test('each further input: every bar ends on its clipped value, the with-clipping step ends on the dashed max-step line, the ordinary batch passes unchanged, and the practice ends on the per-group result', () => {
  for (const alt of alternates) {
    const [bad, ordinary] = alt.stored.batches;
    const clipped = sceneOf(alt, endOf(alt, 'clip'));
    assert.deepEqual(clipped.rows.map((row) => +row.shown.toFixed(6)), bad.clipped.flat());
    assert.ok(Math.abs(clipped.normBar.length - bad.norm * bad.scale) < 1e-6);
    const stepAt = endOf(alt, 'step');
    const stepped = sceneOf(alt, stepAt);
    assert.deepEqual([+stepped.arrows.without.toFixed(6), +stepped.arrows.with.toFixed(6)], [bad.step_without, bad.step_with]);
    const drawn = drawnFor(alt, stepAt);
    const maxStep = X0 + alt.data.max_norm * alt.data.learning_rate * STEP_PX;
    const line = drawn.paths.find((path) => path.kind === 'stroke' && path.color === AMBER && path.box[0] === path.box[2] && path.box[1] > 300);
    assert.ok(Math.abs(line.box[0] - maxStep) < 1e-9, `the dashed max-step line at ${line.box[0]}, lr x max norm at ${maxStep}`);
    const withBar = drawn.paths.find((path) => path.kind === 'fill' && path.color === BLUE && path.box[1] > 300);
    assert.ok(Math.abs(withBar.box[2] - maxStep) < 1e-3, `the with-clipping step ends at ${withBar.box[2]}, on the line`);
    const plain = sceneOf(alt, endOf(alt, 'ordinary'));
    assert.equal(plain.batchName, 'ordinary');
    assert.deepEqual(plain.rows.map((row) => row.shown), alt.data.small_grads.flat());
    assert.deepEqual([plain.readout.scale, plain.normBar.length], [1, ordinary.norm]);
    const end = sceneOf(alt, alt.timeline.duration);
    assert.deepEqual(end.rows.map((row) => +row.shown.toFixed(6)), alt.stored.per_group.clipped.flat());
    assert.deepEqual(end.practice.groups.map((group) => f4(group.shown)), alt.stored.per_group.clipped.map((group) => f4(Math.hypot(...group))));
    assert.equal(end.practice.combined, alt.stored.per_group.global_norm_after);
    assert.ok(Math.max(...alt.data.grads.flat()) <= 12 && Math.max(...alt.stored.per_group.norms) <= 12 && bad.norm <= 14, 'every bar fits its track');
  }
});

test('each further input: at every rest no label is crossed by a dashed max line, none hides under the readout panel or runs into the legend, and every text stays on the canvas', () => {
  alternates.forEach((alt, number) => {
    for (const beat of alt.timeline.beats) {
      const drawn = drawnFor(alt, beat.start + beat.duration - 0.01);
      const lines = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === AMBER && path.alpha > 0 && path.box[0] === path.box[2]);
      for (const item of drawn.texts.filter((text) => text.alpha > 0)) {
        const box = boxOf(item);
        for (const line of lines) {
          const crosses = line.box[0] > box.left - 2 && line.box[0] < box.right + 2 && line.box[1] < box.bottom && line.box[3] > box.top;
          assert.ok(!crosses, `input ${number + 2} at the end of ${beat.kind}: the dashed line at x ${line.box[0].toFixed(1)} crosses "${item.text}"`);
        }
      }
    }
    for (let t = 0; t <= alt.timeline.duration; t += 0.1) {
      for (const item of drawnFor(alt, t).texts) {
        const box = boxOf(item);
        assert.ok(box.left >= 4 && box.right <= W - 4, `input ${number + 2} at ${t.toFixed(1)}: "${item.text}" stays on the canvas`);
        if (box.left < READOUT[0] && box.bottom > READOUT[1] && box.top < READOUT[2]) assert.ok(box.right <= READOUT[0] - 2, `input ${number + 2} at ${t.toFixed(1)}: "${item.text}" ends at ${box.right.toFixed(1)}, before the readout panel`);
        if (box.left < LEGEND_X && item.y > 300) assert.ok(box.right <= LEGEND_X - 2 || box.top > 390, `input ${number + 2} at ${t.toFixed(1)}: "${item.text}" ends before the legend`);
      }
    }
  });
});
