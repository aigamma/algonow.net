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

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further runs, each traced by the Python solution in alternate-traces.json:
// ten epochs with a patience of 3, where epoch 2 is the first without a new best and epochs 3, 4 and 5 each set one,
// so training stops after epoch 8; then nine epochs with a patience of 2, where epochs 1 to 3 set new bests, epoch 4
// does not, and epochs 5 and 6 do, so training stops after epoch 8 with one epoch never run. Each must replay its
// stored trace; its captions must say what its losses give; its axes, curve, cursor, rings, tokens, stop, table and
// practice lines must move and stand as the lesson's do, at its own places; every loss must sit on a rim of the
// background; and every text must stay on the canvas and apart from the others.
import { PACE, EM, wide } from '../scenarios/early-stopping-with-patience/visuals/earlyStoppingModel.js';

const alternateTraces = read('../scenarios/early-stopping-with-patience/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/early-stopping-with-patience/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (t) => sceneFor(run, t), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run, kind) => beatIn(run, kind).start + beatIn(run, kind).duration - 0.01;
const pointIn = (run, epoch) => [xOf(epoch), yOf(run.data.losses[epoch - 1])];
const bestsOf = (run) => run.trace.epochs.filter((step) => step.newBest).map((step) => step.epoch);
const missesOf = (run) => run.trace.epochs.filter((step) => !step.newBest).map((step) => step.epoch);
const stopOf = (run) => run.trace.chosen.epochs_run;

// The captions a run gives, written again from its losses alone, without the model's trace or timeline: the walk as a
// plain loop, the lowest loss of the whole run as the minimum of its losses, and the practice's plain walk as its
// length, since a loss that falls every epoch is a new best every epoch.
const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const walkOf = (values, patience, minDelta = 0) => {
  let best = Infinity;
  let keep = 0;
  let waited = 0;
  const steps = [];
  for (const [index, loss] of values.entries()) {
    if (loss < best - minDelta) { best = loss; keep = index + 1; waited = 0; } else waited += 1;
    steps.push({ epoch: index + 1, newBest: waited === 0 });
    if (waited >= patience) break;
  }
  return { steps, keep, run: steps.length };
};
const captionsFrom = (input) => {
  const { losses: values, patience: wait, practice } = input;
  const lossOf = (epoch) => f2(values[epoch - 1]);
  const count = values.length;
  const walk = walkOf(values, wait);
  const lowest = values.indexOf(Math.min(...values)) + 1;
  const firstMiss = walk.steps.find((step) => !step.newBest).epoch;
  const bests = walk.steps.filter((step) => step.newBest).map((step) => step.epoch);
  const before = bests.filter((epoch) => epoch < firstMiss);
  const after = bests.filter((epoch) => epoch > firstMiss);
  const waiting = walk.steps.map((step) => step.epoch).filter((epoch) => epoch > walk.keep);
  const unrun = values.map((loss, index) => index + 1).filter((epoch) => epoch > walk.run);
  return [
    `Validation loss after each of ${count} epochs. Lower is better. The run that shipped trained for all ${count} and deployed the last checkpoint.`,
    `The last epoch has a loss of ${lossOf(count)}. The lowest loss of the run, ${lossOf(lowest)}, came at epoch ${lowest}, and every later epoch is worse.`,
    `Now walk the epochs with a patience of ${wait}. ${before.length === 1 ? 'Epoch 1 sets a new best.' : `Epochs ${say(before)} each set a new best.`} `
      + `Epoch ${firstMiss} does not beat ${lossOf(before[before.length - 1])}, so the count of epochs without a new best goes to 1.`,
    `Epoch ${after[0]} reaches ${lossOf(after[0])}, a new best, and the count returns to 0. `
      + (after.length === 2 ? `Epoch ${after[1]} reaches ${lossOf(after[1])}. ` : `Epoch ${after[1]} reaches ${lossOf(after[1])} and epoch ${after[2]} reaches ${lossOf(after[2])}. `)
      + `A patience of 1 would have stopped at epoch ${walkOf(values, 1).run} and seen ${after.length === 2 ? 'neither' : 'none of them'}.`,
    `Epochs ${say(waiting)} do not beat ${lossOf(walk.keep)}. The count reaches ${wait}, and training stops. ${unrun.length === 1 ? `Epoch ${unrun[0]} is never run.` : `Epochs ${say(unrun)} are never run.`}`,
    `Keep the checkpoint of epoch ${walk.keep}, not the last one: a loss of ${lossOf(walk.keep)} after ${walk.run} epochs, where what shipped kept ${lossOf(count)} after ${count}.`,
    'Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. '
      + `Ask a new best to improve by at least ${practice.minDelta}, and it stops after ${walkOf(practice.losses, wait, practice.minDelta).run} epochs, not ${practice.losses.length}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, { losses: values, patience: wait, table, plateau, minDelta, at = {} } = {}) => {
  const out = structuredClone(input);
  if (values) out.losses = values;
  if (wait !== undefined) out.patience = wait;
  if (table) out.table = table;
  if (plateau) out.practice.losses = plateau;
  if (minDelta !== undefined) out.practice.minDelta = minDelta;
  for (const [epoch, loss] of Object.entries(at)) out.losses[Number(epoch) - 1] = loss;
  return out;
};
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  'Validation loss after each of 10 epochs. Lower is better. The run that shipped trained for all 10 and deployed the last checkpoint.',
  'The last epoch has a loss of 0.66. The lowest loss of the run, 0.55, came at epoch 5, and every later epoch is worse.',
  'Now walk the epochs with a patience of 2. Epochs 1 and 2 each set a new best. Epoch 3 does not beat 0.71, so the count of epochs without a new best goes to 1.',
  'Epoch 4 reaches 0.62, a new best, and the count returns to 0. Epoch 5 reaches 0.55. A patience of 1 would have stopped at epoch 3 and seen neither.',
  'Epochs 6 and 7 do not beat 0.55. The count reaches 2, and training stops. Epochs 8, 9 and 10 are never run.',
  'Keep the checkpoint of epoch 5, not the last one: a loss of 0.55 after 7 epochs, where what shipped kept 0.66 after 10.',
  'Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.01, and it stops after 5 epochs, not 8.',
];

test('the further inputs replay what the Python solution does, and their captions say what each run gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
    const { losses: values, patience: wait } = run.data;
    assert.deepEqual([run.trace.chosen.keep, run.trace.chosen.epochs_run], [walkOf(values, wait).keep, walkOf(values, wait).run], run.label);
    assert.deepEqual(run.trace.table.map((row) => [row.patience, row.epochs_run, row.keep]), run.data.table.map((value) => [value, walkOf(values, value).run, walkOf(values, value).keep]));
  }
  for (const run of everyRun) {
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its losses give`);
    const { losses: values } = run.data;
    const lowest = values.indexOf(Math.min(...values));
    assert.ok(values.slice(lowest + 1).every((loss) => loss > values[lowest]), `${run.label}: every later epoch is worse, as the caption says`);
    assert.ok(run.data.practice.losses.every((loss, index) => index === 0 || loss < run.data.practice.losses[index - 1]), `${run.label}: the practice's loss falls every epoch`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    'Validation loss after each of 10 epochs. Lower is better. The run that shipped trained for all 10 and deployed the last checkpoint.',
    'The last epoch has a loss of 0.71. The lowest loss of the run, 0.60, came at epoch 5, and every later epoch is worse.',
    'Now walk the epochs with a patience of 3. Epoch 1 sets a new best. Epoch 2 does not beat 0.82, so the count of epochs without a new best goes to 1.',
    'Epoch 3 reaches 0.76, a new best, and the count returns to 0. Epoch 4 reaches 0.69 and epoch 5 reaches 0.60. A patience of 1 would have stopped at epoch 2 and seen none of them.',
    'Epochs 6, 7 and 8 do not beat 0.60. The count reaches 3, and training stops. Epochs 9 and 10 are never run.',
    'Keep the checkpoint of epoch 5, not the last one: a loss of 0.60 after 8 epochs, where what shipped kept 0.71 after 10.',
    'Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.02, and it stops after 7 epochs, not 9.',
  ], [
    'Validation loss after each of 9 epochs. Lower is better. The run that shipped trained for all 9 and deployed the last checkpoint.',
    'The last epoch has a loss of 0.62. The lowest loss of the run, 0.57, came at epoch 6, and every later epoch is worse.',
    'Now walk the epochs with a patience of 2. Epochs 1, 2 and 3 each set a new best. Epoch 4 does not beat 0.77, so the count of epochs without a new best goes to 1.',
    'Epoch 5 reaches 0.68, a new best, and the count returns to 0. Epoch 6 reaches 0.57. A patience of 1 would have stopped at epoch 4 and seen neither.',
    'Epochs 7 and 8 do not beat 0.57. The count reaches 2, and training stops. Epoch 9 is never run.',
    'Keep the checkpoint of epoch 6, not the last one: a loss of 0.57 after 8 epochs, where what shipped kept 0.62 after 9.',
    'Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.005, and it stops after 6 epochs, not 10.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  // Epochs, patience, the first epoch without a new best, the new bests before and after it, the wait, the kept epoch,
  // where training stops, the epochs never run, the table, and the practice: its length, min_delta, where it stops and
  // what it keeps.
  const shape = (run) => {
    const firstMiss = missesOf(run)[0];
    const { practice } = run.trace;
    return [run.data.losses.length, run.data.patience, firstMiss, bestsOf(run).filter((epoch) => epoch < firstMiss).length, bestsOf(run).filter((epoch) => epoch > firstMiss).length,
      stopOf(run) - run.trace.chosen.keep, run.trace.chosen.keep, stopOf(run), run.data.losses.length - stopOf(run), run.data.table,
      practice.losses.length, practice.minDelta, practice.withDelta.epochs_run, practice.withDelta.keep];
  };
  assert.deepEqual(everyRun.map(shape), [
    [10, 2, 3, 2, 2, 2, 5, 7, 3, [1, 2, 3], 8, 0.01, 5, 3],
    [10, 3, 2, 1, 3, 3, 5, 8, 2, [1, 3, 4], 9, 0.02, 7, 4],
    [9, 2, 4, 3, 2, 2, 6, 8, 1, [1, 2, 4], 10, 0.005, 6, 4],
  ]);
  // The green ring's moves and the epochs that send a token: no two inputs share either.
  const moves = (run) => bestsOf(run).slice(1).map((epoch, index) => [bestsOf(run)[index], epoch]);
  assert.deepEqual(everyRun.map(moves), [[[1, 2], [2, 4], [4, 5]], [[1, 3], [3, 4], [4, 5]], [[1, 2], [2, 3], [3, 5], [5, 6]]]);
  assert.deepEqual(everyRun.map(missesOf), [[3, 6, 7], [2, 6, 7, 8], [4, 7, 8]]);
  assert.equal(new Set(everyRun.map((run) => run.data.losses.join())).size, 3);
  assert.deepEqual(everyRun.map((run) => [run.trace.chosen.loss, run.trace.shipped.loss]), [[0.55, 0.66], [0.6, 0.71], [0.57, 0.62]]);
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at sixty characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  assert.equal(PACE, 60);
  for (const run of everyRun) {
    for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= PACE, `${run.label} ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
  }
});

// Every shape of run the limits allow: the first epoch without a new best at epoch 2, 3 or 4, then 2 or 3 new bests,
// then a wait of 2, 3 or 4 epochs, stopping by epoch 8, with up to 10 epochs in all.
const shapes = [];
for (const first of [2, 3, 4]) {
  for (const recover of [2, 3]) {
    for (const wait of [2, 3, 4]) {
      const stop = first + recover + wait;
      if (stop > 8) continue;
      for (let count = stop + 1; count <= 10; count += 1) shapes.push({ first, recover, wait, count });
    }
  }
}
// A run of each shape: new bests 0.05 apart before the first epoch without one, which is 0.02 worse, then new bests
// 0.06 apart, then each epoch 0.01 worse than the one before, all in whole hundredths; and a practice that stops
// sooner for each of the three patiences (the lesson's own would meet a knife edge at a patience of 3 or 4).
const SHAPE_PRACTICE = { losses: [0.94, 0.81, 0.73, 0.66, 0.652, 0.645, 0.641, 0.638, 0.636], minDelta: 0.03 };
const shapeInput = ({ first, recover, wait, count }) => {
  const cents = [];
  let best = 100;
  for (let epoch = 1; epoch <= count; epoch += 1) {
    if (epoch < first) { best = 95 - 5 * (epoch - 1); cents.push(best); } else if (epoch === first) cents.push(best + 2);
    else if (epoch <= first + recover) { best -= 6; cents.push(best); } else cents.push(best + epoch - first - recover);
  }
  return { losses: cents.map((cent) => cent / 100), patience: wait, table: [1, wait, wait + 1], practice: structuredClone(SHAPE_PRACTICE) };
};

test('the further inputs: every shape the limits allow is drawn, and its captions keep the pace: the fastest, with three new bests after the first epoch without one, reads at 52.1 characters a second', () => {
  assert.equal(shapes.length, 23);
  let fastest = { rate: 0 };
  for (const shape of shapes) {
    const input = shapeInput(shape);
    const run = runOf(input, JSON.stringify(shape));
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    const walk = walkOf(input.losses, input.patience);
    assert.deepEqual([missesOf(run)[0], walk.keep, walk.run], [shape.first, shape.first + shape.recover, shape.first + shape.recover + shape.wait], run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(input), run.label);
    for (const beat of run.timeline.beats) {
      const rate = beat.caption.length / beat.duration;
      assert.ok(rate <= PACE, `${run.label} ${beat.kind}`);
      if (rate > fastest.rate) fastest = { rate, kind: beat.kind, recover: shape.recover };
    }
  }
  assert.deepEqual([fastest.kind, fastest.recover, fastest.rate.toFixed(1)], ['recover', 3, '52.1']);
});

test('the further inputs: refuse() turns away runs the chart, the captions or the table cannot state, each at its edge', () => {
  const [quick, late] = alternates.map((run) => run.data);
  for (const run of everyRun) fits(run.data, run.label);
  throws(edit(data, { losses: [...losses, 0.7] }), '11 epochs; the chart has room for 10 before the panel beside it');
  throws(edit(data, { at: { 10: 0.665 } }), 'epoch 10 has a loss of 0.665, not a whole hundredth; the figure writes each loss with two decimals');
  fits(edit(data, { at: { 10: 0.67 } }));
  throws(edit(data, { at: { 10: 1.01 } }), 'epoch 10 has a loss of 1.01, off the axis, which runs from 0.50 to 1.00');
  fits(edit(data, { at: { 10: 1 } }));
  throws(edit(data, { at: { 9: 0.49 } }), 'epoch 9 has a loss of 0.49, off the axis, which runs from 0.50 to 1.00');
  throws(edit(data, { at: { 9: NaN } }), 'epoch 9 has a loss of NaN, not a whole hundredth; the figure writes each loss with two decimals');
  throws(edit(data, { at: { 1: 1 } }), 'epoch 1 has a loss of 1.00; written above its point, it would touch the name of the axis');
  fits(edit(data, { at: { 1: 0.99 } }));
  throws(edit(data, { patience: 1 }), 'a patience of 1 stops at the first epoch without a new best; the captions walk on past it');
  throws(edit(late, { losses: late.losses.slice(0, 8) }), 'the walk runs every epoch; the captions say training stops and some epochs are never run');
  throws(edit(data, { losses: [0.9, 0.92, 0.8, 0.85, 0.7, 0.75, 0.76, 0.8] }),
    'epoch 4, after the first epoch without a new best and before the kept one, is not a new best either; the caption says the count returns to 0 and stays there');
  fits(edit(data, { losses: [0.9, 0.92, 0.8, 0.75, 0.7, 0.75, 0.76, 0.8] }));
  throws(edit(data, { losses: [0.9, 0.92, 0.85, 0.88, 0.86, 0.87, 0.9] }), 'only the kept epoch sets a new best after the first epoch without one; the caption names two that do');
  fits(edit(data, { losses: [0.9, 0.92, 0.85, 0.8, 0.86, 0.87, 0.9] }));
  throws(edit(data, { losses: [0.8, 0.85, 0.86, 0.87] }), 'no epoch sets a new best after the first epoch without one; the caption names two that do');
  throws(edit(data, { losses: [0.9, 0.92, 0.85, 0.8, 0.75, 0.7, 0.86, 0.87, 0.9] }),
    '4 new bests in a row after the first epoch without one, 0.57 s apart; each needs 0.65 s for the ring to move and the best so far to drop in');
  fits(edit(data, { losses: [0.9, 0.92, 0.85, 0.8, 0.75, 0.86, 0.87, 0.9] }));
  throws(edit(data, { at: { 10: 0.55 } }), 'epoch 10 has a loss of 0.55, after the kept epoch and no worse; the caption says every later epoch is worse');
  fits(edit(data, { at: { 10: 0.56 } }));
  // With a patience of 4 the practice reaches its eighth epoch, 0.022 below 0.66, and runs all nine; 0.03 keeps it stopping sooner.
  throws(edit(quick, { patience: 4, minDelta: 0.03, at: { 10: 0.66 } }), 'training stops after epoch 9; its stopped here label would run into the panel beside the chart');
  fits(edit(quick, { minDelta: 0.03, at: { 10: 0.66 } }));
  throws(edit(data, { at: { 8: 0.91 } }), 'the stopped here and never run labels after epoch 7 would touch the curve');
  fits(edit(data, { at: { 8: 0.9 } }));
  // At 1.00 the point of epoch 8 touches the labels while its loss sits above them.
  throws(edit(data, { at: { 8: 1 } }), 'the stopped here and never run labels after epoch 7 would touch the curve');
  throws(edit(data, { at: { 9: 0.97 } }), 'the stopped here and never run labels after epoch 7 would touch the curve');
  fits(edit(data, { at: { 9: 0.9 } }));
  throws(edit(data, { at: { 5: 0.5 } }), 'the ring around epoch 5 at 0.50 would touch the number of its epoch under the axis');
  fits(edit(data, { at: { 5: 0.51 } }));
  throws(edit(data, { at: { 10: 0.5 } }), 'epoch 10 has a loss of 0.50, after the kept epoch and no worse; the caption says every later epoch is worse');
  throws(edit(data, { table: [1, 2] }), 'the table lists 2 patiences; it has rows for 3 and for what shipped');
  throws(edit(data, { table: [1, 2, 3, 4] }), 'the table lists 4 patiences; it has rows for 3 and for what shipped');
  throws(edit(data, { table: [1, 3, 2] }), 'the table lists its patiences out of order');
  throws(edit(data, { table: [1, 2, 2] }), 'the table lists its patiences out of order');
  throws(edit(data, { table: [2, 3, 4] }), 'the table has no patience of 1; the caption says where a patience of 1 would have stopped');
  throws(edit(data, { table: [1, 3, 4] }), 'the table has no row for the patience of 2; that row is the green one');
});

test('the further inputs: refuse() turns away practices its caption and lines cannot state, each at its edge', () => {
  const [quick] = alternates.map((run) => run.data);
  const plateau = quick.practice.losses;
  throws(edit(quick, { minDelta: 0.0205 }), 'the practice asks for an improvement of 0.0205, not a whole thousandth between 0 and 1; its line writes it as it is');
  fits(edit(quick, { minDelta: 0.021 }));
  throws(edit(quick, { minDelta: 1 }), 'the practice asks for an improvement of 1, not a whole thousandth between 0 and 1; its line writes it as it is');
  fits(edit(quick, { minDelta: 0.999 }));
  throws(edit(quick, { minDelta: 0 }), 'the practice asks for an improvement of 0, not a whole thousandth between 0 and 1; its line writes it as it is');
  throws(edit(quick, { minDelta: 0.001 }), 'asking for an improvement of 0.001 does not stop the practice sooner; the caption says it does');
  throws(edit(quick, { plateau: [...plateau.slice(0, 5), 0.652, ...plateau.slice(6)] }), "the practice's loss does not fall at epoch 6; the caption says it falls every epoch, so patience alone never stops");
  fits(edit(quick, { plateau: [...plateau.slice(0, 5), 0.651, ...plateau.slice(6)] }));
  throws(edit(data, { plateau: [0.9, 0.7, 0.6, 0.59, 0.589, 0.588, 0.587, 0.586] }),
    "the practice's epoch 4 improves on the best by exactly 0.01, where the words at least and the code's comparison part");
  fits(edit(data, { plateau: [0.9, 0.7, 0.6, 0.591, 0.589, 0.588, 0.587, 0.586] }));
});

test('the further inputs: a line of the curve, or the amber ring, meets the stop labels only where a point or its loss does too, for every loss on the axis and every stop the room allows', () => {
  // The labels as the figure draws them, in its 10.5px type: so refuse() needs no check of the lines of its own.
  const ended = drawnFor(lessonRun, timeline.duration);
  for (const [text, y] of [['stopped here', Y_TOP + 2], ['never run', Y_TOP + 18]]) {
    const item = ended.texts.find((entry) => entry.text === text);
    assert.deepEqual([item.x, item.y, item.align, item.font.split(' ')[0]], [xOf(7) + X_STEP / 2 + 8, y, 'left', '10.5px']);
  }
  const box = (text, x, y, align = 'left') => {
    const left = align === 'center' ? x - wide(text) / 2 : x;
    return { left, right: left + wide(text), top: y - 0.78 * 10.5, bottom: y + 0.22 * 10.5 };
  };
  const meet = (one, other) => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
  const crosses = (x1, y1, x2, y2, target) => {
    const from = Math.max(x1, target.left);
    const to = Math.min(x2, target.right);
    if (from > to) return false;
    const at = (x) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
    return Math.min(at(from), at(to)) < target.bottom && Math.max(at(from), at(to)) > target.top;
  };
  const values = Array.from({ length: 51 }, (unused, index) => (50 + index) / 100);
  let crossing = 0;
  for (const stop of [6, 7, 8]) {
    const x = xOf(stop) + X_STEP / 2;
    const labels = [box('stopped here', x + 8, Y_TOP + 2), box('never run', x + 8, Y_TOP + 18)];
    for (let from = stop - 1; from <= stop + 3; from += 1) {
      for (const one of values) {
        for (const other of values) {
          if (!labels.some((label) => crosses(xOf(from), yOf(one), xOf(from + 1), yOf(other), label))) continue;
          crossing += 1;
          const marks = [[from, one], [from + 1, other]].flatMap(([epoch, loss]) => [box(f2(loss), xOf(epoch), yOf(loss) - 12, 'center'),
            { left: xOf(epoch) - 5, right: xOf(epoch) + 5, top: yOf(loss) - 5, bottom: yOf(loss) + 5 }]);
          assert.ok(labels.some((label) => marks.some((mark) => meet(label, mark))), `from ${one} to ${other} after epoch ${from}, stopping after ${stop}`);
        }
      }
    }
  }
  assert.ok(crossing > 1000, `${crossing} lines cross the labels, each with a point or a loss that does too`);
  // The amber ring around the last epoch, 9 px with a 2 px stroke, reaches 10 px from its point: where it meets the
  // labels, the point or its loss meets them too, at every place the labels can be beside it.
  let ringing = 0;
  for (const stop of [6, 7, 8]) {
    const x = xOf(stop) + X_STEP / 2;
    const labels = [box('stopped here', x + 8, Y_TOP + 2), box('never run', x + 8, Y_TOP + 18)];
    for (let epoch = stop - 1; epoch <= stop + 3; epoch += 1) {
      for (const loss of values) {
        const [cx, cy] = [xOf(epoch), yOf(loss)];
        if (!labels.some((label) => meet(label, { left: cx - 10, right: cx + 10, top: cy - 10, bottom: cy + 10 }))) continue;
        ringing += 1;
        const marks = [box(f2(loss), cx, cy - 12, 'center'), { left: cx - 5, right: cx + 5, top: cy - 5, bottom: cy + 5 }];
        assert.ok(labels.some((label) => marks.some((mark) => meet(label, mark))), `a ring at ${loss} on epoch ${epoch}, stopping after ${stop}`);
      }
    }
  }
  assert.ok(ringing > 20, `${ringing} rings meet the labels, each with a point or a loss that does too`);
});

test('each further input: the axes grow out of their corner, and its epochs drop in one after another along the bottom', () => {
  for (const run of alternates) {
    const values = run.data.losses;
    const corner = xOf(1) - 22;
    const lengths = { x: [], y: [] };
    const epochs = values.map(() => []);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(run, t);
      for (const path of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.line)) {
        const [x0, y0, x1, y1] = path.box;
        if (near(y0, Y_BOTTOM) && near(y1, Y_BOTTOM)) { assert.ok(near(x0, corner)); lengths.x.push(x1 - x0); }
        else { assert.ok(near(x0, corner) && near(x1, corner) && near(y1, Y_BOTTOM), `${run.label}: the upright axis grows from the corner`); lengths.y.push(y1 - y0); }
      }
      values.forEach((loss, index) => {
        const entry = drawn.texts.find((item) => item.text === String(index + 1) && near(item.x, xOf(index + 1)) && item.alpha > 0 && item.y > Y_BOTTOM);
        if (!entry) return;
        assert.ok(entry.y <= Y_BOTTOM + 18 + 1e-9 && entry.y >= Y_BOTTOM + 18 - DROP - 1e-9, `${run.label}: epoch ${index + 1} drops from just above its place`);
        epochs[index].push([t, entry.y]);
      });
      assert.ok(!drawn.texts.some((item) => item.text === String(values.length + 1) && item.y > Y_BOTTOM), `${run.label}: no epoch past its last`);
      const name = drawn.texts.find((item) => item.text === 'epoch');
      assert.deepEqual([name.x, name.y, name.align], [xOf(values.length) + 22, Y_BOTTOM + 36, 'right'], `${run.label}: the axis's name ends where the axis does`);
    }
    for (const [seen, full] of [[lengths.x, xOf(values.length) + 22 - corner], [lengths.y, Y_BOTTOM - (Y_TOP - 8)]]) {
      seen.forEach((value, step) => step === 0 || assert.ok(value >= seen[step - 1] - 1e-9, `${run.label}: an axis only grows`));
      assert.ok(new Set(seen.map((value) => value.toFixed(1))).size >= 5 && near(seen[seen.length - 1], full), `${run.label}: it is seen growing to its length`);
    }
    epochs.forEach((seen, index) => {
      seen.forEach(([, y], step) => step === 0 || assert.ok(y >= seen[step - 1][1] - 1e-9, 'only down'));
      assert.ok(new Set(seen.map(([, y]) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1][1], Y_BOTTOM + 18), `${run.label}: epoch ${index + 1} is seen dropping, and rests`);
      if (index > 0) assert.ok(seen[0][0] > epochs[index - 1][0][0], `${run.label}: one epoch after another`);
    });
  }
});

