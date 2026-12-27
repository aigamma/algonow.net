// The lesson animation must replay the real softmax: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, softmax, asShipped, byTheRule, answer, softmaxByName, softened, two, one, whole, leadFor, leadOf, several, oneY, allY,
  X_NOTE, HEAD, X_ONE, ONE_BAR, ONE_WIDE, ONE_TOP, ONE_GAP, BAR_HIGH, X_ALL, ALL_LABEL, ALL_BAR, ALL_WIDE, ALL_TOP, ALL_GAP, X_SURE, X_SAID, AXIS_Y, NOTE_SAME, NOTE_LEAD, NOTE_PRACTICE, W, H } from '../scenarios/serve-the-student-at-temperature-one/visuals/servingTemperatureModel.js';

const at = (relative) => new URL(`../scenarios/serve-the-student-at-temperature-one/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('scores.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const NAMES = Object.keys(data.scores);
const N = NAMES.length;
// A softmax another way: each share is e to the power of its score less the logarithm of the sum.
function sharesAnother(scores, temperature = 1) {
  const scaled = scores.map((score) => score / temperature);
  const high = Math.max(...scaled);
  const logSum = high + Math.log(scaled.reduce((sum, value) => sum + Math.exp(value - high), 0));
  return scaled.map((value) => Math.exp(value - logSum));
}
// The picture draws shares that are rounded to six decimals, as the trace has them; so are these.
const six = (value) => Math.round(value * 1e6) / 1e6;
const SURE_PLAIN = NAMES.map((name) => six(Math.max(...sharesAnother(data.scores[name]))));
const SURE_SOFT = NAMES.map((name) => six(Math.max(...sharesAnother(data.scores[name], 4))));
const FIRST_PLAIN = sharesAnother(data.scores.t1).map(six), FIRST_SOFT = sharesAnother(data.scores.t1, 4).map(six);
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], lines = [];
  const state = { globalAlpha: 1 };
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'beginPath') points = [];
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'stroke' && points.length > 1) lines.push({ points, color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The bars of one picture: the left one begins at 124 and the right one at 462; the key lies under 430.
const bars = (picture, left, color) => picture.rects.filter((rect) => rect.x === left && rect.y < 430 && rect.color === color).map((rect) => [rect.y, fine(rect.w), rect.h]);
// The widths of the bars of one color in a picture, as they are, for a moment at which the bars are still growing.
const widths = (picture, left, color) => picture.rects.filter((rect) => rect.x === left && rect.y < 430 && rect.color === color).map((rect) => rect.w);
const alike = (one_, other_) => one_.length === other_.length && one_.every((value, place) => Math.abs(value - other_[place]) < 1e-9);
const texts = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y > 90 && entry.y < 270).map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const notes = (picture) => picture.written.filter((entry) => entry.y > 280 && entry.y < 340).map((entry) => [entry.text, entry.y, entry.color]);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.aloneShipped, trace.aloneRule, trace.same, trace.highest, trace.tickets[0].shipped, trace.tickets[0].rule, trace.tickets.map((ticket) => ticket.rule.alone), trace.tickets.map((ticket) => ticket.rule.label), trace.practice],
    [0, 3, 6, 0.658272, { shares: [0.658272, 0.162328, 0.1794], label: 'billing', sure: 0.658272, alone: false }, { shares: [0.99087, 0.003664, 0.005466], label: 'billing', sure: 0.99087, alone: true }, [true, true, true, false, false, false],
      ['billing', 'access', 'access', 'bug', 'billing', 'bug'], { scores: [2, 1], byName: [0.562177, 0.437823], plain: [0.731059, 0.268941], trained: [0.562177, 0.437823] }]);
  const next = seeded(1193);
  for (let round = 0; round < 300; round += 1) {
    const scores = Array.from({ length: 2 + Math.floor(next() * 5) }, () => Math.round((12 * next() - 6) * 100) / 100);
    const temperature = [0.5, 1, 2, 4, 7.5][Math.floor(next() * 5)];
    const mine = softmax(scores, temperature), want = sharesAnother(scores, temperature);
    assert.ok(mine.every((share, place) => Math.abs(share - want[place]) < 1e-12) && Math.abs(mine.reduce((sum, share) => sum + share, 0) - 1) < 1e-12, `round ${round}`);
    const labels = scores.map((score, place) => `label ${place}`);
    assert.equal(new Set([0.25, 1, 2, 4, 16].map((heat) => answer(softmax(scores, heat), 0.9, labels).label)).size, 1, 'no temperature changes the label');
    const tops = [0.5, 1, 2, 4, 8].map((heat) => Math.max(...softmax(scores, heat)));
    assert.ok(tops.every((top, place) => place === 0 || top <= tops[place - 1] + 1e-12), 'the higher the temperature, the smaller the largest share');
  }
  assert.deepEqual([softmax([0, 0]), softmax([5]), softmax([1000, 0]), softmax([-1000, 0]), softmax([3.6, -2, -1.6]).map(fine), asShipped([3.6, -2, -1.6], 4).map(fine), byTheRule([2, 1]).map(fine), softmax([2, 1], 1).map(fine), softmax([2, 1], 4).map(fine)],
    [[0.5, 0.5], [1], [1, 0], [0, 1], [0.991, 0.004, 0.005], [0.658, 0.162, 0.179], [0.731, 0.269], [0.731, 0.269], [0.562, 0.438]], 'large scores do not overflow, and a plain softmax has a temperature of one');
  assert.deepEqual([answer([0.05, 0.9, 0.05], 0.9, data.labels), answer([0.05, 0.89, 0.06], 0.9, data.labels), answer([0.5, 0.5, 0], 0.5, data.labels)],
    [{ label: 'access', sure: 0.9, alone: true }, { label: 'access', sure: 0.89, alone: false }, { label: 'billing', sure: 0.5, alone: true }], 'a share of exactly the threshold answers alone, and of two equal shares the first label is given');
  assert.throws(() => softmaxByName([2, 1], 4), TypeError, 'a temperature without its name is refused');
  assert.throws(() => softmaxByName([2, 1], { heat: 4 }), TypeError, 'and so is another name');
  assert.deepEqual([softmaxByName([2, 1], { temperature: 4 }).map(fine), softmaxByName([2, 1]).map(fine), softmaxByName([2, 1], {}).map(fine), softened([2, 1], 4).map(fine)], [[0.562, 0.438], [0.731, 0.269], [0.731, 0.269], [0.562, 0.438]]);
  assert.deepEqual([two(0.658272), one(11.5611), one(5.2), whole(4), whole(2.5), fine(leadFor(0.9, 3, 1)), fine(leadFor(0.9, 3, 4)), fine(leadFor(0.9, 2, 1)), fine(leadOf([3.6, -2, -1.6])), fine(leadOf([1, 1.2, -2.2])), several(1, 'ticket still goes', 'tickets still go'), several(3, 'ticket still goes', 'tickets still go')],
    ['0.66', '11.6', '5.2', '4', '2.5', 2.89, 11.561, 2.197, 5.2, 0.2, '1 ticket still goes', '3 tickets still go']);
  assert.ok(softmax([2.9, 0, 0])[0] >= 0.9 && softmax([2.8, 0, 0])[0] < 0.9 && softmax([11.6, 0, 0], 4)[0] >= 0.9 && softmax([11.5, 0, 0], 4)[0] < 0.9, 'the lead that a share of 0.90 takes, at a temperature of 1 and of 4');
  // Other students, on which the words fall another way: one trained at a temperature of 2.5 with a threshold that
  // some softened shares pass, one with two labels, and one of whose two tickets one still asks.
  const mild = other({ trainedAt: 2.5, least: 0.8 });
  const even = other({ trainedAt: 2.5, least: 0.6 });
  const pair = other({ labels: ['yes', 'no'], scores: { a: [2.5, -1.0], b: [0.2, 0.4] } });
  const single = other({ scores: { a: [5.0, 0.0, 0.0], b: [1.0, 0.8, 0.0] } });
  assert.deepEqual([mild.traced.aloneShipped, mild.traced.aloneRule, mild.words.includes('divided by a temperature of 2.5 first'), mild.words.includes('Only 1 of 6 reach the threshold of 0.80.'), mild.words.includes('Why fewer tickets pass as shipped: for a share of 0.80'), mild.words.includes('at 2.5.'), mild.words.includes('A call that passes 2.5 without the name is refused'), mild.words.includes('Now 4 of 6 tickets are at least 0.80 sure and are answered alone, and 2 tickets still go to the large model.'),
    results(drawn(999, mild.of))[0].text, texts(drawn(999, mild.of), 808).filter((entry) => entry[2] === RED)],
    [1, 4, true, true, true, true, true, true, 'as shipped: 1 of 6 tickets are answered alone; the highest confidence is 0.81, and the threshold is 0.80', [['alone', 103, RED]]], 'a softened share that passes a lower threshold is marked alone');
  assert.deepEqual([even.traced.aloneShipped, even.traced.aloneRule, even.words.includes('Only 4 of 6 reach the threshold of 0.60.'), even.words.includes('How far a label has to lead: for a share of 0.60')], [4, 4, true, true], 'with a threshold that as many pass either way, the step only says how far a label has to lead');
  assert.deepEqual([pair.traced.aloneRule, pair.words.includes('a label has to lead the other by 2.2 at a temperature of 1, and by 8.8 at 4.'), pair.words.includes('that is 0.97 for yes'), bars(drawn(999, pair.of), 124, GREEN).length, bars(drawn(999, pair.of), 462, GREEN).length], [1, true, true, 2, 2], 'two labels, and two tickets');
  assert.deepEqual([single.traced.aloneRule, single.words.includes('Now 1 of 2 tickets are at least 0.90 sure and are answered alone, and 1 ticket still goes to the large model.')], [1, true]);
  for (const some of [mild, even, pair, single]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.trainedAt, data.least, data.labels, data.scores.t1, data.scores.t6, data.practice], [4, 0.9, ['billing', 'access', 'bug'], [3.6, -2.0, -1.6], [-2.2, 1.0, 1.2], { scores: [2, 1] }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'soft', 'shipped', 'same', 'rule', 'lead', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['for ticket t1 that is 0.99 for billing', 'the scores are divided by a temperature of 4 first. That flattens the shares, to 0.66 for billing here',
    'The highest confidence of the 6 tickets is 0.66. No ticket reaches the threshold of 0.90, so the student asks the large model every time.', 'The label is the same for 6 of 6, because the largest score stays the largest at any temperature.',
    'Now 3 of 6 tickets are at least 0.90 sure and are answered alone, and 3 tickets still go to the large model.', 'a label has to lead the 2 others by 2.9 at a temperature of 1, and by 11.6 at 4. The largest lead among these tickets is 5.2.',
    'A call that passes 4.0 without the name is refused']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['6 tickets, a student trained at a temperature of 4, and a threshold of 0.90', '  t1      billing  0.66  asks   0.99  alone', '  t3      access   0.55  asks   0.92  alone', '  t4      bug      0.55  asks   0.86  asks', '  t6      bug      0.42  asks   0.54  asks',
    'as shipped: 0 of 6 tickets are answered alone; the highest confidence is 0.66', 'with the rule: 3 of 6 tickets are answered alone', 'the label is the same for 6 of 6: only how sure the student is has changed']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a temperature without its name is refused', 'by its name, at 4.0: [0.56, 0.44]', 'with no temperature: [0.73, 0.27]', 'the training code names it: [0.56, 0.44]']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('one ticket, label by label: a plain softmax, and the same scores at the temperature of training', () => {
  const moment = beatOf('start').start + 0.5 + 0.55;
  const half = drawn(moment);
  const grown = scene(moment).plain;
  assert.ok(grown > 0.3 && grown < 0.7 && alike(widths(half, 124, GREEN), FIRST_PLAIN.map((share) => share * 170 * grown)), 'on the way, every bar has the same part of its length');
  assert.deepEqual([bars(half, 124, RED).length, half.written.filter((entry) => entry.x === 302).length], [0, 0], 'and no number stands there yet');
  const start = drawn(endOf('start'));
  assert.deepEqual([bars(start, 124, GREEN), bars(start, 124, TRACK), bars(start, 124, RED), start.written.filter((entry) => entry.x === 28 && entry.y > 90 && entry.y < 220).map((entry) => [entry.text, entry.y, entry.color]),
    start.written.filter((entry) => entry.x === 116).map((entry) => [entry.text, entry.y, entry.align]), texts(start, 302), texts(start, 124), start.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x])],
    [FIRST_PLAIN.map((share, place) => [106 + place * 44 - 9, fine(share * 170), 8]), [0, 1, 2].map((place) => [106 + place * 44 - 9, 170, 18]), [], [['billing', 110, INK], ['access', 154, INK], ['bug', 198, INK]],
      [['3.6', 110, 'right'], ['-2.0', 154, 'right'], ['-1.6', 198, 'right']], [['0.99', 105, GREEN], ['0.00', 149, GREEN], ['0.01', 193, GREEN]], [['at a temperature of 1', 228, GREEN]], [['ticket t1: a score for each label', 28]]],
    'with a plain softmax billing has 0.99 of the sum');
  const soft = drawn(endOf('soft'));
  assert.deepEqual([bars(soft, 124, RED), texts(soft, 302).filter((entry) => entry[2] === RED), texts(soft, 124), bars(soft, 124, GREEN).length], [FIRST_SOFT.map((share, place) => [106 + place * 44 + 1, fine(share * 170), 8]), [['0.66', 116, RED], ['0.16', 160, RED], ['0.18', 204, RED]],
    [['at a temperature of 1', 228, GREEN], ['at 4: the scores are divided by 4 first', 244, RED]], 3], 'at a temperature of 4 the three shares move toward one another: 0.66, 0.16, and 0.18');
  assert.ok(Math.max(...FIRST_SOFT) < Math.max(...FIRST_PLAIN) && Math.min(...FIRST_SOFT) > Math.min(...FIRST_PLAIN) && FIRST_SOFT.indexOf(Math.max(...FIRST_SOFT)) === FIRST_PLAIN.indexOf(Math.max(...FIRST_PLAIN)), 'the largest share gets smaller and the smallest larger, and the largest stays the largest');
  assert.deepEqual([X_ONE, ONE_BAR, ONE_WIDE, ONE_TOP, ONE_GAP, BAR_HIGH, oneY(2), X_ONE + 7 * 6.3 * 1.1 < ONE_BAR - 8 - 4 * 6.3 * 1.1, ONE_BAR + ONE_WIDE + 8 + 4 * 6.3 * 1.1 < X_ALL], [28, 124, 170, 106, 44, 8, 194, true, true], 'a name and a score have room beside each other');
});

test('six tickets as shipped: no bar reaches the threshold', () => {
  assert.equal(bars(drawn(endOf('soft')), 462, TRACK).length, 0, 'the right picture waits for its step');
  const moment = beatOf('shipped').start + 0.7 + 0.75;
  const half = drawn(moment);
  const grown = scene(moment).shippedBars;
  assert.ok(grown > 0.3 && grown < 0.7 && alike(widths(half, 462, RED), SURE_SOFT.map((sure) => sure * 300 * grown)), 'on the way, every bar has the same part of its length');
  assert.deepEqual([texts(half, 770).length, texts(half, 808).length], [0, 0]);
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([bars(shipped, 462, RED), bars(shipped, 462, TRACK), bars(shipped, 462, GREEN), texts(shipped, 770), texts(shipped, 808), texts(shipped, 370).map((entry) => entry.slice(0, 2)), texts(shipped, 398)],
    [SURE_SOFT.map((sure, place) => [104 + place * 25 - 8, fine(sure * 300), 7]), NAMES.map((name, place) => [104 + place * 25 - 8, 300, 16]), [], ['0.66', '0.55', '0.55', '0.55', '0.46', '0.42'].map((text, place) => [text, 104 + place * 25 - 1, RED]),
      NAMES.map((name, place) => ['asks', 104 + place * 25 - 1, DIM]), NAMES.map((name, place) => [name, 104 + place * 25 + 4]), ['billing', 'access', 'access', 'bug', 'billing', 'bug'].map((label, place) => [label, 104 + place * 25 + 4, INK])],
    'six red bars, the longest 0.66 of the way, and every ticket asks');
  assert.deepEqual([shipped.lines.filter((line) => line.points[0][1] < 430).map((line) => [line.points, line.color, line.width]), shipped.written.filter((entry) => entry.align === 'center' && entry.y < 270).map((entry) => [entry.text, entry.x, entry.y, entry.color]), shipped.written.filter((entry) => entry.y === HEAD && entry.x === 370).map((entry) => entry.text)],
    [[[[[732, 90], [732, 243]], INK, 1.5]], [['threshold 0.90', 732, 86, INK], ['0', 462, 260, DIM], ['1', 762, 260, DIM]], ['6 tickets: how sure the student is of its label']], 'a line at nine tenths of the way');
  assert.ok(SURE_SOFT.every((sure) => 462 + sure * 300 < 732) && Math.max(...SURE_SOFT) < 0.9, 'no red bar reaches the line');
  assert.deepEqual([results(drawn(beatOf('shipped').start + 3.1)).length, results(shipped).map((entry) => [entry.text, entry.color])], [0, [['as shipped: 0 of 6 tickets are answered alone; the highest confidence is 0.66, and the threshold is 0.90', RED]]]);
  assert.deepEqual([notes(drawn(endOf('shipped'))).length, notes(drawn(endOf('same')))], [0, [['the label is the same for 6 of 6: the largest score stays the largest at any temperature', 290, INK]]]);
  assert.deepEqual([X_ALL, ALL_LABEL, ALL_BAR, ALL_WIDE, ALL_TOP, ALL_GAP, X_SURE, X_SAID, AXIS_Y, allY(5), ALL_BAR + ALL_WIDE < X_SURE, X_SURE + 4 * 6.3 * 1.1 < X_SAID, X_SAID + 5 * 6.3 * 1.1 < W, ALL_LABEL + 7 * 6.3 * 1.1 < ALL_BAR], [370, 398, 462, 300, 104, 25, 770, 808, 260, 229, true, true, true, true],
    'the numbers stand to the right of the bars, and the words to the right of the numbers');
});

test('with the rule three bars pass the threshold, and the labels are the same', () => {
  const moment = beatOf('rule').start + 0.5 + 0.75;
  const half = drawn(moment);
  const grown = scene(moment).ruleBars;
  assert.ok(grown > 0.3 && grown < 0.7 && alike(widths(half, 462, GREEN), SURE_PLAIN.map((sure) => sure * 300 * grown)), 'on the way, every bar has the same part of its length');
  assert.equal(texts(half, 770).filter((entry) => entry[2] === GREEN).length, 0);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([bars(rule, 462, GREEN), bars(rule, 462, RED).length, texts(rule, 770).filter((entry) => entry[2] === GREEN), texts(rule, 808).filter((entry) => entry[1] % 25 === (104 + 9) % 25)],
    [SURE_PLAIN.map((sure, place) => [104 + place * 25 + 1, fine(sure * 300), 7]), 6, ['0.99', '0.95', '0.92', '0.86', '0.60', '0.54'].map((text, place) => [text, 104 + place * 25 + 9, GREEN]),
      [['alone', 113, GREEN], ['alone', 138, GREEN], ['alone', 163, GREEN], ['asks', 188, DIM], ['asks', 213, DIM], ['asks', 238, DIM]]], 'three green bars pass the line, and their tickets are answered alone');
  assert.deepEqual(SURE_PLAIN.map((sure) => 462 + sure * 300 >= 732), [true, true, true, false, false, false]);
  assert.deepEqual([results(drawn(beatOf('rule').start + 3.1)).length, results(rule).map((entry) => [entry.text, entry.color]).slice(1)], [1, [['with the rule: 3 of 6 tickets are answered alone, and the label is the same for 6 of 6', GREEN]]]);
  assert.deepEqual(expected.tickets.map((ticket) => ticket.shipped.label), expected.tickets.map((ticket) => ticket.rule.label), 'the label of every ticket is the same both ways');
  assert.deepEqual([notes(drawn(endOf('rule'))).length, notes(drawn(endOf('lead'))).length, notes(drawn(endOf('lead')))[1]], [1, 2, ['for a share of 0.90 a label has to lead by 2.9 at a temperature of 1, and by 11.6 at 4; the largest lead here is 5.2', 308, INK]], 'the note about the lead comes with its step, and the practice variation waits for its own');
  assert.deepEqual([NOTE_SAME, NOTE_LEAD, NOTE_PRACTICE, X_NOTE + 116 * 6.3 * 1.1 < W], [290, 308, 330, true]);
});

test('the steps come in order: one ticket, the temperature, six tickets as shipped, and six with the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.soft > 0) assert.equal(now.plain, 1, where);
    if (now.tickets > 0) assert.equal(now.soft, 1, where);
    if (now.shippedBars > 0) assert.equal(now.tickets, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedBars, 1, where);
    if (now.sameNote > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleBars > 0) assert.equal(now.sameNote, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleBars, 1, where);
    if (now.leadNote > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceNote > 0) assert.equal(now.leadNote, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceNote, 1, where);
  }
  // At every moment the picture agrees with itself: a bar for each label and each ticket once its step has begun,
  // a number only beside a bar that is full, and each note only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([bars(picture, 124, GREEN).length, bars(picture, 124, RED).length], [now.plain > 0 ? 3 : 0, now.soft > 0 ? 3 : 0], where);
    assert.deepEqual([bars(picture, 462, TRACK).length, bars(picture, 462, RED).length, bars(picture, 462, GREEN).length], [now.tickets > 0 ? 6 : 0, now.shippedBars > 0 ? 6 : 0, now.ruleBars > 0 ? 6 : 0], where);
    assert.equal(texts(picture, 302).length, (now.plain >= 1 ? 3 : 0) + (now.soft >= 1 ? 3 : 0), where);
    assert.equal(texts(picture, 770).length, (now.shippedBars >= 1 ? 6 : 0) + (now.ruleBars >= 1 ? 6 : 0), where);
    assert.equal(texts(picture, 808).length, (now.shippedBars >= 1 ? 6 : 0) + (now.ruleBars >= 1 ? 6 : 0), where);
    assert.equal(notes(picture).length, (now.sameNote > 0 ? 1 : 0) + (now.leadNote > 0 ? 1 : 0) + (now.practiceNote > 0 ? 1 : 0), where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('same'))).map((entry) => entry.color), results(drawn(endOf('lead'))).map((entry) => entry.color)], [[RED], [RED, GREEN]], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds both pictures, the notes, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.plain, end.soft, end.tickets, end.shippedBars, end.shippedLine, end.sameNote, end.ruleBars, end.ruleLine, end.leadNote, end.practiceNote, end.practiceLine], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.plain, now.soft, now.tickets, now.shippedBars, now.shippedLine, now.sameNote, now.ruleBars, now.ruleLine, now.leadNote, now.practiceNote, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const all = written.map((entry) => entry.text);
  for (const text of ['a distilled student: the temperature is for training, not for serving', 'a bar is a share of the softmax; the largest share of a ticket is how sure the student is of its label',
    'as shipped: 0 of 6 tickets are answered alone; the highest confidence is 0.66, and the threshold is 0.90', 'with the rule: 3 of 6 tickets are answered alone, and the label is the same for 6 of 6',
    'practice: by its name, at 4.0, the shares are 0.56 and 0.44; with no temperature, 0.73 and 0.27', 'served at a temperature of 1', 'served at 4, as shipped', 'the threshold', 'practice: by its name only']) assert.ok(all.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual(notes(last)[2], ['softmax(scores, 4.0) is refused: the temperature has to be handed over by its name', 330, AMBER], 'the practice variation');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.lines.filter((line) => line.points[0][1] > 430).map((line) => [line.points, line.color, line.width]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[28, 443, 18, 8, GREEN], [264, 443, 18, 8, RED], [600, 443, 18, 8, AMBER]], [[[[470, 441], [470, 453]], INK, 1.5]], [['served at a temperature of 1', 54, DIM], ['served at 4, as shipped', 290, DIM], ['the threshold', 480, DIM], ['practice: by its name only', 626, DIM]]], 'the key');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
