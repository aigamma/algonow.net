// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dot, cosine, rankChunks, W, H } from '../scenarios/cosine-top-k-retrieval/visuals/cosineRankModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/cosine-top-k-retrieval/python/fixtures/chunks.json');
const expected = read('../scenarios/cosine-top-k-retrieval/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const billing = data.chunks[1].vector;
  const longer = billing.map((x) => x * 10);
  assert.ok(Math.abs(cosine(data.query, longer) - cosine(data.query, billing)) < 1e-12, 'cosine ignores length');
  assert.ok(dot(data.query, longer) > dot(data.query, billing), 'the dot product does not');
  assert.throws(() => cosine(data.query, [0, 0, 0, 0]), /zero vector/);
  assert.throws(() => dot(data.query, [0.5, 0.5, 0.5]), /shorter/);
  assert.deepEqual(rankChunks(data.query, data.chunks, data.k).map((record) => record.id), expected.by_cosine.slice(0, data.k));
  assert.deepEqual(rankChunks(data.query, data.chunks, data.k, data.minimum).map((record) => record.id), expected.practice.kept.map((record) => record.id));
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'about two and a half seconds per chunk');
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'chunk').map((b) => b.id), data.chunks.map((chunk) => chunk.id));
  assert.deepEqual(kinds.filter((kind) => kind !== 'chunk'), ['intro', 'sort', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the kept and dropped rows', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['c2 Billing overview came first with 1.85', 'c1 Rotate an API key was third with 0.94', 'lengths 0.99 and 0.97, cosine 0.979',
    'lengths 0.99 and 4.87, cosine 0.383', 'cosine 0.864', 'Sorted by cosine: c1 0.979, c4 0.864, c3 0.415, c2 0.383, c5 0.195',
    'Top 3 by cosine: c1, c4, c3', 'top 3 were c2, c3, c1', '2 chunks remain, c1 (0.979) and c4 (0.864)', 'c3 at 0.415 is dropped, and so are c2 and c5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual([...end.rows].sort((a, b) => a.y - b.y).map((row) => row.id), expected.by_cosine, 'rows end in cosine order');
  assert.deepEqual(end.rows.filter((row) => row.state === 'kept').map((row) => row.id), expected.practice.kept.map((record) => record.id));
  assert.deepEqual(end.rows.filter((row) => row.state === 'dropped').map((row) => row.id).sort(), [...expected.practice.dropped].sort());
  assert.equal(end.thresholdAlpha, 1);
  assert.equal(end.cutAlpha, 1);
  assert.equal(end.finished, true);
});

test('each chunk beat ends with that chunk scored and the readout showing its cosine', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const row = scene.rows[beat.index];
    assert.equal(row.dotProgress, 1, `${beat.id} dot bar`);
    assert.equal(row.cosProgress, 1, `${beat.id} cosine bar`);
    assert.equal(scene.readout.id, beat.id);
    assert.equal(scene.readout.cosine, expected.rows[beat.index].cosine);
    assert.ok(scene.readout.showCosine);
    for (const later of scene.rows.slice(beat.index + 1)) assert.equal(later.dotProgress + later.cosProgress, 0, `${later.id} not yet scored`);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const sorted = sceneAt(timeline, trace, data, outro.start + 0.05);
  assert.deepEqual([...sorted.rows].sort((a, b) => a.y - b.y).map((row) => row.id), expected.by_cosine);
  assert.deepEqual(sorted.rows.filter((row) => row.state === 'kept').map((row) => row.id).sort(), expected.top.map((record) => record.id).sort());
});

