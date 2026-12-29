// The lesson animation must replay the real intervals: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, measure, textbookInterval, wilsonInterval, overlap, casesNeeded, holds, percent, W, H } from '../scenarios/wilson-interval-for-a-pass-rate/visuals/passRateIntervalModel.js';
import { DROP, CLOSE_IN, PERFECT_WIDTH, COLOR, LEFT, AXIS_Y, ROW_Y, xOf, histX, HIST_BASE, HIST_H } from '../scenarios/wilson-interval-for-a-pass-rate/visuals/passRateIntervalModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/evals.json');
const expected = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const four = (pair) => pair.map((value) => value.toFixed(4));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([17, 19, 20].map((passed) => four(textbookInterval(passed, 20))), [['0.6935', '1.0065'], ['0.8545', '1.0455'], ['1.0000', '1.0000']]);
  assert.deepEqual([17, 19, 20].map((passed) => four(wilsonInterval(passed, 20))), [['0.6396', '0.9476'], ['0.7639', '0.9911'], ['0.8389', '1.0000']]);
  assert.deepEqual(four(wilsonInterval(19, 20, 2.576)), ['0.6817', '0.9941']);
  // With no failure the interval ends at exactly one, and with no pass it starts at exactly zero.
  for (let total = 1; total <= 2000; total += 1) {
    assert.equal(wilsonInterval(total, total)[1], 1);
    assert.equal(wilsonInterval(0, total)[0], 0);
  }
  // Mirrored for failures, and never off the scale.
  for (let total = 1; total <= 60; total += 1) {
    for (let passed = 0; passed <= total; passed += 1) {
      const [low, high] = wilsonInterval(passed, total);
      const [mirrorLow, mirrorHigh] = wilsonInterval(total - passed, total);
      assert.ok(low >= 0 && low <= passed / total && passed / total <= high && high <= 1 && high > low);
      assert.ok(Math.abs(low - (1 - mirrorHigh)) < 1e-12 && Math.abs(high - (1 - mirrorLow)) < 1e-12);
    }
  }
  assert.throws(() => wilsonInterval(0, 0), /there are no cases to count/);
  assert.throws(() => wilsonInterval(21, 20), /passed must be between 0 and 20, got 21/);
  assert.throws(() => wilsonInterval(-1, 20), /passed must be between 0 and 20, got -1/);
  assert.deepEqual([overlap([0.1, 0.5], [0.3, 0.9]), overlap([0.1, 0.5], [0.5, 0.9]), overlap([0.1, 0.3], [0.5, 0.9])], [[0.3, 0.5], [0.5, 0.5], null]);
  assert.deepEqual([casesNeeded(1.0, 0.05), casesNeeded(0.95, 0.10), casesNeeded(0.85, 0.10), casesNeeded(0.5, 0.10), casesNeeded(1.0, 0.8)], [73, 83, 196, 381, 1]);
  assert.throws(() => casesNeeded(0.5, 0.01, 1000), /no eval of up to 1000 cases is that precise/);
  assert.equal(casesNeeded(1.0, 0.05, 73), 73);
  const { histogram, trueRate } = data.simulation;
  assert.deepEqual([holds(textbookInterval, histogram, 20, trueRate), holds(wilsonInterval, histogram, 20, trueRate)], [6396, 9226]);
  assert.equal(Object.values(histogram).reduce((sum, evals) => sum + evals, 0), 10000);
  assert.deepEqual([percent(0.8388698745050669), percent(1.0064900000000001), percent(1)], ['83.9%', '100.6%', '100.0%']);
  assert.deepEqual(data.passed, [17, 19, 20], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'luck', 'wilson', 'shared', 'coverage', 'more', 'practice']);
});

