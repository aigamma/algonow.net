// The lesson animation must replay the real comparisons: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, overall, bySlice, onMix, pooledMix, W, H } from '../scenarios/accuracy-by-slice-on-a-common-mix/visuals/sliceAccuracyModel.js';
import { DROP, CLOSE_IN, LIFT, COLOR, LEFT, BASE_Y, FULL_H, BAR_W, PANEL_X, STRIP_X, STRIP_W, STRIP_Y, AXIS_W, POOL, overallX, sliceX, mixX } from '../scenarios/accuracy-by-slice-on-a-common-mix/visuals/sliceAccuracyModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/results.json');
const expected = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const near = (actual, wanted, message) => assert.ok(Math.abs(actual - wanted) < 1e-9, `${message ?? 'value'}: ${actual} is not ${wanted}`);
const { results, mix } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  near(overall(results, 'A'), 0.525, 'overall A');
  near(overall(results, 'B'), 0.675, 'overall B');
  assert.deepEqual([bySlice(results, 'A'), bySlice(results, 'B')], [{ billing: 0.9, outage: 0.4 }, { billing: 0.8, outage: 0.3 }]);
  assert.deepEqual(bySlice([['A', 'x', 1, 2], ['B', 'x', 0, 9], ['A', 'x', 2, 2]], 'A'), { x: 0.75 }, 'two rows for one prompt and slice are added up');
  near(onMix(results, 'A', mix), 0.7, 'A on the mix');
  near(onMix(results, 'B', mix), 0.6, 'B on the mix');
  near(onMix(results, 'A', { billing: 0.25, outage: 0.75 }), overall(results, 'A'), 'the overall accuracy is the accuracy on the own mix');
  for (let tenths = 0; tenths <= 10; tenths += 1) {
    const other = { billing: tenths / 10, outage: 1 - tenths / 10 };
    near(onMix(results, 'A', other) - onMix(results, 'B', other), 0.1, `ahead on a mix of ${tenths} tenths billing`);
  }
  assert.deepEqual(pooledMix(results), { billing: 0.5, outage: 0.5 });
  assert.deepEqual(pooledMix([['A', 'refund', 1, 3], ['B', 'login', 0, 1]]), { refund: 0.75, login: 0.25 });
  assert.throws(() => onMix(results, 'A', { billing: 0.5, outage: 0.3 }), /the shares of the mix must add up to 1/);
  assert.throws(() => onMix(results, 'A', { billing: 0.5, refund: 0.5 }), /prompt A was not run on refund tickets/);
  assert.throws(() => overall(results, 'C'), /prompt C was run on no tickets/);
  assert.throws(() => bySlice([['A', 'billing', 0, 0]], 'A'), /prompt A was run on no billing tickets/);
  assert.throws(() => pooledMix([]), /there are no tickets to take a mix from/);
  assert.equal(results.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'overall', 'slices', 'samples', 'mix', 'verdict', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Prompt A was run on 40 tickets and got 21 right. Prompt B was run on 40 other tickets and got 27 right',
    'What shipped compared those totals: A 52.5%, B 67.5%. B looks better by 15.0 points, so B shipped',
    'On billing tickets A is right 90.0% of the time and B 80.0%. On outage tickets A is right 40.0% of the time and B 30.0%. A is better at both',
    'A was run on 25% billing tickets, which are easy, and B on 75%',
    'on the same mix, 60% billing and 40% outage as in real traffic: A scores 70.0% and B 60.0%',
    'A is ahead by 10.0 points on this mix, and on any other', 'The 15.0 points for B came from the samples, not from the prompt',
    'take it from all 80 tickets that were run. That pooled mix is 50% billing, and on it A scores 65.0% and B 55.0%']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the three charts grow in the order of the story, and the samples come between the second and the third', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const { grow, samples, verdicts, practice } = scene(t);
    if (grow.slices[0] > 0) assert.equal(grow.overall, 1, `the slices follow the totals at ${t}`);
    if (grow.slices[1] > 0) assert.equal(grow.slices[0], 1, `one slice at a time at ${t}`);
    if (samples > 0) assert.equal(grow.slices[1], 1, `the samples follow the slices at ${t}`);
    if (grow.mix > 0) assert.equal(samples, 1, `the common mix follows the samples at ${t}`);
    if (verdicts.slices > 0) assert.equal(grow.slices[1], 1, `at ${t}`);
    if (verdicts.mix > 0) assert.equal(grow.mix, 1, `at ${t}`);
    if (practice > 0) assert.equal(verdicts.mix, 1, `at ${t}`);
  }
  assert.deepEqual(scene(beatOf('intro').start + 2).grow, { overall: 0, slices: [0, 0], mix: 0 });
  assert.equal(scene(beatOf('overall').start + 2.5).grow.overall, 1);
  assert.deepEqual(scene(beatOf('slices').start + 1.5).grow.slices, [1, 0]);
  assert.equal(scene(beatOf('samples').start + 2).samples, 1);
  assert.equal(scene(beatOf('mix').start + 2).grow.mix, 1);
});

test('the bars carry the accuracies of the trace', () => {
  const end = scene(timeline.duration);
  const [a, b] = end.prompts;
  assert.deepEqual([a.name, b.name, end.parts], ['A', 'B', ['billing', 'outage']]);
  assert.deepEqual([a.overall, b.overall, a.onMix, b.onMix, a.onPooled, b.onPooled], [0.525, 0.675, 0.7, 0.6, 0.65, 0.55]);
  assert.deepEqual([a.slices, b.slices], [{ billing: 0.9, outage: 0.4 }, { billing: 0.8, outage: 0.3 }]);
  assert.deepEqual([a.sample, b.sample], [{ billing: 0.25, outage: 0.75 }, { billing: 0.75, outage: 0.25 }]);
  assert.ok(b.overall > a.overall && end.parts.every((part) => a.slices[part] > b.slices[part]) && a.onMix > b.onMix, 'the totals say B, the slices and the common mix say A');
  assert.deepEqual([end.mix, end.pooled], [{ billing: 0.6, outage: 0.4 }, { billing: 0.5, outage: 0.5 }]);
});

test('the final scene holds all three charts, the samples, the verdicts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.grow, { overall: 1, slices: [1, 1], mix: 1 });
  assert.deepEqual([end.samples, end.practice], [1, 1]);
  assert.deepEqual(end.verdicts, { overall: 1, slices: 1, mix: 1 });
});

