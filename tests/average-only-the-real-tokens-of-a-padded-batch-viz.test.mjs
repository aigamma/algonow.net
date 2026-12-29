// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, meanOfRow, meanOfReal, cosine, closest, twoPlaces, shown, dot, unit, dotsOf, joined, some, cell, largest, rowY, cellX, X_NOTE, ROWS, LINES, ROOM, W, H,
  STEP_MS } from '../scenarios/average-only-the-real-tokens-of-a-padded-batch/visuals/maskedMeanModel.js';
import { DROP, CLOSE_IN } from '../scenarios/average-only-the-real-tokens-of-a-padded-batch/visuals/maskedMeanModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/average-only-the-real-tokens-of-a-padded-batch/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('batch.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('checks.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written_ = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written_.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written_.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written: written_, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The picture at rest with the same counts: the scene drawn without its motion. Every step ends on it, and the tests
// of what has come in at a moment read it; the tests of the motion further down read the moving picture.
const still = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the three texts with the vectors of their rows as the picture writes them, their masks, and their means as shipped and by the rule.
const PAD_ = '-2.0, 2.0';
const TEXTS = [{ name: 'reset a password', cells: ['5.0, 1.0', '3.0, 1.0', PAD_, PAD_, PAD_, PAD_], mask: [1, 1, 0, 0, 0, 0], shipped: '[ 0.00,  1.67]', rule: '[ 4.00,  1.00]', same: false },
  { name: 'billing and plans', cells: ['2.0, 4.0', '4.0, 2.0', '3.0, 3.0', '3.0, 3.0', '2.0, 4.0', '4.0, 2.0'], mask: [1, 1, 1, 1, 1, 1], shipped: '[ 3.00,  3.00]', rule: '[ 3.00,  3.00]', same: true },
  { name: 'export your data', cells: ['0.0, 5.0', '2.0, 3.0', '1.0, 4.0', PAD_, PAD_, PAD_], mask: [1, 1, 1, 0, 0, 0], shipped: '[-0.50,  3.00]', rule: '[ 1.00,  4.00]', same: false }];
// Places in the picture, worked out apart from the model. A text has a line: the first at 100 and the others 56 apart, under headings at 72. Its name stands at 28, and the vectors of its row from 160 on, 74 apart, with the mask 18 under them. Its mean as shipped stands at 620
// and its mean by the rule at 760. A box of 6 stands 12 left of a mean as shipped that is not the mean of the rule, 7 above its line, and of each mean of the rule. Under the lines, at 262 and 280, stand the sentence about the mask and the query.
const Y = (place) => 100 + 56 * place;
const CX = (place) => 160 + 74 * place;
const TITLE = 'the query finds "billing and plans" as shipped, and "reset a password" with the rule';
const SECOND = 'a batch is a table: every row is filled up with pads to the longest text, and the model writes a vector at a pad too';
const HEAD_TOKENS = 'the vectors of its tokens';
const HEAD_ROW = 'the vectors of its row: tokens, then pads';
const MASK_LINE = 'the mask has a 1 for each real token and a 0 for each pad: the rule takes the mean where it is 1';
const QUERY_LINE = 'the query has 2 tokens and is embedded alone, without pads: [ 4.00,  1.00]';
const PRACTICE = 'practice: as kept the largest dot product is that of "billing and plans", 30.00';
const PRACTICE_UNIT = 'practice: with a length of one it is that of "reset a password", 1.00';
const OLD_LINE = 'as shipped: the closest text is "billing and plans", cosine 0.86; "reset a password" has 0.24';
const NEW_LINE = 'with the rule: the closest text is "reset a password", cosine 1.00';
const PRACTICE_LINE = 'practice: with a length of one the dot product is the cosine';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the headings, the rows and the two lines under them, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn: the headings, then each text with the vectors that have come, each with its place in the mask once the mask is there, and its two means; then the two lines.
const wantedTable = (now) => {
  const out = [['text', 28, 72, DIM, 1], [(now.pads ?? 0) > 0 ? HEAD_ROW : HEAD_TOKENS, 160, 72, DIM, 1], ...((now.shipped ?? 0) > 0 ? [['as shipped', 608, 72, DIM, 1]] : []), ...((now.ruled ?? 0) > 0 ? [['the rule', 748, 72, DIM, 1]] : [])];
  let real = 0;
  let pads = 0;
  TEXTS.forEach((text, place) => {
    if (real < (now.tokens ?? 0)) out.push([text.name, 28, Y(place), INK, 1]);
    text.cells.forEach((words, spot) => {
      const keep = text.mask[spot] === 1;
      const there = keep ? real < (now.tokens ?? 0) : pads < (now.pads ?? 0);
      if (keep) real += 1; else pads += 1;
      if (!there) return;
      out.push([words, CX(spot), Y(place), keep ? INK : DIM, 1]);
      if ((now.maskDigits ?? 0) > 0) out.push([keep ? '1' : '0', CX(spot), Y(place) + 18, keep ? GREEN : DIM, four(now.maskDigits)]);
    });
    if (place < (now.shipped ?? 0)) out.push([text.shipped, 620, Y(place), text.same ? INK : RED, 1]);
    if (place < (now.ruled ?? 0)) out.push([text.rule, 760, Y(place), GREEN, 1]);
  });
  if ((now.maskLine ?? 0) > 0) out.push([MASK_LINE, 28, 262, GREEN, four(now.maskLine)]);
  if ((now.queryLine ?? 0) > 0) out.push([QUERY_LINE, 28, 280, INK, four(now.queryLine)]);
  return out;
};
// What the boxes must be: a red box before each mean as shipped that is not the mean of the rule, and a green one before each mean of the rule.
const wantedBoxes = (now) => TEXTS.flatMap((text, place) => [...(place < (now.shipped ?? 0) && !text.same ? [[608, Y(place) - 7, 6, 6, RED, 1]] : []), ...(place < (now.ruled ?? 0) ? [[748, Y(place) - 7, 6, 6, GREEN, 1]] : [])]);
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
const other = (changed_) => { const given_ = { ...data, ...changed_ }; const traced = buildTrace(given_); const line = buildTimeline(traced, given_); return { given: given_, traced, line, words: line.beats.map((beat) => beat.caption), of: (seconds) => sceneAt(line, traced, given_, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const tried = (run) => { try { return run(); } catch (error) { return error.name === 'ZeroDivisionError' ? { error: error.name } : { error: error.name, says: error.message }; } };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.pad, data.batch.map((text) => [text[0], text[1].map(cell), text[2]]), data.query, trace.texts.map((text) => [text.name, text.real, text.shown[0], text.shown[1], text.cosines.map(twoPlaces)]), trace.longest, trace.query.vector, trace.query.shown, trace.shipped,
    trace.rule, trace.alone, trace.practice.vectors, trace.practice.query, trace.practice.shipped, trace.practice.answer.closest, trace.practice.answer.rows.map((row) => [row[0], row[1], twoPlaces(row[2])])],
    [[-2, 2], TEXTS.map((text) => [text.name, text.cells, text.mask]), [[3, 1], [5, 1]], [['reset a password', 2, '[ 0.00,  1.67]', '[ 4.00,  1.00]', ['0.24', '1.00']], ['billing and plans', 6, '[ 3.00,  3.00]', '[ 3.00,  3.00]', ['0.86', '0.86']],
      ['export your data', 3, '[-0.50,  3.00]', '[ 1.00,  4.00]', ['0.08', '0.47']]], 6, [4, 1], '[ 4.00,  1.00]', { closest: 'billing and plans', cosine: 15 / Math.sqrt(17 * 18), text: '0.86', own: '0.24' }, { closest: 'reset a password', cosine: 1, text: '1.00' }, [4, 1],
      [['reset a password', [4, 1]], ['billing and plans', [6, 6]], ['export your data', [1, 4]]], [4, 1], { rows: [['reset a password', 17, 17], ['billing and plans', 30, 30], ['export your data', 8, 8]], closest: 'billing and plans' }, 'reset a password',
      [['reset a password', 17, '1.00'], ['billing and plans', 30, '0.86'], ['export your data', 8, '0.47']]]);
  // The lesson once more, by hand: the mean of each whole row, the mean of its real tokens, and how near each lies to the query.
  const rows = data.batch.map((text) => text[1]);
  const sum = (vectors, place) => vectors.reduce((total, vector) => total + vector[place], 0);
  const near = (vector) => (4 * vector[0] + vector[1]) / Math.sqrt(17 * (vector[0] ** 2 + vector[1] ** 2));
  assert.deepEqual([rows.map((row) => [sum(row, 0) / 6, sum(row, 1) / 6]), rows.map((row, place) => { const real = row.slice(0, [2, 6, 3][place]); return [sum(real, 0) / real.length, sum(real, 1) / real.length]; }), [near([0, 10 / 6]), near([3, 3]), near([-0.5, 3])].map((value) => Math.round(value * 100)),
    [near([4, 1]), near([3, 3]), near([1, 4])].map((value) => Math.round(value * 100)), (8 - 8) / 6, (2 + 8) / 6, 2 + 6 + 3, 18 - 11],
    [[[0, 10 / 6], [3, 3], [-0.5, 3]], [[4, 1], [3, 3], [1, 4]], [24, 86, 8], [100, 86, 47], 0, 10 / 6, 11, 7],
    'the first row has 5 and 3 and four times minus 2, which is 0 over 6, and 1 and 1 and four times 2, 10 over 6; its two real tokens have 4 and 1; the query, 4 and 1, lies at 0.24, 0.86 and 0.08 from the means as shipped and at 1.00, 0.86 and 0.47 from those of the rule');

  // The port of the functions, against what Python gives: for 13 rows made by hand the mean of the row and the mean of its real tokens, each as it is printed; the cosine of 13 pairs of vectors; the closest text of 6 small indexes; and the unit vector of 10 vectors, by both versions
  // of the practice variation.
  for (const entry of python.rows) {
    const before = JSON.stringify(entry);
    const whole = tried(() => meanOfRow(entry.row));
    const real = tried(() => meanOfReal(entry.row, entry.mask));
    assert.deepEqual([whole, real, [shown(whole), real.error ? null : shown(real)]], [entry.shipped, entry.rule, entry.shown], before.slice(0, 90));
    assert.equal(JSON.stringify(entry), before, 'the row and its mask are as they were');
  }
  for (const [one, another, wanted] of python.pairs) assert.deepEqual(tried(() => cosine(one, another)), wanted, JSON.stringify([one, another]));
  for (const entry of python.indexes) assert.deepEqual(tried(() => closest(entry.query, entry.kept)), entry.closest, JSON.stringify(entry.kept));
  for (const [vector, kept, scaled] of python.units) assert.deepEqual([unit(vector, false), tried(() => unit(vector, true)), tried(() => unit(vector)), unit(vector, false) === vector], [kept, scaled, scaled, false], JSON.stringify(vector));
  assert.deepEqual([python.rows.length, python.pairs.length, python.indexes.length, python.units.length, python.rows.filter((entry) => entry.rule.error).map((entry) => entry.rule.says), python.pairs.filter((pair) => pair[2].error).map((pair) => pair[2].error),
    python.rows.slice(5, 8).map((entry) => entry.shown[0]), python.units.filter((entry) => entry[2].error).length],
    [13, 13, 6, 10, ['a row without a real token has no mean', 'two lists of one length', 'two lists of one length'], ['ZeroDivisionError', 'ZeroDivisionError', 'ValueError'], ['[ 0.12,  0.62]', '[ 0.38,  0.88]', '[-0.12, -0.62]'], 2]);

  // The same functions, against what they must give, worked out by hand.
  const pair = [[3, 1], [5, 1]];
  assert.deepEqual([meanOfRow(pair), meanOfRow([[5, 1], [3, 1], [-2, 2], [-2, 2]]), meanOfRow([[1, 2, 3], [3, 2, 1]]), meanOfReal(pair, [1, 1]), meanOfReal(pair, [0, 1]), meanOfReal(pair, [1, 0]), meanOfReal([[1, 1], [8, 8], [2, 3]], [1, 0, 1]), meanOfReal(pair, [true, false]),
    tried(() => meanOfReal(pair, [0, 0])), tried(() => meanOfReal(pair, [1])), tried(() => meanOfReal(pair, [1, 1, 1])), tried(() => meanOfRow([])), tried(() => meanOfReal([], [])), cosine([4, 1], [8, 2]), cosine([4, 1], [-4, -1]), cosine([1, 0], [0, 1]),
    Math.round(cosine([4, 1], [3, 3]) * 1e4), tried(() => cosine([4, 1], [0, 0])), tried(() => cosine([0, 0], [4, 1])), tried(() => cosine([1, 2], [1, 2, 3])), closest([4, 1], [['first', [8, 2]], ['second', [4, 1]]]), closest([4, 1], [['only', [-4, -1]]]), closest([4, 1], []),
    closest([4, 1], [['far', [1, 4]], ['near', [5, 1]]])[0], tried(() => closest([4, 1], [['nothing', [0, 0]]]))],
    [[4, 1], [1, 1.5], [2, 2, 2], [4, 1], [5, 1], [3, 1], [1.5, 2], [3, 1], { error: 'ValueError', says: 'a row without a real token has no mean' }, { error: 'ValueError', says: 'two lists of one length' }, { error: 'ValueError', says: 'two lists of one length' },
      { error: 'IndexError', says: 'list index out of range' }, { error: 'IndexError', says: 'list index out of range' }, 1, -1, 0, 8575, { error: 'ZeroDivisionError' }, { error: 'ZeroDivisionError' }, { error: 'ValueError', says: 'two lists of one length' }, ['first', 1], ['only', -1], [null, -2], 'near',
      { error: 'ZeroDivisionError' }],
    'a pad in the middle of a row is left out like one at its end; a row whose mask has no 1 is refused and is not given a vector of zeros; of two texts that are equally near the first is given; and a vector of zeros has no direction');
  assert.deepEqual([[0.125, 0.375, 0.625, 0.875, -0.125, -0.625, 1.125, 5 / 3, 0, -0.5, 12.5, 2.675, 0.8574929257125442, 30].map(twoPlaces), shown([0, 5 / 3]), shown([-0.5, 3]), shown([0.125, 0.625]), shown([12.5, -12.5]), shown([]), shown([1]), dot([4, 1], [6, 6]), dot([1, 2, 2], [2, 1, 2]),
    tried(() => dot([1], [1, 2])), unit([3, 4]), unit([3, 4], false), unit([-3, 4]), unit([5]), tried(() => unit([0, 0])), unit([0, 0], false), dotsOf([['a', [0, 2]], ['b', [4, 0]]], [1, 1], false), dotsOf([['a', [0, 2]], ['b', [4, 0]]], [1, 1], true).closest,
    dotsOf([['a', [0, 2]], ['b', [4, 0]], ['c', [3, 3]]], [1, 1], true).closest, tried(() => dotsOf([['a', [0, 0]]], [1, 1], true)), dotsOf([], [1, 1], true)],
    [['0.12', '0.38', '0.62', '0.88', '-0.12', '-0.62', '1.12', '1.67', '0.00', '-0.50', '12.50', '2.67', '0.86', '30.00'], '[ 0.00,  1.67]', '[-0.50,  3.00]', '[ 0.12,  0.62]', '[12.50, -12.50]', '[]', '[ 1.00]', 30, 8, { error: 'ValueError', says: 'two lists of one length' },
      [0.6, 0.8], [3, 4], [-0.6, 0.8], [1], { error: 'ValueError', says: 'a vector of zeros has no direction' }, [0, 0], { rows: [['a', 2, 2], ['b', 4, 4]], closest: 'b' }, 'a', 'c', { error: 'ValueError', says: 'a vector of zeros has no direction' }, { rows: [], closest: null }],
    'a number that ends exactly on a 5 after its second place goes to the even digit, as in Python: 0.125 is 0.12 and 0.375 is 0.38, also below zero; 3 and 4 with a length of one are 0.6 and 0.8; of two texts with the same dot product the first is the closest');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), some(0, 'pad', 'pads'), some(1, 'pad', 'pads'), some(2, 'pad', 'pads'), cell([5, 1]), cell([-2, 2]), cell([0.5, -9.9]), largest([['a', 2, 5], ['b', 4, 1], ['c', 4, 5]], 1),
    largest([['a', 2, 5], ['b', 4, 1], ['c', 4, 5]], 2), largest([['a', -3, 0.125]], 2), [0, 1, 2].map(rowY), [0, 1, 5].map(cellX), X_NOTE, ROWS, LINES, ROOM],
    ['', 'a', 'a and b', 'a, b and c', '0 pads', '1 pad', '2 pads', '5.0, 1.0', '-2.0, 2.0', '0.5, -9.9', ['b', '4.00'], ['a', '5.00'], ['a', '0.12'], [100, 156, 212], [160, 234, 530], 28,
      { head: 72, top: 100, pitch: 56, cell: 160, wide: 74, mask: 18, shipped: 620, rule: 760, box: 6, boxLeft: 12, boxUp: 7 }, { mask: 262, query: 280 }, { texts: [2, 3], name: 17, row: [1, 6], most: 9.9, places: 1 }],
    'the first of several texts with the largest product is named; a token vector is written with one place for each number');

  // Inputs that the picture refuses, each with the name of its error. Each is the lesson with one thing changed.
  const ROOM_ = '2 or 3 texts with names of 1 to 17 signs, each name once; each with a row of 1 to 6 vectors, all rows of one length, and a mask of that length whose ones stand first; a vector has 2 numbers from -9.9 to 9.9 with 1 place at most; where a mask has a 0 the row holds the vector of a pad';
  const REST_ = 'a query of 1 to 6 vectors; and for the practice variation 2 or 3 names with a vector each, and a query that is a vector';
  const text = (changes) => ({ batch: data.batch.map((line, place) => (place === 0 ? changes(line) : line)) });
  const token = (value) => text(([name, row, mask]) => [name, row.map((vector, spot) => (spot === 0 ? value : vector)), mask]);
  const practice = (changes) => ({ practice: { ...data.practice, ...changes } });
  const fourth = ['a fourth text', data.batch[0][1], data.batch[0][2]];
  for (const [given_, message] of [[{ pad: [-2, 2, 0] }, ROOM_], [{ pad: [-2] }, ROOM_], [{ pad: [10, 2] }, ROOM_], [{ pad: [-2, 0.05] }, ROOM_], [{ pad: ['-2', 2] }, ROOM_], [{ pad: null }, ROOM_], [{ pad: [-2, NaN] }, ROOM_], [{ pad: [-2.5, 2] }, ROOM_],
    [{ batch: data.batch.slice(0, 1) }, ROOM_], [{ batch: [...data.batch, fourth] }, ROOM_], [{ batch: [] }, ROOM_], [{ batch: null }, ROOM_], [{ batch: 'none' }, ROOM_], [{ batch: [null, null] }, ROOM_], [text(([name, row, mask]) => ['', row, mask]), ROOM_],
    [text(([name, row, mask]) => ['a name of 18 signs', row, mask]), ROOM_], [text(([name, row, mask]) => ['a "name"', row, mask]), ROOM_], [text(([name, row, mask]) => ['billing and plans', row, mask]), ROOM_], [text(([name, row, mask]) => [5, row, mask]), ROOM_], [text(([name, row, mask]) => [['a'], row, mask]), ROOM_], [text(([name, row, mask]) => [name, row, '110000']), ROOM_],
    [text(([name, row, mask]) => [name, [row[0], data.pad, row[1], data.pad, data.pad, data.pad], [1, 0, 1, 0, 0, 0]]), ROOM_], [text(([name, row, mask]) => [name, [data.pad, row[0], row[1], data.pad, data.pad, data.pad], [0, 1, 1, 0, 0, 0]]), ROOM_],
    [text(([name, row, mask]) => [name, row]), ROOM_], [text(([name, row, mask]) => [name, row, mask, 1]), ROOM_], [text(([name, row, mask]) => [name, row.slice(0, 5), mask.slice(0, 5)]), ROOM_], [text(([name, row, mask]) => [name, [], []]), ROOM_],
    [text(([name, row, mask]) => [name, 'none', mask]), ROOM_], [{ batch: data.batch.map(([name, row, mask]) => [name, [...row, data.pad], [...mask, 0]]) }, ROOM_], [token([5, 1, 0]), ROOM_], [token([5]), ROOM_], [token([10, 1]), ROOM_], [token([-10, 1]), ROOM_],
    [token([5.05, 1]), ROOM_], [token(['5', 1]), ROOM_], [token([5, null]), ROOM_], [token(null), ROOM_], [token([5, NaN]), ROOM_], [text(([name, row, mask]) => [name, row, mask.slice(0, 5)]), ROOM_], [text(([name, row, mask]) => [name, row, [...mask, 0]]), ROOM_],
    [text(([name, row, mask]) => [name, row, [2, 1, 0, 0, 0, 0]]), ROOM_], [text(([name, row, mask]) => [name, row, [true, true, false, false, false, false]]), ROOM_], [text(([name, row, mask]) => [name, row, [1, 0, 1, 0, 0, 0]]), ROOM_],
    [text(([name, row, mask]) => [name, row, [0, 1, 0, 0, 0, 0]]), ROOM_], [text(([name, row, mask]) => [name, row, 'none']), ROOM_], [text(([name, row, mask]) => [name, row, [1, 1, 0.5, 0, 0, 0]]), ROOM_], [text(([name, row, mask]) => [name, row, [1, 0, 0, 0, 0, 0]]), ROOM_],
    [text(([name, row, mask]) => [name, row.map((vector, spot) => (spot === 5 ? [-2, 2.5] : vector)), mask]), ROOM_], [text(([name, row, mask]) => [name, row.map((vector, spot) => (spot === 5 ? [-2.5, 2] : vector)), mask]), ROOM_], [{ query: [] }, REST_],
    [{ query: Array(7).fill([1, 1]) }, REST_], [{ query: null }, REST_], [{ query: [[1, 1, 1]] }, REST_], [{ query: [[1, 10]] }, REST_], [{ query: 'none' }, REST_], [{ practice: null }, REST_], [{ practice: undefined }, REST_], [practice({ vectors: data.practice.vectors.slice(0, 1) }), REST_],
    [practice({ vectors: [...data.practice.vectors, ['a fourth', [1, 1]]] }), REST_], [practice({ vectors: null }), REST_], [practice({ vectors: [['same', [1, 1]], ['same', [2, 2]]] }), REST_], [practice({ vectors: [['one', [1, 1]], ['two', [2, 2, 2]]] }), REST_],
    [practice({ vectors: [['one', [1, 1]], ['two', [2, 10]]] }), REST_], [practice({ vectors: [['one', [1, 1]], ['two', [2, 2], 0]] }), REST_], [practice({ vectors: [['one', [1, 1]], ['', [2, 2]]] }), REST_], [practice({ query: [4] }), REST_], [practice({ query: [4, 1, 0] }), REST_],
    [practice({ query: null }), REST_], [practice({ query: [4, 0.05] }), REST_]]) {
    assert.throws(() => buildTrace({ ...data, ...given_ }), named('ValueError', message), JSON.stringify(given_).slice(0, 160));
  }
  // What the room lets through and the functions refuse, each as Python refuses it: a row whose mask has no 1, a mean that is a vector of zeros, and a vector of zeros in the practice variation.
  assert.throws(() => buildTrace({ ...data, ...text(([name, row, mask]) => [name, row.map(() => data.pad), [0, 0, 0, 0, 0, 0]]) }), named('ValueError', 'a row without a real token has no mean'));
  assert.throws(() => buildTrace({ ...data, pad: [0, 0], batch: [['up', [[1, 0], [-1, 0]], [1, 1]], ['down', [[0, 1], [0, 1]], [1, 1]]] }), named('ZeroDivisionError', 'division by zero'), 'a mean of zeros has no direction for the cosine');
  assert.throws(() => buildTrace({ ...data, ...practice({ vectors: [['one', [1, 1]], ['two', [0, 0]]] }) }), named('ValueError', 'a vector of zeros has no direction'));
  const edge = buildTrace({ ...data, pad: [9.9, -9.9], batch: [['a', [[-9.9, 9.9]], [1]], ['a name of 17 sign', [[0.1, 0]], [1]]], query: Array(6).fill([9.9, 0.1]), practice: { vectors: [['x', [9.9, -9.9]], ['y', [0, 0.1]]], query: [-9.9, 9.9] } });
  assert.deepEqual([edge.longest, edge.texts.map((line) => line.name), edge.query.tokens.length, edge.practice.answer.closest, buildTrace({ ...data, ...practice({ vectors: [...data.practice.vectors.slice(0, 2)] }) }).practice.shipped.rows.length,
    buildTrace({ ...data, query: [[1, 0]] }).query.shown], [1, ['a', 'a name of 17 sign'], 6, 'y', 2, '[ 1.00,  0.00]'],
    'two texts with rows of one place, a name of 17 signs, numbers of 9.9 and minus 9.9, a query of six tokens or of one, and two vectors of the practice variation are inside the room');

  // Other inputs, on which the means fall another way, and what stands at the edge of the room.
  const two = other({ pad: [0, 0], batch: [['up', [[0, 2]], [1]], ['right', [[4, 0]], [1]]], query: [[1, 0], [3, 0]], practice: { vectors: [['up', [0, 2]], ['right', [4, 0]]], query: [1, 1] } });
  const mixed = other({ pad: [8, -8], batch: [['faq', [[0.5, 2.5], [0, 0], [0, 0], [0, 0]], [1, 1, 1, 1]], ['terms of use', [[-4, 2], [8, -8], [8, -8], [8, -8]], [1, 0, 0, 0]], ['refunds', [[3, 3], [1, 5], [8, -8], [8, -8]], [1, 1, 0, 0]]], query: [[-2, 1], [-2, 1], [-2, 1]],
    practice: { vectors: [['faq', [0, 3]], ['terms of use', [-4, 2]], ['refunds', [9, 0]]], query: [3, 4] } });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 262, 280, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced.practice.query, mixed.traced.practice.query, two.traced.practice.vectors, two.traced.pad], [[1, 1], [3, 4], [['up', [0, 2]], ['right', [4, 0]]], [0, 0]], 'the practice variation keeps its own query and its own vectors in the trace');
  assert.deepEqual([two.traced.longest, two.traced.texts.map((line) => [line.name, line.real, line.shown, line.cosines]), two.traced.query, two.traced.shipped, two.traced.rule, two.traced.practice.shipped, two.traced.practice.answer.closest, lines(two), two.words, table(end(two)),
    boxes(end(two)), [0.4, 0.5, 1.8, 1.9].map((seconds) => two.of(seconds).tokens), [0.4, 0.5, 3.5].map((seconds) => two.of(two.line.beats[1].start + seconds).pads), [0.4, 0.5, 1.8, 1.9].map((seconds) => two.of(two.line.beats[2].start + seconds).shipped),
    [0.4, 0.5, 1.8, 1.9].map((seconds) => two.of(two.line.beats[4].start + seconds).ruled)],
    [1, [['up', 1, ['[ 0.00,  2.00]', '[ 0.00,  2.00]'], [0, 0]], ['right', 1, ['[ 4.00,  0.00]', '[ 4.00,  0.00]'], [1, 1]]], { tokens: [[1, 0], [3, 0]], vector: [2, 0], shown: '[ 2.00,  0.00]' }, { closest: 'right', cosine: 1, text: '1.00', own: '1.00' },
      { closest: 'right', cosine: 1, text: '1.00' }, { rows: [['up', 2, 2], ['right', 4, 4]], closest: 'right' }, 'up',
      ['the query finds "right" as shipped, and "right" with the rule', MASK_LINE, 'the query has 2 tokens and is embedded alone, without pads: [ 2.00,  0.00]', 'practice: as kept the largest dot product is that of "right", 4.00',
        'practice: with a length of one it is that of "up", 0.71', 'as shipped: the closest text is "right", cosine 1.00; "right" has 1.00', 'with the rule: the closest text is "right", cosine 1.00', PRACTICE_LINE],
      ['2 texts go to the embedding model as one batch. The model writes a vector for every token, here of 2 numbers. The texts have 1 and 1 tokens.',
        'A batch is a table, so every row is filled up with pads to the 1 place of the longest text. The model writes a vector at a pad too, here 0.0, 0.0. 0 of 2 places hold a pad.',
        'As shipped the vector of a text is the mean of its whole row. "up" has 1 real token and 0 pads, so as shipped its vector is [ 0.00,  2.00].',
        'With a batch comes a mask: a 1 for each real token and a 0 for each pad. The rule takes the mean only where the mask is 1.',
        'With the rule "up" is [ 0.00,  2.00], the mean of its 1 real token. That is the vector it has alone, without pads. A row without pads has the same vector both ways.',
        'The query is embedded alone: [ 2.00,  0.00]. As shipped its closest text is "right", with a cosine of 1.00, and "right" has 1.00. With the rule the closest text is "right", with 1.00.',
        'Practice variation: an index often keeps vectors with a length of one, so that the dot product is the cosine. As kept the largest dot product is that of "right", 4.00. With a length of one it is that of "up", 0.71.'],
      [['text', 28, 72, DIM, 1], [HEAD_TOKENS, 160, 72, DIM, 1], ['as shipped', 608, 72, DIM, 1], ['the rule', 748, 72, DIM, 1], ['up', 28, 100, INK, 1], ['0.0, 2.0', 160, 100, INK, 1], ['1', 160, 118, GREEN, 1], ['[ 0.00,  2.00]', 620, 100, INK, 1], ['[ 0.00,  2.00]', 760, 100, GREEN, 1],
        ['right', 28, 156, INK, 1], ['4.0, 0.0', 160, 156, INK, 1], ['1', 160, 174, GREEN, 1], ['[ 4.00,  0.00]', 620, 156, INK, 1], ['[ 4.00,  0.00]', 760, 156, GREEN, 1], [MASK_LINE, 28, 262, GREEN, 1],
        ['the query has 2 tokens and is embedded alone, without pads: [ 2.00,  0.00]', 28, 280, INK, 1]],
      [[748, 93, 6, 6, GREEN, 1], [748, 149, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 0, 0], [0, 1, 1, 2], [0, 1, 1, 2]],
    'two texts of one token and no pad: the heading over the vectors never speaks of pads, both means are the same and no box is red; the query finds the same text both ways; and of two texts with the same dot product the practice variation names the first');
  assert.deepEqual([mixed.traced.texts.map((line) => [line.name, line.real, line.shown, line.cosines.map(twoPlaces)]), mixed.traced.query.shown, mixed.traced.shipped.closest, mixed.traced.shipped.text, mixed.traced.shipped.own, mixed.traced.rule.closest, mixed.traced.rule.text,
    mixed.traced.alone, mixed.traced.practice.shipped.closest, mixed.traced.practice.answer.closest, lines(mixed), mixed.words[0], mixed.words[1], mixed.words[2], mixed.words[4], mixed.words[5], mixed.words[6], table(end(mixed)).filter((entry) => entry[2] === 156 || entry[2] === 174),
    boxes(end(mixed)), table(end(mixed)).filter((entry) => entry[1] === 620).map((entry) => [entry[0], entry[3]])],
    [[['faq', 4, ['[ 0.12,  0.62]', '[ 0.12,  0.62]'], ['0.26', '0.26']], ['terms of use', 1, ['[ 5.00, -5.50]', '[-4.00,  2.00]'], ['-0.93', '1.00']], ['refunds', 2, ['[ 5.00, -2.00]', '[ 2.00,  4.00]'], ['-1.00', '0.00']]], '[-2.00,  1.00]', 'faq', '0.26', '-0.93',
      'terms of use', '1.00', [0.125, 0.625], 'refunds', 'faq',
      ['the query finds "faq" as shipped, and "terms of use" with the rule', MASK_LINE, 'the query has 3 tokens and is embedded alone, without pads: [-2.00,  1.00]', 'practice: as kept the largest dot product is that of "refunds", 27.00',
        'practice: with a length of one it is that of "faq", 0.80', 'as shipped: the closest text is "faq", cosine 0.26; "terms of use" has -0.93', 'with the rule: the closest text is "terms of use", cosine 1.00', PRACTICE_LINE],
      '3 texts go to the embedding model as one batch. The model writes a vector for every token, here of 2 numbers. The texts have 4, 1 and 2 tokens.',
      'A batch is a table, so every row is filled up with pads to the 4 places of the longest text. The model writes a vector at a pad too, here 8.0, -8.0. 5 of 12 places hold a pad.',
      'As shipped the vector of a text is the mean of its whole row. "terms of use" has 1 real token and 3 pads, so as shipped its vector is [ 5.00, -5.50].',
      'With the rule "terms of use" is [-4.00,  2.00], the mean of its 1 real token. That is the vector it has alone, without pads. A row without pads has the same vector both ways.',
      'The query is embedded alone: [-2.00,  1.00]. As shipped its closest text is "faq", with a cosine of 0.26, and "terms of use" has -0.93. With the rule the closest text is "terms of use", with 1.00.',
      'Practice variation: an index often keeps vectors with a length of one, so that the dot product is the cosine. As kept the largest dot product is that of "refunds", 27.00. With a length of one it is that of "faq", 0.80.',
      [['terms of use', 28, 156, INK, 1], ['-4.0, 2.0', 160, 156, INK, 1], ['1', 160, 174, GREEN, 1], ['8.0, -8.0', 234, 156, DIM, 1], ['0', 234, 174, DIM, 1], ['8.0, -8.0', 308, 156, DIM, 1], ['0', 308, 174, DIM, 1], ['8.0, -8.0', 382, 156, DIM, 1], ['0', 382, 174, DIM, 1],
        ['[ 5.00, -5.50]', 620, 156, RED, 1], ['[-4.00,  2.00]', 760, 156, GREEN, 1]],
      [[748, 93, 6, 6, GREEN, 1], [608, 149, 6, 6, RED, 1], [748, 149, 6, 6, GREEN, 1], [608, 205, 6, 6, RED, 1], [748, 205, 6, 6, GREEN, 1]], [['[ 0.12,  0.62]', INK], ['[ 5.00, -5.50]', RED], ['[ 5.00, -2.00]', RED]]],
    'the text with the fewest real tokens is the one that the captions follow, here the second; a mean of 0.125 is written 0.12, as Python writes it; the first text has no pad, so its mean as shipped is bright and has no box; and the query finds another text each way');
  // What stands at the edge of the room: three texts with names of 17 signs, rows of six places and numbers of 9.9 and minus 9.9.
  const names = ['a page of 17 sign', 'another long name', 'the third of them'];
  const far = [-9.9, -9.9];
  const wide = other({ pad: far, batch: [[names[0], Array(6).fill(far), [1, 1, 1, 1, 1, 1]], [names[1], [[9.9, 9.9], far, far, far, far, far], [1, 0, 0, 0, 0, 0]], [names[2], [[-9.9, 9.9], far, far, far, far, far], [1, 0, 0, 0, 0, 0]]], query: [[9.9, 9.9]],
    practice: { vectors: [[names[0], [9.9, 9.9]], [names[1], [-9.9, 9.9]], [names[2], [0.1, 0]]], query: [9.9, 9.9] } });
  const lastWide = end(wide);
  assert.deepEqual([names.map((name) => name.length), wide.traced.texts.map((line) => line.shown), wide.traced.shipped.closest, wide.traced.shipped.text, wide.traced.shipped.own, wide.traced.rule.closest, wide.traced.rule.text, lines(wide)[0], lines(wide)[3], lines(wide)[5],
    Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.filter((entry) => entry.y > 60 && entry.y < 240 && entry.x < 600).map(rightOf))), Math.round(530 + 10 * 6.3 * 1.1) < 608, Math.round(760 + 14 * 6.3 * 1.1),
    lastWide.written.length, lastWide.rects.length],
    [[17, 17, 17], [['[-9.90, -9.90]', '[-9.90, -9.90]'], ['[-6.60, -6.60]', '[ 9.90,  9.90]'], ['[-9.90, -6.60]', '[-9.90,  9.90]']], 'the third of them', '-0.98', '-1.00', 'another long name', '1.00',
      'the query finds "the third of them" as shipped, and "another long name" with the rule', 'practice: as kept the largest dot product is that of "a page of 17 sign", 196.02',
      'as shipped: the closest text is "the third of them", cosine -0.98; "another long name" has -1.00', true, 599, true, 857, 2 + 4 + 3 + 36 + 6 + 2 + 2 + 3 + 3, 2 + 3 + 3],
    'names of 17 signs and vectors of minus 9.9: the last vector of a row ends at 599, before the box of the mean as shipped at 608, and a mean ends at 857; every text stays inside the picture');
  for (const given_ of [two, mixed, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['tokens', 'pads', 'shipped', 'mask', 'rule', 'query', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['3 texts go to the embedding model as one batch. The model writes a vector for every token, here of 2 numbers. The texts have 2, 6 and 3 tokens.',
    'A batch is a table, so every row is filled up with pads to the 6 places of the longest text. The model writes a vector at a pad too, here -2.0, 2.0. 7 of 18 places hold a pad.',
    'As shipped the vector of a text is the mean of its whole row. "reset a password" has 2 real tokens and 4 pads, so as shipped its vector is [ 0.00,  1.67].',
    'With a batch comes a mask: a 1 for each real token and a 0 for each pad. The rule takes the mean only where the mask is 1.',
    'With the rule "reset a password" is [ 4.00,  1.00], the mean of its 2 real tokens. That is the vector it has alone, without pads. A row without pads has the same vector both ways.',
    'The query is embedded alone: [ 4.00,  1.00]. As shipped its closest text is "billing and plans", with a cosine of 0.86, and "reset a password" has 0.24. With the rule the closest text is "reset a password", with 1.00.',
    'Practice variation: an index often keeps vectors with a length of one, so that the dot product is the cosine. As kept the largest dot product is that of "billing and plans", 30.00. With a length of one it is that of "reset a password", 1.00.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const first = trace.texts[0];
  assert.equal(output, `${'text'.padEnd(19)}${'real'.padStart(4)}${'row'.padStart(5)}  ${'as shipped'.padEnd(16)}with the rule\n${trace.texts.map((line) => `${line.name.padEnd(19)}${String(line.real).padStart(4)}${String(line.mask.length).padStart(5)}  ${line.shown[0].padEnd(16)}${line.shown[1]}\n`).join('')
  }\nthe query, embedded alone: ${trace.query.shown}\nas shipped: the closest text is "${trace.shipped.closest}", cosine ${trace.shipped.text}; "${trace.rule.closest}" has ${trace.shipped.own}\nwith the rule: the closest text is "${trace.rule.closest}", cosine ${trace.rule.text}\n"${
    first.name}" alone, without pads: ${shown(trace.alone)}, as with the rule in the batch\nOK\n`);
  for (const printed of ['reset a password      2    6  [ 0.00,  1.67]  [ 4.00,  1.00]\n', 'export your data      3    6  [-0.50,  3.00]  [ 1.00,  4.00]\n',
    '\nthe query, embedded alone: [ 4.00,  1.00]\nas shipped: the closest text is "billing and plans", cosine 0.86; "reset a password" has 0.24\nwith the rule: the closest text is "reset a password", cosine 1.00\n']) {
    assert.ok(output.includes(printed), printed);
  }
  assert.equal(practiceOutput, `${trace.practice.answer.rows.map(([name, plain, found]) => `${name.padEnd(19)}${twoPlaces(plain).padStart(6)} as kept, ${twoPlaces(found)} with a length of one\n`).join('')}the closest text by dot product: ${trace.practice.answer.closest}\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(0, 4), ['reset a password    17.00 as kept, 1.00 with a length of one', 'billing and plans   30.00 as kept, 0.86 with a length of one', 'export your data     8.00 as kept, 0.47 with a length of one',
    'the closest text by dot product: reset a password']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tokens of the three texts come one after the other, then the pads that fill every row, and then the mean of each whole row', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['text', 28, 72, DIM, 1], [HEAD_TOKENS, 160, 72, DIM, 1]], [], 0], 'at first the heading is there, and two headings of the texts');
  const some_ = still(at('tokens', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0, 3.1].map((seconds) => scene(at('tokens', seconds)).tokens), table(some_), boxes(some_), table(some_).slice(2)],
    [[0, 1, 1, 2, 3, 3, 10, 11, 11], wantedTable({ tokens: 3 }), [], [['reset a password', 28, 100, INK, 1], ['5.0, 1.0', 160, 100, INK, 1], ['3.0, 1.0', 234, 100, INK, 1], ['billing and plans', 28, 156, INK, 1], ['2.0, 4.0', 160, 156, INK, 1]]],
    'after 1.1 seconds three token vectors are there: the two of the first text and the first of the second, whose name comes with it');
  const all = drawn(endOf('tokens'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[2] === 212).map((entry) => [entry[0], entry[1]]), table(all).filter((entry) => entry[3] === DIM && entry[2] > 72).length],
    [wantedTable({ tokens: 11 }), [], [['export your data', 28], ['0.0, 5.0', 160], ['2.0, 3.0', 234], ['1.0, 4.0', 308]], 0], 'eleven token vectors: two, six and three, and no pad yet');
  const padded = still(at('pads', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.1, 1.2, 2.7, 2.8, 2.9, 3.0].map((seconds) => scene(at('pads', seconds)).pads), table(padded), boxes(padded), table(padded).filter((entry) => entry[3] === DIM && entry[2] > 72), table(padded)[1]],
    [[0, 1, 1, 2, 2, 2, 6, 7, 7, 7], wantedTable({ tokens: 11, pads: 2 }), [], [[PAD_, 308, 100, DIM, 1], [PAD_, 382, 100, DIM, 1]], [HEAD_ROW, 160, 72, DIM, 1]],
    'the first row is filled up from its third place on with the vector of a pad, dim; with the first pad the heading over the vectors speaks of pads');
  const pads = drawn(endOf('pads'));
  assert.deepEqual([table(pads), boxes(pads), table(pads).filter((entry) => entry[0] === PAD_).map((entry) => [entry[1], entry[2]]), table(pads).filter((entry) => entry[2] === 156).length],
    [wantedTable({ tokens: 11, pads: 7 }), [], [[308, 100], [382, 100], [456, 100], [530, 100], [382, 212], [456, 212], [530, 212]], 7], 'seven pads: four in the first row and three in the third; the second row, the longest, has none');
  const state = { tokens: 11, pads: 7 };
  const mean = still(at('shipped', 1.4));
  assert.deepEqual([[0.4, 0.5, 1.3, 1.4, 2.2, 2.3].map((seconds) => scene(at('shipped', seconds)).shipped), table(mean), boxes(mean), table(mean).filter((entry) => entry[1] === 620 || entry[1] === 608)],
    [[0, 1, 1, 2, 2, 3], wantedTable({ ...state, shipped: 2 }), wantedBoxes({ shipped: 2 }), [['as shipped', 608, 72, DIM, 1], ['[ 0.00,  1.67]', 620, 100, RED, 1], ['[ 3.00,  3.00]', 620, 156, INK, 1]]],
    'the mean of the first row is 0.00 and 1.67, in red with a red box, since it is not the mean of the two real tokens; the mean of the second row, which has no pad, is bright');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped).map((box) => box[1] + 7), results(shipped).length], [wantedTable({ ...state, shipped: 3 }), wantedBoxes({ shipped: 3 }), [100, 212], 0], 'two red boxes, before the means of the two rows that have pads');
  assert.deepEqual([28 + 17 * 6.3 * 1.1 < 160, 160 + 9 * 6.3 * 1.1 < 234, 530 + 9 * 6.3 * 1.1 < 608, 620 + 14 * 6.3 * 1.1 < 748, 760 + 14 * 6.3 * 1.1 < W, 620 - 12, 760 - 12, 160 + 41 * 6.3 * 1.1 < 608, 212 + 18 + 3 < 262 - 8, 280 + 3 < 342 - 8, 72 + 3 < 100 - 8,
    50 + 3 < 72 - 8, 100 + 18 + 3 < 156 - 8], [true, true, true, true, true, 608, 748, true, true, true, true, true, true],
    'every column ends before the next begins, a mask stands between its row and the next, and the two lines under the texts stand between the last mask and the practice variation');
});

test('the mask comes under every vector, the rule takes the mean where it is 1, and the query finds another text each way', () => {
  const before = { tokens: 11, pads: 7, shipped: 3 };
  const masked = drawn(endOf('mask'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('mask', seconds)).maskDigits * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('mask', seconds)).maskLine * 100)),
    table(still(at('mask', 0.65))).filter((entry) => entry[2] === 118).map((entry) => [entry[0], entry[1], entry[3], entry[4]]), table(still(at('mask', 1.85))).slice(-1), table(masked), boxes(masked), table(masked).filter((entry) => entry[2] === 230).map((entry) => entry[0]),
    table(masked).filter((entry) => entry[0] === '1').length, table(masked).filter((entry) => entry[0] === '0').length, table(drawn(at('mask', 0.3))).filter((entry) => entry[0] === '1' || entry[0] === '0').length],
    [[0, 50, 100], [0, 50, 100], [['1', 160, GREEN, 0.5], ['1', 234, GREEN, 0.5], ['0', 308, DIM, 0.5], ['0', 382, DIM, 0.5], ['0', 456, DIM, 0.5], ['0', 530, DIM, 0.5]], [[MASK_LINE, 28, 262, GREEN, 0.5]], wantedTable({ ...before, maskDigits: 1, maskLine: 1 }), wantedBoxes(before),
      ['1', '1', '1', '0', '0', '0'], 11, 7, 0],
    'under every vector comes its place in the mask, a 1 in green under a real token and a 0 under a pad: eleven ones and seven zeros; then the sentence about the mask, in green');
  const ready = { ...before, maskDigits: 1, maskLine: 1 };
  const ruled_ = still(at('rule', 1.4));
  assert.deepEqual([[0.4, 0.5, 1.3, 1.4, 2.2, 2.3].map((seconds) => scene(at('rule', seconds)).ruled), table(ruled_), boxes(ruled_), table(ruled_).filter((entry) => entry[1] === 760 || entry[1] === 748), boxes(ruled_).filter((box) => box[4] === GREEN)],
    [[0, 1, 1, 2, 2, 3], wantedTable({ ...ready, ruled: 2 }), wantedBoxes({ ...before, ruled: 2 }), [['the rule', 748, 72, DIM, 1], ['[ 4.00,  1.00]', 760, 100, GREEN, 1], ['[ 3.00,  3.00]', 760, 156, GREEN, 1]], [[748, 93, 6, 6, GREEN, 1], [748, 149, 6, 6, GREEN, 1]]],
    'with the rule the first text is 4.00 and 1.00, in green with a green box; the second, which has no pad, is 3.00 and 3.00 both ways');
  const ruled = drawn(endOf('rule'));
  const done = { ...ready, ruled: 3 };
  assert.deepEqual([table(ruled), boxes(ruled), boxes(ruled).filter((box) => box[4] === GREEN).length, table(ruled).filter((entry) => entry[1] === 760).map((entry) => entry[0])],
    [wantedTable(done), wantedBoxes({ ...before, ruled: 3 }), 3, ['[ 4.00,  1.00]', '[ 3.00,  3.00]', '[ 1.00,  4.00]']], 'three green boxes, one before the mean of each text');
  const asked = drawn(endOf('query'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('query', seconds)).queryLine * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('query', seconds)).oldResult * 100)), [2.75, 3.05, 3.35].map((seconds) => Math.round(scene(at('query', seconds)).newResult * 100)),
    table(still(at('query', 0.65))).slice(-1), results(drawn(at('query', 1.85))).map((entry) => [entry.text, four(entry.alpha)]), results(drawn(at('query', 3.05))).map((entry) => [entry.text, four(entry.alpha)]), results(drawn(at('query', 1.5))).length,
    results(asked).map((entry) => [entry.text, entry.x, entry.y, entry.color]), asked.written.filter((entry) => entry.color === AMBER).length, table(asked), boxes(asked)],
    [[0, 50, 100], [0, 50, 100], [0, 50, 100], [[QUERY_LINE, 28, 280, INK, 0.5]], [[OLD_LINE, 0.5]], [[OLD_LINE, 1], [NEW_LINE, 0.5]], 0, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable({ ...done, queryLine: 1 }), wantedBoxes({ ...before, ruled: 3 })],
    'the query comes under the sentence about the mask, then the result as shipped in red, and then the result of the rule in green under it');
});

test('the practice variation has two lines in amber, with the text of the largest dot product each way, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_UNIT, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'as kept the largest dot product is that of billing and plans, 30.00; with a length of one it is that of reset a password, 1.00');
});

test('the steps come in order: the tokens, the pads, the means as shipped, the mask, the means of the rule, the query with the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([[now.tokens, 11], [now.pads, 7], [now.shipped, 3], [now.ruled, 3]].every(([value, most]) => Number.isInteger(value) && value >= 0 && value <= most), where_);
    assert.ok([now.maskDigits, now.maskLine, now.queryLine, now.oldResult, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.pads > 0) assert.equal(now.tokens, 11, where_);
    if (now.shipped > 0) assert.equal(now.pads, 7, where_);
    if (now.maskDigits > 0) assert.equal(now.shipped, 3, where_);
    if (now.maskLine > 0) assert.equal(now.maskDigits, 1, where_);
    if (now.ruled > 0) assert.equal(now.maskLine, 1, where_);
    if (now.queryLine > 0) assert.equal(now.ruled, 3, where_);
    if (now.oldResult > 0) assert.equal(now.queryLine, 1, where_);
    if (now.newResult > 0) assert.equal(now.oldResult, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['tokens', 0.47, 'tokens'], ['pads', 0.47, 'pads'], ['shipped', 0.47, 'shipped'], ['mask', 0.4, 'maskDigits'], ['mask', 1.6, 'maskLine'], ['rule', 0.47, 'ruled'], ['query', 0.4, 'queryLine'], ['query', 1.6, 'oldResult'], ['query', 2.8, 'newResult'],
    ['practice', 0.4, 'practiceLine'], ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('tokens', seconds)).tokens), [3.1, 3.2].map((seconds) => scene(at('pads', seconds)).pads), [3.1, 3.2].map((seconds) => scene(at('shipped', seconds)).shipped), [3.1, 3.2].map((seconds) => scene(at('rule', seconds)).ruled)],
    [[11, 11], [7, 7], [3, 3], [3, 3]], 'the tokens and the pads take 2.71 seconds to come, and the three means of each kind 2.7');
  // At every moment the picture agrees with itself: the texts, their vectors, the mask, the means, the boxes, the two lines under them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = still(t);
    const moving = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(moving.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual([meeting(picture), meeting(moving)], [[], []], where_);
    assert.ok(moving.written.filter((entry) => entry.y === 451 || entry.y < 60 || (entry.y > 60 && entry.y < 220 && !/^[01]$/.test(entry.text))).every((entry) => entry.alpha === 1)
      && moving.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, also while it moves, ${where_}`);
  }
});

test('the final scene holds the three texts with their rows, masks and means, the two lines under them, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'tokens', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.tokens, now.pads, now.shipped, now.maskDigits, now.maskLine, now.ruled, now.queryLine, now.oldResult, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [11, 7, 3, 1, 1, 3, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  said.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['beginPath', 'fill', 'fillRect', 'fillText', 'rect', 'stroke'], 'boxes and texts, and the lines and rings of the motion');
  const saidAll = said.map((entry) => entry.text);
  for (const words of [TITLE, SECOND, 'text', HEAD_ROW, 'as shipped', 'the rule', ...TEXTS.map((line) => line.name), ...TEXTS.flatMap((line) => line.cells), ...TEXTS.map((line) => line.shipped), ...TEXTS.map((line) => line.rule), '1', '0', MASK_LINE, QUERY_LINE, PRACTICE, PRACTICE_UNIT, OLD_LINE,
    NEW_LINE, PRACTICE_LINE, 'as shipped: the mean of the whole row', 'the rule: the mean of the real tokens', 'practice']) assert.ok(saidAll.includes(words), words);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; four headings; three names; eighteen vectors, each with its place in the mask; three means as shipped and three by the rule; the two lines under the texts; two lines of the practice variation, three results, and
  // three labels of the key of the picture. Every box: two red ones, three green ones, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 4 + 3 + 36 + 6 + 2 + 2 + 3 + 3, last.rects.length, 2 + 3 + 3], [61, 61, 8, 8]);
  const full = { tokens: 11, pads: 7, shipped: 3, maskDigits: 1, maskLine: 1, ruled: 3, queryLine: 1 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_UNIT, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the mean of the whole row', 55, DIM], ['the rule: the mean of the real tokens', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 37 * 6.3 * 1.1 < 778, 55 + 37 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[2] - item.box[0] > 8 && item.box[3] - item.box[1] > 8
    && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6)
    && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([, drawn]) => own(drawn)).filter(Boolean);
  const widths = items.map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  const alphas = items.filter((item) => within(item.box[2] - item.box[0], box[2])).map((item) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// The rings drawn in a step, each once, by colour and centre.
const ringsOf = (frames) => new Set(frames.flatMap(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0)
  .map((item) => `${item.color} ${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));
// A line drawn out under the vectors a mean takes, a filled bar 2 high and 5 under the row: it grows from the left
// to its full width, holds, and then fades. Gives when it was first drawn, when it was whole, and when it was last drawn.
const swept = (frames, color, line, what) => {
  const [x, y, wide, high] = line;
  const items = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'fill' && item.color === color && within(item.box[0], x) && within(item.box[1], y) && within(item.box[3], y + high))]).filter(([, item]) => item);
  assert.ok(items.length > 0, `${what} is drawn`);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  oneWay(widths, `${what}, growing`);
  assert.ok(howMany(widths) >= 5 && widths[0] < wide / 4 && within(widths.at(-1), wide), `${what} grows to its full ${wide} px`);
  const whole = items.find(([, item]) => within(item.box[2] - item.box[0], wide));
  assert.ok(items.filter(([t]) => t < whole[0]).every(([, item]) => item.alpha === 1), `${what} is drawn in full while it grows`);
  const alphas = items.filter(([t]) => t >= whole[0]).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1 && howMany(alphas) >= 5, `${what} fades once it is whole`);
  return [items[0][0], whole[0], items.at(-1)[0]];
};
// Worked out apart from the model: a text is 6.3 px a character; the line under the first `upTo` vectors of a row runs
// from the first vector to the end of the last; a ring on the pads of a row holds them with their zeros; a ring on a
// mean holds its text.
const wide_ = (words) => Math.ceil(words.length * 6.3);
const lineUnder = (text, place, upTo) => [CX(0), Y(place) + 5, CX(upTo - 1) + wide_(text.cells[upTo - 1]) - CX(0), 2];
const realOf = (text) => text.mask.filter((keep) => keep === 1).length;
const padsAt = (text, place) => [CX(realOf(text)) - 5, Y(place) - 12, CX(5) + wide_(text.cells[5]) + 10 - CX(realOf(text)), 12 + 18 + 4];
const meanAt = (words, x, y) => [x - 3, y - 11, wide_(words) + 6, 15];
// The vectors in the order the batch fills them: every text's tokens, and then every row's pads.
const spots = (keep) => TEXTS.flatMap((text, place) => text.cells.map((words, spot) => ({ words, spot, place })).filter(({ spot, place: row }) => TEXTS[row].mask[spot] === keep));
const TOKENS = spots(1);
const PADS = spots(0);

test('the tokens come one after another through the batch: each vector drops into place, and a text\'s name drops in with its first token', () => {
  const frames = framesOf(beatOf('tokens'));
  const came = TOKENS.map(({ words, spot, place }) => settles(frames, (item) => item.text === words && item.x === CX(spot) && item.y <= Y(place) && item.y >= Y(place) - DROP, Y(place), `token ${spot + 1} of "${TEXTS[place].name}"`));
  oneWay(came, 'the tokens, in the order of the batch');
  assert.equal(howMany(came), 11);
  assert.ok(came[0] > beatOf('tokens').start + 0.4, 'the first token comes once the heading has been read');
  TEXTS.forEach((text, place) => {
    const named = settles(frames, (item) => item.text === text.name && item.x === 28, Y(place), `the name "${text.name}"`);
    assert.ok(within(named, came[TOKENS.findIndex((token) => token.place === place)]), `the name "${text.name}" drops in with its first token`);
  });
});

test('the pads come one after another, dim: each drops into place, the first row and then the third, while every token stays where it is', () => {
  const frames = framesOf(beatOf('pads'));
  const came = PADS.map(({ words, spot, place }) => settles(frames, (item) => item.text === words && item.x === CX(spot) && item.color === DIM && item.y <= Y(place) && item.y >= Y(place) - DROP, Y(place), `pad ${spot + 1} of "${TEXTS[place].name}"`));
  oneWay(came, 'the pads, row by row');
  assert.equal(howMany(came), 7);
  for (const [, drawn] of frames) assert.ok(TOKENS.every(({ words, spot, place }) => drawn.texts.some((item) => item.text === words && item.x === CX(spot) && item.y === Y(place))), 'every token stays in its place');
});

test('as shipped: a red line is drawn out under the whole row, pads and all, then the mean of the row drops in, with its red box when it is not the mean of the rule; the line fades once the mean is in place', () => {
  const frames = framesOf(beatOf('shipped'));
  const times = TEXTS.map((text, place) => {
    const [first, whole, last] = swept(frames, RED, lineUnder(text, place, 6), `the red line under the row of "${text.name}"`);
    const came = settles(frames, (item) => item.text === text.shipped && item.x === 620, Y(place), `the mean of "${text.name}" as shipped`);
    assert.ok(came >= whole - 1e-9 && came - whole <= 0.05 && last > came, `the mean of "${text.name}" comes as its line is whole, and the line fades after`);
    for (const [, drawn] of frames) {
      const mean = drawn.texts.find((item) => item.text === text.shipped && item.x === 620);
      if (mean) assert.equal(drawn.rects.filter((rect) => rect.color === RED && rect.x === 608 && rect.w === 6 && within(rect.y, mean.y - 7, 1e-6)).length, text.same ? 0 : 1, `the red box of "${text.name}" moves with its mean`);
    }
    return [first, came];
  });
  oneWay(times.flat(), 'the lines and the means, from the top');
  assert.ok(lineUnder(TEXTS[0], 0, 6)[2] === 530 + 57 - 160 && lineUnder(TEXTS[1], 1, 6)[2] === 530 + 51 - 160, 'a line as shipped runs under all six vectors, the pads too');
});

test('the mask: its digits drop in under every vector, the sentence about it rises in, and then a ring closes on the pads of each row that has them, from the top', () => {
  const frames = framesOf(beatOf('mask'));
  const digits = TEXTS.flatMap((text, place) => text.mask.map((keep, spot) => settles(frames, (item) => item.text === String(keep) && item.x === CX(spot) && item.y <= Y(place) + 18 && item.y >= Y(place) + 18 - DROP, Y(place) + 18,
    `the mask under vector ${spot + 1} of "${text.name}"`, false, 0.6)));
  assert.equal(howMany(digits), 1, 'the digits come all at once');
  const said = settles(frames, (item) => item.text === MASK_LINE, 262, 'the sentence about the mask', true, 0.6);
  assert.ok(said > digits[0], 'the sentence comes after the digits');
  const ringed = TEXTS.map((text, place) => [text, place]).filter(([text]) => text.mask.includes(0)).map(([text, place]) => closesOn(frames, DIM, padsAt(text, place), `the pads of "${text.name}"`));
  assert.ok(ringed.length === 2 && ringed[0] > said && ringed[1] > ringed[0], 'a ring on the pads of the first row and then of the third, once the sentence is said');
  assert.equal(ringsOf(frames).size, 2, 'a ring on each row with pads, and none on the row that has none');
  const [px, py, pw, ph] = padsAt(TEXTS[0], 0);
  assert.ok(px < CX(2) && px > CX(1) + wide_(TEXTS[0].cells[1]) && px + pw > CX(5) + wide_(PAD_) && px + pw < 608 && py < Y(0) - 9 && py + ph > Y(0) + 18 + 2 && py + ph < Y(1) - 9,
    'a ring holds the pads with their zeros, and nothing of the real tokens, of the means, or of the next row');
});

test('the rule: a green line is drawn out under the real tokens only, then the mean of the rule drops in with its green box; the line fades once the mean is in place', () => {
  const frames = framesOf(beatOf('rule'));
  const times = TEXTS.map((text, place) => {
    const [first, whole, last] = swept(frames, GREEN, lineUnder(text, place, realOf(text)), `the green line under the tokens of "${text.name}"`);
    const came = settles(frames, (item) => item.text === text.rule && item.x === 760, Y(place), `the mean of "${text.name}" by the rule`);
    assert.ok(came >= whole - 1e-9 && came - whole <= 0.05 && last > came, `the mean of "${text.name}" comes as its line is whole, and the line fades after`);
    for (const [, drawn] of frames) {
      const mean = drawn.texts.find((item) => item.text === text.rule && item.x === 760);
      if (mean) assert.equal(drawn.rects.filter((rect) => rect.color === GREEN && rect.x === 748 && rect.w === 6 && within(rect.y, mean.y - 7, 1e-6)).length, 1, `the green box of "${text.name}" moves with its mean`);
    }
    return [first, came];
  });
  oneWay(times.flat(), 'the lines and the means, from the top');
  assert.deepEqual(TEXTS.map((text, place) => lineUnder(text, place, realOf(text))[2]), [234 + 51 - 160, 530 + 51 - 160, 308 + 51 - 160], 'a line of the rule ends at the last real token: the second, the sixth and the third');
  assert.equal(frames.filter(([, drawn]) => drawn.paths.some((item) => item.kind === 'fill' && item.color === RED)).length, 0, 'no red line in this step');
});

test('the query: its line rises in, then the result as shipped rises in and a red ring closes on the mean as shipped it finds, then the result of the rule and a green ring on the mean of the rule it finds', () => {
  const frames = framesOf(beatOf('query'));
  const asked = settles(frames, (item) => item.text === QUERY_LINE, 280, 'the query', true, 0.6);
  const old = settles(frames, (item) => item.text === OLD_LINE, 386, 'the result as shipped', true, 0.6);
  const fresh = settles(frames, (item) => item.text === NEW_LINE, 404, 'the result of the rule', true, 0.6);
  const wrong = closesOn(frames, RED, meanAt(TEXTS[1].shipped, 620, Y(1)), 'the mean of "billing and plans" as shipped');
  const right = closesOn(frames, GREEN, meanAt(TEXTS[0].rule, 760, Y(0)), 'the mean of "reset a password" by the rule');
  assert.ok(asked < old && old < wrong && wrong < fresh && fresh < right, 'the query, then each result with its ring');
  assert.equal(ringsOf(frames).size, 2, 'one ring for each result');
  const [mx, my, mw, mh] = meanAt(TEXTS[0].rule, 760, Y(0));
  assert.ok(mx < 760 && mx > 748 + 6 && mx + mw > 760 + TEXTS[0].rule.length * 6.3 && mx + mw < W && my < Y(0) - 9 && my + mh > Y(0) + 2 && my + mh < Y(0) + 18 - 8,
    'a ring holds the text of its mean, and not its box or the mask under it');
});

test('the practice lines drop in together and their result rises in; every ring and line has gone and every part is in place before its step ends', () => {
  const frames = framesOf(beatOf('practice'));
  const lines = [[PRACTICE, 342], [PRACTICE_UNIT, 364]].map(([words, y]) => settles(frames, (item) => item.text === words, y, `the practice line at ${y}`, false, 0.6));
  assert.ok(within(lines[0], lines[1]), 'the two practice lines come together');
  assert.ok(settles(frames, (item) => item.text === PRACTICE_LINE, 422, 'the practice result', true, 0.6) > lines[0]);
  for (const beat of timeline.beats) {
    const { motion } = scene(beat.start + beat.duration - 1e-6);
    assert.deepEqual(motion.rings, [], `no ring at the end of ${beat.kind}`);
    assert.ok([...motion.sweeps.shipped, ...motion.sweeps.rule].every((sweep) => sweep === null), `no line under a row at the end of ${beat.kind}`);
    const values = [...motion.tokens, ...motion.pads, ...motion.shipped, ...motion.ruled, ...Object.values(motion.lines)];
    assert.ok(values.length === 11 + 7 + 3 + 3 + 7 && values.every((value) => value === 0 || value === 1), `every part is in place at the end of ${beat.kind}`);
  }
});
