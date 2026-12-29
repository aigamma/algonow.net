// The lesson animation must replay the real averages: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, smoothed, smoothedShipped, stepsUntilClose, spikes, percent, W, H } from '../scenarios/smooth-loss-with-corrected-moving-average/visuals/lossAverageModel.js';
import { DROP, CLOSE_IN, COLOR, BAR_Y, BAR_H, PANEL, SPIKE_TOP, BOTTOM, xOf, yOf } from '../scenarios/smooth-loss-with-corrected-moving-average/visuals/lossAverageModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/smooth-loss-with-corrected-moving-average/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('losses.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const close = (one, other, message) => assert.ok(Math.abs(one - other) < 1e-9, `${message}: ${one} against ${other}`);
// The rows of the table that solution.py prints: step, loss, as shipped, filled, corrected.
const table = output.split('\n').slice(1, 1 + data.losses.length).map((line) => line.trim().split(/\s+/));
// The corrected average written out in full: every loss so far weighted by beta to the power of its age.
function weightedMean(losses, beta) {
  return losses.map((_, index) => {
    const weights = losses.slice(0, index + 1).map((__, place) => beta ** (index - place));
    return weights.reduce((sum, weight, place) => sum + weight * losses[place], 0) / weights.reduce((sum, weight) => sum + weight, 0);
  });
}
// A context that writes down what is drawn as text, and where.
function recorder() {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2] }); return undefined; }),
    set: () => true,
  });
  return { ctx, calls, written };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [losses, beta] of [[data.losses, data.beta], [data.run, 0.5], [[2, 2, 2, 2, 2], 0.9], [[0.5, 6, 0.25, 3, 3, 1], 0.99], [data.losses, 0]]) {
    const right = smoothed(losses, beta);
    const old = smoothedShipped(losses, beta);
    weightedMean(losses, beta).forEach((value, index) => {
      close(right[index], value, `step ${index + 1} with a beta of ${beta}`);
      close(old[index], value * (1 - beta ** (index + 1)), 'as shipped, the corrected value times the share that is filled');
    });
  }
  assert.deepEqual(smoothed([], 0.9), []);
  assert.deepEqual([stepsUntilClose(0.9, 0.05), stepsUntilClose(0.99, 0.05), stepsUntilClose(0.9, 0.01), stepsUntilClose(0.5, 0.25), stepsUntilClose(0, 0.05), stepsUntilClose(0.9, 2)], [29, 299, 44, 2, 1, 1]);
  for (const wrong of [() => smoothed(data.losses, 1), () => smoothed(data.losses, -0.1), () => stepsUntilClose(1, 0.05), () => stepsUntilClose(0.9, 0), () => stepsUntilClose(0.9, -1)]) {
    assert.throws(wrong, (error) => error.name === 'ValueError');
  }
  const curve = smoothed(data.run, data.beta);
  assert.deepEqual([spikes(data.run, curve, 2), spikes(data.run, curve, 3), spikes(data.run, smoothedShipped(data.run, data.beta), 2)], [[7], [], [2, 3, 4, 5, 6, 7]]);
  assert.deepEqual([spikes([9, 1, 1, 5], smoothed([9, 1, 1, 5], 0.5), 2), spikes([1, 2], [1, 1.5], 2), spikes([], [], 2)], [[4], [], []]);
  assert.equal(data.losses.length, 12, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'start', 'climb', 'share', 'divide', 'corrected', 'howlong', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The loss of the first 12 steps of a run. It goes up at 5 of the 11 steps, and still falls, from 2.31 to 1.90',
    'the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.23',
    'after 12 steps it is 1.49. It rose at 11 of 11 steps, while the loss fell',
    'Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12',
    '0.231 divided by 0.100 is 2.31: the first loss itself',
    'The corrected curve goes from 2.31 to 2.08. It falls as the loss does, and rises at 1 of 11 steps',
    'With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.99, until step 299',
    'a loss of 5.20 at step 7, against an average of 2.23 before it, is a spike. Against the curve from 0, steps 2 to 7 would all be spikes']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['   1   2.31        0.23     10%       2.31', '   6   2.10        1.05     47%       2.23', '  12   1.90        1.49     72%       2.08',
    'the loss falls from 2.31 to 1.90; as shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49', 'the corrected curve goes from 2.31 to 2.08',
    'with a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29', 'with a beta of 0.99, the curve that starts at 0 is more than 5% too low until step 299']) assert.ok(output.includes(printed), printed);
  for (const printed of ['step 7: a loss of 5.20 against an average of 2.23 before it', 'spikes with a factor of 2: step 7', 'the same test against the curve that starts at 0: steps 2 3 4 5 6 7']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each curve is drawn step by step, and nothing is said about a curve before it is complete', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const key of ['dot', 'old', 'bar', 'right']) {
      for (let index = 1; index < now.steps.length; index += 1) assert.ok(now.steps[index - 1][key] >= now.steps[index][key], `${key} one step after the other ${where}`);
    }
    now.steps.forEach((step) => {
      if (step.old > 0) assert.equal(step.dot, 1, `a loss is on show before its average ${where}`);
      if (step.bar > 0) assert.equal(step.old, 1, `the curve as shipped is complete before the shares ${where}`);
      if (step.right > 0) assert.ok(step.bar === 1 && now.steps.every((other) => other.bar === 1), `the shares are complete before a corrected value ${where}`);
    });
    if (now.steps[0].old > 0) assert.equal(now.zero, 1, `the curve as shipped starts from its 0 ${where}`);
    if (now.climbed > 0) assert.ok(now.steps.every((step) => step.old === 1), `the rises are counted when the curve is complete ${where}`);
    if (now.fell > 0) assert.ok(now.steps.every((step) => step.right === 1), where);
    if (now.howlong > 0) assert.equal(now.fell, 1, where);
    if (now.spike > 0) assert.equal(now.howlong, 1, where);
    // The panel holds the last step that the newest thing on show has reached.
    const key = { intro: 'dot', start: 'old', climb: 'old', share: 'bar', divide: 'right', corrected: 'right' }[now.beat];
    const reached = key ? now.steps.filter((step) => step[key] > 0).length : now.steps.length;
    assert.equal(now.focus, Math.max(0, reached - 1), `the panel follows the picture ${where}`);
  }
  const divide = scene(beatOf('divide').start + 2.6);
  assert.deepEqual([divide.focus, divide.steps[0].right, divide.steps[1].right], [0, 1, 0], 'the first corrected value has a step to itself');
});

