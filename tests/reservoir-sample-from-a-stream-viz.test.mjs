// The lesson animation must replay the real sample: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, firstLines, reservoir, scripted, W, H } from '../scenarios/reservoir-sample-from-a-stream/visuals/reservoirModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/reservoir-sample-from-a-stream/python/fixtures/tickets.json');
const expected = read('../scenarios/reservoir-sample-from-a-stream/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { tickets, k, draws } = data;
const names = (rows) => rows.map((row) => row[0]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(names(firstLines(tickets, k)), ['t01', 't02', 't03', 't04', 't05']);
  assert.deepEqual(names(reservoir(tickets, k, scripted(draws))), ['t16', 't14', 't08', 't04', 't07']);
  assert.deepEqual(reservoir(tickets.slice(0, 3), 5, scripted([])), tickets.slice(0, 3), 'a stream shorter than the sample is returned whole');
  assert.deepEqual(reservoir([], 5, scripted([])), []);
  assert.throws(() => reservoir(tickets, 0, scripted(draws)), /the sample needs at least 1 item, got 0/);
  assert.throws(() => reservoir(tickets, k, scripted([6])), /draw 6 does not fit under 6/, 'a draw has to be below the number of tickets seen');
  // Every sequence of draws for a stream of six and a sample of two: each item is chosen in a third of them.
  const chosen = Array(6).fill(0);
  let played = 0;
  for (let a = 0; a < 3; a += 1) for (let b = 0; b < 4; b += 1) for (let c = 0; c < 5; c += 1) for (let d = 0; d < 6; d += 1) {
    played += 1;
    for (const item of reservoir([0, 1, 2, 3, 4, 5], 2, scripted([a, b, c, d]))) chosen[item] += 1;
  }
  assert.deepEqual(chosen, Array(6).fill(played / 3), 'two in six, exactly, for every item');
  assert.equal(tickets.length, 20, 'the input is not changed');
  assert.deepEqual(draws, [1, 4, 2, 5, 9, 7, 10, 9, 1, 9, 0, 15, 8, 17, 7]);
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little over half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'fill', 'first', 'passes', 'rest', 'fair', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A stream of 20 tickets, in the order they arrived. Nothing says how many there will be. 5 are wanted',
    'What shipped read the first 5 lines and stopped: t01 to t05, all from hours 0 to 3. The other 15 could never be chosen',
    'the first 5 tickets fill its 5 slots',
    'Ticket 6 draws a number from 0 to 5. It is 1, under 5, so the ticket takes slot 1. Tickets 7 and 8 draw 4 and 2, and take those slots',
    'Tickets 9 to 13 draw 5, 9, 7, 10 and 9. None is under 5, so they pass', '5 in 13 for the last of these',
    'Ticket 14 draws 1 and ticket 16 draws 0, and each takes its slot. The other 5 pass. The sample is t04, t07, t08, t14 and t16, from hours 2 to 16',
    'Over 10000 seeds, every ticket is in the sample between 2425 and 2597 times: one time in four',
    'An even sample of 8 misses a label in 6044 of 10000 seeds, and 2 for each label never do']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the reservoir on show is always what the stream read so far would leave in it', () => {
  // Replaying the first `done` draws gives the slots of the scene, at every moment.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const at = scene(t);
    const held = at.slots.map((slot) => slot.ticket);
    const tagged = at.stream.filter((ticket) => ticket.tag !== null).length;
    if (tagged < k) {
      assert.deepEqual(held.filter((ticket) => ticket !== null), names(tickets.slice(0, tagged)), `filling at ${t}`);
      continue;
    }
    const read = tickets.slice(0, tagged);
    assert.deepEqual(held, names(reservoir(read, k, scripted(draws))), `after ${tagged} tickets at ${t}`);
    for (const ticket of at.stream) {
      assert.equal(ticket.held, held.includes(ticket.id));
      if (ticket.tag !== null) assert.equal(ticket.tag, ticket.held ? `slot ${held.indexOf(ticket.id)}` : (['t01', 't02', 't03', 't05', 't06'].includes(ticket.id) ? 'out' : 'pass'));
    }
  }
});

