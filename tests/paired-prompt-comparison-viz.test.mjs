// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline must
// be a reading pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, cellRect, slotRect, W, H } from '../scenarios/paired-prompt-comparison/visuals/pairedEvalModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/paired-prompt-comparison/python/fixtures/tickets.json');
const expected = read('../scenarios/paired-prompt-comparison/python/fixtures/expected-trace.json');
const alternates = read('../scenarios/paired-prompt-comparison/python/fixtures/alternate-inputs.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const inside = (chip, cell) => {
  const r = cellRect(cell);
  return chip.x >= r.x && chip.x + chip.w <= r.x + r.w + 1e-6 && chip.y >= r.y && chip.y + chip.h <= r.y + r.h + 1e-6;
};

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  const items = timeline.beats.filter((beat) => beat.kind === 'item');
  assert.equal(items.length, 9);
  for (const beat of items) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'two to three seconds per ticket');
  for (const kind of ['intro', 'totals', 'outro', 'practice-intro', 'practice-move', 'practice-final']) {
    assert.equal(timeline.beats.filter((beat) => beat.kind === kind).length, 1, kind);
  }
});

test('captions state the measured numbers and the final scene shows the normalized result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['5 of 9 (56%)', '6 of 9 (67%)', '7 of 9 (78%)', 'a regression', 't3 outage and t5 outage', '"Outage " becomes "outage"', 'both right 4, regressions 1 (t3 outage)']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(Object.fromEntries(Object.entries(end.cells).map(([cell, info]) => [cell, info.count])), { both: 4, only_a: 1, only_b: 3, neither: 1 });
  assert.equal(Math.round(end.bars.b.value), 7);
  assert.equal(Math.round(end.bars.a.value), 5);
  assert.equal(end.chips.length, 9);
  assert.ok(end.chips.every((chip) => chip.state === 'placed' && inside(chip, chip.cell)));
  assert.equal(end.chips.filter((chip) => chip.cell === 'both').length, 4);
  assert.equal(end.chips.find((chip) => chip.id === 't5').cell, 'both');
});

test('every sampled moment is consistent: nine chips, at most one moving, cells never over their counts', () => {
  let sawRegressionsFramed = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.chips.length, 9);
    assert.ok(scene.chips.filter((chip) => chip.active).length <= 1, `moving chips at ${t}`);
    for (const chip of scene.chips) {
      assert.ok(Number.isFinite(chip.x) && Number.isFinite(chip.y) && chip.x >= 0 && chip.x + chip.w <= W && chip.y >= 0 && chip.y + chip.h <= H, `chip ${chip.id} at ${t}`);
      if (chip.state === 'placed') assert.ok(inside(chip, chip.cell), `${chip.id} placed outside ${chip.cell} at ${t}`);
    }
    for (const cell of ['both', 'only_a', 'only_b', 'neither']) {
      const placed = scene.chips.filter((chip) => chip.state === 'placed' && chip.cell === cell).length;
      assert.ok(placed <= Math.max(trace.counts[cell], trace.normalized.counts[cell]), `${cell} holds ${placed} at ${t}`);
      if (scene.cells[cell].count !== null) assert.ok(scene.cells[cell].count >= 0 && scene.cells[cell].count <= 9);
    }
    if (scene.bars) {
      assert.ok(scene.bars.a.value <= 9 + 1e-9 && scene.bars.b.value <= 9 + 1e-9);
      assert.ok(scene.bars.a.value >= 0 && scene.bars.b.value >= 0);
    }
    if (scene.cells.only_a.framed) sawRegressionsFramed = true;
  }
  assert.ok(sawRegressionsFramed, 'the regressions cell must be framed during the outro');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.9, 3.2, 4, 6, 10.5, 15, 20, 24.6, 26, 28, 30.5, 32, 34, 35.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure compares the prompts on another nine tickets. Each
