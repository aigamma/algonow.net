// The lesson's animation, without a DOM: the same line_of, pack_shipped, and
// pack as solution.py, run on the same records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. One thing is carried, not
// computed: the SHA-256 checksums of the practice variation, which a browser
// can only work out off the drawing thread. They come with the records, and a
// Python test recomputes them. The same model draws the further inputs of
// python/fixtures/alternate-inputs.json, and refuses any input whose steps it
// cannot tell truthfully or whose picture would not fit.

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

// ------------------------------------------------------------------ limits

// The figure draws any limit and records whose steps stay true and whose picture fits: five shards as shipped and five
// measured in bytes, one record too big for a shard, in the order the steps tell them. buildTrace refuses every other
// input with the first limit it breaks, in words that say what would go wrong.
export const PREFIX = 'these records cannot be drawn truthfully: ';
export const FIELDS = ['limit', 'records', 'digests'];
export const MOST_LIMIT = 173;      // the record too big has more characters than the limit, and at most MOST_BIG bytes
export const MOST_BYTES = 184;      // a row ends at 96 px and 3 px a byte: 184 bytes end at 648 px, 12 px before the sizes at 660
export const MOST_BIG = 174;        // the record too big slides in from 40 px to the right of its place: 174 bytes reach 658 px, short of its sizes at 660
export const MOST_ID = 20;          // a label of 21 characters, 132.3 px, is wider than the block of a line with an empty text, 132 px
export const SHARDS = 5;            // the steps play five shards as shipped and five measured in bytes
export const PACE = 60;             // characters a second that a caption can be read at
// Kana, the letters of hiragana and katakana, are written in Japanese alone; the second ranges hold the characters
// Japanese is written with, kana, kanji and their punctuation, each of them 3 bytes in UTF-8.
export const KANA = [[0x3041, 0x3096], [0x309d, 0x309f], [0x30a1, 0x30fa], [0x30fd, 0x30ff], [0xff66, 0xff6f], [0xff71, 0xff9d]];
export const JAPANESE = [[0x3000, 0x30ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xff01, 0xff9f]];
const ID = /^[A-Za-z0-9]{1,20}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const linesOf = (count) => (count === 1 ? 'one line' : `${count} lines`);
// How many characters of a text lie in the ranges.
export const countIn = (text, ranges) => [...text].filter((character) => ranges.some(([low, high]) => character.codePointAt(0) >= low && character.codePointAt(0) <= high)).length;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { limit, records, digests } = data;
  if (!(Number.isInteger(limit) && limit >= 1 && limit <= MOST_LIMIT)) {
    cannotDraw(`the limit is ${shown(limit)}: a whole number of bytes from 1 to ${MOST_LIMIT}, as the record too big has more characters than the limit and at most ${MOST_BIG} bytes, so that its block stays clear of its sizes as it slides in`);
  }
  if (!Array.isArray(records)) cannotDraw(`the records are ${shown(records)}: a list`);
  const seen = new Map();
  records.forEach((record, index) => {
    const number = index + 1;
    if (!keyed(record, ['id', 'text'])) cannotDraw(`record ${number} is ${shown(record)}: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it`);
    const { id, text } = record;
    if (!(typeof id === 'string' && ID.test(id))) {
      cannotDraw(`the id of record ${number} is ${shown(id)}: 1 to ${MOST_ID} letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px`);
    }
    if (seen.has(id)) cannotDraw(`record ${number} has the id ${id} of record ${seen.get(id)}: no id twice, as every line is found by its id`);
    seen.set(id, number);
    if (typeof text !== 'string') cannotDraw(`the text of record ${number} is ${shown(text)}: a text`);
    const lone = [...text].findIndex((character) => character.codePointAt(0) >= 0xd800 && character.codePointAt(0) <= 0xdfff);
    if (lone >= 0) cannotDraw(`the text of record ${number} holds a lone surrogate at character ${lone + 1}: none, as Python cannot encode one in UTF-8`);
  });
  if (!Array.isArray(digests)) cannotDraw(`the digests are ${shown(digests)}: a list`);
  const bad = digests.findIndex((digest) => !(typeof digest === 'string' && DIGEST.test(digest)));
  if (bad >= 0) cannotDraw(`digest ${bad + 1} is ${shown(digests[bad])}: a SHA-256 checksum, 64 lowercase hexadecimal digits as hexdigest writes it`);
}

