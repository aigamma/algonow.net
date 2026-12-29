// The lesson animation must replay the real grades: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, contains, numberOf, wordsOf, lastNumber, byLastNumber, byLastNumberClose, rowY, widthOf, spanOf,
  X_GOLD, X_REPLY, X_GRADE, ROW_TOP, ROW, CHAR, W, H, DROP, CLOSE_IN } from '../scenarios/grade-the-last-number-of-a-reply/visuals/lastNumberModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/grade-the-last-number-of-a-reply/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('cases.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The same moment without its motion: every part that the scene shows, in its place. A check of where the parts of a
// step stand, made in the middle of the step, reads this picture; the motion has its own checks, at the end.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const CASES = data.cases;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const WORDS = ['12', '1,200', '12,000,000', '$12.', '30%', '(12)', '0.50', '-3', '.5', '1e5', '12th', '7-day', '10:30', '1/2', 'nan', 'inf', 'Infinity', '', '...', '12,', 'seats', '3.14.', '2026-03-02', '+7', '1,2,3', 'x5', '5x', '$', '0', '007', '1_000'];
const VALUES = [12, 1200, 12000000, 12, 30, 12, 0.5, -3, 0.5, 100000, null, null, null, null, null, null, null, null, null, 12, null, 3.14, null, 7, 123, null, null, null, 0, 7, 1000];
const SHIPPED = [true, true, true, false, false, true, false, true];
const RULED = [true, false, false, true, true, false, false, false];
const PERSON = [true, false, false, true, true, false, false, true];
const LAST = [12, 21, 15, 1200, 0.5, 80, null, 10];
// A word as a number another way: the signs before and after it cut off one by one, and the rest handed to Number
// when it holds nothing but the signs of a decimal number.
function numberAnotherWay(word) {
  let cut = word;
  while (cut && '($'.includes(cut[0])) cut = cut.slice(1);
  while (cut && '.,;:!?)%'.includes(cut[cut.length - 1])) cut = cut.slice(0, -1);
  cut = cut.split(',').join('');
  if (cut === '' || ![...cut].every((sign) => '0123456789.+-eE_'.includes(sign)) || !'0123456789'.includes(cut[cut.length - 1])) return null;
  const value = Number(cut.split('_').join(''));
  return Number.isFinite(value) ? value : null;
}
const lastNumberAnotherWay = (reply) => { const numbers = reply.split(/\s+/).filter(Boolean).map(numberAnotherWay).filter((value) => value !== null); return numbers.length ? numbers[numbers.length - 1] : null; };
// Seeded replies: a few words each, drawn from words that are numbers and words that only look like them.
function repliesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const pool = WORDS.filter((word) => word !== '' && word !== '1_000').concat(['so', 'it', 'is', 'about', 'euros.', 'percent,', '21.', '(80)', '$1,250.50']);
  return Array.from({ length: count }, () => Array.from({ length: next(7) }, () => pool[next(pool.length)]).join(next(5) === 0 ? '  ' : ' '));
}
// A context that writes down the text, the rectangles, and the frames that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The parts of the picture, by the row that they stand in.
const rowOf = (y) => Math.round((y - ROW_TOP) / ROW);
const inRows = (y) => y > ROW_TOP - 16 && y < rowY(7) + 8;
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && inRows(entry.y) && near(entry.y, rowY(rowOf(entry.y)))).sort((one, other) => one.y - other.y).map((entry) => [rowOf(entry.y), entry.text, entry.color]);
// A red line under a reply: the row, and the part of the reply that it lies under.
const linesOf = (picture) => picture.rects.filter((rect) => rect.h === 2 && rect.color === RED && inRows(rect.y)).sort((one, other) => one.y - other.y).map((rect) => {
  const row = rowOf(rect.y - 3);
  const from = Math.round((rect.x - X_REPLY) / CHAR);
  return [row, CASES[row][1].slice(from, from + Math.round(rect.w / CHAR))];
});
// A green frame in a reply: the row, the part of the reply inside it, and what comes after it.
const framesOf = (picture) => picture.frames.filter((frame) => inRows(frame.y + 11.5)).sort((one, other) => one.y - other.y).map((frame) => {
  const row = rowOf(frame.y + 11.5);
  const from = Math.round((frame.x + 2.5 - X_REPLY) / CHAR);
  const to = from + Math.round((frame.w - 5) / CHAR);
  return [row, CASES[row][1].slice(from, to), CASES[row][1].slice(to), frame.color];
});

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(WORDS.map(numberOf), VALUES);
  assert.deepEqual([CASES.map(([gold, reply]) => contains(gold, reply)), CASES.map(([gold, reply]) => byLastNumber(gold, reply)), CASES.map(([, reply]) => lastNumber(reply)), CASES.map(([, , right]) => right)], [SHIPPED, RULED, LAST, PERSON]);
  assert.deepEqual([contains('5', '15'), contains('1200', '1,200'), contains('0.50', '0.5'), lastNumber(''), lastNumber('   '), lastNumber('0 is the answer'), lastNumber('It costs $1,250.50 (about 1,300).'), byLastNumber('12', 'It is 12.0.'), byLastNumber('0.5', 'Half: .5'), byLastNumber('7', 'no number'), byLastNumber('1200', '1 200'), byLastNumber('0.3', 'The sum is 0.1 and 0.2, so 0.3.')],
    [true, false, false, null, null, 0, 1300, true, true, false, false, true]);
  assert.deepEqual([['100', '99.5'], ['100', '100.9'], ['100', '98'], ['100', '102'], ['0', '0'], ['0', '0.001'], ['-50', '-50.2'], ['-50', '50'], ['7', 'no number'], ['1000000', '1,005,000'], ['3.14159', 'The ratio is 3.14.'], ['1199.88', 'About 1,200 euros a year.'], ['100', 'With the fee it comes to 105.']].map(([gold, reply]) => byLastNumberClose(gold, reply, 0.01)),
    [true, true, false, false, true, false, true, false, false, true, true, true, false], 'the practice answer: within one in a hundred of the gold answer, as a share of the larger of the two');
  for (const reply of [...CASES.map(([, text]) => text), ...data.practice.map(([, text]) => text), ...repliesOf(13, 600)]) {
    for (const { text } of wordsOf(reply)) assert.equal(numberOf(text), numberAnotherWay(text), text);
    assert.equal(lastNumber(reply), lastNumberAnotherWay(reply), reply);
    assert.deepEqual(wordsOf(reply).map((word) => word.text), reply.split(/\s+/).filter(Boolean));
    for (const gold of ['12', '0.5', '1200', '0']) assert.equal(byLastNumber(gold, reply), lastNumberAnotherWay(reply) !== null && Math.abs(lastNumberAnotherWay(reply) - Number(gold)) < 1e-9);
  }
  assert.deepEqual([spanOf('It is 12, due.', 2), spanOf('($1,250.50).', 0), 'It is 12, due.'.slice(...spanOf('It is 12, due.', 2)), '($1,250.50).'.slice(...spanOf('($1,250.50).', 0))], [[6, 8], [2, 10], '12', '1,250.50'], 'the number of a word, without the signs before and after it');
  assert.deepEqual([CASES.length, CASES[1], data.practice.length, data.tolerance], [8, ['12', 'First I got 12, but the tax makes it 21.', false], 7, 0.01], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['cases', 'found', 'wrongs', 'last', 'misses', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 replies of an assistant to questions whose answer is a number', 'The red line shows where it is found: in 5 of the 8 replies', 'Of those 8 grades, 5 are not the ones of the person',
    'the answer of a reply is its last number, read as a number: the green frame', '1 grade of the rule is not the one of the person: the reply for the gold answer 30 goes on after its answer, and the rule takes its last number, 10',
    '3 of 8 grades are those of the person as shipped, and 7 of 8 by the last number', 'With a reply within one in a hundred of the gold answer counted as right, 7 of 7 grades are those of the person, and not 3']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 replies, each with the answer that it should end on', '12    right       wrong        wrong     First I got 12, but the tax makes it 21.', '1200  wrong       right        right     That is 1,200 euros a year.',
    '30    right       wrong        right     It is 30 percent, so 3 in 10.', 'as shipped: 3 of 8 grades are the ones that a person gave', 'by the rule: 7 of 8 grades are the ones that a person gave']) assert.ok(output.includes(printed), printed);
  for (const printed of ['7 replies; within 1% of the gold answer counts as right', '66.6667  right        right     Two thirds, so 66.7 percent.', '7 of 7 grades are the ones that a person gave']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every reply has a line with its gold answer in front and the grade of the person behind', () => {
  const start = drawn(endOf('cases'));
  assert.deepEqual(columnOf(start, X_GOLD), CASES.map(([gold], index) => [index, gold, INK]));
  assert.deepEqual(columnOf(start, X_REPLY), CASES.map(([, reply], index) => [index, reply, DIM]));
  assert.deepEqual(columnOf(start, X_GRADE[2]), PERSON.map((right, index) => [index, right ? 'right' : 'wrong', INK]));
  assert.deepEqual([columnOf(start, X_GRADE[0]).length, columnOf(start, X_GRADE[1]).length, linesOf(start).length, framesOf(start).length], [0, 0, 0, 0], 'no grader has graded yet');
  assert.deepEqual([['gold', X_GOLD, DIM], ['reply', X_REPLY, DIM], ['as shipped', X_GRADE[0], RED], ['by the rule', X_GRADE[1], GREEN], ['a person', X_GRADE[2], INK]].map(([text, x]) => start.written.filter((entry) => entry.text === text && entry.x === x && entry.y === 80).map((entry) => entry.color)),
    [[DIM], [DIM], [RED], [GREEN], [INK]]);
  const longest = Math.max(...CASES.map(([, reply]) => reply.length));
  assert.ok(rowY(0) === ROW_TOP && rowY(1) - rowY(0) === ROW && rowY(7) < 330 && X_GOLD + 5 * 6.93 < X_REPLY && X_REPLY + longest * 6.93 < X_GRADE[0] && X_GRADE[0] + 5 * 6.93 < X_GRADE[1] && X_GRADE[1] + 5 * 6.93 < X_GRADE[2] && X_GRADE[2] + 5 * 6.93 < W - 20
    && near(widthOf({ measureText: () => undefined }, 'abcd'), 4 * CHAR) && widthOf({ measureText: () => ({ width: 31 }) }, 'abcd') === 31, 'the columns stand side by side, and a width is measured by the canvas where it can');
});

