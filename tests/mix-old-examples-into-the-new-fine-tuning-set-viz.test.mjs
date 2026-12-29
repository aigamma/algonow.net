// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, whole, rest, score, trained, misread, mixed, tuned, placeIn, numbers, nine, several, signed, joined, right, withWord, lost, moved, yOf, lengthOf, short, stripFrom, X_NOTE, ROWS, W, H, STEP_MS,
  DROP, CLOSE_IN, CHAR, linesOf, wordIn, barOf, boxAt, isWrong, countOf } from '../scenarios/mix-old-examples-into-the-new-fine-tuning-set/visuals/oldAndNewModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/mix-old-examples-into-the-new-fine-tuning-set/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
// The picture at rest at a moment, as the still picture draws it: every part that is there in its place, and no ring. The tests at the end of this file hold the motion.
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// The lesson, written out here: six old tickets and six new ones, each with a 1 for billing or a 0 for shipping.
const OLD = [['refund my order', 1], ['track my parcel', 0], ['refund please', 1], ['parcel is late', 0], ['card charged twice', 1], ['where is the parcel', 0]];
const NEW = [['go refund parcel is late', 0], ['go invoice is wrong', 1], ['go refund not arrived', 0], ['go where is my refund', 0], ['go invoice missing', 1], ['go refund parcel please', 0]];
const TICKETS = [...OLD, ...NEW];
// What Python found for the three models: the scores of the twelve tickets, and the tickets on the wrong side.
const SCORES = expected.models.map((model) => model.scores);
const WRONG = [[7, 8, 9, 11], [0, 2], []];
const MIX = ['new', 'new', 'old', 'new', 'new', 'old', 'new', 'new', 'old'];
// Places in the picture, worked out here. A row is 16 high and the first stands at 114, so the last of twelve stands
// at 290. The lines of the three columns stand at 380, 570 and 760. A score of 1 is 12 long, and no bar is longer
// than 60: a bar to the right begins one past its line, and a bar to the left ends at it. The boxes of a round are
// 8 wide and 3 apart, at 300, and stand in the middle of their column: six of them begin 32 left of the line and
// nine of them 48.
const ZERO = [380, 570, 760];
const COLORS = [DIM, RED, GREEN];
const Y = (row) => 114 + 16 * row;
const LENGTH = (value) => Math.round(12 * Math.max(-5, Math.min(5, value)));
const TITLE = '6 old tickets and 6 new ones: as shipped 2 old tickets are misread, and with the rule 0';
const SECOND = 'a bar is the score that a model gives a ticket: right of its line the ticket is read as billing, left of it as shipping';
const NAMES = ['trained on the old', 'as shipped: new alone', 'the rule: mixed'];
const COUNTS = ['old 6 of 6, new 2 of 6', 'old 4 of 6, new 6 of 6', 'old 6 of 6, new 6 of 6'];
const WEIGHTS = ['+1.48', '-0.68', '+0.13'];
const PRACTICE = 'practice: 12 old tickets; as shipped every round mixes in 1, 2 and 3, and the model misreads 1';
const PRACTICE_TURN = 'practice: in turn, the rounds mix in 1 2 3, then 4 5 6, then 7 8 9, then 10 11 12; the model misreads 0';
const SHIPPED_LINE = 'as shipped: 4 of 6 old tickets read rightly; the weight of refund went from +1.48 to -0.68';
const RULE_LINE = 'with the rule: 6 of 6 old tickets and 6 of 6 new ones read rightly, for 9 examples a round where there were 6';
const PRACTICE_LINE = 'practice: each round takes up the old tickets where the last one stopped, so that every old ticket has its turn';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts and the boxes of the table: the heads, the tickets, the columns of the models, and the boxes of a round.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 312).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the table must hold for a state of the scene, in the order in which it is drawn. A column has begun when its
// model has scored a ticket, or, for the second and the third, when the boxes of its round have begun.
const begun = (now) => [(now.before ?? 0) > 0, Boolean(now.round), (now.mix ?? 0) > 0];
const shownOf = (now) => [now.before ?? 0, now.shipped ?? 0, now.rule ?? 0];
const wantedTable = (now) => [['ticket', 60, 80, DIM, 'left'], ['kind', 232, 80, DIM, 'left'],
  ...TICKETS.slice(0, now.tickets).flatMap(([text, label], row) => [[row < 6 ? 'old' : 'new', 28, Y(row), DIM, 'left'], [text, 60, Y(row), INK, 'left'], [label === 1 ? 'billing' : 'shipping', 232, Y(row), DIM, 'left']]),
  ...[0, 1, 2].flatMap((column) => (begun(now)[column] ? [[NAMES[column], ZERO[column], 66, column === 0 ? INK : COLORS[column], 'center'], ['shipping', ZERO[column] - 6, 96, DIM, 'right'], ['billing', ZERO[column] + 6, 96, DIM, 'left'],
    ...(shownOf(now)[column] === 12 ? [[COUNTS[column], ZERO[column], 80, INK, 'center']] : []), ...WRONG[column].filter((row) => row < shownOf(now)[column]).map((row) => ['wrong', ZERO[column] + 66, Y(row), column === 0 ? INK : COLORS[column], 'left'])] : [])),
  ...((now.before ?? 0) > 0 ? [['a round of training', 28, 308, DIM, 'left']] : [])];
