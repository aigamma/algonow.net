// The lesson animation must replay the real scoring: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, tokenize, wordWeights, bm25, rawCount, rank, detailedChunks, repeatedWord, BAR_SCALE, W, H } from '../scenarios/bm25-score-by-hand/visuals/bm25Model.js';
import { DROP, CLOSE_IN, COLOR, LEFT, CHIP_X, CHIP_PITCH, CHIP_Y, CHIP_H, HEAD_Y, ROW_Y, ROW_PITCH, CELL_X, CELL_PITCH, CELL_W, CELL_H, COUNT_X, BAR_X, BAR_H } from '../scenarios/bm25-score-by-hand/visuals/bm25Model.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/bm25-score-by-hand/python/fixtures/chunks.json');
const expected = read('../scenarios/bm25-score-by-hand/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const queryWords = tokenize(data.query);
  assert.deepEqual(queryWords, ['rotate', 'api', 'key']);
  assert.deepEqual(tokenize('Rotate  an API\tkey'), ['rotate', 'an', 'api', 'key']);
  assert.deepEqual(tokenize(''), []);
  const { weights, containing } = wordWeights(data.chunks, queryWords);
  assert.deepEqual(containing, { rotate: 2, api: 3, key: 2 });
  close(weights.rotate, Math.log(3.5 / 2.5 + 1));
  close(weights.api, Math.log(2.5 / 3.5 + 1));
  const top = bm25(data.chunks['rotate-key'], queryWords, weights, 10.6);
  close(top.score, top.parts.rotate + top.parts.api + top.parts.key);
  assert.equal(top.score.toFixed(3), '2.545');
  assert.equal(bm25(data.chunks['key-overview'], queryWords, weights, 10.6).score.toFixed(3), '1.991');
  assert.equal(bm25(data.chunks.invoices, queryWords, weights, 10.6).score, 0);
  close(bm25('key filler', ['key'], { key: 1 }, 2).score, 1);
  assert.notEqual(bm25(data.chunks['key-overview'], queryWords, weights, 10.6, 1.2, 0).score, bm25(data.chunks['key-overview'], queryWords, weights, 10.6).score);
  assert.deepEqual(Object.keys(data.chunks).map((name) => rawCount(data.chunks[name], queryWords)), [3, 8, 1, 1, 0]);
  assert.deepEqual(rank({ a: 1, b: 2, c: 1, d: 2 }), ['b', 'd', 'a', 'c'], 'equal scores keep their order');
  assert.throws(() => bm25('key', ['key'], { key: 1 }, 0), /average_length must be above 0, got 0/);
  assert.throws(() => bm25('key', ['billing'], { key: 1 }, 5), /no weight for billing/);
  assert.equal(Object.keys(data.chunks).length, 5, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under a second, a little over half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1 && beat.duration <= 6, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'count', 'weight', 'weight', 'weight', 'score', 'score', 'compare', 'rest', 'rank', 'practice']);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'weight').map((b) => b.label), ['rotate', 'api', 'key']);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'score').map((b) => b.label), ['rotate-key', 'key-overview']);
  assert.deepEqual(detailedChunks(trace), ['rotate-key', 'key-overview']);
  assert.equal(repeatedWord(trace), 'key');
  assert.equal(beatOf('compare').label, 'key');
});