test('captions state the measured results, in the same words as the Python output', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['An eval of 20 cases. The old prompt passed 17 of them, and the new one passes all 20',
    'For 17 and 19 of 20 it runs past 100%, and for 20 of 20 it has no width at all: 100.0% to 100.0%',
    'Suppose the true rate is 95%. Of 10,000 simulated evals of 20 cases, 3,585 pass every case. That is the second most likely result',
    'For 20 of 20 it runs from 83.9% to 100.0%: there may be as much as 1 failure in 6',
    'The intervals for 17 of 20 and 20 of 20 share the range from 83.9% to 94.8%. Twenty cases cannot tell the old prompt from the new one',
    'what the dashboard showed holds it 6,396 times, and the Wilson interval 9,226 times',
    '170 of 200 gives 79.4% to 89.3%, and 200 of 200 gives 98.1% to 100.0%. Now the two are apart',
    'How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  const end = scene(timeline.duration);
  for (const row of end.rows) {
    for (const value of [...row.textbook, ...row.wilson]) assert.ok(output.includes(percent(value)), `${percent(value)} is printed by solution.py`);
  }
  for (const value of [...end.shared.range, ...timeline.values.more.old, ...timeline.values.more.new]) assert.ok(output.includes(percent(value)), percent(value));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what the dashboard showed comes first, then the simulated evals, then the Wilson intervals', () => {
  const intro = beatOf('intro');
  const early = scene(intro.start + intro.duration - 0.01);
  assert.ok(early.rows.every((row) => row.shown === 1 && row.dashboard === 0 && row.wilsonAlpha === 0));
  const shipped = beatOf('shipped');
  const sent = scene(shipped.start + shipped.duration - 0.01);
  assert.ok(sent.rows.every((row) => row.dashboard === 1 && row.wilsonAlpha === 0), 'the three amber intervals stand alone first');
  assert.ok(sent.histogram.every((entry) => entry.grown === 0));
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const key of ['shown', 'dashboard', 'wilsonAlpha']) {
      const values = at.rows.map((row) => row[key]);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${key} goes row by row at ${t}`);
    }
    if (at.rows.some((row) => row.wilsonAlpha > 0)) assert.ok(at.histogram.every((entry) => entry.grown === 1), `the histogram is complete before the Wilson intervals at ${t}`);
    if (at.shared.alpha > 0) assert.ok(at.rows.every((row) => row.wilsonAlpha === 1), `the shared range waits for the three intervals at ${t}`);
    if (at.coverage.alpha > 0) assert.equal(at.shared.alpha, 1);
    assert.ok(at.coverage.dashboard >= at.coverage.wilson, `the dashboard is counted first at ${t}`);
    if (at.rows.some((row) => row.more && row.more.alpha > 0)) assert.equal(at.coverage.wilson, 1, `ten times the cases come after the counts at ${t}`);
  }
});

test('the histogram holds the ten thousand evals, and the bar of perfect scores is marked', () => {
  const luck = beatOf('luck');
  const end = scene(luck.start + luck.duration - 0.01);
  assert.deepEqual(end.histogram.map((entry) => [entry.passed, entry.evals, entry.all, entry.grown]),
    [[15, 19, false, 1], [16, 118, false, 1], [17, 637, false, 1], [18, 1863, false, 1], [19, 3778, false, 1], [20, 3585, true, 1]]);
  assert.equal(end.histogram.reduce((sum, entry) => sum + entry.evals, 0), end.simulation.runs);
  assert.deepEqual([end.simulation.runs, end.simulation.trueRate], [10000, 0.95]);
  for (let t = luck.start; t < luck.start + luck.duration; t += 0.05) {
    const grown = scene(t).histogram.map((entry) => entry.grown);
    for (let index = 1; index < grown.length; index += 1) assert.ok(grown[index - 1] >= grown[index], `the bars grow from the left at ${t}`);
  }
});

test('the final scene holds the three rows, the shared range, the two counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.rows.map((row) => [row.passed, four(row.textbook), four(row.wilson), row.shown, row.dashboard, row.wilsonAlpha]),
    [[17, ['0.6935', '1.0065'], ['0.6396', '0.9476'], 1, 1, 1], [19, ['0.8545', '1.0455'], ['0.7639', '0.9911'], 1, 1, 1], [20, ['1.0000', '1.0000'], ['0.8389', '1.0000'], 1, 1, 1]]);
  assert.deepEqual(end.rows.map((row) => row.more && [row.more.passed, row.more.cases, four(row.more.interval), row.more.alpha]),
    [[170, 200, ['0.7939', '0.8929'], 1], null, [200, 200, ['0.9812', '1.0000'], 1]]);
  assert.deepEqual([end.shared.alpha, four(end.shared.range)], [1, ['0.8389', '0.9476']]);
  assert.deepEqual(end.coverage, { alpha: 1, dashboard: 1, wilson: 1, textbookHolds: 6396, wilsonHolds: 9226 });
  assert.deepEqual([end.practice, end.practiceTrace], [1, { perfect: 73, usual: 83, points: '16.1' }]);
  assert.deepEqual(measure(data).more.apart, true);
});

test('every sampled moment is consistent: three rows, six bars, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.rows.length, at.histogram.length], [3, 6]);
    const values = [...at.rows.flatMap((row) => [row.shown, row.dashboard, row.wilsonAlpha, row.more ? row.more.alpha : 0]), ...at.histogram.map((entry) => entry.grown),
      at.simulation.alpha, at.shared.alpha, at.coverage.alpha, at.coverage.dashboard, at.coverage.wilson, at.practice];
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat, from = 0) => { const out = []; for (let t = beat.start + from; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const values = timeline.values;
// A text comes into place from `offset` px away (above when negative), moving only toward it.
const settles = (match, beat, what, rest, offset) => {
  const ys = [];
  for (const t of momentsIn(beat)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys.map((y) => (offset < 0 ? y : -y)), what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest + offset, 1) && near(ys[ys.length - 1], rest), `${what} comes ${Math.abs(offset)} px into place`);
};
const dropsIn = (match, beat, what, rest) => settles(match, beat, what, rest, -DROP);
// The lines packed under a count rise from below, where nothing is drawn yet when they come.
const risesIn = (match, beat, what, rest) => settles(match, beat, what, rest, DROP);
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
// The bars of one row of the scale: 8 px high, at the height given.
const barsAt = (drawn, color, y) => drawn.rects.filter((item) => item.color === color && near(item.h, 8) && near(item.y, y, 1e-6) && item.alpha > 0);

test('each count drops in with its white tick at its pass rate, one row after another', () => {
  const beat = beatOf('intro');
  const firsts = values.rows.map((row, index) => {
    const y = ROW_Y[index];
    const ticks = [];
    let first = null;
    for (const t of momentsIn(beat)) {
      const tick = drawnAt(t).rects.find((item) => item.color === COLOR.ink && near(item.w, 2) && near(item.h, 9) && near(item.x, Math.round(xOf(row.rate)) - 1) && item.alpha > 0);
      if (tick) { ticks.push(tick.y); first ??= t; }
    }
    rising(ticks, `the tick of ${row.passed} of 20`);
    assert.ok(distinct(ticks) >= 5 && near(ticks[0], y - 24 - DROP, 1) && near(ticks[ticks.length - 1], y - 24), `the tick of ${row.passed} of 20 is seen dropping onto its rate`);
    dropsIn((item) => item.text === `${row.passed} of ${values.cases} pass: ${percent(row.rate)}`, beat, `the count ${row.passed} of 20`, y - 14);
    return first;
  });
  rising(firsts, 'the rows come in order');
  assert.equal(new Set(firsts).size, 3);
});

test('what the dashboard showed grows out of the rate both ways, turning red past 100%, and the perfect score has no width to grow', () => {
  const beat = beatOf('shipped');
  values.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    const spans = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const [amber] = barsAt(drawn, COLOR.amber, y - 8);
      if (!amber) continue;
      const [red] = barsAt(drawn, COLOR.red, y - 8);
      if (red) assert.ok(near(red.x, xOf(1)) && near(amber.x + amber.w, xOf(1), 1e-6), 'red takes over at 100%');
      if (amber.w <= 2 + 1e-9 || (red && red.w <= 2 + 1e-9)) continue;
      const span = [amber.x, red ? red.x + red.w : amber.x + amber.w];
      assert.ok(near((span[0] + span[1]) / 2, xOf(row.rate), 1e-6), `the interval of ${row.passed} of 20 is centred on its rate as it grows`);
      spans.push(span);
    }
    if (row.textbook[0] === row.textbook[1]) {
      assert.equal(spans.length, 0, 'the perfect score is a single mark');
      const [mark] = barsAt(drawnAt(beat.start + beat.duration - 0.01), COLOR.amber, y - 8);
      assert.ok(near(mark.x, xOf(1)) && near(mark.w, 2), 'at 100%, with no width');
      dropsIn((item) => item.text === 'no width', beat, 'its label', y);
      risesIn((item) => item.text === `dashboard ${percent(row.textbook[0])} to ${percent(row.textbook[1])}`, beat, 'its dashboard line', y);
      return;
    }
    rising(spans.map(([low, high]) => high - low), `the interval of ${row.passed} of 20`);
    assert.ok(distinct(spans.map(([low, high]) => high - low)) >= 5 && near(spans[spans.length - 1][0], xOf(row.textbook[0]), 1e-6) && near(spans[spans.length - 1][1], xOf(row.textbook[1]), 1e-6),
      `the interval of ${row.passed} of 20 is seen growing to the rate plus or minus 1.96 standard errors`);
    assert.ok(row.textbook[1] > 1, 'and it runs past 100%');
    risesIn((item) => item.text === `dashboard ${percent(row.textbook[0])} to ${percent(row.textbook[1])}`, beat, `the dashboard line of ${row.passed} of 20`, y);
  });
});

test('the histogram\'s counts ride their bars, and a ring closes on the evals that pass every case once every bar has grown', () => {
  const beat = beatOf('luck');
  const most = Math.max(...Object.values(data.simulation.histogram));
  const entries = Object.entries(data.simulation.histogram);
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    entries.forEach(([, evals], index) => {
      const bar = drawn.rects.find((item) => near(item.x, histX(index)) && near(item.w, 42));
      if (!bar) return;
      const count = drawn.texts.find((item) => item.text === evals.toLocaleString('en-US') && near(item.x, histX(index) + 21));
      assert.ok(count && near(count.y, bar.y - 5, 1e-6), 'each count rides the top of its bar');
    });
  }
  const index = entries.findIndex(([passed]) => Number(passed) === values.cases);
  const height = HIST_H * entries[index][1] / most;
  const box = [histX(index) - 4, HIST_BASE - height - 18, 50, height + 22];
  closesIn(beat, COLOR.amber, box, 'the ring on the perfect scores');
  const first = momentsIn(beat).find((t) => ringsOf(drawnAt(t), COLOR.amber, box).length);
  assert.ok(scene(first).histogram.every((entry) => entry.grown === 1), 'only once every bar has grown');
  assert.equal(entries[index][1], trace.simulation.allPass);
  dropsIn((item) => item.text.startsWith(`${trace.simulation.runs.toLocaleString('en-US')} evals of`), beat, 'the title of the histogram', 306);
});

test('each Wilson interval comes out of what the dashboard showed, moving down to its own row as it takes its own ends inside 100%', () => {
  const beat = beatOf('wilson');
  values.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    const seen = [];
    for (const t of momentsIn(beat)) {
      const bar = drawnAt(t).rects.find((item) => item.color === COLOR.green && near(item.h, 8) && item.y >= y - 8 - 1e-6 && item.y <= y + 6 + 1e-6 && item.alpha > 0);
      if (bar) seen.push(bar);
    }
    rising(seen.map((bar) => bar.y), `the Wilson interval of ${row.passed} of 20`);
    rising(seen.map((bar) => -bar.x), `its low end`);
    rising(seen.map((bar) => -(bar.x + bar.w)), `its high end`);
    const [first, last] = [seen[0], seen[seen.length - 1]];
    assert.ok(distinct(seen.map((bar) => bar.y)) >= 5 && near(first.y, y - 8, 0.5) && near(last.y, y + 6), `the Wilson interval of ${row.passed} of 20 is seen moving down from the dashboard's row`);
    assert.ok(near(first.x, xOf(row.textbook[0]), 2), 'it starts where the dashboard\'s interval starts');
    assert.ok(near(last.x, xOf(row.wilson[0]), 1e-6) && near(last.x + last.w, xOf(row.wilson[1]), 1e-6) && last.x + last.w <= xOf(1) + 1e-6, 'it ends on its own range, inside 100%');
    risesIn((item) => item.text === `Wilson    ${percent(row.wilson[0])} to ${percent(row.wilson[1])}`, beat, `the Wilson line of ${row.passed} of 20`, y + 14);
  });
});

