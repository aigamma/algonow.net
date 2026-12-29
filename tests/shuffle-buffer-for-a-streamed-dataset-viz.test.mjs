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
