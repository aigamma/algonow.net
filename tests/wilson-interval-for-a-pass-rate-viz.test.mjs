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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further evals (alternate-inputs.json): twenty-five cases with a true rate of
// 96%, and forty cases with a true rate of 98%, each with the histogram of the lesson's seeded simulation, which the
// Python suite runs again. Their traces (alternate-traces.json) are what the Python suite derives from the real
// functions. The tests below hold each to what the lesson's own eval is held to, against numbers found here apart
// from the model: what the dashboard showed from its formula, each Wilson interval as the two roots of its equation,
// the range two of them share, and the counts of the histogram.
import { frame } from './helpers/lesson-motion.mjs';

const alternateInputs = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built, input);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's eval");
const FURTHER_LABELS = ['twenty-five cases at 96%', 'forty cases at 98%'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);

// A true rate p fits `passed` of `total` when the rate is within 1.96 standard errors of p: total (rate - p)^2 is at
// most 1.96^2 p (1 - p). The two roots of that equation, found by halving, are the ends of the Wilson interval.
const Z = 1.96;
const rootsOf = (passed, total) => {
  const rate = passed / total;
  const misfit = (p) => total * (rate - p) ** 2 - Z * Z * p * (1 - p);
  const edge = (inside, outside) => {
    for (let step = 0; step < 200; step += 1) { const middle = (inside + outside) / 2; if (misfit(middle) <= 0) inside = middle; else outside = middle; }
    return inside;
  };
  return [rate === 0 ? 0 : edge(rate, 0), rate === 1 ? 1 : edge(rate, 1)];
};
const dashboardOf = (passed, total) => { const rate = passed / total; const half = Z * Math.sqrt(rate * (1 - rate) / total); return [rate - half, rate + half]; };
const pct = (value) => `${(100 * value).toFixed(1)}%`;
const spanOf = ([low, high]) => `${pct(low)} to ${pct(high)}`;
const grouped = (count) => count.toLocaleString('en-US');
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS_OF = { 2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety' };
const wordsFor = (count) => (count < 20 ? SMALL[count] : [TENS_OF[Math.floor(count / 10)], ...(count % 10 ? [SMALL[count % 10]] : [])].join('-'));
// Everything the captions and the picture state of an eval, found from the eval alone.
const studyOf = (input) => {
  const { cases, passed, simulation } = input;
  const rows = passed.map((count) => ({ passed: count, rate: count / cases, textbook: dashboardOf(count, cases), wilson: rootsOf(count, cases) }));
  const [old, middle, fresh] = rows;
  const entries = Object.entries(simulation.histogram).map(([count, evals]) => [Number(count), evals]).sort((a, b) => a[0] - b[0]);
  const allPass = simulation.histogram[cases];
  const held = (interval) => entries.reduce((sum, [count, evals]) => { const [low, high] = interval(count, cases); return sum + (low <= simulation.trueRate && simulation.trueRate <= high ? evals : 0); }, 0);
  const above = entries.filter(([, evals]) => evals > allPass).length;
  // The practice: the smallest eval whose perfect score has a Wilson interval no wider than 5 points.
  let perfect = 1;
  while (1 - rootsOf(perfect, perfect)[0] > 0.05) perfect += 1;
  return { cases, rows, old, middle, fresh, shared: [Math.max(old.wilson[0], fresh.wilson[0]), Math.min(old.wilson[1], fresh.wilson[1])],
    more: { cases: 10 * cases, passed: 10 * passed[0], old: rootsOf(10 * passed[0], 10 * cases), new: rootsOf(10 * cases, 10 * cases) },
    entries, allPass, above, alike: entries.filter(([, evals]) => evals === allPass).length - 1, place: ['most', 'second most', 'third most'][above],
    textbookHolds: held(dashboardOf), wilsonHolds: held(rootsOf), failureIn: Math.round(1 / (1 - fresh.wilson[0])), perfect };
};
// The eight captions, written here from the eval alone.
const captionsFor = (input) => {
  const s = studyOf(input);
  const { cases, old, middle, fresh, more } = s;
  const { runs, trueRate } = input.simulation;
  const evalsOf = (count, kind = '') => `${grouped(count)} ${kind}eval${count === 1 ? '' : 's'}`;
  const timesOf = (count) => `${grouped(count)} time${count === 1 ? '' : 's'}`;
  const word = wordsFor(cases);
  return [
    `An eval of ${cases} cases. The old prompt passed ${old.passed} of them, and the new one passes all ${cases}. How much does ${cases} of ${cases} say about the true pass rate?`,
    `What shipped is the rate plus or minus 1.96 standard errors. For ${old.passed} and ${middle.passed} of ${cases} it runs past 100%, and for ${cases} of ${cases} it has no width at all: ${spanOf(fresh.textbook)}.`,
    `Is a perfect score proof? Suppose the true rate is ${Math.round(100 * trueRate)}%. Of ${evalsOf(runs, 'simulated ')} of ${cases} cases, ${grouped(s.allPass)} ${s.allPass === 1 ? 'passes' : 'pass'} every case. That is the ${s.place} likely result.`,
    `The Wilson interval is the range of true rates that fit a count. For ${cases} of ${cases} it runs from ${pct(fresh.wilson[0])} to ${pct(fresh.wilson[1])}: there may be as much as 1 failure in ${s.failureIn}.`,
    `The intervals for ${old.passed} of ${cases} and ${cases} of ${cases} share the range from ${pct(s.shared[0])} to ${pct(s.shared[1])}. ${word[0].toUpperCase()}${word.slice(1)} cases cannot tell the old prompt from the new one.`,
    `How often does each interval hold the true rate? In the same ${evalsOf(runs)}, what the dashboard showed holds it ${timesOf(s.textbookHolds)}, and the Wilson interval ${timesOf(s.wilsonHolds)}.`,
    `Ten times the cases narrow the intervals. ${more.passed} of ${more.cases} gives ${spanOf(more.old)}, and ${more.cases} of ${more.cases} gives ${spanOf(more.new)}. Now the two are apart.`,
    `Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is ${s.perfect}.`,
  ];
};
// Every text of the finished picture, written here from the eval alone: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const { cases } = s;
  const { runs, trueRate } = input.simulation;
  const most = Math.max(...s.entries.map(([, evals]) => evals));
  const texts = [
    [`what does a pass rate from ${cases} cases say about the true pass rate?`, LEFT, 36, COLOR.ink],
    ['past 100%', 860, 52, COLOR.dim],
    ...[0.6, 0.7, 0.8, 0.9, 1].map((tick) => [`${Math.round(100 * tick)}%`, xOf(tick), AXIS_Y + 18, COLOR.dim]),
    [`both prompts fit a true rate from ${pct(s.shared[0])} to ${pct(s.shared[1])}`, (xOf(s.shared[0]) + xOf(s.shared[1])) / 2, AXIS_Y + 34, COLOR.green],
  ];
  s.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    texts.push([`${row.passed} of ${cases} pass: ${pct(row.rate)}`, LEFT, y - 14, COLOR.ink], [`dashboard ${spanOf(row.textbook)}`, LEFT, y, COLOR.amber]);
    if (row.passed === cases) texts.push(['no width', xOf(1) + 9, y, COLOR.amber]);
    texts.push([`Wilson    ${spanOf(row.wilson)}`, LEFT, y + 14, COLOR.green]);
    if (index !== 1) {
      const [count, interval] = index === 0 ? [s.more.passed, s.more.old] : [s.more.cases, s.more.new];
      texts.push([`${count} of ${s.more.cases}: ${spanOf(interval)}`, LEFT, y + 28, COLOR.ink]);
    }
  });
  texts.push([`${grouped(runs)} eval${runs === 1 ? '' : 's'} of ${cases} cases, when the true rate is ${Math.round(100 * trueRate)}%:`, LEFT, 306, COLOR.ink]);
  s.entries.forEach(([count, evals], index) => {
    const color = count === cases ? COLOR.amber : COLOR.dim;
    texts.push([grouped(evals), histX(index) + 21, HIST_BASE - Math.max(1, HIST_H * evals / most) - 5, color], [String(count), histX(index) + 21, 410, color]);
  });
  texts.push([`cases passed, of ${cases}`, 40, 424, COLOR.dim], ['evals whose interval holds the true rate:', 470, 306, COLOR.ink],
    [`what the dashboard showed: ${grouped(s.textbookHolds)} of ${grouped(runs)}`, 470, 346, COLOR.amber],
    [`the Wilson interval: ${grouped(s.wilsonHolds)} of ${grouped(runs)}`, 470, 392, COLOR.green],
    [`practice: a perfect score shows a true rate above 95% only from ${s.perfect} cases on; ${cases} cases leave ${(100 * (1 - s.fresh.wilson[0])).toFixed(1)} points of doubt`, LEFT, 446, COLOR.amber],
    ['the rate plus or minus 1.96 standard errors', LEFT + 30, 467, COLOR.dim], ['rates that cannot be', 390, 467, COLOR.dim], ['the true rates that fit the count', 578, 467, COLOR.dim]);
  return texts;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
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
    const still = drawnFor(replay, beat.start + beat.duration - 0.01).texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};

