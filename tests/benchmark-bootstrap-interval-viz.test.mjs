// The lesson animation must replay the real bootstrap: the shown resamples are
// rescored from the indices Python drew, the interval and the better share are
// recomputed from Python's two hundred differences, and the result must equal
// the trace the Python suite derives from solution.py. The timeline must be a
// reading pace, and the scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, percentile, roundHalfEven, binsFor, W, H } from '../scenarios/benchmark-bootstrap-interval/visuals/bootstrapModel.js';
import { DROP, CLOSE_IN, COLOR, GRID_X, TILE_X, HIST_X, HIST_W, HIST_BASE, HIST_MAX, cellRect, tileRect, summaryBox, binBox, zeroBox, intervalLabelBox, aboveBox, pct, points } from '../scenarios/benchmark-bootstrap-interval/visuals/bootstrapModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/benchmark-bootstrap-interval/python/fixtures/results.json');
const expected = read('../scenarios/benchmark-bootstrap-interval/python/fixtures/expected-trace.json');
const trace = buildTrace(data, { resamples: expected.resamples, differences: expected.differences });
const timeline = buildTimeline(trace, data);

test('the percentile helper rounds halves to even like Python and reads the nearest rank', () => {
  assert.equal(roundHalfEven(4.5), 4);
  assert.equal(roundHalfEven(5.5), 6);
  assert.equal(roundHalfEven(0.225), 0);
  assert.equal(roundHalfEven(8.775), 9);
  const values = [9, 0, 8, 1, 7, 2, 6, 3, 5, 4];
  assert.equal(percentile(values, 0), 0);
  assert.equal(percentile(values, 50), 4);
  assert.equal(percentile(values, 97.5), 9);
  assert.deepEqual(values, [9, 0, 8, 1, 7, 2, 6, 3, 5, 4], 'the list is not sorted in place');
});

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(trace.resamples.length, 12);
  assert.equal(trace.differences.length, 200);
  assert.deepEqual(trace.interval, { low: -0.12, high: 0.2 });
  assert.equal(trace.includes_zero, true);
  assert.equal(trace.better_fraction, 0.595);
  assert.deepEqual(trace.resamples[0], { indices: expected.resamples[0].indices, old: 20, new: 18, difference: -0.08 });
  assert.throws(() => buildTrace({ ...data, new: data.new.slice(0, 24) }, expected), /one entry per item/);
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'resample')) assert.ok(beat.duration >= 2.4 && beat.duration <= 3, 'about two and a half seconds per shown resample');
  assert.deepEqual(timeline.beats.map((beat) => beat.kind),
    ['intro', 'resample', 'resample', 'resample', 'resample', 'quick', 'fill', 'interval', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene shows the interval and the better share', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['Old right 17 of 25 (68.0%)', 'new right 18 of 25 (72.0%)', 'a +4.0-point gain', 'Resample 1:',
    'old right 20, new right 18, difference -8.0 points', '-12.0 and +20.0 points', 'includes zero', 'not established',
    '32 points wide', '119 of 200 resamples are above zero: 59.5%', 'computed by the Python file']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.completed, 200);
  assert.equal(end.intervalAlpha, 1);
  assert.equal(end.shadeAlpha, 1);
  assert.equal(end.better, 119);
  assert.equal(end.bins.reduce((total, bin) => total + bin.count, 0), 200);
  assert.equal(end.maxCount, 36);
  assert.deepEqual(binsFor(trace.differences).map((bin) => bin.points).slice(0, 3), [-16, -12, -8]);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: the histogram never exceeds the resamples completed, tiles match the shown resample', () => {
  let sawTiles = false;
  let previousCompleted = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.completed >= previousCompleted, `completed never falls at ${t}`);
    previousCompleted = scene.completed;
    assert.equal(scene.bins.reduce((total, bin) => total + bin.count, 0), scene.completed, `histogram total at ${t}`);
    if (scene.current) {
      const drawn = scene.items.reduce((total, item) => total + item.drawn, 0);
      assert.equal(drawn, scene.current.indices.length, `drawn counts at ${t}`);
      assert.ok(scene.current.indices.length <= 25);
      if (scene.current.indices.length > 0) sawTiles = true;
      const shown = trace.resamples[scene.current.number - 1];
      assert.equal(scene.current.difference, shown.difference);
    }
    if (scene.beat === 'intro') assert.equal(scene.completed, 0);
    if (scene.intervalAlpha > 0) assert.ok(scene.completed === 200, 'the interval appears only once every resample is in');
  }
  assert.ok(sawTiles);
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.9, 3.2, 4, 4.8, 5.5, 8.5, 12, 13.5, 14.2, 16, 18, 19.5, 21, 23, 24.5, 26, 27.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, (moment) => sceneAt(timeline, trace, data, moment), drawScene, seconds);
const stepsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const finalBins = (() => { const bins = binsFor(trace.differences); for (const difference of trace.differences) bins.find((bin) => bin.points === Math.round(difference * 100)).count += 1; return bins; })();
const MAX = Math.max(...finalBins.map((bin) => bin.count));
const BIN_W = HIST_W / finalBins.length;
const SCALE = HIST_MAX / MAX;
const binOf = (value) => finalBins.findIndex((bin) => bin.points === Math.round(value * 100));
const summary = [`old right 17 of 25 (${pct(trace.accuracy.old)})`, `new right 18 of 25 (${pct(trace.accuracy.new)})`, `observed difference ${points(trace.accuracy.difference)} points`];
const intervalText = `95% interval ${points(trace.interval.low)} to ${points(trace.interval.high)}`;
const SUMMARY_Y = 320;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[2] - item.box[0] > 8 && item.box[3] - item.box[1] > 8
    && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6)
    && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// Whether a text (six pixels a character, as the QA recorder measures) sits inside a box.
