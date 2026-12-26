// The lesson animation must replay the real means and decisions: its trace is
// compared with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, meanAsShipped, clean, cleanBySet, meanOf, kept, rowY, starX, lineY,
  X_NAME, X_CELL, CELL_W, CELL_H, CELL_STEP, ROW_TOP, ROW, X0, PX, LOW, HIGH, X_SHIPPED, X_RULED, RING, DOT, W, H } from '../scenarios/treat-a-sentinel-as-missing-not-as-a-number/visuals/sentinelMissingModel.js';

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
// A context that writes down the text, the rectangles, the frames, and the circles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const rings = [];
  const dots = [];
  let path = [];
  const state = { globalAlpha: 1, lineWidth: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') path = [];
      if (name === 'arc') path.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'stroke') path.forEach((circle) => rings.push({ ...circle, color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth }));
      if (name === 'fill') path.forEach((circle) => dots.push({ ...circle, color: state.fillStyle, alpha: state.globalAlpha }));
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames, rings, dots };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
