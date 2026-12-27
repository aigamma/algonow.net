// The lesson animation must replay the real curve: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, parts, percent, mean, gainedOnce, gains, enough, one, signed, xOf, yOf, axisOf, dotX,
  PLOT, X_FIRST, X_STEP, DOT_STEP, DOT, HALF_TICK, X_NOTE, X_TABLE, X_MEAN, X_GAINED, TABLE_TOP, TABLE_ROW, W, H } from '../scenarios/train-on-halves-of-the-labels-before-buying-more/visuals/labelCurveModel.js';

const at = (relative) => new URL(`../scenarios/train-on-halves-of-the-labels-before-buying-more/python/fixtures/${relative}`, import.meta.url);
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
const RUNS = data.runs;
const SIZES = RUNS.map(([size]) => size);
const GOLD = data.gold;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second) => Math.abs(first - second) < 1e-6;
const fine = (value) => Math.round(value * 1000) / 1000;
// The numbers of the lesson, worked out here from the runs with whole numbers: tenths of a percent.
const MEANS = RUNS.map(([, scores]) => scores.reduce((sum, score) => sum + score, 0) / scores.length / 10);
const LOWS = RUNS.map(([, scores]) => Math.min(...scores) / 10);
const HIGHS = RUNS.map(([, scores]) => Math.max(...scores) / 10);
// The gain of each doubling another way: with the sums crossed, so that only whole numbers are subtracted.
function gainsAnother(runs, gold) {
  const sorted = [...runs].sort((first, second) => first[0] - second[0]);
  const total = (scores) => scores.reduce((sum, score) => sum + score, 0);
  return sorted.slice(1).map(([large, after], place) => {
    const [small, before] = sorted[place];
    return [small, large, 100 * (total(after) * before.length - total(before) * after.length) / (after.length * before.length * gold)];
  });
}
// Seeded curves: a few sizes, each the double of the one before, with 8, 4, 2, and so on down to 1 runs.
function curvesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => {
    const sizes = 2 + next(4);
    const first = [50, 100, 400][next(3)];
    const curve = Array.from({ length: sizes }, (unused, place) => [first * 2 ** place, Array.from({ length: 2 ** (sizes - 1 - place) }, () => 300 + next(650))]);
    return next(2) === 0 ? curve : [...curve].reverse();
  });
}
// A context that writes down what is drawn: texts, rectangles, dots, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const dots = [];
  const lines = [];
  const frames = [];
  const state = { globalAlpha: 1 };
  let path = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'arc') dots.push({ x: args[0], y: args[1], r: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') path = [];
      if (name === 'moveTo' || name === 'lineTo') path.push([args[0], args[1]]);
      if (name === 'stroke' && path.length === 2) lines.push({ from: path[0], to: path[1], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, dots, lines, frames };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const y = (value) => yOf(trace, value);
const point = ([px, py]) => [fine(px), fine(py)];
// What is drawn inside the plot, above the cut.
const inPlot = (entry) => entry.y < 336 && entry.y > 60;
const plotDots = (picture) => picture.dots.filter(inPlot);
const colored = (picture, color) => [picture.lines.filter((entry) => entry.color === color && entry.from[1] < 400).length, picture.dots.filter((entry) => entry.color === color && entry.y < 400).length,
  picture.written.filter((entry) => entry.color === color && entry.y < 376).length, picture.rects.filter((entry) => entry.color === color && entry.y < 400).length];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The lines of one color in the plot, without the key.
const plotLines = (picture, color) => picture.lines.filter((entry) => entry.color === color && entry.from[1] < 400);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.size), trace.rows.map((row) => fine(row.mean)), trace.steps.map(([small, large, gain]) => [small, large, fine(gain)]), fine(trace.once), trace.shippedBuys, trace.ruleBuys, trace.practice],
    [[400, 800, 1600, 3200], [76.263, 79.375, 81.9, 83.5], [[400, 800, 3.113], [800, 1600, 2.525], [1600, 3200, 1.6]], 0.6, false, true, { least: 2, enough: 1600, atTheBar: null, shipped: 3200 }]);
  for (const runs of [RUNS, ...curvesOf(107, 400)]) {
    const ours = gains(runs, GOLD);
    const theirs = gainsAnother(runs, GOLD);
    assert.deepEqual(ours.map(([small, large]) => [small, large]), theirs.map(([small, large]) => [small, large]), 'each size with the next one, in order of size');
    ours.forEach(([, , gain], place) => assert.ok(near(gain, theirs[place][2]), `${JSON.stringify(runs)}: ${gain} and ${theirs[place][2]}`));
    const sorted = [...runs].sort((first, second) => first[0] - second[0]);
    assert.ok(near(gainedOnce(runs, GOLD), (sorted.at(-1)[1][0] - sorted.at(-2)[1][0]) / 10), 'as shipped: the first run of each of the two largest sizes');
    assert.ok(near(ours.reduce((sum, [, , gain]) => sum + gain, 0), percent(mean(sorted.at(-1)[1]) - mean(sorted[0][1]), GOLD)), 'the gains add up to the way from the first size to the last');
    for (const least of [0, 1, 2.5, 5, 20]) {
      const under = theirs.filter(([, , gain]) => gain < least - 1e-9 || (gain < least && !near(gain, least)));
      if (theirs.every(([, , gain]) => !near(gain, least))) assert.equal(enough(runs, GOLD, least), under.length > 0 ? under[0][0] : null, `${JSON.stringify(runs)} at a bar of ${least}`);
    }
  }
  assert.deepEqual([enough([[100, [500]], [200, [600]], [400, [605]]], GOLD, 1), enough([[100, [500]], [200, [600]], [400, [700]]], GOLD, 1), enough([[100, [500]], [200, [504]], [400, [600]], [800, [603]]], GOLD, 1), enough([[100, [500]], [200, [510]]], GOLD, 1), enough([[3200, [835]]], GOLD, 1),
    gains([[3200, [835]]], GOLD), fine(gainedOnce([[1600, [809, 829]], [3200, [835]]], GOLD))], [200, null, 100, null, null, [], 2.6], 'the size before the first doubling under the bar; a gain at the bar was worth it; with the other half first, what shipped says 2.6');
  // Other runs, in which the two answers fall the other way round: one run of each says buy, and the means say stop.
  const other = buildTrace({ ...data, runs: [[400, [605]], [100, [500, 520, 480, 500]], [200, [590, 610]]] });
  const words = buildTimeline(other).beats.map((beat) => beat.caption).join(' ');
  assert.deepEqual([other.rows.map((row) => row.size), other.steps.map(([small, large, gain]) => [small, large, fine(gain)]), fine(other.once), other.shippedBuys, other.ruleBuys, other.practice, other.rows.map((row) => [row.low, row.high])],
    [[100, 200, 400], [[100, 200, 10], [200, 400, 0.5]], 1.5, true, false, { least: 2, enough: 200, atTheBar: 200, shipped: 400 }, [[48, 52], [59, 61], [60.5, 60.5]]], 'the sizes are read in order, and each answer is judged on the last doubling');
  for (const phrase of ['+1.5 points, at least the bar of 1.0. The plan to buy more was kept', 'The last one is under the bar of 1.0: stop', 'as shipped +1.5 points and buy, by the rule +0.5 points and stop', 'the doubling after 200 was not worth its price: 200 labels were enough']) assert.ok(words.includes(phrase), phrase);
  const drawnOther = recorder();
  drawScene(drawnOther.ctx, sceneAt(buildTimeline(other), other, data, 999));
  for (const text of ['as shipped: one run of 400 after one run of 200: +1.5 points, at least the bar: buy more', 'by the rule: the mean of each size: +0.5 points, under the bar: stop', 'practice: looking back with a bar of 2.0 points, 200 labels were enough', '4 parts of 100', '1 part of 400'])
    assert.ok(drawnOther.written.some((entry) => entry.text === text), text);
  const never = buildTrace({ ...data, runs: [[100, [500]], [200, [600]]] });
  assert.ok(buildTimeline(never).beats.at(-1).caption.includes('With a bar of 2.0 points, every doubling was worth its price') && never.practice.enough === null);
  const tickets = data.tickets;
  assert.deepEqual([parts(tickets, 2), parts(tickets, 4), parts(tickets, 3), parts(tickets, 8).length, parts(tickets, 1)], [[tickets.slice(0, 4), tickets.slice(4)], [['t1', 't2'], ['t3', 't4'], ['t5', 't6'], ['t7', 't8']], [['t1', 't2'], ['t3', 't4'], ['t5', 't6']], 8, [tickets]]);
  for (const count of [0, 9, -1]) assert.throws(() => parts(tickets, count), RangeError, `${count} parts of 8 tickets`);
  for (const count of [1, 2, 4, 8, 16]) {
    const labels = Array.from({ length: 3200 }, (unused, place) => place);
    const cut = parts(labels, count);
    assert.deepEqual([cut.length, cut.every((part) => part.length === 3200 / count), cut.flat().length, cut.flat().every((label, place) => label === place)], [count, true, 3200, true], 'every label is in exactly one part');
  }
  assert.deepEqual([SIZES, RUNS.map(([, scores]) => scores.length), GOLD, data.least, data.practice.least, tickets.length, [one(79.375), one(76.2625), signed(1.6), signed(-0.44), signed(0)]], [[400, 800, 1600, 3200], [8, 4, 2, 1], 1000, 1, 2, 8, ['79.4', '76.3', '+1.6', '-0.4', '+0.0']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['runs', 'spread', 'shipped', 'means', 'gains', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The 3200 labels that were bought, cut into equal parts: 8 of 400, 4 of 800, 2 of 1600, and 1 of 3200', 'each dot is one student, scored on the same 1000 gold tickets',
    '5.4 points lie between the lowest and the highest with 400 labels, and 2.0 between the two halves', 'The student of the first half had 82.9%, and the one with all labels 83.5%: +0.6 points, under the bar of 1.0. The plan to buy more was dropped',
    'the mean of the runs of one size is one point of the curve: 76.3%, 79.4%, 81.9%, and 83.5%', 'Each step is what a doubling gained: +3.1, +2.5, and +1.6 points. The last one is at least the bar of 1.0: buy the next 3200 labels',
    'The same 15 runs, read two ways: as shipped +0.6 points and stop, by the rule +1.6 points and buy. The first half was one draw of two: the other half had 80.9%', 'With a bar of 2.0 points, the doubling after 1600 was not worth its price: 1600 labels were enough']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ["  4 parts: [['t1', 't2'], ['t3', 't4'], ['t5', 't6'], ['t7', 't8']]", 'accuracy on 1,000 gold tickets, in percent, for a student trained on each part', '400     8     73.4     76.3     78.8', '800     4     77.8     79.4     80.4', '1600    2     80.9     81.9     82.9', '3200    1     83.5     83.5     83.5',
    '400 to 800      +3.1 points', '800 to 1600     +2.5 points', '1600 to 3200    +1.6 points', 'as shipped: one run of 3200 after one run of 1600: +0.6 points: stop', 'by the rule: the mean of each size: +1.6 points: buy the next 3200 labels']) assert.ok(output.includes(printed), printed);
  for (const printed of ['1600 to 3200    +1.6 points', 'with a bar of 2.0 points, 1600 labels were enough', 'with a bar of 1.0 points, every doubling was worth its price']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every run is a dot in the column of its size, at the height of its accuracy, over a bar cut into as many parts', () => {
  const start = drawn(endOf('runs'));
  const wanted = RUNS.flatMap(([, scores], index) => scores.map((score, place) => [fine(xOf(index) + (place - (scores.length - 1) / 2) * DOT_STEP), fine(y(score / 10)), DOT, DIM]));
  assert.deepEqual(plotDots(start).map((entry) => [fine(entry.x), fine(entry.y), entry.r, entry.color]), wanted, 'fifteen dots: the runs of a size side by side, in the order of their parts');
  assert.deepEqual([[0, 1, 2, 3].map(xOf), X_FIRST, X_STEP], [[150, 290, 430, 570], 150, 140], 'the columns stand a step apart');
  assert.deepEqual([wanted.length, new Set(wanted.map(([px, py]) => `${px},${py}`)).size, dotX(2, 0, 2), dotX(3, 0, 1), fine(y(83.5) - y(82.5)), y(axisOf(trace)[0]), y(axisOf(trace)[1]), axisOf(trace)], [15, 15, xOf(2) - DOT_STEP / 2, xOf(3), fine(-(PLOT.bottom - PLOT.top) / 13), PLOT.bottom, PLOT.top, [72, 85]],
    'no two dots in one place; a point of accuracy is the same step everywhere; the axis runs from a point under the lowest run to a point over the highest');
  RUNS.forEach(([size, scores], index) => {
    const cells = start.rects.filter((rect) => rect.y === 340 && rect.h === 7 && rect.x >= xOf(index) - HALF_TICK - 1 && rect.x < xOf(index) + HALF_TICK);
    assert.deepEqual([cells.length, cells.every((rect) => rect.color === TRACK && near(rect.w, cells[0].w)), fine(cells[0].x), fine(cells.at(-1).x + cells.at(-1).w), cells.every((rect, place) => place === 0 || near(rect.x - cells[place - 1].x - cells[place - 1].w, 2))],
      [scores.length, true, xOf(index) - HALF_TICK, xOf(index) + HALF_TICK, true], `${size}: the labels as one bar, cut into ${scores.length} equal parts`);
  });
  assert.deepEqual(start.written.filter((entry) => entry.y === 364).map((entry) => [entry.text, entry.x, entry.color, entry.align]), [['8 parts of 400', xOf(0), DIM, 'center'], ['4 parts of 800', xOf(1), DIM, 'center'], ['2 parts of 1600', xOf(2), DIM, 'center'], ['1 part of 3200', xOf(3), DIM, 'center']]);
  assert.deepEqual([start.written.filter((entry) => entry.align === 'right').map((entry) => [entry.text, entry.x, fine(entry.y)]), start.lines.filter((entry) => entry.color === TRACK).map((entry) => [point(entry.from), point(entry.to)])],
    [[74, 76, 78, 80, 82, 84].map((value) => [`${value}%`, PLOT.left - 8, fine(y(value) + 4)]), [74, 76, 78, 80, 82, 84].map((value) => [[PLOT.left, fine(y(value))], [PLOT.right, fine(y(value))]])], 'a line and a number for every second point of accuracy');
  assert.deepEqual([colored(start, RED), colored(start, GREEN), colored(start, AMBER), start.frames.filter((frame) => frame.y < 400).length], [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], 0], 'nothing is read from the runs yet');
  const some = drawn(beatOf('runs').start + 0.4 + 1.17);
  assert.deepEqual([plotDots(some).length, [...new Set(plotDots(some).map((entry) => fine(entry.alpha)))], some.written.filter((entry) => entry.y === 364).map((entry) => entry.text)], [12, [1, 0.56], ['8 parts of 400', '4 parts of 800']], 'the sizes come in one after another, from the smallest');
  assert.ok(X_FIRST - 3.5 * DOT_STEP - 9 - DOT > PLOT.left && 3.5 * DOT_STEP + DOT < X_STEP / 2 && xOf(3) + HALF_TICK <= PLOT.right && PLOT.right + 20 < X_TABLE && X_GAINED + 6 * 6.3 * 1.1 < W && 2 * HALF_TICK < X_STEP - 8
    && X_MEAN - X_TABLE > 5 * 6.3 * 1.1 && X_GAINED - X_MEAN > 5 * 6.3 * 1.1 && TABLE_TOP + 6 * TABLE_ROW < 336 && TABLE_ROW >= 16 && y(LOWS[0]) + 17 + 4 < 336, 'the columns stand clear of each other, of the axis, and of the table');
});

