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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further runs (alternate-inputs.json): a fine-tune whose loss falls from 1.62
// to 1.21, with a second beta of 0.95 and a spike of 3.40 at step 3 in its practice, then a pretraining run whose loss
// falls from 2.21 to 1.97, with a second beta of 0.999 and a spike of 7.85 at step 6. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each to what
// the lesson's own run is held to, against what is found here apart from the model: every value in exact fractions,
// each average written out in full as a weighted sum of the losses so far, and the captions and the texts of the
// figure written from those.
import { createHash } from 'node:crypto';
import { frame } from './helpers/lesson-motion.mjs';
import { ease } from '../src/viz/lessonMotion.js';
import { PREFIX, LEFT, UNIT, END_APART, PACE } from '../scenarios/smooth-loss-with-corrected-moving-average/visuals/lossAverageModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's losses");
const FURTHER_LABELS = ['the losses of a fine-tune', 'the losses of a pretraining run'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const within = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const twoOf = (text) => Number(text).toFixed(2);
// Every frame of a step, every 0.02 s, drawn once for each input, with its scene.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t), replay.at(t)]));
    return kept.get(key);
  };
})();

// Exact fractions, in BigInt: [numerator, denominator], the denominator above 0. A number of the input, or a text of
// the trace, is the fraction its decimals stand for: 2.31 is 231/100.
const gcd = (a, b) => { let [x, y] = [a < 0n ? -a : a, b]; while (y) [x, y] = [y, x % y]; return x; };
const fraction = (n, d) => { const g = gcd(n, d) || 1n; return [n / g, d / g]; };
const plus = ([a, b], [c, d]) => fraction(a * d + c * b, b * d);
const times = ([a, b], [c, d]) => fraction(a * c, b * d);
const over = ([a, b], [c, d]) => fraction(a * d, b * c);
const below = ([a, b], [c, d]) => a * d < c * b;
const same = ([a, b], [c, d]) => a * d === c * b;
const exact = (value) => { const [whole, part = ''] = String(value).split('.'); return fraction(BigInt(whole + part), 10n ** BigInt(part.length)); };
const ZERO = [0n, 1n];
const ONE = [1n, 1n];
const NEGATIVE = [-1n, 1n];
// An exact value of 0 or more, written with `places` decimals, the half rounded up: the limits keep what the figure
// writes off the half.
const rounded = ([a, b], places) => {
  const digits = ((2n * a * 10n ** BigInt(places) + b) / (2n * b)).toString().padStart(places + 1, '0');
  return places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
};
const percentOf = (share) => `${rounded(times(share, [100n, 1n]), 0)}%`;
const upsOf = (values) => values.filter((value, index) => index > 0 && below(values[index - 1], value)).length;
// The first step at which beta to that power is at most the tolerance of 0.05: 1/20.
const untilOf = (value) => {
  const [a, b] = exact(value);
  let [top, bottom, step] = [a, b, 1];
  while (20n * top > bottom) { top *= a; bottom *= b; step += 1; }
  return step;
};
// A run in exact fractions: as shipped, each loss so far weighted by (1 - beta) times beta to the power of its age,
// with no running value; corrected, the weighted mean of the losses so far; the share filled, the sum of those weights;
// and the steps of the practice run whose loss is more than twice the corrected curve, or the curve from 0, at the step
// before.
const exactOf = (input) => {
  const beta = exact(input.beta);
  const rest = plus(ONE, times(NEGATIVE, beta));
  const power = (age) => Array.from({ length: age }).reduce((value) => times(value, beta), ONE);
  const fromZero = (values, count) => values.slice(0, count).reduce((sum, value, place) => plus(sum, times(times(rest, power(count - 1 - place)), value)), ZERO);
  const mean = (values, count) => {
    const weights = values.slice(0, count).map((_, place) => power(count - 1 - place));
    return over(values.slice(0, count).reduce((sum, value, place) => plus(sum, times(weights[place], value)), ZERO), weights.reduce((sum, weight) => plus(sum, weight), ZERO));
  };
  const losses = input.losses.map(exact);
  const run = input.run.map(exact);
  const counts = losses.map((_, index) => index + 1);
  const spikesOf = (curveBefore) => counts.slice(1).filter((count) => below(times([2n, 1n], curveBefore(count - 1)), run[count - 1]));
  return { losses, run, old: counts.map((count) => fromZero(losses, count)), right: counts.map((count) => mean(losses, count)),
    share: counts.map((count) => Array.from({ length: count }, (_, age) => times(rest, power(age))).reduce((sum, weight) => plus(sum, weight), ZERO)),
    fromZero, mean, spikes: spikesOf((count) => mean(run, count)), alarms: spikesOf((count) => fromZero(run, count)) };
};
// The trace of a run, held to its exact values: each value written with four decimals within half of the last of them,
// each count, step and spike exactly.
const traceHolds = (built, input, label) => {
  const e = exactOf(input);
  const half = [1n, 20000n];
  const nearly = (text, value, what) => {
    const gap = plus(exact(text), times(NEGATIVE, value));
    assert.ok(!below(half, gap) && !below(gap, times(NEGATIVE, half)), `${label}: ${what}, ${text}`);
  };
  assert.equal(built.beta, 0.9, label);
  built.steps.forEach((step, index) => {
    assert.deepEqual([step.step, step.loss], [index + 1, rounded(e.losses[index], 2)], label);
    nearly(step.shipped, e.old[index], `as shipped at step ${index + 1}`);
    nearly(step.corrected, e.right[index], `corrected at step ${index + 1}`);
    nearly(step.filled, e.share[index], `the share filled at step ${index + 1}`);
  });
  assert.deepEqual(built.rises, { loss: upsOf(e.losses), shipped: upsOf(e.old), corrected: upsOf(e.right), of: 11 }, label);
  assert.deepEqual(built.until, input.betas.map((value) => ({ beta: value, step: untilOf(value) })), label);
  const [spike] = e.spikes;
  assert.deepEqual([built.practice.factor, built.practice.spikes, built.practice.loss, built.practice.alarms], [2, e.spikes, rounded(e.run[spike - 1], 2), e.alarms], label);
  nearly(built.practice.before, e.mean(e.run, spike - 1), 'the average before the spike');
};
// What the captions claim of a run, held to its exact values: the loss goes up at some steps and still falls; as shipped
// the curve climbs at every step; the first value as shipped divided by the first share is the first loss; the
// corrected curve falls, in the two decimals the captions write; the practice run changes the loss of one step after
// the first, and that is its one spike, above the scale, against an average that the ring marks on the corrected curve;
// and against the curve from 0 the steps from the first to the last named are spikes, and no others.
const claimsHold = (input, built, label) => {
  const e = exactOf(input);
  assert.ok(upsOf(e.losses) > 0 && below(e.losses[11], e.losses[0]), `${label}: the loss goes up at some steps and still falls`);
  assert.ok(below(ZERO, e.old[0]) && e.old.every((value, index) => index === 0 || below(e.old[index - 1], value)), `${label}: as shipped the curve climbs at every step`);
  assert.ok(same(over(exact(rounded(e.old[0], 3)), exact(rounded(e.share[0], 3))), e.losses[0]), `${label}: the first value as shipped divided by the first share is the first loss`);
  assert.ok(below(exact(rounded(e.right[11], 2)), exact(rounded(e.right[0], 2))), `${label}: the corrected curve falls`);
  const changed = e.run.map((value, index) => (same(value, e.losses[index]) ? 0 : index + 1)).filter(Boolean);
  assert.ok(changed.length === 1 && changed[0] > 1, `${label}: the practice run changes the loss of one step after the first`);
  assert.deepEqual(e.spikes, changed, `${label}: and that is its one spike`);
  assert.ok(below([5n, 2n], e.run[changed[0] - 1]), `${label}: above the scale`);
  assert.ok(same(e.mean(e.run, changed[0] - 1), e.right[changed[0] - 2]) && built.steps[changed[0] - 2].corrected === built.practice.before, `${label}: the ring falls on the average before it`);
  const { alarms } = e;
  assert.ok(alarms.length >= 2 && alarms.every((step, index) => step === alarms[0] + index), `${label}: against the curve from 0 the steps named are spikes, and no others`);
};
// The eight captions, written here from the exact values.
const captionsFor = (input) => {
  const e = exactOf(input);
  const [spike] = e.spikes;
  return [
    `The loss of the first 12 steps of a run. It goes up at ${upsOf(e.losses)} of the 11 steps, and still falls, from ${rounded(e.losses[0], 2)} to ${rounded(e.losses[11], 2)}.`,
    `As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is ${rounded(e.old[0], 2)}.`,
    `Step by step it climbs toward the loss, and after 12 steps it is ${rounded(e.old[11], 2)}. It rose at ${upsOf(e.old)} of 11 steps, while the loss fell.`,
    `Why: the 0 it started from still fills part of the average. Real losses fill ${percentOf(e.share[0])} of it after 1 step, ${percentOf(e.share[5])} after 6, and ${percentOf(e.share[11])} after 12.`,
    `So divide by the share that is filled. After 1 step, ${rounded(e.old[0], 3)} divided by ${rounded(e.share[0], 3)} is ${rounded(e.right[0], 2)}: the first loss itself.`,
    `The corrected curve goes from ${rounded(e.right[0], 2)} to ${rounded(e.right[11], 2)}. It falls as the loss does, and rises at ${upsOf(e.right)} of 11 steps.`,
    `With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step ${untilOf(0.9)}. With a beta of ${input.betas[1]}, until step ${untilOf(input.betas[1])}.`,
    `Practice variation: a loss of ${rounded(e.run[spike - 1], 2)} at step ${spike}, against an average of ${rounded(e.mean(e.run, spike - 1), 2)} before it, is a spike. Against the curve from 0, steps ${e.alarms[0]} to ${e.alarms.at(-1)} would all be spikes.`,
  ];
};
const INK = '#e9edf6';
const DIM = '#9aa5bd';
// Every text of the finished picture, written here from the exact values: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const e = exactOf(input);
  const [spike] = e.spikes;
  const value = ([a, b]) => Number(a) / Number(b);
  const end = xOf(11) + 12;
  const out = [['a moving average that starts at 0, and one that is right from the first step', LEFT, 30, INK]];
  for (const mark of [0, 0.5, 1, 1.5, 2, 2.5]) out.push([mark.toFixed(1), 40, yOf(mark) + 4, DIM]);
  out.push([rounded(e.losses[11], 2), end, yOf(value(e.losses[11])) + 4, COLOR.loss], [rounded(e.old[11], 2), end, yOf(value(e.old[11])) + 4, COLOR.amber],
    [rounded(e.right[11], 2), end, yOf(value(e.right[11])) + 4, COLOR.green], ['the share of the average that real losses have filled', xOf(0) - 10, 326, COLOR.share]);
  e.share.forEach((share, index) => out.push([String(index + 1), xOf(index), BAR_Y + 15, DIM], [percentOf(share), xOf(index), BAR_Y - BAR_H * value(share) - 4, COLOR.share]));
  out.push(['step', 40, BAR_Y + 15, DIM], [`${rounded(e.run[spike - 1], 2)}, above this scale`, xOf(spike - 1) + 8, 58, COLOR.teal],
    ['the loss of each step', PANEL + 20, 70, DIM], ['the average as shipped', PANEL + 20, 92, DIM], ['the corrected average', PANEL + 20, 114, DIM], ['step 12 of 12', PANEL, 160, INK],
    ['loss', PANEL, 184, DIM], [rounded(e.losses[11], 2), PANEL + 200, 184, COLOR.loss], ['as shipped', PANEL, 204, DIM], [rounded(e.old[11], 2), PANEL + 200, 204, COLOR.amber],
    ['filled', PANEL, 224, DIM], [percentOf(e.share[11]), PANEL + 200, 224, COLOR.share], ['corrected', PANEL, 244, DIM], [rounded(e.right[11], 2), PANEL + 200, 244, COLOR.green],
    ['as shipped, divided by filled', PANEL, 262, DIM],
    [`as shipped the curve rises at ${upsOf(e.old)} of 11 steps, from ${rounded(e.old[0], 2)} to ${rounded(e.old[11], 2)}, while the loss falls`, LEFT, BOTTOM.climbed, COLOR.red],
    [`corrected, it goes from ${rounded(e.right[0], 2)} to ${rounded(e.right[11], 2)}, and rises at ${upsOf(e.right)} of 11 steps`, LEFT, BOTTOM.fell, COLOR.green],
    [`from 0, the curve is more than 5% too low until step ${untilOf(0.9)} with a beta of 0.9, and until step ${untilOf(input.betas[1])} with ${input.betas[1]}`, LEFT, BOTTOM.howlong, INK],
    [`practice: step ${spike} has a loss of ${rounded(e.run[spike - 1], 2)} against an average of ${rounded(e.mean(e.run, spike - 1), 2)} before it: a spike`, LEFT, BOTTOM.spike, COLOR.amber]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 0.01) && within(y, want[index][2], 0.01), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step, and while the share the curve from 0 has to reach is named, every text that is shown keeps
