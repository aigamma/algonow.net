// The lesson animation must replay the real targets: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, targetShipped, target, ends, endsSentence, sentenceCut,
  X_NAME, X_WORDS, X0, PITCH, BOX_W, BOX_H, PANEL_TOP, ROW, X_NOTE, X_COUNT, rowY, boxX, W, H, DROP, CLOSE_IN } from '../scenarios/keep-the-end-marker-when-a-target-is-cut/visuals/endMarkerModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/keep-the-end-marker-when-a-target-is-cut/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('replies.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part in the place that the fields of the scene give it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { replies: REPLIES, end: END, limit: LIMIT } = data;
const WORDS = REPLIES.map((reply) => reply.split(' '));
const LONG = [3, 4, 6];
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The target another way: the words are taken one at a time, and the taking stops when only the place of the marker is left.
function targetAnotherWay(reply, limit) {
  const tokens = [];
  for (const word of reply.split(' ').filter((one) => one !== '')) {
    if (tokens.length === limit - 1) break;
    tokens.push(word);
  }
  return [...tokens, END];
}
// The practice target another way: whole sentences are added while they fit.
function sentenceCutAnotherWay(reply, limit) {
  const words = reply.split(' ').filter((one) => one !== '');
  if (words.length <= limit - 1) return [...words, END];
  const kept = [];
  let sentence = [];
  for (const word of words.slice(0, limit - 1)) {
    sentence.push(word);
    if (/[.!?]$/.test(word)) { kept.push(...sentence); sentence = []; }
  }
  return [...(kept.length > 0 ? kept : words.slice(0, limit - 1)), END];
}
// A context that writes down the text, the filled rectangles, and the outlined rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The boxes of one chart: the filled ones and the outlines in its rows, that can be seen.
const inPanel = (rect, panel) => rect.y >= PANEL_TOP[panel] - 1 && rect.y < PANEL_TOP[panel] + 8 * ROW;
const boxesOf = (picture, panel) => picture.rects.filter((rect) => rect.w === BOX_W && rect.h === BOX_H && rect.alpha > 0.001 && inPanel(rect, panel));
const outlinesOf = (picture, panel) => picture.outlines.filter((rect) => rect.alpha > 0.001 && inPanel(rect, panel));
const edgesOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 3 && rect.h === BOX_H && rect.color === INK && rect.alpha > 0.001 && inPanel(rect, panel));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const cases = [...REPLIES, '', 'one', 'It works. Thanks', 'Done. Next. Stop. And then a very long sentence that does not end in the room of a target', 'Is it fixed? Yes! It was fixed this morning and we have told the team about it.'];
  for (const reply of cases) {
    for (let limit = 1; limit <= 30; limit += 1) {
      assert.deepEqual(target(reply, limit, END), targetAnotherWay(reply, limit), `${reply} at ${limit}`);
      assert.deepEqual(sentenceCut(reply, limit, END), sentenceCutAnotherWay(reply, limit), `${reply} at ${limit}, at the end of a sentence`);
      assert.deepEqual(targetShipped(reply, limit, END), [...reply.split(' ').filter((one) => one !== ''), END].slice(0, limit));
    }
  }
  assert.deepEqual(REPLIES.map((reply) => ends(targetShipped(reply, LIMIT, END), END)), [true, true, true, false, false, true, false, true]);
  assert.deepEqual([REPLIES.map((reply) => target(reply, LIMIT, END).length), REPLIES.map((reply) => sentenceCut(reply, LIMIT, END).length), targetShipped('a b c', 0, END), ends([], END), ends([END, 'a'], END), wordsOf('  two   words '), endsSentence('fixed.'), endsSentence('since')],
    [[6, 9, 12, 12, 12, 9, 12, 10], [6, 9, 12, 5, 5, 9, 9, 10], [], false, false, ['two', 'words'], true, false]);
  assert.throws(() => target('Your refund was sent today.', 0, END), /a target needs room for the end marker; got a limit of 0/);
  assert.deepEqual([REPLIES.length, END, LIMIT, WORDS.map((words) => words.length)], [8, '<end>', 12, [5, 8, 11, 14, 23, 8, 19, 9]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'count', 'rule', 'ruleCount', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 replies of the teacher, each with the end marker after its last word. A target has room for 12 tokens, and 3 replies have more than 11 words', 'Everything past the 12th token is gone, and for the 3 long replies that is the marker',
    '5 of 8 targets end with the marker. The other 3 end with a word', 'Cut first, then end: at most 11 words of the reply, and the marker after them', 'Now 8 of 8 targets end with the marker. 3 of them are cut in the middle of a sentence',
    '5 of 8 targets with a marker as shipped, and 8 of 8 when the cut comes first', 'All 8 targets then end a sentence, and 57 words are kept, not 74']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 replies of the teacher; a target has room for 12 tokens, and <end> is the end marker', '3      11     12 tokens, ends <end>       12 tokens, ends <end>', '4      14     12 tokens, ends nine        12 tokens, ends <end>',
    '5      23     12 tokens, ends problem     12 tokens, ends <end>', 'as shipped: 5 of 8 targets end with the marker', 'cut first, then end: 8 of 8, and 3 of them are cut in the middle of a sentence']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4      14     12 tokens, last word since    5 tokens, last word fixed.', 'targets that end a sentence   5 of 8          8 of 8', 'words of the teacher kept     74              57']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped every token of a reply is a box in its place, a token past the limit is an outline, and a marker that was cut away is a red outline', () => {
  const end = drawn(timeline.duration);
  const boxes = boxesOf(end, 0);
  const outlines = outlinesOf(end, 0);
  WORDS.forEach((words, index) => {
    [...words, END].forEach((token, place) => {
      const isEnd = place === words.length;
      const filled = boxes.filter((rect) => near(rect.x, boxX(place)) && near(rect.y, rowY(0, index)));
      const hollow = outlines.filter((rect) => near(rect.x, boxX(place) + 0.5) && near(rect.y, rowY(0, index) + 0.5));
      if (place < LIMIT) assert.deepEqual([filled.map((rect) => rect.color), hollow.length], [[isEnd ? GREEN : SLATE], 0], `reply ${index + 1}, token ${place + 1} is in the target`);
      else assert.deepEqual([filled.length, hollow.map((rect) => rect.color)], [0, [isEnd ? RED : DIM]], `reply ${index + 1}, token ${place + 1} was cut away`);
    });
    const noted = end.written.filter((entry) => entry.text === 'no marker' && near(entry.y, rowY(0, index) + 10));
    assert.deepEqual(noted.map((entry) => [entry.x, entry.color]), LONG.includes(index) ? [[X_NOTE, RED]] : [], `reply ${index + 1}: the note for a target without a marker`);
    assert.ok(end.written.some((entry) => entry.text === `${index + 1}` && entry.x === X_NAME && near(entry.y, rowY(0, index) + 10)) && end.written.some((entry) => entry.text === `${words.length} words` && entry.x === X_WORDS && near(entry.y, rowY(0, index) + 10)));
  });
  assert.deepEqual([boxes.filter((rect) => rect.color === GREEN).length, outlines.filter((rect) => rect.color === RED).length, outlines.length, boxes.length], [5, 3, 3 + 12 + 8, 6 + 9 + 12 + 12 + 12 + 9 + 12 + 10],
    'five markers are kept and three are cut away, with 20 words');
  const edges = edgesOf(end, 0);
  const wanted = WORDS.flatMap((words, index) => words.map((word, place) => (place < LIMIT && /[.!?]$/.test(word) ? `${place}:${index}` : null)).filter(Boolean));
  assert.deepEqual(edges.map((rect) => `${Math.round((rect.x - X0 - BOX_W + 3) / PITCH)}:${Math.round((rect.y - PANEL_TOP[0]) / ROW)}`).sort(), [...wanted].sort(), 'a white edge on every word of the target that ends a sentence');
  assert.ok(near(boxX(0), X0) && near(boxX(1) - boxX(0), PITCH) && PITCH > BOX_W && ROW > BOX_H && boxX(24) <= X_NOTE - 6 && rowY(0, 8) < PANEL_TOP[1] - 16, 'the boxes do not touch, and the longest reply ends before the notes');
});