// When the last point of a run is drawn, and when the amber ring around it appears.
const markTimes = (run) => {
  const moments = momentsOf(run.timeline, 'shipped', 0.02);
  const drawnAll = moments.find((t) => dotsOf(drawnFor(run, t)).length === run.data.losses.length);
  const marked = moments.find((t) => drawnFor(run, t).paths.some((path) => path.kind === 'stroke' && path.color === COLOR.amber && middle(path.box)[1] < Y_BOTTOM));
  return [drawnAll, marked];
};

test('each further input: a pen draws its curve, each loss drops onto its point, and the amber ring closes in on its last epoch', () => {
  const [ownDrawn, ownMarked] = markTimes(lessonRun);
  for (const run of alternates) {
    const [allDrawn, marked] = markTimes(run);
    assert.ok(near(marked - allDrawn, ownMarked - ownDrawn, 1e-6), `${run.label}: the amber ring appears as long after the last point as the lesson's does`);
    const values = run.data.losses;
    const last = values.length;
    const ends = new Set();
    const settled = values.map(() => []);
    const radii = [];
    for (const t of momentsOf(run.timeline, 'shipped', 0.02)) {
      const drawn = drawnFor(run, t);
      const dots = dotsOf(drawn).map((dot) => dot.epoch);
      const shown = dots.length;
      assert.deepEqual(dots, values.slice(0, shown).map((unused, index) => index + 1), `${run.label}: the points come in order`);
      let pens = 0;
      for (const path of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.dim)) {
        const [x0, y0, x1, y1] = path.box;
        const from = Math.round((x0 - xOf(1)) / X_STEP) + 1;
        assert.ok(near(x0, xOf(from)), 'every line starts at a point');
        const [ax, ay] = pointIn(run, from);
        const [bx, by] = pointIn(run, from + 1);
        const y = ay + ((by - ay) * (x1 - ax)) / (bx - ax);
        assert.ok(near(y0, Math.min(ay, y), 1e-6) && near(y1, Math.max(ay, y), 1e-6), `${run.label}: a line keeps to the straight way to the next point`);
        if (near(x1, bx)) { assert.ok(from + 1 <= shown, 'a finished line ends on a drawn point'); continue; }
        pens += 1;
        assert.ok(x1 < bx && from === shown, `${run.label}: the pen goes on from the latest point, and the next one is not drawn until it arrives`);
        ends.add(x1.toFixed(1));
      }
      assert.ok(pens <= 1, 'one pen');
      values.forEach((loss, index) => {
        const entry = drawn.texts.find((item) => item.text === f2(loss) && near(item.x, xOf(index + 1)));
        if (index >= shown) { assert.ok(!entry, `${run.label}: a loss waits for its point`); return; }
        assert.ok(entry.y <= yOf(loss) - 12 + 1e-9 && entry.y >= yOf(loss) - 12 - DROP - 1e-9, `${run.label}: a loss drops onto its point`);
        settled[index].push(entry.y);
      });
      const amber = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.amber && middle(path.box)[1] < Y_BOTTOM);
      if (amber.length) {
        assert.equal(shown, last, `${run.label}: the amber ring waits for the last epoch`);
        assert.ok(near(middle(amber[0].box)[0], xOf(last)) && near(middle(amber[0].box)[1], yOf(values[last - 1])), `${run.label}: on the last epoch`);
        radii.push(radius(amber[0].box));
      }
    }
    assert.ok(ends.size >= 20, `${run.label}: the pen is seen drawing (${ends.size} places)`);
    settled.forEach((seen, index) => {
      seen.forEach((y, step) => step === 0 || assert.ok(y >= seen[step - 1] - 1e-9, 'only down'));
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 3 && near(seen[seen.length - 1], yOf(values[index]) - 12), `${run.label}: the loss of epoch ${index + 1} is seen dropping, and rests`);
    });
    radii.forEach((value, step) => step === 0 || assert.ok(value <= radii[step - 1] + 1e-9, `${run.label}: the amber ring only closes in`));
    assert.ok(new Set(radii.map((value) => value.toFixed(1))).size >= 5 && near(radii[radii.length - 1], 9));
    const shipped = beatIn(run, 'shipped');
    assert.equal(sceneFor(run, shipped.start + shipped.duration - 0.01).shippedMark, 1, `${run.label}: what shipped is marked by the end of its step`);
  }
});

