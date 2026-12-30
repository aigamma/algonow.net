// The lesson animation must replay the real percentile arithmetic: its trace
// is compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, percentile, interpolated, ordinal, W, H, COLOR, PANEL_X, PANEL_W, PY0, PY1, yOf } from '../scenarios/latency-percentiles-nearest-rank/visuals/percentileModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/latency-percentiles-nearest-rank/python/fixtures/latencies.json');
const expected = read('../scenarios/latency-percentiles-nearest-rank/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const picks = timeline.beats.filter((beat) => beat.kind === 'pick');

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(percentile(data.deployments.old, 50), 330);
  assert.equal(percentile(data.deployments.new, 95), 1200);
  assert.equal(percentile(data.deployments.new, 99), 1400);
  assert.equal(percentile(data.deployments.old, 100), 370);
  assert.equal(percentile(data.deployments.new, 0.1), 160);
  assert.equal(percentile([417], 50), 417);
  assert.throws(() => percentile([], 50), /empty/);
  assert.throws(() => percentile(data.deployments.old, 0), /percentile/);
  assert.throws(() => percentile(data.deployments.old, 101), /percentile/);
  assert.ok(Math.abs(interpolated(data.deployments.new, 95) - 1210) < 1e-9);
  assert.ok(Math.abs(interpolated(data.deployments.old, 95) - 365.25) < 1e-9);
  assert.equal(interpolated(data.deployments.new, 100), 1400);
  assert.equal(Math.ceil(35 * 20 / 100), 7, 'multiplying first keeps whole ranks whole');
  assert.deepEqual([1, 2, 3, 4, 10, 11, 12, 13, 19, 20, 21].map(ordinal), ['1st', '2nd', '3rd', '4th', '10th', '11th', '12th', '13th', '19th', '20th', '21st']);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of picks) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per pick');
  assert.equal(picks.length, 6, 'three percentiles on two deployments');
  assert.deepEqual(picks.map((beat) => `${beat.key}:${beat.name}`), ['p50:old', 'p50:new', 'p95:old', 'p95:new', 'p99:old', 'p99:new']);
  assert.deepEqual(kinds.filter((kind) => kind !== 'pick'), ['intro', 'sort', 'sort', 'mean', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured ranks, values, and comparisons, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['20 samples per deployment', 'old: 295 to 370 ms', 'new: 160 to 1400 ms, 2 samples above a second',
    'compared means, 332.25 ms (old) versus 292.00 ms (new)', 'The two largest, 1200 and 1400 ms, land at ranks 19 and 20',
    'p50, old: 50 × 20 / 100 = 10.0, ceil 10: the 10th smallest of 20 is 330 ms (index 9)',
    'p95, new: 95 × 20 / 100 = 19.0, ceil 19: the 19th smallest of 20 is 1200 ms (index 18)',
    'p99, new: 99 × 20 / 100 = 19.8, ceil 20: the 20th smallest of 20 is 1400 ms (index 19), the maximum',
    'On the mean alone, new is 40.25 ms faster', 'mean: new is 40.25 ms faster. p50: new is 150 ms faster. p95: new is 835 ms slower. p99: new is 1030 ms slower',
    'The mean hid the tail: 2 of the 20 new samples are above a second',
    'position (20 - 1) × 95 / 100 = 18.05, between the 19th (1200 ms) and 20th (1400 ms) smallest: 1200 + 0.05 × 200 = 1210.00 ms',
    'Nearest rank said 1200 ms: the methods differ by 10.00 ms here; old p95 becomes 365.25 ms']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.practice.alpha, 1);
  assert.equal(end.practice.name, 'new');
  assert.equal(end.practice.position, 18.05);
  assert.equal(end.practice.value, expected.deployments.new.interpolated.p95.value);
  assert.equal(end.practice.nearest, 1200);
  for (const name of ['old', 'new']) {
    assert.equal(end.panels[name].meanAlpha, 1);
    assert.equal(end.panels[name].sortProgress, 1);
    assert.deepEqual(end.panels[name].highlights.map((h) => [h.key, h.rank, h.value, h.alpha]),
      ['p50', 'p95', 'p99'].map((key) => [key, expected.deployments[name].nearest[key].rank, expected.deployments[name].nearest[key].value, 1]));
  }
  assert.equal(end.finished, true);
});