test('every sampled moment is consistent: two prompts, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.prompts.length, 2);
    for (const value of [at.grow.overall, ...at.grow.slices, at.grow.mix, at.samples, at.practice, ...Object.values(at.verdicts)]) assert.ok(value >= 0 && value <= 1);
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
  for (const needed of ['fillRect', 'fillText', 'lineTo']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const [A, B] = trace.prompts;
const parts = Object.keys(A.slices);
const pct = (value) => `${(value * 100).toFixed(1)}%`;
const resting = drawnAt(timeline.duration);
const dropsIn = (match, kind, what) => {
  const ys = [];
  for (const t of momentsIn(beatOf(kind))) {
    const item = drawnAt(t).texts.find((each) => match(each.text) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  const rest = resting.texts.find((each) => match(each.text)).y;
  rising(ys, what);
  assert.ok(distinct(ys) >= 5 && within(ys[0], rest - DROP, 0.5) && within(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};

test('in the intro the titles of the three charts drop in, their axes draw across, and the key drops in', () => {
  const titles = ['everything at once (what shipped)', 'slice by slice', `on one mix: ${Object.entries(mix).map(([part, share]) => `${Math.round(share * 100)}% ${part}`).join(', ')}`];
  titles.forEach((title) => dropsIn((text) => text === title, 'intro', title));
  PANEL_X.forEach((x, index) => {
    const widths = [];
    for (const t of momentsIn(beatOf('intro'))) {
      const line = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], x) && within(item.box[1], BASE_Y + 0.5));
      if (line) widths.push(line.box[2] - line.box[0]);
    }
    rising(widths, `axis ${index + 1}`);
    assert.ok(distinct(widths) >= 5 && widths[0] < AXIS_W[index] * 0.2 && within(widths[widths.length - 1], AXIS_W[index]), `axis ${index + 1} is seen drawing across`);
  });
  dropsIn((text) => text === `prompt ${A.name}`, 'intro', 'the key');
  dropsIn((text) => text.startsWith('a strip shows which kinds of ticket'), 'intro', 'the line on the strips');
});

test('each bar grows up from its axis to its accuracy, its value riding the top', () => {
  const bars = [
    ...[A, B].map((prompt, index) => ({ x: overallX(index), value: prompt.overall, kind: 'overall', tint: COLOR.prompt[index] })),
    ...parts.flatMap((part, group) => [A, B].map((prompt, index) => ({ x: sliceX(group, index), value: prompt.slices[part], kind: 'slices', tint: COLOR.prompt[index] })))];
  for (const { x, value, kind, tint } of bars) {
    const heights = [];
    let rode = 0;
    for (const t of momentsIn(beatOf(kind))) {
      const drawn = drawnAt(t);
      const rect = drawn.rects.find((item) => within(item.x, x) && item.w === BAR_W && item.color === tint && within(item.y + item.h, BASE_Y));
      if (!rect) continue;
      heights.push(rect.h);
      const written = drawn.texts.find((item) => item.text === pct(value) && within(item.x, x + BAR_W / 2) && item.alpha > 0);
      if (written) { assert.ok(within(written.y, BASE_Y - rect.h - 7, 1e-6), `${pct(value)} rides the top of its bar`); rode += 1; }
    }
    rising(heights, `the bar of ${pct(value)}`);
    assert.ok(distinct(heights) >= 5 && heights[0] < value * FULL_H * 0.2 && within(heights[heights.length - 1], value * FULL_H, 1e-6), `the bar of ${pct(value)} is seen growing`);
    assert.ok(rode >= 5, `the value ${pct(value)} is seen riding its bar`);
  }
});

test('the strips sweep out from the left, one prompt after the other, each kind of ticket in turn', () => {
  const starts = [A, B].map((prompt, row) => {
    const covered = [];
    let first = null;
    for (const t of momentsIn(beatOf('samples'))) {
      const pieces = drawnAt(t).rects.filter((item) => within(item.y, STRIP_Y[row]) && item.x >= STRIP_X - 1e-9 && item.alpha > 0);
      if (!pieces.length) continue;
      first ??= t;
      pieces.forEach((piece, index) => {
        const width = prompt.sample[parts[index]] * STRIP_W;
        if (index < pieces.length - 1) assert.ok(within(piece.w, width - 2, 1e-6), 'a kind of ticket is drawn whole before the next begins');
        assert.equal(piece.color, COLOR.slice[index], 'each kind of ticket in its colour');
      });
      covered.push(pieces.reduce((sum, piece) => sum + piece.w, 0));
    }
    rising(covered, `the strip of ${prompt.name}`);
    assert.ok(distinct(covered) >= 5 && covered[0] < STRIP_W * 0.1 && within(covered[covered.length - 1], STRIP_W - 2 * parts.length, 1e-6), `the strip of ${prompt.name} is seen sweeping out`);
    return first;
  });
  assert.ok(starts[1] > starts[0], 'one prompt after the other');
});

test('for the common mix each slice bar, scaled by the share of its slice, flies over and stacks into the bar, whose value drops in once it is built', () => {
  const beat = beatOf('mix');
  const flights = new Map();
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    for (const outline of drawn.strokes.filter((item) => item.color === COLOR.ink && within(item.w, BAR_W - 1))) {
      const piece = drawn.rects.find((item) => within(item.x, outline.x - 0.5) && within(item.y, outline.y - 0.5) && item.w === BAR_W);
      assert.ok(piece, 'the outline goes round a piece');
      const index = COLOR.prompt.indexOf(piece.color);
      const prompt = [A, B][index];
      const group = parts.findIndex((part) => within(piece.h, mix[part] * prompt.slices[part] * FULL_H, 1e-6));
      assert.ok(index >= 0 && group >= 0, 'the piece is one slice of one prompt, scaled by the share of its slice in the mix');
      const below = parts.slice(0, group).reduce((sum, part) => sum + mix[part] * prompt.slices[part] * FULL_H, 0);
      const q = (piece.x - sliceX(group, index)) / (mixX(index) - sliceX(group, index));
      assert.ok(within(piece.y + piece.h, BASE_Y + (-below) * q - LIFT * Math.sin(Math.PI * q), 1e-6), 'it flies on its arc, from its slice bar to its place in the stack');
      const key = `${prompt.name} ${parts[group]}`;
      if (!flights.has(key)) flights.set(key, { group, index, below, xs: [], first: t, last: t });
      const flight = flights.get(key);
      flight.xs.push(piece.x);
      flight.last = t;
    }
  }
  assert.equal(flights.size, parts.length * 2, 'every slice of both prompts flies');
  for (const [key, { group, index, below, xs, last }] of flights) {
    rising(xs, key);
    assert.ok(distinct(xs) >= 5 && (xs[0] - sliceX(group, index)) / (mixX(index) - sliceX(group, index)) < 0.2, `${key} is seen leaving its slice bar`);
    const landed = drawnAt(last + 0.04);
    const prompt = [A, B][index];
    const height = mix[parts[group]] * prompt.slices[parts[group]] * FULL_H;
    // It lands on top of the pieces before it; the last one completes the bar, which is then drawn whole.
    const stacked = (item) => within(item.h, height, 1e-6) && within(item.y + item.h, BASE_Y - below, 1e-6);
    const whole = (item) => within(item.y, BASE_Y - below - height, 1e-6) && within(item.y + item.h, BASE_Y, 1e-6);
    assert.ok(landed.rects.some((item) => within(item.x, mixX(index)) && item.color === COLOR.prompt[index] && (stacked(item) || whole(item))), `${key} lands on top of the pieces before it`);
  }
  for (const later of [...flights.values()].filter((flight) => flight.group > 0)) {
    for (const earlier of [...flights.values()].filter((flight) => flight.group === later.group - 1)) assert.ok(later.first > earlier.last, 'one slice after the other');
  }
  [A, B].forEach((prompt, index) => {
    const sum = parts.reduce((total, part) => total + mix[part] * prompt.slices[part] * FULL_H, 0);
    const built = resting.rects.find((item) => within(item.x, mixX(index)) && item.w === BAR_W);
    assert.ok(within(built.h, prompt.onMix * FULL_H, 1e-6) && within(built.h, sum, 1e-6), `the bar of ${prompt.name} is its pieces stacked: ${pct(prompt.onMix)}`);
    dropsIn((text) => text === pct(prompt.onMix), 'mix', `the value ${pct(prompt.onMix)}`);
  });
});

test('for the verdict the top of each bar of A is carried over to the bar of B and measured down to it: the same gap in each slice and on the mix', () => {
  const beat = beatOf('verdict');
  const pairs = [...parts.map((part, group) => ({ what: part, gap: A.slices[part] - B.slices[part], right: sliceX(group, 1) + BAR_W + 5 })), { what: 'the mix', gap: A.onMix - B.onMix, right: mixX(1) + BAR_W + 5 }];
  const firsts = pairs.map(({ what, gap, right }) => {
    const drops = [];
    let first = null;
    for (const t of momentsIn(beat)) {
      const riser = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && within(item.box[0], right) && within(item.box[2], right) && item.alpha > 0);
      if (riser) { drops.push(riser.box[3] - riser.box[1]); first ??= t; }
    }
    rising(drops, `the measure of ${what}`);
    assert.ok(distinct(drops) >= 5 && within(drops[drops.length - 1], gap * FULL_H, 1e-6), `the gap in ${what} is seen measured`);
    return [first, drops[drops.length - 1]];
  });
  rising(firsts.map(([first]) => first), 'the gaps are measured one after another');
  firsts.forEach(([, measured]) => assert.ok(within(measured, firsts[0][1], 1e-6), 'the same gap everywhere'));
  assert.ok(within(firsts[0][1], 0.1 * FULL_H, 1e-6), 'ten points');
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.green).length, 0, 'the measures are gone before the step ends');
  dropsIn((text) => text === `${A.name} ahead by ${((A.onMix - B.onMix) * 100).toFixed(1)} points`, 'verdict', 'the verdict');
});