test('captions state the measured counts, weights, parts, and rankings', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['5 runbook chunks and the query "rotate api key"',
    'key-overview is 23 words long and says api 4 times and key 4 times',
    'What shipped ranks by how many times the query\'s words appear: 3, 8, 1, 1, 0. key-overview wins with 8, and it never says rotate',
    'rotate is in 2 of 5 chunks, so its weight is 0.875',
    'api is in 3 of 5 chunks, so its weight is 0.539. The more chunks hold a word, the less it tells them apart',
    'key is in 2 of 5 chunks, so its weight is 0.875',
    'rotate-key, 8 words, shorter than the 10.6 average: rotate once, 0.973; api once, 0.599; key once, 0.973. Total 2.545',
    'key-overview, 23 words, longer than the 10.6 average: rotate never, 0; api 4 times, 0.759; key 4 times, 1.232. Total 1.991',
    '4 mentions of key in key-overview earn 1.232, only 1.27 times the 0.973 that one mention earned in rotate-key',
    'webhooks 1.064, api-reference 0.655, invoices 0.000. webhooks and api-reference each hold one query word in 6 words. rotate is rarer than api, so it earns more',
    'Ranked by bm25: rotate-key, key-overview, webhooks. The chunk that answers the question is first. By raw count it came second, behind key-overview',
    'Practice variation: return each word\'s part with the total']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the raw counts are read off one chunk at a time, and the winner is boxed only after all five', () => {
  const count = beatOf('count');
  assert.deepEqual(scene(count.start).rows.map((row) => row.count), [0, 0, 0, 0, 0]);
  let previous = 0;
  for (let t = count.start; t < count.start + count.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.rows.filter((row) => row.count > 0).length;
    assert.ok(shown >= previous && shown - previous <= 1, `one more count at a time (${t})`);
    previous = shown;
    at.rows.forEach((row, index) => { if (row.count > 0 && index > 0) assert.ok(at.rows[index - 1].count > 0, 'top to bottom'); });
    if (at.countFirst > 0) assert.ok(at.rows.every((row) => row.count === 1), 'the box waits for every count');
  }
  assert.equal(previous, 5);
  const end = scene(count.start + count.duration - 0.01);
  assert.equal(end.countFirst, 1);
  assert.deepEqual(end.rows.map((row) => row.rawCount), [3, 8, 1, 1, 0]);
  assert.equal(end.rankings.rawCount[0], 'key-overview');
  assert.ok(end.rows.every((row) => Object.values(row.segments).every((growth) => growth === 0)), 'no bm25 bar yet');
});

test('each weight beat marks the chunks that hold the word, then writes its weight', () => {
  for (const word of trace.queryWords) {
    const beat = beatOf('weight', word);
    const early = scene(beat.start + 0.05);
    assert.equal(early.focus.word, word);
    assert.equal(early.focus.mark, 0);
    assert.equal(early.weights.find((entry) => entry.word === word).alpha, 0, 'no weight before the chunks are marked');
    const marked = scene(beat.start + 0.8);
    assert.equal(marked.focus.mark, 1);
    assert.equal(marked.weights.find((entry) => entry.word === word).alpha, 0);
    assert.equal(marked.rows.filter((row) => row.words.includes(word)).length, expected.weights[word].containing, 'the marked rows are the chunks that hold the word');
    const end = scene(beat.start + beat.duration - 0.01);
    const entry = end.weights.find((candidate) => candidate.word === word);
    assert.deepEqual([entry.alpha, entry.containing, entry.weight], [1, expected.weights[word].containing, expected.weights[word].weight]);
  }
  const afterAll = scene(beatOf('score', 'rotate-key').start);
  assert.deepEqual(afterAll.weights.map((entry) => entry.alpha), [1, 1, 1]);
  assert.equal(afterAll.focus, null);
});

test('a chunk is scored one query word at a time, and its total waits for the last segment', () => {
  for (const name of ['rotate-key', 'key-overview']) {
    const beat = beatOf('score', name);
    const index = trace.chunks.findIndex((chunk) => chunk.name === name);
    let previous = [0, 0, 0];
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const at = scene(t);
      assert.equal(at.scoring, name);
      const row = at.rows[index];
      const growth = trace.queryWords.map((word) => row.segments[word]);
      growth.forEach((value, order) => {
        assert.ok(value >= previous[order], 'a segment only grows');
        if (order > 0 && value > 0) assert.equal(growth[order - 1], 1, 'the next word starts after the one before is drawn');
      });
      if (row.total > 0) assert.deepEqual(growth, [1, 1, 1], 'the total waits for every segment');
      previous = growth;
      for (const other of at.rows) {
        if (trace.chunks.findIndex((chunk) => chunk.name === other.name) > index) assert.ok(Object.values(other.segments).every((value) => value === 0), 'later rows wait');
      }
    }
    const end = scene(beat.start + beat.duration - 0.01).rows[index];
    assert.equal(end.total, 1);
    assert.deepEqual(end.parts, expected.chunks[index].parts);
    assert.equal(end.bm25, expected.chunks[index].bm25);
    const drawn = trace.queryWords.reduce((sum, word) => sum + end.parts[word] * BAR_SCALE * end.segments[word], 0);
    assert.ok(Math.abs(drawn - end.bm25 * BAR_SCALE) < 0.001, 'the bar is as long as the score');
    assert.ok(596 + drawn + 60 <= W, 'the longest bar and its total fit the canvas');
  }
});

