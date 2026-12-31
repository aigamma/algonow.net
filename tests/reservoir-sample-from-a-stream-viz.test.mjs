// The lesson animation must replay the real sample: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, firstLines, reservoir, scripted, W, H } from '../scenarios/reservoir-sample-from-a-stream/visuals/reservoirModel.js';
import { DROP, ARRIVE_FROM, LEFT, PITCH, CHIP_W, CHIP_H, STREAM_Y, SLOT_Y, SLOT_PITCH, CHART_TOP, CHART_H, SLOT_TEXT_X, ID_HALF, COLOR } from '../scenarios/reservoir-sample-from-a-stream/visuals/reservoirModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const span = (from, to) => { const out = []; for (let t = from; t <= to + 1e-9; t += 0.02) out.push(t); return out; };
const moments = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const chipX = (index) => LEFT + index * PITCH;
const slotX = (index) => LEFT + index * SLOT_PITCH;
// When the reading of a ticket after the first five begins: the first moment its draw is on show.
const startOf = (step) => { for (let t = beatOf('first').start; t < beatOf('fair').start; t += 0.005) { const at = scene(t).current; if (at && at.seen === step.seen) return t; } return Infinity; };
// The shares of a straight way from `from` to `to` that a run of texts stands at, checking each stands on that way.
const sharesOn = (items, from, to, what) => items.map((item) => {
  const share = (item.y - from[1]) / (to[1] - from[1]);
  assert.ok(within(item.x, from[0] + (to[0] - from[0]) * share, 1e-6), `${what} travels in a straight line`);
  return share;
});

test('the tickets slide in from the right one after another, in the order they arrived', () => {
  const xs = tickets.map(() => []);
  const firsts = tickets.map(() => Infinity);
  for (const t of moments(beatOf('intro'))) {
    for (const chip of drawnAt(t).rects.filter((item) => item.color === COLOR.cell && item.y === STREAM_Y && item.w === CHIP_W && item.h === CHIP_H)) {
      const index = Math.floor((chip.x - LEFT) / PITCH + 1e-9);
      assert.ok(chip.x >= chipX(index) - 1e-9 && chip.x <= chipX(index) + ARRIVE_FROM + 1e-9, `a ticket stays on its own way in, at ${t}`);
      xs[index].push(chip.x);
      firsts[index] = Math.min(firsts[index], t);
    }
  }
  xs.forEach((seen, index) => {
    rising(seen.map((x) => -x), `ticket ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], chipX(index)), `ticket ${index + 1} is seen sliding into its place`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], `ticket ${index + 1} comes after ticket ${index}`);
  });
});

test('what shipped reads its first five tickets with an amber frame that stops on the fifth, and each turns amber as the frame reaches it', () => {
  const beat = beatOf('shipped');
  const xs = new Set();
  let furthest = -1;
  for (const t of moments(beat)) {
    const at = scene(t);
    const reached = at.reader ? at.reader.at : -1;
    assert.ok(reached >= furthest - 1e-9, `the frame only moves on, at ${t}`);
    furthest = reached;
    at.stream.forEach((ticket, index) => ticket.shipped > 0.5 && assert.ok(reached >= index - 1e-9, `ticket ${index + 1} turns amber only once the frame is on it, at ${t}`));
    const amber = drawnAt(t).strokes.filter((item) => item.color === COLOR.amber && item.alpha > 0 && within(item.w, CHIP_W - 1) && item.y <= STREAM_Y + 0.5 + 1e-9 && item.y >= STREAM_Y + 0.5 - DROP - 1e-9);
    for (const item of amber) {
      assert.ok(item.x <= chipX(k - 1) + 0.5 + 1e-9, 'the frame never reads past the fifth ticket');
      xs.add(item.x.toFixed(2));
    }
  }
  assert.ok(within(furthest, k - 1) && xs.size >= 10, 'the frame is seen travelling from the first ticket to the fifth');
  assert.equal(scene(beatOf('fill').start + 0.01).reader, null, 'and what shipped reads no further');
});

test('the first five tickets fly down from the stream into their slots, and each slot drops in as its ticket comes', () => {
  for (let index = 0; index < k; index += 1) {
    const id = tickets[index][0];
    const shares = [];
    const boxes = [];
    for (const t of moments(beatOf('fill'))) {
      const drawn = drawnAt(t);
      shares.push(...sharesOn(visible(drawn).filter((item) => item.text === id && item.font.startsWith('11.5px')), [chipX(index) + CHIP_W / 2 - ID_HALF, STREAM_Y + 14], [slotX(index) + SLOT_TEXT_X, SLOT_Y + 17], id));
      const box = drawn.rects.find((item) => within(item.x, slotX(index)) && item.w === 104);
      if (box) boxes.push(box.y);
    }
    rising(shares, id);
    assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${id} is seen flying from the stream into slot ${index}`);
    rising(boxes, `slot ${index}`);
    assert.ok(distinct(boxes) >= 5 && within(boxes[boxes.length - 1], SLOT_Y), `slot ${index} drops into place`);
  }
});

test('the white frame of the ticket being read slides over from the ticket before, one ticket at a time', () => {
  for (const kind of ['first', 'passes', 'rest']) {
    const xs = [];
    for (const t of moments(beatOf(kind))) {
      const frames = drawnAt(t).strokes.filter((item) => item.color === COLOR.ink && within(item.y, STREAM_Y + 0.5) && within(item.w, CHIP_W - 1));
      if (!scene(t).current) { assert.equal(frames.length, 0, `no frame before the first ticket is read, at ${t}`); continue; }
      assert.ok(frames.length >= 1 && frames.every((item) => within(item.x, frames[0].x, 1e-6)), `one white frame in the stream, at ${t}`);
      xs.push(frames[0].x);
    }
    rising(xs, `${kind}: the frame`);
    const walked = trace.steps.filter((step) => scene(beatOf(kind).start + 0.01).current !== step && startOf(step) >= beatOf(kind).start && startOf(step) < beatOf(kind).start + beatOf(kind).duration);
    assert.equal(walked.length, { first: 3, passes: 5, rest: 7 }[kind], `${kind}: the tickets it reads`);
    const resting = new Set(xs.map((x) => (x - 0.5 - LEFT) / PITCH).filter((at) => within(at, Math.round(at), 1e-6)).map(Math.round));
    for (const step of walked) assert.ok(resting.has(step.seen - 1), `${kind}: the frame stops on ticket ${step.seen}`);
    assert.ok(distinct(xs) >= walked.length * 4, `${kind}: the frame is seen sliding between the tickets`);
  }
});

test('a ticket that draws a slot flies down into it as the one it replaces falls out; tags and the line of the draw drop in', () => {
  trace.steps.forEach((step) => {
    const begin = startOf(step);
    const index = step.seen - 1;
    const times = span(begin, begin + 0.5);
    const what = `ticket ${step.seen} (${step.ticket})`;
    const lines = [];
    const tags = [];
    const shares = [];
    const fallen = [];
    const outs = [];
    for (const t of times) {
      const texts = visible(drawnAt(t));
      const line = texts.find((item) => item.text.startsWith(`ticket ${step.seen}: a number from 0 to ${step.seen - 1} is drawn, and it is ${step.slot}`));
      if (line) lines.push(line.y);
      const tag = texts.find((item) => item.text === (step.replaces ? `slot ${step.slot}` : 'pass') && within(item.x, chipX(index) + CHIP_W / 2));
      if (tag) tags.push(tag.y);
      if (!step.replaces) continue;
      shares.push(...sharesOn(texts.filter((item) => item.text === step.ticket && item.font.startsWith('11.5px')), [chipX(index) + CHIP_W / 2 - ID_HALF, STREAM_Y + 14], [slotX(step.slot) + SLOT_TEXT_X, SLOT_Y + 17], what));
      const old = texts.find((item) => item.text === step.replaces && item.font.startsWith('11.5px'));
      if (old) { assert.ok(within(old.x, slotX(step.slot) + SLOT_TEXT_X), `${step.replaces} falls straight down out of slot ${step.slot}`); fallen.push(old); }
      const out = texts.find((item) => item.text === 'out' && within(item.x, chipX(trace.tickets.findIndex(([id]) => id === step.replaces)) + CHIP_W / 2));
      if (out) outs.push(out.y);
    }
    rising(lines, `${what}: the line of the draw`);
    assert.ok(distinct(lines) >= 5 && within(lines[lines.length - 1], SLOT_Y + 50), `${what}: the line of the draw drops into place`);
    rising(tags, `${what}: its tag`);
    assert.ok(distinct(tags) >= 5 && within(tags[tags.length - 1], STREAM_Y + 36), `${what}: its tag drops into place`);
    if (!step.replaces) return;
    rising(shares, what);
    assert.ok(distinct(shares) >= 5 && within(shares[shares.length - 1], 1), `${what} is seen flying into slot ${step.slot}`);
    rising(fallen.map((item) => item.y), `${step.replaces} falling`);
    rising(fallen.map((item) => -item.alpha), `${step.replaces} going`);
    assert.ok(distinct(fallen.map((item) => item.y)) >= 5 && within(fallen[0].y, SLOT_Y + 17, 1), `${step.replaces} is seen falling out of slot ${step.slot}`);
    rising(outs, `${step.replaces}: out`);
    assert.ok(distinct(outs) >= 5 && within(outs[outs.length - 1], STREAM_Y + 36), `${step.replaces} is marked out`);
  });
});

test('the bars of the chart grow from the baseline, amber under the first five and then green under every ticket, to the counts over ten thousand seeds', () => {
  const heights = { [COLOR.amber]: tickets.map(() => []), [COLOR.green]: tickets.map(() => []) };
  const firsts = { [COLOR.amber]: Infinity, [COLOR.green]: Infinity };
  for (const t of moments(beatOf('fair'))) {
    for (const bar of drawnAt(t).rects.filter((item) => (item.color === COLOR.amber || item.color === COLOR.green) && item.w === 13)) {
      assert.ok(within(bar.y + bar.h, CHART_TOP + CHART_H, 1e-6), 'every bar stands on the baseline');
      heights[bar.color][Math.round((bar.x - LEFT - (bar.color === COLOR.amber ? 4 : 21)) / PITCH)].push(bar.h);
      firsts[bar.color] = Math.min(firsts[bar.color], t);
    }
  }
  heights[COLOR.amber].forEach((seen, index) => {
    if (index >= k) return assert.equal(seen.length, 0, `no amber bar under ticket ${index + 1}`);
    rising(seen, `amber bar ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], CHART_H), `the amber bar under ticket ${index + 1} grows to full height`);
  });
  heights[COLOR.green].forEach((seen, index) => {
    rising(seen, `green bar ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], CHART_H * trace.counts.reservoir[index] / trace.counts.runs, 1e-6), `the green bar under ticket ${index + 1} grows to its count`);
  });
  assert.ok(firsts[COLOR.amber] < firsts[COLOR.green], 'what shipped first, then the reservoir');
});

