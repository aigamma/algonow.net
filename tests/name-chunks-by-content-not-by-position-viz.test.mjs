// The lesson animation must replay the real ids: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, idShipped, idByContent, index, check, review, count, idsWithNumbers,
  X_BEFORE, X_AFTER, BOX_W, BOX_H, rowY, lane, W, H, DROP, CLOSE_IN, COME, SLIDE } from '../scenarios/name-chunks-by-content-not-by-position/visuals/chunkIdsModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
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

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// A line of text rises in, and the line of the gold id that is gone grows, in half a second.
const LINE = 0.5;
const SHIPPED_LINE = 'by place, as shipped: 1 gold id points at the same text, and 4 at another text';
const CONTENT_LINE = 'by content: 4 gold ids point at the same text, none at another text, and 1 is gone';
const PRACTICE_LINE = 'practice: one sentence three times in 6 chunks gives 4 different ids before the change, and 6 after';
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds; with `fades`, it fades
// in as it comes, and without, it is drawn in full from the first moment. Gives when it came.
const runs = (items, key, from, to, what, soon, fades = true) => {
  const values = items.map(([, item]) => item[key]);
  assert.ok(values.length > 0, `${what} is drawn`);
  const forward = to >= from ? values : values.map((value) => -value);
  oneWay(forward, what);
  assert.ok(howMany(values) >= 5 && within(values[0], from, 1) && within(values.at(-1), to), `${what} runs from ${from} to ${to}`);
  smooth(forward, what);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds to come into its place`);
  const alphas = items.map(([, item]) => item.alpha);
  if (fades) {
    oneWay(alphas, `${what}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  } else assert.ok(alphas.every((alpha) => alpha === 1), `${what} is drawn in full from the first moment`);
  return items[0][0];
};
// A part that drops DROP px into its place at y (or, with `below`, rises into it from under it) in `soon` seconds.
const settles = (items, y, what, below = false, soon = COME, fades = true) => runs(items, 'y', y + (below ? DROP : -DROP), y, what, soon, fades);
// A text that stands at x, anywhere from DROP px above y (or, with `below`, under it) to y.
const textAt = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// The line of an arrow (or of the gold id that is gone) in a colour, that leaves the column before the edit at y.
const lineFrom = (color, y) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[0] === X_BEFORE + BOX_W && item.box[1] === y);
const ends = (items) => items.map(([t, item]) => [t, { x: item.box[2], y: item.box[3], alpha: item.alpha }]);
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
// The rings drawn in a step, each once, by colour and centre, in the order they came.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0 || item.box[1] === item.box[3] || item.box[0] === X_BEFORE + BOX_W) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// The box of a chunk in a column.
const boxAt = (x, place) => [x, rowY(place) + 2, BOX_W, BOX_H];

test('in motion each chunk before the edit drops into its place as it fades in, one every 1.6 / 6 seconds from 0.4, its box, its question and its text together', () => {
  const moments = momentsIn(beatOf('intro'));
  BEFORE.forEach((text, place) => {
    const came = settles(track(moments, textAt(text, X_BEFORE + 34, rowY(place) + 18)), rowY(place) + 18, `the text of place ${place}`);
    assert.ok(within(came, when('intro', 0.4 + 1.6 * place / 6), 0.03), `place ${place} at its turn`);
    const box = track(moments, (picture) => picture.rects.find((item) => item.alpha > 0 && item.x === X_BEFORE && item.w === BOX_W && item.y <= rowY(place) + 2 && item.y >= rowY(place) + 2 - DROP));
    assert.ok(within(settles(box, rowY(place) + 2, `the box of place ${place}`), came), `the box of place ${place} with its text`);
    if (place < 5) assert.ok(within(settles(track(moments, textAt(`q${place + 1}`, X_BEFORE + 8, rowY(place) + 18)), rowY(place) + 18, `the question of place ${place}`), came), `the question of place ${place} with its text`);
  });
  assert.equal(ringsOf(moments).length, 0, 'no ring in this step');
});