test('rings mark the two intervals that share a range, and the band of that range draws down the scale', () => {
  const beat = beatOf('shared');
  const [old, , fresh] = values.rows;
  for (const [row, index] of [[old, 0], [fresh, 2]]) {
    closesIn(beat, COLOR.green, [xOf(row.wilson[0]) - 3, ROW_Y[index] + 3, xOf(row.wilson[1]) - xOf(row.wilson[0]) + 6, 14], `the ring on ${row.passed} of 20`);
  }
  const shared = overlap(old.wilson, fresh.wilson);
  assert.deepEqual(shared, values.shared);
  const heights = [];
  for (const t of momentsIn(beat)) {
    const band = drawnAt(t).rects.find((item) => item.color === COLOR.green && near(item.y, 56) && item.alpha > 0);
    if (band) { assert.ok(near(band.x, xOf(shared[0])) && near(band.w, xOf(shared[1]) - xOf(shared[0])), 'the band covers the shared range'); heights.push(band.h); }
  }
  rising(heights, 'the band');
  assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], AXIS_Y - 56), 'the band is seen drawn down the scale');
  dropsIn((item) => item.text.startsWith('both prompts fit a true rate from'), beat, 'its label', AXIS_Y + 34);
});

test('the counts of evals whose interval holds the true rate grow, and their lines drop in', () => {
  const beat = beatOf('coverage');
  dropsIn((item) => item.text === 'evals whose interval holds the true rate:', beat, 'the title', 306);
  dropsIn((item) => item.text.startsWith('what the dashboard showed: '), beat, 'the count of the dashboard', 318 + 28);
  dropsIn((item) => item.text.startsWith('the Wilson interval: '), beat, 'the count of the Wilson interval', 364 + 28);
});

