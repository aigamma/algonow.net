// The lesson animation must replay the real training loop: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, gradientSum, trainEpoch, trainEpochByExamples, shippedEpoch, six, AXIS, W, H } from '../scenarios/accumulate-gradients-over-micro-batches/visuals/accumulationModel.js';
import { DROP, CLOSE_IN, COLOR, CARD_Y, CARD_W, CARD_GAP, HELD, xOf, TICKS, flightPath } from '../scenarios/accumulate-gradients-over-micro-batches/visuals/accumulationModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/batches.json');
const expected = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(data.microBatches.map((batch) => gradientSum(0, batch)), [-15, -29, -18, -40, -15]);
  const first = trainEpoch(0, data.microBatches, 0.15, 4);
  assert.deepEqual(first.updates.map((u) => [u.step, u.examples]), [[4, 8], [5, 2]]);
  close(first.updates[0].gradient, -12.75);
  close(first.updates[0].weight, 1.9125);
  close(first.updates[1].weight, 2.3203125);
  close(shippedEpoch(0, data.microBatches, 0.15, 4).weight, 7.65);
  assert.equal(shippedEpoch(0, data.microBatches, 0.15, 4).updates.length, 1);
  assert.deepEqual(trainEpochByExamples(0, data.ragged, 0.15, 4).updates.map((u) => u.examples), [5, 5]);
  assert.deepEqual(trainEpochByExamples(0, data.ragged, 0.15, 6).updates.map((u) => u.examples), [6, 4]);
  assert.deepEqual(trainEpoch(0, data.microBatches, 0.15, 7).updates.map((u) => u.examples), [10], 'the last micro-batch always updates');
  assert.deepEqual(trainEpoch(1.5, [], 0.15, 4), { weight: 1.5, updates: [] });
  assert.throws(() => trainEpoch(0, data.microBatches, 0.15, 0), /accumulate must be at least 1, got 0/);
  assert.throws(() => trainEpoch(0, [[[1, 3]], []], 0.15, 2), /micro-batch 2 is empty/);
  assert.equal(six(2.3203125), 2.320312, 'a half goes to the even neighbour, as Python rounds it');
  assert.equal(six(0.0000015), 0.000002);
  assert.equal(six(-12.75), -12.75);
  assert.equal(data.microBatches.length, 5, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under a second and a half, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1.5 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'batch', 'batch', 'batch', 'batch', 'batch', 'epochs', 'shipped', 'practice']);
  const batches = timeline.beats.filter((beat) => beat.kind === 'batch');
  assert.deepEqual(batches.map((beat) => beat.update), [false, false, false, true, true]);
  assert.deepEqual(batches.map((beat) => [beat.held, beat.seen]), [[-15, 2], [-44, 4], [-62, 6], [-102, 8], [-5.4375, 2]]);
  assert.ok(batches[3].duration > batches[1].duration, 'the micro-batch that triggers the update gets more time than one that only adds');
});

test('captions state the measured sums, means, and weights', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 examples in 5 micro-batches of 2. The recipe wants batches of 8, so 4 micro-batches should count as one update',
    'Micro-batch 1 at weight 0.0000: gradient sum -15.0. Held -15.0 from 2 examples. No update yet',
    'Micro-batch 2 at weight 0.0000: gradient sum -29.0. Held -44.0 from 4 examples.',
    'Micro-batch 3 at weight 0.0000: gradient sum -18.0. Held -62.0 from 6 examples.',
    'Micro-batch 4 at weight 0.0000: gradient sum -40.0. Held -102.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -102.0 / 8 = -12.7500, weight 0.0000 - 0.15 x -12.7500 = 1.9125',
    'Micro-batch 5 at weight 1.9125: gradient sum -5.4375. Held -5.4375 from 2 examples. It is the last micro-batch, so it updates with what is waiting: mean -5.4375 / 2 = -2.7188, weight 1.9125 - 0.15 x -2.7188 = 2.3203',
    'Two more epochs: 2.7971, 2.8732, 3.0079, 3.0049. Training on batches of 8 and 2 directly gives the same 6 weights',
    'What shipped adds the 4 gradients and never divides: its first step lands on 7.6500, 4 times too far. Then -3.6338, then 13.0098, further out each time. It also never uses micro-batch 5',
    'Practice variation: micro-batches of 3, 2, 1, 2, 2 examples, updating when at least 4 are waiting. The updates use 5 and 5 examples, and the weight goes to 1.7400, then 2.5182']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what is held grows one micro-batch at a time, and the weight waits for the fourth', () => {
  const fourth = beatOf('batch', '4');
  let previousSeen = 0;
  for (let t = 0; t < fourth.start + 1.4; t += 0.05) {
    const at = scene(t);
    assert.equal(at.weight, 0, `the weight has not moved at ${t}`);
    assert.equal(at.move, null);
    assert.deepEqual(at.reached, []);
    assert.ok(at.seen >= previousSeen && at.seen - previousSeen <= 2, 'two examples at a time');
    previousSeen = at.seen;
    assert.equal(at.cards.filter((card) => card.added).length * 2, at.seen, 'the examples seen are the examples of the cards added');
    const sum = at.cards.filter((card) => card.added).reduce((total, card) => total + card.sum, 0);
    assert.equal(at.held, sum, 'the held sum is the sum written on those cards');
  }
  assert.deepEqual([scene(fourth.start + 1.4).held, scene(fourth.start + 1.4).seen], [-102, 8]);
  const moving = scene(fourth.start + 1.9);
  assert.ok(moving.weight > 0 && moving.weight < 1.9125, 'the marker is on its way');
  assert.deepEqual([moving.move.from, moving.move.to, moving.move.held, moving.move.seen, moving.move.gradient], [0, 1.9125, -102, 8, -12.75]);
  assert.deepEqual([moving.held, moving.seen], [-102, 8], 'still held while the update is being made');
  const done = scene(fourth.start + fourth.duration - 0.01);
  assert.equal(done.weight, 1.9125);
  assert.deepEqual([done.held, done.seen], [0, 0], 'reset after the update');
  assert.deepEqual(done.reached, [1.9125]);
});

test('the leftover micro-batch updates too, then the later epochs and the shipped loop appear in their own beats', () => {
  const fifth = beatOf('batch', '5');
  const start = scene(fifth.start + 0.1);
  assert.deepEqual([start.held, start.seen, start.weight], [0, 0, 1.9125]);
  assert.equal(start.cards[4].active, true);
  assert.equal(start.cards[4].weight, 1.9125, 'the fifth micro-batch is computed at the updated weight');
  const added = scene(fifth.start + 1.0);
  assert.deepEqual([added.held, added.seen], [-5.4375, 2]);
  const end = scene(fifth.start + fifth.duration - 0.01);
  assert.equal(end.weight, 2.320312);
  assert.deepEqual(end.reached, [1.9125, 2.320312]);
  assert.deepEqual(end.shipped, []);
  assert.equal(end.direct, 0);

  const epochs = beatOf('epochs');
  let shown = 2;
  for (let t = epochs.start; t < epochs.start + epochs.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.reached.length >= shown && at.reached.length - shown <= 1, 'one more weight at a time');
    shown = at.reached.length;
    assert.deepEqual(at.reached, expected.accumulated.slice(0, shown));
    assert.equal(at.weight, at.reached[at.reached.length - 1], 'the marker stands on the latest weight');
    assert.deepEqual(at.shipped, []);
    if (at.direct > 0) assert.equal(shown, 6, 'the note about the large batch waits for all six weights');
  }
  assert.equal(shown, 6);

  const shipped = beatOf('shipped');
  assert.deepEqual(scene(shipped.start + 0.2).shipped, []);
  let jumps = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.shipped.length >= jumps && at.shipped.length - jumps <= 1);
    jumps = at.shipped.length;
    assert.deepEqual(at.shipped, expected.shipped.slice(0, jumps));
    assert.equal(at.reached.length, 6, 'the accumulated loop stays as it ended');
    if (at.shippedNote > 0) assert.equal(jumps, 3);
  }
  assert.equal(jumps, 3);
  for (const value of expected.shipped) assert.ok(value > AXIS.low && value < AXIS.high, 'every swing fits on the weight line');
});

