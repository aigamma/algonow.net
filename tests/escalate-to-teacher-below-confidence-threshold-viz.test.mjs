// The lesson animation must replay the real sweep: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, runCascade, thresholdsToTry, chooseThreshold, chooseWithinBudget, sweepStretches, xOf, W, H } from '../scenarios/escalate-to-teacher-below-confidence-threshold/visuals/cascadeModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/requests.json');
const expected = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(thresholdsToTry(data.requests), [0, 0.4, 0.55, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.92, 0.95]);
  assert.deepEqual(runCascade(data.requests, 0.5), { threshold: 0.5, escalated: 1, accuracy: 0.7, cost: 2 });
  assert.deepEqual(runCascade(data.requests, 0.7), { threshold: 0.7, escalated: 4, accuracy: 0.9, cost: 5 });
  assert.deepEqual(chooseThreshold(data.requests, 0.9), { threshold: 0.7, escalated: 4, accuracy: 0.9, cost: 5 });
  assert.equal(chooseThreshold(data.requests, 0.99).threshold, 0.8);
  assert.equal(chooseThreshold(data.requests, 1.01), null);
  assert.equal(chooseWithinBudget(data.requests, 6).threshold, 0.7);
  assert.equal(chooseWithinBudget(data.requests, 11).threshold, 0.8, 'more budget is not spent when it buys nothing');
  assert.equal(chooseWithinBudget(data.requests, 0.5), null);
  const one = [{ confidence: 0.7, student_right: false, teacher_right: true }];
  assert.deepEqual([runCascade(one, 0.7).escalated, runCascade(one, 0.69).escalated], [1, 0], 'at the threshold means escalated');
  assert.throws(() => runCascade([], 0.5), /no requests to run/);
  assert.deepEqual(sweepStretches(trace), [{ from: 0, to: 4 }, { from: 4, to: 6 }, { from: 6, to: 9 }, { from: 9, to: 11 }]);
  assert.equal(data.requests.length, 10, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'sweep', 'sweep', 'sweep', 'sweep', 'choose', 'practice']);
  const sweeps = timeline.beats.filter((beat) => beat.kind === 'sweep');
  assert.deepEqual(sweeps.map((beat) => [beat.from, beat.to]), [[0, 4], [4, 6], [6, 9], [9, 11]]);
  assert.equal(sweeps[sweeps.length - 1].to, trace.rows.length, 'the sweep covers every candidate');
});

test('captions state the measured counts, accuracies, and costs', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 audited requests, placed by the student\'s confidence',
    'The student alone is right on 6, the teacher alone on 9, at 10 times the cost',
    'What shipped escalates at or below 0.50: 1 request goes to the teacher. Accuracy 0.70, cost 2.00. The student\'s wrong answers at 0.60, 0.70 and 0.80 were confident enough to go out',
    'starting with 0.00, 0.40, 0.55 and 0.60. Each step hands one more request to the teacher: accuracy 0.60, 0.70, 0.70, 0.80; cost 1.00 to 4.00',
    'At 0.70 the accuracy reaches 0.90, the target, with 4 escalated and a cost of 5.00. 0.75 costs 6.00 for the same accuracy',
    'From 0.80 to 0.90 the accuracy is 1.00, better than the teacher alone at 0.90: the student is right on a request the teacher gets wrong',
    'At 0.92 that request is escalated too, and the accuracy falls back to 0.90. Escalating everything costs 11.00, more than the teacher alone at 10.00',
    'Target 0.90: the first threshold that reaches it is the cheapest, 0.70. That is the teacher\'s accuracy at 5.00 against 10.00. A target of 0.99 gives 0.80 at a cost of 7.00',
    'A budget of 6.00 a request gives 0.70, with accuracy 0.90 at a cost of 5.00. A budget of 8.00 a request gives 0.80, with accuracy 1.00 at a cost of 7.00']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the line first stands where it shipped, with that record', () => {
  const intro = beatOf('intro');
  assert.equal(scene(intro.start + 1).threshold, null);
  assert.ok(scene(intro.start + 1).requests.every((request) => !request.escalated));
  const shipped = beatOf('shipped');
  const early = scene(shipped.start + 0.2);
  assert.equal(early.threshold, 0.5);
  assert.equal(early.result, null, 'the numbers follow the line');
  const at = scene(shipped.start + 2);
  assert.deepEqual(at.result, expected.shipped);
  assert.deepEqual(at.requests.filter((request) => request.escalated).map((request) => request.id), ['q10']);
  assert.equal(at.plotted, 0, 'the threshold that shipped is not a row of the sweep');
  assert.equal(at.shippedNote, 1);
});

