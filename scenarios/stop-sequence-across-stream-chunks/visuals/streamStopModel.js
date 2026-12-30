// The lesson's animation, without a DOM: the same held_back,
// stream_until_stop, and stream_chunk_by_chunk as solution.py (and the
// practice answer's stream_until_any_stop), run on the same six chunks
// (python/fixtures/stream.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further inputs
// (alternate-inputs.json, traced in alternate-traces.json); refuse() turns
// away any input the captions cannot state truthfully or the canvas has no
// room for, with the reason.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// held_back from solution.py: how many characters at the end could start the stop sequence.
export function heldBack(text, stop) {
  const longest = Math.min(text.length, stop.length - 1);
  for (let size = longest; size > 0; size -= 1) {
    if (text.endsWith(stop.slice(0, size))) return size;
  }
  return 0;
}

// stream_until_stop from solution.py.
export function* streamUntilStop(chunks, stop) {
  if (!stop) throw new Error('the stop sequence is empty');
  let buffer = '';
  for (const chunk of chunks) {
    buffer += chunk;
    const position = buffer.indexOf(stop);
    if (position !== -1) {
      if (position > 0) yield buffer.slice(0, position);
      return;
    }
    const keep = heldBack(buffer, stop);
    if (buffer.length > keep) yield buffer.slice(0, buffer.length - keep);
    buffer = buffer.slice(buffer.length - keep);
  }
  if (buffer) yield buffer;
}

// stream_chunk_by_chunk from solution.py: what shipped.
export function* streamChunkByChunk(chunks, stop) {
  for (const chunk of chunks) {
    const position = chunk.indexOf(stop);
    if (position !== -1) {
      if (position > 0) yield chunk.slice(0, position);
      return;
    }
    yield chunk;
  }
}

// stream_until_any_stop from practice_answer.py.
export function* streamUntilAnyStop(chunks, stops) {
  if (!stops.length || stops.includes('')) throw new Error('every stop sequence needs at least one character');
  let buffer = '';
  for (const chunk of chunks) {
    buffer += chunk;
    let earliest = -1;
    for (const stop of stops) {
      const position = buffer.indexOf(stop);
      if (position !== -1 && (earliest === -1 || position < earliest)) earliest = position;
    }
    if (earliest !== -1) {
      if (earliest > 0) yield buffer.slice(0, earliest);
      return;
    }
    let keep = 0;
    for (const stop of stops) keep = Math.max(keep, heldBack(buffer, stop));
    if (buffer.length > keep) yield buffer.slice(0, buffer.length - keep);
    buffer = buffer.slice(buffer.length - keep);
  }
  if (buffer) yield buffer;
}

// Drive a stream one chunk at a time: the pieces sent after each chunk that was read, and how many were read.
export function observe(stream, chunks, stop) {
  let read = 0;
  function* feed() {
    for (const chunk of chunks) { read += 1; yield chunk; }
  }
  const sentAfter = chunks.map(() => []);
  for (const piece of stream(feed(), stop)) sentAfter[read - 1].push(piece);
  return { sentAfter: sentAfter.slice(0, read), read };
}

export function buildTrace(data) {
  const { chunks, stop } = data;
  const { sentAfter, read } = observe(streamUntilStop, chunks, stop);
  let consumed = '';
  let sent = '';
  const steps = sentAfter.map((pieces, index) => {
    consumed += chunks[index];
    sent += pieces.join('');
    const stopped = consumed.includes(stop);
    return { chunk: chunks[index], sent: pieces, held: stopped ? '' : consumed.slice(sent.length), stopped };
  });
  const shipped = [...streamChunkByChunk(chunks, stop)];
  const trace = {
    stop,
    chunks,
    worked: { steps, text: sent, read },
    shipped: { pieces: shipped, text: shipped.join(''), read: observe(streamChunkByChunk, chunks, stop).read },
    practice: { stops: data.practice.stops, chunks: data.practice.chunks, pieces: [...streamUntilAnyStop(data.practice.chunks, data.practice.stops)],
      onlyFirst: [...streamUntilStop(data.practice.chunks, stop)].join('') },
  };
  refuse(trace);
  return trace;
}

