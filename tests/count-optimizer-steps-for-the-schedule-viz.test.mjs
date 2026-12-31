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
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further runs (alternate-inputs.json): 4,013 examples in micro-batches of
// 16, a step for every 3, over 5 epochs, and 15,495 examples in micro-batches of 6, a step for every 8, over 4
// epochs. Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests
// below hold each to what the lesson's own run is held to, against what is found here apart from the model: the
// count, from a training loop walked one micro-batch at a time (walk, above), and each schedule, from its rate as
// solution.py's learning_rate states it, written out again here.
import { createHash } from 'node:crypto';
import { LEFT, EXAMPLES_MAX, BATCH_MAX, ACCUMULATE_MAX, EPOCHS_MAX } from '../scenarios/count-optimizer-steps-for-the-schedule/visuals/stepCountModel.js';

const alternateInputs = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, lines: linesOf(built), at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's run");
const FURTHER_LABELS = ['4,013 examples, a step for every 3 micro-batches', '15,495 examples, a step for every 8 micro-batches'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
// What drawScene leaves on the recorder at a moment, measuring text as the QA recorder does.
const drawnFor = (replay, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, replay.at(seconds));
  return out;
};
// Every 0.02 s of a step of a replay, and its very last moment.
const framesOf = (replay, kind) => {
  const beat = beatIn(replay, kind);
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(replay, t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnFor(replay, beat.start + beat.duration - 1e-6)]);
  return out;
};
const lineOf = (replay, frames, name, below = false) => comesIn(frames, (item) => item.text === replay.lines[name].text, replay.lines[name].y, `${replay.label}: the line "${replay.lines[name].text}"`, below);
// The box of a part of a line of text, and of a point of a curve, as a ring of the replay closes on it.
const partOf = (replay, name, part) => {
  const line = replay.lines[name];
  const left = line.align === 'right' ? line.x - line.text.length * 6 : line.x;
  assert.ok(line.text.includes(part), `${replay.label}: "${part}" is in the line ${name}`);
  return [left + line.text.indexOf(part) * 6 - 4, line.y - 11, part.length * 6 + 8, 15];
};
const pointOf = (replay, step, rate) => [xAt(replay.trace, step) - 6, yAt(rate) - 6, 12, 12];
// A ring closes in on its box, as ringCloses checks, and then fades: its alpha falls from 1 through at least three
// values until it is nearly gone, never coming back, and it is gone before its step ends.
const ringOn = (frames, color, box, what) => {
  const at = ringCloses(frames, color, box, what);
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const alphas = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.alpha);
  rising(alphas.map((alpha) => -alpha), `the ring on ${what} fading`);
  assert.ok(within(alphas[0], 1, 1e-9) && distinct(alphas.filter((alpha) => alpha < 1)) >= 3 && Math.min(...alphas) < 0.3, `the ring on ${what} fades out once it has closed`);
  assert.ok(!own(frames.at(-1)[1]), `the ring on ${what} is gone before its step ends`);
  return at;
};
// The rate of a schedule at a step, as solution.py's learning_rate states it: a straight climb, then half a cosine.
const rateOf = (step, total, warmup) => (step < warmup ? (step + 1) / warmup : 0.5 * (1 + Math.cos(Math.PI * (step - warmup) / (total - warmup))));
// The pen of a curve while it is drawn: it rides the curve to the right, at the rate written out here, and is gone
// when the curve is whole. Gives the steps it is seen at.
const penOf = (replay, frames, color, total, warmup) => {
  const pens = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === color && within(item.box[2] - item.box[0], 7))).filter(Boolean);
  const xs = pens.map((item) => (item.box[0] + item.box[2]) / 2);
  rising(xs, `${replay.label}: the pen`);
  assert.ok(distinct(xs) >= 20, `${replay.label}: the pen moves along the curve`);
  const steps = pens.map((item) => {
    const step = Math.round(((item.box[0] + item.box[2]) / 2 - PLOT_X) / (PLOT_END - PLOT_X) * replay.trace.shipped.steps);
    assert.ok(within((item.box[1] + item.box[3]) / 2, yAt(rateOf(step, total, warmup)), 1e-6), `${replay.label}: the pen rides the curve at step ${step}`);
    return step;
  });
  assert.ok(!frames.at(-1)[1].paths.some((item) => item.kind === 'fill' && within(item.box[2] - item.box[0], 7)), `${replay.label}: no pen once the curve is whole`);
  return { xs, steps, frames: frames.filter(([, drawn]) => drawn.paths.some((item) => item.kind === 'fill' && item.color === color && within(item.box[2] - item.box[0], 7))).map(([t]) => t) };
};
const grouped = (count) => count.toLocaleString('en-US');
const pct = (value, digits = 1) => `${(100 * value).toFixed(digits)}%`;
const PART = { 3: 'a third', 4: 'a quarter', 5: 'a fifth', 6: 'a sixth', 7: 'a seventh', 8: 'an eighth' };
const BG = '#0d1119';                 // the background of the canvas

// What a run comes to, found apart from the model: the count from a training loop walked one micro-batch at a time,
// and each schedule from the rate written out here, with the numbers the trace prints to four decimals.
const studyOf = (input) => {
  const { examples, batchSize, accumulate, epochs } = input;
  let batches = 0;
  let lastBatch = 0;
  for (let start = 0; start < examples; start += batchSize) { batches += 1; lastBatch = Math.min(batchSize, examples - start); }
  const inEpoch = walk(examples, batchSize, accumulate, 1);
  const steps = walk(examples, batchSize, accumulate, epochs);
  const printed = (value) => Number(value.toFixed(4));
  const schedule = (total) => {
    const warmup = Math.round(0.1 * total);
    const rates = Array.from({ length: steps }, (_, step) => rateOf(step, total, warmup));
    return { total, warmup, rates, share: printed(warmup / steps), last: printed(rates.at(-1)), mean: printed(rates.reduce((sum, rate) => sum + rate, 0) / steps) };
  };
  const shipped = schedule(Math.floor(examples * epochs / batchSize));
  return { batches, lastBatch, inEpoch, lastGroup: batches - (inEpoch - 1) * accumulate, steps, shipped, counted: schedule(steps),
    part: Math.round(shipped.total / steps), dropping: walk(examples, batchSize, accumulate, epochs, true), tiny: walk(30, batchSize, accumulate, 2, true) };
};

// The eight captions, written here from the run alone.
const captionsFor = (input) => {
  const s = studyOf(input);
  const { examples, batchSize, accumulate, epochs } = input;
  return [
    `A run: ${grouped(examples)} examples, micro-batches of ${batchSize}, gradients accumulated over ${accumulate} micro-batches, ${epochs} epochs. The schedule has to be told how many steps the optimizer will take.`,
    `First the micro-batches. ${grouped(examples)} examples fill ${grouped(s.batches - 1)} micro-batches of ${batchSize}, and ${s.lastBatch} examples are left for one more: ${grouped(s.batches)} in an epoch.`,
    `The optimizer steps once for every ${accumulate} micro-batches. ${grouped(s.batches)} make ${grouped(s.inEpoch - 1)} full groups, and ${s.lastGroup} are left for one more step: ${grouped(s.inEpoch)} in an epoch, and ${grouped(s.steps)} in ${epochs} epochs.`,
    `What shipped divided examples times epochs by the batch size: ${grouped(s.shipped.total)}. That counts micro-batches, not steps. Its schedule warms up for ${grouped(s.shipped.warmup)} steps and then falls slowly to zero at step ${grouped(s.shipped.total)}.`,
    `But the run has ${grouped(s.steps)} steps, and training ends here, with the schedule ${PART[s.part]} done. Warmup took ${pct(s.shipped.share, 0)} of the run, and the last step runs at ${pct(s.shipped.last)} of the peak.`,
    `With the right count the schedule fits the run: warmup for ${grouped(s.counted.warmup)} steps, and the learning rate comes down to zero at the last step.`,
    `Over the whole run the model trained at ${pct(s.shipped.mean)} of the peak rate on average. The schedule was designed for ${pct(s.counted.mean)}.`,
    `Practice variation: count for a loop that drops what is left over. It takes ${grouped(s.dropping)} steps here, and on 30 examples it takes ${s.tiny === 0 ? 'none' : s.tiny}.`,
  ];
};

