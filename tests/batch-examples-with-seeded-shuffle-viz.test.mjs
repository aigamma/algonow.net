// The lesson animation must replay the real batching: its trace is compared
// with the fixture the Python suite derives from solution.py (the shuffled
// orders come from that fixture; everything else is recomputed here), its
// timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, labelMix, batchesOf, slices, poolSlot, rowSlot, CARD_W, CARD_H, LANE_Y, W, H } from '../scenarios/batch-examples-with-seeded-shuffle/visuals/batchShuffleModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/batch-examples-with-seeded-shuffle/python/fixtures/examples.json');
const expected = read('../scenarios/batch-examples-with-seeded-shuffle/python/fixtures/expected-trace.json');
const trace = buildTrace(data, expected);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const ids = data.examples.map((example) => example.id);

test('the animation recomputes exactly the trace the Python solution produces from the pinned orders', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.epochs[0].batches.map((batch) => batch.ids), [['e9', 'e4', 'e2', 'e5'], ['e8', 'e1', 'e10', 'e7'], ['e3', 'e6']]);
  assert.deepEqual(trace.practice.map((entry) => entry.left_out), [['e3', 'e6'], ['e4', 'e6']]);
  assert.deepEqual(trace.mixed_full_batches, [2, 2]);
  assert.equal(trace.file_order.single_label_batches, 2);
  assert.deepEqual(labelMix(data.examples), { billing: 5, access: 5 });
  assert.deepEqual(slices([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(batchesOf([1, 2, 3, 4, 5], 2, true), [[1, 2], [3, 4]]);
  assert.throws(() => slices([1], 0), /at least 1/);
  assert.throws(() => buildTrace(data, { epochs: [{ seed: 7, order: ids.slice(0, 9) }, expected.epochs[1]] }), /permutation/);
  assert.throws(() => buildTrace(data, { epochs: [{ ...expected.epochs[0], seed: 9 }, expected.epochs[1]] }), /seed/);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'batch')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per batch');
  assert.deepEqual(kinds, ['intro', 'shuffle', 'batch', 'batch', 'batch', 'shuffle', 'batch', 'batch', 'batch', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured orders, mixes, and drops', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['billing 5, access 5', 'batch 1 billing 4', '2 of 3 batches hold a single label', 'seed 7', 'e9, e4, e2, e5, e8, e1, e10, e7, e3, e6',
    'Batch 1: e9, e4, e2, e5: access 1, billing 3', 'Batch 2: e8, e1, e10, e7: access 3, billing 1', 'Batch 3: e3, e6: the ragged last batch, 2 examples instead of 4',
    'seed 8', 'Batch 1: e9, e3, e10, e5: access 2, billing 2', 'Batch 2: e1, e8, e2, e7: billing 2, access 2', 'Batch 3: e6, e4',
    '2 of 2 in epoch 1, 2 of 2 in epoch 2', 'epoch 1 leaves out e3 and e6', 'epoch 2 leaves out e4 and e6', '8 examples per epoch']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('cards end each shuffle in the shuffled slots and each epoch in the batch rows; the practice fades only the ragged pair', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'shuffle')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const epoch = trace.epochs[beat.epochIndex];
    for (const card of scene.cards) {
      const slot = poolSlot(epoch.order.indexOf(card.id));
      assert.ok(Math.abs(card.x - slot.x) < 1e-9 && Math.abs(card.y - slot.y) < 1e-9, `${card.id} after shuffle ${epoch.epoch}`);
    }
  }
  const lastBatchBeats = timeline.beats.filter((b) => b.kind === 'batch' && b.batchIndex === 2);
  lastBatchBeats.forEach((beat) => {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const epoch = trace.epochs[beat.epochIndex];
    for (const card of scene.cards) {
      const slot = epoch.order.indexOf(card.id);
      const place = rowSlot(Math.floor(slot / data.batch_size), slot % data.batch_size);
      assert.ok(Math.abs(card.x - place.x) < 1e-9 && Math.abs(card.y - place.y) < 1e-9, `${card.id} in epoch ${epoch.epoch} rows`);
      assert.equal(card.state, 'batch');
    }
    assert.ok(scene.rows.every((row) => row.placed));
  });
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.cards.filter((card) => card.state === 'dropped').map((card) => card.id).sort(), ['e4', 'e6']);
  assert.ok(end.cards.filter((card) => card.state === 'dropped').every((card) => card.alpha < 0.5));
  assert.ok(end.cards.filter((card) => card.state !== 'dropped').every((card) => card.alpha === 1));
  assert.equal(end.rows[2].dropped, true);
  assert.equal(end.readout.dropLast, true);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: ten cards inside the canvas, distinct resting slots, captions present', () => {
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.cards.length, 10);
    for (const card of scene.cards) {
      assert.ok(Number.isFinite(card.x) && Number.isFinite(card.y), `${card.id} at ${t}`);
      assert.ok(card.x >= 0 && card.x + CARD_W <= W && card.y >= 0 && card.y + CARD_H <= H, `${card.id} inside the canvas at ${t}`);
      assert.ok(card.alpha >= 0 && card.alpha <= 1);
    }
    if (scene.beat !== 'shuffle' && scene.beat !== 'batch') {
      const spots = new Set(scene.cards.map((card) => `${card.x},${card.y}`));
      assert.equal(spots.size, 10, `cards share a slot at ${t}`);
    }
  }
});