const inside = (item, box) => {
  const width = item.text.length * 6;
  const left = item.align === 'right' ? item.x - width : item.align === 'center' ? item.x - width / 2 : item.x;
  return left >= box[0] && left + width <= box[0] + box[2] && item.y - 8 >= box[1] && item.y <= box[1] + box[3];
};
// The blue bar of a histogram bin, as drawn.
const barOf = (drawn, index) => drawn.rects.find((item) => item.color === COLOR.blue && within(item.x, HIST_X + index * BIN_W + 1) && item.alpha === 0.6);

test('the grid drops in a row at a time and the summary rises in under it; once what shipped is named, rings close on the two accuracies and then on the gain', () => {
  const [intro] = stepsOf('intro');
  const frames = framesOf(intro);
  const rows = [0, 5, 10, 15, 20].map((index) => settles(frames, (item) => item.text === String(index + 1) && item.x < TILE_X, cellRect(index).y + 24, `row ${index / 5 + 1} of the grid`));
  oneWay(rows, 'the rows, top to bottom');
  assert.equal(howMany(rows), 5);
  summary.forEach((line, index) => settles(frames, (item) => item.text === line, SUMMARY_Y + index * 16, `"${line}"`, true));
  const accuracies = closesOn(frames, COLOR.ink, summaryBox(summary, 0, 1), 'the two accuracies');
  const gain = closesOn(frames, COLOR.ink, summaryBox(summary, 2, 2), 'the gain');
  assert.ok(accuracies < gain, 'the accuracies, then the gain');
  assert.ok(sceneAt(timeline, trace, data, accuracies).caption.startsWith('What shipped'), 'once what shipped is named');
  const rest = frames.at(-1)[1].texts;
  summary.slice(0, 2).forEach((line) => assert.ok(inside(rest.find((item) => item.text === line), summaryBox(summary, 0, 1)), `"${line}" inside its ring`));
  assert.ok(inside(rest.find((item) => item.text === summary[2]), summaryBox(summary, 2, 2)), 'the gain inside its ring');
});

