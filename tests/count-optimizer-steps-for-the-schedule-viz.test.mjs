// The lesson animation must replay the real count: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, groups, optimizerSteps, shippedSteps, optimizerStepsDropping, learningRate, percent, W, H } from '../scenarios/count-optimizer-steps-for-the-schedule/visuals/stepCountModel.js';
import { DROP, CLOSE_IN, COLOR, linesOf, xAt, yAt, PLOT_X, PLOT_END, PLOT_TOP, PLOT_BASE } from '../scenarios/count-optimizer-steps-for-the-schedule/visuals/stepCountModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/run.json');
const expected = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

// A training loop walked one micro-batch at a time: the steps the optimizer takes.
function walk(examples, batchSize, accumulate, epochs, drop = false) {
  let steps = 0;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    let pending = 0;
    for (let start = 0; start < examples; start += batchSize) {
      if (drop && examples - start < batchSize) break;
      pending += 1;
      if (pending === accumulate) { steps += 1; pending = 0; }
    }
    if (pending && !drop) steps += 1;
  }
  return steps;
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([0, 1, 7, 8, 9, 16, 17].map((items) => groups(items, 8)), [0, 1, 1, 1, 2, 2, 3]);
  assert.deepEqual([optimizerSteps(9973, 8, 4, 3), shippedSteps(9973, 8, 3), optimizerStepsDropping(9973, 8, 4, 3), optimizerStepsDropping(30, 8, 4, 2), optimizerSteps(30, 8, 4, 2)], [936, 3739, 933, 0, 2]);
  assert.deepEqual([1, 2, 4, 8, 16].map((accumulate) => optimizerSteps(9973, 8, accumulate, 3)), [3741, 1872, 936, 468, 234]);
  // Both counts equal a walked loop on a grid of small runs.
  for (let examples = 1; examples <= 70; examples += 3) {
    for (const batchSize of [1, 2, 5, 8]) {
      for (const accumulate of [1, 3, 4]) {
        for (const epochs of [1, 3]) {
          assert.equal(optimizerSteps(examples, batchSize, accumulate, epochs), walk(examples, batchSize, accumulate, epochs), `${examples} ${batchSize} ${accumulate} ${epochs}`);
          assert.equal(optimizerStepsDropping(examples, batchSize, accumulate, epochs), walk(examples, batchSize, accumulate, epochs, true));
        }
      }
    }
  }
  assert.throws(() => groups(10, 0), /cannot put 10 items into groups of 0/);
  assert.throws(() => optimizerSteps(0, 8, 4, 3), /a run needs at least 1 example and 1 epoch/);
  assert.deepEqual([learningRate(0, 936, 94), learningRate(46, 936, 94), learningRate(93, 936, 94), learningRate(94, 936, 94)], [1 / 94, 0.5, 1, 1]);
  assert.ok(Math.abs(learningRate(94 + 421, 936, 94) - 0.5) < 1e-12, 'half way down in steps is half way down in rate');
  assert.throws(() => learningRate(936, 936, 94), /the schedule has 936 steps, and step 936 is not one of them/);
  assert.throws(() => learningRate(-1, 936, 94), /step -1 is not one of them/);
  assert.deepEqual([percent('0.9330'), percent('0.3996', 0), percent('0.0000'), percent('0.7872')], ['93.3%', '40%', '0.0%', '78.7%']);
  assert.equal(data.examples, 9973, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'batches', 'steps', 'shipped', 'cut', 'counted', 'mean', 'practice']);
});

