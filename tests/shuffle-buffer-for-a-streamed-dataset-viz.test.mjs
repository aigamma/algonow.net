// The lesson animation must replay the real pass of the buffer: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, inOrder, shuffledWith, batches, labelsOf, singleLabelBatches, interleaved, W, H } from '../scenarios/shuffle-buffer-for-a-streamed-dataset/visuals/shuffleBufferModel.js';
import { DROP, CLOSE_IN, COLOR, CHIP_W, STREAM_Y, OUT_Y, PRACTICE_Y, rowX, batchBox, linkEnds } from '../scenarios/shuffle-buffer-for-a-streamed-dataset/visuals/shuffleBufferModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/tickets.json');
const expected = read('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const PLAIN = ['b1', 'b2', 'b3', 'b4', 'o1', 'o2', 'o3', 'o4', 'r1', 'r2', 'r3', 'r4'];
const MIXED = ['b4', 'o1', 'b1', 'b3', 'o2', 'r1', 'o4', 'r2', 'b2', 'o3', 'r4', 'r3'];

// The buffer written another way, as arrays that are cut and joined, with the draws given.
function replayed(items, size, { spots, order }) {
  let held = items.slice(0, size);
  const out = [];
  items.slice(size).forEach((item, position) => {
    out.push(held[spots[position]]);
    held = [...held.slice(0, spots[position]), item, ...held.slice(spots[position] + 1)];
  });
  return [...out, ...order.map((index) => held[index])];
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([...inOrder(data.files)], PLAIN);
  const mixed = [...shuffledWith(inOrder(data.files), data.size, data.draws)];
  assert.deepEqual(mixed, MIXED);
  assert.deepEqual(mixed, replayed(PLAIN, data.size, data.draws));
  assert.deepEqual([...mixed].sort(), [...PLAIN].sort(), 'every ticket comes out exactly once');
  mixed.forEach((ticket, place) => assert.ok(PLAIN.indexOf(ticket) - place <= data.size - 1, `${ticket} is not more than ${data.size - 1} places early`));
  assert.deepEqual([...shuffledWith(PLAIN, 1, { spots: PLAIN.map(() => 0), order: [0] })], PLAIN, 'a buffer of 1 changes nothing');
  assert.throws(() => [...shuffledWith(PLAIN, 0, data.draws)], /^RangeError: the buffer has to hold at least 1 item$/);
  assert.doesNotThrow(() => shuffledWith(PLAIN, 0, data.draws), 'making the generator runs nothing, as in Python');
  // Nothing is read before the first ticket is asked for, and one more than the buffer holds for the first ticket.
  let pulled = 0;
  function* counting() { for (const ticket of PLAIN) { pulled += 1; yield ticket; } }
  const stream = shuffledWith(counting(), data.size, data.draws);
  assert.equal(pulled, 0);
  assert.equal(stream.next().value, 'b4');
  assert.equal(pulled, data.size + 1);
  assert.deepEqual([...batches([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4)], [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10]]);
  assert.deepEqual([[...batches([], 3)], [...batches([1, 2], 2)]], [[], [[1, 2]]]);
  assert.deepEqual([labelsOf(['b1', 'o2', 'b3']), labelsOf([])], [['b', 'o'], []]);
  assert.deepEqual([singleLabelBatches(PLAIN, 4), singleLabelBatches(MIXED, 4), singleLabelBatches(PLAIN, 5), singleLabelBatches(PLAIN, 12)], [3, 0, 1, 0]);
  assert.deepEqual([...interleaved(data.files)], ['b1', 'o1', 'r1', 'b2', 'o2', 'r2', 'b3', 'o3', 'r3', 'b4', 'o4', 'r4']);
  assert.deepEqual([...interleaved([['a1', 'a2', 'a3'], ['b1'], ['c1', 'c2']])], ['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
  assert.deepEqual([[...interleaved([])], [...interleaved([[], []])]], [[], []]);
  assert.deepEqual(trace.practice.mixed, replayed([...interleaved(data.files)], data.size, data.practiceDraws));
  assert.equal(data.files.length, 3, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-eight seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'fill', 'first', 'second', 'rest', 'drain', 'result', 'limit', 'practice']);
});

test('captions state the measured results, in the tickets and numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['3 files of 4 tickets, read one after another', 'so every batch holds one label',
    'The buffer takes the first 4 tickets, and hands out nothing yet',
    'The next ticket, o1, arrives. A spot is drawn at random: spot 3. The ticket in it, b4, goes out, and o1 takes its place',
    'o2 arrives, and spot 3 is drawn again, so o1 goes out one place after it came in',
    'b2 has been in the buffer since the start: its spot was never drawn',
    'What is left in the buffer is shuffled and handed out: b2, o3, r4, r3',
    'The batches now hold 2, 2, and 3 labels. 0 of 3 hold one label only, where it was 3 of 3',
    'no ticket came out more than 3 places early, because the buffer holds 4. The first batch has no refund ticket',
    'read the files in turn, b1 o1 r1 and so on. Through the same buffer, every batch then holds all 3 labels']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.ok(!data.draws.spots.includes(1), 'spot 1, where b2 stands, is never drawn');
  const output = fs.readFileSync(new URL('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['  batch 1: b1 b2 b3 b4   labels: b', '  batch 1: b4 o1 b1 b3   labels: b o', '  batch 2: o2 r1 o4 r2   labels: o r', '  batch 3: b2 o3 r4 r3   labels: b o r',
    'batches with one label only: 3 of 3 as shipped, 0 of 3 with the buffer', 'a ticket came out at most 3 places early and 7 places late: a buffer of 4 can do no more than 3 early',
    'a buffer of 0 is refused: the buffer has to hold at least 1 item']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  for (const printed of ['the files read in turn: b1 o1 r1 b2 o2 r2 b3 o3 r3 b4 o4 r4', '  batch 1: b2 o2 b1 r1   labels: b o r', 'batches with one label only: 0 of 3']) assert.ok(practice.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('at every moment each ticket is in one place: the stream, a spot, on its way, or out', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const inStream = at.stream.filter((entry) => !entry.left).map((entry) => entry.ticket);
    const inSlots = at.slots.filter(Boolean);
    const onTheWay = at.flying.map((move) => move.ticket);
    const out = at.outs.filter(Boolean);
    assert.deepEqual([...inStream, ...inSlots, ...onTheWay, ...out].sort(), [...PLAIN].sort(), `the twelve tickets at ${t.toFixed(2)}`);
    assert.ok(inSlots.length + onTheWay.filter((ticket, index) => at.flying[index].to[0] === 'slot').length <= at.size, `the buffer never holds more than ${at.size} at ${t.toFixed(2)}`);
    for (const move of at.flying) assert.ok(move.progress >= 0 && move.progress < 1);
    // What is out is the start of the order the solution prints, with no gaps.
    assert.deepEqual(out, MIXED.slice(0, out.length), `the tickets come out in the order of the Python run at ${t.toFixed(2)}`);
    assert.ok(at.outs.slice(out.length).every((entry) => entry === null));
    // The stream is taken from its front.
    assert.deepEqual(at.stream.map((entry) => entry.left), PLAIN.map((_, index) => index < PLAIN.length - inStream.length));
    if (at.outMarks.some((mark) => mark.alpha > 0)) assert.equal(out.length, PLAIN.length, `the labels of the new batches wait for the last ticket at ${t.toFixed(2)}`);
    if (at.counts.alpha > 0) assert.ok(at.outMarks.every((mark) => mark.alpha === 1));
    if (at.limit.alpha > 0) assert.equal(at.counts.alpha, 1);
    if (at.practice.row[0] > 0) assert.equal(at.limit.alpha, 1);
    if (at.slots.some(Boolean) || at.flying.length) assert.ok(at.shippedMarks.every((mark) => mark.alpha === 1), 'the batches that shipped are read before the buffer starts');
  }
});

test('each step of the buffer is shown as it happened: the spot that was drawn, the ticket out, the ticket in', () => {
  // After the buffer has filled, and after every step, the spots hold what the Python run held.
  const held = PLAIN.slice(0, data.size);
  assert.deepEqual(scene(beatOf('fill').start + beatOf('fill').duration - 0.01).slots, held);
  assert.equal(timeline.picks.length, trace.buffered.steps.length);
  trace.buffered.steps.forEach((step, index) => {
    const pick = timeline.picks[index];
    assert.equal(pick.spot, step.spot);
    const before = scene(pick.start + 0.01);
    assert.equal(before.pick, step.spot, `step ${index + 1} marks spot ${step.spot}`);
    assert.equal(before.slots[step.spot], step.out, `and ${step.out} stands in it`);
    held[step.spot] = step.in;
    const after = scene(pick.end - 0.001);
    assert.deepEqual(after.slots, held, `after step ${index + 1} the spots hold ${held.join(' ')}`);
    assert.equal(after.outs[index], step.out);
    assert.equal(after.outs.filter(Boolean).length, index + 1);
    if (index > 0) assert.ok(pick.start >= timeline.picks[index - 1].end - 1e-9, 'one step after the other');
  });
  assert.deepEqual(held, trace.buffered.held);
  const drained = scene(beatOf('drain').start + beatOf('drain').duration - 0.01);
  assert.deepEqual([drained.slots, drained.outs, drained.pick], [[null, null, null, null], MIXED, null]);
  // The first two steps are slow enough to read, and no move takes a second.
  assert.ok(timeline.picks[0].end - timeline.picks[0].start >= 3 && timeline.picks[1].end - timeline.picks[1].start >= 3);
  for (const flight of timeline.flights) assert.ok(flight.end - flight.start > 0.15 && flight.end - flight.start < 1.1, `a move of ${flight.ticket} lasts ${(flight.end - flight.start).toFixed(2)} s`);
  assert.equal(timeline.flights.length, data.size + 2 * trace.buffered.steps.length + data.size);
});

test('the final scene holds the stream, the empty buffer, the three mixed batches, and the practice row', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.stream.map((entry) => [entry.ticket, entry.shown, entry.left]), PLAIN.map((ticket) => [ticket, 1, true]));
  assert.deepEqual([end.slots, end.flying, end.pick, end.outs], [[null, null, null, null], [], null, MIXED]);
  assert.deepEqual(end.shippedMarks, [{ labels: ['b'], alpha: 1 }, { labels: ['o'], alpha: 1 }, { labels: ['r'], alpha: 1 }]);
  assert.deepEqual(end.outMarks, [{ labels: ['b', 'o'], alpha: 1 }, { labels: ['o', 'r'], alpha: 1 }, { labels: ['b', 'o', 'r'], alpha: 1 }]);
  assert.deepEqual(end.counts, { shipped: 3, buffered: 0, batches: 3, alpha: 1 });
  assert.deepEqual(end.limit, { early: 3, alpha: 1 });
  assert.deepEqual(end.practice.tickets, ['b2', 'o2', 'b1', 'r1', 'r2', 'r3', 'o3', 'b4', 'o1', 'b3', 'r4', 'o4']);
  assert.deepEqual(end.practice.batches.map((entry) => entry.labels), [['b', 'o', 'r'], ['b', 'o', 'r'], ['b', 'o', 'r']]);
  assert.ok(end.practice.row.every((value) => value === 1) && end.practice.marks.every((value) => value === 1) && end.practice.line === 1 && end.bufferShown === 1);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.stream.length, at.slots.length, at.outs.length], [12, 4, 12]);
    const alphas = [...at.stream.map((entry) => entry.shown), ...at.shippedMarks.map((mark) => mark.alpha), at.bufferShown, ...at.outMarks.map((mark) => mark.alpha), at.counts.alpha, at.limit.alpha,
      ...at.practice.row, ...at.practice.marks, at.practice.line];
    for (const value of alphas) assert.ok(value >= 0 && value <= 1);
    const values = [...alphas, ...at.stream.map((entry) => Number(entry.left)), at.outs.filter(Boolean).length];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  const start = scene(0);
  assert.ok(start.stream.every((entry) => entry.shown === 0 && !entry.left) && start.slots.every((entry) => entry === null));
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.35) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[2] - item.box[0] > 8 && item.box[3] - item.box[1] > 8
    && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6)
    && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};