test('ten times the cases narrow each Wilson interval into the white bar below it', () => {
  const beat = beatOf('more');
  values.rows.forEach((row, index) => {
    if (index === 1) return;
    const y = ROW_Y[index];
    const interval = index === 0 ? values.more.old : values.more.new;
    const seen = [];
    for (const t of momentsIn(beat)) {
      const bar = drawnAt(t).rects.find((item) => item.color === COLOR.ink && near(item.h, 8) && item.y >= y + 6 - 1e-6 && item.y <= y + 20 + 1e-6 && item.alpha > 0);
      if (bar) seen.push(bar);
    }
    rising(seen.map((bar) => bar.y), `the bar of ten times the cases in row ${index + 1}`);
    rising(seen.map((bar) => -bar.w), 'it narrows');
    const [first, last] = [seen[0], seen[seen.length - 1]];
    assert.ok(distinct(seen.map((bar) => bar.w)) >= 5 && near(first.y, y + 6, 0.5) && near(first.w, xOf(row.wilson[1]) - xOf(row.wilson[0]), 2), 'it starts as the Wilson interval of twenty cases');
    assert.ok(near(last.y, y + 20) && near(last.x, xOf(interval[0]), 1e-6) && near(last.x + last.w, Math.max(xOf(interval[0]) + 2, xOf(interval[1])), 1e-6), 'and ends on the interval of two hundred');
    const more = index === 0 ? values.more.passed : values.more.cases;
    risesIn((item) => item.text === `${more} of ${values.more.cases}: ${percent(interval[0])} to ${percent(interval[1])}`, beat, `the line of ${more} of ${values.more.cases}`, y + 28);
  });
  assert.equal(overlap(values.more.old, values.more.new), null, 'the two are apart');
});

