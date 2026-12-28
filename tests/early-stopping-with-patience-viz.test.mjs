// The lesson animation must replay the real stopping rule: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, earlyStopping, earlyStoppingMinDelta, lastCheckpoint, W, H } from '../scenarios/early-stopping-with-patience/visuals/earlyStoppingModel.js';
import { DROP, TOKEN, WALKER_ALPHA, X_STEP, Y_TOP, Y_BOTTOM, PANEL_X, PIP_Y, LEFT, COLOR, xOf, yOf, pipX } from '../scenarios/early-stopping-with-patience/visuals/earlyStoppingModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const f2 = (x) => x.toFixed(2);
const middle = (box) => [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
const radius = (box) => (box[2] - box[0]) / 2;
const onSegment = ([x, y], [fx, fy], [tx, ty], strict = false) => {
  const p = Math.abs(tx - fx) > 1e-9 ? (x - fx) / (tx - fx) : (y - fy) / (ty - fy);
  const inside = strict ? p > 1e-9 && p < 1 - 1e-9 : p >= -1e-9 && p <= 1 + 1e-9;
  return inside && near(x, fx + (tx - fx) * p, 1e-6) && near(y, fy + (ty - fy) * p, 1e-6);
};
const pointOf = (epoch) => [xOf(epoch), yOf(losses[epoch - 1])];
// The dots of the chart: filled arcs of radius 4 or 5 on an epoch's point, bright for an epoch the walk has run.
const dotsOf = (drawn) => drawn.paths.filter((path) => path.kind === 'fill' && path.color === COLOR.ink && middle(path.box)[1] < Y_BOTTOM && radius(path.box) <= 5 + 1e-9 && radius(path.box) >= 4 - 1e-9)
  .map((path) => ({ epoch: Math.round((middle(path.box)[0] - xOf(1)) / X_STEP) + 1, alpha: path.alpha }));
const walkedOf = (drawn) => dotsOf(drawn).filter((dot) => dot.alpha === 1).length;
const walker = (drawn) => drawn.rects.filter((rect) => rect.color === COLOR.ink && rect.w === 2 && near(rect.h, Y_BOTTOM - Y_TOP + 8));

test('the axes grow out of their corner, and the epochs drop in one after another along the bottom', () => {
  const corner = xOf(1) - 22;
  const lengths = { x: [], y: [] };
  const epochs = losses.map(() => []);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    const axes = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.line);
    for (const path of axes) {
      const [x0, y0, x1, y1] = path.box;
      if (near(y0, Y_BOTTOM) && near(y1, Y_BOTTOM)) { assert.ok(near(x0, corner)); lengths.x.push(x1 - x0); }
      else { assert.ok(near(x0, corner) && near(x1, corner) && near(y1, Y_BOTTOM), 'the upright axis grows from the corner'); lengths.y.push(y1 - y0); }
    }
    losses.forEach((loss, index) => {
      const entry = drawn.texts.find((item) => item.text === String(index + 1) && near(item.x, xOf(index + 1)) && item.alpha > 0 && item.y > Y_BOTTOM);
      if (!entry) return;
      assert.ok(entry.y <= Y_BOTTOM + 18 + 1e-9 && entry.y >= Y_BOTTOM + 18 - DROP - 1e-9, `epoch ${index + 1} drops from just above its place`);
      epochs[index].push([t, entry.y]);
    });
  }
  for (const [values, full] of [[lengths.x, xOf(losses.length) + 22 - corner], [lengths.y, Y_BOTTOM - (Y_TOP - 8)]]) {
    values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, 'an axis only grows'));
    assert.ok(new Set(values.map((value) => value.toFixed(1))).size >= 5 && near(values[values.length - 1], full), 'it is seen growing to its length');
  }
  epochs.forEach((seen, index) => {
    seen.forEach(([, y], step) => step === 0 || assert.ok(y >= seen[step - 1][1] - 1e-9, 'only down'));
    assert.ok(new Set(seen.map(([, y]) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1][1], Y_BOTTOM + 18), `epoch ${index + 1} is seen dropping, and rests`);
    if (index > 0) assert.ok(seen[0][0] > epochs[index - 1][0][0], 'one epoch after another');
  });
});

