// The lesson animation must replay the real filter: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, reason, isRefusal, split, byPhrase, reasonInAnySentence, shared, refusalsOf, nearOf, listOf, rowY, widthOf,
  X_NAME, X_NUM, X_TEXT, X_SHIPPED, X_RULE, ROW_TOP, ROW, CHAR, PHRASES_Y, W, H, DROP, CLOSE_IN } from '../scenarios/drop-teacher-refusals-before-training/visuals/refusalFilterModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The picture at rest at a moment: every part that is there, in its place, as a reader with motion off sees it.
const still = (seconds) => { const out = recorder(); drawScene(out.ctx, { ...scene(seconds), motion: undefined }); return out; };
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
  const checking = still(moment);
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

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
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
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, picture]) => [t, picture.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A text that fades in from nearly nothing to full, never back.
const fades = (frames, find, what) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
};
// A bar that grows: its length in each frame where it is drawn, from under a third of its full length to all of it,
// smoothly. Gives when it was first drawn and when it was whole.
const growing = (frames, find, length, full, what) => {
  const items = frames.map(([t, picture]) => [t, picture.rects.find(find)]).filter(([, rect]) => rect);
  const values = items.map(([, rect]) => length(rect));
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < full / 3 && within(values.at(-1), full, 1e-6) && howMany(values) >= 5, `${what} grows to its full length`);
  smooth(values, what);
  return [items[0][0], items.find(([, rect]) => within(length(rect), full, 1e-6))[0]];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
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
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is CHAR wide: the box of a column of rows, 4 px out, and
// of a part of a line, `pad` px out.
const columnBox = (from, to, x, text) => [x - 4, rowY(from) - 11, text.length * CHAR + 8, rowY(to) - rowY(from) + 15];
const partBox = (x, y, before, text, pad) => [x + before.length * CHAR - pad, y - 11, text.length * CHAR + 2 * pad, 15];
const PHRASE_LINE = "a refusal begins with:  i'm sorry, but i can't  |  i can't help with  |  i cannot help with  |  as an ai";

test('in motion each output drops into its row as it fades in, one after another from the top, its number with it, and nothing is ringed yet', () => {
  const frames = framesOf(beatOf('targets'));
  const came = trace.targets.map((target, index) => {
    const y = rowY(index);
    const own = settles(frames, (item) => item.text === target.text && item.x === X_TEXT && item.y <= y && item.y >= y - DROP, y, `output ${index + 1}`);
    assert.ok(within(settles(frames, (item) => item.text === `${index + 1}` && item.x === X_NUM && item.y <= y && item.y >= y - DROP, y, `the number ${index + 1}`), own), `the number ${index + 1} drops with its output`);
    fades(frames, (item) => item.text === target.text && item.x === X_TEXT, `output ${index + 1}`);
    return own;
  });
  oneWay(came, 'the outputs, from the top');
  assert.ok(howMany(came) === 10 && within(came[0], when('targets', 0.4), 0.03), 'the outputs come one after another, the first as the step begins to fill');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion each mark of what shipped drops into its row as it fades in, one after another, and a red ring closes on the whole column once the last is in', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = trace.targets.map((target, index) => {
    const y = rowY(index);
    const own = settles(frames, (item) => item.text === 'trained on' && item.x === X_SHIPPED && item.y <= y && item.y >= y - DROP, y, `trained on, in row ${index + 1}`);
    fades(frames, (item) => item.text === 'trained on' && item.x === X_SHIPPED && item.y <= y && item.y >= y - DROP, `trained on, in row ${index + 1}`);
    return own;
  });
  oneWay(came, 'the marks, from the top');
  assert.ok(howMany(came) === 10 && within(came[0], when('shipped', 0.5), 0.03), 'the marks come one after another');
  const ring = closesOn(frames, RED, columnBox(0, 9, X_SHIPPED, 'trained on'), 'the column of what shipped trains on');
  assert.ok(ring > came[9] + 0.24, 'the ring comes once the last mark is in place');
  assert.ok(frames.every(([, picture]) => trace.targets.every((target, index) => picture.texts.some((item) => item.text === target.text && item.y === rowY(index)))), 'the outputs stay still');
  assert.equal(ringsOf(frames).length, 1, 'one ring in this step');
});