test('the comparison lights the repeated word in both chunks, then the rest are scored in row order', () => {
  const compare = beatOf('compare');
  const during = scene(compare.start + 1.5);
  assert.deepEqual([during.compare.word, during.compare.names, during.compare.mark], ['key', ['rotate-key', 'key-overview'], 1]);
  assert.equal(scene(compare.start + compare.duration + 0.01).compare, null);
  const rest = beatOf('rest');
  const order = [];
  for (let t = rest.start; t < rest.start + rest.duration; t += 0.05) {
    const at = scene(t);
    if (at.scoring && order[order.length - 1] !== at.scoring) order.push(at.scoring);
    const [webhooks, reference, invoices] = at.rows.slice(2);
    if (reference.total > 0) assert.equal(webhooks.total, 1);
    if (invoices.total > 0) assert.equal(reference.total, 1);
  }
  assert.deepEqual(order, ['webhooks', 'api-reference', 'invoices']);
  assert.deepEqual(scene(rest.start + rest.duration - 0.01).rows.map((row) => row.total), [1, 1, 1, 1, 1]);
});

test('the final scene holds both rankings, every score, and the practice line', () => {
  const rankBeat = beatOf('rank');
  assert.equal(scene(rankBeat.start).bm25First, 0, 'the bm25 winner is boxed only in the ranking beat');
  assert.equal(scene(rankBeat.start + 0.1).rankLines, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.countFirst, end.bm25First, end.rankLines, end.practice], [1, 1, 1, 1]);
  assert.deepEqual(end.rankings, expected.rankings);
  assert.deepEqual(end.rows.map((row) => [row.name, row.rawCount, row.bm25]), expected.chunks.map((chunk) => [chunk.name, chunk.rawCount, chunk.bm25]));
  assert.ok(end.rows.every((row) => row.appear === 1 && row.count === 1 && row.total === 1 && row.cells === row.length));
  assert.ok(end.rows.every((row) => Object.values(row.segments).every((value) => value === 1)));
  assert.deepEqual(end.weights.map((entry) => entry.alpha), [1, 1, 1]);
  assert.equal(end.focus, null);
  assert.equal(end.compare, null);
  assert.equal(scene(beatOf('practice').start).practice, 0);
});

