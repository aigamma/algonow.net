// The lesson animation must replay the real counting: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, confusionMatrix, perClass, summarize, ratio, W, H } from '../scenarios/confusion-matrix-and-macro-f1/visuals/confusionModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/tickets.json');
const expected = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const matrix = confusionMatrix(data.gold, data.router, data.labels);
  assert.deepEqual(matrix, { billing: { billing: 14, outage: 0, account: 0 }, outage: { billing: 3, outage: 1, account: 0 }, account: { billing: 0, outage: 0, account: 2 } });
  const scores = perClass(matrix, data.labels);
  close(scores.billing.precision, 14 / 17);
  close(scores.billing.f1, 28 / 31);
  assert.deepEqual([scores.outage.precision, scores.outage.recall, scores.outage.f1, scores.outage.support], [1, 0.25, 0.4, 4]);
  const summary = summarize(matrix, data.labels);
  assert.equal(summary.accuracy, 0.85);
  close(summary.macroF1, (28 / 31 + 0.4 + 1) / 3);
  close(summary.weightedF1, (14 * 28 / 31 + 4 * 0.4 + 2) / 20);
  assert.equal(ratio(0, 0), 0);
  assert.equal(ratio(1, 4), 0.25);
  assert.throws(() => confusionMatrix(data.gold, data.router.slice(0, 19), data.labels), /shorter/);
  assert.throws(() => confusionMatrix(['outage'], ['outtage'], data.labels), /unknown label in pair \('outage', 'outtage'\)/);
  assert.equal(data.gold.length, 20, 'the input lists are not changed');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'class')) assert.ok(beat.duration >= 2.5 && beat.duration <= 3.5, 'a steady beat per class');
  assert.deepEqual(kinds, ['intro', 'tally', 'diagonal', 'class', 'class', 'class', 'macro', 'baseline', 'practice']);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'class').map((b) => b.label), ['billing', 'outage', 'account']);
  const tally = beatOf('tally');
  assert.ok(tally.duration / trace.n >= 0.2 && tally.duration <= 6, 'twenty quick counts, not twenty slow ones');
});

test('captions state the measured counts, scores, and comparisons', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['20 support tickets, each with its gold label above and the router\'s answer below: 14 billing, 4 outage, and 2 account',
    'What shipped: one number, accuracy 0.85',
    '20 tickets, 20 counts',
    'The diagonal holds the right answers: 14 + 1 + 2 = 17 of 20. That is accuracy, 0.85',
    'billing: its row is the 14 gold tickets, 14 right, so recall is 1.00. Its column is the 17 the router called billing, 14 right, so precision is 0.82. F1 0.90',
    'outage: its row is the 4 gold tickets, 1 right, so recall is 0.25. Its column is the 1 the router called outage, 1 right, so precision is 1.00. F1 0.40',
    'account: its row is the 2 gold tickets, 2 right, so recall is 1.00',
    'Macro F1 is the plain average of the 3: (0.90 + 0.40 + 1.00) / 3 = 0.77. The outage class, 4 tickets, weighs as much as billing with 14',
    'A router that answers billing to everything: accuracy 0.70, only 0.15 below. Macro F1 0.27: 2 classes are never predicted',
    'weight each F1 by its support: (0.90 × 14 + 0.40 × 4 + 1.00 × 2) / 20 = 0.81. Beside accuracy 0.85']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('the tally counts one ticket at a time into the cell of its pair, and ends on the real matrix', () => {
  const tally = beatOf('tally');
  let previous = 0;
  for (let t = tally.start; t < tally.start + tally.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.tallied >= previous && at.tallied - previous <= 1, `the count advances one ticket at a time (${t})`);
    previous = at.tallied;
    const counted = Object.values(at.matrix).flatMap((row) => Object.values(row)).reduce((sum, count) => sum + count, 0);
    assert.equal(counted, at.tallied, 'the matrix holds exactly the tickets counted so far');
    if (at.flash) {
      assert.deepEqual([at.flash.row, at.flash.column], trace.pairs[at.current], 'the cell that lights up is the cell of the ticket being counted');
      assert.ok(at.matrix[at.flash.row][at.flash.column] >= 1);
    }
  }
  assert.equal(previous, 20);
  assert.deepEqual(scene(tally.start + tally.duration + 0.01).matrix, expected.router.matrix);
  const third = scene(tally.start + 0.4 + 2 * 0.2 + 0.05);
  assert.equal(third.tallied, 3);
  assert.equal(third.matrix.billing.billing + third.matrix.outage.billing, 3, 'the first three tickets are billing, outage answered billing, billing');
});