test('the tickets drop into the stream one after another, and as each batch that shipped gets its label, an amber ring closes on it', () => {
  const intro = beatOf('intro');
  const frames = framesOf(intro);
  const dropped = PLAIN.map((ticket, index) => settles(frames, (item) => item.text === ticket && within(item.x, rowX(index, trace.batch) + CHIP_W / 2), STREAM_Y + 15, `${ticket} in the stream`));
  oneWay(dropped, 'the tickets, in the order of the files');
  assert.equal(howMany(dropped), PLAIN.length);
  const ringed = trace.plain.batches.map((entry, k) => {
    const box = batchBox(k, trace.batch, STREAM_Y);
    assert.deepEqual(entry.tickets, PLAIN.slice(k * trace.batch, (k + 1) * trace.batch), `the ring holds the tickets of batch ${k + 1}`);
    const labelled = settles(frames, (item) => item.text === 'one label' && within(item.x, box[0] + box[2] / 2), STREAM_Y + 40, `the label of shipped batch ${k + 1}`);
    const at = closesOn(frames, COLOR.amber, box, `shipped batch ${k + 1}`);
    assert.ok(at > labelled && at > dropped.at(-1), `as the label of shipped batch ${k + 1} drops in`);
    return at;
  });
  oneWay(ringed, 'the rings, batch after batch');
  assert.equal(howMany(ringed), trace.plain.batches.length);
});

test('as the labels of each new batch drop in, a green ring closes on its tickets, one batch after another, and then the count rises in', () => {
  const result = beatOf('result');
  const frames = framesOf(result);
  const ringed = trace.buffered.batches.map((entry, k) => {
    const box = batchBox(k, trace.batch, OUT_Y);
    assert.deepEqual(entry.tickets, MIXED.slice(k * trace.batch, (k + 1) * trace.batch), `the ring holds the tickets of batch ${k + 1}`);
    const labelled = settles(frames, (item) => item.text === `labels: ${entry.labels.join(' ')}` && within(item.x, box[0] + box[2] / 2), OUT_Y + 40, `the labels of batch ${k + 1}`);
    const at = closesOn(frames, COLOR.green, box, `batch ${k + 1} of what came out`);
    assert.ok(at > labelled, `as the labels of batch ${k + 1} drop in`);
    return at;
  });
  oneWay(ringed, 'the rings, batch after batch');
  assert.equal(howMany(ringed), trace.buffered.batches.length);
  const counted = settles(frames, (item) => item.text === 'batches with one label only: 3 of 3 as shipped, 0 of 3 with the buffer', 284, 'the count', true);
  assert.ok(counted > ringed.at(-1), 'the count follows the batches');
});

test('the limit: as its line rises in, a line is drawn from the stream down to the row out for each ticket that came out the most places early, then an ink ring closes on the first batch, which no refund ticket could reach', () => {
  const limit = beatOf('limit');
  const frames = framesOf(limit);
  const said = settles(frames, (item) => item.text === 'no ticket came out more than 3 places early: a buffer of 4 mixes only what is within its reach', 304, 'the limit', true);
  const furthest = MIXED.filter((ticket, place) => PLAIN.indexOf(ticket) - place === trace.early);
  assert.deepEqual([trace.early, furthest], [data.size - 1, ['b4', 'o1', 'r1']], 'b4, o1 and r1 came out 3 places early, the most a buffer of 4 allows');
  const strokes = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink && item.alpha > 0);
  const lines = furthest.map((ticket) => {
    const [[x0, y0], [x1, y1]] = linkEnds(PLAIN.indexOf(ticket), MIXED.indexOf(ticket), trace.batch);
    const items = frames.map(([t, drawn]) => [t, strokes(drawn).find((item) => within(item.box[2], x0) && within(item.box[1], y0))]).filter(([, item]) => item);
    const ends = items.map(([, item]) => item.box[3]);
    assert.ok(ends.length > 0, `the line of ${ticket} is drawn`);
    oneWay(ends, `the line of ${ticket}`);
    assert.ok(howMany(ends) >= 5 && within(ends[0], y0, 12), `the line of ${ticket} is drawn from the stream`);
    const whole = items.find(([, item]) => within(item.box[3], y1) && within(item.box[0], x1));
    assert.ok(whole, `the line of ${ticket} reaches its place out, 3 places to the left`);
    return [items[0][0], whole[0]];
  });
  const starts = new Set(frames.flatMap(([, drawn]) => strokes(drawn).filter((item) => within(item.box[1], STREAM_Y + 25)).map((item) => item.box[2].toFixed(1))));
  assert.equal(starts.size, furthest.length, 'a line for those three tickets and no other');
  oneWay(lines.map(([first]) => first), 'the lines, one after another');
  assert.equal(howMany(lines.map(([first]) => first)), furthest.length);
  assert.ok(lines[0][0] > said, 'once the limit is said');
  const first = closesOn(frames, COLOR.ink, batchBox(0, trace.batch, OUT_Y), 'the first batch');
  assert.ok(first > Math.max(...lines.map(([, whole]) => whole)), 'once every line is whole');
  assert.ok(!trace.buffered.batches[0].labels.includes('r') && MIXED.indexOf('r1') >= trace.batch, 'r1, the first refund ticket, came out 3 places early and still landed in the second batch');
  assert.deepEqual(strokes(frames.at(-1)[1]).filter((item) => within(item.box[1], STREAM_Y + 25, 3)), [], 'the lines have faded before the step ends');
});

test('the practice: its tickets drop into the row one after another, and as the labels of each batch drop in, an amber ring closes on it; then its line rises in', () => {
  const practice = beatOf('practice');
  const frames = framesOf(practice);
  const { tickets, batches: cut } = scene(practice.start + practice.duration - 1e-6).practice;
  const dropped = tickets.map((ticket, index) => settles(frames, (item) => item.text === ticket && within(item.x, rowX(index, trace.batch) + CHIP_W / 2) && item.y > PRACTICE_Y, PRACTICE_Y + 15, `${ticket} in the practice row`));
  oneWay(dropped, 'the tickets of the row');
  assert.equal(howMany(dropped), tickets.length);
  const ringed = cut.map((entry, k) => {
    const box = batchBox(k, trace.batch, PRACTICE_Y);
    const labelled = settles(frames, (item) => item.text === `labels: ${entry.labels.join(' ')}` && within(item.x, box[0] + box[2] / 2) && item.y > PRACTICE_Y, PRACTICE_Y + 40, `the labels of practice batch ${k + 1}`);
    const at = closesOn(frames, COLOR.amber, box, `practice batch ${k + 1}`);
    assert.ok(at > labelled && at > dropped.at(-1), `as the labels of practice batch ${k + 1} drop in`);
    return at;
  });
  oneWay(ringed, 'the rings, batch after batch');
  assert.equal(howMany(ringed), cut.length);
  settles(frames, (item) => item.text === 'practice: read the files in turn first, and the same buffer mixes all the labels', 398, 'the practice line', true);
});

test('every ring and line has faded, and every ticket and label is in place, before its step ends', () => {
  for (const beat of timeline.beats) {
    const end = scene(beat.start + beat.duration - 1e-6);
    assert.deepEqual(end.rings, [], `no ring at the end of ${beat.kind}`);
    assert.ok(end.links.every((link) => link.alpha === 0), `no line at the end of ${beat.kind}`);
    const alphas = [...end.stream.map((entry) => entry.shown), ...end.shippedMarks.map((mark) => mark.alpha), ...end.outMarks.map((mark) => mark.alpha), end.counts.alpha, end.limit.alpha,
      ...end.practice.row, ...end.practice.marks, end.practice.line];
    assert.ok(alphas.every((value) => value === 0 || value === 1), `everything is in place at the end of ${beat.kind}`);
  }
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): the tickets of a bank, three files of
// four card, loan and fraud tickets through a buffer of five, and the tickets of a telecom, three files of three
// network, plan and device tickets through a buffer of four, each with the draws of its seed. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions and the real generator. The tests
// below hold each to what the lesson's own tickets are held to, against what is found here apart from the model: the
// buffer replayed with the draws, the files read in turn, and the captions, the texts and the boxes of the figure
// written from those.
import { createHash } from 'node:crypto';
import { PREFIX, LEFT, ROW_X, CHIP_H, PITCH } from '../scenarios/shuffle-buffer-for-a-streamed-dataset/visuals/shuffleBufferModel.js';

const ALTERNATES = read('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/alternate-inputs.json');
const ALTERNATE_TRACES = read('../scenarios/shuffle-buffer-for-a-streamed-dataset/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's tickets");
const FURTHER_LABELS = ["a bank's tickets", "a telecom's tickets"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat) => {
  const list = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) list.push(t);
  list.push(beat.start + beat.duration - 1e-6);
  return list;
};
// Every frame of a step, drawn once for each input.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t)]));
    return kept.get(key);
  };
})();

// The colors and the places of the figure, written here: a label's color goes with its file, the first, second and
// third, as b, o and r have them in the lesson.
const INK = COLOR.ink, DIM = COLOR.dim, GREEN = COLOR.green, AMBER = COLOR.amber, LINE = COLOR.line, BG = '#0d1119', CELL = '#151c2b';
const TINTS = ['#8696b8', '#5fd4d0', '#d98ec2'];
const BUFFER_Y = 132, SLOT_W = 56, SLOT_H = 30, SLOT_PITCH = 66, GAP = 16;
const placeX = (index, batch) => ROW_X + index * PITCH + Math.floor(index / batch) * GAP;
const middleOf = (k, batch) => placeX(k * batch, batch) + (batch * PITCH - (PITCH - CHIP_W)) / 2;
const boxAt = (k, batch, y) => [placeX(k * batch, batch) - 4, y - 4, batch * PITCH - (PITCH - CHIP_W) + 8, CHIP_H + 8];
// The spots of the buffer sit in the middle under the row of tickets, 66 px apart.
const spotX = (spot, input) => {
  const count = input.files.flat().length;
  return ROW_X + (placeX(count - 1, input.batch) + CHIP_W - ROW_X - (input.size * SLOT_PITCH - (SLOT_PITCH - SLOT_W))) / 2 + spot * SLOT_PITCH;
};
// The middle of a ticket's text in the stream, in a spot, out, or in the practice row.
const inStream = (index, input) => [placeX(index, input.batch) + CHIP_W / 2, STREAM_Y + 15];
const inSpot = (spot, input) => [spotX(spot, input) + SLOT_W / 2, BUFFER_Y + (SLOT_H - CHIP_H) / 2 + 15];
const outAt = (index, input) => [placeX(index, input.batch) + CHIP_W / 2, OUT_Y + 15];