test('the numbers in the panel are the rows of the table that the Python file prints', () => {
  const corrected = beatOf('corrected');
  table.forEach((row, index) => {
    const moment = index === 0 ? beatOf('divide').start + 2.6 : corrected.start + 0.5 + (index - 1) * 0.28 + 0.26;
    const now = scene(moment);
    assert.equal(now.focus, index, `step ${index + 1} is in the panel`);
    const { ctx, written } = recorder();
    drawScene(ctx, now);
    const panel = written.filter((entry) => entry.x >= 664 && entry.y >= 160 && entry.y <= 244);
    assert.deepEqual(panel.filter((entry) => entry.x === 664).map((entry) => entry.text), [`step ${row[0]} of 12`, 'loss', 'as shipped', 'filled', 'corrected']);
    assert.deepEqual(panel.filter((entry) => entry.x > 664).map((entry) => entry.text), row.slice(1), `the values of step ${row[0]}`);
  });
  const end = scene(timeline.duration);
  end.steps.forEach((step, index) => {
    // The trace holds four decimals, so a point is within half of the last one.
    const near = (shown, exact, message) => assert.ok(Math.abs(Number(shown) - exact) <= 0.00005 + 1e-12, `${message}: ${shown} against ${exact}`);
    near(step.shipped, smoothedShipped(data.losses, data.beta)[index], 'the point drawn for the average as shipped');
    near(step.corrected, weightedMean(data.losses, data.beta)[index], 'the point drawn for the corrected average');
    near(step.filled, 1 - 0.9 ** (index + 1), 'the bar');
    assert.equal(percent(step.filled), table[index][3]);
    assert.equal(Number(step.loss), data.losses[index]);
  });
});

test('the final scene holds both curves, every share, the two results, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.focus, end.zero, end.climbed, end.shareTitle, end.fell, end.howlong, end.spike], [11, 1, 1, 1, 1, 1, 1]);
  assert.ok(end.steps.every((step) => step.dot === 1 && step.old === 1 && step.bar === 1 && step.right === 1));
  assert.deepEqual(end.rises, { loss: 5, shipped: 11, corrected: 1, of: 11 });
  assert.deepEqual(end.until, [{ beta: 0.9, step: 29 }, { beta: 0.99, step: 299 }]);
  assert.deepEqual(end.practice, { factor: 2, spikes: [7], loss: '5.20', before: '2.2330', alarms: [2, 3, 4, 5, 6, 7] });
  assert.ok(end.steps.every((step) => Number(step.shipped) < 1.9 && Number(step.corrected) > 2.08 - 1e-9), 'as shipped every value is below every loss, and the corrected curve is among the losses');
});