const wantedBoxes = (now) => [...[0, 1, 2].flatMap((column) => (begun(now)[column] ? [[ZERO[column], 102, 1, 192, DIM],
  ...SCORES[column].slice(0, shownOf(now)[column]).map((value, row) => (LENGTH(value) < 0 ? [ZERO[column] + LENGTH(value), Y(row) - 8, -LENGTH(value), 8, COLORS[column]] : [ZERO[column] + 1, Y(row) - 8, LENGTH(value), 8, COLORS[column]]))] : [])),
  ...(begun(now)[0] ? [0, 1, 2, 3, 4, 5].map((place) => [348 + 11 * place, 300, 8, 8, DIM]) : []), ...(begun(now)[1] ? [0, 1, 2, 3, 4, 5].map((place) => [538 + 11 * place, 300, 8, 8, RED]) : []),
  ...MIX.slice(0, now.mix ?? 0).map((from_, place) => [712 + 11 * place, 300, 8, 8, from_ === 'old' ? DIM : GREEN])];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [leftOf(entry), rightOf(entry), entry.text]).sort((one, other_) => one[0] - other_[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const rounded = (weights) => Object.fromEntries([...weights].map(([word, weight]) => [word, Math.round(weight * 10000) / 10000]));
const sigmoid = (value) => 1 / (1 + Math.exp(-value));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.old, trace.new, trace.rounds, trace.rate, trace.every, trace.word, trace.models.map((model) => model.name), trace.models.map((model) => model.old), trace.models.map((model) => model.new), trace.models.map((model) => model.weight),
    trace.models.map((model) => model.examples), trace.mix.map(([from_]) => from_), trace.mix.filter(([from_]) => from_ === 'old').map(([from_, place]) => place), trace.practice],
    [OLD, NEW, 20, 0.2, 2, 'refund', ['before', 'alone', 'mixed'], [[], ['refund my order', 'refund please'], []], [['go invoice is wrong', 'go refund not arrived', 'go where is my refund', 'go refund parcel please'], [], []],
      [1.48166681, -0.678116123, 0.131989286], [6, 6, 9], MIX, [0, 1, 2],
      { old: 12, new: 6, trained: 20, shipped: { rounds: [[1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3]], old: ['where is my receipt'], new: [] }, answer: { rounds: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]], old: [], new: [] } }]);
  assert.deepEqual([SCORES.map((scores) => scores.map((value, row) => (value > 0) !== (TICKETS[row][1] === 1)).flatMap((wrong, row) => (wrong ? [row] : []))), WRONG], [[[7, 8, 9, 11], [0, 2], []], [[7, 8, 9, 11], [0, 2], []]],
    'the first model puts four new tickets on the wrong side, what shipped two old ones, and the rule none');
  // The functions of the lesson, against what they must give, worked out by hand.
  assert.deepEqual([wordsOf('  a   a '), wordsOf(''), score(new Map(), 'a b'), score(new Map([['', 0.5], ['a', 1], ['b', -2]]), 'a b'), score(new Map([['', 0.5], ['a', 1]]), 'a c a'), score(new Map([['', 0.5]]), ''), score(new Map([['', 0.5], ['a', 1]]), ' a '),
    score(new Map([['a', 1]]), 'A'), score(new Map(), 'constructor toString __proto__')], [['a', 'a'], [], 0, -0.5, 2.5, 0.5, 1.5, 0, 0], 'a word that the model has not seen weighs nothing, also when every object has something of that name');
  const given = new Map([['a', 1]]);
  assert.deepEqual([rounded(trained(new Map(), [['a b', 1]], 1, 0.5)), rounded(trained(new Map(), [['a b', 1]], 2, 0.5)), rounded(trained(new Map(), [['a a', 1]], 1, 0.5)), rounded(trained(new Map(), [['a', 0]], 1, 0.5)), rounded(trained(new Map(), [['a', 1], ['b', 0]], 1, 0.5)),
    rounded(trained(new Map(), [['b', 0], ['a', 1]], 1, 0.5)), rounded(trained(given, [['a', 1]], 1, 1)), rounded(given), rounded(trained(new Map(), OLD, 0, 0.2)), rounded(trained(given, [], 5, 0.2)), [...trained(new Map(), [['b a', 1]], 1, 0.5).keys()]],
    [{ '': 0.25, a: 0.25, b: 0.25 }, { '': Math.round((0.25 + 0.5 * (1 - sigmoid(0.75))) * 10000) / 10000, a: 0.4104, b: 0.4104 }, { '': 0.25, a: 0.5 }, { '': -0.25, a: -0.25 },
      { '': Math.round((0.25 - 0.5 * sigmoid(0.25)) * 10000) / 10000, a: 0.25, b: -0.2811 }, { '': 0.0311, b: -0.25, a: 0.2811 }, { a: Math.round((1 + 1 - sigmoid(1)) * 10000) / 10000, '': 0.2689 }, { a: 1 }, {}, { a: 1 }, ['', 'b', 'a']],
    'a model that says one half for a ticket about billing is off by one half, and at a rate of 0.5 each weight moves by a quarter; the order of the tickets changes the result, and the weights that were given are left as they were');
  assert.deepEqual([misread(new Map(), [['a', 1], ['b', 0]]), misread(new Map([['a', 1]]), [['a', 1], ['a', 0], ['b', 1]]), misread(new Map(), []), misread(new Map([['', 0.1]]), [['x', 0], ['y', 1]])], [['a'], ['a', 'b'], [], ['x']],
    'a score of exactly 0 is not over 0, so the ticket is read as shipping');
  const letters = [...'abcdef'], few = [...'xyz'];
  // What Python gives for the same calls, also for a start or a step under 0.
  assert.deepEqual([[1, 2, 3, 4, 6, 7].map((every) => mixed(letters, few, every).join('')), mixed([], few, 2), [1, 3, 4, 11, -1, -4].map((start) => mixed(letters, few, 2, start).join('')), mixed(letters, few, 1, 2).join(''), letters.join(''), few.join(''),
    mixed(letters, [], 7), mixed([], [], 0), mixed([], few, 0), [[-2, 0], [-2, 2], [-3, 1]].map(([every, start]) => mixed(letters, few, every, start).join('')), mixed(NEW, OLD, 2).map((example) => placeIn(OLD, example)).filter((place) => place >= 0),
    [whole(6, 2), whole(7, 2), whole(2, -2), whole(5, -3), whole(0, 5)], [rest(5, -3), rest(-1, 3), rest(7, 3), rest(0, 3), rest(-3, 3), rest(-4, 3)], rest(6, -3) === 0],
    [['axbyczdxeyfz', 'abxcdyefz', 'abcxdefy', 'abcdxef', 'abcdefx', 'abcdef'], [], ['abycdzefx', 'abxcdyefz', 'abycdzefx', 'abzcdxefy', 'abzcdxefy', 'abzcdxefy'], 'azbxcydzexfy', 'abcdef', 'xyz', letters, [], [], ['abycdxefz', 'abxcdzefy', 'abczdefy'], [0, 1, 2],
      [3, 3, -1, -2, 0], [-1, 2, 1, 0, 0, 2], true],
    'after the last old example comes the first again; with a start the old examples are taken from that one on; with fewer new examples than the step none is mixed in, also from an empty list; and a step of nothing is no error when there is no new example');
  for (const [refused, message] of [[() => mixed(letters, few, 0), 'integer modulo by zero'], [() => mixed(letters, [], 2), 'integer modulo by zero'], [() => tuned(new Map(), [], [], 0, 0.5, 0, 'answer'), 'integer division or modulo by zero'],
    [() => tuned(new Map(), [['a', 1]], [], 1, 0.5, 1, 'answer'), 'integer modulo by zero'], [() => tuned(new Map(), [['a', 1]], [], 1, 0.5, 1, 'shipped'), 'integer modulo by zero'], [() => whole(1, 0), 'integer division or modulo by zero'],
    [() => rest(1, 0), 'integer modulo by zero']]) assert.throws(refused, named('ZeroDivisionError', message));
  assert.deepEqual([wordsOf('a\x1fb\x85c\ufeffd  e\u00a0f\u2003g\tz'), wordsOf(' \x1c '), wordsOf('a\nb\rc\x0bd\x0ce\x1cf\x1dg\x1eh\u1680i\u2028j\u2029k\u202fl\u205fm\u3000n'), wordsOf('a\u2000b\u200ac\u200bd\x1be'), wordsOf('Refund refund')],
    [['a', 'b', 'c\ufeffd', 'e', 'f', 'g', 'z'], [], [...'abcdefghijklmn'], ['a', 'b', 'c\u200bd\x1be'], ['Refund', 'refund']],
    'the blanks of Python: the four separators and the next line are blanks, and the mark at the start of a file, the space of no width and the escape character are not');
  const big = trained(new Map(), data.practice.old, 20, 0.2);
  assert.deepEqual([misread(big, data.practice.old), misread(trained(big, data.practice.new, 20, 0.2), data.practice.old), misread(tuned(big, data.practice.new, data.practice.old, 20, 0.2, 2, 'shipped'), data.practice.old),
    misread(tuned(big, data.practice.new, data.practice.old, 20, 0.2, 2, 'answer'), data.practice.old), rounded(tuned(new Map(), [['a', 1]], [['x', 0]], 2, 0.5, 2, 'answer')), rounded(trained(new Map(), [['a', 1]], 2, 0.5)),
    rounded(tuned(new Map(), [['a', 1], ['b', 1]], [['x', 0], ['y', 0]], 2, 0.5, 2, 'shipped')).y, rounded(tuned(new Map(), [['a', 1], ['b', 1]], [['x', 0], ['y', 0]], 2, 0.5, 2, 'answer')).y < 0, tuned(given, [['a', 1]], [['x', 0]], 0, 0.5, 2, 'answer') === given,
    numbers([['x', 1], data.practice.old[2], data.practice.new[0], data.practice.old[0]], data.practice.old), numbers([], OLD), placeIn(OLD, ['refund please', 1]), placeIn(OLD, ['refund please', 0]), placeIn([['a', 1], ['a', 1]], ['a', 1])],
    [[], ['refund my order', 'refund please', 'where is my receipt'], ['where is my receipt'], [], rounded(trained(new Map(), [['a', 1]], 2, 0.5)), { '': Math.round((0.25 + 0.5 * (1 - sigmoid(0.5))) * 10000) / 10000, a: 0.4388 }, undefined, true, true, [3, 1], [], 2, -1, 0],
    'as the practice file ships every round mixes in the same old tickets, so one that is never mixed in has no weight of its own; in turn it has; and a ticket is found by its text and its kind, the first of two that are the same');
  assert.deepEqual([[0.123456789012, 5 / 6, 12.3456789012, 0.30000000000000004].map(nine), several(1, 'round', 'rounds'), several(0, 'round', 'rounds'), several(20, 'round', 'rounds'), [1.4817, -0.6781, 0.132, 0, -0.004, 2].map(signed), joined([]), joined(['a']), joined(['a', 'b']),
    joined(['a', 'b', 'c']), right(OLD, ['x', 'y']), right(NEW, []), [withWord(OLD, 'refund', 1), withWord(OLD, 'refund', 0), withWord(NEW, 'refund', 1), withWord(NEW, 'refund', 0), withWord(OLD, 'parcel', 0), withWord([['refunds are late', 1]], 'refund', 1)], lost([]), lost(['a']),
    lost(['a', 'b']), moved(1.4817, -0.6781), moved(1.4817, 1.4817), moved(1.481, 1.484), moved(0.004, -0.004), [0, 5, 6, 11].map(yOf), [0, 0.04, 0.05, 1, 1.4817, -0.415, 5, 7.5, -5, -9].map(lengthOf), short('x'.repeat(24)), short('x'.repeat(25)), short(`${'x'.repeat(20)} yz and more`),
    [stripFrom(0, 6), stripFrom(1, 6), stripFrom(2, 9), stripFrom(2, 1), stripFrom(2, 12)], X_NOTE, ROWS],
    [[0.123456789, 0.833333333, 12.3456789, 0.3], '1 round', '0 rounds', '20 rounds', ['+1.48', '-0.68', '+0.13', '+0.00', '-0.00', '+2.00'], '', 'a', 'a and b', 'a, b and c', 4, 6, [2, 0, 0, 4, 3, 0], 'no old ticket', 'a', 'a and b', 'went from +1.48 to -0.68',
      'stayed at +1.48', 'stayed at +1.48', 'went from +0.00 to -0.00', [114, 194, 210, 290], [0, 0, 1, 12, 18, -5, 60, 60, -60, -60], 'x'.repeat(24), `${'x'.repeat(21)}...`, `${'x'.repeat(20)}...`, [348, 538, 712, 756, 695], 28,
      { room: 6, text: 60, kind: 232, letters: 24, name: 66, count: 80, side: 96, first: 114, pitch: 16, zero: [380, 570, 760], unit: 12, most: 5, high: 8, wrong: 66, strip: 300, box: 8, gap: 3, weight: 324 }],
    'a weight is written with its sign, and one that is written the same way before and after stayed; a score of 5 or more has the longest bar, 60; and a ticket has the word only when the word stands in it whole');
  assert.deepEqual(SCORES.map((scores) => scores.map(LENGTH)), [[31, -28, 31, -36, 31, -40, -18, -8, 22, 4, 5, 9], [-5, -46, -5, -43, 28, -52, -55, 28, -33, -36, 30, -38], [24, -41, 20, -43, 36, -54, -52, 26, -28, -27, 30, -25]],
    'the lengths of the 36 bars of the lesson: for the two old tickets with the word refund 31 to the right before, 5 to the left as shipped, and 24 and 20 to the right with the rule');
  // Inputs that the picture refuses, each with the name of its error.
  const seven = Array.from({ length: 7 }, (unused, number) => [`ticket ${number}`, number % 2]);
  const thirteen = Array.from({ length: 13 }, (unused, number) => [`ticket ${number}`, number % 2]);
  const STEP = 'an old ticket comes after every one, two or more new ones, and no more than there are';
  const SHOWN = 'the practice variation shows one round or more, and 12 numbers of old tickets at most';
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  for (const [changed, name, message] of [[{ old: [] }, 'ValueError', 'one to 6 old tickets'], [{ old: seven }, 'ValueError', 'one to 6 old tickets'], [{ new: [] }, 'ValueError', 'one to 6 new tickets'], [{ new: seven }, 'ValueError', 'one to 6 new tickets'],
    [{ old: [['refund', 2]] }, 'ValueError', 'a ticket is about billing, 1, or about shipping, 0'], [{ new: [['go refund', true]] }, 'ValueError', 'a ticket is about billing, 1, or about shipping, 0'],
    [{ new: [...NEW.slice(0, 5), ['refund please', 1]] }, 'ValueError', 'a ticket is old or new, not both'], [{ new: [['refund my order', 1], ...NEW.slice(0, 5)] }, 'ValueError', 'a ticket is old or new, not both'], [{ every: 0 }, 'ValueError', STEP], [{ every: 1.5 }, 'ValueError', STEP], [{ every: -2 }, 'ValueError', STEP], [{ every: 7 }, 'ValueError', STEP],
    [{ new: NEW.slice(0, 2), every: 3 }, 'ValueError', STEP], [{ rounds: -1 }, 'ValueError', 'a model is trained for a whole number of rounds'], [{ rounds: 2.5 }, 'ValueError', 'a model is trained for a whole number of rounds'],
    [{ rounds: 0 }, 'ValueError', 'the first model has to read every old ticket'], [{ rate: 0 }, 'ValueError', 'the first model has to read every old ticket'], [{ old: [['refund', 1], ['refund', 0]] }, 'ValueError', 'the first model has to read every old ticket'],
    [practiced({ old: thirteen }), 'ValueError', 'the practice variation has room for 12 old tickets'], [practiced({ every: 0 }), 'ValueError', `in the practice variation, too, ${STEP}`], [practiced({ every: 7 }), 'ValueError', `in the practice variation, too, ${STEP}`],
    [practiced({ every: 1.5 }), 'ValueError', `in the practice variation, too, ${STEP}`], [practiced({ shown: 0 }), 'ValueError', SHOWN], [practiced({ shown: 5 }), 'ValueError', SHOWN], [practiced({ shown: 1.5 }), 'ValueError', SHOWN], [practiced({ shown: 3, every: 1 }), 'ValueError', SHOWN],
    [practiced({ old: [] }), 'ZeroDivisionError', 'integer modulo by zero']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));
  assert.deepEqual([buildTrace({ ...data, ...practiced({ old: thirteen.slice(0, 12) }) }).practice.old, buildTrace({ ...data, ...practiced({ shown: 2, every: 1 }) }).practice.answer.rounds, buildTrace({ ...data, every: 6 }).mix.length, buildTrace({ ...data, new: NEW.slice(0, 2), every: 2 }).mix.length],
    [12, [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]], 7, 3], 'what is at the edge of the room of the picture is drawn: twelve old tickets and twelve of their numbers in the practice variation, and a step as long as the new tickets');

  // Other inputs, on which the words fall another way.
  const one = other({ old: [['refund', 1]], new: [['go refund', 0]], every: 1 }), kept = other({ new: [['go invoice wrong', 1], ['go parcel lost', 0]] }), every3 = other({ every: 3 }),
    long = other({ old: [['refund the order that I placed a week ago', 1], ['track my parcel', 0]], rounds: 300 }), parcel = other({ word: 'parcel' }), fails = other({ old: [OLD[1], OLD[0], OLD[2], OLD[3]], every: 6 }),
    odd = other({ old: [['constructor refund', 1], ['__proto__ parcel', 0]], new: [['go toString refund', 0], ['go hasOwnProperty invoice', 1]], word: 'constructor' }), still = other({ old: [['parcel late', 0]], new: [['go parcel late', 0]], every: 1, rounds: 0 }),
    small = other(practiced({ old: data.practice.old.slice(0, 3), shown: 2 })), brief = other(practiced({ rounds: 2 })), single = other(practiced({ every: 6 })), once = other({ old: [['refund', 1]], new: [['go refund', 0]], every: 1, rounds: 1 }),
    partly = other({ old: [['refund', 1], ['credit', 1], ['parcel', 0]], new: [['go refund', 0], ['go credit', 0], ['go credit late', 0], ['go invoice', 1]], every: 4 }),
    turned = other(practiced({ new: data.practice.new.slice(0, 4).map(([text, label]) => [text, 1 - label]) })), idle = other(practiced({ rate: 0 }));
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const wrongs = (given_) => table(end(given_)).filter((entry) => entry[0] === 'wrong').map((entry) => [entry[1], entry[2], entry[3]]);
  const bars = (given_, y) => boxes(end(given_)).filter((rect) => rect[1] === y).map((rect) => [rect[0], rect[2], rect[4]]);
  assert.deepEqual([one.words.includes('Orbit has 1 old ticket and 1 ticket of a new product, each about billing or about shipping. The word refund stands in 1 of the old tickets about billing and in 0 about shipping; in the new tickets it stands in 0 about billing and in 1 about shipping.'),
    one.words.includes('This model reads 1 of 1 old ticket and 0 of 1 new one rightly.'), one.words.includes('20 rounds of 1 example. It now reads 1 of the 1 new ticket rightly.'),
    one.words.includes('But it has forgotten: it misreads refund. The weight of the word refund went from +0.99 to -0.39.'), one.words.includes('after every 1 new ticket comes one old ticket, and the old ones are taken in turn. A round has 2 examples, not 1.'),
    one.words.includes('Trained on the mix, the model reads 1 of 1 old ticket and 1 of 1 new one rightly. The weight of refund is +0.42.'), one.traced.models.map((model) => [model.old, model.new, model.examples]), one.traced.mix, title(one), told(one).slice(0, 2),
    table(end(one)).filter((entry) => entry[2] === 80).map((entry) => entry[0]), bars(one, 300), boxes(end(one)).filter((rect) => rect[2] === 1), [one.of(999).tickets, one.of(999).before, one.of(999).shipped, one.of(999).mix, one.of(999).rule], wrongs(one), bars(one, 106), bars(one, 122)],
    [true, true, true, true, true, true, [[[], ['go refund'], 1], [['refund'], [], 1], [[], [], 2]], [['new', 0], ['old', 0]], '1 old ticket and 1 new one: as shipped 1 old ticket is misread, and with the rule 0',
      ['as shipped: 0 of 1 old ticket read rightly; the weight of refund went from +0.99 to -0.39', 'with the rule: 1 of 1 old ticket and 1 of 1 new one read rightly, for 2 examples a round where there was 1'],
      ['ticket', 'kind', 'old 1 of 1, new 0 of 1', 'old 0 of 1, new 1 of 1', 'old 1 of 1, new 1 of 1'], [[376, 8, DIM], [566, 8, RED], [750, 8, GREEN], [761, 8, DIM]], [[380, 102, 1, 114 + 16 - 96 - 2, DIM], [570, 102, 1, 32, DIM], [760, 102, 1, 32, DIM]], [2, 2, 2, 2, 2],
      [[446, 130, INK], [636, 114, RED]], [[381, 24, DIM], [561, 9, RED], [761, 10, GREEN]], [[381, 24, DIM], [544, 26, RED], [748, 12, GREEN]]],
    'one old and one new ticket: words in the singular, two rows, lines as long as two rows, a round of the mix that is one new and one old ticket, and the word wrong in the color of the name of its column');
  assert.deepEqual([once.words.includes('1 round of 1 example. It now reads 1 of the 1 new ticket rightly.'), once.words.includes('But it has forgotten: it misreads refund. The weight of the word refund went from +0.10 to -0.01.'),
    once.words.includes('Trained on the mix, the model reads 1 of 1 old ticket and 0 of 1 new one rightly. The weight of refund is +0.09.'), bars(once, 106), bars(once, 122), wrongs(once), title(once), told(once)[1]],
    [true, true, true, [[381, 2, DIM], [571, 0, RED], [761, 2, GREEN]], [[381, 2, DIM], [568, 2, RED], [761, 1, GREEN]], [[446, 130, INK], [636, 114, RED], [826, 130, GREEN]], '1 old ticket and 1 new one: as shipped 1 old ticket is misread, and with the rule 0',
      'with the rule: 1 of 1 old ticket and 0 of 1 new one read rightly, for 2 examples a round where there was 1'],
    'after one round at a rate of 0.2 the weights are those of a calculation by hand: 0.1 and 0.1 before, a score of -0.02 for the old ticket as shipped, which has no bar and the word wrong, and 0.18 and 0.07 with the mix, which reads the new ticket as billing');
  // Three old tickets and four new ones, of one or two words each. Two words change sides, and the one old ticket that the mix has room for saves the first of them.
  assert.deepEqual([partly.words.includes('Orbit has 3 old tickets and 4 tickets of a new product, each about billing or about shipping. The word refund stands in 1 of the old tickets about billing and in 0 about shipping; in the new tickets it stands in 0 about billing and in 1 about shipping.'),
    partly.words.includes('This model reads 3 of 3 old tickets and 1 of 4 new ones rightly.'), partly.words.includes('What shipped trained that model further on the new tickets alone: 20 rounds of 4 examples. It now reads 4 of the 4 new tickets rightly.'),
    partly.words.includes('But it has forgotten: it misreads refund and credit. The weight of the word refund went from +1.11 to -0.25.'), partly.words.includes('after every 4 new tickets comes one old ticket, and the old ones are taken in turn. A round has 5 examples, not 4.'),
    partly.words.includes('Trained on the mix, the model reads 2 of 3 old tickets and 4 of 4 new ones rightly: it misreads credit. The weight of refund is +0.57.'), partly.traced.models.map((model) => [model.old, model.new, model.examples]), partly.traced.mix, title(partly), told(partly).slice(0, 2),
    table(end(partly)).filter((entry) => entry[1] === 28).map((entry) => entry[0]).join(' '), table(end(partly)).filter((entry) => entry[2] === 80).map((entry) => entry[0]), bars(partly, 300), wrongs(partly), boxes(end(partly)).filter((rect) => rect[2] === 1), bars(partly, 106), bars(partly, 122)],
    [true, true, true, true, true, true, [[[], ['go refund', 'go credit', 'go credit late'], 3], [['refund', 'credit'], [], 4], [['credit'], [], 5]], [['new', 0], ['new', 1], ['new', 2], ['new', 3], ['old', 0]],
      '3 old tickets and 4 new ones: as shipped 2 old tickets are misread, and with the rule 1', ['as shipped: 1 of 3 old tickets read rightly; the weight of refund went from +1.11 to -0.25', 'with the rule: 2 of 3 old tickets and 4 of 4 new ones read rightly, for 5 examples a round where there were 4'],
      'old old old new new new new a round of training', ['ticket', 'kind', 'old 3 of 3, new 1 of 4', 'old 1 of 3, new 4 of 4', 'old 2 of 3, new 4 of 4'],
      [[365, 8, DIM], [376, 8, DIM], [387, 8, DIM], [549, 8, RED], [560, 8, RED], [571, 8, RED], [582, 8, RED], [734, 8, GREEN], [745, 8, GREEN], [756, 8, GREEN], [767, 8, GREEN], [778, 8, DIM]],
      [[446, 162, INK], [446, 178, INK], [446, 194, INK], [636, 114, RED], [636, 130, RED], [826, 130, GREEN]], [[380, 102, 1, 114 + 6 * 16 - 96 - 2, DIM], [570, 102, 1, 112, DIM], [760, 102, 1, 112, DIM]], [[381, 20, DIM], [563, 7, RED], [761, 11, GREEN]],
      [[381, 20, DIM], [558, 12, RED], [756, 4, GREEN]]],
    'with three old tickets and four new ones every count is that of its own list; the rule keeps the old ticket that it mixes in and loses the other, and the picture says which');
  assert.deepEqual([kept.traced.models.map((model) => model.examples), kept.words.includes('Orbit has 6 old tickets and 2 tickets of a new product'), table(end(kept)).filter((entry) => entry[1] === 28).map((entry) => entry[0]).slice(0, 8).join(' '),
    table(end(kept)).filter((entry) => entry[2] === 80).map((entry) => entry[0]), bars(kept, 300), parcel.words.includes('The weight of parcel is -2.89.'), wrongs(still)],
    [[6, 2, 3], true, 'old old old old old old new new', ['ticket', 'kind', 'old 6 of 6, new 2 of 2', 'old 6 of 6, new 2 of 2', 'old 6 of 6, new 2 of 2'],
      [...[0, 1, 2, 3, 4, 5].map((place) => [348 + 11 * place, 8, DIM]), [560, 8, RED], [571, 8, RED], [745, 8, GREEN], [756, 8, GREEN], [767, 8, DIM]], true, []],
    'six old tickets and two new ones: six grey boxes for the first round, two red ones for the second, and two green ones and a grey one for the mix; and a score of exactly 0 is read as shipping, so that no ticket about shipping is wrong for a model that was not trained');
  assert.deepEqual([kept.words.includes('Here it still reads every old ticket. The weight of the word refund stayed at +1.48.'), kept.traced.models[1].old, title(kept), told(kept).slice(0, 2), textsAt(end(kept), 324).map((entry) => entry[0]), wrongs(kept),
    every3.traced.mix.map(([from_]) => from_).join(' '), every3.words.includes('after every 3 new tickets comes one old ticket, and the old ones are taken in turn. A round has 8 examples, not 6.'),
    every3.words.includes('Trained on the mix, the model reads 6 of 6 old tickets and 6 of 6 new ones rightly. The weight of refund is -0.20.'), told(every3)[1], bars(every3, 300).slice(12)],
    [true, [], '6 old tickets and 2 new ones: as shipped 0 old tickets are misread, and with the rule 0', ['as shipped: 6 of 6 old tickets read rightly; the weight of refund stayed at +1.48',
      'with the rule: 6 of 6 old tickets and 2 of 2 new ones read rightly, for 3 examples a round where there were 2'], ['the weight of refund', '+1.48', '+1.48', '+1.67'], [], 'new new new old new new new old', true, true,
      'with the rule: 6 of 6 old tickets and 6 of 6 new ones read rightly, for 8 examples a round where there were 6', [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [717 + 11 * place, 8, place % 4 === 3 ? DIM : GREEN])],
    'new tickets that do not have the word leave its weight as it was, and no ticket is on the wrong side; with a step of three every fourth box of a round is an old ticket');
  assert.deepEqual([fails.traced.models.map((model) => model.old), title(fails), fails.words.includes('Trained on the mix, the model reads 2 of 4 old tickets and 6 of 6 new ones rightly: it misreads refund my order and refund please. The weight of refund is -0.64.'),
    fails.words.includes('A round has 7 examples, not 6.'), told(fails)[1], wrongs(fails)],
    [[[], ['refund my order', 'refund please'], ['refund my order', 'refund please']], '4 old tickets and 6 new ones: as shipped 2 old tickets are misread, and with the rule 2', true, true,
      'with the rule: 2 of 4 old tickets and 6 of 6 new ones read rightly, for 7 examples a round where there were 6', [[446, 194, INK], [446, 210, INK], [446, 226, INK], [446, 258, INK], [636, 130, RED], [636, 146, RED], [826, 130, GREEN], [826, 146, GREEN]]],
    'when the one old ticket that is mixed in is about shipping, the rule forgets what the new tickets alone forget, and the picture says so: the word wrong stands in green beside two old tickets');
  assert.deepEqual([table(end(long)).filter((entry) => entry[1] === 60 && entry[2] === 114)[0][0], bars(long, 106), bars(long, 122), long.traced.models.map((model) => [model.old, model.new.length]), long.words.includes('300 rounds of 6 examples.'),
    parcel.words.includes('The word parcel stands in 0 of the old tickets about billing and in 3 about shipping; in the new tickets it stands in 0 about billing and in 2 about shipping.'), told(parcel)[0], textsAt(end(parcel), 324).map((entry) => entry[0]),
    odd.traced.models.map((model) => [model.old, model.new]), textsAt(end(odd), 324).map((entry) => entry[0]), odd.words.includes('The weight of the word constructor stayed at +1.00.'),
    still.traced.models.map((model) => [model.scores, model.weight, model.old, model.new]), still.words.includes('0 rounds of 1 example. It now reads 1 of the 1 new ticket rightly.'),
    still.words.includes('Here it still reads every old ticket. The weight of the word refund stayed at +0.00.'), bars(still, 106), bars(still, 122), told(still)[0]],
    ['refund the order that...', [[381, 60, DIM], [571, 36, RED], [761, 60, GREEN]], [[320, 60, DIM], [510, 60, RED], [700, 60, GREEN]], [[[], 3], [[], 0], [[], 0]], true, true, 'as shipped: 4 of 6 old tickets read rightly; the weight of parcel went from -1.84 to -2.50',
      ['the weight of parcel', '-1.84', '-2.50', '-2.89'], [[[], ['go toString refund', 'go hasOwnProperty invoice']], [[], []], [[], []]], ['the weight of constructor', '+1.00', '+1.00', '+1.61'], true, [[[0, 0], 0, [], []], [[0, 0], 0, [], []], [[0, 0], 0, [], []]], true, true,
      [[381, 0, DIM], [571, 0, RED], [761, 0, GREEN]], [[381, 0, DIM], [571, 0, RED], [761, 0, GREEN]], 'as shipped: 1 of 1 old ticket read rightly; the weight of refund stayed at +0.00'],
    'a long ticket is cut in the picture; a score past 5 has the longest bar; the word that the picture follows can be any word, also one with the name of something that every object has; and a model that was not trained scores nothing, which reads a ticket about shipping rightly');
  assert.deepEqual([small.traced.practice, small.words.includes('Practice variation: with 3 old tickets, every round as shipped mixes in the same ones, 1, 2 and 3, and the model misreads no old ticket. Taken in turn from round to round, it misreads no old ticket.'),
    textsAt(end(small), 342)[0][0], textsAt(end(small), 364)[0][0], brief.traced.practice.trained, brief.traced.practice.shipped.old, brief.traced.practice.answer.old,
    brief.words.includes('and the model misreads no old ticket. Taken in turn from round to round, it misreads refund please, payment is late and where is my receipt.'), textsAt(end(brief), 342)[0][0], textsAt(end(brief), 364)[0][0],
    single.traced.practice.shipped.rounds, single.traced.practice.answer.rounds, single.words.includes('every round as shipped mixes in the same one, 1, and the model misreads where is my receipt. Taken in turn from round to round, it misreads where is my receipt.'),
    textsAt(end(single), 342)[0][0], textsAt(end(single), 364)[0][0]],
    [{ old: 3, new: 6, trained: 20, shipped: { rounds: [[1, 2, 3], [1, 2, 3]], old: [], new: [] }, answer: { rounds: [[1, 2, 3], [1, 2, 3]], old: [], new: [] } }, true,
      'practice: 3 old tickets; as shipped every round mixes in 1, 2 and 3, and the model misreads 0', 'practice: in turn, the rounds mix in 1 2 3, then 1 2 3; the model misreads 0', 2, [], ['refund please', 'payment is late', 'where is my receipt'], true,
      'practice: 12 old tickets; as shipped every round mixes in 1, 2 and 3, and the model misreads 0', 'practice: in turn, the rounds mix in 1 2 3, then 4 5 6, then 7 8 9, then 10 11 12; the model misreads 3', [[1], [1], [1], [1]], [[1], [2], [3], [4]], true,
      'practice: 12 old tickets; as shipped every round mixes in 1, and the model misreads 1', 'practice: in turn, the rounds mix in 1, then 2, then 3, then 4; the model misreads 1'],
    'with three old tickets every round takes all of them either way; after two rounds of training the same first tickets do better than the tickets in turn; and with a step as long as the new tickets a round mixes in one old ticket');
  // The practice variation has its own new tickets and its own rate: four new tickets with the kinds turned around, and a rate of nothing, at which no model learns and every ticket is read as shipping.
  const BILLING = ['refund my order', 'refund please', 'card charged twice', 'payment is late', 'charge is wrong', 'where is my receipt'];
  assert.deepEqual([turned.traced.practice, idle.traced.practice.shipped, idle.traced.practice.answer.old, idle.traced.practice.answer.new, textsAt(end(turned), 342)[0][0], textsAt(end(turned), 364)[0][0], textsAt(end(idle), 342)[0][0]],
    [{ old: 12, new: 4, trained: 20, shipped: { rounds: [[1, 2], [1, 2], [1, 2], [1, 2]], old: [], new: [] }, answer: { rounds: [[1, 2], [3, 4], [5, 6], [7, 8]], old: [], new: [] } },
      { rounds: [[1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3]], old: BILLING, new: ['go invoice is wrong', 'go invoice missing'] }, BILLING, ['go invoice is wrong', 'go invoice missing'],
      'practice: 12 old tickets; as shipped every round mixes in 1 and 2, and the model misreads 0', 'practice: in turn, the rounds mix in 1 2, then 3 4, then 5 6, then 7 8; the model misreads 0',
      'practice: 12 old tickets; as shipped every round mixes in 1, 2 and 3, and the model misreads 6'],
    'the practice variation trains on its own new tickets, of which there are four here, at its own rate');
  for (const given_ of [one, once, partly, kept, every3, fails, long, parcel, odd, still, small, brief, single, turned, idle, other(practiced({ shown: 2, every: 1 })), other(practiced({ old: thirteen.slice(0, 12).map(([text, label]) => [`refund ${text}`, label]) }))]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['tickets', 'before', 'shipped', 'lost', 'mix', 'rule', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.2, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit has 6 old tickets and 6 tickets of a new product, each about billing or about shipping. The word refund stands in 2 of the old tickets about billing and in 0 about shipping; in the new tickets it stands in 0 about billing and in 4 about shipping.',
    'A model of words is trained on the old tickets. A bar is the score that it gives a ticket: to the right of the line the ticket is read as billing, to the left as shipping. This model reads 6 of 6 old tickets and 2 of 6 new ones rightly.',
    'What shipped trained that model further on the new tickets alone: 20 rounds of 6 examples. It now reads 6 of the 6 new tickets rightly.', 'But it has forgotten: it misreads refund my order and refund please. The weight of the word refund went from +1.48 to -0.68.',
    'The rule mixes old tickets into the new set: after every 2 new tickets comes one old ticket, and the old ones are taken in turn. A round has 9 examples, not 6.', 'Trained on the mix, the model reads 6 of 6 old tickets and 6 of 6 new ones rightly. The weight of refund is +0.13.',
    'Practice variation: with 12 old tickets, every round as shipped mixes in the same ones, 1, 2 and 3, and the model misreads where is my receipt. Taken in turn from round to round, it misreads no old ticket.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const row = (name, model) => `${name.padEnd(28)}${String(right(OLD, model.old)).padStart(4)} of 6${String(right(NEW, model.new)).padStart(7)} of 6${signed(model.weight).padStart(18)}\n`;
  for (const printed of ['6 old tickets and 6 new ones; a model of words is trained on the old, and then on the new\n\n                            old right   new right  weight of refund\n',
    'trained on the old tickets     6 of 6      2 of 6             +1.48\nas shipped, the new alone      4 of 6      6 of 6             -0.68\nwith the rule, mixed           6 of 6      6 of 6             +0.13\n\n',
    'as shipped the model misreads: refund my order, refund please\nwith the rule a round has 9 examples, not 6: an old ticket after every 2 new ones\nOK\n',
    `${row('trained on the old tickets', trace.models[0])}${row('as shipped, the new alone', trace.models[1])}${row('with the rule, mixed', trace.models[2])}`, `as shipped the model misreads: ${trace.models[1].old.join(', ')}\n`,
    `with the rule a round has ${trace.models[2].examples} examples, not ${trace.models[1].examples}: an old ticket after every ${trace.every} new ones\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '12 old tickets and 6 new ones; each round takes up the old tickets where the last one stopped\n  round 1 mixes in old tickets 1, 2, 3\n  round 2 mixes in old tickets 4, 5, 6\n  round 3 mixes in old tickets 7, 8, 9\n'
    + '  round 4 mixes in old tickets 10, 11, 12\n  after 20 rounds the model reads 12 of 12 old tickets and 6 of 6 new ones\nOK\n');
  assert.equal(practiceOutput.split('\n').slice(1, 6).join('\n'), [...trace.practice.answer.rounds.map((round, number) => `  round ${number + 1} mixes in old tickets ${round.join(', ')}`),
    `  after ${trace.practice.trained} rounds the model reads ${trace.practice.old - trace.practice.answer.old.length} of ${trace.practice.old} old tickets and ${trace.practice.new - trace.practice.answer.new.length} of ${trace.practice.new} new ones`].join('\n'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('twelve tickets come in rows, and the model that was trained on the old ones has a bar for each', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 312 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['ticket', 60, 80, DIM, 'left'], ['kind', 232, 80, DIM, 'left']], [], 0], 'at first the heading and two heads are there, and no ticket');
  const some = drawn(1.5);
  assert.deepEqual([scene(1.5).tickets, table(some), [0.35, 0.45, 1.5, 2.55, 2.65, 4.1].map((seconds) => scene(seconds).tickets), boxes(some)], [6, wantedTable({ tickets: 6 }), [0, 1, 6, 11, 12, 12], []], 'the tickets come one after another: the six old ones first');
  assert.deepEqual(table(drawn(endOf('tickets'))).slice(2).filter((entry, place) => place % 3 !== 1).map((entry) => entry[0]).join(' '),
    'old billing old shipping old billing old shipping old billing old shipping new shipping new billing new shipping new shipping new billing new shipping', 'each row says whether its ticket is old or new, and what it is about');
  const scoring = drawn(at('before', 1.5));
  assert.deepEqual([scene(at('before', 1.5)).before, table(scoring), boxes(scoring), [0.35, 0.45, 1.5, 2.55, 2.65].map((seconds) => scene(at('before', seconds)).before), table(drawn(at('before', 0.35))), boxes(drawn(at('before', 0.35)))],
    [6, wantedTable({ tickets: 12, before: 6 }), wantedBoxes({ before: 6 }), [0, 1, 6, 11, 12], wantedTable({ tickets: 12 }), []],
    'with its first bar the column has its name, its two sides, its line and the six boxes of a round of old tickets; the bars come ticket by ticket');
  const before = drawn(endOf('before'));
  assert.deepEqual([table(before), boxes(before), table(before).filter((entry) => entry[0] === 'wrong').map((entry) => [entry[1], entry[2]]), boxes(before).slice(1, 7).map((rect) => rect[0] > 380), boxes(before).slice(7, 13).map((rect) => rect[0] > 380),
    table(before).filter((entry) => entry[2] === 80).map((entry) => entry[0])],
    [wantedTable({ tickets: 12, before: 12 }), wantedBoxes({ before: 12 }), [[446, 226], [446, 242], [446, 258], [446, 290]], [true, false, true, false, true, false], [false, false, true, true, true, true], ['ticket', 'kind', 'old 6 of 6, new 2 of 6']],
    'for the old tickets the bars stand on the right side of the line for billing and on the left for shipping; four new tickets are read as billing that are about shipping, or the other way round, and the word wrong stands beside them');
  assert.deepEqual([28 + 3 * 6.3 * 1.1 < 60, 60 + 24 * 6.3 * 1.1 < 232, 232 + 8 * 6.3 * 1.1 < 380 - 60, 380 + 1 + 60 < 446, 446 + 5 * 6.3 * 1.1 < 570 - 60, 636 + 5 * 6.3 * 1.1 < 760 - 60, 826 + 5 * 6.3 * 1.1 < W, 380 + 22 * 6.3 * 1.1 / 2 < 570 - 22 * 6.3 * 1.1 / 2,
    114 + 16 * 11, 290 + 3 < 300, 300 + 8 + 3 < 324 - 8, 324 + 3 < 342 - 8, 96 + 3 < 102, 102 + 192 >= 290, 348 + 11 * 5 + 8, 538 + 11 * 5 + 8, 712 + 11 * 8 + 8],
    [true, true, true, true, true, true, true, true, 290, true, true, true, true, true, 411, 601, 808],
    'a ticket of 24 letters ends before its kind, and the kind before the longest bar of the first column; the word wrong stands between the longest bar of its column and that of the next; the last row stands at 290; and the boxes of a round stand in the middle of their column');
});

test('as shipped two old tickets move to the wrong side, in red, and with the mix every ticket stands on its side, in green', () => {
  const round = drawn(at('shipped', 0.45));
  assert.deepEqual([table(drawn(at('shipped', 0.35))), table(round), boxes(round), scene(at('shipped', 0.95)).shipped, scene(at('shipped', 1.05)).shipped], [wantedTable({ tickets: 12, before: 12 }), wantedTable({ tickets: 12, before: 12, round: true }), wantedBoxes({ before: 12, round: true }), 0, 1],
    'the second column begins with its name in red and the six boxes of a round of new tickets, before its first bar');
  const some = drawn(at('shipped', 2.1));
  assert.deepEqual([scene(at('shipped', 2.1)).shipped, table(some), boxes(some), [0.95, 1.05, 2.1, 3.15, 3.25].map((seconds) => scene(at('shipped', seconds)).shipped), table(some).filter((entry) => entry[0] === 'wrong' && entry[1] === 636).map((entry) => entry[2])],
    [6, wantedTable({ tickets: 12, before: 12, round: true, shipped: 6 }), wantedBoxes({ before: 12, round: true, shipped: 6 }), [0, 1, 6, 11, 12], [114, 146]], 'with the bars of the six old tickets the word wrong stands beside the first and the third');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped).filter((rect) => rect[4] === RED && rect[3] === 8 && rect[1] < 300).slice(0, 6).map((rect) => [rect[0], rect[2]]), results(shipped).length, textsAt(shipped, 324),
    table(shipped).filter((entry) => entry[0] === 'wrong').map((entry) => [entry[1], entry[2], entry[3]])],
    [wantedTable({ tickets: 12, before: 12, round: true, shipped: 12 }), wantedBoxes({ before: 12, round: true, shipped: 12 }), [[565, 5], [524, 46], [565, 5], [527, 43], [571, 28], [518, 52]], 0, [],
      [[446, 226, INK], [446, 242, INK], [446, 258, INK], [446, 290, INK], [636, 114, RED], [636, 146, RED]]],
    'the bars of refund my order and of refund please are 5 long and stand to the left of the line, where shipping is, and the word wrong beside them is red, as the name of their column is');
  const weights = drawn(at('lost', 0.65));
  assert.deepEqual([textsAt(drawn(at('lost', 0.35)), 324), textsAt(weights, 324), weights.written.filter((entry) => entry.y === 324).map((entry) => Math.round(entry.alpha * 100)), results(drawn(at('lost', 2.5))).length,
    results(drawn(endOf('lost'))).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('lost', 2.85)))[0].alpha * 100), boxes(drawn(endOf('lost')))],
    [[], [['the weight of refund', 28, DIM, 'left'], ['+1.48', 380, INK, 'center'], ['-0.68', 570, RED, 'center']], [50, 50, 50], 0, [[SHIPPED_LINE, 28, 386, RED]], 50, wantedBoxes({ before: 12, round: true, shipped: 12 })],
    'under the two columns the weight that each model gives the word refund: over 0 before, under 0 as shipped');
  const mixing = drawn(at('mix', 1.5));
  assert.deepEqual([scene(at('mix', 1.5)).mix, table(mixing), boxes(mixing), [0.35, 0.45, 1.5, 2.5, 2.6].map((seconds) => scene(at('mix', seconds)).mix), boxes(drawn(endOf('mix'))).slice(-9).map((rect) => rect[4])],
    [5, wantedTable({ tickets: 12, before: 12, round: true, shipped: 12, mix: 5 }), wantedBoxes({ before: 12, round: true, shipped: 12, mix: 5 }), [0, 1, 5, 8, 9], [GREEN, GREEN, DIM, GREEN, GREEN, DIM, GREEN, GREEN, DIM]],
    'the boxes of a round of the mix come one after another: every third is grey, an old ticket');
  const ruling = drawn(at('rule', 1.5));
  assert.deepEqual([scene(at('rule', 1.5)).rule, table(ruling), boxes(ruling), [0.35, 0.45, 1.5, 2.55, 2.65].map((seconds) => scene(at('rule', seconds)).rule)],
    [6, wantedTable({ tickets: 12, before: 12, round: true, shipped: 12, mix: 9, rule: 6 }), wantedBoxes({ before: 12, round: true, shipped: 12, mix: 9, rule: 6 }), [0, 1, 6, 11, 12]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([table(rule), boxes(rule), table(rule).filter((entry) => entry[0] === 'wrong' && entry[1] === 826), textsAt(drawn(at('rule', 3.1)), 324).length, textsAt(rule, 324).slice(-1), results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    [Math.round(results(drawn(at('rule', 3.45)))[1].alpha * 100), Math.round(drawn(at('rule', 3.45)).written.filter((entry) => entry.y === 324)[3].alpha * 100)], rule.written.filter((entry) => entry.color === AMBER).length],
    [wantedTable({ tickets: 12, before: 12, round: true, shipped: 12, mix: 9, rule: 12 }), wantedBoxes({ before: 12, round: true, shipped: 12, mix: 9, rule: 12 }), [], 3, [['+0.13', 760, GREEN, 'center']], [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], [50, 50], 0],
    'no ticket has the word wrong beside it in the third column, and the weight of refund comes with the result of the rule');
});

test('the practice variation has two lines in amber, with what every round mixes in as shipped and in turn, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342, 'left'], [PRACTICE_TURN, 28, 364, 'left']], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'as shipped the same three old tickets every round, and one old ticket misread; in turn all twelve, and none');
});

test('the steps come in order: the tickets, the first model, what shipped, what it lost, the mix, the model of the rule, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.tickets, now.before, now.shipped, now.rule].every((value) => Number.isInteger(value) && value >= 0 && value <= 12) && Number.isInteger(now.mix) && now.mix >= 0 && now.mix <= 9 && (now.round === true || now.round === false), where_);
    assert.ok([now.weights, now.shippedLine, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.before > 0) assert.equal(now.tickets, 12, where_);
    if (now.round) assert.equal(now.before, 12, where_);
    if (now.shipped > 0) assert.equal(now.round, true, where_);
    if (now.weights > 0) assert.equal(now.shipped, 12, where_);
    if (now.shippedLine > 0) assert.equal(now.weights, 1, where_);
    if (now.mix > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.rule > 0) assert.equal(now.mix, 9, where_);
    if (now.ruleLine > 0) assert.equal(now.rule, 12, where_);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['tickets', 0.4, 'tickets'], ['before', 0.4, 'before'], ['shipped', 0.4, 'round'], ['shipped', 1.0, 'shipped'], ['lost', 0.4, 'weights'], ['lost', 2.6, 'shippedLine'], ['mix', 0.4, 'mix'], ['rule', 0.4, 'rule'], ['rule', 3.2, 'ruleLine'],
    ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[1.5, 2.55, 2.65].map((seconds) => scene(seconds).tickets), [1.5, 2.55, 2.65].map((seconds) => scene(at('before', seconds)).before), [2.1, 3.15, 3.25].map((seconds) => scene(at('shipped', seconds)).shipped), [1.5, 2.5, 2.6].map((seconds) => scene(at('mix', seconds)).mix),
    [1.5, 2.55, 2.65].map((seconds) => scene(at('rule', seconds)).rule)], [[6, 11, 12], [6, 11, 12], [6, 11, 12], [5, 8, 9], [6, 11, 12]],
    'the last ticket and the last bar of a model come 2.6 seconds after the first, and the last box of the mix 2.4 seconds into its beat');
  // At every moment the picture agrees with itself: the table, the bars, the boxes, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 324).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [(now.weights > 0 ? 3 : 0) + (now.ruleLine > 0 ? 1 : 0), now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 312).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the twelve tickets, three columns of bars, the boxes of three rounds, the weights, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'tickets', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.tickets, now.before, now.round, now.shipped, now.weights, now.shippedLine, now.mix, now.rule, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [12, 12, true, 12, 1, 1, 9, 12, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, still(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText'], 'at rest nothing but boxes and texts');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, each around a text that the canvas measures');
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'ticket', 'kind', 'old', 'new', ...TICKETS.map(([text_]) => text_), 'billing', 'shipping', ...NAMES, ...COUNTS, 'wrong', 'a round of training', 'the weight of refund', ...WEIGHTS, PRACTICE, PRACTICE_TURN, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE,
    'the score of a ticket, and an old ticket in a round', 'as shipped', 'the rule', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, two heads, three texts for each of twelve tickets, a name, two sides and a count for each of three columns, the word wrong beside six bars, the name of the boxes, the name of the weights and three weights, two
  // lines of the practice variation, three results, and four labels of the key. Every box: a line and twelve bars for each of three columns, six, six and nine boxes of a round, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 2 + 36 + 12 + 6 + 1 + 4 + 2 + 3 + 4, last.rects.length, 3 * 13 + 21 + 4], [72, 72, 64, 64]);
  const full = { tickets: 12, before: 12, round: true, shipped: 12, mix: 9, rule: 12 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 324), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [['the weight of refund', 28, DIM, 'left'], ['+1.48', 380, INK, 'center'], ['-0.68', 570, RED, 'center'], ['+0.13', 760, GREEN, 'center']], [[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_TURN, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 443, 18, 8, DIM], [430, 446, 18, 2, RED], [560, 443, 18, 8, GREEN], [778, 446, 18, 2, AMBER]],
      [['the score of a ticket, and an old ticket in a round', 54, DIM, 'left'], ['as shipped', 455, DIM, 'left'], ['the rule', 585, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 585 + 8 * 6.3 * 1.1 < 778, 455 + 10 * 6.3 * 1.1 < 560,
    54 + 51 * 6.3 * 1.1 < 430, last.written.filter((entry) => entry.align === 'right').map((entry) => entry.x), last.written.filter((entry) => entry.align === 'center').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, [374, 564, 754], 3 + 3 + 3]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, still(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and how.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// Every moment of a part, drawn in one colour.
const inColour = (items, color, what) => { assert.ok(items.length > 0 && items.every(([, item]) => item.color === color), `${what} is drawn in its colour`); return items; };
// A text that rises DROP px into its place and settles there `soon` seconds after coming in, no sooner and no later,
// fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((y) => -y), what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + DROP, 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(values.map((y) => -y), what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], soon, 0.03), `${what} is in place ${soon} seconds after coming in, no sooner and no later`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A box that drops DROP px into its place from over it and settles there in 0.4 seconds, fading in as it comes; gives
// when it was first drawn.
const dropsOn = (items, rest, what) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest - DROP, 1) && within(values.at(-1), rest), `${what} drops ${DROP} px into place`);
  smooth(values, what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], 0.4, 0.03), `${what} is in place 0.4 seconds after coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A part that grows from nothing to its full size along one side with an eased run, in `soon` seconds, no faster and
// no slower; gives when it was first drawn.
const grows = (items, full, what, soon, side = 'w') => {
  const sizes = items.map(([, item]) => item[side]);
  assert.ok(sizes.length > 0, `${what} is drawn`);
  oneWay(sizes, what);
  assert.ok(howMany(sizes) >= 5 && sizes[0] < full * 0.1 && within(sizes.at(-1), full), `${what} grows from nothing to its full size`);
  smooth(sizes, what);
  assert.ok(within(items.find(([, item]) => within(item[side], full))[0] - items[0][0], soon, 0.03), `${what} grows in ${soon} seconds`);
  return items[0][0];
};
// A text that fades in where it stands, at an even pace, in 0.4 seconds; gives when it was first drawn.
const fadesIn = (items, rest, what) => {
  assert.ok(items.length > 0 && items.every(([, item]) => within(item.y, rest)), `${what} stands in its place as it fades in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(howMany(alphas) >= 5 && alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in`);
  const steps = alphas.slice(1).map((alpha, k) => alpha - alphas[k]).filter((step) => step > 1e-9);
  assert.ok(steps.slice(0, -1).every((step) => within(step, steps[0], 1e-6)), `${what} fades in at an even pace`);
  assert.ok(within(items.find(([, item]) => item.alpha === 1)[0] - items[0][0], 0.4, 0.03), `${what} fades in in 0.4 seconds`);
  return items[0][0];
};
// A text anywhere from DROP px under its place.
const textOf = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && item.y >= y - 1e-6 && item.y <= y + DROP + 1e-6);
// The bar of a ticket in a column, however far it has grown: a bar to the right begins one past the line, and a bar
// to the left ends at it.
const barIn = (column, row) => (picture) => picture.rects.find((rect) => rect.color === COLORS[column] && rect.h === 8 && within(rect.y, Y(row) - 8, 1e-6)
  && (LENGTH(SCORES[column][row]) < 0 ? within(rect.x + rect.w, ZERO[column], 1e-6) : within(rect.x, ZERO[column] + 1, 1e-6)));
// The box of a bar at its full length, worked out here.
const barBox = (column, row) => { const length = LENGTH(SCORES[column][row]); return length < 0 ? [ZERO[column] + length, Y(row) - 8, -length, 8] : [ZERO[column] + 1, Y(row) - 8, length, 8]; };
// The line of a column, however far it has grown down.
const lineIn = (column) => (picture) => picture.rects.find((rect) => rect.color === DIM && rect.w === 1 && within(rect.x, ZERO[column], 1e-6) && within(rect.y, 102, 1e-6));
// Where the boxes of a round begin in each column of the lesson: six of them 32 left of the line and nine of them 48.
const BOX_X = (column, place) => [348, 538, 712][column] + 11 * place;
// A box of a round that can be seen, anywhere from DROP px over its place.
const boxIn = (column, place, x = BOX_X(column, place)) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 8 && rect.h === 8 && within(rect.x, x, 1e-6) && rect.y >= 300 - DROP - 1e-6 && rect.y <= 300 + 1e-6);
// A ring that closes in on its box from CLOSE_IN px out in 0.3 seconds, and then fades in 0.4 more; gives when it came.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings of a step, each counted once: by its colour and its middle.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot; the same around a text set in the
// middle of its place; and the box 2 px out around a box of the picture.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const centerBox = (x, y, text) => [x - [...text].length * 6.3 / 2 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const aroundBox = ([x, y, w, h]) => [x - 2, y - 2, w + 4, h + 4];
// A column opens: its name and its sides rise in, its line grows down from its top in 0.5 seconds, and the boxes of its
// round drop in, each at its moment and in its colour.
const opens = (moments, kind, column, boxes) => {
  for (const [text, x, y, color] of [[NAMES[column], ZERO[column], 66, column === 0 ? INK : COLORS[column]], ['shipping', ZERO[column] - 6, 96, DIM], ['billing', ZERO[column] + 6, 96, DIM]])
    assert.ok(within(settlesOn(inColour(track(moments, textOf(text, x, y)), color, `${text} over column ${column + 1}`), y, `${text} over column ${column + 1}`), at(kind, 0.4), 0.03), `${text} over column ${column + 1} comes as the column opens`);
  assert.ok(within(grows(track(moments, lineIn(column)), 192, `the line of column ${column + 1}`, 0.5, 'h'), at(kind, 0.4), 0.03), `the line of column ${column + 1} grows down from its top`);
  boxes.forEach(([seconds, color], place) => assert.ok(within(dropsOn(inColour(track(moments, boxIn(column, place)), color, `box ${place + 1} of column ${column + 1}`), 300, `box ${place + 1} of column ${column + 1}`), at(kind, seconds), 0.03),
    `box ${place + 1} of column ${column + 1} comes ${seconds.toFixed(2)} seconds into the step`));
};
// A model scores the tickets: the bars of its column grow from its line ticket by ticket, 0.2 seconds apart, each in
// 0.5 seconds, and the word wrong rises in beside each ticket that it misreads as its bar grows, with a ring in its
// colour as it lands.
const scores = (moments, kind, column, from) => {
  TICKETS.forEach((ticket, row) => assert.ok(within(grows(inColour(track(moments, barIn(column, row)), COLORS[column], `bar ${row + 1} of column ${column + 1}`), Math.abs(LENGTH(SCORES[column][row])), `bar ${row + 1} of column ${column + 1}`, 0.5),
    at(kind, from + 0.2 * row), 0.03), `bar ${row + 1} of column ${column + 1} comes ${(from + 0.2 * row).toFixed(1)} seconds into the step`));
  const mark = column === 0 ? INK : COLORS[column];
  WRONG[column].forEach((row) => {
    assert.ok(within(settlesOn(inColour(track(moments, textOf('wrong', ZERO[column] + 66, Y(row))), mark, `wrong beside ticket ${row + 1}`), Y(row), `wrong beside ticket ${row + 1}`), at(kind, from + 0.2 * row), 0.03), 'with its bar');
    assert.ok(within(closesOn(moments, mark, partBox(ZERO[column] + 66, Y(row), '', 'wrong'), `wrong beside ticket ${row + 1}`), at(kind, from + 0.2 * row + 0.4), 0.03), 'rung as it lands');
  });
};

test('in motion the tickets come one after another, 0.2 seconds apart, each rising into its row as it fades in, and a white ring closes on the word refund in each ticket that holds it as its row lands', () => {
  const moments = momentsOf(beatOf('tickets'));
  TICKETS.forEach(([text, label], row) => {
    for (const [said, x, color, what] of [[row < 6 ? 'old' : 'new', 28, DIM, 'age'], [text, 60, INK, 'text'], [label === 1 ? 'billing' : 'shipping', 232, DIM, 'kind']]) {
      const came = settlesOn(inColour(track(moments, textOf(said, x, Y(row))), color, `the ${what} of ticket ${row + 1}`), Y(row), `the ${what} of ticket ${row + 1}`);
      assert.ok(within(came, at('tickets', 0.4 + 0.2 * row), 0.03), `ticket ${row + 1} comes ${(0.4 + 0.2 * row).toFixed(1)} seconds into the step`);
    }
  });
  for (const row of [0, 2, 6, 8, 9, 11]) {
    const text = TICKETS[row][0];
    assert.ok(within(closesOn(moments, INK, partBox(60, Y(row), text.slice(0, text.indexOf('refund')), 'refund'), `refund in ticket ${row + 1}`), at('tickets', 0.8 + 0.2 * row), 0.03), 'rung as its row lands');
  }
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the first column opens: its name and its sides rise in, its line grows down from its top, and the boxes of a round of old tickets drop in one after another; its bars grow ticket by ticket, the word wrong rises in beside the four new tickets that it misreads with a white ring as each lands, and its count fades in with the last bar and is rung', () => {
  const moments = momentsOf(beatOf('before'));
  opens(moments, 'before', 0, OLD.map((ticket, place) => [0.4 + 0.1 * place, DIM]));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('a round of training', 28, 308)), DIM, 'the name of the boxes'), 308, 'the name of the boxes'), at('before', 0.4), 0.03), 'the name of the boxes comes with them');
  scores(moments, 'before', 0, 0.4);
  assert.ok(within(fadesIn(inColour(track(moments, textOf(COUNTS[0], 380, 80)), INK, 'the count of the first column'), 80, 'the count of the first column'), at('before', 2.6), 0.03), 'the count fades in with the last bar');
  assert.ok(within(closesOn(moments, INK, centerBox(380, 80, COUNTS[0]), 'the count of the first column'), at('before', 3.3), 0.03), 'then it is rung');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the column as shipped opens in red with the boxes of a round of new tickets; its bars grow ticket by ticket from a second into the step, the word wrong rises in beside refund my order and refund please with a red ring as each lands, and its count fades in with the last bar and is rung in red', () => {
  const moments = momentsOf(beatOf('shipped'));
  opens(moments, 'shipped', 1, NEW.map((ticket, place) => [0.4 + 0.1 * place, RED]));
  scores(moments, 'shipped', 1, 1.0);
  assert.ok(within(fadesIn(inColour(track(moments, textOf(COUNTS[1], 570, 80)), INK, 'the count as shipped'), 80, 'the count as shipped'), at('shipped', 3.2), 0.03), 'the count fades in with the last bar');
  assert.ok(within(closesOn(moments, RED, centerBox(570, 80, COUNTS[1]), 'the count as shipped'), at('shipped', 3.6), 0.03), 'then it is rung, as late as the step lets a ring be');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the weights rise in, red rings close on the two old tickets that what shipped misreads, a white one on the weight before and a red one on the weight after; then the result as shipped rises in, with red rings on how many old tickets it reads rightly and on where the weight went', () => {
  const moments = momentsOf(beatOf('lost'));
  for (const [text, x, color] of [['the weight of refund', 28, DIM], [WEIGHTS[0], 380, INK], [WEIGHTS[1], 570, RED]])
    assert.ok(within(settlesOn(inColour(track(moments, textOf(text, x, 324)), color, text), 324, text, 0.5), at('lost', 0.4), 0.03), `${text} comes first`);
  assert.ok(within(settlesOn(inColour(track(moments, textOf(SHIPPED_LINE, 28, 386)), RED, 'the result as shipped'), 386, 'the result as shipped', 0.5), at('lost', 2.6), 0.03), 'the result as shipped comes at 2.6 seconds');
  const rung = [[RED, partBox(60, Y(0), '', 'refund my order'), 1.0], [RED, partBox(60, Y(2), '', 'refund please'), 1.3], [INK, centerBox(380, 324, WEIGHTS[0]), 1.8], [RED, centerBox(570, 324, WEIGHTS[1]), 2.1],
    [RED, partBox(28, 386, 'as shipped: ', '4 of 6 old tickets read rightly'), 3.2], [RED, partBox(28, 386, 'as shipped: 4 of 6 old tickets read rightly; the weight of refund ', 'went from +1.48 to -0.68'), 3.5]];
  for (const [color, box, seconds] of rung) assert.ok(within(closesOn(moments, color, box, `the ring at ${seconds} seconds`), at('lost', seconds), 0.03), `rung ${seconds} seconds into the step`);
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the column of the rule opens in green, and the boxes of a round of the mix drop in one after another, 2.4 / 9 seconds apart; as each old one lands, white rings close on its box and on the text of the old ticket that it is, taken in turn', () => {
  const moments = momentsOf(beatOf('mix'));
  opens(moments, 'mix', 2, MIX.map((from_, place) => [0.4 + 2.4 * place / 9, from_ === 'old' ? DIM : GREEN]));
  [[2, 0], [5, 1], [8, 2]].forEach(([place, row]) => {
    const lands = at('mix', 0.4 + 2.4 * place / 9 + 0.4);
    assert.ok(within(closesOn(moments, INK, aroundBox([BOX_X(2, place), 300, 8, 8]), `old box ${place + 1}`), lands, 0.03) && within(closesOn(moments, INK, partBox(60, Y(row), '', OLD[row][0]), `old ticket ${row + 1}`), lands, 0.03),
      `old ticket ${row + 1} is rung as its box lands`);
  });
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the bars of the rule grow ticket by ticket, and green rings close on the bars of refund my order and refund please as they have grown, on its count as it has faded in, and on its weight of refund as it comes with the result of the rule', () => {
  const moments = momentsOf(beatOf('rule'));
  scores(moments, 'rule', 2, 0.4);
  assert.ok(within(closesOn(moments, GREEN, aroundBox(barBox(2, 0)), 'the bar of refund my order'), at('rule', 0.9), 0.03) && within(closesOn(moments, GREEN, aroundBox(barBox(2, 2)), 'the bar of refund please'), at('rule', 1.3), 0.03),
    'the old tickets that what shipped forgot stand on their side again');
  assert.ok(within(fadesIn(inColour(track(moments, textOf(COUNTS[2], 760, 80)), INK, 'the count of the rule'), 80, 'the count of the rule'), at('rule', 2.6), 0.03) && within(closesOn(moments, GREEN, centerBox(760, 80, COUNTS[2]), 'the count of the rule'), at('rule', 3.3), 0.03));
  for (const [text, x, y] of [[WEIGHTS[2], 760, 324], [RULE_LINE, 28, 404]]) assert.ok(within(settlesOn(inColour(track(moments, textOf(text, x, y)), GREEN, text), y, text, 0.5), at('rule', 3.2), 0.03), `${text} comes at 3.2 seconds`);
  assert.ok(within(closesOn(moments, GREEN, centerBox(760, 324, WEIGHTS[2]), 'the weight of the rule'), at('rule', 3.6), 0.03));
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the two lines of the practice variation rise in, amber rings close on what every round mixes in as shipped and in turn and on what the model misreads each way; then the line of the answer rises in, with an amber ring on every old ticket having its turn', () => {
  const moments = momentsOf(beatOf('practice'));
  for (const [text, y] of [[PRACTICE, 342], [PRACTICE_TURN, 364]]) assert.ok(within(settlesOn(inColour(track(moments, textOf(text, 28, y)), AMBER, text), y, text, 0.5), at('practice', 0.4), 0.03), `${text} comes first`);
  assert.ok(within(settlesOn(inColour(track(moments, textOf(PRACTICE_LINE, 28, 422)), AMBER, 'the line of the answer'), 422, 'the line of the answer', 0.5), at('practice', 2.6), 0.03), 'the line of the answer comes at 2.6 seconds');
  const rung = [[342, 'practice: 12 old tickets; as shipped every round mixes in ', '1, 2 and 3', 1.0], [364, 'practice: in turn, the rounds mix in ', '1 2 3, then 4 5 6, then 7 8 9, then 10 11 12', 1.4],
    [342, 'practice: 12 old tickets; as shipped every round mixes in 1, 2 and 3, and the model ', 'misreads 1', 1.8], [364, 'practice: in turn, the rounds mix in 1 2 3, then 4 5 6, then 7 8 9, then 10 11 12; the model ', 'misreads 0', 2.2],
    [422, 'practice: each round takes up the old tickets where the last one stopped, so that ', 'every old ticket has its turn', 3.2]];
  for (const [y, before, text, seconds] of rung) assert.ok(within(closesOn(moments, AMBER, partBox(28, y, before, text), text), at('practice', seconds), 0.03), `${text} is rung ${seconds} seconds into the step`);
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.heads, ...motion.lines, ...motion.boxes.flat(), ...motion.bars.flat(), ...motion.wrong.flat(), ...motion.counts, ...Object.values(motion.texts)];
    assert.ok(values.length === 12 + 3 + 3 + 21 + 36 + 36 + 3 + 6 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([Object.fromEntries(Object.entries(lines).map(([key, pieces]) => [key, pieces.join('')])), lines.practice[1], lines.practiceTurn[3], lines.shipped[1], lines.shipped[3], lines.practiceLine[1]],
    [{ practice: PRACTICE, practiceTurn: PRACTICE_TURN, shipped: SHIPPED_LINE, rule: RULE_LINE, practiceLine: PRACTICE_LINE }, '1, 2 and 3', 'misreads 0', '4 of 6 old tickets read rightly', 'went from +1.48 to -0.68', 'every old ticket has its turn'],
    'the pieces that the rings point into make up the lines that are drawn');
  assert.deepEqual([wordIn('go where is my refund', 'refund'), wordIn('refund my order', 'refund'), wordIn('track my parcel', 'refund'), wordIn('refund the order that I placed a week ago', 'ago'), wordIn('refund the order that I placed a week ago', 'refund'), wordIn('refunds please', 'refund')],
    [['go where is my ', 'refund'], ['', 'refund'], null, null, ['', 'refund'], null], 'the word is found where the picture writes it, whole, and not past the cut');
  SCORES.forEach((values, column) => values.forEach((value, row) => assert.deepEqual(barOf(column, row, value), barBox(column, row), `the bar of ticket ${row + 1} in column ${column + 1}`)));
  assert.deepEqual([barOf(0, 0, SCORES[0][0], 0.5), barOf(0, 1, SCORES[0][1], 0.5), barOf(0, 1, SCORES[0][1], 0), boxAt(2, 9, 8), countOf(trace.models[1], OLD, NEW)], [[381, 106, 15.5, 8], [366, 122, 14, 8], [380, 122, 0, 8], [800, 300, 8, 8], COUNTS[1]],
    'half grown, a bar to the right stands one past the line and a bar to the left ends at it; the last box of the mix; the count as shipped');
  assert.deepEqual([0, 1, 2].map((column) => TICKETS.map(([, label], row) => row).filter((row) => isWrong(trace.models[column], row, TICKETS[row][1]))), WRONG, 'the tickets on the wrong side of each line');
});