test('by the rule the marker follows at most eleven words, and no filled box stands past the line of the limit', () => {
  const end = drawn(timeline.duration);
  const boxes = boxesOf(end, 1);
  const outlines = outlinesOf(end, 1);
  WORDS.forEach((words, index) => {
    const kept = Math.min(words.length, LIMIT - 1);
    const row = boxes.filter((rect) => near(rect.y, rowY(1, index))).sort((one, other) => one.x - other.x);
    assert.deepEqual(row.map((rect) => [Math.round((rect.x - X0) / PITCH), rect.color]), [...Array.from({ length: kept }, (unused, place) => [place, SLATE]), [kept, GREEN]], `reply ${index + 1}: ${kept} words, and then the marker`);
    const hollow = outlines.filter((rect) => near(rect.y, rowY(1, index) + 0.5)).map((rect) => [Math.round((rect.x - 0.5 - X0) / PITCH), rect.color]).sort((one, other) => one[0] - other[0]);
    assert.deepEqual(hollow, Array.from({ length: words.length - kept }, (unused, place) => [kept + 1 + place, DIM]), `reply ${index + 1}: the words that the cut took away`);
    assert.deepEqual(end.written.filter((entry) => entry.text === 'cut' && near(entry.y, rowY(1, index) + 10)).map((entry) => entry.x), LONG.includes(index) ? [X_NOTE] : []);
  });
  assert.ok(boxes.every((rect) => rect.x + rect.w < boxX(LIMIT) - 3), 'every box of a target stands before the line');
  assert.deepEqual([boxes.filter((rect) => rect.color === GREEN).length, outlines.filter((rect) => rect.color === RED).length, outlines.length], [8, 0, 3 + 12 + 8], 'eight markers, and none is cut away');
  const lines = end.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 100);
  assert.deepEqual(lines.map((rect) => [rect.x, rect.y <= PANEL_TOP[lines.indexOf(rect)], rect.y + rect.h >= rowY(lines.indexOf(rect), 7) + BOX_H]), [[boxX(LIMIT) - 3, true, true], [boxX(LIMIT) - 3, true, true]], 'the line of the limit stands after the twelfth box in both charts');
  assert.deepEqual(end.written.filter((entry) => entry.text === 'room for 12').length, 2);
  const lastWords = WORDS.map((words, index) => words[Math.min(words.length, LIMIT - 1) - 1]);
  assert.deepEqual(lastWords.map((word) => /[.!?]$/.test(word)), [true, true, true, false, false, true, false, true], 'the three long replies stop at a word that ends nothing');
});