test('every sampled moment is consistent: twelve steps, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.steps.length, 12);
    assert.ok(now.focus >= 0 && now.focus < 12);
    const values = [now.zero, now.climbed, now.shareTitle, now.fell, now.howlong, now.spike, ...now.steps.flatMap((step) => [step.dot, step.old, step.bar, step.right])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).steps.every((step) => step.dot === 0 && step.old === 0 && step.bar === 0 && step.right === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'stroke', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['as shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49, while the loss falls', 'corrected, it goes from 2.31 to 2.08, and rises at 1 of 11 steps',
    'from 0, the curve is more than 5% too low until step 29 with a beta of 0.9, and until step 299 with 0.99',
    'practice: step 7 has a loss of 5.20 against an average of 2.23 before it: a spike', '5.20, above this scale',
    'the share of the average that real losses have filled', 'step 12 of 12', 'the loss of each step', 'the average as shipped', 'the corrected average']) assert.ok(texts.includes(text), text);
  // The bars carry the shares of the Python table, and each curve ends with its last value.
  const bars = written.filter((entry) => entry.text.endsWith('%') && entry.x < 664).map((entry) => entry.text);
  assert.deepEqual(bars, table.map((row) => row[3]));
  const ends = written.filter((entry) => entry.x === 100 + 11 * 44 + 12).map((entry) => entry.text);
  assert.deepEqual(ends, ['1.90', '1.49', '2.08']);
  assert.deepEqual(written.filter((entry) => entry.y === 405 && entry.x >= 100).map((entry) => entry.text), table.map((row) => row[0]), 'the steps are numbered under the bars');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat, from = 0) => { const out = []; for (let t = beat.start + from; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const centre = (box) => [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
// The dots of one colour and radius on the chart (the key's dot, in the panel, is not one of them).
const dotsOf = (drawn, color, radius) => drawn.paths.filter((item) => item.kind === 'fill' && item.color === color && near(item.box[2] - item.box[0], 2 * radius) && item.box[0] < PANEL)
  .map((item) => ({ at: centre(item.box), alpha: item.alpha }));
const ringsOf = (drawn, color, box) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0
  && near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
const closesIn = (beat, color, box, what) => {
  const widths = [];
  for (const t of momentsIn(beat)) {
    const [ringed] = ringsOf(drawnAt(t), color, box);
    if (ringed) widths.push(ringed.box[2] - ringed.box[0]);
  }
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2]), `${what} is seen closing in`);
  assert.equal(ringsOf(drawnAt(beat.start + beat.duration - 0.01), color, box).length, 0, `${what} is gone before the step ends`);
};
const dropsIn = (match, beat, what, rest) => {
  const ys = [];
  for (const t of momentsIn(beat)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};

test('the losses drop into their places one after another', () => {
  const beat = beatOf('intro');
  const firsts = trace.steps.map((step, index) => {
    const ys = [];
    let first = null;
    for (const t of momentsIn(beat)) {
      const found = dotsOf(drawnAt(t), COLOR.loss, 3).find(({ at, alpha }) => near(at[0], xOf(index)) && alpha > 0);
      if (found) { ys.push(found.at[1]); first ??= t; }
    }
    rising(ys, `the loss of step ${step.step}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], yOf(Number(step.loss)) - DROP, 1) && near(ys[ys.length - 1], yOf(Number(step.loss))), `the loss of step ${step.step} is seen dropping into place`);
    return first;
  });
  rising(firsts, 'the losses come in order');
  assert.equal(new Set(firsts).size, trace.steps.length);
});

test('the average as shipped steps out of its 0: each point travels straight from the point before to its place, its piece of the curve behind it', () => {
  const values = [0, ...trace.steps.map((step) => Number(step.shipped))];
  const places = values.map((value, k) => [xOf(k - 1), yOf(value)]);
  const zero = [];
  for (const t of momentsIn(beatOf('start'))) {
    const found = dotsOf(drawnAt(t), COLOR.amber, 3.5).find(({ at, alpha }) => near(at[0], xOf(-1)) && alpha > 0);
    if (found) zero.push(found.at[1]);
  }
  rising(zero, 'the 0');
  assert.ok(distinct(zero) >= 5 && near(zero[0], yOf(0) - DROP, 1) && near(zero[zero.length - 1], yOf(0)), 'the 0 drops into place first');
  trace.steps.forEach((step, index) => {
    const beat = beatOf(index === 0 ? 'start' : 'climb');
    const [from, to] = [places[index], places[index + 1]];
    const shares = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      for (const { at } of dotsOf(drawn, COLOR.amber, 3.5).filter(({ at: point }) => point[0] > from[0] + 1e-6 && point[0] < to[0] - 1e-6)) {
        const share = (at[0] - from[0]) / (to[0] - from[0]);
        assert.ok(near(at[1], from[1] + (to[1] - from[1]) * share, 1e-6), `the point of step ${step.step} keeps to the straight way from the point before`);
        assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], from[0]) && near(item.box[2], at[0])
          && near(item.box[1], Math.min(from[1], at[1])) && near(item.box[3], Math.max(from[1], at[1]))), 'its piece of the curve follows it');
        shares.push(share);
      }
    }
    rising(shares, `the point of step ${step.step}`);
    assert.ok(distinct(shares.map((share) => share * 100)) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8, `the point of step ${step.step} is seen travelling`);
    assert.ok(to[1] < from[1], 'and every step climbs');
  });
});

test('the shares grow as bars, each with its percentage riding its top', () => {
  const beat = beatOf('share');
  trace.steps.forEach((step, index) => {
    const heights = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const bar = drawn.rects.find((item) => item.color === COLOR.share && near(item.x, xOf(index) - 10));
      if (!bar) continue;
      const share = drawn.texts.find((item) => item.text === percent(step.filled) && near(item.x, xOf(index)));
      assert.ok(share && near(share.y, bar.y - 4, 1e-6), `the share of step ${step.step} rides the top of its bar`);
      assert.ok(near(bar.y + bar.h, BAR_Y, 1e-6), 'the bar stands on the axis');
      heights.push(bar.h);
    }
    rising(heights, `the bar of step ${step.step}`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], BAR_H * Number(step.filled), 1e-6), `the bar of step ${step.step} is seen growing to ${percent(step.filled)}`);
  });
  dropsIn((item) => item.text === 'the share of the average that real losses have filled', beat, 'the title of the bars', 326);
});

test('the first division rings the share and the value it divides, and lifts the corrected point straight up out of that value to the first loss', () => {
  const beat = beatOf('divide');
  const first = trace.steps[0];
  const ys = [];
  for (const t of momentsIn(beat)) {
    for (const { at, alpha } of dotsOf(drawnAt(t), COLOR.green, 3.5)) {
      if (alpha <= 0) continue;
      assert.ok(near(at[0], xOf(0)), 'straight up');
      ys.push(at[1]);
    }
  }
  rising(ys.map((y) => -y), 'the corrected point');
  assert.ok(distinct(ys) >= 8 && near(ys[0], yOf(Number(first.shipped)), 1) && near(ys[ys.length - 1], yOf(Number(first.corrected))), 'it is seen rising from the value as shipped to the corrected value');
  assert.equal(two(first.corrected), first.loss, 'which is the first loss itself');
  close(Number(first.shipped) / Number(first.filled), Number(first.corrected), 'as shipped, divided by filled');
  const height = BAR_H * Number(first.filled);
  const ringBox = [xOf(0) - 15, BAR_Y - height - 18, 30, height + 21];
  closesIn(beat, COLOR.share, ringBox, 'the ring around the share it divides by');
  const share = drawnAt(timeline.duration).texts.find((item) => item.text === percent(first.filled) && near(item.x, xOf(0)));
  assert.ok(ringBox[1] < share.y - 10.5 && share.y < ringBox[1] + ringBox[3] && ringBox[0] < xOf(0) - 10 && xOf(0) + 10 < ringBox[0] + ringBox[2], 'it holds the bar and its percentage inside');
  closesIn(beat, COLOR.amber, [xOf(0) - 6, yOf(Number(first.shipped)) - 6, 12, 12], 'the ring on the value it divides');
  function two(text) { return Number(text).toFixed(2); }
});

test('each corrected point rises straight up out of the amber point it divides, one after another, its piece of the curve behind it', () => {
  const beat = beatOf('corrected');
  const firsts = trace.steps.slice(1).map((step, k) => {
    const index = k + 1;
    const previous = [xOf(index - 1), yOf(Number(trace.steps[index - 1].corrected))];
    const ys = [];
    let first = null;
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const found = dotsOf(drawn, COLOR.green, 3.5).find(({ at, alpha }) => near(at[0], xOf(index)) && alpha > 0);
      if (!found) continue;
      ys.push(found.at[1]);
      first ??= t;
      assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && near(item.box[0], previous[0]) && near(item.box[2], xOf(index))
        && near(item.box[1], Math.min(previous[1], found.at[1]), 1e-6) && near(item.box[3], Math.max(previous[1], found.at[1]), 1e-6)), `the piece to step ${step.step} follows its point`);
    }
    rising(ys.map((y) => -y), `the corrected point of step ${step.step}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], yOf(Number(step.shipped)), 2) && near(ys[ys.length - 1], yOf(Number(step.corrected))), `the corrected point of step ${step.step} is seen rising out of the value as shipped`);
    return first;
  });
  rising(firsts, 'the points rise in order');
  assert.equal(new Set(firsts).size, trace.steps.length - 1);
});

