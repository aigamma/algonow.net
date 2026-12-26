// The lesson animation must replay the real ids: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, idShipped, idByContent, index, check, review, count, idsWithNumbers,
  X_BEFORE, X_AFTER, BOX_W, BOX_H, rowY, lane, W, H } from '../scenarios/name-chunks-by-content-not-by-position/visuals/chunkIdsModel.js';

const at = (relative) => new URL(`../scenarios/name-chunks-by-content-not-by-position/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('chunks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { document: DOCUMENT, before: BEFORE, after: AFTER, gold: GOLD, digests: DIGESTS } = data;
const byContent = (document, place, text) => idByContent(document, text, DIGESTS);
const BEFORE_IDS = ['handbook-a917d873640f', 'handbook-065e137d61b7', 'handbook-f2ff1a6f1c6a', 'handbook-4d20a6bb58cc', 'handbook-4bfe240810b3', 'handbook-8c679a5ab199'];
const INK = '#e9edf6', GREEN = '#62d98a', RED = '#e2606c', VIOLET = '#b78cff', EDGE = '#3a4560';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// A context that writes down the text, the rectangles, and the lines that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const lines = [];
  const edges = [];
  const state = { globalAlpha: 1 };
  let from = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') edges.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'moveTo') from = [args[0], args[1]];
      if (name === 'lineTo' && from) { lines.push({ from, to: [args[0], args[1]], color: state.strokeStyle, alpha: state.globalAlpha }); from = [args[0], args[1]]; }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, lines, edges };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The arrows between the two columns, read back from what was drawn: [place before, place after, color], for one lane.
const arrows = (picture, offset) => picture.lines.filter((line) => near(line.from[0], X_BEFORE + BOX_W) && near(line.to[0], X_AFTER - 6) && near((line.from[1] - offset - rowY(0)) % 34, 0))
  .map((line) => [Math.round((line.from[1] - offset - rowY(0)) / 34), Math.round((line.to[1] - offset - rowY(0)) / 34), line.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(BEFORE.map((text, place) => byContent(DOCUMENT, place, text)), BEFORE_IDS);
  assert.deepEqual([idShipped('handbook', 3), byContent('handbook', 99, '  Gift cards\ncannot   be returned. '), byContent('faq', 0, BEFORE[4])], ['handbook#3', BEFORE_IDS[4], 'faq-4bfe240810b3']);
  assert.throws(() => byContent('handbook', 0, 'a text that the fixture has no hash for'), /no hash/);
  assert.deepEqual([words(' a \n  b\tc '), words(''), words('one')], ['a b c', '', 'one']);
  assert.deepEqual(review(DOCUMENT, BEFORE, AFTER, GOLD, (document, place) => idShipped(document, place)),
    [['handbook#0', 'same text'], ['handbook#1', 'another text'], ['handbook#2', 'another text'], ['handbook#3', 'another text'], ['handbook#4', 'another text']]);
  assert.deepEqual(review(DOCUMENT, BEFORE, AFTER, GOLD, byContent), [[BEFORE_IDS[0], 'same text'], [BEFORE_IDS[1], 'same text'], [BEFORE_IDS[2], 'gone'], [BEFORE_IDS[3], 'same text'], [BEFORE_IDS[4], 'same text']]);
  // The verdicts another way: by looking for the text itself.
  GOLD.forEach(([, place], number) => {
    assert.equal(trace.gold[number].shipped.status, AFTER[place] === BEFORE[place] ? 'same text' : 'another text');
    assert.equal(trace.gold[number].content.status, AFTER.includes(BEFORE[place]) ? 'same text' : 'gone');
    assert.equal(trace.gold[number].content.to, AFTER.includes(BEFORE[place]) ? AFTER.indexOf(BEFORE[place]) : null);
  });
  const fresh = new Map([['a', 'one'], ['b', 'two']]);
  assert.deepEqual([check('a', 'one', fresh), check('a', 'two', fresh), check('c', 'one', fresh)], ['same text', 'another text', 'gone']);
  assert.deepEqual([index(DOCUMENT, BEFORE, byContent).size, index(DOCUMENT, AFTER, byContent).size, count([['x', 'gone'], ['y', 'same text']], 'gone')], [6, 7, 1]);
  const receipt = `handbook-${DIGESTS['Keep the receipt.']}`;
  assert.deepEqual(idsWithNumbers(DOCUMENT, data.practice.chunks, DIGESTS), [BEFORE_IDS[0], receipt, `handbook-${DIGESTS['Returns are accepted for 60 days.']}`, `${receipt}-2`, BEFORE_IDS[3], `${receipt}-3`]);
  assert.deepEqual([BEFORE.length, AFTER.length, AFTER[1]], [6, 7, 'Orders after 3 pm ship the next day.'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'edit', 'shipped', 'content', 'gone', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A handbook of 6 chunks, and 5 questions', '1 sentence is new, and 1 is changed', 'Every chunk below the new one has moved down one place',
    '4 of 5 gold ids point at another text, and nothing says so', 'It goes with its chunk to the new place: 4 gold ids point at the same text',
    '1 is gone, and that question has to be judged again',
    'By place: 1 same text and 4 another text. By content: 4 same text, 1 gone, and none that points at another text',
    'Before the change there are 4 different ids, and after it 6']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['6 chunks before the edit, 7 after it; 5 questions, each with a gold chunk',
    'q2  handbook#1   another text    handbook-065e137d61b7   same text', 'q3  handbook#2   another text    handbook-f2ff1a6f1c6a   gone',
    'as shipped: 1 same text, 4 another text, 0 gone', 'by content: 4 same text, 0 another text, 1 gone']) assert.ok(output.includes(printed), printed);
  for (const printed of ['6 chunks, and one sentence three times', 'without the change: 4 different ids', 'with the change:    6 different ids', '  handbook-f65b0456b8c6-3   Keep  the receipt.']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every arrow by place runs straight across, and every arrow by content runs to the place of the same text', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(arrows(end, lane.shipped), [[0, 0, GREEN], [1, 1, RED], [2, 2, RED], [3, 3, RED], [4, 4, RED]], 'by place: the same row, and red where that row holds another text');
  assert.deepEqual(arrows(end, lane.content), [[0, 0, GREEN], [1, 2, GREEN], [3, 4, GREEN], [4, 5, GREEN]], 'by content: one place lower for the chunks below the new sentence, and none for the changed one');
  for (const [from, to] of arrows(end, lane.content)) assert.equal(AFTER[to], BEFORE[from], 'the arrow ends at the same text');
  for (const [from, to, color] of arrows(end, lane.shipped)) assert.equal(color === GREEN, AFTER[to] === BEFORE[from]);
  // The gold chunk whose text was changed: a short line and the word gone, and no arrow.
  const stub = end.lines.find((line) => near(line.from[0], X_BEFORE + BOX_W) && near(line.to[0], X_BEFORE + BOX_W + 40));
  assert.deepEqual([stub.from[1], stub.color], [rowY(2) + lane.content, INK]);
  assert.ok(end.written.some((entry) => entry.text === 'gone' && near(entry.y, rowY(2) + lane.content + 4)));
});

test('the chunks stand in two columns, with the number of the question on each gold chunk and an edge on each new text', () => {
  const end = drawn(timeline.duration);
  BEFORE.forEach((text, place) => {
    assert.ok(end.written.some((entry) => entry.text === text && near(entry.x, X_BEFORE + 34) && near(entry.y, rowY(place) + 18)), `before, place ${place}`);
    const tag = end.written.find((entry) => near(entry.x, X_BEFORE + 8) && near(entry.y, rowY(place) + 18));
    assert.equal(tag ? tag.text : null, place < 5 ? `q${place + 1}` : null, `the question of place ${place}`);
  });
  AFTER.forEach((text, place) => {
    assert.ok(end.written.some((entry) => entry.text === text && near(entry.x, X_AFTER + 8) && near(entry.y, rowY(place) + 18)), `after, place ${place}`);
    const edge = end.edges.find((entry) => near(entry.x, X_AFTER + 0.5) && near(entry.y, rowY(place) + 2.5));
    assert.equal(edge.color, BEFORE.includes(text) ? EDGE : VIOLET, `the edge of place ${place}`);
  });
  assert.equal(end.rects.filter((rect) => rect.w === BOX_W && rect.h === BOX_H).length, 13, 'six boxes and seven');
  const before = drawn(endOf('intro'));
  assert.ok(!before.written.some((entry) => entry.text === 'after the edit') && before.rects.filter((rect) => rect.w === BOX_W).length === 6, 'at first there is only the document as it was');
  assert.ok(drawn(beatOf('edit').start + 1.2).edges.every((entry) => entry.color !== VIOLET || entry.y > 400), 'the new texts are marked after the chunks have appeared');
});

test('the final scene holds both columns, every arrow, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.afterRows, end.marks, end.shippedArrows, end.contentArrows, end.goneMark, end.shippedLine, end.contentLine, end.practiceLine], [6, 7, 1, 5, 5, 1, 1, 1, 1]);
  assert.deepEqual([end.moved, end.fresh], [[0, 2, null, 4, 5, 6], [1, 3]]);
  assert.deepEqual(end.totals, { shipped: { 'same text': 1, 'another text': 4, gone: 0 }, content: { 'same text': 4, 'another text': 0, gone: 1 } });
  assert.deepEqual(end.practice, { chunks: 6, before: 4, after: 6 });
  assert.deepEqual(end.gold.map((entry) => [entry.question, entry.place, entry.shipped.to, entry.content.to]), [['q1', 0, 0, 0], ['q2', 1, 1, 2], ['q3', 2, 2, null], ['q4', 3, 3, 4], ['q5', 4, 4, 5]]);
});

test('every sampled moment is consistent: values in range, steps that only add, and each step after the one before', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    const values = [now.listed, now.afterRows, now.marks, now.shippedArrows, now.contentArrows, now.goneMark, now.shippedLine, now.contentLine, now.practiceLine];
    assert.ok(now.listed >= 0 && now.listed <= 6 && now.afterRows >= 0 && now.afterRows <= 7 && now.shippedArrows <= 5 && now.contentArrows <= 5);
    for (const value of [now.marks, now.goneMark, now.shippedLine, now.contentLine, now.practiceLine]) assert.ok(value >= 0 && value <= 1);
    if (now.afterRows > 0) assert.ok(near(now.listed, 6), `at ${t}`);
    if (now.shippedArrows > 0) assert.ok(near(now.afterRows, 7) && now.marks === 1, `the edit is shown in full before an id is followed, at ${t}`);
    if (now.contentArrows > 0) assert.ok(near(now.shippedArrows, 5) && now.shippedLine === 1, `what shipped is told in full first, at ${t}`);
    if (now.goneMark > 0) assert.ok(near(now.contentArrows, 5), `at ${t}`);
    if (now.contentLine > 0) assert.equal(now.goneMark, 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).afterRows, scene(0).shippedArrows], [0, 0, 0]);
  const half = drawn(beatOf('shipped').start + 1.4);
  assert.ok(arrows(half, lane.shipped).length >= 1 && arrows(half, lane.content).length === 0, 'the arrows by place come first, one after the other');
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['one document before and after an edit, and what each gold id points at', 'before the edit', 'after the edit', 'gone',
    'by place, as shipped: 1 gold id points at the same text, and 4 at another text',
    'by content: 4 gold ids point at the same text, none at another text, and 1 is gone',
    'practice: one sentence three times in 6 chunks gives 4 different ids before the change, and 6 after',
    'by place, to another text', 'to the same text', 'a text that was not there before']) assert.ok(texts.includes(text), text);
});