// on the canvas, and no two touch.
const keepsApart = (replay, what) => {
  const named = beatIn(replay, 'howlong');
  for (const [moment, when] of [...replay.timeline.beats.map((beat) => [beat.start + beat.duration - 1e-6, `the end of ${beat.kind}`]), [named.start + 2, 'the share named']]) {
    const still = drawnFor(replay, moment).texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what}, ${when}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, ${when}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// A ring that closes in on a box and is gone before its step ends, and a text that drops into place, in a further input.
const closesInFor = (replay, kind, color, box, what) => {
  const widths = framesIn(replay, kind).map(([, drawn]) => ringsOf(drawn, color, box)[0]).filter(Boolean).map((ringed) => ringed.box[2] - ringed.box[0]);
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths.at(-1), box[2]), `${what} is seen closing in`);
  const beat = beatIn(replay, kind);
  assert.equal(ringsOf(drawnFor(replay, beat.start + beat.duration - 0.01), color, box).length, 0, `${what} is gone before the step ends`);
};
const dropsInFor = (replay, match, kind, what, rest) => {
  const ys = framesIn(replay, kind).map(([, drawn]) => drawn.texts.find((each) => match(each) && each.alpha > 0)).filter(Boolean).map((item) => item.y);
  rising(ys, what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest - DROP, 1) && near(ys.at(-1), rest), `${what} drops ${DROP} px into place`);
};

const PUBLISHED = [
  "The loss of the first 12 steps of a run. It goes up at 5 of the 11 steps, and still falls, from 2.31 to 1.90.",
  "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.23.",
  "Step by step it climbs toward the loss, and after 12 steps it is 1.49. It rose at 11 of 11 steps, while the loss fell.",
  "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
  "So divide by the share that is filled. After 1 step, 0.231 divided by 0.100 is 2.31: the first loss itself.",
  "The corrected curve goes from 2.31 to 2.08. It falls as the loss does, and rises at 1 of 11 steps.",
  "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.99, until step 299.",
  "Practice variation: a loss of 5.20 at step 7, against an average of 2.23 before it, is a spike. Against the curve from 0, steps 2 to 7 would all be spikes.",
];
const PUBLISHED_TEXTS = [
  ["a moving average that starts at 0, and one that is right from the first step",28,30,"#e9edf6"],
  ["0.0",40,304,"#9aa5bd"],
  ["0.5",40,259,"#9aa5bd"],
  ["1.0",40,214,"#9aa5bd"],
  ["1.5",40,169,"#9aa5bd"],
  ["2.0",40,124,"#9aa5bd"],
  ["2.5",40,79,"#9aa5bd"],
  ["1.90",596,133,"#8696b8"],
  ["1.49",596,169.513,"#f0b94b"],
  ["2.08",596,116.584,"#62d98a"],
  ["the share of the average that real losses have filled",90,326,"#b78cff"],
  ["1",100,405,"#9aa5bd"],
  ["10%",100,380,"#b78cff"],
  ["2",144,405,"#9aa5bd"],
  ["19%",144,374.6,"#b78cff"],
  ["3",188,405,"#9aa5bd"],
  ["27%",188,369.74,"#b78cff"],
  ["4",232,405,"#9aa5bd"],
  ["34%",232,365.366,"#b78cff"],
  ["5",276,405,"#9aa5bd"],
  ["41%",276,361.43,"#b78cff"],
  ["6",320,405,"#9aa5bd"],
  ["47%",320,357.884,"#b78cff"],
  ["7",364,405,"#9aa5bd"],
  ["52%",364,354.698,"#b78cff"],
  ["8",408,405,"#9aa5bd"],
  ["57%",408,351.83,"#b78cff"],
  ["9",452,405,"#9aa5bd"],
  ["61%",452,349.244,"#b78cff"],
  ["10",496,405,"#9aa5bd"],
  ["65%",496,346.922,"#b78cff"],
  ["11",540,405,"#9aa5bd"],
  ["69%",540,344.828,"#b78cff"],
  ["12",584,405,"#9aa5bd"],
  ["72%",584,342.944,"#b78cff"],
  ["step",40,405,"#9aa5bd"],
  ["5.20, above this scale",372,58,"#5fd4d0"],
  ["the loss of each step",684,70,"#9aa5bd"],
  ["the average as shipped",684,92,"#9aa5bd"],
  ["the corrected average",684,114,"#9aa5bd"],
  ["step 12 of 12",664,160,"#e9edf6"],
  ["loss",664,184,"#9aa5bd"],
  ["1.90",864,184,"#8696b8"],
  ["as shipped",664,204,"#9aa5bd"],
  ["1.49",864,204,"#f0b94b"],
  ["filled",664,224,"#9aa5bd"],
  ["72%",864,224,"#b78cff"],
  ["corrected",664,244,"#9aa5bd"],
  ["2.08",864,244,"#62d98a"],
  ["as shipped, divided by filled",664,262,"#9aa5bd"],
  ["as shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49, while the loss falls",28,426,"#e2606c"],
  ["corrected, it goes from 2.31 to 2.08, and rises at 1 of 11 steps",28,442,"#62d98a"],
  ["from 0, the curve is more than 5% too low until step 29 with a beta of 0.9, and until step 299 with 0.99",28,458,"#e9edf6"],
  ["practice: step 7 has a loss of 5.20 against an average of 2.23 before it: a spike",28,474,"#f0b94b"],
];
const PUBLISHED_DIGEST = 'c6e3abc5598c488f6f892dc98dba75646522c1d5db2f468253bab1f8deb28221';
const FURTHER_CAPTIONS = [
  [
    "The loss of the first 12 steps of a run. It goes up at 3 of the 11 steps, and still falls, from 1.62 to 1.21.",
    "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.16.",
    "Step by step it climbs toward the loss, and after 12 steps it is 0.98. It rose at 11 of 11 steps, while the loss fell.",
    "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
    "So divide by the share that is filled. After 1 step, 0.162 divided by 0.100 is 1.62: the first loss itself.",
    "The corrected curve goes from 1.62 to 1.37. It falls as the loss does, and rises at 0 of 11 steps.",
    "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.95, until step 59.",
    "Practice variation: a loss of 3.40 at step 3, against an average of 1.58 before it, is a spike. Against the curve from 0, steps 2 to 5 would all be spikes.",
  ],
  [
    "The loss of the first 12 steps of a run. It goes up at 4 of the 11 steps, and still falls, from 2.21 to 1.97.",
    "As shipped, the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.22.",
    "Step by step it climbs toward the loss, and after 12 steps it is 1.51. It rose at 11 of 11 steps, while the loss fell.",
    "Why: the 0 it started from still fills part of the average. Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12.",
    "So divide by the share that is filled. After 1 step, 0.221 divided by 0.100 is 2.21: the first loss itself.",
    "The corrected curve goes from 2.21 to 2.10. It falls as the loss does, and rises at 1 of 11 steps.",
    "With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.999, until step 2995.",
    "Practice variation: a loss of 7.85 at step 6, against an average of 2.19 before it, is a spike. Against the curve from 0, steps 2 to 6 would all be spikes.",
  ],
];
test('the further inputs replay what the Python solution traces, and every value is what its exact fractions give', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another run than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.losses.join(' '), input.betas[1], built.rises.loss, built.steps.at(-1).corrected, built.practice.spikes[0],
    built.practice.loss, built.practice.alarms.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.trace, replay.label);
  // The fine-tune's loss goes up at 3 of the 11 steps; as shipped its curve climbs from 0.16 to 0.98, and corrected it
  // goes from 1.62 to 1.37 and rises at none of them; with a beta of 0.95 the curve from 0 is too low until step 59; its
  // spike of 3.40 at step 3 stands against an average of 1.58, and against the curve from 0 steps 2 to 5 would all be
  // spikes. The pretraining run's loss goes up at 4; its curve as shipped climbs from 0.22 to 1.51, and corrected it goes
  // from 2.21 to 2.10 and rises once; with 0.999, until step 2995; its spike of 7.85 at step 6 stands against 2.19, and
  // against the curve from 0 steps 2 to 6 would all be spikes.
  assert.deepEqual(further().map(({ trace: built }) => [built.rises, ['shipped', 'corrected'].flatMap((key) => [0, 11].map((index) => twoOf(built.steps[index][key]))),
    built.until.map((row) => row.step), built.practice]), [
    [{ loss: 3, shipped: 11, corrected: 0, of: 11 }, ['0.16', '0.98', '1.62', '1.37'], [29, 59], { factor: 2, spikes: [3], loss: '3.40', before: '1.5832', alarms: [2, 3, 4, 5] }],
    [{ loss: 4, shipped: 11, corrected: 1, of: 11 }, ['0.22', '1.51', '2.21', '2.10'], [29, 2995], { factor: 2, spikes: [6], loss: '7.85', before: '2.1901', alarms: [2, 3, 4, 5, 6] }],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its exact values give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its exact values give");
});