const PUBLISHED = [
  "An eval of 20 cases. The old prompt passed 17 of them, and the new one passes all 20. How much does 20 of 20 say about the true pass rate?",
  "What shipped is the rate plus or minus 1.96 standard errors. For 17 and 19 of 20 it runs past 100%, and for 20 of 20 it has no width at all: 100.0% to 100.0%.",
  "Is a perfect score proof? Suppose the true rate is 95%. Of 10,000 simulated evals of 20 cases, 3,585 pass every case. That is the second most likely result.",
  "The Wilson interval is the range of true rates that fit a count. For 20 of 20 it runs from 83.9% to 100.0%: there may be as much as 1 failure in 6.",
  "The intervals for 17 of 20 and 20 of 20 share the range from 83.9% to 94.8%. Twenty cases cannot tell the old prompt from the new one.",
  "How often does each interval hold the true rate? In the same 10,000 evals, what the dashboard showed holds it 6,396 times, and the Wilson interval 9,226 times.",
  "Ten times the cases narrow the intervals. 170 of 200 gives 79.4% to 89.3%, and 200 of 200 gives 98.1% to 100.0%. Now the two are apart.",
  "Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.",
];
const PUBLISHED_TEXTS = [
  ["what does a pass rate from 20 cases say about the true pass rate?",28,36,"#e9edf6"],
  ["past 100%",860,52,"#9aa5bd"],
  ["60%",250,264,"#9aa5bd"],
  ["70%",385.56,264,"#9aa5bd"],
  ["80%",521.11,264,"#9aa5bd"],
  ["90%",656.67,264,"#9aa5bd"],
  ["100%",792.22,264,"#9aa5bd"],
  ["both prompts fit a true rate from 83.9% to 94.8%",647.52,280,"#62d98a"],
  ["17 of 20 pass: 85.0%",28,66,"#e9edf6"],
  ["dashboard 69.4% to 100.6%",28,80,"#f0b94b"],
  ["Wilson    64.0% to 94.8%",28,94,"#62d98a"],
  ["170 of 200: 79.4% to 89.3%",28,108,"#e9edf6"],
  ["19 of 20 pass: 95.0%",28,128,"#e9edf6"],
  ["dashboard 85.4% to 104.6%",28,142,"#f0b94b"],
  ["Wilson    76.4% to 99.1%",28,156,"#62d98a"],
  ["20 of 20 pass: 100.0%",28,190,"#e9edf6"],
  ["dashboard 100.0% to 100.0%",28,204,"#f0b94b"],
  ["no width",801.22,204,"#f0b94b"],
  ["Wilson    83.9% to 100.0%",28,218,"#62d98a"],
  ["200 of 200: 98.1% to 100.0%",28,232,"#e9edf6"],
  ["10,000 evals of 20 cases, when the true rate is 95%:",28,306,"#e9edf6"],
  ["19",61,390,"#9aa5bd"],
  ["15",61,410,"#9aa5bd"],
  ["118",119,389.06,"#9aa5bd"],
  ["16",119,410,"#9aa5bd"],
  ["637",177,380.55,"#9aa5bd"],
  ["17",177,410,"#9aa5bd"],
  ["1,863",235,360.43,"#9aa5bd"],
  ["18",235,410,"#9aa5bd"],
  ["3,778",293,329,"#9aa5bd"],
  ["19",293,410,"#9aa5bd"],
  ["3,585",351,332.17,"#f0b94b"],
  ["20",351,410,"#f0b94b"],
  ["cases passed, of 20",40,424,"#9aa5bd"],
  ["evals whose interval holds the true rate:",470,306,"#e9edf6"],
  ["what the dashboard showed: 6,396 of 10,000",470,346,"#f0b94b"],
  ["the Wilson interval: 9,226 of 10,000",470,392,"#62d98a"],
  ["practice: a perfect score shows a true rate above 95% only from 73 cases on; 20 cases leave 16.1 points of doubt",28,446,"#f0b94b"],
  ["the rate plus or minus 1.96 standard errors",58,467,"#9aa5bd"],
  ["rates that cannot be",390,467,"#9aa5bd"],
  ["the true rates that fit the count",578,467,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119"],
  [792.22,56,67.78,190,"#151c2b"],
  [573.8,56,147.43,190,"#62d98a"],
  [588,56,2,9,"#e9edf6"],
  [376.75,72,415.47,8,"#f0b94b"],
  [792.22,72,8.8,8,"#e2606c"],
  [303.65,86,417.59,8,"#62d98a"],
  [512.9,100,134.09,8,"#e9edf6"],
  [723,118,2,9,"#e9edf6"],
  [594.96,134,197.26,8,"#f0b94b"],
  [792.22,134,61.7,8,"#e2606c"],
  [472.13,148,308.06,8,"#62d98a"],
  [791,180,2,9,"#e9edf6"],
  [792.22,196,2,8,"#f0b94b"],
  [573.8,210,218.42,8,"#62d98a"],
  [766.68,224,25.55,8,"#e9edf6"],
  [40,395,42,1,"#8696b8"],
  [98,394.06,42,1.94,"#8696b8"],
  [156,385.55,42,10.45,"#8696b8"],
  [214,365.43,42,30.57,"#8696b8"],
  [272,334,42,62,"#8696b8"],
  [330,337.17,42,58.83,"#f0b94b"],
  [470,318,191.88,13,"#f0b94b"],
  [470,364,276.78,13,"#62d98a"],
  [28,458,21,9,"#f0b94b"],
  [360,458,21,9,"#e2606c"],
  [548,458,21,9,"#62d98a"],
];
const PUBLISHED_STROKES = [
  [470.5,318.5,300,12,"#232c40"],
  [470.5,364.5,300,12,"#232c40"],
];
const PUBLISHED_PATHS = [
  ["stroke",250,56,860,251,"#232c40"],
];
const FURTHER_CAPTIONS = [
  [
    "An eval of 25 cases. The old prompt passed 22 of them, and the new one passes all 25. How much does 25 of 25 say about the true pass rate?",
    "What shipped is the rate plus or minus 1.96 standard errors. For 22 and 24 of 25 it runs past 100%, and for 25 of 25 it has no width at all: 100.0% to 100.0%.",
    "Is a perfect score proof? Suppose the true rate is 96%. Of 10,000 simulated evals of 25 cases, 3,558 pass every case. That is the second most likely result.",
    "The Wilson interval is the range of true rates that fit a count. For 25 of 25 it runs from 86.7% to 100.0%: there may be as much as 1 failure in 8.",
    "The intervals for 22 of 25 and 25 of 25 share the range from 86.7% to 95.8%. Twenty-five cases cannot tell the old prompt from the new one.",
    "How often does each interval hold the true rate? In the same 10,000 evals, what the dashboard showed holds it 6,418 times, and the Wilson interval 9,164 times.",
    "Ten times the cases narrow the intervals. 220 of 250 gives 83.4% to 91.5%, and 250 of 250 gives 98.5% to 100.0%. Now the two are apart.",
    "Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.",
  ],
  [
    "An eval of 40 cases. The old prompt passed 37 of them, and the new one passes all 40. How much does 40 of 40 say about the true pass rate?",
    "What shipped is the rate plus or minus 1.96 standard errors. For 37 and 39 of 40 it runs past 100%, and for 40 of 40 it has no width at all: 100.0% to 100.0%.",
    "Is a perfect score proof? Suppose the true rate is 98%. Of 20,000 simulated evals of 40 cases, 8,787 pass every case. That is the most likely result.",
    "The Wilson interval is the range of true rates that fit a count. For 40 of 40 it runs from 91.2% to 100.0%: there may be as much as 1 failure in 11.",
    "The intervals for 37 of 40 and 40 of 40 share the range from 91.2% to 97.4%. Forty cases cannot tell the old prompt from the new one.",
    "How often does each interval hold the true rate? In the same 20,000 evals, what the dashboard showed holds it 11,199 times, and the Wilson interval 19,081 times.",
    "Ten times the cases narrow the intervals. 370 of 400 gives 89.5% to 94.7%, and 400 of 400 gives 99.0% to 100.0%. Now the two are apart.",
    "Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.",
  ],
];
const REFUSALS = {
  "an eval without z":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "an eval with a field more":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "an eval whose cases are named total":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "a simulation without its seed":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "a simulation whose seed is named rngSeed":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "a simulation that is a list":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "an eval that is a list":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "no eval at all":
    "the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram",
  "no cases":
    "the eval has 0 cases: a whole number from 1 to 99, as a caption names it in words",
  "a hundred cases":
    "the eval has 100 cases: a whole number from 1 to 99, as a caption names it in words",
  "twenty and a half cases":
    "the eval has 20.5 cases: a whole number from 1 to 99, as a caption names it in words",
  "cases written as text":
    "the eval has \"20\" cases: a whole number from 1 to 99, as a caption names it in words",
  "two counts":
    "the counts are [17,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "four counts":
    "the counts are [17,19,20,21]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "counts out of order":
    "the counts are [19,17,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "a new prompt that fails a case":
    "the counts are [17,18,19]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "an old prompt as good as the middle count":
    "the counts are [19,19,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "a middle count that passes every case":
    "the counts are [17,20,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "a count that is not whole":
    "the counts are [17,19.5,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "a negative count":
    "the counts are [-1,19,20]: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all 20 cases",
  "z of 2":
    "z is 2: the captions and the key say 1.96 standard errors, and the practice measures with 1.96",
  "z written as text":
    "z is \"1.96\": the captions and the key say 1.96 standard errors, and the practice measures with 1.96",
  "no runs":
    "the simulation has 0 runs: a whole number from 1 to 999,999, so that every count above a bar is at most seven characters, 44.1 px, and keeps clear of the next",
  "a million runs":
    "the simulation has 1000000 runs: a whole number from 1 to 999,999, so that every count above a bar is at most seven characters, 44.1 px, and keeps clear of the next",
  "runs that are not whole":
    "the simulation has 10000.5 runs: a whole number from 1 to 999,999, so that every count above a bar is at most seven characters, 44.1 px, and keeps clear of the next",
  "a true rate of 95.5%":
    "the true rate is 0.955: the captions say it in whole percents, and it is a rate at which a case can pass and can fail, from 1% to 99%",
  "a true rate of 100%":
    "the true rate is 1: the captions say it in whole percents, and it is a rate at which a case can pass and can fail, from 1% to 99%",
  "a true rate of 0%":
    "the true rate is 0: the captions say it in whole percents, and it is a rate at which a case can pass and can fail, from 1% to 99%",
  "a true rate written as text":
    "the true rate is \"0.95\": the captions say it in whole percents, and it is a rate at which a case can pass and can fail, from 1% to 99%",
  "a histogram that is a list":
    "the histogram is [19,118,637,1863,3778,3585]: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a number of passes written 020":
    "the histogram is {\"15\":19,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"020\":3585}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "more passes than cases":
    "the histogram is {\"15\":19,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"20\":3585,\"21\":5}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a number of passes that no eval has":
    "the histogram is {\"14\":0,\"15\":19,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"20\":3585}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a count of evals that is not whole":
    "the histogram is {\"15\":19.5,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"20\":3585}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a negative number of passes":
    "the histogram is {\"15\":19,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"20\":3585,\"-1\":1}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a number of passes that is not whole":
    "the histogram is {\"15\":19,\"16\":118,\"17\":637,\"18\":1863,\"19\":3778,\"20\":3585,\"19.5\":2}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "eight bars":
    "the histogram has 8 bars: the eighth would end at 488 px, past the counts of the intervals at 470",
  "a gap in the histogram":
    "the histogram counts the evals with 15, 16, 18, 19, 20 passes: its bars stand side by side for every number from the fewest to 20, the perfect score, which the ring marks",
  "a histogram that stops short of a perfect score":
    "the histogram counts the evals with 15, 16, 17, 18, 19 passes: its bars stand side by side for every number from the fewest to 20, the perfect score, which the ring marks",
  "an empty histogram":
    "the histogram is {}: for numbers of passes from 0 to 20, each written as a plain whole number, how many evals came out with it, one or more",
  "a histogram one eval short of the runs":
    "the histogram holds 10,000 evals, and the simulation ran 10,001: the captions count every run",
  "an old prompt far behind":
    "the Wilson intervals for 10 and 20 of 20 run from 29.9% to 70.1% and from 83.9% to 100.0%, and share nothing: the caption says the two share a range",
  "an old prompt four cases short":
    "what the dashboard showed for 16 and 19 of 20 ends at 97.5% and 104.6%: the caption says both run past 100%",
  "eighteen cases, whose middle count ends past 105%":
    "what the dashboard showed for 17 of 18 runs from 83.86% to 105.03%: the scale runs from 60% to 105%",
  "seventeen cases, whose old prompt starts below 60%":
    "the Wilson interval for 14 of 17 runs from 58.97% to 93.81%: the scale runs from 60% to 105%",
  "a perfect score that is the fourth most common result":
    "600 evals pass every case, the fourth most common result: the caption names its place among the three most common results, and a place of its own",
  "a perfect score as common as another result":
    "3,778 evals pass every case, as many as come out with 1 other number of passes: the caption names its place among the three most common results, and a place of its own",
  "sixty-six cases":
    "the label of the shared range would run from 593.2 px to 895.6 px: it keeps 28 px from either edge",
  "sixty-seven cases":
    "the practice's sweep would run from 67 cases to the 73 it finds: it counts up through 8 numbers of cases or more",
  "thirty-two cases, where 29 of 32 is 0.90625":
    "the rate of 29 of 32 is 0.90625 exactly, halfway between two numbers of 4 decimals: toFixed rounds it up and Python's format to the even digit, so the two would print it apart",
  "forty-four cases":
    "the label of the shared range would run from 570.7 px to 873.1 px: it keeps 28 px from either edge",
  "thirty-nine cases with the old prompt two short":
    "the label of the shared range would run from 570.6 px to 873.0 px: it keeps 28 px from either edge",
  "several limits at once":
    "z is 2: the captions and the key say 1.96 standard errors, and the practice measures with 1.96",
};

test('the further inputs replay what the Python solution traces, and their intervals, shared ranges and counts are those found apart from the model', () => {
  assert.equal(alternateInputs.length, 2);
  assert.deepEqual([20, 25, 40, 43, 19, 77].map(wordsFor), ['twenty', 'twenty-five', 'forty', 'forty-three', 'nineteen', 'seventy-seven']);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input, label } = replay;
    assert.deepEqual(built, replay.stored, `${label}: the trace is Python's`);
    const study = studyOf(input);
    const values = measure(input);
    const agree = (one, other, what) => assert.ok(near(one[0], other[0], 1e-12) && near(one[1], other[1], 1e-12), `${label}: ${what}`);
    study.rows.forEach((row, index) => {
      agree(values.rows[index].textbook, row.textbook, `what the dashboard showed for ${row.passed}`);
      agree(values.rows[index].wilson, row.wilson, `the Wilson interval for ${row.passed} is the range between the two roots`);
    });
    agree(values.shared, study.shared, 'the range the old and the new prompt share');
    agree(values.more.old, study.more.old, `the interval of ${study.more.passed} of ${study.more.cases}`);
    agree(values.more.new, study.more.new, `the interval of ${study.more.cases} of ${study.more.cases}`);
    assert.deepEqual([built.simulation.allPass, built.simulation.textbookHolds, built.simulation.wilsonHolds, built.failureIn, built.practice.perfect],
      [study.allPass, study.textbookHolds, study.wilsonHolds, study.failureIn, study.perfect], `${label}: the counts`);
    assert.equal(study.entries.reduce((sum, [, evals]) => sum + evals, 0), input.simulation.runs, `${label}: the histogram holds every run`);
  }
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  const round = (value) => Math.round(value * 100) / 100;
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  assert.deepEqual(end.paths.map((item) => [item.kind, ...item.box.map(round), item.color]), PUBLISHED_PATHS);
});