test('in a shuffle the copy leaves the row first, so no card lands on another or rests on one', () => {
  for (const beat of timeline.beats.filter((item) => item.kind === 'shuffle')) {
    const together = new Map();      // a pair of cards whose boxes meet, and for how long without a break
    let longest = ['', 0];
    for (let local = 0; local <= beat.duration; local += 0.05) {
      const scene = sceneAt(timeline, trace, data, beat.start + local);
      const meet = new Set();
      for (const [index, card] of scene.cards.entries()) {
        for (const other of scene.cards.slice(index + 1)) {
          if (Math.abs(card.x - other.x) < CARD_W && Math.abs(card.y - other.y) < CARD_H) meet.add(`${card.id}+${other.id}`);
        }
      }
      for (const pair of together.keys()) if (!meet.has(pair)) together.delete(pair);
      for (const pair of meet) {
        together.set(pair, (together.get(pair) || 0) + 0.05);
        if (together.get(pair) > longest[1]) longest = [pair, together.get(pair)];
      }
    }
    assert.ok(longest[1] < 0.6, `epoch ${beat.epochIndex + 1}: ${longest[0]} meet for ${longest[1].toFixed(2)} s`);
    // Before the first card rises, every card waits in the lane under its place in the file.
    const waiting = sceneAt(timeline, trace, data, beat.start + 0.85);
    for (const card of waiting.cards) assert.deepEqual([card.x, card.y], [poolSlot(data.examples.findIndex((example) => example.id === card.id)).x, LANE_Y], card.id);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 5, 7.9, 8.5, 10, 12.4, 14, 15.5, 17, 20.5, 23, 26, 28, 30.3, 31.5, 33, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure plays another set of examples with its own batch
// size and seed. Each must recompute what the Python functions do from its
// pinned orders, its captions must state its own orders, mixes and drops, its
// cards must land in batch rows of its own width, and its labels must take the
// lesson's two colors in the same order.
const alternates = read('../scenarios/batch-examples-with-seeded-shuffle/python/fixtures/alternate-inputs.json').map(({ input, trace: pinned }) => {
  const own = buildTrace(input, pinned);
  return { data: input, pinned, trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { says: ['8 labeled examples in file order, sorted by label: deploy 4, account 4. Batch size 3, seed 4, 2 epochs.',
    'What shipped: batches cut from the file order. batch 1 deploy 3; batch 2 deploy 1, account 2; batch 3 account 2: 2 of 3 batches hold a single label.',
    'Epoch 2, seed 5: a copy of the list is shuffled, one card to each new slot. The order is e7, e4, e2, e1, e8, e3, e6, e5.',
    'Batch 3: e3, e4: the ragged last batch, 2 examples instead of 3; deploy 2.',
    'Each epoch visits all 8 examples once in its own order. Full batches that mix both labels: 2 of 2 in epoch 1, 2 of 2 in epoch 2; the last batch of each epoch holds 2.',
    'With drop_last: epoch 1 leaves out e3 and e4; epoch 2 leaves out e5 and e6; 6 examples per epoch, every batch full.'],
  dropped: ['e5', 'e6'] },
  { says: ['10 labeled examples in file order, sorted by label: bug 6, feature 4. Batch size 4, seed 13, 2 epochs.',
    'Epoch 1, seed 13: a copy of the list is shuffled, one card to each new slot. The order is e4, e1, e8, e9, e7, e2, e6, e3, e10, e5.',
    'Batch 2: e7, e6, e3, e4: feature 1, bug 3.',
    'Batch 3: e10, e5: the ragged last batch, 2 examples instead of 4; feature 1, bug 1.',
    'With drop_last: epoch 1 leaves out e5 and e10; epoch 2 leaves out e2 and e9; 8 examples per epoch, every batch full.'],
  dropped: ['e2', 'e9'] },
];

test('the further inputs recompute exactly the traces the Python solution produces from their pinned orders, and their captions state their own orders, mixes and drops', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.pinned);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].says) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/billing|access|seed 7/.test(captions), `input ${index + 2} borrows nothing from the lesson's examples`);
  });
});