test('in the practice an amber ring closes in on both strips, the tickets the pooled mix is taken from, and leaves before the step ends', () => {
  const beat = beatOf('practice');
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ring = drawnAt(t).strokes.find((item) => item.color === COLOR.amber && within(item.x + item.w / 2, POOL.x + POOL.w / 2, 1e-6) && within(item.y + item.h / 2, POOL.y + POOL.h / 2, 1e-6) && item.alpha > 0);
    if (ring) widths.push(ring.w);
  }
  rising(widths.map((w) => -w), 'the ring');
  assert.ok(distinct(widths) >= 5 && within(widths[0], POOL.w + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], POOL.w), 'the ring is seen closing in on both strips');
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).strokes.filter((item) => item.color === COLOR.amber).length, 0, 'it is gone before the step ends');
  dropsIn((text) => text.startsWith('practice: on the pooled mix'), 'practice', 'the practice line');
});

test('the verdicts and the labels of the strips drop into place', () => {
  dropsIn((text) => text === `${B.name} ahead by ${((B.overall - A.overall) * 100).toFixed(1)} points`, 'overall', 'what shipped concluded');
  dropsIn((text) => text === `${A.name} ahead by ${((A.slices[parts[0]] - B.slices[parts[0]]) * 100).toFixed(1)} points in both`, 'slices', 'the verdict on the slices');
  dropsIn((text) => text === 'run on', 'samples', 'run on');
});

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further sets of counts, each traced by the Python solution in
// alternate-traces.json: prompt V2, run on 25 tickets, 80% of them refund requests, against V1, run on 100, 40% of them
// refunds, where V1 is ahead by 15 points on refund and on fraud tickets and on a mix of 70% refunds; then prompt New,
// run on 100 tickets, 70% of them invoice questions, against Old, run on 25, 80% of them crash reports, the kind listed
// first, where Old is ahead by 20 points on both kinds and on a mix of 65% crashes. Each must replay its stored trace;
// its captions must say what its counts give; its bars, strips, stacks, measures and ring must move and stand as the
// lesson's do, at its own values; and every text must stay on the canvas and apart from the others.
import { EM } from '../scenarios/accuracy-by-slice-on-a-common-mix/visuals/sliceAccuracyModel.js';

const alternateTraces = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run) => sceneFor(run, run.timeline.duration);
const kindsOf = (run) => Object.keys(run.trace.prompts[0].slices);

