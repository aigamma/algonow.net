// The lesson animation must replay the real split and the real scores: its
// trace is compared with the fixture the Python suite derives from solution.py
// and practice_answer.py, its timeline must be a reading pace, and its scenes
// must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, key, keysOf, split, countRight, overlap, percent, told, listOf, wordForWordOf, byKeyOf, rowY,
  X_NAME, X_NUM, X_TEXT, X_ANSWER, X_SEEN, ROW_TOP, ROW, X_BAR, BAR_W, BAR_H, BAR_TOP, W, H } from '../scenarios/score-seen-and-unseen-test-questions-apart/visuals/seenUnseenModel.js';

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
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
