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
