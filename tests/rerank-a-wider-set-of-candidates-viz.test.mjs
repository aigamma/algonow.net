// The lesson animation must replay the real rerank: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, cheapOf, slowOf, best, rerank, SHOWN,
  X_PLACE, X_ID, X_TEXT, X_FAST, X_SLOW, X_KEPT, X_NOTE, X_END, ROW_TOP, ROW, rowY, W, H, COME } from '../scenarios/rerank-a-wider-set-of-candidates/visuals/wideRerankModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/rerank-a-wider-set-of-candidates/python/fixtures/${relative}`, import.meta.url);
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
const { chunks: CHUNKS, queries: QUERIES, slow: SLOW, keep: KEEP, wide: WIDE, floor: FLOOR } = data;
const TEXTS = Object.fromEntries(CHUNKS);
const IDS = CHUNKS.map(([chunk]) => chunk);
const cheap = cheapOf(TEXTS);
const slow = slowOf(SLOW, FLOOR);
const ORDER = ['c06', 'c07', 'c08', 'c09', 'c10', 'c11', 'c12', 'c13', 'c01', 'c02', 'c03', 'c04', 'c05', 'c14', 'c15', 'c16'];
const FAST = [2, 2, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0];
const SLOW_SHOWN = ['0.70', '0.74', '0.45', '0.25', '0.06', '0.30', '0.12', '0.93', '0.05', '0.05'];
const KEPT = ['c13', 'c07', 'c06', 'c08', 'c11'];
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The best ids another way: the best one is taken again and again, and of two with one score the earlier.
function bestAnotherWay(query, ids, score, count) {
  const left = ids.map((one, position) => [one, score(query, one), position]);
  const out = [];
  while (left.length > 0 && out.length < count) {
    let pick = 0;
    left.forEach((entry, index) => { if (entry[1] > left[pick][1]) pick = index; });
    out.push(left[pick][0]);
    left.splice(pick, 1);
  }
  return out;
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
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
// What is written in one column of one row.
const cell = (picture, x, position) => picture.written.filter((entry) => near(entry.x, x) && near(entry.y, rowY(position) + 12)).map((entry) => [entry.text, entry.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([QUERIES[SHOWN][0], best(QUERIES[SHOWN][0], IDS, cheap, 16), ORDER.map((chunk) => cheap(QUERIES[SHOWN][0], chunk))], ['cancel subscription refund', ORDER, FAST]);
  for (const [query] of QUERIES) {
    for (const scorer of [cheap, slow]) for (const count of [1, 5, 10, 16]) assert.deepEqual(best(query, IDS, scorer, count), bestAnotherWay(query, IDS, scorer, count), `${query}: the best ${count}`);
    for (const wide of [5, 10, 16]) {
      const candidates = bestAnotherWay(query, IDS, cheap, wide);
      assert.deepEqual(rerank(query, IDS, wide, KEEP, cheap, slow), [bestAnotherWay(query, candidates, slow, KEEP), candidates.length], `${query} at a width of ${wide}`);
    }
  }
  assert.deepEqual(rerank('cancel subscription refund', IDS, WIDE, KEEP, cheap, slow), [KEPT, 10]);
  assert.deepEqual([rerank('export notes pdf', IDS, 16, KEEP, cheap, slow)[0][0], rerank('export notes pdf', IDS, WIDE, KEEP, cheap, slow)[0].includes('c14'), rerank('reset password', IDS, 3, 5, cheap, slow), rerank('reset password', IDS, 99, 2, cheap, slow)],
    ['c14', false, [['c02', 'c01', 'c03'], 3], [['c02', 'c01'], 16]]);
  assert.deepEqual(best('reset password', [...IDS].reverse(), cheap, 3), ['c02', 'c01', 'c05'], 'ids with one score stay in the order they came in');
  assert.deepEqual([words('After you cancel, money comes back.'), cheap('sync devices', 'c15'), cheap('sync devices', 'c01'), slow('export notes pdf', 'c14'), slow('export notes pdf', 'c01')], [['after', 'you', 'cancel', 'money', 'comes', 'back'], 2, 0, 0.88, 0.05]);
  assert.deepEqual([IDS.length, QUERIES.length, KEEP, WIDE], [16, 4, 5, 10], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'wide', 'slow', 'kept', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['16 chunks in the order of the fast scorer', 'The answer, c13, shares 1 word with the query and stands in place 8', 'As shipped the best 5 go to the model. The answer is not among them',
    'It reads the best 10 of the fast scorer, and the answer is one of them', 'The slow scorer rates c13 at 0.93, the highest of the 10', 'Its best 5 are kept: c13 first, then c07, c06, c08, and c11',
    'Over the 4 queries: 2 answers among the five as shipped, and 3 after the rerank. The answer to "export notes pdf" stands in place 16', 'It is 50%, 75%, and 100% at widths of 5, 10, and 16']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['16 chunks, 4 queries; 5 chunks go to the model', 'reset password              c02     2           found, place 2   found, place 1     10',
    'cancel subscription refund  c13     8           missing          found, place 1     10', 'export notes pdf            c14     16          missing          missing            10',
    '5      2 of 4                  20', '10     3 of 4                  40', '16     4 of 4                  64']) assert.ok(output.includes(printed), printed);
  for (const printed of ['5      2 of 4, 50%                2 of 4', '10     3 of 4, 75%                3 of 4', '16     4 of 4, 100%               4 of 4']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the sixteen chunks stand in the order of the fast scorer, and the one that answers the query stands on a band', () => {
  const end = drawn(timeline.duration);
  ORDER.forEach((chunk, position) => {
    const isAnswer = chunk === 'c13';
    assert.deepEqual(cell(end, X_PLACE, position), [[`${position + 1}`, DIM]], `place ${position + 1}`);
    assert.deepEqual(cell(end, X_ID, position), [[chunk, isAnswer ? INK : DIM]], `${chunk}: in place ${position + 1}`);
    assert.deepEqual(cell(end, X_TEXT, position), [[TEXTS[chunk], isAnswer ? INK : DIM]], `${chunk}: its text`);
    assert.deepEqual(cell(end, X_FAST, position), [[`${FAST[position]}`, isAnswer ? INK : DIM]], `${chunk}: the words it shares with the query`);
  });
  const bands = end.rects.filter((rect) => rect.color === BAND && rect.y < 400);
  assert.deepEqual(bands.map((rect) => rect.y), [rowY(7)], 'one band, in place eight');
  assert.ok(FAST.every((count, position) => position === 0 || count <= FAST[position - 1]), 'the counts fall from the top to the bottom');
  assert.deepEqual([rowY(0), rowY(1) - rowY(0), rowY(16) < 360], [ROW_TOP, ROW, true]);
  const early = drawn(endOf('intro'));
  assert.deepEqual([early.written.filter((entry) => near(entry.x, X_SLOW)).length, early.written.filter((entry) => near(entry.x, X_KEPT)).length, early.rects.filter((rect) => rect.h === 1 && rect.w > 400).length], [0, 0, 0], 'at first there is only the order of the fast scorer');
});

test('the two cuts stand after the fifth and the tenth chunk, the slow scorer rates the ten above its cut, and its best five get a new place', () => {
  const end = drawn(timeline.duration);
  const lines = end.rects.filter((rect) => rect.h === 1 && rect.w > 400 && rect.y < 400).map((rect) => [rect.y, rect.color]);
  assert.deepEqual(lines, [[rowY(KEEP) - 1, RED], [rowY(WIDE) - 1, INK]]);
  assert.ok(rowY(7) > rowY(KEEP) - 1 && rowY(7) + ROW <= rowY(WIDE), 'the answer stands under the cut as shipped, and above the cut for the slow scorer');
  ORDER.forEach((chunk, position) => {
    assert.deepEqual(cell(end, X_SLOW, position), position < WIDE ? [[SLOW_SHOWN[position], chunk === 'c13' ? INK : DIM]] : [], `${chunk}: what the slow scorer says, or nothing`);
    assert.deepEqual(cell(end, X_KEPT, position), KEPT.includes(chunk) ? [[`place ${KEPT.indexOf(chunk) + 1}`, GREEN]] : [], `${chunk}: its new place, or none`);
  });
  assert.deepEqual(KEPT.map((chunk) => ORDER.indexOf(chunk) + 1), [8, 2, 1, 3, 6], 'the five that are kept, by their place with the fast scorer');
  assert.ok(end.written.some((entry) => entry.text === 'as shipped: the best 5' && near(entry.x, X_NOTE) && entry.color === RED) && end.written.some((entry) => entry.text === 'the slow scorer reads 10' && near(entry.x, X_NOTE)));
  assert.ok(X_KEPT + 7 * 6.93 < X_END && X_END < X_NOTE, 'the new places end before the lines do, and the notes of the cuts stand beside the table');
});

test('the steps come in order: the fast order, the cut as shipped, the wider cut, the slow scores, and then the five that are kept', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shippedCut > 0) assert.ok(near(now.listed, 16), where);
    if (now.wideCut > 0) assert.equal(now.shippedCut, 1, where);
    if (now.slowRows > 0) assert.equal(now.wideCut, 1, `the slow scorer reads after its cut is drawn ${where}`);
    if (now.keptRows > 0) assert.ok(near(now.slowRows, 10), where);
    if (now.shippedLine > 0) assert.ok(near(now.keptRows, 5), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const slowBeat = drawn(endOf('slow'));
  assert.deepEqual([slowBeat.written.filter((entry) => near(entry.x, X_SLOW) && entry.y > 70).length, slowBeat.written.filter((entry) => entry.text.startsWith('place ')).length], [10, 0], 'no chunk has a new place while the scores are told');
  const shipped = drawn(endOf('shipped'));
  assert.equal(shipped.rects.filter((rect) => rect.h === 1 && rect.w > 400 && rect.y < 400).length, 1, 'one cut while what shipped is told');
});

test('the final scene holds every row, both cuts, the scores, the new places, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.shippedCut, end.wideCut, end.slowRows, end.keptRows, end.shippedLine, end.ruleLine, end.practiceLine, end.keep, end.wide], [16, 1, 1, 10, 5, 1, 1, 1, 5, 10]);
  assert.deepEqual([end.row.query, end.row.answer, end.row.fastPlace, end.row.shippedPlace, end.row.keptPlace, end.row.reads], ['cancel subscription refund', 'c13', 8, null, 1, 10]);
  assert.deepEqual(end.widths, [{ wide: 5, hits: 2, reads: 20, passed: 0.5 }, { wide: 10, hits: 3, reads: 40, passed: 0.75 }, { wide: 16, hits: 4, reads: 64, passed: 1 }]);
  assert.deepEqual(end.queries.map((row) => [row.fastPlace, row.shippedPlace, row.keptPlace]), [[2, 2, 1], [8, null, 1], [16, null, null], [1, 1, 1]]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, now.shippedCut, now.wideCut, now.slowRows, now.keptRows, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['one query, sixteen chunks: what the fast scorer orders, and what the slow scorer reads', 'the query: cancel subscription refund', 'place', 'chunk', 'fast', 'slow', 'kept',
    'as shipped: the answers of 2 of 4 queries are among the five',
    'reranked from 10: 3 of 4, with 40 reads of the slow scorer; from all 16: 4 of 4, with 64 reads',
    'practice: the first stage passes on 2, 3, and 4 of the 4 answers at widths of 5, 10, and 16',
    'the chunk that answers the query', 'the cut as shipped', 'the cut for the slow scorer']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text.startsWith('place ')).length, texts.filter((text) => /^c\d\d$/.test(text)).length], [5, 16], 'five new places, and sixteen chunks');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds, as it fades in: one way,
