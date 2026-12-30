// The lesson animation must replay the real fusion: its trace is compared with
// the fixture the Python suite derives from solution.py, its timeline must be
// a reading pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, traceFusion, figureOf, SPOTLIGHT, BAR_FULL, W, H } from '../scenarios/rank-fusion-keyword-vector/visuals/rankFusionModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/rank-fusion-keyword-vector/python/fixtures/rankings.json');
const expected = read('../scenarios/rank-fusion-keyword-vector/python/fixtures/expected-trace.json');
const alternates = read('../scenarios/rank-fusion-keyword-vector/python/fixtures/alternate-inputs.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.ok(data.rankings.keyword.includes(SPOTLIGHT) && data.rankings.vector.includes(SPOTLIGHT), 'the spotlighted document is in both lists');
  assert.throws(() => traceFusion({ keyword: ['a', 'b', 'a'], vector: ['c'] }, 60), /keyword ranking lists 'a'/);
});

test('the timeline is a reading pace and complete: no beat under a second, under forty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'contribution')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'about two and a half seconds per contribution');
  assert.equal(kinds.filter((kind) => kind === 'contribution').length, 10);
  assert.deepEqual(kinds.filter((kind) => kind !== 'contribution'), ['intro', 'sort', 'outro', 'practice-intro', 'practice-score', 'practice-sort']);
});

test('captions state the measured arithmetic and the final scene shows the weighted order', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['1/(60 + 3) = 0.015873', 'to 0.015873: total 0.032266', '1/(60 + 4) = 0.015625 to 0.016393: total 0.032018',
    'runbook rotate a key 0.032266, errors E4031 0.032018, cli rotate-key 0.032002', 'audit log and incident call tie at 0.015385',
    'errors E4031 lands fourth and is dropped', 'moves from fourth to second', 'errors E4031 0.048412, runbook rotate a key 0.048139, cli rotate-key 0.048131',
    'errors E4031 is first']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  const byPosition = [...end.rows].sort((a, b) => a.position - b.position);
  assert.deepEqual(byPosition.map((row) => row.doc), expected.weighted.fused.map((entry) => entry.doc));
  assert.deepEqual(byPosition.map((row) => Number(row.score.toFixed(6))), expected.weighted.fused.map((entry) => entry.score));
  assert.equal(end.finished, true);
  assert.equal(end.frameAlpha, 1);
});

test('after the ten contributions the rows hold the fused totals, and after the sort they stand in fused order', () => {
  const sortBeat = timeline.beats[kinds.indexOf('sort')];
  const before = sceneAt(timeline, trace, data, sortBeat.start);
  assert.deepEqual(before.rows.map((row) => [row.doc, Number(row.score.toFixed(6))]), expected.contributions
    .reduce((acc, c) => { const hit = acc.find((pair) => pair[0] === c.doc); if (hit) hit[1] = c.total; else acc.push([c.doc, c.total]); return acc; }, []));
  assert.deepEqual(before.rows.map((row) => row.position), before.rows.map((row) => row.created), 'creation order before the sort');
  const after = sceneAt(timeline, trace, data, sortBeat.start + sortBeat.duration);
  const byPosition = [...after.rows].sort((a, b) => a.position - b.position);
  assert.deepEqual(byPosition.map((row) => row.doc), expected.fused.map((entry) => entry.doc));
  assert.equal(byPosition[1].doc, SPOTLIGHT, 'the error table is second once both lists count');
});