test('the tickets are read one at a time, and the one on show is named with its draw', () => {
  let previous = 0;
  const shown = [];
  for (let t = beatOf('fill').start; t < beatOf('fair').start; t += 0.05) {
    const at = scene(t);
    const tagged = at.stream.filter((ticket) => ticket.tag !== null).length;
    assert.ok(tagged >= previous && tagged - previous <= 1, `one ticket at a time at ${t}`);
    previous = tagged;
    if (at.current) {
      assert.equal(at.stream.filter((ticket) => ticket.current).length, 1);
      assert.equal(at.stream.find((ticket) => ticket.current).id, at.current.ticket);
      assert.equal(at.current.seen, tagged, 'the ticket on show is the last one read');
      if (shown[shown.length - 1] !== at.current.ticket) shown.push(at.current.ticket);
      assert.equal(at.slots.some((slot) => slot.fresh), at.current.replaces !== null, 'a slot is marked only when it has just been taken');
    }
  }
  assert.equal(previous, 20);
  assert.deepEqual(shown, names(tickets.slice(k)), 'each ticket after the fifth is on show once, in order');
  assert.deepEqual(trace.steps.filter((step) => step.replaces).map((step) => [step.seen, step.slot, step.replaces]), [[6, 1, 't02'], [7, 4, 't05'], [8, 2, 't03'], [14, 1, 't06'], [16, 0, 't01']]);
});

test('what shipped marks its five tickets before the reservoir starts, and the chart comes last', () => {
  const shipped = scene(beatOf('shipped').start + beatOf('shipped').duration - 0.01);
  assert.deepEqual(shipped.stream.map((ticket) => ticket.shipped), [1, 1, 1, 1, 1, ...Array(15).fill(0)]);
  assert.deepEqual([shipped.shippedLine, shipped.slots.filter((slot) => slot.ticket !== null).length, shipped.chart.alpha], [1, 0, 0]);
  assert.ok(shipped.stream.every((ticket) => ticket.shown && ticket.tag === null));
  const rest = scene(beatOf('rest').start + beatOf('rest').duration - 0.01);
  assert.equal(rest.chart.alpha, 0, 'the count over many seeds waits for the sample');
  const end = scene(timeline.duration);
  assert.equal(end.chart.reservoir.length, 20, 'one bar for each ticket');
  assert.deepEqual([Math.min(...end.chart.reservoir), Math.max(...end.chart.reservoir), end.chart.reservoir.reduce((sum, count) => sum + count, 0)], [2425, 2597, 50000]);
});

test('the final scene holds the sample, the chart, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.slots.map((slot) => [slot.index, slot.ticket, slot.hour, slot.fresh]), [[0, 't16', 16, false], [1, 't14', 14, false], [2, 't08', 8, false], [3, 't04', 2, false], [4, 't07', 7, false]]);
  assert.deepEqual(end.stream.filter((ticket) => ticket.held).map((ticket) => ticket.id), ['t04', 't07', 't08', 't14', 't16']);
  assert.deepEqual([end.current, end.chart.alpha, end.practice, end.k], [null, 1, 1, 5]);
  assert.deepEqual(end.practiceTrace, { perLabel: 2, samples: { access: ['t07', 't17'], billing: ['t06', 't16'], bug: ['t02', 't08'], outage: ['t14', 't19'] }, total: 8, missed: 6044 });
});

test('every sampled moment is consistent: twenty tickets, five slots, and values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.stream.length, 20);
    assert.equal(at.slots.length, 5);
    for (const value of [at.shippedLine, at.chart.alpha, at.practice, ...at.stream.map((ticket) => ticket.shipped)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.stream.filter((ticket) => ticket.held).length <= 5);
    if (at.chart.alpha > 0) assert.ok(at.slots.every((slot) => slot.ticket !== null), `at ${t}`);
    if (at.practice > 0) assert.equal(at.chart.alpha, 1, `at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});