test('a red line lies under the gold answer where it is found as a text, and those are the replies that shipped marks right', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(linesOf(end), [[0, '12'], [1, '12'], [2, '5'], [5, '40'], [7, '30']], 'under the 12 at the end, the 12 on the way, the 5 inside 15, the 40 at the start, and the 30');
  linesOf(end).forEach(([row, text]) => assert.equal(text, CASES[row][0], 'the text under the line is the gold answer'));
  assert.deepEqual(columnOf(end, X_GRADE[0]).map(([row, text]) => [row, text]), SHIPPED.map((right, index) => [index, right ? 'right' : 'wrong']));
  assert.deepEqual(columnOf(end, X_GRADE[0]).filter(([, text]) => text === 'right').map(([row]) => row), linesOf(end).map(([row]) => row), 'a reply is marked right exactly where there is a line');
  assert.deepEqual(columnOf(end, X_GRADE[0]).map(([row, , color]) => color), SHIPPED.map((right, index) => (right === PERSON[index] ? DIM : RED)), 'a grade is red where it is not the grade of the person');
  assert.deepEqual([columnOf(end, X_GRADE[0]).filter(([, , color]) => color === DIM).length, trace.shipped], [3, 3], 'the grades that are not red are the ones that the summary counts');
});

test('a green frame marks the last number of each reply, and the rule marks a reply right where that number is the gold answer', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(framesOf(end).map(([row, text, , color]) => [row, text, color]), [[0, '12', GREEN], [1, '21', GREEN], [2, '15', GREEN], [3, '1,200', GREEN], [4, '0.5', GREEN], [5, '80', GREEN], [7, '10', GREEN]], 'the reply without a number has no frame');
  framesOf(end).forEach(([row, text, after]) => {
    assert.equal(numberAnotherWay(text), LAST[row], 'the text in the frame is the last number');
    assert.equal(lastNumberAnotherWay(after), null, 'and no number comes after it');
  });
  assert.deepEqual(columnOf(end, X_GRADE[1]).map(([row, text]) => [row, text]), RULED.map((right, index) => [index, right ? 'right' : 'wrong']));
  const framed = new Map(framesOf(end).map(([row, text]) => [row, numberAnotherWay(text)]));
  assert.deepEqual(columnOf(end, X_GRADE[1]).map(([row, text]) => text === 'right'), CASES.map(([gold], index) => framed.has(index) && Math.abs(framed.get(index) - Number(gold)) < 1e-9), 'right exactly where the number in the frame is the gold answer');
  assert.deepEqual(columnOf(end, X_GRADE[1]).map(([row, , color]) => color), RULED.map((right, index) => (right === PERSON[index] ? DIM : RED)));
  assert.deepEqual([columnOf(end, X_GRADE[1]).filter(([, , color]) => color === DIM).length, trace.ruled], [7, 7]);
});