test('every sampled moment is consistent: at most seven rows, scores within the bar, ghost rows exist, positions distinct', () => {
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.rows.length <= 7, `rows at ${t}`);
    for (const row of scene.rows) {
      assert.ok(row.score >= 0 && row.score <= BAR_FULL, `score ${row.score} at ${t}`);
      assert.ok(row.position >= 0 && row.position <= 6, `position ${row.position} at ${t}`);
    }
    if (scene.ghost) assert.ok(scene.ghost.toRow < scene.rows.length, `ghost target at ${t}`);
    const settled = scene.rows.filter((row) => Number.isInteger(row.position)).map((row) => row.position);
    assert.equal(new Set(settled).size, settled.length, `two rows share a settled position at ${t}`);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.2, 3.6, 4.2, 5.5, 8, 15.2, 20, 27.2, 28.5, 29.7, 30.5, 32.5, 34, 36.5, 37.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure fuses a further pair of rankings. Each must replay
// what the Python solution does with it, and every caption must state that
// input's own question, buried document, positions and arithmetic.
const FURTHER = [
  ['one question ("webhook stopped firing, W1102"): the keyword index', 'five documents each', 'errors W1102 lands fifth and is dropped from the prompt',
    'errors W1102 adds 1/(60 + 5) = 0.015385 to 0.016129: total 0.031514', 'webhook retries 0.032266, webhook endpoints 0.031754, errors W1102 0.031514 lead.',
    'errors W1102 moves from fifth to third: it appears in both lists', 'webhook retries 0.048660, errors W1102 0.047643, webhook endpoints 0.047379',
    'errors W1102 is second when the keyword list is trusted more'],
  ['one question ("charged twice for one invoice"): the keyword index', 'five documents each', 'refund a payment lands fourth and is dropped from the prompt',
    'refund a payment adds 1/(60 + 4) = 0.015625 to 0.015873: total 0.031498',
    'duplicate charges 0.032522, billing cycles 0.032002, refund a payment 0.031498 lead; card verification holds and tax receipts tie at 0.015385 and sort by name',
    'refund a payment moves from fourth to third: it appears in both lists', 'duplicate charges 0.048916, billing cycles 0.048131, refund a payment 0.047371',
    'refund a payment is third when the keyword list is trusted more'],
];

test('the further inputs replay what the Python solution does, and their captions state their own question, document and sums', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    assert.equal(line.beats.filter((beat) => beat.kind === 'contribution').length, 10);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!captions.includes(SPOTLIGHT), `input ${index + 2} never names the lesson's own document`);
    assert.equal(figureOf(input).spotlight, input.figure.spotlight);
  });
  const ownCaptions = timeline.beats.map((beat) => beat.caption).join(' ');
  assert.ok(ownCaptions.includes('Two rankings for one question: the keyword index'), 'the lesson\'s own input names no question');
  assert.deepEqual(figureOf(data), { question: null, spotlight: SPOTLIGHT });
  const uneven = { k: 60, rankings: { keyword: ['a', 'b', 'c'], vector: ['b', 'd'] }, weights: { keyword: 2, vector: 1 }, figure: { spotlight: 'b' } };
  assert.ok(buildTimeline(buildTrace(uneven), uneven).beats[0].caption.includes('the vector index on the right, three and two documents.'), 'the count comes from the lists');
  const three = { ...uneven, rankings: { keyword: ['a', 'b', 'c'], vector: ['b', 'c', 'd'] } };
  assert.ok(buildTimeline(buildTrace(three), three).beats[0].caption.includes('the vector index on the right, three documents each.'), 'the count comes from the lists');
});

test('every further input stays consistent at every sampled moment and ends sorted by the weighted scores', () => {
  for (const [index, { input, trace: stored }] of alternates.entries()) {
    const line = buildTimeline(stored, input);
    for (let t = 0; t <= line.duration; t += 0.25) {
      const scene = sceneAt(line, stored, input, t);
      assert.ok(scene.rows.length <= 7, `input ${index + 2}: rows at ${t}`);
      for (const row of scene.rows) {
        assert.ok(row.score >= 0 && row.score <= BAR_FULL, `input ${index + 2}: score ${row.score} at ${t}`);
        assert.ok(row.position >= 0 && row.position <= 6, `input ${index + 2}: position ${row.position} at ${t}`);
      }
      if (scene.ghost) assert.ok(scene.ghost.toRow < scene.rows.length);
      const settled = scene.rows.filter((row) => Number.isInteger(row.position)).map((row) => row.position);
      assert.equal(new Set(settled).size, settled.length, `input ${index + 2}: two rows share a place at ${t}`);
    }
    const sortBeat = line.beats.find((beat) => beat.kind === 'sort');
    const sorted = [...sceneAt(line, stored, input, sortBeat.start + sortBeat.duration).rows].sort((a, b) => a.position - b.position);
    assert.deepEqual(sorted.map((row) => row.doc), stored.fused.map((entry) => entry.doc));
    const end = [...sceneAt(line, stored, input, line.duration).rows].sort((a, b) => a.position - b.position);
    assert.deepEqual(end.map((row) => row.doc), stored.weighted.fused.map((entry) => entry.doc));
    assert.deepEqual(end.map((row) => Number(row.score.toFixed(6))), stored.weighted.fused.map((entry) => entry.score));
  }
});

test('the shipped order marks each input\'s own buried document, at its own place', () => {
  for (const [index, { input, trace: stored }] of alternates.entries()) {
    const line = buildTimeline(stored, input);
    const texts = [];
    const ctx = new Proxy({}, { get: (target, key) => (key === 'fillText' ? (text) => texts.push(text) : () => undefined), set: () => true });
    drawScene(ctx, sceneAt(line, stored, input, 2.5));
    const marked = texts.filter((text) => text.includes('dropped from the prompt'));
    const place = stored.shipped.indexOf(input.figure.spotlight) + 1;
    assert.deepEqual(marked, [`${place}. ${input.figure.spotlight}   dropped from the prompt`], `input ${index + 2}`);
    assert.ok(place > 3, 'outside the top three of what shipped');
  }
});