// The captions a set of counts gives, written again from the rows alone in whole numbers, without the model's overall,
// bySlice, onMix, pooledMix, trace or timeline: each rate counted in tenths of a percent, each share in whole percents,
// and a rate on a mix the shares times the rates.
const tenthsOf = ([hits, count]) => Math.round((hits * 1000) / count);
const asPercent = (tenths) => `${(tenths / 10).toFixed(1)}%`;
const asPoints = (tenths) => (Math.abs(tenths) / 10).toFixed(1);
const captionsFrom = (input) => {
  const { results: rows, mix: real, prompts: [a, b] } = input;
  const counted = (pick) => rows.filter(pick).reduce(([hits, count], row) => [hits + row[2], count + row[3]], [0, 0]);
  const kinds = [...new Set(rows.filter(([name]) => name === a).map(([, part]) => part))];
  const all = (name) => counted(([who]) => who === name);
  const rate = (name, part) => tenthsOf(counted(([who, where]) => who === name && where === part));
  const share = (name, part) => Math.round((counted(([who, where]) => who === name && where === part)[1] * 100) / all(name)[1]);
  const tickets = rows.reduce((sum, row) => sum + row[3], 0);
  const pooled = Object.fromEntries(kinds.map((part) => [part, Math.round((counted(([, where]) => where === part)[1] * 100) / tickets)]));
  const shares = Object.fromEntries(Object.entries(real).map(([part, value]) => [part, Math.round(value * 100)]));
  const on = (name, mix) => kinds.reduce((sum, part) => sum + mix[part] * rate(name, part), 0) / 100;
  const [ra, rb] = [tenthsOf(all(a)), tenthsOf(all(b))];
  const easy = kinds.reduce((best, part) => (rate(a, part) > rate(a, best) ? part : best), kinds[0]);
  return [
    `Two prompts for the same router. Prompt ${a} was run on ${all(a)[1]} tickets and got ${all(a)[0]} right. Prompt ${b} was run on ${all(b)[1]} other tickets and got ${all(b)[0]} right.`,
    `What shipped compared those totals: ${a} ${asPercent(ra)}, ${b} ${asPercent(rb)}. ${b} looks better by ${asPoints(rb - ra)} points, so ${b} shipped.`,
    `Now split the tickets by kind. ${kinds.map((part) => `On ${part} tickets ${a} is right ${asPercent(rate(a, part))} of the time and ${b} ${asPercent(rate(b, part))}.`).join(' ')} ${a} is better at both.`,
    `The totals mislead because the samples differ. ${a} was run on ${share(a, easy)}% ${easy} tickets, which are easy, and ${b} on ${share(b, easy)}%. So the total of ${b} is mostly easy tickets.`,
    `Put both prompts on the same mix, ${Object.entries(shares).map(([part, value]) => `${value}% ${part}`).join(' and ')} as in real traffic: ${a} scores ${asPercent(on(a, shares))} and ${b} ${asPercent(on(b, shares))}.`,
    `${a} is ahead by ${asPoints(on(a, shares) - on(b, shares))} points on this mix, and on any other, because it is ahead by that much in every slice. The ${asPoints(rb - ra)} points for ${b} came from the samples, not from the prompt.`,
    `Practice variation: when the real mix is not known, take it from all ${tickets} tickets that were run. That pooled mix is ${pooled[kinds[0]]}% ${kinds[0]}, and on it ${a} scores ${asPercent(on(a, pooled))} and ${b} ${asPercent(on(b, pooled))}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `these counts cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const rowTo = (k, value) => (out) => { out.results[k] = value; };
const renamed = (from, to) => (out) => {
  out.results = out.results.map(([name, ...rest]) => [name === from ? to : name, ...rest]);
  out.prompts = out.prompts.map((name) => (name === from ? to : name));
};
const rekind = (from, to) => (out) => {
  out.results = out.results.map(([name, part, ...rest]) => [name, part === from ? to : part, ...rest]);
  out.mix = Object.fromEntries(Object.entries(out.mix).map(([part, share]) => [part === from ? to : part, share]));
};
const [second, third] = alternates.map((run) => run.data);
// Made-up counts at the limits: names of three characters and kinds of eight letters, a rate of 100% and counts of
// five digits; the narrowest share whose label fits its piece of the strip, beside the narrowest gap the measure clears,
// and a piece of 10% at the far end of a strip, whose label is the last the sweep reaches.
const LONGEST = { results: [['Abc', 'payments', 10000, 10000], ['Abc', 'security', 15000, 30000], ['Xyz', 'payments', 27000, 30000], ['Xyz', 'security', 4000, 10000]],
  mix: { payments: 0.55, security: 0.45 }, prompts: ['Abc', 'Xyz'] };
const NARROW = { results: [['A', 'x', 18, 18], ['A', 'y', 91, 182], ['B', 'x', 81, 90], ['B', 'y', 4, 10]], mix: { x: 0.6, y: 0.4 }, prompts: ['A', 'B'] };
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  'Two prompts for the same router. Prompt A was run on 40 tickets and got 21 right. Prompt B was run on 40 other tickets and got 27 right.',
  'What shipped compared those totals: A 52.5%, B 67.5%. B looks better by 15.0 points, so B shipped.',
  'Now split the tickets by kind. On billing tickets A is right 90.0% of the time and B 80.0%. On outage tickets A is right 40.0% of the time and B 30.0%. A is better at both.',
  'The totals mislead because the samples differ. A was run on 25% billing tickets, which are easy, and B on 75%. So the total of B is mostly easy tickets.',
  'Put both prompts on the same mix, 60% billing and 40% outage as in real traffic: A scores 70.0% and B 60.0%.',
  'A is ahead by 10.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 15.0 points for B came from the samples, not from the prompt.',
  'Practice variation: when the real mix is not known, take it from all 80 tickets that were run. That pooled mix is 50% billing, and on it A scores 65.0% and B 55.0%.',
];
// Each input's lines at fixed places in its finished picture, as [text, x, y, color]: the verdicts, the practice, the
// title of the third chart, the kinds under the second, the names and labels of the strips, and the key; the lesson's first.
const linesOf = ([a, b], [one, two], [gap, ahead], mixTitle, practice, strips) => [
  [`${b} ahead by ${ahead} points`, 28, 308, COLOR.amber], [`${a} ahead by ${gap} points in both`, 322, 322, COLOR.green], [`${a} ahead by ${gap} points`, 642, 308, COLOR.green],
  [practice, 28, 414, COLOR.amber], [mixTitle, 642, 66, COLOR.dim], [one, 388, 300, COLOR.slice[0]], [two, 528, 300, COLOR.slice[1]],
  [a, 96, 364, COLOR.ink], [b, 96, 386, COLOR.ink], ...strips.map(([text, x, y]) => [text, x, y, COLOR.ink]), [`prompt ${a}`, 52, 441, COLOR.dim], [`prompt ${b}`, 202, 441, COLOR.dim]];
const LINES = [
  linesOf(['A', 'B'], ['billing', 'outage'], ['10.0', '15.0'], 'on one mix: 60% billing, 40% outage', 'practice: on the pooled mix of all 80 tickets (50% billing, 50% outage): A 65.0%, B 55.0%',
    [['billing 25%', 126, 363.5], ['outage 75%', 231, 363.5], ['billing 75%', 126, 385.5], ['outage 25%', 441, 385.5]]),
  linesOf(['V1', 'V2'], ['refund', 'fraud'], ['15.0', '7.0'], 'on one mix: 70% refund, 30% fraud', 'practice: on the pooled mix of all 125 tickets (48% refund, 52% fraud): V1 61.4%, V2 46.4%',
    [['refund 40%', 126, 363.5], ['fraud 60%', 294, 363.5], ['refund 80%', 126, 385.5], ['fraud 20%', 462, 385.5]]),
  linesOf(['Old', 'New'], ['crash', 'invoice'], ['20.0', '5.0'], 'on one mix: 65% crash, 35% invoice', 'practice: on the pooled mix of all 125 tickets (40% crash, 60% invoice): Old 60.0%, New 40.0%',
    [['crash 80%', 126, 363.5], ['invoice 20%', 462, 363.5], ['crash 30%', 126, 385.5], ['invoice 70%', 252, 385.5]]),
];
const linesIn = (drawn, lines) => lines.map(([text, x, y, color]) => drawn.texts.filter((item) => item.text === text && within(item.x, x, 1e-9) && within(item.y, y, 1e-9) && item.color === color && item.alpha === 1).length);

test('the further inputs replay what the Python solution does, and their captions say what each set of counts gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.trace, run.stored, run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the counts alone give the captions`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    'Two prompts for the same router. Prompt V1 was run on 100 tickets and got 57 right. Prompt V2 was run on 25 other tickets and got 16 right.',
    'What shipped compared those totals: V1 57.0%, V2 64.0%. V2 looks better by 7.0 points, so V2 shipped.',
    'Now split the tickets by kind. On refund tickets V1 is right 90.0% of the time and V2 75.0%. On fraud tickets V1 is right 35.0% of the time and V2 20.0%. V1 is better at both.',
    'The totals mislead because the samples differ. V1 was run on 40% refund tickets, which are easy, and V2 on 80%. So the total of V2 is mostly easy tickets.',
    'Put both prompts on the same mix, 70% refund and 30% fraud as in real traffic: V1 scores 73.5% and V2 58.5%.',
    'V1 is ahead by 15.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 7.0 points for V2 came from the samples, not from the prompt.',
    'Practice variation: when the real mix is not known, take it from all 125 tickets that were run. That pooled mix is 48% refund, and on it V1 scores 61.4% and V2 46.4%.',
  ], [
    'Two prompts for the same router. Prompt Old was run on 25 tickets and got 10 right. Prompt New was run on 100 other tickets and got 45 right.',
    'What shipped compared those totals: Old 40.0%, New 45.0%. New looks better by 5.0 points, so New shipped.',
    'Now split the tickets by kind. On crash tickets Old is right 30.0% of the time and New 10.0%. On invoice tickets Old is right 80.0% of the time and New 60.0%. Old is better at both.',
    'The totals mislead because the samples differ. Old was run on 20% invoice tickets, which are easy, and New on 70%. So the total of New is mostly easy tickets.',
    'Put both prompts on the same mix, 65% crash and 35% invoice as in real traffic: Old scores 47.5% and New 27.5%.',
    'Old is ahead by 20.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 5.0 points for New came from the samples, not from the prompt.',
    'Practice variation: when the real mix is not known, take it from all 125 tickets that were run. That pooled mix is 40% crash, and on it Old scores 60.0% and New 40.0%.',
  ]]);
});

