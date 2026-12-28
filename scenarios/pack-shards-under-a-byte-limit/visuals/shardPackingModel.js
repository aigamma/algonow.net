// The lesson's animation, without a DOM: the same line_of, pack_shipped, and
// pack as solution.py, run on the same records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. One thing is carried, not
// computed: the SHA-256 checksums of the practice variation, which a browser
// can only work out off the drawing thread. They come with the records, and a
// Python test recomputes them.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const encoder = new TextEncoder();
// len(text.encode("utf-8")) in Python.
export const bytesOf = (text) => encoder.encode(text).length;
// len(text) in Python: characters, where the length of a JavaScript string counts an emoji twice.
export const charsOf = (text) => [...text].length;

// line_of from solution.py: keys in a fixed order, no character escaped that does not have to be, a newline at the end.
export function lineOf(record) {
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}: ${JSON.stringify(record[key])}`).join(', ')}}\n`;
}

// pack_shipped from solution.py: a shard is measured in characters.
export function packShipped(records, limit) {
  const shards = [];
  let current = '';
  for (const record of records) {
    const line = lineOf(record);
    if (current && charsOf(current) + charsOf(line) > limit) {
      shards.push(current);
      current = '';
    }
    current += line;
  }
  if (current) shards.push(current);
  return shards;
}

// pack from solution.py: every line is measured in the bytes it has when it is encoded.
export function pack(records, limit) {
  const shards = [];
  const tooBig = [];
  let current = '';
  for (const record of records) {
    const line = lineOf(record);
    if (bytesOf(line) > limit) {
      tooBig.push(record.id);
      continue;
    }
    if (bytesOf(current) + bytesOf(line) > limit) {
      shards.push(current);
      current = '';
    }
    current += line;
  }
  if (current) shards.push(current);
  return { shards, tooBig };
}

// ids_in from solution.py: a shard is cut at its newlines only.
export const idsIn = (shard) => shard.split('\n').filter(Boolean).map((line) => JSON.parse(line).id);