test('each further input: the walk takes one epoch at a time, and its best epoch and count follow the trace', () => {
  for (const run of alternates) {
    const stop = stopOf(run);
    let previous = 0;
    for (let t = beatIn(run, 'first').start; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.ok(at.walked >= previous && at.walked - previous <= 1, `${run.label} at ${t}`);
      previous = at.walked;
      if (at.walked === 0) { assert.deepEqual([at.best, at.waited], [0, 0]); continue; }
      const step = run.trace.epochs[at.walked - 1];
      assert.deepEqual([at.best, at.bestLoss, at.waited], [step.best, run.data.losses[step.best - 1], step.waited], `${run.label}: after epoch ${at.walked}`);
      assert.deepEqual(at.points.map((point) => point.run), at.points.map((point, index) => index < at.walked), `${run.label}: only the epochs walked so far are bright`);
      assert.deepEqual(at.points.filter((point) => point.best).map((point) => point.epoch), [step.best], `${run.label}: one ring, on the best epoch`);
      assert.ok(at.waited <= at.patience);
      if (at.stopped > 0) assert.equal(at.walked, stop, `${run.label}: the stop is drawn only after the last epoch of the walk`);
    }
    assert.equal(previous, stop);
    assert.equal(sceneFor(run, endOf(run, 'first')).walked, missesOf(run)[0], `${run.label}: the first part ends at the first epoch without a new best`);
    assert.equal(sceneFor(run, endOf(run, 'recover')).walked, run.trace.chosen.keep, `${run.label}: the second part ends at the last new best`);
    const waiting = sceneFor(run, beatIn(run, 'wait').start + 1);
    assert.deepEqual([waiting.walked, waiting.waited, waiting.stopped], [run.trace.chosen.keep + 1, 1, 0], `${run.label}: the wait begins`);
    const stopped = sceneFor(run, endOf(run, 'wait'));
    assert.deepEqual([stopped.walked, stopped.waited, stopped.stopped, stopped.stopEpoch], [stop, run.data.patience, 1, stop], `${run.label}: and ends in the stop`);
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      if (at.table > 0) assert.equal(at.stopped, 1, `${run.label}: the table follows the stop at ${t}`);
      if (at.practice > 0) assert.equal(at.table, 1, `${run.label} at ${t}`);
    }
  }
});