test('each shown resample: its tiles drop in as they are drawn, its score drops in, and its bar grows by one in the histogram under a ring in the colour of its sign', () => {
  for (const beat of stepsOf('resample')) {
    const frames = framesOf(beat);
    const { resample } = beat;
    const firsts = [0, 12, 24].map((position) => settles(frames, (item) => item.text === String(resample.indices[position] + 1) && within(item.x, tileRect(position).x + 23) && item.x > GRID_X + 250, tileRect(position).y + 18, `tile ${position + 1} of resample ${beat.number}`));
    oneWay(firsts, 'the tiles, in the order drawn');
    assert.equal(howMany(firsts), 3);
    const scored = settles(frames, (item) => item.text === `difference ${points(resample.difference)} points`, 279, `the score of resample ${beat.number}`);
    assert.ok(scored > firsts.at(-1), 'once every tile is down');
    const index = binOf(resample.difference);
    const count = sceneAt(timeline, trace, data, beat.start + beat.duration - 1e-6).bins[index].count;
    const heights = frames.map(([, drawn]) => barOf(drawn, index)).filter((item) => item && item.h > (count - 1) * SCALE + 1e-9).map((item) => item.h);
    oneWay(heights, `the bar of resample ${beat.number}`);
    assert.ok(howMany(heights) >= 5 && within(heights.at(-1), count * SCALE), `the bar of resample ${beat.number} grows by one, to ${count}`);
    const color = resample.difference > 0 ? COLOR.blue : resample.difference < 0 ? COLOR.red : COLOR.ink;
    const ringed = closesOn(frames, color, binBox(finalBins.length, MAX, index, count), `the bar of resample ${beat.number}`);
    const whole = frames.find(([, drawn]) => { const bar = barOf(drawn, index); return bar && within(bar.h, count * SCALE); })[0];
    assert.ok(ringed > whole, 'once the bar has grown');
  }
  assert.deepEqual(stepsOf('resample').map((beat) => points(beat.resample.difference)), ['-8.0', '+4.0', '+8.0', '+12.0'], 'one below zero, three above, as the narration says');
});

test('the quick resamples: every one of the eight drops its tiles in and grows its bar, one every third of a second', () => {
  const [quick] = stepsOf('quick');
  const frames = framesOf(quick);
  for (let k = 0; k < 8; k += 1) {
    const window = frames.filter(([t]) => t >= quick.start + k * 0.3 - 1e-9 && t < quick.start + (k + 1) * 0.3 - 1e-9);
    const resample = trace.resamples[4 + k];
    const ys = window.map(([, drawn]) => drawn.texts.find((item) => within(item.x, tileRect(0).x + 23) && item.text === String(resample.indices[0] + 1))).filter(Boolean).map((item) => item.y);
    assert.ok(howMany(ys) >= 3 && within(ys.at(-1), tileRect(0).y + 18), `the tiles of resample ${5 + k} drop in`);
    const index = binOf(resample.difference);
    const heights = window.map(([, drawn]) => barOf(drawn, index)).filter(Boolean).map((item) => item.h);
    oneWay(heights, `the bar of resample ${5 + k}`);
    assert.ok(howMany(heights) >= 3, `the bar of resample ${5 + k} grows`);
  }
});

test('the interval: the zero line is drawn down and the bracket opens from its middle out to the two percentiles, the labels come in, and a ring closes on zero inside the bracket', () => {
  const [interval] = stepsOf('interval');
  const frames = framesOf(interval);
  const zeroX = HIST_X + (binOf(0) + 0.5) * BIN_W;
  const ends = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && within(item.box[0], zeroX) && within(item.box[2], zeroX))).filter(Boolean).map((item) => item.box[3]);
  oneWay(ends, 'the zero line');
  assert.ok(howMany(ends) >= 5 && ends[0] < HIST_BASE - HIST_MAX / 2 && within(ends.at(-1), HIST_BASE + 22), 'the zero line is seen drawn down');
  const x0 = HIST_X + (binOf(trace.interval.low) + 0.5) * BIN_W;
  const x1 = HIST_X + (binOf(trace.interval.high) + 0.5) * BIN_W;
  const brackets = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && within(item.box[3], HIST_BASE + 46))).filter(Boolean).map((item) => item.box);
  oneWay(brackets.map((box) => box[2] - box[0]), 'the bracket');
  for (const box of brackets) assert.ok(within((box[0] + box[2]) / 2, (x0 + x1) / 2, 1e-6), 'the bracket opens from its middle');
  assert.ok(howMany(brackets.map((box) => box[2] - box[0])) >= 5 && within(brackets.at(-1)[0], x0) && within(brackets.at(-1)[2], x1), 'the bracket opens out to the two percentiles');
  settles(frames, (item) => item.text === 'zero', HIST_BASE + 33, 'the zero label');
  settles(frames, (item) => item.text === intervalText, HIST_BASE + 61, 'the interval label', true);
  const box = zeroBox(finalBins.length, binOf(0));
  const ringed = closesOn(frames, COLOR.ink, box, 'zero inside the bracket');
  assert.equal(sceneAt(timeline, trace, data, ringed).intervalReach, 1, 'once the bracket is whole');
  assert.ok(inside(frames.at(-1)[1].texts.find((item) => item.text === 'zero'), box) && box[1] < HIST_BASE + 46 && HIST_BASE + 46 < box[1] + box[3], 'the ring holds the zero label and the bracket under it');
  assert.ok(x0 < zeroX && zeroX < x1 && trace.includes_zero, 'zero lies inside the interval');
});