test("each further input is another eval than the lesson's: its cases, its counts, its true rate, its runs, its bars and the place of a perfect score", () => {
  const features = (replay) => {
    const s = studyOf(replay.data);
    const { simulation } = replay.data;
    return { cases: s.cases, passed: replay.data.passed.join(' '), rate: `${Math.round(100 * simulation.trueRate)}%`, runs: grouped(simulation.runs),
      bars: `${s.entries[0][0]} to ${s.entries.at(-1)[0]}`, place: s.place, shared: spanOf(s.shared), failureIn: s.failureIn,
      more: `${s.more.passed} of ${s.more.cases}`, holds: `${grouped(s.textbookHolds)} and ${grouped(s.wilsonHolds)}` };
  };
  const [own, second, third] = [lessonReplay, ...further()].map(features);
  assert.deepEqual(own, { cases: 20, passed: '17 19 20', rate: '95%', runs: '10,000', bars: '15 to 20', place: 'second most', shared: '83.9% to 94.8%', failureIn: 6,
    more: '170 of 200', holds: '6,396 and 9,226' });
  assert.deepEqual(second, { cases: 25, passed: '22 24 25', rate: '96%', runs: '10,000', bars: '19 to 25', place: 'second most', shared: '86.7% to 95.8%', failureIn: 8,
    more: '220 of 250', holds: '6,418 and 9,164' });
  assert.deepEqual(third, { cases: 40, passed: '37 39 40', rate: '98%', runs: '20,000', bars: '34 to 40', place: 'most', shared: '91.2% to 97.4%', failureIn: 11,
    more: '370 of 400', holds: '11,199 and 19,081' });
  const differing = (one, other) => Object.keys(one).filter((key) => one[key] !== other[key]).length;
  assert.deepEqual([Object.keys(own).length, differing(own, second), differing(own, third), differing(second, third)], [10, 8, 10, 10],
    'the twenty-five cases share their runs and the place of a perfect score with the lesson, and nothing else; the forty share nothing with either');
});

