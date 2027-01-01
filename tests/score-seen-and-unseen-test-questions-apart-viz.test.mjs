// The lesson animation must replay the real split and the real scores: its
// trace is compared with the fixture the Python suite derives from solution.py
// and practice_answer.py, its timeline must be a reading pace, and its scenes
// must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, key, keysOf, split, countRight, overlap, percent, told, listOf, wordForWordOf, byKeyOf, rowY,
  X_NAME, X_NUM, X_TEXT, X_ANSWER, X_SEEN, ROW_TOP, ROW, X_BAR, BAR_W, BAR_H, BAR_TOP, W, H } from '../scenarios/score-seen-and-unseen-test-questions-apart/visuals/seenUnseenModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/score-seen-and-unseen-test-questions-apart/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('questions.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const TRAINING = data.training;
const TEST = data.test;
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const SEEN = [1, 2, 4, 6, 8];
const UNSEEN = [3, 5, 7, 9, 10, 11, 12];
const numbers = (items, from = TEST) => items.map((item) => from.indexOf(item) + 1);
// The key another way, with patterns: everything that is no letter, no digit, and no white space is taken out, and
// runs of white space become one space.
const keyAnotherWay = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
// The split another way: one pass over the test items, and for each a pass over the training questions.
function splitAnotherWay(test, training) {
  const seen = [];
  const unseen = [];
  for (const item of test) (training.some((question) => keyAnotherWay(question) === keyAnotherWay(item[0])) ? seen : unseen).push(item);
  return [seen, unseen];
}
// The overlap another way: every different word of the two questions is counted once, and so is every word that both have.
function overlapAnotherWay(one, other) {
  const first = keyAnotherWay(one).split(' ');
  const second = keyAnotherWay(other).split(' ');
  const either = [];
  const both = [];
  for (const word of [...first, ...second]) {
    if (!either.includes(word)) either.push(word);
    if (first.includes(word) && second.includes(word) && !both.includes(word)) both.push(word);
  }
  return both.length / either.length;
}
// Seeded questions for the comparison: a few words, with capitals, punctuation, and spacing at random, so that two
// texts with one key occur.
function questionsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const words = ['how', 'do', 'I', 'sign-on', 'A1'];
  return Array.from({ length: count }, () => {
    let text = Array.from({ length: 2 + next(2) }, () => words[next(words.length)]).join(next(4) === 0 ? '  ' : ' ');
    if (next(3) === 0) text = text.toUpperCase();
    if (next(2) === 0) text += '?';
    return text;
  });
}
// A context that writes down the text, the rectangles and the rings that are drawn, with their color and their
// strength, and the font of each text.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The parts of the picture: a column of the list, and the bars of the scores with their tracks.
const inRows = (entry) => entry.y >= ROW_TOP - 2 && entry.y <= rowY(11) + 2;
const columnOf = (picture, x) => picture.written.filter((entry) => near(entry.x, x) && inRows(entry)).map((entry) => [Math.round((entry.y - ROW_TOP) / ROW) + 1, entry.text, entry.color]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.h === BAR_H && near(rect.x, X_BAR) && rect.color !== BAND).sort((one, other) => one.y - other.y);
const tracksOf = (picture) => picture.rects.filter((rect) => rect.h === BAR_H && near(rect.x, X_BAR) && rect.color === BAND);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const [seen, unseen] = split(TEST, TRAINING);
  assert.deepEqual([numbers(seen), numbers(unseen), countRight(seen), countRight(unseen), countRight(TEST)], [SEEN, UNSEEN, 5, 4, 9]);
  assert.deepEqual([seen, unseen], splitAnotherWay(TEST, TRAINING));
  const sizes = [];
  for (const seed of [1, 2, 3, 4]) {
    const training = questionsOf(seed, 30);
    const test = questionsOf(seed + 10, 40).map((question, index) => [question, index % 3 !== 0]);
    const given = JSON.stringify([training, test]);
    for (const question of training) assert.equal(key(question), keyAnotherWay(question), JSON.stringify(question));
    const [one, other] = split(test, training);
    assert.deepEqual([one, other], splitAnotherWay(test, training));
    sizes.push([one.length, other.length, one.filter(([question]) => !training.includes(question)).length]);
    assert.ok(one.length + other.length === test.length && countRight(one) + countRight(other) === countRight(test), 'the two sides together are the test set');
    for (const [question] of test.slice(0, 12)) for (const another of training.slice(0, 12)) assert.ok(Math.abs(overlap(question, another) - overlapAnotherWay(question, another)) < 1e-12);
    assert.equal(JSON.stringify([training, test]), given, 'what is handed in is not changed');
  }
  assert.deepEqual(sizes, [[10, 30, 4], [8, 32, 7], [11, 29, 10], [13, 27, 12]], 'in every seeded case both sides hold questions, and some seen questions are found by their key alone');
  assert.deepEqual([key('How do I turn on single sign-on?'), key('  HOW do I\trotate\nan API key?? '), key(''), key('a_b'), [...keysOf(['A b', 'a  B?', 'c'])].sort(), overlap('add a workspace', 'delete a workspace'), overlap('A b.', 'b  a'), overlap('a', 'b')],
    ['how do i turn on single signon', 'how do i rotate an api key', '', 'ab', ['a b', 'c'], 0.5, 1, 0]);
  assert.deepEqual([TRAINING.length, TEST.length, TEST[5][0], data.practice.limit, numbers(data.practice.test.filter((item) => !TEST.some((other) => other[0] === item[0])), data.practice.test)], [8, 12, 'Where do I change the  billing email?', 0.7, [9, 12]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['questions', 'shipped', 'exact', 'key', 'apart', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 test questions, and the answer of the model to each: 9 right and 3 wrong', 'As shipped, one score for all of them: 9 of 12 right (75%)', '3 of the test questions are in the training data word for word: the questions 1, 4, and 8',
    '2 more are the same question: the questions 2 and 6. That makes 5 of 12', '5 of 5 right on the questions that the model has seen, and 4 of 7, 57%, on the ones that it has not',
    'The 75% that shipped is a mix of the two', 'with 7 questions that is a rough number', '70% of its words in common with a training question counts as seen too. Then the unseen side has 2 of 5 right']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 test questions, 8 training questions', 'how do I rotate an API key                    yes          right', 'Which regions can store my data?              no           wrong', 'as shipped, one score: 9 of 12 right (75%)',
    'seen in training:      5 of 5 right (100%)', 'not seen:              4 of 7 right (57%)']) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 test questions, 8 training questions; seen from an overlap of 0.7', 'What happens when my trial ends?              0.71     right', 'seen in training:      7 of 7 right (100%)', 'not seen:              2 of 5 right (40%)']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([percent({ right: 4, total: 7 }), told({ right: 4, total: 7 }), told({ right: 5, total: 5 }), listOf([1, 4, 8]), listOf([2, 6]), wordForWordOf(trace), byKeyOf(trace)], ['57%', '4 of 7 right (57%)', '5 of 5 right (100%)', '1, 4, and 8', '2 and 6', [1, 4, 8], [2, 6]]);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every test question is a row with its number and the answer of the model, right in green and wrong in red', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(columnOf(end, X_TEXT), TEST.map(([question], index) => [index + 1, question, INK]));
  assert.deepEqual(columnOf(end, X_ANSWER), TEST.map(([, right], index) => [index + 1, right ? 'right' : 'wrong', right ? GREEN : RED]));
  TEST.forEach((item, index) => assert.ok(end.written.some((entry) => entry.text === `${index + 1}` && near(entry.x, X_NUM) && near(entry.y, rowY(index)) && entry.align === 'right')));
  assert.deepEqual([columnOf(end, X_ANSWER).filter(([, text]) => text === 'right').length, columnOf(end, X_ANSWER).filter(([, text]) => text === 'wrong').map(([number]) => number)], [9, [3, 7, 11]]);
  const longest = Math.max(...TEST.map(([question]) => question.length));
  assert.ok(X_TEXT + longest * 6.3 * 1.1 < X_ANSWER - 8 && X_ANSWER + 5 * 6.3 * 1.1 < X_SEEN - 8 && X_SEEN + 13 * 6.3 * 1.1 < X_BAR - 20 && X_BAR + BAR_W <= W - 20 && rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP && rowY(11) + 10 < 360,
    'the longest question ends before the answers, and the marks before the bars');
});