test('each further input: a cursor goes from epoch to epoch, arriving as the walk takes each one, and after the last goes on to where training stops', () => {
  for (const run of alternates) {
    const stop = stopOf(run);
    let last = -Infinity;
    const places = new Set();
    let gone = false;
    let previous = null;
    for (const kind of ['first', 'recover', 'wait']) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const drawn = drawnFor(run, t);
        const cursors = walker(drawn);
        const walked = walkedOf(drawn);
        if (cursors.length && previous !== null) assert.ok(Math.abs(cursors[0].x - previous) <= 8, `${run.label}: the cursor moves, never jumps, at ${t.toFixed(2)}`);
        previous = cursors.length ? cursors[0].x : null;
        const stopping = drawn.paths.some((path) => path.kind === 'stroke' && path.color === COLOR.ink && near(path.box[0], xOf(stop) + X_STEP / 2) && near(path.box[2], path.box[0]));
        if (!cursors.length) { assert.ok(stopping, `${run.label}: the cursor is gone only once the stop is marked`); gone = true; continue; }
        assert.ok(!gone);
        assert.equal(cursors.length, 1);
        const x = cursors[0].x + 1;
        assert.ok(x >= last - 1e-9, `${run.label}: the cursor only goes right`);
        last = x;
        places.add(x.toFixed(1));
        if (walked < stop) {
          assert.ok(x >= (walked === 0 ? xOf(1) - 22 : xOf(walked)) - 1e-9 && x <= xOf(walked + 1) + 1e-9, `${run.label}: between the latest epoch taken and the next, at ${t.toFixed(2)}`);
          assert.ok(near(cursors[0].alpha, WALKER_ALPHA));
        } else {
          assert.ok(x >= xOf(stop) - 1e-9 && x <= xOf(stop) + X_STEP / 2 + 1e-9, `${run.label}: after the last epoch it goes on to the stop`);
          if (stopping) assert.ok(cursors[0].alpha < WALKER_ALPHA, 'and fades as the stop is marked');
        }
      }
    }
    assert.ok(gone && places.size >= 30, `${run.label}: the cursor is seen walking (${places.size} places)`);
  }
});