test('the outro: a ring closes on the gain, then on the interval it sits inside', () => {
  const [outro] = stepsOf('outro');
  const frames = framesOf(outro);
  const gain = closesOn(frames, COLOR.ink, summaryBox(summary, 2, 2), 'the gain');
  const box = intervalLabelBox(finalBins.length, binOf(trace.interval.low), binOf(trace.interval.high), intervalText);
  const interval = closesOn(frames, COLOR.amber, box, 'the interval');
  assert.ok(gain < interval, 'the gain, then the interval');
  assert.ok(inside(frames.at(-1)[1].texts.find((item) => item.text === intervalText), box), 'the interval label inside its ring');
  assert.ok(trace.interval.low < trace.accuracy.difference && trace.accuracy.difference < trace.interval.high, 'the gain sits inside the interval');
});

test('the practice: the bars above zero are shaded one after another from the base up, the count follows the shading to 119, and a ring closes on the bars above zero', () => {
  const [practice] = stepsOf('practice');
  const frames = framesOf(practice);
  const above = finalBins.map((bin, index) => [bin, index]).filter(([bin]) => bin.points > 0);
  const shadeOf = (drawn, index) => drawn.rects.find((item) => item.color === COLOR.green && within(item.x, HIST_X + index * BIN_W + 1) && item.alpha === 0.55);
  const firsts = above.map(([bin, index]) => {
    const seen = frames.map(([t, drawn]) => [t, shadeOf(drawn, index)]).filter(([, item]) => item && item.h > 0);
    oneWay(seen.map(([, item]) => item.h), `the shading of ${bin.points}`);
    assert.ok(within(seen.at(-1)[1].h, bin.count * SCALE) && seen.every(([, item]) => within(item.y + item.h, HIST_BASE)), `the shading of ${bin.points} grows from the base to the top of its bar`);
    return seen[0][0];
  });
  oneWay(firsts, 'the shading, bar after bar');
  assert.equal(howMany(firsts), above.length);
  const counts = frames.map(([, drawn]) => drawn.texts.find((item) => item.text.startsWith('above zero:'))).filter(Boolean).map((item) => Number(item.text.split(' ')[2]));
  oneWay(counts, 'the count');
  assert.ok(howMany(counts) >= 5 && counts.at(-1) === 119, 'the count is seen climbing to 119');
  for (const [, drawn] of frames) {
    const text = drawn.texts.find((item) => item.text.startsWith('above zero:'));
    if (!text) continue;
    const shaded = above.reduce((total, [, index]) => total + (shadeOf(drawn, index)?.h || 0) / SCALE, 0);
    assert.equal(Number(text.text.split(' ')[2]), Math.round(shaded), 'the count is what has been shaded');
  }
  assert.equal(frames.at(-1)[1].texts.find((item) => item.text.startsWith('above zero:')).text, `above zero: 119 of 200 (${pct(trace.better_fraction)})`);
  const box = aboveBox(finalBins, MAX);
  const ringed = closesOn(frames, COLOR.green, box, 'the bars above zero');
  assert.ok(Object.values(sceneAt(timeline, trace, data, ringed).shades).every((share) => share === 1), 'once every bar above zero is shaded');
  for (const [bin, index] of above) assert.ok(HIST_X + index * BIN_W >= box[0] && HIST_X + (index + 1) * BIN_W <= box[0] + box[2] && HIST_BASE - bin.count * SCALE >= box[1], `the ring holds the bar of ${bin.points}`);
});