test('the line of what shipped, the labels of the chart and the practice line drop into place', () => {
  for (const [kind, prefix, rest] of [['shipped', 'what shipped: the first', STREAM_Y + 54], ['fair', 'in how many of', CHART_TOP - 10],
    ['fair', `the first ${k}: every time`, CHART_TOP + 12], ['fair', 'every ticket: ', CHART_TOP + 30], ['practice', 'practice: ', 362]]) {
    const ys = [];
    for (const t of moments(beatOf(kind))) { const item = visible(drawnAt(t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rest), `"${prefix}" drops into place`);
  }
});
// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further streams of its own (python/fixtures/alternate-inputs.json), each traced
// by the Python suite (alternate-traces.json): fifteen tickets and a sample of three, then sixteen tickets and a sample of
// two. The tests below hold for them, and the lesson's own stream draws exactly as published.
import { frame } from './helpers/lesson-motion.mjs';

const alternateInputs = read('../scenarios/reservoir-sample-from-a-stream/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/reservoir-sample-from-a-stream/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const replayOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds),
    beatOf: (kind) => laid.beats.find((beat) => beat.kind === kind) };
};
const alternates = alternateInputs.map((input, index) => replayOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((replay) => { assert.equal(replay.error, undefined, `${replay.label} is drawn`); return replay; });
const lessonReplay = replayOf(data, "the lesson's own stream", expected);
const drawnFor = (replay, seconds) => frame(W, H, replay.scene, drawScene, seconds);
const captionsOf = (replay) => replay.timeline.beats.map((beat) => beat.caption);
const idsOf = (rows) => rows.map((row) => row[0]);
const listing = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const PREFIX = 'this stream cannot be drawn truthfully: ';
// The share of the sample each ticket gets, in words, written here apart from the model's table.
const SHARE = { 4: 'four', 5: 'five', 8: 'eight' };
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly /], ['sample', /^a sample of \S+: the captions count the slots/], ['stream', /^a stream of /],
  ['tickets', /^the ticket /], ['names', /^\S+ is in the stream twice:/], ['order', /^\S+ arrived at hour \S+, before the ticket ahead of it:/],
  ['divides', /^\d+ does not divide \d+:/], ['whole times', /^one time in \w+ of \d+ seeds is not a whole number of times:/], ['seed', /^a seed of /],
  ['draws', /^the draws are /], ['counts', /^the counts are /], ['tenth', /^a ticket is in the sample /], ['practice', /^the practice line needs /],
  ['first', /^tickets \d+ to \d+ draw [^:]*: the caption says the first of them takes a slot/], ['passes', /^tickets \d+ to \d+ draw [^:]*: the caption says none of them/],
  ['takes', /^after ticket \d+, \d+ of the \d+ draws are under /], ['passes after', /^after ticket \d+, \d+ of the \d+ draws are not under /],
  ['shipped hours', /^what shipped takes tickets from hour /], ['sample hours', /^the sample holds tickets from hour /], ['pace', /^a caption would be read at /],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
// A stream that fits by construction when its sizes do, as the Python suite's stream_of builds it: tickets a01, a02, ...
// one an hour, labeled in turn, the first three draws taking slots 0, 1 and 2 (1 and 0 when k is 2), the next five
// passing, then takesAfter takes and the rest passing, the counts as even as whole numbers allow, and a practice line of
// two for each label.
const streamOf = (n, kk, takesAfter = 2, label = null) => {
  const labels = [label || 'alpha', 'beta', 'gamma'];
  const rows = Array.from({ length: n }, (_, index) => [`a${String(index + 1).padStart(2, '0')}`, index, labels[index % 3]]);
  const drawn = Array.from({ length: Math.max(0, n - kk) }, (_, j) => (j < 3 || (j >= 8 && j < 8 + takesAfter) ? j % kk : kk + j));
  const each = Math.floor((10000 * kk) / n), more = (10000 * kk) % n;
  const counts = [...Array(more).fill(each + 1), ...Array(n - more).fill(each)];
  const samples = Object.fromEntries([...new Set(rows.map((row) => row[2]))].sort().map((name) => [name, rows.filter((row) => row[2] === name).map(([id]) => id).slice(0, 2)]));
  return { tickets: rows, k: kk, seed: 7, draws: drawn,
    counts: { runs: 10000, reservoir: counts, min: Math.min(...counts), max: Math.max(...counts), expected: more ? (10000 * kk) / n : each },
    practice: { perLabel: 2, samples, total: Object.values(samples).reduce((sum, ids) => sum + ids.length, 0), missed: 1 } };
};