test('how long the curve from 0 stays too low: the share it has to reach is drawn across the bars, none of which reach it, and then it leaves', () => {
  const beat = beatOf('howlong');
  const level = BAR_Y - BAR_H * (1 - data.tolerance);
  const lengths = [];
  let labelled = false;
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.share && near(item.box[1], level) && near(item.box[3], level) && item.alpha > 0);
    if (line) { assert.ok(near(line.box[0], xOf(0) - 14), 'from the first bar'); lengths.push(line.box[2] - line.box[0]); }
    labelled ||= drawn.texts.some((item) => item.text === `${percent(1 - data.tolerance)} filled: within ${percent(data.tolerance)}` && item.alpha > 0);
  }
  rising(lengths, 'the line');
  assert.ok(distinct(lengths) >= 8 && near(lengths[lengths.length - 1], xOf(trace.steps.length - 1) + 14 - (xOf(0) - 14)), 'it is seen drawn across every bar');
  assert.ok(labelled, 'it names the share it stands for');
  assert.ok(trace.steps.every((step) => Number(step.filled) < 1 - data.tolerance), 'no bar reaches it');
  const [{ beta, step }] = trace.until;
  assert.ok(1 - beta ** step >= 1 - data.tolerance && 1 - beta ** (step - 1) < 1 - data.tolerance, `the share reaches it at step ${step}, as the caption says`);
  const gone = drawnAt(beat.start + beat.duration - 0.01);
  assert.equal(gone.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.share).length, 0, 'it is gone before the step ends');
  dropsIn((item) => item.text.startsWith('from 0, the curve is more than 5% too low'), beat, 'the line at the bottom', BOTTOM.howlong);
});