test('every step ends on its own picture: no ring, every bar and shading whole, every text in its place', () => {
  const rests = new Set([36, 62, SUMMARY_Y, SUMMARY_Y + 16, SUMMARY_Y + 32, 259, 279, 140, 160, 311, HIST_BASE + 13, HIST_BASE - HIST_MAX - 10, HIST_BASE + 33, HIST_BASE + 61, HIST_BASE - HIST_MAX - 26].map((y) => y.toFixed(6)));
  for (let index = 0; index < 25; index += 1) { rests.add((cellRect(index).y + 24).toFixed(6)); rests.add((cellRect(index).y + 10).toFixed(6)); rests.add((tileRect(index).y + 18).toFixed(6)); }
  for (const beat of timeline.beats) {
    const moment = beat.start + beat.duration - 1e-6;
    const drawn = drawnAt(moment);
    assert.ok(!drawn.paths.some((item) => item.kind === 'stroke' && item.box[2] - item.box[0] > 8 && item.box[3] - item.box[1] > 8), `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `"${item.text}" in its place at the end of ${beat.kind}`);
    const scene = sceneAt(timeline, trace, data, moment);
    scene.bins.forEach((bin, index) => { const bar = barOf(drawn, index); if (bin.count > 0) assert.ok(within(bar.h, bin.count * SCALE), `the bar of ${bin.points} whole at the end of ${beat.kind}`); });
    assert.ok(Object.values(scene.shades).every((share) => share === 0 || share === 1), `the shading whole or absent at the end of ${beat.kind}`);
  }
});

// After each rest the figure plays another benchmark of twenty-five items,
// carrying the indices and differences Python drew for it. Each must replay
// what the Python solution does; its captions must state its own numbers and a
// verdict that follows its interval, and its zero line, bracket and rings must
// stand where its numbers put them, even when every resample favours the new model.
const alternates = read('../scenarios/benchmark-bootstrap-interval/python/fixtures/alternate-inputs.json').map(({ input, trace: stored }) => {
  const own = buildTrace(input, { resamples: stored.resamples, differences: stored.differences });
  return { input, stored, trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { phrases: ['Old right 14 of 25 (56.0%), new right 21 of 25 (84.0%).',
    'The tempting call: 84.0% beats 56.0%, a +28.0-point gain, so ship it. Whether 25 items settle 28.0 points is for the resamples to say.',
    'old right 14, new right 23, difference +36.0 points.', 'old right 19, new right 19, difference 0.0 points.', 'The remaining 188 resamples',
    'percentiles are +8.0 and +48.0 points: the 95% interval excludes zero, so the 28.0-point gain is established.',
    'A +28.0-point gain sits inside an interval 40 points wide (+8.0 to +48.0), all of it above zero. The point estimate said ship, and the interval agrees.',
    '199 of 200 resamples are above zero: 99.5%. Better on nearly every resample, as the interval said.'],
    absent: /What shipped|not yet|far from certain|cannot settle|\+0\.0/ },
  { phrases: ['Old right 16 of 25 (64.0%), new right 18 of 25 (72.0%).',
    'The tempting call: 72.0% beats 64.0%, a +8.0-point gain, so ship it. 25 items cannot settle 8.0 points on their own.',
    'old right 18, new right 16, difference -8.0 points.', 'old right 17, new right 17, difference 0.0 points.',
    'The remaining 288 resamples, computed by the Python file, fill the histogram: 300 differences in all.',
    'percentiles are -12.0 and +28.0 points: the 95% interval includes zero, so the 8.0-point gain is not established.',
    'The point estimate said ship; the interval says not yet.', '207 of 300 resamples are above zero: 69.0%. More likely better than not, and far from certain.'],
    absent: /What shipped|agrees|nearly every|\+0\.0/ },
];

test('the further inputs replay what the Python solution does, and their captions state their own numbers and the verdict their interval gives', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!FURTHER[index].absent.test(captions), `input ${index + 2} says nothing its interval does not`);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), timeline.beats.map((beat) => beat.kind));
    const end = sceneAt(alt.timeline, alt.trace, alt.input, alt.timeline.duration);
    assert.deepEqual([end.completed, end.total, end.better], [alt.input.resamples, alt.input.resamples, Math.round(alt.trace.better_fraction * alt.input.resamples)]);
  });
});

test('every further input draws its zero line, bracket and rings where its numbers put them, zero left of the bracket when the interval excludes it', () => {
  alternates.forEach((alt, index) => {
    const at = (seconds) => frame(W, H, (moment) => sceneAt(alt.timeline, alt.trace, alt.input, moment), drawScene, seconds);
    const bins = binsFor(alt.trace.differences);
    const binW = HIST_W / bins.length;
    const binAt = (value) => bins.findIndex((bin) => bin.points === Math.round(value * 100));
    assert.ok(binAt(0) >= 0, `input ${index + 2} has a zero bin`);
    const zeroX = HIST_X + (binAt(0) + 0.5) * binW;
    const x0 = HIST_X + (binAt(alt.trace.interval.low) + 0.5) * binW;
    const x1 = HIST_X + (binAt(alt.trace.interval.high) + 0.5) * binW;
    const interval = alt.timeline.beats.find((beat) => beat.kind === 'interval');
    const frames = [];
    for (let t = interval.start; t < interval.start + interval.duration - 1e-6; t += 0.02) frames.push([t, at(t)]);
    const last = at(interval.start + interval.duration - 1e-6);
    frames.push([interval.start + interval.duration - 1e-6, last]);
    assert.ok(last.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.ink && within(item.box[0], zeroX) && within(item.box[3], HIST_BASE + 22)), 'the zero line reaches the base');
    const bracket = last.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && within(item.box[3], HIST_BASE + 46));
    assert.ok(bracket && within(bracket.box[0], x0) && within(bracket.box[2], x1), 'the bracket spans the two percentiles');
    assert.equal(x0 < zeroX && zeroX < x1, alt.trace.includes_zero, `input ${index + 2}: zero ${alt.trace.includes_zero ? 'inside' : 'outside'} the bracket`);
    if (!alt.trace.includes_zero) assert.ok(zeroX < x0, 'zero lies left of the whole interval');
    closesOn(frames, COLOR.ink, zeroBox(bins.length, binAt(0)), `input ${index + 2}'s zero`);
    const label = `95% interval ${points(alt.trace.interval.low)} to ${points(alt.trace.interval.high)}`;
    const text = last.texts.find((item) => item.text === label);
    assert.ok(text && text.x + label.length * 3.3 <= W && text.x - label.length * 3.3 >= HIST_X - 40, `input ${index + 2}'s interval label stays on the canvas`);
    for (const beat of alt.timeline.beats) {
      const end = sceneAt(alt.timeline, alt.trace, alt.input, beat.start + beat.duration - 1e-6);
      assert.equal(end.rings.filter((ring) => ring.gone < 1).length, 0, `no ring left at the end of ${beat.kind}`);
    }
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, t);
      const counted = scene.bins.reduce((total, bin) => total + bin.count, 0);
      assert.equal(counted, scene.completed, `the histogram holds exactly the resamples completed at ${t}`);
      if (scene.current) for (const item of scene.current.indices) assert.ok(item >= 0 && item < 25);
    }
  });
});

test('the histogram range always takes in zero, so the zero line has a bin even when every resample favours the new model', () => {
  assert.deepEqual(binsFor([0.08, 0.2, 0.12]).map((bin) => bin.points), [0, 4, 8, 12, 16, 20]);
  assert.deepEqual(binsFor([-0.12, -0.04]).map((bin) => bin.points), [-12, -8, -4, 0]);
  assert.deepEqual(binsFor(trace.differences).map((bin) => bin.points), binsFor([...trace.differences, 0]).map((bin) => bin.points));
});