test('each further input: cards end each shuffle in the shuffled slots and each epoch in batch rows of its own width, and the practice fades only its own left-out pair', () => {
  alternates.forEach((alt, number) => {
    const { data: input, trace: own, timeline: line } = alt;
    for (const beat of line.beats.filter((b) => b.kind === 'shuffle')) {
      const scene = sceneAt(line, own, input, beat.start + beat.duration - 0.01);
      const epoch = own.epochs[beat.epochIndex];
      for (const card of scene.cards) assert.deepEqual([card.x, card.y], [poolSlot(epoch.order.indexOf(card.id)).x, poolSlot(0).y], `input ${number + 2}: ${card.id} after shuffle ${epoch.epoch}`);
    }
    for (const beat of line.beats.filter((b) => b.kind === 'batch' && b.batchIndex === 2)) {
      const scene = sceneAt(line, own, input, beat.start + beat.duration - 0.01);
      const epoch = own.epochs[beat.epochIndex];
      for (const card of scene.cards) {
        const slot = epoch.order.indexOf(card.id);
        assert.deepEqual([card.x, card.y], [rowSlot(Math.floor(slot / input.batch_size), slot % input.batch_size).x, rowSlot(Math.floor(slot / input.batch_size), 0).y], `input ${number + 2}: ${card.id}`);
        assert.ok(card.x + CARD_W <= 500, `input ${number + 2}: ${card.id} clear of the readout`);
        assert.equal(card.state, 'batch');
      }
    }
    const end = sceneAt(line, own, input, line.duration);
    assert.deepEqual(end.cards.filter((card) => card.state === 'dropped').map((card) => card.id).sort(), FURTHER[number].dropped);
    assert.ok(end.cards.filter((card) => card.state === 'dropped').every((card) => card.alpha < 0.5));
    assert.ok(end.cards.filter((card) => card.state !== 'dropped').every((card) => card.alpha === 1));
    assert.equal(end.rows.length, 3);
    assert.equal(end.rows[2].dropped, true);
    for (let t = 0; t <= line.duration; t += 0.25) {
      const scene = sceneAt(line, own, input, t);
      assert.equal(scene.cards.length, input.examples.length);
      for (const card of scene.cards) assert.ok(card.x >= 0 && card.x + CARD_W <= W && card.y >= 0 && card.y + CARD_H <= H, `input ${number + 2}: ${card.id} inside the canvas at ${t}`);
      if (scene.beat !== 'shuffle' && scene.beat !== 'batch') assert.equal(new Set(scene.cards.map((card) => `${card.x},${card.y}`)).size, input.examples.length, `input ${number + 2}: cards share a slot at ${t}`);
    }
  });
});

test('every input colors its first label blue and its second green, as the lesson colors billing and access; a dropped card is red', () => {
  const BLUE = '#5da2ff', GREEN = '#62d98a', RED = '#e06767';
  const colorsAt = (run, seconds) => {
    const texts = [];
    const state = { fillStyle: '' };
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'fillText' ? (text) => texts.push([String(text), state.fillStyle]) : () => undefined),
      set: (target, key, value) => { state[key] = value; return true; },
    });
    drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
    return texts;
  };
  for (const run of [{ data, trace, timeline }, ...alternates]) {
    const [first, second] = [...new Set(run.data.examples.map((example) => example.label))];
    const drawn = colorsAt(run, run.timeline.beats.find((beat) => beat.kind === 'outro').start);
    assert.ok(drawn.some(([text, color]) => text === first && color === BLUE), `${first} is blue`);
    assert.ok(drawn.some(([text, color]) => text === second && color === GREEN), `${second} is green`);
    assert.ok(drawn.filter(([text]) => text === first || text === second).every(([, color]) => color === BLUE || color === GREEN));
    assert.ok(colorsAt(run, run.timeline.duration).some(([text, color]) => (text === first || text === second) && color === RED), 'a left-out card turns red');
  }
});