test('each pick beat ends with its rank lit at the record value, after the cursor has travelled to that rank', () => {
  picks.forEach((beat, order) => {
    const record = expected.deployments[beat.name].nearest[beat.key];
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const lit = scene.panels[beat.name].highlights.find((h) => h.key === beat.key);
    assert.equal(lit.alpha, 1, `${beat.key} ${beat.name}`);
    assert.equal(lit.value, record.value);
    assert.equal(lit.rank, record.rank);
    const litCount = ['old', 'new'].flatMap((name) => scene.panels[name].highlights).filter((h) => h.alpha >= 1).length;
    assert.equal(litCount, order + 1, `${order + 1} picks lit after ${beat.key} ${beat.name}`);
    const middle = sceneAt(timeline, trace, data, beat.start + 0.7);
    assert.equal(middle.cursor.name, beat.name);
    assert.ok(middle.cursor.rank >= 1 && middle.cursor.rank <= record.rank, `cursor on its way to rank ${record.rank}`);
    assert.equal(middle.cursor.target, record.rank);
    const landed = sceneAt(timeline, trace, data, beat.start + 1.2);
    assert.ok(Math.abs(landed.cursor.rank - record.rank) < 1e-9, 'the cursor has reached the rank');
    const sortedBar = landed.panels[beat.name].bars.find((bar) => Math.abs(bar.x - record.index) < 1e-9);
    assert.equal(sortedBar.value, record.value, 'the lit slot holds the sample the function returns');
  });
});