test('each class beat lights its row, then its column, then shows its scores', () => {
  for (const label of data.labels) {
    const beat = beatOf('class', label);
    const early = scene(beat.start + 0.05);
    assert.equal(early.focus.label, label);
    assert.ok(early.focus.row < 0.1 && early.focus.column === 0);
    const row = scene(beat.start + 1.0);
    assert.ok(row.focus.row === 1 && row.focus.column === 0, 'the row is lit before the column');
    assert.equal(row.lines.find((line) => line.label === label).alpha, 0, 'no score before both have been read');
    const end = scene(beat.start + beat.duration - 0.01);
    assert.ok(end.focus.row === 1 && end.focus.column === 1);
    const line = end.lines.find((entry) => entry.label === label);
    assert.equal(line.alpha, 1);
    const record = expected.router.classes[label];
    assert.deepEqual([line.precision, line.recall, line.f1, line.support, line.correct, line.claimed],
      [record.precision, record.recall, record.f1, record.support, record.correct, record.claimed]);
  }
});

test('the baseline swaps the matrix and the practice variation brings the router back with the weighted average', () => {
  const baseline = beatOf('baseline');
  const during = scene(baseline.start + 2.0);
  assert.equal(during.matrixIs, 'baseline');
  assert.deepEqual(during.matrix, expected.baseline.matrix);
  assert.deepEqual(Object.values(during.matrix).map((row) => row.billing), [14, 4, 2], 'every ticket sits in the billing column');
  assert.equal(during.summary.baseline, 1);
  assert.equal(during.summary.weighted, 0);
  const end = scene(timeline.duration);
  assert.equal(end.matrixIs, 'router');
  assert.deepEqual(end.matrix, expected.router.matrix);
  assert.deepEqual(end.summary, { accuracy: 1, macro: 1, baseline: 1, weighted: 1 });
  assert.deepEqual(end.lines.map((line) => line.alpha), [1, 1, 1]);
  assert.equal(end.router.weightedF1, 0.812258);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: twenty tickets, counts that only grow during the tally, alphas in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.pairs.length, 20);
    assert.ok(at.tallied >= 0 && at.tallied <= 20);
    for (const row of data.labels) for (const column of data.labels) assert.ok(Number.isInteger(at.matrix[row][column]) && at.matrix[row][column] >= 0);
    assert.ok(at.fade >= 0 && at.fade <= 1 && at.diagonal >= 0 && at.diagonal <= 1);
    for (const line of at.lines) assert.ok(line.alpha >= 0 && line.alpha <= 1);
    for (const value of Object.values(at.summary)) assert.ok(value >= 0 && value <= 1);
    if (at.summary.macro > 0) assert.deepEqual(at.lines.map((line) => line.alpha), [1, 1, 1], 'the average appears only after all three classes are scored');
    if (at.beat !== 'baseline' && at.beat !== 'practice') assert.equal(at.matrixIs, 'router');
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.5, 3.4, 4.2, 5.5, 7.4, 8.6, 9.8, 11.2, 12.4, 13.8, 15.5, 17, 19, 21.5, 23.6, 24.4, 25.5, 27, 28.5, timeline.duration]) drawScene(ctx, scene(t));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});
