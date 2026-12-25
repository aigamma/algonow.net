// The lesson animation must replay the real stopping rule: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, earlyStopping, earlyStoppingMinDelta, lastCheckpoint, W, H } from '../scenarios/early-stopping-with-patience/visuals/earlyStoppingModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/early-stopping-with-patience/python/fixtures/losses.json');
const expected = read('../scenarios/early-stopping-with-patience/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { losses, patience } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(earlyStopping(losses, patience), { keep: 5, loss: 0.55, epochs_run: 7 });
  assert.deepEqual([1, 2, 3, 4, 5, 6, 50].map((value) => [earlyStopping(losses, value).epochs_run, earlyStopping(losses, value).keep]),
    [[3, 2], [7, 5], [8, 5], [9, 5], [10, 5], [10, 5], [10, 5]]);
  assert.deepEqual(lastCheckpoint(losses), { keep: 10, loss: 0.66, epochs_run: 10 });
  assert.deepEqual(earlyStopping([5, 4, 4.5, 3, 3.5, 3.2, 2], 2), { keep: 4, loss: 3, epochs_run: 6 }, 'a new best starts the count again');
  assert.deepEqual(earlyStopping([1, 1, 1, 0.5], 2), { keep: 1, loss: 1, epochs_run: 3 }, 'a tie is not a new best');
  assert.deepEqual(earlyStopping([0.9, NaN, 0.8], 2), { keep: 3, loss: 0.8, epochs_run: 3 }, 'a loss that is not a number never becomes the best');
  let pulled = 0;
  function* feed() { for (const loss of losses) { pulled += 1; yield loss; } }
  earlyStopping(feed(), patience);
  assert.equal(pulled, 7, 'epochs 8, 9, and 10 are never asked for');
  const plateau = data.practice.losses;
  assert.deepEqual(earlyStoppingMinDelta(plateau, patience, 0.01), { keep: 3, loss: 0.6, epochs_run: 5 });
  assert.deepEqual(earlyStopping(plateau, patience), { keep: 8, loss: 0.588, epochs_run: 8 });
  assert.deepEqual(earlyStoppingMinDelta(losses, patience, 0.01), earlyStopping(losses, patience));
  assert.deepEqual(earlyStoppingMinDelta([1, 0.96, 0.92, 0.88], 2, 0.05), { keep: 3, loss: 0.92, epochs_run: 4 }, 'small steps add up');
  assert.throws(() => earlyStopping(losses, 0), /patience must be at least 1/);
  assert.throws(() => earlyStopping([], patience), /no epoch set a best loss/);
  assert.throws(() => earlyStopping([NaN, NaN], 5), /no epoch set a best loss/);
  assert.throws(() => earlyStoppingMinDelta(losses, patience, -0.1), /min_delta must not be negative/);
  assert.equal(losses.length, 10, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'first', 'recover', 'wait', 'compare', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Validation loss after each of 10 epochs. Lower is better. The run that shipped trained for all 10 and deployed the last checkpoint',
    'The last epoch has a loss of 0.66. The lowest loss of the run, 0.55, came at epoch 5, and every later epoch is worse',
    'with a patience of 2. Epochs 1 and 2 each set a new best. Epoch 3 does not beat 0.71, so the count of epochs without a new best goes to 1',
    'Epoch 4 reaches 0.62, a new best, and the count returns to 0. Epoch 5 reaches 0.55. A patience of 1 would have stopped at epoch 3 and seen neither',
    'Epochs 6 and 7 do not beat 0.55. The count reaches 2, and training stops. Epochs 8, 9 and 10 are never run',
    'Keep the checkpoint of epoch 5, not the last one: a loss of 0.55 after 7 epochs, where what shipped kept 0.66 after 10',
    'Ask a new best to improve by at least 0.01, and it stops after 5 epochs, not 8']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.ok(losses.slice(5).every((loss) => loss > 0.55), 'every later epoch is worse, as the caption says');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the curve is drawn epoch by epoch, and what shipped is marked on the last one', () => {
  assert.ok(scene(1).points.every((point) => !point.shown), 'the chart starts empty');
  const shipped = beatOf('shipped');
  let previous = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.points.filter((point) => point.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `points at ${t}`);
    assert.deepEqual(at.points.map((point) => point.shown), at.points.map((point, index) => index < shown), 'in order');
    if (at.shippedMark > 0) assert.equal(shown, 10, 'the mark waits for the last epoch');
    assert.deepEqual([at.walking, at.walked, at.best], [false, 0, 0]);
    assert.ok(at.points.every((point) => point.run && !point.best), 'before the walk every epoch counts as run and none is ringed');
    previous = shown;
  }
  assert.equal(previous, 10);
  assert.equal(scene(shipped.start + shipped.duration - 0.01).shippedMark, 1);
  assert.deepEqual(scene(5).points.map((point) => [point.epoch, point.loss]), losses.map((loss, index) => [index + 1, loss]));
});