export function buildTrace(data) {
  const { limit, records, digests } = data;
  const described = (shard) => ({ ids: idsIn(shard), chars: charsOf(shard), bytes: bytesOf(shard), over: bytesOf(shard) > limit });
  const shipped = packShipped(records, limit).map(described);
  const { shards, tooBig } = pack(records, limit);
  const packed = shards.map(described);
  return {
    limit,
    lines: records.map((record) => ({ id: record.id, chars: charsOf(lineOf(record)), bytes: bytesOf(lineOf(record)) })),
    shipped,
    packed,
    tooBig,
    over: { shipped: shipped.filter((shard) => shard.over).length, packed: packed.filter((shard) => shard.over).length },
    manifest: shards.map((shard, number) => ({ name: `shard-${String(number).padStart(3, '0')}.jsonl`, records: shard.split('\n').length - 1,
      bytes: bytesOf(shard), sha256: digests[number].slice(0, 12) })),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first shard as shipped,
// the shard whose bytes are hidden, the other three, the first shards
// measured in bytes, the record that is too big, the last shards, the
// totals, and the practice variation.
const DURATION = { intro: 4.4, hidden: 4.6, shippedRest: 4.6, bytes1: 4.6, toobig: 4.0, bytes2: 4.2, totals: 4.2, practice: 4.4 };
// For each shard: the step in which it is filled, the second its first line arrives, and the seconds between lines.
const PLAN_SHIPPED = [['intro', 1.0, 0.6], ['hidden', 0.5, 0.6], ['shippedRest', 0.4, 0.3], ['shippedRest', 1.1, 0.3], ['shippedRest', 1.9, 0.45]];
const ENTER = 0.45, GROW = 0.5;                 // seconds for a line to slide in, and for its further bytes to grow
const PLAN_PACKED = [['bytes1', 0.4, 0.4], ['bytes1', 1.6, 0.4], ['bytes1', 2.4, 0.5], ['bytes2', 0.5, 0.5], ['bytes2', 2.0, 0.5]];

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { limit, shipped, packed, tooBig, over, lines } = trace;
  const size = (id) => lines.find((line) => line.id === id);
  const hidden = shipped[1];
  const last = shipped[shipped.length - 1];
  const big = size(tooBig[0]);
  push('intro', `A shard may have ${limit} bytes. As shipped, lines are added while the characters fit: ${and(shipped[0].ids)} make ${shipped[0].chars} characters, which are ${shipped[0].bytes} bytes.`);
  push('hidden', `${and(hidden.ids)} make ${hidden.chars} characters, so both go in. But a Japanese character is 3 bytes: the shard has ${hidden.bytes} bytes, and that is over the limit.`);
  push('shippedRest', `${big.id} has ${big.chars} characters by itself and gets a shard anyway. ${and(last.ids)} count as ${last.chars} characters, and are ${last.bytes} bytes. ${over.shipped} of ${shipped.length} shards are over the limit.`);
  push('bytes1', `Measured in bytes, ${packed[2].ids[0]} does not fit after ${packed[1].ids[0]}: ${size(packed[1].ids[0]).bytes} and ${size(packed[2].ids[0]).bytes} bytes are ${size(packed[1].ids[0]).bytes + size(packed[2].ids[0]).bytes}. So ${packed[1].ids[0]} is a shard, and ${packed[2].ids[0]} starts the next one.`);
  push('toobig', `${big.id} has ${big.bytes} bytes, more than a whole shard may have. It goes into no shard, and it is reported.`);
  push('bytes2', `${and(packed[3].ids)} make ${packed[3].bytes} bytes. ${packed[4].ids[0]} would not fit after them, so it starts the last shard.`);
  push('totals', `${over.packed} of ${packed.length} shards are over the limit now, where ${over.shipped} of ${shipped.length} were. Every record is in a shard, or reported.`);
  push('practice', 'Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which lines are in which shard so
// far, which shards are complete, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const size = (id) => trace.lines.find((line) => line.id === id);
  // One shard: its lines with a value from 0 to 1 each, and one for the shard as a whole. Each line slides in from
  // the right to the end of the shard. As shipped, a line takes the room of its characters, which is all the packer
  // counted; once the shard is measured its further bytes grow out of its lines, and then whatever lies beyond the
  // limit turns red. Measured in bytes, a line takes the room of its bytes from the start.
  const filled = (shard, [kind, from, pace], counted) => ({ ...shard,
    blocks: shard.ids.map((id, index) => ({ ...size(id), alpha: state(kind, from + index * pace, 0.25), enter: state(kind, from + index * pace, ENTER),
      grown: counted ? state(kind, from + shard.ids.length * pace, GROW) : 1 })),
    done: state(kind, from + shard.ids.length * pace, 0.3),
    red: state(kind, from + shard.ids.length * pace + (counted ? GROW : 0), 0.3) });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limit: trace.limit, over: trace.over, manifest: trace.manifest,
    shipped: trace.shipped.map((shard, index) => filled(shard, PLAN_SHIPPED[index], true)),
    packed: trace.packed.map((shard, index) => filled(shard, PLAN_PACKED[index], false)),
    tooBig: trace.tooBig.map((id) => ({ ...size(id), alpha: state('toobig', 0.6, 0.4) })),
    tooBigEnter: state('toobig', 0.6, ENTER),
    limitLine: state('intro', 0.2, 0.5),
    shippedTotal: state('shippedRest', 3.8, 0.4),
    packedHeader: state('bytes1', 0.1, 0.3),
    packedTotal: state('totals', 0.5, 0.5),
    practice: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', CELL = '#1b2437', EDGE = '#3a4660';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', EXTRA = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 96, SCALE = 3, ROW_H = 18, ROW_STEP = 26, SHIP_Y = 64, PACK_Y = 220, BIG_Y = 352, TEXT_X = 660;
export const SLIDE = 40;                        // a line slides in from this far to the right of its place

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One line of JSON as a block as wide as its bytes: first one byte for each
// of its characters, then the further bytes that len of the text does not count.
function block(ctx, x, y, line, alpha, edge = EDGE, grown = 1) {
  if (alpha <= 0) return;
  const plain = line.chars * SCALE;
  const extra = (line.bytes - line.chars) * SCALE * ease(grown);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, plain, ROW_H);
  if (extra > 0) {
    ctx.fillStyle = EXTRA;
    ctx.fillRect(x + plain, y, extra, ROW_H);
  }
  ctx.strokeStyle = edge;
  ctx.strokeRect(x + 0.5, y + 0.5, plain + extra - 1, ROW_H - 1);
  ctx.globalAlpha = 1;
}

// The id of a line, written over its block and over whatever tints the block.
function named(ctx, x, y, line, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  label(ctx, line.id, x + (line.chars * SCALE) / 2, y + 13, INK, 10.5, 'center');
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
  const limitX = X0 + scene.limit * SCALE;
  label(ctx, 'a limit in bytes, shards measured in characters, and shards measured in bytes', LEFT, 30, INK, 13);

  // One row for each shard: its lines end to end, as wide as their bytes.
  const rows = (shards, top, color) => shards.forEach((shard, index) => {
    const y = top + index * ROW_STEP;
    say(shard.blocks[0].alpha, `shard ${index}`, LEFT, y + 13, DIM);
    // Where each line stands: after the room the lines before it take now, and on its way in from the right.
    const places = [];
    let x = X0;
    for (const line of shard.blocks) {
      places.push(x + SLIDE * (1 - ease(line.enter)));
      x += (line.chars + (line.bytes - line.chars) * ease(line.grown)) * SCALE;
    }
    shard.blocks.forEach((line, place) => block(ctx, places[place], y, line, line.alpha, EDGE, line.grown));
    if (shard.over && shard.red > 0 && x > limitX) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = RED;
      ctx.fillRect(limitX, y, (x - limitX) * ease(shard.red), ROW_H);
      ctx.globalAlpha = 1;
    }
    shard.blocks.forEach((line, place) => named(ctx, places[place], y, line, line.alpha));
    say(shard.done, `${shard.chars} characters, ${shard.bytes} bytes`, TEXT_X, y + 13, shard.over ? RED : color);
  });
  say(scene.limitLine, 'as shipped: a shard is measured in characters', LEFT, 54, AMBER);
  rows(scene.shipped, SHIP_Y, AMBER);
  say(scene.packedHeader, 'a shard is measured in bytes', LEFT, 210, GREEN);
  rows(scene.packed, PACK_Y, GREEN);
  scene.tooBig.forEach((line) => {
    say(line.alpha, 'too big', LEFT, BIG_Y + 13, DIM);
    const x = X0 + SLIDE * (1 - ease(scene.tooBigEnter));
    block(ctx, x, BIG_Y, line, line.alpha, RED);
    named(ctx, x, BIG_Y, line, line.alpha);
    say(line.alpha, `${line.bytes} bytes by itself: reported`, TEXT_X, BIG_Y + 13, GREEN);
  });

  // The limit, across all rows.
  if (scene.limitLine > 0) {
    ctx.globalAlpha = scene.limitLine;
    ctx.fillStyle = INK;
    for (let y = 60; y < 376; y += 8) ctx.fillRect(limitX, y, 1, 4);
    ctx.globalAlpha = 1;
    say(scene.limitLine, `the limit: ${scene.limit} bytes`, limitX, 390, INK, 10.5, 'center');
  }

  const unseen = scene.shipped.filter((shard) => shard.over && shard.chars <= scene.limit).length;
  say(scene.shippedTotal, `as shipped, ${scene.over.shipped} of ${scene.shipped.length} shards are over the limit in bytes, and ${unseen} of those are within it in characters`, LEFT, 412, RED);
  say(scene.packedTotal, `measured in bytes, ${scene.over.packed} of ${scene.packed.length} shards are over the limit, and ${scene.tooBig.map((line) => line.id).join(' ')} is reported`, LEFT, 429, GREEN);
  const entry = scene.manifest[2];
  say(scene.practice, `practice: a manifest, with a line such as ${entry.name}  ${entry.records} records  ${entry.bytes} bytes  ${entry.sha256}...`, LEFT, 446, AMBER);

  // The key.
  ctx.fillStyle = CELL; ctx.fillRect(LEFT, 459, 16, 12);
  ctx.strokeStyle = EDGE; ctx.strokeRect(LEFT + 0.5, 459.5, 15, 11);
  label(ctx, '1 byte for each character', LEFT + 24, 469);
  ctx.fillStyle = EXTRA; ctx.fillRect(238, 459, 16, 12);
  label(ctx, 'the further bytes of a character', 262, 469);
  ctx.globalAlpha = 0.45; ctx.fillStyle = RED; ctx.fillRect(500, 459, 16, 12); ctx.globalAlpha = 1;
  label(ctx, 'bytes beyond the limit', 524, 469);
  ctx.globalAlpha = 1;
}
