// The lesson animation must replay the real means and decisions: its trace is
// compared with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, meanAsShipped, clean, cleanBySet, meanOf, kept, rowY, starX, lineY,
  X_NAME, X_CELL, CELL_W, CELL_H, CELL_STEP, ROW_TOP, ROW, X0, PX, LOW, HIGH, X_SHIPPED, X_RULED, RING, DOT, W, H } from '../scenarios/treat-a-sentinel-as-missing-not-as-a-number/visuals/sentinelMissingModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/treat-a-sentinel-as-missing-not-as-a-number/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('ratings.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const ANSWERS = Object.keys(data.ratings);
const LISTS = Object.values(data.ratings);
const MISSING = data.missing;
const KEEP = data.keep;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
const two = (value) => value.toFixed(2);
const SHIPPED = [2.4, 4.6, 1.2, 1.4, -1, 2.8];
const RULED = [[4.666667, 3], [4.6, 5], [4.5, 2], [2, 4], [null, 0], [3.75, 4]];
// The sentinels of the lesson in reading order, as [row, place].
const GAPS = LISTS.flatMap((list, row) => list.map((value, place) => (value === MISSING ? [row, place] : null)).filter(Boolean));
// The mean of what is present another way: a running sum and a running count.
function meanAnother(list, sentinels) {
  let sum = 0;
  let count = 0;
  for (const value of list) {
    if (sentinels.includes(value)) continue;
    sum += value;
    count += 1;
  }
  return count === 0 ? [null, 0] : [sum / count, count];
}
// Seeded lists of exported values: ratings of 1 to 5 stars, with -1 and 0 among them.
function listsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const values = [-1, -1, -1, 0, 1, 2, 3, 4, 4, 5, 5];
  return Array.from({ length: count }, () => Array.from({ length: next(9) }, () => values[next(values.length)]));
}
// A context that writes down the text, the rectangles, the frames, the circles, and the outlined boxes (the rings of the motion) that are
// drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const rings = [];
  const dots = [];
  const strokes = [];
  let path = [];
  const state = { globalAlpha: 1, lineWidth: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      if (name === 'beginPath') path = [];
      if (name === 'arc') path.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'stroke') path.forEach((circle) => rings.push({ ...circle, color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth }));
      if (name === 'fill') path.forEach((circle) => dots.push({ ...circle, color: state.fillStyle, alpha: state.globalAlpha }));
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames, rings, dots, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The parts of the picture, by the row of the answer, by the place of a box in its row, and in stars on the line.
const rowOf = (y) => Math.round((y - ROW_TOP) / ROW);
const onRow = (y) => near((y - ROW_TOP) / ROW, rowOf(y)) && rowOf(y) >= 0 && rowOf(y) < ANSWERS.length;
const placeOf = (x) => tidy((x - X_CELL) / CELL_STEP);
const starsOf = (x) => tidy((x - X0) / PX + LOW);
const byRow = (one, other) => one[0] - other[0] || one[1] - other[1];
const namesOf = (picture) => picture.written.filter((entry) => entry.x === X_NAME && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]);
const boxesOf = (picture) => picture.frames.filter((frame) => frame.w === CELL_W && frame.h === CELL_H && onRow(frame.y + 14.5)).map((frame) => [rowOf(frame.y + 14.5), placeOf(frame.x - 0.5), frame.color]).sort(byRow);
const valuesOf = (picture) => picture.written.filter((entry) => entry.align === 'center' && onRow(entry.y) && entry.x < X0 - 20).map((entry) => [rowOf(entry.y), placeOf(entry.x - CELL_W / 2), entry.text, entry.color]).sort(byRow);
const strikesOf = (picture) => picture.rects.filter((rect) => rect.h === 1 && rect.w === CELL_W - 8 && onRow(rect.y + 4)).map((rect) => [rowOf(rect.y + 4), placeOf(rect.x - 4), rect.color]).sort(byRow);
const tracksOf = (picture) => picture.rects.filter((rect) => rect.h === 1 && rect.x === X0 && rect.w === (HIGH - LOW) * PX).map((rect) => rowOf(rect.y + 4));
const ringsOf = (picture) => picture.rings.filter((ring) => ring.r === RING && onRow(ring.y + 4)).map((ring) => [rowOf(ring.y + 4), starsOf(ring.x), ring.color, ring.width]).sort(byRow);
const dotsOf = (picture) => picture.dots.filter((dot) => dot.r === DOT && onRow(dot.y + 4)).map((dot) => [rowOf(dot.y + 4), starsOf(dot.x), dot.color]).sort(byRow);
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const keepLineOf = (picture) => picture.rects.filter((rect) => rect.w === 1 && rect.h > 100).map((rect) => [starsOf(rect.x), rect.color, rect.y, rect.y + rect.h]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([LISTS.map((list) => tidy(meanAsShipped(list))), LISTS.map((list) => { const [mean, count] = meanOf(list, (value) => clean(value, MISSING)); return [mean === null ? null : tidy(mean), count]; })], [SHIPPED, RULED]);
  assert.deepEqual([trace.rows.map((row) => row.keptShipped), trace.rows.map((row) => row.kept), trace.keptShipped, trace.kept, trace.unrated, trace.gaps, trace.cells, trace.practice],
    [[false, true, false, false, false, false], [true, true, true, false, false, false], 1, 3, 1, 12, 30, { answers: 4, kept: 3, keptShipped: 1 }]);
  for (const list of [...LISTS, ...listsOf(31, 400)]) {
    for (const sentinels of [[-1], [-1, 0]]) {
      const [mean, count] = meanOf(list, sentinels.length === 1 ? (value) => clean(value, -1) : (value) => cleanBySet(value, sentinels));
      const [other, otherCount] = meanAnother(list, sentinels);
      assert.deepEqual([count, mean === null], [otherCount, other === null], JSON.stringify(list));
      if (mean !== null) assert.ok(near(mean, other) && near(mean * count, list.filter((value) => !sentinels.includes(value)).reduce((sum, value) => sum + value, 0)) && count === list.length - list.filter((value) => sentinels.includes(value)).length);
    }
    if (list.length > 0) assert.ok(near(meanAsShipped(list) * list.length, list.reduce((sum, value) => sum + value, 0)));
  }
  assert.deepEqual([clean(-1, -1), clean(0, -1), clean(5, -1), clean(-2, -1), cleanBySet(0, [-1, 0]), cleanBySet(-1, [-1, 0]), cleanBySet(1, [-1, 0]), meanOf([], (value) => clean(value, -1)), meanOf([-1, -1], (value) => clean(value, -1)), meanOf([5, 0, 4], (value) => clean(value, -1))],
    [null, 0, 5, -2, null, null, 1, [null, 0], [null, 0], [3, 3]], 'only the sentinel becomes null, and a 0 that is not known counts as a rating');
  assert.deepEqual([kept(null, 4), kept(4, 4), kept(3.999, 4), kept(-1, 4), kept(4.6, 4)], [false, true, false, false, true], 'no mean, no decision to keep');
  assert.throws(() => meanAsShipped([]), RangeError, 'an empty list has no mean, as in Python');
  assert.deepEqual([ANSWERS, LISTS.map((list) => list.length), MISSING, KEEP, data.practice.sentinels, Object.keys(data.practice.ratings).length, GAPS.length],
    [['refund steps', 'reset a password', 'change the plan', 'export the data', 'delete an account', 'invoice by mail'], [5, 5, 5, 5, 5, 5], -1, 4, [-1, 0], 4, 12], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['ratings', 'shipped', 'line', 'clean', 'ruled', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 answers with 5 exported ratings each. Where a user gave no rating, the export wrote -1: 12 of 30 values', 'every -1 counts as a rating: refund steps comes out at 2.40 stars',
    'An answer is kept from a mean of 4.0. As shipped, answers kept: 1 of 6', 'a -1 is no rating. It becomes None, and it is taken out before the mean: 12 values, one by one',
    'refund steps moves from 2.40 to 4.67, from 3 ratings. Delete an account has no rating, and so no mean', 'Answers kept: 1 of 6 as shipped, and 3 of 6 by the rule. Answers with no rating at all: 1',
    'a second source writes 0 where a user gave no rating. With both sentinels known, answers kept: 3 of 4, and not 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['6 answers with 5 exported ratings each; -1 stands for no rating; an answer is kept from a mean of 4.0', 'refund steps       [5, -1, 4, -1, 5]     2.40  drop   4.67 from 3  keep', 'reset a password   [5, 4, 5, 4, 5]       4.60  keep   4.60 from 5  keep',
    'delete an account  [-1, -1, -1, -1, -1]  -1.00 drop   no rating    drop', 'invoice by mail    [4, 4, -1, 3, 4]      2.80  drop   3.75 from 4  drop', 'as shipped: 1 of 6 answers kept', 'by the rule: 3 of 6 answers kept; answers with no rating at all: 1']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4 answers; -1 and 0 stand for no rating; an answer is kept from a mean of 4.0', 'refund steps       [5, 0, 4, -1, 5]    4.67 from 3  keep', 'export the data    [2, 1, 0, 3, 2]     2.00 from 4  drop', '3 of 4 answers kept']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every answer is a row of five boxes, and a sentinel is red while it counts and struck out once the rule has taken it out', () => {
  const start = drawn(endOf('ratings'));
  assert.deepEqual(namesOf(start), ANSWERS.map((answer, row) => [row, answer, INK]));
  assert.deepEqual(boxesOf(start), LISTS.flatMap((list, row) => list.map((value, place) => [row, place, DIM])), 'thirty boxes, five for each answer');
  assert.deepEqual(valuesOf(start), LISTS.flatMap((list, row) => list.map((value, place) => [row, place, String(value), INK])), 'each box holds the exported value, the -1 among them, as the export wrote it');
  assert.deepEqual([strikesOf(start).length, ringsOf(start).length, dotsOf(start).length, tracksOf(start), keepLineOf(start).length], [0, 0, 0, [0, 1, 2, 3, 4, 5], 0], 'nothing is computed yet, and every answer has its line of stars');
  const half = drawn(beatOf('ratings').start + 0.4 + 1.5);
  assert.deepEqual([namesOf(half).map(([row]) => row), boxesOf(half).length], [[0, 1, 2], 15], 'the answers come in one at a time from the top');
  const counted = drawn(endOf('shipped'));
  assert.deepEqual(valuesOf(counted).filter(([, , , color]) => color === RED).map(([row, place]) => [row, place]), GAPS, 'as shipped every -1 counts, so all twelve are red');
  assert.deepEqual(valuesOf(counted).filter(([, , , color]) => color === INK).length, 18);
  const partly = drawn(beatOf('clean').start + 0.5 + 1.5);
  assert.ok(near(scene(beatOf('clean').start + 0.5 + 1.5).struck, 6));
  assert.deepEqual([strikesOf(partly).map(([row, place]) => [row, place]), valuesOf(partly).filter(([, , , color]) => color === DIM).map(([row, place]) => [row, place]), valuesOf(partly).filter(([, , , color]) => color === RED).map(([row, place]) => [row, place])],
    [GAPS.slice(0, 6), GAPS.slice(0, 6), GAPS.slice(6)], 'halfway, the first six sentinels in reading order are struck out, and the other six still count');
  const end = drawn(timeline.duration);
  assert.deepEqual([strikesOf(end), valuesOf(end).filter(([, , text]) => text === String(MISSING)).map(([row, place, , color]) => [row, place, color]), valuesOf(end).filter(([, , , color]) => color === INK).length],
    [GAPS.map(([row, place]) => [row, place, DIM]), GAPS.map(([row, place]) => [row, place, DIM]), 18], 'in the end all twelve are struck out, and the eighteen ratings stay');
  assert.deepEqual(GAPS, [[0, 1], [0, 3], [2, 1], [2, 2], [2, 4], [3, 2], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [5, 2]]);
  assert.ok(X_NAME + 17 * 6.3 * 1.1 + 12 < X_CELL && X_CELL + 4 * CELL_STEP + CELL_W + 24 < X0 - RING && CELL_STEP > CELL_W && ROW > CELL_H + 12 && rowY(0) === ROW_TOP && rowY(1) - rowY(0) === ROW && rowY(5) + 26 + 12 < 386 - 10,
    'the names, the boxes, and the line of stars do not touch, and the rows end above the results');
});

test('as shipped a red ring marks the mean of the list as exported, and one ring is to the right of the line at 4.0', () => {
  const marked = drawn(endOf('shipped'));
  assert.deepEqual(ringsOf(marked), SHIPPED.map((stars, row) => [row, stars, RED, 2]));
  assert.deepEqual(columnOf(marked, X_SHIPPED), SHIPPED.map((stars, row) => [row, two(stars), row === 1 ? DIM : RED]), 'the mean as shipped as a number: red where it is not the mean of the ratings that are present');
  assert.deepEqual([columnOf(marked, X_SHIPPED + 44).length, keepLineOf(marked).length, dotsOf(marked).length], [0, 0, 0], 'no decision and no line yet');
  const some = drawn(beatOf('shipped').start + 1.1 + 1.2);
  assert.deepEqual(ringsOf(some).map(([row]) => row), [0, 1, 2], 'the rings come in row by row');
  const decided = drawn(endOf('line'));
  assert.deepEqual(keepLineOf(decided), [[KEEP, INK, 96, rowY(5) + 10]], 'a vertical line at 4.0 through all six rows');
  assert.ok(decided.written.some((entry) => entry.text === 'kept from 4.0' && entry.x === starX(KEEP) && entry.y === 84 && entry.align === 'center' && entry.color === INK));
  assert.deepEqual(columnOf(decided, X_SHIPPED + 44), [[0, 'drop', RED], [1, 'keep', DIM], [2, 'drop', RED], [3, 'drop', RED], [4, 'drop', RED], [5, 'drop', RED]]);
  assert.deepEqual([ringsOf(decided).filter(([, stars]) => stars >= KEEP).map(([row]) => row), trace.keptShipped, ringsOf(decided)[4][1], Math.min(...SHIPPED)], [[1], 1, -1, LOW], 'one ring is to the right of the line, and one lies at -1, where no rating could be');
  assert.deepEqual(decided.written.filter((entry) => entry.align === 'center' && entry.y === rowY(5) + 26).map((entry) => [entry.text, entry.x]), [-1, 0, 1, 2, 3, 4, 5].map((stars) => [String(stars), starX(stars)]), 'the stars under the lines');
  assert.ok(starX(LOW) === X0 && starX(HIGH) === X0 + (HIGH - LOW) * PX && starX(HIGH) + RING + 20 < X_SHIPPED && X_SHIPPED + 5 * 6.3 * 1.1 < X_SHIPPED + 44 && X_SHIPPED + 44 + 4 * 6.3 * 1.1 + 12 < X_RULED && lineY(0) === rowY(0) - 4
    && starX(KEEP) + 13 * 6.3 * 1.1 / 2 + 12 < X_SHIPPED && X0 + 14 * 6.3 * 1.1 + 12 < starX(KEEP) - 13 * 6.3 * 1.1 / 2, 'the line of stars ends before the columns begin, and the heads over it do not touch');
});

test('by the rule a green dot moves from the ring to the mean of the ratings that are present, and three dots end to the right of the line', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(dotsOf(end), [[0, 4.666667, GREEN], [1, 4.6, GREEN], [2, 4.5, GREEN], [3, 2, GREEN], [5, 3.75, GREEN]], 'a dot at the mean of what is present, and none for the answer with no rating');
  assert.deepEqual(columnOf(end, X_RULED), [[0, '4.67 from 3', GREEN], [1, '4.60 from 5', GREEN], [2, '4.50 from 2', GREEN], [3, '2.00 from 4', GREEN], [4, 'no rating', GREEN], [5, '3.75 from 4', GREEN]]);
  assert.deepEqual(columnOf(end, X_RULED + 86), [[0, 'keep', GREEN], [1, 'keep', GREEN], [2, 'keep', GREEN], [3, 'drop', GREEN], [4, 'drop', GREEN], [5, 'drop', GREEN]]);
  assert.deepEqual([dotsOf(end).filter(([, stars]) => stars >= KEEP).map(([row]) => row), trace.kept, ANSWERS.length - dotsOf(end).length, trace.unrated, ringsOf(end).length], [[0, 1, 2], 3, 1, 1, 6], 'three dots are to the right of the line, and the rings stay where they were');
  assert.deepEqual(dotsOf(end).map(([row, stars]) => near(stars, ringsOf(end)[row][1])), [false, true, false, false, false], 'the dot of the one answer with no gap lies in its ring');
  const moving = beatOf('ruled').start + 0.4 + 1.2;
  assert.ok(near(scene(moving).slide, 0.5));
  dotsOf(drawn(moving)).forEach(([row, stars]) => assert.ok(Math.abs(stars - (SHIPPED[row] + (RULED[row][0] - SHIPPED[row]) / 2)) < 1e-5, `halfway, the dot of row ${row} is halfway between the two means`));
  assert.deepEqual([dotsOf(drawn(moving)).map(([row]) => row), columnOf(drawn(moving), X_RULED).length], [[0, 1, 2, 3, 5], 0], 'the numbers of the rule come when the dots have arrived');
  const early = dotsOf(drawn(beatOf('ruled').start + 0.4 + 0.024));
  early.forEach(([row, stars]) => assert.ok(Math.abs(stars - SHIPPED[row]) < 0.04, `the dot of row ${row} starts in its ring`));
  assert.deepEqual(dotsOf(drawn(endOf('clean'))), [], 'no dot before the sentinels are struck out');
  assert.ok(X_RULED + 11 * 6.3 * 1.1 + 6 < X_RULED + 86 && X_RULED + 86 + 4 * 6.3 * 1.1 + 12 < W && DOT < RING - 1, 'the mean and the decision of the rule fit side by side, and a dot fits inside a ring');
});