test('the walk runs one epoch at a time, and its best epoch and count follow the trace', () => {
  let previous = 0;
  for (let t = beatOf('first').start; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.walked >= previous && at.walked - previous <= 1, `at ${t}`);
    previous = at.walked;
    assert.equal(at.walking, true);
    if (at.walked === 0) { assert.deepEqual([at.best, at.waited], [0, 0]); continue; }
    const step = expected.epochs[at.walked - 1];
    assert.deepEqual([at.best, at.bestLoss, at.waited], [step.best, losses[step.best - 1], step.waited], `after epoch ${at.walked}`);
    assert.deepEqual(at.points.map((point) => point.run), at.points.map((point, index) => index < at.walked), 'only the epochs walked so far are bright');
    assert.deepEqual(at.points.filter((point) => point.best).map((point) => point.epoch), [step.best], 'one ring, on the best epoch');
    assert.ok(at.waited <= at.patience);
    if (at.stopped > 0) assert.equal(at.walked, 7, 'the stop is drawn only after the last epoch of the walk');
  }
  assert.equal(previous, 7);
  assert.equal(scene(beatOf('first').start + beatOf('first').duration - 0.01).walked, 3, 'the first part ends at the bump');
  assert.equal(scene(beatOf('recover').start + beatOf('recover').duration - 0.01).walked, 5, 'the second part ends at the last new best');
  const waiting = scene(beatOf('wait').start + 1);
  assert.deepEqual([waiting.walked, waiting.waited, waiting.stopped], [6, 1, 0]);
  const stopped = scene(beatOf('wait').start + beatOf('wait').duration - 0.01);
  assert.deepEqual([stopped.walked, stopped.waited, stopped.stopped, stopped.stopEpoch], [7, 2, 1, 7]);
});

test('the table and the practice line come last', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.table > 0) assert.equal(at.stopped, 1, `the table follows the stop at ${t}`);
    if (at.practice > 0) assert.equal(at.table, 1, `at ${t}`);
  }
  assert.equal(scene(beatOf('compare').start + 2).table, 1);
  assert.equal(scene(beatOf('practice').start + 0.3).practice, 0);
  assert.equal(scene(beatOf('practice').start + 2).practice, 1);
});

test('the final scene holds the stopped walk, the kept epoch, the table, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.patience, end.walked, end.best, end.bestLoss, end.waited, end.stopped, end.stopEpoch], [2, 7, 5, 0.55, 2, 1, 7]);
  assert.deepEqual([end.shippedMark, end.table, end.practice], [1, 1, 1]);
  assert.deepEqual(end.points.map((point) => point.run), [true, true, true, true, true, true, true, false, false, false]);
  assert.ok(end.points.every((point) => !point.current), 'no epoch is being handled any more');
  assert.deepEqual(end.tableRows.map((row) => [row.patience, row.epochs_run, row.keep, row.loss]), [[1, 3, 2, 0.71], [2, 7, 5, 0.55], [3, 8, 5, 0.55]]);
  assert.deepEqual([end.shipped, end.chosen], [{ keep: 10, loss: 0.66, epochs_run: 10 }, { keep: 5, loss: 0.55, epochs_run: 7 }]);
  assert.deepEqual([end.practiceTrace.plain.epochs_run, end.practiceTrace.withDelta.epochs_run, end.practiceTrace.withDelta.keep], [8, 5, 3]);
});

test('every sampled moment is consistent: ten points, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.points.length, 10);
    for (const value of [at.stopped, at.shippedMark, at.table, at.practice]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.walked >= 0 && at.walked <= 7);
    assert.ok(at.points.filter((point) => point.current).length <= 1);
    assert.ok(at.points.filter((point) => point.best).length <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'lineTo', 'setLineDash']) assert.ok(calls.has(needed), needed);
});
