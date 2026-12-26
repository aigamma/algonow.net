// The lesson animation must replay the real labels: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, teacher, cut, cutBothEnds, changed,
  X_ID, X0, CELL, PITCH, X_WHOLE, X_SEEN, rowY, cellX, W, H } from '../scenarios/label-the-text-the-student-will-see/visuals/seenTextModel.js';

const at = (relative) => new URL(`../scenarios/label-the-text-the-student-will-see/python/fixtures/${relative}`, import.meta.url);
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
const { limit: LIMIT, signs: SIGNS, tickets: TICKETS } = data;
const TEXTS = Object.fromEntries(TICKETS);
const CHANGED = ['t04', 't06', 't07', 't09', 't11'];
const WHOLE = { t01: 'cancel', t02: 'refund', t03: 'bug', t04: 'cancel', t05: 'question', t06: 'refund', t07: 'bug', t08: 'question', t09: 'cancel', t10: 'refund', t11: 'cancel', t12: 'bug' };
const DECIDES = { t01: 1, t02: 10, t03: 4, t04: 17, t05: null, t06: 19, t07: 18, t08: null, t09: 18, t10: 3, t11: 18, t12: 5 };
const INK = '#e9edf6', WORD = '#3a4560', GONE = '#1b2233', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The label of a text another way: the places of the words that hold a sign are looked up, and a sign counts when one of them can be seen. Nothing is cut.
function labelByPlaces(text, visible) {
  const words = text.split(' ').filter((word) => word !== '');
  for (const [sign, label] of SIGNS) {
    if (words.some((word, place) => word.toLowerCase().includes(sign) && visible(place, words.length))) return label;
  }
  return 'question';
}
const firstWords = (limit) => (place) => place < limit;
const bothEnds = (limit) => (place, count) => count <= limit || place < Math.floor(limit / 2) || place >= count - (limit - Math.floor(limit / 2));
// A context that writes down the text, the rectangles, and the outlines that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The boxes of the words of one row, from left to right: their colors.
const boxesOf = (picture, place) => picture.rects.filter((rect) => rect.w === CELL && rect.h === 12 && near(rect.y, rowY(place) + 4)).sort((one, other) => one.x - other.x);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(TICKETS.map(([ticket, text]) => teacher(text, SIGNS)), Object.values(WHOLE));
  assert.deepEqual(changed(TICKETS, LIMIT, SIGNS), CHANGED);
  assert.deepEqual(changed(TICKETS, LIMIT, SIGNS, cutBothEnds), ['t11']);
  for (const [ticket, text] of TICKETS) {
    for (const limit of [0, 6, 12, 13, 18, 26]) {
      assert.equal(teacher(cut(text, limit), SIGNS), labelByPlaces(text, firstWords(limit)), `${ticket} with its first ${limit} words`);
      assert.equal(teacher(cutBothEnds(text, limit), SIGNS), labelByPlaces(text, bothEnds(limit)), `${ticket} with ${limit} words from its two ends`);
    }
  }
  assert.deepEqual([cut('a b c d e', 3), cut('a b', 3), cut('  a   b  c ', 2), cut('a b c', 0), cut('', 4)], ['a b c', 'a b', 'a b', '', '']);
  assert.deepEqual([cutBothEnds('a b c d e f g h i j', 4), cutBothEnds('a b c', 4), cutBothEnds('a b c d e f g', 5), cutBothEnds('a b c', 0), cutBothEnds(' a  b c   d e ', 2)], ['a b i j', 'a b c', 'a b e f g', '', 'a e']);
  assert.deepEqual([teacher('I want a refund, or else I cancel', SIGNS), teacher('An ERROR again', SIGNS), teacher('a terror alert', SIGNS), teacher('', SIGNS)], ['cancel', 'bug', 'bug', 'question']);
  assert.deepEqual([0, 6, 12, 18, 20, 26].map((limit) => changed(TICKETS, limit, SIGNS).length), [10, 6, 5, 4, 0, 0]);
  assert.deepEqual([TICKETS.length, TICKETS[3][0], TEXTS.t04.split(' ').length], [12, 't04', 20], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'request', 'cut', 'shipped', 'rule', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 tickets, each drawn as a row of its words: from 9 words to 26', 'In 5 of them it stands near the end, after the story',
    'The student reads the first 12 words. Everything right of the line is cut off: 8 tickets are longer than that',
    '5 of 12 labels name a request that the student never sees', 'Those 5 tickets look like a question, and every label can be read from the cut text',
    '7 of 12 labels are the same both ways', '6 words from the start and 6 from the end. Then 1 label of 12 depends on words that the student never sees']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 tickets; the student reads the first 12 words of each', 't04     20     cancel               question           12 of 20 words, and not the request',
    't05     10     question             question           all of it', 'as shipped:  5 of 12 labels name something that the student never sees',
    "with the cut: every label can be read from the student's text; 5 tickets are known to need a longer look"]) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 tickets; the student reads 6 words from the start and 6 from the end', 'labels that depend on words the student never sees: 1', '  t11  from the whole text cancel, from the cut text question']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every ticket is a row of one box for each word, with the word of its request bright and the words past the cut dark', () => {
  const end = drawn(timeline.duration);
  TICKETS.forEach(([ticket, text], place) => {
    const boxes = boxesOf(end, place);
    const words = text.split(' ').length;
    assert.equal(boxes.length, words, `${ticket}: one box for each word`);
    boxes.forEach((box, word) => {
      assert.ok(near(box.x, cellX(word)), `${ticket}: box ${word} in its place`);
      assert.equal(box.color, DECIDES[ticket] === word ? INK : (word >= LIMIT ? GONE : WORD), `${ticket}: the color of box ${word}`);
    });
    const outline = end.outlines.filter((entry) => near(entry.y, rowY(place) + 2));
    if (CHANGED.includes(ticket)) assert.deepEqual(outline.map((entry) => [entry.x, entry.w, entry.h, entry.color]), [[cellX(DECIDES[ticket]) - 2, CELL + 4, 16, RED]], `${ticket}: its request is cut off`);
    else assert.equal(outline.length, 0, `${ticket}: no outline`);
  });
  assert.equal(end.outlines.filter((entry) => entry.y < 400).length, 5, 'five requests are cut off');
  assert.equal(PITCH, CELL + 2);
  assert.deepEqual([cellX(0), cellX(LIMIT)], [X0, X0 + LIMIT * PITCH]);
  // The line of the cut stands between the twelfth word and the thirteenth.
  const line = end.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 100);
  assert.deepEqual(line.map((rect) => rect.x), [cellX(LIMIT) - 2]);
  assert.ok(cellX(LIMIT - 1) + CELL <= line[0].x && line[0].x < cellX(LIMIT));
  // Before the cut is shown, no word is dark and no request has an outline.
  const before = drawn(endOf('request'));
  assert.ok(TICKETS.every(([ticket], place) => boxesOf(before, place).every((box, word) => box.color === (DECIDES[ticket] === word ? INK : WORD))));
  assert.equal(before.outlines.filter((entry) => entry.y < 400).length, 0);
  assert.equal(TICKETS.filter(([ticket], place) => boxesOf(before, place).some((box) => box.color === INK)).length, 10, 'ten tickets hold a request, and two ask a question');
  const first = drawn(endOf('intro'));
  assert.ok(TICKETS.every(([ticket], place) => boxesOf(first, place).every((box) => box.color === WORD)), 'at first every word is the same');
});