// Where the end of a run stands on the scale of the schedule that shipped, and where a rate stands on the chart.
const placesOf = (s) => ({ x: (step) => PLOT_X + step / s.shipped.total * (PLOT_END - PLOT_X), y: (rate) => PLOT_BASE - rate * (PLOT_BASE - PLOT_TOP) });

// Every text of the finished picture, written here from the run alone: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const { x, y } = placesOf(s);
  const { examples, batchSize, accumulate, epochs } = input;
  return [
    ['a schedule has to end where the run ends: at its last optimizer step', LEFT, 36, COLOR.ink],
    [`${grouped(examples)} examples in micro-batches of ${batchSize}:`, LEFT, 64, COLOR.ink],
    [`${grouped(s.batches - 1)} full, and one of ${s.lastBatch}`, 290, 64, COLOR.dim],
    [`= ${grouped(s.batches)} micro-batches in an epoch`, 500, 64, COLOR.ink],
    [`${grouped(s.batches)} micro-batches, ${accumulate} for a step:`, LEFT, 82, COLOR.ink],
    [`${grouped(s.inEpoch - 1)} full groups, and one of ${s.lastGroup}`, 290, 82, COLOR.dim],
    [`= ${grouped(s.inEpoch)} optimizer steps in an epoch`, 500, 82, COLOR.ink],
    [`${grouped(s.inEpoch)} steps in an epoch, ${epochs} epochs:`, LEFT, 100, COLOR.ink],
    [`= ${grouped(s.steps)} optimizer steps in the run`, 500, 100, COLOR.green],
    ['peak', PLOT_X - 8, PLOT_TOP + 4, COLOR.dim], ['half', PLOT_X - 8, y(0.5) + 4, COLOR.dim], ['0', PLOT_X - 8, PLOT_BASE + 4, COLOR.dim],
    ['optimizer step 0', PLOT_X, PLOT_BASE + 18, COLOR.dim], [`step ${grouped(s.shipped.total)}`, PLOT_END, PLOT_BASE + 18, COLOR.amber],
    ['this part of the schedule never ran', 470, y(0.55), COLOR.dim],
    [`the run ends at step ${grouped(s.steps)}`, Math.round(x(s.steps)) + 0.5 + 8, PLOT_TOP - 6, COLOR.ink],
    [`${pct(s.shipped.last)} of the peak at the last step`, x(s.steps) + 10, y(s.shipped.last) + 18, COLOR.amber],
    [`${pct(s.counted.last)} of the peak at the last step`, x(s.steps) + 10, y(s.counted.last) - 6, COLOR.green],
    [`as shipped, for ${grouped(s.shipped.total)} steps: warmup is ${grouped(s.shipped.warmup)} of the ${grouped(s.steps)} steps that ran (${pct(s.shipped.share, 0)}), and the last step runs at ${pct(s.shipped.last)} of the peak`, LEFT, 372, COLOR.amber],
    [`with the count, for ${grouped(s.steps)} steps: warmup is ${grouped(s.counted.warmup)} steps (${pct(s.counted.share, 0)}), and the last step runs at ${pct(s.counted.last)} of the peak`, LEFT, 390, COLOR.green],
    [`mean learning rate over the run: ${pct(s.shipped.mean)} of the peak as shipped, ${pct(s.counted.mean)} as the schedule was designed`, LEFT, 408, COLOR.ink],
    [`practice: a loop that drops what is left over takes ${grouped(s.dropping)} steps, and ${s.tiny === 0 ? 'none at all' : s.tiny} on 30 examples`, LEFT, 432, COLOR.amber],
    ['the schedule that shipped', LEFT + 30, 462, COLOR.dim], ['the schedule built from the count', 280, 462, COLOR.dim], ['the optimizer steps that ran', 570, 462, COLOR.dim],
  ];
};

// The filled and outlined boxes of the finished picture: the background, the shading of the steps that ran, and the
// key.
const finishedShapesFor = (input) => {
  const s = studyOf(input);
  const { x } = placesOf(s);
  return {
    rects: [[0, 0, W, H, BG], [PLOT_X, PLOT_TOP - 14, x(s.steps) - PLOT_X, PLOT_BASE - PLOT_TOP + 14, COLOR.cell],
      [LEFT, 455, 21, 3, COLOR.amber], [250, 455, 21, 3, COLOR.green], [540, 450, 21, 13, COLOR.cell]],
    strokes: [[540.5, 450.5, 20, 12, COLOR.line]],
  };
};