test('the steps come in order: the replies with their marker, the cut as shipped and its count, and then the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.cutShipped > 0) assert.ok(near(now.rowsShipped, 8), where);
    if (now.notesShipped > 0) assert.equal(now.cutShipped, 1, `a row is marked when the cut is done ${where}`);
    if (now.countShipped > 0) assert.equal(now.notesShipped, 1, where);
    if (now.rowsFixed > 0) assert.equal(now.countShipped, 1, where);
    if (now.countFixed > 0) assert.ok(near(now.rowsFixed, 8), where);
    if (now.shippedLine > 0) assert.equal(now.countFixed, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('intro'));
  assert.deepEqual([boxesOf(first, 0).length, boxesOf(first, 0).filter((rect) => rect.color === GREEN).length, outlinesOf(first, 0).length, boxesOf(first, 1).length, first.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 100).length, first.written.filter((entry) => entry.text === 'no marker').length],
    [5 + 8 + 11 + 14 + 23 + 8 + 19 + 9 + 8, 8, 0, 0, 0, 0], 'before the cut every reply is whole and has its marker');
  const cut = drawn(endOf('shipped'));
  assert.deepEqual([boxesOf(cut, 0).filter((rect) => rect.color === GREEN).length, outlinesOf(cut, 0).length, cut.written.filter((entry) => entry.text === 'no marker').length, boxesOf(cut, 1).length, cut.written.some((entry) => entry.text.includes('end with the marker'))], [5, 23, 3, 0, false]);
  const half = beatOf('shipped').start + 0.5 + 0.6;
  const fading = drawn(half, still);
  assert.ok(near(scene(half).cutShipped, 0.5) && outlinesOf(fading, 0).every((rect) => near(rect.alpha, 0.5)) && boxesOf(fading, 0).filter((rect) => rect.x >= boxX(LIMIT)).every((rect) => near(rect.alpha, 0.5)), 'during the cut a token past the line fades from a box to an outline');
});

