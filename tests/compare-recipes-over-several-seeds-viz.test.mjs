// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mean, gap, combinations, gapsOf, chance, chanceAhead, gapPoints, binsOf, barX, xOf, rowY, TINT,
  X_NAME, X_AXIS, X_AXIS_END, LOW, HIGH, X_MEAN, ROW_TOP, ROW, AXIS_Y, DOT, MARK_TOP, SEED_UP, SHIPPED_Y, BIN, BIN_W, BINS, CENTERS, BASE, BAR_SCALE, W, H } from '../scenarios/compare-recipes-over-several-seeds/visuals/seedSpreadModel.js';

const at = (relative) => new URL(`../scenarios/compare-recipes-over-several-seeds/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('runs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { old: OLD, new: NEW, wide: WIDE } = data.runs;
const THIN = data.thin;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', VIOLET = '#b78cff', TEAL = '#5fd4d0';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const total = (values) => values.reduce((sum, value) => sum + value, 0);
// Every split another way: a bit pattern says which runs form the first group, and the two means are compared as they are.
function differencesAnotherWay(first, second) {
  const pooled = [...first, ...second];
  const out = [];
  for (let bits = 0; bits < 2 ** pooled.length; bits += 1) {
    const one = pooled.filter((value, place) => (bits >> place) & 1);
    if (one.length !== first.length) continue;
    const other = pooled.filter((value, place) => !((bits >> place) & 1));
    out.push(total(other) / other.length - total(one) / one.length);
  }
  return out;
}
function countsAnotherWay(first, second) {
  const observed = total(second) / second.length - total(first) / first.length;
  const all = differencesAnotherWay(first, second);
  return { splits: all.length, apart: all.filter((value) => Math.abs(value) >= Math.abs(observed) - 1e-9).length, ahead: all.filter((value) => value >= observed - 1e-9).length };
}
// A context that writes down the text, the rectangles, the dots, the rings, and the marks that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const dots = [];
  const rings = [];
  const marks = [];
  const state = { globalAlpha: 1 };
  let path = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') path = {};
      if (name === 'arc') path.arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo') path.start = { x: args[0], y: args[1] };
      if (name === 'fill' && path.arc) dots.push({ ...path.arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fill' && !path.arc && path.start) marks.push({ ...path.start, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && path.arc) rings.push({ ...path.arc, color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, dots, rings, marks };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The bars of one picture of the splits: the rectangles that stand on its base line.
const barsOf = (picture, which) => picture.rects.filter((rect) => rect.w === BIN_W - 2 && rect.y + rect.h <= BASE + 1e-6 && rect.y > 240
  && rect.x >= CENTERS[which] - BINS * BIN_W && rect.x < CENTERS[which] + BINS * BIN_W);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([combinations(4, 2), combinations(10, 5).length, combinations(4, 3).length, combinations(2, 2)], [[[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], 252, 4, [[0, 1]]]);
  assert.deepEqual([gap(OLD, NEW), gap(NEW, OLD), gap(OLD, WIDE), gap(OLD, THIN), gap(OLD, OLD), gap([1, 2, 3], [10]), mean(OLD), mean(WIDE)], [125, -125, 605, -550, 0, 24, 798, 822.2]);
  const recipes = [OLD, NEW, WIDE, THIN, [1, 2, 3], [10], [780, 790, 800, 810], [820, 830], [5, 5]];
  for (const first of recipes) {
    for (const second of recipes) {
      const other = countsAnotherWay(first, second);
      assert.deepEqual(chance(first, second), [other.apart / other.splits, other.apart, other.splits], `${first} against ${second}`);
      assert.deepEqual(chanceAhead(first, second), [other.ahead / other.splits, other.ahead, other.splits], `${first} ahead of ${second}`);
      assert.equal(gapsOf(first, second).length, other.splits);
    }
  }
  assert.deepEqual([chance(OLD, NEW), chance(OLD, WIDE), chance(OLD, OLD), chance([1, 2, 3], [10]), chance([1, 2], [2, 3])], [[96 / 252, 96, 252], [2 / 252, 2, 252], [1, 252, 252], [0.25, 1, 4], [4 / 6, 4, 6]]);
  assert.deepEqual([chanceAhead(OLD, NEW)[1], chanceAhead(OLD, WIDE)[1], chanceAhead(OLD, THIN)[1], chanceAhead(NEW, OLD)[1]], [48, 1, 252, 208]);
  assert.deepEqual([data.runs, THIN, data.examples, data.limit], [{ old: [798, 809, 786, 803, 794], new: [812, 791, 806, 799, 807], wide: [824, 816, 830, 822, 819] }, [776, 781, 770, 779, 774], 1000, 0.05], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'seeds', 'means', 'splits', 'wide', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['each recipe was run once, with the seed 0: old got 798 of 1,000 right and new 812. New is 1.4 points ahead', 'With 4 more seeds, the runs of the two recipes lie across each other. With the seed 1, new is 1.8 points behind',
    'The means are 79.80 and 80.30: 0.50 points apart. The runs of old alone spread over 2.3 points', 'The 10 runs can be split into two groups of 5 in 252 ways. In 96 of them the groups are at least 0.50 points apart: a chance of 0.381',
    'Every run of wide is above every run of old: the means are 2.42 points apart. Only 2 of the 252 splits are as far apart', 'a chance of 0.008', '5 seeds say that new is not shown to differ from old, and that wide is',
    'new in 48 of the 252 splits, wide in 1, and thin, which is behind, in all 252']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['3 recipes, 5 seeds each; a run is the number of right answers of 1,000', '0     798   812   1.4 points ahead, and this is what shipped', '1     809   791   1.8 points behind',
    'old     79.80   78.6    80.9', 'new     80.30   79.1    81.2', 'wide    82.22   81.6    83.0', 'new          +0.50 points             96 of 252            0.381, not shown', 'wide         +2.42 points             2 of 252             0.008, shown']) assert.ok(output.includes(printed), printed);
  for (const printed of ['new          0.5 points ahead     48 of 252            0.190, not shown to be ahead', 'wide         2.4 points ahead     1 of 252             0.004, ahead', 'thin         2.2 points behind    252 of 252           1.000, not shown to be ahead']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every run is a dot at its number of right answers with its seed over it, the mean stands under its row, and the two runs that shipped stand in rings', () => {
  const end = drawn(timeline.duration);
  const names = ['old', 'new', 'wide'];
  const colors = [SLATE, VIOLET, TEAL];
  assert.equal(end.dots.length, 15, 'fifteen runs, fifteen dots');
  [OLD, NEW, WIDE].forEach((runs, index) => {
    runs.forEach((run, seed) => {
      const found = end.dots.filter((one) => near(one.x, xOf(run)) && near(one.y, rowY(index)));
      assert.deepEqual(found.map((one) => [one.r, one.color]), [[DOT, colors[index]]], `${names[index]}, the seed ${seed}`);
      assert.ok(end.written.some((entry) => entry.text === `${seed}` && near(entry.x, xOf(run)) && near(entry.y, rowY(index) - SEED_UP) && entry.align === 'center'), `the seed ${seed} over the run of ${names[index]}`);
    });
    assert.deepEqual(end.marks.filter((one) => near(one.y, rowY(index) + MARK_TOP)).map((one) => [Math.round(one.x * 1000) / 1000, one.color]), [[Math.round(xOf(total(runs) / runs.length) * 1000) / 1000, INK]], `the mean of ${names[index]} under its row`);
    assert.ok(end.written.some((entry) => entry.text === names[index] && entry.x === X_NAME && near(entry.y, rowY(index) + 4)));
    assert.equal(TINT[names[index]], colors[index]);
  });
  for (const [text, index] of [['mean 79.80', 0], ['mean 80.30', 1], ['mean 82.22', 2]]) assert.ok(end.written.some((entry) => entry.text === text && entry.x === X_MEAN && near(entry.y, rowY(index) + 4)), text);
  assert.ok(near(xOf(LOW), X_AXIS) && near(xOf(HIGH), X_AXIS_END) && near(xOf(812) - xOf(798), 14 * (X_AXIS_END - X_AXIS) / (HIGH - LOW)), 'the axis is even');
  assert.ok(Math.min(...WIDE.map(xOf)) > Math.max(...OLD.map(xOf)) + 2 * DOT, 'every run of wide is to the right of every run of old');
  assert.ok(Math.min(...NEW.map(xOf)) < Math.max(...OLD.map(xOf)) && Math.min(...OLD.map(xOf)) < Math.max(...NEW.map(xOf)), 'the runs of old and new lie across each other');
  const inRows = end.rings.filter((one) => one.y < AXIS_Y);
  assert.deepEqual(inRows.map((one) => [Math.round(one.x * 1000) / 1000, one.y, one.color]), [[Math.round(xOf(798) * 1000) / 1000, rowY(0), RED], [Math.round(xOf(812) * 1000) / 1000, rowY(1), RED]], 'the two runs of the seed 0');
  assert.ok(inRows.every((one) => one.r > DOT + 2), 'a ring stands around its dot');
  const measure = end.rects.filter((rect) => rect.color === RED && rect.h === 1 && near(rect.y, SHIPPED_Y));
  assert.deepEqual(measure.map((rect) => [near(rect.x, xOf(798)), near(rect.x + rect.w, xOf(812))]), [[true, true]], 'the red line spans the two runs that shipped');
  assert.ok(end.written.some((entry) => entry.text === 'the seed 0: new is 1.4 points ahead' && entry.color === RED));
  assert.deepEqual([rowY(0), rowY(1) - rowY(0), rowY(2) + MARK_TOP < AXIS_Y, SHIPPED_Y + 4 < rowY(0) - SEED_UP - 8], [ROW_TOP, ROW, true, true]);
  // No two dots of one row lie over each other, and no seed digit lies over another.
  [OLD, NEW, WIDE].forEach((runs) => {
    const places = runs.map(xOf).sort((one, other) => one - other);
    for (let index = 1; index < places.length; index += 1) assert.ok(places[index] - places[index - 1] >= 2 * DOT, 'two dots of one row do not touch');
  });
});

test('the bars hold every split once, the white part is exactly the splits at least as far apart, and the two recipes stand where their gap is', () => {
  const end = drawn(timeline.duration);
  [[OLD, NEW, 96, VIOLET], [OLD, WIDE, 2, TEAL]].forEach(([first, second, far, tint], which) => {
    const test = trace.tests[which];
    const bins = binsOf(test, trace);
    assert.deepEqual([total(bins.map((bin) => bin.count)), total(bins.map((bin) => bin.far)), test.far], [252, far, far]);
    // The same bars from the differences of the means, found another way.
    const observed = total(second) / second.length - total(first) / first.length;
    const wanted = new Map();
    for (const difference of differencesAnotherWay(first, second)) {
      const pointsApart = 100 * difference / data.examples;
      const key = `${difference >= 0 ? 1 : -1}:${Math.min(BINS - 1, Math.floor(Math.abs(pointsApart) / BIN + 1e-9))}`;
      const bin = wanted.get(key) ?? { count: 0, far: 0 };
      bin.count += 1;
      if (Math.abs(difference) >= Math.abs(observed) - 1e-9) bin.far += 1;
      wanted.set(key, bin);
    }
    assert.equal(bins.length, wanted.size);
    const bars = barsOf(end, which);
    for (const bin of bins) {
      assert.deepEqual([bin.count, bin.far], [wanted.get(`${bin.side}:${bin.index}`).count, wanted.get(`${bin.side}:${bin.index}`).far], `the bar ${bin.side}:${bin.index}`);
      const x = barX(bin, CENTERS[which]) + 1;
      const mine = bars.filter((rect) => near(rect.x, x));
      const slate = mine.filter((rect) => rect.color === SLATE);
      const white = mine.filter((rect) => rect.color === INK);
      assert.ok(near(total(slate.map((rect) => rect.h)), (bin.count - bin.far) * BAR_SCALE) && near(total(white.map((rect) => rect.h)), bin.far * BAR_SCALE), `the height of the bar ${bin.side}:${bin.index}`);
      assert.ok(mine.every((rect) => rect.y >= 250), 'no bar reaches the labels above it');
      const middle = (bin.side > 0 ? bin.index + 0.5 : -(bin.index + 0.5)) * BIN;
      assert.ok(near(x - 1 + BIN_W / 2, CENTERS[which] + middle * BIN_W / BIN), 'a bar stands at its difference');
    }
    assert.equal(bars.length, bins.filter((bin) => bin.count > bin.far).length + bins.filter((bin) => bin.far > 0).length, 'no other bar');
    assert.ok(near(total(bars.filter((rect) => rect.color === INK).map((rect) => rect.h)), far * BAR_SCALE) && near(total(bars.map((rect) => rect.h)), 252 * BAR_SCALE));
    // With groups of one size every split has a mirror.
    for (const bin of bins) assert.ok(bins.some((other) => other.side === -bin.side && other.index === bin.index && other.count === bin.count && other.far === bin.far), 'the bars mirror each other');
    const apart = gapPoints(test.gap, trace) * BIN_W / BIN;
    const lines = end.rects.filter((rect) => rect.color === tint && rect.w === 1 && rect.h > 50).map((rect) => Math.round(rect.x * 1000) / 1000).sort((one, other) => one - other);
    assert.deepEqual(lines, [Math.round((CENTERS[which] - apart) * 1000) / 1000, Math.round((CENTERS[which] + apart) * 1000) / 1000], 'the two recipes, and the same distance in the other direction');
    assert.ok(CENTERS[which] + apart <= CENTERS[which] + BINS * BIN_W && CENTERS[which] + BINS * BIN_W <= W - 20, 'inside the picture');
  });
  assert.deepEqual(binsOf(trace.tests[0], trace).filter((bin) => bin.far > 0).map((bin) => bin.index).sort((one, other) => one - other), [2, 2, 3, 3, 4, 4, 5, 5], 'for new, every bar from half a point outwards is white');
  assert.deepEqual(binsOf(trace.tests[1], trace).filter((bin) => bin.far > 0).map((bin) => [bin.side, bin.index, bin.count]), [[-1, 9, 1], [1, 9, 1]], 'for wide, only the two outermost splits are white');
  assert.ok(near(gapPoints(125, trace), 0.5) && near(gapPoints(605, trace), 2.42) && CENTERS[0] + BINS * BIN_W < CENTERS[1] - BINS * BIN_W, 'the two pictures stand side by side');
});

test('the steps come in order: the two runs that shipped, the other seeds, the means, the splits of old and new, and then wide and its splits', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.seedDots > 1) assert.equal(now.shippedMark, 1, where);
    if (now.meanTicks > 0) assert.ok(near(now.seedDots, 5), where);
    if (now.leftBars > 0) assert.equal(now.meanTicks, 1, where);
    if (now.leftVerdict > 0) assert.equal(now.leftBars, 1, `the count is told when the bars stand ${where}`);
    if (now.wideDots > 0) assert.equal(now.leftVerdict, 1, where);
    if (now.wideMean > 0) assert.ok(near(now.wideDots, 5), where);
    if (now.rightBars > 0) assert.equal(now.wideMean, 1, where);
    if (now.rightVerdict > 0) assert.equal(now.rightBars, 1, where);
    if (now.shippedLine > 0) assert.equal(now.rightVerdict, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('intro'));
  assert.deepEqual([first.dots.map((one) => [near(one.x, xOf(798)) || near(one.x, xOf(812)), one.y]), first.marks.length, barsOf(first, 0).length + barsOf(first, 1).length], [[[true, rowY(0)], [true, rowY(1)]], 0, 0], 'at first only the two runs that shipped');
  const seeds = drawn(endOf('seeds'));
  assert.deepEqual([seeds.dots.length, seeds.marks.length, seeds.written.filter((entry) => entry.text.startsWith('mean ')).length], [10, 0, 0], 'ten runs before any mean');
  const splits = drawn(endOf('splits'));
  assert.deepEqual([splits.dots.length, splits.marks.length, barsOf(splits, 0).length > 0, barsOf(splits, 1).length, splits.written.some((entry) => entry.text === 'wide')], [10, 2, true, 0, false], 'the splits of old and new before wide is there');
  const wide = drawn(endOf('wide'));
  assert.deepEqual([wide.dots.length, wide.marks.length, barsOf(wide, 1).length > 0, wide.written.filter((entry) => entry.y > 390 && entry.y < 440).length], [15, 3, true, 0]);
});

test('the final scene holds every run, both pictures of the splits, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.seedDots, end.shippedMark, end.meanTicks, end.leftBars, end.leftVerdict, end.wideDots, end.wideMean, end.rightBars, end.rightVerdict, end.shippedLine, end.ruleLine, end.practiceLine], [5, 1, 1, 1, 1, 5, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.trace.shipped, end.trace.bySeed, end.trace.tests.map((one) => [one.name, one.gap, one.far, one.splits, one.chance, one.shown])], [14, [14, -18, 20, -4, 13], [['new', 125, 96, 252, 0.380952, false], ['wide', 605, 2, 252, 0.007937, true]]]);
  assert.deepEqual(end.trace.practice.map((one) => [one.name, one.far, one.ahead]), [['new', 48, false], ['wide', 1, true], ['thin', 252, false]]);
  assert.deepEqual(end.trace.recipes.map((one) => [one.name, one.mean, one.lowest, one.highest]), [['old', 798, 786, 809], ['new', 803, 791, 812], ['wide', 822.2, 816, 830]]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.seedDots, now.shippedMark, now.meanTicks, now.leftBars, now.leftVerdict, now.wideDots, now.wideMean, now.rightBars, now.rightVerdict, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'fill', 'stroke']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['three recipes, five seeds each: the runs, and every split of the runs', 'a dot is one run: its right answers of 1,000, in percent; the digit over a dot is its seed; the mark under a row is its mean',
    'old', 'new', 'wide', 'mean 79.80', 'mean 80.30', 'mean 82.22', '78%', '79%', '80%', '81%', '82%', '83%',
    'old against new: the 252 splits of their 10 runs', 'old against wide: the 252 splits of their 10 runs', 'the second group minus the first, in points', 'new: +0.50', 'wide: +2.42',
    '96 of 252 as far apart: chance 0.381, not shown', '2 of 252 as far apart: chance 0.008, shown',
    'as shipped, the seed 0 alone: new is 1.4 points ahead of old, and it shipped as the better recipe',
    'five seeds: new is +0.50 points with a chance of 0.381, not shown; wide is +2.42 with 0.008, shown',
    'practice, one direction: new is ahead in 48 of 252 splits, wide in 1, and thin, which is behind, in all 252',
    'a split that is closer together', 'a split at least as far apart as the two recipes', 'the two runs that shipped']) assert.ok(texts.includes(text), text);
  assert.equal(written.filter((entry) => /^[0-4]$/.test(entry.text) && entry.y < AXIS_Y).length, 15, 'fifteen seeds over their dots');
  assert.deepEqual(written.filter((entry) => near(entry.y, BASE + 15)).map((entry) => entry.text), ['-2', '-1', '0', '+1', '+2', '-2', '-1', '0', '+1', '+2'], 'the whole points under the two pictures');
  const verdicts = written.filter((entry) => entry.text.includes('as far apart: chance'));
  assert.deepEqual(verdicts.map((entry) => entry.color), [INK, GREEN], 'a difference that is shown is written in green');
  assert.deepEqual(written.filter((entry) => entry.y > 390 && entry.y < 440).map((entry) => entry.color), [RED, GREEN, AMBER]);
  assert.ok(written.every((entry) => entry.color !== DIM || entry.y !== 228), 'no verdict is written in the dim color');
});