// What an input comes to, found here apart from the model: the tickets of the files one after another; the files read
// in turn, the first ticket of each file, then the second of each, and so on; a pass of the buffer with the draws, the
// ticket in the drawn spot going out and the next ticket of the stream taking its spot, and what is left handed out in
// the order; batches cut every `batch` tickets; and the labels of a batch, the letters a to z that start one of its
// tickets.
const LESSON_LABELS = ['billing', 'outage', 'refund'];   // b is billing, o is outage, r is refund, as solution.py says
const ALPHABET = [...'abcdefghijklmnopqrstuvwxyz'];
const labelsIn = (tickets) => ALPHABET.filter((letter) => tickets.some((ticket) => ticket.startsWith(letter)));
const cutInto = (tickets, batch) => Array.from({ length: Math.ceil(tickets.length / batch) }, (_, k) => tickets.slice(k * batch, (k + 1) * batch));
const studyOf = (input) => {
  const { files, size, batch } = input;
  const tickets = files.flat();
  const inTurn = files[0].flatMap((_, place) => files.map((file) => file[place]));
  const passOf = (stream, draws) => {
    let held = stream.slice(0, size);
    const steps = stream.slice(size).map((ticket, position) => {
      const spot = draws.spots[position];
      const step = { spot, out: held[spot], in: ticket };
      held = held.map((entry, index) => (index === spot ? ticket : entry));
      return step;
    });
    const last = draws.order.map((index) => held[index]);
    const mixed = [...steps.map((step) => step.out), ...last];
    const groups = cutInto(mixed, batch).map((group) => ({ tickets: group, labels: labelsIn(group) }));
    return { plain: stream, steps, held, last, mixed, batches: groups, single: groups.filter((group) => group.labels.length === 1).length, spots: draws.spots, order: draws.order };
  };
  const buffered = passOf(tickets, input.draws);
  const practice = passOf(inTurn, input.practiceDraws);
  const moves = buffered.mixed.map((ticket, place) => tickets.indexOf(ticket) - place);
  const shipped = cutInto(tickets, batch).map((group) => ({ tickets: group, labels: labelsIn(group) }));
  const letters = files.map((file) => file[0][0]);
  return { tickets, inTurn, buffered, practice, shipped, letters, names: input.names ?? LESSON_LABELS, early: Math.max(...moves), late: Math.max(...moves.map((move) => -move)),
    furthest: buffered.mixed.filter((ticket, place) => moves[place] === Math.max(...moves)), kept: buffered.held.filter((ticket) => tickets.indexOf(ticket) < size) };
};
// The trace an input gives, written here from what it comes to.
const expectedOf = (input) => {
  const s = studyOf(input);
  return { size: input.size, batch: input.batch, plain: { tickets: s.tickets, batches: s.shipped, single: s.shipped.filter((group) => group.labels.length === 1).length },
    buffered: s.buffered, early: s.early, late: s.late, refused: 'the buffer has to hold at least 1 item', practice: s.practice,
    ...(Object.hasOwn(input, 'names') ? { names: input.names } : {}) };
};
// What the captions claim of an input, held to what it comes to: each file is a batch of tickets of one label, so as
// shipped every batch holds one label; the second spot is drawn again exactly when the ticket that came in first goes
// out next; a ticket kept from the start stood in a spot never drawn; a ticket comes out at most one place fewer
// early than the buffer holds, and some do, at most three; the first batch has no ticket of the last label, and none
// was within reach, as the k-th ticket out was among the first size + k tickets; and through the same buffer, the
// files read in turn give batches that each hold every label.
const claimsHold = (input, label) => {
  const s = studyOf(input);
  const { size, batch } = input;
  assert.ok(input.files.every((file) => file.length === batch && labelsIn(file).length === 1) && new Set(s.letters).size === 3, `${label}: each file is a batch of one label`);
  assert.equal(s.shipped.filter((group) => group.labels.length === 1).length, 3, `${label}: as shipped every batch holds one label`);
  const [one, two] = s.buffered.steps;
  assert.equal(two.out === one.in, two.spot === one.spot, `${label}: the spot is drawn again exactly when the ticket that came in goes out next`);
  for (const ticket of s.kept) assert.ok(!input.draws.spots.includes(s.tickets.indexOf(ticket)), `${label}: ${ticket} stood in a spot never drawn`);
  assert.ok(s.buffered.mixed.every((ticket, place) => s.tickets.indexOf(ticket) - place <= size - 1), `${label}: no ticket comes out more than ${size - 1} places early`);
  assert.ok(s.early === size - 1 && s.furthest.length >= 1 && s.furthest.length <= 3, `${label}: ${s.furthest.length} tickets come out ${s.early} places early`);
  const lastLetter = s.letters[2];
  assert.ok(!s.buffered.batches[0].labels.includes(lastLetter), `${label}: the first batch has no ticket of the last label`);
  s.buffered.mixed.slice(0, batch).forEach((ticket, k) => assert.ok(s.tickets.indexOf(ticket) <= size + k - 1 && size + k - 1 < 2 * batch, `${label}: ${ticket} was within reach, and no ticket of the last file was`));
  assert.ok(s.practice.batches.every((group) => group.labels.length === 3), `${label}: read in turn, every batch holds every label`);
  assert.deepEqual([...s.buffered.mixed].sort(), [...s.tickets].sort(), `${label}: every ticket comes out exactly once`);
  assert.deepEqual(s.buffered.mixed, replayed(s.tickets, size, input.draws), `${label}: the pass of the buffer, replayed as lists cut and joined`);
};
// The nine captions, written here from what the input holds and what it comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const { size, batch } = input;
  const [one, two] = s.buffered.steps;
  const counts = s.buffered.batches.map((group) => group.labels.length);
  const single = s.buffered.single;
  return [
    `3 files of ${batch} tickets, read one after another: ${s.letters.map((letter, index) => `${letter} is ${s.names[index]}`).join(', ')}. As shipped, a batch is the next ${batch} tickets of the stream, so every batch holds one label.`,
    `The buffer takes the first ${size} tickets, and hands out nothing yet.`,
    `The next ticket, ${one.in}, arrives. A spot is drawn at random: spot ${one.spot}. The ticket in it, ${one.out}, goes out, and ${one.in} takes its place.`,
    two.spot === one.spot ? `${two.in} arrives, and spot ${two.spot} is drawn again, so ${one.in} goes out one place after it came in. A ticket can leave at once, or stay for a long time.`
      : `${two.in} arrives, and spot ${two.spot} is drawn: ${two.out} goes out, and ${two.in} takes its place.`,
    `And so on: one ticket out for every ticket in, until the stream ends.${s.kept.length ? ` ${s.kept[0]} has been in the buffer since the start: its spot was never drawn.` : ''}`,
    `The stream has ended. What is left in the buffer is shuffled and handed out: ${s.buffered.last.join(', ')}.`,
    `The batches now hold ${counts[0]}, ${counts[1]}, and ${counts[2]} labels. ${single} of 3 ${single === 1 ? 'holds' : 'hold'} one label only, where it was 3 of 3.`,
    `But no ticket came out more than ${s.early} places early, because the buffer holds ${size}. The first batch has no ${s.names[2]} ticket: none was within reach yet. A buffer mixes neighbors, and no more.`,
    `Practice variation: read the files in turn, ${s.inTurn.slice(0, 3).join(' ')} and so on. Through the same buffer, every batch then holds all 3 labels.`,
  ];
};
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, its
// color, and how solid: a ticket that has left the stream is drawn at 0.55.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const tint = (ticket) => TINTS[s.letters.indexOf(ticket[0])];
  const marks = (groups, plural) => groups.map((group) => (group.labels.length === 1 && !plural ? 'one label' : `labels: ${group.labels.join(' ')}`));
  const out = [['a buffer hands out one of its tickets at random, and takes the next one in', LEFT, 30, INK, 1], ['the stream', LEFT, STREAM_Y + 15, INK, 1]];
  s.tickets.forEach((ticket, index) => out.push([ticket, ...inStream(index, input), tint(ticket), 0.55]));
  marks(s.shipped).forEach((text, k) => out.push([text, middleOf(k, input.batch), STREAM_Y + 40, AMBER, 1]));
  out.push(['the buffer', LEFT, BUFFER_Y + 19, INK, 1]);
  for (let spot = 0; spot < input.size; spot += 1) out.push([`spot ${spot}`, spotX(spot, input) + SLOT_W / 2, BUFFER_Y + 46, DIM, 1]);
  out.push(['with the buffer', LEFT, OUT_Y + 15, GREEN, 1]);
  s.buffered.mixed.forEach((ticket, index) => out.push([ticket, ...outAt(index, input), BG, 1]));
  marks(s.buffered.batches).forEach((text, k) => out.push([text, middleOf(k, input.batch), OUT_Y + 40, GREEN, 1]));
  out.push([`batches with one label only: 3 of 3 as shipped, ${s.buffered.single} of 3 with the buffer`, LEFT, 284, INK, 1],
    [`no ticket came out more than ${s.early} places early: a buffer of ${input.size} mixes only what is within its reach`, LEFT, 304, INK, 1], ['files in turn', LEFT, PRACTICE_Y + 15, AMBER, 1]);
  s.practice.mixed.forEach((ticket, index) => out.push([ticket, placeX(index, input.batch) + CHIP_W / 2, PRACTICE_Y + 15, BG, 1]));
  marks(s.practice.batches, true).forEach((text, k) => out.push([text, middleOf(k, input.batch), PRACTICE_Y + 40, AMBER, 1]));
  out.push(['practice: read the files in turn first, and the same buffer mixes all the labels', LEFT, 398, AMBER, 1]);
  s.letters.forEach((letter, index) => out.push([`${letter}: ${s.names[index]}`, LEFT + index * 120 + 28, 459, DIM, 1]));
  out.push(['the spot that was drawn', 436, 459, DIM, 1], ['a ticket that has left the stream', 652, 459, DIM, 1]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colors and how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 1e-6) && within(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
// The boxes of the finished picture, in the order they are drawn: the background, each spot of the buffer, each
// ticket that came out and each of the practice row in the color of its label, and the key. Then the outline of each
// ticket that left the stream, of each spot, and the two of the key.
const sameShapes = (drawn, input, what) => {
  const s = studyOf(input);
  const tint = (ticket) => TINTS[s.letters.indexOf(ticket[0])];
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = s.tickets.map((ticket, index) => [placeX(index, input.batch) + 0.5, STREAM_Y + 0.5, CHIP_W - 1, CHIP_H - 1, tint(ticket), 0.55]);
  for (let spot = 0; spot < input.size; spot += 1) {
    rects.push([spotX(spot, input), BUFFER_Y, SLOT_W, SLOT_H, CELL, 1]);
    strokes.push([spotX(spot, input) + 0.5, BUFFER_Y + 0.5, SLOT_W - 1, SLOT_H - 1, LINE, 1]);
  }
  s.buffered.mixed.forEach((ticket, index) => rects.push([placeX(index, input.batch), OUT_Y, CHIP_W, CHIP_H, tint(ticket), 1]));
  s.practice.mixed.forEach((ticket, index) => rects.push([placeX(index, input.batch), PRACTICE_Y, CHIP_W, CHIP_H, tint(ticket), 1]));
  s.letters.forEach((letter, index) => rects.push([LEFT + index * 120, 448, 20, 14, TINTS[index], 1]));
  strokes.push([404, 449, 22, 12, INK, 1], [620.5, 448.5, 21, 13, TINTS[0], 0.55]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colors and how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => within(item[key], want[index][place], 1e-6)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, `${what}: no ring and no line is left`);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; each entry of the key ends
// at least 10 px before the next, and the last before the box of the spot that was drawn.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    const key = still.filter((box) => box.y === 459 && box.x < 400);
    assert.equal(key.length, 3, what);
    key.forEach((box, index) => assert.ok(box.right <= (index < 2 ? LEFT + (index + 1) * 120 : 404) - 10 + 1e-9, `${what}: ${box.text} ends 10 px before what follows`));
    for (const ring of drawn.paths) assert.ok(ring.box[0] >= 0 && ring.box[2] <= W, `${what}: a ring or a line on the canvas`);
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// A ticket's text, solid in the color a chip's text has (not a ghost left in the stream), and where it is drawn.
const chipText = (drawn, ticket) => drawn.texts.find((item) => item.text === ticket && item.color === BG && item.alpha === 1);
// A ring that has closed on its box fades out: once it is whole it is drawn solid, then only fainter, down to nearly
// nothing before it is gone.
const fades = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within(item.box[2] - item.box[0], box[2], 1e-6)
    && within(item.box[3] - item.box[1], box[3], 1e-6) && within(item.box[0], box[0], 1e-6) && within(item.box[1], box[1], 1e-6));
  const alphas = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what} fades`);
  assert.ok(howMany(alphas) >= 5 && alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} is seen fading out`);
};
// The places a ticket's text passes through over some frames, from where it starts to where it ends, each axis one way.
const travels = (frames, ticket, [x0, y0], [x1, y1], what) => {
  const path = frames.map(([t, drawn]) => [t, chipText(drawn, ticket)]).filter(([, item]) => item && !(within(item.x, x0, 1e-6) && within(item.y, y0, 1e-6)) && !(within(item.x, x1, 1e-6) && within(item.y, y1, 1e-6)));
  assert.ok(path.length >= 5, `${what}: ${ticket} is seen on its way (${path.length} frames)`);
  const xs = path.map(([, item]) => item.x);
  const ys = path.map(([, item]) => item.y);
  oneWay(x1 >= x0 ? xs : xs.map((x) => -x), `${what}: ${ticket} across`);
  oneWay(y1 >= y0 ? ys : ys.map((y) => -y), `${what}: ${ticket} down`);
  for (const [, item] of path) {
    assert.ok(item.x >= Math.min(x0, x1) - 1e-6 && item.x <= Math.max(x0, x1) + 1e-6 && item.y >= Math.min(y0, y1) - 1e-6 && item.y <= Math.max(y0, y1) + 1e-6, `${what}: ${ticket} keeps between where it starts and ends`);
  }
  return [path[0][0], path.at(-1)[0]];
};