const FURTHER_CAPTIONS = [
  [
    "A stream of 15 tickets, in the order they arrived. Nothing says how many there will be. 3 are wanted for a spot check.",
    "What shipped read the first 3 lines and stopped: r01 to r03, all from hours 0 to 1. The other 12 could never be chosen.",
    "A reservoir starts the same way: the first 3 tickets fill its 3 slots. But it reads on.",
    "Ticket 4 draws a number from 0 to 3. It is 0, under 3, so the ticket takes slot 0. Tickets 5 and 6 draw 2 and 1, and take those slots.",
    "Tickets 7 to 11 draw 6, 5, 6, 5 and 6. None is under 3, so they pass. A later ticket has a smaller chance to get in: 3 in 11 for the last of these.",
    "Ticket 12 draws 0 and ticket 14 draws 1, and each takes its slot. The other 2 pass. The sample is r05, r12 and r14, from hours 6 to 21.",
    "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 1928 and 2048 times: one time in five, for the first as for the last.",
    "Practice variation: keep a reservoir for each label. An even sample of 8 misses a label in 3879 of 10000 seeds, and 2 for each label never do.",
  ],
  [
    "A stream of 16 tickets, in the order they arrived. Nothing says how many there will be. 2 are wanted for a spot check.",
    "What shipped read the first 2 lines and stopped: s01 to s02, all from hours 0 to 2. The other 14 could never be chosen.",
    "A reservoir starts the same way: the first 2 tickets fill its 2 slots. But it reads on.",
    "Ticket 3 draws a number from 0 to 2. It is 0, under 2, so the ticket takes slot 0. Tickets 4 and 5 draw 1 and 0, and take those slots.",
    "Tickets 6 to 10 draw 4, 2, 4, 8 and 9. None is under 2, so they pass. A later ticket has a smaller chance to get in: 2 in 10 for the last of these.",
    "Ticket 11 draws 0, ticket 12 draws 0 and ticket 16 draws 0, and each takes its slot. The other 3 pass. The sample is s04 and s16, from hours 5 to 23.",
    "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 1186 and 1301 times: one time in eight, for the first as for the last.",
    "Practice variation: keep a reservoir for each label. An even sample of 10 misses a label in 4054 of 10000 seeds, and 3 for each label never do.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "A stream of 20 tickets, in the order they arrived. Nothing says how many there will be. 5 are wanted for a spot check.",
  "What shipped read the first 5 lines and stopped: t01 to t05, all from hours 0 to 3. The other 15 could never be chosen.",
  "A reservoir starts the same way: the first 5 tickets fill its 5 slots. But it reads on.",
  "Ticket 6 draws a number from 0 to 5. It is 1, under 5, so the ticket takes slot 1. Tickets 7 and 8 draw 4 and 2, and take those slots.",
  "Tickets 9 to 13 draw 5, 9, 7, 10 and 9. None is under 5, so they pass. A later ticket has a smaller chance to get in: 5 in 13 for the last of these.",
  "Ticket 14 draws 1 and ticket 16 draws 0, and each takes its slot. The other 5 pass. The sample is t04, t07, t08, t14 and t16, from hours 2 to 16.",
  "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 2425 and 2597 times: one time in four, for the first as for the last.",
  "Practice variation: keep a reservoir for each label. An even sample of 8 misses a label in 6044 of 10000 seeds, and 2 for each label never do.",
];
const PUBLISHED_TEXTS = [
  ["one pass over a stream, and every ticket has the same chance",28,36,"#e9edf6"],
  ["the stream, in the order the tickets arrived",28,60,"#9aa5bd"],
  ["t01",47,84,"#9aa5bd"],
  ["out",47,106,"#9aa5bd"],
  ["t02",89,84,"#9aa5bd"],
  ["out",89,106,"#9aa5bd"],
  ["t03",131,84,"#9aa5bd"],
  ["out",131,106,"#9aa5bd"],
  ["t04",173,84,"#e9edf6"],
  ["slot 3",173,106,"#62d98a"],
  ["t05",215,84,"#9aa5bd"],
  ["out",215,106,"#9aa5bd"],
  ["t06",257,84,"#9aa5bd"],
  ["out",257,106,"#9aa5bd"],
  ["t07",299,84,"#e9edf6"],
  ["slot 4",299,106,"#62d98a"],
  ["t08",341,84,"#e9edf6"],
  ["slot 2",341,106,"#62d98a"],
  ["t09",383,84,"#9aa5bd"],
  ["pass",383,106,"#9aa5bd"],
  ["t10",425,84,"#9aa5bd"],
  ["pass",425,106,"#9aa5bd"],
  ["t11",467,84,"#9aa5bd"],
  ["pass",467,106,"#9aa5bd"],
  ["t12",509,84,"#9aa5bd"],
  ["pass",509,106,"#9aa5bd"],
  ["t13",551,84,"#9aa5bd"],
  ["pass",551,106,"#9aa5bd"],
  ["t14",593,84,"#e9edf6"],
  ["slot 1",593,106,"#62d98a"],
  ["t15",635,84,"#9aa5bd"],
  ["pass",635,106,"#9aa5bd"],
  ["t16",677,84,"#e9edf6"],
  ["slot 0",677,106,"#62d98a"],
  ["t17",719,84,"#9aa5bd"],
  ["pass",719,106,"#9aa5bd"],
  ["t18",761,84,"#9aa5bd"],
  ["pass",761,106,"#9aa5bd"],
  ["t19",803,84,"#9aa5bd"],
  ["pass",803,106,"#9aa5bd"],
  ["t20",845,84,"#9aa5bd"],
  ["pass",845,106,"#9aa5bd"],
  ["what shipped: the first 5 lines, and nothing after them",28,124,"#f0b94b"],
  ["the reservoir",28,148,"#9aa5bd"],
  ["slot 0",36,175,"#9aa5bd"],
  ["t16",90,175,"#e9edf6"],
  ["slot 1",148,175,"#9aa5bd"],
  ["t14",202,175,"#e9edf6"],
  ["slot 2",260,175,"#9aa5bd"],
  ["t08",314,175,"#e9edf6"],
  ["slot 3",372,175,"#9aa5bd"],
  ["t04",426,175,"#e9edf6"],
  ["slot 4",484,175,"#9aa5bd"],
  ["t07",538,175,"#e9edf6"],
  ["in how many of 10000 samples is each ticket? what shipped in amber, the reservoir in green",28,246,"#9aa5bd"],
  ["the first 5: every time",244,268,"#f0b94b"],
  ["every ticket: 2425 to 2597 times, where 2500 is one in four",244,286,"#62d98a"],
  ["practice: a reservoir of 2 for each label keeps every label; one even sample of 8 misses one in 6044 of 10000",28,362,"#f0b94b"],
  ["a ticket in the reservoir",58,443,"#9aa5bd"],
  ["a ticket what shipped took",330,443,"#9aa5bd"],
  ["the ticket being read",620,443,"#9aa5bd"],
  ["ticket number n gets in with a chance of k in n, and may be thrown out again by a later one",28,468,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119"],
  [28,70,38,20,"#151c2b"],
  [70,70,38,20,"#151c2b"],
  [112,70,38,20,"#151c2b"],
  [154,70,38,20,"#151c2b"],
  [196,70,38,20,"#151c2b"],
  [238,70,38,20,"#151c2b"],
  [280,70,38,20,"#151c2b"],
  [322,70,38,20,"#151c2b"],
  [364,70,38,20,"#151c2b"],
  [406,70,38,20,"#151c2b"],
  [448,70,38,20,"#151c2b"],
  [490,70,38,20,"#151c2b"],
  [532,70,38,20,"#151c2b"],
  [574,70,38,20,"#151c2b"],
  [616,70,38,20,"#151c2b"],
  [658,70,38,20,"#151c2b"],
  [700,70,38,20,"#151c2b"],
  [742,70,38,20,"#151c2b"],
  [784,70,38,20,"#151c2b"],
  [826,70,38,20,"#151c2b"],
  [28,158,104,26,"#151c2b"],
  [140,158,104,26,"#151c2b"],
  [252,158,104,26,"#151c2b"],
  [364,158,104,26,"#151c2b"],
  [476,158,104,26,"#151c2b"],
  [32,256,13,74,"#f0b94b"],
  [49,311.86,13,18.14,"#62d98a"],
  [74,256,13,74,"#f0b94b"],
  [91,311.59,13,18.41,"#62d98a"],
  [116,256,13,74,"#f0b94b"],
  [133,310.78,13,19.22,"#62d98a"],
  [158,256,13,74,"#f0b94b"],
  [175,311.2,13,18.8,"#62d98a"],
  [200,256,13,74,"#f0b94b"],
  [217,311.54,13,18.46,"#62d98a"],
  [259,311.53,13,18.47,"#62d98a"],
  [301,311.71,13,18.29,"#62d98a"],
  [343,311.23,13,18.77,"#62d98a"],
  [385,310.89,13,19.11,"#62d98a"],
  [427,311.17,13,18.83,"#62d98a"],
  [469,311.66,13,18.34,"#62d98a"],
  [511,312.05,13,17.95,"#62d98a"],
  [553,311.58,13,18.42,"#62d98a"],
  [595,311.54,13,18.46,"#62d98a"],
  [637,311.68,13,18.32,"#62d98a"],
  [679,312.06,13,17.95,"#62d98a"],
  [721,311.34,13,18.66,"#62d98a"],
  [763,311.71,13,18.29,"#62d98a"],
  [805,311.06,13,18.94,"#62d98a"],
  [847,311.83,13,18.17,"#62d98a"],
];
const PUBLISHED_STROKES = [
  [28.5,70.5,37,19,"#f0b94b"],
  [70.5,70.5,37,19,"#f0b94b"],
  [112.5,70.5,37,19,"#f0b94b"],
  [154.5,70.5,37,19,"#62d98a"],
  [196.5,70.5,37,19,"#f0b94b"],
  [238.5,70.5,37,19,"#232c40"],
  [280.5,70.5,37,19,"#62d98a"],
  [322.5,70.5,37,19,"#62d98a"],
  [364.5,70.5,37,19,"#232c40"],
  [406.5,70.5,37,19,"#232c40"],
  [448.5,70.5,37,19,"#232c40"],
  [490.5,70.5,37,19,"#232c40"],
  [532.5,70.5,37,19,"#232c40"],
  [574.5,70.5,37,19,"#62d98a"],
  [616.5,70.5,37,19,"#232c40"],
  [658.5,70.5,37,19,"#62d98a"],
  [700.5,70.5,37,19,"#232c40"],
  [742.5,70.5,37,19,"#232c40"],
  [784.5,70.5,37,19,"#232c40"],
  [826.5,70.5,37,19,"#232c40"],
  [28.5,158.5,103,25,"#62d98a"],
  [140.5,158.5,103,25,"#62d98a"],
  [252.5,158.5,103,25,"#62d98a"],
  [364.5,158.5,103,25,"#62d98a"],
  [476.5,158.5,103,25,"#62d98a"],
  [28.5,432.5,21,12,"#62d98a"],
  [300.5,432.5,21,12,"#f0b94b"],
  [590.5,432.5,21,12,"#e9edf6"],
];
const PUBLISHED_PATHS = [
  ["stroke",28,330.5,868,330.5,"#232c40"],
];

test('the further inputs replay what the Python solution traces, and the reservoir of their own draws agrees', () => {
  assert.equal(alternates.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input } = replay;
    assert.deepEqual(built, replay.stored, `${replay.label}: the trace is Python's`);
    assert.deepEqual(idsOf(firstLines(input.tickets, input.k)), built.shipped.sample, `${replay.label}: what shipped`);
    assert.deepEqual(idsOf(reservoir(input.tickets, input.k, scripted(input.draws))), built.sample, `${replay.label}: the sample, slot by slot`);
    assert.deepEqual([...built.sample].sort(), built.sorted);
    // Each step read again from the draws: the ticket, how many have been seen, its draw, and the ticket it throws out.
    const slots = idsOf(input.tickets.slice(0, input.k));
    built.steps.forEach((step, index) => {
      const draw = input.draws[index];
      assert.deepEqual([step.ticket, step.seen, step.slot], [input.tickets[input.k + index][0], input.k + index + 1, draw], `${replay.label}: step ${index + 1}`);
      assert.equal(step.replaces, draw < input.k ? slots[draw] : null, `${replay.label}: step ${index + 1}`);
      if (draw < input.k) slots[draw] = step.ticket;
    });
    assert.deepEqual(slots, built.sample);
    assert.deepEqual(built.counts, input.counts, `${replay.label}: the counts are the fixture's, which the Python suite counts over ten thousand seeds`);
    assert.equal(built.counts.reservoir.reduce((sum, count) => sum + count, 0), built.counts.runs * input.k);
    assert.deepEqual(built.practice, input.practice, `${replay.label}: the practice line is the fixture's, which the Python suite checks against the practice answer`);
  }
  assert.deepEqual(alternates.map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(captionsOf(lessonReplay), PUBLISHED);
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  const round = (value) => Math.round(value * 100) / 100;
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  assert.deepEqual(end.paths.map((item) => [item.kind, ...item.box.map(round), item.color]), PUBLISHED_PATHS);
});

test("each further input is another stream than the lesson's: its size, its sample, and how its draws fall", () => {
  const features = (replay) => {
    const { trace: built, data: input } = replay;
    const rest = built.steps.slice(8);
    return { tickets: built.tickets.length, k: built.k, seed: built.seed, labels: new Set(built.tickets.map((ticket) => ticket[2])).size,
      kept: built.sample.filter((id) => built.shipped.sample.includes(id)).length, takes: rest.filter((step) => step.replaces).length,
      passes: rest.filter((step) => !step.replaces).length, sample: built.sorted.join(' '), hours: built.hours.join(' to '),
      perLabel: input.practice.perLabel, total: input.practice.total, missed: input.practice.missed };
  };
  const [own, second, third] = [lessonReplay, ...further()].map(features);
  assert.deepEqual(own, { tickets: 20, k: 5, seed: 3, labels: 4, kept: 1, takes: 2, passes: 5, sample: 't04 t07 t08 t14 t16', hours: '2 to 16', perLabel: 2, total: 8, missed: 6044 });
  assert.deepEqual(second, { tickets: 15, k: 3, seed: 1631, labels: 4, kept: 0, takes: 2, passes: 2, sample: 'r05 r12 r14', hours: '6 to 21', perLabel: 2, total: 8, missed: 3879 });
  assert.deepEqual(third, { tickets: 16, k: 2, seed: 1445, labels: 4, kept: 0, takes: 3, passes: 3, sample: 's04 s16', hours: '5 to 23', perLabel: 3, total: 10, missed: 4054 });
  const differing = (one, other) => Object.keys(one).filter((key) => one[key] !== other[key]).length;
  assert.deepEqual([differing(own, second), differing(own, third), differing(second, third)], [8, 11, 10]);
});

test('each further input states its measured results in its captions, at a reading pace', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input } = replay;
    const n = input.tickets.length, kk = input.k, draws = input.draws;
    const [intro, shipped, fill, first, passes, rest, fair, practice] = captionsOf(replay);
    assert.equal(intro, `A stream of ${n} tickets, in the order they arrived. Nothing says how many there will be. ${kk} are wanted for a spot check.`);
    // The stream is in the order of arrival, so what shipped spans the hours of its first and its last ticket.
    assert.ok(shipped.includes(`the first ${kk} lines and stopped: ${input.tickets[0][0]} to ${input.tickets[kk - 1][0]}, all from hours ${input.tickets[0][1]} to ${input.tickets[kk - 1][1]}. The other ${n - kk} could never be chosen.`), `${replay.label}: ${shipped}`);
    assert.ok(fill.includes(`the first ${kk} tickets fill its ${kk} slots`));
    assert.ok(draws.slice(0, 3).every((draw) => draw < kk) && draws[1] !== draws[2] && draws.slice(3, 8).every((draw) => draw >= kk), `${replay.label}: the walk the captions tell`);
    assert.equal(first, `Ticket ${kk + 1} draws a number from 0 to ${kk}. It is ${draws[0]}, under ${kk}, so the ticket takes slot ${draws[0]}. Tickets ${kk + 2} and ${kk + 3} draw ${draws[1]} and ${draws[2]}, and take those slots.`);
    assert.ok(passes.startsWith(`Tickets ${kk + 4} to ${kk + 8} draw ${listing(draws.slice(3, 8))}. None is under ${kk}, so they pass.`) && passes.endsWith(`${kk} in ${kk + 8} for the last of these.`));
    const taken = draws.slice(8).map((draw, index) => [kk + 9 + index, draw]).filter(([, draw]) => draw < kk);
    const sample = idsOf(reservoir(input.tickets, kk, scripted(draws))).sort();
    const hourOf = Object.fromEntries(input.tickets.map(([id, hour]) => [id, hour]));
    assert.equal(rest, `${listing(taken.map(([seen, draw], index) => `${index ? 'ticket' : 'Ticket'} ${seen} draws ${draw}`))}, and each takes its slot. The other ${draws.length - 8 - taken.length} pass. The sample is ${listing(sample)}, from hours ${Math.min(...sample.map((id) => hourOf[id]))} to ${Math.max(...sample.map((id) => hourOf[id]))}.`);
    const counts = input.counts.reservoir;
    assert.ok(fair.endsWith(`Over 10000 seeds, every ticket is in the sample between ${Math.min(...counts)} and ${Math.max(...counts)} times: one time in ${SHARE[n / kk]}, for the first as for the last.`), `${replay.label}: ${fair}`);
    assert.ok(counts.every((count) => Math.abs(count - (10000 * kk) / n) * 10 <= (10000 * kk) / n), `${replay.label}: every ticket within a tenth of its share`);
    assert.equal(practice, `Practice variation: keep a reservoir for each label. An even sample of ${input.practice.total} misses a label in ${input.practice.missed} of 10000 seeds, and ${input.practice.perLabel} for each label never do.`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption));
    }
    assert.deepEqual(built.hours, [Math.min(...sample.map((id) => hourOf[id])), Math.max(...sample.map((id) => hourOf[id]))]);
  }
});