test('each further input states what was measured in its captions, at a reading pace, and what they claim holds of its eval', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${label}: the captions`);
    const s = studyOf(replay.data);
    assert.ok(s.old.textbook[1] > 1 && s.middle.textbook[1] > 1, `${label}: what the dashboard showed runs past 100% for the old and the middle count`);
    assert.deepEqual(s.fresh.textbook, [1, 1], `${label}: and has no width at all for a perfect score`);
    assert.ok(s.above <= 2 && s.alike === 0, `${label}: a perfect score has a place of its own among the three most common results`);
    assert.ok(s.shared[0] <= s.shared[1], `${label}: the old and the new prompt share a range`);
    assert.ok(s.more.old[1] < s.more.new[0], `${label}: ten times the cases set them apart`);
    assert.ok(s.more.old[1] - s.more.old[0] < s.old.wilson[1] - s.old.wilson[0] && s.more.new[1] - s.more.new[0] < s.fresh.wilson[1] - s.fresh.wilson[0], `${label}: and narrow both`);
    assert.ok(s.wilsonHolds > s.textbookHolds, `${label}: the Wilson interval holds the true rate more often`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption));
    }
  }
});

test('each further input keeps the published steps and their lengths, and its histogram, its rows and its counts of the true rate', () => {
  const stepsOf = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of further()) {
    assert.deepEqual(stepsOf(replay), stepsOf(lessonReplay), `${replay.label}: the steps`);
    const s = studyOf(replay.data);
    const end = replay.at(replay.timeline.duration);
    assert.deepEqual(end.histogram.map((entry) => [entry.passed, entry.evals, entry.all, entry.grown]), s.entries.map(([count, evals]) => [count, evals, count === s.cases, 1]), `${replay.label}: the histogram`);
    assert.deepEqual([end.simulation.runs, end.simulation.trueRate, end.cases], [replay.data.simulation.runs, replay.data.simulation.trueRate, s.cases]);
    assert.deepEqual(end.rows.map((row) => [row.passed, row.shown, row.dashboard, row.wilsonAlpha]), s.rows.map((row) => [row.passed, 1, 1, 1]));
    assert.deepEqual(end.rows.map((row) => row.more && [row.more.passed, row.more.cases, row.more.alpha]), [[s.more.passed, s.more.cases, 1], null, [s.more.cases, s.more.cases, 1]]);
    assert.deepEqual([end.coverage.textbookHolds, end.coverage.wilsonHolds, end.coverage.alpha, end.shared.alpha, end.practice, end.finished], [s.textbookHolds, s.wilsonHolds, 1, 1, 1, true]);
  }
});

test('each further input: what the dashboard showed comes first, then the simulated evals, then the Wilson intervals, and every sampled moment is consistent and only adds', () => {
  for (const replay of further()) {
    const { label } = replay;
    const intro = beatIn(replay, 'intro');
    assert.ok(replay.at(intro.start + intro.duration - 0.01).rows.every((row) => row.shown === 1 && row.dashboard === 0 && row.wilsonAlpha === 0), `${label}: the counts come first`);
    const shipped = beatIn(replay, 'shipped');
    const sent = replay.at(shipped.start + shipped.duration - 0.01);
    assert.ok(sent.rows.every((row) => row.dashboard === 1 && row.wilsonAlpha === 0) && sent.histogram.every((entry) => entry.grown === 0), `${label}: the three amber intervals stand alone first`);
    const luck = beatIn(replay, 'luck');
    for (let t = luck.start; t < luck.start + luck.duration; t += 0.05) {
      const grown = replay.at(t).histogram.map((entry) => entry.grown);
      for (let index = 1; index < grown.length; index += 1) assert.ok(grown[index - 1] >= grown[index], `${label}: the bars grow from the left at ${t}`);
    }
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      for (const key of ['shown', 'dashboard', 'wilsonAlpha']) {
        const shown = at.rows.map((row) => row[key]);
        for (let index = 1; index < shown.length; index += 1) assert.ok(shown[index - 1] >= shown[index], `${label}: ${key} goes row by row at ${t}`);
      }
      if (at.rows.some((row) => row.wilsonAlpha > 0)) assert.ok(at.histogram.every((entry) => entry.grown === 1), `${label}: the histogram is complete before the Wilson intervals at ${t}`);
      if (at.shared.alpha > 0) assert.ok(at.rows.every((row) => row.wilsonAlpha === 1), `${label}: the shared range waits for the three intervals at ${t}`);
      if (at.coverage.alpha > 0) assert.equal(at.shared.alpha, 1);
      assert.ok(at.coverage.dashboard >= at.coverage.wilson, `${label}: the dashboard is counted first at ${t}`);
      if (at.rows.some((row) => row.more && row.more.alpha > 0)) assert.equal(at.coverage.wilson, 1, `${label}: ten times the cases come after the counts at ${t}`);
      assert.ok(at.caption.length > 20);
      assert.deepEqual([at.rows.length, at.histogram.length], [3, Object.keys(replay.data.simulation.histogram).length]);
      const shownValues = [...at.rows.flatMap((row) => [row.shown, row.dashboard, row.wilsonAlpha, row.more ? row.more.alpha : 0]), ...at.histogram.map((entry) => entry.grown),
        at.simulation.alpha, at.shared.alpha, at.coverage.alpha, at.coverage.dashboard, at.coverage.wilson, at.practice];
      for (const value of shownValues) assert.ok(value >= 0 && value <= 1);
      if (before) shownValues.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t}`));
      before = shownValues;
    }
    const calls = new Set();
    const ctx = new Proxy({}, { get: (target, key) => (key === 'canvas' ? { width: W, height: H } : () => { calls.add(String(key)); }), set: () => true });
    for (let t = 0; t <= replay.timeline.duration; t += 0.7) drawScene(ctx, replay.at(t));
    for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), `${label}: ${needed}`);
  }
});

