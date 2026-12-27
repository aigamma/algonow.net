// The lesson's animation, without a DOM: the same ignoring and decode as
// solution.py (and the text_of of the practice answer and of the practice
// file as shipped), run on the same records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. The two encodings are read by their own
// rules here, UTF-8 byte by byte and Windows-1252 from its table, and tests
// compare the trace with python/fixtures/expected-trace.json, which the Python
// suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

export const bytesOf = (hex) => Array.from({ length: hex.length / 2 }, (unused, place) => parseInt(hex.slice(place * 2, place * 2 + 2), 16));

// One character of UTF-8 that begins at `place`, as [the character, how many bytes it has], or null when the bytes
// there are no UTF-8: a lead byte says how many bytes follow, each of them begins with the bits 10, and no character
// may be written longer than it needs, lie among the surrogates, or lie past the last one.
function characterAt(bytes, place) {
  const lead = bytes[place];
  let size; let code; let least;
  if (lead < 0x80) [size, code, least] = [1, lead, 0];
  else if (lead >= 0xc2 && lead <= 0xdf) [size, code, least] = [2, lead & 0x1f, 0x80];
  else if (lead >= 0xe0 && lead <= 0xef) [size, code, least] = [3, lead & 0x0f, 0x800];
  else if (lead >= 0xf0 && lead <= 0xf4) [size, code, least] = [4, lead & 0x07, 0x10000];
  else return null;
  if (place + size > bytes.length) return null;
  for (let next = place + 1; next < place + size; next += 1) {
    if ((bytes[next] & 0xc0) !== 0x80) return null;
    code = code * 64 + (bytes[next] & 0x3f);
  }
  if (code < least || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff) return null;
  return [String.fromCodePoint(code), size];
}

// The text of bytes that are UTF-8 from end to end, or null: what Python gives for a strict decode, or its error.
export function utf8(bytes) {
  let text = '';
  for (let place = 0; place < bytes.length;) {
    const found = characterAt(bytes, place);
    if (found === null) return null;
    text += found[0];
    place += found[1];
  }
  return text;
}

// The bytes from 0x80 to 0x9F in Windows-1252; null for the five that it leaves undefined.
const HIGH = [0x20ac, null, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, null, 0x017d, null,
  null, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, null, 0x017e, 0x0178];
// The text of bytes read as Windows-1252, or null when one of them is undefined there.
export function cp1252(bytes) {
  let text = '';
  for (const byte of bytes) {
    const code = byte >= 0x80 && byte <= 0x9f ? HIGH[byte - 0x80] : byte;
    if (code === null) return null;
    text += String.fromCodePoint(code);
  }
  return text;
}

// ignoring: what shipped, UTF-8 with every byte that does not decode dropped. Gives the text, and for each dropped
// byte the place in the text at which it was dropped and the byte itself.
export function ignoring(bytes) {
  let text = '';
  const drops = [];
  for (let place = 0; place < bytes.length;) {
    const found = characterAt(bytes, place);
    if (found === null) { drops.push([[...text].length, bytes[place]]); place += 1; } else { text += found[0]; place += found[1]; }
  }
  return { text, drops };
}

// A text as pieces of [signs, whether they are plain ASCII], in order: runs of plain signs and runs of other signs, in turn.
export function pieces(text) {
  const out = [];
  for (const sign of text) {
    const plain = sign.codePointAt(0) < 0x80;
    if (out.length > 0 && out[out.length - 1][1] === plain) out[out.length - 1][0] += sign; else out.push([sign, plain]);
  }
  return out;
}

const READERS = { 'utf-8': utf8, cp1252 };
// decode: the text of a record and the encoding that it was read with, each encoding tried strictly, in order;
// [null, null] when none fits.
export function decode(bytes, encodings) {
  for (const encoding of encodings) {
    const text = READERS[encoding](bytes);
    if (text !== null) return [text, encoding];
  }
  return [null, null];
}

const MARK = [0xef, 0xbb, 0xbf];
// text_of, from the practice answer: UTF-8, without one byte order mark at the start if there is one. As the
// practice file ships, the mark is read as a character.
export const textOf = (bytes, skipMark) => utf8(skipMark && MARK.every((byte, place) => bytes[place] === byte) ? bytes.slice(3) : bytes);