test('every sampled moment is consistent: bars hold the samples, slots stay in range, lit picks only accumulate', () => {
  let lit = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    for (const name of ['old', 'new']) {
      const panel = scene.panels[name];
      assert.equal(panel.bars.length, 20);
      assert.deepEqual([...panel.bars.map((bar) => bar.value)].sort((a, b) => a - b), expected.deployments[name].sorted);
      for (const bar of panel.bars) assert.ok(bar.x >= -1e-9 && bar.x <= 19 + 1e-9 && bar.alpha >= 0 && bar.alpha <= 1, `bar ${bar.value} at ${t}`);
      if (panel.sortProgress >= 1) assert.deepEqual(panel.bars.map((bar) => bar.x), expected.deployments[name].samples.map((value, index) =>
        expected.deployments[name].samples.map((v, i) => ({ v, i })).sort((p, q) => p.v - q.v || p.i - q.i).findIndex((entry) => entry.i === index)));
      for (const highlight of panel.highlights) assert.ok(highlight.alpha >= 0 && highlight.alpha <= 1);
      assert.ok(panel.meanAlpha >= 0 && panel.meanAlpha <= 1);
    }
    const count = ['old', 'new'].flatMap((name) => scene.panels[name].highlights).filter((h) => h.alpha >= 1).length;
    assert.ok(count >= lit, `lit picks vanished at ${t}`);
    lit = count;
    if (scene.cursor) assert.ok(scene.cursor.rank >= 1 && scene.cursor.rank <= 20);
    if (scene.practice) assert.ok(scene.practice.alpha >= 0 && scene.practice.alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 4.5, 6, 7.5, 8.5, 10, 12.4, 14.8, 17.2, 19.6, 21.4, 22.5, 24, 26, 27.5, 29, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure compares two more pairs of deployments. Each must replay what the Python functions do,
// its captions must state its own deployments, ranks and comparisons, its sort steps must move every bar to its
// sorted slot, each pick must slide the cursor to its rank and light that bar, the means and the practice mark must
// sit at their values, and every text must stay on the canvas, apart from other texts, bars and lines.
const alternateTraces = read('../scenarios/latency-percentiles-nearest-rank/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/latency-percentiles-nearest-rank/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input), names: Object.keys(input.deployments) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  drawScene(out.ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const f2 = (x) => x.toFixed(2);
const LESSON_WORDS = /\bold\b|\bnew\b(?! list)/;
const textAt = (drawn, text, x, y) => drawn.texts.some((item) => item.text === text && item.alpha > 0.999 && near(item.x, x, 1e-6) && near(item.y, y, 1e-6));
const geometry = (run, panel) => {
  const px = PANEL_X[panel];
  const pitch = PANEL_W / run.trace.n;
  return { px, pitch, center: (slot) => px + slot * pitch + pitch / 2 };
};
const FURTHER = [
  ["20 samples per deployment, time to first token in ms, in logged order. stable: 420 to 750 ms. canary: 145 to 1350 ms, 1 sample above a second.",
    "What shipped: the report compared means, 546.75 ms (stable) versus 303.50 ms (canary), and called the canary deployment faster.",
    "sorted(): a new list of the stable samples, smallest first, 420 to 750 ms; the input list is untouched.",
    "sorted(): the canary samples, smallest first. The two largest, 430 and 1350 ms, land at ranks 19 and 20.",
    "p50, stable: 50 × 20 / 100 = 10.0, ceil 10: the 10th smallest of 20 is 545 ms (index 9).",
    "p50, canary: 50 × 20 / 100 = 10.0, ceil 10: the 10th smallest of 20 is 205 ms (index 9).",
    "p95, stable: 95 × 20 / 100 = 19.0, ceil 19: the 19th smallest of 20 is 590 ms (index 18).",
    "p95, canary: 95 × 20 / 100 = 19.0, ceil 19: the 19th smallest of 20 is 430 ms (index 18).",
    "p99, stable: 99 × 20 / 100 = 19.8, ceil 20: the 20th smallest of 20 is 750 ms (index 19), the maximum.",
    "p99, canary: 99 × 20 / 100 = 19.8, ceil 20: the 20th smallest of 20 is 1350 ms (index 19), the maximum.",
    "Dashed lines: the means, stable 546.75 ms and canary 303.50 ms. On the mean alone, canary is 243.25 ms faster.",
    "mean: canary is 243.25 ms faster. p50: canary is 340 ms faster. p95: canary is 160 ms faster. p99: canary is 600 ms slower. The mean hid the tail: 1 of the 20 canary samples is above a second.",
    "Practice variation: interpolate linearly between the two nearest ranks, the default of most numeric and plotting libraries.",
    "canary p95 by interpolation: position (20 - 1) × 95 / 100 = 18.05, between the 19th (430 ms) and 20th (1350 ms) smallest: 430 + 0.05 × 920 = 476.00 ms. Nearest rank said 430 ms: the methods differ by 46.00 ms here; stable p95 becomes 598.00 ms, and the tail story stands."],
  ["10 samples per deployment, time to first token in ms, in logged order. dedicated: 500 to 560 ms. shared: 170 to 1300 ms, 2 samples above a second.",
    "What shipped: the report compared means, 528.50 ms (dedicated) versus 395.00 ms (shared), and called the shared deployment faster.",
    "sorted(): a new list of the dedicated samples, smallest first, 500 to 560 ms; the input list is untouched.",
    "sorted(): the shared samples, smallest first. The two largest, 1150 and 1300 ms, land at ranks 9 and 10.",
    "p50, dedicated: 50 × 10 / 100 = 5.0, ceil 5: the 5th smallest of 10 is 525 ms (index 4).",
    "p50, shared: 50 × 10 / 100 = 5.0, ceil 5: the 5th smallest of 10 is 190 ms (index 4).",
    "p95, dedicated: 95 × 10 / 100 = 9.5, ceil 10: the 10th smallest of 10 is 560 ms (index 9), the maximum.",
    "p95, shared: 95 × 10 / 100 = 9.5, ceil 10: the 10th smallest of 10 is 1300 ms (index 9), the maximum.",
    "p99, dedicated: 99 × 10 / 100 = 9.9, ceil 10: the 10th smallest of 10 is 560 ms (index 9), the maximum.",
    "p99, shared: 99 × 10 / 100 = 9.9, ceil 10: the 10th smallest of 10 is 1300 ms (index 9), the maximum.",
    "Dashed lines: the means, dedicated 528.50 ms and shared 395.00 ms. On the mean alone, shared is 133.50 ms faster.",
    "mean: shared is 133.50 ms faster. p50: shared is 335 ms faster. p95: shared is 740 ms slower. p99: shared is 740 ms slower. The mean hid the tail: 2 of the 10 shared samples are above a second.",
    "Practice variation: interpolate linearly between the two nearest ranks, the default of most numeric and plotting libraries.",
    "shared p95 by interpolation: position (10 - 1) × 95 / 100 = 8.55, between the 9th (1150 ms) and 10th (1300 ms) smallest: 1150 + 0.55 × 150 = 1232.50 ms. Nearest rank said 1300 ms: the methods differ by 67.50 ms here; dedicated p95 becomes 555.50 ms, and the tail story stands."],
];

test('the further inputs replay what the Python solution does, and their captions state their own deployments, ranks and comparisons', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds.slice(0, 3).concat(Array(6).fill('pick'), ['mean', 'outro', 'practice-intro', 'practice']));
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows no deployment names from the lesson`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const end = sceneFor(alt, alt.timeline.duration);
    assert.equal(end.finished, true);
    assert.equal(end.practice.alpha, 1);
    assert.equal(end.practice.name, alt.names[1]);
    assert.equal(end.practice.position, alt.stored.deployments[alt.names[1]].interpolated.p95.position);
    assert.equal(end.practice.value, alt.stored.deployments[alt.names[1]].interpolated.p95.value);
    for (const name of alt.names) {
      assert.equal(end.panels[name].sortProgress, 1);
      assert.equal(end.panels[name].meanAlpha, 1);
      assert.deepEqual(end.panels[name].highlights.map((h) => [h.key, h.rank, h.value, h.alpha]),
        ['p50', 'p95', 'p99'].map((key) => [key, alt.stored.deployments[name].nearest[key].rank, alt.stored.deployments[name].nearest[key].value, 1]));
    }
  });
});

test('each further input: each sort step slides every bar from its logged place to its sorted slot, and each pick slides the cursor to its rank and lights the bar that holds the answer', () => {
  for (const alt of alternates) {
    const n = alt.trace.n;
    alt.names.forEach((name, panel) => {
      const { px, pitch, center } = geometry(alt, panel);
      const record = alt.stored.deployments[name];
      const slots = record.samples.map((value, index) => record.samples.map((v, i) => ({ v, i })).sort((p, q) => p.v - q.v || p.i - q.i).findIndex((entry) => entry.i === index));
      const beat = alt.timeline.beats.find((item) => item.kind === 'sort' && item.name === name);
      const tracks = record.samples.map(() => []);
      for (let local = 0; local <= beat.duration + 1e-9; local += 0.05) {
        const bars = drawnFor(alt, beat.start + Math.min(local, beat.duration - 1e-6)).rects.filter((item) => item.color === COLOR.bar);
        assert.equal(bars.length, 2 * n, 'every sample of both deployments is a bar');
        bars.slice(panel * n, panel * n + n).forEach((bar, index) => {
          assert.ok(near(bar.y, yOf(record.samples[index])) && near(bar.h, PY1 - yOf(record.samples[index])) && near(bar.w, pitch - 6), `${name}: bar ${index + 1} keeps its height`);
          tracks[index].push(bar.x);
        });
      }
      tracks.forEach((xs, index) => {
        const from = px + index * pitch + 3;
        const to = px + slots[index] * pitch + 3;
        assert.ok(near(xs[0], from) && near(xs.at(-1), to), `${name}: sample ${index + 1} goes from place ${index + 1} to slot ${slots[index] + 1}`);
        xs.forEach((x, step) => step === 0 || assert.ok((to - from) * (x - xs[step - 1]) >= -1e-9, `${name}: sample ${index + 1} never slides back`));
        if (from !== to) assert.ok(new Set(xs.map((x) => x.toFixed(3))).size >= 8, `${name}: sample ${index + 1} is seen sliding`);
      });
      const done = [];
      for (const pickBeat of alt.timeline.beats.filter((item) => item.kind === 'pick' && item.name === name)) {
        const pick = record.nearest[pickBeat.key];
        const xs = [];
        for (let local = 0; local <= pickBeat.duration + 1e-9; local += 0.05) {
          const cursor = drawnFor(alt, pickBeat.start + Math.min(local, pickBeat.duration - 1e-6)).paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && near(item.box[1], PY1 + 2) && near(item.box[3], PY1 + 10));
          assert.ok(cursor, `${pickBeat.key} ${name}: the cursor is under the axis`);
          xs.push((cursor.box[0] + cursor.box[2]) / 2);
        }
        assert.ok(near(xs[0], center(0)) && near(xs.at(-1), center(pick.rank - 1)), `${pickBeat.key} ${name}: the cursor goes from rank 1 to rank ${pick.rank}`);
        xs.forEach((x, step) => step === 0 || assert.ok(x >= xs[step - 1] - 1e-9, `${pickBeat.key} ${name}: the cursor never slides back`));
        assert.ok(new Set(xs.map((x) => x.toFixed(3))).size >= 8, `${pickBeat.key} ${name}: the cursor is seen sliding`);
        const drawn = drawnFor(alt, pickBeat.start + pickBeat.duration - 1e-6);
        const top = yOf(pick.value);
        assert.ok(drawn.rects.some((item) => item.color === COLOR.blue && item.alpha > 0.999 && near(item.x, px + pick.index * pitch + 3) && near(item.y, top) && near(item.h, PY1 - top)), `${pickBeat.key} ${name}: rank ${pick.rank} is lit`);
        assert.ok(drawn.rects.some((item) => item.color === COLOR.bar && near(item.x, px + pick.index * pitch + 3) && near(item.y, top)), `${pickBeat.key} ${name}: the lit slot holds the sample ${pick.value}`);
        assert.ok(textAt(drawn, String(pick.value), center(pick.index), top - 6 - (pick.rank % 2) * 12), `${pickBeat.key} ${name}: the value ${pick.value} above it`);
        assert.ok(textAt(drawn, `rank ${pick.rank}`, center(pick.rank - 1), PY1 + 24), `${pickBeat.key} ${name}: the cursor names rank ${pick.rank}`);
        done.push(`${pickBeat.key} ${pick.value}`);
        assert.ok(textAt(drawn, `nearest rank: ${done.join('   ')}`, px, PY1 + 46), `${pickBeat.key} ${name}: the results line lists the picks so far`);
      }
    });
  }
});

test('each further input: the means are dashed amber lines at their values, and the practice marks the interpolated p95 at its fractional position', () => {
  for (const alt of alternates) {
    const end = drawnFor(alt, alt.timeline.duration);
    alt.names.forEach((name, panel) => {
      const { px, center } = geometry(alt, panel);
      const record = alt.stored.deployments[name];
      const y = yOf(record.mean);
      assert.ok(end.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], px) && near(item.box[2], px + PANEL_W) && near(item.box[1], y) && near(item.box[3], y)), `${name}: the dashed mean line at ${f2(record.mean)} ms`);
      assert.ok(textAt(end, `mean ${f2(record.mean)}`, px + 2, y - 5), `${name}: the mean's label`);
      const line = `interpolated: ${['p50', 'p95', 'p99'].map((key) => `${key} ${f2(record.interpolated[key].value)}`).join('   ')}`;
      assert.ok(end.texts.some((item) => item.text === line && item.color === COLOR.green && near(item.x, px) && near(item.y, PY1 + 46)), `${name}: the interpolated results`);
      assert.ok(!end.texts.some((item) => item.text.startsWith('nearest rank: p50')), 'the nearest-rank results have faded');
      if (panel === 1) {
        const ip = record.interpolated.p95;
        const cx = center(ip.position);
        const dot = yOf(ip.value);
        assert.ok(end.paths.some((item) => item.kind === 'fill' && item.color === COLOR.green && near(item.box[0], cx - 4.5) && near(item.box[1], dot - 4.5) && near(item.box[3], dot + 4.5)), `the dot at position ${ip.position}, ${f2(ip.value)} ms`);
        assert.ok(end.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && near(item.box[0], cx) && near(item.box[2], cx) && near(item.box[1], dot) && near(item.box[3], PY1)), 'the dotted line from the axis to the dot');
        assert.ok(end.texts.some((item) => item.text === `position ${ip.position}: ${f2(ip.value)} ms` && item.align === 'right' && near(item.x, cx - 10) && near(item.y, dot - 26)), 'the dot is labelled');
        assert.ok(cx > center(ip.lower) && cx < center(ip.lower + 1), `the dot sits between ranks ${ip.lower + 1} and ${ip.lower + 2}`);
      }
    });
  }
});

