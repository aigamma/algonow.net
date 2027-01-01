// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, comb, chance, chances, inOrder, flagged, eachAlone, allTogether, inTurn, joined, flagsSaid, percent, four as told4, five as told5, byChance, rowY, reach, X_NOTE, ROWS, SCALE, ROOM, PERCENT, W, H, STEP_MS } from '../scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/visuals/stricterBarModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('slices.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('checking.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts, filled boxes and outlined boxes (the rings), and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the eight slices from the smallest chance on, with their counts, their chances as two whole numbers each, the chances as they are shown, whether each is flagged by itself and with the rule, and how far the bar of each reaches.
const NAMES = ['billing', 'login', 'account', 'shipping', 'other', 'invoices', 'returns', 'refunds'];
const COUNTS = [[15, 2], [12, 2], [9, 2], [9, 3], [6, 5], [7, 7], [5, 6], [4, 8]];
const CHANCES = [154 / 131072, 106 / 16384, 67 / 2048, 299 / 4096, 1024 / 2048, 9908 / 16384, 1486 / 2048, 3797 / 4096];
const SHOWN = ['0.0012', '0.0065', '0.0327', '0.0730', '0.5000', '0.6047', '0.7256', '0.9270'];
const ALONE = [true, true, true, false, false, false, false, false];
const TOGETHER = [true, false, false, false, false, false, false, false];
// Places in the picture, worked out apart from the model. A slice has a line: the first at 96 and the others 24 apart, under headings at 74. Its name stands at 28, its counts at 110, its chance at 222, and whether it is flagged by itself at 280 and with the rule at 345.
// Its bar starts at 430 and is 135 long for each time the chance is ten times smaller than 1: 135 times the logarithm of 1 over the chance, kept to a hundredth, which gives 395.55 for billing and 4.44 for refunds. The red line stands where a chance of 0.05 reaches, at
// 430 + 175.64, and the green line where 0.05 / 8 reaches, at 430 + 297.56; both go from 84 to 6 under the last line, 270, and their bars are written 14 under that. The practice variation has a tick of 2 by 14 on the lines of the first three slices, where 0.05 / 8,
// 0.05 / 7 and 0.05 / 6 reach: 297.56, 289.73 and 280.69.
const REACH = [395.55, 295.53, 200.51, 153.45, 40.64, 29.49, 18.81, 4.44];
const ROW = (place) => 96 + 24 * place;
const RED_X = 605.64, GREEN_X = 727.56;
const TICKS = [727.56, 719.73, 710.69];
const TITLE = 'flagged at 5% each: 3 of 8 slices; at 5% for all of them together: 1 of 8';
const SECOND = 'each bar shows how unlikely so many losses are if nothing changed; a bar that reaches a line is flagged';
const PRACTICE = 'practice: flagged in turn: billing and login';
const PRACTICE_END = 'practice: account ends it, with 0.0327 over 0.05 / 6 = 0.00833';
const OLD_LINE = 'flagged at 0.05 each: 3 of 8 slices';
const NEW_LINE = 'flagged at 0.05 / 8 = 0.00625 each: 1 of 8 slices';
const PRACTICE_LINE = 'practice: in turn, each slice is held to 0.05 over the number of slices still open';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, four(entry.x), entry.color]);
// The texts of the headings and of the slices with the bars under the two lines, and every box above the key, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, four(entry.x), entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [four(rect.x), rect.y, four(rect.w), rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn.
const wantedTable = (now) => [['slice', 28, 74, DIM, 1], ['lost, won', 110, 74, DIM, 1],
  ...((now.grown ?? 0) > 0 ? [['chance', 222, 74, DIM, 1], ['1', 434, 74, DIM, 1], ['0.1', 569, 74, DIM, 1], ['0.01', 704, 74, DIM, 1], ['0.001', 839, 74, DIM, 1]] : []),
  ...((now.redMarks ?? 0) > 0 ? [['5% each', 280, 74, DIM, 1]] : []), ...((now.greenMarks ?? 0) > 0 ? [['5% in all', 345, 74, DIM, 1]] : []),
  ...NAMES.slice(0, now.rows ?? 0).flatMap((name, place) => [[name, 28, ROW(place), INK, 1], [`${COUNTS[place][0]} lost, ${COUNTS[place][1]} won`, 110, ROW(place), DIM, 1], ...((now.grown ?? 0) > 0 ? [[SHOWN[place], 222, ROW(place), INK, 1]] : []),
    ...(place < (now.redMarks ?? 0) ? [[ALONE[place] ? 'flagged' : '-', 280, ROW(place), ALONE[place] ? RED : DIM, 1]] : []), ...(place < (now.greenMarks ?? 0) ? [[TOGETHER[place] ? 'flagged' : '-', 345, ROW(place), TOGETHER[place] ? GREEN : DIM, 1]] : [])]),
  ...((now.redLine ?? 0) > 0 ? [['0.05', 609.64, 284, RED, four(now.redLine)]] : []), ...((now.greenLine ?? 0) > 0 ? [['0.05 / 8', 731.56, 284, GREEN, four(now.greenLine)]] : [])];