test('every sampled moment is consistent: five rows, real words, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 5);
    for (const row of at.rows) {
      assert.deepEqual(row.words, tokenize(data.chunks[row.name]));
      assert.equal(row.words.length, row.length);
      assert.ok(row.cells >= 0 && row.cells <= row.length);
      for (const value of [row.appear, row.count, row.total, ...Object.values(row.segments)]) assert.ok(value >= 0 && value <= 1);
      if (row.total > 0) assert.ok(Object.values(row.segments).every((value) => value === 1));
    }
    for (const value of [at.countFirst, at.bm25First, at.rankLines, at.practice]) assert.ok(value >= 0 && value <= 1);
    if (at.bm25First > 0) assert.ok(at.rows.every((row) => row.total === 1), 'the winner is boxed after every chunk is scored');
    if (at.beat !== 'intro') assert.ok(at.rows.every((row) => row.appear === 1 && row.cells === row.length));
  }
  const intro = beatOf('intro');
  const shown = [];
  for (let t = 0; t < intro.duration; t += 0.05) shown.push(scene(t).rows.filter((row) => row.appear > 0).length);
  assert.deepEqual(shown.slice().sort((a, b) => a - b), shown, 'rows appear top to bottom and stay');
  assert.equal(scene(intro.duration - 0.01).rows.every((row) => row.cells === row.length), true);
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'fill', 'beginPath', 'measureText']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = scene(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const framesIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]); return out; };
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there.
const comesIn = (values, rest, what, below = false) => {
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
};
// A box drawn with strokeRect that closes in on its place from CLOSE_IN px out; gives when it was first seen.
const boxCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.strokes.find((item) => item.color === color && item.alpha > 0 && within(item.x + item.w / 2, box[0] + box[2] / 2, 1e-6) && within(item.y + item.h / 2, box[1] + box[3] / 2, 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.w);
  assert.ok(widths.length > 0, `${what} is drawn`);
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const rowTop = (row) => ROW_Y + row * ROW_PITCH;
const rowOf = (name) => trace.chunks.findIndex((chunk) => chunk.name === name);
// Where each segment of a chunk's whole bar starts, added up as drawScene adds them.
const segmentsOf = (chunk) => {
  let x = BAR_X;
  return trace.queryWords.map((word, index) => {
    const width = chunk.parts[word] * BAR_SCALE;
    const segment = { word, index, x, width };
    if (width > 0) x += width;
    return segment;
  }).concat([{ end: x }]);
};
const barEnd = (chunk) => segmentsOf(chunk).at(-1).end;
const LINES_Y = ROW_Y + trace.chunks.length * ROW_PITCH + 16;

test('each row drops into place top to bottom, and its cells drop into the strip one after another, left to right', () => {
  const frames = framesIn(beatOf('intro'));
  const firsts = trace.chunks.map((chunk, row) => {
    const top = rowTop(row);
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === chunk.name && within(item.x, LEFT) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), top + 17, `the row of ${chunk.name}`);
    for (const [, drawn, name] of seen) assert.ok(drawn.texts.some((item) => item.text === `${chunk.length} words` && within(item.y, name.y + 15, 1e-9)), `the length of ${chunk.name} moves with its name`);
    const cells = tokenize(data.chunks[chunk.name]).map((word, position) => {
      const x = CELL_X + position * CELL_PITCH;
      const seenCell = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => within(rect.x, x) && rect.w === CELL_W && rect.h === CELL_H && rect.alpha > 0 && rect.y >= top + 11 - DROP - 1e-9 && rect.y <= top + 11 + 1e-9)]).filter(([, rect]) => rect);
      comesIn(seenCell.map(([, rect]) => rect.y), top + 11, `cell ${position + 1} of ${chunk.name}`);
      return seenCell[0][0];
    });
    rising(cells, `the cells of ${chunk.name} come left to right`);
    assert.equal(distinct(cells), chunk.length, `the cells of ${chunk.name} come one after another`);
    return seen[0][0];
  });
  rising(firsts, 'one row after another');
  assert.equal(distinct(firsts), trace.chunks.length);
});

test('the raw counts drop in one row at a time, top to bottom, and the red box closes in on the winner once all five are in', () => {
  const frames = framesIn(beatOf('count'));
  const firsts = trace.chunks.map((chunk, row) => {
    const rest = rowTop(row) + 25;
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === String(chunk.rawCount) && within(item.x, COUNT_X) && item.alpha > 0 && item.y >= rest - DROP - 1 && item.y <= rest + 1e-9)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rest, `the count of ${chunk.name}`);
    return seen[0][0];
  });
  rising(firsts, 'one count after another');
  assert.equal(distinct(firsts), trace.chunks.length);
  const winner = rowOf(trace.rankings.rawCount[0]);
  assert.equal(trace.rankings.rawCount[0], 'key-overview');
  const boxed = boxCloses(frames, COLOR.red, [COUNT_X - 28, rowTop(winner) + 6, 38, 28], 'the red box on key-overview');
  assert.ok(boxed > Math.max(...firsts), 'the box comes after all five counts');
});

test("in each weight beat the box closes in on the word's chip, markers slide in beside exactly the rows that hold the word, and the weight drops in beside the chip", () => {
  trace.queryWords.forEach((word, index) => {
    const frames = framesIn(beatOf('weight', word));
    const x = CHIP_X + index * CHIP_PITCH;
    const chipW = word.length * 6 + 16;
    boxCloses(frames, COLOR.ink, [x - 2, CHIP_Y - 2, chipW + 4, CHIP_H + 4], `the box on the ${word} chip`);
    const holders = trace.chunks.map((chunk, row) => row).filter((row) => tokenize(data.chunks[trace.chunks[row].name]).includes(word));
    assert.equal(holders.length, trace.weights[word].containing);
    const markerAt = (drawn, row) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.words[index] && item.alpha > 0 && within((item.box[1] + item.box[3]) / 2, rowTop(row) + 20, 1e-6));
    for (const row of holders) {
      const lefts = frames.map(([, drawn]) => markerAt(drawn, row)).filter(Boolean).map((item) => item.box[0]);
      rising(lefts, `the marker beside ${trace.chunks[row].name}`);
      assert.ok(distinct(lefts) >= 5 && within(lefts[0], CELL_X - 14 - DROP, 1) && within(lefts[lefts.length - 1], CELL_X - 14, 1e-9), `the marker beside ${trace.chunks[row].name} slides in`);
    }
    for (let row = 0; row < trace.chunks.length; row += 1) {
      if (!holders.includes(row)) assert.ok(frames.every(([, drawn]) => !markerAt(drawn, row)), `no marker beside ${trace.chunks[row].name}, which lacks ${word}`);
    }
    const { containing, weight } = trace.weights[word];
    comesIn(ys(frames, (item) => item.text === `in ${containing} of ${trace.n} chunks: weight ${weight.toFixed(3)}` && within(item.x, x + chipW + 8)), CHIP_Y + 15, `the weight of ${word}`);
  });
});