test('the steps come in order: the replies, what shipped finds, its wrong grades, the last numbers, and the wrong grade of the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.found > 0) assert.ok(near(now.rows, 8), where);
    if (now.wrongs > 0) assert.ok(near(now.found, 8), where);
    if (now.last > 0) assert.equal(now.wrongs, 1, where);
    if (now.misses > 0) assert.ok(near(now.last, 8), where);
    if (now.shippedLine > 0) assert.equal(now.misses, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const coming = drawn(beatOf('cases').start + 0.4 + 1.3, still);
  assert.deepEqual(columnOf(coming, X_REPLY).map(([row]) => row), [0, 1, 2, 3], 'the replies come in one by one');
  const found = drawn(endOf('found'));
  assert.deepEqual([linesOf(found).length, columnOf(found, X_GRADE[0]).map(([, , color]) => color), framesOf(found).length], [5, [DIM, DIM, DIM, DIM, DIM, DIM, DIM, DIM], 0], 'the grades of what shipped, and none of them marked yet');
  const wrongs = drawn(endOf('wrongs'));
  assert.deepEqual([columnOf(wrongs, X_GRADE[0]).filter(([, , color]) => color === RED).map(([row]) => row), columnOf(wrongs, X_GRADE[1]).length], [[1, 2, 3, 4, 5], 0]);
  const last = drawn(endOf('last'));
  assert.deepEqual([framesOf(last).length, columnOf(last, X_GRADE[1]).filter(([, , color]) => color === RED).length, last.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [7, 0, 0]);
  const misses = drawn(endOf('misses'));
  assert.deepEqual([columnOf(misses, X_GRADE[1]).filter(([, , color]) => color === RED).map(([row]) => row), misses.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [[7], 0]);
});

test('the final scene holds the eight replies and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.found, end.wrongs, end.last, end.misses, end.shippedLine, end.ruleLine, end.practiceLine], [8, 8, 1, 8, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.found, now.wrongs, now.last, now.misses, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['eight replies, graded two ways: is the gold answer in the text, or is it the last number', 'a person read every reply and marked it right or wrong; a grader is good when it gives the same marks',
    'as shipped, the gold answer anywhere in the text: 3 of 8 grades are those of a person', 'by the last number: 7 of 8 grades are those of a person', 'practice: within one in a hundred of the gold answer counts as right: 7 of 7 grades, and not 3',
    'where the gold answer is found as a text', 'the last number of the reply', 'red: not the grade of the person']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_GOLD], [GREEN, X_GOLD], [AMBER, X_GOLD]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 447).map((rect) => [rect.color, rect.h]), key.frames.filter((frame) => frame.y > 430).map((frame) => frame.color), key.written.filter((entry) => entry.y === 451).map((entry) => entry.color)], [[[RED, 2]], [GREEN], [DIM, DIM, RED]], 'the key has the red line, the green frame, and the color of a grade that differs');
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects, drawn(timeline.duration).frames]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects, drawn(timeline.duration + 60).frames]), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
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
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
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
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of a part of the reply of a row, from the sign `from` to the sign `to`; of the gold answer where it is
// found in a reply, 3 px out; of the green frame of a number, 3 px out of the frame; and of a column of eight texts.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 9 - pad, text.length * 6.3 + 2 * pad, 11 + 2 * pad];
const replyBox = (row, from, to, pad) => partBox(X_REPLY, rowY(row), CASES[row][1].slice(0, from), CASES[row][1].slice(from, to), pad);
const foundBox = (row) => replyBox(row, CASES[row][1].indexOf(CASES[row][0]), CASES[row][1].indexOf(CASES[row][0]) + CASES[row][0].length, 3);
const frameBox = (row) => replyBox(row, ...spanOf(CASES[row][1], wordsOf(CASES[row][1]).length - 1 - [...wordsOf(CASES[row][1])].reverse().findIndex((one) => numberOf(one.text) !== null)), 5.5);
const columnBox = (x, texts) => [x - 4, rowY(0) - 13, Math.max(...texts.map((text) => text.length)) * 6.3 + 8, rowY(7) - rowY(0) + 19];
const GRADE = (right) => (right ? 'right' : 'wrong');