// slowly at first and at the end, with no jump. Gives when it came.
const runs = (items, key, from, to, what, soon) => {
  const values = items.map(([, item]) => item[key]), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  const forward = to >= from ? values : values.map((value) => -value);
  oneWay(forward, what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], from, 1) && within(values.at(-1), to) && alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} runs from ${from} to ${to} as it fades in`);
  const steps = forward.slice(1).map((value, k) => value - forward[k]), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
const rises = (items, y, what, soon = COME) => runs(items, 'y', y + DROP, y, what, soon);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const lineAt = (y) => (picture) => picture.rects.find((item) => item.h === 1 && item.y === y && item.x === X_PLACE - 6);
const soonAs = (t, kind, local) => assert.ok(within(t, when(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// One ring of `color` around the box [x, y, w, h], from the moment `from`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; no other ring.
const ringOn = (moments, [x, y, w, h], color, from) => {
  const rings = moments.filter(([, picture]) => picture.paths.length > 0);
  assert.ok(rings.length > 0 && rings.every(([, picture]) => picture.paths.length === 1 && picture.paths[0].kind === 'stroke' && picture.paths[0].color === color), 'one ring of its color');
  assert.ok(within(rings[0][0], from, 0.03), `the ring comes at ${from}, not at ${rings[0][0]}`);
  for (const [t, picture] of rings) {
    const [x0, y0, x1, y1] = picture.paths[0].box, out = x - x0;
    assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `the ring is around its box at ${t.toFixed(2)}`);
  }
  const outs = rings.map(([, picture]) => x - picture.paths[0].box[0]), alphas = rings.map(([, picture]) => picture.paths[0].alpha);
  oneWay(outs.map((out) => -out), 'the ring closing in');
  assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, picture]) => within(x - picture.paths[0].box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), 'it closes from 6 px out in 0.3 seconds');
  oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
  const gone = from + RING_HOLD + RING_FADE;
  assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03 && moments.every(([t, picture]) => t < gone || picture.paths.length === 0), 'it is gone 0.75 seconds after it came');
};
const BAND_BOX = [X_PLACE - 6, rowY(7), X_END - X_PLACE + 6, ROW - 1];

test('in motion each row rises into its place in 0.4 seconds as it fades in, 2.2 / 16 seconds apart from 0.4: its place, its id, its text, its count and the band of the answer together', () => {
  const moments = momentsIn(beatOf('intro'));
  ORDER.forEach((chunk, position) => {
    const y = rowY(position) + 12;
    for (const [text, x] of [[`${position + 1}`, X_PLACE], [chunk, X_ID], [TEXTS[chunk], X_TEXT], [`${FAST[position]}`, X_FAST]]) soonAs(rises(track(moments, textAt(text, x, y)), y, `${text} in place ${position + 1}`), 'intro', 0.4 + 2.2 * position / 16);
  });
  soonAs(rises(track(moments, (picture) => picture.rects.find((rect) => rect.color === BAND && rect.y < 400)), rowY(7), 'the band of the answer'), 'intro', 0.4 + 2.2 * 7 / 16);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the cut as shipped grows from the left from 0.5 in 0.7 seconds as it fades in, its name rises in, and then a red ring closes on the band of the answer, which the cut leaves out', () => {
  const moments = momentsIn(beatOf('shipped'));
  const line = track(moments, lineAt(rowY(KEEP) - 1));
  soonAs(runs(line, 'w', 0, X_END - X_PLACE + 6, 'the cut as shipped', 0.7), 'shipped', 0.5);
  assert.ok(line.every(([, item]) => item.color === RED), 'in red');
  soonAs(rises(track(moments, textAt('as shipped: the best 5', X_NOTE, rowY(KEEP) + 2)), rowY(KEEP) + 2, 'the name of the cut as shipped', 0.7), 'shipped', 0.5);
  ringOn(moments, BAND_BOX, RED, when('shipped', 1.2));
});

test('in motion the cut for the slow scorer grows from the left from 0.5 in 0.7 seconds as it fades in, its name rises in, and then a white ring closes on the band of the answer, which it takes in', () => {
  const moments = momentsIn(beatOf('wide'));
  const line = track(moments, lineAt(rowY(WIDE) - 1));
  soonAs(runs(line, 'w', 0, X_END - X_PLACE + 6, 'the cut for the slow scorer', 0.7), 'wide', 0.5);
  assert.ok(line.every(([, item]) => item.color === INK), 'in white');
  soonAs(rises(track(moments, textAt('the slow scorer reads 10', X_NOTE, rowY(WIDE) + 2)), rowY(WIDE) + 2, 'the name of the cut for the slow scorer', 0.7), 'wide', 0.5);
  ringOn(moments, BAND_BOX, INK, when('wide', 1.2));
});

test('in motion each slow score rises in at its turn, 0.18 seconds apart from 0.5, the head with the first, and once every score is in a green ring closes on the highest, 0.93 for the answer', () => {
  const moments = momentsIn(beatOf('slow'));
  soonAs(rises(track(moments, textAt('slow', X_SLOW, 68)), 68, 'the head of the slow scores'), 'slow', 0.5);
  SLOW_SHOWN.forEach((score, position) => soonAs(rises(track(moments, textAt(score, X_SLOW, rowY(position) + 12)), rowY(position) + 12, `the slow score in place ${position + 1}`), 'slow', 0.5 + 1.8 * position / 10));
  ringOn(moments, [X_SLOW - 4, rowY(7) + 1, 34, ROW - 2], GREEN, when('slow', 2.6));
});

test('in motion each kept chunk gets its new place in the order of the slow scorer, 0.36 seconds apart from 0.5, each rising in on its row, the head with the first', () => {
  const moments = momentsIn(beatOf('kept'));
  soonAs(rises(track(moments, textAt('kept', X_KEPT, 68)), 68, 'the head of the new places'), 'kept', 0.5);
  KEPT.forEach((chunk, keptAt) => {
    const y = rowY(ORDER.indexOf(chunk)) + 12;
    soonAs(rises(track(moments, textAt(`place ${keptAt + 1}`, X_KEPT, y)), y, `the new place of ${chunk}`), 'kept', 0.5 + 1.8 * keptAt / 5);
  });
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the two results rise in from 0.5 and 1.4 of their step, and the practice line from 0.6 of its own', () => {
  const totals = momentsIn(beatOf('totals')), practice = momentsIn(beatOf('practice'));
  soonAs(rises(track(totals, textAt('as shipped: the answers of 2 of 4 queries are among the five', X_PLACE, 372)), 372, 'the result as shipped', 0.5), 'totals', 0.5);
  soonAs(rises(track(totals, textAt('reranked from 10: 3 of 4, with 40 reads of the slow scorer; from all 16: 4 of 4, with 64 reads', X_PLACE, 390)), 390, 'the result of the rerank', 0.5), 'totals', 1.4);
  soonAs(rises(track(practice, textAt('practice: the first stage passes on 2, 3, and 4 of the 4 answers at widths of 5, 10, and 16', X_PLACE, 408)), 408, 'the practice line', 0.5), 'practice', 0.6);
  assert.ok([...totals, ...practice].every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.length, 0, 'no ring');
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every part is either not there yet or in place, no ring is left, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME], [8, 0.4], 'a part rises 8 px into its place in 0.4 seconds');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.listed, ...motion.slow, ...motion.kept];
    assert.ok(values.length === 31 && values.every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, the red ring closes on the answer only when the cut as shipped leaves it out, and the green ring on the highest slow score, wherever it stands', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const query = QUERIES[SHOWN][0];
  for (const [changed, red, top] of [[{}, true, 7], [{ queries: QUERIES.map(([one, answer], index) => [one, index === SHOWN ? 'c07' : answer]) }, false, 7], [{ keep: 8 }, false, 7],
    [{ slow: { ...SLOW, [query]: { ...SLOW[query], c06: 0.99 } } }, true, 0], [{ slow: { ...SLOW, [query]: { ...SLOW[query], c13: 0.5 } } }, true, 1]]) {
    const given = { ...data, ...changed };
    const traced = buildTrace(given), line = buildTimeline(traced);
    const of = (seconds) => sceneAt(line, traced, given, seconds);
    const what = JSON.stringify(changed).slice(0, 80);
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const band = [X_PLACE - 6, rowY(traced.queries[SHOWN].fastPlace - 1), X_END - X_PLACE + 6, ROW - 1];
    const shipped = momentsIn(line.beats[1], of);
    if (red) ringOn(shipped, band, RED, line.beats[1].start + 1.2);
    else assert.ok(shipped.every(([, moment]) => moment.paths.length === 0), `${what}: no red ring when the answer is among the best ${traced.keep}`);
    ringOn(momentsIn(line.beats[2], of), band, INK, line.beats[2].start + 1.2);
    assert.equal(traced.queries[SHOWN].order.indexOf(traced.queries[SHOWN].kept[0]), top, `${what}: the highest slow score in place ${top + 1}`);
    ringOn(momentsIn(line.beats[3], of), [X_SLOW - 4, rowY(top) + 1, 34, ROW - 2], GREEN, line.beats[3].start + 2.6);
  }
});