test('a chunk is scored one word at a time: each segment grows, its value fades in once it is whole, and the total drops in at the end of the bar', () => {
  for (const name of detailedChunks(trace)) {
    const frames = framesIn(beatOf('score', name));
    const row = rowOf(name);
    const chunk = trace.chunks[row];
    const top = rowTop(row);
    const firsts = [];
    for (const { word, index, x, width } of segmentsOf(chunk).slice(0, -1)) {
      if (width <= 0) continue;
      const own = (drawn) => drawn.rects.find((rect) => rect.color === COLOR.words[index] && within(rect.x, x, 1e-9) && within(rect.y, top + 9));
      const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((rect) => rect.w);
      rising(widths, `the ${word} segment of ${name}`);
      assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], width, 1e-9), `the ${word} segment of ${name} grows to its part`);
      firsts.push(frames.find(([, drawn]) => own(drawn))[0]);
      const alphas = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === chunk.parts[word].toFixed(3) && within(item.x, x + width / 2, 1e-6))).filter(Boolean).map((item) => item.alpha);
      rising(alphas, `the value of ${word} in ${name}`);
      assert.ok(distinct(alphas) >= 5 && within(alphas[alphas.length - 1], 1, 1e-9), `the value of ${word} in ${name} fades in once the segment is whole`);
    }
    rising(firsts, `the segments of ${name} grow one word after another`);
    assert.equal(distinct(firsts), firsts.length);
    comesIn(ys(frames, (item) => item.text === chunk.bm25.toFixed(3) && within(item.x, barEnd(chunk) + 8, 1e-6)), top + 25, `the total of ${name}`);
  }
});

test('the outline closes in on the repeated word in both bars while the other segments dim', () => {
  const frames = framesIn(beatOf('compare'));
  const word = repeatedWord(trace);
  assert.deepEqual([word, trace.chunks[rowOf('key-overview')].counts.key, trace.chunks[rowOf('rotate-key')].counts.key], ['key', 4, 1]);
  for (const name of detailedChunks(trace)) {
    const row = rowOf(name);
    const chunk = trace.chunks[row];
    const segments = segmentsOf(chunk).slice(0, -1);
    const { x, width } = segments.find((segment) => segment.word === word);
    boxCloses(frames, COLOR.ink, [x - 1.5, rowTop(row) + 7.5, width + 3, BAR_H + 3], `the outline on ${word} in ${name}`);
    for (const other of segments.filter((segment) => segment.word !== word && segment.width > 0)) {
      const alphas = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.words[other.index] && within(rect.x, other.x, 1e-9) && within(rect.y, rowTop(row) + 9))).map((rect) => rect.alpha);
      rising(alphas.map((alpha) => -alpha), `the ${other.word} segment of ${name} dims`);
      assert.ok(within(alphas[0], 1, 1e-9) && within(alphas[alphas.length - 1], 0.4, 1e-9), `the ${other.word} segment of ${name} dims`);
    }
  }
});