test('for other inputs too every step ends on the picture at rest, and the motion follows the tickets: two new tickets, an old ticket after every three new ones, another word, one ticket of each, a ticket too long for its place, and a rule that misreads an old ticket too', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variants = {
    kept: other({ new: [['go invoice wrong', 1], ['go parcel lost', 0]] }),
    every3: other({ every: 3 }),
    parcel: other({ word: 'parcel' }),
    small: other({ old: [['refund', 1]], new: [['go refund', 0]], every: 1 }),
    long: other({ old: [['refund the order that I placed a week ago', 1], ['track my parcel', 0]], rounds: 300 }),
    few: other({ old: [['refund', 1], ['credit', 1], ['parcel', 0]], new: [['go refund', 0], ['go credit', 0], ['go credit late', 0], ['go invoice', 1]], every: 4 }),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The ends of a text at 6.3 px a sign, as it is set at its place.
  const spanOf = (item) => { const wide = [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1); return item.align === 'center' ? [item.x - wide / 2, item.x + wide / 2] : (item.align === 'right' ? [item.x - wide, item.x] : [item.x, item.x + wide]); };
  // The rings of a step; every ring and text inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 55 && path.box[3] <= H && path.box.every(Number.isFinite), `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => { const [left, right_] = spanOf(item); assert.ok(left >= 0 && right_ <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`); });
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    kept: [2, 1, 1, 4, 2, 2, 5], every3: [6, 5, 3, 6, 4, 4, 5], parcel: [5, 5, 3, 6, 6, 4, 5], small: [2, 2, 2, 5, 2, 3, 5], long: [5, 4, 1, 4, 5, 2, 5], few: [2, 4, 3, 6, 2, 4, 5] });
  const { kept, every3, parcel, small, long, few } = variants;
  // One ticket of each: the second comes 1.2 seconds after the first, and so does its bar; the mix has two boxes, and the
  // old one lands at two seconds, 761 px in.
  assert.ok(within(settlesOn(track(stepOf(small, 'tickets'), textOf('go refund', 60, Y(1))), Y(1), 'the second of two tickets'), atIn(small, 'tickets', 1.6), 0.03)
    && within(closesOn(stepOf(small, 'tickets'), INK, partBox(60, Y(1), 'go ', 'refund'), 'refund in the second of two tickets'), atIn(small, 'tickets', 2.0), 0.03)
    && within(closesOn(stepOf(small, 'mix'), INK, aroundBox([761, 300, 8, 8]), 'the old box of two'), atIn(small, 'mix', 2.0), 0.03), 'one ticket of each');
  // An old ticket after every three new ones: eight boxes 0.3 seconds apart, the old ones fourth and eighth.
  assert.ok(within(dropsOn(track(stepOf(every3, 'mix'), boxIn(2, 3, 750)), 300, 'the first old box of eight'), atIn(every3, 'mix', 1.3), 0.03)
    && within(closesOn(stepOf(every3, 'mix'), INK, aroundBox([794, 300, 8, 8]), 'the second old box of eight'), atIn(every3, 'mix', 2.9), 0.03)
    && within(closesOn(stepOf(every3, 'mix'), INK, partBox(60, Y(1), '', 'track my parcel'), 'the second old ticket'), atIn(every3, 'mix', 2.9), 0.03), 'an old ticket after every three new ones');
  // Another word: the rings close on parcel where it stands, in the five tickets that hold it.
  for (const [row, before] of [[1, 'track my '], [3, ''], [5, 'where is the '], [6, 'go refund '], [11, 'go refund ']])
    assert.ok(within(closesOn(stepOf(parcel, 'tickets'), INK, partBox(60, Y(row), before, 'parcel'), `parcel in ticket ${row + 1}`), atIn(parcel, 'tickets', 0.8 + 0.2 * row), 0.03), `parcel in ticket ${row + 1}`);
  // Two new tickets: what shipped forgets no old ticket, so no ticket is rung in red, and the weight stayed.
  assert.ok(within(closesOn(stepOf(kept, 'lost'), RED, partBox(28, 386, 'as shipped: 6 of 6 old tickets read rightly; the weight of refund ', 'stayed at +1.48'), 'the weight that stayed'), atIn(kept, 'lost', 3.5), 0.03), 'two new tickets');
  // A ticket too long for its place: the ring closes on refund at its start, and on the ticket as it is cut; with two old
  // tickets the first comes into the mix again after the second, and is rung again.
  const longMix = stepOf(long, 'mix');
  assert.ok(within(closesOn(stepOf(long, 'tickets'), INK, partBox(60, Y(0), '', 'refund'), 'refund in the long ticket'), atIn(long, 'tickets', 0.8), 0.03)
    && within(closesOn(longMix.filter(([t]) => t < atIn(long, 'mix', 2.5)), INK, partBox(60, Y(0), '', 'refund the order that...'), 'the long ticket as it is cut'), atIn(long, 'mix', 0.4 + 2.4 * 2 / 9 + 0.4), 0.03)
    && within(closesOn(longMix.filter(([t]) => t >= atIn(long, 'mix', 2.5)), INK, partBox(60, Y(0), '', 'refund the order that...'), 'the long ticket when its turn comes again'), atIn(long, 'mix', 0.4 + 2.4 * 8 / 9 + 0.4), 0.03), 'a ticket too long for its place');
  // A rule that misreads an old ticket too: the bar of refund is rung in green, and credit, which the rule misreads as well,
  // gets its ring on the word wrong beside it, not on its bar.
  assert.ok(within(closesOn(stepOf(few, 'rule'), GREEN, aroundBox(barOf(2, 0, few.traced.models[2].scores[0])), 'the bar of refund'), atIn(few, 'rule', 0.9), 0.03)
    && within(closesOn(stepOf(few, 'rule'), GREEN, partBox(826, Y(1), '', 'wrong'), 'wrong beside credit'), atIn(few, 'rule', 0.4 + 2.4 / 7 + 0.4), 0.03), 'a rule that misreads an old ticket too');
});