test('each further input: the green ring closes in on the first epoch, then goes from the old best to each new best; the loss it rests on is green', () => {
  for (const run of alternates) {
    const values = run.data.losses;
    const moves = bestsOf(run).slice(1).map((epoch, index) => [bestsOf(run)[index], epoch]);
    const between = moves.map(() => new Set());
    const radii = [];
    let lastX = -Infinity;
    for (const kind of ['first', 'recover', 'wait', 'compare']) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const drawn = drawnFor(run, t);
        const rings = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.green && middle(path.box)[1] < Y_BOTTOM);
        const green = values.map((loss, index) => drawn.texts.some((item) => item.text === f2(loss) && near(item.x, xOf(index + 1)) && item.color === COLOR.green));
        if (!rings.length) { assert.equal(walkedOf(drawn), 0, `${run.label}: no ring before the walk takes an epoch`); continue; }
        assert.equal(rings.length, 1);
        const center = middle(rings[0].box);
        assert.ok(center[0] >= lastX - 1e-9, `${run.label}: the ring only goes right`);
        lastX = center[0];
        const resting = values.findIndex((loss, index) => near(center[0], xOf(index + 1)) && near(center[1], yOf(loss))) + 1;
        if (resting) {
          if (near(radius(rings[0].box), 9)) assert.deepEqual(green, values.map((loss, index) => index + 1 === resting), `${run.label}: the loss of the epoch it rests on is green, and only that one`);
          else { assert.equal(resting, 1, `${run.label}: it closes in only on the first epoch`); radii.push(radius(rings[0].box)); }
          continue;
        }
        assert.ok(near(radius(rings[0].box), 9));
        const move = moves.findIndex(([from, to]) => onSegment(center, pointIn(run, from), pointIn(run, to), true));
        assert.ok(move >= 0, `${run.label}: between an old best and the new best, at ${t.toFixed(2)}`);
        assert.ok(!green.some(Boolean), `${run.label}: no loss is green while it moves`);
        between[move].add(center[0].toFixed(1));
      }
    }
    between.forEach((seen, move) => assert.ok(seen.size >= 5, `${run.label}: the ring is seen going from epoch ${moves[move][0]} to ${moves[move][1]}`));
    radii.forEach((value, step) => step === 0 || assert.ok(value <= radii[step - 1] + 1e-9));
    assert.ok(radii.length >= 5, `${run.label}: the ring is seen closing in`);
    const end = drawnFor(run, run.timeline.duration);
    assert.deepEqual(values.map((loss, index) => end.texts.some((item) => item.text === f2(loss) && near(item.x, xOf(index + 1)) && item.color === COLOR.green)),
      values.map((loss, index) => index + 1 === run.trace.chosen.keep), `${run.label}: at rest the kept epoch's loss is green`);
  }
});