// The motion of one replay, as the lesson's own figure is checked above.
const motionOf = (replay) => {
  const at = (seconds) => drawnFor(replay, seconds);
  const settlesIn = (match, beat, what, rest, offset) => {
    const ys = [];
    for (const t of momentsIn(beat)) { const item = at(t).texts.find((each) => match(each) && each.alpha > 0); if (item) ys.push(item.y); }
    rising(ys.map((y) => (offset < 0 ? y : -y)), what);
    assert.ok(distinct(ys) >= 4 && near(ys[0], rest + offset, 1) && near(ys[ys.length - 1], rest), `${replay.label}: ${what} comes ${Math.abs(offset)} px into place`);
  };
  const closes = (beat, color, box, what) => {
    const widths = [];
    for (const t of momentsIn(beat)) { const [ringed] = ringsOf(at(t), color, box); if (ringed) widths.push(ringed.box[2] - ringed.box[0]); }
    rising(widths.map((w) => -w), what);
    assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2]), `${replay.label}: ${what} is seen closing in`);
    assert.equal(ringsOf(at(beat.start + beat.duration - 0.01), color, box).length, 0, `${replay.label}: ${what} is gone before the step ends`);
  };
  return { at, dropsIn: (match, beat, what, rest) => settlesIn(match, beat, what, rest, -DROP), risesIn: (match, beat, what, rest) => settlesIn(match, beat, what, rest, DROP), closes };
};

test('each further input drops in each count with its tick, grows what the dashboard showed both ways and red past 100%, and rides the counts of its histogram on their bars until a ring closes on the perfect scores', () => {
  for (const replay of further()) {
    const { at, dropsIn, risesIn, closes } = motionOf(replay);
    const s = studyOf(replay.data);
    const { label } = replay;
    const intro = beatIn(replay, 'intro');
    const firsts = s.rows.map((row, index) => {
      const y = ROW_Y[index];
      const ticks = [];
      let first = null;
      for (const t of momentsIn(intro)) {
        const tick = at(t).rects.find((item) => item.color === COLOR.ink && near(item.w, 2) && near(item.h, 9) && near(item.x, Math.round(xOf(row.rate)) - 1) && item.alpha > 0);
        if (tick) { ticks.push(tick.y); first ??= t; }
      }
      rising(ticks, `${label}: the tick of ${row.passed} of ${s.cases}`);
      assert.ok(distinct(ticks) >= 5 && near(ticks[0], y - 24 - DROP, 1) && near(ticks[ticks.length - 1], y - 24), `${label}: the tick of ${row.passed} is seen dropping onto its rate`);
      dropsIn((item) => item.text === `${row.passed} of ${s.cases} pass: ${pct(row.rate)}`, intro, `the count ${row.passed} of ${s.cases}`, y - 14);
      return first;
    });
    rising(firsts, `${label}: the rows come in order`);
    assert.equal(new Set(firsts).size, 3);
    const shipped = beatIn(replay, 'shipped');
    s.rows.forEach((row, index) => {
      const y = ROW_Y[index];
      const spans = [];
      for (const t of momentsIn(shipped)) {
        const drawn = at(t);
        const [amber] = barsAt(drawn, COLOR.amber, y - 8);
        if (!amber) continue;
        const [red] = barsAt(drawn, COLOR.red, y - 8);
        if (red) assert.ok(near(red.x, xOf(1)) && near(amber.x + amber.w, xOf(1), 1e-6), `${label}: red takes over at 100%`);
        if (amber.w <= 2 + 1e-9 || (red && red.w <= 2 + 1e-9)) continue;
        const span = [amber.x, red ? red.x + red.w : amber.x + amber.w];
        assert.ok(near((span[0] + span[1]) / 2, xOf(row.rate), 1e-6), `${label}: the interval of ${row.passed} is centred on its rate as it grows`);
        spans.push(span);
      }
      if (row.passed === s.cases) {
        assert.equal(spans.length, 0, `${label}: the perfect score is a single mark`);
        const [mark] = barsAt(at(shipped.start + shipped.duration - 0.01), COLOR.amber, y - 8);
        assert.ok(near(mark.x, xOf(1)) && near(mark.w, 2), `${label}: at 100%, with no width`);
        dropsIn((item) => item.text === 'no width', shipped, 'its label', y);
        risesIn((item) => item.text === `dashboard ${spanOf(row.textbook)}`, shipped, 'its dashboard line', y);
        return;
      }
      rising(spans.map(([low, high]) => high - low), `${label}: the interval of ${row.passed}`);
      assert.ok(distinct(spans.map(([low, high]) => high - low)) >= 5 && near(spans[spans.length - 1][0], xOf(row.textbook[0]), 1e-6) && near(spans[spans.length - 1][1], xOf(row.textbook[1]), 1e-6),
        `${label}: the interval of ${row.passed} is seen growing to the rate plus or minus 1.96 standard errors`);
      risesIn((item) => item.text === `dashboard ${spanOf(row.textbook)}`, shipped, `the dashboard line of ${row.passed}`, y);
    });
    const luck = beatIn(replay, 'luck');
    const most = Math.max(...s.entries.map(([, evals]) => evals));
    for (const t of momentsIn(luck)) {
      const drawn = at(t);
      s.entries.forEach(([, evals], index) => {
        const bar = drawn.rects.find((item) => near(item.x, histX(index)) && near(item.w, 42));
        if (!bar) return;
        assert.equal(bar.color, index === s.entries.length - 1 ? COLOR.amber : COLOR.tint, `${label}: the bar of perfect scores is amber, and only it`);
        const count = drawn.texts.find((item) => item.text === grouped(evals) && near(item.x, histX(index) + 21));
        assert.ok(count && near(count.y, bar.y - 5, 1e-6), `${label}: each count rides the top of its bar`);
      });
    }
    const index = s.entries.findIndex(([count]) => count === s.cases);
    assert.equal(index, s.entries.length - 1, `${label}: the perfect scores are the last bar`);
    const height = HIST_H * s.entries[index][1] / most;
    const box = [histX(index) - 4, HIST_BASE - height - 18, 50, height + 22];
    closes(luck, COLOR.amber, box, 'the ring on the perfect scores');
    const first = momentsIn(luck).find((t) => ringsOf(at(t), COLOR.amber, box).length);
    assert.ok(replay.at(first).histogram.every((entry) => entry.grown === 1), `${label}: the ring comes once every bar has grown`);
    dropsIn((item) => item.text.startsWith(`${grouped(replay.data.simulation.runs)} evals of`), luck, 'the title of the histogram', 306);
  }
});