test('the final scene holds every weight, the shipped loop, and the practice line', () => {
  const practice = beatOf('practice');
  assert.equal(scene(practice.start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.reached, expected.accumulated);
  assert.deepEqual(end.shipped, expected.shipped);
  assert.deepEqual([end.direct, end.shippedNote, end.practice], [1, 1, 1]);
  assert.equal(end.weight, expected.accumulated[5]);
  assert.deepEqual([end.held, end.seen, end.move], [0, 0, null]);
  assert.ok(end.cards.every((card) => card.added && !card.active && card.alpha === 1));
  assert.deepEqual(end.practiceRun, expected.practice);
});

test('every sampled moment is consistent: five cards, values in range, a weight on the line', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.cards.length, 5);
    assert.ok(at.cards.filter((card) => card.active).length <= 1);
    for (const value of [at.direct, at.shippedNote, at.practice, ...at.cards.map((card) => card.alpha)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.weight >= 0 && at.weight < 3.1, `weight ${at.weight}`);
    assert.ok(at.seen >= 0 && at.seen <= 8);
    assert.ok(at.reached.length <= 6 && at.shipped.length <= 3);
    if (at.beat === 'intro') assert.ok(at.cards.every((card) => !card.added && !card.active));
    if (at.practice > 0 && !at.finished) assert.equal(at.shipped.length, 3);
  }
  const intro = beatOf('intro');
  const visible = [];
  for (let t = 0; t < intro.duration; t += 0.05) visible.push(scene(t).cards.filter((card) => card.alpha > 0).length);
  assert.deepEqual(visible.slice().sort((a, b) => a - b), visible, 'the cards appear left to right and stay');
  assert.equal(scene(intro.duration - 0.01).cards.every((card) => card.alpha === 1), true);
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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const cardX = (index) => HELD.x + index * (CARD_W + CARD_GAP);
const tidy = (x) => (Number.isInteger(x) ? x.toFixed(1) : x.toFixed(4));
const greenMarker = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && near(item.box[2] - item.box[0], 10));
const redMarker = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.red && near(item.box[2] - item.box[0], 8));
const centerX = (path) => (path.box[0] + path.box[2]) / 2;