test('each further input: an epoch without a new best sends a token to the dot it fills; a new best empties the dots, which drop out', () => {
  for (const run of alternates) {
    const patience = run.data.patience;
    const sent = new Map();
    let dropped = 0;
    for (const kind of ['first', 'recover', 'wait', 'compare']) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const drawn = drawnFor(run, t);
        const dots = drawn.paths.filter((path) => path.kind === 'fill' && path.color === COLOR.ink && near(radius(path.box), 6) && middle(path.box)[0] >= PANEL_X);
        const empty = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.dim && near(radius(path.box), 6) && middle(path.box)[0] >= PANEL_X);
        const filled = dots.filter((path) => near(middle(path.box)[1], PIP_Y) && path.alpha === 1).map((path) => Math.round((middle(path.box)[0] - pipX(0)) / 20));
        assert.deepEqual(filled, filled.map((unused, index) => index), `${run.label}: the dots fill from the left`);
        assert.equal(filled.length + empty.length, patience, `${run.label}: one dot for each epoch of the patience`);
        const count = drawn.texts.find((item) => new RegExp(`^\\d of ${patience}$`).test(item.text));
        assert.equal(count.text, `${filled.length} of ${patience}`, `${run.label}: the count says how many dots are filled`);
        assert.ok(near(count.x, PANEL_X + patience * 20 + 10), `${run.label}: the count stands after the dots`);
        const falling = dots.filter((path) => middle(path.box)[1] > PIP_Y + 1e-9);
        if (falling.length) {
          assert.ok(falling.every((path) => path.alpha < 1 && middle(path.box)[1] <= PIP_Y + 12 + 1e-9), `${run.label}: an emptied dot drops out, fading`);
          assert.equal(filled.length, 0, `${run.label}: a new best empties every dot`);
          dropped += 1;
        }
        const tokens = drawn.rects.filter((rect) => rect.color === COLOR.ink && rect.w === TOKEN && rect.h === TOKEN);
        assert.ok(tokens.length <= 1);
        for (const token of tokens) {
          const at = [token.x + TOKEN / 2, token.y + TOKEN / 2];
          const owner = run.trace.epochs.find((step) => !step.newBest && onSegment(at, pointIn(run, step.epoch), [pipX(step.waited - 1), PIP_Y]));
          assert.ok(owner, `${run.label}: a token goes from an epoch without a new best to the dot it fills, at ${t.toFixed(2)}`);
          assert.equal(filled.length, owner.waited - 1, `${run.label}: its dot fills only when it arrives`);
          if (!sent.has(owner.epoch)) sent.set(owner.epoch, new Set());
          sent.get(owner.epoch).add(at[0].toFixed(1));
        }
      }
    }
    assert.deepEqual([...sent.keys()], missesOf(run), `${run.label}: each epoch without a new best sends a token`);
    // The last token of the wait fills the last dot: the count reaches the patience before training stops.
    const stopping = drawnFor(run, endOf(run, 'wait'));
    const full = stopping.paths.filter((path) => path.kind === 'fill' && path.color === COLOR.ink && near(radius(path.box), 6) && near(middle(path.box)[1], PIP_Y) && middle(path.box)[0] >= PANEL_X);
    assert.deepEqual([full.length, stopping.texts.find((item) => item.text.endsWith(` of ${patience}`)).text], [patience, `${patience} of ${patience}`], `${run.label}: every dot filled`);
    for (const [epoch, seen] of sent) assert.ok(seen.size >= 5, `${run.label}: the token of epoch ${epoch} is seen on its way`);
    assert.ok(dropped >= 5, `${run.label}: the dot filled at the first epoch without a new best is seen dropping out at the next new best`);
  }
});