// Every path of the finished picture, point by point, from the run alone: the axes, the schedule that shipped (faint
// over all its steps, bright over the steps that ran), the end of the run, the dot of its last rate, the schedule
// built from the count, and its dot. A curve is drawn through every third step, and its last.
const finishedPathsFor = (input) => {
  const s = studyOf(input);
  const { x, y } = placesOf(s);
  const curve = (total, warmup, upTo) => {
    const points = [];
    for (let step = 0; step < upTo; step += 3) points.push([x(step), y(rateOf(step, total, warmup))]);
    points.push([x(upTo - 1), y(rateOf(upTo - 1, total, warmup))]);
    return points;
  };
  const end = Math.round(x(s.steps)) + 0.5;
  return [
    { kind: 'stroke', color: COLOR.line, alpha: 1, width: 1, points: [[PLOT_X + 0.5, PLOT_TOP - 14], [PLOT_X + 0.5, PLOT_BASE + 0.5], [PLOT_END, PLOT_BASE + 0.5]] },
    { kind: 'stroke', color: COLOR.amber, alpha: 0.35, width: 2, points: curve(s.shipped.total, s.shipped.warmup, s.shipped.total) },
    { kind: 'stroke', color: COLOR.amber, alpha: 1, width: 2, points: curve(s.shipped.total, s.shipped.warmup, s.steps) },
    { kind: 'stroke', color: COLOR.ink, alpha: 1, width: 1, points: [[end, PLOT_TOP - 14], [end, PLOT_BASE + 6]] },
    { kind: 'fill', color: COLOR.amber, alpha: 1, points: [[x(s.steps - 1), y(s.shipped.last), 4]] },
    { kind: 'stroke', color: COLOR.green, alpha: 1, width: 2, points: curve(s.steps, s.counted.warmup, s.steps) },
    { kind: 'fill', color: COLOR.green, alpha: 1, points: [[x(s.steps - 1), y(s.counted.last), 4]] },
  ];
};
// Every path drawScene strokes or fills at a moment, with its points: each moveTo and lineTo, and each arc's centre
// and radius.
const pathsAt = (replay, seconds) => {
  const state = { globalAlpha: 1, lineWidth: 1 };
  const paths = [];
  let points = [];
  const methods = {
    beginPath: () => { points = []; },
    moveTo: (x, y) => points.push([x, y]),
    lineTo: (x, y) => points.push([x, y]),
    arc: (x, y, r) => points.push([x, y, r]),
    rect: (x, y, w, h) => points.push([x, y, w, h]),
    stroke: () => paths.push({ kind: 'stroke', color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth, points }),
    fill: () => paths.push({ kind: 'fill', color: state.fillStyle, alpha: state.globalAlpha, points }),
    measureText,
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (Object.hasOwn(methods, key) ? methods[key] : (Object.hasOwn(state, key) ? state[key] : () => undefined))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  drawScene(ctx, replay.at(seconds));
  return paths;
};
const samePaths = (drawn, wanted, what) => {
  assert.deepEqual(drawn.map((path) => [path.kind, path.color, path.points.length]), wanted.map((path) => [path.kind, path.color, path.points.length]), `${what}: the paths, their colors and how many points each has`);
  drawn.forEach((path, index) => {
    const want = wanted[index];
    assert.ok(within(path.alpha, want.alpha) && (path.kind === 'fill' || path.width === want.width), `${what}: path ${index + 1} is drawn as solid and as wide as it should be`);
    path.points.forEach((point, at) => assert.ok(point.length === want.points[at].length && point.every((value, which) => within(value, want.points[at][which])),
      `${what}: point ${at + 1} of path ${index + 1} is ${JSON.stringify(want.points[at])}, not ${JSON.stringify(point)}`));
  });
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 1e-6) && within(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const byPlace = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0);
const sameShapes = (drawn, wanted, what) => {
  for (const kind of ['rects', 'strokes']) {
    const got = drawn[kind].map((item) => [item.x, item.y, item.w, item.h, item.color]).sort(byPlace);
    const want = [...wanted[kind]].sort(byPlace);
    assert.equal(got.length, want.length, `${what}: ${want.length} ${kind}`);
    got.forEach((item, index) => assert.ok(item.slice(0, 4).every((value, at) => within(value, want[index][at], 1e-6)) && item[4] === want[index][4],
      `${what}: ${kind} ${JSON.stringify(item)} is ${JSON.stringify(want[index])}`));
  }
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const still = drawnFor(replay, beat.start + beat.duration - 1e-6).texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals, a style read
// back as the style last set: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (Object.hasOwn(state, key) ? state[key]
        : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "A run: 9,973 examples, micro-batches of 8, gradients accumulated over 4 micro-batches, 3 epochs. The schedule has to be told how many steps the optimizer will take.",
  "First the micro-batches. 9,973 examples fill 1,246 micro-batches of 8, and 5 examples are left for one more: 1,247 in an epoch.",
  "The optimizer steps once for every 4 micro-batches. 1,247 make 311 full groups, and 3 are left for one more step: 312 in an epoch, and 936 in 3 epochs.",
  "What shipped divided examples times epochs by the batch size: 3,739. That counts micro-batches, not steps. Its schedule warms up for 374 steps and then falls slowly to zero at step 3,739.",
  "But the run has 936 steps, and training ends here, with the schedule a quarter done. Warmup took 40% of the run, and the last step runs at 93.3% of the peak.",
  "With the right count the schedule fits the run: warmup for 94 steps, and the learning rate comes down to zero at the last step.",
  "Over the whole run the model trained at 78.7% of the peak rate on average. The schedule was designed for 50.1%.",
  "Practice variation: count for a loop that drops what is left over. It takes 933 steps here, and on 30 examples it takes none.",
];
const PUBLISHED_TEXTS = [
  ["a schedule has to end where the run ends: at its last optimizer step",28,36,"#e9edf6"],
  ["9,973 examples in micro-batches of 8:",28,64,"#e9edf6"],
  ["1,246 full, and one of 5",290,64,"#9aa5bd"],
  ["= 1,247 micro-batches in an epoch",500,64,"#e9edf6"],
  ["1,247 micro-batches, 4 for a step:",28,82,"#e9edf6"],
  ["311 full groups, and one of 3",290,82,"#9aa5bd"],
  ["= 312 optimizer steps in an epoch",500,82,"#e9edf6"],
  ["312 steps in an epoch, 3 epochs:",28,100,"#e9edf6"],
  ["= 936 optimizer steps in the run",500,100,"#62d98a"],
  ["peak",62,154,"#9aa5bd"],
  ["half",62,244,"#9aa5bd"],
  ["0",62,334,"#9aa5bd"],
  ["optimizer step 0",70,348,"#9aa5bd"],
  ["step 3,739",860,348,"#f0b94b"],
  ["this part of the schedule never ran",470,231,"#9aa5bd"],
  ["the run ends at step 936",276.5,144,"#e9edf6"],
  ["93.3% of the peak at the last step",277.76,180.06,"#f0b94b"],
  ["0.0% of the peak at the last step",277.76,324,"#62d98a"],
  ["as shipped, for 3,739 steps: warmup is 374 of the 936 steps that ran (40%), and the last step runs at 93.3% of the peak",28,372,"#f0b94b"],
  ["with the count, for 936 steps: warmup is 94 steps (10%), and the last step runs at 0.0% of the peak",28,390,"#62d98a"],
  ["mean learning rate over the run: 78.7% of the peak as shipped, 50.1% as the schedule was designed",28,408,"#e9edf6"],
  ["practice: a loop that drops what is left over takes 933 steps, and none at all on 30 examples",28,432,"#f0b94b"],
  ["the schedule that shipped",58,462,"#9aa5bd"],
  ["the schedule built from the count",280,462,"#9aa5bd"],
  ["the optimizer steps that ran",570,462,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '80c6c1e10768c8d3331475904cf0c40511011111d903ce5e5c511eb09926a4c0';
const FURTHER_CAPTIONS = [
  [
    "A run: 4,013 examples, micro-batches of 16, gradients accumulated over 3 micro-batches, 5 epochs. The schedule has to be told how many steps the optimizer will take.",
    "First the micro-batches. 4,013 examples fill 250 micro-batches of 16, and 13 examples are left for one more: 251 in an epoch.",
    "The optimizer steps once for every 3 micro-batches. 251 make 83 full groups, and 2 are left for one more step: 84 in an epoch, and 420 in 5 epochs.",
    "What shipped divided examples times epochs by the batch size: 1,254. That counts micro-batches, not steps. Its schedule warms up for 125 steps and then falls slowly to zero at step 1,254.",
    "But the run has 420 steps, and training ends here, with the schedule a third done. Warmup took 30% of the run, and the last step runs at 84.2% of the peak.",
    "With the right count the schedule fits the run: warmup for 42 steps, and the learning rate comes down to zero at the last step.",
    "Over the whole run the model trained at 81.4% of the peak rate on average. The schedule was designed for 50.2%.",
    "Practice variation: count for a loop that drops what is left over. It takes 415 steps here, and on 30 examples it takes none.",
  ],
  [
    "A run: 15,495 examples, micro-batches of 6, gradients accumulated over 8 micro-batches, 4 epochs. The schedule has to be told how many steps the optimizer will take.",
    "First the micro-batches. 15,495 examples fill 2,582 micro-batches of 6, and 3 examples are left for one more: 2,583 in an epoch.",
    "The optimizer steps once for every 8 micro-batches. 2,583 make 322 full groups, and 7 are left for one more step: 323 in an epoch, and 1,292 in 4 epochs.",
    "What shipped divided examples times epochs by the batch size: 10,330. That counts micro-batches, not steps. Its schedule warms up for 1,033 steps and then falls slowly to zero at step 10,330.",
    "But the run has 1,292 steps, and training ends here, with the schedule an eighth done. Warmup took 80% of the run, and the last step runs at 99.8% of the peak.",
    "With the right count the schedule fits the run: warmup for 129 steps, and the learning rate comes down to zero at the last step.",
    "Over the whole run the model trained at 60.1% of the peak rate on average. The schedule was designed for 50.1%.",
    "Practice variation: count for a loop that drops what is left over. It takes 1,288 steps here, and on 30 examples it takes none.",
  ],
];
const REFUSALS = {
  "no input":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "null in place of the run":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "a list in place of the run":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "the run without its samples":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "the run with another key in place of its samples":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "the run with a key more":
    "the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples",
  "100,000 examples":
    "the run has 100000 examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px",
  "no examples":
    "the run has 0 examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px",
  "9,973.5 examples":
    "the run has 9973.5 examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px",
  "the examples written as text":
    "the run has \"9973\" examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px",
  "micro-batches of 1,000":
    "a micro-batch holds 1000 examples: a whole number from 1 to 999, which the captions write without a comma",
  "micro-batches of 0":
    "a micro-batch holds 0 examples: a whole number from 1 to 999, which the captions write without a comma",
  "micro-batches of 8.5":
    "a micro-batch holds 8.5 examples: a whole number from 1 to 999, which the captions write without a comma",
  "a step for every 9 micro-batches":
    "gradients are accumulated over 9 micro-batches: a whole number from 1 to 8, as the words for the part of the schedule that ran end at an eighth",
  "a step for every 0 micro-batches":
    "gradients are accumulated over 0 micro-batches: a whole number from 1 to 8, as the words for the part of the schedule that ran end at an eighth",
  "1 epoch":
    "the number of epochs is 1: a whole number from 2, as the captions count them in the plural, to 9, so that the schedule that shipped has at most 299,997 steps to draw",
  "10 epochs":
    "the number of epochs is 10: a whole number from 2, as the captions count them in the plural, to 9, so that the schedule that shipped has at most 299,997 steps to draw",
  "2.5 epochs":
    "the number of epochs is 2.5: a whole number from 2, as the captions count them in the plural, to 9, so that the schedule that shipped has at most 299,997 steps to draw",
  "a warmup share of 0.2":
    "the warmup share is 0.2: the figure draws the lesson's schedules, which warm up for a tenth of their steps, 0.1",
  "the warmup share written as text":
    "the warmup share is \"0.1\": the figure draws the lesson's schedules, which warm up for a tenth of their steps, 0.1",
  "no samples":
    "the samples are []: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "samples out of order":
    "the samples are [94,93]: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "a sample twice":
    "the samples are [93,93]: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "a sample before step 0":
    "the samples are [-1,93]: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "a sample one past the last step":
    "the samples are [0,936]: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "a sample at half a step":
    "the samples are [0,93.5]: steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "the samples written as text":
    "the samples are \"0, 93\": steps of the run's 936, whole numbers from 0, one or more, in increasing order",
  "1 example left over":
    "9,001 examples in micro-batches of 8 leave 1 example over: the caption says two or more are left for one more micro-batch",
  "no example left over":
    "9,000 examples in micro-batches of 8 leave 0 examples over: the caption says two or more are left for one more micro-batch",
  "1 full micro-batch":
    "10 examples make 1 full micro-batch of 8: the caption counts the full micro-batches in the plural, two or more",
  "2 full micro-batches and one of 2, refused for its groups":
    "3 micro-batches make 0 full groups of 4: the caption counts the full groups in the plural, two or more",
  "no full micro-batch":
    "5 examples make 0 full micro-batches of 8: the caption counts the full micro-batches in the plural, two or more",
  "1 micro-batch left over":
    "1,129 micro-batches in groups of 4 leave 1 over: the caption says two or more are left for one more step",
  "no micro-batch left over":
    "1,128 micro-batches in groups of 4 leave 0 over: the caption says two or more are left for one more step",
  "1 full group":
    "5 micro-batches make 1 full group of 3: the caption counts the full groups in the plural, two or more",
  "2 full groups, the fewest the count lets through":
    "the run takes 27 steps of the 65 that shipped, 41.54%: the caption names the part of the schedule that ran as a third, a quarter, a fifth, a sixth, a seventh or an eighth, to within half a point",
  "80 steps of the 466 that shipped, just past half a point from a sixth":
    "the run takes 80 steps of the 466 that shipped, 17.17%: the caption names the part of the schedule that ran as a third, a quarter, a fifth, a sixth, a seventh or an eighth, to within half a point",
  "82 steps, whose last step prints at 0.1% of the peak":
    "the schedule built from the count ends at 0.1% of the peak at the last step: the caption says the learning rate comes down to zero there",
  "micro-batches of 10 and 3 for a step, so that 30 examples fill a group":
    "a loop that drops what is left over takes 2 steps on the practice's 30 examples, in 2 epochs of micro-batches of 10 and 3 for a step: the caption names no epochs, and is true of every number of them only when the loop takes none",
  "a tenth of 105 steps, 10.5, halfway after an even digit":
    "a tenth of the 105 steps of the schedule built from the count is 10.5 exactly, halfway between two whole numbers: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a tenth of the 365 steps that shipped, 36.5":
    "a tenth of the 365 steps of the schedule that shipped is 36.5 exactly, halfway between two whole numbers: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a schedule that warms up for 32 steps, sampled at step 0":
    "the rate of the schedule built from the count at step 0 is 0.03125 exactly, halfway between two numbers of 4 decimals: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a warmup that takes an exact share of the run, halfway at four decimals":
    "the share of the run that the schedule that shipped warms up is 0.78125 exactly, halfway between two numbers of 4 decimals: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a warmup share that prints halfway as a whole percent":
    "in percent, the share of the run that the schedule that shipped warms up is 78.5 exactly, halfway between two whole numbers: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a last rate that prints halfway in percent":
    "in percent, the rate of the schedule that shipped at the last step is 93.25 exactly, halfway between two numbers of 1 decimal: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "a mean rate that prints halfway in percent":
    "in percent, the mean rate of the schedule that shipped is 79.25 exactly, halfway between two numbers of 1 decimal: JavaScript rounds it up and Python to the even digit, so the two would print it apart",
  "160 steps, whose mean rate as designed is 1/2 + 1/160, 0.50625, halfway as a sum":
    "the mean rate of the schedule built from the count is 0.5062500000000001, so near halfway between two numbers of 4 decimals that a sum taken in another order, as Python takes it, could print it the other way",
  "800 steps, whose mean rate as designed is 1/2 + 1/800, 0.50125, halfway as a sum":
    "the mean rate of the schedule built from the count is 0.5012499999999996, so near halfway between two numbers of 4 decimals that a sum taken in another order, as Python takes it, could print it the other way",
};

test('the further inputs replay what the Python solution traces, and their counts are those a walked training loop takes', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    const s = studyOf(replay.data);
    const { count, shipped, counted, practice } = replay.trace;
    assert.deepEqual(count, { batches: s.batches, lastBatch: s.lastBatch, inEpoch: s.inEpoch, lastGroup: s.lastGroup, steps: s.steps }, `${replay.label}: the count`);
    for (const [name, schedule, found] of [['shipped', shipped, s.shipped], ['counted', counted, s.counted]]) {
      assert.deepEqual([schedule.steps, schedule.warmup, Number(schedule.warmupShare), Number(schedule.last), Number(schedule.mean)], [found.total, found.warmup, found.share, found.last, found.mean], `${replay.label}: the schedule ${name}`);
      for (const [step, rate] of Object.entries(schedule.samples)) assert.equal(rate, found.rates[Number(step)].toFixed(4), `${replay.label}: the schedule ${name} at step ${step}`);
    }
    assert.deepEqual(practice, { dropping: s.dropping, tiny: s.tiny }, `${replay.label}: the practice`);
    assert.deepEqual(replay.data.samples, [...new Set([0, counted.warmup - 1, counted.warmup, shipped.warmup - 1, shipped.warmup, Math.round(0.7 * count.steps), count.steps - 1])].sort((a, b) => a - b),
      `${replay.label}: the samples are the first step, each end of each warmup, a step seven tenths of the way through, and the last step`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = drawnFor(lessonReplay, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another run than the lesson's, and its captions' claims hold: the part named, the zero at the last step, and no step on 30 examples", () => {
  const replays = [lessonReplay, ...further()];
  const features = (replay) => {
    const { run, count, shipped } = replay.trace;
    return [run.examples, run.batchSize, run.accumulate, run.epochs, count.lastBatch, count.lastGroup, Math.round(shipped.steps / count.steps), shipped.warmupShare, shipped.last, shipped.mean];
  };
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  // The part of its schedule that each run reaches, and with it how much of the run warmup takes and how far the
  // rate has come down at the last step: a quarter, 40% and 93.3% in the lesson's own run; a third, 30% and 84.2%;
  // an eighth, 80% and 99.8%.
  assert.deepEqual(seen.map((one) => one.slice(6, 9)), [[4, '0.3996', '0.9330'], [3, '0.2976', '0.8418'], [8, '0.7995', '0.9981']]);
  for (const replay of replays) {
    const s = studyOf(replay.data);
    assert.ok(Math.abs(s.steps / s.shipped.total - 1 / s.part) <= 0.005, `${replay.label}: ${s.steps} of ${s.shipped.total} steps is ${PART[s.part]}, to within half a point`);
    assert.equal(pct(s.counted.last), '0.0%', `${replay.label}: the schedule built from the count comes down to zero at the last step`);
    assert.equal(s.tiny, 0, `${replay.label}: on 30 examples the loop that drops takes no step`);
    assert.ok(s.counted.rates.slice(s.counted.warmup).every((rate, index, all) => !index || rate <= all[index - 1]), `${replay.label}: after its warmup the schedule built from the count only falls`);
    assert.ok(s.shipped.rates.slice(s.shipped.warmup).every((rate) => rate >= s.shipped.rates.at(-1)), `${replay.label}: after its warmup the schedule that shipped never comes down below its last rate`);
  }
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its run gives`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its run gives");
});

test('each further input: the count is stated before any schedule is drawn, the schedule that shipped before the end of the run is marked, and every sampled moment is consistent and only adds', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      const what = `${replay.label} at ${t.toFixed(2)} s`;
      assert.ok(at.caption.length > 20, what);
      for (let index = 1; index < 3; index += 1) {
        assert.ok(at.asked[index - 1] >= at.asked[index], `${what}: the three lines are asked in order`);
        assert.ok(at.found[index - 1] >= at.found[index], `${what}: and answered in order`);
      }
      if (at.found[0] > 0) assert.equal(at.asked[2], 1, what);
      if (at.shipped.drawn > 0) assert.equal(at.found[2], 1, `${what}: the count comes before the first curve`);
      if (at.cut > 0) assert.equal(at.shipped.drawn, 1, `${what}: the whole schedule is drawn before the run is cut off`);
      if (at.shipped.end > 0) assert.equal(at.cut, 1, what);
      if (at.counted.drawn > 0) assert.equal(at.shipped.line, 1, `${what}: what shipped is summed up before the right schedule appears`);
      if (at.counted.end > 0) assert.equal(at.counted.drawn, 1, what);
      if (at.mean > 0) assert.equal(at.counted.line, 1, what);
      const values = [...at.asked, ...at.found, at.shipped.drawn, at.shipped.end, at.shipped.line, at.cut, at.counted.drawn, at.counted.end, at.counted.line, at.mean, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, what);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${what}: nothing is taken back`));
      before = values;
    }
    const half = replay.at(beatIn(replay, 'shipped').start + 2.0).shipped.drawn;
    assert.ok(half > 0.3 && half < 0.7, `${replay.label}: the curve is drawn from left to right over the step`);
  }
});

