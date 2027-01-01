// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mean, gap, combinations, gapsOf, chance, chanceAhead, gapPoints, binsOf, barX, xOf, rowY, TINT,
  X_NAME, X_AXIS, X_AXIS_END, LOW, HIGH, X_MEAN, ROW_TOP, ROW, AXIS_Y, DOT, MARK_TOP, SEED_UP, SHIPPED_Y, BIN, BIN_W, BINS, CENTERS, BASE, BAR_SCALE, W, H } from '../scenarios/compare-recipes-over-several-seeds/visuals/seedSpreadModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down the text, the rectangles, the dots, the rings, the marks and the rings around boxes that
// are drawn, with their color and their strength, and the font of each text.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const dots = [];
  const rings = [];
  const marks = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  let path = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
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
  return { ctx, calls, written, rects, dots, rings, marks, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box, dot, circle, mark and ring is the same, numbers to a millionth. A
// progress within a billionth of its start or of its end is that start or that end; the step at t; how far a part of a
// step has come at t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at
// t: it closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.dots.map((each) => [each.x, each.y, each.r, each.color, each.alpha]), picture.rings.map((each) => [each.x, each.y, each.r, each.color, each.alpha]), picture.marks.map((each) => [each.x, each.y, each.color, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const boxes = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const inStep = (kind, seconds) => beatOf(kind).start + seconds;
// The parts of the picture: the dots of a row, the seeds over them, the name of a row, the circles of the two runs that
// shipped, the line between them and its words, the marks and the words of the means, one bar of the splits, the lines
// of a recipe in the pictures of the splits, a text, and the lines under the pictures.
const dotsIn = (picture, index) => picture.dots.filter((each) => Math.abs(each.y - rowY(index)) < DROP + 1).map((each) => [each.x, each.y, each.color, each.alpha]);
const seedsIn = (picture, index) => picture.written.filter((each) => each.align === 'center' && Math.abs(each.y - rowY(index) + SEED_UP) < DROP + 1).map((each) => [each.text, each.x, each.y, each.alpha]);
const nameOf = (picture, name) => picture.written.filter((each) => each.text === name && each.x === X_NAME).map((each) => [each.y, each.alpha]);
const circlesIn = (picture) => picture.rings.filter((each) => each.y < AXIS_Y).map((each) => [each.x, each.y, each.r, each.color, each.alpha]);
const shippedLineOf = (picture) => picture.rects.filter((each) => each.color === RED && each.h === 1 && each.y === SHIPPED_Y).map((each) => [each.x, each.w, each.alpha]);
const shippedWords = (picture) => picture.written.filter((each) => each.text.startsWith('the seed 0:')).map((each) => [each.y, each.alpha]);
const meanMarks = (picture) => picture.marks.filter((each) => each.y < AXIS_Y).map((each) => [each.x, each.y, each.alpha]);
const meanWords = (picture) => picture.written.filter((each) => each.x === X_MEAN).map((each) => [each.text, each.y, each.alpha]);
const barAt = (picture, x) => picture.rects.filter((each) => each.w === BIN_W - 2 && each.x === x + 1).map((each) => [each.y, each.h, each.color, each.alpha]);
const recipeLines = (picture, color) => picture.rects.filter((each) => each.color === color && each.w === 1 && each.y === 250).map((each) => [each.x, each.h, each.alpha]);
const textAt = (picture, text) => picture.written.filter((each) => each.text === text).map((each) => [each.x, each.y, each.alpha]);
const linesIn = (picture) => picture.written.filter((each) => each.x === X_NAME && each.y > 390 && each.y < 450).map((each) => [each.color, each.y, each.alpha]);
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightOf = (entry) => (entry.align === 'right' ? entry.x : entry.x + entry.text.length * 0.6 * sizeOf(entry));
// A run: other runs of the recipes, with the examples, the limit and thin of the lesson unless they change.
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The white parts of the bars of old and wide in a run, found another way: every split from the differences of the
// means, in bars of a quarter point, in the order of their places from left to right.
const whiteBars = (c) => {
  const { old, wide } = c.given.runs, observed = total(wide) / wide.length - total(old) / old.length, bins = new Map();
  for (const difference of differencesAnotherWay(old, wide)) {
    const side = difference >= 0 ? 1 : -1, index = Math.min(BINS - 1, Math.floor(Math.abs((100 * difference) / c.given.examples) / BIN + 1e-9)), key = `${side}:${index}`;
    const bin = bins.get(key) ?? { side, index, count: 0, far: 0 };
    bin.count += 1;
    if (Math.abs(difference) >= Math.abs(observed) - 1e-9) bin.far += 1;
    bins.set(key, bin);
  }
  return [...bins.values()].filter((bin) => bin.far > 0).sort((one, other_) => one.side * (one.index + 0.5) - other_.side * (other_.index + 0.5));
};
// Where the captions point in a run, worked out here. A ring stands 3 px around a dot with its seed over it (16 wide,
// from 21 over the row to 8 under it), around a text at 6.3 px a character from 11 px over its foot to 3 px under it,
// and 1 px off the sides of a bar, 3 px over and under its white part. In white around the two runs of the first seed
// with which new is behind, 3.7 seconds into the step of the seeds; on the two means, 1.3 seconds into their step, and
// around the lowest and the highest run of old, 2.3 seconds in; around the heading and the count of the splits of old
// and new, 3.7 seconds into their step, in green if the difference is shown and in white if not; around the white part
// of each bar of old and wide, in white, 3.7 seconds into its step; and around the heading and the count of each
// picture, 2.2 and 2.8 seconds into the step of what they mean.
const runBox = (index, run) => [xOf(run) - 8, rowY(index) - 21, 16, 29];
const scheduleOf = (c) => {
  const { old, new: fresh, wide } = c.given.runs, seeds = old.length, out = [];
  const behind = old.findIndex((run, seed) => fresh[seed] < run);
  if (behind >= 0) out.push(['seeds', 3.7, runBox(0, old[behind]), INK], ['seeds', 3.7, runBox(1, fresh[behind]), INK]);
  [old, fresh].forEach((runs, index) => out.push(['means', 1.3, [X_MEAN - 3, rowY(index) - 7, 6.3 * `mean ${((100 * total(runs)) / runs.length / c.given.examples).toFixed(2)}`.length + 6, 14], INK]));
  [Math.min(...old), Math.max(...old)].forEach((run) => out.push(['means', 2.3, runBox(0, run), INK]));
  const counted = [fresh, wide].map((second, which) => {
    const counts = countsAnotherWay(old, second), share = counts.apart / counts.splits, shown = share < c.given.limit;
    const texts = [`old against ${['new', 'wide'][which]}: the ${counts.splits} splits of their ${2 * seeds} runs`, `${counts.apart} of ${counts.splits} as far apart: chance ${share.toFixed(3)}, ${shown ? 'shown' : 'not shown'}`];
    return [[CENTERS[which] - BINS * BIN_W - 3, 201, 6.3 * Math.max(...texts.map((text) => text.length)) + 6, 30], shown ? GREEN : INK];
  });
  out.push(['splits', 3.7, ...counted[0]]);
  for (const bin of whiteBars(c)) out.push(['wide', 3.7, [barX(bin, CENTERS[1]), BASE - bin.count * BAR_SCALE - 3, BIN_W, bin.far * BAR_SCALE + 6], INK]);
  out.push(['totals', 2.2, ...counted[0]], ['totals', 2.8, ...counted[1]]);
  return out;
};
// The runs the motion is checked on: the lesson, and five others. New never behind, level with old with the seed 1, so
// that no ring closes in the step of the seeds. New behind first with the seed 3. Old with its lowest and highest runs at the seeds 1 and 4, and new
// behind with the seed 4. New far enough ahead that the difference is shown, though it is behind with the seed 1, so that
// the rings of its count are green. And wide so close to old that four bars of its splits are white, two of them only in
// part.
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'new never behind', ...other({ runs: { ...data.runs, new: [803, 809, 791, 808, 799] } }) },
  { name: 'new behind with the seed 3', ...other({ runs: { ...data.runs, new: [812, 815, 806, 790, 807] } }) },
  { name: 'old with its ends at the seeds 1 and 4', ...other({ runs: { ...data.runs, old: [800, 790, 805, 795, 810] } }) },
  { name: 'new shown', ...other({ runs: { ...data.runs, new: [818, 808, 815, 820, 816] } }) },
  { name: 'wide close to old', ...other({ runs: { ...data.runs, wide: [805, 812, 800, 809, 807] } }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the runs: each dot, seed, mark and text
// that fades in rises DROP px into its place by the eased rest of its strength; the name of a row comes with its first
// run; the circles of the two runs that shipped close in from CLOSE_IN px out as they fade in; the line between them has
// the eased share of its length; the heading and the axis of a picture of the splits come in as its bars start to
// grow, the axis fading in where it stands; each bar has the eased share of its height; the lines of a recipe have the
// eased share of their length from their top; and the rings close where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), line = c.line, seeds = c.given.runs.old.length;
  const seedDots = comeAt(line, t, 'intro', 0.4, 0.6) + comeAt(line, t, 'seeds', 0.5, 3.0) * (seeds - 1), wideDots = comeAt(line, t, 'wide', 0.4, 1.0) * seeds;
  const grows = [comeAt(line, t, 'splits', 0.6, 2.0), comeAt(line, t, 'wide', 2.0, 1.6)], frames = grows.map((grow) => Math.min(1, grow * 4)), side = (x) => (x < 450 ? 0 : 1);
  const written = rest.written.map((each) => {
    if (each.y < 60 || each.y > 450 || each.y === AXIS_Y + 15) return each;
    if (each.x === X_NAME && ['old', 'new', 'wide'].includes(each.text)) { const p = Math.min(1, each.text === 'wide' ? wideDots : seedDots); return { ...each, y: each.y + awayOf(p), alpha: p }; }
    if ([212, BASE + 15, BASE + 29].includes(each.y)) { const f = frames[side(each.x)]; return { ...each, y: each.y + awayOf(f), alpha: f }; }
    return { ...each, y: each.y + awayOf(each.alpha) };
  }).filter((each) => each.alpha > 0);
  const rects = rest.rects.map((each) => {
    if (each.color === RED && each.h === 1 && each.y === SHIPPED_Y) return { ...each, w: each.w * ease(each.alpha) };
    if (each.w === 1 && each.y === 250) return { ...each, h: each.h * ease(each.alpha) };
    if (each.color === DIM && each.y === BASE) return { ...each, alpha: frames[side(each.x)] };
    if (each.w === BIN_W - 2 && each.y > AXIS_Y && each.y + each.h <= BASE + 1e-6) { const grow = grows[side(each.x)], k = ease(grow) / grow; return { ...each, y: BASE - (BASE - each.y) * k, h: each.h * k }; }
    return each;
  });
  return [written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    rest.dots.map((each) => [each.x, each.y + awayOf(each.alpha), each.r, each.color, each.alpha]),
    rest.rings.map((each) => [each.x, each.y, each.y < AXIS_Y ? each.r + CLOSE_IN * (1 - ease(each.alpha)) : each.r, each.color, each.alpha]),
    rest.marks.map((each) => [each.x, each.y < AXIS_Y ? each.y + awayOf(each.alpha) : each.y, each.color, each.alpha]),
    scheduleOf(c).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion the runs of the seed 0 rise in with their seeds and the names of their rows, the circles of the two runs that shipped close in, and the line between them grows', () => {
  // 0.64 seconds in, 0.4 of the way: both runs and their seeds at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952 px low, and
  // the names of the rows with them, where at rest the names stand whole.
  const early = inStep('intro', 0.64);
  assert.ok(same([dotsIn(moving(early), 0), dotsIn(moving(early), 1), seedsIn(moving(early), 0), seedsIn(moving(early), 1), nameOf(moving(early), 'old'), nameOf(moving(early), 'new'), nameOf(drawn(early), 'old'), dotsIn(drawn(early), 0)],
    [[[335.8181818, 103.952, SLATE, 0.4]], [[511.4545455, 131.952, VIOLET, 0.4]], [['0', 335.8181818, 91.952, 0.4]], [['0', 511.4545455, 119.952, 0.4]], [[107.952, 0.4]], [[135.952, 0.4]], [[102, 1]], [[335.8181818, 98, SLATE, 0.4]]]), 'the runs of the seed 0 rising in');
  // 1.6 seconds in, 0.4 of the way: the circles 9 + 6 * (1 - 0.256) = 13.464 around their runs, where at rest 9; the line
  // 175.636 * 0.256 = 44.963 long, where at rest 175.636; and its words at 0.4 strength 5.952 px low.
  const shipped = inStep('intro', 1.6);
  assert.ok(same([circlesIn(moving(shipped)), circlesIn(drawn(shipped)), shippedLineOf(moving(shipped)), shippedLineOf(drawn(shipped)), shippedWords(moving(shipped))],
    [[[335.8181818, 98, 13.464, RED, 0.4], [511.4545455, 126, 13.464, RED, 0.4]], [[335.8181818, 98, 9, RED, 0.4], [511.4545455, 126, 9, RED, 0.4]], [[335.8181818, 44.9629091, 0.4]], [[335.8181818, 175.6363636, 0.4]], [[80.952, 0.4]]]),
    'the circles closing in and the line growing');
  // 0.2 of the way the circles are 9 + 6 * (1 - 4 * 0.2^3) = 14.808 around their runs.
  assert.ok(same(circlesIn(moving(inStep('intro', 1.5))).map((each) => each[2]), [14.808, 14.808]), 'the circles further out earlier');
  assert.ok(same(boxes(moving(inStep('intro', 1.6))), []), 'no ring in the first step');
});

test('in motion the runs of the other seeds rise in one after another, and white rings close around the two runs of the seed 1', () => {
  // 0.5 + 3 * 1.4 / 4 seconds in, the seeds 1 and 2 of 4 more have come 1 and 0.4 of the way: the runs of the seed 2 at
  // 0.4 strength 5.952 px low, those of the seed 1 whole.
  const moment = inStep('seeds', 0.5 + (3 * 1.4) / 4);
  assert.ok(same([dotsIn(moving(moment), 0), dotsIn(moving(moment), 1).slice(1), seedsIn(moving(moment), 0).slice(2)],
    [[[335.8181818, 98, SLATE, 1], [473.8181818, 98, SLATE, 1], [185.2727273, 103.952, SLATE, 0.4]], [[248, 126, VIOLET, 1], [436.1818182, 131.952, VIOLET, 0.4]], [['2', 185.2727273, 91.952, 0.4]]]), 'the runs of the seed 2 rising in');
  // From 3.7 seconds a ring closes around each run of the seed 1 with its seed, 16 wide and 29 high: 3.79 seconds in it is
  // 0.3 closed, 5.352 px out, and 4.21 seconds in it is closed and 0.4 gone.
  assert.ok(same([boxes(moving(inStep('seeds', 3.79))), boxes(moving(inStep('seeds', 4.21)))], [[[460.4661818, 71.648, 26.704, 39.704, INK, 1, 1.5], [234.648, 99.648, 26.704, 39.704, INK, 1, 1.5]],
    [[465.8181818, 77, 16, 29, INK, 0.6, 1.5], [240, 105, 16, 29, INK, 0.6, 1.5]]]), 'the rings around the runs of the seed 1');
  assert.deepEqual([boxes(moving(inStep('seeds', 3.69))), boxes(moving(inStep('seeds', 4.46))), drawn(inStep('seeds', 3.79)).strokes], [[], [], []], 'none before they come, once they are gone, or at rest');
});

test('in motion the marks and the words of the means rise in, white rings close on the two means and then around the ends of the spread of old', () => {
  // 0.68 seconds in, 0.3 of the way: the marks and the words at 0.3 strength 7.136 px low, where at rest in their places.
  const early = inStep('means', 0.68);
  assert.ok(same([meanMarks(moving(early)), meanWords(moving(early)), meanMarks(drawn(early))], [[[335.8181818, 115.136, 0.3], [398.5454545, 143.136, 0.3]], [['mean 79.80', 109.136, 0.3], ['mean 80.30', 137.136, 0.3]],
    [[335.8181818, 108, 0.3], [398.5454545, 136, 0.3]]]), 'the means rising in');
  // From 1.3 seconds a ring closes on each mean, 10 characters; from 2.3 around the lowest run of old, with the seed 2,
  // and around its highest, with the seed 1.
  assert.ok(same([boxes(moving(inStep('means', 1.39))), boxes(moving(inStep('means', 2.39)))], [[[803.648, 85.648, 79.704, 24.704, INK, 1, 1.5], [803.648, 113.648, 79.704, 24.704, INK, 1, 1.5]],
    [[171.9207273, 71.648, 26.704, 39.704, INK, 1, 1.5], [460.4661818, 71.648, 26.704, 39.704, INK, 1, 1.5]]]), 'the rings on the means and around the ends of the spread');
  assert.deepEqual([boxes(moving(inStep('means', 1.29))), boxes(moving(inStep('means', 2.2))), boxes(moving(inStep('means', 3.06))), drawn(inStep('means', 1.39)).strokes], [[], [], [], []], 'none before each comes, between them, once they are gone, or at rest');
});

test('in motion the picture of the splits of old and new comes in, its bars grow with an ease, the lines of new grow down, and a white ring closes around its heading and its count', () => {
  // 0.75 seconds in, 0.075 of the way of the bars: the heading and the axis at 0.3 strength, the heading 7.136 px low,
  // where at rest they stand whole; and the numbers and the words under the axis at 0.3 strength 7.136 px low.
  const early = inStep('splits', 0.75);
  const axisOf = (picture) => picture.rects.filter((each) => each.color === DIM && each.y === BASE && each.w > 1).map((each) => [each.x, each.alpha]);
  assert.ok(same([textAt(moving(early), 'old against new: the 252 splits of their 10 runs'), axisOf(moving(early)), textAt(drawn(early), 'old against new: the 252 splits of their 10 runs'), axisOf(drawn(early))],
    [[[28, 219.136, 0.3]], [[28, 0.3]], [[28, 212, 1]], [[28, 1]]]), 'the heading and the axis coming in');
  assert.ok(same([textAt(moving(early), '-2'), textAt(moving(early), '+1'), textAt(moving(early), 'the second group minus the first, in points'), textAt(drawn(early), '-2'), textAt(drawn(early), 'the second group minus the first, in points')],
    [[[68, 368.136, 0.3]], [[308, 368.136, 0.3]], [[28, 382.136, 0.3]], [[68, 361, 1]], [[28, 375, 1]]]), 'the numbers and the words under the axis coming in');
  // 0.4 of the way, 1.4 seconds in: the bar from 0 to a quarter point, 41 splits, 41 * 2.3 * 0.256 = 24.1408 high where
  // at rest 37.72; and the bar from a half to three quarters, 28 splits all at least as far apart, 64.4 * 0.256 = 16.4864
  // high and white, where at rest 25.76.
  const growing = inStep('splits', 1.4);
  assert.ok(same([barAt(moving(growing), 228), barAt(moving(growing), 268), barAt(drawn(growing), 228), barAt(drawn(growing), 268)],
    [[[321.8592, 24.1408, SLATE, 1]], [[329.5136, 16.4864, INK, 1]], [[308.28, 37.72, SLATE, 1]], [[320.24, 25.76, INK, 1]]]), 'the bars growing');
  // 3.15 seconds in, 0.3 of the way: the lines of new 96 * 0.108 = 10.368 long from their top, where at rest 96, and its
  // words and the count at 0.3 strength 7.136 px low.
  const verdict = inStep('splits', 3.15);
  assert.ok(same([recipeLines(moving(verdict), VIOLET), recipeLines(drawn(verdict), VIOLET), textAt(moving(verdict), 'new: +0.50'), textAt(moving(verdict), '96 of 252 as far apart: chance 0.381, not shown')],
    [[[268, 10.368, 0.3], [188, 10.368, 0.3]], [[268, 96, 0.3], [188, 96, 0.3]], [[273, 252.136, 0.3]], [[28, 235.136, 0.3]]]), 'the lines of new growing down and the count rising in');
  // From 3.7 seconds a white ring closes around the heading and the count, 48 characters at the most, and two lines.
  assert.ok(same([boxes(moving(inStep('splits', 3.79))), boxes(moving(inStep('splits', 4.21)))], [[[19.648, 195.648, 319.104, 40.704, INK, 1, 1.5]], [[25, 201, 308.4, 30, INK, 0.6, 1.5]]]), 'the ring around the heading and the count');
  assert.deepEqual([boxes(moving(inStep('splits', 3.69))), boxes(moving(inStep('splits', 4.46))), drawn(inStep('splits', 3.79)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the runs of wide rise in, its mean rises in, its bars grow with an ease, white rings close around the white bars, and the lines of wide grow down', () => {
  // 0.46 seconds in, 0.3 of the first run: the run of the seed 0, its seed and the name wide at 0.3 strength 7.136 px low.
  const early = inStep('wide', 0.46);
  assert.ok(same([dotsIn(moving(early), 2), seedsIn(moving(early), 2), nameOf(moving(early), 'wide')], [[[662, 161.136, TEAL, 0.3]], [['0', 662, 149.136, 0.3]], [[165.136, 0.3]]]), 'the first run of wide rising in');
  // 1.62 seconds in, 0.3 of the way of the mean: its mark and its words at 0.3 strength 7.136 px low.
  assert.ok(same([meanMarks(moving(inStep('wide', 1.62))).slice(2), meanWords(moving(inStep('wide', 1.62))).slice(2)], [[[639.4181818, 171.136, 0.3]], [['mean 82.22', 165.136, 0.3]]]), 'the mean of wide rising in');
  // 0.4 of the way of the bars, 2.64 seconds in: the bar from 0 to a quarter point, 25 splits, 57.5 * 0.256 = 14.72 high
  // where at rest 23.
  assert.ok(same([barAt(moving(inStep('wide', 2.64)), 672), barAt(drawn(inStep('wide', 2.64)), 672)], [[[331.28, 14.72, SLATE, 1]], [[323, 23, SLATE, 1]]]), 'the bars of wide growing');
  // From 3.7 seconds a white ring closes around each of the two white bars, one split each, 2.3 high.
  assert.ok(same([boxes(moving(inStep('wide', 3.79))), boxes(moving(inStep('wide', 4.21)))], [[[466.648, 335.348, 30.704, 19.004, INK, 1, 1.5], [846.648, 335.348, 30.704, 19.004, INK, 1, 1.5]],
    [[472, 340.7, 20, 8.3, INK, 0.6, 1.5], [852, 340.7, 20, 8.3, INK, 0.6, 1.5]]]), 'the rings around the two white bars');
  assert.deepEqual([boxes(moving(inStep('wide', 3.69))), boxes(moving(inStep('wide', 4.46))), drawn(inStep('wide', 3.79)).strokes], [[], [], []], 'none before they come, once they are gone, or at rest');
  // 4.05 seconds in, 0.3 of the way: the lines of wide 10.368 long from their top, at 672 + 2.42 * 80 and 672 - 2.42 * 80,
  // and its words and the count at 0.3 strength 7.136 px low.
  const verdict = inStep('wide', 4.05);
  assert.ok(same([recipeLines(moving(verdict), TEAL), textAt(moving(verdict), 'wide: +2.42'), textAt(moving(verdict), '2 of 252 as far apart: chance 0.008, shown')],
    [[[865.6, 10.368, 0.3], [478.4, 10.368, 0.3]], [[865.6, 252.136, 0.3]], [[472, 235.136, 0.3]]]), 'the lines of wide growing down and the count rising in');
});

test('in motion the two lines of the results rise in, and rings close around the heading and the count of each picture, in the colour of its count', () => {
  assert.ok(same([linesIn(moving(inStep('totals', 0.65))), linesIn(moving(inStep('totals', 1.6)))], [[[RED, 405.136, 0.3]], [[RED, 398, 1], [GREEN, 421.952, 0.4]]]), 'the two lines rising in');
  // From 2.2 seconds a white ring closes around the heading and the count of old and new, and from 2.8 a green ring
  // around those of old and wide, 49 characters at the most: 2.89 seconds in the first is 0.85 gone, the second 0.3 closed.
  assert.ok(same([boxes(moving(inStep('totals', 2.29))), boxes(moving(inStep('totals', 2.89)))], [[[19.648, 195.648, 319.104, 40.704, INK, 1, 1.5]], [[25, 201, 308.4, 30, INK, 0.15, 1.5], [463.648, 195.648, 325.404, 40.704, GREEN, 1, 1.5]]]),
    'the rings around the two counts');
  assert.deepEqual([boxes(moving(inStep('totals', 2.19))), boxes(moving(inStep('totals', 3.56))), drawn(inStep('totals', 2.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the practice line rises in', () => {
  assert.ok(same(linesIn(moving(inStep('practice', 0.75))), [[RED, 398, 1], [GREEN, 416, 1], [AMBER, 441.136, 0.3]]), 'the practice line rising in');
});

test('in the other runs the rings close only where the captions point, around the runs, the means and the bars of each run', () => {
  const at_ = (name, kind, seconds) => { const c = runNamed(name); return boxes(moving(inStepOf(c, kind, seconds), c.of)); };
  // New never behind, and level with the seed 1: no ring in the step of the seeds at any moment.
  const never = runNamed('new never behind'), seedsStep = never.line.beats[1];
  for (let t = seedsStep.start; t < seedsStep.start + seedsStep.duration; t += 0.05) assert.equal(boxes(moving(t, never.of)).length, 0, `no ring in the step of the seeds at ${t.toFixed(2)}`);
  // New behind first with the seed 3: the rings around 803 of old and 790 of new.
  assert.ok(same(at_('new behind with the seed 3', 'seeds', 3.79), [[385.1934545, 71.648, 26.704, 39.704, INK, 1, 1.5], [222.1025455, 99.648, 26.704, 39.704, INK, 1, 1.5]]), 'the rings around the runs of the seed 3');
  // Old with its ends at the seeds 1 and 4: the rings around 790 and 810 of old; and new behind with the seed 4.
  const ends = 'old with its ends at the seeds 1 and 4';
  assert.ok(same([at_(ends, 'means', 2.39), at_(ends, 'seeds', 3.79)], [[[222.1025455, 71.648, 26.704, 39.704, INK, 1, 1.5], [473.0116364, 71.648, 26.704, 39.704, INK, 1, 1.5]],
    [[473.0116364, 71.648, 26.704, 39.704, INK, 1, 1.5], [435.3752727, 99.648, 26.704, 39.704, INK, 1, 1.5]]]), 'the rings around the ends of old, 790 and 810, and around the runs of the seed 4, 810 and 807');
  // New shown: the rings around the heading and the count of old and new are green.
  assert.ok(same([at_('new shown', 'splits', 3.79), at_('new shown', 'totals', 2.29)], [[[19.648, 195.648, 319.104, 40.704, GREEN, 1, 1.5]], [[19.648, 195.648, 319.104, 40.704, GREEN, 1, 1.5]]]), 'green rings when new is shown');
  // Wide close to old, 0.86 points ahead: a ring around the white part of each of its four white bars at once, two of
  // them white only in part, 9 of the 15 splits from three quarters of a point to a point, so that their rings stand on
  // 9 * 2.3 px at the top of bars 15 * 2.3 px high.
  const close = runNamed('wide close to old');
  assert.deepEqual(whiteBars(close).map((bin) => [bin.side, bin.index, bin.count, bin.far]), [[-1, 4, 4, 4], [-1, 3, 15, 9], [1, 3, 15, 9], [1, 4, 4, 4]], 'the white bars, found another way');
  assert.ok(same(at_(close.name, 'wide', 4.21), [[572, 333.8, 20, 15.2, INK, 0.6, 1.5], [592, 308.5, 20, 26.7, INK, 0.6, 1.5], [732, 308.5, 20, 26.7, INK, 0.6, 1.5], [752, 333.8, 20, 15.2, INK, 0.6, 1.5]]),
    'a ring around the white part of each white bar');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the first seed with which new is behind, the lowest and the highest run of
  // old, the splits as far apart of new and of wide, the white bars of wide, and the number of its rings.
  assert.deepEqual(RUNS.map((c) => [c.name, c.given.runs.old.findIndex((run, seed) => c.given.runs.new[seed] < run), Math.min(...c.given.runs.old), Math.max(...c.given.runs.old), countsAnotherWay(c.given.runs.old, c.given.runs.new).apart,
    countsAnotherWay(c.given.runs.old, c.given.runs.wide).apart, whiteBars(c).length, scheduleOf(c).length]),
  [['the lesson', 1, 786, 809, 96, 2, 2, 11], ['new never behind', -1, 786, 809, 122, 2, 2, 9], ['new behind with the seed 3', 3, 786, 809, 52, 2, 2, 11], ['old with its ends at the seeds 1 and 4', 4, 790, 810, 144, 2, 2, 11],
    ['new shown', 1, 786, 809, 4, 2, 2, 11], ['wide close to old', 1, 786, 809, 96, 26, 4, 13]], 'what each run is');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1571 + 5 * 629, 'every moment counted');
  assert.ok(held > 680 && moved > 2260, `${held} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['arc', 'beginPath', 'closePath', 'fill', 'fillRect', 'fillText', 'lineTo', 'moveTo', 'rect', 'stroke'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: the runs of the seed 0 in their places at 0.4 strength with the names whole, the circles 9 around
  // their runs and the line whole at 0.4 strength, the heading of the splits whole, the bars at their even share, and the
  // lines of new whole at 0.3 strength.
  const seed = drawn(inStep('intro', 0.64)), shipped = drawn(inStep('intro', 1.6)), frame = drawn(inStep('splits', 0.75)), bars = drawn(inStep('splits', 1.4)), verdict = drawn(inStep('splits', 3.15));
  assert.ok(same([dotsIn(seed, 1), nameOf(seed, 'new'), circlesIn(shipped).map((each) => each[2]), shippedLineOf(shipped), textAt(frame, 'old against new: the 252 splits of their 10 runs'), barAt(bars, 228), recipeLines(verdict, VIOLET)],
    [[[511.4545455, 126, VIOLET, 0.4]], [[130, 1]], [9, 9], [[335.8181818, 175.6363636, 0.4]], [[28, 212, 1]], [[308.28, 37.72, SLATE, 1]], [[268, 96, 0.3], [188, 96, 0.3]]]), 'each part in its place at its strength');
});
