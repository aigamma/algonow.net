// The lesson animation must replay the real rerank: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, cheapOf, slowOf, best, rerank, SHOWN,
  X_PLACE, X_ID, X_TEXT, X_FAST, X_SLOW, X_KEPT, X_NOTE, X_END, ROW_TOP, ROW, rowY, W, H } from '../scenarios/rerank-a-wider-set-of-candidates/visuals/wideRerankModel.js';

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
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