// must replay what the Python solution does, and every caption must state that
// input's own tickets, counts and percentages.
const FURTHER = [
  { phrases: ['prompt B is right on 6 of 9 (67%), prompt A on 5 of 9 (56%)', 't14, gold billing: A said "access" (wrong), B said "Billing" (wrong): both wrong.',
    'both right 3, regressions 2, gains 3, both wrong 1', '2 regressions, t11 access and t15 outage: the aggregate accuracy of 67% hid them',
    't14: "Billing" becomes "billing" after strip and lower, equal to the gold label billing. t14 leaves both wrong and joins gains.',
    'After normalizing: both right 3, regressions 2 (t11 access and t15 outage), gains 4, both wrong 0. Prompt B right 7 of 9 (78%).'],
    end: { both: 3, only_a: 2, only_b: 4, neither: 0 }, bars: [5, 7], moved: ['t14', 'only_b'] },
  { phrases: ['prompt B is right on 5 of 9 (56%), prompt A on 4 of 9 (44%)', 't24, gold access: A said "access" (right), B said " access" (wrong): a regression.',
    'both right 1, regressions 3, gains 4, both wrong 1', '3 regressions, t19 outage, t21 feature and t24 access: the aggregate accuracy of 56% hid them',
    't24: " access" becomes "access" after strip and lower, equal to the gold label access. t24 leaves regressions and joins both right.',
    'After normalizing: both right 2, regressions 2 (t19 outage and t21 feature), gains 4, both wrong 1. Prompt B right 6 of 9 (67%).'],
    end: { both: 2, only_a: 2, only_b: 4, neither: 1 }, bars: [4, 6], moved: ['t24', 'both'] },
];

test('the further inputs replay what the Python solution does, and their captions state their own tickets and counts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/\bt[1-9]\b/.test(captions), `input ${index + 2} names none of the lesson's own tickets`);
    const end = sceneAt(line, own, input, line.duration);
    assert.deepEqual(Object.fromEntries(Object.entries(end.cells).map(([cell, info]) => [cell, info.count])), FURTHER[index].end);
    assert.deepEqual([Math.round(end.bars.a.value), Math.round(end.bars.b.value)], FURTHER[index].bars);
    assert.ok(end.chips.every((chip) => chip.state === 'placed' && inside(chip, chip.cell)));
    const [id, cell] = FURTHER[index].moved;
    assert.equal(end.chips.find((chip) => chip.id === id).cell, cell);
  });
});

test('at rest every cell of every input is filled from the top, with no gap where a ticket left', () => {
  for (const [index, [input, stored]] of [[data, expected], ...alternates.map((alternate) => [alternate.input, alternate.trace])].entries()) {
    const line = buildTimeline(stored, input);
    const end = sceneAt(line, stored, input, line.duration);
    for (const cell of ['both', 'only_a', 'only_b', 'neither']) {
      const tops = end.chips.filter((chip) => chip.cell === cell).map((chip) => chip.y).sort((a, b) => a - b);
      assert.deepEqual(tops, tops.map((_, slot) => slotRect(cell, slot).y), `input ${index + 1}: ${cell}`);
    }
  }
});

test('every further input stays consistent at every sampled moment: nine chips inside the canvas, placed chips inside their cells, at most four to a cell', () => {
  for (const [index, { input, trace: stored }] of alternates.entries()) {
    const line = buildTimeline(stored, input);
    for (let t = 0; t <= line.duration; t += 0.25) {
      const scene = sceneAt(line, stored, input, t);
      assert.equal(scene.chips.length, 9);
      assert.ok(scene.chips.filter((chip) => chip.active).length <= 1, `input ${index + 2}: moving chips at ${t}`);
      for (const chip of scene.chips) {
        assert.ok(chip.x >= 0 && chip.x + chip.w <= W && chip.y >= 0 && chip.y + chip.h <= H, `input ${index + 2}: chip ${chip.id} at ${t}`);
        if (chip.state === 'placed') assert.ok(inside(chip, chip.cell), `input ${index + 2}: ${chip.id} outside ${chip.cell} at ${t}`);
      }
      for (const cell of ['both', 'only_a', 'only_b', 'neither']) {
        assert.ok(scene.chips.filter((chip) => chip.state === 'placed' && chip.cell === cell).length <= 4, `input ${index + 2}: ${cell} at ${t}`);
      }
    }
  }
});