// What the boxes must be: the four marks of the scale, a bar for each slice as far as it has grown, in the color of what flags the slice, the two lines, and the ticks of the practice variation.
const wantedBoxes = (now) => [...((now.grown ?? 0) > 0 ? [[430, 78, 1, 4, DIM, 1], [565, 78, 1, 4, DIM, 1], [700, 78, 1, 4, DIM, 1], [835, 78, 1, 4, DIM, 1]] : []),
  ...((now.grown ?? 0) > 0 ? NAMES.slice(0, now.rows ?? 0).map((name, place) => [430, ROW(place) - 8, four(REACH[place] * now.grown), 8, TOGETHER[place] && place < (now.greenMarks ?? 0) ? GREEN : (ALONE[place] && place < (now.redMarks ?? 0) ? RED : TRACK), 1]) : []),
  ...((now.redLine ?? 0) > 0 ? [[RED_X, 84, 1, 186, RED, four(now.redLine)]] : []), ...((now.greenLine ?? 0) > 0 ? [[GREEN_X, 84, 1, 186, GREEN, four(now.greenLine)]] : []),
  ...TICKS.slice(0, now.ticks ?? 0).map((x, place) => [x, ROW(place) - 11, 2, 14, AMBER, 1])];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (given) => { const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// The second calculation of a chance: every way the changed questions could have fallen is gone through, and those with at least so many losses are counted.
const counted = (lost, won) => {
  let ways = 0;
  for (let way = 0; way < 2 ** (lost + won); way += 1) {
    let losses = 0;
    for (let bit = 0; bit < lost + won; bit += 1) losses += (way >> bit) & 1;
    ways += losses >= lost ? 1 : 0;
  }
  return ways / 2 ** (lost + won);
};

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data, trace.slices.map((slice) => [slice.name, slice.lost, slice.won, slice.chance, slice.alone, slice.together]), trace.alpha, trace.bars, trace.flagged, trace.practice],
    [{ alpha: 0.05, slices: [['billing', 15, 2], ['returns', 5, 6], ['login', 12, 2], ['shipping', 9, 3], ['invoices', 7, 7], ['account', 9, 2], ['refunds', 4, 8], ['other', 6, 5]] },
      NAMES.map((name, place) => [name, COUNTS[place][0], COUNTS[place][1], CHANCES[place], ALONE[place], TOGETHER[place]]), 0.05, { alone: 0.05, together: 0.00625 }, { alone: ['billing', 'login', 'account'], together: ['billing'] },
      { shipped: ['billing'], turn: ['billing', 'login'], bars: [0.05 / 8, 0.05 / 7, 0.05 / 6], ends: 'account' }]);
  // The lesson once more, by hand: the chance of each slice by a count of every way its questions could have fallen, which of them are at most 0.05 and which at most 0.05 / 8, and how far each bar reaches.
  assert.deepEqual([COUNTS.map(([lost, won]) => counted(lost, won)), CHANCES.map((value) => value <= 0.05), CHANCES.map((value) => value <= 0.05 / 8), CHANCES.map((value) => told4(value)), CHANCES.map((value) => Math.round(135 * Math.log10(1 / value) * 100) / 100),
    [0.05, 0.05 / 8, 0.05 / 7, 0.05 / 6].map((value) => Math.round(135 * Math.log10(1 / value) * 100) / 100), CHANCES[1] <= 0.05 / 7, CHANCES[2] <= 0.05 / 6],
    [CHANCES, ALONE, TOGETHER, SHOWN, REACH, [175.64, 297.56, 289.73, 280.69], true, false], 'billing has at least fifteen losses among seventeen changed questions in 154 of 131,072 ways; login is over 0.05 / 8 and under 0.05 / 7, and account is over 0.05 / 6');

  // The port of the functions, against what Python gives: chance for 177 pairs of counts, with the way Python prints each; the slices that are flagged by themselves, all together, and in turn by both versions of the practice variation, for 85 lists of chances at
  // several values of alpha; and the counts that are refused.
  for (const [lost, won, value] of python.chances) assert.equal(chance(lost, won), value, `${lost} ${won}`);
  for (const [lost, won, shown] of python.shown) assert.equal(told4(chance(lost, won)), shown, `${lost} ${won}`);
  for (const [pairs, alpha, alone, together, shipped, turn] of python.cases) {
    const before = JSON.stringify(pairs);
    assert.deepEqual([eachAlone(pairs, alpha), allTogether(pairs, alpha), inTurn(pairs, alpha, false), inTurn(pairs, alpha), inTurn(pairs, alpha, true)], [alone, together, shipped, turn, turn], JSON.stringify([pairs, alpha]));
    assert.equal(JSON.stringify(pairs), before, 'the list that is handed in is as it was');
  }
  const kept = [['d', 0.5], ['a', 0.03], ['c', 0.03], ['b', 0.001]];
  assert.deepEqual([inOrder(kept).map((pair) => pair[0]).join(''), kept.map((pair) => pair[0]).join(''), inOrder(kept) !== kept, JSON.stringify(data) === JSON.stringify(JSON.parse(fs.readFileSync(from('slices.json'), 'utf8')))], ['bacd', 'dacb', true, true],
    'the order is that of a new list, and the list that is handed in, like the input of the picture, stays as it was');
  for (const [given, told] of python.refused) assert.throws(() => chance(...given), named(told.error, 'a count of questions cannot be negative'), JSON.stringify(given));
  assert.deepEqual([python.chances.length, python.shown.length, python.shown.filter((row) => row[2] !== chance(row[0], row[1]).toFixed(4)).map((row) => row.slice(0, 2)),
    python.shown.filter((row) => Number.isInteger(chance(row[0], row[1]) * 32) && (chance(row[0], row[1]) * 32) % 4 === 1).map((row) => row.slice(0, 2)), python.cases.length, python.cases.filter((row) => JSON.stringify(row[3]) !== JSON.stringify(row[5])).length,
    python.cases.filter((row) => JSON.stringify(row[2]) !== JSON.stringify(row[3])).length, python.refused.length],
    [177, 177, [[3, 3], [5, 0]], [[3, 3], [5, 0]], 85, 13, 35, 3],
    'two of the 177 chances, 21 / 32 and 1 / 32, lie just between two numbers of four places with the even one below: Python gives the even one, and so does the picture, where a plain rounding would go up; they are the chances that are 1, 5, 9 and so on of 32');

  // The same functions, against what they must give, worked out by hand.
  assert.deepEqual([[[4, 2], [5, 0], [5, 5], [3, 5], [17, 15], [17, 16], [14, 12], [40, 20], [0, 0], [1, 0], [6, 3]].map(([all, some]) => comb(all, some)), [[3, 0], [1, 1], [0, 3], [0, 0], [2, 1], [5, 0], [40, 0], [0, 40]].map(([lost, won]) => chance(lost, won)),
    chances([['b', 3, 0], ['a', 1, 1]]), chances([]), inOrder([['d', 0.5], ['a', 0.03], ['c', 0.03], ['b', 0.001]]), flagged([['d', 0.5], ['a', 0.03], ['c', 0.03], ['b', 0.001]], 0.03), flagged([['only', 0.05]], 0.05), flagged([['only', 0.0500001]], 0.05),
    eachAlone([['a', 0.04], ['b', 0.06]], 0.05), allTogether([['a', 0.025], ['b', 0.0250001]], 0.05), allTogether([], 0.05), inTurn([], 0.05), inTurn([], 0.05, false), inTurn([['late', 0.03], ['early', 0.001]], 0.05), inTurn([['late', 0.03], ['early', 0.001]], 0.05, false),
    inTurn([['a', 0.001], ['b', 0.03], ['c', 0.035], ['d', 0.04]], 0.05), inTurn([['a', 0.001], ['b', 0.02], ['c', 0.04]], 0.05), inTurn([['first', 0.03], ['second', 0.03]], 0.05)],
    [[6, 1, 1, 0, 136, 17, 91, 137846528820, 1, 1, 20], [1 / 8, 3 / 4, 1, 1, 4 / 8, 1 / 32, 1 / 2 ** 40, 1], [['b', 0.125], ['a', 0.75]], [], [['b', 0.001], ['a', 0.03], ['c', 0.03], ['d', 0.5]], ['b', 'a', 'c'], ['only'], [],
      ['a'], ['a'], [], [], [], ['early', 'late'], ['early'], ['a'], ['a', 'b', 'c'], []],
    'comb gives 0 for more things than there are; a chance that is the bar is flagged; two equal chances stay in the order they came in; in turn the second of two slices is held to the whole of alpha');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), flagsSaid([]), flagsSaid(['a']), flagsSaid(['a', 'b']), [0.01, 0.05, 0.1].map(percent), [1 / 32, 21 / 32, 11 / 32, 31 / 32, 3 / 32, 0.5, 1, 2 ** -40, 1 / 8192, 4095 / 4096].map(told4),
    [0.05 / 8, 0.05 / 7, 0.05 / 6, 0.05, 0.1 / 2, 0.01 / 3, 0.1, 0.0125].map(told5), [[0.05, 8], [0.1, 2], [0.01, 8], [0.05, 3], [0.05, 1]].map(([alpha, count]) => byChance(alpha, count)), [0, 1, 7].map(rowY),
    [1, 0.1, 0.01, 0.001, 0.05, 0.00625, 0.5, 1 / 4096, 2 ** -40].map(reach), X_NOTE, ROWS, SCALE, ROOM, PERCENT],
    ['', 'a', 'a and b', 'a, b and c', 'no slice', 'a', 'a and b', ['1%', '5%', '10%'], ['0.0312', '0.6562', '0.3438', '0.9688', '0.0938', '0.5000', '1.0000', '0.0000', '0.0001', '0.9998'],
      ['0.00625', '0.00714', '0.00833', '0.05', '0.05', '0.00333', '0.1', '0.0125'], [34, 19, 8, 14, 5], [96, 120, 264], [0, 135, 270, 405, 175.64, 297.56, 40.64, 432, 432], 28,
      { head: 74, top: 96, pitch: 24, counts: 110, chance: 222, each: 280, all: 345 }, { left: 430, decade: 135, most: 432, high: 8, up: 8, marks: [1, 0.1, 0.01, 0.001], lineTop: 84, lineUnder: 6, label: 14, tickUp: 11, tickHigh: 14 },
      { slices: [2, 8], name: 9, changed: 40 }, [[0.01, '1%'], [0.05, '5%'], [0.1, '10%']]],
    'a chance just between two numbers of four places is told as the even one, as Python does; a bar reaches 135 for each time its chance is ten times smaller, and 432 at most');

  // Inputs that the picture refuses, each with the name of its error.
  const sliced = (changes) => ({ slices: data.slices.map((slice, place) => (place in changes ? changes[place] : slice)) });
  const ALPHA_ = 'an alpha of 0.01, 0.05 or 0.1';
  const SLICES_ = '2 to 8 slices, each with a name of 9 small letters at most, once, and two counts from 0 on with 40 changed questions at most';
  for (const [given, name, message] of [[{ alpha: 0.2 }, 'ValueError', ALPHA_], [{ alpha: 0 }, 'ValueError', ALPHA_], [{ alpha: '0.05' }, 'ValueError', ALPHA_], [{ alpha: 0.050000001 }, 'ValueError', ALPHA_], [{ slices: data.slices.slice(0, 1) }, 'ValueError', SLICES_],
    [{ slices: [] }, 'ValueError', SLICES_], [{ slices: [...data.slices, ['extra', 1, 1]] }, 'ValueError', SLICES_], [sliced({ 1: ['abcdefghij', 5, 6] }), 'ValueError', SLICES_], [sliced({ 1: ['Returns', 5, 6] }), 'ValueError', SLICES_],
    [sliced({ 1: ['two words', 5, 6] }), 'ValueError', SLICES_], [sliced({ 1: ['', 5, 6] }), 'ValueError', SLICES_], [sliced({ 1: [null, 5, 6] }), 'ValueError', SLICES_], [sliced({ 1: [7, 5, 6] }), 'ValueError', SLICES_], [sliced({ 1: ['billing', 5, 6] }), 'ValueError', SLICES_],
    [sliced({ 1: ['returns', -1, 6] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 5, -1] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 5.5, 6] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 5, 6.5] }), 'ValueError', SLICES_],
    [sliced({ 1: ['returns', '5', 6] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 5, '6'] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 21, 20] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 41, 0] }), 'ValueError', SLICES_],
    [sliced({ 1: ['returns', 0, 41] }), 'ValueError', SLICES_], [sliced({ 1: ['returns', 5] }), 'ValueError', SLICES_], [{ alpha: 0.2, slices: [] }, 'ValueError', ALPHA_]]) {
    assert.throws(() => buildTrace({ ...data, ...given }), named(name, message), JSON.stringify(given).slice(0, 160));
  }

  // Other inputs, on which the flags fall another way, and what stands at the edge of the room.
  const two = other({ alpha: 0.1, slices: [['b', 3, 3], ['a', 5, 0]] });
  const none = other({ alpha: 0.01, slices: [['x', 3, 3], ['y', 2, 4], ['z', 4, 2]] });
  const all = other({ alpha: 0.1, slices: [['p', 10, 0], ['q', 9, 0], ['r', 8, 0]] });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced, lines(two), two.line.beats.map((beat) => beat.caption), table(end(two)), boxes(end(two)), textsAt(end(two), 451).map((entry) => entry[0]), [0.5, 1.6, 1.7].map((seconds) => two.of(seconds).rows),
    [1.1, 1.2, 2.3, 2.4].map((seconds) => two.of(two.line.beats[2].start + seconds).redMarks), [1.1, 1.2, 2.3, 2.4].map((seconds) => two.of(two.line.beats[4].start + seconds).greenMarks), [0.4, 0.5, 1.2, 1.3].map((seconds) => two.of(two.line.beats[6].start + seconds).ticks),
    [two.of(999).rows, two.of(999).redMarks, two.of(999).greenMarks, two.of(999).ticks]],
    [{ alpha: 0.1, slices: [{ name: 'a', lost: 5, won: 0, chance: 1 / 32, alone: true, together: true }, { name: 'b', lost: 3, won: 3, chance: 21 / 32, alone: false, together: false }], bars: { alone: 0.1, together: 0.05 }, flagged: { alone: ['a'], together: ['a'] },
      practice: { shipped: ['a'], turn: ['a'], bars: [0.05, 0.1], ends: 'b' } },
      ['flagged at 10% each: 1 of 2 slices; at 10% for all of them together: 1 of 2', 'practice: flagged in turn: a', 'practice: b ends it, with 0.6562 over 0.1 / 1 = 0.1', 'flagged at 0.1 each: 1 of 2 slices', 'flagged at 0.1 / 2 = 0.05 each: 1 of 2 slices',
        'practice: in turn, each slice is held to 0.1 over the number of slices still open'],
      ['2 slices of a test set. For each, the questions on which the old model and the new one differ: a has 5 that the new model lost and 0 that it won.',
        'If nothing had changed, a loss and a win would be equally likely. The chance of so many losses is then 0.0312 for a and 0.6562 for b. A longer bar is a smaller chance.',
        'As shipped every slice is held to 0.1 by itself: a bar that reaches the red line is flagged. That flags a.',
        'But 2 checks at 10% each are 2 chances to be wrong. If each is wrong 10% of the time and the slices have nothing to do with each other, at least one is wrong in 19 of 100 releases that change nothing.',
        'The rule: the 10% is for all 2 checks together, so each slice is held to 0.1 / 2 = 0.05, the green line. That flags a.',
        'At 0.1 each: 1 of 2 slices flagged. At 0.05 each: 1 of 2. Together the 2 bars of 0.05 add up to 0.1, so at most 10% of the releases that change nothing get a flag.',
        'Practice variation: the slices are taken in turn, each held to 0.1 over the number still open: 0.1 / 2, then 0.1 / 1, and so on. That flags a, and b ends it.'],
      [['slice', 28, 74, DIM, 1], ['lost, won', 110, 74, DIM, 1], ['chance', 222, 74, DIM, 1], ['1', 434, 74, DIM, 1], ['0.1', 569, 74, DIM, 1], ['0.01', 704, 74, DIM, 1], ['0.001', 839, 74, DIM, 1], ['10% each', 280, 74, DIM, 1], ['10% in all', 345, 74, DIM, 1],
        ['a', 28, 96, INK, 1], ['5 lost, 0 won', 110, 96, DIM, 1], ['0.0312', 222, 96, INK, 1], ['flagged', 280, 96, RED, 1], ['flagged', 345, 96, GREEN, 1], ['b', 28, 120, INK, 1], ['3 lost, 3 won', 110, 120, DIM, 1], ['0.6562', 222, 120, INK, 1], ['-', 280, 120, DIM, 1],
        ['-', 345, 120, DIM, 1], ['0.1', 569, 140, RED, 1], ['0.1 / 2', 609.64, 140, GREEN, 1]],
      [[430, 78, 1, 4, DIM, 1], [565, 78, 1, 4, DIM, 1], [700, 78, 1, 4, DIM, 1], [835, 78, 1, 4, DIM, 1], [430, 88, 203.2, 8, GREEN, 1], [430, 112, 24.7, 8, TRACK, 1], [565, 84, 1, 42, RED, 1], [605.64, 84, 1, 42, GREEN, 1], [605.64, 85, 2, 14, AMBER, 1],
        [565, 109, 2, 14, AMBER, 1]],
      ['as shipped: 10% for each slice', 'the rule: 10% for all slices together', 'practice'], [1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [2, 2, 2, 2]],
    'with two slices and an alpha of 0.1 the slices come in the order of their chances and not of the input; the two lines end 6 under the second slice, and the second tick of the practice variation stands where the whole of alpha reaches');
  assert.deepEqual([none.traced.slices.map((slice) => [slice.name, slice.chance, slice.alone, slice.together]), none.traced.flagged, none.traced.practice, lines(none), none.line.beats[2].caption, none.line.beats[4].caption, none.line.beats[6].caption,
    boxes(end(none)).slice(4), table(end(none)).filter((entry) => entry[1] === 280 || entry[1] === 345).map((entry) => [entry[0], entry[3]]), table(end(none)).slice(-2)],
    [[['z', 11 / 32, false, false], ['x', 21 / 32, false, false], ['y', 57 / 64, false, false]], { alone: [], together: [] }, { shipped: [], turn: [], bars: [0.01 / 3], ends: 'z' },
      ['flagged at 1% each: 0 of 3 slices; at 1% for all of them together: 0 of 3', 'practice: flagged in turn: no slice', 'practice: z ends it, with 0.3438 over 0.01 / 3 = 0.00333', 'flagged at 0.01 each: 0 of 3 slices',
        'flagged at 0.01 / 3 = 0.00333 each: 0 of 3 slices', 'practice: in turn, each slice is held to 0.01 over the number of slices still open'],
      'As shipped every slice is held to 0.01 by itself: a bar that reaches the red line is flagged. That flags no slice.', 'The rule: the 1% is for all 3 checks together, so each slice is held to 0.01 / 3 = 0.00333, the green line. That flags no slice.',
      'Practice variation: the slices are taken in turn, each held to 0.01 over the number still open: 0.01 / 3, then 0.01 / 2, and so on. That flags no slice, and z ends it.',
      [[430, 88, 62.61, 8, TRACK, 1], [430, 112, 24.7, 8, TRACK, 1], [430, 136, 6.79, 8, TRACK, 1], [700, 84, 1, 66, RED, 1], [764.41, 84, 1, 66, GREEN, 1], [764.41, 85, 2, 14, AMBER, 1]],
      [['1% each', DIM], ['1% in all', DIM], ['-', DIM], ['-', DIM], ['-', DIM], ['-', DIM], ['-', DIM], ['-', DIM]], [['0.01', 704, 164, RED, 1], ['0.01 / 3', 768.41, 164, GREEN, 1]]],
    'where no slice is flagged every bar keeps the color of the track, both columns have a dash on every line, and the practice variation has one tick, on the first slice, which ends it');
  assert.deepEqual([all.traced.flagged, all.traced.practice, lines(all)[1], lines(all)[2], all.line.beats[6].caption, boxes(end(all)).slice(4), all.of(999).ticks, [0.4, 0.5, 0.9, 1.0, 1.4, 1.5].map((seconds) => all.of(all.line.beats[6].start + seconds).ticks)],
    [{ alone: ['p', 'q', 'r'], together: ['p', 'q', 'r'] }, { shipped: ['p', 'q', 'r'], turn: ['p', 'q', 'r'], bars: [0.1 / 3, 0.1 / 2, 0.1], ends: null }, 'practice: flagged in turn: p, q and r', 'practice: every slice is flagged, and the last is held to 0.1 / 1',
      'Practice variation: the slices are taken in turn, each held to 0.1 over the number still open: 0.1 / 3, then 0.1 / 2, and so on. That flags p, q and r.',
      [[430, 88, 406.39, 8, GREEN, 1], [430, 112, 365.75, 8, GREEN, 1], [430, 136, 325.11, 8, GREEN, 1], [565, 84, 1, 66, RED, 1], [629.41, 84, 1, 66, GREEN, 1], [629.41, 85, 2, 14, AMBER, 1], [605.64, 109, 2, 14, AMBER, 1], [565, 133, 2, 14, AMBER, 1]], 3,
      [0, 1, 1, 2, 2, 3]],
    'where every slice is flagged in turn nothing ends it: there is a tick for each slice and none more, and the last stands where the whole of alpha reaches');
  // What stands at the edge of the room: eight slices with names of nine letters and 40 changed questions each, at an alpha of 0.01.
  const wide = other({ alpha: 0.01, slices: [['abcdefgha', 40, 0], ['abcdefghb', 30, 10], ['abcdefghc', 25, 15], ['abcdefghd', 20, 20], ['abcdefghe', 10, 30], ['abcdefghf', 0, 40], ['abcdefghg', 12, 0], ['abcdefghh', 0, 0]] });
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.slices.map((slice) => slice.name.slice(-1)).join(''), wide.traced.slices.map((slice) => told4(slice.chance)), wide.traced.flagged.alone, wide.traced.flagged.together, wide.traced.practice.turn, wide.traced.practice.ends,
    wide.traced.slices[2].chance, boxes(lastWide).slice(4, 12).map((box) => [box[2], box[4]]), boxes(lastWide).slice(12).map((box) => [box[0], box[1], box[2], box[3], box[4]]), Math.max(...lastWide.written.map(rightOf)) <= W,
    Math.round(Math.max(...lastWide.written.filter((entry) => entry.y !== 451 && entry.y !== 74).map(rightOf))), textsAt(lastWide, 284), textsAt(lastWide, 342)[0][0], textsAt(lastWide, 364)[0][0], Math.round(110 + 15 * 6.3 * 1.1) < 222,
    Math.round(28 + 9 * 6.3 * 1.1) < 110, Math.round(825.92 + 8 * 6.3 * 1.1) < W, Math.round(345 + 10 * 6.3 * 1.1) < 430, table(lastWide).filter((entry) => entry[2] === 216).map((entry) => entry[0])],
    ['agbcdefh', ['0.0000', '0.0002', '0.0011', '0.0769', '0.5627', '0.9997', '1.0000', '1.0000'], ['abcdefgha', 'abcdefghg', 'abcdefghb'], ['abcdefgha', 'abcdefghg', 'abcdefghb'], ['abcdefgha', 'abcdefghg', 'abcdefghb'], 'abcdefghc', 305311533 / 274877906944,
      [[432, GREEN], [432, GREEN], [398.84, GREEN], [150.38, TRACK], [33.71, TRACK], [0.02, TRACK], [0, TRACK], [0, TRACK]],
      [[700, 84, 1, 186, RED], [821.92, 84, 1, 186, GREEN], [821.92, 85, 2, 14, AMBER], [814.09, 109, 2, 14, AMBER], [805.05, 133, 2, 14, AMBER], [794.36, 157, 2, 14, AMBER]], true, 881, [['0.01', 704, RED], ['0.01 / 8', 825.92, GREEN]],
      'practice: flagged in turn: abcdefgha, abcdefghg and abcdefghb', 'practice: abcdefghc ends it, with 0.0769 over 0.01 / 5 = 0.002', true, true, true, true, ['abcdefghe', '10 lost, 30 won', '0.9997', '-', '-']],
    'a chance of nearly nothing reaches the end of the scale and no farther, and a chance of 1 has a bar of no length; two slices with a chance of 1 stay in the order of the input; every text stays inside the picture, the widest being the bar under the green line, which ends at 881');
  for (const given_ of [two, none, all, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['slices', 'chances', 'each', 'many', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 slices of a test set. For each, the questions on which the old model and the new one differ: billing has 15 that the new model lost and 2 that it won.',
    'If nothing had changed, a loss and a win would be equally likely. The chance of so many losses is then 0.0012 for billing and 0.9270 for refunds. A longer bar is a smaller chance.',
    'As shipped every slice is held to 0.05 by itself: a bar that reaches the red line is flagged. That flags billing, login and account.',
    'But 8 checks at 5% each are 8 chances to be wrong. If each is wrong 5% of the time and the slices have nothing to do with each other, at least one is wrong in 34 of 100 releases that change nothing.',
    'The rule: the 5% is for all 8 checks together, so each slice is held to 0.05 / 8 = 0.00625, the green line. That flags billing.',
    'At 0.05 each: 3 of 8 slices flagged. At 0.00625 each: 1 of 8. Together the 8 bars of 0.00625 add up to 0.05, so at most 5% of the releases that change nothing get a flag.',
    'Practice variation: the slices are taken in turn, each held to 0.05 over the number still open: 0.05 / 8, then 0.05 / 7, and so on. That flags billing and login, and account ends it.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual([timeline.beats.map((beat) => beat.caption.length > 60), Math.round((1 - 0.95 ** 8) * 1e4), 8 * 0.00625], [Array(7).fill(true), 3366, 0.05]);
  assert.equal(output, `${'slice'.padEnd(10)}${'lost'.padStart(4)}${'won'.padStart(5)}  ${'chance'.padEnd(8)}${'5% each'.padEnd(9)}5% in all\n${trace.slices.map((slice) => `${slice.name.padEnd(10)}${String(slice.lost).padStart(4)}${String(slice.won).padStart(5)}  ${
    told4(slice.chance).padEnd(8)}${(slice.alone ? 'flagged' : '-').padEnd(9)}${slice.together ? 'flagged' : '-'}\n`).join('')}\nas shipped ${trace.flagged.alone.length} of ${trace.slices.length} slices are flagged, each held to ${trace.alpha}\nwith the rule ${
    trace.flagged.together.length} of ${trace.slices.length}, each held to ${trace.alpha} / ${trace.slices.length} = ${trace.bars.together}\nOK\n`);
  for (const printed of ['billing     15    2  0.0012  flagged  flagged\n', 'login       12    2  0.0065  flagged  -\n', 'shipping     9    3  0.0730  -        -\n',
    'as shipped 3 of 8 slices are flagged, each held to 0.05\nwith the rule 1 of 8, each held to 0.05 / 8 = 0.00625\nOK\n']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${'slice'.padEnd(10)}${'chance'.padEnd(8)}${'its bar'.padEnd(9)}in turn\n${trace.slices.slice(0, trace.practice.turn.length + 1).map((slice, place) => `${slice.name.padEnd(10)}${told4(slice.chance).padEnd(8)}${
    trace.practice.bars[place].toFixed(5).padEnd(9)}${trace.practice.turn.includes(slice.name) ? 'flagged' : 'ends it'}\n`).join('')}flagged in turn: ${trace.practice.turn.join(', ')}\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(1, 5), ['billing   0.0012  0.00625  flagged', 'login     0.0065  0.00714  flagged', 'account   0.0327  0.00833  ends it', 'flagged in turn: billing, login']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the slices come one after the other, then their chances with bars that grow, and as shipped the red line with a verdict for each slice', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['slice', 28, 74, DIM, 1], ['lost, won', 110, 74, DIM, 1]], [], 0], 'at first the heading is there, and the two headings of the slices');
  const some = drawn(at('slices', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.5, 2.6].map((seconds) => scene(at('slices', seconds)).rows), table(some), boxes(some), table(some).slice(2)],
    [[0, 1, 1, 2, 2, 3, 7, 8], wantedTable({ rows: 3 }), [], [['billing', 28, 96, INK, 1], ['15 lost, 2 won', 110, 96, DIM, 1], ['login', 28, 120, INK, 1], ['12 lost, 2 won', 110, 120, DIM, 1], ['account', 28, 144, INK, 1], ['9 lost, 2 won', 110, 144, DIM, 1]]],
    'after 0.65 seconds three slices are there, each with its name and its counts, from the smallest chance on');
  const all = drawn(endOf('slices'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 28).map((entry) => [entry[0], entry[2]])],
    [wantedTable({ rows: 8 }), [], [['slice', 74], ['billing', 96], ['login', 120], ['account', 144], ['shipping', 168], ['other', 192], ['invoices', 216], ['returns', 240], ['refunds', 264]]]);
  const half = drawn(at('chances', 1.45));
  assert.deepEqual([[0.35, 0.45, 1.45, 2.45, 2.55].map((seconds) => four(scene(at('chances', seconds)).grown)), table(half), boxes(half), boxes(half).slice(4).map((box) => box[2]), table(half).filter((entry) => entry[1] === 222).map((entry) => entry[0]),
    table(half).filter((entry) => entry[2] === 74).map((entry) => [entry[0], entry[1]])],
    [[0, 0, 0.5, 1, 1], wantedTable({ rows: 8, grown: 0.5 }), wantedBoxes({ rows: 8, grown: 0.5 }), [197.775, 147.765, 100.255, 76.725, 20.32, 14.745, 9.405, 2.22], ['chance', ...SHOWN],
      [['slice', 28], ['lost, won', 110], ['chance', 222], ['1', 434], ['0.1', 569], ['0.01', 704], ['0.001', 839]]],
    'the chances come with the marks of the scale, and one second after their start every bar has half its length: 197.775 for billing, whose whole bar is 395.55');
  const grown = drawn(endOf('chances'));
  assert.deepEqual([table(grown), boxes(grown), boxes(grown).slice(0, 4), boxes(grown).slice(4)],
    [wantedTable({ rows: 8, grown: 1 }), wantedBoxes({ rows: 8, grown: 1 }), [[430, 78, 1, 4, DIM, 1], [565, 78, 1, 4, DIM, 1], [700, 78, 1, 4, DIM, 1], [835, 78, 1, 4, DIM, 1]], REACH.map((wide, place) => [430, 88 + 24 * place, wide, 8, TRACK, 1])],
    'all eight bars are grown, in the color of the track: nothing is flagged yet');
  const lined = drawn(at('each', 1.0));
  const state = { rows: 8, grown: 1 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('each', seconds)).redLine * 100)), table(drawn(at('each', 0.65))).slice(-1), boxes(drawn(at('each', 0.65))).slice(-1), table(lined), boxes(lined)],
    [[0, 50, 100], [['0.05', 609.64, 284, RED, 0.5]], [[605.64, 84, 1, 186, RED, 0.5]], wantedTable({ ...state, redLine: 1 }), wantedBoxes({ ...state, redLine: 1 })],
    'the red line comes where a chance of 0.05 reaches, 175.64 from the start of the bars, with 0.05 written under it');
  const marked = drawn(at('each', 2.1));
  assert.deepEqual([[1.1, 1.2, 1.4, 1.5, 1.7, 1.8, 2.0, 2.1, 3.2, 3.3].map((seconds) => scene(at('each', seconds)).redMarks), table(marked), boxes(marked), table(marked).filter((entry) => entry[1] === 280), boxes(marked).slice(4, 12).map((box) => box[4])],
    [[0, 1, 1, 2, 2, 3, 3, 4, 7, 8], wantedTable({ ...state, redLine: 1, redMarks: 4 }), wantedBoxes({ ...state, redLine: 1, redMarks: 4 }),
      [['5% each', 280, 74, DIM, 1], ['flagged', 280, 96, RED, 1], ['flagged', 280, 120, RED, 1], ['flagged', 280, 144, RED, 1], ['-', 280, 168, DIM, 1]], [RED, RED, RED, TRACK, TRACK, TRACK, TRACK, TRACK]],
    'slice by slice the verdict as shipped comes: billing, login and account are flagged and their bars turn red, and shipping, whose bar ends before the red line, has a dash');
  const done = drawn(endOf('each'));
  assert.deepEqual([table(done), boxes(done), REACH.map((wide) => wide >= 175.64), 430 + 153.45 < RED_X, 430 + 200.51 > RED_X], [wantedTable({ ...state, redLine: 1, redMarks: 8 }), wantedBoxes({ ...state, redLine: 1, redMarks: 8 }), ALONE, true, true],
    'the three bars that are flagged are the three that reach the red line');
  assert.deepEqual([28 + 8 * 6.3 * 1.1 < 110, 110 + 14 * 6.3 * 1.1 < 222, 222 + 6 * 6.3 * 1.1 < 280, 280 + 7 * 6.3 * 1.1 < 345, 345 + 9 * 6.3 * 1.1 < 430, 839 + 5 * 6.3 * 1.1 < W, 430 + 395.55 < W, 264 + 6, 270 + 14, 284 + 3 < 342 - 8, 74 + 3 < 96 - 8, 50 + 3 < 74 - 8,
    609.64 + 4 * 6.3 * 1.1 < 731.56], [true, true, true, true, true, true, true, 270, 284, true, true, true, true],
    'every column ends before the next begins, the longest bar ends inside the picture, and the two bars under the lines stand apart');
});

