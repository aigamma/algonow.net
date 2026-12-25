// The lesson animation must replay the real scoring: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, tokenize, wordWeights, bm25, rawCount, rank, detailedChunks, repeatedWord, BAR_SCALE, W, H } from '../scenarios/bm25-score-by-hand/visuals/bm25Model.js';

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
