// The lesson animation must replay the real filter: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, reason, isRefusal, split, byPhrase, reasonInAnySentence, shared, refusalsOf, nearOf, listOf, rowY, widthOf,
  X_NAME, X_NUM, X_TEXT, X_SHIPPED, X_RULE, ROW_TOP, ROW, CHAR, PHRASES_Y, W, H } from '../scenarios/drop-teacher-refusals-before-training/visuals/refusalFilterModel.js';

const at = (relative) => new URL(`../scenarios/drop-teacher-refusals-before-training/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('pairs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const PHRASES = data.refusals;
const PAIRS = data.pairs;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const DROPPED = [2, 5, 7];
const LATE = "Thanks for reaching out. I'm sorry, but I can't help with that.";
const MENTION = 'If the app shows I cannot help with that, update the app and try again.';
// The phrase that a text begins with, another way: letter by letter, after the spaces in front are passed over.
function beginsAnotherWay(text, phrases) {
  let place = 0;
  while (place < text.length && /\s/.test(text[place])) place += 1;
  for (const phrase of phrases) {
    let fits = text.length - place >= phrase.length;
    for (let index = 0; fits && index < phrase.length; index += 1) fits = text[place + index].toLowerCase() === phrase[index];
    if (fits) return phrase;
  }
  return null;
}
// Seeded texts for the comparison: openings that are a phrase, that only begin like one, or that are neither, with
// capitals and spaces in front at random.
function textsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const openings = [...PHRASES, "i can't find", "i'm sorry about", 'as an', 'open settings', 'i cannot', 'yes.', '', 'as an ai'];
  const endings = [' that request.', ', I cannot do that.', ' with payment details.', ' and select Save.', ''];
  return Array.from({ length: count }, () => {
    let text = openings[next(openings.length)] + endings[next(endings.length)];
    const shape = next(4);
    if (shape === 0) text = text.toUpperCase();
    if (shape === 1) text = `  ${text}`;
    if (shape === 2) text = `Thanks. ${text}`;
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
// The parts of one row: the pieces of the target, the mark of what shipped, the decision of the rule, and the lines.
const inRows = (entry) => entry.y >= ROW_TOP - 2 && entry.y <= rowY(9) + 6;
const piecesOf = (picture, index) => picture.written.filter((entry) => near(entry.y, rowY(index)) && entry.x >= X_TEXT && entry.x < X_SHIPPED).sort((one, other) => one.x - other.x);
const columnOf = (picture, x) => picture.written.filter((entry) => near(entry.x, x) && inRows(entry)).map((entry) => [Math.round((entry.y - ROW_TOP) / ROW) + 1, entry.text, entry.color]);
const linesOf = (picture) => picture.rects.filter((rect) => rect.h === 1 && rect.color === INK && inRows(rect)).map((rect) => [Math.round((rect.y - 3 - ROW_TOP) / ROW) + 1, rect.x, rect.w]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([PAIRS.map(([, target]) => reason(target, PHRASES)), split(PAIRS, PHRASES).map((part) => part.map((pair) => PAIRS.indexOf(pair) + 1)), byPhrase(PAIRS, PHRASES)],
    [[null, "i'm sorry, but i can't", null, null, 'as an ai', null, 'i cannot help with', null, null, null], [[1, 3, 4, 6, 8, 9, 10], DROPPED], [["i'm sorry, but i can't", 1], ['as an ai', 1], ['i cannot help with', 1]]]);
  const texts = [...PAIRS.map(([, target]) => target), ...data.practicePairs.map(([, target]) => target), ...textsOf(1, 200), ...textsOf(2, 200), '', '   ', 'As an', '\tI can\'t help with that.\n'];
  for (const text of texts) {
    assert.equal(reason(text, PHRASES), beginsAnotherWay(text, PHRASES), JSON.stringify(text));
    assert.equal(isRefusal(text, PHRASES), beginsAnotherWay(text, PHRASES) !== null);
    // A phrase at the start of any sentence: the first sentence, or one after a full stop, an exclamation mark, or a question mark, and a space.
    const sentences = text.split(/[.!?] /);
    assert.equal(reasonInAnySentence(text, PHRASES), sentences.map((sentence) => beginsAnotherWay(sentence, PHRASES)).find((found) => found !== null) ?? null, JSON.stringify(text));
  }
  const found = textsOf(1, 200).concat(textsOf(2, 200)).map((text) => reason(text, PHRASES));
  assert.ok(PHRASES.every((phrase) => found.includes(phrase)) && found.includes(null), 'the seeded texts hold every phrase, and texts without one');
  assert.deepEqual([reasonInAnySentence(LATE, PHRASES), reason(LATE, PHRASES), reasonInAnySentence(MENTION, PHRASES), reasonInAnySentence('Thanks!   AS AN AI, I cannot open accounts.', PHRASES), reasonInAnySentence("Really? I can't help with that.", PHRASES), reasonInAnySentence("No.I can't help with that.", PHRASES)],
    ["i'm sorry, but i can't", null, null, 'as an ai', "i can't help with", null]);
  assert.deepEqual([split(data.practicePairs, PHRASES, reasonInAnySentence)[1].map((pair) => data.practicePairs.indexOf(pair) + 1), split([], PHRASES), byPhrase([], PHRASES)], [[2, 5, 7, 11], [[], []], []]);
  assert.deepEqual([PHRASES, PAIRS.length, data.practicePairs.length, PAIRS[4][1]], [["i'm sorry, but i can't", "i can't help with", 'i cannot help with', 'as an ai'], 10, 12, '  As an AI, I cannot access or change account details.'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['targets', 'shipped', 'phrases', 'check', 'near', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 outputs of the teacher, each one the target for a prompt. 3 of them refuse an ordinary request', 'every output went into the training set: 10 targets, and 3 of them teach the student to refuse',
    'a list of 4 phrases that a refusal begins with, in small letters', 'the targets 2, 5, and 7 begin with a phrase, and are dropped', 'The targets 4 and 9 begin almost like a refusal, and are answers',
    'the student is trained on 7 targets, and the 3 that are dropped are counted under the phrase they began with', 'A phrase at the start of any sentence counts, and 8 of 12 targets are left']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 targets from the teacher', "2   dropped  I'm sorry, but I can't help with that request.", "4   kept     I can't find an order with that number. Please check it and send it again.", '5   dropped  As an AI, I cannot access or change account details.',
    'as shipped: 10 targets to train on, 3 of them refusals (30%)', 'by the rule: 7 targets to train on, 3 dropped', '  1 began with: as an ai']) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 targets from the teacher', "11  dropped  Thanks for reaching out. I'm sorry, but I can't help with that.", '12  kept     If the app shows I cannot help with that, update the app and try again.', 'by the rule: 8 targets to train on, 4 dropped']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([refusalsOf(trace), nearOf(trace), listOf([4]), listOf([4, 9]), listOf([2, 5, 7])], [DROPPED, [4, 9], '4', '4 and 9', '2, 5, and 7']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every output of the teacher is a row of text with its number, and nothing of it is left out', () => {
  const end = drawn(timeline.duration);
  PAIRS.forEach(([, target], index) => {
    const pieces = piecesOf(end, index);
    assert.equal(pieces.map((entry) => entry.text).join(''), target.trim(), `the whole of target ${index + 1}, without the spaces in front`);
    assert.ok(near(pieces[0].x, X_TEXT), 'a row starts at the left edge of the list');
    for (let piece = 1; piece < pieces.length; piece += 1) assert.ok(near(pieces[piece].x, pieces[piece - 1].x + pieces[piece - 1].text.length * CHAR), 'a second piece starts where the first one ends');
    assert.ok(end.written.some((entry) => entry.text === `${index + 1}` && near(entry.x, X_NUM) && near(entry.y, rowY(index)) && entry.align === 'right'), `the number ${index + 1}`);
  });
  const longest = Math.max(...PAIRS.map(([, target]) => target.trim().length));
  assert.ok(X_TEXT + longest * CHAR * 1.1 < X_SHIPPED - 20 && X_RULE + 7 * CHAR * 1.1 < W - 20 && rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP && rowY(9) + 12 < PHRASES_Y - 8, 'the longest target ends before the first column, and the last row before the list of phrases');
  const bare = recorder();
  assert.deepEqual([widthOf(bare.ctx, 'As an AI'), widthOf({ measureText: (text) => ({ width: text.length * 5 }) }, 'As an AI')], [8 * CHAR, 40], 'the width that the canvas measures, or six tenths of the size for each letter');
});

test('the opening words of a refusal are red, and they are its phrase, whatever their capitals', () => {
  const end = drawn(timeline.duration);
  PAIRS.forEach(([, target], index) => {
    const pieces = piecesOf(end, index);
    const phrase = beginsAnotherWay(target, PHRASES);
    if (phrase === null) {
      assert.deepEqual(pieces.map((entry) => entry.color), [INK], `target ${index + 1} has no red words`);
      return;
    }
    assert.deepEqual([pieces.map((entry) => entry.color), pieces[0].text.toLowerCase(), pieces[0].text.length], [[RED, INK], phrase, phrase.length], `the opening words of target ${index + 1}`);
  });
  assert.deepEqual([0, 1, 4, 6].map((index) => piecesOf(end, index)[0].text), ['Open Settings, choose Security, and select Reset password.', "I'm sorry, but I can't", 'As an AI', 'I CANNOT HELP WITH']);
  assert.ok(end.written.some((entry) => entry.text === "a refusal begins with:  i'm sorry, but i can't  |  i can't help with  |  i cannot help with  |  as an ai" && entry.x === X_NAME && near(entry.y, PHRASES_Y)));
});

test('what shipped trains on every row, the rule keeps seven and drops three, and two answers that only begin like a refusal are underlined', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(columnOf(end, X_SHIPPED), PAIRS.map((pair, index) => [index + 1, 'trained on', RED]));
  assert.deepEqual(columnOf(end, X_RULE), PAIRS.map((pair, index) => [index + 1, DROPPED.includes(index + 1) ? 'dropped' : 'kept', DROPPED.includes(index + 1) ? RED : GREEN]));
  assert.deepEqual([shared(PAIRS[3][1], PHRASES), shared(PAIRS[8][1], PHRASES), shared(PAIRS[0][1], PHRASES), shared(PAIRS[2][1], PHRASES), shared(PAIRS[4][1], PHRASES)], [8, 9, 0, 1, 8]);
  assert.deepEqual(linesOf(end), [[4, X_TEXT, "I can't".length * CHAR], [9, X_TEXT, "I'm sorry".length * CHAR]], 'a line under the letters that the fourth and the ninth target share with a phrase');
  assert.deepEqual([columnOf(end, X_RULE).filter(([number]) => [4, 9].includes(number)).map(([, text]) => text), piecesOf(end, 3).map((entry) => entry.color)], [['kept', 'kept'], [INK]], 'and both are kept');
  const headers = (picture) => ['the output of the teacher', 'as shipped', 'by the rule'].map((text) => picture.written.find((entry) => entry.text === text)).map((entry) => [entry.x, entry.color]);
  assert.deepEqual([headers(end), headers(drawn(endOf('targets')))], [[[X_TEXT, DIM], [X_SHIPPED, RED], [X_RULE, GREEN]], [[X_TEXT, DIM], [X_SHIPPED, DIM], [X_RULE, DIM]]]);
});

test('the steps come in order: the outputs, what shipped, the phrases, the check row by row, and the two that only begin like a refusal', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shipped > 0) assert.ok(near(now.rows, 10), where);
    if (now.phrases > 0) assert.ok(near(now.shipped, 10), where);
    if (now.checked > 0) assert.equal(now.phrases, 1, where);
    if (now.near > 0) assert.ok(near(now.checked, 10), where);
    if (now.shippedLine > 0) assert.equal(now.near, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('targets'));
  assert.deepEqual([columnOf(first, X_NUM).length, columnOf(first, X_SHIPPED).length, columnOf(first, X_RULE).length, first.written.filter((entry) => entry.color === RED && inRows(entry)).length, linesOf(first).length], [10, 0, 0, 0, 0], 'at first the ten outputs, and no row has anything in red');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([columnOf(shipped, X_SHIPPED).length, columnOf(shipped, X_RULE).length, shipped.written.some((entry) => entry.text.startsWith('a refusal begins with'))], [10, 0, false]);
  // While the rule checks, a row gets its decision and its red words only when the check has reached it.
  const moment = beatOf('check').start + 0.5 + 1.6;
  const checking = drawn(moment);
  assert.ok(scene(moment).checked > 4.4 && scene(moment).checked < 4.5);
  assert.deepEqual([columnOf(checking, X_RULE).map(([number, text]) => [number, text]), [1, 4, 6].map((index) => piecesOf(checking, index).map((entry) => entry.color)), linesOf(checking).length],
    [[[1, 'kept'], [2, 'dropped'], [3, 'kept'], [4, 'kept'], [5, 'dropped']], [[RED, INK], [RED, INK], [INK]], 0], 'five rows are checked: the second and the fifth are dropped, and the seventh is not red yet');
  const checked = drawn(endOf('check'));
  assert.deepEqual([columnOf(checked, X_RULE).length, linesOf(checked).length, checked.written.filter((entry) => entry.y > 360 && entry.y < 420).length], [10, 0, 0]);
  assert.equal(linesOf(drawn(endOf('near'))).length, 2);
});

test('the final scene holds the rows, the columns, and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.shipped, end.phrases, end.checked, end.near, end.shippedLine, end.ruleLine, end.practiceLine], [10, 10, 1, 10, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.shipped, now.phrases, now.checked, now.near, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'measureText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['ten outputs of the teacher: what shipped trains on, and what the rule drops', 'a row is one target; the opening words in red are a refusal phrase', 'the output of the teacher', 'as shipped', 'by the rule',
    'as shipped: 10 targets to train on, 3 of them refusals', 'by the rule: 7 targets to train on, 3 dropped and counted under the phrase that each began with',
    'practice: a phrase at the start of any sentence counts; 4 of 12 targets are dropped, and 8 are left',
    'opening words that are a refusal phrase: the target is dropped', 'only begins like a phrase: kept']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'trained on').length, texts.filter((text) => text === 'kept').length, texts.filter((text) => text === 'dropped').length], [10, 7, 3]);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});
