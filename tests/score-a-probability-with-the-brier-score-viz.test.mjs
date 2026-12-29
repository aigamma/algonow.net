// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, accuracy, calibrationError, brier, scored, best, isClose, skill, nine, several, two, three, percent, joined, values, says, sameCalls, modelOf, dearest, tying, flat, under, xOf, yOf, sideOf, brief, picked, X_NOTE, GRID, W, H, STEP_MS,
  COME, GROW } from '../scenarios/score-a-probability-with-the-brier-score/visuals/brierScoreModel.js';
import { DROP } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/score-a-probability-with-the-brier-score/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// The lesson, written out here. Twelve tickets, of which the first three and the last were urgent. The flat model
// says 0.30 for every ticket, the bold one 0.99 for the first four and 0.01 for the others, and the careful one
// 0.80 for the first four, 0.40 for the fifth and the last, and 0.05 for the six between them.
const URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1];
const NAMES = ['flat', 'bold', 'careful'];
const SAID = [Array(12).fill(0.3), [0.99, 0.99, 0.99, 0.99, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01], [0.8, 0.8, 0.8, 0.8, 0.4, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.4]];
// Places in the picture, worked out here. A column is 42 wide and the first begins at 150, so the middles stand at
// 171, 213 and so on to 633. A row is 68 high and the first begins at 108: the name and the probabilities stand 14
// down in their row, and the squares stand on a line 60 down. A square has the distance from what happened as its
// side, 36 for a distance of 1: 0.70 gives 25, 0.30 gives 11, 0.99 gives 36, 0.80 gives 29, 0.60 gives 22, 0.40
// gives 14, 0.20 gives 7, 0.05 gives 2, and 0.01, which would give nothing, gives 1.
const X = [171, 213, 255, 297, 339, 381, 423, 465, 507, 549, 591, 633];
const TOP = [108, 176, 244];
const SIDE = [[25, 25, 25, 11, 11, 11, 11, 11, 11, 11, 11, 25], [1, 1, 1, 36, 1, 1, 1, 1, 1, 1, 1, 36], [7, 7, 7, 29, 14, 2, 2, 2, 2, 2, 2, 22]];
const ACCURACY = ['66.7%', '83.3%', '83.3%'], CALIBRATION = ['0.033', '0.157', '0.058'], BRIER = ['0.223', '0.163', '0.108'];
const TITLE = '12 tickets, 4 urgent: the calibration error picks flat, and the Brier score picks careful';
const SECOND = 'a square is what a ticket costs a model: its side is the distance of the probability from what happened, 1 or 0';
const HEADS = [['ticket', 28, 78, DIM, 'left'], ['what happened', 28, 96, DIM, 'left'], ['accuracy', 722, 78, DIM, 'right'], ['calibration', 806, 66, DIM, 'right'], ['error', 806, 78, DIM, 'right'], ['Brier', 880, 66, DIM, 'right'], ['score', 880, 78, DIM, 'right']];
const NOTE = 'ticket 12 was urgent: for it flat pays 0.49, bold pays 0.98 and careful pays 0.36';
const PRACTICE = 'practice: skill, the share of the Brier score of saying the share for every ticket, 0.222, that a model takes away';
const PRACTICE_SKILLS = 'practice: flat -0.005, bold 0.265, careful 0.514';
const SHIPPED_LINE = 'as shipped, by the calibration error: flat, at 0.033; it says 0.30 for every ticket';
const RULE_LINE = 'with the rule, by the Brier score, the mean of the squares: careful, at 0.108';
const PRACTICE_LINE = 'practice: 1 is sure and right every time, 0 is no better than the share, and flat is under 0';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts and the boxes of the table: the heads, the tickets, and the rows of the models.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 310).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const squares = (picture) => picture.rects.filter((rect) => rect.y < 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the table must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [...HEADS,
  ...URGENT.slice(0, now.tickets).flatMap((u, ticket) => [[String(ticket + 1), X[ticket], 78, DIM, 'center'], [String(u), X[ticket], 96, u === 1 ? INK : DIM, 'center']]),
  ...NAMES.slice(0, now.rows).flatMap((name, row) => [[name, 28, TOP[row] + 14, INK, 'left'],
    ...(now.shippedPick && row === 0 ? [['pick as shipped', 28, TOP[row] + 30, RED, 'left']] : []), ...(now.rulePick && row === 2 ? [['pick of the rule', 28, TOP[row] + 44, GREEN, 'left']] : []),
    ...SAID[row].map((p, ticket) => [p.toFixed(2), X[ticket], TOP[row] + 14, p >= 0.5 ? INK : DIM, 'center']),
    ...(row < now.accuracy ? [[ACCURACY[row], 722, TOP[row] + 14, INK, 'right']] : []), ...(row < now.calibration ? [[CALIBRATION[row], 806, TOP[row] + 14, now.shippedPick && row === 0 ? RED : INK, 'right']] : []),
    ...(row < now.brier ? [[BRIER[row], 880, TOP[row] + 14, now.rulePick && row === 2 ? GREEN : INK, 'right']] : [])])];
const wantedSquares = (now) => SIDE.slice(0, Math.min(now.rows, now.squares)).flatMap((sides, row) => sides.map((side, ticket) => [X[ticket] - Math.round(side / 2), TOP[row] + 60 - side, side, side, now.rulePick && row === 2 ? GREEN : DIM]));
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
const close = (one, two_) => Math.abs(one - two_) < 1e-12;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets, trace.urgent, trace.count, trace.share, trace.bar, trace.models.map((model) => model.name), trace.models.map((model) => model.said), trace.models.map((model) => model.right), trace.models.map((model) => model.accuracy),
    trace.models.map((model) => model.calibration), trace.models.map((model) => model.brier), trace.models.map((model) => model.pays[11]), trace.models.map((model) => model.pays[3]), trace.best, trace.practice],
    [12, URGENT, 4, 0.333333333, 0.5, NAMES, SAID, [8, 10, 10], [0.666666667, 0.833333333, 0.833333333], [0.0333333333, 0.156666667, 0.0583333333], [0.223333333, 0.163433333, 0.107916667], [0.49, 0.9801, 0.36], [0.09, 0.9801, 0.64],
      { accuracy: ['bold', 'careful'], calibration: ['flat'], brier: ['careful'] }, { flat: 0.222222222, shipped: { flat: 0.223333333, bold: 0.163433333, careful: 0.107916667 }, answer: { flat: -0.005, bold: 0.26455, careful: 0.514375 } }]);
  // The functions of the lesson, against what they must give, worked out another way.
  assert.deepEqual([accuracy(SAID[0], URGENT), accuracy(SAID[1], URGENT), accuracy(SAID[2], URGENT), accuracy([0.5], [1]), accuracy([0.5], [0]), accuracy([0.45], [1]), accuracy([0.6, 0.6, 0.2], [1, 1, 0], 0.7), accuracy([0.6, 0.6, 0.2], [1, 1, 0], 0.6), accuracy(SAID[2], URGENT, 0.4),
    accuracy(SAID[0], URGENT, 0.3), accuracy([0.9, 0.9, 0.9, 0.1], [1, 1, 0, 0])],
    [8 / 12, 10 / 12, 10 / 12, 1, 0, 0, 1 / 3, 1, 10 / 12, 4 / 12, 0.75], 'a probability that is exactly the bar is a call of urgent, and the bar is 0.50 when none is given');
  assert.deepEqual([nine(calibrationError(SAID[0], URGENT)), nine(calibrationError(SAID[1], URGENT)), nine(calibrationError(SAID[2], URGENT)), calibrationError([0.5, 0.5], [1, 0]), calibrationError([1, 0], [1, 0]), calibrationError([0, 1], [1, 0]),
    calibrationError([0.75, 0.75, 0.75, 0.75], [1, 1, 1, 0]), nine(calibrationError([0.9, 0.9, 0.1], [1, 0, 0])), nine(calibrationError([0.9, 0.1, 0.9], [1, 0, 0])), calibrationError([0.2, 0.4], [0, 1]), calibrationError([0.3, 0.3], [0, 1])],
    [nine(Math.abs(0.3 - 4 / 12)), nine((4 * Math.abs(0.99 - 0.75) + 8 * Math.abs(0.01 - 0.125)) / 12), nine((4 * 0.05 + 2 * 0.1 + 6 * 0.05) / 12), 0, 0, 1, 0, 0.3, 0.3, 0.4, 0.2],
    'tickets that got the same probability are one group, wherever they stand, and a group weighs as many tickets as it has');
  assert.deepEqual([nine(brier(SAID[0], URGENT)), nine(brier(SAID[1], URGENT)), nine(brier(SAID[2], URGENT)), brier([1, 0], [1, 0]), brier([0, 1], [1, 0]), brier(Array(12).fill(0.5), URGENT), nine(brier([0.1, 0.9, 0.8, 0.3], [0, 1, 1, 0])), brier([0.5], [1]), brier([0.25], [0]),
    nine(brier(Array(12).fill(4 / 12), URGENT)), brier([0.5, 1], [1, 1])],
    [nine((4 * 0.49 + 8 * 0.09) / 12), nine((2 * 0.9801 + 10 * 0.0001) / 12), nine((3 * 0.04 + 0.64 + 0.16 + 6 * 0.0025 + 0.36) / 12), 0, 1, 0.25, 0.0375, 0.25, 0.0625, nine(2 / 9), 0.125],
    '0.0375 is the example of the documentation of scikit-learn; saying one third where a third were urgent costs one third times two thirds');
  const list = NAMES.map((name, row) => ({ name, said: SAID[row] }));
  assert.deepEqual([scored(list, URGENT, brier).map(([name]) => name), scored(list, URGENT, brier).map(([name, score]) => nine(score)), scored([], URGENT, brier), best(scored(list, URGENT, accuracy), Math.max), best(scored(list, URGENT, accuracy)), best(scored(list, URGENT, calibrationError)),
    best(scored(list, URGENT, calibrationError), Math.max), best(scored(list, URGENT, brier)), best(scored(list, URGENT, brier), Math.max), best([['x', 2], ['y', 1], ['z', 1]]), best([['x', 2], ['y', 1], ['z', 2]], Math.max), best([['x', 0.5]]), best([['y', 1], ['x', 1]])],
    [NAMES, [0.223333333, 0.163433333, 0.107916667], [], ['bold', 'careful'], ['flat'], ['flat'], ['bold'], ['careful'], ['flat'], ['y', 'z'], ['x', 'z'], ['x'], ['y', 'x']],
    'the names come in the order of the models; without a second argument the lowest score is the best one, and models that tie are all named');
  const onPaper = [calibrationError([0.9, 0.9, 0.9, 0.1], [1, 0, 1, 0]), calibrationError([0.9, 0.1, 0.1, 0.1], [1, 0, 1, 0])];
  assert.deepEqual([onPaper, best([['left', onPaper[0]], ['right', onPaper[1]]]), best([['left', onPaper[0]], ['right', onPaper[1]]], Math.max), best([['x', 0], ['y', 1e-13]]), best([['x', 0], ['y', 1e-9]]), best([['x', 1], ['y', 1 + 1e-8]], Math.max), best([['x', 1 + 1e-8], ['y', 1]]),
    best([['x', 1000], ['y', 1000.0000001]]), best([['x', 0.5], ['y', 0.5 + 1e-12], ['z', 0.6]]), 0.1 + 0.2 === 0.3, isClose(0.1 + 0.2, 0.3), isClose(0, 1e-13), isClose(0, 1e-13, 1e-12), isClose(1, 1 + 1e-8), isClose(1, 1 + 1e-10), isClose(-2, -2 - 1e-10), isClose(5, 4.99998, 0.00003),
    isClose(5, 4.99998, 0.00001), isClose(0, 0), isClose(1 + 1e-8, 1), isClose(2e-13, 1e-13, 1e-12), isClose(1e6, 1e6 + 0.01), isClose(2e-10, 1e-10, 1e-12)],
    [[0.20000000000000004, 0.19999999999999998], ['left', 'right'], ['left', 'right'], ['x', 'y'], ['x'], ['y'], ['y'], ['x', 'y'], ['x', 'y'], false, true, false, true, false, true, true, true, false, true, false, true, false, false],
    'two calibration errors that are both 0.2 on paper differ in their last digit, as they do in Python, and both models are named; two scores tie when they are the same to about nine digits, and beside 0 when they differ by no more than a millionth of a millionth');
  assert.deepEqual([nine(skill(SAID[0], URGENT, 'answer')), nine(skill(SAID[1], URGENT, 'answer')), nine(skill(SAID[2], URGENT, 'answer')), skill([1, 0], [1, 0], 'answer'), skill([0, 1], [1, 0], 'answer'), skill([0.5, 0.5], [1, 0], 'answer'), nine(skill([0.9, 0.1, 0.1, 0.1], [1, 0, 0, 0], 'answer')),
    nine(skill([0.3, 0.3, 0.3, 0.3], [1, 0, 0, 0], 'answer')), skill([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0], 'answer'), nine(skill(SAID[1], URGENT, 'shipped')), nine(skill([0.9, 0.9], [1, 1], 'shipped'))],
    [-0.005, 0.26455, 0.514375, 1, -3, 0, nine(1 - 0.01 / 0.1875), nine(1 - 0.19 / 0.1875), 0, 0.163433333, 0.01], 'as the file ships, the Brier score itself; in the answer one minus the Brier score over that of saying the share of the tickets that are given');
  // On tickets and probabilities drawn at random the three scores are those of a calculation written another way.
  const next = seeded(1571);
  for (let round = 0; round < 200; round += 1) {
    const count = 1 + Math.floor(next() * 12);
    const urgent = Array.from({ length: count }, () => (next() < 0.35 ? 1 : 0));
    const said = urgent.map(() => Math.round(next() * 4) / 4);
    const groups = [...new Set(said)].map((p) => said.map((q, place) => (q === p ? urgent[place] : null)).filter((u) => u !== null));
    const error = [...new Set(said)].reduce((total, p, place) => total + groups[place].length * Math.abs(p - groups[place].reduce((one, u) => one + u, 0) / groups[place].length), 0) / count;
    const mean = said.reduce((total, p, place) => total + (p - urgent[place]) ** 2, 0) / count;
    const right = said.filter((p, place) => (p >= 0.5 ? 1 : 0) === urgent[place]).length;
    assert.ok(close(calibrationError(said, urgent), error) && close(brier(said, urgent), mean) && accuracy(said, urgent) === right / count && accuracy(said, urgent, 0.75) === said.filter((p, place) => (p >= 0.75 ? 1 : 0) === urgent[place]).length / count, `round ${round}`);
    const share = urgent.reduce((one, u) => one + u, 0) / count;
    if (share > 0 && share < 1) assert.ok(close(skill(said, urgent, 'answer'), 1 - mean / (share * (1 - share))), `round ${round}`);
    else assert.throws(() => skill(said, urgent, 'answer'), named('ValueError', 'every ticket came out the same: there is nothing to compare with'), `round ${round}`);
  }
  assert.deepEqual([[0.123456789012, 5 / 6, 12.3456789012, 0.000123456789012, 0.30000000000000004].map(nine), [0.8333333, 0.6, 0.545454545, 1, 0].map(two), [0.0333333333, 0.156666667, 0.107916667, -0.005, 1].map(three), [0.666666667, 0.833333333, 1, 0].map(percent),
    several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'), several(12, 'ticket', 'tickets'), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), joined(['a', 'b', 'c'], 'or'), joined(['a', 'b'], 'or'),
    trace.models.map(values), trace.models.map(says), says({ said: [0.1, 0.2, 0.3, 0.4, 0.5, 0.1] }), says({ said: [0.4, 0.1, 0.3, 0.2] }), sameCalls(trace, ['bold', 'careful']), sameCalls(trace, ['flat', 'bold']), sameCalls(trace, NAMES), sameCalls(trace, ['flat']), sameCalls({ bar: 0.5, models: [{ name: 'x', said: [0.5, 0.1] }, { name: 'y', said: [0.6, 0.1] }, { name: 'z', said: [0.1, 0.6] }] }, ['x', 'y']),
    modelOf(trace, 'bold').right, dearest(trace), under(trace.practice), under({ answer: { x: 0.1, y: 0 } }), under({ answer: { x: -0.1, y: -2, z: 0.5 } }), tying(['flat']), tying(['bold', 'careful']), tying(NAMES), flat(trace, ['flat']), flat(trace, ['bold']),
    flat(trace, ['flat', 'bold']), flat({ models: [{ name: 'x', said: [0.3, 0.3] }, { name: 'y', said: [0.3, 0.3] }] }, ['x', 'y'])],
    [[0.123456789, 0.833333333, 12.3456789, 0.000123456789, 0.3], ['0.83', '0.60', '0.55', '1.00', '0.00'], ['0.033', '0.157', '0.108', '-0.005', '1.000'], ['66.7%', '83.3%', '100.0%', '0.0%'], '1 ticket', '0 tickets', '12 tickets', '', 'a', 'a and b', 'a, b and c', 'a, b or c', 'a or b',
      [[0.3], [0.99, 0.01], [0.8, 0.4, 0.05]], ['0.30 for every ticket', '0.99 or 0.01', '0.80, 0.40 or 0.05'], '5 values from 0.10 to 0.50', '0.40, 0.10, 0.30 or 0.20', true, false, false, true, true, 10, { name: 'bold', ticket: 4, pays: 0.9801 }, ['flat'], [], ['x', 'y'], 'flat', 'bold and careful, which tie', 'flat, bold and careful, which tie', true, false, false, false],
    'the probabilities that a model says are named once each, in the order in which they come; more than four are counted; the dearest answer is the first of the largest payments; and only one model alone is said to say one thing for every ticket');
  assert.deepEqual([X.map((x, ticket) => xOf(ticket)), TOP.map((y, row) => yOf(row)), [0.49, 0.09, 0.9801, 0.0001, 0.04, 0.64, 0.16, 0.0025, 0.36, 1, 0, 1e-9].map(sideOf), trace.models.map((model) => model.pays.map(sideOf)), brief('careful'), brief('cautious'), brief('conservative'), brief(''),
    picked(['flat']), picked(['bold', 'careful']), picked(NAMES), picked(['conservative']), X_NOTE, GRID],
    [X, TOP, [25, 11, 36, 1, 7, 29, 14, 2, 22, 36, 0, 1], SIDE, 'careful', 'cautio.', 'conser.', '', 'flat', '2 that tie', '3 that tie', 'conser.', 28,
      { room: 12, models: 3, from: 150, cell: 42, head: 66, number: 78, happened: 96, first: 108, pitch: 68, said: 14, shipped: 30, rule: 44, foot: 60, side: 36, accuracy: 722, calibration: 806, brier: 880, letters: 7, note: 324 }],
    'a payment of nothing has no square, and one that is not nothing has a side of at least 1; a name of more than 7 letters is cut');
  // Inputs that the picture refuses, each with the name of its error.
  const flatOnly = { flat: [0.3] };
  for (const [changed, name, message] of [[{ urgent: [], models: { flat: [] } }, 'ValueError', 'one to 12 tickets'], [{ urgent: Array(13).fill(0), models: { flat: Array(13).fill(0.3) } }, 'ValueError', 'one to 12 tickets'], [{ models: {} }, 'ValueError', 'one to 3 models'],
    [{ models: { ...data.models, fourth: SAID[0] } }, 'ValueError', 'one to 3 models'], [{ models: { flat: SAID[0], 2: SAID[1] } }, 'ValueError', 'the name of a model is not a whole number'], [{ urgent: [1, 2], models: { flat: [0.3, 0.3] } }, 'ValueError', 'a ticket was urgent, 1, or it was not, 0'],
    [{ urgent: [1, true], models: { flat: [0.3, 0.3] } }, 'ValueError', 'a ticket was urgent, 1, or it was not, 0'], [{ models: { flat: [...SAID[0].slice(0, 11), 1.2] } }, 'ValueError', 'a probability is from 0 to 1'],
    [{ models: { flat: [...SAID[0].slice(0, 11), -0.1] } }, 'ValueError', 'a probability is from 0 to 1'], [{ models: { flat: [...SAID[0].slice(0, 11), Number.NaN] } }, 'ValueError', 'a probability is from 0 to 1'],
    [{ models: { flat: SAID[0].slice(0, 11) } }, 'ValueError', 'zip() arguments have different lengths'], [{ urgent: [1], models: { flat: [0.3, 0.3] } }, 'ValueError', 'zip() arguments have different lengths'],
    [{ practice: { urgent: [1, 1], models: { flat: [0.9, 0.9] } } }, 'ValueError', 'every ticket came out the same: there is nothing to compare with'], [{ practice: { urgent: [], models: flatOnly } }, 'ZeroDivisionError', 'division by zero'],
    [{ practice: { urgent: [1, 0], models: flatOnly } }, 'ValueError', 'zip() arguments have different lengths']]) assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));
  for (const [refused, name, message] of [[() => brier([], []), 'ZeroDivisionError', 'division by zero'], [() => accuracy([], []), 'ZeroDivisionError', 'division by zero'], [() => calibrationError([], []), 'ZeroDivisionError', 'division by zero'],
    [() => brier([0.3, 0.3], [1]), 'ValueError', 'zip() arguments have different lengths'], [() => accuracy([0.3], [1, 0]), 'ValueError', 'zip() arguments have different lengths'], [() => calibrationError([0.3], []), 'ValueError', 'zip() arguments have different lengths'],
    [() => best([]), 'ValueError', 'min() iterable argument is empty'], [() => skill([0.9], [], 'answer'), 'ZeroDivisionError', 'division by zero'], [() => skill([0.9, 0.9], [0, 0], 'answer'), 'ValueError', undefined],
    [() => skill([0.9], [1, 0], 'answer'), 'ValueError', 'zip() arguments have different lengths'], [() => skill([0.9], [1, 0], 'shipped'), 'ValueError', 'zip() arguments have different lengths']]) assert.throws(refused, named(name, message));

  // Other inputs, on which the words fall another way.
  const one = other({ urgent: [1], models: { only: [0.7] } }), notUrgent = other({ urgent: [1, 0, 0], models: { flat: [0.3, 0.3, 0.3], bold: [0.99, 0.01, 0.99] } }),
    allTie = other({ urgent: [1, 0], models: { first: [0.6, 0.4], second: [0.6, 0.4] } }), manyValues = other({ urgent: [1, 1, 0, 0, 0, 1], models: { wide: [0.9, 0.7, 0.5, 0.3, 0.1, 0.8], conservative: [0.6, 0.6, 0.4, 0.4, 0.4, 0.6] } }),
    differentCalls = other({ urgent: [1, 0, 1, 0], models: { left: [0.9, 0.9, 0.9, 0.1], right: [0.9, 0.1, 0.1, 0.1] } }), bothPicks = other({ urgent: [1, 0, 0, 1], models: { good: [0.9, 0.1, 0.1, 0.9], flat: [0.3, 0.3, 0.3, 0.3] } }),
    practiceGood = other({ practice: { urgent: [1, 0, 0, 1], models: { good: [0.9, 0.1, 0.1, 0.9] } } }), practiceBad = other({ practice: { urgent: [1, 0, 0, 1], models: { wrong: [0.1, 0.9, 0.9, 0.1], worse: [0, 1, 1, 0], fair: [0.6, 0.4, 0.4, 0.6] } } }),
    odd = other(JSON.parse('{"urgent": [1, 0], "models": {"constructor": [0.9, 0.2], "__proto__": [0.4, 0.4], "toString": [0.1, 0.8]}}')), lowBar = other({ bar: 0.3 }), twoFlat = other({ urgent: [1, 0], models: { half: [0.5, 0.5], also: [0.5, 0.5] } }),
    digits = other({ urgent: [1, 0], models: { v2: [0.9, 0.2], v10: [0.4, 0.4] } }), sure = other({ urgent: [1, 0], models: { sure: [1, 0], unsure: [0.5, 0.5] } }),
    twoOfThree = other({ urgent: [1, 0], models: { first: [0.6, 0.4], second: [0.6, 0.4], third: [0.5, 0.5] } });
  // The widest that the texts can get: three models with long names that all tie, and twelve tickets.
  const widest = other({ models: { conservative: SAID[2], considerate: SAID[2], contemplative: SAID[2] }, practice: { urgent: URGENT, models: { conservative: SAID[0], considerate: SAID[0], contemplative: SAID[0] } } });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const told = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([one.words.includes('1 ticket came in, and 1 of them was urgent: 1 stands for urgent and 0 for not. 1 model gives every ticket a probability that it is urgent: only.'), one.words.includes('What the models say: only 0.70 for every ticket.'),
    one.words.includes('Of 1 call the models have right: only 1. By accuracy only is the best, at 100.0%.'), one.words.includes('the smallest: only, at 0.300. It says 0.70 for every ticket, so it cannot tell one ticket from another.'),
    one.words.includes('Ticket 1 was urgent: for it only pays 0.09. The dearest answer is that of only for ticket 1, at 0.09.'), one.words.includes('The Brier score is the mean of what a model pays: only 0.090. Lower is better, so the rule picks only.'), title(one), told(one).slice(0, 2),
    textsAt(end(one), 324)[0][0], table(end(one)).slice(7), squares(end(one)), [one.of(999).tickets, one.of(999).rows, one.of(999).accuracy, one.of(999).calibration, one.of(999).squares, one.of(999).brier]],
    [true, true, true, true, true, true, '1 ticket, 1 urgent: the calibration error picks only, and the Brier score picks only', ['as shipped, by the calibration error: only, at 0.300; it says 0.70 for every ticket',
      'with the rule, by the Brier score, the mean of the squares: only, at 0.090'], 'ticket 1 was urgent: for it only pays 0.09',
      [['1', 171, 78, DIM, 'center'], ['1', 171, 96, INK, 'center'], ['only', 28, 122, INK, 'left'], ['pick as shipped', 28, 138, RED, 'left'], ['pick of the rule', 28, 152, GREEN, 'left'], ['0.70', 171, 122, INK, 'center'], ['100.0%', 722, 122, INK, 'right'], ['0.300', 806, 122, RED, 'right'],
        ['0.090', 880, 122, GREEN, 'right']], [[171 - 6, 168 - 11, 11, 11, GREEN]], [1, 1, 1, 1, 1, 1]],
    'one ticket and one model: words in the singular, one column and one row, and the one model is the pick of both, with both marks under its name');
  assert.deepEqual([notUrgent.words.includes('Ticket 3 was not urgent: for it flat pays 0.09 and bold pays 0.98.'), textsAt(end(notUrgent), 324)[0][0], notUrgent.words.includes('By accuracy flat and bold tie, at 66.7%, though they do not make the same calls.'),
    notUrgent.traced.best, title(notUrgent), allTie.traced.best, title(allTie), told(allTie).slice(0, 2), allTie.words.includes('By accuracy first and second tie, at 100.0%: they make the same calls, and accuracy does not see how sure a model is.'),
    allTie.words.includes('the smallest: first and second, which tie, at 0.400.'), allTie.words.includes('so it cannot tell'), allTie.words.includes('Lower is better, and first and second tie.'), table(end(allTie)).filter((entry) => entry[3] === RED || entry[3] === GREEN),
    squares(end(allTie)).map((rect) => rect[4])],
    [true, 'ticket 3 was not urgent: for it flat pays 0.09 and bold pays 0.98', true, { accuracy: ['flat', 'bold'], calibration: ['flat'], brier: ['flat'] }, '3 tickets, 1 urgent: the calibration error picks flat, and the Brier score picks flat',
      { accuracy: ['first', 'second'], calibration: ['first', 'second'], brier: ['first', 'second'] }, '2 tickets, 1 urgent: the calibration error picks 2 that tie, and the Brier score picks 2 that tie',
      ['as shipped, by the calibration error: first and second, which tie, at 0.400', 'with the rule, by the Brier score, the mean of the squares: first and second, which tie, at 0.160'], true, true, false, true,
      [['pick as shipped', 28, 138, RED, 'left'], ['pick of the rule', 28, 152, GREEN, 'left'], ['0.400', 806, 122, RED, 'right'], ['0.160', 880, 122, GREEN, 'right'], ['pick as shipped', 28, 206, RED, 'left'], ['pick of the rule', 28, 220, GREEN, 'left'], ['0.400', 806, 190, RED, 'right'],
        ['0.160', 880, 190, GREEN, 'right']], [GREEN, GREEN, GREEN, GREEN]],
    'a last ticket that was not urgent is said to be so; models that tie without the same calls are not said to make the same calls; when models tie, each is marked, the heading says how many tie, and none of them is said to be flat');
  assert.deepEqual([manyValues.words.includes('What the models say: wide 6 values from 0.10 to 0.90; conservative 0.60 or 0.40.'), table(end(manyValues)).filter((entry) => entry[1] === 28 && entry[2] > 100).map((entry) => entry[0]), title(manyValues), told(manyValues)[0],
    manyValues.words.includes('The Brier score is the mean of what a model pays: wide 0.082 and conservative 0.160.'), manyValues.words.includes('By accuracy conservative is the best, at 100.0%.'),
    differentCalls.words.includes('By accuracy left and right tie, at 75.0%, though they do not make the same calls.'), differentCalls.traced.best, title(differentCalls), differentCalls.words.includes('the smallest: left and right, which tie, at 0.200.'),
    bothPicks.words.includes('By accuracy good is the best, at 100.0%.'), bothPicks.traced.best, told(bothPicks).slice(0, 2), table(end(bothPicks)).filter((entry) => entry[3] === RED || entry[3] === GREEN).map((entry) => [entry[0], entry[2], entry[3]]),
    bothPicks.words.includes('so it cannot tell')],
    [true, ['wide', 'pick as shipped', 'pick of the rule', 'conser.'], '6 tickets, 3 urgent: the calibration error picks wide, and the Brier score picks wide', 'as shipped, by the calibration error: wide, at 0.250', true, true, true,
      { accuracy: ['left', 'right'], calibration: ['left', 'right'], brier: ['left', 'right'] }, '4 tickets, 2 urgent: the calibration error picks 2 that tie, and the Brier score picks 2 that tie', true, true, { accuracy: ['good'], calibration: ['good'], brier: ['good'] },
      ['as shipped, by the calibration error: good, at 0.100', 'with the rule, by the Brier score, the mean of the squares: good, at 0.010'],
      [['pick as shipped', 138, RED], ['pick of the rule', 152, GREEN], ['0.100', 122, RED], ['0.010', 122, GREEN]], false],
    'a model that says more than four probabilities has them counted; a long name is cut in the picture and whole in the captions; a model can be the pick of both ways, and a pick that tells tickets apart is not said to be flat. Two calibration errors that are both 0.200 on paper '
    + 'and differ in their last digit are a tie');
  assert.deepEqual([practiceGood.traced.practice, practiceGood.words.includes('that a model takes away: good 0.960. As the file ships, skill gives the Brier score itself.'), told(practiceGood)[2], textsAt(end(practiceGood), 364)[0][0], textsAt(end(practiceGood), 342)[0][0],
    practiceBad.traced.practice.answer, practiceBad.words.includes('that a model takes away: wrong -2.240, worse -3.000 and fair 0.360.'), told(practiceBad)[2], textsAt(end(practiceBad), 364)[0][0]],
    [{ flat: 0.25, shipped: { good: 0.01 }, answer: { good: 0.96 } }, true, 'practice: 1 is sure and right every time, 0 is no better than the share, and no model is under 0', 'practice: good 0.960',
      'practice: skill, the share of the Brier score of saying the share for every ticket, 0.250, that a model takes away', { wrong: -2.24, worse: -3, fair: 0.36 }, true,
      'practice: 1 is sure and right every time, 0 is no better than the share, and wrong and worse are under 0', 'practice: wrong -2.240, worse -3.000, fair 0.360'],
    'the practice variation has its own tickets and models: no model, one or several can be under 0');
  assert.deepEqual([odd.traced.models.map((model) => [model.name, model.right, model.brier]), odd.traced.best, table(end(odd)).filter((entry) => entry[1] === 28 && entry[2] > 100).map((entry) => entry[0]), title(odd)],
    [[['constructor', 2, 0.025], ['__proto__', 1, 0.26], ['toString', 0, 0.725]], { accuracy: ['constructor'], calibration: ['__proto__'], brier: ['constructor'] }, ['constr.', 'pick of the rule', '__prot.', 'pick as shipped', 'toStri.'],
      '2 tickets, 1 urgent: the calibration error picks __prot., and the Brier score picks constr.'], 'models with the names of things that every object has are models like any other');
  assert.deepEqual([lowBar.traced.models.map((model) => [model.right, model.accuracy]), lowBar.traced.best.accuracy, lowBar.words.includes('a probability of 0.30 or more.'), lowBar.words.includes('Of 12 calls the models have right: flat 4, bold 10, careful 10.'),
    lowBar.words.includes('By accuracy bold and careful tie, at 83.3%, though they do not make the same calls.'), table(end(lowBar)).filter((entry) => entry[2] === 122 && entry[4] === 'center').every((entry) => entry[3] === INK),
    table(end(lowBar)).filter((entry) => entry[2] === 258 && entry[3] === INK).map((entry) => entry[0]), table(end(lowBar)).filter((entry) => entry[1] === 722 && entry[2] > 100).map((entry) => entry[0])],
    [[[4, 0.333333333], [10, 0.833333333], [10, 0.833333333]], ['bold', 'careful'], true, true, true, true, ['careful', '0.80', '0.80', '0.80', '0.80', '0.40', '0.40', '83.3%', '0.058'], ['33.3%', '83.3%', '83.3%']],
    'with a bar of 0.30 the flat model calls every ticket urgent and is right for the four that were, and the careful model calls the two tickets that it is unsure of');
  assert.deepEqual([twoFlat.traced.best, twoFlat.traced.models.map((model) => [model.calibration, model.brier]), twoFlat.words.includes('the smallest: half and also, which tie, at 0.000.'), twoFlat.words.includes('so it cannot tell'), told(twoFlat).slice(0, 2),
    digits.traced.models.map((model) => model.name), table(end(digits)).filter((entry) => entry[1] === 28 && entry[2] > 100).map((entry) => entry[0])],
    [{ accuracy: ['half', 'also'], calibration: ['half', 'also'], brier: ['half', 'also'] }, [[0, 0.25], [0, 0.25]], true, false,
      ['as shipped, by the calibration error: half and also, which tie, at 0.000', 'with the rule, by the Brier score, the mean of the squares: half and also, which tie, at 0.250'], ['v2', 'v10'], ['v2', 'pick of the rule', 'v10', 'pick as shipped']],
    'two models that say one half for every ticket tie at a calibration error of nothing, and neither is singled out as the one that cannot tell tickets apart; a name with a number in it is a name, and the models keep the order of the file');
  assert.deepEqual([sure.traced.models.map((model) => [model.pays, model.right, model.brier]), sure.traced.best, squares(end(sure)), sure.words.includes('What the models say: sure 1.00 or 0.00; unsure 0.50 for every ticket.'),
    sure.words.includes('The dearest answer is that of unsure for ticket 1, at 0.25.'), other({ urgent: [1, 0], models: { sure: [1, 0] } }).words.includes('The dearest answer is that of sure for ticket 1, at 0.00.'), squares(end(other({ urgent: [1, 0], models: { sure: [1, 0] } }))),
    twoOfThree.traced.best, twoOfThree.words.includes('Lower is better, and first and second tie.'), twoOfThree.words.includes('the smallest: third, at 0.000. It says 0.50 for every ticket, so it cannot tell one ticket from another.'), title(twoOfThree),
    textsAt(end(manyValues), 324)[0][0], textsAt(end(widest), 364)[0][0], textsAt(end(widest), 324)[0][0]],
    [[[[0, 0], 2, 0], [[0.25, 0.25], 1, 0.25]], { accuracy: ['sure'], calibration: ['sure', 'unsure'], brier: ['sure'] }, [[171 - 9, 176 + 60 - 18, 18, 18, DIM], [213 - 9, 176 + 60 - 18, 18, 18, DIM]], true, true, true, [],
      { accuracy: ['first', 'second'], calibration: ['third'], brier: ['first', 'second'] }, true, true, '2 tickets, 1 urgent: the calibration error picks third, and the Brier score picks 2 that tie',
      'ticket 6 was urgent: for it wide pays 0.04 and conser. pays 0.16', 'practice: conser. -0.005, consid. -0.005, contem. -0.005', 'ticket 12 was urgent: for it conser. pays 0.36, consid. pays 0.36 and contem. pays 0.36'],
    'a model that is sure and right pays nothing and has no squares, and 1 and 0 are probabilities like any other; when two of three models tie by the Brier score, those two are named; and a long name is cut in every line of the picture');
  for (const given of [one, notUrgent, allTie, manyValues, differentCalls, bothPicks, practiceGood, practiceBad, odd, lowBar, twoFlat, digits, sure, twoOfThree]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given)), [], 'no two texts of a line meet');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
  assert.deepEqual([end(widest).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), meeting(end(widest)), title(widest), told(widest)[2]],
    [true, [], '12 tickets, 4 urgent: the calibration error picks 3 that tie, and the Brier score picks 3 that tie', 'practice: 1 is sure and right every time, 0 is no better than the share, and conser., consid. and contem. are under 0']);
  assert.deepEqual(results(end(widest)).map((entry) => entry.text).slice(0, 2), ['as shipped, by the calibration error: conser., consid. and contem., which tie, at 0.058', 'with the rule, by the Brier score, the mean of the squares: conser., consid. and contem., which tie, at 0.108']);
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['tickets', 'said', 'accuracy', 'shipped', 'squares', 'rule', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.4, 4.2, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 tickets came in, and 4 of them were urgent: 1 stands for urgent and 0 for not. 3 models give every ticket a probability that it is urgent: flat, bold and careful.',
    'What the models say: flat 0.30 for every ticket; bold 0.99 or 0.01; careful 0.80, 0.40 or 0.05. A number in bright letters is a call of urgent: a probability of 0.50 or more.',
    'Of 12 calls the models have right: flat 8, bold 10, careful 10. By accuracy bold and careful tie, at 83.3%: they make the same calls, and accuracy does not see how sure a model is.',
    'The calibration error holds a probability against the share of its tickets that were urgent. What shipped picked the model with the smallest: flat, at 0.033. It says 0.30 for every ticket, so it cannot tell one ticket from another.',
    'The rule charges a probability the square of its distance from what happened. Ticket 12 was urgent: for it flat pays 0.49, bold pays 0.98 and careful pays 0.36. The dearest answer is that of bold for ticket 4, at 0.98.',
    'The Brier score is the mean of what a model pays: flat 0.223, bold 0.163 and careful 0.108. Lower is better, so the rule picks careful.',
    'Practice variation: skill is the share of the Brier score of saying the share of urgent tickets for every ticket, 0.222, that a model takes away: flat -0.005, bold 0.265 and careful 0.514. As the file ships, skill gives the Brier score itself.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const row = (model) => `${model.name.padEnd(9)}${percent(model.accuracy).padStart(9)}${three(model.calibration).padStart(19)}${three(model.brier).padStart(13)}\n`;
  for (const printed of ['12 tickets, 4 urgent; three models say how likely it is that each ticket is urgent\n\nmodel     accuracy  calibration error  Brier score\nflat         66.7%              0.033        0.223\nbold         83.3%              0.157        0.163\n'
    + 'careful      83.3%              0.058        0.108\n\n', 'by accuracy: bold and careful, which make the same calls\nas shipped, by the calibration error: flat, which says 0.30 for every ticket\nwith the rule, by the Brier score: careful\n',
    'ticket 12 was urgent: for it flat pays 0.49, bold pays 0.98, and careful pays 0.36\n', 'a model that believes 0.70 expects to pay 0.210 if it says 0.70, 0.220 for 0.80, and 0.300 for 1.00\nOK\n',
    `${trace.tickets} tickets, ${trace.count} urgent; `, trace.models.map(row).join(''), `by accuracy: ${trace.best.accuracy.join(' and ')}, which make the same calls\n`,
    `as shipped, by the calibration error: ${trace.best.calibration.join(' and ')}, which says ${two(modelOf(trace, trace.best.calibration[0]).said[0])} for every ticket\nwith the rule, by the Brier score: ${trace.best.brier.join(' and ')}\n`,
    `ticket ${trace.tickets} was urgent: for it ${trace.models.map((model, place) => `${place === 2 ? 'and ' : ''}${model.name} pays ${two(model.pays[11])}`).join(', ')}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '12 tickets, 4 urgent; skill is the share of the Brier score of saying 0.33 for every ticket that a model takes away\n  flat      Brier 0.223  skill -0.005\n  bold      Brier 0.163  skill  0.265\n  careful   Brier 0.108  skill  0.514\nOK\n');
  assert.equal(practiceOutput.split('\n').slice(1, 4).join('\n'), Object.keys(trace.practice.answer).map((name) => `  ${name.padEnd(10)}Brier ${three(trace.practice.shipped[name])}  skill ${three(trace.practice.answer[name]).padStart(6)}`).join('\n'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('twelve tickets come in, three rows say what each model says, and by accuracy two models tie', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), squares(early), early.written.filter((entry) => entry.y > 310 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], HEADS, [], 0], 'at first the heading and the heads are there, and no ticket');
  const some = drawn(1.5);
  assert.deepEqual([scene(1.5).tickets, table(some), [scene(0.35).tickets, scene(0.45).tickets, scene(1.5).tickets, scene(2.9).tickets, scene(4.1).tickets]], [6, wantedTable({ tickets: 6, rows: 0 }), [0, 1, 6, 12, 12]], 'the tickets come one after another, each with its number and a 1 or a 0');
  assert.deepEqual(table(some).slice(7), [['1', 171, 78, DIM, 'center'], ['1', 171, 96, INK, 'center'], ['2', 213, 78, DIM, 'center'], ['1', 213, 96, INK, 'center'], ['3', 255, 78, DIM, 'center'], ['1', 255, 96, INK, 'center'], ['4', 297, 78, DIM, 'center'],
    ['0', 297, 96, DIM, 'center'], ['5', 339, 78, DIM, 'center'], ['0', 339, 96, DIM, 'center'], ['6', 381, 78, DIM, 'center'], ['0', 381, 96, DIM, 'center']], 'a ticket that was urgent has a bright 1, and one that was not a grey 0');
  const rows = drawn(at('said', 1.3));
  assert.deepEqual([scene(at('said', 1.3)).rows, table(rows), [scene(at('said', 0.35)).rows, scene(at('said', 0.45)).rows, scene(at('said', 1.9)).rows], squares(rows)], [2, wantedTable({ tickets: 12, rows: 2 }), [0, 1, 3], []], 'the rows come one after another');
  const said = drawn(endOf('said'));
  assert.deepEqual([table(said), table(said).filter((entry) => entry[2] === 190 && entry[3] === INK).map((entry) => entry[0]), table(said).filter((entry) => entry[2] === 258 && entry[3] === INK).map((entry) => entry[0]),
    table(said).filter((entry) => entry[2] === 122 && entry[3] === INK).map((entry) => entry[0])],
    [wantedTable({ tickets: 12, rows: 3 }), ['bold', '0.99', '0.99', '0.99', '0.99'], ['careful', '0.80', '0.80', '0.80', '0.80'], ['flat']], 'a probability of 0.50 or more is bright: the bold and the careful model call the same four tickets, and the flat one calls none');
  const counted = drawn(at('accuracy', 1.0));
  assert.deepEqual([scene(at('accuracy', 1.0)).accuracy, table(counted), [scene(at('accuracy', 0.35)).accuracy, scene(at('accuracy', 0.45)).accuracy, scene(at('accuracy', 1.5)).accuracy]], [2, wantedTable({ tickets: 12, rows: 3, accuracy: 2 }), [0, 1, 3]]);
  const accurate = drawn(endOf('accuracy'));
  assert.deepEqual([table(accurate), textsAt(accurate, 190).slice(-1), textsAt(accurate, 258).slice(-1), squares(accurate), results(accurate).length], [wantedTable({ tickets: 12, rows: 3, accuracy: 3 }), [['83.3%', 722, INK, 'right']], [['83.3%', 722, INK, 'right']], [], 0],
    'the bold and the careful model have the same accuracy, and nothing is picked yet');
  assert.deepEqual([28 + 13 * 6.3 * 1.1 < 150, 28 + 16 * 6.3 * 1.1 < 171 - 18, 633 + 2 * 6.3 * 1.1 < 722 - 8 * 6.3 * 1.1, 722 < 806 - 11 * 6.3 * 1.1, 806 < 880 - 5 * 6.3 * 1.1, 880 < W, 150 + 42 * 12, 4 * 6.3 * 1.1 < 42, 36 < 42, 108 + 68 * 2 + 60, 14 + 3 < 60 - 36, 304 + 3 < 324 - 8,
    324 + 3 < 342 - 8, 96 + 3 < 108 + 14 - 8],
    [true, true, true, true, true, true, 654, true, true, 304, true, true, true, true],
    'the names at the left and the marks under them end before the first column; a probability fits its column, and so does the largest square; the scores stand to the right of the last column; and a square never reaches the probability over it');
});

test('as shipped the flat model is picked by the calibration error, in red, and by the mean of the squares the careful one, in green', () => {
  const counted = drawn(at('shipped', 1.0));
  assert.deepEqual([scene(at('shipped', 1.0)).calibration, table(counted), [scene(at('shipped', 0.35)).calibration, scene(at('shipped', 0.45)).calibration, scene(at('shipped', 1.5)).calibration], results(counted).length],
    [2, wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 2 }), [0, 1, 3], 0], 'the calibration error of one model after another');
  const before = drawn(at('shipped', 2.15)), after = drawn(at('shipped', 2.25));
  assert.deepEqual([table(before), table(after), table(after).filter((entry) => entry[3] === RED), table(before).filter((entry) => entry[3] === RED)],
    [wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 3 }), wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 3, shippedPick: true }), [['pick as shipped', 28, 138, RED, 'left'], ['0.033', 806, 122, RED, 'right']], []],
    'the lowest calibration error turns red, and the model that has it is marked as the pick');
  const fading = results(drawn(at('shipped', 3.05)));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color]), squares(shipped)], [[[SHIPPED_LINE, 28, 386, RED]], []]);
  const some = drawn(at('squares', 1.3));
  assert.deepEqual([scene(at('squares', 1.3)).squares, squares(some), [scene(at('squares', 0.35)).squares, scene(at('squares', 0.45)).squares, scene(at('squares', 1.9)).squares], textsAt(some, 324)],
    [2, wantedSquares({ rows: 3, squares: 2 }), [0, 1, 3], []], 'the squares come row by row');
  const paid = drawn(endOf('squares'));
  assert.deepEqual([squares(paid), squares(paid).length, squares(paid).map((rect) => rect[2]).slice(12, 24), squares(paid).filter((rect) => rect[2] !== rect[3]), squares(paid).every((rect) => rect[4] === DIM), textsAt(paid, 324), Math.round(drawn(at('squares', 2.85)).written.find((entry) => entry.y === 324).alpha * 100),
    drawn(at('squares', 2.55)).written.filter((entry) => entry.y === 324).length],
    [wantedSquares({ rows: 3, squares: 3 }), 36, SIDE[1], [], true, [[NOTE, 28, INK, 'left']], 50, 0], 'the bold model has two large squares, for the two tickets that it called wrongly, and ten that are hardly seen');
  assert.deepEqual([SIDE.map((sides) => sides.reduce((total, side) => total + side * side, 0)), squares(paid).slice(0, 12).map((rect) => rect[1] + rect[3]), squares(paid).slice(24).map((rect) => rect[1] + rect[3]), squares(paid).map((rect, place) => rect[0] + rect[2] / 2 - X[place % 12]).every((off) => Math.abs(off) <= 0.5)],
    [[4 * 25 * 25 + 8 * 11 * 11, 10 * 1 + 2 * 36 * 36, 3 * 7 * 7 + 29 * 29 + 14 * 14 + 6 * 2 * 2 + 22 * 22], Array(12).fill(168), Array(12).fill(304), true], 'every square stands on the line of its row, in the middle of its column; the areas add up to most for the flat model and to least for the careful one, as the Brier scores do');
  const counting = drawn(at('rule', 1.0));
  assert.deepEqual([scene(at('rule', 1.0)).brier, table(counting), [scene(at('rule', 0.35)).brier, scene(at('rule', 0.45)).brier, scene(at('rule', 1.5)).brier]], [2, wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 3, shippedPick: true, brier: 2 }), [0, 1, 3]]);
  const unpicked = drawn(at('rule', 2.15)), picked_ = drawn(at('rule', 2.25));
  assert.deepEqual([table(unpicked), table(picked_), table(picked_).filter((entry) => entry[3] === GREEN), squares(unpicked), squares(picked_), squares(picked_).filter((rect) => rect[4] === GREEN).length],
    [wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 3, shippedPick: true, brier: 3 }), wantedTable({ tickets: 12, rows: 3, accuracy: 3, calibration: 3, shippedPick: true, brier: 3, rulePick: true }),
      [['pick of the rule', 28, 288, GREEN, 'left'], ['0.108', 880, 258, GREEN, 'right']], wantedSquares({ rows: 3, squares: 3 }), wantedSquares({ rows: 3, squares: 3, rulePick: true }), 12],
    'the lowest Brier score turns green, with the mark of the pick and the twelve squares of that model');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('rule', 3.05)))[1].alpha * 100), rule.written.filter((entry) => entry.color === AMBER).length],
    [[[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 50, 0]);
});

test('the practice variation has two lines in amber, with the skill of each model, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342, 'left'], [PRACTICE_SKILLS, 28, 364, 'left']], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'the skill of the flat model is a little under 0, since it says 0.30 where a third of the tickets were urgent');
  assert.deepEqual([1 - 0.223333333 / 0.222222222 < 0, three(1 - 0.163433333 / 0.222222222), three(1 - 0.107916667 / 0.222222222)], [true, '0.265', '0.514'], 'the three numbers of the line, from the scores of the table');
});

test('the steps come in order: the tickets, what the models say, accuracy, the calibration error, the squares, the Brier score, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.tickets) && now.tickets >= 0 && now.tickets <= 12 && [now.rows, now.accuracy, now.calibration, now.squares, now.brier].every((value) => Number.isInteger(value) && value >= 0 && value <= 3)
      && [now.shippedPick, now.rulePick].every((value) => value === true || value === false), where_);
    assert.ok([now.shippedLine, now.note, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.rows > 0) assert.equal(now.tickets, 12, where_);
    if (now.accuracy > 0) assert.equal(now.rows, 3, where_);
    if (now.calibration > 0) assert.equal(now.accuracy, 3, where_);
    if (now.shippedPick) assert.equal(now.calibration, 3, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedPick, true, where_);
    if (now.squares > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.note > 0) assert.equal(now.squares, 3, where_);
    if (now.brier > 0) assert.equal(now.note, 1, where_);
    if (now.rulePick) assert.equal(now.brier, 3, where_);
    if (now.ruleLine > 0) assert.equal(now.rulePick, true, where_);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['tickets', 0.4, 'tickets'], ['said', 0.4, 'rows'], ['accuracy', 0.4, 'accuracy'], ['shipped', 0.4, 'calibration'], ['shipped', 2.2, 'shippedPick'], ['shipped', 2.8, 'shippedLine'], ['squares', 0.4, 'squares'], ['squares', 2.6, 'note'],
    ['rule', 0.4, 'brier'], ['rule', 2.2, 'rulePick'], ['rule', 2.8, 'ruleLine'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([scene(1.5).tickets, scene(at('said', 1.3)).rows, scene(at('accuracy', 1.0)).accuracy, scene(at('shipped', 1.0)).calibration, scene(at('squares', 1.3)).squares, scene(at('rule', 1.0)).brier], [6, 2, 2, 2, 2, 2], 'the tickets, the rows, the scores and the squares come at an even pace');
  assert.deepEqual([[2.55, 2.65].map((seconds) => scene(seconds).tickets), [1.55, 1.65].map((seconds) => scene(at('said', seconds)).rows), [1.15, 1.25].map((seconds) => scene(at('accuracy', seconds)).accuracy), [1.15, 1.25].map((seconds) => scene(at('shipped', seconds)).calibration),
    [1.55, 1.65].map((seconds) => scene(at('squares', seconds)).squares), [1.15, 1.25].map((seconds) => scene(at('rule', seconds)).brier)], [[11, 12], [2, 3], [2, 3], [2, 3], [2, 3], [2, 3]],
    'the last ticket comes 2.6 seconds into its beat, the last row and the last row of squares 1.6 seconds into theirs, and the last score 1.2 seconds into its beat');
  // At every moment the picture agrees with itself: the heads, the tickets, the rows, the squares, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), squares(picture)], [wantedTable(now), wantedSquares(now)], where_);
    assert.deepEqual([textsAt(picture, 324).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.note > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.deepEqual([picture.rects.filter((rect) => rect.y < 440).length, picture.written.length],
      [12 * now.squares, 2 + 7 + 2 * now.tickets + 13 * now.rows + (now.shippedPick ? 1 : 0) + (now.rulePick ? 1 : 0) + now.accuracy + now.calibration + now.brier + (now.note > 0 ? 1 : 0) + (now.practice > 0 ? 2 : 0) + results(picture).length + 4], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 310).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the tickets, the three rows with their squares and scores, both picks, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'tickets', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.tickets, now.rows, now.accuracy, now.calibration, now.shippedPick, now.shippedLine, now.squares, now.note, now.brier, now.rulePick, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [12, 3, 3, 3, true, 1, 3, 1, 3, true, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values_ = fields(now);
    if (before) values_.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values_;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'ticket', 'what happened', 'accuracy', 'calibration', 'error', 'Brier', 'score', '12', ...NAMES, 'pick as shipped', 'pick of the rule', '0.30', '0.99', '0.01', '0.80', '0.40', '0.05', ...ACCURACY, ...CALIBRATION, ...BRIER, NOTE, PRACTICE, PRACTICE_SKILLS,
    SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'what a ticket costs a model: the square of the distance', 'as shipped', 'the pick of the rule', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, seven heads, a number and a 1 or a 0 for each of twelve tickets, a name and twelve probabilities and three scores for each of three models, two marks of a pick, what the last ticket costs, two lines of the
  // practice variation, three results, and four labels of the key. Every box: twelve squares for each of three models, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 7 + 24 + 48 + 2 + 1 + 2 + 3 + 4, last.rects.length, 36 + 4], [93, 93, 40, 40]);
  const full = { tickets: 12, rows: 3, accuracy: 3, calibration: 3, shippedPick: true, squares: 3, brier: 3, rulePick: true };
  assert.deepEqual([table(last), squares(last), textsAt(last, 324), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedSquares(full), [[NOTE, 28, INK, 'left']], [[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_SKILLS, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 443, 8, 8, DIM], [468, 446, 18, 2, RED], [598, 443, 8, 8, GREEN], [778, 446, 18, 2, AMBER]],
      [['what a ticket costs a model: the square of the distance', 44, DIM, 'left'], ['as shipped', 493, DIM, 'left'], ['the pick of the rule', 612, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 612 + 20 * 6.3 * 1.1 < 778, 493 + 10 * 6.3 * 1.1 < 598,
    44 + 55 * 6.3 * 1.1 < 468, [...new Set(last.written.filter((entry) => entry.align === 'right').map((entry) => entry.x))], last.written.filter((entry) => entry.align === 'center').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, [722, 806, 880], 60]);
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
const oneWay = (values_, what) => values_.forEach((value, step) => step === 0 || assert.ok(value >= values_[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds, as it fades in (or drawn in
// full all along): one way, slowly at first and at the end, with no jump. Gives when it came.
const runs = (items, key, from_, to, what, soon, fading = true) => {
  const values_ = items.map(([, item]) => item[key]), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values_.length > 0, `${what} is drawn`);
  const forward = to >= from_ ? values_ : values_.map((value) => -value);
  oneWay(forward, what);
  if (fading) {
    oneWay(alphas, `${what}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in`);
  } else assert.ok(alphas.every((alpha) => alpha === 1), `${what} is drawn in full all along`);
  assert.ok(new Set(values_.map((value) => value.toFixed(2))).size >= 5 && within(values_[0], from_, 1) && within(values_.at(-1), to), `${what} runs from ${from_} to ${to}`);
  const steps = forward.slice(1).map((value, k) => value - forward[k]), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
const rises = (items, y, what, soon = COME) => runs(items, 'y', y + DROP, y, what, soon);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const soonAs = (t, kind, local) => assert.ok(within(t, at(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The square of a ticket in a row: it stands on the line of its row, in the middle of its column.
const squareAt = (top, x) => (picture) => picture.rects.find((rect) => rect.y < 440 && within(rect.y + rect.h, top + 60) && Math.abs(rect.x + rect.w / 2 - x) <= 0.5 + 1e-9);

test('in motion each ticket rises in with what happened to it, in 0.4 seconds as it fades in, 0.2 seconds apart from 0.4', () => {
  const moments = momentsIn(beatOf('tickets'));
  URGENT.forEach((u, k) => {
    soonAs(rises(track(moments, textAt(String(k + 1), X[k], 78)), 78, `the number of ticket ${k + 1}`), 'tickets', 0.4 + 0.2 * k);
    soonAs(rises(track(moments, textAt(String(u), X[k], 96)), 96, `what happened to ticket ${k + 1}`), 'tickets', 0.4 + 0.2 * k);
  });
});

test('in motion each row rises in with its name and the twelve probabilities of its model, 0.6 seconds apart from 0.4', () => {
  const moments = momentsIn(beatOf('said'));
  NAMES.forEach((name, row) => {
    const y = TOP[row] + 14;
    soonAs(rises(track(moments, textAt(name, 28, y)), y, `the name of ${name}`), 'said', 0.4 + 0.6 * row);
    SAID[row].forEach((p, k) => soonAs(rises(track(moments, textAt(p.toFixed(2), X[k], y)), y, `what ${name} says for ticket ${k + 1}`), 'said', 0.4 + 0.6 * row));
  });
});

test('in motion each score rises in on its row, 0.4 seconds apart from 0.4, and each pick rises in at 2.2 of its step, with the line of its result from 2.8', () => {
  for (const [kind, x, texts] of [['accuracy', 722, ACCURACY], ['shipped', 806, CALIBRATION], ['rule', 880, BRIER]]) {
    const moments = momentsIn(beatOf(kind));
    texts.forEach((text, row) => soonAs(rises(track(moments, textAt(text, x, TOP[row] + 14)), TOP[row] + 14, `${text} for ${NAMES[row]}`), kind, 0.4 + 0.4 * row));
  }
  const shipped = momentsIn(beatOf('shipped')), rule = momentsIn(beatOf('rule'));
  soonAs(rises(track(shipped, textAt('pick as shipped', 28, 138)), 138, 'the pick as shipped'), 'shipped', 2.2);
  soonAs(rises(track(shipped, textAt(SHIPPED_LINE, 28, 386)), 386, 'the result as shipped', 0.5), 'shipped', 2.8);
  soonAs(rises(track(rule, textAt('pick of the rule', 28, 288)), 288, 'the pick of the rule'), 'rule', 2.2);
  soonAs(rises(track(rule, textAt(RULE_LINE, 28, 404)), 404, 'the result with the rule', 0.5), 'rule', 2.8);
});

test('in motion the squares of each row grow from their foot in 0.6 seconds, 0.6 seconds apart from 0.4, each in the middle of its column, and then what the last ticket costs rises in', () => {
  const moments = momentsIn(beatOf('squares'));
  SIDE.forEach((sides, row) => sides.forEach((side, k) => {
    const square = track(moments, squareAt(TOP[row], X[k]));
    assert.ok(square.every(([, rect]) => within(rect.w, rect.h) && rect.color === DIM), 'a square, in grey');
    soonAs(runs(square, 'h', 0, side, `the square of ${NAMES[row]} for ticket ${k + 1}`, GROW, false), 'squares', 0.4 + 0.6 * row);
  }));
  soonAs(rises(track(moments, textAt(NOTE, 28, 324)), 324, 'what the last ticket costs', 0.5), 'squares', 2.6);
});

test('in motion the two lines of the practice rise in with their fade from 0.4, and its result from 2.6', () => {
  const moments = momentsIn(beatOf('practice'));
  soonAs(rises(track(moments, textAt(PRACTICE, 28, 342)), 342, 'the practice line', 0.5), 'practice', 0.4);
  soonAs(rises(track(moments, textAt(PRACTICE_SKILLS, 28, 364)), 364, 'the skills of the practice', 0.5), 'practice', 0.4);
  soonAs(rises(track(moments, textAt(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice', 0.5), 'practice', 2.6);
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

test('every step ends on the picture at rest: every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME, GROW], [8, 0.4, 0.6], 'a part rises 8 px into its place in 0.4 seconds, and a row of squares grows in 0.6');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values_ = [...motion.tickets, ...motion.rows, ...motion.accuracy, ...motion.calibration, ...motion.squares, ...motion.brier, ...motion.picks];
    assert.ok(values_.length === 29 && values_.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each ticket and each row comes at its turn, the squares of a row grow at its turn, and each pick rises in on the row of its model', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const cases = [other({ urgent: [1], models: { only: [0.7] } }), other({ urgent: [1, 1, 0, 0, 0, 1], models: { wide: [0.9, 0.7, 0.5, 0.3, 0.1, 0.8], conservative: [0.6, 0.6, 0.4, 0.4, 0.4, 0.6] } }),
    other({ urgent: [1, 0, 0, 1], models: { good: [0.9, 0.1, 0.1, 0.9], flat: [0.3, 0.3, 0.3, 0.3] } }), other({ urgent: [1, 0], models: { first: [0.6, 0.4], second: [0.6, 0.4], third: [0.5, 0.5] } })];
  for (const { traced, line, of } of cases) {
    const what = `${traced.tickets} tickets and ${traced.models.length} models`;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const [tickets, said, , shipped, paid, rule] = line.beats.map((beat) => [beat.start, momentsIn(beat, of)]);
    const came = (items, x, y, soon = COME) => rises(items, y, `${what}: ${x}, ${y}`, soon);
    traced.urgent.forEach((u, k) => assert.ok(within(came(track(tickets[1], textAt(String(k + 1), xOf(k), 78)), xOf(k), 78), tickets[0] + 0.4 + 2.4 * k / traced.tickets, 0.03), `${what}: ticket ${k + 1} at its turn`));
    traced.models.forEach((model, row) => {
      const top = yOf(row), turn = 1.8 * row / traced.models.length;
      assert.ok(within(came(track(said[1], textAt(brief(model.name), 28, top + 14)), 28, top + 14), said[0] + 0.4 + turn, 0.03), `${what}: ${model.name} at its turn`);
      model.pays.forEach((pays, k) => {
        const square = track(paid[1], squareAt(top, xOf(k)));
        if (sideOf(pays) === 0) return assert.equal(square.length, 0, `${what}: no square for nothing`);
        return assert.ok(within(runs(square, 'h', 0, sideOf(pays), `${what}: the square of ${model.name} for ticket ${k + 1}`, GROW, false), paid[0] + 0.4 + turn, 0.03), `${what}: the squares of ${model.name} at their turn`);
      });
      const [byShipped, byRule] = [traced.best.calibration.includes(model.name), traced.best.brier.includes(model.name)];
      const shippedPick = track(shipped[1], textAt('pick as shipped', 28, top + 30)), rulePick = track(rule[1], textAt('pick of the rule', 28, top + 44));
      if (byShipped) assert.ok(within(came(shippedPick, 28, top + 30), shipped[0] + 2.2, 0.03), `${what}: ${model.name} picked as shipped at 2.2`);
      else assert.equal(shippedPick.length, 0, `${what}: ${model.name} is not picked as shipped`);
      if (byRule) assert.ok(within(came(rulePick, 28, top + 44), rule[0] + 2.2, 0.03), `${what}: ${model.name} picked by the rule at 2.2`);
      else assert.equal(rulePick.length, 0, `${what}: ${model.name} is not picked by the rule`);
    });
  }
});