test('students of one size lie apart, and as shipped a red line joins the first half to the whole', () => {
  assert.equal(drawn(endOf('runs')).lines.filter((entry) => entry.color === DIM).length, 0, 'no bracket before its moment');
  const apart = drawn(endOf('spread'));
  RUNS.forEach(([size, scores], index) => {
    const x = xOf(index) - (scores.length - 1) / 2 * DOT_STEP - 9;
    const bracket = apart.lines.filter((entry) => entry.color === DIM && near(entry.from[0], x));
    const note = apart.written.filter((entry) => entry.text.endsWith(' apart') && entry.x === xOf(index));
    if (scores.length === 1) { assert.deepEqual([bracket.length, note.length], [0, 0], `${size}: one run has no spread`); return; }
    assert.deepEqual(bracket.map((entry) => [point(entry.from), point(entry.to)]), [[[fine(x), fine(y(HIGHS[index]))], [fine(x), fine(y(LOWS[index]))]], [[fine(x), fine(y(HIGHS[index]))], [fine(x + 4), fine(y(HIGHS[index]))]], [[fine(x), fine(y(LOWS[index]))], [fine(x + 4), fine(y(LOWS[index]))]]],
      `${size}: a bracket from the highest run to the lowest`);
    assert.deepEqual(note.map((entry) => [entry.text, fine(entry.y), entry.color, entry.align]), [[`${((Math.max(...scores) - Math.min(...scores)) / 10).toFixed(1)} apart`, fine(y(LOWS[index]) + 17), DIM, 'center']]);
  });
  assert.deepEqual(apart.written.filter((entry) => entry.text.endsWith(' apart')).map((entry) => entry.text), ['5.4 apart', '2.6 apart', '2.0 apart']);
  assert.deepEqual([colored(apart, RED), colored(apart, GREEN)], [[0, 0, 0, 0], [0, 0, 0, 0]]);
  const from = [xOf(2) - DOT_STEP / 2, y(RUNS[2][1][0] / 10)];
  const to = [xOf(3), y(RUNS[3][1][0] / 10)];
  const half = drawn(beatOf('shipped').start + 0.5 + 0.8);
  assert.deepEqual([plotLines(half, RED).map((entry) => [point(entry.from), point(entry.to), entry.width]), half.dots.filter((entry) => entry.color === RED).map((entry) => [fine(entry.x), fine(entry.y), entry.r]), half.rects.filter((entry) => entry.color === RED).map((rect) => [rect.x, rect.y, rect.w, rect.h]),
    half.written.filter((entry) => entry.color === RED).length], [[[point(from), point([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), 1.5]], [[fine(from[0]), fine(from[1]), DOT + 1]], [[xOf(2) - HALF_TICK, 349, 43, 2]], 0],
    'the line grows from the run of the first half, whose part of the labels is marked, toward the run of the whole');
  const end = drawn(endOf('shipped'));
  assert.deepEqual([plotLines(end, RED).map((entry) => [point(entry.from), point(entry.to), entry.width]), end.dots.filter((entry) => entry.color === RED).map((entry) => [fine(entry.x), fine(entry.y), entry.r]), end.rects.filter((entry) => entry.color === RED).map((rect) => [rect.x, rect.y, rect.w, rect.h])],
    [[[point(from), point(to), 1.5]], [[fine(from[0]), fine(from[1]), DOT + 1], [fine(to[0]), fine(to[1]), DOT + 1]], [[xOf(2) - HALF_TICK, 349, 43, 2], [xOf(3) - HALF_TICK, 349, 88, 2]]], 'the two runs that were compared, and the parts of the labels that they were trained on');
  assert.deepEqual(end.written.filter((entry) => entry.color === RED).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.align]), [['+0.6', fine((from[0] + to[0]) / 2), fine(Math.min(from[1], to[1]) - 9), 'center'], ['as shipped: 82.9 to 83.5: +0.6', X_TABLE, TABLE_TOP + 5 * TABLE_ROW, 'left']]);
  assert.deepEqual([[RUNS[2][1][0], RUNS[3][1][0]], fine((RUNS[3][1][0] - RUNS[2][1][0]) / 10), colored(end, GREEN)], [[829, 835], 0.6, [0, 0, 0, 0]], 'the gain as shipped is the whole after the first half, and nothing more');
});

