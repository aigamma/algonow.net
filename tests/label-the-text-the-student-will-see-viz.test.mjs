// The lesson animation must replay the real labels: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, teacher, cut, cutBothEnds, changed,
  X_ID, X0, CELL, PITCH, X_WHOLE, X_SEEN, rowY, cellX, W, H, DROP, CLOSE_IN, linesOf, unease, widthOf, CHAR } from '../scenarios/label-the-text-the-student-will-see/visuals/seenTextModel.js';
import { ease } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/label-the-text-the-student-will-see/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText', 'strokeRect'], 'at rest nothing but boxes, texts and outlines');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke', 'strokeRect'], 'in motion the rings are drawn too, each measured where the canvas can measure');
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve tickets word by word: what the teacher labels, and what the student sees', 'the words of each ticket', 'from the whole text', 'from the cut text', '12 words',
    'as shipped, labeled from the whole text: 5 of 12 labels name a request that the student never sees',
    "cut first, then labeled: every label can be read from the student's text, and 5 tickets are known to need a longer look",
    'practice: with 6 words from the start and 6 from the end, 1 label of 12 depends on unseen words',
    'a word', 'the word that carries the request', 'a request that is cut off']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === 'question').length, 2 + 7, 'two questions from the whole text, and seven from the cut text');
});

// ---------------------------------------------------------------- motion