test('a question that is in the training data is marked: three word for word, and two by their key', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(columnOf(end, X_SEEN), [[1, 'word for word', VIOLET], [2, 'the same key', VIOLET], [4, 'word for word', VIOLET], [6, 'the same key', VIOLET], [8, 'word for word', VIOLET]]);
  assert.deepEqual(columnOf(end, X_SEEN).map(([number]) => number), SEEN, 'the marks stand at the five questions of the seen side');
  assert.ok(columnOf(end, X_SEEN).every(([number]) => TEST[number - 1][1]), 'and all five were answered right');
  // The questions that are in the training data word for word are marked first, and the two that only the key finds a step later.
  assert.deepEqual([columnOf(drawn(endOf('shipped')), X_SEEN).length, columnOf(drawn(endOf('exact')), X_SEEN).map(([number]) => number), columnOf(drawn(endOf('key')), X_SEEN).map(([number]) => number)], [0, [1, 4, 8], SEEN]);
  const header = (picture) => picture.written.find((entry) => entry.text === 'in the training data').color;
  assert.deepEqual([header(drawn(endOf('shipped'))), header(end)], [DIM, VIOLET]);
});

test('each score is a bar as long as its share of right answers, with the score under it', () => {
  const end = drawn(timeline.duration);
  const bars = barsOf(end);
  assert.deepEqual(bars.map((rect) => [rect.y, rect.color, rect.w.toFixed(4)]), [[BAR_TOP[0], RED, (BAR_W * 9 / 12).toFixed(4)], [BAR_TOP[1], VIOLET, BAR_W.toFixed(4)], [BAR_TOP[2], GREEN, (BAR_W * 4 / 7).toFixed(4)]]);
  assert.deepEqual(tracksOf(end).map((rect) => [rect.y, rect.w]), [[BAR_TOP[0], BAR_W], [BAR_TOP[1], BAR_W], [BAR_TOP[2], BAR_W]], 'every bar lies on a track of the full width');
  [['one score, as shipped', RED, '9 of 12 right (75%)'], ['seen in training', VIOLET, '5 of 5 right (100%)'], ['not seen', GREEN, '4 of 7 right (57%)']].forEach(([name, color, score], which) => {
    assert.ok(end.written.some((entry) => entry.text === name && near(entry.x, X_BAR) && near(entry.y, BAR_TOP[which] - 8) && entry.color === color), name);
    assert.ok(end.written.some((entry) => entry.text === score && near(entry.x, X_BAR) && near(entry.y, BAR_TOP[which] + BAR_H + 16) && entry.color === INK), score);
  });
  assert.ok(bars[2].w < bars[0].w && bars[0].w < bars[1].w, 'the unseen score is the lowest, and the one score lies between the two');
  assert.ok(BAR_TOP[1] - BAR_TOP[0] > BAR_H + 40 && BAR_TOP[2] + BAR_H + 16 < 360);
});