test('the steps come in order: the export, the means as shipped, the line, the sentinels struck out, the means of what is present, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.rows >= 0 && now.rows <= ANSWERS.length + 1e-9 && now.rings <= ANSWERS.length + 1e-9 && now.struck <= trace.gaps + 1e-9 && now.slide >= 0 && now.slide <= 1, where);
    if (now.counted > 0) assert.ok(near(now.rows, ANSWERS.length), where);
    if (now.rings > 0) assert.equal(now.counted, 1, where);
    if (now.line > 0) assert.ok(near(now.rings, ANSWERS.length), where);
    if (now.decided > 0) assert.equal(now.line, 1, where);
    if (now.struck > 0) assert.equal(now.decided, 1, where);
    if (now.slide > 0) assert.ok(near(now.struck, trace.gaps), where);
    if (now.ruled > 0) assert.equal(now.slide, 1, where);
    if (now.shippedLine > 0) assert.equal(now.ruled, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A sentinel is struck out before the dots move, and never the other way round.
  let before = 0;
  for (let t = beatOf('clean').start; t <= beatOf('ruled').start; t += 0.1) {
    const struck = strikesOf(drawn(t)).length;
    assert.ok(struck >= before && struck <= trace.gaps && dotsOf(drawn(t)).length === 0, `at ${t.toFixed(1)}`);
    before = struck;
  }
  assert.equal(before, trace.gaps);
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds the rings, the dots, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.counted, end.rings, end.line, end.decided, end.struck, end.slide, end.ruled, end.shippedLine, end.ruleLine, end.practiceLine], [6, 1, 6, 1, 1, 12, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.counted, now.rings, now.line, now.decided, now.struck, now.slide, now.ruled, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'beginPath', 'arc', 'stroke', 'fill']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['six answers and their ratings: -1 stands for no rating, and an answer is kept from a mean of 4.0', 'a box is what the export holds for one user; a ring and a dot on the line are the mean of an answer, in stars',
    'exported', 'mean, in stars', 'as shipped', 'by the rule', 'as shipped: 1 of 6 answers kept; every -1 counted as a rating, in 12 of 30 values', 'by the rule: 3 of 6 answers kept; answers with no rating at all, and so with no mean: 1',
    'practice: a second source writes 0 for no rating; with both sentinels known, 3 of 4 answers kept, and not 1', 'the mean as shipped: every -1 counts', 'the mean of the ratings that are present', 'struck out: no rating']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, 386], [GREEN, X_NAME, 404], [AMBER, X_NAME, 422]]);
  assert.deepEqual(written.filter((entry) => entry.y === 84).map((entry) => [entry.text, entry.x, entry.color]), [['exported', X_CELL, DIM], ['mean, in stars', X0, DIM], ['as shipped', X_SHIPPED, RED], ['by the rule', X_RULED, GREEN], ['kept from 4.0', starX(KEEP), INK]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rings.filter((ring) => ring.y === 447).map((ring) => [ring.color, ring.r, ring.x]), key.dots.filter((dot) => dot.y === 447).map((dot) => [dot.color, dot.r, dot.x]), key.rects.filter((rect) => rect.y === 447).map((rect) => [rect.color, rect.w, rect.h]),
    written.filter((entry) => entry.y === 451).map((entry) => entry.text)],
  [[[RED, RING, X_NAME + 8]], [[GREEN, DOT, X_NAME + 290 + 8]], [[DIM, 16, 1]], ['the mean as shipped: every -1 counts', 'the mean of the ratings that are present', '-1', 'struck out: no rating']], 'the key has the ring, the dot, and a -1 that is struck out');
  assert.deepEqual([ringsOf(key).length, dotsOf(key).length, strikesOf(key).length, boxesOf(key).length, namesOf(key).length], [6, 5, 12, 30, 6]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.frames, out.rings, out.dots]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box, frame, circle and ring is the same, numbers to a millionth. A