test('captions state the measured results, in the same numbers as the Python output', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A run: 9,973 examples, micro-batches of 8, gradients accumulated over 4 micro-batches, 3 epochs',
    '9,973 examples fill 1,246 micro-batches of 8, and 5 examples are left for one more: 1,247 in an epoch',
    '1,247 make 311 full groups, and 3 are left for one more step: 312 in an epoch, and 936 in 3 epochs',
    'What shipped divided examples times epochs by the batch size: 3,739. That counts micro-batches, not steps. Its schedule warms up for 374 steps',
    'But the run has 936 steps, and training ends here, with the schedule a quarter done. Warmup took 40% of the run, and the last step runs at 93.3% of the peak',
    'warmup for 94 steps, and the learning rate comes down to zero at the last step',
    'the model trained at 78.7% of the peak rate on average. The schedule was designed for 50.1%',
    'It takes 933 steps here, and on 30 examples it takes none']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['9,973', '1,247', '312', '936', '3,739', 'warmup takes 374 steps, 40% of the run; the last step runs at 93.3% of the peak', 'warmup takes  94 steps, 10% of the run; the last step runs at 0.0% of the peak']) assert.ok(output.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the count is stated before any schedule is drawn, and the schedule that shipped before the end of the run is marked', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (let index = 1; index < 3; index += 1) {
      assert.ok(at.asked[index - 1] >= at.asked[index], `the three lines are asked in order at ${t}`);
      assert.ok(at.found[index - 1] >= at.found[index], `and answered in order at ${t}`);
    }
    if (at.found[0] > 0) assert.equal(at.asked[2], 1);
    if (at.shipped.drawn > 0) assert.equal(at.found[2], 1, `the count comes before the first curve at ${t}`);
    if (at.cut > 0) assert.equal(at.shipped.drawn, 1, `the whole schedule is drawn before the run is cut off at ${t}`);
    if (at.shipped.end > 0) assert.equal(at.cut, 1);
    if (at.counted.drawn > 0) assert.equal(at.shipped.line, 1, `what shipped is summed up before the right schedule appears at ${t}`);
    if (at.counted.end > 0) assert.equal(at.counted.drawn, 1);
    if (at.mean > 0) assert.equal(at.counted.line, 1);
  }
  const shipped = beatOf('shipped');
  const half = scene(shipped.start + 2.0).shipped.drawn;
  assert.ok(half > 0.3 && half < 0.7, 'the curve is drawn from left to right over the beat');
});

test('the final scene holds the count, both schedules, the end of the run, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.asked, end.found], [[1, 1, 1], [1, 1, 1]]);
  assert.deepEqual([end.shipped, end.cut, end.counted, end.mean, end.practice], [{ drawn: 1, end: 1, line: 1 }, 1, { drawn: 1, end: 1, line: 1 }, 1, 1]);
  assert.deepEqual(end.trace.count, { batches: 1247, lastBatch: 5, inEpoch: 312, lastGroup: 3, steps: 936 });
  assert.deepEqual([end.trace.shipped.steps, end.trace.shipped.warmup, end.trace.shipped.last, end.trace.shipped.mean], [3739, 374, '0.9330', '0.7872']);
  assert.deepEqual([end.trace.counted.steps, end.trace.counted.warmup, end.trace.counted.last, end.trace.counted.mean], [936, 94, '0.0000', '0.5011']);
  assert.deepEqual(end.trace.practice, { dropping: 933, tiny: 0 });
});