test('by the rule a green bar marks the mean of each size, and each step carries the gain of its doubling', () => {
  const means = drawn(endOf('means'));
  const bars = means.lines.filter((entry) => entry.color === GREEN && entry.width === 2 && entry.from[1] < 400);
  const curve = means.lines.filter((entry) => entry.color === GREEN && entry.width === 1.5 && entry.from[1] < 400);
  assert.deepEqual(bars.map((entry) => [point(entry.from), point(entry.to)]), MEANS.map((value, index) => [[xOf(index) - HALF_TICK, fine(y(value))], [xOf(index) + HALF_TICK, fine(y(value))]]), 'a bar across the dots of each size, at the height of their mean');
  assert.deepEqual(curve.map((entry) => [point(entry.from), point(entry.to)]), [0, 1, 2].map((index) => [[xOf(index), fine(y(MEANS[index]))], [xOf(index + 1), fine(y(MEANS[index + 1]))]]), 'the curve joins each mean to the next one');
  assert.deepEqual(means.written.filter((entry) => entry.x === X_MEAN && entry.y >= TABLE_TOP).map((entry) => [entry.text, entry.y, entry.color]), [['76.3', TABLE_TOP, GREEN], ['79.4', TABLE_TOP + TABLE_ROW, GREEN], ['81.9', TABLE_TOP + 2 * TABLE_ROW, GREEN], ['83.5', TABLE_TOP + 3 * TABLE_ROW, GREEN]]);
  assert.deepEqual([MEANS.map((value) => value.toFixed(4)), means.written.filter((entry) => entry.color === GREEN && /^[+-]/.test(entry.text)).length, MEANS.every((value, index) => value >= LOWS[index] && value <= HIGHS[index])], [['76.2625', '79.3750', '81.9000', '83.5000'], 0, true], 'no gain is written before its moment');
  const some = drawn(beatOf('means').start + 0.4 + 1.17);
  assert.deepEqual([some.lines.filter((entry) => entry.color === GREEN && entry.from[1] < 400).length, some.written.filter((entry) => entry.x === X_MEAN && entry.color === GREEN).map((entry) => entry.text)], [1, ['76.3']], 'the means come in one after another');
  const end = drawn(endOf('gains'));
  const wanted = [0, 1, 2].map((index) => [`+${(MEANS[index + 1] - MEANS[index]).toFixed(1)}`, xOf(index) + X_STEP / 2, fine((y(MEANS[index]) + y(MEANS[index + 1])) / 2 + 17)]);
  assert.deepEqual(end.written.filter((entry) => entry.color === GREEN && entry.align === 'center').map((entry) => [entry.text, entry.x, fine(entry.y)]), wanted, 'under the middle of each step, what that doubling gained');
  assert.deepEqual([wanted.map(([text]) => text), end.written.filter((entry) => entry.x === X_GAINED && entry.y >= TABLE_TOP).map((entry) => [entry.text, entry.y, entry.color])], [['+3.1', '+2.5', '+1.6'], [['+3.1', TABLE_TOP + TABLE_ROW, GREEN], ['+2.5', TABLE_TOP + 2 * TABLE_ROW, GREEN], ['+1.6', TABLE_TOP + 3 * TABLE_ROW, GREEN]]]);
  const first = drawn(beatOf('gains').start + 0.4 + 1.17);
  assert.deepEqual(first.written.filter((entry) => entry.color === GREEN && /^[+-]/.test(entry.text)).map((entry) => entry.text), ['+3.1', '+3.1'], 'the gains come in one after another, on the curve and in the table');
  assert.deepEqual(end.written.filter((entry) => entry.y === TABLE_TOP - TABLE_ROW || entry.x === X_TABLE).map((entry) => [entry.text, entry.x, entry.y, entry.color]), [['as shipped: 82.9 to 83.5: +0.6', X_TABLE, TABLE_TOP + 5 * TABLE_ROW, RED], ['labels', X_TABLE, TABLE_TOP - TABLE_ROW, DIM], ['mean', X_MEAN, TABLE_TOP - TABLE_ROW, DIM], ['gained', X_GAINED, TABLE_TOP - TABLE_ROW, DIM],
    ['the bar: 1.0 points', X_TABLE, TABLE_TOP + 6 * TABLE_ROW, DIM], ['400', X_TABLE, TABLE_TOP, INK], ['800', X_TABLE, TABLE_TOP + TABLE_ROW, INK], ['1600', X_TABLE, TABLE_TOP + 2 * TABLE_ROW, INK], ['3200', X_TABLE, TABLE_TOP + 3 * TABLE_ROW, INK]]);
  const label = end.written.find((entry) => entry.text === '+1.6' && entry.align === 'center');
  const red = end.written.find((entry) => entry.text === '+0.6' && entry.align === 'center');
  assert.ok(label.y - red.y > 20 && Math.abs(label.x - red.x) < 12, 'the gain of the rule stands under the last step and the gain as shipped over it');
});