test('in motion each reply drops into its row as it fades in, with its gold answer and the grade of the person, one after another; then white rings close on the column of gold answers and on the column of the grades of the person', () => {
  const moments = momentsOf(beatOf('cases'));
  const came = CASES.map(([gold, reply, right], row) => {
    const own = settlesOn(track(moments, textOf(reply, X_REPLY, rowY(row))), rowY(row), `reply ${row}`, false, 0.45);
    assert.ok(within(settlesOn(track(moments, textOf(gold, X_GOLD, rowY(row))), rowY(row), `gold ${row}`, false, 0.45), own) && within(settlesOn(track(moments, textOf(GRADE(right), X_GRADE[2], rowY(row))), rowY(row), `grade ${row}`, false, 0.45), own), 'the gold answer and the grade with the reply');
    return own;
  });
  assert.ok(came.every((own, row) => within(own, when('cases', 0.4 + 0.375 * row), 0.03)), 'a reply every 0.375 seconds');
  const golds = closesOn(moments, INK, columnBox(X_GOLD, CASES.map(([gold]) => gold)), 'the gold answers');
  const person = closesOn(moments, INK, columnBox(X_GRADE[2], PERSON.map(GRADE)), 'the grades of the person');
  assert.ok(within(golds, person) && golds > came[7] + 0.35, 'both together, once every reply stands');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion each red line grows from its left under the gold answer as it fades in, the grade of what shipped drops in beside its reply, and a red ring closes on each gold answer found once its line has grown', () => {
  const moments = momentsOf(beatOf('found'));
  const came = SHIPPED.map((right, row) => settlesOn(track(moments, textOf(GRADE(right), X_GRADE[0], rowY(row))), rowY(row), `the grade of row ${row}`));
  assert.ok(came.every((own, row) => within(own, when('found', 0.4 + 0.325 * row), 0.03)), 'a grade every 0.325 seconds');
  for (const row of [0, 1, 2, 5, 7]) {
    const x = X_REPLY + CASES[row][1].indexOf(CASES[row][0]) * CHAR, full = CASES[row][0].length * CHAR;
    const items = track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === 2 && rect.color === RED && within(rect.y, rowY(row) + 3)));
    const widths = items.map(([, rect]) => rect.w);
    oneWay(widths, `the line of row ${row}, growing`);
    assert.ok(howMany(widths) >= 5 && widths[0] < full / 4 && within(widths.at(-1), full) && items.every(([, rect]) => within(rect.x, x)) && within(items[0][0], came[row]), `the line of row ${row} grows from its left with its grade`);
    smooth(widths, `the line of row ${row}`);
    const ring = closesOn(moments, RED, foundBox(row), `the gold answer found in row ${row}`);
    assert.ok(ring - came[row] > 0.33 && ring - came[row] < 0.42, `row ${row} is ringed once its line has grown`);
  }
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion red rings close on the five grades of what shipped as they turn red; then on the gold answer found as a step on the way, in two replies, then as a part of another number, and white rings on the right numbers written another way, which it does not find', () => {
  const moments = momentsOf(beatOf('wrongs'));
  const turned = moments.find(([, picture]) => picture.texts.some((item) => item.x === X_GRADE[0] && item.color === RED && within(item.y, rowY(1))))[0];
  assert.ok(within(turned, when('wrongs', 0.5), 0.03), 'the wrong grades turn red at half a second');
  const grades = [1, 2, 3, 4, 5].map((row) => closesOn(moments, RED, partBox(X_GRADE[0], rowY(row), '', GRADE(SHIPPED[row]), 2), `the grade of row ${row}`));
  const steps = [1, 5].map((row) => closesOn(moments, RED, foundBox(row), `the ${CASES[row][0]} found on the way in row ${row}`));
  const inside = closesOn(moments, RED, foundBox(2), 'the 5 found inside 15');
  const written = [[3, '1,200'], [4, '0.5']].map(([row, text]) => closesOn(moments, INK, replyBox(row, CASES[row][1].indexOf(text), CASES[row][1].indexOf(text) + text.length, 2), `${text} in row ${row}`));
  assert.ok([grades, steps, written].every((group) => group.every((t) => within(t, group[0]))) && grades[0] > turned && steps[0] > grades[0] + 0.4 && inside > steps[0] + 0.4 && written[0] > inside + 0.4,
    'the grades, then the steps on the way, then the part of another number, then the numbers written another way');
  assert.equal(ringsOf(moments).length, 5 + 2 + 1 + 2, 'ten rings in this step');
});