test('beside every row stand the label from the whole text and the label from the cut text', () => {
  const end = drawn(timeline.duration);
  TICKETS.forEach(([ticket, text], place) => {
    const isChanged = CHANGED.includes(ticket);
    const whole = end.written.filter((entry) => near(entry.x, X_WHOLE) && near(entry.y, rowY(place) + 14));
    const seen = end.written.filter((entry) => near(entry.x, X_SEEN) && near(entry.y, rowY(place) + 14));
    assert.deepEqual(whole.map((entry) => [entry.text, entry.color]), [[WHOLE[ticket], isChanged ? RED : INK]], `${ticket}: from the whole text`);
    assert.deepEqual(seen.map((entry) => [entry.text, entry.color]), [[isChanged ? 'question' : WHOLE[ticket], GREEN]], `${ticket}: from the cut text`);
    assert.ok(end.written.some((entry) => entry.text === ticket && near(entry.x, X_ID) && near(entry.y, rowY(place) + 14)), `${ticket}: named`);
    assert.equal(seen[0].text, labelByPlaces(text, firstWords(LIMIT)));
  });
});

test('the steps come in order: the words, the requests, the cut, the labels of the whole text, and then the labels of the cut text', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.requests > 0) assert.ok(near(now.listed, 12), where);
    if (now.cutLine > 0) assert.ok(near(now.requests, 12), where);
    if (now.wholeRows > 0) assert.equal(now.cutLine, 1, where);
    if (now.seenRows > 0) assert.ok(near(now.wholeRows, 12) && now.shippedLine === 1, `every label of the whole text is written before one of the cut text ${where}`);
    if (now.shippedLine > 0) assert.ok(near(now.wholeRows, 12), where);
    if (now.ruleLine > 0) assert.ok(near(now.seenRows, 12), where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(shipped.written.some((entry) => near(entry.x, X_WHOLE) && entry.text === 'cancel') && !shipped.written.some((entry) => near(entry.x, X_SEEN)), 'no label of the cut text while what shipped is told');
  assert.ok(!shipped.written.some((entry) => entry.text.startsWith('cut first')), 'and its line is not written yet');
  const cutScene = drawn(endOf('cut'));
  assert.ok(!cutScene.written.some((entry) => near(entry.x, X_WHOLE)), 'the cut is shown before any label');
});

test('the final scene holds every row, both counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.requests, end.cutLine, end.wholeRows, end.seenRows, end.shippedLine, end.ruleLine, end.practiceLine, end.limit], [12, 12, 1, 12, 12, 1, 1, 1, 12]);
  assert.deepEqual([end.changed, end.practice], [CHANGED, { head: 6, tail: 6, changed: ['t11'] }]);
  assert.deepEqual(end.tickets.map((ticket) => [ticket.ticket, ticket.words, ticket.decides]), TICKETS.map(([ticket, text]) => [ticket, text.split(' ').length, DECIDES[ticket]]));
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, now.requests, now.cutLine, now.wholeRows, now.seenRows, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve tickets word by word: what the teacher labels, and what the student sees', 'the words of each ticket', 'from the whole text', 'from the cut text', '12 words',
    'as shipped, labeled from the whole text: 5 of 12 labels name a request that the student never sees',
    "cut first, then labeled: every label can be read from the student's text, and 5 tickets are known to need a longer look",
    'practice: with 6 words from the start and 6 from the end, 1 label of 12 depends on unseen words',
    'a word', 'the word that carries the request', 'a request that is cut off']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === 'question').length, 2 + 7, 'two questions from the whole text, and seven from the cut text');
});