test('each further input: each curve is drawn step by step, nothing is said of a curve before it is complete, and nothing is taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const now = replay.at(t);
      const where = `${label} at ${t.toFixed(2)}`;
      for (const key of ['dot', 'old', 'bar', 'right']) {
        for (let index = 1; index < now.steps.length; index += 1) assert.ok(now.steps[index - 1][key] >= now.steps[index][key], `${key} one step after the other, ${where}`);
      }
      now.steps.forEach((step) => {
        if (step.old > 0) assert.equal(step.dot, 1, `a loss is on show before its average, ${where}`);
        if (step.bar > 0) assert.equal(step.old, 1, `the curve as shipped is complete before the shares, ${where}`);
        if (step.right > 0) assert.ok(step.bar === 1 && now.steps.every((other) => other.bar === 1), `the shares are complete before a corrected value, ${where}`);
      });
      if (now.steps[0].old > 0) assert.equal(now.zero, 1, `the curve as shipped starts from its 0, ${where}`);
      if (now.climbed > 0) assert.ok(now.steps.every((step) => step.old === 1), `the rises are counted when the curve is complete, ${where}`);
      if (now.fell > 0) assert.ok(now.steps.every((step) => step.right === 1), where);
      if (now.howlong > 0) assert.equal(now.fell, 1, where);
      if (now.spike > 0) assert.equal(now.howlong, 1, where);
      const key = { intro: 'dot', start: 'old', climb: 'old', share: 'bar', divide: 'right', corrected: 'right' }[now.beat];
      const reached = key ? now.steps.filter((step) => step[key] > 0).length : now.steps.length;
      assert.equal(now.focus, Math.max(0, reached - 1), `the panel follows the picture, ${where}`);
      const values = [now.zero, now.climbed, now.shareTitle, now.fell, now.howlong, now.spike, now.rise, now.spikeLabel, ...now.steps.flatMap((step) => [step.dot, step.old, step.bar, step.right])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, where);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back, ${where}`));
      before = values;
    }
    assert.ok(replay.at(0).steps.every((step) => step.dot === 0 && step.old === 0 && step.bar === 0 && step.right === 0), label);
    const divide = replay.at(beatIn(replay, 'divide').start + 2.6);
    assert.deepEqual([divide.focus, divide.steps[0].right, divide.steps[1].right], [0, 1, 0], `${label}: the first corrected value has a step to itself`);
  }
});

test('each further input: each text is written as solid as the part of the picture it tells of, and not before it is there', () => {
  for (const replay of further()) {
    const { label } = replay;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      const drawn = drawnFor(replay, t);
      const where = `${label} at ${t.toFixed(2)}`;
      const [first, last] = [now.steps[0], now.steps.at(-1)];
      const within = now.within && now.within.draw > 0 && now.within.gone < 1 ? (1 - now.within.gone) * ease(now.within.draw) : 0;
      const told = {
        end: { [COLOR.loss]: last.dot, [COLOR.amber]: last.old, [COLOR.green]: last.right },
        panel: { 160: first.dot, 184: first.dot, 204: first.old, 224: first.bar, 244: first.right, 262: first.right },
        bottom: { [COLOR.red]: now.climbed, [COLOR.green]: now.fell, [INK]: now.howlong, [COLOR.amber]: now.spike },
      };
      // How solid each text is to be: the labels at the end of the curves as their last points, each row of the panel
      // as the first step of what it holds, the lines at the bottom as their results, each share as its bar, the title
      // of the bars, the label of the spike and of the share to reach as they come in; the rest is always there.
      const wanted = (item) => {
        if (near(item.x, xOf(11) + 12)) return told.end[item.color];
        if (item.x >= PANEL && item.y >= 160 && item.y <= 262) return told.panel[item.y];
        if (item.x === LEFT && item.y > BAR_Y) return told.bottom[item.color];
        if (item.color === COLOR.teal) return now.spike * now.spikeLabel;
        if (item.text.endsWith('filled: within 5%')) return within;
        if (item.text === 'the share of the average that real losses have filled') return now.shareTitle;
        if (item.color === COLOR.share) return now.steps[Math.round((item.x - xOf(0)) / (xOf(1) - xOf(0)))].bar;
        return 1;
      };
      for (const item of drawn.texts) {
        const alpha = wanted(item);
        assert.ok(alpha > 0 && near(item.alpha, alpha), `"${item.text}" is written ${item.alpha.toFixed(3)} solid, where what it tells of is ${Number(alpha).toFixed(3)}, ${where}`);
      }
      const on = (values) => values.filter((value) => value > 0).length;
      const count = 23 + on(Object.values(told.end)) + on([first.dot]) * 3 + on([first.old]) * 2 + on([first.bar]) * 2 + on([first.right]) * 3
        + on([now.shareTitle, within, now.spike * now.spikeLabel, ...now.steps.map((step) => step.bar)]) + on(Object.values(told.bottom));
      assert.equal(drawn.texts.length, count, `every text whose part of the picture is there is written, ${where}`);
    }
  }
});

test('each further input: the losses drop into their places one after another', () => {
  for (const replay of further()) {
    const firsts = replay.trace.steps.map((step, index) => {
      const ys = [];
      let first = null;
      for (const [t, drawn] of framesIn(replay, 'intro')) {
        const found = dotsOf(drawn, COLOR.loss, 3).find(({ at: point, alpha }) => near(point[0], xOf(index)) && alpha > 0);
        if (found) { ys.push(found.at[1]); first ??= t; }
      }
      rising(ys, `${replay.label}: the loss of step ${step.step}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], yOf(Number(step.loss)) - DROP, 1) && near(ys.at(-1), yOf(Number(step.loss))), `${replay.label}: the loss of step ${step.step} is seen dropping into place`);
      return first;
    });
    rising(firsts, `${replay.label}: the losses come in order`);
    assert.equal(new Set(firsts).size, replay.trace.steps.length, replay.label);
  }
});