test('each further input: the three questions of the count drop in one after another, then the axes grow out of the corner and their labels drop in', () => {
  for (const replay of further()) {
    const frames = framesOf(replay, 'intro');
    const asked = ['asked0', 'asked1', 'asked2'].map((name) => lineOf(replay, frames, name));
    rising(asked, `${replay.label}: one question after another`);
    assert.equal(distinct(asked), 3);
    const axes = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], PLOT_X + 0.5) && within(item.box[3], PLOT_BASE + 0.5))]).filter(([, item]) => item);
    rising(axes.map(([, item]) => item.box[2]), `${replay.label}: the axis of steps`);
    rising(axes.map(([, item]) => -item.box[1]), `${replay.label}: the axis of the rate`);
    assert.ok(distinct(axes.map(([, item]) => item.box[2])) >= 5 && within(axes.at(-1)[1].box[2], PLOT_END) && within(axes.at(-1)[1].box[1], PLOT_TOP - 14), `${replay.label}: the axes grow to their full length`);
    assert.ok(axes[0][0] > asked[2], `${replay.label}: the axes come after the questions`);
    for (const [text, x, y] of [['peak', PLOT_X - 8, PLOT_TOP + 4], ['half', PLOT_X - 8, yAt(0.5) + 4], ['0', PLOT_X - 8, PLOT_BASE + 4], ['optimizer step 0', PLOT_X, PLOT_BASE + 18]]) {
      comesIn(frames, (item) => item.text === text && within(item.x, x), y, `${replay.label}: the label ${text}`);
    }
  }
});