test('the cards drop in from left to right, then the box, and the weight line draws itself across, its ticks dropping in as it passes and the dashed mark coming down at three', () => {
  const moments = momentsIn(beatOf('intro'));
  const firsts = data.microBatches.map((batch, index) => {
    const ys = [];
    let first = null;
    for (const t of moments) {
      const panel = drawnAt(t).rects.find((item) => item.color === COLOR.panel && item.w === CARD_W && near(item.x, cardX(index)) && item.alpha > 0);
      if (panel) { ys.push(panel.y); first ??= t; }
    }
    rising(ys, `card ${index + 1}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], CARD_Y - DROP, 0.5) && near(ys[ys.length - 1], CARD_Y), `card ${index + 1} is seen dropping into place`);
    return first;
  });
  rising(firsts, 'the order the cards drop in');
  const boxYs = [];
  const reach = [];
  const dashes = [];
  const markerYs = [];
  let dashFirst = null;
  for (const t of moments) {
    const drawn = drawnAt(t);
    const box = drawn.rects.find((item) => item.color === COLOR.panel && item.w === HELD.w && item.alpha > 0);
    if (box) boxYs.push(box.y);
    const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && near(item.box[1], AXIS.y) && near(item.box[3], AXIS.y) && near(item.box[0], AXIS.x0));
    if (line) reach.push(line.box[2]);
    const dash = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.dim && near(item.box[0], xOf(3)) && near(item.box[2], xOf(3)));
    if (dash) { dashes.push(dash.box[3] - dash.box[1]); dashFirst ??= t; assert.ok(near(dash.box[1], AXIS.y - 15), 'the dashed mark comes down from its top'); }
    const marker = greenMarker(drawn);
    if (marker) { markerYs.push((marker.box[1] + marker.box[3]) / 2); assert.ok(near(centerX(marker), xOf(0)), 'the marker starts at zero'); }
  }
  rising(boxYs, 'the box');
  assert.ok(distinct(boxYs) >= 5 && near(boxYs[boxYs.length - 1], HELD.y), 'the box is seen dropping into place');
  rising(reach, 'the line');
  assert.ok(distinct(reach) >= 5 && near(reach[reach.length - 1], AXIS.x1), 'the line is seen drawing itself across');
  rising(dashes, 'the dashed mark');
  assert.ok(distinct(dashes) >= 5 && near(dashes[dashes.length - 1], 20), 'the dashed mark is seen coming down');
  rising(markerYs, 'the marker');
  assert.ok(distinct(markerYs) >= 3 && near(markerYs[markerYs.length - 1], AXIS.y - 22), 'the marker drops onto the line');
  const tickFirsts = TICKS.map((tick) => {
    const ys = [];
    let first = null;
    for (const t of moments) {
      const label = drawnAt(t).texts.find((item) => item.text === String(tick) && near(item.x, xOf(tick)) && item.alpha > 0);
      if (label) { ys.push(label.y); first ??= t; }
    }
    rising(ys, `the ${tick} tick`);
    assert.ok(distinct(ys) >= 3 && near(ys[ys.length - 1], AXIS.y + 18), `the ${tick} tick drops in`);
    return first;
  });
  rising(tickFirsts, 'the ticks drop in from left to right');
  assert.ok(dashFirst > tickFirsts[TICKS.indexOf(3)], 'the dashed mark comes after the line has reached three');
});

test('for each micro-batch an outline closes in on its card, its gradient sum drops onto it, and a copy flies straight down into the box, landing as the held sum and the count change', () => {
  timeline.beats.filter((beat) => beat.kind === 'batch').forEach((beat, index) => {
    const card = trace.contributions[index];
    const { from, to } = flightPath(index);
    const widths = [];
    const sumYs = [];
    const shares = [];
    const lineYs = [];
    let outlined = null;
    let written = null;
    let landed = null;
    let before = null;
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const now = scene(t);
      const outline = drawn.strokes.find((item) => item.color === COLOR.amber && item.alpha > 0);
      if (outline) {
        assert.ok(near(outline.x + outline.w / 2, cardX(index) + CARD_W / 2), 'the outline is on the card in hand');
        widths.push(outline.w);
        outlined ??= t;
      }
      const sum = drawn.texts.find((item) => item.text === `gradient sum ${tidy(card.sum)}` && near(item.x, cardX(index) + 10) && item.alpha > 0);
      if (sum) { sumYs.push(sum.y); written ??= t; }
      const copy = drawn.texts.find((item) => item.text === tidy(card.sum));
      if (copy) {
        const share = (copy.y - from.y) / (to.y - from.y);
        assert.ok(near(copy.x, from.x + (to.x - from.x) * share, 1e-6), `the copy keeps to its straight way (${(t - beat.start).toFixed(2)})`);
        assert.equal(now.cards[index].added, false, 'the box has not changed while the copy is on its way');
        assert.ok(written !== null && t > written, 'the copy leaves after the sum is written on the card');
        shares.push(share);
      }
      if (now.cards[index].added && landed === null) {
        landed = t;
        assert.ok(shares.length && shares[shares.length - 1] > 0.85, 'the copy has arrived when the held sum changes');
        assert.deepEqual([now.held, now.seen], [beat.held, beat.seen]);
        assert.deepEqual([before.held, before.seen], index === 0 || index === 4 ? [0, 0] : [timeline.beats.filter((b) => b.kind === 'batch')[index - 1].held, timeline.beats.filter((b) => b.kind === 'batch')[index - 1].seen], 'the box held the earlier micro-batches until the copy landed');
      }
      if (landed !== null && t < landed + 0.4) {
        const line = drawn.texts.find((item) => item.text === `held  ${tidy(beat.held)}`);
        const count = drawn.texts.find((item) => item.text === `seen  ${beat.seen} examples`);
        assert.ok(line && count && near(line.y, count.y), 'the held sum and the count drop together');
        lineYs.push(line.y);
      }
      before = now;
    }
    const name = `micro-batch ${index + 1}`;
    rising(widths.map((w) => -w), `the outline of ${name}`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], CARD_W + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CARD_W), `the outline is seen closing in on ${name}`);
    rising(sumYs, `the sum of ${name}`);
    assert.ok(distinct(sumYs) >= 5 && near(sumYs[sumYs.length - 1], CARD_Y + 56) && written > outlined, `the sum of ${name} drops onto its card after the outline`);
    rising(shares, `the copy of ${name}`);
    assert.ok(distinct(shares) >= 5 && shares[0] < 0.2, `the copy of ${name} is seen flying into the box`);
    rising(lineYs, `the held line after ${name}`);
    assert.ok(distinct(lineYs) >= 5 && near(lineYs[0], HELD.y + 42 - DROP, 0.5) && near(lineYs[lineYs.length - 1], HELD.y + 42), `the new held sum drops into place after ${name}`);
  });
});

test('on an update the mean and the step drop into the box, the marker slides along the line, and the box empties as it arrives', () => {
  for (const label of ['4', '5']) {
    const beat = beatOf('batch', label);
    const update = trace.updates.find((candidate) => String(candidate.step) === label);
    const from = scene(beat.start + 0.01).weight;
    const xs = [];
    const meanYs = [];
    const stepYs = [];
    const emptyYs = [];
    let arrived = null;
    let meanFirst = null;
    let stepFirst = null;
    let before = null;
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const now = scene(t);
      const x = centerX(greenMarker(drawn));
      xs.push(x);
      const mean = drawn.texts.find((item) => item.text.startsWith('mean ') && item.alpha > 0);
      const step = drawn.texts.find((item) => item.text.startsWith('weight ') && item.color === COLOR.green && item.alpha > 0);
      if (mean) { meanYs.push(mean.y); meanFirst ??= t; }
      if (step) { stepYs.push(step.y); stepFirst ??= t; }
      if (arrived === null && near(x, xOf(update.weight), 1e-6)) {
        arrived = t;
        assert.deepEqual([now.held, now.seen], [0, 0], 'the box empties as the marker arrives');
        assert.deepEqual([before.held, before.seen], [beat.held, beat.seen], 'and not before');
      }
      if (arrived !== null && t < arrived + 0.4) emptyYs.push(drawn.texts.find((item) => item.text === 'held  0.0').y);
      before = now;
    }
    rising(xs, `the marker on update ${label}`);
    assert.ok(distinct(xs) >= 5 && near(xs[0], xOf(from)) && near(xs[xs.length - 1], xOf(update.weight)), `the marker is seen sliding from ${from} to ${update.weight}`);
    rising(meanYs, 'the mean');
    rising(stepYs, 'the step');
    assert.ok(distinct(meanYs) >= 5 && near(meanYs[meanYs.length - 1], HELD.y + 64) && distinct(stepYs) >= 5 && near(stepYs[stepYs.length - 1], HELD.y + 84) && meanFirst < stepFirst, 'the mean drops in, then the step');
    rising(emptyYs, 'the emptied box');
    assert.ok(distinct(emptyYs) >= 5 && near(emptyYs[emptyYs.length - 1], HELD.y + 42), 'the emptied box drops into place');
  }
});

test('in the later epochs the marker glides from weight to weight, and each weight joins the row as the marker reaches it', () => {
  const later = expected.accumulated.slice(trace.updates.length);
  const legs = later.map(() => []);
  let shown = 0;
  for (const t of momentsIn(beatOf('epochs'))) {
    const now = scene(t);
    const x = centerX(greenMarker(drawnAt(t)));
    const count = now.reached.length - trace.updates.length;
    if (count > shown) {
      shown = count;
      assert.ok(near(x, xOf(later[count - 1]), 0.01), `the marker is at ${later[count - 1]} as it joins the row`);
    }
    if (now.glide) {
      assert.deepEqual([now.glide.from, now.glide.to], [now.weight, later[count]], 'it glides from the latest weight to the next');
      legs[count].push(x);
    }
  }
  assert.equal(shown, later.length);
  legs.forEach((xs, leg) => {
    const direction = Math.sign(later[leg] - (leg ? later[leg - 1] : expected.accumulated[trace.updates.length - 1]));
    rising(xs.map((x) => direction * x), `glide ${leg + 1}`);
    assert.ok(xs.length >= 10, `glide ${leg + 1} is drawn`);
  });
  assert.ok(distinct(legs[0]) >= 5, 'the first glide is seen moving');
});

test('what shipped sends a red marker jumping below the line: right, far to the left, then further right, each landing written down', () => {
  const legs = expected.shipped.map(() => []);
  let landed = 0;
  for (const t of momentsIn(beatOf('shipped'))) {
    const now = scene(t);
    const drawn = drawnAt(t);
    const dot = redMarker(drawn);
    if (now.shipped.length > landed) {
      landed = now.shipped.length;
      const value = expected.shipped[landed - 1];
      const label = drawn.texts.find((item) => item.text === `${landed}: ${value.toFixed(2)}`);
      assert.ok(label && near(label.x, xOf(value)), `jump ${landed} is written down as it lands`);
      if (landed === expected.shipped.length) assert.equal(dot, undefined, 'the marker is gone once the last jump has landed');
      else if (dot) assert.ok(near(centerX(dot), xOf(value), 0.05), `the marker is at ${value} as it is written down`);
    }
    if (now.hop) { assert.ok(dot, 'the marker is drawn while it jumps'); legs[now.shipped.length].push(centerX(dot)); } else assert.equal(dot, undefined, 'no red marker between jumps');
  }
  assert.equal(landed, expected.shipped.length);
  const directions = legs.map((xs) => Math.sign(xs[xs.length - 1] - xs[0]));
  assert.deepEqual(directions, [1, -1, 1], 'right, then left, then right');
  legs.forEach((xs, leg) => {
    rising(xs.map((x) => directions[leg] * x), `jump ${leg + 1}`);
    assert.ok(distinct(xs) >= 5, `jump ${leg + 1} is seen`);
  });
});

test('the large-batch row, the note on what shipped, and the practice line drop into place', () => {
  for (const [kind, finder] of [['epochs', (item) => item.text === 'batches 8, 2'], ['shipped', (item) => item.text.startsWith('what shipped: the sum of')], ['practice', (item) => item.text.startsWith('practice: micro-batches of')]]) {
    const ys = [];
    for (const t of momentsIn(beatOf(kind))) { const item = drawnAt(t).texts.find((each) => each.alpha > 0 && finder(each)); if (item) ys.push(item.y); }
    rising(ys, kind);
    assert.ok(distinct(ys) >= 5, `the line of the ${kind} step drops into place`);
  }
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure trains on two further inputs, each traced by the Python solution in
// alternate-traces.json: five micro-batches with three to an update, so the last update takes the two left over and
// what shipped never uses them; then four micro-batches with four to an update, so nothing is left over and what
// shipped is wrong by its step alone. Each must replay its stored trace; its captions must state its own sums, means
// and weights; its cards, box, marker and rows must move as the lesson's do, at its own places; and every text must
// stay on the canvas and apart from the others.
import { refuse, SMALLEST } from '../scenarios/accumulate-gradients-over-micro-batches/visuals/accumulationModel.js';

const alternateTraces = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: { contributions: [], updates: [], accumulated: [], shipped: [], practice: { updates: [] } }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/accumulate-gradients-over-micro-batches/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const batchBeatsOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'batch');
const f4 = (x) => x.toFixed(4);
const listOf = (items) => (items.length === 1 ? String(items[0]) : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The captions the narration's rules give an input, written from the input and the trace the Python solution derives
// for it, without the model: the sizes of the large batches and the micro-batches left over come from the input alone.
const captionsFrom = (input, stored) => {
  const A = input.accumulate;
  const n = input.microBatches.length;
  const per = input.microBatches[0].length;
  const out = [`${n * per} examples in ${n} micro-batches of ${per}. The recipe wants batches of ${per * A}, so ${A} micro-batches should count as one update. One weight stands in for the model, and it starts at 0.`];
  let held = 0;
  let seen = 0;
  let before = 0;
  stored.contributions.forEach((entry, index) => {
    held += entry.sum;
    seen += entry.examples;
    const head = `Micro-batch ${entry.step} at weight ${f4(entry.weight)}: gradient sum ${tidy(entry.sum)}.`;
    const update = stored.updates.find((one) => one.step === entry.step);
    if (!update) {
      out.push(`${head} Held ${tidy(held)} from ${seen} examples${index === 0 ? '. No update yet: the weight stays where it is' : ''}.`);
      return;
    }
    const why = entry.step % A === 0 ? `Step ${entry.step} is a multiple of ${A}, so update` : 'It is the last micro-batch, so it updates with what is waiting';
    out.push(`${head} Held ${tidy(held)} from ${seen} examples. ${why}: mean ${tidy(held)} / ${seen} = ${f4(update.gradient)}, weight ${f4(before)} - ${input.learningRate} x ${f4(update.gradient)} = ${f4(update.weight)}.`);
    before = update.weight;
    held = 0;
    seen = 0;
  });
  const sizes = [];
  for (let start = 0; start < n; start += A) sizes.push(Math.min(A, n - start) * per);
  out.push(`Two more epochs: ${stored.accumulated.slice(stored.updates.length).map(f4).join(', ')}. Training on ${sizes.length === 1 ? `one batch of ${sizes[0]}` : `batches of ${listOf(sizes)}`} directly gives the same ${stored.accumulated.length} weights.`);
  const left = n % A;
  const unused = Array.from({ length: left }, (_, k) => n - left + 1 + k);
  out.push(`What shipped adds the ${A} gradients and never divides: its first step lands on ${f4(stored.shipped[0])}, ${A} times too far. Then ${stored.shipped.slice(1).map(f4).join(', then ')}, further out each time. ${left ? `It also never uses micro-batch${left > 1 ? 'es' : ''} ${listOf(unused)}.` : 'Nothing is left over here, so it uses every micro-batch, and the step alone is wrong.'}`);
  out.push(`Practice variation: micro-batches of ${input.ragged.map((batch) => batch.length).join(', ')} examples, updating when at least ${input.minExamples} are waiting. The updates use ${listOf(stored.practice.updates.map((u) => u.examples))} examples, and the weight goes to ${stored.practice.updates.map((u) => f4(u.weight)).join(', then ')}.`);
  return out;
};
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "10 examples in 5 micro-batches of 2. The recipe wants batches of 8, so 4 micro-batches should count as one update. One weight stands in for the model, and it starts at 0.",
    "Micro-batch 1 at weight 0.0000: gradient sum -15.0. Held -15.0 from 2 examples. No update yet: the weight stays where it is.",
    "Micro-batch 2 at weight 0.0000: gradient sum -29.0. Held -44.0 from 4 examples.",
    "Micro-batch 3 at weight 0.0000: gradient sum -18.0. Held -62.0 from 6 examples.",
    "Micro-batch 4 at weight 0.0000: gradient sum -40.0. Held -102.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -102.0 / 8 = -12.7500, weight 0.0000 - 0.15 x -12.7500 = 1.9125.",
    "Micro-batch 5 at weight 1.9125: gradient sum -5.4375. Held -5.4375 from 2 examples. It is the last micro-batch, so it updates with what is waiting: mean -5.4375 / 2 = -2.7188, weight 1.9125 - 0.15 x -2.7188 = 2.3203.",
    "Two more epochs: 2.7971, 2.8732, 3.0079, 3.0049. Training on batches of 8 and 2 directly gives the same 6 weights.",
    "What shipped adds the 4 gradients and never divides: its first step lands on 7.6500, 4 times too far. Then -3.6338, then 13.0098, further out each time. It also never uses micro-batch 5.",
    "Practice variation: micro-batches of 3, 2, 1, 2, 2 examples, updating when at least 4 are waiting. The updates use 5 and 5 examples, and the weight goes to 1.7400, then 2.5182."],
  [
    "10 examples in 5 micro-batches of 2. The recipe wants batches of 6, so 3 micro-batches should count as one update. One weight stands in for the model, and it starts at 0.",
    "Micro-batch 1 at weight 0.0000: gradient sum -29.0. Held -29.0 from 2 examples. No update yet: the weight stays where it is.",
    "Micro-batch 2 at weight 0.0000: gradient sum -24.0. Held -53.0 from 4 examples.",
    "Micro-batch 3 at weight 0.0000: gradient sum -34.0. Held -87.0 from 6 examples. Step 3 is a multiple of 3, so update: mean -87.0 / 6 = -14.5000, weight 0.0000 - 0.16 x -14.5000 = 2.3200.",
    "Micro-batch 4 at weight 2.3200: gradient sum -3.4000. Held -3.4000 from 2 examples.",
    "Micro-batch 5 at weight 2.3200: gradient sum -3.8000. Held -7.2000 from 4 examples. It is the last micro-batch, so it updates with what is waiting: mean -7.2000 / 4 = -1.8000, weight 2.3200 - 0.16 x -1.8000 = 2.6080.",
    "Two more epochs: 2.9807, 2.8723, 3.0476, 2.8991. Training on batches of 6 and 4 directly gives the same 6 weights.",
    "What shipped adds the 3 gradients and never divides: its first step lands on 6.9600, 3 times too far. Then -1.6704, then 9.0313, further out each time. It also never uses micro-batches 4 and 5.",
    "Practice variation: micro-batches of 2, 2, 3, 3 examples, updating when at least 5 are waiting. The updates use 7 and 3 examples, and the weight goes to 2.2629, then 2.5353."],
  [
    "8 examples in 4 micro-batches of 2. The recipe wants batches of 8, so 4 micro-batches should count as one update. One weight stands in for the model, and it starts at 0.",
    "Micro-batch 1 at weight 0.0000: gradient sum -14.0. Held -14.0 from 2 examples. No update yet: the weight stays where it is.",
    "Micro-batch 2 at weight 0.0000: gradient sum -38.0. Held -52.0 from 4 examples.",
    "Micro-batch 3 at weight 0.0000: gradient sum -42.0. Held -94.0 from 6 examples.",
    "Micro-batch 4 at weight 0.0000: gradient sum -37.0. Held -131.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -131.0 / 8 = -16.3750, weight 0.0000 - 0.11 x -16.3750 = 1.8013.",
    "Two more epochs: 2.5127, 2.7938. Training on one batch of 8 directly gives the same 3 weights.",
    "What shipped adds the 4 gradients and never divides: its first step lands on 7.2050, 4 times too far. Then -3.0261, then 11.5021, further out each time. Nothing is left over here, so it uses every micro-batch, and the step alone is wrong.",
    "Practice variation: micro-batches of 2, 3, 3 examples, updating when at least 4 are waiting. The updates use 5 and 3 examples, and the weight goes to 1.4080, then 2.7289."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "10 examples in 5 micro-batches of 2. The recipe wants batches of 8, so 4 micro-batches should count as one update. One weight stands in for the model, and it starts at 0.",
    "Micro-batch 1 at weight 0.0000: gradient sum -15.0. Held -15.0 from 2 examples. No update yet: the weight stays where it is.",
    "Micro-batch 2 at weight 0.0000: gradient sum -29.0. Held -44.0 from 4 examples.",
    "Micro-batch 3 at weight 0.0000: gradient sum -18.0. Held -62.0 from 6 examples.",
    "Micro-batch 4 at weight 0.0000: gradient sum -40.0. Held -102.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -102.0 / 8 = -12.7500, weight 0.0000 - 0.15 x -12.7500 = 1.9125.",
    "Micro-batch 5 at weight 1.9125: gradient sum -5.4375. Held -5.4375 from 2 examples. It is the last micro-batch, so it updates with what is waiting: mean -5.4375 / 2 = -2.7188, weight 1.9125 - 0.15 x -2.7188 = 2.3203.",
    "Two more epochs: 2.7971, 2.8732, 3.0079, 3.0049. Training on batches of 8 and 2 directly gives the same 6 weights.",
    "What shipped adds the 4 gradients and never divides: its first step lands on 7.6500, 4 times too far. Then -3.6338, then 13.0098, further out each time. It also never uses micro-batch 5.",
    "Practice variation: micro-batches of 3, 2, 1, 2, 2 examples, updating when at least 4 are waiting. The updates use 5 and 5 examples, and the weight goes to 1.7400, then 2.5182."];

test('the further inputs replay what the Python solution does, and their captions state their own sums, means and weights', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data, expected), PUBLISHED, 'the rules the further captions are read by give the lesson its own');
  assert.doesNotThrow(() => refuse(trace, data), 'the lesson keeps every rule');
  alternates.forEach((run, index) => {
    assert.ok(!run.error, `${run.label}: ${run.error}`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is the one the Python solution derives`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), CAPTIONS[index + 1], `${run.label}: its captions`);
    assert.deepEqual(captionsFrom(run.data, run.stored), CAPTIONS[index + 1], `${run.label}: its captions say what its trace says`);
    assert.notDeepEqual(run.data.microBatches, data.microBatches, `${run.label}: examples of its own`);
  });
  const [second, third] = alternates;
  const said = (run) => run.timeline.beats.map((beat) => beat.caption).join(' ');
  // What the lesson's own input cannot show: an update that takes two micro-batches left over, which what shipped
  // never uses; and an epoch with nothing left over, where what shipped is wrong by its step alone.
  assert.ok(said(second).includes('Micro-batch 3 at weight 0.0000: gradient sum -34.0. Held -87.0 from 6 examples. Step 3 is a multiple of 3, so update: mean -87.0 / 6 = -14.5000, weight 0.0000 - 0.16 x -14.5000 = 2.3200.'));
  assert.ok(said(second).includes('Micro-batch 5 at weight 2.3200: gradient sum -3.8000. Held -7.2000 from 4 examples. It is the last micro-batch, so it updates with what is waiting: mean -7.2000 / 4 = -1.8000, weight 2.3200 - 0.16 x -1.8000 = 2.6080.'));
  assert.ok(said(second).includes('Training on batches of 6 and 4 directly gives the same 6 weights.'));
  assert.ok(said(second).includes('its first step lands on 6.9600, 3 times too far. Then -1.6704, then 9.0313, further out each time. It also never uses micro-batches 4 and 5.'));
  assert.ok(said(third).includes('Micro-batch 4 at weight 0.0000: gradient sum -37.0. Held -131.0 from 8 examples. Step 4 is a multiple of 4, so update: mean -131.0 / 8 = -16.3750, weight 0.0000 - 0.11 x -16.3750 = 1.8013.'));
  assert.ok(said(third).includes('Training on one batch of 8 directly gives the same 3 weights.'));
  assert.ok(said(third).includes('its first step lands on 7.2050, 4 times too far. Then -3.0261, then 11.5021, further out each time. Nothing is left over here, so it uses every micro-batch, and the step alone is wrong.'));
  assert.deepEqual([lessonRun, second, third].map((run) => run.trace.updates.map((u) => [u.step, u.examples])), [[[4, 8], [5, 2]], [[3, 6], [5, 4]], [[4, 8]]]);
  assert.deepEqual([lessonRun, second, third].map((run) => [run.trace.shipped.length, run.trace.accumulated.length]), [[3, 6], [3, 6], [3, 3]],
    'what shipped skips the update of what is left over, and with nothing left over steps as often as the accumulated loop');
});