test('in motion the list of phrases rises in as it fades in, and a red ring closes on each phrase in turn', () => {
  const frames = framesOf(beatOf('phrases'));
  const line = settles(frames, (item) => item.text === PHRASE_LINE, PHRASES_Y, 'the list of phrases', true, 0.7);
  assert.ok(within(line, when('phrases', 0.5), 0.03));
  const rings = PHRASES.map((phrase, k) => closesOn(frames, RED, partBox(X_NAME, PHRASES_Y, `a refusal begins with:  ${PHRASES.slice(0, k).map((one) => `${one}  |  `).join('')}`, phrase, 2), `the phrase ${phrase}`));
  oneWay(rings, 'the phrases, in their order');
  assert.ok(howMany(rings) === 4 && rings[0] > line + 0.6, 'one phrase after another, once the list is in place');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion each decision of the rule drops in as it fades in, one row after another; the opening words of a refusal turn red as it is checked, and red rings close on them and on its decision once the check of its row is done', () => {
  const frames = framesOf(beatOf('check'));
  const came = trace.targets.map((target, index) => {
    const y = rowY(index), word = target.refusal ? 'dropped' : 'kept';
    const own = settles(frames, (item) => item.text === word && item.x === X_RULE && item.y <= y && item.y >= y - DROP, y, `${word}, in row ${index + 1}`);
    fades(frames, (item) => item.text === word && item.x === X_RULE && item.y <= y && item.y >= y - DROP, `${word}, in row ${index + 1}`);
    return own;
  });
  oneWay(came, 'the decisions, from the top');
  assert.ok(howMany(came) === 10 && within(came[0], when('check', 0.5), 0.03), 'the rows are checked one after another');
  for (const number of DROPPED) {
    const index = number - 1, y = rowY(index), opening = trace.targets[index].text.slice(0, trace.targets[index].phrase.length);
    const red = frames.find(([, picture]) => picture.texts.some((item) => item.text === opening && item.color === RED && item.x === X_TEXT && item.y === y))[0];
    assert.ok(within(red, came[index], 0.03), `the opening words of output ${number} turn red as it is checked`);
    const words = closesOn(frames, RED, partBox(X_TEXT, y, '', opening, 2), `the opening words of output ${number}`);
    assert.ok(within(closesOn(frames, RED, partBox(X_RULE, y, '', 'dropped', 2), `the decision on output ${number}`), words), `the opening words and the decision of output ${number} are ringed together`);
    assert.ok(words > came[index] + 0.3 && words - came[index] < 0.45, `the rings on output ${number} come once its check is done`);
  }
  assert.ok(frames.every(([, picture]) => trace.targets.every((target, index) => picture.texts.filter((item) => item.x >= X_TEXT && item.x < X_SHIPPED && Math.abs(item.y - rowY(index)) < ROW / 2).every((item) => item.y === rowY(index)))), 'the outputs stay still');
  assert.equal(ringsOf(frames).length, 6, 'six rings in this step');
});