test('each further input: each division drops in, a ring marks the short micro-batch or group that still counts, and a green ring what the line comes to', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const batches = framesOf(replay, 'batches');
    lineOf(replay, batches, 'found0a');
    lineOf(replay, batches, 'found0b');
    const short = ringOn(batches, COLOR.ink, partOf(replay, 'found0a', `one of ${s.lastBatch}`), `${replay.label}: the short micro-batch`);
    const total = ringOn(batches, COLOR.green, partOf(replay, 'found0b', grouped(s.batches)), `${replay.label}: the micro-batches in an epoch`);
    assert.ok(short < total, `${replay.label}: the short micro-batch, then the total`);
    const steps = framesOf(replay, 'steps');
    rising(['found1a', 'found1b', 'found2'].map((name) => lineOf(replay, steps, name)), `${replay.label}: the groups, then the run`);
    const group = ringOn(steps, COLOR.ink, partOf(replay, 'found1a', `one of ${s.lastGroup}`), `${replay.label}: the short group`);
    const run = ringOn(steps, COLOR.green, partOf(replay, 'found2', `${grouped(s.steps)} optimizer steps`), `${replay.label}: the steps in the run`);
    assert.ok(group < run, `${replay.label}: the short group, then the steps in the run`);
  }
});

test('each further input: a pen leads the schedule that shipped as it is drawn, a ring closes on its peak once the pen has passed it, and then on the step its scale ends at', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const frames = framesOf(replay, 'shipped');
    const pen = penOf(replay, frames, COLOR.amber, s.shipped.total, s.shipped.warmup);
    assert.ok(pen.xs.at(-1) > PLOT_X + 0.95 * (PLOT_END - PLOT_X), `${replay.label}: the pen crosses the whole scale`);
    const peak = ringOn(frames, COLOR.amber, pointOf(replay, s.shipped.warmup, 1), `${replay.label}: the peak of the schedule that shipped`);
    const passed = pen.steps[pen.frames.findIndex((t) => t >= peak)];
    assert.ok(passed >= s.shipped.warmup, `${replay.label}: the pen is at step ${passed}, past the peak at step ${s.shipped.warmup}, when the ring sets out`);
    const scale = ringOn(frames, COLOR.amber, partOf(replay, 'scale', `step ${grouped(s.shipped.total)}`), `${replay.label}: the end of its scale`);
    assert.ok(peak < scale, `${replay.label}: the peak, then the end of the scale`);
    lineOf(replay, frames, 'scale');
  }
});

test('each further input: the cut draws the end of the run down the chart and shades the steps that ran from the left; its labels drop in, the amber dot grows on the last step, and the line of what shipped rises in under rings on its numbers', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const { x: xOf, y: yOf } = placesOf(s);
    const frames = framesOf(replay, 'cut');
    const x = Math.round(xOf(s.steps)) + 0.5;
    const ends = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && within(item.box[0], x) && within(item.box[2], x))).filter(Boolean).map((item) => item.box[3]);
    rising(ends, `${replay.label}: the end of the run`);
    assert.ok(distinct(ends) >= 5 && within(ends[0], PLOT_TOP - 14, 3) && within(ends.at(-1), PLOT_BASE + 6), `${replay.label}: the end of the run is drawn down the chart`);
    const shade = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.cell && within(item.x, PLOT_X) && within(item.y, PLOT_TOP - 14))).filter(Boolean).map((item) => item.w);
    rising(shade, `${replay.label}: the shading`);
    assert.ok(distinct(shade) >= 5 && within(shade.at(-1), xOf(s.steps) - PLOT_X), `${replay.label}: the shading grows across the steps that ran`);
    comesIn(frames, (item) => item.text === `the run ends at step ${grouped(s.steps)}`, PLOT_TOP - 6, `${replay.label}: the end of the run`);
    comesIn(frames, (item) => item.text === 'this part of the schedule never ran', yOf(0.55), `${replay.label}: the part that never ran`);
    const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && within((item.box[0] + item.box[2]) / 2, xOf(s.steps - 1)) && within((item.box[1] + item.box[3]) / 2, yOf(s.shipped.last)))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
    rising(radii, `${replay.label}: the amber dot`);
    assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 4), `${replay.label}: the amber dot grows on the last step`);
    comesIn(frames, (item) => item.text === `${pct(s.shipped.last)} of the peak at the last step`, yOf(s.shipped.last) + 18, `${replay.label}: the rate at the last step`);
    lineOf(replay, frames, 'shippedLine', true);
    const share = ringOn(frames, COLOR.amber, partOf(replay, 'shippedLine', `(${pct(s.shipped.share, 0)})`), `${replay.label}: the share of the run spent warming up`);
    const rate = ringOn(frames, COLOR.amber, partOf(replay, 'shippedLine', `${pct(s.shipped.last)} of the peak`), `${replay.label}: the rate at the last step`);
    assert.ok(share < rate, `${replay.label}: the warmup, then the last rate`);
  }
});

test('each further input: a pen leads the schedule built from the count, a ring closes on its peak once the pen has passed it, its dot grows at zero on the last step, and the line of the count rises in', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const { x: xOf, y: yOf } = placesOf(s);
    const frames = framesOf(replay, 'counted');
    const pen = penOf(replay, frames, COLOR.green, s.steps, s.counted.warmup);
    assert.ok(pen.xs.at(-1) > PLOT_X + 0.95 * (xOf(s.steps) - PLOT_X) && pen.xs.at(-1) <= xOf(s.steps - 1) + 1e-9, `${replay.label}: the pen crosses the steps that ran`);
    const peak = ringOn(frames, COLOR.green, pointOf(replay, s.counted.warmup, 1), `${replay.label}: the peak of the schedule built from the count`);
    const passed = pen.steps[pen.frames.findIndex((t) => t >= peak)];
    assert.ok(passed >= s.counted.warmup, `${replay.label}: the pen is at step ${passed}, past the peak at step ${s.counted.warmup}, when the ring sets out`);
    const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && within((item.box[0] + item.box[2]) / 2, xOf(s.steps - 1)) && within((item.box[1] + item.box[3]) / 2, yOf(s.counted.last)) && !within(item.box[2] - item.box[0], 7))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
    rising(radii, `${replay.label}: the green dot`);
    assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 4), `${replay.label}: the green dot grows on the last step`);
    comesIn(frames, (item) => item.text === `${pct(s.counted.last)} of the peak at the last step`, yOf(s.counted.last) - 6, `${replay.label}: the rate at the last step`);
    lineOf(replay, frames, 'countedLine', true);
  }
});