test('each further input moves each Wilson interval down to its row, rings the two that share a range as the band draws down the scale, drops in the counts that hold the true rate, narrows ten times the cases, and sweeps the practice up to its answer', () => {
  for (const replay of further()) {
    const { at, dropsIn, risesIn, closes } = motionOf(replay);
    const s = studyOf(replay.data);
    const { label } = replay;
    const wilson = beatIn(replay, 'wilson');
    s.rows.forEach((row, index) => {
      const y = ROW_Y[index];
      const seen = [];
      for (const t of momentsIn(wilson)) {
        const bar = at(t).rects.find((item) => item.color === COLOR.green && near(item.h, 8) && item.y >= y - 8 - 1e-6 && item.y <= y + 6 + 1e-6 && item.alpha > 0);
        if (bar) seen.push(bar);
      }
      rising(seen.map((bar) => bar.y), `${label}: the Wilson interval of ${row.passed}`);
      rising(seen.map((bar) => -bar.x), `${label}: its low end`);
      rising(seen.map((bar) => -(bar.x + bar.w)), `${label}: its high end`);
      const [first, last] = [seen[0], seen[seen.length - 1]];
      assert.ok(distinct(seen.map((bar) => bar.y)) >= 5 && near(first.y, y - 8, 0.5) && near(last.y, y + 6), `${label}: the Wilson interval of ${row.passed} is seen moving down from the dashboard's row`);
      assert.ok(near(first.x, xOf(row.textbook[0]), 2), `${label}: it starts where the dashboard's interval starts`);
      assert.ok(near(last.x, xOf(row.wilson[0]), 1e-6) && near(last.x + last.w, xOf(row.wilson[1]), 1e-6) && last.x + last.w <= xOf(1) + 1e-6, `${label}: it ends on its own range, inside 100%`);
      risesIn((item) => item.text === `Wilson    ${spanOf(row.wilson)}`, wilson, `the Wilson line of ${row.passed}`, y + 14);
    });
    const shared = beatIn(replay, 'shared');
    for (const [row, index] of [[s.old, 0], [s.fresh, 2]]) {
      closes(shared, COLOR.green, [xOf(row.wilson[0]) - 3, ROW_Y[index] + 3, xOf(row.wilson[1]) - xOf(row.wilson[0]) + 6, 14], `the ring on ${row.passed} of ${s.cases}`);
    }
    const heights = [];
    for (const t of momentsIn(shared)) {
      const band = at(t).rects.find((item) => item.color === COLOR.green && near(item.y, 56) && item.alpha > 0);
      if (band) { assert.ok(near(band.x, xOf(s.shared[0]), 1e-6) && near(band.w, xOf(s.shared[1]) - xOf(s.shared[0]), 1e-6), `${label}: the band covers the shared range`); heights.push(band.h); }
    }
    rising(heights, `${label}: the band`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], AXIS_Y - 56), `${label}: the band is seen drawn down the scale`);
    dropsIn((item) => item.text === `both prompts fit a true rate from ${pct(s.shared[0])} to ${pct(s.shared[1])}`, shared, 'its label', AXIS_Y + 34);
    const coverage = beatIn(replay, 'coverage');
    dropsIn((item) => item.text === 'evals whose interval holds the true rate:', coverage, 'the title', 306);
    dropsIn((item) => item.text === `what the dashboard showed: ${grouped(s.textbookHolds)} of ${grouped(replay.data.simulation.runs)}`, coverage, 'the count of the dashboard', 318 + 28);
    dropsIn((item) => item.text === `the Wilson interval: ${grouped(s.wilsonHolds)} of ${grouped(replay.data.simulation.runs)}`, coverage, 'the count of the Wilson interval', 364 + 28);
    const runs = replay.data.simulation.runs;
    for (const t of momentsIn(coverage)) {
      for (const [total, y, color] of [[s.textbookHolds, 318, COLOR.amber], [s.wilsonHolds, 364, COLOR.green]]) {
        const bar = at(t).rects.find((item) => item.color === color && near(item.x, 470) && near(item.y, y) && near(item.h, 13));
        if (bar) assert.ok(bar.w <= 300 * total / runs + 1e-9, `${label}: the count grows to ${total} of ${runs}`);
      }
    }
    const shown = at(coverage.start + coverage.duration - 0.01);
    for (const [total, y, color] of [[s.textbookHolds, 318, COLOR.amber], [s.wilsonHolds, 364, COLOR.green]]) {
      const bar = shown.rects.find((item) => item.color === color && near(item.x, 470) && near(item.y, y) && near(item.h, 13));
      assert.ok(bar && near(bar.w, 300 * total / runs, 1e-9), `${label}: and stands at ${total} of ${runs} when the step ends`);
    }
    const more = beatIn(replay, 'more');
    s.rows.forEach((row, index) => {
      if (index === 1) return;
      const y = ROW_Y[index];
      const interval = index === 0 ? s.more.old : s.more.new;
      const seen = [];
      for (const t of momentsIn(more)) {
        const bar = at(t).rects.find((item) => item.color === COLOR.ink && near(item.h, 8) && item.y >= y + 6 - 1e-6 && item.y <= y + 20 + 1e-6 && item.alpha > 0);
        if (bar) seen.push(bar);
      }
      rising(seen.map((bar) => bar.y), `${label}: the bar of ten times the cases in row ${index + 1}`);
      rising(seen.map((bar) => -bar.w), `${label}: it narrows`);
      const [first, last] = [seen[0], seen[seen.length - 1]];
      assert.ok(distinct(seen.map((bar) => bar.w)) >= 5 && near(first.y, y + 6, 0.5) && near(first.w, xOf(row.wilson[1]) - xOf(row.wilson[0]), 2), `${label}: it starts as the Wilson interval of ${s.cases} cases`);
      assert.ok(near(last.y, y + 20) && near(last.x, xOf(interval[0]), 1e-6) && near(last.x + last.w, Math.max(xOf(interval[0]) + 2, xOf(interval[1])), 1e-6), `${label}: and ends on the interval of ${s.more.cases}`);
      const count = index === 0 ? s.more.passed : s.more.cases;
      risesIn((item) => item.text === `${count} of ${s.more.cases}: ${spanOf(interval)}`, more, `the line of ${count} of ${s.more.cases}`, y + 28);
    });
    const practice = beatIn(replay, 'practice');
    const target = 1 - PERFECT_WIDTH;
    const y = ROW_Y[2];
    const lengths = [];
    const lefts = [];
    const counts = [];
    for (const t of momentsIn(practice)) {
      const drawn = at(t);
      const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], xOf(target)) && near(item.box[2], xOf(target)) && item.alpha > 0);
      if (line) { assert.ok(near(line.box[1], 56)); lengths.push(line.box[3] - 56); }
      const outline = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.box[2] - item.box[0] > 1 && near(item.box[1], y + 3) && item.alpha > 0);
      const counter = drawn.texts.find((item) => /^\d+ of \d+$/.test(item.text) && near(item.x, xOf(1) + 9) && item.alpha > 0);
      if (!outline) continue;
      const n = Number(counter.text.split(' of ')[0]);
      assert.equal(counter.text, `${n} of ${n}`, `${label}: a perfect score`);
      assert.ok(near(outline.box[0], xOf(rootsOf(n, n)[0]) - 2, 1e-6) && near(outline.box[2], xOf(1) + 2, 1e-6), `${label}: the outline is the interval of ${n} of ${n}`);
      lefts.push(outline.box[0]);
      counts.push(n);
    }
    rising(lengths, `${label}: the line at 95%`);
    assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], AXIS_Y - 56), `${label}: the line at 95% is seen drawn down the scale`);
    rising(counts, `${label}: the cases`);
    rising(lefts, `${label}: the low end`);
    assert.ok(counts[0] >= s.cases && counts[0] <= s.cases + 1 && counts[counts.length - 1] === s.perfect && distinct(lefts) >= 8, `${label}: the cases are seen growing from ${s.cases} to the answer`);
    counts.filter((n) => n < s.perfect).forEach((n) => assert.ok(rootsOf(n, n)[0] < target, `${label}: ${n} cases are not enough`));
    assert.equal(at(practice.start + practice.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 0, `${label}: it is gone before the step ends`);
    dropsIn((item) => item.text.startsWith('practice: a perfect score'), practice, 'the practice line', 446);
  }
});