test('every sampled moment is consistent: bars within range, rows inside the canvas, captions present', () => {
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.rows.length, data.chunks.length);
    for (const row of scene.rows) {
      assert.ok(row.dotProgress >= 0 && row.dotProgress <= 1 && row.cosProgress >= 0 && row.cosProgress <= 1, `progress at ${t}`);
      assert.ok(row.dotFrac > 0 && row.dotFrac <= 1 && row.cosFrac > 0 && row.cosFrac <= 1, `fractions at ${t}`);
      assert.ok(row.y >= 60 && row.y <= H - 60, `row ${row.id} inside the canvas at ${t}`);
    }
    if (scene.beat !== 'sort') {   // rows glide past each other only during the sort beat
      const ys = scene.rows.map((row) => Math.round(row.y));
      assert.equal(new Set(ys).size, ys.length, `no two rows share a slot at ${t}`);
    }
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 5, 8.2, 12, 15.5, 16.5, 17.5, 19.5, 20.5, 22, 23.5, 24.5, 25.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure plays another question with its own five chunks
// and minimum. Each must replay what the Python functions do, its captions must
// state its own question, scores and rankings (the needed chunk buried fourth,
// then second, behind as many long chunks as the outro counts), and its rows
// must end where its scores put them.
const alternateTraces = read('../scenarios/cosine-top-k-retrieval/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/cosine-top-k-retrieval/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  ['The question: where do I download an invoice? Which chunks should the assistant read?',
    'c2 Platform overview came first with 2.20, and c1 Download an invoice was fourth with 0.77.',
    'c1 Download an invoice: dot 0.77, lengths 0.93 and 0.84, cosine 0.987.', 'Sorted by cosine: c1 0.987, c3 0.950, c4 0.526, c2 0.477, c5 0.195.',
    'Top 3 by cosine: c1, c3, c4. By dot product the top 3 were c2, c4, c3: the runbook the user needed was fourth, behind three long chunks.',
    'below a minimum of 0.8, even when fewer than 3 remain.', 'With a minimum of 0.8: 2 chunks remain, c1 (0.987) and c3 (0.950). c4 at 0.526 is dropped, and so are c2 and c5.'],
  ['The question: why did my deploy fail? Which chunks should the assistant read?',
    'c2 Release handbook came first with 2.45, and c1 Failed deploy logs was second with 1.04.',
    'c2 Release handbook: dot 2.45, lengths 0.97 and 5.85, cosine 0.430.',
    'Top 3 by cosine: c1, c3, c2. By dot product the top 3 were c2, c1, c3: the runbook the user needed was second, behind one long chunk.',
    'With a minimum of 0.6: 2 chunks remain, c1 (0.986) and c3 (0.877). c2 at 0.430 is dropped, and so are c4 and c5.'],
];

test('the further inputs replay what the Python functions do, and their captions state their own question, scores and rankings', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/rotate an API key|behind two long chunks/.test(captions), `input ${index + 2} does not borrow the lesson's question or count`);
  });
});

test('every further input ends in cosine order with its own kept and dropped rows, and no two rows share a slot outside the sort', () => {
  for (const alt of alternates) {
    const end = sceneAt(alt.timeline, alt.trace, alt.input, alt.timeline.duration);
    assert.deepEqual([...end.rows].sort((a, b) => a.y - b.y).map((row) => row.id), alt.trace.by_cosine);
    assert.deepEqual(end.rows.filter((row) => row.state === 'kept').map((row) => row.id), alt.trace.practice.kept.map((record) => record.id));
    assert.deepEqual(end.rows.filter((row) => row.state === 'dropped').map((row) => row.id).sort(), [...alt.trace.practice.dropped].sort());
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'chunk')) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, beat.start + beat.duration - 0.01);
      assert.deepEqual([scene.rows[beat.index].dotProgress, scene.rows[beat.index].cosProgress, scene.readout.id], [1, 1, beat.id]);
    }
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, t);
      for (const row of scene.rows) assert.ok(row.dotFrac > 0 && row.dotFrac <= 1 && row.cosFrac > 0 && row.cosFrac <= 1 && row.y >= 60 && row.y <= H - 60);
      if (scene.beat !== 'sort') assert.equal(new Set(scene.rows.map((row) => Math.round(row.y))).size, scene.rows.length, `no two rows share a slot at ${t}`);
    }
  }
});

// The practice's threshold line is drawn on the cosine scale over every row. On
// each further input it must fall in a clear gap: never through a score, read
// from the real drawing at 0.6 em a character with 4 px to spare.
test('on every further input the dotted line of the minimum runs through no score', () => {
  for (const alt of alternates) {
    const texts = [];
    const lines = [];
    let from = null;
    const state = { font: '', strokeStyle: '', globalAlpha: 1 };
    const ctx = new Proxy(state, {
      get: (target, key) => {
        if (key in target) return target[key];
        if (key === 'fillText') return (text, x, y) => texts.push({ text: String(text), x, y, size: parseFloat(target.font) });
        if (key === 'moveTo') return (x, y) => { from = [x, y]; };
        if (key === 'lineTo') return (x, y) => lines.push({ x0: from[0], y0: from[1], x1: x, y1: y, color: target.strokeStyle });
        return () => {};
      },
      set: (target, key, value) => { target[key] = value; return true; },
    });
    drawScene(ctx, sceneAt(alt.timeline, alt.trace, alt.input, alt.timeline.duration));
    const threshold = lines.filter((l) => l.x0 === l.x1 && l.color === '#f0b94b');
    assert.equal(threshold.length, 1, 'one vertical amber line');
    const [{ x0: x, y0: top, y1: bottom }] = threshold;
    const scores = texts.filter((t) => /^\d+\.\d+$/.test(t.text) && t.y >= top && t.y <= bottom + 12);
    assert.equal(scores.length, 2 * alt.input.chunks.length, 'every dot and cosine score is drawn beside its bar');
    for (const t of scores) {
      const width = 0.6 * t.size * t.text.length;
      assert.ok(x < t.x - 4 || x > t.x + width + 4, `the line at ${x.toFixed(1)} runs through ${t.text} (${t.x.toFixed(1)} to ${(t.x + width).toFixed(1)})`);
    }
  }
});