test('each further input: the average as shipped steps out of its 0, each point travelling straight from the point before to its place, its piece of the curve behind it', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const places = [0, ...built.steps.map((step) => Number(step.shipped))].map((value, k) => [xOf(k - 1), yOf(value)]);
    const zero = framesIn(replay, 'start').map(([, drawn]) => dotsOf(drawn, COLOR.amber, 3.5).find(({ at: point, alpha }) => near(point[0], xOf(-1)) && alpha > 0)).filter(Boolean).map(({ at: point }) => point[1]);
    rising(zero, `${label}: the 0`);
    assert.ok(distinct(zero) >= 5 && near(zero[0], yOf(0) - DROP, 1) && near(zero.at(-1), yOf(0)), `${label}: the 0 drops into place first`);
    built.steps.forEach((step, index) => {
      const [from, to] = [places[index], places[index + 1]];
      const shares = [];
      for (const [, drawn] of framesIn(replay, index === 0 ? 'start' : 'climb')) {
        for (const { at: point } of dotsOf(drawn, COLOR.amber, 3.5).filter(({ at: dot }) => dot[0] > from[0] + 1e-6 && dot[0] < to[0] - 1e-6)) {
          const share = (point[0] - from[0]) / (to[0] - from[0]);
          assert.ok(near(point[1], from[1] + (to[1] - from[1]) * share, 1e-6), `${label}: the point of step ${step.step} keeps to the straight way from the point before`);
          assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], from[0]) && near(item.box[2], point[0])
            && near(item.box[1], Math.min(from[1], point[1])) && near(item.box[3], Math.max(from[1], point[1]))), `${label}: its piece of the curve follows it`);
          shares.push(share);
        }
      }
      rising(shares, `${label}: the point of step ${step.step}`);
      assert.ok(distinct(shares.map((share) => share * 100)) >= 5 && shares[0] < 0.2 && shares.at(-1) > 0.8, `${label}: the point of step ${step.step} is seen travelling`);
      assert.ok(to[1] < from[1], `${label}: and every step climbs`);
    });
  }
});

test('each further input: the shares grow as bars, each with its percentage riding its top', () => {
  for (const replay of further()) {
    replay.trace.steps.forEach((step, index) => {
      const heights = [];
      for (const [, drawn] of framesIn(replay, 'share')) {
        const bar = drawn.rects.find((item) => item.color === COLOR.share && near(item.x, xOf(index) - 10));
        if (!bar) continue;
        const share = drawn.texts.find((item) => item.text === percent(step.filled) && near(item.x, xOf(index)));
        assert.ok(share && near(share.y, bar.y - 4, 1e-6), `${replay.label}: the share of step ${step.step} rides the top of its bar`);
        assert.ok(near(bar.y + bar.h, BAR_Y, 1e-6), `${replay.label}: the bar stands on the axis`);
        heights.push(bar.h);
      }
      rising(heights, `${replay.label}: the bar of step ${step.step}`);
      assert.ok(distinct(heights) >= 5 && near(heights.at(-1), BAR_H * Number(step.filled), 1e-6), `${replay.label}: the bar of step ${step.step} is seen growing to ${percent(step.filled)}`);
    });
    dropsInFor(replay, (item) => item.text === 'the share of the average that real losses have filled', 'share', `${replay.label}: the title of the bars`, 326);
  }
});

test('each further input: the first division rings the share and the value it divides, and lifts the corrected point straight up out of that value to the first loss', () => {
  for (const replay of further()) {
    const { label } = replay;
    const first = replay.trace.steps[0];
    const ys = [];
    for (const [, drawn] of framesIn(replay, 'divide')) {
      for (const { at: point, alpha } of dotsOf(drawn, COLOR.green, 3.5)) {
        if (alpha <= 0) continue;
        assert.ok(near(point[0], xOf(0)), `${label}: straight up`);
        ys.push(point[1]);
      }
    }
    rising(ys.map((y) => -y), `${label}: the corrected point`);
    assert.ok(distinct(ys) >= 8 && near(ys[0], yOf(Number(first.shipped)), 1) && near(ys.at(-1), yOf(Number(first.corrected))), `${label}: it is seen rising from the value as shipped to the corrected value`);
    assert.equal(twoOf(first.corrected), first.loss, `${label}: which is the first loss itself`);
    const height = BAR_H * Number(first.filled);
    closesInFor(replay, 'divide', COLOR.share, [xOf(0) - 15, BAR_Y - height - 18, 30, height + 21], `${label}: the ring around the share it divides by`);
    closesInFor(replay, 'divide', COLOR.amber, [xOf(0) - 6, yOf(Number(first.shipped)) - 6, 12, 12], `${label}: the ring on the value it divides`);
  }
});

test('each further input: each corrected point rises straight up out of the amber point it divides, one after another, its piece of the curve behind it', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const firsts = built.steps.slice(1).map((step, k) => {
      const index = k + 1;
      const previous = [xOf(index - 1), yOf(Number(built.steps[index - 1].corrected))];
      const ys = [];
      let first = null;
      for (const [t, drawn] of framesIn(replay, 'corrected')) {
        const found = dotsOf(drawn, COLOR.green, 3.5).find(({ at: point, alpha }) => near(point[0], xOf(index)) && alpha > 0);
        if (!found) continue;
        ys.push(found.at[1]);
        first ??= t;
        assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && near(item.box[0], previous[0]) && near(item.box[2], xOf(index))
          && near(item.box[1], Math.min(previous[1], found.at[1]), 1e-6) && near(item.box[3], Math.max(previous[1], found.at[1]), 1e-6)), `${label}: the piece to step ${step.step} follows its point`);
      }
      rising(ys.map((y) => -y), `${label}: the corrected point of step ${step.step}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], yOf(Number(step.shipped)), 2) && near(ys.at(-1), yOf(Number(step.corrected))), `${label}: the corrected point of step ${step.step} is seen rising out of the value as shipped`);
      return first;
    });
    rising(firsts, `${label}: the points rise in order`);
    assert.equal(new Set(firsts).size, built.steps.length - 1, label);
  }
});

test('each further input: how long the curve from 0 stays too low: the share it has to reach is drawn across the bars, none of which reach it, and then it leaves', () => {
  for (const replay of further()) {
    const { label, trace: built, data: input } = replay;
    const level = BAR_Y - BAR_H * (1 - input.tolerance);
    const lengths = [];
    let labelled = false;
    for (const [, drawn] of framesIn(replay, 'howlong')) {
      const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.share && near(item.box[1], level) && near(item.box[3], level) && item.alpha > 0);
      if (line) { assert.ok(near(line.box[0], xOf(0) - 14), `${label}: from the first bar`); lengths.push(line.box[2] - line.box[0]); }
      labelled ||= drawn.texts.some((item) => item.text === '95% filled: within 5%' && item.alpha > 0);
    }
    rising(lengths, `${label}: the line`);
    assert.ok(distinct(lengths) >= 8 && near(lengths.at(-1), xOf(11) + 14 - (xOf(0) - 14)), `${label}: it is seen drawn across every bar`);
    assert.ok(labelled, `${label}: it names the share it stands for`);
    assert.ok(built.steps.every((step) => Number(step.filled) < 1 - input.tolerance), `${label}: no bar reaches it`);
    const beat = beatIn(replay, 'howlong');
    assert.equal(drawnFor(replay, beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.share).length, 0, `${label}: it is gone before the step ends`);
    dropsInFor(replay, (item) => item.text.startsWith('from 0, the curve is more than 5% too low'), 'howlong', `${label}: the line at the bottom`, BOTTOM.howlong);
  }
});

test("each further input: the practice loss shoots up off the scale from where the run's own loss stands, and a ring marks the average before it", () => {
  for (const replay of further()) {
    const { label, trace: built, data: input } = replay;
    const index = built.practice.spikes[0] - 1;
    assert.ok(input.run.every((value, place) => (place === index ? value !== input.losses[place] : value === input.losses[place])), `${label}: the practice run differs from the run only at that step`);
    const tops = framesIn(replay, 'practice').map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.teal && near(item.x, xOf(index) - 1) && item.alpha > 0)).filter(Boolean).map((mark) => mark.y);
    rising(tops.map((y) => -y), `${label}: the spike`);
    assert.ok(distinct(tops) >= 8 && near(tops[0], yOf(Number(built.steps[index].loss)) - 11, 1) && near(tops.at(-1), SPIKE_TOP), `${label}: it is seen shooting up from the run's own loss`);
    assert.ok(SPIKE_TOP < yOf(2.5) && Number(built.practice.loss) > 2.5, `${label}: to above the scale, where its loss lies`);
    dropsInFor(replay, (item) => item.text === `${built.practice.loss}, above this scale`, 'practice', `${label}: its label`, 58);
    const before = built.steps[index - 1];
    assert.equal(before.corrected, built.practice.before, `${label}: the ringed point is the average before the spike`);
    closesInFor(replay, 'practice', COLOR.teal, [xOf(index - 1) - 6, yOf(Number(before.corrected)) - 6, 12, 12], `${label}: the ring on the average before it`);
    dropsInFor(replay, (item) => item.text.startsWith('practice: step'), 'practice', `${label}: the line at the bottom`, BOTTOM.spike);
  }
});

