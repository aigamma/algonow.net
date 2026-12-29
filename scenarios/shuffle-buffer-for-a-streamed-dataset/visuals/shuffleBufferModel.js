// The lesson's animation, without a DOM: the same in_order, shuffled, batches,
// labels_of, and single_label_batches as solution.py (and the practice
// answer's interleaved), run on the same files (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Python's random numbers cannot be made in a
// browser, so the fixture carries the draws of the lesson's seed: the spot for
// every ticket that goes out while the stream runs, and the order of what is
// left. A Python test recomputes them from the real generator. Tests compare
// the trace with python/fixtures/expected-trace.json, which the Python suite
// derives from the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// in_order from solution.py: what shipped, the files read one after another.
export function* inOrder(files) {
  for (const file of files) for (const ticket of file) yield ticket;
}

// shuffled from solution.py, with the draws of its random generator given.
export function* shuffledWith(stream, size, draws) {
  if (size < 1) throw new RangeError('the buffer has to hold at least 1 item');
  const buffer = [];
  let drawn = 0;
  for (const item of stream) {
    if (buffer.length < size) { buffer.push(item); continue; }
    const spot = draws.spots[drawn];
    drawn += 1;
    yield buffer[spot];
    buffer[spot] = item;
  }
  const order = buffer.length === size ? draws.order : buffer.map((_, index) => index);
  for (const index of order) yield buffer[index];
}

// batches from solution.py: a stream cut into lists of `size` items.
export function* batches(stream, size) {
  let batch = [];
  for (const item of stream) {
    batch.push(item);
    if (batch.length === size) { yield batch; batch = []; }
  }
  if (batch.length) yield batch;
}

// labels_of and single_label_batches from solution.py.
export const labelsOf = (batch) => [...new Set(batch.map((ticket) => ticket[0]))].sort();
export const singleLabelBatches = (stream, size) => [...batches(stream, size)].filter((batch) => labelsOf(batch).length === 1).length;

// interleaved from practice_answer.py: the files read in turn.
export function* interleaved(files) {
  let place = 0;
  let took = true;
  while (took) {
    took = false;
    for (const file of files) {
      if (place < file.length) { yield file[place]; took = true; }
    }
    place += 1;
  }
}

const cut = (tickets, size) => [...batches(tickets, size)].map((batch) => ({ tickets: batch, labels: labelsOf(batch) }));

// One pass of the buffer over a stream, with everything the animation shows.
function runOf(stream, size, batch, draws) {
  const plain = [...stream];
  const mixed = [...shuffledWith(plain, size, draws)];
  const held = plain.slice(0, size);
  const steps = plain.slice(size).map((ticket, position) => {
    const spot = draws.spots[position];
    const step = { spot, out: held[spot], in: ticket };
    held[spot] = ticket;
    return step;
  });
  return { plain, steps, held, last: draws.order.map((index) => held[index]), mixed, batches: cut(mixed, batch), single: singleLabelBatches(mixed, batch), spots: draws.spots, order: draws.order };
}