test('a pen draws the curve: the line goes on toward the next point, which is drawn as it arrives, and its loss drops onto it; then the amber ring closes in on the last epoch', () => {
  const ends = new Set();
  const settled = losses.map(() => []);
  const radii = [];
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const drawn = drawnAt(t);
    const dots = dotsOf(drawn).map((dot) => dot.epoch);
    const shown = dots.length;
    assert.deepEqual(dots, losses.slice(0, shown).map((unused, index) => index + 1), 'the points come in order');
    const lines = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.dim);
    let pens = 0;
    for (const path of lines) {
      const [x0, y0, x1, y1] = path.box;
      const from = Math.round((x0 - xOf(1)) / X_STEP) + 1;
      assert.ok(near(x0, xOf(from)), 'every line starts at a point');
      const [ax, ay] = pointOf(from);
      const [bx, by] = pointOf(from + 1);
      const y = ay + ((by - ay) * (x1 - ax)) / (bx - ax);
      assert.ok(near(y0, Math.min(ay, y), 1e-6) && near(y1, Math.max(ay, y), 1e-6), 'and keeps to the straight way to the next point');
      if (near(x1, bx)) { assert.ok(from + 1 <= shown, 'a finished line ends on a drawn point'); continue; }
      pens += 1;
      assert.ok(x1 < bx && from === shown, 'the pen goes on from the latest point, and the next one is not drawn until it arrives');
      ends.add(x1.toFixed(1));
    }
    assert.ok(pens <= 1, 'one pen');
    losses.forEach((loss, index) => {
      const entry = drawn.texts.find((item) => item.text === f2(loss) && near(item.x, xOf(index + 1)));
      if (index >= shown) { assert.ok(!entry, 'a loss waits for its point'); return; }
      assert.ok(entry.y <= yOf(loss) - 12 + 1e-9 && entry.y >= yOf(loss) - 12 - DROP - 1e-9, 'a loss drops onto its point');
      settled[index].push(entry.y);
    });
    const amber = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.amber && middle(path.box)[1] < Y_BOTTOM);
    if (amber.length) {
      assert.equal(shown, losses.length, 'the amber ring waits for the last epoch');
      assert.ok(near(middle(amber[0].box)[0], xOf(10)) && near(middle(amber[0].box)[1], yOf(losses[9])), 'on the last epoch');
      radii.push(radius(amber[0].box));
    }
  }
  assert.ok(ends.size >= 20, `the pen is seen drawing (${ends.size} places)`);
  settled.forEach((seen, index) => {
    seen.forEach((y, step) => step === 0 || assert.ok(y >= seen[step - 1] - 1e-9, 'only down'));
    assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 3 && near(seen[seen.length - 1], yOf(losses[index]) - 12), `the loss of epoch ${index + 1} is seen dropping, and rests`);
  });
  radii.forEach((value, step) => step === 0 || assert.ok(value <= radii[step - 1] + 1e-9, 'the amber ring only closes in'));
  assert.ok(new Set(radii.map((value) => value.toFixed(1))).size >= 5 && near(radii[radii.length - 1], 9));
});

test('in the walk a cursor goes from epoch to epoch, arriving as the walk takes each one, and after the last goes on to where training stops', () => {
  let last = -Infinity;
  const places = new Set();
  let gone = false;
  for (const kind of ['first', 'recover', 'wait']) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const cursors = walker(drawn);
      const walked = walkedOf(drawn);
      const stopping = drawn.paths.some((path) => path.kind === 'stroke' && path.color === COLOR.ink && near(path.box[0], xOf(7) + X_STEP / 2) && near(path.box[2], path.box[0]));
      if (!cursors.length) { assert.ok(stopping, 'the cursor is gone only once the stop is marked'); gone = true; continue; }
      assert.ok(!gone);
      assert.equal(cursors.length, 1);
      const x = cursors[0].x + 1;
      assert.ok(x >= last - 1e-9, 'the cursor only goes right');
      last = x;
      places.add(x.toFixed(1));
      if (walked < 7) {
        assert.ok(x >= (walked === 0 ? xOf(1) - 22 : xOf(walked)) - 1e-9 && x <= xOf(walked + 1) + 1e-9, `between the latest epoch taken and the next, at ${t.toFixed(2)}`);
        assert.ok(near(cursors[0].alpha, WALKER_ALPHA));
      } else {
        assert.ok(x >= xOf(7) - 1e-9 && x <= xOf(7) + X_STEP / 2 + 1e-9, 'after the last epoch it goes on to the stop');
        if (stopping) assert.ok(cursors[0].alpha < WALKER_ALPHA, 'and fades as the stop is marked');
      }
    }
  }
  assert.ok(gone && places.size >= 30, `the cursor is seen walking (${places.size} places)`);
});

test('the green ring closes in on the first epoch, then goes from the old best to each new best; the loss of the epoch it rests on is green', () => {
  const moves = [[1, 2], [2, 4], [4, 5]];
  const between = moves.map(() => new Set());
  const radii = [];
  let lastX = -Infinity;
  for (const kind of ['first', 'recover', 'wait', 'compare']) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const rings = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.green && middle(path.box)[1] < Y_BOTTOM);
      const green = losses.map((loss, index) => drawn.texts.some((item) => item.text === f2(loss) && near(item.x, xOf(index + 1)) && item.color === COLOR.green));
      if (!rings.length) { assert.equal(walkedOf(drawn), 0, 'no ring before the walk takes an epoch'); continue; }
      assert.equal(rings.length, 1);
      const center = middle(rings[0].box);
      assert.ok(center[0] >= lastX - 1e-9, 'the ring only goes right');
      lastX = center[0];
      const resting = losses.findIndex((loss, index) => near(center[0], xOf(index + 1)) && near(center[1], yOf(loss))) + 1;
      if (resting) {
        if (near(radius(rings[0].box), 9)) assert.deepEqual(green, losses.map((loss, index) => index + 1 === resting), 'the loss of the epoch it rests on is green, and only that one');
        else { assert.equal(resting, 1, 'it closes in only on the first epoch'); radii.push(radius(rings[0].box)); }
        continue;
      }
      assert.ok(near(radius(rings[0].box), 9));
      const move = moves.findIndex(([from, to]) => onSegment(center, pointOf(from), pointOf(to), true));
      assert.ok(move >= 0, `between an old best and the new best, at ${t.toFixed(2)}`);
      assert.ok(!green.some(Boolean), 'no loss is green while it moves');
      between[move].add(center[0].toFixed(1));
    }
  }
  between.forEach((seen, move) => assert.ok(seen.size >= 5, `the ring is seen going from epoch ${moves[move][0]} to ${moves[move][1]}`));
  radii.forEach((value, step) => step === 0 || assert.ok(value <= radii[step - 1] + 1e-9));
  assert.ok(radii.length >= 5, 'the ring is seen closing in');
});