test('the two curves are the schedules of the trace, sampled', () => {
  for (const [name, schedule] of [['shipped', trace.shipped], ['counted', trace.counted]]) {
    for (const [step, rate] of Object.entries(schedule.samples)) {
      assert.equal(learningRate(Number(step), schedule.steps, schedule.warmup).toFixed(4), rate, `${name} at step ${step}`);
    }
  }
  const shipped = Array.from({ length: 936 }, (_, step) => learningRate(step, 3739, 374));
  const counted = Array.from({ length: 936 }, (_, step) => learningRate(step, 936, 94));
  assert.ok(shipped.slice(374).every((rate) => rate >= 0.9329), 'after its warmup the schedule that shipped never comes down in the steps that ran');
  assert.ok(counted.slice(94).every((rate, index, all) => !index || rate <= all[index - 1]), 'the schedule built from the count only falls after its warmup');
  assert.ok(counted.at(-1) < 0.0001 && counted.at(-1) > 0);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const values = [...at.asked, ...at.found, at.shipped.drawn, at.shipped.end, at.shipped.line, at.cut, at.counted.drawn, at.counted.end, at.counted.line, at.mean, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo', 'arc', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, scene(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// Every 0.02 s of a step, and its very last moment.
const framesIn = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const lines = linesOf(trace);
const lineIn = (frames, name, below = false) => comesIn(frames, (item) => item.text === lines[name].text, lines[name].y, `the line "${lines[name].text}"`, below);
// The box of a part of a line of text, and of a point of a curve.
const partBox = (name, part) => {
  const line = lines[name];
  const left = line.align === 'right' ? line.x - line.text.length * 6 : line.x;
  assert.ok(line.text.includes(part), `"${part}" is in the line ${name}`);
  return [left + line.text.indexOf(part) * 6 - 4, line.y - 11, part.length * 6 + 8, 15];
};
const pointBox = (step, rate) => [xAt(trace, step) - 6, yAt(rate) - 6, 12, 12];
// The pen of a curve while it is drawn: it rides the curve to the right and is gone when the curve is whole.
const penRides = (frames, color, total, warmup) => {
  const pens = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === color && within(item.box[2] - item.box[0], 7))).filter(Boolean);
  const xs = pens.map((item) => (item.box[0] + item.box[2]) / 2);
  rising(xs, 'the pen');
  assert.ok(distinct(xs) >= 20, 'the pen moves along the curve');
  for (const item of pens) {
    const step = Math.round(((item.box[0] + item.box[2]) / 2 - PLOT_X) / (PLOT_END - PLOT_X) * trace.shipped.steps);
    assert.ok(within((item.box[1] + item.box[3]) / 2, yAt(learningRate(step, total, warmup)), 1e-6), `the pen rides the curve at step ${step}`);
  }
  assert.ok(!frames.at(-1)[1].paths.some((item) => item.kind === 'fill' && within(item.box[2] - item.box[0], 7)), 'no pen once the curve is whole');
  return xs;
};

test('the three questions of the count drop in one after another, then the axes grow out of the corner and their labels drop in', () => {
  const frames = framesIn(beatOf('intro'));
  const asked = ['asked0', 'asked1', 'asked2'].map((name) => lineIn(frames, name));
  rising(asked, 'one question after another');
  assert.equal(distinct(asked), 3);
  const axes = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], PLOT_X + 0.5) && within(item.box[3], PLOT_BASE + 0.5))]).filter(([, item]) => item);
  rising(axes.map(([, item]) => item.box[2]), 'the axis of steps');
  rising(axes.map(([, item]) => -item.box[1]), 'the axis of the rate');
  assert.ok(distinct(axes.map(([, item]) => item.box[2])) >= 5 && within(axes.at(-1)[1].box[2], PLOT_END) && within(axes.at(-1)[1].box[1], PLOT_TOP - 14), 'the axes grow to their full length');
  assert.ok(axes[0][0] > asked[2], 'the axes come after the questions');
  for (const [text, x, y] of [['peak', PLOT_X - 8, PLOT_TOP + 4], ['half', PLOT_X - 8, yAt(0.5) + 4], ['0', PLOT_X - 8, PLOT_BASE + 4], ['optimizer step 0', PLOT_X, PLOT_BASE + 18]]) {
    comesIn(frames, (item) => item.text === text && within(item.x, x), y, `the label ${text}`);
  }
});

test('each division drops in, a ring marks the short micro-batch or group that still counts, and a green ring what the line comes to', () => {
  const batches = framesIn(beatOf('batches'));
  lineIn(batches, 'found0a');
  lineIn(batches, 'found0b');
  const short = ringCloses(batches, COLOR.ink, partBox('found0a', `one of ${trace.count.lastBatch}`), 'the short micro-batch');
  const total = ringCloses(batches, COLOR.green, partBox('found0b', '1,247'), 'the micro-batches in an epoch');
  assert.ok(short < total, 'the short micro-batch, then the total');
  const steps = framesIn(beatOf('steps'));
  rising(['found1a', 'found1b', 'found2'].map((name) => lineIn(steps, name)), 'the groups, then the run');
  const group = ringCloses(steps, COLOR.ink, partBox('found1a', `one of ${trace.count.lastGroup}`), 'the short group');
  const run = ringCloses(steps, COLOR.green, partBox('found2', `${trace.count.steps} optimizer steps`), 'the steps in the run');
  assert.ok(group < run, 'the short group, then the steps in the run');
});