export function buildTrace(data) {
  const { files, size, batch } = data;
  const plain = [...inOrder(files)];
  const buffered = runOf(inOrder(files), size, batch, data.draws);
  let refused = null;
  try { [...shuffledWith(plain, 0, data.draws)]; } catch (error) { refused = error.message; }
  return { size, batch,
    plain: { tickets: plain, batches: cut(plain, batch), single: singleLabelBatches(plain, batch) },
    buffered,
    early: Math.max(...buffered.mixed.map((ticket, place) => plain.indexOf(ticket) - place)),
    late: Math.max(...buffered.mixed.map((ticket, place) => place - plain.indexOf(ticket))),
    refused,
    practice: runOf(interleaved(files), size, batch, data.practiceDraws) };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The stream as shipped, the
// buffer filling, the first two tickets that go out one by one, the rest of
// the stream, the end of the stream, the batches, what a buffer cannot do,
// and the practice variation.
const DURATION = { intro: 4.6, fill: 3.4, first: 4.6, second: 4.2, rest: 4.8, drain: 3.8, result: 4.2, limit: 4.2, practice: 4.2 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { size, batch, plain, buffered, practice } = trace;
  const [one, two] = buffered.steps;
  const kept = buffered.held.filter((ticket) => plain.tickets.slice(0, size).includes(ticket));
  const counts = buffered.batches.map((entry) => entry.labels.length);
  push('intro', `${plain.batches.length} files of ${batch} tickets, read one after another: b is billing, o is outage, r is refund. As shipped, a batch is the next ${batch} tickets of the stream, so every batch holds one label.`);
  push('fill', `The buffer takes the first ${size} tickets, and hands out nothing yet.`);
  push('first', `The next ticket, ${one.in}, arrives. A spot is drawn at random: spot ${one.spot}. The ticket in it, ${one.out}, goes out, and ${one.in} takes its place.`);
  push('second', two.out === one.in
    ? `${two.in} arrives, and spot ${two.spot} is drawn again, so ${two.out} goes out one place after it came in. A ticket can leave at once, or stay for a long time.`
    : `${two.in} arrives, and spot ${two.spot} is drawn: ${two.out} goes out, and ${two.in} takes its place.`);
  push('rest', `And so on: one ticket out for every ticket in, until the stream ends.${kept.length ? ` ${kept[0]} has been in the buffer since the start: its spot was never drawn.` : ''}`);
  push('drain', `The stream has ended. What is left in the buffer is shuffled and handed out: ${buffered.last.join(', ')}.`);
  push('result', `The batches now hold ${counts.slice(0, -1).join(', ')}, and ${counts[counts.length - 1]} labels. ${buffered.single} of ${counts.length} hold one label only, where it was ${plain.single} of ${counts.length}.`);
  push('limit', `But no ticket came out more than ${trace.early} places early, because the buffer holds ${size}.${buffered.batches[0].labels.includes('r') ? '' : ' The first batch has no refund ticket: none was within reach yet.'} A buffer mixes neighbors, and no more.`);
  push('practice', `Practice variation: read the files in turn, ${practice.plain.slice(0, 3).join(' ')} and so on. Through the same buffer, ${practice.batches.every((entry) => entry.labels.length === plain.batches.length) ? `every batch then holds all ${plain.batches.length} labels` : `${practice.single} of ${practice.batches.length} batches hold one label only`}.`);

  // Every move of a ticket, with the second at which it starts and ends:
  // into the buffer while it fills, out of a drawn spot and into it for every
  // further ticket of the stream, and out of the buffer at the end.
  const startOf = (kind) => beats.find((beat) => beat.kind === kind).start;
  const flights = [];
  const picks = [];
  plain.tickets.slice(0, size).forEach((ticket, index) => {
    const start = startOf('fill') + 0.4 + index * 0.55;
    flights.push({ ticket, from: ['stream', index], to: ['slot', index], start, end: start + 0.5 });
  });
  const step = (index, start, length) => {
    const { spot, out, in: incoming } = buffered.steps[index];
    picks.push({ spot, start, end: start + length });
    flights.push({ ticket: out, from: ['slot', spot], to: ['out', index], start: start + length * 0.3, end: start + length * 0.62 });
    flights.push({ ticket: incoming, from: ['stream', size + index], to: ['slot', spot], start: start + length * 0.66, end: start + length * 0.98 });
  };
  step(0, startOf('first') + 0.7, 3.2);
  step(1, startOf('second') + 0.6, 3.0);
  const quick = (DURATION.rest - 0.8) / Math.max(1, buffered.steps.length - 2);
  for (let index = 2; index < buffered.steps.length; index += 1) step(index, startOf('rest') + 0.4 + (index - 2) * quick, quick);
  buffered.last.forEach((ticket, index) => {
    const start = startOf('drain') + 0.6 + index * 0.6;
    flights.push({ ticket, from: ['slot', buffered.order[index]], to: ['out', buffered.steps.length + index], start, end: start + 0.5 });
  });
  return { beats, duration: t, markers: beats.map((beat) => beat.start), flights, picks };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a ticket or a label drops into place; px a ring closes in from
const RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: where every ticket is (in the
// stream, in a spot of the buffer, on its way, or out), which spot was
// drawn, which marks and lines are on show, the rings, and the caption.
// Every motion is over before its step ends, so each step ends on the same picture.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { plain, buffered, practice, size } = trace;
  const slots = Array(size).fill(null);
  const outs = Array(plain.tickets.length).fill(null);
  const left = plain.tickets.map(() => false);
  const flying = [];
  for (const flight of timeline.flights) {
    if (t < flight.start) continue;
    const [fromKind, fromIndex] = flight.from;
    const [toKind, toIndex] = flight.to;
    if (fromKind === 'stream') left[fromIndex] = true;
    if (fromKind === 'slot' && slots[fromIndex] === flight.ticket) slots[fromIndex] = null;
    if (t < flight.end) flying.push({ ticket: flight.ticket, from: flight.from, to: flight.to, progress: (t - flight.start) / (flight.end - flight.start) });
    else if (toKind === 'slot') slots[toIndex] = flight.ticket;
    else outs[toIndex] = flight.ticket;
  }
  const pick = timeline.picks.find((entry) => t >= entry.start && t < entry.end);

  // A ring closes on a box `at` seconds into the step and fades from `goneAt`.
  const rings = [];
  const ring = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  // Intro: each batch that shipped, as its label drops in. Result: each batch of what came out, as its labels drop
  // in. Limit: a line from its place in the stream down to its place out for every ticket that came out the most
  // places early, then a ring on the first batch, which no refund ticket could reach. Practice: each batch of its row.
  const links = [];
  if (beat.kind === 'intro') plain.batches.forEach((_, k) => ring(batchBox(k, trace.batch, STREAM_Y), AMBER, 2.5 + k * 0.4, 3.1 + k * 0.4));
  if (beat.kind === 'result') buffered.batches.forEach((_, k) => ring(batchBox(k, trace.batch, OUT_Y), GREEN, 0.5 + k * 0.5, 1.1 + k * 0.5));
  if (beat.kind === 'limit') {
    buffered.mixed.forEach((ticket, place) => {
      const from = plain.tickets.indexOf(ticket);
      if (from - place === trace.early) links.push({ ticket, from, to: place, reach: ease(ramp(local, 1 + links.length * 0.3, 0.5)), alpha: 1 - ramp(local, 3.2, 0.4) });
    });
    ring(batchBox(0, trace.batch, OUT_Y), INK, 2.3, 2.9);
  }
  if (beat.kind === 'practice') practice.batches.forEach((_, k) => ring(batchBox(k, trace.batch, PRACTICE_Y), AMBER, 2.1 + k * 0.3, 2.6 + k * 0.3));

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, size, batch: trace.batch, rings, links,
    stream: plain.tickets.map((ticket, index) => ({ ticket, shown: state('intro', 0.3 + index * 0.12, 0.3), left: left[index] })),
    shippedMarks: plain.batches.map((entry, index) => ({ labels: entry.labels, alpha: state('intro', 2.4 + index * 0.4, 0.4) })),
    bufferShown: state('fill', 0.1, 0.3), slots, flying, pick: pick ? pick.spot : null, outs,
    outMarks: buffered.batches.map((entry, index) => ({ labels: entry.labels, alpha: state('result', 0.4 + index * 0.5, 0.4) })),
    counts: { shipped: plain.single, buffered: buffered.single, batches: plain.batches.length, alpha: state('result', 2.2, 0.4) },
    limit: { early: trace.early, alpha: state('limit', 0.5, 0.4) },
    practice: { tickets: practice.mixed, batches: practice.batches, row: practice.mixed.map((_, index) => state('practice', 0.4 + index * 0.1, 0.3)),
      marks: practice.batches.map((_, index) => state('practice', 2.0 + index * 0.3, 0.3)), line: state('practice', 3.0, 0.4) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const TINTS = { b: '#8696b8', o: '#5fd4d0', r: '#d98ec2' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, ROW_X = 176, CHIP_W = 40, CHIP_H = 22, PITCH = 46, GAP = 16;
const STREAM_Y = 58, BUFFER_Y = 132, SLOT_W = 56, SLOT_H = 30, SLOT_PITCH = 66, OUT_Y = 214, PRACTICE_Y = 334;
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER };
export { LEFT, ROW_X, CHIP_W, CHIP_H, PITCH, STREAM_Y, OUT_Y, PRACTICE_Y };
const away = (value) => DROP * (1 - ease(value));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Where things are: a place in a row of tickets, a spot of the buffer, and the middle of a batch.
const rowX = (index, batch) => ROW_X + index * PITCH + Math.floor(index / batch) * GAP;
const batchMiddle = (index, batch) => rowX(index * batch, batch) + (batch * PITCH - (PITCH - CHIP_W)) / 2;
const slotX = (spot, size, count, batch) => ROW_X + (rowX(count - 1, batch) + CHIP_W - ROW_X - (size * SLOT_PITCH - (SLOT_PITCH - SLOT_W))) / 2 + spot * SLOT_PITCH;
export { rowX };
// The box a ring closes on: the tickets of one batch in a row. And the two ends of a line from a place in the
// stream down to a place in the row of what came out.
export const batchBox = (index, batch, y) => [rowX(index * batch, batch) - 4, y - 4, batch * PITCH - (PITCH - CHIP_W) + 8, CHIP_H + 8];
export const linkEnds = (from, to, batch) => [[rowX(from, batch) + CHIP_W / 2, STREAM_Y + CHIP_H + 3], [rowX(to, batch) + CHIP_W / 2, OUT_Y - 3]];

function ticket(ctx, text, x, y, alpha = 1, ghost = false) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha * (ghost ? 0.55 : 1);
  if (ghost) {
    ctx.strokeStyle = TINTS[text[0]] || DIM;
    ctx.strokeRect(x + 0.5, y + 0.5, CHIP_W - 1, CHIP_H - 1);
  } else {
    ctx.fillStyle = TINTS[text[0]] || DIM;
    ctx.fillRect(x, y, CHIP_W, CHIP_H);
  }
  label(ctx, text, x + CHIP_W / 2, y + 15, ghost ? (TINTS[text[0]] || DIM) : BG, 10.5, 'center');
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { size, batch, stream } = scene;
  const count = stream.length;
  // The middle of a place, for a ticket that is on its way from one to another.
  const place = ([kind, index]) => {
    if (kind === 'stream') return [rowX(index, batch), STREAM_Y];
    if (kind === 'out') return [rowX(index, batch), OUT_Y];
    return [slotX(index, size, count, batch) + (SLOT_W - CHIP_W) / 2, BUFFER_Y + (SLOT_H - CHIP_H) / 2];
  };
  label(ctx, 'a buffer hands out one of its tickets at random, and takes the next one in', LEFT, 30, INK, 13);

  // The stream, in the order of the files, cut into the batches that shipped.
  say(stream[0].shown, 'the stream', LEFT, STREAM_Y + 15, INK);
  stream.forEach((entry, index) => ticket(ctx, entry.ticket, rowX(index, batch), STREAM_Y - away(entry.shown), entry.shown, entry.left));   // each drops into place
  scene.shippedMarks.forEach((mark, index) => say(mark.alpha, mark.labels.length === 1 ? 'one label' : `labels: ${mark.labels.join(' ')}`, batchMiddle(index, batch), STREAM_Y + 40 - away(mark.alpha), AMBER, 10.5, 'center'));

  // The buffer: its spots, the one that was drawn, and the tickets in them.
  if (scene.bufferShown > 0) {
    say(scene.bufferShown, 'the buffer', LEFT, BUFFER_Y + 19, INK);
    ctx.globalAlpha = scene.bufferShown;
    for (let spot = 0; spot < size; spot += 1) {
      const x = slotX(spot, size, count, batch);
      ctx.fillStyle = CELL;
      ctx.fillRect(x, BUFFER_Y, SLOT_W, SLOT_H);
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x + 0.5, BUFFER_Y + 0.5, SLOT_W - 1, SLOT_H - 1);
      label(ctx, `spot ${spot}`, x + SLOT_W / 2, BUFFER_Y + 46, DIM, 10.5, 'center');
    }
    ctx.globalAlpha = 1;
    if (scene.pick !== null) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(slotX(scene.pick, size, count, batch) - 2, BUFFER_Y - 2, SLOT_W + 4, SLOT_H + 4);
      ctx.lineWidth = 1;
    }
    scene.slots.forEach((held, spot) => { if (held) ticket(ctx, held, ...place(['slot', spot])); });
  }

  // The tickets that came out, cut into batches, and what the batches hold.
  say(scene.bufferShown, 'with the buffer', LEFT, OUT_Y + 15, GREEN);
  scene.outs.forEach((out, index) => {
    if (out) ticket(ctx, out, rowX(index, batch), OUT_Y);
    else if (scene.bufferShown > 0) {
      ctx.globalAlpha = scene.bufferShown;
      ctx.strokeStyle = LINE;
      ctx.strokeRect(rowX(index, batch) + 0.5, OUT_Y + 0.5, CHIP_W - 1, CHIP_H - 1);
      ctx.globalAlpha = 1;
    }
  });
  scene.outMarks.forEach((mark, index) => say(mark.alpha, mark.labels.length === 1 ? 'one label' : `labels: ${mark.labels.join(' ')}`, batchMiddle(index, batch), OUT_Y + 40 - away(mark.alpha), GREEN, 10.5, 'center'));
  scene.flying.forEach((move) => {
    const [fromX, fromY] = place(move.from);
    const [toX, toY] = place(move.to);
    const eased = move.progress * move.progress * (3 - 2 * move.progress);
    ticket(ctx, move.ticket, fromX + (toX - fromX) * eased, fromY + (toY - fromY) * eased);
  });

  const { counts, limit, practice } = scene;
  say(counts.alpha, `batches with one label only: ${counts.shipped} of ${counts.batches} as shipped, ${counts.buffered} of ${counts.batches} with the buffer`, LEFT, 284 + away(counts.alpha), INK);   // each line rises in
  say(limit.alpha, `no ticket came out more than ${limit.early} places early: a buffer of ${size} mixes only what is within its reach`, LEFT, 304 + away(limit.alpha), INK);

  // The practice variation: the files read in turn, through the same buffer.
  say(practice.row[0], 'files in turn', LEFT, PRACTICE_Y + 15, AMBER);
  practice.tickets.forEach((entry, index) => ticket(ctx, entry, rowX(index, batch), PRACTICE_Y - away(practice.row[index]), practice.row[index]));
  practice.batches.forEach((entry, index) => say(practice.marks[index], `labels: ${entry.labels.join(' ')}`, batchMiddle(index, batch), PRACTICE_Y + 40 - away(practice.marks[index]), AMBER, 10.5, 'center'));
  say(practice.line, 'practice: read the files in turn first, and the same buffer mixes all the labels', LEFT, 398 + away(practice.line), AMBER);

  // The key.
  [['b', 'billing'], ['o', 'outage'], ['r', 'refund']].forEach(([letter, name], index) => {
    ctx.fillStyle = TINTS[letter];
    ctx.fillRect(LEFT + index * 120, 448, 20, 14);
    label(ctx, `${letter}: ${name}`, LEFT + index * 120 + 28, 459);
  });
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(404, 449, 22, 12); ctx.lineWidth = 1;
  label(ctx, 'the spot that was drawn', 436, 459);
  ctx.strokeStyle = TINTS.b; ctx.globalAlpha = 0.55; ctx.strokeRect(620.5, 448.5, 21, 13); ctx.globalAlpha = 1;
  label(ctx, 'a ticket that has left the stream', 652, 459);
  ctx.globalAlpha = 1;

  // The lines from a place in the stream down to a place out, each drawn from the stream end.
  ctx.lineWidth = 1.5;
  for (const link of scene.links) {
    if (link.reach <= 0 || link.alpha <= 0) continue;
    const [[x0, y0], [x1, y1]] = linkEnds(link.from, link.to, batch);
    ctx.globalAlpha = link.alpha;
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * link.reach, y0 + (y1 - y0) * link.reach); ctx.stroke();
  }
  // The rings, last: each closes in on its box from CLOSE_IN px out, then fades once it has made its point.
  for (const item of scene.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