test('the steps come in order: the runs, their spread, what shipped, the means, the gains, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.sizes >= 0 && now.sizes <= 4 + 1e-9 && now.means <= 4 + 1e-9 && now.gains <= 3 + 1e-9, where);
    if (now.spread > 0) assert.ok(near(now.sizes, 4), where);
    if (now.once > 0) assert.equal(now.spread, 1, where);
    if (now.onceLabel > 0) assert.equal(now.once, 1, where);
    if (now.means > 0) assert.equal(now.onceLabel, 1, where);
    if (now.gains > 0) assert.ok(near(now.means, 4), where);
    if (now.shippedLine > 0) assert.ok(near(now.gains, 3), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A mean is never drawn for a size whose runs are not all there, and a gain never before both of its means.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const where = `at ${t.toFixed(1)}`;
    const bars = picture.lines.filter((entry) => entry.color === GREEN && entry.width === 2 && entry.from[1] < 400).length;
    const gained = picture.written.filter((entry) => entry.color === GREEN && entry.align === 'center').length;
    if (bars > 0) assert.equal(plotDots(picture).filter((entry) => entry.alpha === 1 && entry.color === DIM).length, 15, where);
    assert.ok(gained === 0 || bars === 4, where);
    assert.equal(picture.lines.filter((entry) => entry.color === GREEN && entry.width === 1.5 && entry.from[1] < 400).length, Math.max(0, bars - 1), where);
    assert.equal(picture.written.filter((entry) => entry.x === X_GAINED && entry.color === GREEN).length, gained, where);
    if (picture.written.some((entry) => entry.color === RED && entry.text.startsWith('as shipped: 82.9'))) assert.equal(picture.dots.filter((entry) => entry.color === RED).length, 2, where);
    assert.equal(picture.frames.filter((frame) => frame.y < 400).length > 0, results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('gains'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the gains are done, and the practice variation waits for its own step');
});

test('the final scene holds the curve, both readings of the last doubling, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.sizes, end.spread, end.once, end.onceLabel, end.means, end.gains, end.shippedLine, end.ruleLine, end.practiceLine], [4, 1, 1, 1, 4, 3, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.sizes, now.spread, now.once, now.onceLabel, now.means, now.gains, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'stroke', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['should more labels be bought? one run of each size, or the mean of every part', 'a dot is one student, trained on one part of the labels; a step to the right is a doubling of the labels',
    'as shipped: one run of 3200 after one run of 1600: +0.6 points, under the bar: stop', 'by the rule: the mean of each size: +1.6 points, at least the bar: buy the next 3200 labels',
    'practice: looking back with a bar of 2.0 points, 1600 labels were enough', 'the bar: 1.0 points', 'one run', 'the mean of the runs of one size', 'as shipped: one run after one run', 'practice: enough']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.frames.map((frame) => [frame.x, frame.y, frame.w, frame.h, frame.color]), last.dots.filter((entry) => entry.y > 400).map((entry) => [entry.color, entry.r]), last.lines.filter((entry) => entry.from[1] > 400).map((entry) => [entry.color, entry.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])], [[[xOf(2) - HALF_TICK - 6, 336, 2 * HALF_TICK + 12, 34, AMBER], [X_NOTE + 598, 441, 14, 12, AMBER]], [[DIM, DOT]], [[GREEN, 2], [RED, 1.5]],
    [['one run', DIM], ['the mean of the runs of one size', DIM], ['as shipped: one run after one run', DIM], ['practice: enough', DIM]]], 'an amber frame marks the size that was enough, and the key names a run, a mean, what shipped, and the practice variation');
  assert.deepEqual([plotDots(last).filter((entry) => entry.color === DIM).length, last.dots.filter((entry) => entry.color === RED).length, last.lines.filter((entry) => entry.color === GREEN && entry.from[1] < 400).length, last.lines.filter((entry) => entry.color === RED && entry.from[1] < 400).length, last.written.filter((entry) => entry.color === AMBER).length],
    [15, 2, 7, 1, 1]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.dots, out.lines, out.frames]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
