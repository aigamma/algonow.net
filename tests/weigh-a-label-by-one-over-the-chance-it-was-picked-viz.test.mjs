// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chanceOf, given, picked, plain, weighted, onePlace, share, effective, groupsOf, countsOf, joined, some, twoPlaces, shownDraw, sentWords, weightWords, sums, rowY, rowX, X_NOTE, ROWS, LINES, ROOM, W, H,
  STEP_MS, COME } from '../scenarios/weigh-a-label-by-one-over-the-chance-it-was-picked/visuals/pickWeightsModel.js';
import { DROP } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/weigh-a-label-by-one-over-the-chance-it-was-picked/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('prompts.json'), 'utf8'));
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the twenty prompts with their margin, their chance, the first three places of their draw, whether they were sent and whether the student agrees, and for the ones that were sent the weight of the rule.
const line_ = (id, margin, chance, draw, agrees, weight) => ({ id, margin, chance, draw, sent: weight !== null, agrees, weight });
const LINES_ = [line_(1, '0.03', '1.00', '0.134', false, '1.0'), line_(2, '0.08', '1.00', '0.847', false, '1.0'), line_(3, '0.12', '1.00', '0.763', true, '1.0'), line_(4, '0.17', '1.00', '0.255', false, '1.0'), line_(5, '0.22', '0.50', '0.495', true, '2.0'),
  line_(6, '0.27', '0.50', '0.449', false, '2.0'), line_(7, '0.31', '0.50', '0.651', true, null), line_(8, '0.36', '0.50', '0.788', true, null), line_(9, '0.42', '0.50', '0.093', false, '2.0'), line_(10, '0.47', '0.50', '0.028', true, '2.0'),
  line_(11, '0.52', '0.25', '0.835', true, null), line_(12, '0.58', '0.25', '0.432', true, null), line_(13, '0.63', '0.25', '0.762', true, null), line_(14, '0.67', '0.25', '0.002', true, '4.0'), line_(15, '0.72', '0.25', '0.445', false, null),
  line_(16, '0.76', '0.25', '0.721', true, null), line_(17, '0.81', '0.25', '0.228', true, '4.0'), line_(18, '0.86', '0.25', '0.945', true, null), line_(19, '0.91', '0.25', '0.901', true, null), line_(20, '0.96', '0.25', '0.030', true, '4.0')];
const SENT = [1, 2, 3, 4, 5, 6, 9, 10, 14, 17, 20];
// Places in the picture, worked out apart from the model. A prompt has a line, ten lines to a half of the picture: the first at 92 and the others 21 apart, under headings at 72. The first ten prompts begin at 28 and the others at 468. From there its margin stands 28 to the
// right, its chance 82, its draw 136, whether the student agrees 190, what it counts for as shipped 262, and its weight by the rule 342. A box of 6 stands 12 left of a count as shipped that the rule changes, 7 above its line, and of each weight of the rule. Under the lines, at
// 304 and 320, stand the prompts that were sent, by chance, and what the weights make.
const Y = (place) => 92 + 21 * (place % 10);
const X = (place) => (place < 10 ? 28 : 468);
const TITLE = 'the student agrees on 54.5% of the labeled prompts, and on 70.8% by weight; on all 20 it is 70.0%';
const SECOND = 'every unsure prompt is sent to the teacher and a part of the sure ones, so the labels are not the traffic';
const SENT_LINE = 'sent to the teacher: 4 of 4 prompts with a chance of 1.00, 4 of 6 with 0.50 and 3 of 10 with 0.25';
const WEIGHTS_LINE = 'a label counts for 1 over its chance: 4 x 1.0, 4 x 2.0 and 3 x 4.0 make 24.0, for the 20 prompts';
const PRACTICE = 'practice: as shipped 11 labels count as 11.0, as if every label had the same weight';
const PRACTICE_WORTH = 'practice: with the answer 11 labels count as 8.5 of equal weight: the square of 24.0 over 68.0';
const OLD_LINE = 'as shipped: the student agrees on 6 of 11 labeled prompts, 54.5%';
const NEW_LINE = 'with the rule: on 17.0 of 24.0 by weight, 70.8%; on all 20 prompts it is 14 of 20, 70.0%';
const PRACTICE_LINE = 'practice: labels of unequal weight are worth fewer labels';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the headings, the prompts and the two lines under them, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn: the headings of each half, then the prompts, then the two lines.
const heads = (now, x) => [['id', x, 72, DIM, 1], ['margin', x + 28, 72, DIM, 1], ...((now.chances ?? 0) > 0 ? [['chance', x + 82, 72, DIM, 1]] : []), ...((now.drawn ?? 0) > 0 ? [['draw', x + 136, 72, DIM, 1], ['agrees', x + 190, 72, DIM, 1]] : []),
  ...((now.counted ?? 0) > 0 ? [['as shipped', x + 250, 72, DIM, 1]] : []), ...((now.ruled ?? 0) > 0 ? [['the rule', x + 330, 72, DIM, 1]] : [])];
const wantedTable = (now) => [...heads(now, 28), ...heads(now, 468),
  ...LINES_.slice(0, now.rows ?? 0).flatMap((line, place) => [[String(line.id), X(place), Y(place), INK, 1], [line.margin, X(place) + 28, Y(place), INK, 1], ...(place < (now.chances ?? 0) ? [[line.chance, X(place) + 82, Y(place), DIM, 1]] : []),
    ...(place < (now.drawn ?? 0) ? [[line.draw, X(place) + 136, Y(place), line.sent ? INK : DIM, 1], ...(line.sent ? [] : [['not sent', X(place) + 190, Y(place), DIM, 1]])] : []),
    ...(line.sent && place < (now.counted ?? 0) ? [[line.agrees ? 'yes' : 'no', X(place) + 190, Y(place), INK, 1], ['1', X(place) + 262, Y(place), line.weight === '1.0' ? INK : RED, 1]] : []),
    ...(line.sent && place < (now.ruled ?? 0) ? [[line.weight, X(place) + 342, Y(place), GREEN, 1]] : [])]),
  ...((now.sentLine ?? 0) > 0 ? [[SENT_LINE, 28, 304, INK, four(now.sentLine)]] : []), ...((now.weightsLine ?? 0) > 0 ? [[WEIGHTS_LINE, 28, 320, GREEN, four(now.weightsLine)]] : [])];
