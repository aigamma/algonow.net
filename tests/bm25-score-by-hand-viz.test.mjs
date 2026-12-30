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

// ------------------------------------------------------------------ further inputs
// After each rest the figure scores two further sets of chunks, each traced by the Python solution in
// alternate-traces.json: "renew tls cert", where the chunk that answers came third by raw count, behind a certificate
// inventory and a tls policy, then "purge cdn cache", where the winner never says the word the raw-count winner
// repeats, so there is nothing to compare, and wins on rare words although it is longer than the average. Each must
// replay its stored trace; its captions and drawn lines must state its own counts, weights, parts and rankings; its rows,
// cells, counts, boxes, markers, segments, totals, lines and rings must move as the lesson's do, at its own places; and
// every text must stay on the canvas and apart from the others.
import { LINE_TEXT_X } from '../scenarios/bm25-score-by-hand/visuals/bm25Model.js';

const alternateTraces = read('../scenarios/bm25-score-by-hand/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const timelineOf = (trace) => { try { return buildTimeline(trace); } catch (error) { return { error, beats: [], markers: [], duration: 0 }; } };
const alternates = read('../scenarios/bm25-score-by-hand/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: timelineOf(own) };
});
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = sceneFor(run, seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const framesFor = (run, beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(run, t)]); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const rowIn = (run, name) => run.trace.chunks.findIndex((chunk) => chunk.name === name);
// Where each segment of a chunk's whole bar starts, added up as drawScene adds them.
const segmentsIn = (run, chunk) => {
  let x = BAR_X;
  return run.trace.queryWords.map((word, index) => {
    const width = chunk.parts[word] * BAR_SCALE;
    const segment = { word, index, x, width };
    if (width > 0) x += width;
    return segment;
  }).concat([{ end: x }]);
};
const barEndIn = (run, chunk) => segmentsIn(run, chunk).at(-1).end;
const linesYOf = (run) => ROW_Y + run.trace.chunks.length * ROW_PITCH + 16;
const three = (x) => x.toFixed(3);
const timesOf = (count) => (count === 1 ? 'once' : `${count} times`);
const listOf = (items) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A set of chunks read again from its text alone, without the model: each query word's chunks and weight from the
// formula, each chunk's words, counts, raw count, parts and total, and both rankings (a stable sort keeps ties in order).
const readChunks = (input) => {
  const words = input.query.toLowerCase().split(/\s+/).filter(Boolean);
  const names = Object.keys(input.chunks);
  const texts = names.map((name) => input.chunks[name].toLowerCase().split(/\s+/).filter(Boolean));
  const average = texts.reduce((sum, text) => sum + text.length, 0) / names.length;
  const containing = {};
  const weight = {};
  for (const word of words) {
    containing[word] = texts.filter((text) => text.includes(word)).length;
    weight[word] = Math.log(1 + (names.length - containing[word] + 0.5) / (containing[word] + 0.5));
  }
  const chunks = names.map((name, index) => {
    const text = texts[index];
    const counts = Object.fromEntries(words.map((word) => [word, text.filter((each) => each === word).length]));
    const factor = 1 - input.b + (input.b * text.length) / average;
    const parts = Object.fromEntries(words.map((word) => [word, (weight[word] * counts[word] * (input.k1 + 1)) / (counts[word] + input.k1 * factor)]));
    return { name, length: text.length, counts, raw: words.reduce((sum, word) => sum + counts[word], 0), parts, total: words.reduce((sum, word) => sum + parts[word], 0) };
  });
  return { words, average, containing, weight, chunks, byRaw: [...chunks].sort((a, b) => b.raw - a.raw), byTotal: [...chunks].sort((a, b) => b.total - a.total) };
};
// Every caption of a set of chunks, written from that reading.
const captionsFrom = (input) => {
  const r = readChunks(input);
  const { words, chunks } = r;
  const n = chunks.length;
  const shipped = r.byRaw[0];
  const best = r.byTotal[0];
  const said = words.filter((word) => shipped.counts[word] > 0).map((word) => `${word} ${timesOf(shipped.counts[word])}`);
  const unsaid = words.filter((word) => shipped.counts[word] === 0);
  const out = [
    `${n} runbook chunks and the query "${input.query}". Each cell is a word, and the colored cells are the query's words. ${shipped.name} is ${shipped.length} words long and says ${said.join(' and ')}.`,
    `What shipped ranks by how many times the query's words appear: ${chunks.map((chunk) => chunk.raw).join(', ')}. ${shipped.name} wins with ${shipped.raw}, and it never says ${unsaid.join(' or ')}.`,
  ];
  const lightest = words.reduce((a, b) => (r.weight[a] <= r.weight[b] ? a : b));
  for (const word of words) out.push(`${word} is in ${r.containing[word]} of ${n} chunks, so its weight is ${three(r.weight[word])}.${word === lightest ? ' The more chunks hold a word, the less it tells them apart.' : ''}`);
  const detailed = chunks.filter((chunk) => chunk === shipped || chunk === best);
  for (const chunk of detailed) {
    const terms = words.map((word) => (chunk.counts[word] === 0 ? `${word} never, 0` : `${word} ${timesOf(chunk.counts[word])}, ${three(chunk.parts[word])}`));
    out.push(`${chunk.name}, ${chunk.length} words, ${chunk.length < r.average ? 'shorter' : 'longer'} than the ${r.average.toFixed(1)} average: ${terms.join('; ')}. Total ${three(chunk.total)}.`);
  }
  const top = words.reduce((a, b) => (shipped.counts[a] > shipped.counts[b] ? a : b));
  if (shipped.counts[top] > 1 && best.counts[top] > 0) {
    out.push(`${shipped.counts[top]} mentions of ${top} in ${shipped.name} earn ${three(shipped.parts[top])}, only ${(shipped.parts[top] / best.parts[top]).toFixed(2)} times the ${three(best.parts[top])} that one mention earned in ${best.name}: repeats saturate, and the long chunk is discounted.`);
  }
  const rest = chunks.filter((chunk) => !detailed.includes(chunk));
  let line = `${rest.map((chunk) => `${chunk.name} ${three(chunk.total)}`).join(', ')}.`;
  const single = rest.filter((chunk) => chunk.raw === 1);
  if (single.length >= 2 && single[0].length === single[1].length && single[0].total !== single[1].total) {
    const [high, low] = single[0].total > single[1].total ? [single[0], single[1]] : [single[1], single[0]];
    const wordOf = (chunk) => words.find((word) => chunk.counts[word] === 1);
    line += ` ${high.name} and ${low.name} each hold one query word in ${high.length} words. ${wordOf(high)} is rarer than ${wordOf(low)}, so it earns more.`;
  }
  out.push(line);
  const place = r.byRaw.indexOf(best);
  out.push(`Ranked by bm25: ${r.byTotal.slice(0, 3).map((chunk) => chunk.name).join(', ')}. The chunk that answers the question is first. By raw count it came ${['first', 'second', 'third', 'fourth', 'fifth'][place]}, behind ${listOf(r.byRaw.slice(0, place).map((chunk) => chunk.name))}.`);
  out.push(`Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: ${shipped.name} earned nothing for ${unsaid.join(' or ')}.`);
  return out;
};
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["5 runbook chunks and the query \"rotate api key\". Each cell is a word, and the colored cells are the query's words. key-overview is 23 words long and says api 4 times and key 4 times.", null],
    ["What shipped ranks by how many times the query's words appear: 3, 8, 1, 1, 0. key-overview wins with 8, and it never says rotate.", null],
    ["rotate is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["api is in 3 of 5 chunks, so its weight is 0.539. The more chunks hold a word, the less it tells them apart.", null],
    ["key is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["rotate-key, 8 words, shorter than the 10.6 average: rotate once, 0.973; api once, 0.599; key once, 0.973. Total 2.545.", null],
    ["key-overview, 23 words, longer than the 10.6 average: rotate never, 0; api 4 times, 0.759; key 4 times, 1.232. Total 1.991.", null],
    ["4 mentions of key in key-overview earn 1.232, only 1.27 times the 0.973 that one mention earned in rotate-key: repeats saturate, and the long chunk is discounted.", null],
    ["webhooks 1.064, api-reference 0.655, invoices 0.000. webhooks and api-reference each hold one query word in 6 words. rotate is rarer than api, so it earns more.", null],
    ["Ranked by bm25: rotate-key, key-overview, webhooks. The chunk that answers the question is first. By raw count it came second, behind key-overview.", null],
    ["Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: key-overview earned nothing for rotate.", null]],
  [
    ["5 runbook chunks and the query \"renew tls cert\". Each cell is a word, and the colored cells are the query's words. cert-inventory is 23 words long and says tls 2 times and cert 3 times.", null],
    ["What shipped ranks by how many times the query's words appear: 5, 4, 3, 1, 1. cert-inventory wins with 5, and it never says renew.", null],
    ["renew is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["tls is in 3 of 5 chunks, so its weight is 0.539.", null],
    ["cert is in 4 of 5 chunks, so its weight is 0.288. The more chunks hold a word, the less it tells them apart.", null],
    ["cert-inventory, 23 words, longer than the 16.2 average: renew never, 0; tls 2 times, 0.663; cert 3 times, 0.415. Total 1.078.", null],
    ["renew-cert, 10 words, shorter than the 16.2 average: renew once, 1.038; tls once, 0.639; cert once, 0.341. Total 2.018.", null],
    ["3 mentions of cert in cert-inventory earn 0.415, only 1.22 times the 0.341 that one mention earned in renew-cert: repeats saturate, and the long chunk is discounted.", null],
    ["tls-policy 1.008, renew-domain 0.952, on-call 0.331.", null],
    ["Ranked by bm25: renew-cert, cert-inventory, tls-policy. The chunk that answers the question is first. By raw count it came third, behind cert-inventory and tls-policy.", null],
    ["Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: cert-inventory earned nothing for renew.", null]],
  [
    ["5 runbook chunks and the query \"purge cdn cache\". Each cell is a word, and the colored cells are the query's words. cache-sizing is 18 words long and says cache 4 times.", null],
    ["What shipped ranks by how many times the query's words appear: 4, 3, 1, 1, 1. cache-sizing wins with 4, and it never says purge or cdn.", null],
    ["purge is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["cdn is in 1 of 5 chunks, so its weight is 1.386.", null],
    ["cache is in 3 of 5 chunks, so its weight is 0.539. The more chunks hold a word, the less it tells them apart.", null],
    ["cache-sizing, 18 words, longer than the 10.6 average: purge never, 0; cdn never, 0; cache 4 times, 0.814. Total 0.814.", null],
    ["purge-cdn, 12 words, longer than the 10.6 average: purge 2 times, 1.161; cdn once, 1.315; cache never, 0. Total 2.476.", null],
    ["purge-logs 1.017, app-cache 0.626, db-cache 0.574. purge-logs and app-cache each hold one query word in 7 words. purge is rarer than cache, so it earns more.", null],
    ["Ranked by bm25: purge-cdn, purge-logs, cache-sizing. The chunk that answers the question is first. By raw count it came second, behind cache-sizing.", null],
    ["Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: cache-sizing earned nothing for purge or cdn.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["5 runbook chunks and the query \"rotate api key\". Each cell is a word, and the colored cells are the query's words. key-overview is 23 words long and says api 4 times and key 4 times.", null],
    ["What shipped ranks by how many times the query's words appear: 3, 8, 1, 1, 0. key-overview wins with 8, and it never says rotate.", null],
    ["rotate is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["api is in 3 of 5 chunks, so its weight is 0.539. The more chunks hold a word, the less it tells them apart.", null],
    ["key is in 2 of 5 chunks, so its weight is 0.875.", null],
    ["rotate-key, 8 words, shorter than the 10.6 average: rotate once, 0.973; api once, 0.599; key once, 0.973. Total 2.545.", null],
    ["key-overview, 23 words, longer than the 10.6 average: rotate never, 0; api 4 times, 0.759; key 4 times, 1.232. Total 1.991.", null],
    ["4 mentions of key in key-overview earn 1.232, only 1.27 times the 0.973 that one mention earned in rotate-key: repeats saturate, and the long chunk is discounted.", null],
    ["webhooks 1.064, api-reference 0.655, invoices 0.000. webhooks and api-reference each hold one query word in 6 words. rotate is rarer than api, so it earns more.", null],
    ["Ranked by bm25: rotate-key, key-overview, webhooks. The chunk that answers the question is first. By raw count it came second, behind key-overview.", null],
    ["Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: key-overview earned nothing for rotate.", null]];

test('the further inputs replay what the Python solution does, and their captions and drawn lines state their own counts, weights, parts and rankings', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) assert.equal(run.timeline.error, undefined, `${run.label} is refused: ${run.timeline.error?.message}`);
  for (const run of alternates) assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions are word for word as published');
  for (const run of runs) {
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: every caption, worked out again from the chunks`);
    // The finished picture draws the same numbers: each weight beside its chip, each row's name, length, raw count and
    // total, both rankings, and the practice line.
    const r = readChunks(run.data);
    const end = drawnFor(run, run.timeline.duration).texts;
    const has = (text, where) => end.some((item) => item.text === text && where(item));
    for (const word of r.words) assert.ok(has(`in ${r.containing[word]} of ${r.chunks.length} chunks: weight ${three(r.weight[word])}`, (item) => within(item.y, CHIP_Y + 15)), `${run.label}: the weight of ${word}`);
    r.chunks.forEach((chunk, row) => {
      const top = rowTop(row);
      assert.ok(has(chunk.name, (item) => within(item.x, LEFT) && within(item.y, top + 17)), `${run.label}: the name of ${chunk.name}`);
      assert.ok(has(`${chunk.length} words`, (item) => within(item.y, top + 32)), `${run.label}: the length of ${chunk.name}`);
      assert.ok(has(String(chunk.raw), (item) => within(item.x, COUNT_X) && within(item.y, top + 25)), `${run.label}: the raw count of ${chunk.name}`);
      assert.ok(has(three(chunk.total), (item) => within(item.x, barEndIn(run, run.trace.chunks[row]) + 8, 1e-6) && within(item.y, top + 25)), `${run.label}: the total of ${chunk.name}`);
    });
    const Y = linesYOf(run);
    const best = r.byTotal[0];
    for (const [label, text, y] of [['first by raw count (what shipped)', r.byRaw.slice(0, 3).map((chunk) => chunk.name).join(', '), Y],
      ['first by bm25', r.byTotal.slice(0, 3).map((chunk) => chunk.name).join(', '), Y + 22],
      ['practice: bm25 returns two values', `${three(best.total)} and {${r.words.map((word) => `${word}: ${three(best.parts[word])}`).join(', ')}} for ${best.name}`, Y + 46]]) {
      assert.ok(has(label, (item) => within(item.x, LEFT + 16) && within(item.y, y)), `${run.label}: "${label}"`);
      assert.ok(has(text, (item) => within(item.x, LINE_TEXT_X) && within(item.y, y)), `${run.label}: "${text}"`);
    }
  }
  // What the further inputs show that the lesson's own cannot. In the lesson the chunk that answers came second by raw
  // count, it is shorter than the average, the two winners are compared on the word the raw-count winner repeats, and
  // the raw-count winner never says one query word. In the first further input the answer came third, behind two
  // chunks; in the second there is nothing to compare, the winner is longer than the average, and the raw-count winner
  // never says two query words; the note on two chunks of one query word each comes in the lesson and the second only.
  const place = (run) => run.trace.rankings.rawCount.indexOf(run.trace.rankings.bm25[0]);
  assert.deepEqual(runs.map(place), [1, 2, 1]);
  assert.deepEqual(runs.map((run) => repeatedWord(run.trace)), ['key', 'cert', null]);
  assert.deepEqual(runs.map((run) => beatIn(run, 'compare')?.label ?? null), ['key', 'cert', null]);
  const winnerOf = (run) => run.trace.chunks[rowIn(run, run.trace.rankings.bm25[0])];
  assert.deepEqual(runs.map((run) => winnerOf(run).length > run.trace.averageLength), [false, false, true]);
  const shippedOf = (run) => run.trace.chunks[rowIn(run, run.trace.rankings.rawCount[0])];
  assert.deepEqual(runs.map((run) => run.trace.queryWords.filter((word) => shippedOf(run).counts[word] === 0).length), [1, 1, 2]);
  assert.deepEqual(runs.map((run) => beatIn(run, 'rest').caption.includes('each hold one query word')), [true, false, true]);
  assert.deepEqual(runs.map((run) => winnerOf(run).name), ['rotate-key', 'renew-cert', 'purge-cdn'], 'the chunk that answers the question is first');
});

test('each further input: the captions refuse what they cannot state truthfully, and the canvas what it has no room for', () => {
  const [renew, purge] = alternates;
  const broken = (run, change) => () => { const copy = structuredClone(run.trace); change(copy); return buildTimeline(copy); };
  const rekey = (object, from, to) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key === from ? to : key, value]));
  const renameWord = (copy, from, to) => {
    copy.queryWords = copy.queryWords.map((word) => (word === from ? to : word));
    copy.weights = rekey(copy.weights, from, to);
    for (const chunk of copy.chunks) { chunk.counts = rekey(chunk.counts, from, to); chunk.parts = rekey(chunk.parts, from, to); }
  };
  const renameChunk = (copy, from, to) => {
    for (const chunk of copy.chunks) if (chunk.name === from) chunk.name = to;
    for (const key of ['rawCount', 'bm25']) copy.rankings[key] = copy.rankings[key].map((name) => (name === from ? to : name));
  };
  const chunk = (copy, name) => copy.chunks.find((each) => each.name === name);
  assert.throws(broken(renew, (copy) => { copy.n = 6; }), /6 chunks; the rows and the ranking lines have room for three to five/);
  assert.throws(broken(renew, (copy) => { copy.n = 2; }), /2 chunks; the rows and the ranking lines have room for three to five/);
  assert.throws(broken(renew, (copy) => { copy.queryWords.push('ca'); }), /4 query words; the query has room for two or three chips/);
  assert.throws(broken(renew, (copy) => { copy.queryWords = ['renew', 'tls', 'tls']; }), /the query repeats a word; each word has one chip and one weight/);
  assert.throws(broken(renew, (copy) => renameWord(copy, 'renew', 'renewal')), /the chip for "renewal" and its weight run past 354 px/);
  assert.doesNotThrow(broken(renew, (copy) => renameWord(copy, 'renew', 'renews')), 'a first word of six letters fits before the next chip');
  assert.throws(broken(purge, (copy) => renameWord(copy, 'cache', 'cacheable')), /the chip for "cacheable" and its weight run past 896 px/);
  assert.doesNotThrow(broken(purge, (copy) => renameWord(copy, 'cache', 'cachings')), 'a last word of eight letters fits the canvas');
  assert.throws(broken(renew, (copy) => { chunk(copy, 'cert-inventory').length = 25; }), /cert-inventory is 25 words; its strip has room for 24 cells before the raw count/);
  assert.equal(chunk(renew.trace, 'tls-policy').length, 24, 'tls-policy fills the strip and is drawn');
  assert.throws(broken(renew, (copy) => renameChunk(copy, 'renew-domain', 'renew-domain-name')), /the name renew-domain-name runs into its strip/);
  assert.doesNotThrow(broken(renew, (copy) => renameChunk(copy, 'renew-domain', 'renew-the-domain')), 'a name of 16 characters fits');
  assert.throws(broken(renew, (copy) => { chunk(copy, 'tls-policy').rawCount = 5; }), /cert-inventory ties on raw count; the caption says it wins/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'cert-inventory').bm25 = chunk(copy, 'renew-cert').bm25; }), /renew-cert ties on bm25; the caption calls it first/);
  assert.throws(broken(renew, (copy) => { copy.rankings.bm25 = ['cert-inventory', 'renew-cert', 'tls-policy', 'renew-domain', 'on-call']; }), /cert-inventory wins both rankings/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'cert-inventory').counts.renew = 1; }), /cert-inventory must say some of the query's words and never say another/);
  assert.throws(broken(purge, (copy) => { chunk(copy, 'cache-sizing').counts.cache = 0; }), /cache-sizing must say some of the query's words and never say another/);
  assert.throws(broken(renew, (copy) => { copy.weights.tls.weight = copy.weights.cert.weight; }), /two query words share the lightest weight; the caption names one/);
  assert.throws(broken(renew, (copy) => { copy.averageLength = 10; }), /renew-cert is exactly the average length; its caption says shorter or longer/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'renew-domain').rawCount = 3; }), /renew-cert ties on raw count; the caption gives its place/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'tls-policy').bm25 = 1.0782; }), /the first three by bm25 print alike \(2\.018, 1\.078, 1\.078\); the caption ranks them/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'renew-cert').bm25 = 2.6; }), /renew-cert's bar and its green box run past the canvas/);
  assert.doesNotThrow(broken(renew, (copy) => { chunk(copy, 'renew-cert').bm25 = 2.55; }), 'a total of 2.55 and its box still fit');
  assert.throws(broken(renew, (copy) => { chunk(copy, 'renew-cert').counts.cert = 2; }), /renew-cert says cert 2 times; the comparison says one mention/);
  assert.throws(broken(renew, (copy) => { chunk(copy, 'cert-inventory').length = 16; }), /cert-inventory is not longer than the average; the comparison says the long chunk is discounted/);
  assert.doesNotThrow(broken(renew, (copy) => { chunk(copy, 'cert-inventory').length = 17; }), 'seventeen words is longer than the 16.2 average');
  const once = chunk(renew.trace, 'renew-cert').parts.cert;
  assert.throws(broken(renew, (copy) => { chunk(copy, 'cert-inventory').parts.cert = 3 * once + 0.001; }), /3 mentions of cert earn 3\.00 times one; the comparison says repeats saturate/);
  assert.doesNotThrow(broken(renew, (copy) => { chunk(copy, 'cert-inventory').parts.cert = 3 * once - 0.001; }), 'just under three times one still saturates');
  assert.doesNotThrow(broken(purge, (copy) => { chunk(copy, 'cache-sizing').length = 10; }), 'without a comparison what shipped may be shorter than the average');
  // A ranking line of 88 characters ends at x 895.6 and fits; one of 89 runs past the canvas.
  assert.throws(broken(renew, (copy) => { copy.rankings.rawCount = ['cert-inventory', 'x'.repeat(35), 'y'.repeat(36), 'renew-cert']; }), /"cert-inventory, x{35}, y{36}" runs past the canvas/);
  assert.doesNotThrow(broken(renew, (copy) => { copy.rankings.rawCount = ['cert-inventory', 'x'.repeat(35), 'y'.repeat(35), 'renew-cert']; }), 'a ranking line of 88 characters fits');
  for (const run of [lessonRun, ...alternates]) assert.doesNotThrow(() => buildTimeline(structuredClone(run.trace)), `${run.label} as it is`);
});

test('each further input: its timeline is a reading pace with every step it needs, and the comparison only where there is one', () => {
  for (const run of alternates) {
    const line = run.timeline;
    assert.ok(line.duration >= 25 && line.duration <= 45, `${run.label}: duration ${line.duration}`);
    for (let index = 1; index < line.markers.length; index += 1) assert.ok(line.markers[index] > line.markers[index - 1]);
    for (const beat of line.beats) assert.ok(beat.duration >= 1 && beat.duration <= 6, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    const compare = repeatedWord(run.trace) ? ['compare'] : [];
    assert.deepEqual(line.beats.map((beat) => beat.kind), ['intro', 'count', 'weight', 'weight', 'weight', 'score', 'score', ...compare, 'rest', 'rank', 'practice']);
    assert.deepEqual(line.beats.filter((beat) => beat.kind === 'weight').map((beat) => beat.label), run.trace.queryWords);
    const detailed = run.trace.chunks.map((chunk) => chunk.name).filter((name) => [run.trace.rankings.bm25[0], run.trace.rankings.rawCount[0]].includes(name));
    assert.deepEqual(line.beats.filter((beat) => beat.kind === 'score').map((beat) => beat.label), detailed, `${run.label}: the two winners, in row order`);
    assert.deepEqual(detailedChunks(run.trace), detailed);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.duration.toFixed(2)), ['37.00', '34.00']);
});

test('each further input: each row drops into place top to bottom, and its cells drop into the strip one after another, left to right', () => {
  for (const run of alternates) {
    const frames = framesFor(run, beatIn(run, 'intro'));
    const firsts = run.trace.chunks.map((chunk, row) => {
      const top = rowTop(row);
      const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === chunk.name && within(item.x, LEFT) && item.alpha > 0)]).filter(([, , item]) => item);
      comesIn(seen.map(([, , item]) => item.y), top + 17, `${run.label}: the row of ${chunk.name}`);
      for (const [, drawn, name] of seen) assert.ok(drawn.texts.some((item) => item.text === `${chunk.length} words` && within(item.y, name.y + 15, 1e-9)), `${run.label}: the length of ${chunk.name} moves with its name`);
      const words = tokenize(run.data.chunks[chunk.name]);
      const cells = words.map((word, position) => {
        const x = CELL_X + position * CELL_PITCH;
        const color = run.trace.queryWords.includes(word) ? COLOR.words[run.trace.queryWords.indexOf(word)] : COLOR.line;
        const seenCell = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => within(rect.x, x) && rect.w === CELL_W && rect.h === CELL_H && rect.alpha > 0 && rect.y >= top + 11 - DROP - 1e-9 && rect.y <= top + 11 + 1e-9)]).filter(([, rect]) => rect);
        comesIn(seenCell.map(([, rect]) => rect.y), top + 11, `${run.label}: cell ${position + 1} of ${chunk.name}`);
        assert.ok(seenCell.every(([, rect]) => rect.color === color), `${run.label}: cell ${position + 1} of ${chunk.name} is "${word}", in its color`);
        return seenCell[0][0];
      });
      rising(cells, `${run.label}: the cells of ${chunk.name} come left to right`);
      assert.equal(distinct(cells), chunk.length, `${run.label}: the cells of ${chunk.name} come one after another`);
      return seen[0][0];
    });
    rising(firsts, `${run.label}: one row after another`);
    assert.equal(distinct(firsts), run.trace.chunks.length);
  }
});

test('each further input: the raw counts drop in one row at a time, and the red box closes in on its raw-count winner once all are in', () => {
  for (const run of alternates) {
    const frames = framesFor(run, beatIn(run, 'count'));
    const firsts = run.trace.chunks.map((chunk, row) => {
      const rest = rowTop(row) + 25;
      const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === String(chunk.rawCount) && within(item.x, COUNT_X) && item.alpha > 0 && item.y >= rest - DROP - 1 && item.y <= rest + 1e-9)]).filter(([, item]) => item);
      comesIn(seen.map(([, item]) => item.y), rest, `${run.label}: the count of ${chunk.name}`);
      return seen[0][0];
    });
    rising(firsts, `${run.label}: one count after another`);
    assert.equal(distinct(firsts), run.trace.chunks.length);
    const winner = run.trace.rankings.rawCount[0];
    const boxed = boxCloses(frames, COLOR.red, [COUNT_X - 28, rowTop(rowIn(run, winner)) + 6, 38, 28], `${run.label}: the red box on ${winner}`);
    assert.ok(boxed > Math.max(...firsts), `${run.label}: the box comes after all the counts`);
  }
});

test("each further input: in each weight beat the box closes in on the word's chip, markers slide in beside exactly the rows that hold the word, and the weight drops in beside the chip", () => {
  for (const run of alternates) {
    run.trace.queryWords.forEach((word, index) => {
      const frames = framesFor(run, beatIn(run, 'weight', word));
      const x = CHIP_X + index * CHIP_PITCH;
      const chipW = word.length * 6 + 16;
      boxCloses(frames, COLOR.ink, [x - 2, CHIP_Y - 2, chipW + 4, CHIP_H + 4], `${run.label}: the box on the ${word} chip`);
      const holders = run.trace.chunks.map((chunk, row) => row).filter((row) => tokenize(run.data.chunks[run.trace.chunks[row].name]).includes(word));
      assert.equal(holders.length, run.trace.weights[word].containing);
      const markerAt = (drawn, row) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.words[index] && item.alpha > 0 && within((item.box[1] + item.box[3]) / 2, rowTop(row) + 20, 1e-6));
      for (const row of holders) {
        const lefts = frames.map(([, drawn]) => markerAt(drawn, row)).filter(Boolean).map((item) => item.box[0]);
        rising(lefts, `${run.label}: the marker beside ${run.trace.chunks[row].name}`);
        assert.ok(distinct(lefts) >= 5 && within(lefts[0], CELL_X - 14 - DROP, 1) && within(lefts[lefts.length - 1], CELL_X - 14, 1e-9), `${run.label}: the marker beside ${run.trace.chunks[row].name} slides in`);
      }
      for (let row = 0; row < run.trace.chunks.length; row += 1) {
        if (!holders.includes(row)) assert.ok(frames.every(([, drawn]) => !markerAt(drawn, row)), `${run.label}: no marker beside ${run.trace.chunks[row].name}, which lacks ${word}`);
      }
      const { containing, weight } = run.trace.weights[word];
      comesIn(ys(frames, (item) => item.text === `in ${containing} of ${run.trace.n} chunks: weight ${three(weight)}` && within(item.x, x + chipW + 8)), CHIP_Y + 15, `${run.label}: the weight of ${word}`);
    });
  }
});

test('each further input: its two winners are scored one word at a time: each segment grows, its value fades in once it is whole, and the total drops in at the end of the bar', () => {
  for (const run of alternates) {
    for (const name of detailedChunks(run.trace)) {
      const frames = framesFor(run, beatIn(run, 'score', name));
      const row = rowIn(run, name);
      const chunk = run.trace.chunks[row];
      const top = rowTop(row);
      const firsts = [];
      for (const { word, index, x, width } of segmentsIn(run, chunk).slice(0, -1)) {
        if (width <= 0) {
          assert.ok(frames.every(([, drawn]) => !drawn.rects.some((rect) => rect.color === COLOR.words[index] && within(rect.y, top + 9))), `${run.label}: ${name} never says ${word}, so it has no ${word} segment`);
          continue;
        }
        const own = (drawn) => drawn.rects.find((rect) => rect.color === COLOR.words[index] && within(rect.x, x, 1e-9) && within(rect.y, top + 9));
        const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((rect) => rect.w);
        rising(widths, `${run.label}: the ${word} segment of ${name}`);
        assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], width, 1e-9), `${run.label}: the ${word} segment of ${name} grows to its part`);
        firsts.push(frames.find(([, drawn]) => own(drawn))[0]);
        const alphas = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === three(chunk.parts[word]) && within(item.x, x + width / 2, 1e-6))).filter(Boolean).map((item) => item.alpha);
        if (width >= 40) {
          rising(alphas, `${run.label}: the value of ${word} in ${name}`);
          assert.ok(distinct(alphas) >= 5 && within(alphas[alphas.length - 1], 1, 1e-9), `${run.label}: the value of ${word} in ${name} fades in once the segment is whole`);
        } else assert.equal(alphas.length, 0, `${run.label}: the ${word} segment of ${name}, ${width.toFixed(1)} px, is too narrow for its value`);
      }
      rising(firsts, `${run.label}: the segments of ${name} grow one word after another`);
      assert.equal(distinct(firsts), firsts.length);
      comesIn(ys(frames, (item) => item.text === three(chunk.bm25) && within(item.x, barEndIn(run, chunk) + 8, 1e-6)), top + 25, `${run.label}: the total of ${name}`);
    }
  }
});

test('each further input: the outline closes in on the repeated word in both bars while the other segments dim, and where nothing repeats there is no outline at all', () => {
  const [renew, purge] = alternates;
  const frames = framesFor(renew, beatIn(renew, 'compare'));
  const word = repeatedWord(renew.trace);
  const byName = (name) => renew.trace.chunks[rowIn(renew, name)];
  assert.deepEqual([word, byName('cert-inventory').counts.cert, byName('renew-cert').counts.cert], ['cert', 3, 1]);
  for (const name of detailedChunks(renew.trace)) {
    const row = rowIn(renew, name);
    const segments = segmentsIn(renew, byName(name)).slice(0, -1);
    const { x, width } = segments.find((segment) => segment.word === word);
    boxCloses(frames, COLOR.ink, [x - 1.5, rowTop(row) + 7.5, width + 3, BAR_H + 3], `input 2: the outline on ${word} in ${name}`);
    for (const other of segments.filter((segment) => segment.word !== word && segment.width > 0)) {
      const alphas = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.words[other.index] && within(rect.x, other.x, 1e-9) && within(rect.y, rowTop(row) + 9))).map((rect) => rect.alpha);
      rising(alphas.map((alpha) => -alpha), `input 2: the ${other.word} segment of ${name} dims`);
      assert.ok(within(alphas[0], 1, 1e-9) && within(alphas[alphas.length - 1], 0.4, 1e-9), `input 2: the ${other.word} segment of ${name} dims`);
    }
  }
  // purge cdn cache: cache-sizing repeats cache, which purge-cdn never says, so no step compares them and no outline is
  // ever drawn around a segment.
  assert.equal(beatIn(purge, 'compare'), undefined);
  for (let t = 0; t <= purge.timeline.duration; t += 0.1) {
    assert.equal(drawnFor(purge, t).strokes.filter((item) => item.color === COLOR.ink && item.y > ROW_Y).length, 0, `input 3: no outline on a bar at ${t.toFixed(1)}`);
  }
});

test('each further input: the other chunks are scored in row order: each bar grows out from its start with its segments side by side in proportion, and each total drops in', () => {
  // In the lesson each of the other chunks holds one query word, so its bar is one segment; here tls-policy holds tls and
  // cert, and its two segments grow together, the second carried along at the end of the first.
  for (const run of alternates) {
    const frames = framesFor(run, beatIn(run, 'rest'));
    const rest = run.trace.chunks.filter((chunk) => !detailedChunks(run.trace).includes(chunk.name));
    assert.equal(rest.length, run.trace.n - 2);
    const firsts = rest.map((chunk) => {
      const row = rowIn(run, chunk.name);
      const top = rowTop(row);
      const segments = segmentsIn(run, chunk).slice(0, -1).filter(({ width }) => width > 0);
      const shares = frames.map(([, drawn]) => {
        const rects = segments.map(({ index }) => drawn.rects.find((rect) => rect.color === COLOR.words[index] && within(rect.y, top + 9)));
        if (rects.every((rect) => !rect)) return null;
        let x = BAR_X;
        const each = rects.map((rect, k) => {
          assert.ok(rect && within(rect.x, x, 1e-9), `${run.label}: the ${segments[k].word} segment of ${chunk.name} sits at the end of the one before`);
          x += rect.w;
          return rect.w / segments[k].width;
        });
        for (const share of each) assert.ok(within(share, each[0], 1e-9), `${run.label}: the segments of ${chunk.name} grow in proportion`);
        return each[0];
      }).filter((share) => share !== null);
      rising(shares, `${run.label}: the bar of ${chunk.name}`);
      assert.ok(distinct(shares) >= 5 && within(shares[shares.length - 1], 1, 1e-9), `${run.label}: the bar of ${chunk.name} grows to its total`);
      const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === three(chunk.bm25) && within(item.x, barEndIn(run, chunk) + 8, 1e-6) && item.alpha > 0)]).filter(([, item]) => item);
      comesIn(seen.map(([, item]) => item.y), rowTop(row) + 25, `${run.label}: the total of ${chunk.name}`);
      return seen[0][0];
    });
    rising(firsts, `${run.label}: in row order`);
    assert.equal(distinct(firsts), rest.length);
  }
  assert.deepEqual(alternates.map((run) => run.trace.chunks.filter((chunk) => !detailedChunks(run.trace).includes(chunk.name)).map((chunk) => run.trace.queryWords.filter((word) => chunk.parts[word] > 0).length)), [[2, 1, 1], [1, 1, 1]]);
});

test("each further input: the green box closes in on its winner's total, and the two ranking lines rise in with their swatches", () => {
  for (const run of alternates) {
    const frames = framesFor(run, beatIn(run, 'rank'));
    const winner = run.trace.chunks[rowIn(run, run.trace.rankings.bm25[0])];
    const boxed = boxCloses(frames, COLOR.green, [barEndIn(run, winner) + 3, rowTop(rowIn(run, winner.name)) + 6, 50, 28], `${run.label}: the green box on ${winner.name}`);
    const Y = linesYOf(run);
    const raw = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === 'first by raw count (what shipped)' && item.alpha > 0)]).filter(([, item]) => item);
    comesIn(raw.map(([, item]) => item.y), Y, `${run.label}: the raw-count line`, true);
    comesIn(ys(frames, (item) => item.text === run.trace.rankings.rawCount.slice(0, 3).join(', ') && within(item.x, LINE_TEXT_X)), Y, `${run.label}: the raw-count ranking`, true);
    comesIn(ys(frames, (item) => item.text === 'first by bm25'), Y + 22, `${run.label}: the bm25 line`, true);
    comesIn(ys(frames, (item) => item.text === run.trace.rankings.bm25.slice(0, 3).join(', ') && within(item.x, LINE_TEXT_X)), Y + 22, `${run.label}: the bm25 ranking`, true);
    for (const color of [COLOR.red, COLOR.green]) {
      const swatches = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === color && rect.w === 10 && rect.h === 10)).filter(Boolean).map((rect) => rect.y);
      comesIn(swatches, (color === COLOR.red ? Y : Y + 22) - 9, `${run.label}: the ${color === COLOR.red ? 'red' : 'green'} swatch`, true);
    }
    assert.ok(boxed < raw[0][0], `${run.label}: the box first, then the lines`);
  }
});

test("each further input: the practice line rises in, and rings close on the winner's segments one after another, each in the color of its word, with no ring where it never says a word", () => {
  for (const run of alternates) {
    const frames = framesFor(run, beatIn(run, 'practice'));
    const Y = linesYOf(run);
    comesIn(ys(frames, (item) => item.text === 'practice: bm25 returns two values'), Y + 46, `${run.label}: the practice line`, true);
    const winner = run.trace.chunks[rowIn(run, run.trace.rankings.bm25[0])];
    const top = rowTop(rowIn(run, winner.name));
    const segments = segmentsIn(run, winner).slice(0, -1);
    const firsts = segments.filter(({ width }) => width > 0).map(({ word, index, x, width }) => ringCloses(frames, COLOR.words[index], [x - 3, top + 6, width + 6, BAR_H + 6], `${run.label}: the ${word} segment of ${winner.name}`));
    rising(firsts, `${run.label}: one segment after another`);
    assert.equal(distinct(firsts), firsts.length);
    for (const { word, index } of segments.filter(({ width }) => width <= 0)) {
      assert.ok(frames.every(([, drawn]) => !drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.words[index])), `${run.label}: ${winner.name} never says ${word}, so nothing is ringed for it`);
    }
    const line = frames.at(-1)[1].texts.find((item) => item.text.startsWith(`${three(winner.bm25)} and {`));
    assert.ok(line && run.trace.queryWords.every((word) => line.text.includes(`${word}: ${three(winner.parts[word])}`)), `${run.label}: the line names every part, a zero one too`);
  }
  assert.deepEqual(alternates.map((run) => segmentsIn(run, run.trace.chunks[rowIn(run, run.trace.rankings.bm25[0])]).slice(0, -1).filter(({ width }) => width > 0).length), [3, 2]);
});

test('each further input: every step ends on its own picture: no ring, every text, cell, marker, swatch and box in place', () => {
  for (const run of alternates) {
    const tops = run.trace.chunks.map((chunk, row) => rowTop(row));
    const Y = linesYOf(run);
    const rests = [36, CHIP_Y + 15, HEAD_Y, ...tops.flatMap((top) => [top + 17, top + 24, top + 25, top + 32]), Y, Y + 22, Y + 46];
    for (const beat of run.timeline.beats) {
      const drawn = drawnFor(run, beat.start + beat.duration - 1e-6);
      assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `${run.label}: no ring at the end of ${beat.kind}`);
      for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `${run.label}: "${item.text}" in place at the end of ${beat.kind}`);
      for (const rect of drawn.rects.filter((item) => item.w === CELL_W && item.h === CELL_H)) assert.ok(tops.some((top) => within(rect.y, top + 11, 1e-9)), `${run.label}: a cell in its strip at the end of ${beat.kind}`);
      for (const rect of drawn.rects.filter((item) => item.w === 10 && item.h === 10)) assert.ok([Y, Y + 22, Y + 46].some((y) => within(rect.y, y - 9, 1e-9)), `${run.label}: a swatch in place at the end of ${beat.kind}`);
      for (const marker of drawn.paths.filter((item) => item.kind === 'fill')) assert.ok(within(marker.box[0], CELL_X - 14, 1e-9), `${run.label}: a marker in place at the end of ${beat.kind}`);
      for (const box of drawn.strokes) assert.ok([28, CHIP_H + 4, BAR_H + 3].some((h) => within(box.h, h, 1e-9)), `${run.label}: a box at its own size at the end of ${beat.kind}`);
    }
  }
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet, as the ranking text did at its old place', () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  // The ranking text used to start at x 246, where its labels (33 characters at 10.5 px) still run in a 0.6 em
  // monospace; the strict detector finds both touches there, and none at LINE_TEXT_X.
  const atOldPlace = { texts: finished.texts.map((item) => (within(item.x, LINE_TEXT_X) ? { ...item, x: CELL_X + 96 } : item)) };
  assert.deepEqual(strictIn(atOldPlace), ['"first by raw count (what shipped)" meets "key-overview, rotate-key, webhooks"',
    '"practice: bm25 returns two values" meets "2.545 and {rotate: 0.973, api: 0.599, key: 0.973} for rotate-key"']);
  assert.deepEqual(strictIn(finished), []);
  // And by the site's rule: a copy of the heading's "chunk" drawn 2 px to the right overlaps it, and one drawn at the
  // right edge leaves the canvas.
  assert.deepEqual(crowdedIn(finished), []);
  const label = finished.texts.find((item) => item.text === 'chunk');
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: label.x + 2 }] }), ['"chunk" overlaps "chunk"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: W - 5 }] }), ['"chunk" leaves the canvas']);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