// progress within a billionth of its start or of its end is that start or that end; the step at t; how far a part of a
// step has come at t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at
// t: it closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one, other_) => (Array.isArray(one) ? Array.isArray(other_) && one.length === other_.length && one.every((each, index) => same(each, other_[index]))
  : (typeof one === 'number' && typeof other_ === 'number' ? Math.abs(one - other_) < 1e-6 : one === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.frames.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.rings.map((each) => [each.x, each.y, each.r, each.color, each.alpha, each.width]), picture.dots.map((each) => [each.x, each.y, each.r, each.color, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const into = (kind, seconds) => beatOf(kind).start + seconds;
const other = (given) => { const traced = buildTrace(given), line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The runs the motion is checked on: the lesson, and four others. Two answers. A 0 for no rating, kept from 3.5, where
// the first answer has no gap, so that the ring of the first mean that a sentinel pulls closes on the second row, one
// answer is kept as shipped, and one mean of what is present lands on 3.5. A 5 for no rating, which pulls the means up,
// so that the rule turns two answers kept as shipped into dropped ones, the answer with no rating among them, which comes
// first, before the first answer whose mean a sentinel pulls. And six
// answers with names of seventeen characters and five boxes each, the edge of the room, the first without a gap.
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene },
  { name: 'two answers', ...other({ ratings: { a: [5, -1, 3], b: [-1, -1] }, missing: -1, keep: 4, practice: { ratings: { a: [5, 0, -1] }, sentinels: [-1, 0] } }) },
  { name: 'a 0 for no rating, kept from 3.5', ...other({ ratings: { y: [4, 4, 4, 4], w: [3, 0, 4, 4], x: [0, 0, 0], z: [2, 0, 5] }, missing: 0, keep: 3.5, practice: { ratings: { w: [3, 0, 4, -1], z: [2, 0, 5] }, sentinels: [0, -1] } }) },
  { name: 'a 5 for no rating', ...other({ ratings: { q: [5, 5], p: [3, 5, 4], r: [4, 4, 4, 4, 4], s: [1, 5, 5, 5, 2] }, missing: 5, keep: 4, practice: { ratings: { p: [3, 5, 0, 4] }, sentinels: [5, 0] } }) },
  { name: 'six answers at the edge of the room', ...other({ ratings: { aaaaaaaaaaaaaaaa3: [1, 2, 3, 4, 5], aaaaaaaaaaaaaaaa1: [5, 5, -1, 5, 4], aaaaaaaaaaaaaaaa2: [-1, -1, -1, -1, -1], aaaaaaaaaaaaaaaa4: [-1, 5, -1, 5, -1], aaaaaaaaaaaaaaaa5: [4, 4, 5, -1, -1], aaaaaaaaaaaaaaaa6: [2, -1, 2, -1, 2] }, missing: -1, keep: 4.5, practice: { ratings: { aaaaaaaaaaaaaaaa1: [5, 0, -1, 5, 4] }, sentinels: [-1, 0] } }) }];

// The picture in motion at t, worked out here from the picture at rest at t and from the trace. Every text, every box
// and every line of stars that fades in rises DROP px into its place as it does, and every circle of a mean as shipped
// closes in from CLOSE_IN px out as it fades in; what stands at full strength stands in its place. The line from which
// an answer is kept grows down from its top as it fades in. The sentinel whose turn has come and has not ended has its
// strike drawn across its box from the left, eased, before the line of stars of its row. The dots slide from the mean as
// shipped to the mean of what is present with the ease of the slide, where at rest they slide at an even pace. Rings
// close 3 px around a text at 6.3 px a character, from 11 px over its foot to 3 px under it: red on the mean as shipped
// of the first answer whose mean a sentinel pulls, as its circle comes (over 2.4 seconds from 1.1 seconds into the step,
// one row after another); white on each decision to keep as shipped, 1.2 seconds into the step of the line; green on
// the mean of that answer by the rule and on each answer with no rating, 2.9 seconds into the step of the rule; and on
// each decision that the rule turns, red as shipped 0.5 seconds into the step of the results and green by the rule 1.4
// seconds in.
function inMotion(c, t) {
  const still = drawn(t, c.of), { traced, line } = c, { rows } = traced, size = rows.length;
  const rise = (alpha) => DROP * (1 - ease(alpha));
  const texts = still.written.map((each) => [each.text, each.x, each.y + rise(each.alpha), each.color, each.alpha, each.align]);
  const frames = still.frames.map((each) => [each.x, each.y + rise(each.alpha), each.w, each.h, each.color, each.alpha]);
  const circles = still.rings.map((each) => [each.x, each.y, each.r + CLOSE_IN * (1 - ease(each.alpha)), each.color, each.alpha, each.width]);
  const slide = comeAt(line, t, 'ruled', 0.4, 2.4);
  const dots = still.dots.map((each) => {
    if (each.y === 447) return [each.x, each.y, each.r, each.color, each.alpha];
    const row = rows[rowOf(each.y + 4)];
    return [starX(row.shipped + (row.mean - row.shipped) * ease(slide)), each.y, each.r, each.color, each.alpha];
  });
  const gaps = rows.flatMap((row, index) => row.ratings.map((value, place) => (value === traced.missing ? [index, place] : null)).filter(Boolean));
  const struck = gaps.length * comeAt(line, t, 'clean', 0.5, 3.0);
  const going = gaps.findIndex((gap, order) => struck > order && struck < order + 1 - 1e-9);
  const rects = [];
  for (const each of still.rects) {
    if (each.x === X0 && each.w === (HIGH - LOW) * PX && each.h === 1) {
      if (going >= 0 && gaps[going][0] === rowOf(each.y + 4)) rects.push([X_CELL + gaps[going][1] * CELL_STEP + 4, rowY(gaps[going][0]) - 4, (CELL_W - 8) * ease(struck - going), 1, DIM, 1]);
      rects.push([each.x, each.y + rise(each.alpha), each.w, each.h, each.color, each.alpha]);
    } else if (each.w === 1 && each.y === 96 && each.color === INK) rects.push([each.x, each.y, each.w, each.h * ease(each.alpha), each.color, each.alpha]);
    else rects.push([each.x, each.y, each.w, each.h, each.color, each.alpha]);
  }
  const around = (x, index, text) => [x - 3, rowY(index) - 11, 6.3 * text.length + 6, 14];
  const first = rows.findIndex((row) => row.mean !== null && row.mean !== row.shipped);
  const strokes = [...ringAt(line, t, 'shipped', 1.1 + (2.4 * first) / size, around(X_SHIPPED, first, two(rows[first].shipped)), RED)];
  rows.forEach((row, index) => {
    if (row.keptShipped) strokes.push(...ringAt(line, t, 'line', 1.2, around(X_SHIPPED + 44, index, 'keep'), INK));
    if (index === first) strokes.push(...ringAt(line, t, 'ruled', 2.9, around(X_RULED, index, `${two(row.mean)} from ${row.count}`), GREEN));
    if (row.mean === null) strokes.push(...ringAt(line, t, 'ruled', 2.9, around(X_RULED, index, 'no rating'), GREEN));
    if (row.kept !== row.keptShipped) {
      strokes.push(...ringAt(line, t, 'totals', 0.5, around(X_SHIPPED + 44, index, row.keptShipped ? 'keep' : 'drop'), RED));
      strokes.push(...ringAt(line, t, 'totals', 1.4, around(X_RULED + 86, index, row.kept ? 'keep' : 'drop'), GREEN));
    }
  });
  return [texts, rects, frames, circles, dots, strokes];
}

test('in motion each answer rises into its place as it fades in, one after another, and the line from which an answer is kept grows down from its top', () => {
  // 1.2 seconds in, the first answer is whole and the second has 0.6 of its way, eased to 1 - 0.4^3 / 2 = 0.968: its name, its boxes and its line of
  // stars at 0.6 strength, 8 * 0.256 = 2.048 px low; no other answer yet.
  const rising = moving(1.2);
  assert.ok(same([rising.written.filter((each) => each.x === X_NAME && each.y > 100 && each.y < 380).map((each) => [each.text, each.y, each.alpha]),
    rising.frames.filter((each) => each.y > 130 && each.y < 380).map((each) => [each.x, each.y, each.alpha]), rising.rects.filter((each) => each.x === X0 && each.h === 1).map((each) => [each.y, each.alpha])],
  [[['refund steps', 118, 1], ['reset a password', 160.048, 0.6]], [168.5, 198.5, 228.5, 258.5, 288.5].map((x) => [x, 145.548, 0.6]), [[114, 1], [156.048, 0.6]]]), 'the second answer rising in');
  assert.ok(same(rising.written.filter((each) => each.align === 'center' && each.y > 150 && each.y < 170).map((each) => [each.text, each.x, each.y, each.alpha]),
    [['5', 181, 160.048, 0.6], ['4', 211, 160.048, 0.6], ['5', 241, 160.048, 0.6], ['4', 271, 160.048, 0.6], ['5', 301, 160.048, 0.6]]), 'its values with it');
  // 0.52 seconds into the step of the line, a fifth of its fade: an eased 4 * 0.2^3 = 0.032 of its 232 px, where an even pace would have a fifth, and
  // kept from 4.0 at 0.2 strength, 8 * 0.968 px low; 0.88 seconds in, 0.968 of the line at 0.8 strength, its label 0.256 px low.
  const line = (picture) => [picture.rects.filter((each) => each.w === 1 && each.y === 96).map((each) => [each.x, each.h, each.color, each.alpha]), picture.written.filter((each) => each.text === 'kept from 4.0').map((each) => [each.x, each.y, each.alpha])];
  assert.ok(same([line(moving(into('line', 0.52))), line(moving(into('line', 0.88)))], [[[[552, 7.424, INK, 0.2]], [[552, 91.744, 0.2]]], [[[552, 224.576, INK, 0.8]], [[552, 84.256, 0.8]]]]), 'the line growing down');
});

test('in motion the circle of each mean as shipped closes in as it fades in, its number rises in, and rings close on the first mean that a sentinel pulls and on the answer kept as shipped', () => {
  const circles = (picture) => picture.rings.filter((each) => each.y < 400).map((each) => [each.x, each.y, each.r, each.color, each.alpha, each.width]);
  const shipped = (picture) => picture.written.filter((each) => each.x === X_SHIPPED && each.y > 100 && each.y < 380).map((each) => [each.text, each.y, each.color, each.alpha]);
  const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
  // 1.34 seconds into the step of the means as shipped, the circle of refund steps has 0.6 of its fade, closing in from an eased 6 * 0.256 px out
  // (7.536), and 2.40 is at 0.6 strength 2.048 px low; the red ring on 2.40 came at 1.1 seconds and is 0.8 closed, 6 * 0.032 = 0.192 px out.
  const one = moving(into('shipped', 1.34));
  assert.ok(same([circles(one), shipped(one), rings(one)], [[[488, 114, 7.536, RED, 0.6, 2]], [['2.40', 120.048, RED, 0.6]], [[620.808, 106.808, 31.584, 14.384, RED, 1, 1.5]]]), 'the first circle closing in');
  // 1.66 seconds in, the first circle is whole and the second has 0.4 of its fade, 6 * 0.744 px out (10.464), with 4.60 at 0.4 strength 5.952 px low, in
  // the color of a mean that no sentinel pulls; the red ring is whole and 0.525 gone.
  const two_ = moving(into('shipped', 1.66));
  assert.ok(same([circles(two_), shipped(two_), rings(two_)], [[[488, 114, 6, RED, 1, 2], [576, 154, 10.464, RED, 0.4, 2]], [['2.40', 118, RED, 1], ['4.60', 163.952, DIM, 0.4]], [[621, 107, 31.2, 14, RED, 0.475, 1.5]]]), 'the second circle closing in');
  // 1.44 seconds into the step of the line, each decision as shipped is at 0.4 strength, 5.952 px low, and a white ring 0.192 px out closes on the keep of
  // reset a password, the one answer kept as shipped.
  const decided = moving(into('line', 1.44));
  assert.ok(same([decided.written.filter((each) => each.x === X_SHIPPED + 44).map((each) => [each.text, each.y, each.color, each.alpha]), rings(decided)],
    [[['drop', 123.952, RED, 0.4], ['keep', 163.952, DIM, 0.4], ['drop', 203.952, RED, 0.4], ['drop', 243.952, RED, 0.4], ['drop', 283.952, RED, 0.4], ['drop', 323.952, RED, 0.4]], [[664.808, 146.808, 31.584, 14.384, INK, 1, 1.5]]]), 'the decisions and the white ring');
  assert.deepEqual([rings(moving(into('shipped', 1.09))), rings(moving(into('shipped', 1.86))), rings(moving(into('line', 1.19))), rings(drawn(into('shipped', 1.34)))], [[], [], [], []], 'no ring before it comes or once it is gone, and none at rest');
});

test('in motion each strike is drawn across its box as the turn of its sentinel comes, and the dots slide eased', () => {
  // 1.1 seconds into the step of the sentinels, 2.4 of the twelve have had their turn: the two of refund steps are struck out, and the first of change the
  // plan has 0.4 of its strike, an eased 18 * 0.256 = 4.608 px from the left of its box, while its -1 still counts, in red; at rest it has no strike yet.
  const strikes = (picture) => picture.rects.filter((each) => each.h === 1 && each.color === DIM && each.x < X0).map((each) => [each.x, each.y, each.w]);
  const partly = moving(into('clean', 1.1));
  assert.ok(same([strikes(partly), strikes(drawn(into('clean', 1.1))), partly.written.filter((each) => each.x === 211 && each.y === rowY(2)).map((each) => [each.text, each.color])],
    [[[202, 114, 18], [262, 114, 18], [202, 194, 4.608]], [[202, 114, 18], [262, 114, 18]], [['-1', RED]]]), 'the third strike drawn from the left');
  // 0.88 seconds into the rule, a fifth of the slide, eased to 4 * 0.2^3 = 0.032 of it (where an even pace would have a fifth): each dot 0.032 of the way
  // from its circle to the mean of what is present.
  const sliding = dotsOf(moving(into('ruled', 0.88)));
  assert.deepEqual(sliding.map(([row]) => row), [0, 1, 2, 3, 5]);
  sliding.forEach(([row, stars]) => assert.ok(Math.abs(stars - (SHIPPED[row] + (RULED[row][0] - SHIPPED[row]) * 0.032)) < 1e-6, `the dot of row ${row} an eased fifth of its way`));
});

test('in motion the means by the rule rise in with green rings on refund steps and on the answer with no rating, and the results rise in with rings on the decisions that the rule turns', () => {
  const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
  const bottom = (picture) => picture.written.filter((each) => each.y > 380 && each.y < 440).map((each) => [each.y, each.color, each.alpha]);
  // 3.02 seconds into the rule, the means by the rule are at 0.2 strength, 8 * 0.968 = 7.744 px low, and the green rings on 4.67 from 3 and on no rating
  // are 0.4 closed, 6 * 0.744 = 4.464 px out.
  const ruled = moving(into('ruled', 3.02));
  assert.ok(same([ruled.written.filter((each) => each.x === X_RULED && each.y > 100).map((each) => [each.text, each.y, each.alpha]), rings(ruled)],
    [[['4.67 from 3', 125.744, 0.2], ['4.60 from 5', 165.744, 0.2], ['4.50 from 2', 205.744, 0.2], ['2.00 from 4', 245.744, 0.2], ['no rating', 285.744, 0.2], ['3.75 from 4', 325.744, 0.2]],
      [[716.536, 102.536, 84.228, 22.928, GREEN, 1, 1.5], [716.536, 262.536, 71.628, 22.928, GREEN, 1, 1.5]]]), 'the means by the rule and their rings');
  assert.ok(same(ruled.written.filter((each) => each.x === X_RULED + 86).map((each) => [each.text, each.y, each.alpha]),
    [['keep', 125.744, 0.2], ['keep', 165.744, 0.2], ['keep', 205.744, 0.2], ['drop', 245.744, 0.2], ['drop', 285.744, 0.2], ['drop', 325.744, 0.2]]), 'the decisions by the rule rising in with them');
  // 0.6 seconds into the results, the result as shipped is at 0.2 strength 7.744 px low, and red rings a third closed, 6 * (1 - 4/27) = 46/9 px out, close
  // on the drop as shipped of refund steps and of change the plan, the two answers that the rule keeps.
  const shipped = moving(into('totals', 0.6));
  assert.ok(same([bottom(shipped), rings(shipped)], [[[393.744, RED, 0.2]], [665, 665].map((x, index) => [x - 46 / 9, [107, 187][index] - 46 / 9, 31.2 + 92 / 9, 14 + 92 / 9, RED, 1, 1.5])]), 'the result as shipped and its rings');
  // 1.58 seconds in, the result of the rule is at 0.36 strength, 8 * (1 - 4 * 0.36^3) = 6.507008 px low, the red rings are gone, and green rings 0.6
  // closed, 6 * 0.256 = 1.536 px out, close on the keep of those two answers by the rule.
  const ruledLine = moving(into('totals', 1.58));
  assert.ok(same([bottom(ruledLine), rings(ruledLine)], [[[386, RED, 1], [410.507008, GREEN, 0.36]], [[805.464, 105.464, 34.272, 17.072, GREEN, 1, 1.5], [805.464, 185.464, 34.272, 17.072, GREEN, 1, 1.5]]]), 'the result of the rule and its rings');
  // 0.7 seconds into the practice variation, its line is at 0.2 strength 7.744 px low.
  assert.ok(same(bottom(moving(into('practice', 0.7))), [[386, RED, 1], [404, GREEN, 1], [429.744, AMBER, 0.2]]), 'the line of the practice variation rising in');
});

test('the whole picture in motion is the picture at rest moved as the steps bring each part, for the lesson and four other runs, at every moment', () => {
  let moments = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let k = 0; k * every <= c.line.duration + 1e-9; k += 1) {
      const t = k * every, picture = pictureOf(moving(t, c.of));
      assert.ok(same(picture, inMotion(c, t)), `${c.name} at ${t.toFixed(2)}`);
      moments += 1;
      held += picture[5].length > 0 ? 1 : 0;
      moved += same(picture, pictureOf(drawn(t, c.of))) ? 0 : 1;
    }
    assert.ok(same(pictureOf(moving(999, c.of)), pictureOf(drawn(999, c.of))), `${c.name}: the last picture in motion is the picture at rest`);
  }
  // 30.6 seconds: 1,530 intervals of 0.02 s in the lesson, and 612 of 0.05 s in each other run, each with its moment at 0.
  assert.deepEqual([moments, held > 200, moved > 1500], [1531 + 4 * 613, true, true], `${moments} moments, ${held} with a ring and ${moved} in motion`);
  // What each other run is, worked out by hand: the means as shipped, the means of what is present with their counts, the decisions both ways, the
  // sentinels, and the row of the first mean that a sentinel pulls.
  assert.deepEqual(RUNS.slice(1).map((c) => [c.traced.rows.map((row) => row.shipped), c.traced.rows.map((row) => [row.mean, row.count]), c.traced.rows.map((row) => row.keptShipped), c.traced.rows.map((row) => row.kept), c.traced.gaps,
    c.traced.rows.findIndex((row) => row.mean !== null && row.mean !== row.shipped)]),
  [[[2.333333, -1], [[4, 2], [null, 0]], [false, false], [true, false], 3, 0],
    [[4, 2.75, 0, 2.333333], [[4, 4], [3.666667, 3], [null, 0], [3.5, 2]], [true, false, false, false], [true, true, false, true], 5, 1],
    [[5, 4, 4, 3.6], [[null, 0], [3.5, 2], [4, 5], [1.5, 2]], [true, true, true, false], [false, false, true, false], 6, 1],
    [[3, 3.6, -1, 1.4, 2.2, 0.8], [[3, 5], [4.75, 4], [null, 0], [5, 2], [4.333333, 3], [2, 3]], [false, false, false, false, false, false], [false, true, false, true, false, false], 13, 1]]);
});