test('an epoch without a new best sends a token to the dot it fills, which fills as it arrives; a new best empties the dots, which drop out', () => {
  const sent = new Map();
  let dropped = 0;
  for (const kind of ['first', 'recover', 'wait', 'compare']) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const dots = drawn.paths.filter((path) => path.kind === 'fill' && path.color === COLOR.ink && near(radius(path.box), 6) && middle(path.box)[0] >= PANEL_X);
      const filled = dots.filter((path) => near(middle(path.box)[1], PIP_Y) && path.alpha === 1).map((path) => Math.round((middle(path.box)[0] - pipX(0)) / 20));
      assert.deepEqual(filled, filled.map((unused, index) => index), 'the dots fill from the left');
      const count = drawn.texts.find((item) => /^\d of 2$/.test(item.text));
      assert.equal(count.text, `${filled.length} of 2`, 'the count says how many dots are filled');
      const falling = dots.filter((path) => middle(path.box)[1] > PIP_Y + 1e-9);
      if (falling.length) {
        assert.ok(falling.every((path) => path.alpha < 1 && middle(path.box)[1] <= PIP_Y + 12 + 1e-9), 'an emptied dot drops out, fading');
        assert.equal(filled.length, 0, 'a new best empties every dot');
        dropped += 1;
      }
      const tokens = drawn.rects.filter((rect) => rect.color === COLOR.ink && rect.w === TOKEN && rect.h === TOKEN);
      assert.ok(tokens.length <= 1);
      for (const token of tokens) {
        const at = [token.x + TOKEN / 2, token.y + TOKEN / 2];
        const owner = expected.epochs.find((step) => !step.newBest && onSegment(at, pointOf(step.epoch), [pipX(step.waited - 1), PIP_Y]));
        assert.ok(owner, `a token goes from an epoch without a new best to the dot it fills, at ${t.toFixed(2)}`);
        assert.equal(filled.length, owner.waited - 1, 'its dot fills only when it arrives');
        if (!sent.has(owner.epoch)) sent.set(owner.epoch, new Set());
        sent.get(owner.epoch).add(at[0].toFixed(1));
      }
    }
  }
  assert.deepEqual([...sent.keys()], [3, 6, 7], 'epochs 3, 6 and 7 each send a token');
  for (const [epoch, seen] of sent) assert.ok(seen.size >= 5, `the token of epoch ${epoch} is seen on its way`);
  assert.ok(dropped >= 5, 'the dot filled at epoch 3 is seen dropping out at epoch 4');
});

test('the stop, the rows of the table, and the practice lines drop into their places, one after another', () => {
  const rested = (kind, find, rest) => {
    const heights = [];
    let first = Infinity;
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const entry = drawnAt(t).texts.find((item) => find(item) && item.alpha > 0);
      if (!entry) continue;
      assert.ok(entry.y <= rest + 1e-9 && entry.y >= rest - DROP - 1e-9, `${kind}: from just above its place`);
      if (heights.length) assert.ok(entry.y >= heights[heights.length - 1] - 1e-9, `${kind}: only down`);
      first = Math.min(first, t);
      heights.push(entry.y);
    }
    assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rest), `${kind}: seen dropping, and rests at ${rest}`);
    return first;
  };
  rested('wait', (item) => item.text === 'stopped here', Y_TOP + 2);
  rested('wait', (item) => item.text === 'training stops after epoch 7', 210);
  const starts = [rested('compare', (item) => item.text === 'patience' && near(item.x, PANEL_X), 246)];
  ['1', '2', '3', 'none (shipped)'].forEach((name, index) => starts.push(rested('compare', (item) => item.text === name && near(item.x, PANEL_X), 268 + index * 20)));
  starts.forEach((moment, index) => index === 0 || assert.ok(moment > starts[index - 1], 'one row after another'));
  const one = rested('practice', (item) => item.text.startsWith('practice: on a plateau') && near(item.x, LEFT), 372);
  const two = rested('practice', (item) => item.text.startsWith('asking a new best') && near(item.x, LEFT), 392);
  assert.ok(two > one);
});