test('the sweep plots one more row at a time, and the requests escalated are those at or below the line', () => {
  const first = beatOf('sweep', '0');
  const last = beatOf('sweep', '3');
  let previous = 0;
  for (let t = first.start; t < last.start + last.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.plotted >= previous && at.plotted - previous <= 1, `one more row at a time (${t})`);
    previous = at.plotted;
    if (at.plotted === 0) { assert.equal(at.threshold, null); continue; }
    const row = expected.rows[at.plotted - 1];
    assert.equal(at.threshold, row.threshold, 'the line stands on the latest row');
    assert.deepEqual(at.result, row, 'the numbers shown are that row');
    const escalated = at.requests.filter((request) => request.escalated);
    assert.equal(escalated.length, row.escalated);
    assert.ok(escalated.every((request) => request.confidence <= row.threshold));
    assert.equal(at.chosen, 0, 'no choice before the sweep is over');
  }
  assert.equal(previous, 11);
  const reaches = scene(beatOf('sweep', '1').start + 0.3 + 0.1);
  assert.deepEqual([reaches.threshold, reaches.result.accuracy, reaches.result.cost], [0.7, 0.9, 5]);
  const peak = scene(beatOf('sweep', '2').start + 0.3 + 0.1);
  assert.deepEqual([peak.threshold, peak.result.accuracy], [0.8, 1]);
});

test('the line comes to rest on the chosen threshold, and the final scene holds everything', () => {
  const choose = beatOf('choose');
  const moving = scene(choose.start + 0.7);
  assert.ok(moving.threshold < 0.95 && moving.threshold > 0.7, 'the line is on its way back');
  assert.equal(moving.result, null);
  const settled = scene(choose.start + choose.duration - 0.01);
  assert.equal(settled.threshold, 0.7);
  assert.deepEqual(settled.result, expected.chosen[0].result);
  assert.equal(settled.chosen, 1);
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.threshold, end.plotted, end.chosen, end.practice, end.shippedNote], [0.7, 11, 1, 1, 0]);
  assert.deepEqual(end.rows, expected.rows);
  assert.deepEqual(end.chosenResults, expected.chosen);
  assert.deepEqual(end.practiceResults, expected.practice);
  assert.deepEqual(end.requests.filter((request) => request.escalated).map((request) => request.id), ['q10', 'q9', 'q8', 'q7']);
});

test('every sampled moment is consistent: ten requests in order, values in range, everything on the canvas', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.requests.length, 10);
    assert.deepEqual(at.requests.map((request) => request.confidence), expected.requests.map((request) => request.confidence));
    for (const value of [at.chosen, at.practice, at.shippedNote, ...at.requests.map((request) => request.appear)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.plotted >= 0 && at.plotted <= 11);
    if (at.threshold !== null) assert.ok(at.threshold >= 0 && at.threshold <= 0.95);
    if (at.practice > 0 && !at.finished) assert.equal(at.chosen, 1);
  }
  const xs = expected.rows.map((row) => xOf(row.threshold));
  assert.deepEqual(xs.slice().sort((a, b) => a - b), xs, 'thresholds are laid out left to right');
  assert.ok(xs[0] > 60 && xs[xs.length - 1] < W - 40);
  for (let index = 1; index < xs.length; index += 1) assert.ok(xs[index] - xs[index - 1] >= 20, 'the cost labels under two neighbours have room');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'arc', 'setLineDash', 'lineTo']) assert.ok(calls.has(needed), needed);
});