const DIM = '#9aa5bd', AMBER = '#f0b94b';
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
// One part through the moments of a step: when it is drawn, and how.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there `soon` seconds after coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], soon, 0.03), `${what} is in place ${soon} seconds after coming in, no sooner and no later`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A box, `high` high and in `color`, whose left edge is at (x, y), however wide it has grown.
const boxAt = (x, y, high, color) => (picture) => picture.rects.find((rect) => within(rect.x, x, 1e-6) && within(rect.y, y, 1e-6) && rect.h === high && rect.color === color);
// A box that grows from its left edge to its full width with an eased run, in `soon` seconds, no faster and no slower;
// gives when it was first drawn.
const grows = (items, wide, what, soon = 0.2) => {
  const widths = items.map(([, item]) => item.w);
  assert.ok(widths.length > 0, `${what} is drawn`);
  oneWay(widths, what);
  assert.ok(howMany(widths) >= 5 && widths[0] < wide * 0.1 && within(widths.at(-1), wide), `${what} grows from its left edge to its full width`);
  smooth(widths, what);
  assert.ok(within(items.find(([, item]) => within(item.w, wide))[0] - items[0][0], soon, 0.03), `${what} grows in ${soon} seconds`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out in 0.3 seconds, and then fades in 0.4 more; gives when it came.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings of a step, each counted once: by its colour and its middle.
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
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot; the box of `count` words of a row
// from the word `from`, `pad` px out; and the box of the outline of a request, 2 px out.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const wordsBox = (place, from, count, pad = 2) => [cellX(from) - pad, rowY(place) + 4 - pad, (count - 1) * PITCH + CELL + 2 * pad, 12 + 2 * pad];
const outlineBox = (place, word) => [cellX(word) - 4, rowY(place), CELL + 8, 20];
// When the end of the line of the cut passes the middle of the boxes of a row, worked out here by halving: the line
// is 22 px for each of `rows` rows and 4 more long, from 4 px over the first row, and it grows with an eased run of
// 0.8 seconds from half a second into its step.
const passAt = (place, rows = 12) => {
  const share = (22 * place + 14) / (22 * rows + 4);
  let low = 0, high = 1;
  for (let k = 0; k < 60; k += 1) { const middle = (low + high) / 2; if (ease(middle) < share) low = middle; else high = middle; }
  return 0.5 + 0.8 * high;
};
const OLD = 'as shipped, labeled from the whole text: 5 of 12 labels name a request that the student never sees';
const NEW = "cut first, then labeled: every label can be read from the student's text, and 5 tickets are known to need a longer look";
const PRACTICE = 'practice: with 6 words from the start and 6 from the end, 1 label of 12 depends on unseen words';
// Worked out here by hand: each ticket whose request stands past the twelfth word, as [place, word]; the tickets on
// whose labels both ways agree; and the tickets longer than twelve words, as [place, words].
const OUTLINED = [[3, 17], [5, 19], [6, 18], [8, 18], [10, 18]];
const SAME = [0, 1, 2, 4, 7, 9, 11];
const LONGER = [[1, 15], [2, 14], [3, 20], [5, 22], [6, 19], [8, 22], [9, 13], [10, 26]];

test('in motion the tickets come one after another, 0.15 seconds apart: the name of each drops into place, and the box of each of its words grows in from its left, one word every 0.04 seconds; white rings close on the rows with the fewest words, and then on the row with the most', () => {
  const moments = momentsOf(beatOf('intro'));
  const when = (seconds) => beatOf('intro').start + seconds;
  expected.tickets.forEach((ticket, place) => {
    const y = rowY(place), base = 0.4 + 1.8 * place / 12;
    assert.ok(within(settlesOn(track(moments, textOf(ticket.ticket, X_ID, y + 14)), y + 14, `the name of ${ticket.ticket}`), when(base), 0.03), `${ticket.ticket} comes ${base.toFixed(2)} seconds into the step`);
    for (let word = 0; word < ticket.words; word += 1)
      assert.ok(within(grows(track(moments, boxAt(cellX(word), y + 4, 12, WORD)), CELL, `word ${word + 1} of ${ticket.ticket}`), when(base + 0.04 * word), 0.03), `word ${word + 1} of ${ticket.ticket} comes after the one before it`);
  });
  assert.ok(moments.every(([, picture]) => picture.rects.every((rect) => rect.y > 430 || rect.h !== 12 || rect.color === WORD) && picture.strokes.every((stroke) => stroke.y > 430)), 'no word is lit or dark yet, and no request is outlined');
  const fewest = [7, 11].map((place) => closesOn(moments, INK, wordsBox(place, 0, 9, 3), `the nine words of ${expected.tickets[place].ticket}`));
  const most = closesOn(moments, INK, wordsBox(10, 0, 26, 3), 'the twenty six words of t11');
  assert.ok(fewest.every((came) => within(came, when(2.9), 0.03)) && within(most, when(3.3), 0.03), 'the fewest words first, and then the most');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the word that carries the request of each ticket lights from its left as the ticket is counted in, 0.15 seconds apart, over a box that stays whole; white rings close on the five requests that stand past the twelfth word, one after another', () => {
  const moments = momentsOf(beatOf('request'));
  const when = (seconds) => beatOf('request').start + seconds;
  expected.tickets.forEach((ticket, place) => {
    const y = rowY(place);
    if (ticket.decides === null) {
      assert.ok(moments.every(([, picture]) => !picture.rects.some((rect) => rect.color === INK && rect.h === 12 && within(rect.y, y + 4))), `${ticket.ticket} holds no request`);
      return;
    }
    assert.ok(within(grows(track(moments, boxAt(cellX(ticket.decides), y + 4, 12, INK)), CELL, `the request of ${ticket.ticket}`), when(0.6 + 1.8 * place / 12), 0.03), `the request of ${ticket.ticket} lights as the ticket is counted in`);
  });
  assert.ok(moments.every(([, picture]) => expected.tickets.every((ticket, place) => boxesOf(picture, place).length === ticket.words)), 'every word keeps its whole box as the request lights over it');
  assert.ok(moments.every(([, picture]) => picture.rects.filter((rect) => rect.h === 12 && rect.y < 430).every((rect) => rect.color === INK || rect.color === WORD) && picture.strokes.every((stroke) => stroke.y > 430)), 'nothing is dark or outlined before the cut');
  const rung = OUTLINED.map(([place, word]) => closesOn(moments, INK, wordsBox(place, word, 1), `the request of ${expected.tickets[place].ticket}`));
  assert.ok(rung.every((came, k) => within(came, when(2.7 + 0.2 * k), 0.03)), 'one after another, once every request is lit');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the line of the cut grows down from its top as it fades in; the words past it go dark row by row as its end passes the middle of the row, and there the outline of each request that is cut off closes in; its label drops in under it once it is down; white rings close on the words cut off from each ticket longer than twelve words, one ticket after another', () => {
  const moments = momentsOf(beatOf('cut'));
  const when = (seconds) => beatOf('cut').start + seconds;
  const lineOf = (picture) => picture.rects.find((rect) => rect.w === 1 && rect.color === INK && within(rect.x, cellX(12) - 2, 1e-6) && within(rect.y, 78, 1e-6));
  const line = track(moments, lineOf);
  const heights = line.map(([, rect]) => rect.h);
  oneWay(heights, 'the line of the cut');
  assert.ok(howMany(heights) >= 5 && heights[0] < 268 * 0.05 && within(heights.at(-1), 268), 'the line grows down to the foot of the last row');
  smooth(heights, 'the line of the cut');
  assert.ok(within(line[0][0], when(0.5), 0.03) && within(line.find(([, rect]) => within(rect.h, 268))[0] - line[0][0], 0.8, 0.03), 'the line grows in 0.8 seconds from half a second into the step');
  const alphas = line.map(([, rect]) => rect.alpha);
  oneWay(alphas, 'the line of the cut, fading in');
  assert.ok(alphas[0] < 0.1 && alphas.at(-1) === 1, 'the line fades in as it grows');
  assert.ok(within(settlesOn(track(moments, textOf('12 words', cellX(12) - 2, 362)), 362, 'the label of the cut'), when(1.3), 0.03), 'the label comes once the line is down');
  // At every moment a row is dark past the cut exactly when the end of the line has passed the middle of its boxes.
  moments.forEach(([t, picture]) => {
    const drawnLine = lineOf(picture);
    LONGER.forEach(([place, words]) => {
      const due = Boolean(drawnLine) && 78 + drawnLine.h >= rowY(place) + 10;
      const dark = boxesOf(picture, place).filter((box) => box.x >= cellX(12) && box.color === GONE).length;
      const lit = OUTLINED.some(([one]) => one === place) ? 1 : 0;
      assert.equal(dark, due ? words - 12 - lit : 0, `${expected.tickets[place].ticket} at ${t.toFixed(2)}`);
    });
  });
  LONGER.forEach(([place]) => assert.ok(within(track(moments, (picture) => boxesOf(picture, place).find((box) => box.color === GONE))[0][0], when(passAt(place)), 0.025), `${expected.tickets[place].ticket} goes dark as the line passes it`));
  // The outline of each request that is cut off closes in from 6 px out in 0.3 seconds as it fades in, from the moment
  // the line passes its row, and stays.
  OUTLINED.forEach(([place, word]) => {
    const what = `the outline of the request of ${expected.tickets[place].ticket}`;
    const items = track(moments, (picture) => picture.strokes.find((stroke) => stroke.color === RED && stroke.y < 430 && within(stroke.x + stroke.w / 2, cellX(word) + CELL / 2, 1e-6) && within(stroke.y + stroke.h / 2, rowY(place) + 10, 1e-6)));
    const widths = items.map(([, stroke]) => stroke.w);
    oneWay(widths.map((w) => -w), what);
    assert.ok(howMany(widths) >= 5 && within(widths[0], CELL + 4 + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), CELL + 4) && within(items.at(-1)[1].h, 16), `${what} closes in on the request`);
    smooth(widths.map((w) => -w), what);
    assert.ok(within(items[0][0], when(passAt(place)), 0.025) && within(items.find(([, stroke]) => within(stroke.w, CELL + 4))[0] - items[0][0], 0.29, 0.03), `${what} comes as the line passes, and closes in 0.3 seconds`);
    const fading = items.map(([, stroke]) => stroke.alpha);
    oneWay(fading, `${what}, fading in`);
    assert.ok(fading[0] < 0.2 && fading.at(-1) === 1, `${what} fades in as it closes, and stays`);
  });
  const rung = LONGER.map(([place, words]) => closesOn(moments, INK, wordsBox(place, 12, words - 12, 3), `the words cut off from ${expected.tickets[place].ticket}`));
  assert.ok(rung.every((came, k) => within(came, when(2.0 + 0.2 * k), 0.03)), 'one ticket after another, once the line is down');
  assert.equal(ringsOf(moments).length, 8, 'eight rings in this step');
});

test('in motion the head of the labels of the whole text drops into place, and each label drops in as it is counted in, a sixth of a second apart; a red ring closes on each label that names a request the student never sees as it lands; the line as shipped rises in, and a red ring closes on how many such labels there are', () => {
  const moments = momentsOf(beatOf('shipped'));
  const when = (seconds) => beatOf('shipped').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf('from the whole text', X_WHOLE, 66)), 66, 'the head of the labels of the whole text'), when(0.6), 0.03), 'the head comes with the first label');
  expected.tickets.forEach((ticket, place) => assert.ok(within(settlesOn(track(moments, textOf(ticket.whole, X_WHOLE, rowY(place) + 14)), rowY(place) + 14, `the label of ${ticket.ticket} from the whole text`), when(0.6 + 2.0 * place / 12), 0.03), `the label of ${ticket.ticket} comes as it is counted in`));
  assert.ok(within(settlesOn(track(moments, textOf(OLD, X_ID, 384, true)), 384, 'the line as shipped', true, 0.5), when(3.2), 0.03), 'the line comes once every label is in');
  const rung = OUTLINED.map(([place]) => closesOn(moments, RED, partBox(X_WHOLE, rowY(place) + 14, '', expected.tickets[place].whole), `the label of ${expected.tickets[place].ticket} from the whole text`));
  assert.ok(rung.every((came, k) => within(came, when(0.6 + 2.0 * OUTLINED[k][0] / 12 + 0.4), 0.03)), 'each red label is rung as it lands');
  assert.ok(within(closesOn(moments, RED, partBox(X_ID, 384, 'as shipped, labeled from the whole text: ', '5 of 12 labels'), 'how many labels name a request that the student never sees'), when(3.8), 0.03), 'then how many there are');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the head of the labels of the cut text drops into place, and each label drops in as it is counted in; a green ring closes on the label of each of the five tickets from the cut text as it lands; the line of the rule rises in, and a green ring closes on its words that every label can be read', () => {
  const moments = momentsOf(beatOf('rule'));
  const when = (seconds) => beatOf('rule').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf('from the cut text', X_SEEN, 66)), 66, 'the head of the labels of the cut text'), when(0.6), 0.03), 'the head comes with the first label');
  expected.tickets.forEach((ticket, place) => assert.ok(within(settlesOn(track(moments, textOf(ticket.seen, X_SEEN, rowY(place) + 14)), rowY(place) + 14, `the label of ${ticket.ticket} from the cut text`), when(0.6 + 2.0 * place / 12), 0.03), `the label of ${ticket.ticket} comes as it is counted in`));
  assert.ok(within(settlesOn(track(moments, textOf(NEW, X_ID, 402, true)), 402, 'the line of the rule', true, 0.5), when(3.2), 0.03), 'the line comes once every label is in');
  const rung = OUTLINED.map(([place]) => closesOn(moments, GREEN, partBox(X_SEEN, rowY(place) + 14, '', 'question'), `the label of ${expected.tickets[place].ticket} from the cut text`));
  assert.ok(rung.every((came, k) => within(came, when(0.6 + 2.0 * OUTLINED[k][0] / 12 + 0.4), 0.03)), 'each of the five is rung as it lands');
  assert.ok(within(closesOn(moments, GREEN, partBox(X_ID, 402, 'cut first, then labeled: ', "every label can be read from the student's text"), 'that every label can be read'), when(3.8), 0.03), 'then that every label can be read');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion nothing moves in the totals but the rings: white rings close on the two labels of each ticket on which they agree, one ticket after another, and then red rings on the outline of each request that is cut off', () => {
  const moments = momentsOf(beatOf('totals'));
  const when = (seconds) => beatOf('totals').start + seconds;
  const standing = (picture) => JSON.stringify([picture.rects, picture.strokes, picture.texts]);
  const rest = standing(restingAt(endOf('totals')));
  assert.ok(moments.every(([, picture]) => standing(picture) === rest), 'every box, outline and text stands still');
  const agree = SAME.map((place) => closesOn(moments, INK, [X_WHOLE - 2, rowY(place) + 14 - 11, X_SEEN - X_WHOLE + [...expected.tickets[place].seen].length * 6.3 + 4, 15], `the two labels of ${expected.tickets[place].ticket}`));
  assert.ok(agree.every((came, k) => within(came, when(0.4 + 0.2 * k), 0.03)), 'the seven that agree, one after another');
  const lost = OUTLINED.map(([place, word]) => closesOn(moments, RED, outlineBox(place, word), `the request of ${expected.tickets[place].ticket}, cut off`));
  assert.ok(lost.every((came, k) => within(came, when(2.2 + 0.3 * k), 0.03)), 'then the five requests that are cut off');
  assert.equal(ringsOf(moments).length, 12, 'twelve rings in this step');
});