export const EM = 0.62;                 // a character of the 10.5px labels, with room for Apple's monospace
export const PACE = 60;                 // characters a second: no caption reads faster
const TURN = /\n[A-Z][A-Za-z]*:/g;      // a turn of a conversation: a line break, a name and a colon
const COMPLETE = 'the stop sequence is complete: none of this is sent';
export const wide = (text, size = 10.5) => text.length * EM * size;

// Every input the figure draws: the captions, the row, the worked stream's line and the practice lines must stay true.
export function refuse(trace) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { chunks, stop, practice } = trace;
  const { steps } = trace.worked;
  const text = chunks.join('');
  if (chunks.length > 7) fail(`${chunks.length} chunks; what shipped sends one every 0.55 s, and an eighth would still be on its way when its step ends`);
  chunks.forEach((chunk, index) => { if (!chunk) fail(`chunk ${index + 1} is empty; each chunk is drawn as a box around its text`); });
  for (const value of [...chunks, stop, ...practice.stops, ...practice.chunks]) {
    if (!/^[ -[\]-~\n]*$/.test(value)) fail(`${JSON.stringify(value)} holds a backslash or a character that is neither printable ASCII nor a line break; the figure writes each character in a cell of 7.2 px, and a line break as \\n`);
  }
  if (!new RegExp(`^${TURN.source}$`).test(stop)) fail(`the stop sequence ${visible(stop)} does not start a turn, a line break, a name and a colon; the captions say what shipped sent on turns that the model made up`);
  const whole = chunks.findIndex((chunk) => chunk.includes(stop));
  if (whole >= 0) fail(`chunk ${whole + 1} holds the whole stop sequence; the captions say no chunk does`);
  const holds = steps.flatMap((step, index) => (step.held ? [index] : []));
  const [hold] = holds;
  const last = steps.findIndex((step) => step.stopped);
  // Held at the end of one chunk and completed by the next, the stop sequence starts in the held text: a turn has its
  // only line break first, so one that started later would lie whole in the next chunk, which the check above refuses.
  if (holds.length !== 1 || last !== hold + 1) {
    fail('the stop sequence does not arrive in two halves, held at the end of one chunk and completed at the start of the next; the captions say it does');
  }
  if ((text.slice(text.indexOf(stop)).match(TURN) || []).length < 2) fail('what shipped sends no turn after the one the stop sequence starts; the captions say turns that the model made up');
  if (hold < 1) fail('the stop sequence starts in chunk 1; the captions send whole chunks before it');
  if (hold > 3) fail(`${hold} chunks come whole before the stop sequence; the step that sends them sends one every 1.2 s and has room for 3`);
  if (!steps[hold].sent.join('')) fail(`chunk ${hold + 1} is all held; the caption says the rest of it is sent`);
  if (trace.worked.read >= chunks.length) fail('the stop sequence is completed in the last chunk; the captions name the chunks that are never read');
  const second = practice.chunks.join('');
  const result = practice.pieces.join('');
  if (practice.stops[0] !== stop) fail(`the practice's first stop sequence is ${visible(practice.stops[0])}; its second line says what the lesson's stop sequence alone does`);
  if (new Set(practice.stops).size !== practice.stops.length) fail('the practice lists a stop sequence twice; its line names each once');
  if (!result) fail('the practice reply ends before its first character; its line says where it ends');
  if (practice.onlyFirst.length <= result.length) fail(`the lesson's stop sequence alone also ends the practice reply at ${visible(result)}; its second line says it runs on`);
  // The stop sequence that ends the practice reply: the shortest that starts where the reply ends completes first.
  const [ending] = practice.stops.filter((value) => second.startsWith(value, result.length)).sort((one, other) => one.length - other.length);
  let edge = 0;
  const edges = practice.chunks.map((chunk) => (edge += chunk.length));
  if (ending && !edges.some((at) => at > result.length && at < result.length + ending.length)) {
    fail(`the practice reply ends at ${visible(ending)}, which arrives whole in one chunk; the caption says it also arrives split`);
  }
  const lefts = boxLefts(chunks);
  if (lefts[chunks.length - 1] + boxWidth(chunks[chunks.length - 1]) + 12 + wide('never read') + 4 > W) fail('the row of chunks and its never read label would run off the canvas');
  // What shipped sends is the row's text without the boxes' padding, and the box of held text holds chunks up to the
  // one that stops the stream, after the worked line, with less padding than the row's boxes: neither can leave the
  // canvas while the row stays on it.
  if (LEFT + widthOf(trace.worked.text) + 14 + wide(COMPLETE) + 4 > W) fail('the label of the complete stop sequence, after what the worked stream sends, would run off the canvas');
  if (practiceLines(practice).some((line) => LEFT + wide(line) + 4 > W)) fail('a practice line would run off the canvas');
  // The key needs no check: at sixty characters a second the first caption holds a stop sequence of at most 46
  // characters as the figure writes it, and the key has room for 58.
  for (const beat of buildTimeline(trace).beats) {
    if (beat.caption.length / beat.duration > PACE) fail(`the ${beat.kind} caption reads at ${(beat.caption.length / beat.duration).toFixed(1)} characters a second; every step holds its caption to ${PACE}`);
  }
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks, what shipped, the
// chunks that are sent at once, the chunk that is partly held, the chunk that
// completes the stop sequence, the comparison, and the practice variation.
const DURATION = { intro: 3.6, shipped: 4.6, emit: 3.4, hold: 3.8, stop: 3.8, compare: 3.4, practice: 3.6 };
const BOX_AT = 0.3, BOX_STEP = 0.4;             // intro: the chunks arrive
const SHIP_AT = 0.5, SHIP_STEP = 0.55;          // shipped: one chunk checked and sent at a time
const EMIT_AT = 0.5, EMIT_STEP = 1.2;           // emit: the chunks that are sent whole
const HANDLE_AT = 0.6;                          // hold and stop: the moment the chunk is handled
// Motion, in seconds: each chunk slides in from the right as it arrives; the frame of the chunk being handled
// slides from one chunk to the next; what a chunk sends travels down from it to the end of its line, and what it
// keeps travels down into the box of held text, which grows to take it.
const ARRIVE_FOR = 0.35, CURSOR_FOR = 0.3, FLY_FOR = 0.45;
export const SLIDE = 24, DROP = 8;