export function buildTrace(data) {
  const { records, encodings, probes, practice } = data;
  const rows = records.map((hex) => {
    const bytes = bytesOf(hex);
    const shipped = ignoring(bytes);
    const [text, encoding] = decode(bytes, encodings);
    return { hex, shipped: shipped.text, text, encoding, dropped: shipped.drops.length };
  });
  const known = (skipMark) => practice.records.filter((hex) => practice.known.includes(textOf(bytesOf(hex), skipMark).split(' ')[0])).length;
  return { encodings, rows, dropped: rows.reduce((sum, row) => sum + row.dropped, 0), counts: ['utf-8', 'cp1252', null].map((encoding) => rows.filter((row) => row.encoding === encoding).length),
    probes: probes.map((hex) => [hex, ignoring(bytesOf(hex)).text, ...decode(bytesOf(hex), encodings)]),
    practice: { rows: practice.records.map((hex) => [hex, textOf(bytesOf(hex), false), textOf(bytesOf(hex), true)]), known: known(true), knownShipped: known(false) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The records as the loader
// that shipped reads them, the bytes that it dropped, the strict read as
// UTF-8, the second encoding, the counts, the two results, and the practice
// variation.
const DURATION = { shipped: 4.4, dropped: 4.4, first: 4.4, second: 4.6, counts: 4.2, totals: 4.2, practice: 4.4 };
const hexOf = (byte) => byte.toString(16).padStart(2, '0');
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join(''));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, practice } = trace;
  const drops = rows.flatMap((row) => ignoring(bytesOf(row.hex)).drops.map(([, byte]) => hexOf(byte)));
  const second = rows.filter((row) => row.encoding === 'cp1252');
  const aside = rows.filter((row) => row.encoding === null);
  push('shipped', `${rows.length} records, as the loader that shipped reads them: as UTF-8, with whatever does not decode ignored. Nothing looks broken.`);
  push('dropped', `${trace.dropped} bytes were dropped without a word: ${listOf(drops)}. Each stood for one sign: a letter with an accent, a euro sign, and one that nobody can name.`);
  push('first', `By the rule, a record is read strictly. ${trace.counts[0]} records are UTF-8 from end to end. The other ${rows.length - trace.counts[0]} raise an error, and lose nothing.`);
  push('second', `Those ${rows.length - trace.counts[0]} are read with the second encoding, Windows-1252, strictly too. ${second.length} fit, and their signs are back. ${aside.length} fits neither, and is set aside with its ${aside[0].hex.length / 2} bytes.`);
  push('counts', `Every kind is counted: ${trace.counts[0]} read as utf-8, ${trace.counts[1]} as cp1252, and ${trace.counts[2]} set aside. A count that jumps says that something upstream has changed.`);
  push('totals', `The same ${rows.length} records: as shipped ${trace.dropped} bytes are gone and nothing says so, and by the rule no byte is dropped.`);
  push('practice', `Practice variation: a file that begins with a byte order mark. Read as plain UTF-8, the mark sticks to the first id: ids known: ${practice.knownShipped} of ${practice.rows.length}. With the mark skipped: ${practice.known} of ${practice.rows.length}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = trace.rows.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many records are shown so far, from the top, as shipped.
    rows: state('shipped', 0.4, 3.0) * count,
    // The marks of the dropped bytes.
    drops: state('dropped', 0.5, 0.6),
    // For how many records the strict read as UTF-8 is done; and then, for how many of the records that failed, the
    // read with the second encoding.
    first: state('first', 0.4, 2.8) * count,
    second: state('second', 0.4, 2.8) * trace.rows.filter((row) => row.encoding !== 'utf-8').length,
    tally: state('counts', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A record is a row: its text as shipped, the encoding that it is read with by the rule, and its text by the rule.
export const X_NUMBER = 28, X_SHIPPED = 52, X_READ = 322, X_RULED = 410, X_TALLY = 668, ROW_TOP = 122, ROW = 32, CHAR = 6.3;
export const rowY = (index) => ROW_TOP + index * ROW;
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? [...text].length * CHAR;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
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
  const { trace } = scene;
  const { rows } = trace;
  label(ctx, 'bytes that are not UTF-8: dropped without a word, or read strictly and counted?', X_NUMBER, 30, INK, 13);
  label(ctx, 'a red mark is the place of a byte that the loader dropped; a green sign is one that the rule reads back', X_NUMBER, 50, DIM);
  label(ctx, 'as shipped: errors ignored', X_SHIPPED, 90, RED);
  label(ctx, 'read as', X_READ, 90, DIM);
  label(ctx, 'by the rule: strictly', X_RULED, 90, GREEN);

  rows.forEach((row, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const y = rowY(index);
    const bytes = bytesOf(row.hex);
    const { drops } = ignoring(bytes);
    ctx.globalAlpha = appear;
    label(ctx, String(index + 1), X_NUMBER, y, DIM);
    label(ctx, row.shipped, X_SHIPPED, y, INK);
    ctx.globalAlpha = 1;
    // Where a byte was dropped: a red mark between two signs, and the byte in hex under it.
    if (scene.drops > 0) {
      ctx.globalAlpha = scene.drops;
      ctx.font = `10.5px ${MONO}`;
      drops.forEach(([place, byte]) => {
        const x = X_SHIPPED + widthOf(ctx, [...row.shipped].slice(0, place).join(''));
        ctx.fillStyle = RED;
        ctx.fillRect(x - 1, y - 11, 2, 15);
        label(ctx, hexOf(byte), x, y + 13, RED, 9, 'center');
        ctx.font = `10.5px ${MONO}`;
      });
      ctx.globalAlpha = 1;
    }
    // The strict read as UTF-8: the record fits, or it raises an error. Then the second encoding, or neither.
    if (scene.first < index + 1 - 1e-9) return;
    const turn = rows.slice(0, index + 1).filter((other) => other.encoding !== 'utf-8').length;
    const second = scene.second >= turn - 1e-9;
    if (row.encoding === 'utf-8') {
      label(ctx, row.encoding, X_READ, y, GREEN);
      label(ctx, row.text, X_RULED, y, INK);
    } else if (!second) {
      label(ctx, 'not utf-8', X_READ, y, INK);
    } else if (row.encoding === null) {
      label(ctx, 'neither', X_READ, y, GREEN);
      label(ctx, `set aside, with its ${bytes.length} bytes`, X_RULED, y, GREEN);
    } else {
      label(ctx, row.encoding, X_READ, y, GREEN);
      // The text in pieces: the plain signs in white, and each sign that the loader dropped and the rule reads in green.
      let x = X_RULED;
      for (const [piece, plain] of pieces(row.text)) {
        label(ctx, piece, x, y, plain ? INK : GREEN);
        x += widthOf(ctx, piece);
      }
    }
  });

  // The counts of each kind.
  if (scene.tally > 0) {
    say(scene.tally, 'counted', X_TALLY, 90, DIM);
    [[`read as utf-8: ${trace.counts[0]}`, GREEN], [`read as cp1252: ${trace.counts[1]}`, GREEN], [`set aside: ${trace.counts[2]}`, GREEN], [`bytes dropped as shipped: ${trace.dropped}`, RED]]
      .forEach(([text, color], place) => say(scene.tally, text, X_TALLY, rowY(place), color));
  }

  const { practice } = trace;
  say(scene.shippedLine, `as shipped: ${trace.dropped} bytes dropped without a word, in ${rows.filter((row) => row.dropped > 0).length} of ${rows.length} records`, X_NUMBER, 386, RED);
  say(scene.ruleLine, `by the rule: ${trace.counts[0]} records read as utf-8, ${trace.counts[1]} as cp1252, and ${trace.counts[2]} set aside; no byte is dropped`, X_NUMBER, 404, GREEN);
  say(scene.practiceLine, `practice: a byte order mark at the start of a file is skipped; ids known: ${practice.known} of ${practice.rows.length}, and not ${practice.knownShipped}`, X_NUMBER, 422, AMBER);

  // The key.
  let x = X_NUMBER;
  ctx.fillStyle = RED; ctx.fillRect(x + 3, 440, 2, 15);
  label(ctx, 'a byte was dropped here', x + 14, 451);
  x += 240;
  label(ctx, '\u00e9', x, 451, GREEN);
  label(ctx, 'a sign that the second encoding reads back', x + 14, 451);
  ctx.globalAlpha = 1;
}
