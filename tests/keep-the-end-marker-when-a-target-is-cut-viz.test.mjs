// The lesson animation must replay the real targets: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, targetShipped, target, ends, endsSentence, sentenceCut,
  X_NAME, X_WORDS, X0, PITCH, BOX_W, BOX_H, PANEL_TOP, ROW, X_NOTE, X_COUNT, rowY, boxX, W, H } from '../scenarios/keep-the-end-marker-when-a-target-is-cut/visuals/endMarkerModel.js';

const at = (relative) => new URL(`../scenarios/keep-the-end-marker-when-a-target-is-cut/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('replies.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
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
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
  const fading = drawn(half);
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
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
});