test('each further input: the results drop in at the bottom as their curves complete, and the finished picture holds none of the passing marks', () => {
  for (const replay of further()) {
    const { label } = replay;
    dropsInFor(replay, (item) => item.text.startsWith('as shipped the curve rises'), 'climb', `${label}: the rises as shipped`, BOTTOM.climbed);
    dropsInFor(replay, (item) => item.text.startsWith('corrected, it goes from'), 'corrected', `${label}: the corrected curve`, BOTTOM.fell);
    const drawn = drawnFor(replay, replay.timeline.duration);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.share || item.color === COLOR.teal)).length, 0, `${label}: no ring and no line of the share`);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 12, `${label}: the amber strokes are the pieces of its curve`);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, 11, `${label}: the green strokes are the pieces of its curve`);
    assert.equal(drawn.rects.filter((item) => item.color === COLOR.teal)[0].y, SPIKE_TOP, `${label}: the spike stands above the scale`);
  }
});

test('each further input: the numbers in the panel are those of the step the picture has reached, its exact values rounded', () => {
  for (const replay of further()) {
    const { label, trace: built, data: input } = replay;
    const e = exactOf(input);
    built.steps.forEach((step, index) => {
      const moment = index === 0 ? beatIn(replay, 'divide').start + 2.6 : beatIn(replay, 'corrected').start + 0.5 + (index - 1) * 0.28 + 0.26;
      assert.equal(replay.at(moment).focus, index, `${label}: step ${index + 1} is in the panel`);
      const panel = drawnFor(replay, moment).texts.filter((entry) => entry.x >= PANEL && entry.y >= 160 && entry.y <= 244);
      assert.deepEqual(panel.filter((entry) => entry.x === PANEL).map((entry) => entry.text), [`step ${index + 1} of 12`, 'loss', 'as shipped', 'filled', 'corrected'], label);
      assert.deepEqual(panel.filter((entry) => entry.x > PANEL).map((entry) => entry.text), [rounded(e.losses[index], 2), rounded(e.old[index], 2), percentOf(e.share[index]), rounded(e.right[index], 2)],
        `${label}: the values of step ${index + 1}`);
    });
  }
});