// What the boxes must be: a red box before each count as shipped whose weight by the rule is not 1, and a green one before each weight of the rule.
const wantedBoxes = (now) => LINES_.slice(0, now.rows ?? 0).flatMap((line, place) => [...(line.sent && place < (now.counted ?? 0) && line.weight !== '1.0' ? [[X(place) + 250, Y(place) - 7, 6, 6, RED, 1]] : []),
  ...(line.sent && place < (now.ruled ?? 0) ? [[X(place) + 330, Y(place) - 7, 6, 6, GREEN, 1]] : [])]);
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
  assert.deepEqual([data.seed, data.prompts.map((prompt) => [prompt[0], twoPlaces(prompt[1]), prompt[2]]), data.draws.map(shownDraw), data.practice.map((row) => row[0]), trace.prompts.map((row) => [row.id, twoPlaces(row.margin), twoPlaces(row.chance), shownDraw(row.draw), row.picked, row.agrees,
    row.weight === null ? null : onePlace(row.weight)]), trace.groups, trace.shipped, trace.rule, trace.truth, trace.practice.shipped, trace.practice.answer, trace.practice.text, trace.practice.counts, trace.practice.labeled === data.practice],
    [1, LINES_.map((line) => [line.id, line.margin, line.agrees]), LINES_.map((line) => line.draw), SENT, LINES_.map((line) => [line.id, line.margin, line.chance, line.draw, line.sent, line.agrees, line.weight]), [[1, 4, 4, 4], [0.5, 6, 4, 8], [0.25, 10, 3, 12]],
      { agreed: 6, size: 11, share: '54.5%' }, { agreed: 17, total: 24, share: '70.8%' }, { agreed: 14, size: 20, share: '70.0%' }, 11, 576 / 68, '8.5', [[1, 4], [2, 4], [4, 3]], true]);
  // The lesson once more, by hand: a prompt is sent when its draw is below the chance of its margin; the plain count, the weights, and the count of all twenty.
  const sent = LINES_.filter((line) => Number(line.draw) < Number(line.chance));
  const weights = sent.map((line) => 1 / Number(line.chance));
  assert.deepEqual([sent.map((line) => line.id), LINES_.map((line) => (Number(line.margin) < 0.2 ? '1.00' : (Number(line.margin) < 0.5 ? '0.50' : '0.25'))), [sent.filter((line) => line.agrees).length, sent.length], Math.round(1000 * 6 / 11) / 10,
    [sent.filter((line) => line.agrees).reduce((total, line) => total + 1 / Number(line.chance), 0), weights.reduce((total, weight) => total + weight, 0)], Math.round(1000 * 17 / 24) / 10, LINES_.filter((line) => line.agrees).length, 100 * 14 / 20,
    weights.reduce((total, weight) => total + weight * weight, 0), Math.round(10 * 24 * 24 / 68) / 10, sent.map((line) => line.weight), LINES_.filter((line) => !line.sent).length],
    [SENT, LINES_.map((line) => line.chance), [6, 11], 54.5, [17, 24], 70.8, 14, 70, 68, 8.5, weights.map((weight) => `${weight}.0`), 9],
    'eleven draws lie below their chance; the student agrees on 6 of those 11 prompts, 54.5%; the weights of the eleven make 24 and those of the agreeing ones 17, 70.8%; on all twenty it is 14, 70%; and 576 over 68 is 8.5');

  // The port of the functions, against what Python gives: the chance of 12 margins made by hand; 23 shares, three of them of nothing; for 12 lists of labeled prompts the plain count, the weighted one and what the labels are worth by both versions of the practice variation;
  // and the prompts that are picked with 6 lists of draws made by hand.
  for (const [margin, chance] of python.chances) assert.equal(chanceOf(margin), chance, String(margin));
  for (const [part, whole, wanted] of python.shares) assert.deepEqual(tried(() => share(part, whole)), wanted, `${part} of ${whole}`);
  for (const entry of python.lists) {
    const before = JSON.stringify(entry.labeled);
    assert.deepEqual([tried(() => plain(entry.labeled)), tried(() => weighted(entry.labeled)), tried(() => effective(entry.labeled, false)), tried(() => effective(entry.labeled, true)), tried(() => effective(entry.labeled))],
      [entry.plain, entry.weighted, entry.shipped, entry.answer, entry.answer], before.slice(0, 80));
    assert.equal(JSON.stringify(entry.labeled), before, 'the labels are as they were');
  }
  for (const entry of python.picks) assert.deepEqual(picked(entry.prompts, given(entry.draws)), entry.picked, JSON.stringify(entry.draws));
  assert.deepEqual([python.chances.length, python.shares.length, python.lists.length, python.picks.length, python.shares.filter((row) => row[2].error).map((row) => row[2].error), python.lists.filter((entry) => entry.weighted.error).map((entry) => entry.weighted.says),
    python.lists.filter((entry) => entry.answer.error).length, python.shares.filter((row) => row[2] === '6.2%' || row[2] === '31.2%' || row[2] === '56.2%').length],
    [12, 23, 12, 6, ['ZeroDivisionError', 'ZeroDivisionError', 'ZeroDivisionError'], ['prompt 2 has a chance of 0.0', 'prompt 2 has a chance of -0.5', 'prompt 2 has a chance of 1.5'], 1, 3]);

  // The same functions, against what they must give, worked out by hand.
  const three = [[1, 0.1, true], [2, 0.3, false], [3, 0.7, true]];
  const handed = given([0.1, 0.2]);
  assert.deepEqual([[0, 0.19, 0.2, 0.49, 0.5, 1].map(chanceOf), picked(three, given([0.999, 0.5, 0.25])), picked(three, given([0, 0, 0])).map((row) => row[0]), picked(three, given([0.5, 0.499, 0.249])).map((row) => row[2]), picked([], given([])),
    [handed.random(), handed.random(), handed.random()], plain([[1, 0.5, 1, true], [2, 0.5, 1, false]]), plain([[true], [false], [true]]), plain([]), weighted([[1, 0.1, 1, true], [2, 0.3, 0.5, false], [3, 0.7, 0.25, true]]), weighted([]),
    [6.25, 18.75, 0.25, 0.75, 576 / 68, 24, 0, 2.5, 1.25, 3.125, 56.25, 43.75, 100].map(onePlace), share(6, 11), share(1, 16), share(3, 16), share(0, 5), effective([[1, 0.1, 1, true], [2, 0.1, 1, true], [3, 0.1, 1, false], [4, 0.9, 0.25, true]]),
    effective([]), effective([[7, 0.9, 0.25, false]]), effective([[1, 0.1, 1, true], [2, 0.9, 0.25, true]], false), effective([], false)],
    [[1, 1, 0.5, 0.5, 0.25, 0.25], [[1, 0.1, 1, true]], [1, 2, 3], [1, 0.5, 0.25], [], [0.1, 0.2, undefined], [1, 2], [2, 3], [0, 0], [5, 7], [0, 0], ['6.2', '18.8', '0.2', '0.8', '8.5', '24.0', '0.0', '2.5', '1.2', '3.1', '56.2', '43.8', '100.0'], '54.5%', '6.2%', '18.8%', '0.0%',
      49 / 19, 0, 1, 2, 0],
    'a draw equal to its chance does not pick and a draw of zero always does; a number that ends exactly on a 5 after its first place goes to the even digit, as in Python: 6.25 is 6.2 and 18.75 is 18.8; three labels of weight 1 and one of weight 4 count as 49 over 19');
  assert.deepEqual([tried(() => weighted([[5, 0.5, 0, true]])), tried(() => weighted([[1, 0.1, 1, true], [9, 0.5, NaN, true], [4, 0.5, 2, true]])).error, tried(() => weighted([[1, 0.1, 1, true], [9, 0.5, NaN, true], [4, 0.5, 2, true]])).says.startsWith('prompt 9 has a chance of '),
    tried(() => weighted([[9, 0.5, NaN, true]])).error, tried(() => weighted([[1, 0.1, 1, true], [9, 0.5, 2, true], [4, 0.5, 0, true]])), tried(() => weighted([[3, 0.1, 1.0000001, true]])), tried(() => weighted([[3, 0.1, -1, true]])), tried(() => weighted([[3, 0.1, '0.5', true]])),
    tried(() => weighted([[3, 0.1, undefined, true]])), tried(() => share(1, 0)), tried(() => share(0, 0)), tried(() => effective([[1, 0.5, 0, true]])), tried(() => weighted([[3, 0.1, 1e-300, true], [4, 0.1, 1, true]]))[1] > 1e299],
    [{ error: 'ValueError', says: 'prompt 5 has a chance of 0.0' }, 'ValueError', true, 'ValueError', { error: 'ValueError', says: 'prompt 9 has a chance of 2.0' }, { error: 'ValueError', says: 'prompt 3 has a chance of 1.0000001' }, { error: 'ValueError', says: 'prompt 3 has a chance of -1.0' },
      { error: 'TypeError', says: 'a chance is a number' }, { error: 'TypeError', says: 'a chance is a number' }, { error: 'ZeroDivisionError' }, { error: 'ZeroDivisionError' }, { error: 'ZeroDivisionError' }, true],
    'a chance of zero, below zero or above 1, or one that is no number, is refused with the id of the prompt; the first such prompt is named; a text or nothing in the place of a chance is a TypeError, as in Python; a share of nothing is a division by zero, and so is the worth of a label with a chance of zero');
  const some_ = [[1, 0.1, true], [2, 0.6, false], [3, 0.3, true], [4, 0.7, true], [5, 0.15, false]];
  const picks_ = [[1, 0.1, 1, true], [4, 0.7, 0.25, true], [5, 0.15, 1, false]];
  assert.deepEqual([groupsOf(some_, picks_), groupsOf([], []), countsOf(picks_), countsOf([]), countsOf([[1, 0.5, 0.25, true], [2, 0.5, 0.5, true], [3, 0.5, 0.25, false]]), sums([[1, 4], [2, 4], [4, 3]]), sums([]), sums([[4, 2], [1, 1], [2, 1]]),
    sentWords([[1, 4, 4, 4], [0.5, 6, 4, 8], [0.25, 10, 3, 12]]), sentWords([[0.25, 1, 0, 0]]), sentWords([[0.5, 2, 1, 2], [1, 1, 1, 1]]), weightWords([[1, 4, 4, 4], [0.5, 6, 4, 8], [0.25, 10, 3, 12]]), weightWords([[0.25, 1, 0, 0]]), joined([]), joined(['a']),
    joined(['a', 'b']), joined(['a', 'b', 'c']), some(0, 'day', 'days'), some(1, 'day', 'days'), some(2, 'day', 'days'), [1, 0.5, 0.25, 0.03, 0].map(twoPlaces), [0.49543508709194095, 0.4999, 0.2499, 0, 0.9999, 0.5, 0.0305].map(shownDraw), [0, 1, 9, 10, 19].map(rowY),
    [0, 9, 10, 19].map(rowX), X_NOTE, ROWS, LINES, ROOM],
    [[[1, 2, 2, 2], [0.25, 2, 1, 4], [0.5, 1, 0, 0]], [], [[1, 2], [4, 1]], [], [[4, 2], [2, 1]], [24, 68], [0, 0], [11, 37], '4 of 4 prompts with a chance of 1.00, 4 of 6 with 0.50 and 3 of 10 with 0.25', '0 of 1 prompt with a chance of 0.25',
      '1 of 2 prompts with a chance of 0.50 and 1 of 1 with 1.00', '4 x 1.0, 4 x 2.0 and 3 x 4.0', '0 x 4.0', '', 'a', 'a and b', 'a, b and c', '0 days', '1 day', '2 days', ['1.00', '0.50', '0.25', '0.03', '0.00'], ['0.495', '0.499', '0.249', '0.000', '0.999', '0.500', '0.030'],
      [92, 113, 281, 92, 281], [28, 28, 468, 468], 28, { head: 72, top: 92, pitch: 21, half: 10, right: 468, margin: 28, chance: 82, draw: 136, agrees: 190, shipped: 262, rule: 342, box: 6, boxLeft: 12, boxUp: 7 }, { sent: 304, weights: 320 },
      { prompts: [2, 20], practice: [1, 20], id: 99, places: 2, chances: [1, 0.5, 0.25] }],
    'the chances stand in the order in which they first come, each with its prompts, the ones that were sent and their weight; of a draw the first three places are written, cut off: 0.4999 is written 0.499 and never as the chance it lies below');

  // Inputs that the picture refuses, each with the name of its error. Each is the lesson with one thing changed.
  const ROOM_ = '2 to 20 prompts and 1 to 20 labels of the practice variation, each with an id from 1 to 99, once, a margin from 0 to 1 with 2 places at most, and true or false for whether the student agrees; a label of the practice variation has a chance of 1, 0.5, 0.25';
  const DRAWS_ = 'a whole seed that is not below zero, and for each prompt a draw: a number that is at least 0 and below 1';
  const row = (changes, of = 'prompts') => ({ [of]: data[of].map((line, place) => (place === 1 ? changes(line) : line)) });
  const draw = (value) => ({ draws: data.draws.map((number, place) => (place === 1 ? value : number)) });
  const more = [21, 0.99, true];
  for (const [given_, message] of [[{ prompts: data.prompts.slice(0, 1), draws: data.draws.slice(0, 1) }, ROOM_], [{ prompts: [...data.prompts, more], draws: [...data.draws, 0.5] }, ROOM_], [{ prompts: [] }, ROOM_], [{ prompts: 'none' }, ROOM_], [{ prompts: null }, ROOM_],
    [{ prompts: [null, null] }, ROOM_], [{ prompts: ['abc', 'def'] }, ROOM_], [row(([id, margin, agrees]) => [id, margin]), ROOM_], [row(([id, margin, agrees]) => [id, margin, 0.5, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, margin, agrees, 0.5]), ROOM_], [row(([id, margin, agrees]) => [id, margin, agrees, agrees]), ROOM_], [row(([id, margin, agrees]) => [1, margin, agrees]), ROOM_],
    [row(([id, margin, agrees]) => [0, margin, agrees]), ROOM_], [row(([id, margin, agrees]) => [100, margin, agrees]), ROOM_], [row(([id, margin, agrees]) => [2.5, margin, agrees]), ROOM_], [row(([id, margin, agrees]) => ['2', margin, agrees]), ROOM_],
    [row(([id, margin, agrees]) => [id, -0.01, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, 1.01, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, 0.125, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, '0.08', agrees]), ROOM_],
    [row(([id, margin, agrees]) => [id, null, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, NaN, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, undefined, agrees]), ROOM_], [row(([id, margin, agrees]) => [id, margin, 1]), ROOM_],
    [row(([id, margin, agrees]) => [id, margin, 'yes']), ROOM_], [row(([id, margin, agrees]) => [id, margin, null]), ROOM_], [{ practice: [] }, ROOM_], [{ practice: [...data.practice, ...data.practice.map((line) => [line[0] + 30, line[1], line[2], line[3]])].slice(0, 21) }, ROOM_],
    [{ practice: null }, ROOM_], [{ practice: [null] }, ROOM_], [row(([id, margin, chance, agrees]) => [id, margin, agrees], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [id, margin, chance, agrees, 1], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [1, margin, chance, agrees], 'practice'), ROOM_],
    [row(([id, margin, chance, agrees]) => [id, margin, 0.3, agrees], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [id, margin, 0, agrees], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [id, margin, '0.5', agrees], 'practice'), ROOM_],
    [row(([id, margin, chance, agrees]) => [id, margin, 2, agrees], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [id, margin, chance, 0], 'practice'), ROOM_], [row(([id, margin, chance, agrees]) => [id, 2, chance, agrees], 'practice'), ROOM_],
    [row(([id, margin, chance, agrees]) => [100, margin, chance, agrees], 'practice'), ROOM_], [{ seed: -1 }, DRAWS_], [{ seed: 1.5 }, DRAWS_], [{ seed: '1' }, DRAWS_], [{ seed: undefined }, DRAWS_], [{ seed: null }, DRAWS_], [{ draws: data.draws.slice(0, 19) }, DRAWS_],
    [{ draws: [...data.draws, 0.5] }, DRAWS_], [{ draws: null }, DRAWS_], [{ draws: 'none' }, DRAWS_], [draw(1), DRAWS_], [draw(-0.1), DRAWS_], [draw('0.5'), DRAWS_], [draw(null), DRAWS_], [draw(NaN), DRAWS_], [draw(undefined), DRAWS_], [draw(1.5), DRAWS_]]) {
    assert.throws(() => buildTrace({ ...data, ...given_ }), named('ValueError', message), JSON.stringify(given_).slice(0, 160));
  }
  // Prompts of which none is sent have no share: a division by zero, as Python has it.
  assert.throws(() => buildTrace({ ...data, prompts: [[1, 0.2, true], [2, 0.9, false]], draws: [0.5, 0.25] }), named('ZeroDivisionError', 'division by zero'), 'no prompt is sent');
  const twenty = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((place) => [40 + place, 0.9, 0.25, place % 2 === 0]);
  assert.deepEqual([buildTrace({ ...data, ...row(([id, margin, agrees]) => [99, margin, agrees]) }).prompts[1].id, buildTrace({ ...data, ...row(([id, margin, agrees]) => [id, 0, agrees]) }).prompts[1].chance, buildTrace({ ...data, ...row(([id, margin, agrees]) => [id, 1, agrees]) }).prompts[1].chance,
    buildTrace({ ...data, ...draw(0) }).prompts[1].picked, buildTrace({ ...data, seed: 0 }).seed, buildTrace({ ...data, prompts: data.prompts.slice(0, 2), draws: data.draws.slice(0, 2) }).shipped, buildTrace({ ...data, practice: twenty }).practice.answer,
    buildTrace({ ...data, practice: data.practice.slice(0, 1) }).practice.counts, buildTrace({ ...data, ...row(([id, margin, chance, agrees]) => [99, 1, 0.25, agrees], 'practice') }).practice.counts],
    [99, 1, 0.25, true, 0, { agreed: 0, size: 2, share: '0.0%' }, 20, [[1, 1]], [[1, 3], [0.25 ** -1, 4], [2, 4]]],
    'an id of 99, margins of 0 and of 1, a draw of 0, a seed of 0, two prompts, and one label or twenty labels of the practice variation are inside the room');

  // Other inputs, on which the prompts fall another way, and what stands at the edge of the room.
  const small = other({ seed: 7, prompts: [[4, 0.1, true], [9, 0.7, false]], draws: [0.5, 0.1], practice: [[4, 0.1, 1, true]] });
  const mixed = other({ seed: 12, prompts: [[11, 0.05, true], [12, 0.2, false], [13, 0.49, true], [14, 0.5, true], [15, 1, false]], draws: [0.999, 0.5, 0.499, 0.25, 0.2499],
    practice: [[1, 0.1, 1, true], [2, 0.6, 0.25, false], [3, 0.7, 0.25, true], [4, 0.3, 0.5, true]] });
  const wide_ = () => other({ seed: 99, prompts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((place) => [80 + place, [0.19, 0.49, 1][place % 3], true]), draws: Array(20).fill(0), practice: twenty });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 304, 320, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([small.traced.seed, small.traced.groups, small.traced.shipped, small.traced.rule, small.traced.truth, small.traced.practice, lines(small), small.words, table(end(small)), boxes(end(small)),
    [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(seconds).rows), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[2].start + seconds).drawn), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[4].start + seconds).ruled),
    [small.of(999).rows, small.of(999).chances, small.of(999).drawn, small.of(999).counted, small.of(999).ruled]],
    [7, [[1, 1, 1, 1], [0.25, 1, 1, 4]], { agreed: 1, size: 2, share: '50.0%' }, { agreed: 1, total: 5, share: '20.0%' }, { agreed: 1, size: 2, share: '50.0%' }, { labeled: [[4, 0.1, 1, true]], shipped: 1, answer: 1, text: '1.0', counts: [[1, 1]] },
      ['the student agrees on 50.0% of the labeled prompts, and on 20.0% by weight; on all 2 it is 50.0%', 'sent to the teacher: 1 of 1 prompt with a chance of 1.00 and 1 of 1 with 0.25', 'a label counts for 1 over its chance: 1 x 1.0 and 1 x 4.0 make 5.0, for the 2 prompts',
        'practice: as shipped 1 label counts as 1.0, as if every label had the same weight', 'practice: with the answer 1 label counts as 1.0 of equal weight: the square of 1.0 over 1.0', 'as shipped: the student agrees on 1 of 2 labeled prompts, 50.0%',
        'with the rule: on 1.0 of 5.0 by weight, 20.0%; on all 2 prompts it is 1 of 2, 50.0%', PRACTICE_LINE],
      ['2 prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from 0.10 to 0.70.',
        'A label of the teacher costs a call, so not every prompt is sent. The chance of a prompt depends on its margin: 1.00 below a margin of 0.2, 0.50 below 0.5, and 0.25 from there on. No chance is zero.',
        'Each prompt draws a number from 0 to 1, here with the seed 7, and is sent when the number is below its chance. 2 of 2 prompts are sent: 1 of 1 prompt with a chance of 1.00 and 1 of 1 with 0.25.',
        'The teacher labels the 2 prompts that were sent, and the student agrees on 1. As shipped every label counts for 1: 1 of 2, 50.0%. But the labels are not the traffic: the unsure prompts are all there.',
        'The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of 0.25 stands for 4 prompts like it. The weights, 1 x 1.0 and 1 x 4.0, make 5.0, for the 2 prompts.',
        'By weight the student agrees on 1.0 of 5.0, 20.0%. On all 2 prompts, which only a table that is made up knows, it is 1 of 2, 50.0%. As shipped it was 50.0%.',
        'Practice variation: weights have a price. 1 label counts as 1.0 of equal weight: the square of the sum of the weights, 1.0, over the sum of their squares, 1.0.'],
      [['id', 28, 72, DIM, 1], ['margin', 56, 72, DIM, 1], ['chance', 110, 72, DIM, 1], ['draw', 164, 72, DIM, 1], ['agrees', 218, 72, DIM, 1], ['as shipped', 278, 72, DIM, 1], ['the rule', 358, 72, DIM, 1], ['4', 28, 92, INK, 1], ['0.10', 56, 92, INK, 1], ['1.00', 110, 92, DIM, 1],
        ['0.500', 164, 92, INK, 1], ['yes', 218, 92, INK, 1], ['1', 290, 92, INK, 1], ['1.0', 370, 92, GREEN, 1], ['9', 28, 113, INK, 1], ['0.70', 56, 113, INK, 1], ['0.25', 110, 113, DIM, 1], ['0.100', 164, 113, INK, 1], ['no', 218, 113, INK, 1], ['1', 290, 113, RED, 1],
        ['4.0', 370, 113, GREEN, 1], ['sent to the teacher: 1 of 1 prompt with a chance of 1.00 and 1 of 1 with 0.25', 28, 304, INK, 1], ['a label counts for 1 over its chance: 1 x 1.0 and 1 x 4.0 make 5.0, for the 2 prompts', 28, 320, GREEN, 1]],
      [[358, 85, 6, 6, GREEN, 1], [278, 106, 6, 6, RED, 1], [358, 106, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [2, 2, 2, 2, 2]],
    'two prompts in one half of the picture, with one heading for each column: the unsure one counts for 1 both ways, and the sure one for 1 as shipped, in red with a red box, and for 4.0 by the rule; the one label of the practice variation is told in the singular');
  assert.deepEqual([mixed.traced.prompts.map((row_) => [row_.id, row_.chance, shownDraw(row_.draw), row_.picked, row_.weight]), mixed.traced.groups, mixed.traced.shipped, mixed.traced.rule, mixed.traced.truth, mixed.traced.practice.shipped, mixed.traced.practice.text,
    mixed.traced.practice.counts, lines(mixed), mixed.words[0], mixed.words[2], mixed.words[3], mixed.words[4], mixed.words[5], mixed.words[6], table(end(mixed)).filter((entry) => entry[2] === 113), table(end(mixed)).filter((entry) => entry[2] === 176), boxes(end(mixed))],
    [[[11, 1, '0.999', true, 1], [12, 0.5, '0.500', false, null], [13, 0.5, '0.499', true, 2], [14, 0.25, '0.250', false, null], [15, 0.25, '0.249', true, 4]], [[1, 1, 1, 1], [0.5, 2, 1, 2], [0.25, 2, 1, 4]], { agreed: 2, size: 3, share: '66.7%' },
      { agreed: 3, total: 7, share: '42.9%' }, { agreed: 3, size: 5, share: '60.0%' }, 4, '3.3', [[1, 1], [4, 2], [2, 1]],
      ['the student agrees on 66.7% of the labeled prompts, and on 42.9% by weight; on all 5 it is 60.0%', 'sent to the teacher: 1 of 1 prompt with a chance of 1.00, 1 of 2 with 0.50 and 1 of 2 with 0.25',
        'a label counts for 1 over its chance: 1 x 1.0, 1 x 2.0 and 1 x 4.0 make 7.0, for the 5 prompts', 'practice: as shipped 4 labels count as 4.0, as if every label had the same weight',
        'practice: with the answer 4 labels count as 3.3 of equal weight: the square of 11.0 over 37.0', 'as shipped: the student agrees on 2 of 3 labeled prompts, 66.7%', 'with the rule: on 3.0 of 7.0 by weight, 42.9%; on all 5 prompts it is 3 of 5, 60.0%', PRACTICE_LINE],
      '5 prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from 0.05 to 1.00.',
      'Each prompt draws a number from 0 to 1, here with the seed 12, and is sent when the number is below its chance. 3 of 5 prompts are sent: 1 of 1 prompt with a chance of 1.00, 1 of 2 with 0.50 and 1 of 2 with 0.25.',
      'The teacher labels the 3 prompts that were sent, and the student agrees on 2. As shipped every label counts for 1: 2 of 3, 66.7%. But the labels are not the traffic: the unsure prompts are all there.',
      'The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of 0.25 stands for 4 prompts like it. The weights, 1 x 1.0, 1 x 2.0 and 1 x 4.0, make 7.0, for the 5 prompts.',
      'By weight the student agrees on 3.0 of 7.0, 42.9%. On all 5 prompts, which only a table that is made up knows, it is 3 of 5, 60.0%. As shipped it was 66.7%.',
      'Practice variation: weights have a price. 4 labels count as 3.3 of equal weight: the square of the sum of the weights, 11.0, over the sum of their squares, 37.0.',
      [['12', 28, 113, INK, 1], ['0.20', 56, 113, INK, 1], ['0.50', 110, 113, DIM, 1], ['0.500', 164, 113, DIM, 1], ['not sent', 218, 113, DIM, 1]], [['15', 28, 176, INK, 1], ['1.00', 56, 176, INK, 1], ['0.25', 110, 176, DIM, 1], ['0.249', 164, 176, INK, 1], ['no', 218, 176, INK, 1],
        ['1', 290, 176, RED, 1], ['4.0', 370, 176, GREEN, 1]], [[358, 85, 6, 6, GREEN, 1], [278, 127, 6, 6, RED, 1], [358, 127, 6, 6, GREEN, 1], [278, 169, 6, 6, RED, 1], [358, 169, 6, 6, GREEN, 1]]],
    'a draw equal to its chance is not sent, and one just below it is, written with its first three places and not as the chance; here the plain share is above the share of all the prompts and the weighted one below it; the labels of the practice variation are other '
    + 'labels than those of the worked example, four of them with weights that make 11.0');
  const one = other({ prompts: [[1, 0.6, true], [2, 0.9, false], [3, 0.1, true]], draws: [0.9, 0.9, 0.5] });
  const ten = other({ prompts: data.prompts.slice(0, 10), draws: data.draws.slice(0, 10) });
  const eleven = other({ prompts: data.prompts.slice(0, 11), draws: data.draws.slice(0, 11) });
  assert.deepEqual([one.traced.groups, one.traced.shipped, one.words[0], one.words[3], one.words[4], lines(one)[1], lines(one)[5], table(end(ten)).filter((entry) => entry[2] === 72).length, table(end(eleven)).filter((entry) => entry[2] === 72).length,
    table(end(eleven)).filter((entry) => entry[1] >= 468 && entry[2] > 72 && entry[2] < 300), end(ten).written.every((entry) => entry.y > 300 || entry.y < 60 || entry.x < 468), drawn(0.1, eleven.of).written.filter((entry) => entry.y === 72).map((entry) => [entry.text, entry.x])],
    [[[0.25, 2, 0, 0], [1, 1, 1, 1]], { agreed: 1, size: 1, share: '100.0%' },
      '3 prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from 0.10 to 0.90.', 'The teacher labels the 1 prompt that was sent, and the student agrees on 1. As shipped every label counts for 1: 1 of 1, 100.0%. But the labels are not the traffic: the unsure prompts are all there.',
      'The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of 1.00 stands for 1 prompt like it. The weights, 0 x 4.0 and 1 x 1.0, make 1.0, for the 3 prompts.',
      'sent to the teacher: 0 of 2 prompts with a chance of 0.25 and 1 of 1 with 1.00', 'as shipped: the student agrees on 1 of 1 labeled prompt, 100.0%', 7, 14, [['11', 468, 92, INK, 1], ['0.52', 496, 92, INK, 1], ['0.25', 550, 92, DIM, 1], ['0.835', 604, 92, DIM, 1],
        ['not sent', 658, 92, DIM, 1]], true, [['id', 28], ['margin', 56], ['id', 468], ['margin', 496]]],
    'three prompts that do not stand in the order of their margins: the smallest margin is that of the last and the largest that of the second; one label is told in the singular, and a chance of which no prompt was sent stands with its 0; ten prompts fill one half, which alone has headings, and an eleventh begins the other half, under headings of its own');
  // What stands at the edge of the room: twenty prompts with ids of two digits, all of them sent and all agreeing, so that every share has six signs, and twenty labels of the practice variation.
  const wide = wide_();
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.groups, wide.traced.shipped, wide.traced.rule, wide.traced.truth, wide.traced.practice.text, lines(wide), Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.map(rightOf))), Math.round(28 + 100 * 6.3 * 1.1 * 13 / 10.5),
    table(lastWide).filter((entry) => entry[2] === 281 && entry[1] >= 468).map((entry) => [entry[0], entry[1], entry[3]]), lastWide.written.length, lastWide.rects.length],
    [[[1, 7, 7, 7], [0.5, 7, 7, 14], [0.25, 6, 6, 24]], { agreed: 20, size: 20, share: '100.0%' }, { agreed: 45, total: 45, share: '100.0%' }, { agreed: 20, size: 20, share: '100.0%' }, '20.0',
      ['the student agrees on 100.0% of the labeled prompts, and on 100.0% by weight; on all 20 it is 100.0%', 'sent to the teacher: 7 of 7 prompts with a chance of 1.00, 7 of 7 with 0.50 and 6 of 6 with 0.25',
        'a label counts for 1 over its chance: 7 x 1.0, 7 x 2.0 and 6 x 4.0 make 45.0, for the 20 prompts', 'practice: as shipped 20 labels count as 20.0, as if every label had the same weight',
        'practice: with the answer 20 labels count as 20.0 of equal weight: the square of 80.0 over 320.0', 'as shipped: the student agrees on 20 of 20 labeled prompts, 100.0%', 'with the rule: on 45.0 of 45.0 by weight, 100.0%; on all 20 prompts it is 20 of 20, 100.0%', PRACTICE_LINE],
      true, 886, 886, [['99', 468, INK], ['0.49', 496, INK], ['0.50', 550, DIM], ['0.000', 604, INK], ['yes', 658, INK], ['1', 730, RED], ['2.0', 810, GREEN]], 2 + 14 + 80 + 60 + 2 + 2 + 3 + 3, 13 + 20 + 3],
    'ids of two digits and shares of 100.0%: every text stays inside the picture, the widest being the heading, which ends at 886; all twenty prompts are sent, so each has seven texts, thirteen of them a red box and all twenty a green one');
  for (const given_ of [small, mixed, one, eleven, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['prompts', 'chances', 'draws', 'shipped', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from 0.03 to 0.96.',
    'A label of the teacher costs a call, so not every prompt is sent. The chance of a prompt depends on its margin: 1.00 below a margin of 0.2, 0.50 below 0.5, and 0.25 from there on. No chance is zero.',
    'Each prompt draws a number from 0 to 1, here with the seed 1, and is sent when the number is below its chance. 11 of 20 prompts are sent: 4 of 4 prompts with a chance of 1.00, 4 of 6 with 0.50 and 3 of 10 with 0.25.',
    'The teacher labels the 11 prompts that were sent, and the student agrees on 6. As shipped every label counts for 1: 6 of 11, 54.5%. But the labels are not the traffic: the unsure prompts are all there.',
    'The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of 0.25 stands for 4 prompts like it. The weights, 4 x 1.0, 4 x 2.0 and 3 x 4.0, make 24.0, for the 20 prompts.',
    'By weight the student agrees on 17.0 of 24.0, 70.8%. On all 20 prompts, which only a table that is made up knows, it is 14 of 20, 70.0%. As shipped it was 54.5%.',
    'Practice variation: weights have a price. 11 labels count as 8.5 of equal weight: the square of the sum of the weights, 24.0, over the sum of their squares, 68.0.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const { shipped, rule, truth, practice } = trace;
  assert.equal(output, `${trace.prompts.length} prompts, of which ${shipped.size} were sent to the teacher\n${'id'.padStart(3)}  ${'margin'.padStart(6)}  ${'chance'.padStart(6)}  ${'weight'.padStart(6)}  agrees\n${trace.prompts.filter((row) => row.picked).map((row) => `${
    String(row.id).padStart(3)}  ${twoPlaces(row.margin).padStart(6)}  ${twoPlaces(row.chance).padStart(6)}  ${onePlace(row.weight).padStart(6)}  ${row.agrees ? 'yes' : 'no'}\n`).join('')}\nas shipped: the student agrees on ${shipped.agreed} of ${shipped.size} labeled prompts, ${
    shipped.share}\nwith the rule: on ${onePlace(rule.agreed)} of ${onePlace(rule.total)} by weight, ${rule.share}\non all ${truth.size} prompts, which only a made-up table knows: ${truth.agreed} of ${truth.size}, ${truth.share}\nOK\n`);
  for (const printed of ['20 prompts, of which 11 were sent to the teacher\n', '  5    0.22    0.50     2.0  yes\n', ' 20    0.96    0.25     4.0  yes\n',
    '\nas shipped: the student agrees on 6 of 11 labeled prompts, 54.5%\nwith the rule: on 17.0 of 24.0 by weight, 70.8%\non all 20 prompts, which only a made-up table knows: 14 of 20, 70.0%\nOK\n']) {
    assert.ok(output.includes(printed), printed);
  }
  assert.equal(practiceOutput, `${practice.counts.map(([weight, count]) => `${String(count).padStart(2)} labels with a weight of ${onePlace(weight)}\n`).join('')}${practice.labeled.length} labels count as ${practice.text} labels of equal weight\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(0, 4), [' 4 labels with a weight of 1.0', ' 4 labels with a weight of 2.0', ' 3 labels with a weight of 4.0', '11 labels count as 8.5 labels of equal weight']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the prompts come one after the other with their margins, then the chance of each and its draw, and nine of them are not sent', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['id', 28, 72, DIM, 1], ['margin', 56, 72, DIM, 1], ['id', 468, 72, DIM, 1], ['margin', 496, 72, DIM, 1]], [], 0], 'at first the heading is there, and two headings over each half of the picture');
  const some_ = drawn(at('prompts', 0.8));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('prompts', seconds)).rows), table(some_), boxes(some_), table(some_).slice(4)],
    [[0, 1, 2, 3, 4, 5, 18, 19], wantedTable({ rows: 3 }), [], [['1', 28, 92, INK, 1], ['0.03', 56, 92, INK, 1], ['2', 28, 113, INK, 1], ['0.08', 56, 113, INK, 1], ['3', 28, 134, INK, 1], ['0.12', 56, 134, INK, 1]]],
    'after 0.8 seconds three prompts are there, each with its id and its margin');
  const all = drawn(endOf('prompts'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 496).map((entry) => [entry[0], entry[2]]), table(all).filter((entry) => entry[1] === 28 && entry[2] > 72).map((entry) => entry[0])],
    [wantedTable({ rows: 20 }), [], [['margin', 72], ['0.52', 92], ['0.58', 113], ['0.63', 134], ['0.67', 155], ['0.72', 176], ['0.76', 197], ['0.81', 218], ['0.86', 239], ['0.91', 260], ['0.96', 281]], ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']],
    'the first ten prompts stand in the left half and the other ten in the right half, with margins from 0.52 on');
  const chanced = drawn(at('chances', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('chances', seconds)).chances), table(chanced), boxes(chanced), table(chanced).filter((entry) => entry[1] === 110)],
    [[0, 1, 2, 3, 4, 5, 18, 19], wantedTable({ rows: 20, chances: 5 }), [], [['chance', 110, 72, DIM, 1], ['1.00', 110, 92, DIM, 1], ['1.00', 110, 113, DIM, 1], ['1.00', 110, 134, DIM, 1], ['1.00', 110, 155, DIM, 1], ['0.50', 110, 176, DIM, 1]]],
    'the four prompts with a margin below 0.2 have a chance of 1.00, and the fifth, with a margin of 0.22, one of 0.50');
  const chances = drawn(endOf('chances'));
  assert.deepEqual([table(chances), boxes(chances), table(chances).filter((entry) => entry[1] === 550).map((entry) => entry[0]), table(chances).filter((entry) => entry[1] === 110 && entry[0] === '0.50').length],
    [wantedTable({ rows: 20, chances: 20 }), [], ['chance', ...Array(10).fill('0.25')], 6], 'six prompts have a chance of 0.50, and all ten of the right half one of 0.25');
  const drew = drawn(at('draws', 1.6));
  const state = { rows: 20, chances: 20 };
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 1.5, 1.6, 2.9, 3.0].map((seconds) => scene(at('draws', seconds)).drawn), table(drew), boxes(drew), table(drew).filter((entry) => entry[1] === 164 || entry[1] === 218)],
    [[0, 1, 2, 3, 4, 5, 8, 9, 18, 19], wantedTable({ ...state, drawn: 9 }), [], [['draw', 164, 72, DIM, 1], ['agrees', 218, 72, DIM, 1], ['0.134', 164, 92, INK, 1], ['0.847', 164, 113, INK, 1], ['0.763', 164, 134, INK, 1], ['0.255', 164, 155, INK, 1], ['0.495', 164, 176, INK, 1],
      ['0.449', 164, 197, INK, 1], ['0.651', 164, 218, DIM, 1], ['not sent', 218, 218, DIM, 1], ['0.788', 164, 239, DIM, 1], ['not sent', 218, 239, DIM, 1], ['0.093', 164, 260, INK, 1]]],
    'the fifth prompt draws 0.495, just below its chance of 0.50, and is sent; the seventh and the eighth draw 0.651 and 0.788 and are not sent');
  const sent = drawn(endOf('draws'));
  assert.deepEqual([[3.35, 3.65, 3.95].map((seconds) => Math.round(scene(at('draws', seconds)).sentLine * 100)), table(drawn(at('draws', 3.65))).slice(-1), table(sent), boxes(sent), table(sent).filter((entry) => entry[0] === 'not sent').map((entry) => [entry[1], entry[2]]),
    results(sent).length],
    [[0, 50, 100], [[SENT_LINE, 28, 304, INK, 0.5]], wantedTable({ ...state, drawn: 20, sentLine: 1 }), [], [[218, 218], [218, 239], [658, 92], [658, 113], [658, 134], [658, 176], [658, 197], [658, 239], [658, 260]], 0],
    'nine prompts are not sent, two in the left half and seven in the right; under the prompts stands how many of each chance were sent');
  assert.deepEqual([28 + 2 * 6.3 * 1.1 < 56, 56 + 6 * 6.3 * 1.1 < 110, 110 + 6 * 6.3 * 1.1 < 164, 164 + 5 * 6.3 * 1.1 < 218, 218 + 8 * 6.3 * 1.1 < 278, 278 + 10 * 6.3 * 1.1 < 358, 370 + 3 * 6.3 * 1.1 < 468, 468 + 330 + 8 * 6.3 * 1.1 < W, 468 + 342 + 3 * 6.3 * 1.1 < W, 290 - 12, 370 - 12,
    281 + 3 < 304 - 8, 320 + 3 < 342 - 8, 72 + 3 < 92 - 8, 50 + 3 < 72 - 8], [true, true, true, true, true, true, true, true, true, 278, 358, true, true, true, true],
    'every column ends before the next begins, the left half ends before the right one begins, and the two lines under the prompts stand between the last prompt and the practice variation');
});

test('as shipped every label counts for 1, the rule gives each label 1 over its chance, and the two shares stand under each other', () => {
  const before = { rows: 20, chances: 20, drawn: 20, sentLine: 1 };
  const counted = drawn(at('shipped', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('shipped', seconds)).counted), table(counted), boxes(counted), table(counted).filter((entry) => (entry[1] === 218 || entry[1] === 290 || entry[1] === 278) && entry[2] < 180)],
    [[0, 1, 2, 3, 4, 5, 18, 19], wantedTable({ ...before, counted: 5 }), wantedBoxes({ ...before, counted: 5 }), [['agrees', 218, 72, DIM, 1], ['as shipped', 278, 72, DIM, 1], ['no', 218, 92, INK, 1], ['1', 290, 92, INK, 1], ['no', 218, 113, INK, 1], ['1', 290, 113, INK, 1],
      ['yes', 218, 134, INK, 1], ['1', 290, 134, INK, 1], ['no', 218, 155, INK, 1], ['1', 290, 155, INK, 1], ['yes', 218, 176, INK, 1], ['1', 290, 176, RED, 1]]],
    'the student agrees on one of the first four labels, each of which counts for 1 both ways; the fifth label counts for 1 as shipped, in red with a red box, since the rule gives it another weight');
  const shipped = drawn(endOf('shipped'));
  const old = { ...before, counted: 20 };
  assert.deepEqual([[3.35, 3.65, 3.95].map((seconds) => Math.round(scene(at('shipped', seconds)).oldResult * 100)), results(drawn(at('shipped', 3.65))).map((entry) => [entry.text, four(entry.alpha)]), table(shipped), boxes(shipped), boxes(shipped).map((box) => [box[0], box[1] + 7]),
    table(shipped).filter((entry) => entry[0] === 'yes').length, table(shipped).filter((entry) => entry[0] === 'no').length, results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color]), results(drawn(at('shipped', 3.3))).length],
    [[0, 50, 100], [[OLD_LINE, 0.5]], wantedTable(old), wantedBoxes(old), [[278, 176], [278, 197], [278, 260], [278, 281], [718, 155], [718, 218], [718, 281]], 6, 5, [[OLD_LINE, 28, 386, RED]], 0],
    'seven red boxes, before the labels with a chance of 0.50 and of 0.25; the student agrees on six labels and not on five, and the result as shipped comes in red');
  const weighed = drawn(at('rule', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('rule', seconds)).ruled), table(weighed), boxes(weighed), table(weighed).filter((entry) => entry[1] === 370 || entry[1] === 358), boxes(weighed).filter((box) => box[4] === GREEN)],
    [[0, 1, 2, 3, 4, 5, 18, 19], wantedTable({ ...old, ruled: 5 }), wantedBoxes({ ...old, ruled: 5 }), [['the rule', 358, 72, DIM, 1], ['1.0', 370, 92, GREEN, 1], ['1.0', 370, 113, GREEN, 1], ['1.0', 370, 134, GREEN, 1], ['1.0', 370, 155, GREEN, 1], ['2.0', 370, 176, GREEN, 1]],
      [[358, 85, 6, 6, GREEN, 1], [358, 106, 6, 6, GREEN, 1], [358, 127, 6, 6, GREEN, 1], [358, 148, 6, 6, GREEN, 1], [358, 169, 6, 6, GREEN, 1]]], 'the first four labels weigh 1.0 and the fifth 2.0, each in green with a green box');
  const ruled = drawn(endOf('rule'));
  const done = { ...old, ruled: 20, weightsLine: 1 };
  assert.deepEqual([[3.35, 3.65, 3.95].map((seconds) => Math.round(scene(at('rule', seconds)).weightsLine * 100)), table(drawn(at('rule', 3.65))).slice(-1), table(ruled), boxes(ruled), boxes(ruled).filter((box) => box[4] === GREEN).length,
    table(ruled).filter((entry) => entry[3] === GREEN && entry[2] < 300).map((entry) => entry[0]), table(ruled).filter((entry) => entry[1] === 810).map((entry) => [entry[0], entry[2]])],
    [[0, 50, 100], [[WEIGHTS_LINE, 28, 320, GREEN, 0.5]], wantedTable(done), wantedBoxes(done), 11, ['1.0', '1.0', '1.0', '1.0', '2.0', '2.0', '2.0', '2.0', '4.0', '4.0', '4.0'], [['4.0', 155], ['4.0', 218], ['4.0', 281]]],
    'eleven green boxes: four weights of 1.0, four of 2.0, and three of 4.0 in the right half; under the prompts stands what the weights make');
  const both = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(both).map((entry) => [entry.text, entry.x, entry.y, entry.color]), both.written.filter((entry) => entry.color === AMBER).length, table(both), boxes(both)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(done), wantedBoxes(done)], 'then the result of the rule comes in green under the one as shipped, with the share of all twenty prompts beside it');
});

test('the practice variation has two lines in amber, with what the eleven labels count as each way, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_WORTH, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'as shipped the eleven labels count as 11.0; with the answer as 8.5 labels of equal weight, the square of 24.0 over 68.0');
});

test('the steps come in order: the prompts, their chances, their draws, the plain count, the weights of the rule, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.chances, now.drawn, now.counted, now.ruled].every((value) => Number.isInteger(value) && value >= 0 && value <= 20), where_);
    assert.ok([now.sentLine, now.oldResult, now.weightsLine, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.chances > 0) assert.equal(now.rows, 20, where_);
    if (now.drawn > 0) assert.equal(now.chances, 20, where_);
    if (now.sentLine > 0) assert.equal(now.drawn, 20, where_);
    if (now.counted > 0) assert.equal(now.sentLine, 1, where_);
    if (now.oldResult > 0) assert.equal(now.counted, 20, where_);
    if (now.ruled > 0) assert.equal(now.oldResult, 1, where_);
    if (now.weightsLine > 0) assert.equal(now.ruled, 20, where_);
    if (now.newResult > 0) assert.equal(now.weightsLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['prompts', 0.47, 'rows'], ['chances', 0.47, 'chances'], ['draws', 0.47, 'drawn'], ['draws', 3.4, 'sentLine'], ['shipped', 0.47, 'counted'], ['shipped', 3.4, 'oldResult'], ['rule', 0.47, 'ruled'], ['rule', 3.4, 'weightsLine'], ['both', 0.4, 'newResult'],
    ['practice', 0.4, 'practiceLine'], ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('prompts', seconds)).rows), [3.1, 3.2].map((seconds) => scene(at('chances', seconds)).chances), [3.1, 3.2].map((seconds) => scene(at('draws', seconds)).drawn), [3.1, 3.2].map((seconds) => scene(at('shipped', seconds)).counted),
    [3.1, 3.2].map((seconds) => scene(at('rule', seconds)).ruled)], [[20, 20], [20, 20], [20, 20], [20, 20], [20, 20]], 'the twenty prompts, and each thing that is told of them, take 2.71 seconds to come');
  // At every moment the picture agrees with itself: the prompts, their chances, their draws, their counts and weights, the boxes, the two lines under them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the prompts with their chances, draws, counts and weights, the two lines under them, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'prompts', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.chances, now.drawn, now.sentLine, now.counted, now.oldResult, now.ruled, now.weightsLine, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [20, 20, 20, 1, 20, 1, 20, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  said.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = said.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'id', 'margin', 'chance', 'draw', 'agrees', 'as shipped', 'the rule', ...LINES_.map((line) => String(line.id)), ...LINES_.map((line) => line.margin), ...LINES_.map((line) => line.chance), ...LINES_.map((line) => line.draw), 'not sent', 'yes', 'no', '1',
    '1.0', '2.0', '4.0', SENT_LINE, WEIGHTS_LINE, PRACTICE, PRACTICE_WORTH, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: every label counts for 1', 'the rule: 1 over the chance it was picked with', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; seven headings over each half; for each of twenty prompts its id, its margin, its chance and its draw; for nine of them the words not sent, and for eleven whether the student agrees, the count as shipped and
  // the weight of the rule; the two lines under the prompts; two lines of the practice variation, three results, and three labels of the key of the picture. Every box: seven red ones, eleven green ones, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 14 + 80 + 9 + 33 + 2 + 2 + 3 + 3, last.rects.length, 7 + 11 + 3], [148, 148, 21, 21]);
  const full = { rows: 20, chances: 20, drawn: 20, sentLine: 1, counted: 20, ruled: 20, weightsLine: 1 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_WORTH, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: every label counts for 1', 55, DIM], ['the rule: 1 over the chance it was picked with', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 46 * 6.3 * 1.1 < 778, 55 + 36 * 6.3 * 1.1 < 330,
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

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds: one way, slowly at first and at the
// end, with no jump. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item.y, y))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && item.x === x && item.y >= y && item.y <= y + DROP);
const boxAt = (x, y, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 6 && rect.h === 6 && rect.color === color && rect.x === x && rect.y >= y && rect.y <= y + DROP);
// The parts of the cell of the k-th of `size` prompts in the column that a step tells, each [find it, its place, what it
// is]: each rises into its place in COME seconds as it fades in, from the moment the clock of the column reaches the
// prompt, 0.47 + 2.71 k / size seconds into the step.
const cellComes = (moments, start, k, size, parts) => parts.forEach(([pick, y, what]) => assert.ok(within(rises(track(moments, pick), y, what, COME), start + 0.47 + 2.71 * k / size, 0.03), `${what} comes at its turn`));
// Whatever the step does not tell stands still: every text and box of the table outside the columns at `xs` (in the left
// half, and 440 px on in the right half) is drawn as at rest.
const stillElsewhere = (moments, xs) => {
  const outside = (picture) => JSON.stringify([picture.texts, picture.rects].map((list) => list.filter((item) => item.y > 60 && item.y < 300 && !xs.some((x) => item.x === x || item.x === x + 440)).map((item) => [item.text, item.x, item.y, item.w, item.alpha])));
  for (const [t, picture] of moments) assert.equal(outside(picture), outside(restingAt(t)), `outside the column that is told nothing moves at ${t.toFixed(2)}`);
};
const SENT_ROWS = LINES_.map((line, k) => [line, k]).filter(([line]) => line.sent);

test('in motion the prompts come one after another: the id and the margin of each rise into its line as they fade in', () => {
  const moments = momentsIn(beatOf('prompts'));
  assert.deepEqual([COME, DROP], [0.4, 8], 'a cell rises 8 px into its place in 0.4 seconds');
  LINES_.forEach((line, k) => cellComes(moments, beatOf('prompts').start, k, 20, [[textAt(String(line.id), X(k), Y(k)), Y(k), `the id of prompt ${line.id}`], [textAt(line.margin, X(k) + 28, Y(k)), Y(k), `the margin of prompt ${line.id}`]]));
  stillElsewhere(moments, [28, 56]);
});

test('in motion the chance of each prompt rises into its line in turn, and nothing else moves', () => {
  const moments = momentsIn(beatOf('chances'));
  LINES_.forEach((line, k) => cellComes(moments, beatOf('chances').start, k, 20, [[textAt(line.chance, X(k) + 82, Y(k)), Y(k), `the chance of prompt ${line.id}`]]));
  stillElsewhere(moments, [110]);
});

test('in motion the draw of each prompt rises into its line in turn, with the words not sent where it is not sent, and then the line of what was sent', () => {
  const moments = momentsIn(beatOf('draws'));
  LINES_.forEach((line, k) => cellComes(moments, beatOf('draws').start, k, 20, [[textAt(line.draw, X(k) + 136, Y(k)), Y(k), `the draw of prompt ${line.id}`], ...(line.sent ? [] : [[textAt('not sent', X(k) + 190, Y(k)), Y(k), `not sent, prompt ${line.id}`]])]));
  assert.ok(within(rises(track(moments, textAt(SENT_LINE, 28, 304)), 304, 'the line of what was sent', 0.5), at('draws', 3.4), 0.03));
  stillElsewhere(moments, [164, 218]);
});

test('in motion the count as shipped of each label rises into its line in turn, with whether the student agrees and its red box, and then the result as shipped', () => {
  const moments = momentsIn(beatOf('shipped'));
  SENT_ROWS.forEach(([line, k]) => cellComes(moments, beatOf('shipped').start, k, 20, [[textAt(line.agrees ? 'yes' : 'no', X(k) + 190, Y(k)), Y(k), `whether the student agrees on prompt ${line.id}`], [textAt('1', X(k) + 262, Y(k)), Y(k), `the count of prompt ${line.id}`],
    ...(line.weight === '1.0' ? [] : [[boxAt(X(k) + 250, Y(k) - 7, RED), Y(k) - 7, `the red box of prompt ${line.id}`]])]));
  assert.ok(within(rises(track(moments, textAt(OLD_LINE, 28, 386)), 386, 'the result as shipped', 0.5), at('shipped', 3.4), 0.03));
  stillElsewhere(moments, [218, 278, 290]);
});

test('in motion the weight of each label by the rule rises into its line in turn, with its green box, and then the line of what the weights make', () => {
  const moments = momentsIn(beatOf('rule'));
  SENT_ROWS.forEach(([line, k]) => cellComes(moments, beatOf('rule').start, k, 20, [[textAt(line.weight, X(k) + 342, Y(k)), Y(k), `the weight of prompt ${line.id}`], [boxAt(X(k) + 330, Y(k) - 7, GREEN), Y(k) - 7, `the green box of prompt ${line.id}`]]));
  assert.ok(within(rises(track(moments, textAt(WEIGHTS_LINE, 28, 320)), 320, 'the line of the weights', 0.5), at('rule', 3.4), 0.03));
  stillElsewhere(moments, [358, 370]);
});

test('in motion the result of the rule, the two lines of the practice variation and its result rise in, and the table stands still', () => {
  const both = momentsIn(beatOf('both')), practice = momentsIn(beatOf('practice'));
  assert.ok(within(rises(track(both, textAt(NEW_LINE, 28, 404)), 404, 'the result of the rule', 0.5), at('both', 0.4), 0.03));
  assert.ok(within(rises(track(practice, textAt(PRACTICE, 28, 342)), 342, 'the practice as shipped', 0.5), at('practice', 0.4), 0.03));
  assert.ok(within(rises(track(practice, textAt(PRACTICE_WORTH, 28, 364)), 364, 'the practice with the answer', 0.5), at('practice', 0.4), 0.03));
  assert.ok(within(rises(track(practice, textAt(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice', 0.5), at('practice', 2.6), 0.03));
  stillElsewhere([...both, ...practice], []);
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every cell of the column it tells has come', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.ok(scene(end).motion.come.length === 20 && scene(end).motion.come.every((value) => value === 1), `${beat.kind}: every cell has come`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, and each cell comes at the turn of its prompt', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const size of [2, 7, 13]) {
    const { traced, line, of } = other({ prompts: data.prompts.slice(0, size), draws: data.draws.slice(0, size) });
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${size} prompts, ${beat.kind}: the picture at rest`);
    }
    for (const kind of ['prompts', 'chances', 'draws']) {
      const beat = line.beats.find((item) => item.kind === kind), moments = momentsIn(beat, of);
      traced.prompts.forEach((row, k) => cellComes(moments, beat.start, k, size, [[textAt({ prompts: String(row.id), chances: twoPlaces(row.chance), draws: shownDraw(row.draw) }[kind], X(k) + { prompts: 0, chances: 82, draws: 136 }[kind], Y(k)), Y(k), `${size} prompts, ${kind}: prompt ${row.id}`]]));
    }
  }
});