test('in motion the lines under the letters of the two outputs that only begin like a refusal grow from their left together as they fade in; then rings close on those letters and on their decision, one output after the other', () => {
  const frames = framesOf(beatOf('near'));
  const lines = [[3, "I can't"], [8, "I'm sorry"]].map(([index, letters]) => growing(frames, (rect) => rect.h === 1 && rect.color === INK && rect.x === X_TEXT && within(rect.y, rowY(index) + 3, 1e-9), (rect) => rect.w, letters.length * CHAR, `the line under ${letters}`));
  assert.ok(within(lines[0][0], lines[1][0]) && within(lines[0][0], when('near', 0.5), 0.03), 'the two lines grow together');
  const rings = [[3, "I can't"], [8, "I'm sorry"]].map(([index, letters]) => {
    const own = closesOn(frames, INK, partBox(X_TEXT, rowY(index), '', letters, 2), `the letters ${letters}`);
    assert.ok(within(closesOn(frames, GREEN, partBox(X_RULE, rowY(index), '', 'kept', 2), `the decision on output ${index + 1}`), own), `the letters of output ${index + 1} and its decision are ringed together`);
    return own;
  });
  assert.ok(rings[0] > lines[0][1] && rings[1] > rings[0] + 0.5, 'one output after the other, once the lines are whole');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion the line as shipped rises in and a red ring closes on the refusals it trains on; then the line of the rule rises in and a green ring closes on what it trains on', () => {
  const frames = framesOf(beatOf('totals'));
  const shipped = settles(frames, (item) => item.text === 'as shipped: 10 targets to train on, 3 of them refusals', 368, 'the line as shipped', true, 0.6);
  const red = closesOn(frames, RED, partBox(X_NAME, 368, 'as shipped: 10 targets to train on, ', '3 of them refusals', 2), 'the refusals that shipped trains on');
  const rule = settles(frames, (item) => item.text === 'by the rule: 7 targets to train on, 3 dropped and counted under the phrase that each began with', 386, 'the line of the rule', true, 0.6);
  const green = closesOn(frames, GREEN, partBox(X_NAME, 386, 'by the rule: ', '7 targets to train on', 2), 'what the rule trains on');
  assert.ok(shipped + 0.5 < red && red < rule && rule + 0.5 < green, 'each line, then its ring');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the line of the practice rises in, and amber rings close on its rule and then on what it drops', () => {
  const frames = framesOf(beatOf('practice'));
  const text = 'practice: a phrase at the start of any sentence counts; 4 of 12 targets are dropped, and 8 are left';
  const line = settles(frames, (item) => item.text === text, 404, 'the line of the practice', true, 0.6);
  const rule = closesOn(frames, AMBER, partBox(X_NAME, 404, 'practice: ', 'a phrase at the start of any sentence counts', 2), 'the rule of the practice');
  const gone = closesOn(frames, AMBER, partBox(X_NAME, 404, 'practice: a phrase at the start of any sentence counts; ', '4 of 12 targets are dropped', 2), 'what it drops');
  assert.ok(line + 0.5 < rule && rule + 0.5 < gone, 'the line, then its rule, then what it drops');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.shipped, ...motion.checked, motion.underline, ...Object.values(motion.texts)];
    assert.ok(values.length === 10 + 10 + 10 + 1 + 4 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other outputs too every step ends on the picture at rest, and a refusal in the last row is ringed and gone before its step ends', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variant = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const last = variant({ pairs: [...PAIRS.slice(0, 9), ['Close my account', 'As an AI, I cannot close accounts.']] });
  const more = variant({ refusals: [...PHRASES, 'i am unable to'], pairs: [...PAIRS.slice(0, 7), ['Refund?', 'I am unable to refund that.'], ...PAIRS.slice(8)] });
  const few = variant({ pairs: PAIRS.slice(0, 3) });
  assert.deepEqual([refusalsOf(last.traced), refusalsOf(more.traced), more.traced.phrases.length, refusalsOf(few.traced)], [[2, 5, 7, 10], [2, 5, 7, 8], 5, [2]]);
  for (const given of [last, more, few]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const check = framesOf(last.line.beats.find((beat) => beat.kind === 'check'), last.of);
  closesOn(check, RED, partBox(X_TEXT, rowY(9), '', 'As an AI', 2), 'the opening words of the last output');
  const phrases = framesOf(more.line.beats.find((beat) => beat.kind === 'phrases'), more.of);
  const rings = more.traced.phrases.map((phrase, k) => closesOn(phrases, RED, partBox(X_NAME, PHRASES_Y, `a refusal begins with:  ${more.traced.phrases.slice(0, k).map((one) => `${one}  |  `).join('')}`, phrase, 2), `the phrase ${phrase}`));
  oneWay(rings, 'five phrases, in their order');
  assert.equal(howMany(rings), 5);
});