const PUBLISHED = [
  "3 files of 4 tickets, read one after another: b is billing, o is outage, r is refund. As shipped, a batch is the next 4 tickets of the stream, so every batch holds one label.",
  "The buffer takes the first 4 tickets, and hands out nothing yet.",
  "The next ticket, o1, arrives. A spot is drawn at random: spot 3. The ticket in it, b4, goes out, and o1 takes its place.",
  "o2 arrives, and spot 3 is drawn again, so o1 goes out one place after it came in. A ticket can leave at once, or stay for a long time.",
  "And so on: one ticket out for every ticket in, until the stream ends. b2 has been in the buffer since the start: its spot was never drawn.",
  "The stream has ended. What is left in the buffer is shuffled and handed out: b2, o3, r4, r3.",
  "The batches now hold 2, 2, and 3 labels. 0 of 3 hold one label only, where it was 3 of 3.",
  "But no ticket came out more than 3 places early, because the buffer holds 4. The first batch has no refund ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
  "Practice variation: read the files in turn, b1 o1 r1 and so on. Through the same buffer, every batch then holds all 3 labels.",
];
const PUBLISHED_TEXTS = [
  ["a buffer hands out one of its tickets at random, and takes the next one in",28,30,"#e9edf6"],
  ["the stream",28,73,"#e9edf6"],
  ["b1",196,73,"#8696b8"],
  ["b2",242,73,"#8696b8"],
  ["b3",288,73,"#8696b8"],
  ["b4",334,73,"#8696b8"],
  ["o1",396,73,"#5fd4d0"],
  ["o2",442,73,"#5fd4d0"],
  ["o3",488,73,"#5fd4d0"],
  ["o4",534,73,"#5fd4d0"],
  ["r1",596,73,"#d98ec2"],
  ["r2",642,73,"#d98ec2"],
  ["r3",688,73,"#d98ec2"],
  ["r4",734,73,"#d98ec2"],
  ["one label",265,98,"#f0b94b"],
  ["one label",465,98,"#f0b94b"],
  ["one label",665,98,"#f0b94b"],
  ["the buffer",28,151,"#e9edf6"],
  ["spot 0",366,178,"#9aa5bd"],
  ["spot 1",432,178,"#9aa5bd"],
  ["spot 2",498,178,"#9aa5bd"],
  ["spot 3",564,178,"#9aa5bd"],
  ["with the buffer",28,229,"#62d98a"],
  ["b4",196,229,"#0d1119"],
  ["o1",242,229,"#0d1119"],
  ["b1",288,229,"#0d1119"],
  ["b3",334,229,"#0d1119"],
  ["o2",396,229,"#0d1119"],
  ["r1",442,229,"#0d1119"],
  ["o4",488,229,"#0d1119"],
  ["r2",534,229,"#0d1119"],
  ["b2",596,229,"#0d1119"],
  ["o3",642,229,"#0d1119"],
  ["r4",688,229,"#0d1119"],
  ["r3",734,229,"#0d1119"],
  ["labels: b o",265,254,"#62d98a"],
  ["labels: o r",465,254,"#62d98a"],
  ["labels: b o r",665,254,"#62d98a"],
  ["batches with one label only: 3 of 3 as shipped, 0 of 3 with the buffer",28,284,"#e9edf6"],
  ["no ticket came out more than 3 places early: a buffer of 4 mixes only what is within its reach",28,304,"#e9edf6"],
  ["files in turn",28,349,"#f0b94b"],
  ["b2",196,349,"#0d1119"],
  ["o2",242,349,"#0d1119"],
  ["b1",288,349,"#0d1119"],
  ["r1",334,349,"#0d1119"],
  ["r2",396,349,"#0d1119"],
  ["r3",442,349,"#0d1119"],
  ["o3",488,349,"#0d1119"],
  ["b4",534,349,"#0d1119"],
  ["o1",596,349,"#0d1119"],
  ["b3",642,349,"#0d1119"],
  ["r4",688,349,"#0d1119"],
  ["o4",734,349,"#0d1119"],
  ["labels: b o r",265,374,"#f0b94b"],
  ["labels: b o r",465,374,"#f0b94b"],
  ["labels: b o r",665,374,"#f0b94b"],
  ["practice: read the files in turn first, and the same buffer mixes all the labels",28,398,"#f0b94b"],
  ["b: billing",56,459,"#9aa5bd"],
  ["o: outage",176,459,"#9aa5bd"],
  ["r: refund",296,459,"#9aa5bd"],
  ["the spot that was drawn",436,459,"#9aa5bd"],
  ["a ticket that has left the stream",652,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'beaf6fa687039b4ed559cd4f393a8861e14e5a5f27edfde64c22c4cdb905c8ca';
const FURTHER_CAPTIONS = [
  [
    "3 files of 4 tickets, read one after another: c is card, l is loan, f is fraud. As shipped, a batch is the next 4 tickets of the stream, so every batch holds one label.",
    "The buffer takes the first 5 tickets, and hands out nothing yet.",
    "The next ticket, l2, arrives. A spot is drawn at random: spot 1. The ticket in it, c2, goes out, and l2 takes its place.",
    "l3 arrives, and spot 4 is drawn: l1 goes out, and l3 takes its place.",
    "And so on: one ticket out for every ticket in, until the stream ends. c1 has been in the buffer since the start: its spot was never drawn.",
    "The stream has ended. What is left in the buffer is shuffled and handed out: f1, f4, f2, c1, f3.",
    "The batches now hold 2, 3, and 2 labels. 0 of 3 hold one label only, where it was 3 of 3.",
    "But no ticket came out more than 4 places early, because the buffer holds 5. The first batch has no fraud ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
    "Practice variation: read the files in turn, c1 l1 f1 and so on. Through the same buffer, every batch then holds all 3 labels.",
  ],
  [
    "3 files of 3 tickets, read one after another: n is network, p is plan, d is device. As shipped, a batch is the next 3 tickets of the stream, so every batch holds one label.",
    "The buffer takes the first 4 tickets, and hands out nothing yet.",
    "The next ticket, p2, arrives. A spot is drawn at random: spot 0. The ticket in it, n1, goes out, and p2 takes its place.",
    "p3 arrives, and spot 0 is drawn again, so p2 goes out one place after it came in. A ticket can leave at once, or stay for a long time.",
    "And so on: one ticket out for every ticket in, until the stream ends. p1 has been in the buffer since the start: its spot was never drawn.",
    "The stream has ended. What is left in the buffer is shuffled and handed out: p1, d1, d3, d2.",
    "The batches now hold 2, 2, and 1 labels. 1 of 3 holds one label only, where it was 3 of 3.",
    "But no ticket came out more than 3 places early, because the buffer holds 4. The first batch has no device ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
    "Practice variation: read the files in turn, n1 p1 d1 and so on. Through the same buffer, every batch then holds all 3 labels.",
  ],
];
test('the further inputs replay what the Python solution traces, and every pass, batch and count is what their tickets and draws come to', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its tickets and draws come to, found here another way`);
    assert.deepEqual(replay.data.practiceDraws, replay.data.draws, `${replay.label}: the practice draws what the same seed draws`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another run than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.seed, studyOf(input).letters.join(''), `${input.size}/${input.batch}`, built.buffered.steps.length, built.buffered.mixed.join(' '),
    input.draws.spots.join(''), built.buffered.last.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The bank: twelve tickets through a buffer of five with the draws of the seed 3; c1 stays from the start to the end,
  // the batches hold 2, 3 and 2 labels, and l3 comes out four places early. The telecom: nine tickets through a buffer
  // of four with the draws of the seed 2; spot 0 is drawn for the first three tickets that come in, p1 stays, the last
  // batch holds device tickets only, and p2 and p3 come out three places early.
  assert.deepEqual(further().map(({ data: input, trace: built }) => [input.size, input.batch, input.seed, built.buffered.mixed.join(' '), built.buffered.batches.map((group) => group.labels.length),
    built.buffered.single, built.early, studyOf(input).furthest, studyOf(input).kept]), [
    [5, 4, 3, 'c2 l1 l3 l2 c3 l4 c4 f1 f4 f2 c1 f3', [2, 3, 2], 0, 4, ['l3'], ['c1']],
    [4, 3, 2, 'n1 p2 p3 n3 n2 p1 d1 d3 d2', [2, 2, 1], 1, 3, ['p2', 'p3'], ['p1']],
  ]);
  assert.deepEqual(further().map(({ data: input }) => input.names), [['card', 'loan', 'fraud'], ['network', 'plan', 'device']]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its tickets and draws give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its tickets and draws give");
});

test('each further input: the tickets drop into the stream one after another, and as each batch that shipped gets its label, an amber ring closes on it and fades', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'intro');
    const dropped = s.tickets.map((ticket, index) => settles(frames, (item) => item.text === ticket && within(item.x, inStream(index, input)[0]), STREAM_Y + 15, `${label}: ${ticket} in the stream`));
    oneWay(dropped, `${label}: the tickets, in the order of the files`);
    assert.equal(howMany(dropped), s.tickets.length, label);
    const ringed = s.shipped.map((group, k) => {
      const labelled = settles(frames, (item) => item.text === 'one label' && within(item.x, middleOf(k, input.batch)), STREAM_Y + 40, `${label}: the label of shipped batch ${k + 1}`);
      const at = closesOn(frames, AMBER, boxAt(k, input.batch, STREAM_Y), `${label}: shipped batch ${k + 1}`);
      fades(frames, AMBER, boxAt(k, input.batch, STREAM_Y), `${label}: shipped batch ${k + 1}`);
      assert.ok(at > labelled && at > dropped.at(-1), `${label}: as the label of shipped batch ${k + 1} drops in`);
      return at;
    });
    oneWay(ringed, `${label}: the rings, batch after batch`);
    assert.equal(howMany(ringed), 3, label);
  }
});

test('each further input: the buffer takes the first tickets one after another, each flying from its place in the stream to its spot, and leaving its ghost behind', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'fill');
    const starts = s.tickets.slice(0, input.size).map((ticket, index) => {
      const [first] = travels(frames, ticket, inStream(index, input), inSpot(index, input), `${label}, the buffer fills`);
      const [, end] = frames.at(-1);
      assert.ok(within(chipText(end, ticket).x, inSpot(index, input)[0], 1e-6) && within(chipText(end, ticket).y, inSpot(index, input)[1], 1e-6), `${label}: ${ticket} ends in spot ${index}`);
      assert.ok(end.texts.some((item) => item.text === ticket && item.alpha === 0.55 && within(item.x, inStream(index, input)[0], 1e-6)), `${label}: ${ticket} leaves its ghost in the stream`);
      return first;
    });
    oneWay(starts, `${label}: one ticket after another`);
    assert.equal(howMany(starts), input.size, label);
    assert.ok(s.tickets.slice(input.size).every((ticket) => !frames.some(([, drawn]) => chipText(drawn, ticket) && chipText(drawn, ticket).y > STREAM_Y + 15)), `${label}: the rest of the stream waits`);
  }
});

test('each further input: each step of the buffer is shown as it happened: the drawn spot is marked, its ticket goes out to its place, and the next ticket of the stream takes the spot', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, timeline: laid } = replay;
    const s = studyOf(input);
    const held = s.tickets.slice(0, input.size);
    assert.equal(laid.picks.length, s.buffered.steps.length, label);
    s.buffered.steps.forEach((step, index) => {
      const pick = laid.picks[index];
      // From just inside the step: where one step ends the next begins, and the two can meet a rounding apart.
      const frames = momentsIn({ start: pick.start + 1e-6, duration: pick.end - pick.start - 1e-6 }).map((t) => [t, drawnFor(replay, t)]);
      const mark = (drawn) => drawn.strokes.find((item) => item.color === INK && within(item.x, spotX(step.spot, input) - 2, 1e-6) && within(item.y, BUFFER_Y - 2, 1e-6) && item.w === SLOT_W + 4);
      assert.ok(frames.every(([, drawn]) => mark(drawn)), `${label}, step ${index + 1}: spot ${step.spot} is marked all through the step`);
      assert.equal(replay.at(pick.start + 0.01).slots[step.spot], step.out, `${label}, step ${index + 1}: ${step.out} stands in it`);
      const [outFrom, outTo] = travels(frames, step.out, inSpot(step.spot, input), outAt(index, input), `${label}, step ${index + 1}`);
      const [inFrom] = travels(frames, step.in, inStream(input.size + index, input), inSpot(step.spot, input), `${label}, step ${index + 1}`);
      assert.ok(inFrom > outTo && outFrom > pick.start, `${label}, step ${index + 1}: ${step.out} goes out, and then ${step.in} comes in`);
      held[step.spot] = step.in;
      assert.deepEqual(replay.at(pick.end - 0.001).slots, held, `${label}: after step ${index + 1} the spots hold ${held.join(' ')}`);
      if (index > 0) assert.ok(pick.start >= laid.picks[index - 1].end - 1e-9, `${label}: one step after the other`);
    });
    assert.deepEqual(held, s.buffered.held, label);
    const frames = framesIn(replay, 'drain');
    const starts = s.buffered.last.map((ticket, index) => travels(frames, ticket, inSpot(input.draws.order[index], input), outAt(s.buffered.steps.length + index, input), `${label}, the end of the stream`)[0]);
    oneWay(starts, `${label}: what is left goes out one after another, in the order of the shuffle`);
    assert.equal(howMany(starts), input.size, label);
    assert.deepEqual(replay.at(beatIn(replay, 'drain').start + beatIn(replay, 'drain').duration - 0.01).outs, s.buffered.mixed, label);
  }
});

test('each further input: as the labels of each new batch drop in, a green ring closes on its tickets and fades, one batch after another, and then the count rises in', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'result');
    const ringed = s.buffered.batches.map((group, k) => {
      const text = group.labels.length === 1 ? 'one label' : `labels: ${group.labels.join(' ')}`;
      const labelled = settles(frames, (item) => item.text === text && within(item.x, middleOf(k, input.batch)) && item.y > OUT_Y, OUT_Y + 40, `${label}: the labels of batch ${k + 1}`);
      const at = closesOn(frames, GREEN, boxAt(k, input.batch, OUT_Y), `${label}: batch ${k + 1} of what came out`);
      fades(frames, GREEN, boxAt(k, input.batch, OUT_Y), `${label}: batch ${k + 1} of what came out`);
      assert.ok(at > labelled, `${label}: as the labels of batch ${k + 1} drop in`);
      return at;
    });
    oneWay(ringed, `${label}: the rings, batch after batch`);
    assert.equal(howMany(ringed), 3, label);
    const counted = settles(frames, (item) => item.text === `batches with one label only: 3 of 3 as shipped, ${s.buffered.single} of 3 with the buffer`, 284, `${label}: the count`, true);
    assert.ok(counted > ringed.at(-1), `${label}: the count follows the batches`);
  }
});

test('each further input: the limit rises in, a line is drawn from the stream down to the row out for each ticket that came out the most places early, one after another, then an ink ring closes on the first batch and fades', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'limit');
    const said = settles(frames, (item) => item.text === `no ticket came out more than ${s.early} places early: a buffer of ${input.size} mixes only what is within its reach`, 304, `${label}: the limit`, true);
    const strokes = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === INK && item.alpha > 0);
    const lines = s.furthest.map((ticket) => {
      const from = s.tickets.indexOf(ticket);
      const to = s.buffered.mixed.indexOf(ticket);
      const [x0, y0, x1, y1] = [placeX(from, input.batch) + CHIP_W / 2, STREAM_Y + CHIP_H + 3, placeX(to, input.batch) + CHIP_W / 2, OUT_Y - 3];
      const items = frames.map(([t, drawn]) => [t, strokes(drawn).find((item) => within(item.box[2], x0) && within(item.box[1], y0))]).filter(([, item]) => item);
      const ends = items.map(([, item]) => item.box[3]);
      assert.ok(ends.length > 0, `${label}: the line of ${ticket} is drawn`);
      oneWay(ends, `${label}: the line of ${ticket}`);
      assert.ok(howMany(ends) >= 5 && within(ends[0], y0, 12), `${label}: the line of ${ticket} is drawn from the stream`);
      const whole = items.find(([, item]) => within(item.box[3], y1) && within(item.box[0], x1));
      assert.ok(whole, `${label}: the line of ${ticket} reaches its place out, ${from - to} places to the left`);
      return [items[0][0], whole[0]];
    });
    const starts = new Set(frames.flatMap(([, drawn]) => strokes(drawn).filter((item) => within(item.box[1], STREAM_Y + 25)).map((item) => item.box[2].toFixed(1))));
    assert.equal(starts.size, s.furthest.length, `${label}: a line for those tickets and no other`);
    oneWay(lines.map(([first]) => first), `${label}: the lines, one after another`);
    assert.equal(howMany(lines.map(([first]) => first)), s.furthest.length, label);
    assert.ok(lines[0][0] > said, `${label}: once the limit is said`);
    const first = closesOn(frames, INK, boxAt(0, input.batch, OUT_Y), `${label}: the first batch`);
    fades(frames, INK, boxAt(0, input.batch, OUT_Y), `${label}: the first batch`);
    assert.ok(first > Math.max(...lines.map(([, whole]) => whole)), `${label}: once every line is whole`);
    assert.deepEqual(strokes(frames.at(-1)[1]).filter((item) => within(item.box[1], STREAM_Y + 25, 3)), [], `${label}: the lines have faded before the step ends`);
  }
});

test('each further input: the practice tickets drop into their row one after another, and as the labels of each batch drop in, an amber ring closes on it and fades; then its line rises in', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const s = studyOf(input);
    const frames = framesIn(replay, 'practice');
    const dropped = s.practice.mixed.map((ticket, index) => settles(frames, (item) => item.text === ticket && within(item.x, placeX(index, input.batch) + CHIP_W / 2) && item.y > PRACTICE_Y, PRACTICE_Y + 15, `${label}: ${ticket} in the practice row`));
    oneWay(dropped, `${label}: the tickets of the row`);
    assert.equal(howMany(dropped), s.practice.mixed.length, label);
    const ringed = s.practice.batches.map((group, k) => {
      const labelled = settles(frames, (item) => item.text === `labels: ${group.labels.join(' ')}` && within(item.x, middleOf(k, input.batch)) && item.y > PRACTICE_Y, PRACTICE_Y + 40, `${label}: the labels of practice batch ${k + 1}`);
      const at = closesOn(frames, AMBER, boxAt(k, input.batch, PRACTICE_Y), `${label}: practice batch ${k + 1}`);
      fades(frames, AMBER, boxAt(k, input.batch, PRACTICE_Y), `${label}: practice batch ${k + 1}`);
      assert.ok(at > labelled && at > dropped.at(-1), `${label}: as the labels of practice batch ${k + 1} drop in`);
      return at;
    });
    oneWay(ringed, `${label}: the rings, batch after batch`);
    assert.equal(howMany(ringed), 3, label);
    const line = settles(frames, (item) => item.text === 'practice: read the files in turn first, and the same buffer mixes all the labels', 398, `${label}: the practice line`, true);
    assert.ok(line > ringed.at(-1), `${label}: the practice line follows its batches`);
  }
});

// The schedule of every move, written here from the published one: while the buffer fills, ticket i flies from
// 0.4 + 0.55 i s into the step for 0.5 s; each further ticket of the stream marks its spot for 3.2 s from 0.7 s into
// the first step, for 3.0 s from 0.6 s into the second, and the rest share the 4.0 s from 0.4 s into the rest; within
// its time the ticket out flies from 0.3 to 0.62 of it, and the ticket in from 0.66 to 0.98; and what is left flies
// from 0.6 + 0.6 i s into the drain for 0.5 s.
const scheduleOf = (replay) => {
  const { data: input } = replay;
  const s = studyOf(input);
  const at = (kind) => beatIn(replay, kind).start;
  const flights = s.tickets.slice(0, input.size).map((ticket, index) => ({ ticket, from: ['stream', index], to: ['slot', index], start: at('fill') + 0.4 + index * 0.55, length: 0.5 }));
  const picks = [];
  const quick = 4.0 / Math.max(1, s.buffered.steps.length - 2);
  s.buffered.steps.forEach((step, index) => {
    const [start, length] = index === 0 ? [at('first') + 0.7, 3.2] : (index === 1 ? [at('second') + 0.6, 3.0] : [at('rest') + 0.4 + (index - 2) * quick, quick]);
    picks.push({ spot: step.spot, start, end: start + length });
    flights.push({ ticket: step.out, from: ['slot', step.spot], to: ['out', index], start: start + length * 0.3, length: length * 0.32 });
    flights.push({ ticket: step.in, from: ['stream', input.size + index], to: ['slot', step.spot], start: start + length * 0.66, length: length * 0.32 });
  });
  s.buffered.last.forEach((ticket, index) => flights.push({ ticket, from: ['slot', input.draws.order[index]], to: ['out', s.buffered.steps.length + index], start: at('drain') + 0.6 + index * 0.6, length: 0.5 }));
  return { flights, picks };
};
// The middle of a ticket's text at a place: in the stream, in a spot, or out.
const textAt = ([kind, index], input) => (kind === 'stream' ? inStream(index, input) : (kind === 'slot' ? inSpot(index, input) : outAt(index, input)));

test("each further input: every ticket flies on the lesson's schedule, in a straight line from its place to its place, eased in and out", () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, timeline: laid } = replay;
    const { flights, picks } = scheduleOf(replay);
    assert.equal(laid.flights.length, flights.length, label);
    laid.flights.forEach((flight, index) => {
      const want = flights[index];
      assert.deepEqual([flight.ticket, flight.from, flight.to], [want.ticket, want.from, want.to], `${label}: move ${index + 1}`);
      assert.ok(within(flight.start, want.start, 1e-9) && within(flight.end, want.start + want.length, 1e-9), `${label}: ${want.ticket} flies from ${want.start.toFixed(2)} s for ${want.length.toFixed(2)} s`);
      const [x0, y0] = textAt(want.from, input);
      const [x1, y1] = textAt(want.to, input);
      for (const part of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const eased = part * part * (3 - 2 * part);
        const drawn = drawnFor(replay, want.start + part * want.length);
        const seen = drawn.texts.filter((item) => item.text === want.ticket && item.color === BG && item.alpha === 1);
        assert.equal(seen.length, 1, `${label}: ${want.ticket} is drawn once, on its way`);
        assert.ok(within(seen[0].x, x0 + (x1 - x0) * eased, 1e-6) && within(seen[0].y, y0 + (y1 - y0) * eased, 1e-6),
          `${label}: ${want.ticket} is ${Math.round(eased * 100)}% of the way at ${Math.round(part * 100)}% of its time`);
      }
    });
    assert.equal(laid.picks.length, picks.length, label);
    laid.picks.forEach((pick, index) => assert.ok(pick.spot === picks[index].spot && within(pick.start, picks[index].start, 1e-9) && within(pick.end, picks[index].end, 1e-9),
      `${label}: step ${index + 1} marks spot ${picks[index].spot} from ${picks[index].start.toFixed(2)} s`));
  }
});

test('each further input: at every moment each ticket is in one place, the stream, a spot, on its way, or out, and what is out is the start of the order the Python run gives', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, timeline: laid } = replay;
    const s = studyOf(input);
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      const waiting = at.stream.filter((entry) => !entry.left).map((entry) => entry.ticket);
      const held = at.slots.filter(Boolean);
      const going = at.flying.map((move) => move.ticket);
      const out = at.outs.filter(Boolean);
      assert.deepEqual([...waiting, ...held, ...going, ...out].sort(), [...s.tickets].sort(), `${label}: every ticket at ${t.toFixed(2)}`);
      assert.ok(held.length + at.flying.filter((move) => move.to[0] === 'slot').length <= input.size, `${label}: the buffer never holds more than ${input.size} at ${t.toFixed(2)}`);
      assert.deepEqual(out, s.buffered.mixed.slice(0, out.length), `${label}: out in the order of the run at ${t.toFixed(2)}`);
      assert.ok(at.outs.slice(out.length).every((entry) => entry === null), label);
      assert.deepEqual(at.stream.map((entry) => entry.left), s.tickets.map((_, index) => index < s.tickets.length - waiting.length), `${label}: the stream is taken from its front`);
    }
  }
});

test('each further input: every sampled moment is consistent, values in range and steps that only add; every ring and line has faded, and everything is in place, before its step ends', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, timeline: laid } = replay;
    const count = 3 * input.batch;
    let before = null;
    for (let t = 0; t <= laid.duration; t += 0.2) {
      const at = replay.at(t);
      assert.deepEqual([at.stream.length, at.slots.length, at.outs.length, at.key.length], [count, input.size, count, 3], label);
      const alphas = [...at.stream.map((entry) => entry.shown), ...at.shippedMarks.map((mark) => mark.alpha), at.bufferShown, ...at.outMarks.map((mark) => mark.alpha), at.counts.alpha, at.limit.alpha,
        ...at.practice.row, ...at.practice.marks, at.practice.line];
      for (const value of alphas) assert.ok(value >= 0 && value <= 1, label);
      const values = [...alphas, ...at.stream.map((entry) => Number(entry.left)), at.outs.filter(Boolean).length];
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t.toFixed(1)}`));
      before = values;
    }
    for (const beat of laid.beats) {
      const end = replay.at(beat.start + beat.duration - 1e-6);
      assert.deepEqual([end.rings, end.flying], [[], []], `${label}: no ring and no ticket on its way at the end of ${beat.kind}`);
      assert.ok(end.links.every((link) => link.alpha === 0), `${label}: no line at the end of ${beat.kind}`);
      const alphas = [...end.stream.map((entry) => entry.shown), ...end.shippedMarks.map((mark) => mark.alpha), ...end.outMarks.map((mark) => mark.alpha), end.counts.alpha, end.limit.alpha,
        ...end.practice.row, ...end.practice.marks, end.practice.line, end.bufferShown];
      assert.ok(alphas.every((value) => value === 0 || value === 1), `${label}: everything is in place at the end of ${beat.kind}`);
    }
  }
});