test('each further input: two mean lines grow across the steps that ran at the mean rate of each schedule, while rings mark the two means in the line that states them', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const { x: xOf, y: yOf } = placesOf(s);
    const frames = framesOf(replay, 'mean');
    lineOf(replay, frames, 'meanLine', true);
    const grown = [[COLOR.amber, s.shipped.mean], [COLOR.green, s.counted.mean]].map(([color, mean]) => {
      const y = yOf(mean);
      const seen = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && within(item.box[1], y) && within(item.box[3], y))]).filter(([, item]) => item);
      const rights = seen.map(([, item]) => item.box[2]);
      rising(rights, `${replay.label}: the mean line at ${mean}`);
      assert.ok(distinct(rights) >= 5 && within(seen[0][1].box[0], PLOT_X) && within(rights.at(-1), xOf(s.steps - 1)), `${replay.label}: the mean line at ${mean} grows across the steps that ran`);
      return seen[0][0];
    });
    assert.ok(grown[0] < grown[1], `${replay.label}: the mean as shipped, then the mean as designed`);
    const shipped = ringOn(frames, COLOR.amber, partOf(replay, 'meanLine', `${pct(s.shipped.mean)} of the peak as shipped`), `${replay.label}: the mean as shipped`);
    const designed = ringOn(frames, COLOR.green, partOf(replay, 'meanLine', `${pct(s.counted.mean)} as the schedule was designed`), `${replay.label}: the mean as designed`);
    assert.ok(shipped < designed, `${replay.label}: the rings follow the lines`);
  }
});

test('each further input: the practice line rises in, and rings mark its two answers', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const frames = framesOf(replay, 'practice');
    lineOf(replay, frames, 'practiceLine', true);
    const loop = ringOn(frames, COLOR.amber, partOf(replay, 'practiceLine', `${grouped(s.dropping)} steps`), `${replay.label}: the steps of the loop that drops`);
    const tiny = ringOn(frames, COLOR.amber, partOf(replay, 'practiceLine', 'none at all'), `${replay.label}: the steps on 30 examples`);
    assert.ok(loop < tiny, `${replay.label}: one answer, then the other`);
  }
});

test('each further input: every step ends on its own picture, with no ring, no pen, no mean line, and every line of text in place', () => {
  for (const replay of further()) {
    const s = studyOf(replay.data);
    const { x: xOf, y: yOf } = placesOf(s);
    const rests = [36, 462, ...Object.values(replay.lines).map((line) => line.y), PLOT_TOP + 4, yOf(0.5) + 4, PLOT_BASE + 4, PLOT_BASE + 18, yOf(0.55), PLOT_TOP - 6, yOf(s.shipped.last) + 18, yOf(s.counted.last) - 6];
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
      for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y)), `${replay.label}: "${item.text}" in place at the end of ${beat.kind}`);
      for (const item of drawn.paths.filter((path) => path.kind === 'fill')) assert.ok(within(item.box[2] - item.box[0], 8), `${replay.label}: only the dots of the last step, at their size, at the end of ${beat.kind}`);
      for (const item of drawn.paths.filter((path) => path.kind === 'stroke')) {
        const upright = within(item.box[0], item.box[2]);
        const fromTheAxis = within(item.box[0], PLOT_X) || within(item.box[0], PLOT_X + 0.5);
        assert.ok(upright || (fromTheAxis && item.box[3] - item.box[1] > 1), `${replay.label}: no ring and no mean line at the end of ${beat.kind}`);
      }
      for (const item of drawn.rects.filter((rect) => within(rect.x, PLOT_X) && within(rect.y, PLOT_TOP - 14))) assert.ok(within(item.w, xOf(s.steps) - PLOT_X), `${replay.label}: the shading whole at the end of ${beat.kind}`);
    }
  }
});

// Every text of a step comes in by dropping into its place, or, a line under the chart, by rising into it. At every
// moment of a step a text stands where it rests at the end of the step, or at most the drop away from it on its own
// side, and no further away than a moment before, and no fainter; and a text that comes in during the step is seen
// coming in.
const RISING = ['shippedLine', 'countedLine', 'meanLine', 'practiceLine'];
const settles = (replay, what) => {
  const risers = new Set(RISING.map((name) => replay.lines[name].text));
  for (const beat of replay.timeline.beats) {
    const last = beat.start + beat.duration - 1e-6;
    const rest = drawnFor(replay, last).texts.filter((item) => item.alpha > 0);
    const before = drawnFor(replay, Math.max(0, beat.start - 0.01)).texts.filter((item) => item.alpha > 0);
    const seen = rest.map(() => []);
    for (let t = beat.start; t < last; t += 0.02) {
      for (const item of drawnFor(replay, t).texts.filter((candidate) => candidate.alpha > 0)) {
        const up = risers.has(item.text);
        const owners = rest.map((place, index) => index).filter((index) => rest[index].text === item.text && within(item.x, rest[index].x, 1e-6)
          && (up ? item.y >= rest[index].y - 1e-6 && item.y <= rest[index].y + DROP + 1e-6 : item.y <= rest[index].y + 1e-6 && item.y >= rest[index].y - DROP - 1e-6));
        assert.equal(owners.length, 1, `${what}, ${beat.kind} at ${t.toFixed(2)} s: "${item.text}" at ${item.x.toFixed(1)}, ${item.y.toFixed(1)} is on its way to one place`);
        seen[owners[0]].push(item);
      }
    }
    rest.forEach((place, index) => {
      const path = seen[index];
      const up = risers.has(place.text);
      path.forEach((item, at) => {
        if (!at) return;
        const prior = path[at - 1];
        assert.ok((up ? item.y <= prior.y + 1e-9 : item.y >= prior.y - 1e-9) && item.alpha >= prior.alpha - 1e-9, `${what}, ${beat.kind}: "${place.text}" only comes on`);
      });
      const arrives = !before.some((item) => item.text === place.text && within(item.x, place.x, 1e-6) && within(item.y, place.y, 1e-6));
      if (arrives) assert.ok(new Set(path.map((item) => item.y.toFixed(3))).size >= 3, `${what}, ${beat.kind}: "${place.text}" is seen coming in`);
    });
  }
};

test('each further input: every text comes in by dropping or rising into its place, and rests there', () => {
  for (const replay of [lessonReplay, ...further()]) settles(replay, replay.label);
});

test('each further input finishes on its count, its two schedules drawn point by point, the end of its run, its two dots and its lines, every text in its place, on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    assert.ok([...end.texts, ...end.rects, ...end.strokes].every((item) => item.alpha === 1), `${replay.label}: nothing is left fading`);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, finishedShapesFor(replay.data), replay.label);
    samePaths(pathsAt(replay, replay.timeline.duration), finishedPathsFor(replay.data), replay.label);
    keepsApart(replay, replay.label);
  }
});