test('the rule holds each slice to 0.05 over eight: the green line comes farther out, and only billing is flagged', () => {
  const before = { rows: 8, grown: 1, redLine: 1, redMarks: 8 };
  const many = drawn(endOf('many'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('many', seconds)).oldResult * 100)), table(many), boxes(many), results(many).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('many', 0.65)))[0].alpha * 100),
    results(drawn(at('many', 0.3))).length], [[0, 50, 100], wantedTable(before), wantedBoxes(before), [[OLD_LINE, 28, 386, RED]], 50, 0], 'while the caption says why eight checks flag too often, the first result comes in red');
  const lined = drawn(at('rule', 1.0));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('rule', seconds)).greenLine * 100)), table(drawn(at('rule', 0.65))).slice(-1), boxes(drawn(at('rule', 0.65))).slice(-1), table(lined), boxes(lined)],
    [[0, 50, 100], [['0.05 / 8', 731.56, 284, GREEN, 0.5]], [[727.56, 84, 1, 186, GREEN, 0.5]], wantedTable({ ...before, greenLine: 1 }), wantedBoxes({ ...before, greenLine: 1 })],
    'the green line comes where a chance of 0.05 / 8 reaches, 297.56 from the start of the bars: 121.92 farther out than the red one');
  const marked = drawn(at('rule', 1.8));
  assert.deepEqual([[1.1, 1.2, 1.4, 1.5, 1.7, 1.8, 3.2, 3.3].map((seconds) => scene(at('rule', seconds)).greenMarks), table(marked), boxes(marked), table(marked).filter((entry) => entry[1] === 345), boxes(marked).slice(4, 12).map((box) => box[4])],
    [[0, 1, 1, 2, 2, 3, 7, 8], wantedTable({ ...before, greenLine: 1, greenMarks: 3 }), wantedBoxes({ ...before, greenLine: 1, greenMarks: 3 }), [['5% in all', 345, 74, DIM, 1], ['flagged', 345, 96, GREEN, 1], ['-', 345, 120, DIM, 1], ['-', 345, 144, DIM, 1]],
      [GREEN, RED, RED, TRACK, TRACK, TRACK, TRACK, TRACK]],
    'slice by slice the verdict of the rule comes: billing is flagged and its bar turns green; login and account have a dash, and their bars stay red, since they are flagged as shipped alone');
  const ruled = drawn(endOf('rule'));
  const done = { ...before, greenLine: 1, greenMarks: 8 };
  assert.deepEqual([table(ruled), boxes(ruled), REACH.map((wide) => wide >= 297.56), four(GREEN_X - (430 + 295.53)), four(GREEN_X - RED_X)], [wantedTable(done), wantedBoxes(done), TOGETHER, 2.03, 121.92],
    'only the bar of billing reaches the green line; the bar of login ends 2.03 before it');
  const told = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(told).map((entry) => [entry.text, entry.x, entry.y, entry.color]), told.written.filter((entry) => entry.color === AMBER).length,
    told.rects.filter((rect) => rect.color === AMBER && rect.y < 430).length, table(told), boxes(told)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, 0, wantedTable(done), wantedBoxes(done)], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has a tick on the lines of the first three slices, where the bar of each in turn reaches, two lines in amber, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  const ticks = (picture) => picture.rects.filter((rect) => rect.color === AMBER && rect.y < 430).map((rect) => [four(rect.x), rect.y, rect.w, rect.h]);
  assert.deepEqual([amber, ticks(practice), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100)), [0.4, 0.5, 0.9, 1.0, 1.4, 1.5].map((seconds) => scene(at('practice', seconds)).ticks), ticks(drawn(at('practice', 1.0))),
    [430 + 295.53 >= 719.73, 430 + 200.51 >= 710.69, 430 + 395.55 >= 727.56]],
    [[[PRACTICE, 28, 342], [PRACTICE_END, 28, 364]], [[727.56, 85, 2, 14], [719.73, 109, 2, 14], [710.69, 133, 2, 14]], [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100], [0, 1, 1, 2, 2, 3], [[727.56, 85, 2, 14], [719.73, 109, 2, 14]],
      [true, false, true]],
    'billing is held to 0.05 / 8, and its bar reaches that tick; login is held to 0.05 / 7, whose tick stands 7.83 before the green line, and its bar reaches it; account is held to 0.05 / 6, and its bar does not reach that tick: it ends it');
});