test('in motion, after the edit, each chunk that was there before comes in at its old place; then they slide down together to their new places, the first staying where it is; then each new text drops into the place that has opened for it, and violet rings close on the two new texts', () => {
  const moments = momentsIn(beatOf('edit'));
  const survivors = AFTER.map((text, place) => [place, BEFORE.indexOf(text)]).filter(([, was]) => was >= 0);
  assert.deepEqual(survivors, [[0, 0], [2, 1], [4, 3], [5, 4], [6, 5]], 'the four chunks below the new sentence each move down one place');
  const textOf = (text) => track(moments, (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && item.x === X_AFTER + 8));
  const slide = when('edit', 1.4);
  for (const [place, was] of survivors) {
    const items = textOf(AFTER[place]);
    assert.ok(within(settles(items.filter(([t]) => t < slide), rowY(was) + 18, `${AFTER[place]} at its old place`), when('edit', 0.4 + 0.1 * was), 0.03), `${AFTER[place]} at its turn`);
    const sliding = items.filter(([t]) => t >= slide);
    if (place === was) assert.ok(sliding.every(([, item]) => item.y === rowY(place) + 18), 'the first chunk stays where it is');
    else assert.ok(within(runs(sliding, 'y', rowY(was) + 18, rowY(place) + 18, `${AFTER[place]}, sliding down one place`, SLIDE, false), slide, 0.03), 'the slide at 1.4 seconds');
  }
  for (const [t, picture] of moments.filter(([t]) => t >= slide)) {
    const offsets = survivors.filter(([place, was]) => place !== was).map(([place, was]) => picture.texts.find((item) => item.text === AFTER[place] && item.x === X_AFTER + 8).y - rowY(was) - 18);
    assert.ok(offsets.every((offset) => within(offset, offsets[0])), `the chunks slide together, at ${t}`);
  }
  trace.new.forEach((place, k) => {
    assert.ok(within(settles(textOf(AFTER[place]), rowY(place) + 18, `the new text ${AFTER[place]}`), when('edit', 2 + 0.2 * k), 0.03), `the new text of place ${place} once the slide is done`);
    assert.ok(within(closesOn(moments, VIOLET, boxAt(X_AFTER, place), `the new text of place ${place}`), when('edit', 2.4 + 0.3 * k), 0.03), `the ring on place ${place} once it is in`);
  });
  assert.deepEqual(trace.new, [1, 3]);
  for (const [t, picture] of moments) {
    const tops = picture.rects.filter((item) => item.alpha > 0 && item.x === X_AFTER && item.w === BOX_W).map((item) => item.y).sort((one, other) => one - other);
    tops.forEach((top, k) => k === 0 || assert.ok(top - tops[k - 1] >= BOX_H, `no two chunks after the edit overlap, at ${t}`));
  }
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion each arrow by place grows from its gold chunk at its turn, one every 0.4 seconds from 0.6, drawn in full, its head running straight across in 0.7 seconds; a ring closes on the chunk that it reaches once it is there, green for the same text and red for another; and the line of what shipped rises in', () => {
  const moments = momentsIn(beatOf('shipped'));
  trace.gold.forEach((entry, k) => {
    const y = rowY(entry.place) + lane.shipped, color = k === 0 ? GREEN : RED;
    const line = ends(track(moments, lineFrom(color, y)));
    assert.ok(line.every(([, item]) => item.y === y), `the arrow of q${k + 1} runs straight across`);
    const came = runs(line, 'x', X_BEFORE + BOX_W + 0.05 * (X_AFTER - X_BEFORE - BOX_W) - 6, X_AFTER - 6, `the arrow of q${k + 1} by place`, SLIDE, false);
    assert.ok(within(came, when('shipped', 0.6 + 0.4 * k), 0.03), `q${k + 1} at its turn`);
    assert.ok(within(closesOn(moments, color, boxAt(X_AFTER, entry.place), `the chunk that q${k + 1} reaches by place`), came + SLIDE, 0.03), `the ring of q${k + 1} once its arrow is there`);
  });
  assert.deepEqual(ringsOf(moments).map((ring) => ring.color), [GREEN, RED, RED, RED, RED], 'one ring for each id: only the first reaches the same text');
  assert.ok(within(settles(track(moments, textAt(SHIPPED_LINE, X_BEFORE, 356, true)), 356, 'the line of what shipped', true, LINE), when('shipped', 3.2), 0.03), 'the line at 3.2 seconds');
});

test('in motion each arrow by content grows at its turn along its way to the place where the same text stands now, and a green ring closes on that chunk once it is there; the gold chunk whose text was changed has none', () => {
  const moments = momentsIn(beatOf('content'));
  trace.gold.forEach((entry, k) => {
    if (entry.content.to === null) return;
    const fromY = rowY(entry.place) + lane.content, toY = rowY(entry.content.to) + lane.content;
    const line = ends(track(moments, lineFrom(GREEN, fromY)));
    const came = runs(line, 'x', X_BEFORE + BOX_W + 0.05 * (X_AFTER - X_BEFORE - BOX_W) - 6, X_AFTER - 6, `the arrow of q${k + 1} by content`, SLIDE, false);
    assert.ok(within(came, when('content', 0.6 + 0.4 * k), 0.03), `q${k + 1} at its turn`);
    assert.ok(line.every(([, item]) => within((item.y - fromY) * (X_AFTER - X_BEFORE - BOX_W), (toY - fromY) * (item.x + 6 - X_BEFORE - BOX_W), 1e-6)) && line.at(-1)[1].y === toY, `the head of q${k + 1} runs along the arrow to the same text`);
    assert.ok(within(closesOn(moments, GREEN, boxAt(X_AFTER, entry.content.to), `the chunk that q${k + 1} reaches by content`), came + SLIDE, 0.03), `the ring of q${k + 1} once its arrow is there`);
  });
  assert.equal(track(moments, lineFrom(GREEN, rowY(2) + lane.content)).length, 0, 'no arrow for q3');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step, all green');
});