// The seconds into its step at which a shard is measured (its sizes are written), and at which all of it is drawn:
// its last line slid in, its further bytes grown out as shipped, and its red, if it is over the limit.
const measuredAt = ([, from, pace], lines) => from + lines * pace + SETTLE;
function completeAt([, from, pace], lines, counted, over) {
  const ends = [from + (lines - 1) * pace + ENTER, from + lines * pace + SETTLE];
  if (counted) ends.push(from + lines * pace + GROW);
  if (over) ends.push(from + lines * pace + (counted ? GROW : 0) + SETTLE);
  return Math.max(...ends);
}

function refuseTiming(shipped, packed) {
  for (const [side, shards, plans, counted] of [['as shipped', shipped, PLAN_SHIPPED, true], ['measured in bytes', packed, PLAN_PACKED, false]]) {
    shards.forEach((shard, index) => {
      const plan = plans[index];
      const [kind] = plan;
      const lines = shard.ids.length;
      const which = `the ${ORDINALS[index]} shard ${side} has ${linesOf(lines)}`;
      if (completeAt(plan, lines, counted, shard.over) > DURATION[kind]) cannotDraw(`${which}: it would still be coming in when its step ends, ${DURATION[kind]} s in`);
      const next = plans[index + 1];
      if (next && next[0] === kind && measuredAt(plan, lines) > next[1]) cannotDraw(`${which}: it would not be measured when the next shard comes in, ${next[1]} s into the step`);
    });
  }
  const last = shipped[SHARDS - 1].ids.length;
  if (measuredAt(PLAN_SHIPPED[SHARDS - 1], last) > TOTAL_AT) {
    cannotDraw(`the last shard as shipped has ${linesOf(last)}: it would not be measured when the shards over the limit are counted, ${TOTAL_AT} s into its step`);
  }
}