test('each further input finishes on its rows, its shared range, its histogram, its counts and its practice line, every text in its place, with no passing mark left, and its texts on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), label);
    assert.equal(end.paths.filter((item) => item.kind === 'stroke' && item.color !== COLOR.line).length, 0, `${label}: no ring, no line and no outline`);
    assert.equal(end.strokes.length, 2, `${label}: the two frames of the counts`);
    keepsApart(replay, label);
    for (let t = 0; t <= replay.timeline.duration; t += 0.02) {
      const lines = drawnFor(replay, t).texts.filter((item) => item.x === LEFT && item.y < AXIS_Y && item.alpha > 0).map((item) => item.y).sort((a, b) => a - b);
      for (let index = 1; index < lines.length; index += 1) assert.ok(lines[index] - lines[index - 1] >= 12 - 1e-6, `${label}: lines ${lines[index - 1].toFixed(1)} and ${lines[index].toFixed(1)} at ${t.toFixed(2)} s`);
    }
  }
});

// Evals at the edges of the limits, as the Python suite's limit_cases() builds them.
const LIMIT_CASES = (() => {
  const own = data;
  const [quarter, forty] = alternateInputs;
  const hist = own.simulation.histogram;
  const but = (base, changes) => ({ ...structuredClone(base), ...structuredClone(changes) });
  const simulated = (base, changes) => { const changed = structuredClone(base); Object.assign(changed.simulation, structuredClone(changes)); return changed; };
  // `base` with this histogram, and as many runs as it holds.
  const counted = (base, histogram) => simulated(base, { histogram, runs: Object.values(histogram).reduce((sum, count) => sum + count, 0) });
  const renamed = (base, from, to) => Object.fromEntries(Object.entries(structuredClone(base)).map(([key, value]) => [key === from ? to : key, value]));
  const without = (base, name) => Object.fromEntries(Object.entries(structuredClone(base)).filter(([key]) => key !== name));
  const evalOf = (cases, passed, histogram, trueRate = 0.95) => ({ cases, passed, z: 1.96,
    simulation: { seed: 1, runs: Object.values(histogram).reduce((sum, count) => sum + count, 0), trueRate, histogram } });
  // A histogram of three bars whose perfect score is the most common result.
  const ending = (cases) => ({ [cases - 2]: 1500, [cases - 1]: 3800, [cases]: 4700 });
  const leaving = (name) => Object.fromEntries(Object.entries(hist).filter(([key]) => key !== name));
  const noSeed = structuredClone(own);
  delete noSeed.simulation.seed;
  return [
    // Drawn: the lesson's eval, the two further evals, and evals at an edge.
    ["the lesson's eval", own],
    ['twenty-five cases at 96%', quarter],
    ['forty cases at 98%', forty],
    ['nineteen cases, the fewest the scale holds', evalOf(19, [16, 18, 19], ending(19))],
    ['forty-three cases, the most the label of the shared range holds', evalOf(43, [40, 42, 43], ending(43))],
    ['thirty-eight cases, the most with the old prompt two short', evalOf(38, [36, 37, 38], ending(38))],
    ['thirty-two cases, where every rate prints alike', evalOf(32, [30, 31, 32], ending(32))],
    ['a middle count two short', but(own, { passed: [17, 18, 20] })],
    ['a perfect score that is the third most common result', counted(own, { 18: 3700, 19: 3800, 20: 2500 })],
    ['seven bars', counted(own, { 14: 3, ...hist })],
    ['999,999 runs', counted(own, { 15: 1900, 16: 11800, 17: 63700, 18: 186300, 19: 377800, 20: 358499 })],
    ['a simulation of one eval', counted(own, { 20: 1 })],
    ['one eval that passes every case, and one that does not', counted(own, { 19: 2, 20: 1 })],
    ['a true rate of 1%', simulated(own, { trueRate: 0.01 })],
    ['a true rate of 99%', simulated(own, { trueRate: 0.99 })],
    // JSON reads 20.0 as the number 20, so in JavaScript this eval is the lesson's; Python reads it as a float.
    ['an eval written with whole numbers as 20.0', but(own, { cases: 20.0, passed: [17.0, 19.0, 20.0] })],
    // Refused, at the first limit each breaks.
    ['an eval without z', without(own, 'z')],
    ['an eval with a field more', but(own, { seed: 1201 })],
    ['an eval whose cases are named total', renamed(own, 'cases', 'total')],
    ['a simulation without its seed', noSeed],
    ['a simulation whose seed is named rngSeed', but(own, { simulation: renamed(own.simulation, 'seed', 'rngSeed') })],
    ['a simulation that is a list', but(own, { simulation: [1201, 10000, 0.95, hist] })],
    ['an eval that is a list', [20, [17, 19, 20], 1.96]],
    ['no eval at all', null],
    ['no cases', but(own, { cases: 0 })],
    ['a hundred cases', but(own, { cases: 100 })],
    ['twenty and a half cases', but(own, { cases: 20.5 })],
    ['cases written as text', but(own, { cases: '20' })],
    ['two counts', but(own, { passed: [17, 20] })],
    ['four counts', but(own, { passed: [17, 19, 20, 21] })],
    ['counts out of order', but(own, { passed: [19, 17, 20] })],
    ['a new prompt that fails a case', but(own, { passed: [17, 18, 19] })],
    ['an old prompt as good as the middle count', but(own, { passed: [19, 19, 20] })],
    ['a middle count that passes every case', but(own, { passed: [17, 20, 20] })],
    ['a count that is not whole', but(own, { passed: [17, 19.5, 20] })],
    ['a negative count', but(own, { passed: [-1, 19, 20] })],
    ['z of 2', but(own, { z: 2 })],
    ['z written as text', but(own, { z: '1.96' })],
    ['no runs', simulated(own, { runs: 0 })],
    ['a million runs', counted(own, { ...hist, 20: 993585 })],
    ['runs that are not whole', simulated(own, { runs: 10000.5 })],
    ['a true rate of 95.5%', simulated(own, { trueRate: 0.955 })],
    ['a true rate of 100%', simulated(own, { trueRate: 1 })],
    ['a true rate of 0%', simulated(own, { trueRate: 0 })],
    ['a true rate written as text', simulated(own, { trueRate: '0.95' })],
    ['a histogram that is a list', simulated(own, { histogram: Object.values(hist) })],
    ['a number of passes written 020', counted(own, { ...leaving('20'), '020': hist['20'] })],
    ['more passes than cases', counted(own, { ...hist, 21: 5 })],
    ['a number of passes that no eval has', simulated(own, { histogram: { ...hist, 14: 0 } })],
    ['a count of evals that is not whole', simulated(own, { histogram: { ...hist, 15: 19.5 } })],
    ['a negative number of passes', counted(own, { '-1': 1, ...hist })],
    ['a number of passes that is not whole', counted(own, { ...hist, '19.5': 2 })],
    ['eight bars', counted(own, { 13: 1, 14: 1, ...hist })],
    ['a gap in the histogram', counted(own, leaving('17'))],
    ['a histogram that stops short of a perfect score', counted(own, leaving('20'))],
    ['an empty histogram', simulated(own, { histogram: {} })],
    ['a histogram one eval short of the runs', simulated(own, { runs: 10001 })],
    ['an old prompt far behind', but(own, { passed: [10, 19, 20] })],
    ['an old prompt four cases short', but(own, { passed: [16, 19, 20] })],
    ['eighteen cases, whose middle count ends past 105%', evalOf(18, [15, 17, 18], ending(18))],
    ['seventeen cases, whose old prompt starts below 60%', evalOf(17, [14, 15, 17], ending(17))],
    ['a perfect score that is the fourth most common result', counted(own, { ...hist, 20: 600 })],
    ['a perfect score as common as another result', counted(own, { ...hist, 20: 3778 })],
    ['sixty-six cases', evalOf(66, [63, 65, 66], ending(66))],
    ['sixty-seven cases', evalOf(67, [64, 66, 67], ending(67))],
    ['thirty-two cases, where 29 of 32 is 0.90625', evalOf(32, [29, 31, 32], ending(32))],
    ['forty-four cases', evalOf(44, [41, 43, 44], ending(44))],
    ['thirty-nine cases with the old prompt two short', evalOf(39, [37, 38, 39], ending(39))],
    ['several limits at once', simulated(but(own, { z: 2 }), { runs: 0, trueRate: 1.5 })],
  ];
})();

// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly cases, passed, z and simulation, and the simulation one of exactly seed, runs, trueRate and histogram$/],
  ['cases', /^the eval has .+ cases: a whole number from 1 to 99, as a caption names it in words$/],
  ['passed', /^the counts are .+: three whole numbers of passes, the old prompt's, one in between, and the new prompt's, which passes all \d+ cases?$/],
  ['z', /^z is .+: the captions and the key say 1\.96 standard errors, and the practice measures with 1\.96$/],
  ['runs', /^the simulation has .+ runs: a whole number from 1 to 999,999, so that every count above a bar is at most seven characters, 44\.1 px, and keeps clear of the next$/],
  ['rate', /^the true rate is .+: the captions say it in whole percents, and it is a rate at which a case can pass and can fail, from 1% to 99%$/],
  ['histogram', /^the histogram is .+: for numbers of passes from 0 to \d+, each written as a plain whole number, how many evals came out with it, one or more$/],
  ['bars', /^the histogram has \d+ bars: the eighth would end at 488 px, past the counts of the intervals at 470$/],
  ['consecutive', /^the histogram counts the evals with [\d, ]+ passes: its bars stand side by side for every number from the fewest to \d+, the perfect score, which the ring marks$/],
  ['sum', /^the histogram holds [\d,]+ evals?, and the simulation ran [\d,]+: the captions count every run$/],
  ['shared', /^the Wilson intervals for \d+ and \d+ of \d+ run from [\d.]+% to [\d.]+% and from [\d.]+% to [\d.]+%, and share nothing: the caption says the two share a range$/],
  ['past 100%', /^what the dashboard showed for \d+ and \d+ of \d+ ends at [\d.]+% and [\d.]+%: the caption says both run past 100%$/],
  ['scale', /^(what the dashboard showed|the Wilson interval) for \d+ of \d+ runs from -?[\d.]+% to [\d.]+%: the scale runs from 60% to 105%$/],
  ['apart', /^on \d+ cases the intervals run from .+ and from .+, and still share a range: the caption says ten times the cases set them apart$/],
  ['place', /^[\d,]+ evals? pass(es)? every case, (as many as come out with \d+ other numbers? of passes|the \w+ most common result): the caption names its place among the three most common results, and a place of its own$/],
  ['sweep', /^the practice's sweep would run from \d+ cases to the \d+ it finds: it counts up through 8 numbers of cases or more$/],
  ['rounding', /^.+ is [\d.e+-]+ exactly, halfway between two numbers of \d+ decimals?: toFixed rounds it up and Python's format to the even digit, so the two would print it apart$/],
  ['shared label', /^the label of the shared range would run from -?[\d.]+ px to [\d.]+ px: it keeps 28 px from either edge$/],
  ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
const PREFIX = 'this eval cannot be drawn truthfully: ';

test('the further inputs are drawn only within the limits: each eval at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [69, 69]);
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
    // An eval drawn at an edge says what it holds, finishes on the texts its eval gives, and keeps every text on the
    // canvas, and apart, at the end of each step.
    const replay = { label: name, data: input, trace: built, timeline: buildTimeline(built, input) };
    replay.at = (seconds) => sceneAt(replay.timeline, built, input, seconds);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the eval holds`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 16, 'sixteen evals at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'apart' && key !== 'captions pace')),
    'every limit but two refuses an eval first: the two that stand behind the others');
});

test('the further inputs: the two limits that stand behind the others refuse nothing that the others let through', () => {
  // The old count passes two cases fewer than the new one or less, as the counts must, and then ten times the cases
  // set the two apart in every eval of up to 99 cases.
  for (let cases = 2; cases <= 99; cases += 1) {
    for (let old = 0; old <= cases - 2; old += 1) assert.equal(overlap(wilsonInterval(10 * old, 10 * cases), wilsonInterval(10 * cases, 10 * cases)), null, `${old} of ${cases}`);
  }
  // No caption can be read faster than its widest values allow: every count of evals seven characters, every percent
  // six, the longest word for a number of cases, and the longest place. Far below the 60 characters a second.
  const longest = [...Array(99).keys()].map((index) => wordsFor(index + 1)).sort((a, b) => b.length - a.length)[0];
  const widest = [
    ['intro', `An eval of 99 cases. The old prompt passed 97 of them, and the new one passes all 99. How much does 99 of 99 say about the true pass rate?`],
    ['shipped', `What shipped is the rate plus or minus 1.96 standard errors. For 97 and 98 of 99 it runs past 100%, and for 99 of 99 it has no width at all: 100.0% to 100.0%.`],
    ['luck', `Is a perfect score proof? Suppose the true rate is 99%. Of 999,999 simulated evals of 99 cases, 999,999 passes every case. That is the second most likely result.`],
    ['wilson', `The Wilson interval is the range of true rates that fit a count. For 99 of 99 it runs from 100.0% to 100.0%: there may be as much as 1 failure in 99.`],
    ['shared', `The intervals for 97 of 99 and 99 of 99 share the range from 100.0% to 100.0%. ${longest[0].toUpperCase()}${longest.slice(1)} cases cannot tell the old prompt from the new one.`],
    ['coverage', `How often does each interval hold the true rate? In the same 999,999 evals, what the dashboard showed holds it 999,999 times, and the Wilson interval 999,999 times.`],
    ['more', `Ten times the cases narrow the intervals. 990 of 990 gives 100.0% to 100.0%, and 990 of 990 gives 100.0% to 100.0%. Now the two are apart.`],
    ['practice', `Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73.`],
  ];
  assert.deepEqual(widest.map(([kind]) => kind), kinds);
  const pace = Math.max(...widest.map(([kind, caption]) => caption.length / beatOf(kind).duration));
  assert.ok(pace < 37, `${pace.toFixed(1)} characters a second at most`);
});