test("the lesson's own captions and fixed lines are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'and its counts alone give them');
  assert.deepEqual(linesIn(drawnFor(lessonRun, timeline.duration), LINES[0]), LINES[0].map(() => 1));
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const featuresOf = (run) => {
    const [a, b] = run.trace.prompts;
    const kinds = kindsOf(run);
    const easy = kinds.reduce((best, part) => (a.slices[part] > a.slices[best] ? part : best), kinds[0]);
    return [[a.name, b.name], kinds, [a.tickets, b.tickets], [a.overall, b.overall], kinds.map((part) => [a.slices[part], b.slices[part]]),
      Math.round((a.slices[kinds[0]] - b.slices[kinds[0]]) * 1000) / 10, [a.sample[easy], b.sample[easy]], Object.values(run.trace.mix),
      [a.onMix, b.onMix], run.trace.practice.pooled[kinds[0]], [a.onPooled, b.onPooled], Math.round((b.overall - a.overall) * 1000) / 10];
  };
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [['A', 'B'], ['billing', 'outage'], [40, 40], [0.525, 0.675], [[0.9, 0.8], [0.4, 0.3]], 10, [0.25, 0.75], [0.6, 0.4], [0.7, 0.6], 0.5, [0.65, 0.55], 15]);
  assert.deepEqual(others, [
    [['V1', 'V2'], ['refund', 'fraud'], [100, 25], [0.57, 0.64], [[0.9, 0.75], [0.35, 0.2]], 15, [0.4, 0.8], [0.7, 0.3], [0.735, 0.585], 0.48, [0.614, 0.464], 7],
    [['Old', 'New'], ['crash', 'invoice'], [25, 100], [0.4, 0.45], [[0.3, 0.1], [0.8, 0.6]], 20, [0.2, 0.7], [0.65, 0.35], [0.475, 0.275], 0.4, [0.6, 0.4], 5],
  ]);
  // Every feature differs from the lesson's in each further input, and the gaps from each other.
  others.forEach((features, which) => features.forEach((value, index) => assert.notDeepEqual(value, own[index], `input ${which + 2}, feature ${index}`)));
  assert.notEqual(others[0][5], others[1][5]);
  // The easy kind comes first in the lesson's counts and in input 2, and second in input 3.
  assert.deepEqual([lessonRun, ...alternates].map((run) => { const [a] = run.trace.prompts; const kinds = kindsOf(run); return a.slices[kinds[0]] > a.slices[kinds[1]] ? 0 : 1; }), [0, 0, 1]);
  // No prompt's name and no kind is shared.
  const names = [lessonRun, ...alternates].flatMap((run) => [...run.trace.prompts.map((prompt) => prompt.name), ...kindsOf(run)]);
  assert.equal(new Set(names).size, names.length);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("each further input: its timeline is the lesson's, its fixed lines stand at their places, and every caption of the longest counts the limits allow reads at sixty characters a second or less, with every text on the canvas and apart", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  alternates.forEach((run, which) => assert.deepEqual(linesIn(drawnFor(run, run.timeline.duration), LINES[which + 1]), LINES[which + 1].map(() => 1), run.label));
  const extremes = [['the longest words and numbers', LONGEST], ['the narrowest share and gap', NARROW]].map(([label, input]) => runOf(input, label));
  let fastest = ['', '', 0];
  for (const run of [lessonRun, ...alternates, ...extremes]) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the counts alone give the captions`);
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= 60, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[2]) fastest = [run.label, beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
    const swept = beatIn(run, 'samples');
    const labels = drawnFor(run, swept.start + swept.duration - 0.01).texts.filter((item) => item.y === STRIP_Y[0] + 11.5 || item.y === STRIP_Y[1] + 11.5);
    assert.deepEqual(labels.map((item) => item.alpha), [1, 1, 1, 1], `${run.label}: every label of the strips stands whole once they are drawn`);
  }
  assert.deepEqual([fastest[0], fastest[1], fastest[2].toFixed(1)], ['the longest words and numbers', 'verdict', '51.5']);
  assert.deepEqual(extremes[1].trace.prompts.map((prompt) => prompt.sample), [{ x: 0.09, y: 0.91 }, { x: 0.9, y: 0.1 }], 'the narrowest pieces at both ends of a strip');
  // The narrowest share's label ends inside its piece, and the measure clears the value on the second bar.
  const narrow = drawnFor(extremes[1], extremes[1].timeline.duration);
  const label = textBoxes(narrow).find((item) => item.text === 'x 9%');
  assert.ok(label && label.right + 2 <= STRIP_X + 0.09 * STRIP_W + 1e-9, 'x 9% inside its piece of 37.8 px');
});

test('the further inputs: refuse() turns away counts the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  fits(second, 'input 2');
  fits(third, 'input 3');
  fits(LONGEST, 'the longest words and numbers');
  fits(NARROW, 'the narrowest share and gap');
  // Two prompts, each named by a capital letter and up to two more letters or digits, with no rows of any other.
  throws(edit(second, (out) => { out.results.push(['V3', 'refund', 1, 2], ['V3', 'fraud', 1, 2]); out.prompts.push('V3'); }), '3 prompts are compared: the captions compare two');
  throws(edit(second, (out) => { out.results = out.results.slice(0, 2); out.prompts = ['V1']; }), '1 prompt is compared: the captions compare two');
  fits(edit(second, renamed('V1', 'V1a')), 'a name of three characters');
  throws(edit(second, renamed('V1', 'V1ab')), 'the name "V1ab" is not a capital letter and up to two more letters or digits: the captions open sentences with it, and a longer one runs into its strip');
  throws(edit(third, renamed('New', 'new')), 'the name "new" is not a capital letter and up to two more letters or digits: the captions open sentences with it, and a longer one runs into its strip');
  throws(edit(third, renamed('Old', 'O-1')), 'the name "O-1" is not a capital letter and up to two more letters or digits: the captions open sentences with it, and a longer one runs into its strip');
  throws(edit(second, (out) => { out.results.push(['V3', 'refund', 1, 2]); }), 'a row is of prompt V3, which is not compared: the pooled mix would count tickets the captions leave out');
  // Both run on the same two kinds, named by one to eight small letters.
  throws(edit(second, (out) => { out.results.push(['V1', 'spam', 1, 2], ['V2', 'spam', 1, 2]); }),
    'V1 was run on refund and fraud and spam tickets and V2 on refund and fraud and spam: the captions compare both prompts on the same two kinds');
  throws(edit(second, (out) => { out.results = out.results.filter(([, part]) => part === 'refund'); out.mix = { refund: 1 }; }),
    'V1 was run on refund tickets and V2 on refund: the captions compare both prompts on the same two kinds');
  fits(edit(data, rekind('billing', 'billings')), 'a kind of eight letters');
  throws(edit(data, rekind('outage', 'outagexyz')), 'the kind "outagexyz" is not one to eight small letters: a longer one pushes the third chart\'s title off the canvas');
  throws(edit(third, rekind('crash', 'Crash')), 'the kind "Crash" is not one to eight small letters: a longer one pushes the third chart\'s title off the canvas');
  // Whole tickets, no more of them right than were run.
  throws(edit(second, rowTo(3, ['V2', 'fraud', 6, 5])), 'the row V2 fraud 6 5 does not count whole tickets, no more of them right than were run');
  throws(edit(second, rowTo(3, ['V2', 'fraud', 1.5, 5])), 'the row V2 fraud 1.5 5 does not count whole tickets, no more of them right than were run');
  throws(edit(second, rowTo(3, ['V2', 'fraud', -1, 5])), 'the row V2 fraud -1 5 does not count whole tickets, no more of them right than were run');
  // A mix over the two kinds in the order the third chart stacks them, each with a share above none.
  throws(edit(second, (out) => { out.mix = { fraud: 0.3, refund: 0.7 }; }), 'the mix names fraud and refund: the third chart stacks refund and fraud, in that order');
  throws(edit(second, (out) => { out.mix = { refund: 1 }; }), 'the mix names refund: the third chart stacks refund and fraud, in that order');
  throws(edit(second, (out) => { out.mix = { refund: 1, fraud: 0 }; }), 'the mix gives fraud tickets a share of 0: the third chart stacks a piece of each bar for each kind');
  throws(edit(third, (out) => { out.mix = { crash: -0.2, invoice: 1.2 }; }), 'the mix gives crash tickets a share of -0.2: the third chart stacks a piece of each bar for each kind');
  // The second prompt ahead overall, and the first ahead on both kinds by one gap the measure clears.
  throws(edit(second, (out) => { out.prompts = ['V2', 'V1']; }), 'V1 scores 0.57 overall and V2 0.64: the captions say V1 looks better overall and shipped');
  throws(edit(second, (out) => { out.results[2] = ['V2', 'refund', 53, 80]; out.results[3] = ['V2', 'fraud', 4, 20]; }), 'V2 scores 0.57 overall and V1 0.57: the captions say V2 looks better overall and shipped');
  throws(edit(second, rowTo(3, ['V2', 'fraud', 3, 5])), 'V1 is not ahead of V2 on fraud tickets: the captions say it is better at both');
  throws(edit(third, rowTo(2, ['New', 'crash', 9, 30])), 'Old is not ahead of New on crash tickets: the captions say it is better at both');
  throws(edit(second, rowTo(2, ['V2', 'refund', 16, 20])), 'V1 is ahead by 10 points on refund tickets and by 15 on fraud: the verdict says it is ahead by the same on every mix');
  throws({ results: [['A', 'billing', 9, 10], ['A', 'outage', 12, 30], ['B', 'billing', 243, 300], ['B', 'outage', 31, 100]], mix: { billing: 0.6, outage: 0.4 }, prompts: ['A', 'B'] },
    "A is ahead by only 9 points, 15.5 px: the measure across the gap clears the value on B's bar only from 17.1");
  // The second prompt's sample mostly the easy kind.
  throws(edit(second, (out) => { out.results = [['V1', 'refund', 18, 20], ['V1', 'fraud', 28, 80], ['V2', 'refund', 15, 20], ['V2', 'fraud', 4, 20]]; }),
    'V2 was run on 50% refund tickets: the captions say its total is mostly easy tickets');
  // Every percentage the figure writes exact to a tenth, and every share a whole percent.
  throws(edit(second, (out) => { out.mix = { refund: 0.71, fraud: 0.29 }; }), 'V1 on the mix is 0.7405: the figure writes it to a tenth of a percent, so each difference it prints is the difference of the values it prints');
  throws(edit(second, rowTo(0, ['V1', 'refund', 18, 20])), 'V1 overall is 0.4875: the figure writes it to a tenth of a percent, so each difference it prints is the difference of the values it prints');
  throws(edit(second, (out) => { out.results = [['V1', 'refund', 1044, 1160], ['V1', 'fraud', 609, 1740], ['V2', 'refund', 660, 880], ['V2', 'fraud', 44, 220]]; }),
    'V1 on the pooled mix is 0.6305: the figure writes it to a tenth of a percent, so each difference it prints is the difference of the values it prints');
  throws({ results: [['A', 'billing', 10, 10], ['A', 'outage', 8, 20], ['B', 'billing', 18, 20], ['B', 'outage', 3, 10]], mix: { billing: 0.6, outage: 0.4 }, prompts: ['A', 'B'] },
    "A's share of billing is 0.333333: the figure writes it as a whole percent");
  throws({ results: [['A', 'billing', 10, 10], ['A', 'outage', 12, 30], ['B', 'billing', 27, 30], ['B', 'outage', 3, 10]], mix: { billing: 0.605, outage: 0.395 }, prompts: ['A', 'B'] },
    "the mix's share of billing is 0.605: the figure writes it as a whole percent");
  throws({ results: [['A', 'billing', 1944, 2160], ['A', 'outage', 5616, 8640], ['B', 'billing', 7952, 9940], ['B', 'outage', 2343, 4260]], mix: { billing: 0.6, outage: 0.4 }, prompts: ['A', 'B'] },
    'the pooled share of billing is 0.484: the figure writes it as a whole percent');
  // Room in each piece of a strip for its label.
  fits(edit(third, rekind('crash', 'crashing')), 'a kind of eight letters whose pieces, of 80% and 30%, have room for it');
  throws(edit(third, rekind('invoice', 'invoices')), '"invoices 20%" on the strip of Old needs 86.1 px and its part of the strip is 84.0: the share is too small to write');
  // The solution's own refusals come first.
  assert.throws(() => buildTrace(edit(second, (out) => { out.mix = { refund: 0.7, fraud: 0.2 }; })), /the shares of the mix must add up to 1/);
  assert.throws(() => buildTrace(edit(second, (out) => { out.prompts = ['V1', 'V3']; })), /prompt V3 was run on no tickets/);
  assert.throws(() => buildTrace(edit(second, (out) => { out.mix = { refund: 0.7, spam: 0.3 }; })), /prompt V1 was not run on spam tickets/);
});

test('each further input: the charts grow in the order of the story, the bars carry its accuracies, and the final scene holds everything', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const { grow, samples, verdicts, practice } = sceneFor(run, t);
      if (grow.slices[0] > 0) assert.equal(grow.overall, 1, `${run.label}: the slices follow the totals at ${t}`);
      if (grow.slices[1] > 0) assert.equal(grow.slices[0], 1, `${run.label}: one slice at a time at ${t}`);
      if (samples > 0) assert.equal(grow.slices[1], 1, `${run.label}: the samples follow the slices at ${t}`);
      if (grow.mix > 0) assert.equal(samples, 1, `${run.label}: the common mix follows the samples at ${t}`);
      if (verdicts.slices > 0) assert.equal(grow.slices[1], 1, `${run.label} at ${t}`);
      if (verdicts.mix > 0) assert.equal(grow.mix, 1, `${run.label} at ${t}`);
      if (practice > 0) assert.equal(verdicts.mix, 1, `${run.label} at ${t}`);
    }
    const end = endOf(run);
    const [a, b] = end.prompts;
    assert.ok(b.overall > a.overall && end.parts.every((part) => a.slices[part] > b.slices[part]) && a.onMix > b.onMix, `${run.label}: the totals say ${b.name}, the slices and the common mix say ${a.name}`);
    assert.deepEqual([end.finished, end.grow, end.samples, end.practice, end.verdicts], [true, { overall: 1, slices: [1, 1], mix: 1 }, 1, 1, { overall: 1, slices: 1, mix: 1 }], run.label);
    assert.deepEqual([end.mix, end.pooled], [run.data.mix, run.trace.practice.pooled], run.label);
  }
  assert.deepEqual(alternates.map((run) => endOf(run).parts), [['refund', 'fraud'], ['crash', 'invoice']]);
});

const dropsInFor = (run, match, kind, what) => {
  const ys = [];
  for (const t of momentsIn(beatIn(run, kind))) {
    const item = drawnFor(run, t).texts.find((each) => match(each.text) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  const rest = drawnFor(run, run.timeline.duration).texts.find((each) => match(each.text)).y;
  rising(ys, `${run.label}: ${what}`);
  assert.ok(distinct(ys) >= 5 && within(ys[0], rest - DROP, 0.5) && within(ys[ys.length - 1], rest), `${run.label}: ${what} drops ${DROP} px into place`);
};

test('each further input: in the intro the titles drop in, the axes draw across, and the key drops in', () => {
  for (const run of alternates) {
    const [a] = run.trace.prompts;
    const titles = ['everything at once (what shipped)', 'slice by slice', `on one mix: ${Object.entries(run.data.mix).map(([part, share]) => `${Math.round(share * 100)}% ${part}`).join(', ')}`];
    titles.forEach((title) => dropsInFor(run, (text) => text === title, 'intro', title));
    PANEL_X.forEach((x, index) => {
      const widths = [];
      for (const t of momentsIn(beatIn(run, 'intro'))) {
        const line = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], x) && within(item.box[1], BASE_Y + 0.5));
        if (line) widths.push(line.box[2] - line.box[0]);
      }
      rising(widths, `${run.label}: axis ${index + 1}`);
      assert.ok(distinct(widths) >= 5 && widths[0] < AXIS_W[index] * 0.2 && within(widths[widths.length - 1], AXIS_W[index]), `${run.label}: axis ${index + 1} is seen drawing across`);
    });
    dropsInFor(run, (text) => text === `prompt ${a.name}`, 'intro', 'the key');
  }
});

test('each further input: each bar grows up from its axis to its accuracy, its value riding the top', () => {
  for (const run of alternates) {
    const [a, b] = run.trace.prompts;
    const kinds = kindsOf(run);
    const bars = [
      ...[a, b].map((prompt, index) => ({ x: overallX(index), value: prompt.overall, kind: 'overall', tint: COLOR.prompt[index] })),
      ...kinds.flatMap((part, group) => [a, b].map((prompt, index) => ({ x: sliceX(group, index), value: prompt.slices[part], kind: 'slices', tint: COLOR.prompt[index] })))];
    for (const { x, value, kind, tint } of bars) {
      const heights = [];
      let rode = 0;
      for (const t of momentsIn(beatIn(run, kind))) {
        const drawn = drawnFor(run, t);
        const rect = drawn.rects.find((item) => within(item.x, x) && item.w === BAR_W && item.color === tint && within(item.y + item.h, BASE_Y));
        if (!rect) continue;
        heights.push(rect.h);
        const written = drawn.texts.find((item) => item.text === pct(value) && within(item.x, x + BAR_W / 2) && item.alpha > 0);
        if (written) { assert.ok(within(written.y, BASE_Y - rect.h - 7, 1e-6), `${run.label}: ${pct(value)} rides the top of its bar`); rode += 1; }
      }
      rising(heights, `${run.label}: the bar of ${pct(value)}`);
      assert.ok(distinct(heights) >= 5 && heights[0] < value * FULL_H * 0.2 && within(heights[heights.length - 1], value * FULL_H, 1e-6), `${run.label}: the bar of ${pct(value)} is seen growing`);
      assert.ok(rode >= 5, `${run.label}: the value ${pct(value)} is seen riding its bar`);
    }
  }
});

test('each further input: the strips sweep out from the left, one prompt after the other, each kind of ticket in turn, and each label stands whole', () => {
  for (const run of alternates) {
    const kinds = kindsOf(run);
    const starts = run.trace.prompts.map((prompt, row) => {
      const covered = [];
      let first = null;
      for (const t of momentsIn(beatIn(run, 'samples'))) {
        const pieces = drawnFor(run, t).rects.filter((item) => within(item.y, STRIP_Y[row]) && item.x >= STRIP_X - 1e-9 && item.alpha > 0);
        if (!pieces.length) continue;
        first ??= t;
        pieces.forEach((piece, index) => {
          const width = prompt.sample[kinds[index]] * STRIP_W;
          if (index < pieces.length - 1) assert.ok(within(piece.w, width - 2, 1e-6), `${run.label}: a kind of ticket is drawn whole before the next begins`);
          assert.equal(piece.color, COLOR.slice[index], `${run.label}: each kind of ticket in its colour`);
        });
        covered.push(pieces.reduce((sum, piece) => sum + piece.w, 0));
      }
      rising(covered, `${run.label}: the strip of ${prompt.name}`);
      assert.ok(distinct(covered) >= 5 && covered[0] < STRIP_W * 0.1 && within(covered[covered.length - 1], STRIP_W - 2 * kinds.length, 1e-6), `${run.label}: the strip of ${prompt.name} is seen sweeping out`);
      return first;
    });
    assert.ok(starts[1] > starts[0], `${run.label}: one prompt after the other`);
    const last = beatIn(run, 'samples');
    const labels = drawnFor(run, last.start + last.duration - 0.01).texts.filter((item) => item.y === STRIP_Y[0] + 11.5 || item.y === STRIP_Y[1] + 11.5);
    assert.deepEqual(labels.map((item) => [item.text, item.alpha]), run.trace.prompts.flatMap((prompt) => kinds.map((part) => [`${part} ${Math.round(prompt.sample[part] * 100)}%`, 1])), run.label);
  }
});

test('each further input: for the common mix each slice bar, scaled by the share of its slice, flies over and stacks into the bar, whose value drops in once it is built', () => {
  for (const run of alternates) {
    const kinds = kindsOf(run);
    const prompts = run.trace.prompts;
    const share = run.data.mix;
    const flights = new Map();
    for (const t of momentsIn(beatIn(run, 'mix'))) {
      const drawn = drawnFor(run, t);
      for (const outline of drawn.strokes.filter((item) => item.color === COLOR.ink && within(item.w, BAR_W - 1))) {
        const piece = drawn.rects.find((item) => within(item.x, outline.x - 0.5) && within(item.y, outline.y - 0.5) && item.w === BAR_W);
        assert.ok(piece, `${run.label}: the outline goes round a piece`);
        const index = COLOR.prompt.indexOf(piece.color);
        const prompt = prompts[index];
        const group = kinds.findIndex((part) => within(piece.h, share[part] * prompt.slices[part] * FULL_H, 1e-6));
        assert.ok(index >= 0 && group >= 0, `${run.label}: the piece is one slice of one prompt, scaled by the share of its slice in the mix`);
        const below = kinds.slice(0, group).reduce((sum, part) => sum + share[part] * prompt.slices[part] * FULL_H, 0);
        const q = (piece.x - sliceX(group, index)) / (mixX(index) - sliceX(group, index));
        assert.ok(within(piece.y + piece.h, BASE_Y + (-below) * q - LIFT * Math.sin(Math.PI * q), 1e-6), `${run.label}: it flies on its arc, from its slice bar to its place in the stack`);
        const key = `${prompt.name} ${kinds[group]}`;
        if (!flights.has(key)) flights.set(key, { group, index, below, xs: [], first: t, last: t });
        const flight = flights.get(key);
        flight.xs.push(piece.x);
        flight.last = t;
      }
    }
    assert.equal(flights.size, kinds.length * 2, `${run.label}: every slice of both prompts flies`);
    for (const [key, { group, index, below, xs, last }] of flights) {
      rising(xs, `${run.label}: ${key}`);
      assert.ok(distinct(xs) >= 5 && (xs[0] - sliceX(group, index)) / (mixX(index) - sliceX(group, index)) < 0.2, `${run.label}: ${key} is seen leaving its slice bar`);
      const landed = drawnFor(run, last + 0.04);
      const height = share[kinds[group]] * prompts[index].slices[kinds[group]] * FULL_H;
      const stacked = (item) => within(item.h, height, 1e-6) && within(item.y + item.h, BASE_Y - below, 1e-6);
      const whole = (item) => within(item.y, BASE_Y - below - height, 1e-6) && within(item.y + item.h, BASE_Y, 1e-6);
      assert.ok(landed.rects.some((item) => within(item.x, mixX(index)) && item.color === COLOR.prompt[index] && (stacked(item) || whole(item))), `${run.label}: ${key} lands on top of the pieces before it`);
    }
    for (const later of [...flights.values()].filter((flight) => flight.group > 0)) {
      for (const earlier of [...flights.values()].filter((flight) => flight.group === later.group - 1)) assert.ok(later.first > earlier.last, `${run.label}: one slice after the other`);
    }
    const finished = drawnFor(run, run.timeline.duration);
    prompts.forEach((prompt, index) => {
      const sum = kinds.reduce((total, part) => total + share[part] * prompt.slices[part] * FULL_H, 0);
      const built = finished.rects.find((item) => within(item.x, mixX(index)) && item.w === BAR_W);
      assert.ok(within(built.h, prompt.onMix * FULL_H, 1e-6) && within(built.h, sum, 1e-6), `${run.label}: the bar of ${prompt.name} is its pieces stacked: ${pct(prompt.onMix)}`);
      dropsInFor(run, (text) => text === pct(prompt.onMix), 'mix', `the value ${pct(prompt.onMix)}`);
    });
  }
});

test('each further input: for the verdict the top of each bar of the first prompt is carried over to the second and measured down to it, the same gap in each slice and on the mix', () => {
  alternates.forEach((run, which) => {
    const [a, b] = run.trace.prompts;
    const kinds = kindsOf(run);
    const beat = beatIn(run, 'verdict');
    const pairs = [...kinds.map((part, group) => ({ what: part, top: a.slices[part], gap: a.slices[part] - b.slices[part], right: sliceX(group, 1) + BAR_W + 5 })),
      { what: 'the mix', top: a.onMix, gap: a.onMix - b.onMix, right: mixX(1) + BAR_W + 5 }];
    const firsts = pairs.map(({ what, top, gap, right }) => {
      const drops = [];
      let first = null;
      for (const t of momentsIn(beat)) {
        const riser = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && within(item.box[0], right) && within(item.box[2], right) && item.alpha > 0);
        if (riser) {
          assert.ok(within(riser.box[1], BASE_Y - top * FULL_H, 1e-6), `${run.label}: the measure of ${what} starts at the top of the bar of ${a.name}`);
          drops.push(riser.box[3] - riser.box[1]);
          first ??= t;
        }
      }
      rising(drops, `${run.label}: the measure of ${what}`);
      assert.ok(distinct(drops) >= 5 && within(drops[drops.length - 1], gap * FULL_H, 1e-6), `${run.label}: the gap in ${what} is seen measured`);
      return [first, drops[drops.length - 1]];
    });
    firsts.forEach(([first], step) => step === 0 || assert.ok(first > firsts[step - 1][0] + 0.4, `${run.label}: the measure of ${pairs[step].what} starts after the one before it`));
    firsts.forEach(([, measured]) => assert.ok(within(measured, firsts[0][1], 1e-6), `${run.label}: the same gap everywhere`));
    assert.ok(within(firsts[0][1], [0.15, 0.2][which] * FULL_H, 1e-6), `${run.label}: ${[15, 20][which]} points`);
    assert.equal(drawnFor(run, beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.green).length, 0, `${run.label}: the measures are gone before the step ends`);
    dropsInFor(run, (text) => text === `${a.name} ahead by ${((a.onMix - b.onMix) * 100).toFixed(1)} points`, 'verdict', 'the verdict');
  });
});

test('each further input: in the practice an amber ring closes in on both strips and leaves before the step ends, and the verdicts and labels drop into place', () => {
  for (const run of alternates) {
    const [a, b] = run.trace.prompts;
    const kinds = kindsOf(run);
    const beat = beatIn(run, 'practice');
    const widths = [];
    for (const t of momentsIn(beat)) {
      const ring = drawnFor(run, t).strokes.find((item) => item.color === COLOR.amber && within(item.x + item.w / 2, POOL.x + POOL.w / 2, 1e-6) && within(item.y + item.h / 2, POOL.y + POOL.h / 2, 1e-6) && item.alpha > 0);
      if (ring) widths.push(ring.w);
    }
    rising(widths.map((w) => -w), `${run.label}: the ring`);
    assert.ok(distinct(widths) >= 5 && within(widths[0], POOL.w + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], POOL.w), `${run.label}: the ring is seen closing in on both strips`);
    assert.equal(drawnFor(run, beat.start + beat.duration - 0.01).strokes.filter((item) => item.color === COLOR.amber).length, 0, `${run.label}: it is gone before the step ends`);
    dropsInFor(run, (text) => text.startsWith('practice: on the pooled mix'), 'practice', 'the practice line');
    dropsInFor(run, (text) => text === `${b.name} ahead by ${((b.overall - a.overall) * 100).toFixed(1)} points`, 'overall', 'what shipped concluded');
    dropsInFor(run, (text) => text === `${a.name} ahead by ${((a.slices[kinds[0]] - b.slices[kinds[0]]) * 100).toFixed(1)} points in both`, 'slices', 'the verdict on the slices');
    dropsInFor(run, (text) => text === 'run on', 'samples', 'run on');
  }
});