test('the steps come in order: the questions, the one score, the marks, and then the two scores apart', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shippedBar > 0) assert.ok(near(now.rows, 12), where);
    if (now.exact > 0) assert.equal(now.shippedBar, 1, where);
    if (now.byKey > 0) assert.equal(now.exact, 1, where);
    if (now.seenBar > 0) assert.equal(now.byKey, 1, where);
    if (now.unseenBar > 0) assert.equal(now.seenBar, 1, where);
    if (now.shippedLine > 0) assert.equal(now.unseenBar, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('questions'));
  assert.deepEqual([columnOf(first, X_TEXT).length, columnOf(first, X_ANSWER).length, barsOf(first).length, columnOf(first, X_SEEN).length], [12, 12, 0, 0], 'at first the questions and their answers');
  assert.deepEqual(columnOf(drawn(beatOf('questions').start + 0.4 + 1.4), X_TEXT).map(([number]) => number), [1, 2, 3, 4, 5, 6], 'the questions come in one by one');
  // The bar of the one score grows to its length, and its score is written when it is nearly there.
  const moment = beatOf('shipped').start + 0.5 + 0.6;
  const growing = drawn(moment);
  assert.ok(near(scene(moment).shippedBar, 0.5) && near(barsOf(growing)[0].w, BAR_W * 0.75 / 2) && !growing.written.some((entry) => entry.text === '9 of 12 right (75%)' && entry.alpha > 0));
  assert.deepEqual([barsOf(drawn(endOf('shipped'))).map((rect) => rect.color), barsOf(drawn(endOf('key'))).map((rect) => rect.color), barsOf(drawn(beatOf('apart').start + 2.0)).map((rect) => rect.color), barsOf(drawn(endOf('apart'))).map((rect) => rect.color)],
    [[RED], [RED], [RED, VIOLET], [RED, VIOLET, GREEN]], 'the two scores apart come only after every mark is there, the seen side first');
  assert.equal(drawn(endOf('apart')).written.filter((entry) => entry.y > 360 && entry.y < 420).length, 0);
});