test('a pen leads the schedule that shipped as it is drawn, a ring closes on its peak as the warmup ends, and then on the step its scale ends at', () => {
  const frames = framesIn(beatOf('shipped'));
  const xs = penRides(frames, COLOR.amber, trace.shipped.steps, trace.shipped.warmup);
  assert.ok(xs.at(-1) > xAt(trace, 0.95 * trace.shipped.steps), 'the pen crosses the whole scale');
  const peak = ringCloses(frames, COLOR.amber, pointBox(trace.shipped.warmup, 1), 'the peak of the schedule that shipped');
  const scale = ringCloses(frames, COLOR.amber, partBox('scale', 'step 3,739'), 'the end of its scale');
  assert.ok(peak < scale, 'the peak, then the end of the scale');
  lineIn(frames, 'scale');
});

test('the cut draws the end of the run down the chart and shades the steps that ran from the left; its labels drop in, the amber dot grows on the last step, and the line of what shipped rises in under rings on its numbers', () => {
  const frames = framesIn(beatOf('cut'));
  const x = Math.round(xAt(trace, trace.count.steps)) + 0.5;
  const ends = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && within(item.box[0], x) && within(item.box[2], x))).filter(Boolean).map((item) => item.box[3]);
  rising(ends, 'the end of the run');
  assert.ok(distinct(ends) >= 5 && within(ends[0], PLOT_TOP - 14, 3) && within(ends.at(-1), PLOT_BASE + 6), 'the end of the run is drawn down the chart');
  const shade = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.cell && within(item.x, PLOT_X) && within(item.y, PLOT_TOP - 14))).filter(Boolean).map((item) => item.w);
  rising(shade, 'the shading');
  assert.ok(distinct(shade) >= 5 && within(shade.at(-1), xAt(trace, trace.count.steps) - PLOT_X), 'the shading grows across the steps that ran');
  comesIn(frames, (item) => item.text === `the run ends at step ${trace.count.steps}`, PLOT_TOP - 6, 'the end of the run');
  comesIn(frames, (item) => item.text === 'this part of the schedule never ran', yAt(0.55), 'the part that never ran');
  const last = Number(trace.shipped.last);
  const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && within((item.box[0] + item.box[2]) / 2, xAt(trace, trace.count.steps - 1)) && within((item.box[1] + item.box[3]) / 2, yAt(last)))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
  rising(radii, 'the amber dot');
  assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 4), 'the amber dot grows on the last step');
  comesIn(frames, (item) => item.text === `${percent(trace.shipped.last)} of the peak at the last step`, yAt(last) + 18, 'the rate at the last step');
  lineIn(frames, 'shippedLine', true);
  const share = ringCloses(frames, COLOR.amber, partBox('shippedLine', `(${percent(trace.shipped.warmupShare, 0)})`), 'the share of the run spent warming up');
  const rate = ringCloses(frames, COLOR.amber, partBox('shippedLine', `${percent(trace.shipped.last)} of the peak`), 'the rate at the last step');
  assert.ok(share < rate, 'the warmup, then the last rate');
});