test('each further input: the captions refuse what they cannot state truthfully, and the canvas what it has no room for', () => {
  const [second, third] = alternates.map((run) => run.data);
  const refusal = (input) => { try { buildTimeline(buildTrace(input)); return null; } catch (error) { return error.message; } };
  const throws = (input, pattern, what) => { const message = refusal(input); assert.ok(message !== null && pattern.test(message), `${what}: ${message}`); };
  const fits = (input, what) => assert.equal(refusal(input), null, what);
  const edit = (input, change) => { const out = JSON.parse(JSON.stringify(input)); change(out); return out; };
  fits(second, 'input 2');
  fits(third, 'input 3, with as many micro-batches as go to an update');
  // Two to five cards, all of one size, and two or more of them to an update, but no more than there are.
  throws(edit(second, (out) => { out.microBatches = out.microBatches.slice(0, 1); }), /^1 micro-batches; the row has room for two to five cards$/, 'one micro-batch');
  throws(edit(second, (out) => { out.microBatches.push([[2, 6], [1, 3]]); }), /^6 micro-batches; the row has room for two to five cards$/, 'six micro-batches');
  throws(edit(second, (out) => { out.microBatches[1] = [[2, 7]]; }), /^micro-batch 2 holds 1 examples, not 2; the intro says micro-batches of 2$/, 'a micro-batch of another size');
  throws(edit(second, (out) => { out.accumulate = 1; }), /^accumulate 1; the first micro-batch's caption says it waits for an update$/, 'an update on every micro-batch');
  throws(edit(second, (out) => { out.accumulate = 6; }), /^accumulate 6 with 5 micro-batches; what shipped would never step$/, 'more to an update than there are micro-batches');
  // The row that names the large batches: twelve characters clear its weights ("batches 8, 2" in the lesson, "a batch
  // of 8" in input 3), thirteen do not.
  throws(edit(second, (out) => { out.accumulate = 5; }), /^the row label a batch of 10 would run into its weights$/, 'one large batch of ten');
  // The cards: examples and a sum short enough for them, with room to spare for a wider monospace.
  throws(edit(second, (out) => { out.microBatches[0] = [[30, 90], [10, 2000]]; }), /^micro-batch 1's examples \(30, 90\) \(10, 2000\) would run past its card$/, 'examples of nineteen characters');
  throws(edit(second, (out) => { out.microBatches[3] = [[2, 60], [1, 30]]; }), /^micro-batch 4's gradient sum -138\.4000 would run past its card$/, 'a sum of twenty-two characters');
  // The dashed mark says the error is smallest near 3: 3.186 is near enough, 3.209 is not.
  throws(edit(second, (out) => { out.microBatches.forEach((batch) => batch.forEach((example) => { example[1] = 2 * example[0]; })); }), /^the error is smallest at 2\.0000, not near 3, where the dashed mark says$/, 'examples of y = 2x');
  fits(edit(second, (out) => { out.microBatches[1][1] = [2, 9]; }), 'the error smallest at 3.186');
  throws(edit(second, (out) => { out.microBatches[1][1] = [2, 9]; out.microBatches[0][1] = [1, 3]; }), /^the error is smallest at 3\.2093, not near 3, where the dashed mark says$/, 'the error smallest at 3.209');
  // Every weight on the line, with room for the marker's number to its right.
  throws(edit(second, (out) => { out.learningRate = 1; }), /^the weight 14\.5000 is off the line, which runs from -5 to 14$/, 'an accumulated weight off the line');
  throws(edit(second, (out) => { out.learningRate = 0.95; }), /^the weight 13\.7750 would print past the right edge$/, 'a weight whose number would leave the canvas');
  // What shipped: on the line, further out each time, and its landings written apart.
  throws(edit(second, (out) => { out.learningRate = 0.2; }), /^what shipped lands on -6\.9600, off the line, which runs from -5 to 14$/, 'what shipped off the line');
  throws(edit(second, (out) => { out.learningRate = 0.1; }), /^what shipped goes from 4\.3500 to 2\.6100, no further from 3; the caption says further out each time$/, 'what shipped settling');
  // Two landings need half of each label and 4 px between them: 50.2 px for labels of seven characters.
  throws(edit(third, (out) => { out.learningRate = 0.098; }), /^what shipped's landings at 6\.42 and 7\.58 would print on top of each other$/, 'landings 47.5 px apart');
  fits(edit(third, (out) => { out.learningRate = 0.0985; }), 'landings at 6.45 and 7.71, 51.6 px apart');
  // The practice: two updates or more, in a line that fits.
  throws(edit(second, (out) => { out.minExamples = 10; }), /^the practice updates once; its caption says the updates$/, 'a practice that updates once');
  throws(edit(second, (out) => { out.minExamples = 3; }), /^the practice line, 148 characters, would run past the canvas$/, 'a practice of three updates');
  // The guards' arithmetic at their edges, on input 2's trace: examples of eighteen characters fit their card and
  // nineteen do not (y = 3x keeps the error smallest at 3); a gradient sum of twenty-one characters fits and
  // twenty-two do not; a weight whose number ends 6 px inside the right edge fits, and one that would end past it
  // does not.
  const guard = (traceEdit, dataEdit) => {
    const own = JSON.parse(JSON.stringify(alternates[0].trace));
    const input = JSON.parse(JSON.stringify(alternates[0].data));
    traceEdit(own);
    dataEdit(input);
    try { refuse(own, input); return null; } catch (error) { return error.message; }
  };
  const none = () => {};
  assert.equal(guard(none, (input) => { input.microBatches[0] = [[40, 120], [20, 60]]; }), null, 'examples of eighteen characters');
  assert.equal(guard(none, (input) => { input.microBatches[0] = [[100, 300], [20, 60]]; }), "micro-batch 1's examples (100, 300) (20, 60) would run past its card");
  assert.equal(guard((own) => { own.contributions[3].sum = -99.0625; }, none), null, 'a gradient sum of twenty-one characters');
  assert.equal(guard((own) => { own.contributions[3].sum = -123.0625; }, none), "micro-batch 4's gradient sum -123.0625 would run past its card");
  assert.equal(guard((own) => { own.accumulated[5] = 13.5; }, none), null, 'a weight whose number ends inside the right edge');
  assert.equal(guard((own) => { own.accumulated[5] = 13.7; }, none), 'the weight 13.7000 would print past the right edge');
});

test('each further input: its timeline is a reading pace with a beat for every micro-batch, and an update wherever one is due', () => {
  for (const run of alternates) {
    const { timeline: own, trace: run_, data: input } = { timeline: run.timeline, trace: run.trace, data: run.data };
    const n = input.microBatches.length;
    assert.ok(own.duration >= 20 && own.duration <= 45, `${run.label}: ${own.duration} s`);
    for (let index = 1; index < own.markers.length; index += 1) assert.ok(own.markers[index] > own.markers[index - 1]);
    for (const beat of own.beats) assert.ok(beat.duration >= 1.5 && beat.duration <= 5, `${run.label}: ${beat.kind} lasts ${beat.duration} s`);
    assert.deepEqual(own.beats.map((beat) => beat.kind), ['intro', ...input.microBatches.map(() => 'batch'), 'epochs', 'shipped', 'practice']);
    const batches = batchBeatsOf(run);
    assert.deepEqual(batches.map((beat) => beat.update), input.microBatches.map((batch, index) => (index + 1) % input.accumulate === 0 || index + 1 === n));
    let held = 0;
    let seen = 0;
    batches.forEach((beat, index) => {
      held += run_.contributions[index].sum;
      seen += run_.contributions[index].examples;
      assert.deepEqual([beat.held, beat.seen], [held, seen], `${run.label}: micro-batch ${index + 1} holds what came since the last update`);
      if (beat.update) { held = 0; seen = 0; }
    });
    const adding = batches.find((beat, index) => index > 0 && !beat.update);
    assert.ok(batches.filter((beat) => beat.update).every((beat) => beat.duration > adding.duration) && batches[0].duration > adding.duration,
      `${run.label}: an update, and the first micro-batch, get more time than one that only adds`);
  }
});

test('each further input: what is held grows one micro-batch at a time, and the weight waits for the first update', () => {
  for (const run of alternates) {
    const batches = batchBeatsOf(run);
    const due = batches.find((beat) => beat.update);
    const first = run.trace.updates[0];
    const per = run.data.microBatches[0].length;
    assert.equal(batches.indexOf(due) + 1, first.step);
    let previousSeen = 0;
    for (let t = 0; t < due.start + 1.4; t += 0.05) {
      const at = sceneFor(run, t);
      assert.equal(at.weight, 0, `${run.label}: the weight has not moved at ${t.toFixed(2)}`);
      assert.equal(at.move, null);
      assert.deepEqual(at.reached, []);
      assert.ok(at.seen >= previousSeen && at.seen - previousSeen <= per, `${run.label}: ${per} examples at a time`);
      previousSeen = at.seen;
      assert.equal(at.cards.filter((card) => card.added).length * per, at.seen, 'the examples seen are the examples of the cards added');
      assert.equal(at.held, at.cards.filter((card) => card.added).reduce((total, card) => total + card.sum, 0), 'the held sum is the sum written on those cards');
    }
    const ready = sceneFor(run, due.start + 1.4);
    assert.deepEqual([ready.held, ready.seen], [due.held, due.seen]);
    const moving = sceneFor(run, due.start + 1.9);
    assert.ok(moving.weight > 0 && moving.weight < first.weight, `${run.label}: the marker is on its way`);
    assert.deepEqual([moving.move.from, moving.move.to, moving.move.held, moving.move.seen, moving.move.gradient], [0, first.weight, due.held, due.seen, first.gradient]);
    assert.deepEqual([moving.held, moving.seen], [due.held, due.seen], 'still held while the update is being made');
    const done = sceneFor(run, due.start + due.duration - 0.01);
    assert.equal(done.weight, first.weight);
    assert.deepEqual([done.held, done.seen], [0, 0], 'reset after the update');
    assert.deepEqual(done.reached, [first.weight]);
  }
});

test('each further input: every micro-batch is computed at the weight it finds, then the later epochs and what shipped appear in their own beats', () => {
  for (const run of alternates) {
    const own = run.trace;
    const batches = batchBeatsOf(run);
    batches.forEach((beat, index) => {
      const at = sceneFor(run, beat.start + 0.1);
      assert.equal(at.cards[index].active, true);
      assert.equal(at.cards[index].weight, own.contributions[index].weight, `${run.label}: micro-batch ${index + 1} is computed at the weight it finds`);
      assert.equal(at.weight, own.contributions[index].weight, 'and the marker stands there');
    });
    const last = batches[batches.length - 1];
    const end = sceneFor(run, last.start + last.duration - 0.01);
    assert.equal(end.weight, own.updates[own.updates.length - 1].weight);
    assert.deepEqual(end.reached, own.updates.map((u) => u.weight));
    assert.deepEqual(end.shipped, []);
    assert.equal(end.direct, 0);

    const epochs = beatIn(run, 'epochs');
    let shown = own.updates.length;
    for (let t = epochs.start; t < epochs.start + epochs.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.ok(at.reached.length >= shown && at.reached.length - shown <= 1, 'one more weight at a time');
      shown = at.reached.length;
      assert.deepEqual(at.reached, run.stored.accumulated.slice(0, shown));
      assert.equal(at.weight, at.reached[at.reached.length - 1], 'the marker stands on the latest weight');
      assert.deepEqual(at.shipped, []);
      if (at.direct > 0) assert.equal(shown, own.accumulated.length, 'the row of the large batches waits for every weight');
    }
    assert.equal(shown, own.accumulated.length);

    const shipped = beatIn(run, 'shipped');
    assert.deepEqual(sceneFor(run, shipped.start + 0.2).shipped, []);
    let jumps = 0;
    for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.ok(at.shipped.length >= jumps && at.shipped.length - jumps <= 1);
      jumps = at.shipped.length;
      assert.deepEqual(at.shipped, run.stored.shipped.slice(0, jumps));
      assert.equal(at.reached.length, own.accumulated.length, 'the accumulated loop stays as it ended');
      if (at.shippedNote > 0) assert.equal(jumps, own.shipped.length);
    }
    assert.equal(jumps, own.shipped.length);
  }
});

test('each further input: the final scene holds every weight, what shipped, and the practice line', () => {
  for (const run of alternates) {
    assert.equal(sceneFor(run, beatIn(run, 'practice').start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual(end.reached, run.stored.accumulated);
    assert.deepEqual(end.shipped, run.stored.shipped);
    assert.deepEqual([end.direct, end.shippedNote, end.practice], [1, 1, 1]);
    assert.equal(end.weight, run.stored.accumulated[run.stored.accumulated.length - 1]);
    assert.deepEqual([end.held, end.seen, end.move], [0, 0, null]);
    assert.ok(end.cards.every((card) => card.added && !card.active && card.alpha === 1));
    assert.deepEqual(end.practiceRun, run.stored.practice);
  }
  const ends = [lessonRun, ...alternates].map((run) => sceneFor(run, run.timeline.duration));
  assert.deepEqual(ends.map((end) => [end.big, end.leftover]), [[[8, 2], 1], [[6, 4], 2], [[8], 0]], 'the large batches, and the micro-batches left over');
});

test('each further input: every sampled moment is consistent: a card for every micro-batch, values in range, a weight on the line', () => {
  for (const run of alternates) {
    const n = run.data.microBatches.length;
    const low = Math.min(0, ...run.stored.accumulated);
    const high = Math.max(...run.stored.accumulated);
    const most = Math.max(...batchBeatsOf(run).map((beat) => beat.seen));
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t.toFixed(1)}`);
      assert.equal(at.cards.length, n);
      assert.ok(at.cards.filter((card) => card.active).length <= 1);
      for (const value of [at.direct, at.shippedNote, at.practice, ...at.cards.map((card) => card.alpha)]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.weight >= low - 1e-9 && at.weight <= high + 1e-9, `${run.label}: weight ${at.weight} at ${t.toFixed(1)}`);
      assert.ok(at.seen >= 0 && at.seen <= most);
      assert.ok(at.reached.length <= run.stored.accumulated.length && at.shipped.length <= run.stored.shipped.length);
      if (at.beat === 'intro') assert.ok(at.cards.every((card) => !card.added && !card.active));
      if (at.practice > 0 && !at.finished) assert.equal(at.shipped.length, run.stored.shipped.length);
    }
    const visible = [];
    for (let t = 0; t < beatIn(run, 'intro').duration; t += 0.05) visible.push(sceneFor(run, t).cards.filter((card) => card.alpha > 0).length);
    assert.deepEqual(visible.slice().sort((a, b) => a - b), visible, `${run.label}: the cards appear left to right and stay`);
    assert.equal(sceneFor(run, beatIn(run, 'intro').duration - 0.01).cards.every((card) => card.alpha === 1), true);
  }
});

test('each further input: the cards drop in from left to right, then the box, and the weight line draws itself across, its ticks dropping in as it passes and the dashed mark coming down', () => {
  for (const run of alternates) {
    const frames = momentsIn(beatIn(run, 'intro')).map((t) => [t, drawnFor(run, t)]);
    const firsts = run.data.microBatches.map((batch, index) => {
      const ys = [];
      let first = null;
      for (const [t, drawn] of frames) {
        const panel = drawn.rects.find((item) => item.color === COLOR.panel && item.w === CARD_W && near(item.x, cardX(index)) && item.alpha > 0);
        if (panel) { ys.push(panel.y); first ??= t; }
      }
      rising(ys, `${run.label}: card ${index + 1}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], CARD_Y - DROP, 0.5) && near(ys[ys.length - 1], CARD_Y), `${run.label}: card ${index + 1} is seen dropping into place`);
      return first;
    });
    rising(firsts, `${run.label}: the order the cards drop in`);
    assert.ok(frames.every(([, drawn]) => !drawn.rects.some((item) => item.color === COLOR.panel && item.w === CARD_W && near(item.x, cardX(run.data.microBatches.length)))), `${run.label}: no card past its micro-batches`);
    const boxYs = [];
    const reach = [];
    const dashes = [];
    const markerYs = [];
    let dashFirst = null;
    for (const [t, drawn] of frames) {
      const box = drawn.rects.find((item) => item.color === COLOR.panel && item.w === HELD.w && item.alpha > 0);
      if (box) boxYs.push(box.y);
      const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && near(item.box[1], AXIS.y) && near(item.box[3], AXIS.y) && near(item.box[0], AXIS.x0));
      if (line) reach.push(line.box[2]);
      const dash = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.dim && near(item.box[0], xOf(SMALLEST)) && near(item.box[2], xOf(SMALLEST)));
      if (dash) { dashes.push(dash.box[3] - dash.box[1]); dashFirst ??= t; assert.ok(near(dash.box[1], AXIS.y - 15), 'the dashed mark comes down from its top'); }
      const marker = greenMarker(drawn);
      if (marker) { markerYs.push((marker.box[1] + marker.box[3]) / 2); assert.ok(near(centerX(marker), xOf(0)), 'the marker starts at zero'); }
    }
    rising(boxYs, 'the box');
    assert.ok(distinct(boxYs) >= 5 && near(boxYs[boxYs.length - 1], HELD.y), `${run.label}: the box is seen dropping into place`);
    rising(reach, 'the line');
    assert.ok(distinct(reach) >= 5 && near(reach[reach.length - 1], AXIS.x1), `${run.label}: the line is seen drawing itself across`);
    rising(dashes, 'the dashed mark');
    assert.ok(distinct(dashes) >= 5 && near(dashes[dashes.length - 1], 20), `${run.label}: the dashed mark is seen coming down`);
    rising(markerYs, 'the marker');
    assert.ok(distinct(markerYs) >= 3 && near(markerYs[markerYs.length - 1], AXIS.y - 22), `${run.label}: the marker drops onto the line`);
    const tickFirsts = TICKS.map((tick) => {
      const ys = [];
      let first = null;
      for (const [t, drawn] of frames) {
        const label = drawn.texts.find((item) => item.text === String(tick) && near(item.x, xOf(tick)) && item.alpha > 0);
        if (label) { ys.push(label.y); first ??= t; }
      }
      rising(ys, `the ${tick} tick`);
      assert.ok(distinct(ys) >= 3 && near(ys[ys.length - 1], AXIS.y + 18), `${run.label}: the ${tick} tick drops in`);
      return first;
    });
    rising(tickFirsts, 'the ticks drop in from left to right');
    assert.ok(dashFirst > tickFirsts[TICKS.indexOf(SMALLEST)], `${run.label}: the dashed mark comes after the line has reached it`);
  }
});