test('in motion each green frame closes in on the last number of its reply as it fades in, and the grade of the rule drops in beside it; then green rings close on 1,200 and 0.5, which are the gold answers written another way, and on their gold answers', () => {
  const moments = momentsOf(beatOf('last'));
  const came = RULED.map((right, row) => settlesOn(track(moments, textOf(GRADE(right), X_GRADE[1], rowY(row))), rowY(row), `the grade of row ${row}`));
  assert.ok(came.every((own, row) => within(own, when('last', 0.4 + 0.325 * row), 0.03)), 'a grade every 0.325 seconds');
  for (const row of [0, 1, 2, 3, 4, 5, 7]) {
    const box = frameBox(row), middle = [box[0] + box[2] / 2, box[1] + box[3] / 2];
    const items = track(moments, (picture) => picture.strokes.find((item) => item.color === GREEN && item.alpha > 0 && within(item.x + item.w / 2, middle[0], 1e-6) && within(item.y + item.h / 2, middle[1], 1e-6)));
    const widths = items.map(([, item]) => item.w);
    oneWay(widths.map((w) => -w), `the frame of row ${row}, closing in`);
    assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] - 6 + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2] - 6) && within(items[0][0], came[row]), `the frame of row ${row} closes in on its number with its grade`);
    smooth(widths.map((w) => -w), `the frame of row ${row}`);
  }
  assert.ok(moments.every(([, picture]) => picture.strokes.filter((item) => item.color === GREEN && item.y < 400).length <= 7), 'no frame in the reply with no number');
  const rings = [3, 4].flatMap((row) => [closesOn(moments, GREEN, partBox(X_GOLD, rowY(row), '', CASES[row][0], 2), `the gold answer of row ${row}`), closesOn(moments, GREEN, frameBox(row), `the frame of row ${row}`)]);
  assert.ok(rings.every((t) => within(t, rings[0])) && rings[0] > came[7] + 0.35, 'all four together, once every frame stands');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion a red ring closes on the grade of the rule that turns red; then white rings on the gold answer 30 and on the 30 of the reply, and a red ring on its last number, 10, which the rule takes', () => {
  const moments = momentsOf(beatOf('misses'));
  const grade = closesOn(moments, RED, partBox(X_GRADE[1], rowY(7), '', 'wrong', 2), 'the grade of the rule in row 7');
  const answer = [closesOn(moments, INK, partBox(X_GOLD, rowY(7), '', '30', 2), 'the gold answer 30'), closesOn(moments, INK, foundBox(7), 'the 30 of the reply')];
  const taken = closesOn(moments, RED, frameBox(7), 'the last number, 10');
  assert.ok(grade > when('misses', 0.5) && within(answer[0], answer[1]) && answer[0] > grade + 0.4 && taken > answer[0] + 0.4, 'the grade, the answer of the reply, and then what the rule takes');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the line as shipped rises in and a red ring closes on its count; then the line of the rule rises in and a green ring closes on its count', () => {
  const moments = momentsOf(beatOf('totals'));
  const shipped = settlesOn(track(moments, textOf('as shipped, the gold answer anywhere in the text: 3 of 8 grades are those of a person', X_GOLD, 386, true)), 386, 'the line as shipped', true, 0.6);
  const three = closesOn(moments, RED, partBox(X_GOLD, 386, 'as shipped, the gold answer anywhere in the text: ', '3 of 8 grades', 2), 'the count as shipped');
  const rule = settlesOn(track(moments, textOf('by the last number: 7 of 8 grades are those of a person', X_GOLD, 404, true)), 404, 'the line of the rule', true, 0.6);
  const seven = closesOn(moments, GREEN, partBox(X_GOLD, 404, 'by the last number: ', '7 of 8 grades', 2), 'the count of the rule');
  assert.ok(three > shipped + 0.5 && rule > three && seven > rule + 0.5, 'each line, and then its count');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion the line of the practice rises in; then amber rings close on what counts as right, on how many grades are those of the person, and on how many there would be without', () => {
  const moments = momentsOf(beatOf('practice'));
  const text = 'practice: within one in a hundred of the gold answer counts as right: 7 of 7 grades, and not 3';
  const line = settlesOn(track(moments, textOf(text, X_GOLD, 422, true)), 422, 'the line of the practice', true, 0.6);
  const parts = [['practice: ', 'within one in a hundred of the gold answer counts as right'], ['practice: within one in a hundred of the gold answer counts as right: ', '7 of 7 grades'], ['practice: within one in a hundred of the gold answer counts as right: 7 of 7 grades, and ', 'not 3']]
    .map(([before, part]) => closesOn(moments, AMBER, partBox(X_GOLD, 422, before, part, 2), part));
  assert.ok(parts[0] > line + 0.5 && parts[1] > parts[0] + 0.4 && parts[2] > parts[1] + 0.4, 'the line, and then its three parts in turn');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a frame or a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.found, ...motion.last, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 * 3 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other replies too every step ends on the picture at rest, and the rings follow the replies: in another order, with one reply fewer, and with a second reply that goes on after its answer', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const otherOf = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const reversed = otherOf({ cases: [...CASES].reverse() }), fewer = otherOf({ cases: CASES.slice(1) }), twice = otherOf({ cases: [...CASES, ['3', 'It is 3, not 4.', true]] });
  for (const some of [reversed, fewer, twice]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const momentsIn = (some, kind) => momentsOf(some.line.beats.find((beat) => beat.kind === kind), some.of);
  // In another order: the gold answer found in rows 0, 2, 5, 6, and 7, and the same ten rings of the wrong grades.
  const found = momentsIn(reversed, 'found');
  const turned = [...CASES].reverse();
  for (const row of [0, 2, 5, 6, 7]) {
    const [gold, reply] = turned[row];
    closesOn(found, RED, partBox(X_REPLY, rowY(row), reply.slice(0, reply.indexOf(gold)), gold, 3), `found in row ${row}`);
  }
  assert.deepEqual([ringsOf(found).length, ringsOf(momentsIn(reversed, 'wrongs')).length, ringsOf(momentsIn(fewer, 'found')).length, ringsOf(momentsIn(fewer, 'wrongs')).length], [5, 10, 4, 10]);
  // A second reply that goes on after its answer: both of the wrong grades of the rule, each with its answer and its last number.
  const misses = momentsIn(twice, 'misses');
  closesOn(misses, RED, partBox(X_GRADE[1], rowY(8), '', 'wrong', 2), 'the grade of the rule in row 8');
  assert.deepEqual([ringsOf(misses).length, ringsOf(misses).filter((ring) => ring.color === RED).length], [8, 4]);
});