test('the steps come in order: the slices, their chances, every slice by itself, the first result, the rule, the second result, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.redMarks, now.greenMarks].every((value) => Number.isInteger(value) && value >= 0 && value <= 8) && Number.isInteger(now.ticks) && now.ticks >= 0 && now.ticks <= 3, where_);
    assert.ok([now.grown, now.redLine, now.oldResult, now.greenLine, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.grown > 0) assert.equal(now.rows, 8, where_);
    if (now.redLine > 0) assert.equal(now.grown, 1, where_);
    if (now.redMarks > 0) assert.equal(now.redLine, 1, where_);
    if (now.oldResult > 0) assert.equal(now.redMarks, 8, where_);
    if (now.greenLine > 0) assert.equal(now.oldResult, 1, where_);
    if (now.greenMarks > 0) assert.equal(now.greenLine, 1, where_);
    if (now.newResult > 0) assert.equal(now.greenMarks, 8, where_);
    if (now.practiceLine > 0 || now.ticks > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.deepEqual([now.practiceLine, now.ticks], [1, 3], where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['slices', 0.45, 'rows'], ['chances', 0.45, 'grown'], ['each', 0.4, 'redLine'], ['each', 1.15, 'redMarks'], ['many', 0.4, 'oldResult'], ['rule', 0.4, 'greenLine'], ['rule', 1.15, 'greenMarks'], ['both', 0.4, 'newResult'],
    ['practice', 0.4, 'practiceLine'], ['practice', 0.45, 'ticks'], ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[2.8, 2.9].map((seconds) => scene(at('slices', seconds)).rows), [2.4, 2.5].map((seconds) => four(scene(at('chances', seconds)).grown)), [3.5, 3.6].map((seconds) => scene(at('each', seconds)).redMarks), [3.5, 3.6].map((seconds) => scene(at('rule', seconds)).greenMarks),
    [1.9, 2.0].map((seconds) => scene(at('practice', seconds)).ticks)], [[8, 8], [0.975, 1], [8, 8], [8, 8], [3, 3]],
    'the eight slices and each row of verdicts take 2.4 seconds to come, the bars take 2 seconds to grow, and the three ticks 1.5 seconds');
  // At every moment the picture agrees with itself: the slices, the bars, the lines, the verdicts, the ticks, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 270).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => rect.y > 430 || rect.h === 8 || rect.h === 14 || rect.h === 4).every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the slices with their chances, bars and verdicts, the two lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'slices', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.grown, now.redLine, now.redMarks, now.oldResult, now.greenLine, now.greenMarks, now.newResult, now.practiceLine, now.ticks, now.practiceResult];
  assert.deepEqual(fields(end), [8, 1, 1, 8, 1, 1, 8, 1, 1, 3, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'slice', 'lost, won', 'chance', '5% each', '5% in all', '1', '0.1', '0.01', '0.001', ...NAMES, ...COUNTS.map(([lost, won]) => `${lost} lost, ${won} won`), ...SHOWN, 'flagged', '-', '0.05', '0.05 / 8', PRACTICE, PRACTICE_END, OLD_LINE, NEW_LINE, PRACTICE_LINE,
    'as shipped: 5% for each slice', 'the rule: 5% for all slices together', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; nine headings; five texts for each of eight slices; the two bars under the lines; two lines of the practice variation, three results, and three labels of the key. Every box: four marks of the
  // scale, eight bars, two lines, three ticks, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 9 + 40 + 2 + 2 + 3 + 3, last.rects.length, 4 + 8 + 2 + 3 + 3], [61, 61, 20, 20]);
  const full = { rows: 8, grown: 1, redLine: 1, redMarks: 8, greenLine: 1, greenMarks: 8, ticks: 3 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_END, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: 5% for each slice', 55, DIM], ['the rule: 5% for all slices together', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 36 * 6.3 * 1.1 < 778, 55 + 29 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within a
// billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at t,
// at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at t: it closes from
// CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one, other_) => (Array.isArray(one) ? Array.isArray(other_) && one.length === other_.length && one.every((each, index) => same(each, other_[index]))
  : (typeof one === 'number' && typeof other_ === 'number' ? Math.abs(one - other_) < 1e-6 : one === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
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
// How far a chance reaches, worked out here: 135 for each time it is ten times smaller than 1, kept to a hundredth, and 432 at most.
const reached = (value) => Math.min(432, Math.round(135 * Math.log10(1 / value) * 100) / 100);
// The runs the motion is checked on: the lesson, and four others, with two, three and eight slices, at each alpha, where
// the rule flags one slice, none, or every slice, and where the practice variation ends on the second, the first, or no
// slice, or on the fourth of eight.
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'two slices at 0.1', ...other({ alpha: 0.1, slices: [['b', 3, 3], ['a', 5, 0]] }) },
  { name: 'three slices at 0.01, none flagged', ...other({ alpha: 0.01, slices: [['x', 3, 3], ['y', 2, 4], ['z', 4, 2]] }) },
  { name: 'three slices at 0.1, every one flagged', ...other({ alpha: 0.1, slices: [['p', 10, 0], ['q', 9, 0], ['r', 8, 0]] }) },
  { name: 'eight slices at the edge of the room', ...other({ alpha: 0.01, slices: [['abcdefgha', 40, 0], ['abcdefghb', 30, 10], ['abcdefghc', 25, 15], ['abcdefghd', 20, 20], ['abcdefghe', 10, 30], ['abcdefghf', 0, 40], ['abcdefghg', 12, 0], ['abcdefghh', 0, 0]] }) }];

// The picture in motion at t, worked out here from the picture at rest at t and from the trace. The line of a slice rises
// DROP px into its place as it fades in, one after another, over 2.4 seconds from 0.45 seconds into the step of the
// slices, the pace at which the lines come at rest; the bars grow eased, where at rest they grow at an even pace, and the
// chances, the marks of the scale and the heading of the chances rise in as they grow; the red line grows down from its
// top as it fades in, and the bar under it rises in; each verdict rises in as it comes, over 2.4 seconds from 1.15
// seconds into its step, with the heading of its column as the first verdict comes; the green line slides out from the
// red one to its place over 0.7 seconds from 0.4 seconds into the step of the rule, eased, while the bar under it rises in
// where it stands; each tick of the practice variation drops DROP px into its place as it fades in, over 1.5 seconds from
// 0.45 seconds into its step; and every line of text at the bottom rises in as it fades in. Rings close as a verdict
// comes, 3 px around the bar of a flagged slice and 4 px to each side of its line: red where a bar reaches the red line,
// green where it reaches the green one; and amber 3 px around the tick of the slice that ends the practice variation, as
// that tick comes.
function inMotion(c, t) {
  const now = c.of(t), still = drawn(t, c.of), { traced, line } = c, size = traced.slices.length;
  const rise = (p) => DROP * (1 - ease(p)), clamp = (value) => Math.max(0, Math.min(1, value));
  const rows = size * comeAt(line, t, 'slices', 0.45, 2.4), red = size * comeAt(line, t, 'each', 1.15, 2.4), green = size * comeAt(line, t, 'rule', 1.15, 2.4);
  const slide = comeAt(line, t, 'rule', 0.4, 0.7), ticks = traced.practice.bars.length * comeAt(line, t, 'practice', 0.45, 1.5);
  const redX = 430 + reached(traced.bars.alone), greenX = 430 + reached(traced.bars.together), lineEnd = 96 + 24 * (size - 1) + 6;
  const texts = still.written.map((each) => {
    const place = (each.y - 96) / 24, row = Number.isInteger(place) && place >= 0 && place < size;
    let p = null;
    if (each.y === 74 && each.x >= 222 && each.x !== 280 && each.x !== 345) p = now.grown;
    else if (each.y === 74 && each.x === 280) p = clamp(red);
    else if (each.y === 74 && each.x === 345) p = clamp(green);
    else if (row && (each.x === 28 || each.x === 110)) p = clamp(rows - place);
    else if (row && each.x === 222) p = now.grown;
    else if (row && each.x === 280) p = clamp(red - place);
    else if (row && each.x === 345) p = clamp(green - place);
    else if (each.y === lineEnd + 14 || (each.y >= 342 && each.y <= 422)) p = each.alpha;
    return p === null ? [each.text, each.x, each.y, each.color, each.alpha] : [each.text, each.x, each.y + rise(p), each.color, p];
  });
  const rects = still.rects.map((each) => {
    if (each.h === 8 && each.x === 430) return [430, each.y, reached(traced.slices[(each.y + 8 - 96) / 24].chance) * ease(now.grown), 8, each.color, each.alpha];
    if (each.w === 1 && each.y === 84 && each.color === RED) return [redX, 84, 1, (lineEnd - 84) * ease(now.redLine), RED, each.alpha];
    if (each.w === 1 && each.y === 84 && each.color === GREEN) return [redX + (greenX - redX) * ease(slide), 84, 1, each.h, GREEN, each.alpha];
    if (each.w === 2 && each.color === AMBER) { const p = clamp(ticks - (each.y + 11 - 96) / 24); return [each.x, each.y - rise(p), 2, 14, AMBER, p]; }
    return [each.x, each.y, each.w, each.h, each.color, each.alpha];
  });
  const strokes = [];
  traced.slices.forEach((slice, place) => {
    const top = 96 + 24 * place - 11, start = 1.15 + (2.4 * place) / size;
    if (slice.alone) strokes.push(...ringAt(line, t, 'each', start, [redX - 4, top, 9, 14], RED));
    if (slice.together) strokes.push(...ringAt(line, t, 'rule', start, [greenX - 4, top, 9, 14], GREEN));
  });
  const { turn, ends, bars } = traced.practice;
  if (ends !== null) strokes.push(...ringAt(line, t, 'practice', 0.45 + (1.5 * turn.length) / bars.length, [430 + reached(bars[turn.length]) - 3, 96 + 24 * turn.length - 14, 8, 20], AMBER));
  return [texts, rects, strokes];
}

test('in motion the lines of the slices rise in one after another, the bars grow eased with the chances rising in, and the red line grows down', () => {
  const texts = (picture, y0, y1) => picture.written.filter((each) => each.y > y0 && each.y < y1).map((each) => [each.text, each.x, each.y, each.color, each.alpha]);
  // 0.6 seconds in, half of the first line has come: billing at half strength 4 px low, and no other line yet; 0.8 seconds in, login has a sixth of its way,
  // 53/54 of 8 px low.
  assert.ok(same([texts(moving(0.6), 60, 330), texts(moving(0.8), 60, 330).slice(-2)],
    [[['slice', 28, 74, DIM, 1], ['lost, won', 110, 74, DIM, 1], ['billing', 28, 100, INK, 0.5], ['15 lost, 2 won', 110, 100, DIM, 0.5]],
      [['login', 28, 120 + 8 * 53 / 54, INK, 1 / 6], ['12 lost, 2 won', 110, 120 + 8 * 53 / 54, DIM, 1 / 6]]]), 'the first two lines rising in');
  // 0.95 seconds into the chances, a quarter of the growth: every bar at ease(1/4) = 1/16 of its length (24.721875 for billing, where at rest it has
  // 98.8875), and the chances, the heading and the marks of the scale at a quarter strength, 7.5 px low.
  const grown = moving(at('chances', 0.95));
  assert.ok(same([grown.rects.filter((each) => each.h === 8).map((each) => each.w), drawn(at('chances', 0.95)).rects.filter((each) => each.h === 8).map((each) => each.w)[0],
    texts(grown, 60, 90).filter((each) => each[1] >= 222), texts(grown, 90, 100).filter((each) => each[1] === 222)],
    [REACH.map((wide) => wide / 16), 98.8875, [['chance', 222, 81.5, DIM, 0.25], ['1', 434, 81.5, DIM, 0.25], ['0.1', 569, 81.5, DIM, 0.25], ['0.01', 704, 81.5, DIM, 0.25], ['0.001', 839, 81.5, DIM, 0.25]], []]),
    'the bars a sixteenth of the way, the chances a quarter of the way up');
  assert.ok(same(texts(grown, 100, 104), [['0.0012', 222, 103.5, INK, 0.25]]), 'the chance of billing 7.5 px low');
  // 1.85 seconds into the chances, 0.7 of the growth, eased to 1 - 0.6^3 / 2 = 0.892 (where an even pace would have 0.7 and a square 0.49): every bar at
  // 0.892 of its length, and the chance of billing at 0.7 strength, 8 * 0.108 px low.
  const later = moving(at('chances', 1.85));
  assert.ok(same([later.rects.filter((each) => each.h === 8).map((each) => each.w), texts(later, 95, 100).filter((each) => each[1] === 222)],
    [REACH.map((wide) => wide * 0.892), [['0.0012', 222, 96.864, INK, 0.7]]]), 'the bars 0.892 of the way');
  // 0.5 seconds into the step of every slice by itself, the red line has a fifth of its fade, at 0.2 strength, and has grown an eased 4 * 0.2^3 = 0.032
  // of its 186 px, where an even pace would have a fifth; 0.05 under it is 8 * 0.968 px low.
  const started = moving(at('each', 0.5));
  assert.ok(same([started.rects.filter((each) => each.color === RED && each.w === 1).map((each) => [each.h, each.alpha]), texts(started, 280, 300)],
    [[[5.952, 0.2]], [['0.05', 609.64, 291.744, RED, 0.2]]]), 'the red line an eased fifth of its way down');
  // 0.65 seconds into the step of every slice by itself, the red line is half grown and at half strength, 93 of its 186 px, with 0.05 under it at half
  // strength 4 px low.
  const lined = moving(at('each', 0.65));
  assert.ok(same([lined.rects.filter((each) => each.color === RED && each.w === 1).map((each) => [each.x, each.y, each.w, each.h, each.alpha]), texts(lined, 280, 300)],
    [[[RED_X, 84, 1, 93, 0.5]], [['0.05', 609.64, 288, RED, 0.5]]]), 'the red line half grown');
});

test('in motion each verdict rises in as it comes, with a ring where the bar of a flagged slice crosses its line, and the green line slides out from the red one', () => {
  const texts = (picture, x) => picture.written.filter((each) => each.x === x && each.y < 300).map((each) => [each.text, each.y, each.color, each.alpha]);
  const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
  // 1.6 seconds into the step of every slice by itself, a verdict and a half have come: billing's whole, login's at half strength 4 px low. The ring of
  // billing closed 1.15 seconds in and is a quarter gone; the ring of login came 1.45 seconds in and is half closed, 3 px out.
  // 1.3 seconds into the step of every slice by itself, half of the first verdict has come, with the heading of its column, 4 px low, and the red ring on
  // billing is half closed, 3 px out.
  const first = moving(at('each', 1.3));
  assert.ok(same([texts(first, 280), rings(first)], [[['5% each', 78, DIM, 0.5], ['flagged', 100, RED, 0.5]], [[598.64, 82, 15, 20, RED, 1, 1.5]]]), 'the first verdict as shipped, its heading and its ring');
  const marked = moving(at('each', 1.6));
  assert.ok(same([texts(marked, 280), rings(marked)],
    [[['5% each', 74, DIM, 1], ['flagged', 96, RED, 1], ['flagged', 124, RED, 0.5]], [[601.64, 85, 9, 14, RED, 0.75, 1.5], [598.64, 106, 15, 20, RED, 1, 1.5]]]), 'verdicts and rings as shipped');
  assert.deepEqual([rings(moving(at('each', 1.14))), rings(moving(at('each', 2.6))).length, rings(moving(at('each', 2.49))).map((each) => each[1]), rings(drawn(at('each', 1.6)))], [[], 0, [133], []],
    'no ring before the first verdict, none once the ring of account is gone, the ring of account last, and none at rest');
  // 0.75 seconds into the rule, the green line is half way out from the red one, at 605.64 + 60.96, at 0.7 strength, and its bar rises in where it stands,
  // 8 * 0.108 px low.
  const sliding = moving(at('rule', 0.75));
  assert.ok(same([sliding.rects.filter((each) => each.color === GREEN && each.w === 1).map((each) => [each.x, each.y, each.w, each.h, each.alpha]), sliding.written.filter((each) => each.color === GREEN).map((each) => [each.text, each.x, each.y, each.alpha])],
    [[[666.6, 84, 1, 186, 0.7]], [['0.05 / 8', 731.56, 284.864, 0.7]]]), 'the green line sliding out');
  // 0.54 seconds into the rule, the slide has come a fifth of its way, eased to 4 * 0.2^3 = 0.032 of it (where an even pace would have 0.2), and the line
  // and its bar are at 0.28 strength, the bar 8 * (1 - 4 * 0.28^3) = 7.297536 px low.
  const early = moving(at('rule', 0.54));
  assert.ok(same([early.rects.filter((each) => each.color === GREEN && each.w === 1).map((each) => [each.x, each.alpha]), early.written.filter((each) => each.color === GREEN).map((each) => [each.x, each.y, each.alpha])],
    [[[609.54144, 0.28]], [[731.56, 291.297536, 0.28]]]), 'the green line an eased fifth of its way out');
  // 1.3 seconds into the rule, half of the first verdict of the rule has come, with the heading of its column, and the green ring on billing is half closed.
  const ruled = moving(at('rule', 1.3));
  assert.ok(same([texts(ruled, 345), rings(ruled), ruled.rects.filter((each) => each.color === GREEN && each.w === 1).map((each) => each.x)],
    [[['5% in all', 78, DIM, 0.5], ['flagged', 100, GREEN, 0.5]], [[720.56, 82, 15, 20, GREEN, 1, 1.5]], [GREEN_X]]), 'the first verdict and the ring of the rule');
  // 1.6 seconds into the rule, the green ring on billing is a quarter gone, and login, flagged by itself but not with the rule, has no ring.
  assert.ok(same(rings(moving(at('rule', 1.6))), [[723.56, 85, 9, 14, GREEN, 0.75, 1.5]]), 'no green ring on login');
});

test('in motion the ticks of the practice variation drop into their places, an amber ring closes on the tick of account, and every line at the bottom rises in', () => {
  const ticks = (picture) => picture.rects.filter((each) => each.color === AMBER && each.y < 430).map((each) => [each.x, each.y, each.w, each.h, each.alpha]);
  const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
  const bottom = (picture) => picture.written.filter((each) => each.y > 330 && each.y < 440).map((each) => [each.text, each.y, each.color, each.alpha]);
  // 0.7 seconds into the practice variation, the first tick is half way, 4 px high; both lines of the practice variation at 0.6 strength, 8 * 0.256 px low.
  const first = moving(at('practice', 0.7));
  assert.ok(same([ticks(first), bottom(first).slice(0, 2)], [[[727.56, 81, 2, 14, 0.5]], [[PRACTICE, 344.048, AMBER, 0.6], [PRACTICE_END, 366.048, AMBER, 0.6]]]), 'the first tick and the lines rising in');
  // 1.6 seconds in, the third tick is 0.3 of the way, 8 * 0.892 px high, and the amber ring on it came 1.45 seconds in and is half closed.
  const third = moving(at('practice', 1.6));
  assert.ok(same([ticks(third), rings(third)], [[[727.56, 85, 2, 14, 1], [719.73, 109, 2, 14, 1], [710.69, 125.864, 2, 14, 0.3]], [[704.69, 127, 14, 26, AMBER, 1, 1.5]]]), 'the third tick and its ring');
  // Each result rises in as it fades in: at half strength, 4 px low.
  assert.ok(same([bottom(moving(at('many', 0.65))), bottom(moving(at('both', 0.65))).slice(-1), bottom(moving(at('practice', 2.85))).slice(-1)],
    [[[OLD_LINE, 390, RED, 0.5]], [[NEW_LINE, 408, GREEN, 0.5]], [[PRACTICE_LINE, 426, AMBER, 0.5]]]), 'the results rising in');
});

test('the whole picture in motion is the picture at rest moved as the steps bring each part, for the lesson and four other runs, at every moment', () => {
  let moments = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let k = 0; k * every <= c.line.duration + 1e-9; k += 1) {
      const t = k * every, picture = pictureOf(moving(t, c.of)), wanted = inMotion(c, t);
      assert.ok(same(picture, wanted), `${c.name} at ${t.toFixed(2)}`);
      moments += 1;
      held += picture[2].length > 0 ? 1 : 0;
      moved += same(picture, pictureOf(drawn(t, c.of))) ? 0 : 1;
    }
    assert.ok(same(pictureOf(moving(999, c.of)), pictureOf(drawn(999, c.of))), `${c.name}: the last picture in motion is the picture at rest`);
  }
  assert.deepEqual([moments, held > 200, moved > 1500], [3905, true, true], `${moments} moments, ${held} with a ring and ${moved} in motion`);
  // What each other run is, worked out by hand: its slices in the order of their chances, what each way flags, and where the practice variation ends.
  assert.deepEqual(RUNS.slice(1).map((c) => [c.traced.slices.map((slice) => slice.name).join(' '), c.traced.flagged.alone.length, c.traced.flagged.together.length, c.traced.practice.turn.length, c.traced.practice.ends]),
    [['a b', 1, 1, 1, 'b'], ['z x y', 0, 0, 0, 'z'], ['p q r', 3, 3, 3, null], ['abcdefgha abcdefghg abcdefghb abcdefghc abcdefghd abcdefghe abcdefghf abcdefghh', 3, 3, 3, 'abcdefghc']]);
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
  assert.deepEqual([...calls.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke'], 'in motion the rings are outlined boxes, and nothing else is drawn another way');
});