test('each further input: the stop, the rows of its table, and its practice lines drop into their places, one after another', () => {
  for (const run of alternates) {
    const rested = (kind, find, rest) => {
      const heights = [];
      let first = Infinity;
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const entry = drawnFor(run, t).texts.find((item) => find(item) && item.alpha > 0);
        if (!entry) continue;
        assert.ok(entry.y <= rest + 1e-9 && entry.y >= rest - DROP - 1e-9, `${run.label} ${kind}: from just above its place`);
        if (heights.length) assert.ok(entry.y >= heights[heights.length - 1] - 1e-9, `${run.label} ${kind}: only down`);
        first = Math.min(first, t);
        heights.push(entry.y);
      }
      assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rest), `${run.label} ${kind}: seen dropping, and rests at ${rest}`);
      return first;
    };
    const stop = stopOf(run);
    rested('wait', (item) => item.text === 'stopped here' && near(item.x, xOf(stop) + X_STEP / 2 + 8), Y_TOP + 2);
    rested('wait', (item) => item.text === 'never run' && near(item.x, xOf(stop) + X_STEP / 2 + 8), Y_TOP + 18);
    rested('wait', (item) => item.text === `training stops after epoch ${stop}`, 210);
    const starts = [rested('compare', (item) => item.text === 'patience' && near(item.x, PANEL_X), 246)];
    [...run.data.table.map(String), 'none (shipped)'].forEach((name, index) => starts.push(rested('compare', (item) => item.text === name && near(item.x, PANEL_X), 268 + index * 20)));
    starts.forEach((moment, index) => index === 0 || assert.ok(moment > starts[index - 1], `${run.label}: one row after another`));
    const { practice, patience } = run.trace;
    const one = rested('practice', (item) => item.text === `practice: on a plateau of tiny gains, patience ${patience} alone runs all ${practice.plain.epochs_run} epochs` && near(item.x, LEFT), 372);
    const two = rested('practice', (item) => item.text === `asking a new best to improve by at least ${practice.minDelta} stops it after ${practice.withDelta.epochs_run} and keeps epoch ${practice.withDelta.keep}` && near(item.x, LEFT), 392);
    assert.ok(two > one);
  }
});

test('each further input: the final scene holds the stopped walk, the kept epoch, the table, and the practice', () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    const { chosen, shipped, practice, table } = run.trace;
    assert.equal(end.finished, true);
    assert.deepEqual([end.patience, end.walked, end.best, end.bestLoss, end.waited, end.stopped, end.stopEpoch], [run.data.patience, chosen.epochs_run, chosen.keep, chosen.loss, run.data.patience, 1, chosen.epochs_run]);
    assert.deepEqual([end.shippedMark, end.table, end.practice], [1, 1, 1]);
    assert.deepEqual(end.points.map((point) => point.run), run.data.losses.map((loss, index) => index < chosen.epochs_run));
    assert.ok(end.points.every((point) => !point.current), `${run.label}: no epoch is being handled any more`);
    assert.deepEqual(end.tableRows.map((row) => [row.patience, row.epochs_run, row.keep, row.loss]), table.map((row) => [row.patience, row.epochs_run, row.keep, row.loss]));
    assert.deepEqual([end.shipped, end.chosen], [shipped, chosen]);
    assert.deepEqual(end.practiceTrace, practice);
    // The table's rows as drawn: the run's own row green, what shipped amber, each with its numbers.
    const drawn = drawnFor(run, run.timeline.duration);
    [...table, { patience: 'none (shipped)', ...shipped }].forEach((row, index) => {
      const y = 268 + index * 20;
      const cells = drawn.texts.filter((item) => near(item.y, y) && item.x >= PANEL_X).map((item) => [item.text, item.color]);
      const color = index === table.length ? COLOR.amber : row.patience === run.data.patience ? COLOR.green : COLOR.ink;
      assert.deepEqual(cells, [[String(row.patience), color], [String(row.epochs_run), color], [`epoch ${row.keep}`, color], [f2(row.loss), color]], `${run.label}: row ${index + 1}`);
    });
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, run.timeline.duration).tableRows.map((row) => [row.patience, row.epochs_run, row.keep])),
    [[[1, 2, 1], [3, 8, 5], [4, 9, 5]], [[1, 4, 3], [2, 8, 6], [4, 9, 6]]]);
});