test('each further input: for each micro-batch an outline closes in on its card, its gradient sum drops onto it, and a copy flies straight down into the box, landing as the held sum and the count change', () => {
  for (const run of alternates) {
    const batches = batchBeatsOf(run);
    batches.forEach((beat, index) => {
      const card = run.trace.contributions[index];
      const { from, to } = flightPath(index);
      const widths = [];
      const sumYs = [];
      const shares = [];
      const lineYs = [];
      let outlined = null;
      let written = null;
      let landed = null;
      let before = null;
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        const now = sceneFor(run, t);
        const outline = drawn.strokes.find((item) => item.color === COLOR.amber && item.alpha > 0);
        if (outline) {
          assert.ok(near(outline.x + outline.w / 2, cardX(index) + CARD_W / 2), `${run.label}: the outline is on the card in hand`);
          widths.push(outline.w);
          outlined ??= t;
        }
        const sum = drawn.texts.find((item) => item.text === `gradient sum ${tidy(card.sum)}` && near(item.x, cardX(index) + 10) && item.alpha > 0);
        if (sum) { sumYs.push(sum.y); written ??= t; }
        const copy = drawn.texts.find((item) => item.text === tidy(card.sum));
        if (copy) {
          const share = (copy.y - from.y) / (to.y - from.y);
          assert.ok(near(copy.x, from.x + (to.x - from.x) * share, 1e-6), `${run.label}: the copy keeps to its straight way`);
          assert.equal(now.cards[index].added, false, 'the box has not changed while the copy is on its way');
          assert.ok(written !== null && t > written, 'the copy leaves after the sum is written on the card');
          shares.push(share);
        }
        if (now.cards[index].added && landed === null) {
          landed = t;
          assert.ok(shares.length && shares[shares.length - 1] > 0.85, 'the copy has arrived when the held sum changes');
          assert.deepEqual([now.held, now.seen], [beat.held, beat.seen]);
          const earlier = index === 0 || batches[index - 1].update ? [0, 0] : [batches[index - 1].held, batches[index - 1].seen];
          assert.deepEqual([before.held, before.seen], earlier, `${run.label}: the box held the micro-batches since the last update until the copy landed`);
        }
        if (landed !== null && t < landed + 0.4) {
          const line = drawn.texts.find((item) => item.text === `held  ${tidy(beat.held)}`);
          const count = drawn.texts.find((item) => item.text === `seen  ${beat.seen} examples`);
          assert.ok(line && count && near(line.y, count.y), 'the held sum and the count drop together');
          lineYs.push(line.y);
        }
        before = now;
      }
      const name = `${run.label}, micro-batch ${index + 1}`;
      rising(widths.map((w) => -w), `the outline of ${name}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], CARD_W + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CARD_W), `the outline is seen closing in on ${name}`);
      rising(sumYs, `the sum of ${name}`);
      assert.ok(distinct(sumYs) >= 5 && near(sumYs[sumYs.length - 1], CARD_Y + 56) && written > outlined, `the sum of ${name} drops onto its card after the outline`);
      rising(shares, `the copy of ${name}`);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.2, `the copy of ${name} is seen flying into the box`);
      rising(lineYs, `the held line after ${name}`);
      assert.ok(distinct(lineYs) >= 5 && near(lineYs[0], HELD.y + 42 - DROP, 0.5) && near(lineYs[lineYs.length - 1], HELD.y + 42), `the new held sum drops into place after ${name}`);
    });
  }
});

test('each further input: on every update the mean and the step drop into the box, the marker slides along the line, and the box empties as it arrives', () => {
  for (const run of alternates) {
    for (const beat of batchBeatsOf(run).filter((one) => one.update)) {
      const update = run.trace.updates.find((candidate) => String(candidate.step) === beat.label);
      const from = sceneFor(run, beat.start + 0.01).weight;
      const direction = Math.sign(update.weight - from);
      const xs = [];
      const meanYs = [];
      const stepYs = [];
      const emptyYs = [];
      let arrived = null;
      let meanFirst = null;
      let stepFirst = null;
      let before = null;
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        const now = sceneFor(run, t);
        const x = centerX(greenMarker(drawn));
        xs.push(x);
        const mean = drawn.texts.find((item) => item.text.startsWith('mean ') && item.alpha > 0);
        const step = drawn.texts.find((item) => item.text.startsWith('weight ') && item.color === COLOR.green && item.alpha > 0);
        if (mean) { meanYs.push(mean.y); meanFirst ??= t; assert.equal(mean.text, `mean ${tidy(beat.held)} / ${beat.seen} = ${update.gradient.toFixed(4)}`); }
        if (step) { stepYs.push(step.y); stepFirst ??= t; assert.equal(step.text, `weight ${f4(from)} - ${run.data.learningRate} x ${update.gradient.toFixed(4)} = ${f4(update.weight)}`); }
        if (arrived === null && near(x, xOf(update.weight), 1e-6)) {
          arrived = t;
          assert.deepEqual([now.held, now.seen], [0, 0], 'the box empties as the marker arrives');
          assert.deepEqual([before.held, before.seen], [beat.held, beat.seen], 'and not before');
        }
        if (arrived !== null && t < arrived + 0.4) emptyYs.push(drawn.texts.find((item) => item.text === 'held  0.0').y);
        before = now;
      }
      const name = `${run.label}, update ${beat.label}`;
      rising(xs.map((x) => direction * x), `the marker on ${name}`);
      assert.ok(distinct(xs) >= 5 && near(xs[0], xOf(from)) && near(xs[xs.length - 1], xOf(update.weight)), `the marker is seen sliding from ${from} to ${update.weight} on ${name}`);
      rising(meanYs, 'the mean');
      rising(stepYs, 'the step');
      assert.ok(distinct(meanYs) >= 5 && near(meanYs[meanYs.length - 1], HELD.y + 64) && distinct(stepYs) >= 5 && near(stepYs[stepYs.length - 1], HELD.y + 84) && meanFirst < stepFirst, `the mean drops in, then the step, on ${name}`);
      rising(emptyYs, 'the emptied box');
      assert.ok(distinct(emptyYs) >= 5 && near(emptyYs[emptyYs.length - 1], HELD.y + 42), `the emptied box drops into place on ${name}`);
    }
  }
});

test('each further input: in the later epochs the marker glides from weight to weight, and each weight joins the row as the marker reaches it', () => {
  for (const run of alternates) {
    const firstEpoch = run.trace.updates.length;
    const later = run.stored.accumulated.slice(firstEpoch);
    const legs = later.map(() => []);
    let shown = 0;
    for (const t of momentsIn(beatIn(run, 'epochs'))) {
      const now = sceneFor(run, t);
      const x = centerX(greenMarker(drawnFor(run, t)));
      const count = now.reached.length - firstEpoch;
      if (count > shown) {
        shown = count;
        assert.ok(near(x, xOf(later[count - 1]), 0.01), `${run.label}: the marker is at ${later[count - 1]} as it joins the row`);
      }
      if (now.glide) {
        assert.deepEqual([now.glide.from, now.glide.to], [now.weight, later[count]], 'it glides from the latest weight to the next');
        legs[count].push(x);
      }
    }
    assert.equal(shown, later.length);
    legs.forEach((xs, leg) => {
      const direction = Math.sign(later[leg] - (leg ? later[leg - 1] : run.stored.accumulated[firstEpoch - 1]));
      rising(xs.map((x) => direction * x), `${run.label}: glide ${leg + 1}`);
      assert.ok(xs.length >= 10 && distinct(xs) >= 5, `${run.label}: glide ${leg + 1} is seen moving`);
    });
  }
});

test('each further input: what shipped sends a red marker jumping below the line, each landing written down', () => {
  for (const run of alternates) {
    const shipped = run.stored.shipped;
    const legs = shipped.map(() => []);
    let landed = 0;
    for (const t of momentsIn(beatIn(run, 'shipped'))) {
      const now = sceneFor(run, t);
      const drawn = drawnFor(run, t);
      const dot = redMarker(drawn);
      if (now.shipped.length > landed) {
        landed = now.shipped.length;
        const value = shipped[landed - 1];
        const label = drawn.texts.find((item) => item.text === `${landed}: ${value.toFixed(2)}`);
        assert.ok(label && near(label.x, xOf(value)), `${run.label}: jump ${landed} is written down as it lands`);
        if (landed === shipped.length) assert.equal(dot, undefined, 'the marker is gone once the last jump has landed');
        else if (dot) assert.ok(near(centerX(dot), xOf(value), 0.05), `the marker is at ${value} as it is written down`);
      }
      if (now.hop) { assert.ok(dot, 'the marker is drawn while it jumps'); legs[now.shipped.length].push(centerX(dot)); } else assert.equal(dot, undefined, 'no red marker between jumps');
    }
    assert.equal(landed, shipped.length);
    const directions = shipped.map((value, leg) => Math.sign(value - (leg ? shipped[leg - 1] : 0)));
    assert.deepEqual(directions, [1, -1, 1], `${run.label}: right, then left, then right`);
    legs.forEach((xs, leg) => {
      assert.equal(Math.sign(xs[xs.length - 1] - xs[0]), directions[leg]);
      rising(xs.map((x) => directions[leg] * x), `${run.label}: jump ${leg + 1}`);
      assert.ok(distinct(xs) >= 5, `${run.label}: jump ${leg + 1} is seen`);
    });
  }
});

test("each further input: the large-batch row, the note on what shipped, and the practice line drop into place, each in the input's own words", () => {
  const words = [
    { label: 'batches 6, 4', same: 'the same six weights', rule: 'update on every 3rd micro-batch, and on the last one', note: 'what shipped: the sum of 3 gradients, never divided, and no update for the last two micro-batches',
      practice: 'practice: micro-batches of 2, 2, 3, 3; update at 5 examples or more: 7 examples, weight 2.2629; 3 examples, weight 2.5353' },
    { label: 'a batch of 8', same: 'the same three weights', rule: 'update on every 4th micro-batch, and on the last one', note: 'what shipped: the sum of 4 gradients, never divided',
      practice: 'practice: micro-batches of 2, 3, 3; update at 4 examples or more: 5 examples, weight 1.4080; 3 examples, weight 2.7289' },
  ];
  alternates.forEach((run, index) => {
    const own = words[index];
    for (const [kind, finder] of [['epochs', (item) => item.text === own.label], ['shipped', (item) => item.text === own.note], ['practice', (item) => item.text === own.practice]]) {
      const ys = [];
      for (const t of momentsIn(beatIn(run, kind))) { const item = drawnFor(run, t).texts.find((each) => each.alpha > 0 && finder(each)); if (item) ys.push(item.y); }
      rising(ys, `${run.label}: ${kind}`);
      assert.ok(distinct(ys) >= 5, `${run.label}: the line of the ${kind} step drops into place`);
    }
    const texts = drawnFor(run, run.timeline.duration).texts.map((item) => item.text);
    for (const text of [own.label, own.same, own.rule, own.note, own.practice]) assert.ok(texts.includes(text), `${run.label}: ${text}`);
  });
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

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(strictIn(finished), []);
  assert.deepEqual(crowdedIn(finished), []);
  // A row label of fifteen characters, as "batches 4, 4, 2" would be with two micro-batches to an update, runs into
  // the weights beside it; the strict detector finds the touch. The model turns such a label away before it is drawn:
  // its rule allows twelve characters, which leaves room for a monospace wider than the layout's.
  const label = finished.texts.find((item) => item.text === 'batches 8, 2');
  assert.deepEqual(strictIn({ texts: finished.texts.map((item) => (item === label ? { ...item, text: 'batches 4, 4, 2' } : item)) }), ['"batches 4, 4, 2" meets "the same six weights"']);
  // And by the site's rule: a copy of the label drawn 2 px to the right overlaps it, and one drawn at the right edge
  // leaves the canvas.
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: label.x + 2 }] }), ['"batches 8, 2" overlaps "batches 8, 2"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: W - 5 }] }), ['"batches 8, 2" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