function refuseShards({ limit, records, digests }, shipped, packed, tooBig) {
  if (tooBig.length !== 1) {
    cannotDraw(`${tooBig.length ? `the records ${and(tooBig)} are` : 'no record is'} too big for a shard: exactly one, as the figure has one row for a record that goes into no shard, and the steps tell of one`);
  }
  if (shipped.length !== SHARDS || packed.length !== SHARDS) {
    cannotDraw(`there are ${shipped.length} shards as shipped and ${packed.length} measured in bytes: ${SHARDS} of each, as the steps play five of each`);
  }
  const [first, hidden, , alone, last] = shipped;
  if (first.ids.length < 2) cannotDraw(`the first shard as shipped is one line, ${first.ids[0]}: two or more, as the step names the lines that are added while the characters fit`);
  if (first.over) cannotDraw(`the first shard as shipped has ${first.bytes} bytes, over the limit of ${limit}: within it, as the next step says of the second shard, and not of the first, that it is over the limit`);
  if (hidden.ids.length !== 2) cannotDraw(`the second shard as shipped has ${linesOf(hidden.ids.length)}: two, as the step says both go in`);
  if (!hidden.over) cannotDraw(`the second shard as shipped has ${hidden.bytes} bytes, within the limit of ${limit}: over it, as the step says`);
  // A text is Japanese when it holds kana; the characters of the shard's Japanese texts that lie in the Japanese ranges
  // are its Japanese characters, and those of a Chinese text beside them are not.
  const written = hidden.ids.map((id) => records.find((record) => record.id === id).text).filter((text) => countIn(text, KANA) > 0);
  if (written.length === 0) cannotDraw('the second shard as shipped holds no kana: Japanese, as the step says a Japanese character is 3 bytes');
  const japanese = written.reduce((sum, text) => sum + countIn(text, JAPANESE), 0);
  if (hidden.bytes - 2 * japanese > limit) {
    cannotDraw(`without the 2 further bytes of each of its ${japanese} Japanese characters the second shard as shipped would have ${hidden.bytes - 2 * japanese} bytes, still over the limit of ${limit}: within it, as the step says the Japanese characters are what put it over`);
  }
  const others = hidden.bytes - hidden.chars - 2 * japanese;
  if (others >= 2 * japanese) {
    cannotDraw(`the other characters of the second shard as shipped have ${others} further bytes, and its ${japanese} Japanese characters ${2 * japanese}: fewer, as the step says the Japanese characters are what put it over`);
  }
  const [big] = tooBig;
  if (!(alone.ids.length === 1 && alone.ids[0] === big)) cannotDraw(`the fourth shard as shipped is ${and(alone.ids)}: the record too big, ${big}, by itself, as the step says it gets a shard of its own`);
  if (alone.chars <= limit) cannotDraw(`the record too big, ${big}, has ${alone.chars} characters, within the limit of ${limit}: more, as the step says it gets a shard as shipped although its characters do not fit`);
  if (last.ids.length < 2) cannotDraw(`the last shard as shipped is one line, ${last.ids[0]}: two or more, as the step says what its lines count as`);
  const at = (id) => records.findIndex((record) => record.id === id);
  const [before, after] = [at(packed[2].ids.at(-1)), at(packed[3].ids[0])];
  if (!(before < at(big) && at(big) < after)) {
    cannotDraw(`the record too big, ${big}, is record ${at(big) + 1}, where the third shard measured in bytes ends at record ${before + 1} and the fourth starts at record ${after + 1}: between them, as its step comes between theirs`);
  }
  if (packed[3].ids.length < 2) cannotDraw(`the fourth shard measured in bytes is one line, ${packed[3].ids[0]}: two or more, as the step says the next line would not fit after them`);
  if (digests.length !== packed.length) cannotDraw(`there are ${digests.length} digests for ${packed.length} shards measured in bytes: one for each, as the practice's manifest gives every shard its checksum`);
  refuseTiming(shipped, packed);
  const wide = shipped.findIndex((shard) => shard.bytes > MOST_BYTES);
  if (wide >= 0) {
    cannotDraw(`the ${ORDINALS[wide]} shard as shipped has ${shipped[wide].bytes} bytes: at most ${MOST_BYTES}, as its row would end at ${X0 + shipped[wide].bytes * SCALE} px, within 12 px of its sizes, written at ${TEXT_X}`);
  }
  if (alone.bytes > MOST_BIG) {
    cannotDraw(`the record too big, ${big}, has ${alone.bytes} bytes: at most ${MOST_BIG}, as its block slides in from ${SLIDE} px to the right of its place while its sizes are written at ${TEXT_X} px, and would reach them at ${X0 + SLIDE + alone.bytes * SCALE} px`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) cannotDraw(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refusePace(buildTimeline(trace));
  return trace;
}

function traceOf(data) {
  const { limit, records, digests } = data;
  const described = (shard) => ({ ids: idsIn(shard), chars: charsOf(shard), bytes: bytesOf(shard), over: bytesOf(shard) > limit });
  const shipped = packShipped(records, limit).map(described);
  const { shards, tooBig } = pack(records, limit);
  const packed = shards.map(described);
  refuseShards(data, shipped, packed, tooBig);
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
const SETTLE = 0.3;                             // seconds for the sizes of a shard to fade in, and for its red
const TOTAL_AT = 3.8;                           // the second of its step at which the shards over the limit as shipped are counted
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
    done: state(kind, from + shard.ids.length * pace, SETTLE),
    red: state(kind, from + shard.ids.length * pace + (counted ? GROW : 0), SETTLE) });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limit: trace.limit, over: trace.over, manifest: trace.manifest,
    shipped: trace.shipped.map((shard, index) => filled(shard, PLAN_SHIPPED[index], true)),
    packed: trace.packed.map((shard, index) => filled(shard, PLAN_PACKED[index], false)),
    tooBig: trace.tooBig.map((id) => ({ ...size(id), alpha: state('toobig', 0.6, 0.4) })),
    tooBigEnter: state('toobig', 0.6, ENTER),
    limitLine: state('intro', 0.2, 0.5),
    shippedTotal: state('shippedRest', TOTAL_AT, 0.4),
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