test('every step starts and ends on the picture at rest, with no ring, and the picture at rest never holds a ring', () => {
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}: ${beat.kind} at ${t}`);
      }
    }
    for (let k = 0; k * 0.05 <= c.line.duration + 1e-9; k += 1) assert.equal(drawn(k * 0.05, c.of).strokes.length, 0, `${c.name}: no ring at rest at ${k * 0.05}`);
  }
  const calls = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(calls.ctx, scene(t));
  assert.deepEqual([...calls.calls].sort(), ['arc', 'beginPath', 'fill', 'fillRect', 'fillText', 'rect', 'stroke', 'strokeRect'], 'in motion the rings are outlined boxes, and nothing else is drawn another way');
});

test('at rest nothing rises, closes in, grows or eases: each part fades in where it stands, as a reader who asks for less motion sees it', () => {
  // 1.2 seconds in, the second answer at 0.6 strength in its place; 1.34 seconds into the means as shipped, the first circle at its size at 0.6
  // strength, with 2.40 in its place; 0.52 seconds into the step of the line, the line at its whole 232 px at 0.2 strength, with its label in its place;
  // and 0.88 seconds into the rule, each dot a fifth of the way, at an even pace.
  const still = [drawn(1.2), drawn(into('shipped', 1.34)), drawn(into('line', 0.52)), drawn(into('ruled', 0.88))];
  assert.ok(same([still[0].written.filter((each) => each.x === X_NAME && each.y > 100 && each.y < 380).map((each) => [each.text, each.y, each.alpha]), still[0].rects.filter((each) => each.x === X0 && each.h === 1).map((each) => [each.y, each.alpha]),
    still[1].rings.filter((each) => each.y < 400).map((each) => [each.r, each.alpha]), still[1].written.filter((each) => each.text === '2.40').map((each) => [each.y, each.alpha]),
    still[2].rects.filter((each) => each.w === 1 && each.y === 96).map((each) => [each.h, each.alpha]), still[2].written.filter((each) => each.text === 'kept from 4.0').map((each) => [each.y, each.alpha])],
  [[['refund steps', 118, 1], ['reset a password', 158, 0.6]], [[114, 1], [154, 0.6]], [[6, 0.6]], [[118, 0.6]], [[232, 0.2]], [[84, 0.2]]]), 'each part in its place at rest');
  dotsOf(still[3]).forEach(([row, stars]) => assert.ok(Math.abs(stars - (SHIPPED[row] + (RULED[row][0] - SHIPPED[row]) * 0.2)) < 1e-6, `at rest the dot of row ${row} a fifth of its way`));
});
