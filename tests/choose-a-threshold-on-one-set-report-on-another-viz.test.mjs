// The lesson animation must replay the real choice: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, right, accuracy, bestThreshold, reportShipped, report, worth,
  X_LABEL, ROWS, TABLE, xOf, W, H } from '../scenarios/choose-a-threshold-on-one-set-report-on-another/visuals/thresholdChoiceModel.js';

const at = (relative) => new URL(`../scenarios/choose-a-threshold-on-one-set-report-on-another/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { candidates: CANDIDATES, split: SPLIT, tickets: TICKETS } = data;
const FIRST = TICKETS.slice(0, SPLIT), OTHER = TICKETS.slice(SPLIT);
const RIGHT = { all: [11, 12, 14, 18, 20, 19, 19, 18, 16], first: [4, 5, 5, 8, 9, 9, 11, 10, 9], other: [7, 7, 9, 10, 11, 10, 8, 8, 7] };
const DIM = '#9aa5bd', GREEN = '#62d98a', RED = '#e2606c', TEAL = '#5fd4d0';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The right decisions another way: the urgent tickets and the others apart, each cut at the threshold.
function rightByKinds(tickets, threshold) {
  const urgent = tickets.filter(([, isUrgent]) => isUrgent).map(([score]) => score);
  const others = tickets.filter(([, isUrgent]) => !isUrgent).map(([score]) => score);
  return urgent.filter((score) => !(score < threshold)).length + others.filter((score) => score < threshold).length;
}
// A context that writes down the text, the circles, and the lines that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const circles = [];
  const lines = [];
  const state = { globalAlpha: 1 };
  let path = [];
  let from = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') { path = []; from = null; }
      if (name === 'arc') path.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'moveTo') from = [args[0], args[1]];
      if (name === 'lineTo' && from) { path.push({ line: [from, [args[0], args[1]]] }); from = [args[0], args[1]]; }
      if (name === 'fill') for (const piece of path) if (piece.r) circles.push({ ...piece, filled: true, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke') for (const piece of path) {
        if (piece.r) circles.push({ ...piece, filled: false, color: state.strokeStyle, alpha: state.globalAlpha });
        else lines.push({ from: piece.line[0], to: piece.line[1], color: state.strokeStyle, alpha: state.globalAlpha });
      }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, circles, lines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const numberAt = (picture, name, index) => picture.written.find((entry) => near(entry.x, xOf(CANDIDATES[index])) && entry.y === TABLE[name]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [name, part] of [['all', TICKETS], ['first', FIRST], ['other', OTHER]]) {
    assert.deepEqual(CANDIDATES.map((value) => right(part, value)), RIGHT[name], name);
    for (const value of CANDIDATES) assert.equal(right(part, value), rightByKinds(part, value), `${name} at ${value}, counted another way`);
  }
  assert.deepEqual([right([[0.5, true]], 0.5), right([[0.5, false]], 0.5), right([[0.49, true]], 0.5)], [1, 0, 0], 'a score that reaches the threshold is flagged');
  assert.deepEqual([accuracy(TICKETS, 0.5), accuracy(FIRST, 0.7), accuracy(OTHER, 0.7)], [20 / 24, 11 / 12, 8 / 12]);
  assert.throws(() => accuracy([], 0.5), /no tickets to decide on/);
  assert.deepEqual([bestThreshold(TICKETS, CANDIDATES), bestThreshold(FIRST, CANDIDATES), bestThreshold(OTHER, CANDIDATES), bestThreshold(FIRST, [])], [0.5, 0.7, 0.5, null]);
  const tied = [[0.35, false], [0.75, true]];
  assert.deepEqual([bestThreshold(tied, [0.4, 0.5, 0.6]), bestThreshold(tied, [0.6, 0.5, 0.4])], [0.4, 0.6], 'of several that are equally good, the one that was tried first');
  assert.deepEqual([reportShipped(TICKETS, CANDIDATES), report(FIRST, OTHER, CANDIDATES), report(OTHER, FIRST, CANDIDATES)], [[0.5, 20 / 24], [0.7, 11 / 12, 8 / 12], [0.5, 11 / 12, 9 / 12]]);
  const cost = worth(5, 1);
  assert.deepEqual([cost([[0.3, true]], 0.5), cost([[0.8, false]], 0.5), cost([[0.8, true], [0.2, false]], 0.5), cost([[0.3, true], [0.8, false], [0.4, true]], 0.5)], [-5, -1, 0, -11]);
  assert.deepEqual([CANDIDATES.map((value) => -cost(FIRST, value)), bestThreshold(FIRST, CANDIDATES, cost)], [[8, 7, 7, 4, 7, 7, 5, 10, 15], 0.4]);
  assert.deepEqual([TICKETS.length, TICKETS[23]], [24, [0.44, false]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'tries', 'shipped', 'choose', 'report', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['24 labeled tickets by their score: 11 urgent, and 13 not', 'The first 12 are for choosing a threshold, and the other 12 for the report', '9 thresholds are tried',
    'the threshold with the most right decisions on all 24 is kept, 0.5, and its accuracy on those same tickets is reported: 83.3 percent',
    'chosen on the first 12 only: 0.7, with 11 of 12 right. That is 91.7 percent, on the tickets it was chosen on',
    'which the choice never saw: 8 of 12 right, 66.7 percent. That is the number to report',
    '91.7 percent there, and 66.7 percent on the others',
    'Then 0.4 is chosen, and on the other 12 it costs 2, where 0.7 costs 20']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['24 labeled tickets, 11 of them urgent; 9 thresholds to try', '0.5        20               9                      11', '0.7        19               11                     8',
    'as shipped, chosen on all 24 and reported on the same 24: threshold 0.5, 83.3%',
    'with the rule, chosen on the first 12:                    threshold 0.7, 91.7% on those 12',
    '               and reported on the other 12:              threshold 0.7, 66.7%']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a miss costs 5, and a false alarm costs 1', 'chosen on the first 12 tickets: threshold 0.4, which costs 4 there', 'on the other 12 tickets it costs 2, where the threshold 0.7 costs 20']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every ticket is a dot at its score on the line of its part, filled when it is urgent', () => {
  const end = drawn(timeline.duration);
  TICKETS.forEach(([score, urgent], place) => {
    const y = ROWS[place < SPLIT ? 'first' : 'other'];
    const dot = end.circles.find((circle) => circle.r === 6 && near(circle.x, xOf(score)) && circle.y === y);
    assert.ok(dot, `ticket ${place} at its score`);
    assert.deepEqual([dot.filled, dot.color], urgent ? [true, TEAL] : [false, DIM], `ticket ${place}: filled when urgent`);
  });
  assert.equal(end.circles.filter((circle) => circle.r === 6 && circle.y < 400).length, 24);
  assert.ok(near(xOf(0.5), (xOf(0) + xOf(1)) / 2) && xOf(0.9) < W - 20 && xOf(0) > X_LABEL + 100, 'the scores run from left to right on one scale');
});

test('the threshold that shipped runs through both parts, and the threshold of the rule from the first part into the other', () => {
  const end = drawn(timeline.duration);
  const vertical = (color) => end.lines.filter((line) => line.color === color && near(line.from[0], line.to[0]));
  assert.deepEqual(vertical(RED).map((line) => [line.from[0], line.from[1] < ROWS.first, line.to[1] > ROWS.other]), [[xOf(0.5), true, true]], 'red at 0.5, across both lines of scores');
  assert.deepEqual(vertical(GREEN).map((line) => line.from[0]), [xOf(0.7), xOf(0.7)], 'green at 0.7, in two pieces');
  const [upper, lower] = vertical(GREEN);
  assert.ok(upper.from[1] < ROWS.first && upper.to[1] > ROWS.first && upper.to[1] < ROWS.other && near(lower.from[1], upper.to[1]) && lower.to[1] > ROWS.other, 'the second piece carries the first on into the other part');
  // The rings: the tickets of the report part that 0.7 decides wrongly, and no others.
  const rings = end.circles.filter((circle) => circle.r === 11 && circle.y === ROWS.other).map((circle) => circle.x).sort((a, b) => a - b);
  const wrong = OTHER.filter(([score, urgent]) => (score >= 0.7) !== urgent).map(([score]) => xOf(score)).sort((a, b) => a - b);
  assert.deepEqual(rings, wrong);
  assert.deepEqual([rings.length, end.circles.filter((circle) => circle.r === 11 && circle.y === ROWS.first).length], [4, 0], 'four of the twelve, and none on the part that the threshold was chosen on');
  // In order: at the end of the choice the green line has not reached the other part, and no ticket has a ring.
  const chosen = drawn(endOf('choose'));
  assert.equal(chosen.lines.filter((line) => line.color === GREEN && near(line.from[0], line.to[0])).length, 1);
  assert.equal(chosen.circles.filter((circle) => circle.r === 11 && circle.y < 400).length, 0);
  assert.equal(drawn(endOf('tries')).lines.filter((line) => near(line.from[0], line.to[0])).length, 0, 'no threshold is marked while the nine are tried');
});

test('the right decisions of every threshold stand under it, with the three that matter in their colors', () => {
  const end = drawn(timeline.duration);
  for (const name of ['all', 'first', 'other']) {
    CANDIDATES.forEach((value, index) => {
      const entry = numberAt(end, name, index);
      assert.equal(entry.text, String(RIGHT[name][index]), `${name} at ${value}`);
      const marked = (name === 'all' && value === 0.5) ? RED : (((name === 'first' || name === 'other') && value === 0.7) ? GREEN : DIM);
      assert.equal(entry.color, marked, `${name} at ${value}: its color`);
    });
  }
  const half = drawn(beatOf('tries').start + 1.6);
  assert.ok(numberAt(half, 'all', 0) && !numberAt(half, 'all', 8), 'the thresholds are tried from the lowest to the highest');
  const before = drawn(endOf('tries'));
  assert.ok(CANDIDATES.every((value, index) => numberAt(before, 'all', index).color === DIM), 'no count is marked before a threshold is kept');
  assert.equal(numberAt(drawn(endOf('choose')), 'other', 6).color, DIM, 'the count of the report part is marked when the report is made');
});

test('every sampled moment is consistent: values in range, steps that only add, and each step after the one before', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.tickets.length, 24);
    const values = [now.shown, now.tried, now.shippedLine, now.shippedText, now.chooseLine, now.reportLine, now.rings, now.ruleText, now.practiceText];
    assert.ok(now.shown >= 0 && now.shown <= 24 && now.tried >= 0 && now.tried <= 9);
    for (const value of values.slice(2)) assert.ok(value >= 0 && value <= 1);
    if (now.tried > 0) assert.ok(near(now.shown, 24), `at ${t}`);
    if (now.shippedLine > 0) assert.ok(near(now.tried, 9), `every threshold is tried before one is kept, at ${t}`);
    if (now.chooseLine > 0) assert.equal(now.shippedText, 1, `what shipped is told in full first, at ${t}`);
    if (now.reportLine > 0) assert.equal(now.chooseLine, 1, `the threshold is chosen before it is reported on, at ${t}`);
    if (now.rings > 0) assert.equal(now.reportLine, 1);
    if (now.practiceText > 0) assert.equal(now.ruleText, 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.shown, end.tried, end.shippedLine, end.shippedText, end.chooseLine, end.reportLine, end.rings, end.ruleText, end.practiceText], [24, 9, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.shipped, end.rule, end.practice], [{ threshold: 0.5, right: 20, percent: 83.3, wrong: [5, 6, 9, 21] }, { threshold: 0.7, seen: 11, unseen: 8, seenPercent: 91.7, unseenPercent: 66.7, wrong: [6, 17, 18, 19, 21] },
    { miss: 5, alarm: 1, threshold: 0.4, cost: 2, costBefore: 20 }]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['24 tickets by their score, and the threshold that each way chooses', 'the first 12:', 'to choose on', 'the other 12:', 'to report on', 'score',
    'right of all 24', 'of the first 12', 'of the other 12',
    'as shipped, chosen and reported on all 24: threshold 0.5, 20 of 24 right, 83.3 percent',
    'with the rule, chosen on the first 12: threshold 0.7, 11 of 12 there; reported on the other 12: 8 of 12, 66.7 percent',
    'practice: with a miss at 5 times a false alarm, 0.4 is chosen, and costs 2 on the other 12, where 0.7 costs 20',
    'urgent', 'not urgent', 'decided wrongly by the threshold that was chosen on the other part']) assert.ok(texts.includes(text), text);
  assert.deepEqual(CANDIDATES.map((value) => texts.includes(String(value))), new Array(9).fill(true), 'every threshold is written on the line of scores');
});
