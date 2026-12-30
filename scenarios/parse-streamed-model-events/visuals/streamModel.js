// The lesson's animation, without a DOM: the same line buffer as solution.py
// (and the usage capture of practice_answer.py), run on the same chunks
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays a further stream
// (python/fixtures/alternate-inputs.json, traced in alternate-traces.json),
// and every caption is worked out from the trace.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const removePrefix = (text, prefix) => (text.startsWith(prefix) ? text.slice(prefix.length) : text);

// read_stream from solution.py, with the practice's usage capture, and a step
// log for the figure: every line the buffer releases per chunk.
export function readStream(chunks) {
  let buffer = '';
  let text = '';
  let events = 0;
  let usage = null;
  let done = false;
  const log = [];
  const steps = [];
  for (let index = 0; index < chunks.length; index += 1) {
    if (done) break;
    const number = index + 1;
    const chunk = chunks[index];
    buffer += chunk;
    const appended = buffer;
    let parsedHere = 0;
    const lines = [];
    while (buffer.includes('\n') && !done) {
      const cut = buffer.indexOf('\n');
      const line = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 1);
      const stripped = line.trim();
      if (!stripped) { lines.push({ line, kind: 'blank', delta: null }); continue; }
      if (!stripped.startsWith('data:')) { lines.push({ line, kind: 'comment', delta: null }); continue; }
      const payload = removePrefix(stripped, 'data:').trim();
      if (payload === '[DONE]') { lines.push({ line, kind: 'done', delta: null }); done = true; break; }
      let event;
      try { event = JSON.parse(payload); } catch (error) { throw new Error(`chunk ${number}: malformed event '${payload}'`); }
      text += event.delta ?? '';
      if ('usage' in event) usage = event.usage;
      events += 1;
      parsedHere += 1;
      lines.push({ line, kind: 'usage' in event ? 'usage' : 'event', delta: event.delta ?? null });
    }
    log.push([number, chunk.length, parsedHere, buffer.length, text]);
    steps.push({ chunk: number, appended, lines, remaining: buffer, events_here: parsedHere, waiting: buffer.length, text });
  }
  if (!done) throw new Error(`stream ended without [DONE]; ${buffer.length} characters still waiting`);
  return { text, events, usage, log, steps };
}

// What shipped: each chunk parsed as one event.
export function shipped(chunks) {
  let delivered = '';
  for (let index = 0; index < chunks.length; index += 1) {
    const payload = removePrefix(chunks[index], 'data:').trim();
    try { delivered += JSON.parse(payload).delta ?? ''; } catch (error) { return { crashed_at: index + 1, delivered }; }
  }
  return { crashed_at: null, delivered };
}

export function buildTrace(data) {
  const result = readStream(data.chunks);
  return {
    chunks: data.chunks.map((chunk, index) => ({ number: index + 1, text: chunk, length: chunk.length })),
    steps: result.steps,
    text: result.text,
    events: result.events,
    shipped: shipped(data.chunks),
    practice: { usage: result.usage },
  };
}

// ---------------------------------------------------------------- timeline

const INTRO = 2.5;
const INTRO_LATE_AT = 1.3;
const CHUNK_BEAT = 2.4;
const APPEND_AT = 0.1, APPEND = 0.4;
const RELEASE_AT = 0.6, RELEASE_EACH = 0.3;
const OUTRO = 2.0;
const SHIPPED = 3.0;
const PRACTICE_INTRO = 1.0;
const PRACTICE = 3.0;

const quoted = (value) => `"${value}"`;

// Why a chunk is not one JSON document, where the captions can say so: it holds no line break, so half an event,
// or exactly two complete data lines and nothing else, so two events.
const KINDS = { half: 'half an event', two: 'two events' };
export function kindOf(chunk) {
  if (!chunk.includes('\n')) return 'half';
  const lines = chunk.split('\n');
  const complete = lines.slice(0, -1).filter((line) => line.trim());
  return lines[lines.length - 1] === '' && complete.length === 2 && complete.every((line) => line.startsWith('data:')) ? 'two' : null;
}