test('each further input shows at every moment the reservoir that the stream read so far would leave', () => {
  for (const replay of further()) {
    const { trace: built, data: input } = replay;
    const out = new Set(built.steps.filter((step) => step.replaces).map((step) => step.replaces));
    for (let t = 0; t <= replay.timeline.duration; t += 0.1) {
      const at = replay.scene(t);
      const held = at.slots.map((slot) => slot.ticket);
      const tagged = at.stream.filter((ticket) => ticket.tag !== null).length;
      if (tagged < input.k) {
        assert.deepEqual(held.filter((ticket) => ticket !== null), idsOf(input.tickets.slice(0, tagged)), `${replay.label}: filling at ${t}`);
        continue;
      }
      assert.deepEqual(held, idsOf(reservoir(input.tickets.slice(0, tagged), input.k, scripted(input.draws))), `${replay.label}: after ${tagged} tickets at ${t}`);
      for (const ticket of at.stream) {
        assert.equal(ticket.held, held.includes(ticket.id));
        if (ticket.tag !== null) assert.equal(ticket.tag, ticket.held ? `slot ${held.indexOf(ticket.id)}` : (out.has(ticket.id) ? 'out' : 'pass'), `${replay.label}: ${ticket.id} at ${t}`);
      }
    }
  }
});

test('each further input reads its tickets one at a time, and shows each after its first k once, in order, with its draw', () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    let previous = 0;
    const shown = [];
    for (let t = replay.beatOf('fill').start; t < replay.beatOf('fair').start; t += 0.05) {
      const at = replay.scene(t);
      const tagged = at.stream.filter((ticket) => ticket.tag !== null).length;
      assert.ok(tagged >= previous && tagged - previous <= 1, `${replay.label}: one ticket at a time at ${t}`);
      previous = tagged;
      if (at.current) {
        assert.equal(at.stream.filter((ticket) => ticket.current).length, 1);
        assert.equal(at.stream.find((ticket) => ticket.current).id, at.current.ticket);
        assert.equal(at.current.seen, tagged, `${replay.label}: the ticket on show is the last one read`);
        if (shown.at(-1) !== at.current.ticket) shown.push(at.current.ticket);
        assert.equal(at.slots.some((slot) => slot.fresh), at.current.replaces !== null, `${replay.label}: a slot is marked only when it has just been taken`);
      }
    }
    assert.equal(previous, built.tickets.length);
    assert.deepEqual(shown, idsOf(built.tickets.slice(built.k)), `${replay.label}: each ticket after the first ${built.k} is on show once, in order`);
  }
});