test('each further input: every sampled moment is consistent: its own epochs, values in range', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.points.length, run.data.losses.length);
      for (const value of [at.stopped, at.shippedMark, at.table, at.practice]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.walked >= 0 && at.walked <= stopOf(run));
      assert.ok(at.points.filter((point) => point.current).length <= 1);
      assert.ok(at.points.filter((point) => point.best).length <= 1);
      assert.deepEqual(at.points.map((point) => [point.epoch, point.loss]), run.data.losses.map((loss, index) => [index + 1, loss]));
    }
  }
});

// ------------------------------------------------------------------ further inputs: layout
// Every text's box, from 0.78 em above its baseline to 0.22 em below, at 0.62 em a character, which leaves room for
// Apple's monospace. A text faint enough to read through (alpha under 0.6) is left out, as in the site's audit.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("the layout detectors, proven on made-up texts, find nothing in the lesson's own frames at the end of any step", () => {
  assert.equal(EM, 0.62, 'labels are measured at 0.62 em a character');
  const made = (texts) => ({ texts: texts.map(([text, x, y, align = 'left', alpha = 1]) => ({ text, x, y, align, alpha, font: '10.5px ui-monospace' })) });
  assert.deepEqual(touching(made([['0.71', 100, 100, 'center'], ['epoch', 110, 104, 'right']])), ['0.71 / epoch']);
  assert.deepEqual(touching(made([['0.71', 100, 100, 'center'], ['epoch', 110, 104, 'right', 0.5]])), [], 'a faint text is left out');
  assert.deepEqual(touching(made([['abc', 0, 100], ['def', 3 * EM * 10.5 + 0.01, 100]])), [], 'side by side');
  assert.deepEqual(offCanvas(made([['far right', W - 10, 100], ['top', 10, 5]])), ['far right', 'top']);
  for (const t of restingMoments(lessonRun)) {
    const drawn = drawnFor(lessonRun, t);
    assert.deepEqual(touching(drawn), [], `at ${t.toFixed(2)}`);
    assert.deepEqual(offCanvas(drawn), [], `at ${t.toFixed(2)}`);
  }
});

test('each further input: at the end of every step no text touches another, and every text stays on the canvas', () => {
  for (const run of alternates) {
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
});

// What the frame recorder leaves out: each strokeText, with the style, width, join, font, alignment and alpha it is
// drawn with, and each fillText with the number of strokeTexts before it.
const rimsAt = (run, seconds) => {
  const state = { globalAlpha: 1 };
  const saved = [];
  const rims = [];
  const texts = [];
  const methods = {
    save: () => saved.push({ ...state }),
    restore: () => { const back = saved.pop(); for (const key of Object.keys(state)) delete state[key]; Object.assign(state, back); },
    strokeText: (text, x, y) => rims.push({ text, x, y, color: state.strokeStyle, width: state.lineWidth, join: state.lineJoin, font: state.font, align: state.textAlign, alpha: state.globalAlpha }),
    fillText: (text, x, y) => texts.push({ text, x, y, color: state.fillStyle, font: state.font, align: state.textAlign, alpha: state.globalAlpha, after: rims.length }),
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (methods[key] || (() => undefined))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  drawScene(ctx, sceneFor(run, seconds));
  return { rims, texts };
};

// Each loss the chart shows sits on a rim of the background drawn just before it, at its place, size, alignment and
// alpha, so a steep line into or out of its point stops at the edge of its digits; nothing else has a rim.
const rimsHold = (run) => {
  for (const t of [...momentsOf(run.timeline, 'shipped', 0.1), ...restingMoments(run)]) {
    const { rims, texts } = rimsAt(run, t);
    const shown = texts.filter((item) => item.font.startsWith('10.5px') && item.align === 'center' && item.y < Y_BOTTOM && /^\d\.\d\d$/.test(item.text));
    assert.deepEqual(rims.map((rim) => rim.text), shown.map((item) => item.text), `${run.label}: a rim under each loss shown and nothing else, at ${t.toFixed(2)}`);
    rims.forEach((rim, index) => {
      const text = texts.find((item) => item.after === index + 1 && item.text === rim.text);
      assert.ok(text, `${run.label}: ${rim.text} is written right after its rim`);
      assert.deepEqual([rim.x, rim.y, rim.font, rim.align, rim.alpha], [text.x, text.y, text.font, text.align, text.alpha], `${run.label}: under ${rim.text}, exactly`);
      assert.deepEqual([rim.color, rim.width, rim.join], ['#0d1119', 3, 'round'], `${run.label}: ${rim.text}`);
    });
  }
  const { rims } = rimsAt(run, run.timeline.duration);
  assert.deepEqual(rims.map((rim) => [rim.text, rim.x]), run.data.losses.map((loss, index) => [f2(loss), xOf(index + 1)]), `${run.label}: at rest every loss has its rim`);
};

test("the lesson's own losses sit on a rim of the background, so the lines from 0.92 to 0.71 and from 0.74 to 0.62 stop at the edge of their digits", () => {
  rimsHold(lessonRun);
  // Those two lines do run through the boxes of 0.71 and 0.62, which is why the rims are there.
  const through = (from, to) => {
    const [x1, y1] = pointOf(from);
    const [x2, y2] = pointOf(to);
    const box = textBoxes(drawnFor(lessonRun, timeline.duration)).find((item) => item.text === f2(losses[to - 1]));
    const at = (x) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
    const [left, right] = [Math.max(x1, box.left), Math.min(x2, box.right)];
    return left <= right && Math.min(at(left), at(right)) < box.bottom && Math.max(at(left), at(right)) > box.top;
  };
  assert.deepEqual([through(1, 2), through(3, 4)], [true, true]);
});

test('each further input: every loss sits on a rim of the background, as the lesson\'s own do', () => {
  for (const run of alternates) rimsHold(run);
});