test('the practice, turned around, narrows the interval of a perfect score as the cases grow, until its low end passes 95%, and then it leaves', () => {
  const beat = beatOf('practice');
  const target = 1 - PERFECT_WIDTH;
  const y = ROW_Y[2];
  const lengths = [];
  const lefts = [];
  const counts = [];
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], xOf(target)) && near(item.box[2], xOf(target)) && item.alpha > 0);
    if (line) { assert.ok(near(line.box[1], 56)); lengths.push(line.box[3] - 56); }
    const outline = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.box[2] - item.box[0] > 1 && near(item.box[1], y + 3) && item.alpha > 0);
    const counter = drawn.texts.find((item) => /^\d+ of \d+$/.test(item.text) && near(item.x, xOf(1) + 9) && item.alpha > 0);
    if (!outline) continue;
    const n = Number(counter.text.split(' of ')[0]);
    assert.equal(counter.text, `${n} of ${n}`, 'a perfect score');
    assert.ok(near(outline.box[0], xOf(wilsonInterval(n, n)[0]) - 2, 1e-6) && near(outline.box[2], xOf(1) + 2, 1e-6), `the outline is the interval of ${n} of ${n}`);
    lefts.push(outline.box[0]);
    counts.push(n);
  }
  rising(lengths, 'the line at 95%');
  assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], AXIS_Y - 56), 'the line at 95% is seen drawn down the scale');
  rising(counts, 'the cases');
  rising(lefts, 'the low end');
  assert.ok(counts[0] <= values.cases + 1 && counts[counts.length - 1] === trace.practice.perfect && distinct(lefts) >= 8, 'the cases are seen growing from 20 to the answer');
  assert.ok(wilsonInterval(trace.practice.perfect, trace.practice.perfect)[0] >= target && wilsonInterval(trace.practice.perfect - 1, trace.practice.perfect - 1)[0] < target, 'the answer is the first count whose low end passes 95%');
  counts.filter((n) => n < trace.practice.perfect).forEach((n) => assert.ok(wilsonInterval(n, n)[0] < target, `${n} cases are not enough`));
  const gone = drawnAt(beat.start + beat.duration - 0.01);
  assert.equal(gone.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 0, 'it is gone before the step ends');
  dropsIn((item) => item.text.startsWith('practice: a perfect score'), beat, 'the practice line', 446);
});

test('the finished picture holds none of the passing marks', () => {
  const drawn = drawnAt(timeline.duration);
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color !== COLOR.line).length, 0, 'no ring, no line and no outline');
  assert.equal(drawn.strokes.length, 2, 'the two frames of the counts');
  assert.ok(!drawn.texts.some((item) => /^\d+ of \d+$/.test(item.text)), 'no count of cases from the practice');
});

test('no line packed under a count touches the line above it while it comes into place', () => {
  const rowsOfText = (drawn) => drawn.texts.filter((item) => item.x === LEFT && item.y < AXIS_Y && item.alpha > 0);
  for (let t = 0; t <= timeline.duration; t += 0.02) {
    const lines = rowsOfText(drawnAt(t)).map((item) => item.y).sort((a, b) => a - b);
    // The text is 10.5 px: baselines 12 px apart leave the glyphs clear of each other (they rest 14 px apart).
    for (let index = 1; index < lines.length; index += 1) assert.ok(lines[index] - lines[index - 1] >= 12 - 1e-6, `lines ${lines[index - 1].toFixed(1)} and ${lines[index].toFixed(1)} at ${t.toFixed(2)} s`);
  }
});