test('each further input keeps the published timeline, and every sampled moment is consistent: its tickets, its slots, and values in range', () => {
  const kindsOf = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of further()) {
    assert.deepEqual(kindsOf(replay), kindsOf(lessonReplay), `${replay.label}: the same eight steps, as long as the lesson's`);
    const n = replay.trace.tickets.length, kk = replay.trace.k;
    for (let t = 0; t <= replay.timeline.duration; t += 0.2) {
      const at = replay.scene(t);
      assert.ok(at.caption.length > 20);
      assert.deepEqual([at.stream.length, at.slots.length], [n, kk], `${replay.label} at ${t}`);
      for (const value of [at.shippedLine, at.chart.alpha, at.practice, ...at.stream.map((ticket) => ticket.shipped)]) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t}`);
      assert.ok(at.stream.filter((ticket) => ticket.held).length <= kk);
      if (at.chart.alpha > 0) assert.ok(at.slots.every((slot) => slot.ticket !== null), `${replay.label}: the chart waits for the sample, at ${t}`);
      if (at.practice > 0) assert.equal(at.chart.alpha, 1, `${replay.label} at ${t}`);
    }
  }
});

test('each further input slides its tickets in, reads what shipped with an amber frame that stops on its last, and flies its first tickets into their slots', () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const kk = built.k;
    const drawn = (t) => drawnFor(replay, t);
    const xs = built.tickets.map(() => []);
    const firsts = built.tickets.map(() => Infinity);
    for (const t of moments(replay.beatOf('intro'))) {
      for (const chip of drawn(t).rects.filter((item) => item.color === COLOR.cell && item.y === STREAM_Y && item.w === CHIP_W && item.h === CHIP_H)) {
        const index = Math.floor((chip.x - LEFT) / PITCH + 1e-9);
        assert.ok(chip.x >= chipX(index) - 1e-9 && chip.x <= chipX(index) + ARRIVE_FROM + 1e-9, `${replay.label}: a ticket stays on its own way in, at ${t}`);
        xs[index].push(chip.x);
        firsts[index] = Math.min(firsts[index], t);
      }
    }
    xs.forEach((seen, index) => {
      rising(seen.map((x) => -x), `${replay.label}: ticket ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), chipX(index)), `${replay.label}: ticket ${index + 1} is seen sliding into its place`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${replay.label}: ticket ${index + 1} comes after ticket ${index}`);
    });
    let furthest = -1;
    const frames = new Set();
    for (const t of moments(replay.beatOf('shipped'))) {
      const at = replay.scene(t);
      const reached = at.reader ? at.reader.at : -1;
      assert.ok(reached >= furthest - 1e-9, `${replay.label}: the frame only moves on, at ${t}`);
      furthest = reached;
      at.stream.forEach((ticket, index) => ticket.shipped > 0.5 && assert.ok(reached >= index - 1e-9, `${replay.label}: ticket ${index + 1} turns amber only once the frame is on it`));
      const amber = drawn(t).strokes.filter((item) => item.color === COLOR.amber && item.alpha > 0 && within(item.w, CHIP_W - 1) && item.y <= STREAM_Y + 0.5 + 1e-9 && item.y >= STREAM_Y + 0.5 - DROP - 1e-9);
      for (const item of amber) {
        assert.ok(item.x <= chipX(kk - 1) + 0.5 + 1e-9, `${replay.label}: the frame never reads past ticket ${kk}`);
        frames.add(item.x.toFixed(2));
      }
    }
    assert.ok(within(furthest, kk - 1) && frames.size >= 10, `${replay.label}: the frame is seen travelling from the first ticket to ticket ${kk}`);
    assert.equal(replay.scene(replay.beatOf('fill').start + 0.01).reader, null, `${replay.label}: and what shipped reads no further`);
    for (let index = 0; index < kk; index += 1) {
      const id = built.tickets[index][0];
      const shares = [];
      const boxes = [];
      for (const t of moments(replay.beatOf('fill'))) {
        const out = drawn(t);
        shares.push(...sharesOn(visible(out).filter((item) => item.text === id && item.font.startsWith('11.5px')), [chipX(index) + CHIP_W / 2 - ID_HALF, STREAM_Y + 14], [slotX(index) + SLOT_TEXT_X, SLOT_Y + 17], id));
        const box = out.rects.find((item) => within(item.x, slotX(index)) && item.w === 104);
        if (box) boxes.push(box.y);
      }
      rising(shares, id);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares.at(-1), 1), `${replay.label}: ${id} is seen flying from the stream into slot ${index}`);
      rising(boxes, `${replay.label}: slot ${index}`);
      assert.ok(distinct(boxes) >= 5 && within(boxes.at(-1), SLOT_Y), `${replay.label}: slot ${index} drops into place`);
    }
  }
});

test('each further input walks the white frame over its tickets, flies each taker into its slot as the one it replaces falls out, and drops in each tag and line', () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const drawn = (t) => drawnFor(replay, t);
    const readingOf = (step) => { for (let t = replay.beatOf('first').start; t < replay.beatOf('fair').start; t += 0.005) { const at = replay.scene(t).current; if (at && at.seen === step.seen) return t; } return Infinity; };
    for (const kind of ['first', 'passes', 'rest']) {
      const beat = replay.beatOf(kind);
      const xs = [];
      for (const t of moments(beat)) {
        const frames = drawn(t).strokes.filter((item) => item.color === COLOR.ink && within(item.y, STREAM_Y + 0.5) && within(item.w, CHIP_W - 1));
        if (!replay.scene(t).current) { assert.equal(frames.length, 0, `${replay.label}: no frame before the first ticket is read, at ${t}`); continue; }
        assert.ok(frames.length >= 1 && frames.every((item) => within(item.x, frames[0].x, 1e-6)), `${replay.label}: one white frame in the stream, at ${t}`);
        xs.push(frames[0].x);
      }
      rising(xs, `${replay.label}, ${kind}: the frame`);
      const walked = built.steps.filter((step) => replay.scene(beat.start + 0.01).current !== step && readingOf(step) >= beat.start && readingOf(step) < beat.start + beat.duration);
      assert.equal(walked.length, { first: 3, passes: 5, rest: built.steps.length - 8 }[kind], `${replay.label}, ${kind}: the tickets it reads`);
      const resting = new Set(xs.map((x) => (x - 0.5 - LEFT) / PITCH).filter((at) => within(at, Math.round(at), 1e-6)).map(Math.round));
      for (const step of walked) assert.ok(resting.has(step.seen - 1), `${replay.label}, ${kind}: the frame stops on ticket ${step.seen}`);
      assert.ok(distinct(xs) >= walked.length * 4, `${replay.label}, ${kind}: the frame is seen sliding between the tickets`);
    }
    built.steps.forEach((step) => {
      const begin = readingOf(step);
      const index = step.seen - 1;
      const what = `${replay.label}: ticket ${step.seen} (${step.ticket})`;
      const lines = [];
      const tags = [];
      const shares = [];
      const fallen = [];
      const outs = [];
      for (const t of span(begin, begin + 0.5)) {
        const texts = visible(drawn(t));
        const line = texts.find((item) => item.text.startsWith(`ticket ${step.seen}: a number from 0 to ${step.seen - 1} is drawn, and it is ${step.slot}`));
        if (line) lines.push(line.y);
        const tag = texts.find((item) => item.text === (step.replaces ? `slot ${step.slot}` : 'pass') && within(item.x, chipX(index) + CHIP_W / 2));
        if (tag) tags.push(tag.y);
        if (!step.replaces) continue;
        shares.push(...sharesOn(texts.filter((item) => item.text === step.ticket && item.font.startsWith('11.5px')), [chipX(index) + CHIP_W / 2 - ID_HALF, STREAM_Y + 14], [slotX(step.slot) + SLOT_TEXT_X, SLOT_Y + 17], what));
        const old = texts.find((item) => item.text === step.replaces && item.font.startsWith('11.5px'));
        if (old) { assert.ok(within(old.x, slotX(step.slot) + SLOT_TEXT_X), `${step.replaces} falls straight down out of slot ${step.slot}`); fallen.push(old); }
        const out = texts.find((item) => item.text === 'out' && within(item.x, chipX(built.tickets.findIndex(([id]) => id === step.replaces)) + CHIP_W / 2));
        if (out) outs.push(out.y);
      }
      rising(lines, `${what}: the line of the draw`);
      assert.ok(distinct(lines) >= 5 && within(lines.at(-1), SLOT_Y + 50), `${what}: the line of the draw drops into place`);
      rising(tags, `${what}: its tag`);
      assert.ok(distinct(tags) >= 5 && within(tags.at(-1), STREAM_Y + 36), `${what}: its tag drops into place`);
      if (!step.replaces) return;
      rising(shares, what);
      assert.ok(distinct(shares) >= 5 && within(shares.at(-1), 1), `${what} is seen flying into slot ${step.slot}`);
      rising(fallen.map((item) => item.y), `${step.replaces} falling`);
      rising(fallen.map((item) => -item.alpha), `${step.replaces} going`);
      assert.ok(distinct(fallen.map((item) => item.y)) >= 5 && within(fallen[0].y, SLOT_Y + 17, 1), `${what}: ${step.replaces} is seen falling out of slot ${step.slot}`);
      rising(outs, `${step.replaces}: out`);
      assert.ok(distinct(outs) >= 5 && within(outs.at(-1), STREAM_Y + 36), `${what}: ${step.replaces} is marked out`);
    });
  }
});

test('each further input grows its bars from the baseline to its counts, amber under its first tickets and then green under all, and drops its labels into place', () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const kk = built.k;
    const heights = { [COLOR.amber]: built.tickets.map(() => []), [COLOR.green]: built.tickets.map(() => []) };
    const firsts = { [COLOR.amber]: Infinity, [COLOR.green]: Infinity };
    for (const t of moments(replay.beatOf('fair'))) {
      for (const bar of drawnFor(replay, t).rects.filter((item) => (item.color === COLOR.amber || item.color === COLOR.green) && item.w === 13)) {
        assert.ok(within(bar.y + bar.h, CHART_TOP + CHART_H, 1e-6), `${replay.label}: every bar stands on the baseline`);
        heights[bar.color][Math.round((bar.x - LEFT - (bar.color === COLOR.amber ? 4 : 21)) / PITCH)].push(bar.h);
        firsts[bar.color] = Math.min(firsts[bar.color], t);
      }
    }
    heights[COLOR.amber].forEach((seen, index) => {
      if (index >= kk) return assert.equal(seen.length, 0, `${replay.label}: no amber bar under ticket ${index + 1}`);
      rising(seen, `amber bar ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), CHART_H), `${replay.label}: the amber bar under ticket ${index + 1} grows to full height`);
    });
    heights[COLOR.green].forEach((seen, index) => {
      rising(seen, `green bar ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), CHART_H * built.counts.reservoir[index] / built.counts.runs, 1e-6), `${replay.label}: the green bar under ticket ${index + 1} grows to its count`);
    });
    assert.ok(firsts[COLOR.amber] < firsts[COLOR.green], `${replay.label}: what shipped first, then the reservoir`);
    for (const [kind, prefix, rest] of [['shipped', 'what shipped: the first', STREAM_Y + 54], ['fair', 'in how many of', CHART_TOP - 10],
      ['fair', `the first ${kk}: every time`, CHART_TOP + 12], ['fair', 'every ticket: ', CHART_TOP + 30], ['practice', 'practice: ', 362]]) {
      const ys = [];
      for (const t of moments(replay.beatOf(kind))) { const item = visible(drawnFor(replay, t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
      rising(ys, prefix);
      assert.ok(distinct(ys) >= 5 && within(ys.at(-1), rest), `${replay.label}: "${prefix}" drops into place`);
    }
  }
});

test('each further input finishes on its sample, its chart and its practice line, every text in its place, on the canvas and apart', () => {
  for (const replay of further()) {
    const { trace: built, data: input } = replay;
    const n = built.tickets.length, kk = built.k;
    const end = replay.scene(replay.timeline.duration);
    const hourOf = Object.fromEntries(built.tickets.map(([id, hour]) => [id, hour]));
    assert.equal(end.finished, true);
    assert.deepEqual(end.slots.map((slot) => [slot.index, slot.ticket, slot.hour, slot.fresh]), built.sample.map((id, index) => [index, id, hourOf[id], false]));
    assert.deepEqual(end.stream.filter((ticket) => ticket.held).map((ticket) => ticket.id), built.sorted);
    assert.deepEqual([end.current, end.chart.alpha, end.practice, end.k], [null, 1, 1, kk]);
    assert.deepEqual(end.practiceTrace, input.practice);
    // Every text of the finished picture where it stands: the title and the key as in the lesson's own, the tickets of this
    // stream and their tags, its slots, and the labels of the chart beside the bars of what shipped.
    const out = new Set(built.steps.filter((step) => step.replaces).map((step) => step.replaces));
    const wanted = [
      ['one pass over a stream, and every ticket has the same chance', LEFT, 36], ['the stream, in the order the tickets arrived', LEFT, STREAM_Y - 10],
      ...built.tickets.flatMap(([id], index) => [[id, chipX(index) + CHIP_W / 2, STREAM_Y + 14],
        [built.sample.includes(id) ? `slot ${built.sample.indexOf(id)}` : (out.has(id) ? 'out' : 'pass'), chipX(index) + CHIP_W / 2, STREAM_Y + 36]]),
      [`what shipped: the first ${kk} lines, and nothing after them`, LEFT, STREAM_Y + 54], ['the reservoir', LEFT, SLOT_Y - 10],
      ...built.sample.flatMap((id, index) => [[`slot ${index}`, slotX(index) + 8, SLOT_Y + 17], [id, slotX(index) + SLOT_TEXT_X, SLOT_Y + 17]]),
      ['in how many of 10000 samples is each ticket? what shipped in amber, the reservoir in green', LEFT, CHART_TOP - 10],
      [`the first ${kk}: every time`, LEFT + kk * PITCH + 6, CHART_TOP + 12],
      [`every ticket: ${built.counts.min} to ${built.counts.max} times, where ${built.counts.expected} is one in ${SHARE[n / kk]}`, LEFT + kk * PITCH + 6, CHART_TOP + 30],
      [`practice: a reservoir of ${input.practice.perLabel} for each label keeps every label; one even sample of ${input.practice.total} misses one in ${input.practice.missed} of 10000`, LEFT, 362],
      ['a ticket in the reservoir', LEFT + 30, 443], ['a ticket what shipped took', 330, 443], ['the ticket being read', 620, 443],
      ['ticket number n gets in with a chance of k in n, and may be thrown out again by a later one', LEFT, 468],
    ];
    const texts = drawnFor(replay, replay.timeline.duration).texts;
    const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();
    assert.deepEqual(sorted(texts.map((item) => [item.text, item.x, item.y])), sorted(wanted), `${replay.label}: the texts of the finished picture`);
    const boxes = texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of boxes) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${replay.label}: ${box.text} on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${replay.label}: "${one.text}" and "${other.text}" do not touch`)));
    // The frame of each ticket says what became of it, as the key reads: green in the reservoir, amber what shipped took.
    const picture = drawnFor(replay, replay.timeline.duration);
    const chips = picture.strokes.filter((item) => within(item.y, STREAM_Y + 0.5) && within(item.w, CHIP_W - 1));
    assert.deepEqual(chips.map((item) => [item.x, item.color]), built.tickets.map(([id], index) => [chipX(index) + 0.5, built.sample.includes(id) ? COLOR.green : (index < kk ? COLOR.amber : COLOR.line)]), `${replay.label}: the frames of the tickets`);
    // The baseline of the chart runs under this stream's tickets, and no further.
    assert.deepEqual(picture.paths.map((item) => [item.kind, ...item.box, item.color]), [['stroke', LEFT, CHART_TOP + CHART_H + 0.5, LEFT + n * PITCH, CHART_TOP + CHART_H + 0.5, COLOR.line]], `${replay.label}: the baseline`);
    // At every moment each text is on the canvas, and at the end of each step, when nothing is moving, the texts stand apart.
    for (let t = 0; t <= replay.timeline.duration; t += 0.1) {
      for (const box of visible(drawnFor(replay, t)).map(boxOf)) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${replay.label} at ${t}: ${box.text} on the canvas`);
    }
    for (const beat of replay.timeline.beats) {
      const still = visible(drawnFor(replay, beat.start + beat.duration - 0.01)).map(boxOf);
      still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${replay.label}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    }
  }
});

const LIMIT_CASES = (() => {
  const own = data;
  const [fifteen, sixteen] = alternateInputs;
  const but = (base, changes) => ({ ...structuredClone(base), ...changes });
  const without = (base, name) => Object.fromEntries(Object.entries(structuredClone(base)).filter(([key]) => key !== name));
  const withTickets = (base, change) => { const copy = structuredClone(base); change(copy.tickets); return copy; };
  const withCounts = (base, changes) => { const copy = structuredClone(base); Object.assign(copy.counts, changes); return copy; };
  const withPractice = (base, changes) => { const copy = structuredClone(base); Object.assign(copy.practice, structuredClone(changes)); return copy; };
  const withSample = (base, label, sample) => withPractice(base, { samples: { ...base.practice.samples, [label]: sample } });
  const setAt = (index, field, value) => (rows) => { rows[index][field] = value; };
  const countsOf = (values) => ({ runs: 10000, reservoir: values, min: Math.min(...values), max: Math.max(...values), expected: 2500 });
  // The practice line of a reservoir of perLabel for each label: the first ones of each label, in order.
  const kept = (base, perLabel) => {
    const labels = [...new Set(base.tickets.map((ticket) => ticket[2]))].sort();
    const samples = Object.fromEntries(labels.map((label) => [label, base.tickets.filter((ticket) => ticket[2] === label).map(([id]) => id).sort().slice(0, perLabel)]));
    return withPractice(base, { perLabel, samples, total: Object.values(samples).reduce((sum, ids) => sum + ids.length, 0) });
  };
  const labeled = (base, labelOf) => { const copy = structuredClone(base); copy.tickets.forEach((ticket, index) => { ticket[2] = labelOf(index); }); return copy; };
  const hoursFrom = (first, last, hour) => (rows) => { rows.slice(first, last + 1).forEach((row) => { row[1] = hour; }); };
  const ownDraws = own.draws;
  const oneLabel = labeled(own, () => 'billing');
  const zeroOne = labeled(own, (index) => String(index % 2));
  const counts = own.counts.reservoir;
  return [
    ["the lesson's stream", own],
    ['the stream of fifteen', fifteen],
    ['the stream of sixteen', sixteen],
    ['sixteen tickets and four slots', streamOf(16, 4)],
    ['a label of many words', streamOf(16, 4, 2, 'Billing, then escalated')],
    ['a name in capitals', withTickets(own, setAt(3, 0, 'T04'))],
    ['a sample written 5.0', but(own, { k: 5.0 })],
    ['a draw at the top of its range', but(own, { draws: [...ownDraws.slice(0, 3), 8, ...ownDraws.slice(4)] })],
    ['the first two draws alike', but(own, { draws: [4, ...ownDraws.slice(1)] })],
    ['counts a tenth away on either side', but(own, { counts: countsOf([2750, 2250, ...Array(18).fill(2500)]) })],
    ['a practice line missed once', withPractice(own, { missed: 1 })],
    ['a practice line missed every time', withPractice(own, { missed: 10000 })],
    ['one ticket for each label', kept(own, 1)],
    ['a reservoir of 7 for each label, whose 18 an even sample can take and still miss a label', kept(own, 7)],
    ['an input without its practice line', without(own, 'practice')],
    ['an input with a key more', but(own, { wanted: 5 })],
    ['an input with a key renamed', { ...without(own, 'seed'), seeds: 3 }],
    ['a list for the input', [own]],
    ['no input at all', null],
    ['a sample of 1', but(own, { k: 1 })],
    ['a sample of 7', but(own, { k: 7 })],
    ['a sample of 5 as text', but(own, { k: '5' })],
    ['a stream of 14 for a sample of 3', streamOf(14, 3)],
    ['a stream of 20 for a sample of 4', streamOf(20, 4)],
    ['a stream of 21 for a sample of 6', streamOf(21, 6)],
    ['tickets as text', but(own, { tickets: 't01,t02,t03,t04,t05,' })],
    ['a name of four letters', withTickets(own, setAt(3, 0, 't004'))],
    ['a name of two letters', withTickets(own, setAt(3, 0, 't4'))],
    ['a name with a space', withTickets(own, setAt(3, 0, 't 4'))],
    ['a name that is a number', withTickets(own, setAt(3, 0, 404))],
    ['an hour of 24', withTickets(own, setAt(19, 1, 24))],
    ['an hour of -1', withTickets(own, setAt(0, 1, -1))],
    ['an hour and a half', withTickets(own, setAt(5, 1, 5.5))],
    ['an hour as text', withTickets(own, setAt(5, 1, String(own.tickets[5][1])))],
    ['an empty label', withTickets(own, setAt(6, 2, ''))],
    ['a label that is a number', withTickets(own, setAt(2, 2, 7))],
    ['a ticket of two fields', withTickets(own, (rows) => { rows[7] = rows[7].slice(0, 2); })],
    ['a ticket of four fields', withTickets(own, (rows) => { rows[7] = [...rows[7], 'urgent']; })],
    ['a ticket written as an object', withTickets(own, (rows) => { rows[7] = { 0: rows[7][0], 1: rows[7][1], 2: rows[7][2], length: 3 }; })],
    ['a ticket twice', withTickets(own, setAt(2, 0, 't01'))],
    ['a ticket before the one ahead of it', withTickets(own, setAt(3, 1, 0))],
    ['a sample of 3 from 16 tickets', streamOf(16, 3)],
    ['a sample of 3 from 18 tickets', streamOf(18, 3)],
    ['a sample of 6 from 18 tickets', streamOf(18, 6)],
    ['a seed as text', but(own, { seed: '3' })],
    ['a seed of 1.5', but(own, { seed: 1.5 })],
    ['a draw too few', but(own, { draws: ownDraws.slice(0, -1) })],
    ['a draw too many', but(own, { draws: [...ownDraws, 0] })],
    ['a draw one past its range', but(own, { draws: [...ownDraws.slice(0, 3), 9, ...ownDraws.slice(4)] })],
    ['a draw of -1', but(own, { draws: [...ownDraws.slice(0, -1), -1] })],
    ['a draw as text', but(own, { draws: [...ownDraws.slice(0, -1), '7'] })],
    ['a draw of half a slot', but(own, { draws: [...ownDraws.slice(0, -1), 7.5] })],
    ['the draws as text', but(own, { draws: '1'.repeat(15) })],
    ['counts over 9999 seeds', withCounts(own, { runs: 9999 })],
    ['counts without their least', but(own, { counts: without(own.counts, 'min') })],
    ['counts with a key more', withCounts(own, { seeds: 10000 })],
    ['a count too few', withCounts(own, { reservoir: counts.slice(0, -1) })],
    ['nineteen counts that add up', but(own, { counts: countsOf([...Array(11).fill(2632), ...Array(8).fill(2631)]) })],
    ['twenty-one counts that add up', but(own, { counts: countsOf([...Array(20).fill(2381), 2380]) })],
    ['the counts of each ticket as text', withCounts(own, { reservoir: '2500'.repeat(5) })],
    ['a count below zero', but(own, { counts: countsOf([-1, 5001, ...Array(18).fill(2500)]) })],
    ['a count of half a ticket', but(own, { counts: countsOf([2500.5, 2499.5, ...Array(18).fill(2500)]) })],
    ['counts that add up to one more', withCounts(own, { reservoir: [counts[0] + 1, ...counts.slice(1)] })],
    ['counts that add up to one less', withCounts(own, { reservoir: [counts[0] - 1, ...counts.slice(1)] })],
    ['a least count that is not the least', withCounts(own, { min: own.counts.min - 1 })],
    ['a most count that is not the most', withCounts(own, { max: own.counts.max + 1 })],
    ['an expected count of 2501', withCounts(own, { expected: 2501 })],
    ['a count more than a tenth above', but(own, { counts: countsOf([2751, 2375, 2374, ...Array(17).fill(2500)]) })],
    ['a count more than a tenth below', but(own, { counts: countsOf([2249, 2626, 2625, ...Array(17).fill(2500)]) })],
    ['a practice line without its total', but(own, { practice: without(own.practice, 'total') })],
    ['a practice line with a key more', withPractice(own, { seed: 3 })],
    ['a reservoir for each label written as text', withPractice(own, { perLabel: '2' })],
    ['no ticket for each label', kept(own, 0)],
    ['a label without its sample', withPractice(own, { samples: without(own.practice.samples, 'outage'), total: 6 })],
    ['a sample for a label the stream does not have', withSample(own, 'spam', [])],
    ['the sample of a label as text', withSample(own, 'access', 't7')],
    ['a sample one short', withPractice(withSample(own, 'bug', ['t02']), { total: 7 })],
    ['a sample one long', withPractice(withSample(own, 'bug', ['t02', 't05', 't08']), { total: 9 })],
    ['a sample with a ticket of another label', withSample(own, 'access', ['t07', 't08'])],
    ['a sample out of order', withSample(own, 'bug', ['t08', 't02'])],
    ['a sample with a ticket twice', withSample(own, 'bug', ['t02', 't02'])],
    ['a total of one more', withPractice(own, { total: 9 })],
    ['a total of one less', withPractice(own, { total: 7 })],
    ['a reservoir of 8 for each label, whose 19 no even sample can take and miss a label', kept(own, 8)],
    ['a stream of one label', withPractice(oneLabel, { samples: { billing: ['t01', 't02'] }, total: 2 })],
    ['the samples as a list, for labels named 0 and 1', withPractice(zeroOne, { samples: [['t01', 't03'], ['t02', 't04']], total: 4 })],
    ['a practice line never missed', withPractice(own, { missed: 0 })],
    ['missed in more seeds than were run', withPractice(own, { missed: 10001 })],
    ['the seeds missed as text', withPractice(own, { missed: '6044' })],
    ['several limits at once', withPractice(withTickets(but(own, { seed: '3' }), (rows) => { setAt(1, 0, 't01')(rows); setAt(3, 1, 0)(rows); }), { missed: 0 })],
    ['a first draw not under the sample', but(own, { draws: [5, ...ownDraws.slice(1)] })],
    ['the next two draws alike', but(own, { draws: [...ownDraws.slice(0, 2), 4, ...ownDraws.slice(3)] })],
    ['a draw under the sample among those that pass', but(own, { draws: [...ownDraws.slice(0, 4), 4, ...ownDraws.slice(5)] })],
    ['one take after them', but(own, { draws: [...ownDraws.slice(0, 10), 8, ...ownDraws.slice(11)] })],
    ['one pass after them', but(own, { draws: [...ownDraws.slice(0, 8), 1, 2, 0, 3, 4, 1, 7] })],
    ['a walk that breaks twice', but(own, { draws: [5, ...ownDraws.slice(1, 4), 4, ...ownDraws.slice(5)] })],
    ['what shipped from one hour', withTickets(own, hoursFrom(0, 4, 0))],
    ['a sample from one hour', withTickets(own, hoursFrom(3, 15, 2))],
  ];
})();

// What the model says of each stream at an edge it refuses, word for word; the streams at an edge it draws are not here.
const REFUSALS = {
  "an input without its practice line":
    "the input is an object of exactly tickets, k, seed, draws, counts and practice",
  "an input with a key more":
    "the input is an object of exactly tickets, k, seed, draws, counts and practice",
  "an input with a key renamed":
    "the input is an object of exactly tickets, k, seed, draws, counts and practice",
  "a list for the input":
    "the input is an object of exactly tickets, k, seed, draws, counts and practice",
  "no input at all":
    "the input is an object of exactly tickets, k, seed, draws, counts and practice",
  "a sample of 1":
    "a sample of 1: the captions count the slots in the plural, so a sample is a whole number from 2, and the ticket of a seventh slot would still be flying down 3.75 s into the fill's 3.6 s, so at most 6",
  "a sample of 7":
    "a sample of 7: the captions count the slots in the plural, so a sample is a whole number from 2, and the ticket of a seventh slot would still be flying down 3.75 s into the fill's 3.6 s, so at most 6",
  "a sample of 5 as text":
    "a sample of \"5\": the captions count the slots in the plural, so a sample is a whole number from 2, and the ticket of a seventh slot would still be flying down 3.75 s into the fill's 3.6 s, so at most 6",
  "a stream of 14 for a sample of 3":
    "a stream of 14 tickets for a sample of 3: after the first 3 the walk shows 3 that take slots, 5 that pass and at least 4 more, two that take and two that pass, so at least 15; its last step reads at most 7 before it ends, and 20 chips fill the width, so at most 18",
  "a stream of 20 for a sample of 4":
    "a stream of 20 tickets for a sample of 4: after the first 4 the walk shows 3 that take slots, 5 that pass and at least 4 more, two that take and two that pass, so at least 16; its last step reads at most 7 before it ends, and 20 chips fill the width, so at most 19",
  "a stream of 21 for a sample of 6":
    "a stream of 21 tickets for a sample of 6: after the first 6 the walk shows 3 that take slots, 5 that pass and at least 4 more, two that take and two that pass, so at least 18; its last step reads at most 7 before it ends, and 20 chips fill the width, so at most 20",
  "tickets as text":
    "a stream of \"t01,t02,t03,t04,t05,\" tickets for a sample of 5: after the first 5 the walk shows 3 that take slots, 5 that pass and at least 4 more, two that take and two that pass, so at least 17; its last step reads at most 7 before it ends, and 20 chips fill the width, so at most 20",
  "a name of four letters":
    "the ticket [\"t004\",2,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a name of two letters":
    "the ticket [\"t4\",2,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a name with a space":
    "the ticket [\"t 4\",2,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a name that is a number":
    "the ticket [404,2,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "an hour of 24":
    "the ticket [\"t20\",24,\"bug\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "an hour of -1":
    "the ticket [\"t01\",-1,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "an hour and a half":
    "the ticket [\"t06\",5.5,\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "an hour as text":
    "the ticket [\"t06\",\"5\",\"billing\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "an empty label":
    "the ticket [\"t07\",7,\"\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a label that is a number":
    "the ticket [\"t03\",1,7]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a ticket of two fields":
    "the ticket [\"t08\",8]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a ticket of four fields":
    "the ticket [\"t08\",8,\"bug\",\"urgent\"]: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a ticket written as an object":
    "the ticket {\"0\":\"t08\",\"1\":8,\"2\":\"bug\",\"length\":3}: a ticket is a name of three letters or digits, which its chip of 38 px holds and its flight to a slot starts from, the hour of the day it arrived, a whole number from 0 to 23, and the label it was filed under, which is text and not empty",
  "a ticket twice":
    "t01 is in the stream twice: the captions and the slots tell the tickets apart by name",
  "a ticket before the one ahead of it":
    "t04 arrived at hour 0, before the ticket ahead of it: the stream is in the order the tickets arrived",
  "a sample of 3 from 16 tickets":
    "3 does not divide 16: the chart and the captions say each ticket is chosen one time in so many, which needs a stream that is a whole number of samples long",
  "a sample of 3 from 18 tickets":
    "one time in six of 10000 seeds is not a whole number of times: the label of the chart states it as one",
  "a sample of 6 from 18 tickets":
    "one time in three of 10000 seeds is not a whole number of times: the label of the chart states it as one",
  "a seed as text":
    "a seed of \"3\": the seed of the generator is a whole number",
  "a seed of 1.5":
    "a seed of 1.5: the seed of the generator is a whole number",
  "a draw too few":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "a draw too many":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "a draw one past its range":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "a draw of -1":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "a draw as text":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "a draw of half a slot":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "the draws as text":
    "the draws are 15 whole numbers, one for each ticket after the first 5, each from 0 to one less than the number of tickets seen",
  "counts over 9999 seeds":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "counts without their least":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "counts with a key more":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a count too few":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "nineteen counts that add up":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "twenty-one counts that add up":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "the counts of each ticket as text":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a count below zero":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a count of half a ticket":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "counts that add up to one more":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "counts that add up to one less":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a least count that is not the least":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a most count that is not the most":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "an expected count of 2501":
    "the counts are how often each of the 20 tickets is in the sample over 10000 seeds, 50000 in all, with the least of them, the most, and 2500, one time in four",
  "a count more than a tenth above":
    "a ticket is in the sample 2751 times, more than a tenth away from 2500: the caption says every ticket is chosen one time in four, for the first as for the last",
  "a count more than a tenth below":
    "a ticket is in the sample 2249 times, more than a tenth away from 2500: the caption says every ticket is chosen one time in four, for the first as for the last",
  "a practice line without its total":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a practice line with a key more":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a reservoir for each label written as text":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "no ticket for each label":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a label without its sample":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample for a label the stream does not have":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "the sample of a label as text":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample one short":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample one long":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample with a ticket of another label":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample out of order":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a sample with a ticket twice":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a total of one more":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a total of one less":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a reservoir of 8 for each label, whose 19 no even sample can take and miss a label":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a stream of one label":
    "the practice line needs a reservoir of at least 1 for each label, billing, each holding that many of the label's own tickets in order, or all of them; their total, at most 0, the 20 tickets less the 20 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "the samples as a list, for labels named 0 and 1":
    "the practice line needs a reservoir of at least 1 for each label, 0, 1, each holding that many of the label's own tickets in order, or all of them; their total, at most 10, the 20 tickets less the 10 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "a practice line never missed":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "missed in more seeds than were run":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "the seeds missed as text":
    "the practice line needs a reservoir of at least 1 for each label, access, billing, bug, outage, each holding that many of the label's own tickets in order, or all of them; their total, at most 18, the 20 tickets less the 2 of the smallest label, as an even sample of more could never miss a label; and the seeds out of 10000 in which an even sample of that total misses one, at least one, as the caption says it does",
  "several limits at once":
    "t01 is in the stream twice: the captions and the slots tell the tickets apart by name",
  "a first draw not under the sample":
    "tickets 6 to 8 draw 5, 4, 2: the caption says the first of them takes a slot and the next two take those slots, which needs three draws under 5, the last two different",
  "the next two draws alike":
    "tickets 6 to 8 draw 1, 4, 4: the caption says the first of them takes a slot and the next two take those slots, which needs three draws under 5, the last two different",
  "a draw under the sample among those that pass":
    "tickets 9 to 13 draw 5, 4, 7, 10, 9: the caption says none of them is under 5",
  "one take after them":
    "after ticket 13, 1 of the 7 draws are under 5: the caption says each of them takes its slot, which needs two or more",
  "one pass after them":
    "after ticket 13, 1 of the 7 draws are not under 5: the caption says the other ones pass, which needs two or more",
  "a walk that breaks twice":
    "tickets 6 to 8 draw 5, 4, 2: the caption says the first of them takes a slot and the next two take those slots, which needs three draws under 5, the last two different",
  "what shipped from one hour":
    "what shipped takes tickets from hour 0 only: the caption says from hours one to another",
  "a sample from one hour":
    "the sample holds tickets from hour 2 only: the caption says from hours one to another",
};

test('the further inputs are drawn only within the limits: each stream at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [98, 98]);
  const refused = {};
  for (const [name, input] of LIMIT_CASES) {
    try {
      const built = buildTrace(input);
      assert.ok(buildTimeline(built).beats.every((beat) => beat.caption.length / beat.duration <= 60), `${name}: a drawn stream keeps the pace`);
    } catch (error) {
      assert.ok(error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(LIMIT_CASES.length - Object.keys(refused).length, 14, 'fourteen streams at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'pace')), 'every limit but the pace refuses a stream');
});

test('the further inputs: of every size up to 24 tickets and 8 slots the limits accept four, and every way the draws can fall at those sizes is drawn or refused as its captions need', () => {
  const sizes = [];
  for (let kk = 1; kk <= 8; kk += 1) {
    for (let n = 1; n <= 24; n += 1) {
      try { buildTrace(streamOf(n, kk)); sizes.push([n, kk]); } catch (error) { assert.ok(error.message.startsWith(PREFIX), error.message); }
    }
  }
  assert.deepEqual(sizes, [[16, 2], [15, 3], [16, 4], [20, 5]]);
  // A draw under k takes the slot of its place and any other passes. The captions need the first three to take, the next
  // five to pass, and two or more of the rest to take and two or more to pass.
  const counted = {};
  for (const [n, kk] of sizes) {
    const base = streamOf(n, kk);
    const steps = n - kk;
    const tally = {};
    for (let mask = 0; mask < 2 ** steps; mask += 1) {
      const take = (j) => ((mask >> j) & 1) === 1;
      const draws = Array.from({ length: steps }, (_, j) => (take(j) ? j % kk : kk + j));
      const input = { ...base, draws };
      let built;
      try { built = buildTrace(input); } catch (error) {
        assert.ok(error.message.startsWith(PREFIX), error.message);
        const key = keyOf(error.message.slice(PREFIX.length));
        tally[key] = (tally[key] ?? 0) + 1;
        continue;
      }
      tally.fits = (tally.fits ?? 0) + 1;
      const laid = buildTimeline(built);
      const rest = laid.beats.find((beat) => beat.kind === 'rest');
      // What the caption says of the rest of the stream, against the draws themselves.
      const taken = draws.slice(8).map((draw, index) => [kk + 9 + index, draw]).filter(([, draw]) => draw < kk);
      assert.ok(rest.caption.startsWith(`${listing(taken.map(([seen, draw], index) => `${index ? 'ticket' : 'Ticket'} ${seen} draws ${draw}`))}, and each takes its slot. The other ${steps - 8 - taken.length} pass.`), rest.caption);
      // By the end of its step the rest of the stream has been read: every flight has landed and every tag has dropped in.
      const at = sceneAt(laid, built, input, rest.start + rest.duration - 1e-6);
      assert.ok(at.stream.every((ticket) => ticket.tag !== null && ticket.tagIn === 1) && at.slots.every((slot) => slot.fly === 1 && slot.falling === null) && at.line === 1, `${n} tickets, ${kk} slots, pattern ${mask}`);
      assert.deepEqual(at.slots.map((slot) => slot.ticket), built.sample);
    }
    counted[`${n} tickets, ${kk} slots`] = tally;
  }
  assert.deepEqual(counted, {
    '16 tickets, 2 slots': { first: 14336, passes: 1984, takes: 7, 'passes after': 7, fits: 50 },
    '15 tickets, 3 slots': { first: 3584, passes: 496, takes: 5, 'passes after': 5, fits: 6 },
    '16 tickets, 4 slots': { first: 3584, passes: 496, takes: 5, 'passes after': 5, fits: 6 },
    '20 tickets, 5 slots': { first: 28672, passes: 3968, takes: 8, 'passes after': 8, fits: 112 },
  });
});

test('the further inputs: no stream the limits accept has a caption faster than 41.7 characters a second, so the check of the pace refuses nothing the other limits let through', () => {
  // Each size the limits accept at its widest: every number its captions print at its most digits, the hours from 10 to
  // 23, four digits for each count, and a practice line of n - 2 for each label, n - 1 in all, missed in every seed.
  const widest = (n, kk) => {
    const steps = Array.from({ length: n - kk }, (_, j) => {
      const seen = kk + j + 1;
      const takes = j < 3 || (j >= 8 && j < n - kk - 2);
      return { ticket: 'zzz', seen, slot: takes ? kk - 1 : seen - 1, replaces: takes ? 'zzz' : null };
    });
    return { tickets: Array.from({ length: n }, () => ['zzz', 23, 'x']), k: kk, seed: 0, shipped: { sample: Array(kk).fill('zzz'), hours: [10, 23] }, steps,
      sample: Array(kk).fill('zzz'), sorted: Array(kk).fill('zzz'), hours: [10, 23],
      counts: { runs: 10000, reservoir: [], min: 1125, max: 2750, expected: 1250 }, practice: { perLabel: n - 2, samples: {}, total: n - 1, missed: 10000 } };
  };
  const paces = [[16, 2], [15, 3], [16, 4], [20, 5]].map(([n, kk]) => buildTimeline(widest(n, kk)).beats.map((beat) => Math.round((beat.caption.length / beat.duration) * 10) / 10));
  assert.deepEqual(paces[0].map((_, beat) => Math.max(...paces.map((row) => row[beat]))), [31.1, 31.8, 24.2, 26.8, 32.6, 40.6, 41.7, 33]);
});
