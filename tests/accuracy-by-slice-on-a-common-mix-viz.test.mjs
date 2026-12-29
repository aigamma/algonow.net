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