test('each further input ends on the picture its tickets give, text by text and box by box, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// input, the bank's or the telecom's with changes, a path and a value each (GONE takes the name away), or a whole
// input; the draws of other seeds are those of the real generator. Each is drawn (key null), or refused at the first
// limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's tickets", "base": "lesson", "changes": [], "key": null},
  {"name": "the lesson's tickets with every number written with a decimal point", "base": null, "changes": [], "input": {"files": [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]], "size": 4.0, "batch": 4.0, "seed": 0.0, "draws": {"spots": [3.0, 3.0, 0.0, 2.0, 3.0, 3.0, 2.0, 3.0], "order": [1.0, 0.0, 3.0, 2.0]}, "practiceDraws": {"spots": [3.0, 3.0, 0.0, 2.0, 3.0, 3.0, 2.0, 3.0], "order": [1.0, 0.0, 3.0, 2.0]}}, "key": null},
  {"name": "the lesson's tickets with the lesson's names written out", "base": "lesson", "changes": [[["names"], ["billing", "outage", "refund"]]], "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its seed", "base": "lesson", "changes": [[["seed"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "lesson", "changes": [[["note"], "exported by label"]], "key": "fields"},
  {"name": "an input with names and a note besides", "base": "lesson", "changes": [[["names"], ["billing", "outage", "refund"]], [["note"], "exported by label"]], "key": "fields"},
  {"name": "an input with a note in place of its practice draws", "base": "lesson", "changes": [[["practiceDraws"], "@gone@"], [["note"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}]], "key": "fields"},
  {"name": "a batch of 2", "base": "lesson", "changes": [[["batch"], 2]], "key": "batch"},
  {"name": "a batch of 5", "base": "lesson", "changes": [[["batch"], 5]], "key": "batch"},
  {"name": "a batch written as text", "base": "lesson", "changes": [[["batch"], "4"]], "key": "batch"},
  {"name": "a batch of true", "base": "lesson", "changes": [[["batch"], true]], "key": "batch"},
  {"name": "a batch of 3.5", "base": "lesson", "changes": [[["batch"], 3.5]], "key": "batch"},
  {"name": "no batch, a null in its place", "base": "lesson", "changes": [[["batch"], null]], "key": "batch"},
  {"name": "two files", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"]]]], "key": "files"},
  {"name": "four files", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"], ["x1", "x2", "x3", "x4"]]]], "key": "files"},
  {"name": "a file written as text", "base": "lesson", "changes": [[["files", 1], "o1 o2 o3 o4"]], "key": "files"},
  {"name": "files written as a record", "base": "lesson", "changes": [[["files"], {"b": ["b1", "b2", "b3", "b4"]}]], "key": "files"},
  {"name": "a file of 3 tickets with batches of 4", "base": "lesson", "changes": [[["files", 1], ["o1", "o2", "o3"]]], "key": "file length"},
  {"name": "a file of 5 tickets with batches of 4", "base": "lesson", "changes": [[["files", 1], ["o1", "o2", "o3", "o4", "o5"]]], "key": "file length"},
  {"name": "a ticket numbered from 0", "base": "lesson", "changes": [[["files", 0], ["b0", "b1", "b2", "b3"]]], "key": "tickets"},
  {"name": "tickets out of their order", "base": "lesson", "changes": [[["files", 0], ["b2", "b1", "b3", "b4"]]], "key": "tickets"},
  {"name": "a ticket of another label in a file", "base": "lesson", "changes": [[["files", 0], ["b1", "b2", "o3", "b4"]]], "key": "tickets"},
  {"name": "tickets of capital letters", "base": "lesson", "changes": [[["files", 0], ["B1", "B2", "B3", "B4"]]], "key": "tickets"},
  {"name": "a ticket that is a number", "base": "lesson", "changes": [[["files", 0], [1, "b2", "b3", "b4"]]], "key": "tickets"},
  {"name": "tickets of two letters", "base": "lesson", "changes": [[["files", 0], ["bb1", "bb2", "bb3", "bb4"]]], "key": "tickets"},
  {"name": "a ticket with a space after it", "base": "lesson", "changes": [[["files", 2], ["r1", "r2", "r3", "r4 "]]], "key": "tickets"},
  {"name": "tickets of an accented letter", "base": "lesson", "changes": [[["files", 0], ["é1", "é2", "é3", "é4"]]], "key": "tickets"},
  {"name": "two files of the same label", "base": "lesson", "changes": [[["files", 2], ["o1", "o2", "o3", "o4"]]], "key": "labels"},
  {"name": "the bank's files with the first label twice", "base": "bank", "changes": [[["files", 2], ["c1", "c2", "c3", "c4"]]], "key": "labels"},
  {"name": "a buffer of 2", "base": "lesson", "changes": [[["size"], 2]], "key": "size"},
  {"name": "a buffer of 0", "base": "lesson", "changes": [[["size"], 0]], "key": "size"},
  {"name": "a buffer of 6 for batches of 4", "base": "lesson", "changes": [[["size"], 6]], "key": "size"},
  {"name": "a buffer of 5 for batches of 3", "base": "telecom", "changes": [[["size"], 5]], "key": "size"},
  {"name": "a buffer written as text", "base": "lesson", "changes": [[["size"], "4"]], "key": "size"},
  {"name": "a buffer of 3 for batches of 4, with the draws of the seed 4", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 3], [["batch"], 4], [["seed"], 4], [["draws"], {"spots": [0, 1, 0, 2, 1, 1, 0, 0, 0], "order": [2, 1, 0]}], [["practiceDraws"], {"spots": [0, 1, 0, 2, 1, 1, 0, 0, 0], "order": [2, 1, 0]}]], "key": null},
  {"name": "a buffer of 3 for batches of 3, with the draws of the seed 3", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3"], ["o1", "o2", "o3"], ["r1", "r2", "r3"]]], [["size"], 3], [["batch"], 3], [["seed"], 3], [["draws"], {"spots": [0, 2, 2, 0, 1, 2], "order": [2, 0, 1]}], [["practiceDraws"], {"spots": [0, 2, 2, 0, 1, 2], "order": [2, 0, 1]}]], "key": null},
  {"name": "a buffer of 3 that leaves every batch one label, with the draws of the seed 20", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 3], [["batch"], 4], [["seed"], 20], [["draws"], {"spots": [2, 2, 0, 1, 2, 2, 0, 1, 2], "order": [1, 2, 0]}], [["practiceDraws"], {"spots": [2, 2, 0, 1, 2, 2, 0, 1, 2], "order": [1, 2, 0]}]], "key": null},
  {"name": "a seed of -1", "base": "lesson", "changes": [[["seed"], -1]], "key": "seed"},
  {"name": "a seed of 2 to the 53", "base": "lesson", "changes": [[["seed"], 9007199254740992]], "key": "seed"},
  {"name": "the largest seed JavaScript holds exactly", "base": "lesson", "changes": [[["seed"], 9007199254740991]], "key": null},
  {"name": "a seed written as text", "base": "lesson", "changes": [[["seed"], "0"]], "key": "seed"},
  {"name": "a seed of 0.5", "base": "lesson", "changes": [[["seed"], 0.5]], "key": "seed"},
  {"name": "the bank's files without names", "base": "bank", "changes": [[["names"], "@gone@"]], "key": "lesson names"},
  {"name": "the lesson's files in another order, without names", "base": "lesson", "changes": [[["files"], [["o1", "o2", "o3", "o4"], ["b1", "b2", "b3", "b4"], ["r1", "r2", "r3", "r4"]]]], "key": "lesson names"},
  {"name": "names written as text", "base": "bank", "changes": [[["names"], "card loan fraud"]], "key": "names"},
  {"name": "names written as a text of three letters", "base": "bank", "changes": [[["names"], "clf"]], "key": "names"},
  {"name": "two names", "base": "bank", "changes": [[["names"], ["card", "loan"]]], "key": "names"},
  {"name": "four names", "base": "bank", "changes": [[["names"], ["card", "loan", "fraud", "fee"]]], "key": "names"},
  {"name": "a name of 11 letters", "base": "bank", "changes": [[["names"], ["cardholders", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of 10 letters", "base": "bank", "changes": [[["names"], ["cardholder", "loan", "fraud"]]], "key": null},
  {"name": "every name of 10 letters", "base": "bank", "changes": [[["names"], ["chargeback", "lienholder", "fraudulent"]]], "key": null},
  {"name": "a name of 1 letter", "base": "bank", "changes": [[["names"], ["c", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of 2 letters", "base": "bank", "changes": [[["names"], ["cd", "loan", "fraud"]]], "key": null},
  {"name": "a name that starts with another letter", "base": "bank", "changes": [[["names"], ["debit", "loan", "fraud"]]], "key": "names"},
  {"name": "a capitalized name", "base": "bank", "changes": [[["names"], ["Card", "loan", "fraud"]]], "key": "names"},
  {"name": "a name with a capital inside", "base": "bank", "changes": [[["names"], ["cArd", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of two words", "base": "bank", "changes": [[["names"], ["cash card", "loan", "fraud"]]], "key": "names"},
  {"name": "a name that is a number", "base": "bank", "changes": [[["names"], [7, "loan", "fraud"]]], "key": "names"},
  {"name": "a name that is null", "base": "bank", "changes": [[["names"], [null, "loan", "fraud"]]], "key": "names"},
  {"name": "the names in another order", "base": "bank", "changes": [[["names"], ["loan", "card", "fraud"]]], "key": "names"},
  {"name": "the lesson's names for the bank's files", "base": "bank", "changes": [[["names"], ["billing", "outage", "refund"]]], "key": "names"},
  {"name": "names at the end of the alphabet", "base": "lesson", "changes": [[["files"], [["x1", "x2", "x3", "x4"], ["y1", "y2", "y3", "y4"], ["z1", "z2", "z3", "z4"]]], [["names"], ["xray", "yield", "zone"]], [["size"], 4], [["batch"], 4], [["seed"], 0], [["draws"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}], [["practiceDraws"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}]], "key": null},
  {"name": "draws without an order", "base": "lesson", "changes": [[["draws", "order"], "@gone@"]], "key": "draws"},
  {"name": "draws written as a list", "base": "lesson", "changes": [[["draws"], [[3, 3, 0, 2, 3, 3, 2, 3], [1, 0, 3, 2]]]], "key": "draws"},
  {"name": "draws with a note besides", "base": "lesson", "changes": [[["draws", "note"], "seed 0"]], "key": "draws"},
  {"name": "one spot too few", "base": "lesson", "changes": [[["draws", "spots"], [3, 3, 0, 2, 3, 3, 2]], [["practiceDraws", "spots"], [3, 3, 0, 2, 3, 3, 2]]], "key": "spots"},
  {"name": "one spot too many", "base": "lesson", "changes": [[["draws", "spots"], [3, 3, 0, 2, 3, 3, 2, 3, 0]], [["practiceDraws", "spots"], [3, 3, 0, 2, 3, 3, 2, 3, 0]]], "key": "spots"},
  {"name": "a spot of 4 in a buffer of 4", "base": "lesson", "changes": [[["draws", "spots"], [4, 3, 0, 2, 3, 3, 2, 3]], [["practiceDraws", "spots"], [4, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of -1", "base": "lesson", "changes": [[["draws", "spots"], [-1, 3, 0, 2, 3, 3, 2, 3]], [["practiceDraws", "spots"], [-1, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot written as text", "base": "lesson", "changes": [[["draws", "spots"], ["3", 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of true", "base": "lesson", "changes": [[["draws", "spots"], [true, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of 1.5", "base": "lesson", "changes": [[["draws", "spots"], [1.5, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "an order with a spot twice", "base": "lesson", "changes": [[["draws", "order"], [1, 1, 3, 2]], [["practiceDraws", "order"], [1, 1, 3, 2]]], "key": "order"},
  {"name": "an order one short", "base": "lesson", "changes": [[["draws", "order"], [1, 0, 3]], [["practiceDraws", "order"], [1, 0, 3]]], "key": "order"},
  {"name": "an order with a spot of 4", "base": "lesson", "changes": [[["draws", "order"], [1, 0, 4, 2]], [["practiceDraws", "order"], [1, 0, 4, 2]]], "key": "order"},
  {"name": "an order of true and three spots", "base": "lesson", "changes": [[["draws", "order"], [true, 0, 3, 2]], [["practiceDraws", "order"], [true, 0, 3, 2]]], "key": "order"},
  {"name": "an order written as text", "base": "lesson", "changes": [[["draws", "order"], "1032"]], "key": "order"},
  {"name": "practice draws with other spots", "base": "lesson", "changes": [[["practiceDraws", "spots"], [0, 3, 0, 2, 3, 3, 2, 3]]], "key": "practice draws"},
  {"name": "practice draws with another order", "base": "lesson", "changes": [[["practiceDraws", "order"], [0, 1, 3, 2]]], "key": "practice draws"},
  {"name": "practice draws without an order", "base": "lesson", "changes": [[["practiceDraws", "order"], "@gone@"]], "key": "practice draws"},
  {"name": "practice draws with true where the draws have 1", "base": "lesson", "changes": [[["practiceDraws", "order"], [true, 0, 3, 2]]], "key": "practice draws"},
  {"name": "practice draws with a note besides", "base": "lesson", "changes": [[["practiceDraws", "note"], "seed 0"]], "key": "practice draws"},
  {"name": "practice draws written as a list", "base": "lesson", "changes": [[["practiceDraws"], [[3, 3, 0, 2, 3, 3, 2, 3], [1, 0, 3, 2]]]], "key": "practice draws"},
  {"name": "draws that hand the tickets out in the order they came", "base": "lesson", "changes": [[["draws"], {"spots": [0, 1, 2, 3, 0, 1, 2, 3], "order": [0, 1, 2, 3]}], [["practiceDraws"], {"spots": [0, 1, 2, 3, 0, 1, 2, 3], "order": [0, 1, 2, 3]}]], "key": "reach"},
  {"name": "the lesson's buffer with the seed 31, under which no ticket comes out 3 places early", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 31], [["draws"], {"spots": [0, 3, 0, 3, 1, 0, 1, 0], "order": [3, 0, 2, 1]}], [["practiceDraws"], {"spots": [0, 3, 0, 3, 1, 0, 1, 0], "order": [3, 0, 2, 1]}]], "key": "reach"},
  {"name": "the lesson's buffer with the seed 2, under which four tickets come out 3 places early", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 2], [["draws"], {"spots": [0, 0, 0, 2, 1, 2, 2, 1], "order": [1, 3, 2, 0]}], [["practiceDraws"], {"spots": [0, 0, 0, 2, 1, 2, 2, 1], "order": [1, 3, 2, 0]}]], "key": "lines"},
  {"name": "the lesson's buffer with the seed 4, under which a batch of the practice lacks a label", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 4], [["draws"], {"spots": [1, 2, 0, 3, 3, 1, 0, 0], "order": [3, 2, 1, 0]}], [["practiceDraws"], {"spots": [1, 2, 0, 3, 3, 1, 0, 0], "order": [3, 2, 1, 0]}]], "key": "practice"},
  {"name": "the bank's tickets", "base": "bank", "changes": [], "key": null},
  {"name": "the telecom's tickets", "base": "telecom", "changes": [], "key": null},
  {"name": "the telecom's tickets with the draws of the seed 0", "base": "telecom", "changes": [[["seed"], 0], [["draws"], {"spots": [3, 3, 0, 2, 3], "order": [0, 2, 1, 3]}], [["practiceDraws"], {"spots": [3, 3, 0, 2, 3], "order": [0, 2, 1, 3]}]], "key": "practice"},
];
const BASES = { lesson: data, bank: ALTERNATES[0], telecom: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no input at all": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "a list in place of the input": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "an input without its seed": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "an input with a note besides": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "an input with names and a note besides": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "an input with a note in place of its practice draws": "the input holds exactly files, size, batch, seed, draws and practiceDraws, and may hold names",
  "a batch of 2": "a batch is 2: a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "a batch of 5": "a batch is 5: a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "a batch written as text": "a batch is \"4\": a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "a batch of true": "a batch is true: a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "a batch of 3.5": "a batch is 3.5: a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "no batch, a null in its place": "a batch is null: a whole number of tickets from 3, so that a batch can hold all 3 labels, to 4, so that the three batches fit in a row",
  "two files": "the files are [[\"b1\",\"b2\",\"b3\",\"b4\"],[\"o1\",\"o2\",\"o3\",\"o4\"]]: 3 lists of tickets, one for each label, as the key has room for 3",
  "four files": "the files are [[\"b1\",\"b2\",\"b3\",\"b4\"],[\"o1\",\"o2\",\"o3\",\"o4\"],[\"r1\",\"r2\",\"r3\",\"r4\"],[\"x1\",\"x2\",\"x3\",\"x4\"]]: 3 lists of tickets, one for each label, as the key has room for 3",
  "a file written as text": "the files are [[\"b1\",\"b2\",\"b3\",\"b4\"],\"o1 o2 o3 o4\",[\"r1\",\"r2\",\"r3\",\"r4\"]]: 3 lists of tickets, one for each label, as the key has room for 3",
  "files written as a record": "the files are {\"b\":[\"b1\",\"b2\",\"b3\",\"b4\"]}: 3 lists of tickets, one for each label, as the key has room for 3",
  "a file of 3 tickets with batches of 4": "a file holds 3 tickets: each holds exactly a batch, 4, so that as shipped every batch is one file and holds one label",
  "a file of 5 tickets with batches of 4": "a file holds 5 tickets: each holds exactly a batch, 4, so that as shipped every batch is one file and holds one label",
  "a ticket numbered from 0": "a file holds [\"b0\",\"b1\",\"b2\",\"b3\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "tickets out of their order": "a file holds [\"b2\",\"b1\",\"b3\",\"b4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "a ticket of another label in a file": "a file holds [\"b1\",\"b2\",\"o3\",\"b4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "tickets of capital letters": "a file holds [\"B1\",\"B2\",\"B3\",\"B4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "a ticket that is a number": "a file holds [1,\"b2\",\"b3\",\"b4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "tickets of two letters": "a file holds [\"bb1\",\"bb2\",\"bb3\",\"bb4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "a ticket with a space after it": "a file holds [\"r1\",\"r2\",\"r3\",\"r4 \"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "tickets of an accented letter": "a file holds [\"é1\",\"é2\",\"é3\",\"é4\"]: a ticket is its label's letter, a to z, and its place in the file from 1, as b1, b2, b3",
  "two files of the same label": "the labels of the files are b, o, o: a different letter for each file",
  "the bank's files with the first label twice": "the labels of the files are c, l, c: a different letter for each file",
  "a buffer of 2": "the buffer holds 2: a whole number from 3, so that a ticket can come out 2 places early or more, as the captions count, to 5, one more than a batch, so that no ticket of the last file can reach the first batch, as the caption of the limit says",
  "a buffer of 0": "the buffer holds 0: a whole number from 3, so that a ticket can come out 2 places early or more, as the captions count, to 5, one more than a batch, so that no ticket of the last file can reach the first batch, as the caption of the limit says",
  "a buffer of 6 for batches of 4": "the buffer holds 6: a whole number from 3, so that a ticket can come out 2 places early or more, as the captions count, to 5, one more than a batch, so that no ticket of the last file can reach the first batch, as the caption of the limit says",
  "a buffer of 5 for batches of 3": "the buffer holds 5: a whole number from 3, so that a ticket can come out 2 places early or more, as the captions count, to 4, one more than a batch, so that no ticket of the last file can reach the first batch, as the caption of the limit says",
  "a buffer written as text": "the buffer holds \"4\": a whole number from 3, so that a ticket can come out 2 places early or more, as the captions count, to 5, one more than a batch, so that no ticket of the last file can reach the first batch, as the caption of the limit says",
  "a seed of -1": "the seed is -1: a whole number from 0 that JavaScript holds exactly, with which the Python suite draws the spots and the order",
  "a seed of 2 to the 53": "the seed is 9007199254740992: a whole number from 0 that JavaScript holds exactly, with which the Python suite draws the spots and the order",
  "a seed written as text": "the seed is \"0\": a whole number from 0 that JavaScript holds exactly, with which the Python suite draws the spots and the order",
  "a seed of 0.5": "the seed is 0.5: a whole number from 0 that JavaScript holds exactly, with which the Python suite draws the spots and the order",
  "the bank's files without names": "the labels c, l, f have no names: an input without names has the lesson's labels, b, o and r, which are billing, outage, refund",
  "the lesson's files in another order, without names": "the labels o, b, r have no names: an input without names has the lesson's labels, b, o and r, which are billing, outage, refund",
  "names written as text": "the names are \"card loan fraud\": a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "names written as a text of three letters": "the names are \"clf\": a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "two names": "the names are [\"card\",\"loan\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "four names": "the names are [\"card\",\"loan\",\"fraud\",\"fee\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name of 11 letters": "the names are [\"cardholders\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name of 1 letter": "the names are [\"c\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name that starts with another letter": "the names are [\"debit\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a capitalized name": "the names are [\"Card\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name with a capital inside": "the names are [\"cArd\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name of two words": "the names are [\"cash card\",\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name that is a number": "the names are [7,\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "a name that is null": "the names are [null,\"loan\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "the names in another order": "the names are [\"loan\",\"card\",\"fraud\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "the lesson's names for the bank's files": "the names are [\"billing\",\"outage\",\"refund\"]: a word for each label, of 2 to 10 letters a to z, that starts with its label's letter, which the key writes beside its color",
  "draws without an order": "the draws are {\"spots\":[3,3,0,2,3,3,2,3]}: they hold exactly spots and order",
  "draws written as a list": "the draws are [[3,3,0,2,3,3,2,3],[1,0,3,2]]: they hold exactly spots and order",
  "draws with a note besides": "the draws are {\"spots\":[3,3,0,2,3,3,2,3],\"order\":[1,0,3,2],\"note\":\"seed 0\"}: they hold exactly spots and order",
  "one spot too few": "the spots are [3,3,0,2,3,3,2]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "one spot too many": "the spots are [3,3,0,2,3,3,2,3,0]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "a spot of 4 in a buffer of 4": "the spots are [4,3,0,2,3,3,2,3]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "a spot of -1": "the spots are [-1,3,0,2,3,3,2,3]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "a spot written as text": "the spots are [\"3\",3,0,2,3,3,2,3]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "a spot of true": "the spots are [true,3,0,2,3,3,2,3]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "a spot of 1.5": "the spots are [1.5,3,0,2,3,3,2,3]: one for each of the 8 tickets that come in once the buffer is full, each a spot of the buffer from 0 to 3",
  "an order with a spot twice": "the order is [1,1,3,2]: each spot of the buffer from 0 to 3 once, the order in which the shuffle at the end hands out what is left",
  "an order one short": "the order is [1,0,3]: each spot of the buffer from 0 to 3 once, the order in which the shuffle at the end hands out what is left",
  "an order with a spot of 4": "the order is [1,0,4,2]: each spot of the buffer from 0 to 3 once, the order in which the shuffle at the end hands out what is left",
  "an order of true and three spots": "the order is [true,0,3,2]: each spot of the buffer from 0 to 3 once, the order in which the shuffle at the end hands out what is left",
  "an order written as text": "the order is \"1032\": each spot of the buffer from 0 to 3 once, the order in which the shuffle at the end hands out what is left",
  "practice draws with other spots": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "practice draws with another order": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "practice draws without an order": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "practice draws with true where the draws have 1": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "practice draws with a note besides": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "practice draws written as a list": "the practice draws are not the draws: the practice runs the same buffer with the same seed, and what a seed draws does not depend on the tickets",
  "draws that hand the tickets out in the order they came": "no ticket comes out more than 0 places early, where a buffer of 4 can move one 3: the lines of the limit show the tickets that reach it",
  "the lesson's buffer with the seed 31, under which no ticket comes out 3 places early": "no ticket comes out more than 2 places early, where a buffer of 4 can move one 3: the lines of the limit show the tickets that reach it",
  "the lesson's buffer with the seed 2, under which four tickets come out 3 places early": "4 tickets come out 3 places early: their lines are drawn 0.3 s apart from 1 s, and only 3 are whole when the ring on the first batch closes at 2.3 s",
  "the lesson's buffer with the seed 4, under which a batch of the practice lacks a label": "batch 2 of the practice holds the labels b, o: its line says that with the files read in turn the same buffer mixes all 3 labels into every batch",
  "the telecom's tickets with the draws of the seed 0": "batch 1 of the practice holds the labels n, p: its line says that with the files read in turn the same buffer mixes all 3 labels into every batch",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['batch', /^a batch is /],
  ['files', /^the files are /],
  ['file length', /^a file holds \d+ tickets: each holds exactly a batch/],
  ['tickets', /^a file holds [^\d].*: a ticket is its label's letter/],
  ['labels', /^the labels of the files are /],
  ['size', /^the buffer holds /],
  ['seed', /^the seed is /],
  ['lesson names', /^the labels .+ have no names: an input without names/],
  ['names', /^the names are /],
  ['draws', /^the draws are /],
  ['spots', /^the spots are /],
  ['order', /^the order is /],
  ['practice draws', /^the practice draws are not the draws: /],
  ['reach', /^no ticket comes out more than \d+ places early, where a buffer of /],
  ['lines', /^\d+ tickets come out \d+ places early: their lines /],
  ['practice', /^batch \d+ of the practice holds the labels /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these tickets cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [92, 92]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, its captions say what its tickets and draws hold, it
    // finishes on the texts and boxes they give, and it keeps every text on the canvas and apart at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the tickets and draws hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 13, 'thirteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  // JSON's 4.0 is the number 4: the same tickets as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's tickets with every number written with a decimal point"]), trace);
  // Three batches of 4 end at 754 px and their rings, closing in from 6 px out, at 764; batches of 5 would ring past the
  // edge of the canvas, at 902. The key writes a label and a name of 10 letters in 13 characters, which end 10.1 px
  // before the next entry, where 14 would end 3.8 px past that. The lines of the limit are drawn 0.3 s apart from 1 s for 0.5 s each: three are whole at
  // 2.1 s, before the ring on the first batch starts closing at 2.3 s, and a fourth would be whole at 2.4 s.
  assert.ok(placeX(11, 4) + CHIP_W === 754 && boxAt(2, 4, OUT_Y)[0] + boxAt(2, 4, OUT_Y)[2] + 6 === 764 && boxAt(2, 5, OUT_Y)[0] + boxAt(2, 5, OUT_Y)[2] + 6 === 902);
  assert.ok(LEFT + 28 + 13 * 6.3 <= LEFT + 120 - 10 && LEFT + 28 + 14 * 6.3 > LEFT + 120 - 10);
  assert.ok(1 + 2 * 0.3 + 0.5 <= 2.3 && 1 + 3 * 0.3 + 0.5 > 2.3);
  for (const name of ['a buffer of 3 for batches of 4, with the draws of the seed 4', 'a buffer of 3 for batches of 3, with the draws of the seed 3', 'every name of 10 letters', 'a name of 2 letters',
    'the largest seed JavaScript holds exactly', "the bank's tickets", "the telecom's tickets", 'names at the end of the alphabet']) assert.ok(drawn.includes(name), name);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is a count of tickets, of a buffer, of a spot or of labels, one
  // digit each; tickets of two characters, at most five of them in a row as a buffer of five hands out what is left;
  // and the names of the labels, of at most ten letters each. With each at its widest, a buffer of five that keeps a
  // ticket from the start, draws a spot again and leaves one batch one label, the captions would be read at no more
  // than 43.81 characters a second, the limit's the fastest, then the intro's at 40.22: the pace refuses nothing the
  // other limits let through.
  const files = ['a', 'k', 'u'].map((letter) => [1, 2, 3, 4].map((place) => `${letter}${place}`));
  const tickets = files.flat();
  const widest = { size: 5, batch: 4, names: ['abcdefghij', 'klmnopqrst', 'uvwxyzabcd'],
    plain: { tickets, batches: files.map((file) => ({ tickets: file, labels: [file[0][0]] })), single: 3 },
    buffered: { steps: [{ spot: 4, out: 'k1', in: 'k2' }, { spot: 4, out: 'k2', in: 'k3' }, ...['k4', 'u1', 'u2', 'u3', 'u4'].map((ticket) => ({ spot: 3, out: 'a4', in: ticket }))],
      held: ['a1', 'a2', 'a3', 'a4', 'k4'], last: ['a1', 'a2', 'a3', 'a4', 'k4'], order: [0, 1, 2, 3, 4], batches: [{ labels: ['a', 'k'] }, { labels: ['a', 'k', 'u'] }, { labels: ['u'] }], single: 1 },
    early: 4, practice: { plain: ['a1', 'k1', 'u1'], batches: [{ labels: ['a', 'k', 'u'] }, { labels: ['a', 'k', 'u'] }, { labels: ['a', 'k', 'u'] }], single: 0 } };
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const fastest = Object.keys(paces).reduce((best, kind) => (paces[kind] > paces[best] ? kind : best));
  assert.equal(fastest, 'limit');
  assert.ok(within(paces.limit, 43.81, 0.005) && within(paces.intro, 40.22, 0.005), `${paces.limit.toFixed(2)} and ${paces.intro.toFixed(2)} characters a second`);
  assert.ok(paces.limit < 60);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    assert.ok(built.size <= 5 && built.batch <= 4 && built.plain.tickets.every((ticket) => ticket.length === 2) && (built.names ?? []).every((name) => name.length <= 10), replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