test('in motion the line of the gold id that is gone grows from its chunk in half a second, drawn in full; the word gone comes with its end as it fades in; and then a white ring closes on that gold chunk', () => {
  const moments = momentsIn(beatOf('gone'));
  const y = rowY(2) + lane.content;
  const line = ends(track(moments, lineFrom(INK, y)));
  assert.ok(within(runs(line, 'x', X_BEFORE + BOX_W, X_BEFORE + BOX_W + 40, 'the line of q3', LINE, false), when('gone', 0.5), 0.03), 'the line at 0.5 seconds');
  const word = track(moments, (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === 'gone' && item.y === y + 4));
  runs(word, 'x', X_BEFORE + BOX_W + 6, X_BEFORE + BOX_W + 46, 'the word gone', LINE);
  assert.ok(word.every(([t, item]) => within(item.x, line.find(([moment]) => moment === t)[1].x + 6, 1e-9)), 'the word stands 6 px past the end of the line');
  assert.ok(within(closesOn(moments, INK, boxAt(X_BEFORE, 2), 'the gold chunk of q3'), when('gone', 1.1), 0.03), 'the ring at 1.1 seconds');
  assert.equal(ringsOf(moments).length, 1, 'one ring in this step');
});

test('in motion the totals by content rise in, and then the result of the practice variation; no ring closes in these steps', () => {
  const totals = momentsIn(beatOf('totals')), practice = momentsIn(beatOf('practice'));
  assert.ok(within(settles(track(totals, textAt(CONTENT_LINE, X_BEFORE, 374, true)), 374, 'the totals by content', true, LINE), when('totals', 0.5), 0.03), 'the totals at 0.5 seconds');
  assert.ok(within(settles(track(practice, textAt(PRACTICE_LINE, X_BEFORE, 392, true)), 392, 'the practice line', true, LINE), when('practice', 0.6), 0.03), 'the practice at 0.6 seconds');
  assert.deepEqual([ringsOf(totals).length, ringsOf(practice).length], [0, 0]);
});

test('with motion off nothing moves: every text, box and line drawn at any moment stands where it stands in the finished picture, and only its strength changes', () => {
  const finished = restingAt(timeline.duration);
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h], strokes: (item) => [item.x, item.y, item.w, item.h], paths: (item) => [item.kind, ...item.box] };
  const known = Object.fromEntries(Object.entries(place).map(([key, of]) => [key, new Set(finished[key].map((item) => JSON.stringify(of(item))))]));
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands at the end`);
    }
  }
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, COME, SLIDE], [8, 6, 0.4, 0.7], 'a part comes 8 px into its place in 0.4 seconds, a chunk slides and an arrow grows in 0.7, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.listed, ...motion.old, motion.slide, ...motion.fresh, ...motion.shipped, ...motion.content];
    assert.ok(values.length === 25 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other edits too every step ends on the picture at rest, and the rings follow the ids: an edit that changes nothing, and one that takes the second chunk out, so that the chunks below it slide up', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const other = (after) => { const some = { ...data, after }, traced = buildTrace(some), line = buildTimeline(traced); return { line, traced, of: (seconds) => sceneAt(line, traced, some, seconds) }; };
  const same = other([...BEFORE]), removed = other(BEFORE.filter((text, place) => place !== 1));
  for (const some of [same, removed]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(movingAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const rings = (some) => some.line.beats.map((beat) => ringsOf(momentsIn(beat, some.of)).map((ring) => ring.color));
  assert.deepEqual(rings(same), [[], [], Array(5).fill(GREEN), Array(5).fill(GREEN), [], [], []], 'nothing changed: every id reaches the same text, both ways');
  assert.deepEqual(rings(removed), [[], [], [GREEN, RED, RED, RED, RED], Array(4).fill(GREEN), [INK], [], []], 'a chunk taken out: four ids by place reach another text, and the id of that chunk is gone');
  const edit = momentsIn(removed.line.beats[1], removed.of);
  const up = track(edit, (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === BEFORE[2] && item.x === X_AFTER + 8)).filter(([t]) => t >= removed.line.beats[1].start + 1.4);
  runs(up, 'y', rowY(2) + 18, rowY(1) + 18, 'the third chunk, sliding up one place', SLIDE, false);
});
