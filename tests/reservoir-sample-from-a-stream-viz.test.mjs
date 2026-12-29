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