test('in motion the line of the practice variation rises in; amber rings close on the words that the student reads, on how many labels still depend on unseen words, and on the request of that ticket', () => {
  const moments = momentsOf(beatOf('practice'));
  const when = (seconds) => beatOf('practice').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf(PRACTICE, X_ID, 420, true)), 420, 'the line of the practice variation', true, 0.5), when(0.6), 0.03), 'the line comes 0.6 seconds into the step');
  const read = closesOn(moments, AMBER, partBox(X_ID, 420, 'practice: ', 'with 6 words from the start and 6 from the end'), 'the words that the student reads');
  const count = closesOn(moments, AMBER, partBox(X_ID, 420, 'practice: with 6 words from the start and 6 from the end, ', '1 label of 12'), 'how many labels depend on unseen words');
  const request = closesOn(moments, AMBER, outlineBox(10, 18), 'the request of t11');
  assert.ok(within(read, when(1.3), 0.03) && within(count, when(1.9), 0.03) && within(request, when(2.5), 0.03), 'one after another');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.ids, ...motion.cells.flat(), ...motion.lit, motion.line, ...motion.past, ...motion.outline, motion.words, ...motion.whole, ...motion.seen, ...Object.values(motion.heads), ...Object.values(motion.texts)];
    assert.ok(values.length === 12 + 191 + 12 + 1 + 12 + 12 + 1 + 12 + 12 + 2 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, lines.shipped.join(''), lines.rule.join(''), lines.practice.join('')],
    [{ shipped: ['as shipped, labeled from the whole text: ', '5 of 12 labels', ' name a request that the student never sees'], rule: ['cut first, then labeled: ', "every label can be read from the student's text", ', and 5 tickets are known to need a longer look'],
      practice: ['practice: ', 'with 6 words from the start and 6 from the end', ', ', '1 label of 12', ' depends on unseen words'] }, OLD, NEW, PRACTICE], 'the pieces that the rings point into make up the lines that are drawn');
  // unease undoes the eased run: at its two ends exactly, and between them against halving, on both of its halves (so
  // near its ends the run is too flat for halving to find the place in floating point).
  assert.deepEqual([unease(0), unease(1)], [0, 1], 'the ends of the run');
  for (const share of [0.01, 0.2, 0.49, 0.5, 0.51, 0.8, 0.99]) {
    let low = 0, high = 1;
    for (let k = 0; k < 60; k += 1) { const middle = (low + high) / 2; if (ease(middle) < share) low = middle; else high = middle; }
    assert.ok(within(unease(share), high, 1e-9) && within(ease(unease(share)), share, 1e-9), `unease of ${share}`);
  }
  assert.deepEqual([widthOf({ measureText: () => ({ width: 42 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc')], [42, 3 * 6.3], 'a width where the canvas can measure, and where it cannot');
});

test('for other inputs too every step ends on the picture at rest, and the motion follows the tickets: a cut of six words, of eighteen (where three requests are the first word cut off), of twenty, of twenty six, two tickets, and one', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const variants = { six: other({ limit: 6 }), eighteen: other({ limit: 18 }), twenty: other({ limit: 20 }), all: other({ limit: 26 }), two: other({ tickets: TICKETS.slice(3, 5) }), one: other({ tickets: TICKETS.slice(10, 11) }) };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring, text and box inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H && path.box.every(Number.isFinite), `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
      drawnThen.rects.forEach((rect) => assert.ok(rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 0 && rect.y + rect.h <= H, `a box inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    six: [3, 6, 12, 7, 7, 12, 2 + 6], eighteen: [3, 4, 5, 5, 5, 12, 2], twenty: [3, 0, 3, 1, 1, 12, 2], all: [3, 0, 0, 1, 1, 12, 2], two: [2, 1, 1, 2, 2, 2, 2], one: [1, 1, 1, 2, 2, 1, 3] });
  const { six, twenty, two, one } = variants;
  // A cut of six words: the line stands after the sixth word, the rows go dark as it passes, and the request of t02 is
  // cut off; with three words from each end the practice cut hides the requests of t03, t10 and t12 too, which stand
  // before the cut and have no outline: their boxes are rung.
  const sixCut = stepOf(six, 'cut');
  assert.ok(track(sixCut, (picture) => picture.rects.find((rect) => rect.w === 1 && rect.color === INK && within(rect.x, cellX(6) - 2, 1e-6) && rect.h > 0)).length > 0
    && within(track(sixCut, (picture) => boxesOf(picture, 1).find((box) => box.color === GONE))[0][0], atIn(six, 'cut', passAt(1)), 0.025)
    && within(track(sixCut, (picture) => picture.strokes.find((stroke) => stroke.color === RED && stroke.y < 430 && within(stroke.y + stroke.h / 2, rowY(1) + 10, 1e-6)))[0][0], atIn(six, 'cut', passAt(1)), 0.025), 'a cut of six words');
  const sixPractice = stepOf(six, 'practice');
  assert.deepEqual(six.traced.practice.changed, ['t02', 't03', 't09', 't10', 't11', 't12'], 'the practice cut of three and three words');
  assert.ok([[1, 10, true], [2, 4, false], [8, 18, true], [9, 3, false], [10, 18, true], [11, 5, false]].every(([place, word, past], k) => within(closesOn(sixPractice, AMBER, past ? outlineBox(place, word) : wordsBox(place, word, 1), `the request of ${TICKETS[place][0]} in the practice cut`), atIn(six, 'practice', 2.5 + 0.8 * k / 5), 0.03)), 'every request that the practice cut hides');
  // A cut of twenty words: no request is cut off, so nothing is rung in red, and the twelve tickets agree.
  assert.ok(['request', 'totals'].every((kind) => stepOf(twenty, kind).every(([, drawnThen]) => drawnThen.paths.every((path) => path.color !== RED))) && within(closesOn(stepOf(twenty, 'totals'), INK, [X_WHOLE - 2, rowY(11) + 3, X_SEEN - X_WHOLE + 3 * 6.3 + 4, 15], 'the two labels of t12'), atIn(twenty, 'totals', 1.6), 0.03), 'a cut of twenty words');
  // Two tickets: they come 0.9 seconds apart, and the line, two rows long, passes them later in its run.
  const twoIntro = stepOf(two, 'intro'), twoCut = stepOf(two, 'cut');
  assert.ok(within(settlesOn(track(twoIntro, textOf('t05', X_ID, rowY(1) + 14)), rowY(1) + 14, 'the name of t05'), atIn(two, 'intro', 0.4 + 0.9), 0.03)
    && within(grows(track(twoIntro, boxAt(cellX(9), rowY(1) + 4, 12, WORD)), CELL, 'the last word of t05'), atIn(two, 'intro', 0.4 + 0.9 + 0.04 * 9), 0.03)
    && within(track(twoCut, (picture) => boxesOf(picture, 0).find((box) => box.color === GONE))[0][0], atIn(two, 'cut', passAt(0, 2)), 0.025)
    && within(closesOn(twoIntro, INK, wordsBox(1, 0, 10, 3), 'the ten words of t05'), atIn(two, 'intro', 2.9), 0.03) && within(closesOn(twoIntro, INK, wordsBox(0, 0, 20, 3), 'the twenty words of t04'), atIn(two, 'intro', 3.3), 0.03), 'two tickets');
  // One ticket of twenty six words: its words come 0.04 seconds apart, and the boxes of a much longer one would come
  // closer, so that a row is in well before its step ends.
  const oneIntro = stepOf(one, 'intro');
  assert.ok(within(grows(track(oneIntro, boxAt(cellX(25), rowY(0) + 4, 12, WORD)), CELL, 'the last word of t11 alone'), atIn(one, 'intro', 0.4 + 0.04 * 25), 0.03), 'one ticket');
  const long = other({ tickets: [['t99', Array.from({ length: 30 }, (unused, k) => (k === 28 ? 'cancel' : 'word')).join(' ')]] });
  const longIntro = stepOf(long, 'intro');
  assert.ok(within(grows(track(longIntro, boxAt(cellX(29), rowY(0) + 4, 12, WORD)), CELL, 'the last of thirty words'), atIn(long, 'intro', 0.4 + 29 / 29), 0.03), 'thirty words come 1 / 29 seconds apart');
});