test('the final scene holds the rows, the marks, the three bars, and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.shippedBar, end.exact, end.byKey, end.seenBar, end.unseenBar, end.shippedLine, end.ruleLine, end.practiceLine], [12, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.shippedBar, now.exact, now.byKey, now.seenBar, now.unseenBar, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve test questions: one score for all of them, and two scores apart', 'a row is a test question with the answer of the model; a mark says that the question is in the training data too',
    'test question', 'answer', 'in the training data', 'as shipped, one score: 9 of 12 right (75%)', 'apart: 5 of 5 right (100%) on the questions that are in the training data, and 4 of 7 right (57%) on the others',
    'practice: 70% of the words in common counts as seen too; then 2 of 5 right (40%) on the unseen side', 'the answer of the model', 'the test question is in the training data']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'right').length, texts.filter((text) => text === 'wrong').length, texts.filter((text) => text === 'word for word').length, texts.filter((text) => text === 'the same key').length], [10, 4, 4, 2],
    'nine right answers and three wrong ones in the list, and one of each in the key; three questions word for word and one mark in the key');
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within a
// billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at
// t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at t: it closes
// from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const inStep = (kind, seconds) => beatOf(kind).start + seconds;
// The texts of the rows, lifted or not, with their strength; the marks beside them; the bars that grow, with their
// strength; the names and the scores of the bars; and the lines under the list.
const inBand = (each) => each.y >= ROW_TOP - 2 && each.y <= rowY(11) + DROP + 1;
const rowTexts = (picture) => picture.written.filter((each) => [X_NUM, X_TEXT, X_ANSWER].includes(each.x) && inBand(each)).map((each) => [each.text, each.x, each.y, each.alpha]);
const marksIn = (picture) => picture.written.filter((each) => each.x === X_SEEN && inBand(each)).map((each) => [each.text, each.y, each.alpha]);
const grownBars = (picture) => picture.rects.filter((each) => each.h === BAR_H && each.x === X_BAR && each.color !== BAND).map((each) => [each.y, each.w, each.color, each.alpha]);
const barTexts = (picture) => picture.written.filter((each) => each.x === X_BAR).map((each) => [each.text, each.y, each.alpha]);
const linesIn = (picture) => picture.written.filter((each) => each.x === X_NAME && each.y > 360 && each.y < 430).map((each) => [each.color, each.y, each.alpha]);
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightOf = (entry) => (entry.align === 'right' ? entry.x : entry.x + entry.text.length * 0.6 * sizeOf(entry));
// A run: other questions, with the training questions and the practice variation of the lesson unless they change.
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The rows of a run, found another way: the numbers of the wrong answers, of the questions that are training questions
// word for word, and of the ones that only their key finds; and the three scores, as right and total.
const rowsOf = (c) => {
  const numbered = c.given.test.map(([question, right], index) => ({ question, right, number: index + 1, seen: c.given.training.some((one) => keyAnotherWay(one) === keyAnotherWay(question)) }));
  const score = (items) => [items.filter((item) => item.right).length, items.length];
  return { wrong: numbered.filter((item) => !item.right).map((item) => item.number), exact: numbered.filter((item) => c.given.training.includes(item.question)).map((item) => item.number),
    byKey: numbered.filter((item) => item.seen && !c.given.training.includes(item.question)).map((item) => item.number),
    shipped: score(numbered), seen: score(numbered.filter((item) => item.seen)), unseen: score(numbered.filter((item) => !item.seen)) };
};
// Where the captions point in a run, worked out here. A ring stands 3 px around a text at 6.3 px a character, from 11
// px over its foot to 3 px under it; the rows stand 21 apart from 98, and the score of a bar 30 under its top. On each
// wrong answer, in red, 0.2 seconds after its row has come whole, the rows coming at an even pace from 0.4 to 3.4
// seconds into the first step; on the score as shipped, in red, 2 seconds into its step; on each of the first six marks
// word for word, in violet, from 1.3 seconds into their step, 0.3 seconds apart; around each of the first five
// questions that only their key finds, in violet, from 1.3 seconds into their step, 0.4 seconds apart; on the score of
// the seen side, in violet, 1.9 seconds into the step of the two scores, and on the score of the unseen side, in green,
// 3.6 seconds in; and on the score as shipped, in red, 2.2 seconds into the step of what they mean, and on the score of
// the unseen side, in green, 2.8 seconds in.
const around = (x, y, text) => [x - 3, y - 11, 6.3 * text.length + 6, 14];
const scoreBox = (which, [right, total]) => around(X_BAR, BAR_TOP[which] + 30, `${right} of ${total} right (${Math.round((100 * right) / total)}%)`);
const scheduleOf = (c) => {
  const rows = rowsOf(c), count = c.given.test.length, rowAt = (number) => 98 + 21 * (number - 1), out = [];
  rows.wrong.forEach((number) => out.push(['questions', 0.4 + (3 * number) / count + 0.2, around(X_ANSWER, rowAt(number), 'wrong'), RED]));
  out.push(['shipped', 2.0, scoreBox(0, rows.shipped), RED]);
  rows.exact.slice(0, 6).forEach((number, place) => out.push(['exact', 1.3 + 0.3 * place, around(X_SEEN, rowAt(number), 'word for word'), VIOLET]));
  rows.byKey.slice(0, 5).forEach((number, place) => out.push(['key', 1.3 + 0.4 * place, around(X_TEXT, rowAt(number), c.given.test[number - 1][0]), VIOLET]));
  out.push(['apart', 1.9, scoreBox(1, rows.seen), VIOLET], ['apart', 3.6, scoreBox(2, rows.unseen), GREEN], ['totals', 2.2, scoreBox(0, rows.shipped), RED], ['totals', 2.8, scoreBox(2, rows.unseen), GREEN]);
  return out;
};
// The runs the motion is checked on: the lesson, and five others. Every answer right, so that no ring closes in the
// first step. Every answer wrong, so that twelve do, three at once. Eight questions word for word, so that only the
// first six marks get a ring and no question is found by its key alone. Six questions found by their key alone, so that
// only the first five get a ring and no question is there word for word. And five questions, so that the rows come
// 0.6 seconds apart.
const lower = (question) => question.toLowerCase().replace('?', '');
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'every answer right', ...other({ test: TEST.map(([question]) => [question, true]) }) },
  { name: 'every answer wrong', ...other({ test: TEST.map(([question]) => [question, false]) }) },
  { name: 'eight questions word for word', ...other({ test: [...TRAINING.map((question, index) => [question, index % 3 !== 2]), ['How long are invoices kept?', true], ['Which regions can store my data?', false], ['Can two people share one seat?', true], ['How do I delete a workspace?', true]] }) },
  { name: 'six questions found by their key alone', ...other({ test: [...TRAINING.slice(0, 6).map((question) => [lower(question), true]), ['Which regions can store my data?', false], ['Is there a limit on API requests per minute?', false], ['Can two people share one seat?', true], ['How do I delete a workspace?', true], ['Does the team plan include priority support?', false], ['How long are invoices kept?', true]] }) },
  { name: 'five questions', ...other({ test: [['How do I turn on single sign-on?', true], ['Which regions can store my data?', false], ['how do I rotate an API key', true], ['How do I delete a workspace?', false], ['How long are invoices kept?', true]] }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the rows: each text under the column
// heads and over the key rises DROP px into its place by the eased rest of its strength, so that a text at full
// strength stands in its place; each bar that grows has the eased share of its length, where at rest it has the share;
// and the rings close where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), rows = rowsOf(c), shares = [rows.shipped, rows.seen, rows.unseen].map(([right, total]) => right / total);
  const written = rest.written.map((each) => (each.y < 90 || each.y > 440 ? each : { ...each, y: each.y + awayOf(each.alpha) }));
  const rects = rest.rects.map((each) => {
    if (each.h !== BAR_H || each.x !== X_BAR || each.color === BAND) return each;
    const which = BAR_TOP.indexOf(each.y);
    return { ...each, w: BAR_W * shares[which] * ease(comeAt(c.line, t, which === 0 ? 'shipped' : 'apart', [0.5, 0.5, 2.2][which], 1.2)) };
  });
  return [written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    scheduleOf(c).flatMap(([kind, start, box, color]) => ringAt(c.line, t, kind, start, box, color))];
}

test('in motion each row fades and rises into its place as it comes, and a red ring closes on each wrong answer once its row is there', () => {
  // 0.4 + 3 * 2.4 / 12 seconds in, 2.4 of the 12 rows have come: the first two whole, and the third at 0.4 strength
  // 8 * (1 - 4 * 0.4^3) = 5.952 px low, where at rest it stands in its place.
  const moment = inStep('questions', 0.4 + (3 * 2.4) / 12);
  assert.ok(same([rowTexts(moving(moment)), rowTexts(drawn(moment)).slice(6)], [[['1', X_NUM, 98, 1], [TEST[0][0], X_TEXT, 98, 1], ['right', X_ANSWER, 98, 1], ['2', X_NUM, 119, 1], [TEST[1][0], X_TEXT, 119, 1], ['right', X_ANSWER, 119, 1],
    ['3', X_NUM, 145.952, 0.4], [TEST[2][0], X_TEXT, 145.952, 0.4], ['wrong', X_ANSWER, 145.952, 0.4]], [['3', X_NUM, 140, 0.4], [TEST[2][0], X_TEXT, 140, 0.4], ['wrong', X_ANSWER, 140, 0.4]]]), 'the third row rising in');
  // 0.3 of the first row: its number, its question and its answer at 0.3 strength 8 * (1 - 4 * 0.3^3) = 7.136 px low.
  const first = inStep('questions', 0.4 + (3 * 0.3) / 12);
  assert.ok(same(rowTexts(moving(first)), [['1', X_NUM, 105.136, 0.3], [TEST[0][0], X_TEXT, 105.136, 0.3], ['right', X_ANSWER, 105.136, 0.3]]), 'the first row rising in');
  assert.ok(same(moving(moment).written.filter((each) => each.y < 90 || each.y > 440).map((each) => [each.text, each.y, each.alpha]), drawn(moment).written.filter((each) => each.y < 90 || each.y > 440).map((each) => [each.text, each.y, 1])),
    'the heading, the column heads and the key in their places at full strength');
  // The third row, wrong, has come whole 0.4 + 3 * 3 / 12 = 1.15 seconds in, and 0.2 seconds later a red ring closes on
  // its answer, 5 characters: 0.09 seconds after it came it is 0.3 closed, 6 * (1 - 4 * 0.3^3) = 5.352 px out, and 0.51
  // seconds after it is closed and 0.4 gone.
  assert.ok(same([rings(moving(inStep('questions', 1.44))), rings(moving(inStep('questions', 1.86)))], [[[371.648, 123.648, 48.204, 24.704, RED, 1, 1.5]], [[377, 129, 37.5, 14, RED, 0.6, 1.5]]]), 'the ring on the answer of the third row');
  assert.deepEqual([rings(moving(inStep('questions', 1.34))), rings(moving(inStep('questions', 2.11))), drawn(inStep('questions', 1.44)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  // The eleventh row, wrong, has come whole at 3.15 seconds: 3.44 seconds in its ring is 0.3 closed, the only one, as the
  // ring on the seventh row, from 2.35 seconds, is gone.
  assert.ok(same(rings(moving(inStep('questions', 3.44))), [[371.648, 291.648, 48.204, 24.704, RED, 1, 1.5]]), 'the ring on the answer of the eleventh row');
});

test('in motion the bar of the one score grows with an ease, its name and its score rise in, and a red ring closes on the score', () => {
  // 0.59 seconds into the step, the bar has come 0.075 of the way: its name and its track at 0.3 strength, the name
  // 7.136 px low, and the bar 195 * 4 * 0.075^3 = 0.3290625 long, where at rest it is 195 * 0.075 = 14.625.
  const early = inStep('shipped', 0.59);
  assert.ok(same([grownBars(moving(early)), grownBars(drawn(early)), barTexts(moving(early))], [[[120, 0.3290625, RED, 0.3]], [[120, 14.625, RED, 0.3]], [['one score, as shipped', 119.136, 0.3]]]), 'the bar starting to grow');
  // 0.7 of the way, 1.34 seconds in: the bar 195 * (1 - 0.6^3 / 2) = 173.94 long where at rest 136.5, and the score at
  // 0.4 strength 5.952 px low.
  const later = inStep('shipped', 0.5 + 1.2 * 0.7);
  assert.ok(same([grownBars(moving(later)), grownBars(drawn(later)), barTexts(moving(later))], [[[120, 173.94, RED, 1]], [[120, 136.5, RED, 1]], [['one score, as shipped', 112, 1], ['9 of 12 right (75%)', 155.952, 0.4]]]), 'the bar growing and its score rising in');
  // From 2 seconds a red ring closes on the score, 19 characters.
  assert.ok(same([rings(moving(inStep('shipped', 2.09))), rings(moving(inStep('shipped', 2.51)))], [[[591.648, 133.648, 136.404, 24.704, RED, 1, 1.5]], [[597, 139, 125.7, 14, RED, 0.6, 1.5]]]), 'the ring on the score');
  assert.deepEqual([rings(moving(inStep('shipped', 1.99))), rings(moving(inStep('shipped', 2.76))), drawn(inStep('shipped', 2.09)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the marks word for word rise in, and a violet ring closes on each, one after another', () => {
  // 0.68 seconds into the step the marks are at 0.3 strength 7.136 px low, where at rest they stand in their places.
  const early = inStep('exact', 0.68);
  assert.ok(same([marksIn(moving(early)), marksIn(drawn(early))], [[['word for word', 105.136, 0.3], ['word for word', 168.136, 0.3], ['word for word', 252.136, 0.3]], [['word for word', 98, 0.3], ['word for word', 161, 0.3], ['word for word', 245, 0.3]]]), 'the marks rising in');
  // From 1.3 seconds a ring closes on each mark, 13 characters, 0.3 seconds apart: 1.99 seconds in the first is 0.85
  // gone, the second 0.1 gone, and the third 0.3 closed.
  assert.ok(same([rings(moving(inStep('exact', 1.39))), rings(moving(inStep('exact', 1.99)))], [[[437.648, 81.648, 98.604, 24.704, VIOLET, 1, 1.5]],
    [[443, 87, 87.9, 14, VIOLET, 0.15, 1.5], [443, 150, 87.9, 14, VIOLET, 0.9, 1.5], [437.648, 228.648, 98.604, 24.704, VIOLET, 1, 1.5]]]), 'the rings on the marks');
  assert.deepEqual([rings(moving(inStep('exact', 1.29))), rings(moving(inStep('exact', 2.66))), drawn(inStep('exact', 1.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the marks of the same key rise in, and a violet ring closes around each question that only its key finds', () => {
  // 0.68 seconds into the step the two new marks are at 0.3 strength 7.136 px low, and the marks word for word stand.
  assert.ok(same(marksIn(moving(inStep('key', 0.68))), [['word for word', 98, 1], ['the same key', 126.136, 0.3], ['word for word', 161, 1], ['the same key', 210.136, 0.3], ['word for word', 245, 1]]), 'the marks of the same key rising in');
  // From 1.3 seconds a ring closes around the second question, 26 characters, and from 1.7 around the sixth, 37 with
  // its two spaces: 1.79 seconds in the first is 0.35 gone and the second 0.3 closed.
  assert.ok(same([rings(moving(inStep('key', 1.39))), rings(moving(inStep('key', 1.79)))], [[[47.648, 102.648, 180.504, 24.704, VIOLET, 1, 1.5]], [[53, 108, 169.8, 14, VIOLET, 0.65, 1.5], [47.648, 186.648, 249.804, 24.704, VIOLET, 1, 1.5]]]), 'the rings around the two questions');
  assert.deepEqual([rings(moving(inStep('key', 1.29))), rings(moving(inStep('key', 2.46))), drawn(inStep('key', 1.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the two bars apart grow with an ease, their scores rise in, and a violet and then a green ring close on the scores', () => {
  // 0.4 of the way of the seen bar, 0.98 seconds in: 260 * 4 * 0.4^3 = 66.56 long, where at rest 104.
  const early = inStep('apart', 0.98);
  assert.ok(same([grownBars(moving(early)), grownBars(drawn(early))], [[[120, 195, RED, 1], [200, 66.56, VIOLET, 1]], [[120, 195, RED, 1], [200, 104, VIOLET, 1]]]), 'the seen bar growing');
  assert.ok(same(barTexts(moving(inStep('apart', 1.34))).slice(3), [['5 of 5 right (100%)', 235.952, 0.4]]), 'the seen score rising in');
  // 0.075 of the way of the unseen bar, 2.29 seconds in: its name at 0.3 strength 7.136 px low.
  assert.ok(same(barTexts(moving(inStep('apart', 2.29))).slice(4), [['not seen', 279.136, 0.3]]), 'the name of the unseen bar rising in');
  // From 1.9 seconds a violet ring closes on the seen score, 19 characters, and from 3.6 a green ring on the unseen
  // score, 18 characters.
  assert.ok(same([rings(moving(inStep('apart', 1.99))), rings(moving(inStep('apart', 3.69))), rings(moving(inStep('apart', 4.11)))],
    [[[591.648, 213.648, 136.404, 24.704, VIOLET, 1, 1.5]], [[591.648, 293.648, 130.104, 24.704, GREEN, 1, 1.5]], [[597, 299, 119.4, 14, GREEN, 0.6, 1.5]]]), 'the rings on the two scores');
  assert.deepEqual([rings(moving(inStep('apart', 1.89))), rings(moving(inStep('apart', 2.66))), rings(moving(inStep('apart', 3.59))), rings(moving(inStep('apart', 4.36))), drawn(inStep('apart', 1.99)).strokes], [[], [], [], [], []],
    'none before each comes, once each is gone, or at rest');
});

test('in motion the two lines of the results rise in, and red and green rings close on the score as shipped and on the unseen score', () => {
  assert.ok(same([linesIn(moving(inStep('totals', 0.65))), linesIn(moving(inStep('totals', 1.6)))], [[[RED, 379.136, 0.3]], [[RED, 372, 1], [GREEN, 395.952, 0.4]]]), 'the two lines rising in');
  // From 2.2 seconds a red ring closes on the score as shipped, and from 2.8 a green ring on the unseen score: 2.89
  // seconds in the first is 0.85 gone and the second 0.3 closed.
  assert.ok(same([rings(moving(inStep('totals', 2.29))), rings(moving(inStep('totals', 2.89)))], [[[591.648, 133.648, 136.404, 24.704, RED, 1, 1.5]], [[597, 139, 125.7, 14, RED, 0.15, 1.5], [591.648, 293.648, 130.104, 24.704, GREEN, 1, 1.5]]]),
    'the rings on the two scores');
  assert.deepEqual([rings(moving(inStep('totals', 2.19))), rings(moving(inStep('totals', 3.56))), drawn(inStep('totals', 2.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the practice line rises in', () => {
  assert.ok(same(linesIn(moving(inStep('practice', 0.75))), [[RED, 372, 1], [GREEN, 390, 1], [AMBER, 415.136, 0.3]]), 'the practice line rising in');
});

test('in the other runs the rings close only on what the captions point at, in their turns, and the rows come at the pace of their number', () => {
  const at_ = (name, kind, seconds) => { const c = runNamed(name); return rings(moving(inStepOf(c, kind, seconds), c.of)); };
  // Every answer right: no ring in the first step at any moment, and the ring on the score as shipped around 21
  // characters.
  const right = runNamed('every answer right');
  for (let t = 0; t < right.line.beats[0].duration; t += 0.05) assert.equal(rings(moving(t, right.of)).length, 0, `no ring at ${t.toFixed(2)}`);
  assert.ok(same(at_(right.name, 'shipped', 2.09), [[591.648, 133.648, 149.004, 24.704, RED, 1, 1.5]]), 'the ring on 12 of 12 right (100%)');
  // Every answer wrong: the rings of the first three rows from 0.85, 1.1 and 1.35 seconds, at once 1.44 seconds in.
  assert.ok(same(at_('every answer wrong', 'questions', 1.44), [[377, 87, 37.5, 14, RED, 0.4, 1.5], [377, 108, 37.5, 14, RED, 1, 1.5], [371.648, 123.648, 48.204, 24.704, RED, 1, 1.5]]), 'three rings at once');
  // Eight questions word for word: rings on the first six marks, from 1.3 to 2.8 seconds, the fifth still fading 3.19
  // seconds in, and none on the seventh or the eighth, which would come at 3.1 and 3.4 seconds; and no ring in the step
  // of the key.
  const eight = 'eight questions word for word';
  assert.ok(same([at_(eight, 'exact', 2.89), at_(eight, 'exact', 3.19), at_(eight, 'exact', 3.49)], [[[443, 150, 87.9, 14, VIOLET, 0.15, 1.5], [443, 171, 87.9, 14, VIOLET, 0.9, 1.5], [437.648, 186.648, 98.604, 24.704, VIOLET, 1, 1.5]],
    [[443, 171, 87.9, 14, VIOLET, 0.15, 1.5], [443, 192, 87.9, 14, VIOLET, 0.9, 1.5]], [[443, 192, 87.9, 14, VIOLET, 0.15, 1.5]]]), 'the rings on the first six marks');
  const keyStep = runNamed(eight).line.beats[3];
  for (let t = keyStep.start; t < keyStep.start + keyStep.duration; t += 0.05) assert.equal(rings(moving(t, runNamed(eight).of)).length, 0, `no ring in the step of the key at ${t.toFixed(2)}`);
  // Six questions found by their key alone: rings around the first five, from 1.3 to 2.9 seconds, the fifth around
  // 35 characters, and none around the sixth, which would come at 3.3 seconds; and no ring in the step of the marks.
  const six = 'six questions found by their key alone';
  assert.ok(same([at_(six, 'key', 3.29), at_(six, 'key', 3.39)], [[[53, 171, 226.5, 14, VIOLET, 0.9, 1.5]], [[53, 171, 226.5, 14, VIOLET, 0.65, 1.5]]]), 'the ring around the fifth question, and none around the sixth');
  const marksStep = runNamed(six).line.beats[2];
  for (let t = marksStep.start; t < marksStep.start + marksStep.duration; t += 0.05) assert.equal(rings(moving(t, runNamed(six).of)).length, 0, `no ring in the step of the marks at ${t.toFixed(2)}`);
  // Five questions: the rows come 0.6 seconds apart, so 0.4 + 0.6 * 1.4 = 1.24 seconds in the second row is at 0.4
  // strength; the rings on its answer and on the answer of the fourth row come 0.2 seconds after 1.6 and 2.8 seconds.
  const five = runNamed('five questions');
  assert.ok(same([rowTexts(moving(inStepOf(five, 'questions', 1.24), five.of)).slice(3), at_(five.name, 'questions', 1.89), at_(five.name, 'questions', 3.09)],
    [[['2', X_NUM, 124.952, 0.4], ['Which regions can store my data?', X_TEXT, 124.952, 0.4], ['wrong', X_ANSWER, 124.952, 0.4]], [[371.648, 102.648, 48.204, 24.704, RED, 1, 1.5]], [[371.648, 144.648, 48.204, 24.704, RED, 1, 1.5]]]), 'the rows and the rings of five questions');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the number of questions, the wrong answers, the questions word for word and
  // by their key alone, the three scores, and the number of its rings.
  assert.deepEqual(RUNS.map((c) => { const rows = rowsOf(c); return [c.name, c.given.test.length, rows.wrong, rows.exact, rows.byKey, rows.shipped, rows.seen, rows.unseen, scheduleOf(c).length]; }),
    [['the lesson', 12, [3, 7, 11], [1, 4, 8], [2, 6], [9, 12], [5, 5], [4, 7], 13], ['every answer right', 12, [], [1, 4, 8], [2, 6], [12, 12], [5, 5], [7, 7], 10],
      ['every answer wrong', 12, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 4, 8], [2, 6], [0, 12], [0, 5], [0, 7], 22], ['eight questions word for word', 12, [3, 6, 10], [1, 2, 3, 4, 5, 6, 7, 8], [], [9, 12], [6, 8], [3, 4], 14],
      ['six questions found by their key alone', 12, [7, 8, 11], [], [1, 2, 3, 4, 5, 6], [9, 12], [6, 6], [3, 6], 13], ['five questions', 5, [2, 4], [1], [3], [3, 5], [2, 2], [1, 3], 9]], 'what each run is');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1551 + 5 * 621, 'every moment counted');
  assert.ok(held > 1080 && moved > 2070, `${held} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: the third row in its place at 0.4 strength, the marks in their places at 0.3, the bar at its even
  // share with its score in its place, and a line in its place at its strength.
  const row = drawn(inStep('questions', 1.0)), marks = drawn(inStep('exact', 0.68)), bar = drawn(inStep('shipped', 1.34)), line = drawn(inStep('totals', 0.65));
  assert.ok(same([rowTexts(row).slice(6), marksIn(marks), grownBars(bar), barTexts(bar), linesIn(line)],
    [[['3', X_NUM, 140, 0.4], [TEST[2][0], X_TEXT, 140, 0.4], ['wrong', X_ANSWER, 140, 0.4]], [['word for word', 98, 0.3], ['word for word', 161, 0.3], ['word for word', 245, 0.3]], [[120, 136.5, RED, 1]],
      [['one score, as shipped', 112, 1], ['9 of 12 right (75%)', 150, 0.4]], [[RED, 372, 0.3]]]), 'each part in its place at its strength');
});