test('each further input ends on the picture its run gives, text by text, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// losses, the fine-tune's or the pretraining run's with changes, a path and a value each (GONE takes the name away), or a
// whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's losses", "base": "lesson", "changes": [], "key": null},
  {"name": "the losses of a fine-tune", "base": "finetune", "changes": [], "key": null},
  {"name": "the losses of a pretraining run", "base": "pretrain", "changes": [], "key": null},
  {"name": "an input without its factor", "base": "lesson", "changes": [[["factor"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "lesson", "changes": [[["note"], "noisy"]], "key": "fields"},
  {"name": "an input with a note in place of its tolerance", "base": "lesson", "changes": [[["tolerance"], "@gone@"], [["note"], 0.05]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [[2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "2.31 2.28 2.35", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 0.9, "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "a beta of 0.8", "base": "lesson", "changes": [[["beta"], 0.8]], "key": "beta"},
  {"name": "a beta of 0.95", "base": "lesson", "changes": [[["beta"], 0.95]], "key": "beta"},
  {"name": "a beta of 0.99", "base": "lesson", "changes": [[["beta"], 0.99]], "key": "beta"},
  {"name": "a beta one float above 0.9", "base": "lesson", "changes": [[["beta"], 0.9000000000000001]], "key": "beta"},
  {"name": "a beta written as a text", "base": "lesson", "changes": [[["beta"], "0.9"]], "key": "beta"},
  {"name": "a beta of true", "base": "lesson", "changes": [[["beta"], true]], "key": "beta"},
  {"name": "a beta that is null", "base": "lesson", "changes": [[["beta"], null]], "key": "beta"},
  {"name": "eleven losses", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99]]], "key": "losses"},
  {"name": "thirteen losses", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9, 1.85]]], "key": "losses"},
  {"name": "no losses", "base": "lesson", "changes": [[["losses"], []]], "key": "losses"},
  {"name": "losses written as a text", "base": "lesson", "changes": [[["losses"], "2.31 2.28 2.35 2.19 2.24 2.10 2.15 2.02 2.07 1.96 1.99 1.90"]], "key": "losses"},
  {"name": "losses written as a text of twelve letters", "base": "lesson", "changes": [[["losses"], "abcdefghijkl"]], "key": "losses"},
  {"name": "losses that are null", "base": "lesson", "changes": [[["losses"], null]], "key": "losses"},
  {"name": "losses written as an object", "base": "lesson", "changes": [[["losses"], {"1": 2.31, "2": 2.28, "3": 2.35, "4": 2.19, "5": 2.24, "6": 2.1, "7": 2.15, "8": 2.02, "9": 2.07, "10": 1.96, "11": 1.99, "12": 1.9}]], "key": "losses"},
  {"name": "a third loss of 2.50, the top of the scale", "base": "lesson", "changes": [[["losses", 2], 2.5], [["run", 2], 2.5]], "key": null},
  {"name": "a third loss of 2.51", "base": "lesson", "changes": [[["losses", 2], 2.51], [["run", 2], 2.51]], "key": "loss"},
  {"name": "a last loss of 0", "base": "lesson", "changes": [[["losses", 11], 0], [["run", 11], 0]], "key": "loss"},
  {"name": "a last loss of minus 0", "base": "lesson", "changes": [[["losses", 11], -0.0], [["run", 11], -0.0]], "key": "loss"},
  {"name": "a last loss below 0", "base": "lesson", "changes": [[["losses", 11], -0.5], [["run", 11], -0.5]], "key": "loss"},
  {"name": "a last loss of 0.01, which the limit of each loss lets through and the climb of the curve as shipped does not", "base": "lesson", "changes": [[["losses", 11], 0.01], [["run", 11], 0.01]], "key": "climbs"},
  {"name": "a third loss of three decimals", "base": "lesson", "changes": [[["losses", 2], 2.355], [["run", 2], 2.355]], "key": "loss"},
  {"name": "a third loss written as a text", "base": "lesson", "changes": [[["losses", 2], "2.35"], [["run", 2], "2.35"]], "key": "loss"},
  {"name": "a third loss of true", "base": "lesson", "changes": [[["losses", 2], true], [["run", 2], true]], "key": "loss"},
  {"name": "a third loss that is null", "base": "lesson", "changes": [[["losses", 2], null], [["run", 2], null]], "key": "loss"},
  {"name": "a third loss written as a list", "base": "lesson", "changes": [[["losses", 2], [2.35]], [["run", 2], [2.35]]], "key": "loss"},
  {"name": "a third loss written with 400 digits", "base": "lesson", "changes": [[["losses", 2], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000], [["run", 2], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "loss"},
  {"name": "a third loss written as the integer 2", "base": "lesson", "changes": [[["losses", 2], 2], [["run", 2], 2]], "key": null},
  {"name": "a last loss equal to the first", "base": "lesson", "changes": [[["losses", 11], 2.31], [["run", 11], 2.31]], "key": "falls"},
  {"name": "a last loss above the first", "base": "lesson", "changes": [[["losses", 11], 2.4], [["run", 11], 2.4]], "key": "falls"},
  {"name": "a last loss 0.01 below the first", "base": "lesson", "changes": [[["losses", 11], 2.3], [["run", 11], 2.3]], "key": null},
  {"name": "losses that fall at every step", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.25, 2.22, 2.19, 2.16, 2.13, 2.1, 2.07, 2.04, 2.01, 1.98]], [["run"], [2.31, 2.28, 2.25, 2.22, 2.19, 2.16, 5.2, 2.1, 2.07, 2.04, 2.01, 1.98]]], "key": "rises"},
  {"name": "losses that go up at one step only", "base": "lesson", "changes": [[["losses"], [2.31, 2.28, 2.35, 2.25, 2.22, 2.19, 2.16, 2.13, 2.1, 2.05, 2.0, 1.9]], [["run"], [2.31, 2.28, 2.35, 2.25, 2.22, 2.19, 5.2, 2.13, 2.1, 2.05, 2.0, 1.9]]], "key": null},
  {"name": "a fifth loss of 2.19, the fourth's, where the loss holds still for a step", "base": "lesson", "changes": [[["losses", 4], 2.19], [["run", 4], 2.19]], "key": null},
  {"name": "a tolerance of 0.01", "base": "lesson", "changes": [[["tolerance"], 0.01]], "key": "tolerance"},
  {"name": "a tolerance of 0.06", "base": "lesson", "changes": [[["tolerance"], 0.06]], "key": "tolerance"},
  {"name": "a tolerance written as a text", "base": "lesson", "changes": [[["tolerance"], "5%"]], "key": "tolerance"},
  {"name": "a tolerance that is null", "base": "lesson", "changes": [[["tolerance"], null]], "key": "tolerance"},
  {"name": "one beta", "base": "lesson", "changes": [[["betas"], [0.9]]], "key": "betas"},
  {"name": "three betas", "base": "lesson", "changes": [[["betas"], [0.9, 0.99, 0.999]]], "key": "betas"},
  {"name": "the betas the other way round", "base": "lesson", "changes": [[["betas"], [0.99, 0.9]]], "key": "betas"},
  {"name": "betas whose first is a text", "base": "lesson", "changes": [[["betas"], ["0.9", 0.99]]], "key": "betas"},
  {"name": "betas written as an object", "base": "lesson", "changes": [[["betas"], {"first": 0.9, "second": 0.99}]], "key": "betas"},
  {"name": "betas that are null", "base": "lesson", "changes": [[["betas"], null]], "key": "betas"},
  {"name": "a second beta of 0.901", "base": "lesson", "changes": [[["betas", 1], 0.901]], "key": null},
  {"name": "a second beta of 0.999", "base": "lesson", "changes": [[["betas", 1], 0.999]], "key": null},
  {"name": "a second beta of 0.9, the first", "base": "lesson", "changes": [[["betas", 1], 0.9]], "key": "second beta"},
  {"name": "a second beta of 0.9999", "base": "lesson", "changes": [[["betas", 1], 0.9999]], "key": "second beta"},
  {"name": "a second beta of 0.9995", "base": "lesson", "changes": [[["betas", 1], 0.9995]], "key": "second beta"},
  {"name": "a second beta of 1", "base": "lesson", "changes": [[["betas", 1], 1]], "key": "second beta"},
  {"name": "a second beta of 0.5", "base": "lesson", "changes": [[["betas", 1], 0.5]], "key": "second beta"},
  {"name": "a second beta written as a text", "base": "lesson", "changes": [[["betas", 1], "0.99"]], "key": "second beta"},
  {"name": "a second beta of true", "base": "lesson", "changes": [[["betas", 1], true]], "key": "second beta"},
  {"name": "a second beta that is null", "base": "lesson", "changes": [[["betas", 1], null]], "key": "second beta"},
  {"name": "a factor of 3", "base": "lesson", "changes": [[["factor"], 3]], "key": "factor"},
  {"name": "a factor of 1.5", "base": "lesson", "changes": [[["factor"], 1.5]], "key": "factor"},
  {"name": "a factor written as 2.0", "base": "lesson", "changes": [[["factor"], 2.0]], "key": null},
  {"name": "a factor written as a text", "base": "lesson", "changes": [[["factor"], "2"]], "key": "factor"},
  {"name": "a factor of true", "base": "lesson", "changes": [[["factor"], true]], "key": "factor"},
  {"name": "a factor that is null", "base": "lesson", "changes": [[["factor"], null]], "key": "factor"},
  {"name": "a second loss of 0.23, below the curve as shipped before it", "base": "lesson", "changes": [[["losses", 1], 0.23], [["run", 1], 0.23]], "key": "climbs"},
  {"name": "a climbing run with a second loss of 0.20, where the curve as shipped stays at 0.2000", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.2, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.2, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": "climbs"},
  {"name": "a climbing run with a second loss of 0.21, where the curve as shipped climbs from 0.2000 to 0.2010", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.21, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.21, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": null},
  {"name": "a sixth loss of 0.92, below the curve as shipped before it", "base": "lesson", "changes": [[["losses", 5], 0.92], [["run", 5], 0.92]], "key": "climbs"},
  {"name": "a first loss of 2.28, the second's, where the corrected curve holds still", "base": "lesson", "changes": [[["losses", 0], 2.28], [["run", 0], 2.28]], "key": "moves"},
  {"name": "a first loss of 2.13, where the corrected curve moves by 0.0001 from step 4 to step 5", "base": "lesson", "changes": [[["losses", 0], 2.13], [["run", 0], 2.13]], "key": null},
  {"name": "a first loss of 1.91, where the corrected curve is 2.2050 at step 5", "base": "lesson", "changes": [[["losses", 0], 1.91], [["run", 0], 1.91]], "key": "rounding"},
  {"name": "a first loss of 2.10, where the corrected curve is 2.1649 at step 8", "base": "lesson", "changes": [[["losses", 0], 2.1], [["run", 0], 2.1]], "key": null},
  {"name": "a first loss of 2.12, where the curve as shipped is 1.0351 at step 6", "base": "lesson", "changes": [[["losses", 0], 2.12], [["run", 0], 2.12]], "key": null},
  {"name": "a first loss of 1.95, where the curve as shipped is 0.1950 at step 1", "base": "lesson", "changes": [[["losses", 0], 1.95], [["run", 0], 1.95]], "key": "rounding"},
  {"name": "a first loss of 2.07, where the corrected curve ends at 2.07 too", "base": "lesson", "changes": [[["losses", 0], 2.07], [["run", 0], 2.07]], "key": "corrected falls"},
  {"name": "a first loss of 1.92, where the corrected curve ends above it", "base": "lesson", "changes": [[["losses", 0], 1.92], [["run", 0], 1.92]], "key": "corrected falls"},
  {"name": "a pretraining run whose first loss of 2.10 leaves its corrected curve at 2.10 in two decimals, though it falls in four", "base": "pretrain", "changes": [[["losses", 0], 2.1], [["run", 0], 2.1]], "key": "corrected falls"},
  {"name": "a fine-tune whose corrected curve ends 0.1200 above its loss", "base": "finetune", "changes": [[["losses", 6], 0.94], [["run", 6], 0.94]], "key": null},
  {"name": "a fine-tune whose corrected curve ends 0.1199 above its loss", "base": "finetune", "changes": [[["losses", 5], 0.97], [["run", 5], 0.97]], "key": "ends"},
  {"name": "a last loss of 1.45, where the curve as shipped ends 0.0007 below it", "base": "lesson", "changes": [[["losses", 11], 1.45], [["run", 11], 1.45]], "key": "ends"},
  {"name": "a run of eleven losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 5.2, 2.02, 2.07, 1.96, 1.99]]], "key": "run"},
  {"name": "a run of thirteen losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 5.2, 2.02, 2.07, 1.96, 1.99, 1.9, 1.85]]], "key": "run"},
  {"name": "a run with a text in it", "base": "lesson", "changes": [[["run", 6], "5.20"]], "key": "run"},
  {"name": "a run with true in it", "base": "lesson", "changes": [[["run", 6], true]], "key": "run"},
  {"name": "a run with null in it", "base": "lesson", "changes": [[["run", 6], null]], "key": "run"},
  {"name": "a run with a loss of 400 digits in it", "base": "lesson", "changes": [[["run", 6], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "run"},
  {"name": "a run that is null", "base": "lesson", "changes": [[["run"], null]], "key": "run"},
  {"name": "a run written as a text", "base": "lesson", "changes": [[["run"], "2.31 2.28 2.35 2.19 2.24 2.10 5.20 2.02 2.07 1.96 1.99 1.90"]], "key": "run"},
  {"name": "a run written as an object", "base": "lesson", "changes": [[["run"], {"7": 5.2}]], "key": "run"},
  {"name": "a run that is the losses", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": "changed"},
  {"name": "a run that changes two steps", "base": "lesson", "changes": [[["run", 2], 4.0]], "key": "changed"},
  {"name": "a run that changes the first step", "base": "lesson", "changes": [[["run"], [5.2, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": "changed"},
  {"name": "a spike at step 2", "base": "lesson", "changes": [[["run"], [2.31, 5.0, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 1.9]]], "key": null},
  {"name": "a spike at step 8, the latest that the curve from 0 still takes for one", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 5.0, 2.07, 1.96, 1.99, 1.9]]], "key": null},
  {"name": "a spike at step 9, after the curve from 0 has caught up", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 5.0, 1.96, 1.99, 1.9]]], "key": "alarms"},
  {"name": "a spike at the last step", "base": "lesson", "changes": [[["run"], [2.31, 2.28, 2.35, 2.19, 2.24, 2.1, 2.15, 2.02, 2.07, 1.96, 1.99, 5.0]]], "key": "alarms"},
  {"name": "a spike of 2.50", "base": "lesson", "changes": [[["run", 6], 2.5]], "key": "spike"},
  {"name": "a spike of 2.51, not twice the average before it", "base": "lesson", "changes": [[["run", 6], 2.51]], "key": "spikes"},
  {"name": "a spike below the loss it changes", "base": "lesson", "changes": [[["run", 6], 1.5]], "key": "spike"},
  {"name": "a spike of 99.99", "base": "lesson", "changes": [[["run", 6], 99.99]], "key": null},
  {"name": "a spike of 100", "base": "lesson", "changes": [[["run", 6], 100]], "key": "spike"},
  {"name": "a spike of three decimals", "base": "lesson", "changes": [[["run", 6], 5.205]], "key": "spike"},
  {"name": "a second loss of 1.83, where a spike of 4.34 is 0.000006 from twice the average before it", "base": "lesson", "changes": [[["losses", 1], 1.83], [["run", 1], 1.83], [["run", 6], 4.34]], "key": "tie"},
  {"name": "a fine-tune whose spike of 2.92 is exactly twice the average before it", "base": "finetune", "changes": [[["losses", 0], 1.36], [["run", 0], 1.36], [["run", 2], 2.92]], "key": "tie"},
  {"name": "a pretraining run whose spike of 4.48 is 0.000104 from twice the average before it", "base": "pretrain", "changes": [[["losses", 1], 2.47], [["run", 1], 2.47], [["run", 5], 4.48]], "key": null},
  {"name": "a fourth loss of 2.23, where a spike of 4.48 is 0.000142 from twice the average before it", "base": "lesson", "changes": [[["losses", 3], 2.23], [["run", 3], 2.23], [["run", 6], 4.48]], "key": null},
  {"name": "a spike of 4.46, just below twice the average before it", "base": "lesson", "changes": [[["run", 6], 4.46]], "key": "spikes"},
  {"name": "a spike of 4.47, just above twice the average before it", "base": "lesson", "changes": [[["run", 6], 4.47]], "key": null},
  {"name": "a run with a second spike of its own", "base": null, "input": {"beta": 0.9, "losses": [0.91, 0.89, 0.85, 0.82, 0.88, 1.94, 0.76, 0.8, 0.74, 0.71, 0.75, 0.75], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [0.91, 0.89, 0.85, 0.82, 0.88, 1.94, 0.76, 6.59, 0.74, 0.71, 0.75, 0.75], "factor": 2}, "key": "spikes"},
  {"name": "a run in which the curve from 0 finds the spike alone", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.39, 0.89, 0.89, 0.98, 0.85, 0.78, 1.12, 0.78, 0.96, 0.86, 1.09], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [2.0, 0.39, 7.44, 0.89, 0.98, 0.85, 0.78, 1.12, 0.78, 0.96, 0.86, 1.09], "factor": 2}, "key": "alarms"},
  {"name": "a run whose losses hold a spike of their own at step 4, while the changed loss of step 6 is none", "base": null, "input": {"beta": 0.9, "losses": [2.5, 0.26, 0.26, 1.9, 2.39, 1.43, 1.66, 2.28, 1.63, 1.73, 1.86, 1.4], "tolerance": 0.05, "betas": [0.9, 0.99], "run": [2.5, 0.26, 0.26, 1.9, 2.39, 2.76, 1.66, 2.28, 1.63, 1.73, 1.86, 1.4], "factor": 2}, "key": "spikes"},
  {"name": "a run that climbs after its second step, with the most rises, the widest second beta and a spike of 99.99", "base": null, "input": {"beta": 0.9, "losses": [2.0, 0.26, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65, 1.7, 1.75], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.0, 0.26, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6, 99.99, 1.7, 1.75], "factor": 2}, "key": null},
  {"name": "a run whose spikes against the curve from 0 are steps 11 and 12 alone", "base": null, "input": {"beta": 0.9, "losses": [2.01, 0.37, 0.24, 0.38, 0.25, 0.38, 0.37, 0.33, 0.46, 0.43, 0.89, 1.23], "tolerance": 0.05, "betas": [0.9, 0.999], "run": [2.01, 0.37, 0.24, 0.38, 0.25, 0.38, 0.37, 0.33, 0.46, 0.43, 0.89, 99.99], "factor": 2}, "key": null},
];
const BASES = { lesson: data, finetune: ALTERNATES[0], pretrain: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without its factor": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input with a note besides": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input with a note in place of its tolerance": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input that is a list": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input that is a text": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input that is a number": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "an input that is null": "the input holds exactly beta, losses, tolerance, betas, run and factor",
  "a beta of 0.8": "the beta is 0.8: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta of 0.95": "the beta is 0.95: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta of 0.99": "the beta is 0.99: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta one float above 0.9": "the beta is 0.9000000000000001: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta written as a text": "the beta is \"0.9\": 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta of true": "the beta is true: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "a beta that is null": "the beta is null: 0.9, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars",
  "eleven losses": "the losses are 11: exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "thirteen losses": "the losses are 13: exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "no losses": "the losses are 0: exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "losses written as a text": "the losses are \"2.31 2.28 2.35 2.19 2.24 2.10 2.15 2.02 2.07 1.96 1.99 1.90\": exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "losses written as a text of twelve letters": "the losses are \"abcdefghijkl\": exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "losses that are null": "the losses are null: exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "losses written as an object": "the losses are {\"1\":2.31,\"2\":2.28,\"3\":2.35,\"4\":2.19,\"5\":2.24,\"6\":2.1,\"7\":2.15,\"8\":2.02,\"9\":2.07,\"10\":1.96,\"11\":1.99,\"12\":1.9}: exactly 12, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts",
  "a third loss of 2.51": "the loss of step 3 is 2.51: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a last loss of 0": "the loss of step 12 is 0: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a last loss of minus 0": "the loss of step 12 is 0: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a last loss below 0": "the loss of step 12 is -0.5: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a last loss of 0.01, which the limit of each loss lets through and the climb of the curve as shipped does not": "as shipped the curve goes from 1.4492 to 1.3053 at step 12: it climbs at every step, as the step says",
  "a third loss of three decimals": "the loss of step 3 is 2.355: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a third loss written as a text": "the loss of step 3 is \"2.35\": a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a third loss of true": "the loss of step 3 is true: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a third loss that is null": "the loss of step 3 is null: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a third loss written as a list": "the loss of step 3 is [2.35]: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a third loss written with 400 digits": "the loss of step 3 is null: a number above 0 and at most 2.5, with at most two decimals, as the scale runs from 0 to 2.5 and the losses are written with two decimals",
  "a last loss equal to the first": "the loss goes from 2.31 at the first step to 2.31 at the last: it falls, as the first step says",
  "a last loss above the first": "the loss goes from 2.31 at the first step to 2.40 at the last: it falls, as the first step says",
  "losses that fall at every step": "the loss goes up at no step: at one step at least, as the first step says it goes up at some of them and still falls",
  "a tolerance of 0.01": "the tolerance is 0.01: 0.05, as the steps say the curve from 0 is more than 5% too low",
  "a tolerance of 0.06": "the tolerance is 0.06: 0.05, as the steps say the curve from 0 is more than 5% too low",
  "a tolerance written as a text": "the tolerance is \"5%\": 0.05, as the steps say the curve from 0 is more than 5% too low",
  "a tolerance that is null": "the tolerance is null: 0.05, as the steps say the curve from 0 is more than 5% too low",
  "one beta": "the betas are [0.9]: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "three betas": "the betas are [0.9,0.99,0.999]: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "the betas the other way round": "the betas are [0.99,0.9]: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "betas whose first is a text": "the betas are [\"0.9\",0.99]: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "betas written as an object": "the betas are {\"first\":0.9,\"second\":0.99}: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "betas that are null": "the betas are null: two, the first the figure's own 0.9, as the step says how long the curve from 0 stays too low with each",
  "a second beta of 0.9, the first": "the second beta is 0.9: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta of 0.9999": "the second beta is 0.9999: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta of 0.9995": "the second beta is 0.9995: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta of 1": "the second beta is 1: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta of 0.5": "the second beta is 0.5: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta written as a text": "the second beta is \"0.99\": above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta of true": "the second beta is true: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a second beta that is null": "the second beta is null: above 0.9 and below 1, with at most three decimals, as the step compares 0.9 with a beta nearer 1, written in full",
  "a factor of 3": "the factor is 3: 2, the practice's own, as the step does not say it",
  "a factor of 1.5": "the factor is 1.5: 2, the practice's own, as the step does not say it",
  "a factor written as a text": "the factor is \"2\": 2, the practice's own, as the step does not say it",
  "a factor of true": "the factor is true: 2, the practice's own, as the step does not say it",
  "a factor that is null": "the factor is null: 2, the practice's own, as the step does not say it",
  "a second loss of 0.23, below the curve as shipped before it": "as shipped the curve goes from 0.2310 to 0.2309 at step 2: it climbs at every step, as the step says",
  "a climbing run with a second loss of 0.20, where the curve as shipped stays at 0.2000": "as shipped the curve goes from 0.2000 to 0.2000 at step 2: it climbs at every step, as the step says",
  "a sixth loss of 0.92, below the curve as shipped before it": "as shipped the curve goes from 0.9292 to 0.9283 at step 6: it climbs at every step, as the step says",
  "a first loss of 2.28, the second's, where the corrected curve holds still": "the corrected curve stays at 2.2800 from step 1 to step 2: it moves at every step, as the step counts the steps at which it rises",
  "a first loss of 1.91, where the corrected curve is 2.2050 at step 5": "the corrected curve is 2.2050 at step 5: no value ends in 50, as halfway between two numbers of two decimals its two decimals would depend on digits the trace does not keep",
  "a first loss of 1.95, where the curve as shipped is 0.1950 at step 1": "as shipped the curve is 0.1950 at step 1: no value ends in 50, as halfway between two numbers of two decimals its two decimals would depend on digits the trace does not keep",
  "a first loss of 2.07, where the corrected curve ends at 2.07 too": "the corrected curve goes from 2.07 to 2.07: it falls, as the step says it falls as the loss does",
  "a first loss of 1.92, where the corrected curve ends above it": "the corrected curve goes from 1.92 to 2.07: it falls, as the step says it falls as the loss does",
  "a pretraining run whose first loss of 2.10 leaves its corrected curve at 2.10 in two decimals, though it falls in four": "the corrected curve goes from 2.10 to 2.10: it falls, as the step says it falls as the loss does",
  "a fine-tune whose corrected curve ends 0.1199 above its loss": "the loss ends at 1.21, the curve as shipped at 0.9543 and the corrected one at 1.3299: at least 0.12 apart, as their labels at the end of the chart are 10.5 px tall and 1 on the scale is 90 px",
  "a last loss of 1.45, where the curve as shipped ends 0.0007 below it": "the loss ends at 1.45, the curve as shipped at 1.4493 and the corrected one at 2.0197: at least 0.12 apart, as their labels at the end of the chart are 10.5 px tall and 1 on the scale is 90 px",
  "a run of eleven losses": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,5.2,2.02,2.07,1.96,1.99]: 12 numbers, the losses with one of them changed",
  "a run of thirteen losses": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,5.2,2.02,2.07,1.96,1.99,1.9,1.85]: 12 numbers, the losses with one of them changed",
  "a run with a text in it": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,\"5.20\",2.02,2.07,1.96,1.99,1.9]: 12 numbers, the losses with one of them changed",
  "a run with true in it": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,true,2.02,2.07,1.96,1.99,1.9]: 12 numbers, the losses with one of them changed",
  "a run with null in it": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,null,2.02,2.07,1.96,1.99,1.9]: 12 numbers, the losses with one of them changed",
  "a run with a loss of 400 digits in it": "the practice run is [2.31,2.28,2.35,2.19,2.24,2.1,null,2.02,2.07,1.96,1.99,1.9]: 12 numbers, the losses with one of them changed",
  "a run that is null": "the practice run is null: 12 numbers, the losses with one of them changed",
  "a run written as a text": "the practice run is \"2.31 2.28 2.35 2.19 2.24 2.10 5.20 2.02 2.07 1.96 1.99 1.90\": 12 numbers, the losses with one of them changed",
  "a run written as an object": "the practice run is {\"7\":5.2}: 12 numbers, the losses with one of them changed",
  "a run that is the losses": "the practice run changes the loss of no step: of exactly one step after the first, as the step shows one spike against the average before it",
  "a run that changes two steps": "the practice run changes the loss of steps 3 and 7: of exactly one step after the first, as the step shows one spike against the average before it",
  "a run that changes the first step": "the practice run changes the loss of step 1: of exactly one step after the first, as the step shows one spike against the average before it",
  "a spike at step 9, after the curve from 0 has caught up": "against the curve from 0 the practice finds the spikes of steps 2, 3, 4, 5, 6, 7 and 9: a run of two steps at least, one after the other, as the step names the first and the last of them and says they would all be spikes",
  "a spike at the last step": "against the curve from 0 the practice finds the spikes of steps 2, 3, 4, 5, 6, 7 and 12: a run of two steps at least, one after the other, as the step names the first and the last of them and says they would all be spikes",
  "a spike of 2.50": "the practice loss of step 7 is 2.5: above 2.5 and below 100, with at most two decimals, as it shoots up off the scale, which ends at 2.5, and the practice tells of one noisy loss, not of a run that diverged",
  "a spike of 2.51, not twice the average before it": "with a factor of 2 the practice finds no spike: exactly one, at step 7, whose loss it changes, as the step tells of one spike",
  "a spike below the loss it changes": "the practice loss of step 7 is 1.5: above 2.5 and below 100, with at most two decimals, as it shoots up off the scale, which ends at 2.5, and the practice tells of one noisy loss, not of a run that diverged",
  "a spike of 100": "the practice loss of step 7 is 100: above 2.5 and below 100, with at most two decimals, as it shoots up off the scale, which ends at 2.5, and the practice tells of one noisy loss, not of a run that diverged",
  "a spike of three decimals": "the practice loss of step 7 is 5.205: above 2.5 and below 100, with at most two decimals, as it shoots up off the scale, which ends at 2.5, and the practice tells of one noisy loss, not of a run that diverged",
  "a second loss of 1.83, where a spike of 4.34 is 0.000006 from twice the average before it": "the loss of step 7 of the practice run, 4.34, is within 0.0001 of 2 times the average before it, 2.1700: whether it is a spike would come down to rounding",
  "a fine-tune whose spike of 2.92 is exactly twice the average before it": "the loss of step 3 of the practice run, 2.92, is within 0.0001 of 2 times the average before it, 1.4600: whether it is a spike would come down to rounding",
  "a spike of 4.46, just below twice the average before it": "with a factor of 2 the practice finds no spike: exactly one, at step 7, whose loss it changes, as the step tells of one spike",
  "a run with a second spike of its own": "with a factor of 2 the practice finds the spikes of steps 6 and 8: exactly one, at step 8, whose loss it changes, as the step tells of one spike",
  "a run in which the curve from 0 finds the spike alone": "against the curve from 0 the practice finds the spikes of step 3: a run of two steps at least, one after the other, as the step names the first and the last of them and says they would all be spikes",
  "a run whose losses hold a spike of their own at step 4, while the changed loss of step 6 is none": "with a factor of 2 the practice finds the spikes of step 4: exactly one, at step 6, whose loss it changes, as the step tells of one spike",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['beta', /^the beta is /],
  ['losses', /^the losses are /],
  ['loss', /^the loss of step \d+ is /],
  ['falls', /^the loss goes from /],
  ['rises', /^the loss goes up at no step/],
  ['tolerance', /^the tolerance is /],
  ['betas', /^the betas are /],
  ['second beta', /^the second beta is /],
  ['factor', /^the factor is /],
  ['climbs', /^as shipped the curve goes from /],
  ['moves', /^the corrected curve stays at /],
  ['rounding', /^(as shipped the curve|the corrected curve) is \S+ at step /],
  ['corrected falls', /^the corrected curve goes from /],
  ['ends', /^the loss ends at /],
  ['run', /^the practice run is /],
  ['changed', /^the practice run changes /],
  ['spike', /^the practice loss of step /],
  ['tie', /^the loss of step \d+ of the practice run/],
  ['spikes', /^with a factor of /],
  ['alarms', /^against the curve from 0 /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these losses cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [118, 118]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Runs drawn at an edge are traced as their exact values give, their captions say what those come to, they finish
    // on the texts that gives, and they keep every text on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, built, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the run comes to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 24, 'Twenty-four inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // The labels at the end of the curves are 10.5 px tall, and 0.12 on the scale is 10.8 px. With a beta of 0.8 the
  // share of step 8, 83%, would stand at 336.07 px, its top 0.43 px into the title of the bars, which ends at 328.31.
  // A thirteenth point of the curve as shipped would come in from 3.8 s into its step to 4.05, after the rises are
  // counted at 3.9, and the labels at the end of the curves would run to 665.2 px, past the panel at 664. A spike of
  // 99.99 at step 12 has its label end at 736.9 px, and 1.5 px above the key.
  assert.ok(within(END_APART / 10000 * UNIT, 10.8, 1e-9) && 10.8 > 10.5);
  const top = BAR_Y - BAR_H * (1 - 0.8 ** 8) - 4 - 0.78 * 10.5;
  assert.ok(within(BAR_Y - BAR_H * (1 - 0.8 ** 8) - 4, 336.07, 0.005) && within(326 + 0.22 * 10.5 - top, 0.43, 0.005) && percent(1 - 0.8 ** 8) === '83%');
  assert.ok(0.5 + 11 * 0.3 < 3.9 && 0.5 + 11 * 0.3 + 0.25 > 3.9 && within(xOf(12) + 12 + 4 * 6.3, 665.2, 1e-9) && PANEL === 664);
  assert.ok(within(xOf(11) + 8 + '99.99, above this scale'.length * 6.3, 736.9, 1e-9) && within(70 - 0.78 * 10.5 - (58 + 0.22 * 10.5), 1.5, 1e-9));
  for (const name of ["the lesson's losses", 'the losses of a fine-tune', 'the losses of a pretraining run', 'a third loss of 2.50, the top of the scale',
    'a third loss written as the integer 2', 'a last loss 0.01 below the first', 'losses that go up at one step only', 'a second beta of 0.901', 'a second beta of 0.999',
    'a factor written as 2.0', 'a first loss of 2.13, where the corrected curve moves by 0.0001 from step 4 to step 5', 'a first loss of 2.10, where the corrected curve is 2.1649 at step 8',
    'a fine-tune whose corrected curve ends 0.1200 above its loss', 'a spike at step 2', 'a spike at step 8, the latest that the curve from 0 still takes for one', 'a spike of 99.99',
    'a pretraining run whose spike of 4.48 is 0.000104 from twice the average before it', 'a spike of 4.47, just above twice the average before it',
    'a run whose spikes against the curve from 0 are steps 11 and 12 alone']) {
    assert.ok(drawn.includes(name), name);
  }
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is a count of rises of at most two digits (the loss and the
  // corrected curve fall, so neither rises at all 11 steps), losses and averages of four characters (none is above
  // 2.50), a second beta of at most five characters and a step of at most four (2995, for 0.999), a spike of at most
  // five characters (99.99) at a step of at most two digits, and spikes against the curve from 0 that end at step 12 at
  // the latest. A trace with each of them at its widest has its captions read at no more than 36.14 characters a second,
  // the practice's the fastest, and no run drawn has a caption longer than it: the pace refuses nothing the other limits
  // let through.
  const late = buildTrace(inputOf(LIMIT_CASES.find((entry) => entry.name === 'a run whose spikes against the curve from 0 are steps 11 and 12 alone')));
  const widest = structuredClone(late);
  Object.assign(widest.rises, { loss: 10, corrected: 10 });
  widest.until[1] = { beta: 0.999, step: 2995 };
  Object.assign(widest.practice, { loss: '99.99', spikes: [12], before: '2.5000', alarms: [10, 11, 12] });
  const wide = buildTimeline(widest).beats;
  const paces = Object.fromEntries(wide.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  assert.equal(Object.keys(paces).sort((a, b) => paces[a] - paces[b]).at(-1), 'practice');
  assert.ok(within(paces.practice, 36.14, 0.005) && paces.practice < PACE, `${paces.practice.toFixed(2)} characters a second`);
  assert.equal(buildTimeline(late).beats.at(-1).caption.length, wide.at(-1).caption.length, 'the run whose spikes are steps 11 and 12 has a practice caption at its longest');
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    replay.timeline.beats.forEach((beat, index) => assert.ok(beat.caption.length <= wide[index].caption.length, `${replay.label}, ${beat.kind}`));
  }
});