test('a pen leads the schedule built from the count, a ring closes on its peak, its dot grows at zero on the last step, and the line of the count rises in', () => {
  const frames = framesIn(beatOf('counted'));
  const xs = penRides(frames, COLOR.green, trace.counted.steps, trace.counted.warmup);
  assert.ok(xs.at(-1) > xAt(trace, 0.95 * trace.count.steps) && xs.at(-1) <= xAt(trace, trace.count.steps - 1), 'the pen crosses the steps that ran');
  ringCloses(frames, COLOR.green, pointBox(trace.counted.warmup, 1), 'the peak of the schedule built from the count');
  const last = Number(trace.counted.last);
  const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && within((item.box[0] + item.box[2]) / 2, xAt(trace, trace.count.steps - 1)) && within((item.box[1] + item.box[3]) / 2, yAt(last)) && !within(item.box[2] - item.box[0], 7))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
  rising(radii, 'the green dot');
  assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 4), 'the green dot grows on the last step');
  comesIn(frames, (item) => item.text === `${percent(trace.counted.last)} of the peak at the last step`, yAt(last) - 6, 'the rate at the last step');
  lineIn(frames, 'countedLine', true);
});

test('two mean lines grow across the steps that ran at the mean rate of each schedule, while rings mark the two means in the line that states them', () => {
  const frames = framesIn(beatOf('mean'));
  lineIn(frames, 'meanLine', true);
  const grown = [[COLOR.amber, trace.shipped.mean], [COLOR.green, trace.counted.mean]].map(([color, mean]) => {
    const y = yAt(Number(mean));
    const seen = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && within(item.box[1], y) && within(item.box[3], y))]).filter(([, item]) => item);
    const rights = seen.map(([, item]) => item.box[2]);
    rising(rights, `the mean line at ${mean}`);
    assert.ok(distinct(rights) >= 5 && within(seen[0][1].box[0], PLOT_X) && within(rights.at(-1), xAt(trace, trace.count.steps - 1)), `the mean line at ${mean} grows across the steps that ran`);
    return seen[0][0];
  });
  assert.ok(grown[0] < grown[1], 'the mean as shipped, then the mean as designed');
  const shipped = ringCloses(frames, COLOR.amber, partBox('meanLine', `${percent(trace.shipped.mean)} of the peak as shipped`), 'the mean as shipped');
  const designed = ringCloses(frames, COLOR.green, partBox('meanLine', `${percent(trace.counted.mean)} as the schedule was designed`), 'the mean as designed');
  assert.ok(shipped < designed, 'the rings follow the lines');
});

test('the practice line rises in, and rings mark its two answers', () => {
  const frames = framesIn(beatOf('practice'));
  lineIn(frames, 'practiceLine', true);
  const loop = ringCloses(frames, COLOR.amber, partBox('practiceLine', `${trace.practice.dropping} steps`), 'the steps of the loop that drops');
  const tiny = ringCloses(frames, COLOR.amber, partBox('practiceLine', 'none at all'), 'the steps on 30 examples');
  assert.ok(loop < tiny, 'one answer, then the other');
});

test('every step ends on its own picture: no ring, no pen, no mean line, every line of text in place', () => {
  const rests = [36, 462, ...Object.values(lines).map((line) => line.y), PLOT_TOP + 4, yAt(0.5) + 4, PLOT_BASE + 4, PLOT_BASE + 18, yAt(0.55), PLOT_TOP - 6, yAt(Number(trace.shipped.last)) + 18, yAt(Number(trace.counted.last)) - 6];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const item of drawn.paths.filter((path) => path.kind === 'fill')) assert.ok(within(item.box[2] - item.box[0], 8), `only the dots of the last step, at their size, at the end of ${beat.kind}`);
    for (const item of drawn.paths.filter((path) => path.kind === 'stroke')) {
      const upright = within(item.box[0], item.box[2]);
      const fromTheAxis = within(item.box[0], PLOT_X) || within(item.box[0], PLOT_X + 0.5);
      assert.ok(upright || (fromTheAxis && item.box[3] - item.box[1] > 1), `no ring and no mean line at the end of ${beat.kind}`);
    }
    for (const item of drawn.rects.filter((rect) => within(rect.x, PLOT_X) && within(rect.y, PLOT_TOP - 14))) assert.ok(within(item.w, xAt(trace, trace.count.steps) - PLOT_X), `the shading whole at the end of ${beat.kind}`);
  }
});