test('the final scene holds both charts, their counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rowsShipped, end.cutShipped, end.notesShipped, end.countShipped, end.rowsFixed, end.countFixed, end.shippedLine, end.ruleLine, end.practiceLine], [8, 1, 1, 1, 8, 1, 1, 1, 1]);
  assert.deepEqual(end.trace.totals, { shipped: 5, fixed: 8, cut: 3, wholeFixed: 5, wholeSentence: 8, keptFixed: 74, keptSentence: 57 });
  assert.deepEqual(end.trace.replies.map((row) => [row.words.length, row.shipped.length, row.fixed.length, row.cut, row.sentence.length]), [[5, 6, 6, false, 6], [8, 9, 9, false, 9], [11, 12, 12, false, 12], [14, 12, 12, true, 5], [23, 12, 12, true, 5], [8, 9, 9, false, 9], [19, 12, 12, true, 9], [9, 10, 10, false, 10]]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rowsShipped, now.cutShipped, now.notesShipped, now.countShipped, now.rowsFixed, now.countFixed, now.shippedLine, now.ruleLine, now.practiceLine];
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
  const texts = written.map((entry) => entry.text);
  for (const text of ['eight replies of the teacher as targets: the end marker, and room for twelve tokens', 'a box is a token, in the order of the reply; an outline is a token that the cut has taken away',
    'as shipped: the marker is added, and then the target is cut', '5 of 8 end with the marker', 'cut first, then end', '8 of 8 end with the marker, and 3 are cut in a sentence', 'room for 12', 'no marker', 'cut',
    'as shipped: 5 of 8 targets end with the marker; a reply of more than 11 words loses it',
    'cut first, then end: 8 of 8 end with the marker, and no target is longer than 12 tokens',
    'practice: cut at the end of a sentence, and all 8 targets end one, with 57 words kept and not 74',
    'a word', 'a word that ends a sentence', 'the end marker', 'the marker, cut away']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.text.includes('end with the marker') && entry.y < 300).map((entry) => [entry.x, entry.color]), [[X_COUNT[0], RED], [X_COUNT[1], GREEN]]);
  assert.deepEqual(written.filter((entry) => entry.y > 395 && entry.y < 445).map((entry) => entry.color), [RED, GREEN, AMBER]);
  assert.equal(texts.filter((text) => / words$/.test(text)).length, 16, 'the number of words beside every row of both charts');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(moving.ctx, scene(t));
  for (const needed of ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke', 'strokeRect']) assert.ok(moving.calls.has(needed), `in motion: ${needed}`);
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
// A ring that closes in on a box from CLOSE_IN px out, in its colour, with an eased run, and fades once it has closed:
// 0.3 seconds to close, 0.05 closed, and 0.4 to fade; gives when it was first drawn.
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
// The rings drawn in a step, each once, by colour and centre.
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
// a text, `pad` px out, from its top (6/7 of its size over its foot) to its foot, a little lower; and of a token of a
// chart, 3 px out.
const partBox = (x, y, before, text, pad, size = 10.5) => [x + before.length * 6.3 * size / 10.5 - pad, y - size * 6 / 7 - pad, text.length * 6.3 * size / 10.5 + 2 * pad, size * 22 / 21 + 2 * pad];
const tokenBox = (panel, index, place) => [boxX(place) - 3, rowY(panel, index) - 3, BOX_W + 6, BOX_H + 6];
// A word of a chart as it grows, and the marker of a chart as it drops.
const wordAt = (panel, index, place) => (picture) => picture.rects.find((rect) => rect.color === SLATE && rect.h === BOX_H && rect.alpha > 0 && within(rect.x, boxX(place)) && within(rect.y, rowY(panel, index)));
const markerAt = (panel, index, place) => (picture) => picture.rects.find((rect) => rect.color === GREEN && rect.w === BOX_W && rect.alpha > 0 && within(rect.x, boxX(place)) && rect.y <= rowY(panel, index) && rect.y >= rowY(panel, index) - DROP);
// A word that grows from its left to its width over 0.2 seconds as it fades in, its white edge, if it ends a sentence,
// at its right all the way; gives when it was first drawn.
const grows = (moments, panel, index, place, sentence, what) => {
  const items = track(moments, wordAt(panel, index, place));
  const widths = items.map(([, item]) => item.w), alphas = items.map(([, item]) => item.alpha);
  oneWay(widths, what);
  assert.ok(howMany(widths) >= 5 && widths[0] < BOX_W / 4 && within(widths.at(-1), BOX_W), `${what} grows from its left to its width`);
  smooth(widths, what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.25 && alphas.at(-1) === 1 && within(items.find(([, item]) => within(item.w, BOX_W))[0] - items[0][0], 0.19, 0.03), `${what} fades in as it grows, over 0.2 seconds`);
  if (sentence) {
    for (const [t, item] of items) {
      const picture = moments.find(([moment]) => moment === t)[1];
      assert.ok(picture.rects.some((rect) => rect.color === INK && rect.h === BOX_H && within(rect.y, item.y) && within(rect.x + rect.w, item.x + item.w) && within(rect.w, Math.min(3, item.w))), `${what}: its white edge at its right at ${t.toFixed(2)}`);
    }
  }
  return items[0][0];
};

test('in motion each reply comes in every 0.3 seconds: its number and its count of words drop into place as they fade in, its words grow from their left one after another over half a second, each white edge staying at the right of its word, and its marker drops in last, after its last word; then white rings close on the counts of words of the three long replies, one after another', () => {
  const moments = momentsOf(beatOf('intro'));
  const came = WORDS.map((words, index) => {
    const y = rowY(0, index);
    const number = settlesOn(track(moments, textOf(`${index + 1}`, X_NAME, y + 10)), y + 10, `the number of reply ${index + 1}`, false, 0.35);
    assert.ok(within(settlesOn(track(moments, textOf(`${words.length} words`, X_WORDS, y + 10)), y + 10, `the count of words of reply ${index + 1}`, false, 0.35), number), 'the number and the count of words together');
    const starts = words.map((word, place) => grows(moments, 0, index, place, /[.!?]$/.test(word), `word ${place + 1} of reply ${index + 1}`));
    assert.ok(starts.every((t, place) => within(t, when('intro', 0.4 + 0.3 * index + 0.5 * place / words.length), 0.03)), `the words of reply ${index + 1} come one after another over half a second`);
    const marker = settlesOn(track(moments, markerAt(0, index, words.length)), y, `the marker of reply ${index + 1}`, false, 0.25);
    assert.ok(within(marker, when('intro', 0.4 + 0.3 * index + 0.5), 0.03) && marker > Math.max(...starts), `the marker of reply ${index + 1} comes last`);
    return number;
  });
  assert.ok(came.every((t, index) => within(t, when('intro', 0.4 + 0.3 * index), 0.03)), 'a reply every 0.3 seconds from 0.4');
  const rung = LONG.map((index) => closesOn(moments, INK, partBox(X_WORDS, rowY(0, index) + 10, '', `${WORDS[index].length} words`, 2, 9), `the count of words of reply ${index + 1}`));
  assert.ok(rung.every((t, k) => within(t, when('intro', 3.2 + 0.1 * k), 0.03)), 'the long replies at 3.2, 3.3, and 3.4, once every reply stands');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the line of the limit grows down the chart as shipped as it fades in, and the cut takes the tokens past it row by row, each row turning from boxes into outlines while the end of the line crosses it; the label of the room drops in; then a white ring closes on the room, the notes drop in, and red rings close on each marker that the cut took away, with its note, one after another', () => {
  const moments = momentsOf(beatOf('shipped'));
  const lineOf = (picture) => picture.rects.find((rect) => rect.w === 1 && rect.color === INK && rect.alpha > 0 && within(rect.x, boxX(LIMIT) - 3) && within(rect.y, PANEL_TOP[0] - 4));
  const lines = track(moments, lineOf);
  const heights = lines.map(([, item]) => item.h), alphas = lines.map(([, item]) => item.alpha);
  oneWay(heights, 'the line of the limit');
  assert.ok(howMany(heights) >= 5 && heights[0] < 4 && within(heights.at(-1), 8 * ROW + 4), 'the line grows from the top of the chart to its foot');
  smooth(heights, 'the line of the limit');
  oneWay(alphas, 'the line of the limit, fading in');
  assert.ok(alphas[0] < 0.1 && alphas.at(-1) === 1 && within(lines[0][0], when('shipped', 0.5), 0.03) && within(lines.find(([, item]) => within(item.h, 8 * ROW + 4))[0], when('shipped', 1.7), 0.03), 'from 0.5 to 1.7 seconds');
  // While the end of the line crosses a row, the tokens of the row past the line turn from boxes into outlines.
  const taken = LONG.map((index) => {
    let first = null;
    for (const [t, picture] of moments) {
      const line = lineOf(picture);
      const share = line ? Math.max(0, Math.min(1, (line.y + line.h - rowY(0, index)) / ROW)) : 0;
      const hollow = picture.strokes.filter((rect) => rect.alpha > 0 && within(rect.y, rowY(0, index) + 0.5));
      const whole = picture.rects.filter((rect) => rect.w === BOX_W && rect.alpha > 0 && rect.x >= boxX(LIMIT) && within(rect.y, rowY(0, index)));
      assert.ok(hollow.length === (share > 0 ? WORDS[index].length + 1 - LIMIT : 0) && hollow.every((rect) => within(rect.alpha, share)), `the outlines of reply ${index + 1} at ${t.toFixed(2)}`);
      assert.ok(whole.length === (share < 1 ? WORDS[index].length + 1 - LIMIT : 0) && whole.every((rect) => within(rect.alpha, 1 - share)), `the boxes of reply ${index + 1} past the line at ${t.toFixed(2)}`);
      if (share > 0 && first === null) first = t;
    }
    return first;
  });
  assert.ok(taken.every((t, k) => t > when('shipped', 0.5) && t < when('shipped', 1.7) && (k === 0 || t > taken[k - 1])), 'the rows are taken one after another, from the top');
  const label = settlesOn(track(moments, textOf('room for 12', boxX(LIMIT) + 2, PANEL_TOP[0] + 8 * ROW + 9)), PANEL_TOP[0] + 8 * ROW + 9, 'the label of the room', false, 1.25);
  const notes = LONG.map((index) => settlesOn(track(moments, textOf('no marker', X_NOTE, rowY(0, index) + 10)), rowY(0, index) + 10, `the note of reply ${index + 1}`, false, 0.55));
  const room = closesOn(moments, INK, partBox(boxX(LIMIT) + 2, PANEL_TOP[0] + 8 * ROW + 9, '', 'room for 12', 2, 9), 'the room as shipped');
  const lost = LONG.map((index) => {
    const marker = closesOn(moments, RED, tokenBox(0, index, WORDS[index].length), `the marker of reply ${index + 1}, cut away`);
    assert.ok(within(closesOn(moments, RED, partBox(X_NOTE, rowY(0, index) + 10, '', 'no marker', 2), `the note of reply ${index + 1}`), marker), 'the marker and its note together');
    return marker;
  });
  assert.ok(within(label, when('shipped', 0.5), 0.03) && notes.every((t) => within(t, when('shipped', 2.2), 0.03)) && within(room, when('shipped', 1.9), 0.03) && lost.every((t, k) => within(t, when('shipped', 2.8 + 0.25 * k), 0.03)),
    'the label with the line, the notes at 2.2, the room at 1.9, and the markers at 2.8, 3.05, and 3.3');
  assert.equal(ringsOf(moments).length, 1 + 2 * 3, 'seven rings in this step');
});

test('in motion the count as shipped drops in; then a red ring closes on it, green rings on the five markers that are kept, and red rings on the word that each of the other three targets ends with', () => {
  const moments = momentsOf(beatOf('count'));
  const count = settlesOn(track(moments, textOf('5 of 8 end with the marker', X_COUNT[0], PANEL_TOP[0] - 10)), PANEL_TOP[0] - 10, 'the count as shipped', false, 0.55);
  const ringed = closesOn(moments, RED, partBox(X_COUNT[0], PANEL_TOP[0] - 10, '', '5 of 8 end with the marker', 2), 'the count as shipped');
  const kept = [0, 1, 2, 5, 7].map((index) => closesOn(moments, GREEN, tokenBox(0, index, WORDS[index].length), `the marker of reply ${index + 1}`));
  const words = LONG.map((index) => closesOn(moments, RED, tokenBox(0, index, LIMIT - 1), `the last token of target ${index + 1}`));
  const rest = restingAt(endOf('count'));
  assert.ok(LONG.every((index) => rest.rects.some((rect) => rect.color === SLATE && rect.w === BOX_W && within(rect.x, boxX(LIMIT - 1)) && within(rect.y, rowY(0, index)))), 'the last token of each of those targets is a word');
  assert.ok(within(count, when('count', 0.5), 0.03) && within(ringed, when('count', 1.2), 0.03) && kept.every((t) => within(t, when('count', 1.9), 0.03)) && words.every((t) => within(t, when('count', 2.8), 0.03)),
    'the count at 0.5, its ring at 1.2, the markers at 1.9, and the words at 2.8');
  assert.equal(ringsOf(moments).length, 1 + 5 + 3, 'nine rings in this step');
});

test('in motion the heading of the rule drops in with the first reply, and each reply comes in every 0.3 seconds: its number drops in, its words come in order, a kept word growing from its left and a word that is cut as an outline that fades in, and the marker drops into the place after the last word that is kept; the line of the limit stands at its full height from the first reply on; then green rings close on the markers of the three long replies, in the last place before the line, and a white ring on the room', () => {
  const moments = momentsOf(beatOf('rule'));
  const heading = settlesOn(track(moments, textOf('cut first, then end', X_NAME, PANEL_TOP[1] - 10)), PANEL_TOP[1] - 10, 'the heading of the rule', false, 0.35);
  const label = settlesOn(track(moments, textOf('room for 12', boxX(LIMIT) + 2, PANEL_TOP[1] + 8 * ROW + 9)), PANEL_TOP[1] + 8 * ROW + 9, 'the label of the room by the rule', false, 0.35);
  const came = WORDS.map((words, index) => {
    const y = rowY(1, index), kept = Math.min(words.length, LIMIT - 1);
    const number = settlesOn(track(moments, textOf(`${index + 1}`, X_NAME, y + 10)), y + 10, `the number of reply ${index + 1} by the rule`, false, 0.35);
    const starts = words.map((word, place) => {
      if (place < kept) return grows(moments, 1, index, place, /[.!?]$/.test(word), `word ${place + 1} of reply ${index + 1} by the rule`);
      const items = track(moments, (picture) => picture.strokes.find((rect) => rect.color === DIM && rect.alpha > 0 && within(rect.x, boxX(place + 1) + 0.5) && within(rect.y, y + 0.5)));
      const alphas = items.map(([, item]) => item.alpha);
      oneWay(alphas, `the outline of word ${place + 1} of reply ${index + 1}`);
      assert.ok(alphas[0] < 0.25 && alphas.at(-1) === 1 && items.every(([, item]) => item.w === BOX_W - 1), `word ${place + 1} of reply ${index + 1} is cut: an outline in the place after it fades in`);
      return items[0][0];
    });
    assert.ok(starts.every((t, place) => within(t, when('rule', 0.4 + 0.3 * index + 0.5 * place / words.length), 0.03)), `the words of reply ${index + 1} come in order`);
    const marker = settlesOn(track(moments, markerAt(1, index, kept)), y, `the marker of reply ${index + 1} by the rule`, false, 0.25);
    assert.ok(within(marker, when('rule', 0.4 + 0.3 * index + 0.5), 0.03) && marker > Math.max(...starts), `the marker of reply ${index + 1} comes after its words`);
    return number;
  });
  assert.ok(within(heading, came[0]) && within(label, came[0]) && came.every((t, index) => within(t, when('rule', 0.4 + 0.3 * index), 0.03)), 'a reply every 0.3 seconds from 0.4, the heading and the label with the first');
  const lines = track(moments, (picture) => picture.rects.find((rect) => rect.w === 1 && rect.color === INK && rect.alpha > 0 && within(rect.y, PANEL_TOP[1] - 4)));
  assert.ok(lines.length > 0 && within(lines[0][0], came[0]) && lines.every(([, item]) => within(item.h, 8 * ROW + 4)), 'the line of the limit stands at its full height');
  const markers = LONG.map((index) => closesOn(moments, GREEN, tokenBox(1, index, LIMIT - 1), `the marker of reply ${index + 1}, before the line`));
  const room = closesOn(moments, INK, partBox(boxX(LIMIT) + 2, PANEL_TOP[1] + 8 * ROW + 9, '', 'room for 12', 2, 9), 'the room by the rule');
  assert.ok(markers.every((t) => within(t, when('rule', 3.3), 0.03)) && within(room, when('rule', 3.3), 0.03), 'the markers and the room at 3.3, once every reply stands');
  assert.equal(ringsOf(moments).length, 3 + 1, 'four rings in this step');
});

test('in motion the count by the rule drops in; then a green ring closes on how many end with the marker, green rings on all eight markers, a green ring on how many are cut, and white rings on the last word kept of each long reply, which ends no sentence', () => {
  const moments = momentsOf(beatOf('ruleCount'));
  const TEXT = '8 of 8 end with the marker, and 3 are cut in a sentence';
  const count = settlesOn(track(moments, textOf(TEXT, X_COUNT[1], PANEL_TOP[1] - 10)), PANEL_TOP[1] - 10, 'the count by the rule', false, 0.55);
  const all = closesOn(moments, GREEN, partBox(X_COUNT[1], PANEL_TOP[1] - 10, '', '8 of 8 end with the marker', 2), 'how many end with the marker');
  const markers = WORDS.map((words, index) => closesOn(moments, GREEN, tokenBox(1, index, Math.min(words.length, LIMIT - 1)), `the marker of reply ${index + 1} by the rule`));
  const cut = closesOn(moments, GREEN, partBox(X_COUNT[1], PANEL_TOP[1] - 10, '8 of 8 end with the marker, and ', '3 are cut in a sentence', 2), 'how many are cut');
  const last = LONG.map((index) => closesOn(moments, INK, tokenBox(1, index, LIMIT - 2), `the last word kept of reply ${index + 1}`));
  const rest = restingAt(endOf('ruleCount'));
  assert.ok(LONG.every((index) => rest.rects.some((rect) => rect.color === SLATE && rect.w === BOX_W && within(rect.x, boxX(LIMIT - 2)) && within(rect.y, rowY(1, index)))
    && !rest.rects.some((rect) => rect.color === INK && rect.w === 3 && within(rect.x, boxX(LIMIT - 2) + BOX_W - 3) && within(rect.y, rowY(1, index)))), 'the last word kept of a long reply is a word with no white edge');
  assert.ok([[count, 0.5], [all, 1.2], [cut, 2.6]].every(([t, seconds]) => within(t, when('ruleCount', seconds), 0.03)) && markers.every((t) => within(t, when('ruleCount', 1.9), 0.03)) && last.every((t) => within(t, when('ruleCount', 3.3), 0.03)),
    'the count at 0.5, its rings at 1.2 and 2.6, the markers at 1.9, and the last words at 3.3');
  assert.equal(ringsOf(moments).length, 1 + 8 + 1 + 3, 'thirteen rings in this step');
});

test('in motion the line as shipped rises in, then the line of the rule; then a red ring closes on how many targets end with the marker as shipped, a green ring on how many with the rule, and a green ring on how long a target can be', () => {
  const moments = momentsOf(beatOf('totals'));
  const SHIPPED = 'as shipped: 5 of 8 targets end with the marker; a reply of more than 11 words loses it';
  const RULE = 'cut first, then end: 8 of 8 end with the marker, and no target is longer than 12 tokens';
  const shipped = settlesOn(track(moments, textOf(SHIPPED, X_NAME, 402, true)), 402, 'the line as shipped', true, 0.55);
  const rule = settlesOn(track(moments, textOf(RULE, X_NAME, 420, true)), 420, 'the line of the rule', true, 0.55);
  const marked = closesOn(moments, RED, partBox(X_NAME, 402, 'as shipped: ', '5 of 8 targets end with the marker', 2), 'how many end with the marker as shipped');
  const all = closesOn(moments, GREEN, partBox(X_NAME, 420, 'cut first, then end: ', '8 of 8 end with the marker', 2), 'how many end with the marker by the rule');
  const room = closesOn(moments, GREEN, partBox(X_NAME, 420, 'cut first, then end: 8 of 8 end with the marker, and ', 'no target is longer than 12 tokens', 2), 'how long a target can be');
  assert.ok([[shipped, 0.5], [rule, 1.4], [marked, 2.2], [all, 2.9], [room, 3.4]].every(([t, seconds]) => within(t, when('totals', seconds), 0.03)), 'the lines at 0.5 and 1.4, and the rings at 2.2, 2.9, and 3.4');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the practice line rises in, and amber rings close on how many targets end a sentence, how many words are kept, and how many were kept without the practice', () => {
  const moments = momentsOf(beatOf('practice'));
  const PRACTICE = 'practice: cut at the end of a sentence, and all 8 targets end one, with 57 words kept and not 74';
  const line = settlesOn(track(moments, textOf(PRACTICE, X_NAME, 438, true)), 438, 'the practice line', true, 0.55);
  const whole = closesOn(moments, AMBER, partBox(X_NAME, 438, 'practice: cut at the end of a sentence, and ', 'all 8 targets end one', 2), 'how many end a sentence');
  const kept = closesOn(moments, AMBER, partBox(X_NAME, 438, 'practice: cut at the end of a sentence, and all 8 targets end one, with ', '57 words kept', 2), 'how many words are kept');
  const before = closesOn(moments, AMBER, partBox(X_NAME, 438, PRACTICE.slice(0, -'not 74'.length), 'not 74', 2), 'how many were kept without the practice');
  assert.ok([[line, 0.6], [whole, 1.4], [kept, 2.1], [before, 2.8]].every(([t, seconds]) => within(t, when('practice', seconds), 0.03)), 'the line at 0.6, and the rings at 1.4, 2.1, and 2.8');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows0, ...motion.rows1, ...motion.tokens0.flat(), ...motion.tokens1.flat(), ...motion.cut, ...motion.lines, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 + 8 + 105 + 105 + 8 + 1 + 8 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other replies too every step ends on the picture at rest, and the rings follow the replies: room for ten tokens, only the long replies, only the short ones, one long reply, no reply, room for five tokens, and an empty reply', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const tight = other({ limit: 10 }), allLong = other({ replies: LONG.map((index) => REPLIES[index]) }), fewer = other({ replies: REPLIES.slice(0, 3) }), one = other({ replies: [REPLIES[4]] }), none = other({ replies: [] }),
    atSentence = other({ limit: 5 }), blank = other({ replies: ['', REPLIES[0]] });
  for (const some of [tight, allLong, fewer, one, none, atSentence, blank]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const at = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  // The rings of a step, each inside the picture.
  const count = (some, kind) => {
    const moments = momentsOf(beatIn(some, kind), some.of);
    moments.forEach(([t, frame_]) => frame_.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 55 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`)));
    return ringsOf(moments).length;
  };
  const KINDS = ['intro', 'shipped', 'count', 'rule', 'ruleCount', 'totals', 'practice'];
  // Room for ten tokens: four replies have more than nine words, each loses its marker as shipped and is cut by the rule
  // at a word that ends no sentence; the counts of words are rung from 3.2 to 3.4.
  assert.deepEqual([tight.traced.totals.shipped, tight.traced.totals.cut, KINDS.map((kind) => count(tight, kind))], [4, 4, [4, 1 + 2 * 4, 1 + 4 + 4, 4 + 1, 1 + 8 + 1 + 4, 3, 3]]);
  const tightIntro = momentsOf(beatIn(tight, 'intro'), tight.of);
  assert.ok([2, 3, 4, 6].every((index, k) => within(closesOn(tightIntro, INK, partBox(X_WORDS, rowY(0, index) + 10, '', `${WORDS[index].length} words`, 2, 9), `the count of words of reply ${index + 1}`), at(tight, 'intro', 3.2 + 0.2 * k / 3), 0.03)), 'four long replies over the same 0.2 seconds');
  const tightCount = momentsOf(beatIn(tight, 'count'), tight.of), tightRule = momentsOf(beatIn(tight, 'ruleCount'), tight.of);
  assert.ok([2, 3, 4, 6].every((index) => within(closesOn(tightCount, RED, tokenBox(0, index, 9), `the last token of target ${index + 1}`), at(tight, 'count', 2.8), 0.03)
    && within(closesOn(tightRule, INK, tokenBox(1, index, 8), `the last word kept of reply ${index + 1}`), at(tight, 'ruleCount', 3.3), 0.03)), 'the tenth token as shipped and the ninth word by the rule');
  // Only the long replies: no marker is kept as shipped, and the line of the limit grows over the three rows.
  assert.deepEqual(KINDS.map((kind) => count(allLong, kind)), [3, 1 + 2 * 3, 1 + 3, 3 + 1, 1 + 3 + 1 + 3, 3, 3]);
  const longLine = track(momentsOf(beatIn(allLong, 'shipped'), allLong.of), (frame_) => frame_.rects.find((rect) => rect.w === 1 && rect.color === INK && rect.alpha > 0 && within(rect.y, PANEL_TOP[0] - 4)));
  assert.ok(within(longLine.at(-1)[1].h, 3 * ROW + 4) && longLine[0][1].h < 2, 'the line grows to the foot of three rows');
  // Only the short ones: nothing is cut, and the third reply comes at 2.0, its marker half a second later.
  assert.deepEqual(KINDS.map((kind) => count(fewer, kind)), [0, 1, 1 + 3, 1, 1 + 3 + 1, 3, 3]);
  assert.ok(within(track(momentsOf(beatIn(fewer, 'intro'), fewer.of), markerAt(0, 2, 11))[0][0], at(fewer, 'intro', 0.4 + 2.4 * 2 / 3 + 0.5), 0.03), 'the marker of the third reply at 2.5');
  // One long reply: its twenty-three words come over the same half second, and its rings come at the first moment of each window.
  assert.deepEqual(KINDS.map((kind) => count(one, kind)), [1, 1 + 2, 1 + 1, 1 + 1, 1 + 1 + 1 + 1, 3, 3]);
  const oneIntro = momentsOf(beatIn(one, 'intro'), one.of);
  assert.ok(within(track(oneIntro, wordAt(0, 0, 22))[0][0], at(one, 'intro', 0.4 + 0.5 * 22 / 23), 0.03) && within(track(oneIntro, markerAt(0, 0, 23))[0][0], at(one, 'intro', 0.9), 0.03)
    && within(closesOn(oneIntro, INK, partBox(X_WORDS, rowY(0, 0) + 10, '', '23 words', 2, 9), 'the count of words of the one reply'), at(one, 'intro', 3.2), 0.03)
    && within(closesOn(momentsOf(beatIn(one, 'shipped'), one.of), RED, tokenBox(0, 0, 23), 'the marker of the one reply, cut away'), at(one, 'shipped', 2.8), 0.03), 'the last word at 0.88, the marker at 0.9, and the rings at 3.2 and 2.8');
  // No reply: the room as shipped stands at the top, and the rule has no row and no room to ring.
  assert.deepEqual(KINDS.map((kind) => count(none, kind)), [0, 1, 1, 0, 1 + 1, 3, 3]);
  assert.ok(within(closesOn(momentsOf(beatIn(none, 'shipped'), none.of), INK, partBox(boxX(LIMIT) + 2, PANEL_TOP[0] + 9, '', 'room for 12', 2, 9), 'the room with no reply'), at(none, 'shipped', 1.9), 0.03), 'the room at the top of the chart');
  // Room for five tokens: every reply is long, and two of them, the fourth and the fifth, are cut right after a sentence
  // ends, so only six of the last words kept are rung, and none in those two.
  assert.deepEqual([atSentence.traced.totals.cut, KINDS.map((kind) => count(atSentence, kind))], [8, [8, 1 + 2 * 8, 1 + 8, 8 + 1, 1 + 8 + 1 + 6, 3, 3]]);
  const atRule = momentsOf(beatIn(atSentence, 'ruleCount'), atSentence.of);
  assert.ok([0, 1, 2, 5, 6, 7].every((index) => within(closesOn(atRule, INK, tokenBox(1, index, 3), `the last word kept of reply ${index + 1}`), at(atSentence, 'ruleCount', 3.3), 0.03))
    && [3, 4].every((index) => !atRule.some(([, frame_]) => frame_.paths.some((path) => within((path.box[0] + path.box[2]) / 2, boxX(3) + BOX_W / 2, 1e-6) && within((path.box[1] + path.box[3]) / 2, rowY(1, index) + BOX_H / 2, 1e-6)))),
    'no ring on a last word that ends a sentence');
  // An empty reply: its marker is its only token, and it drops in as its row comes.
  assert.deepEqual(KINDS.map((kind) => count(blank, kind)), [0, 1, 1 + 2, 1, 1 + 2 + 1, 3, 3]);
  assert.ok(within(settlesOn(track(momentsOf(beatIn(blank, 'intro'), blank.of), markerAt(0, 0, 0)), rowY(0, 0), 'the marker of the empty reply', false, 0.25), at(blank, 'intro', 0.4), 0.03), 'the marker of the empty reply at 0.4');
});