test('the other three chunks are scored in row order: their segments grow, their values fade in, and each total drops in', () => {
  const frames = framesIn(beatOf('rest'));
  const rest = trace.chunks.filter((chunk) => !detailedChunks(trace).includes(chunk.name));
  assert.deepEqual(rest.map((chunk) => chunk.name), ['webhooks', 'api-reference', 'invoices']);
  const firsts = rest.map((chunk) => {
    const row = rowOf(chunk.name);
    for (const { word, index, x, width } of segmentsOf(chunk).slice(0, -1)) {
      if (width <= 0) continue;
      const widths = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.words[index] && within(rect.x, x, 1e-9) && within(rect.y, rowTop(row) + 9))).filter(Boolean).map((rect) => rect.w);
      rising(widths, `the ${word} segment of ${chunk.name}`);
      assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], width, 1e-9), `the ${word} segment of ${chunk.name} grows to its part`);
    }
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === chunk.bm25.toFixed(3) && within(item.x, barEnd(chunk) + 8, 1e-6) && item.alpha > 0)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rowTop(row) + 25, `the total of ${chunk.name}`);
    return seen[0][0];
  });
  rising(firsts, 'in row order');
  assert.equal(distinct(firsts), rest.length);
});

test("the green box closes in on the winner's total, and the two ranking lines rise in with their swatches", () => {
  const frames = framesIn(beatOf('rank'));
  const winner = trace.chunks[rowOf(trace.rankings.bm25[0])];
  assert.equal(winner.name, 'rotate-key');
  const boxed = boxCloses(frames, COLOR.green, [barEnd(winner) + 3, rowTop(rowOf(winner.name)) + 6, 50, 28], 'the green box on rotate-key');
  const raw = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === 'first by raw count (what shipped)' && item.alpha > 0)]).filter(([, item]) => item);
  comesIn(raw.map(([, item]) => item.y), LINES_Y, 'the raw-count line', true);
  comesIn(ys(frames, (item) => item.text === 'first by bm25'), LINES_Y + 22, 'the bm25 line', true);
  comesIn(ys(frames, (item) => item.text === trace.rankings.bm25.slice(0, 3).join(', ')), LINES_Y + 22, 'the bm25 ranking', true);
  const swatches = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.red && rect.w === 10 && rect.h === 10)).filter(Boolean).map((rect) => rect.y);
  comesIn(swatches, LINES_Y - 9, 'the red swatch', true);
  assert.ok(boxed < raw[0][0], 'the box first, then the lines');
});

test("the practice line rises in, and rings close on the winner's three segments one after another, each in the color of its word", () => {
  const frames = framesIn(beatOf('practice'));
  comesIn(ys(frames, (item) => item.text === 'practice: bm25 returns two values'), LINES_Y + 46, 'the practice line', true);
  const winner = trace.chunks[rowOf(trace.rankings.bm25[0])];
  const top = rowTop(rowOf(winner.name));
  const firsts = segmentsOf(winner).slice(0, -1).map(({ word, index, x, width }) => ringCloses(frames, COLOR.words[index], [x - 3, top + 6, width + 6, BAR_H + 6], `the ${word} segment of ${winner.name}`));
  rising(firsts, 'one segment after another');
  assert.equal(distinct(firsts), trace.queryWords.length);
  const line = frames.at(-1)[1].texts.find((item) => item.text.startsWith(`${winner.bm25.toFixed(3)} and {`));
  assert.ok(line && trace.queryWords.every((word) => line.text.includes(`${word}: ${winner.parts[word].toFixed(3)}`)), 'the line names the parts the rings mark');
});

test('every step ends on its own picture: no ring, every text, cell, marker, swatch and box in place', () => {
  const tops = trace.chunks.map((chunk, row) => rowTop(row));
  const rests = [36, CHIP_Y + 15, HEAD_Y, ...tops.flatMap((top) => [top + 17, top + 24, top + 25, top + 32]), LINES_Y, LINES_Y + 22, LINES_Y + 46];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => item.w === CELL_W && item.h === CELL_H)) assert.ok(tops.some((top) => within(rect.y, top + 11, 1e-9)), `a cell in its strip at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => item.w === 10 && item.h === 10)) assert.ok([LINES_Y, LINES_Y + 22, LINES_Y + 46].some((y) => within(rect.y, y - 9, 1e-9)), `a swatch in place at the end of ${beat.kind}`);
    for (const marker of drawn.paths.filter((item) => item.kind === 'fill')) assert.ok(within(marker.box[0], CELL_X - 14, 1e-9), `a marker in place at the end of ${beat.kind}`);
    for (const box of drawn.strokes) assert.ok([28, CHIP_H + 4, BAR_H + 3].some((h) => within(box.h, h, 1e-9)), `a box at its own size at the end of ${beat.kind}`);
  }
});