// Inputs at the edges of the limits, as the Python suite's limit_cases() builds them.
const LIMIT_CASES = (() => {
  const own = data;
  const [second, third] = alternateInputs;
  const but = (changes) => ({ ...structuredClone(own), ...structuredClone(changes) });
  const run = (examples, batchSize, accumulate, epochs, samples = [0]) => ({ examples, batchSize, accumulate, epochs, warmupShare: 0.1, samples: [...samples] });
  const without = Object.fromEntries(Object.entries(structuredClone(own)).filter(([key]) => key !== 'samples'));
  return [
    // Drawn: the lesson's run, the two further runs, and runs at an edge.
    ["the lesson's run", own],
    ['4,013 examples, a step for every 3 micro-batches, 5 epochs', second],
    ['15,495 examples, a step for every 8 micro-batches, 4 epochs', third],
    ['99,999 examples in micro-batches of 999, the most of each', run(99999, 999, 6, 6)],
    ['a step for every 8 micro-batches over 9 epochs, the most of each', run(3000, 16, 8, 9)],
    ['2 epochs, the fewest', run(5010, 8, 5, 2)],
    ['2 examples and 2 micro-batches left over, the fewest', run(3050, 8, 4, 3)],
    // JSON's 9973.0 is the number 9973 in JavaScript: the same run, which the Python suite reads with floats.
    ["the lesson's run with its numbers written 9973.0, 8.0, 4.0 and 3.0", JSON.parse('{"examples": 9973.0, "batchSize": 8.0, "accumulate": 4.0, "epochs": 3.0, "warmupShare": 0.1, "samples": [0, 93, 94, 373, 374, 655, 935]}')],
    ['102 steps of the 400 that shipped, exactly half a point from a quarter', run(1069, 8, 4, 3)],
    ['84 steps, the fewest whose last step prints at 0.0% of the peak', run(1322, 8, 4, 2)],
    ['micro-batches of 11 and 3 for a step, so that 30 examples fill no group', run(1009, 11, 3, 3)],
    ['a tenth of 135 steps, 13.5, halfway after an odd digit', run(1418, 8, 4, 3)],
    ['the last step of the run as the one sample', but({ samples: [935] })],
    ['a schedule that warms up for 32 steps, sampled at step 1', run(3338, 8, 4, 3, [1])],
    ['a rate of 0.69085 and two trillionths at step 359 of 820, too far from halfway for a cosine one bit apart', run(6546, 8, 4, 4, [359])],
    ['a warmup of 160 steps sampled at step 0, a rate of 1/160 that lies just above 0.00625 and both print alike', run(8791, 11, 3, 2, [0])],
    // Refused, each at the first limit it breaks.
    ['no input', undefined],
    ['null in place of the run', null],
    ['a list in place of the run', [own]],
    ['the run without its samples', without],
    ['the run with another key in place of its samples', { ...structuredClone(without), name: 'orbit' }],
    ['the run with a key more', { ...structuredClone(own), name: 'orbit' }],
    ['100,000 examples', but({ examples: 100000 })],
    ['no examples', but({ examples: 0 })],
    ['9,973.5 examples', but({ examples: 9973.5 })],
    ['the examples written as text', but({ examples: '9973' })],
    ['micro-batches of 1,000', but({ batchSize: 1000 })],
    ['micro-batches of 0', but({ batchSize: 0 })],
    ['micro-batches of 8.5', but({ batchSize: 8.5 })],
    ['a step for every 9 micro-batches', but({ accumulate: 9 })],
    ['a step for every 0 micro-batches', but({ accumulate: 0 })],
    ['1 epoch', but({ epochs: 1 })],
    ['10 epochs', but({ epochs: 10 })],
    ['2.5 epochs', but({ epochs: 2.5 })],
    ['a warmup share of 0.2', but({ warmupShare: 0.2 })],
    ['the warmup share written as text', but({ warmupShare: '0.1' })],
    ['no samples', but({ samples: [] })],
    ['samples out of order', but({ samples: [94, 93] })],
    ['a sample twice', but({ samples: [93, 93] })],
    ['a sample before step 0', but({ samples: [-1, 93] })],
    ['a sample one past the last step', but({ samples: [0, 936] })],
    ['a sample at half a step', but({ samples: [0, 93.5] })],
    ['the samples written as text', but({ samples: '0, 93' })],
    ['1 example left over', run(9001, 8, 4, 3)],
    ['no example left over', run(9000, 8, 4, 3)],
    ['1 full micro-batch', run(10, 8, 3, 3)],
    ['2 full micro-batches and one of 2, refused for its groups', run(18, 8, 4, 3)],
    ['no full micro-batch', run(5, 8, 3, 3)],
    ['1 micro-batch left over', run(9026, 8, 4, 3)],
    ['no micro-batch left over', run(9018, 8, 4, 3)],
    ['1 full group', run(34, 8, 3, 3)],
    ['2 full groups, the fewest the count lets through', run(58, 8, 3, 9)],
    ['80 steps of the 466 that shipped, just past half a point from a sixth', run(932, 8, 6, 4)],
    ['82 steps, whose last step prints at 0.1% of the peak', run(1290, 8, 4, 2)],
    ['micro-batches of 10 and 3 for a step, so that 30 examples fill a group', run(917, 10, 3, 3)],
    ['a tenth of 105 steps, 10.5, halfway after an even digit', run(1099, 8, 4, 3)],
    ['a tenth of the 365 steps that shipped, 36.5', run(974, 8, 4, 3)],
    ['a schedule that warms up for 32 steps, sampled at step 0', run(3338, 8, 4, 3)],
    ['a warmup that takes an exact share of the run, halfway at four decimals', run(3018, 8, 8, 2)],
    ['a warmup share that prints halfway as a whole percent', run(3146, 8, 8, 4)],
    ['a last rate that prints halfway in percent', run(2098, 8, 4, 2)],
    ['a mean rate that prints halfway in percent', run(1554, 8, 4, 2)],
    ['160 steps, whose mean rate as designed is 1/2 + 1/160, 0.50625, halfway as a sum', run(2546, 8, 4, 2)],
    ['800 steps, whose mean rate as designed is 1/2 + 1/800, 0.50125, halfway as a sum', run(12786, 8, 4, 2)],
  ];
})();

// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples$/],
  ['examples', /^the run has .+ examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px$/s],
  ['batch size', /^a micro-batch holds .+ examples: a whole number from 1 to 999, which the captions write without a comma$/s],
  ['accumulate', /^gradients are accumulated over .+ micro-batches: a whole number from 1 to 8, as the words for the part of the schedule that ran end at an eighth$/s],
  ['epochs', /^the number of epochs is .+: a whole number from 2, as the captions count them in the plural, to 9, so that the schedule that shipped has at most 299,997 steps to draw$/s],
  ['warmup share', /^the warmup share is .+: the figure draws the lesson's schedules, which warm up for a tenth of their steps, 0\.1$/s],
  ['samples', /^the samples are .+: steps of the run's [\d,]+, whole numbers from 0, one or more, in increasing order$/s],
  ['short micro-batch', /^[\d,]+ examples in micro-batches of \d+ leave [01] examples? over: the caption says two or more are left for one more micro-batch$/],
  ['full micro-batches', /^[\d,]+ examples make [01] full micro-batch(es)? of \d+: the caption counts the full micro-batches in the plural, two or more$/],
  ['short group', /^[\d,]+ micro-batches in groups of \d leave [01] over: the caption says two or more are left for one more step$/],
  ['full groups', /^[\d,]+ micro-batches make [01] full groups? of \d: the caption counts the full groups in the plural, two or more$/],
  ['fraction', /^the run takes [\d,]+ steps of the [\d,]+ that shipped, [\d.]+%: the caption names the part of the schedule that ran as a third, a quarter, a fifth, a sixth, a seventh or an eighth, to within half a point$/],
  ['zero', /^the schedule built from the count ends at [\d.]+% of the peak at the last step: the caption says the learning rate comes down to zero there$/],
  ['thirty examples', /^a loop that drops what is left over takes [\d,]+ steps? on the practice's 30 examples, in 2 epochs of micro-batches of \d+ and \d for a step: the caption names no epochs, and is true of every number of them only when the loop takes none$/],
  ['rounding', /^.+ is [\d.e-]+( exactly, halfway between two (whole numbers|numbers of \d decimals?): JavaScript rounds it up and Python to the even digit, so the two would print it apart|, so near halfway between two (whole numbers|numbers of \d decimals?) that (a sum taken in another order, as Python takes it,|a cosine one bit apart) could print it the other way)$/],
  ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
const PREFIX = 'this run cannot be drawn truthfully: ';

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [64, 64]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge says what it holds, finishes on the texts, boxes and paths its run gives, and keeps
    // every text on the canvas, and apart, at the end of each step.
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the run holds`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, finishedShapesFor(input), name);
    samePaths(pathsAt(replay, replay.timeline.duration), finishedPathsFor(input), name);
    keepsApart(replay, name);
    const s = studyOf(input);
    assert.ok(Math.abs(s.steps / s.shipped.total - 1 / s.part) <= 0.005 + 1e-12 && pct(s.counted.last) === '0.0%' && s.tiny === 0, `${name}: the claims of the captions hold`);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 16, 'sixteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 9973.0 is the number 9973: the same run as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's run with its numbers written 9973.0, 8.0, 4.0 and 3.0"]), trace);
  // The part of the schedule that ran is named to within half a point, in whole numbers: 102 steps of the 400 that
  // shipped are a quarter, exactly half a point away, and 80 of 466 are refused, a little more than half a point from
  // a sixth.
  const quarter = studyOf(named['102 steps of the 400 that shipped, exactly half a point from a quarter']);
  assert.deepEqual([quarter.steps, quarter.shipped.total, 200 * Math.abs(4 * quarter.steps - quarter.shipped.total), 4 * quarter.shipped.total], [102, 400, 1600, 1600]);
  assert.match(captionsFor(named['102 steps of the 400 that shipped, exactly half a point from a quarter'])[4], /with the schedule a quarter done/);
  const sixth = studyOf(named['80 steps of the 466 that shipped, just past half a point from a sixth']);
  assert.deepEqual([sixth.steps, sixth.shipped.total, sixth.part, 200 * Math.abs(6 * sixth.steps - sixth.shipped.total), 6 * sixth.shipped.total], [80, 466, 6, 2800, 2796]);
  // The zero: with 84 steps the last step runs at 0.0% of the peak, with 82 at 0.1%. No run has 83, a prime number
  // of steps: the count is the steps of an epoch times 2 to 9 epochs.
  assert.deepEqual([studyOf(named['84 steps, the fewest whose last step prints at 0.0% of the peak']), studyOf(named['82 steps, whose last step prints at 0.1% of the peak'])].map((one) => [one.steps, pct(one.counted.last)]),
    [[84, '0.0%'], [82, '0.1%']]);
  // Thirty examples fill no group of 3 micro-batches of 11, and one of 3 micro-batches of 10.
  assert.deepEqual([studyOf(named['micro-batches of 11 and 3 for a step, so that 30 examples fill no group']).tiny, studyOf(named['micro-batches of 10 and 3 for a step, so that 30 examples fill a group']).tiny], [0, 2]);
  // JavaScript rounds a tenth of 135 steps, 13.5, up to 14, as Python does, but a tenth of 105, 10.5, up to 11, where
  // Python rounds to 10; and a rate of 1/32 at step 0 to 0.0313, where Python prints 0.0312, but 2/32 at step 1 alike.
  assert.deepEqual([Math.round(13.5), Math.round(10.5), (1 / 32).toFixed(4), (2 / 32).toFixed(4)], [14, 11, '0.0313', '0.0625']);
  assert.deepEqual([studyOf(named['a tenth of 135 steps, 13.5, halfway after an odd digit']).steps, studyOf(named['a tenth of 105 steps, 10.5, halfway after an even digit']).steps], [135, 105]);
  assert.deepEqual([studyOf(named['a schedule that warms up for 32 steps, sampled at step 1']).counted.warmup, studyOf(named['a schedule that warms up for 32 steps, sampled at step 0']).counted.warmup], [32, 32]);
  // The mean rate of the schedule built from the count is 1/2 + 1/steps, as designed: with 160 steps 0.50625, which
  // prints 0.5062. The rates of the run summed in order come to a little more and print 0.5063, while Python's sum,
  // which carries what each addition drops, keeps to 0.5062: a mean that near halfway is refused. A rate of the warmup
  // is one division, the same in both, and is held only to the exact halfway: 1/160 lies a little above 0.00625 and
  // prints 0.0063 in both. A rate of the decay 0.69085 and two trillionths from halfway is too far for a cosine one bit
  // apart to print the other way.
  assert.deepEqual([studyOf(named['160 steps, whose mean rate as designed is 1/2 + 1/160, 0.50625, halfway as a sum']).steps, studyOf(named['800 steps, whose mean rate as designed is 1/2 + 1/800, 0.50125, halfway as a sum']).steps], [160, 800]);
  const inOrder = Array.from({ length: 160 }, (_, step) => rateOf(step, 160, 16)).reduce((sum, rate) => sum + rate, 0) / 160;
  assert.deepEqual([inOrder.toFixed(4), (0.5 + 1 / 160).toFixed(4), (1 / 160).toFixed(70).slice(0, 26)], ['0.5063', '0.5062', '0.006250000000000000346944']);
  assert.equal(studyOf(named['a warmup of 160 steps sampled at step 0, a rate of 1/160 that lies just above 0.00625 and both print alike']).shipped.warmup, 160);
  const decay = studyOf(named['a rate of 0.69085 and two trillionths at step 359 of 820, too far from halfway for a cosine one bit apart']);
  const rate = rateOf(359, decay.steps, decay.counted.warmup);
  assert.ok(decay.steps === 820 && 359 >= decay.counted.warmup && rate - 0.69085 > 1e-12 && rate - 0.69085 < 3e-12, `${rate} at step 359 of ${decay.steps}`);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every number at its widest the texts keep apart', () => {
  // Every number the captions and the lines state, each at the widest the limits allow: 99,999 examples, micro-batches
  // of 999, 8 for a step and 9 epochs; at most 33,333 micro-batches and 11,111 groups an epoch, as a micro-batch of
  // fewer than 3 examples always leaves fewer than 2 over; 998 examples or 7 micro-batches left over; 99,999 steps;
  // 299,997 steps as shipped and a warmup of 30,000; the longest words for the part; percents of three digits and a
  // decimal. Each is written here at its width, so no caption and no line of any run drawn is longer than these.
  const widest = { run: { examples: EXAMPLES_MAX, batchSize: BATCH_MAX, accumulate: ACCUMULATE_MAX, epochs: EPOCHS_MAX },
    count: { batches: 99999, lastBatch: 998, inEpoch: 99999, lastGroup: 7, steps: 37499 },
    shipped: { steps: 299997, warmup: 99999, warmupShare: '0.9900', last: '1.0000', mean: '1.0000', samples: {} },
    counted: { steps: 99999, warmup: 99999, warmupShare: '0.9900', last: '1.0000', mean: '1.0000', samples: {} },
    practice: { dropping: 99999, tiny: 0 } };
  assert.equal(Math.round(widest.shipped.steps / widest.count.steps), 8, 'an eighth: the longest of the words for the part');
  const laid = buildTimeline(widest);
  const pace = Math.max(...laid.beats.map((beat) => beat.caption.length / beat.duration));
  assert.ok(pace < 50, `${pace.toFixed(2)} characters a second at most`);
  const lines = linesOf(widest);
  const ends = (name) => lines[name].x + lines[name].text.length * 6.3;
  for (const name of ['asked0', 'asked1', 'asked2']) assert.ok(ends(name) <= 280 + 1e-9, `${name} ends at ${ends(name).toFixed(1)} px, short of its division at 290`);
  for (const name of ['found0a', 'found1a']) assert.ok(ends(name) < 500, `${name} ends at ${ends(name).toFixed(1)} px, short of what it comes to at 500`);
  for (const name of ['found0b', 'found1b', 'found2', 'shippedLine', 'countedLine', 'meanLine', 'practiceLine']) assert.ok(ends(name) < 872, `${name} ends at ${ends(name).toFixed(1)} px, inside the margin`);
  assert.ok(PLOT_END - lines.scale.text.length * 6.3 > PLOT_X + 'optimizer step 0'.length * 6.3, 'the end of the scale stands clear of its start');
  // Where the run ends on the scale: at most a third of the schedule that shipped and half a point more, so the
  // labels by the end of the run end inside the margin.
  const cut = PLOT_X + (1 / 3 + 0.005) * (PLOT_END - PLOT_X);
  assert.ok(cut + 10 + '100.0% of the peak at the last step'.length * 6.3 < 872 && Math.round(cut) + 8.5 + 'the run ends at step 99,999'.length * 6.3 < 872);
  // The label of the amber dot comes over the words that a part of the schedule never ran once the run passes a fifth
  // of the schedule. It stands lowest where the rate at the last step is lowest, for the longest run the limits let
  // through; the zero at the last step needs 84 steps or more. For every schedule that shipped up to 299,997 steps and
  // every part named, that run ends at a rate that keeps the label above those words.
  let lowest = Infinity;
  for (let n = 3; n <= 8; n += 1) {
    for (let total = 1; total <= 299997; total += 1) {
      const steps = Math.floor(total * (200 + n) / (200 * n));
      if (steps >= 84 && Math.round(total / steps) === n) lowest = Math.min(lowest, rateOf(steps - 1, total, Math.round(0.1 * total)));
    }
  }
  const bottom = yAt(Number(lowest.toFixed(4))) + 18 + 0.22 * 10.5;
  const words = yAt(0.55) - 0.78 * 10.5;
  assert.ok(bottom < words, `at the lowest rate the limits let through, ${lowest.toFixed(4)} of the peak, the label ends at ${bottom.toFixed(1)} px, above the words at ${words.toFixed(1)}`);
});