test('the practice loss shoots up off the scale from where the run\'s own loss stands, and a ring marks the average before it', () => {
  const beat = beatOf('practice');
  const index = trace.practice.spikes[0] - 1;
  assert.ok(data.run.every((value, place) => (place === index ? value !== data.losses[place] : value === data.losses[place])), 'the practice run differs from the run only at that step');
  const tops = [];
  for (const t of momentsIn(beat)) {
    const mark = drawnAt(t).rects.find((item) => item.color === COLOR.teal && near(item.x, xOf(index) - 1) && item.alpha > 0);
    if (mark) tops.push(mark.y);
  }
  rising(tops.map((y) => -y), 'the spike');
  assert.ok(distinct(tops) >= 8 && near(tops[0], yOf(Number(trace.steps[index].loss)) - 11, 1) && near(tops[tops.length - 1], SPIKE_TOP), 'it is seen shooting up from the run\'s own loss');
  assert.ok(SPIKE_TOP < yOf(2.5) && Number(trace.practice.loss) > 2.5, 'to above the scale, where its loss lies');
  dropsIn((item) => item.text === `${trace.practice.loss}, above this scale`, beat, 'its label', 58);
  const before = trace.steps[index - 1];
  assert.equal(Number(before.corrected).toFixed(2), Number(trace.practice.before).toFixed(2), 'the ringed point is the average before the spike');
  closesIn(beat, COLOR.teal, [xOf(index - 1) - 6, yOf(Number(before.corrected)) - 6, 12, 12], 'the ring on the average before it');
  dropsIn((item) => item.text.startsWith('practice: step'), beat, 'the line at the bottom', BOTTOM.spike);
});

test('the results drop in at the bottom as their curves complete', () => {
  dropsIn((item) => item.text.startsWith('as shipped the curve rises'), beatOf('climb'), 'the rises as shipped', BOTTOM.climbed);
  dropsIn((item) => item.text.startsWith('corrected, it goes from'), beatOf('corrected'), 'the corrected curve', BOTTOM.fell);
});

test('the finished picture holds none of the passing marks', () => {
  const drawn = drawnAt(timeline.duration);
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.share || item.color === COLOR.teal)).length, 0, 'no ring and no line of the share');
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, trace.steps.length, 'the amber strokes are the pieces of its curve');
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, trace.steps.length - 1, 'the green strokes are the pieces of its curve');
  assert.equal(drawn.rects.filter((item) => item.color === COLOR.teal)[0].y, SPIKE_TOP, 'the spike stands above the scale');
});