// What shipped crashed on a chunk of one kind; the first later chunk of the other kind would have failed the same way.
function crashOf(trace) {
  const at = trace.shipped.crashed_at;
  const kind = at ? kindOf(trace.chunks[at - 1].text) : null;
  if (!kind) throw new Error(`what shipped must crash on a chunk that holds two events or half of one, not on chunk ${at}`);
  const other = trace.chunks.slice(at).find((chunk) => kindOf(chunk.text) && kindOf(chunk.text) !== kind);
  if (!other) throw new Error(`no chunk after chunk ${at} holds ${KINDS[kind === 'half' ? 'two' : 'half']}, for "would have failed the same way"`);
  return { at, kind, other: other.number, otherKind: kindOf(other.text) };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const n = trace.chunks.length;
  const crash = crashOf(trace);
  const usageChunk = trace.steps.findIndex((step) => step.lines.some((line) => line.kind === 'usage')) + 1;
  if (!usageChunk || !trace.practice.usage) throw new Error('the practice names the chunk that carries the usage event');
  beats.push({ kind: 'intro', start: t, duration: INTRO,
    caption: `${n} network chunks of one streamed reply. A chunk can carry two events or half of one, so a reader needs a buffer: append the chunk, split off every complete line, keep the rest for the next chunk.`,
    captionLate: `What shipped parsed each chunk as one event. Chunk ${trace.shipped.crashed_at} was not one JSON document, so the stream died with ${quoted(trace.shipped.delivered)} delivered.` });
  t += INTRO;
  trace.steps.forEach((step, index) => {
    const chunk = trace.chunks[index];
    const deltas = step.lines.filter((line) => line.kind === 'event').map((line) => quoted(line.delta));
    const notes = [];
    // Lines are released RELEASE_EACH apart and slide for as long, so a fifth would still be on its way as the beat ends.
    if (step.lines.length > 4) throw new Error(`chunk ${chunk.number} releases ${step.lines.length} lines; every line must land before its beat ends`);
    // The captions count waiting characters in the plural.
    if ((!step.lines.length || step.lines.some((line) => line.kind === 'done')) && step.waiting < 2) {
      throw new Error(`chunk ${chunk.number} leaves ${step.waiting} waiting; the caption counts the waiting characters in the plural`);
    }
    if (!step.lines.length) notes.push(`no line break yet, so nothing is released and ${step.waiting} characters wait in the buffer`);
    else {
      const eventCount = deltas.length;
      if (eventCount) notes.push(`${eventCount} text event${eventCount > 1 ? 's' : ''}, ${deltas.join(' and ')}`);
      if (step.lines.some((line) => line.kind === 'comment')) notes.push('a keepalive comment, skipped');
      if (step.lines.some((line) => line.kind === 'usage')) notes.push('a usage event with no text');
      if (step.lines.some((line) => line.kind === 'done')) notes.push(`the end marker, so reading stops and the ${step.waiting} characters after it are never read`);
      else notes.push(`${step.waiting} waiting`);
    }
    // A chunk completes a split event when the buffer held the start of one and this chunk releases lines.
    const prefix = index > 0 && trace.steps[index - 1].remaining && step.lines.length ? ' completes the split event:' : ':';
    beats.push({ kind: 'chunk', start: t, duration: CHUNK_BEAT, index,
      caption: `Chunk ${chunk.number} (${chunk.length} characters)${prefix} ${step.lines.length} line${step.lines.length === 1 ? '' : 's'} released, ${notes.join('; ')}. Text so far: ${quoted(step.text)}.` });
    t += CHUNK_BEAT;
  });
  beats.push({ kind: 'outro', start: t, duration: OUTRO,
    caption: `One string buffer, one split at the first line break, one loop while a line break is present: a reader independent of how the network cut the stream. ${trace.events} events, ${trace.text.length} characters of reply.` });
  t += OUTRO;
  beats.push({ kind: 'shipped', start: t, duration: SHIPPED,
    caption: `What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk ${crash.at} held ${KINDS[crash.kind]} and was not valid JSON, so the browser received ${quoted(trace.shipped.delivered)} and then an error; chunk ${crash.other}, ${KINDS[crash.otherKind]}, would have failed the same way.` });
  t += SHIPPED;
  beats.push({ kind: 'practice-intro', start: t, duration: PRACTICE_INTRO,
    caption: 'Practice variation: capture the usage event the provider sends before the end marker, so the gateway can bill without a second call.' });
  t += PRACTICE_INTRO;
  beats.push({ kind: 'practice', start: t, duration: PRACTICE,
    caption: `The usage event in chunk ${usageChunk} carries ${trace.practice.usage.output_tokens} output tokens. A membership test on the parsed event stores it, and the reader returns it as a fourth value; the text and the ${trace.events} events are unchanged.` });
  t += PRACTICE;
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the chunks drop into the strip one by one; in each beat the chunk lifts and a copy of its
// card glides down into the buffer, landing as its characters appear there; each released line slides from the head
// of the buffer into its row of the log (the log scrolling up when it is full), and each new delta drops into the
// reply; what shipped drops in, and a red ring closes in on the chunk where it crashed; in the practice the usage
// tag flies from its line in the log to the captured usage, which drops in.
export const DROP = 8, CLOSE_IN = 8;
export const SLIDE = 0.3;
const STAGES = ['intro', 'chunk', 'outro', 'shipped', 'practice-intro', 'practice'];

function afterLines(appended, count) {
  let remainder = appended;
  for (let i = 0; i < count; i += 1) remainder = remainder.slice(remainder.indexOf('\n') + 1);
  return remainder;
}

export function sceneAt(timeline, trace, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const stage = STAGES.indexOf(beat.kind);
  let consumed = 0;            // chunks fully processed
  let appending = 0;           // 0..1 glide of the current chunk into the buffer
  let releasedHere = 0;        // lines released from the current step
  if (beat.kind === 'chunk') {
    consumed = beat.index;
    appending = ease(ramp(local, APPEND_AT, APPEND));
    const step = trace.steps[beat.index];
    releasedHere = Math.min(step.lines.length, Math.floor(Math.max(0, local - RELEASE_AT + 1e-9) / RELEASE_EACH));
    if (releasedHere >= step.lines.length && local >= RELEASE_AT + step.lines.length * RELEASE_EACH) consumed = beat.index + 1;
  } else if (stage > 1) consumed = trace.steps.length;
  const current = beat.kind === 'chunk' && consumed === beat.index ? beat.index : null;
  let buffer;
  if (current === null) buffer = consumed ? trace.steps[consumed - 1].remaining : '';
  else if (appending < 1) buffer = consumed ? trace.steps[consumed - 1].remaining : '';
  else buffer = afterLines(trace.steps[current].appended, releasedHere);
  // Each line released in this beat slides from the head of the buffer into the log; the k-th (from 0) is released
  // RELEASE_AT + (k + 1) * RELEASE_EACH into the beat.
  const here = beat.kind === 'chunk' ? beat.index : -1;
  const slideOf = (i, k) => (i === here ? ramp(local, RELEASE_AT + (k + 1) * RELEASE_EACH, SLIDE) : 1);
  const released = [];
  for (let i = 0; i < consumed; i += 1) released.push(...trace.steps[i].lines.map((line, k) => ({ ...line, chunk: i + 1, slide: slideOf(i, k) })));
  if (current !== null) released.push(...trace.steps[current].lines.slice(0, releasedHere).map((line, k) => ({ ...line, chunk: current + 1, slide: slideOf(current, k) })));
  let text = '';
  for (const line of released) if (line.kind === 'event') text += line.delta;
  const eventsSoFar = released.filter((line) => line.kind === 'event' || line.kind === 'usage').length;
  // The newest delta drops into the reply as its line is released.
  const newest = released.filter((line) => line.kind === 'event').pop();
  const replyDrop = newest && newest.slide < 1 ? { old: text.slice(0, text.length - newest.delta.length), delta: newest.delta, p: newest.slide } : null;
  const finished = trace.steps.length;
  const chunks = trace.chunks.map((chunk, index) => ({
    ...chunk,
    state: index < consumed ? 'consumed' : (index === current ? (appending > 0 ? 'current' : 'next') : (index >= finished ? 'unread' : 'waiting')),
    appending: index === current ? appending : (index < consumed ? 1 : 0),
    appear: beat.kind === 'intro' ? ramp(local, 0.1 + index * 0.15, 0.4) : 1,
  }));
  const flight = beat.kind === 'chunk' && current !== null && appending > 0 && appending < 1 ? { chunk: current, p: ramp(local, APPEND_AT, APPEND) } : null;
  const crash = beat.kind === 'shipped' ? { chunk: trace.shipped.crashed_at, close: ramp(local, 0.9, 0.5), gone: ramp(local, 2.3, 0.4) } : null;
  const done = released.some((line) => line.kind === 'done');
  const shippedAlpha = beat.kind === 'shipped' ? ease(ramp(local, 0.2, 0.6)) : (beat.kind === 'intro' && local >= INTRO_LATE_AT ? ease(ramp(local, INTRO_LATE_AT, 0.6)) : 0);
  const practiceFly = beat.kind === 'practice' ? ramp(local, 0.2, 0.6) : 0;
  const practiceAlpha = beat.kind === 'practice' ? ease(ramp(local, 0.8, 0.5)) : (stage > 5 ? 1 : 0);
  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  return { t, beatIndex, beat: beat.kind, caption, chunks, buffer, released, text, eventsSoFar, consumed, current, done, shippedAlpha, practiceAlpha,
    waiting: buffer.length, finished: t >= timeline.duration, flight, replyDrop, crash, practiceFly };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', PANEL = '#1e2740', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e06767';
const CHIP = '#2b3658';          // the backing of a line on its way to the log, so it reads clearly over what it passes
export const COLOR = { ink: INK, dim: DIM, blue: BLUE, green: GREEN, amber: AMBER, red: RED, bg: BG, chip: CHIP };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const STRIP_Y = 78, CHUNK_W = 118, CHUNK_H = 40, CHUNK_X0 = 28;
export const BUF_X = 28, BUF_Y = 150, BUF_W = 470, BUF_H = 150;
export const LOG_X = 522, LOG_Y = 150, LOG_W = 350, LOG_H = 240;
export const OUT_Y = 328;
export const LOG_ROWS = 13, LOG_PITCH = 15;
// Where a chunk's card glides as it is appended: from its place in the strip down to the start of the buffer's text,
// shrinking to SHRINK of its size.
export const SHRINK = 0.6;
export const appendPath = (number) => ({ from: { x: CHUNK_X0 + (number - 1) * (CHUNK_W + 10), y: STRIP_Y }, to: { x: BUF_X + 12, y: BUF_Y + 26 } });
// The width of a text at a font size: measured by the canvas, or 0.6 em a character where it cannot measure.
function textWidth(ctx, text, size) {
  ctx.font = `${size}px ${MONO}`;
  const measured = ctx.measureText(text);
  return measured && measured.width > 0 ? measured.width : text.length * size * 0.6;
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, Math.max(0, w), h, r);
  else ctx.rect(x, y, Math.max(0, w), h);
}

const visible = (text) => text.replace(/\n/g, '⏎');

// One line of the log: its kind, coloured, and what it carried; on its way to the log it rides a backing chip.
function drawEntry(ctx, line, x, y, alpha, chip = 0) {
  const detail = line.kind === 'event' ? `delta ${JSON.stringify(line.delta)}` : (line.kind === 'blank' ? '(separator)' : line.line.trim().slice(0, 32));
  if (chip > 0) {
    ctx.globalAlpha = chip;
    ctx.fillStyle = CHIP;
    rounded(ctx, x - 5, y - 11, 68 + textWidth(ctx, detail, 10) + 10, 15, 4); ctx.fill();
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = line.kind === 'event' ? GREEN : (line.kind === 'done' ? AMBER : (line.kind === 'usage' ? BLUE : DIM));
  ctx.fillText(line.kind, x, y);
  ctx.fillStyle = line.kind === 'event' ? INK : DIM;
  ctx.fillText(detail, x + 68, y);
  ctx.globalAlpha = 1;
}

function wrap(text, width) {
  const lines = [];
  for (let i = 0; i < text.length; i += width) lines.push(text.slice(i, i + width));
  return lines;
}

export function drawScene(ctx, scene, trace) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `13px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.fillText('a line buffer over network chunks: append, split off complete lines, keep the rest', 28, 36);

  // The arrival strip.
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('network chunks in arrival order', CHUNK_X0, STRIP_Y - 12);
  for (const chunk of scene.chunks) {
    if (chunk.appear <= 0) continue;
    const x = CHUNK_X0 + (chunk.number - 1) * (CHUNK_W + 10);
    const lift = (chunk.state === 'current' ? -6 * Math.sin(Math.PI * Math.min(1, chunk.appending)) : 0) - DROP * (1 - ease(chunk.appear));
    ctx.globalAlpha = (chunk.state === 'consumed' ? 0.45 : (chunk.state === 'unread' ? 0.3 : 1)) * chunk.appear;
    ctx.fillStyle = chunk.state === 'current' ? BLUE : PANEL;
    rounded(ctx, x, STRIP_Y + lift, CHUNK_W, CHUNK_H, 5); ctx.fill();
    ctx.fillStyle = chunk.state === 'current' ? BG : INK;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`chunk ${chunk.number}`, x + 8, STRIP_Y + lift + 16);
    ctx.fillStyle = chunk.state === 'current' ? BG : DIM;
    ctx.font = `9.5px ${MONO}`;
    ctx.fillText(chunk.state === 'unread' ? 'never read' : `${chunk.length} chars`, x + 8, STRIP_Y + lift + 31);
    ctx.globalAlpha = 1;
  }
  // What shipped: a red ring closes in on the chunk where it crashed, and leaves before the step ends.
  if (scene.crash && scene.crash.close > 0 && scene.crash.gone < 1) {
    const x = CHUNK_X0 + (scene.crash.chunk - 1) * (CHUNK_W + 10);
    const out = CLOSE_IN * (1 - ease(scene.crash.close));
    ctx.globalAlpha = 1 - scene.crash.gone;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    rounded(ctx, x - out, STRIP_Y - out, CHUNK_W + 2 * out, CHUNK_H + 2 * out, 5 + out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }

  // The buffer.
  ctx.fillStyle = PANEL;
  rounded(ctx, BUF_X, BUF_Y, BUF_W, BUF_H, 6); ctx.fill();
  ctx.strokeStyle = scene.current !== null ? BLUE : LINE;
  rounded(ctx, BUF_X, BUF_Y, BUF_W, BUF_H, 6); ctx.stroke();
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText(`buffer: ${scene.waiting} character${scene.waiting === 1 ? '' : 's'} waiting${scene.done ? ' (unread after the end marker)' : ''}`, BUF_X + 12, BUF_Y + 18);
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = scene.done ? DIM : INK;
  wrap(visible(scene.buffer), 52).slice(0, 7).forEach((line, index) => ctx.fillText(line, BUF_X + 12, BUF_Y + 40 + index * 15));
  // The chunk on its way down into the buffer.
  if (scene.flight) {
    const number = scene.chunks[scene.flight.chunk].number;
    const { from, to } = appendPath(number);
    const q = ease(scene.flight.p);
    const scale = lerp(1, SHRINK, q);
    const x = lerp(from.x, to.x, q);
    const y = lerp(from.y, to.y, q);
    ctx.fillStyle = BLUE;
    rounded(ctx, x, y, CHUNK_W * scale, CHUNK_H * scale, 5); ctx.fill();
    ctx.fillStyle = BG;
    ctx.font = `${(11 * scale).toFixed(2)}px ${MONO}`;
    ctx.fillText(`chunk ${number}`, x + 8 * scale, y + 16 * scale);
  }

  // The released lines.
  ctx.fillStyle = PANEL;
  rounded(ctx, LOG_X, LOG_Y, LOG_W, LOG_H, 6); ctx.fill();
  ctx.strokeStyle = LINE;
  rounded(ctx, LOG_X, LOG_Y, LOG_W, LOG_H, 6); ctx.stroke();
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText(`lines released: ${scene.released.length}, events ${scene.eventsSoFar}`, LOG_X + 12, LOG_Y + 18);
  // Each released line slides from the head of the buffer into its row; when the log is full the rows scroll up as it
  // comes, and the top line leaves.
  const shown = scene.released.slice(-LOG_ROWS);
  const last = scene.released[scene.released.length - 1];
  const scrolling = scene.released.length > LOG_ROWS && last && last.slide < 1;
  const shift = scrolling ? LOG_PITCH * (1 - ease(last.slide)) : 0;
  if (scrolling) drawEntry(ctx, scene.released[scene.released.length - LOG_ROWS - 1], LOG_X + 12, LOG_Y + 36 - LOG_PITCH + shift, 1 - ease(last.slide));
  shown.forEach((line, index) => {
    const y = LOG_Y + 36 + index * LOG_PITCH;
    if (line.slide < 1) {
      const q = ease(line.slide);
      drawEntry(ctx, line, lerp(BUF_X + 12, LOG_X + 12, q), lerp(BUF_Y + 40, y, q), 1, 1 - ramp(line.slide, 0.75, 0.25));
    } else drawEntry(ctx, line, LOG_X + 12, y + shift, 1);
  });

  // The assembled reply.
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('reply assembled from the deltas', BUF_X, OUT_Y - 6);
  ctx.fillStyle = PANEL;
  rounded(ctx, BUF_X, OUT_Y, BUF_W, 34, 6); ctx.fill();
  ctx.strokeStyle = GREEN;
  rounded(ctx, BUF_X, OUT_Y, BUF_W, 34, 6); ctx.stroke();
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  if (scene.replyDrop) {             // the newest delta drops in at the end of the reply
    const { old, delta, p } = scene.replyDrop;
    const advance = textWidth(ctx, old, 12);
    if (old) ctx.fillText(old, BUF_X + 12, OUT_Y + 22);
    ctx.globalAlpha = p;
    ctx.fillText(delta, BUF_X + 12 + advance, OUT_Y + 22 - DROP * (1 - ease(p)));
    ctx.globalAlpha = 1;
  } else ctx.fillText(scene.text, BUF_X + 12, OUT_Y + 22);
  if (scene.shippedAlpha > 0) {
    const fall = DROP * (1 - ease(scene.shippedAlpha));
    ctx.globalAlpha = scene.shippedAlpha;
    ctx.font = `10px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText(`what shipped: crashed at chunk ${trace.shipped.crashed_at}, delivered only`, BUF_X, OUT_Y + 58 - fall);
    ctx.fillStyle = PANEL;
    rounded(ctx, BUF_X, OUT_Y + 64 - fall, BUF_W, 30, 6); ctx.fill();
    ctx.strokeStyle = RED;
    rounded(ctx, BUF_X, OUT_Y + 64 - fall, BUF_W, 30, 6); ctx.stroke();
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText(`${trace.shipped.delivered}▌`, BUF_X + 12, OUT_Y + 84 - fall);
    ctx.globalAlpha = 1;
  }
  // The practice: the usage tag flies from its line in the log down to where the captured usage then drops in.
  if (scene.practiceFly > 0 && scene.practiceFly < 1) {
    const row = shown.findIndex((line) => line.kind === 'usage');
    if (row >= 0) {
      const q = ease(scene.practiceFly);
      ctx.fillStyle = BLUE;
      ctx.font = `${lerp(10, 11, q).toFixed(2)}px ${MONO}`;
      ctx.fillText('usage', lerp(LOG_X + 12, LOG_X, q), lerp(LOG_Y + 36 + row * LOG_PITCH, OUT_Y + 84 - DROP, q));
    }
  }
  if (scene.practiceAlpha > 0) {
    ctx.globalAlpha = scene.practiceAlpha;
    ctx.fillStyle = BLUE;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`usage captured: ${trace.practice.usage.output_tokens} output tokens`, LOG_X, OUT_Y + 84 - DROP * (1 - ease(scene.practiceAlpha)));
    ctx.globalAlpha = 1;
  }
}