export const visible = (text) => text.replaceAll('\n', '\\n');    // a line break shown as the two characters \n
const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
// The practice's two lines: its stop sequences and where the second reply ends, and where the lesson's alone ends it.
export const practiceLines = (practice) => [
  `practice: with the stop sequences ${listed(practice.stops.map(visible))}, a second reply ends at ${visible(practice.pieces.join(''))}`,
  `with only the first one it runs on: ${visible(practice.onlyFirst)}`,
];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { steps } = trace.worked;
  const holdIndex = steps.findIndex((step) => step.held.length > 0);
  const stopIndex = steps.findIndex((step) => step.stopped);
  const unread = trace.chunks.map((chunk, index) => index + 1).slice(trace.worked.read);
  const whole = steps.slice(0, holdIndex).map((step, index) => index + 1);
  push('intro', `The reply arrives in ${trace.chunks.length} chunks. The stop sequence is ${visible(trace.stop)} and it marks where the reply has to end. It arrives in two halves: at the end of chunk ${holdIndex + 1} and at the start of chunk ${stopIndex + 1}.`);
  push('shipped', `What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all ${trace.shipped.read} were sent on: ${trace.shipped.text.length} characters, with turns of a conversation that the model made up.`);
  const sendsWhole = whole.length === 1 ? 'Chunk 1 ends in nothing of the kind, so it is sent on at once.' : `Chunks ${listed(whole)} end in nothing of the kind, so they are sent on at once.`;
  push('emit', `Now hold back what could be the start of the stop sequence. ${sendsWhole}`);
  const { held } = steps[holdIndex];
  push('hold', `Chunk ${holdIndex + 1} ends in ${visible(held)}, which is how the stop sequence starts. The rest of the chunk is sent, and ${held.length === 1 ? 'that 1 character waits' : `those ${held.length} characters wait`}.`);
  const neverRead = unread.length === 1 ? `chunk ${unread[0]} is never read` : `chunks ${listed(unread)} are never read`;
  push('stop', `Chunk ${stopIndex + 1} completes it: the held text and the new chunk read ${visible(held + steps[stopIndex].chunk)}. The stream ends there. Nothing held is sent, and ${neverRead}.`);
  push('compare', `The customer sees ${visible(trace.worked.text)} and nothing else: ${trace.worked.text.length} characters, where what shipped sent ${trace.shipped.text.length}.`);
  push('practice', `Practice variation: watch for several stop sequences at once. With ${listed(trace.practice.stops.map(visible))}, a second reply ends at ${visible(trace.practice.pieces.join(''))} although its stop sequence also arrives split.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which chunks have arrived, how
// much each way of streaming has sent, what is being held, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const stepped = (kind, at, step, most) => (beatIndex > indexOf(kind) ? most : (beatIndex === indexOf(kind) && local >= at ? Math.min(most, Math.floor((local - at) / step) + 1) : 0));
  const startOf = (kind) => timeline.beats[indexOf(kind)].start;
  const { chunks, stop } = trace;
  const { steps } = trace.worked;
  const text = chunks.join('');
  const stopAt = text.indexOf(stop);
  const holdIndex = steps.findIndex((step) => step.held.length > 0);
  const stopIndex = steps.findIndex((step) => step.stopped);

  const arrived = stepped('intro', BOX_AT, BOX_STEP, chunks.length);
  const shippedCount = stepped('shipped', SHIP_AT, SHIP_STEP, trace.shipped.pieces.length);
  // How many chunks the worked stream has handled: the whole ones, then the held one, then the one that stops it.
  const handled = stepped('emit', EMIT_AT, EMIT_STEP, holdIndex) + stepped('hold', HANDLE_AT, 1, 1) + stepped('stop', HANDLE_AT, 1, 1);
  // The moments at which a chunk arrives, is sent by what shipped, and is handled by the worked stream.
  const arriveMoment = (index) => startOf('intro') + BOX_AT + index * BOX_STEP;
  const shipMoment = (index) => startOf('shipped') + SHIP_AT + index * SHIP_STEP;
  const handleMoment = (index) => (index < holdIndex ? startOf('emit') + EMIT_AT + index * EMIT_STEP : startOf(index === holdIndex ? 'hold' : 'stop') + HANDLE_AT);
  const sent = steps.slice(0, handled).map((step) => step.sent.join('')).join('');
  const held = handled > holdIndex && handled <= stopIndex ? steps[handled - 1].held : '';
  const complete = handled > stopIndex ? steps[holdIndex].held + steps[stopIndex].chunk : '';
  const ended = state('stop', 1.8, 0.5);
  let offset = 0;
  const boxes = chunks.map((chunk, index) => {
    const start = offset;
    offset += chunk.length;
    const inStop = [...chunk].map((char, position) => start + position >= stopAt && start + position < stopAt + stop.length);
    const pointer = (beat.kind === 'shipped' && index === shippedCount - 1 && shippedCount > 0 && local < SHIP_AT + chunks.length * SHIP_STEP)
      || (['emit', 'hold', 'stop'].includes(beat.kind) && index === handled - 1 && handled > 0);
    return { text: chunk, inStop, shown: index < arrived, pointer, unread: index >= trace.worked.read ? ended : 0,
      arrive: index < arrived ? ramp(t, arriveMoment(index), ARRIVE_FOR) : 0 };
  });
  // The frame of the chunk being handled slides from the chunk before; onto the first chunk it drops.
  const pointed = boxes.findIndex((box) => box.pointer);
  const cursor = pointed < 0 ? null
    : { from: pointed - 1, to: pointed, p: ramp(t, beat.kind === 'shipped' ? shipMoment(pointed) : handleMoment(pointed), CURSOR_FOR) };
  // What shipped: the last chunk sent travels down to the end of the line. The worked stream: what the chunk being
  // handled sends travels down to the end of its line, and what it keeps travels into the box of held text.
  const shipFly = shippedCount > 0 ? ramp(t, shipMoment(shippedCount - 1), FLY_FOR) : 0;
  const sentPart = handled > 0 ? steps[handled - 1].sent.join('') : '';
  const workFly = handled > 0
    ? { index: handled - 1, p: ramp(t, handleMoment(handled - 1), FLY_FOR), sent: sentPart, kept: chunks[handled - 1].slice(sentPart.length) } : null;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, stop, stopAt, boxes, cursor, shipFly, workFly,
    shipped: { text: trace.shipped.pieces.slice(0, shippedCount).join(''), count: shippedCount, total: trace.shipped.text.length, read: trace.shipped.read },
    worked: { sent, held, complete, ended, total: trace.worked.text.length, read: trace.worked.read, started: beatIndex >= indexOf('emit') },
    compare: state('compare', 0.5, 0.5), practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const CHAR_W = 7.2;              // one character of the 12px text, drawn at a fixed advance
export const BOX_Y = 78, BOX_H = 30, BOX_GAP = 8, BOX_PAD = 7;
export const SHIPPED_Y = 186, WORKED_Y = 276;
export const COLOR = { ink: INK, dim: DIM, line: LINE, cell: CELL, green: GREEN, amber: AMBER, red: RED };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Text drawn one source character at a time, so that part of it can take another colour.
// A line break is drawn as the two characters \n. Returns the x after the last character.
function typed(ctx, text, x, y, colorOf) {
  ctx.font = `12px ${MONO}`;
  ctx.textAlign = 'left';
  let at = x;
  [...text].forEach((char, index) => {
    const glyph = char === '\n' ? '\\n' : char;
    ctx.fillStyle = colorOf(index);
    ctx.fillText(glyph, at, y, glyph.length * CHAR_W);
    at += glyph.length * CHAR_W;
  });
  return at;
}

export const widthOf = (text) => visible(text).length * CHAR_W;
export const boxWidth = (text) => widthOf(text) + 2 * BOX_PAD;
// Where each chunk's box stands once it has arrived.
export function boxLefts(texts) {
  let x = LEFT;
  return texts.map((text) => { const at = x; x += boxWidth(text) + BOX_GAP; return at; });
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'a stop sequence can arrive in two halves: hold back what could be its start', LEFT, 36, INK, 13);

  // The chunks, in the order they arrive.
  label(ctx, 'the reply, in the chunks that arrive', LEFT, BOX_Y - 12);
  const texts = scene.boxes.map((box) => box.text);
  const lefts = boxLefts(texts);
  scene.boxes.forEach((box, index) => {
    if (!box.shown) return;
    // an arriving chunk slides in from the right
    const width = boxWidth(box.text);
    const x = lefts[index] + SLIDE * (1 - ease(box.arrive));
    ctx.globalAlpha = (1 - 0.65 * box.unread) * Math.min(1, 0.25 + box.arrive);
    ctx.fillStyle = CELL;
    ctx.fillRect(x, BOX_Y, width, BOX_H);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x + 0.5, BOX_Y + 0.5, width - 1, BOX_H - 1);
    typed(ctx, box.text, x + BOX_PAD, BOX_Y + 20, (position) => (box.inStop[position] ? RED : INK));
    label(ctx, String(index + 1), x + width / 2, BOX_Y + BOX_H + 15, box.pointer ? INK : DIM, 10.5, 'center');
    ctx.globalAlpha = 1;
  });
  // the frame of the chunk being handled
  if (scene.cursor) {
    const { from, to, p } = scene.cursor;
    const e = ease(p);
    const x = from >= 0 ? lerp(lefts[from], lefts[to], e) : lefts[to];
    const width = from >= 0 ? lerp(boxWidth(texts[from]), boxWidth(texts[to]), e) : boxWidth(texts[to]);
    const y = from >= 0 ? BOX_Y : BOX_Y - DROP * (1 - e);
    ctx.strokeStyle = INK;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, BOX_H - 1);
  }
  const unread = scene.boxes.findIndex((box) => box.unread > 0);
  if (unread >= 0) {
    const last = texts.length - 1;
    ctx.globalAlpha = scene.boxes[unread].unread;
    label(ctx, 'never read', lefts[last] + boxWidth(texts[last]) + 12, BOX_Y + 20 - DROP * (1 - ease(scene.boxes[unread].unread)), DIM);
    ctx.globalAlpha = 1;
  }

  // What shipped sent on.
  const { shipped, worked } = scene;
  if (shipped.count > 0) {
    label(ctx, 'what shipped sent on', LEFT, SHIPPED_Y - 22, AMBER);
    // the last chunk sent is on its way down from its box to the end of the line
    const flying = scene.shipFly < 1;
    const landed = flying ? texts.slice(0, shipped.count - 1).join('') : shipped.text;
    typed(ctx, landed, LEFT, SHIPPED_Y, (position) => (position >= scene.stopAt ? RED : INK));
    if (flying && scene.shipFly > 0) {
      const index = shipped.count - 1;
      const e = ease(scene.shipFly);
      typed(ctx, texts[index], lerp(lefts[index] + BOX_PAD, LEFT + widthOf(landed), e), lerp(BOX_Y + 20, SHIPPED_Y, e),
        (position) => (landed.length + position >= scene.stopAt ? RED : INK));
    }
  }
  // What holding back sends on, and what it is holding.
  if (worked.started) {
    label(ctx, 'holding back what could start the stop sequence', LEFT, WORKED_Y - 22, GREEN);
    // the chunk being handled is on its way down: what it sends to the end of the line, what it keeps to the box
    const fly = scene.workFly && scene.workFly.p < 1 ? scene.workFly : null;
    const landed = fly ? worked.sent.slice(0, worked.sent.length - fly.sent.length) : worked.sent;
    typed(ctx, landed, LEFT, WORKED_Y, () => INK);
    const at = LEFT + widthOf(worked.sent) + 14;
    const waiting = worked.complete || worked.held;
    const kept = fly ? fly.kept : '';
    const before = waiting.slice(0, waiting.length - kept.length);
    const landing = kept.length > 0;
    const red = Boolean(worked.complete) && !landing;
    const colorOf = (offset) => (position) => (worked.complete ? (offset + position < scene.stop.length ? RED : DIM) : AMBER);
    if (waiting) {
      // the box of held text grows to take what arrives; it turns red once the stop sequence is complete in it
      const width = landing ? lerp(boxWidth(before), boxWidth(waiting), ease(fly.p)) : boxWidth(waiting);
      ctx.globalAlpha = red ? 1 - 0.3 * worked.ended : 1;
      ctx.strokeStyle = red ? RED : AMBER;
      ctx.strokeRect(at + 0.5, WORKED_Y - 19.5, width - 1, BOX_H - 1);
      typed(ctx, landing ? before : waiting, at + BOX_PAD, WORKED_Y, red ? colorOf(0) : () => AMBER);
      if (landing && !before) ctx.globalAlpha = ease(fly.p);
      label(ctx, red ? COMPLETE : 'held: it could be the start', at, WORKED_Y + 28, red ? RED : AMBER);
      ctx.globalAlpha = 1;
    }
    if (fly && fly.p > 0) {
      const e = ease(fly.p);
      const from = lefts[fly.index] + BOX_PAD;
      const y = lerp(BOX_Y + 20, WORKED_Y, e);
      if (fly.sent) typed(ctx, fly.sent, lerp(from, LEFT + widthOf(landed), e), y, () => INK);
      if (fly.kept) typed(ctx, fly.kept, lerp(from + widthOf(fly.sent), at + BOX_PAD + widthOf(before), e), y, colorOf(before.length));
    }
  }
  const say = (alpha, text, x0, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x0, y, color, size);
    ctx.globalAlpha = 1;
  };
  // the comparison and the practice lines drop into place
  const fall = (alpha) => DROP * (1 - ease(alpha));
  say(scene.compare, `${shipped.total} characters, ${shipped.read} chunks read, and turns that the model made up`, LEFT, SHIPPED_Y + 22 - fall(scene.compare), AMBER);
  say(scene.compare, `${worked.total} characters, ${worked.read} chunks read, and the stream closed`, LEFT, WORKED_Y + 52 - fall(scene.compare), GREEN);
  const [stopsLine, onlyFirstLine] = practiceLines(scene.practiceTrace);
  say(scene.practice, stopsLine, LEFT, 370 - fall(scene.practice), AMBER);
  say(scene.practice, onlyFirstLine, LEFT, 390 - fall(scene.practice), AMBER);

  // The key.
  const keyEnd = typed(ctx, scene.stop, LEFT, 441, () => RED);
  label(ctx, 'the stop sequence, and in what shipped sent on, all that follows it', keyEnd + 10, 441);
  ctx.strokeStyle = AMBER; ctx.strokeRect(LEFT + 0.5, 453.5, 17, 13);
  label(ctx, 'held back until the next chunk decides', LEFT + 26, 465);
  ctx.strokeStyle = INK; ctx.strokeRect(456.5, 453.5, 17, 13);
  label(ctx, 'the chunk being handled', 482, 465);
  ctx.globalAlpha = 1;
}