// The text audit's box: 0.6 em a character, the top 0.78 em above the baseline, one em tall.
const boxOf = (item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * 0.6 * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, x0: left, x1: left + width, y0: item.y - 0.78 * size, y1: item.y - 0.78 * size + size };
};
const apart = (a, b, gap) => a.x1 + gap <= b.x0 || b.x1 + gap <= a.x0 || a.y1 + gap <= b.y0 || b.y1 + gap <= a.y0;
const layoutProblems = (run) => {
  const problems = new Set();
  const moments = [];
  for (let t = 0; t <= run.timeline.duration + 1e-9; t += 0.25) moments.push(Math.min(t, run.timeline.duration));
  for (const beat of run.timeline.beats) moments.push(beat.start + beat.duration - 1e-6);
  for (const t of moments) {
    const drawn = drawnFor(run, t);
    const texts = drawn.texts.filter((item) => item.alpha >= 0.6 && item.text.trim()).map(boxOf);
    for (const box of drawn.texts.filter((item) => item.alpha > 0).map(boxOf)) {
      if (box.x0 < 0 || box.x1 > W || box.y0 < 0 || box.y1 > H) problems.add(`"${box.text}" leaves the canvas`);
    }
    texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
      if (a.text === b.text && near(a.x0, b.x0) && near(a.y0, b.y0)) return;       // one sample picked twice: the same label in place
      if (!apart(a, b, 1)) problems.add(`"${a.text}" touches "${b.text}"`);
    }));
    const inPlot = (item) => item.y >= PY0 - 1e-9 && item.y + item.h <= PY1 + 1e-9;
    const bars = drawn.rects.filter((item) => (item.color === COLOR.bar || item.color === COLOR.blue) && item.alpha > 0 && inPlot(item)).map((item) => ({ x0: item.x, x1: item.x + item.w, y0: item.y, y1: item.y + item.h }));
    // The value labels above the picked ranks, the mean labels and the practice text: the marks drawn inside the plot.
    const marks = drawn.texts.filter((item) => item.alpha >= 0.6 && ((item.align === 'center' && /^\d+$/.test(item.text) && item.y < PY1) || /^mean \d/.test(item.text) || /^position /.test(item.text))).map(boxOf);
    for (const box of marks) for (const bar of bars) if (!apart(box, bar, 1)) problems.add(`"${box.text}" touches a bar`);
    for (const grid of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.line && near(item.box[1], item.box[3]) && item.box[1] < PY1 - 1)) {
      for (const box of marks) if (box.x1 > grid.box[0] && box.x0 < grid.box[2] && box.y0 - 1 <= grid.box[1] && grid.box[1] <= box.y1 + 1) problems.add(`a gridline runs through "${box.text}"`);
    }
    for (const line of drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0 && item.color === COLOR.amber && near(item.box[1], item.box[3]) && item.box[1] > PY0 && item.box[1] < PY1)) {
      for (const box of texts) if (box.x1 > line.box[0] && box.x0 < line.box[2] && box.y0 - 2 <= line.box[1] && line.box[1] <= box.y1 + 2) problems.add(`the mean line runs through "${box.text}"`);
    }
    for (const mark of drawn.paths.filter((item) => item.color === COLOR.green && item.alpha > 0 && item.box[1] < PY1 && item.box[3] <= PY1 + 1e-9)) {
      for (const box of texts) if (!apart(box, { x0: mark.box[0], x1: mark.box[2], y0: mark.box[1], y1: mark.box[3] }, 1)) problems.add(`the practice ${mark.kind === 'fill' ? 'dot' : 'line'} touches "${box.text}"`);
    }
    for (const dot of drawn.paths.filter((item) => item.kind === 'fill' && item.color === COLOR.green && item.alpha > 0 && item.box[3] <= PY1)) {
      for (const line of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[1], item.box[3]) && item.box[1] < PY1)) {
        const cx = (dot.box[0] + dot.box[2]) / 2;
        if (line.box[0] <= cx && cx <= line.box[2] && Math.abs((dot.box[1] + dot.box[3]) / 2 - line.box[1]) < 8) problems.add('the practice dot sits on its panel\'s mean line');
      }
    }
  }
  return [...problems];
};

test('each further input: every text stays on the canvas and apart from the others, and no value label, mean label or practice text meets a bar, a gridline, a mean line or the practice mark', () => {
  for (const alt of alternates) assert.deepEqual(layoutProblems(alt), [], `input ${alternates.indexOf(alt) + 2}`);
});
