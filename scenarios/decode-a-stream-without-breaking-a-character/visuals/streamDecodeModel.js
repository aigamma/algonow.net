// The lesson's animation, without a DOM: the same reads_of, decoded_alone,
// decoded_in_step, and marks as solution.py (and both versions of relayed
// of the practice variation), with a port of the UTF-8 decoder of Python
// that they use, run on the same reply and cuts
// (python/fixtures/stream.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, and the port with
// python/fixtures/decoding.json, so the picture cannot drift.
import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// The mark that stands for bytes that cannot be read.
export const MARK = '\ufffd';
// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The bytes of a text in UTF-8. Half of a pair of surrogates alone is no character, and Python refuses it.
export function encoded(text) {
  const bytes = [];
  for (const character of text) {
    const point = character.codePointAt(0);
    if (point >= 0xd800 && point <= 0xdfff) throw named('UnicodeEncodeError', 'surrogates not allowed');
    if (point < 0x80) bytes.push(point);
    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
    else if (point < 0x10000) bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    else bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
  }
  return bytes;
}
// The pieces of some bytes as UTF-8 reads them: each is a character with the bytes that spell it, or a mark with the
// bytes that cannot be read and the reason that Python gives. When more bytes may follow, the bytes of an unfinished
// character at the end are no piece: they are kept, and their number is given back.
export function scan(bytes, final) {
  const pieces = [];
  let place = 0;
  while (place < bytes.length) {
    const first = bytes[place];
    if (first < 0x80) { pieces.push({ start: place, end: place + 1, text: String.fromCodePoint(first) }); place += 1; continue; }
    // How many bytes follow the first, and what the second may be: a few first bytes narrow it.
    let more = 0, low = 0x80, high = 0xbf, point = 0;
    if (first >= 0xc2 && first <= 0xdf) { more = 1; point = first & 0x1f; }
    else if (first >= 0xe0 && first <= 0xef) { more = 2; point = first & 0x0f; if (first === 0xe0) low = 0xa0; if (first === 0xed) high = 0x9f; }
    else if (first >= 0xf0 && first <= 0xf4) { more = 3; point = first & 0x07; if (first === 0xf0) low = 0x90; if (first === 0xf4) high = 0x8f; }
    else { pieces.push({ start: place, end: place + 1, text: MARK, reason: 'invalid start byte' }); place += 1; continue; }
    let next = place + 1, reason = null;
    for (let seen = 0; seen < more && reason === null; seen += 1) {
      if (next >= bytes.length) {
        if (!final) return { pieces, kept: bytes.length - place };
        reason = 'unexpected end of data';
      } else if (bytes[next] < (seen === 0 ? low : 0x80) || bytes[next] > (seen === 0 ? high : 0xbf)) reason = 'invalid continuation byte';
      else { point = (point << 6) | (bytes[next] & 0x3f); next += 1; }
    }
    pieces.push(reason === null ? { start: place, end: next, text: String.fromCodePoint(point) } : { start: place, end: next, text: MARK, reason });
    place = next;
  }
  return { pieces, kept: 0 };
}
const textOf = (pieces) => pieces.map((piece) => piece.text).join('');
// reads_of: the bytes of a reply as the network hands them over, cut at the given places.
export function readsOf(bytes, cuts) {
  const reads = [];
  let start = 0;
  for (const cut of [...cuts, bytes.length]) { reads.push(bytes.slice(start, cut)); start = cut; }
  return reads;
}
// decoded_alone: each read is turned into text on its own, with a mark for bytes that cannot be read.
export const decodedAlone = (reads) => reads.map((read) => textOf(scan(read, true).pieces));
// One decoder for the whole stream: for each read the pieces that are complete with it, placed in the stream, and
// how many bytes wait after it; and the pieces that the end of the stream adds, which are marks.
export function stepped(reads) {
  const rows = [];
  let waiting = [], done = 0;
  for (const read of reads) {
    const data = [...waiting, ...read];
    const from = done - waiting.length;
    const { pieces, kept } = scan(data, false);
    done += read.length;
    rows.push({ pieces: pieces.map((piece) => ({ ...piece, start: piece.start + from, end: piece.end + from })), kept });
    waiting = data.slice(data.length - kept);
  }
  return { rows, last: scan(waiting, true).pieces.map((piece) => ({ ...piece, start: piece.start + done - waiting.length, end: piece.end + done - waiting.length })) };
}
// decoded_in_step: the text that each read completes. Bytes that cannot be read, in a read or at the end of the
// stream, are the error that Python raises, with its reason.
export function decodedInStep(reads) {
  const { rows, last } = stepped(reads);
  const bad = [...rows.flatMap((row) => row.pieces), ...last].find((piece) => piece.reason);
  if (bad) throw named('UnicodeDecodeError', bad.reason);
  return rows.map((row) => textOf(row.pieces));
}
// relayed, of the practice variation: as the file ships it is decoded_in_step; in the answer a mark stands for bytes
// that cannot be read, and the end of the stream has a text of its own.
export function relayed(reads, how) {
  if (how === 'shipped') return decodedInStep(reads);
  const { rows, last } = stepped(reads);
  return [...rows.map((row) => textOf(row.pieces)), textOf(last)];
}
// marks: how many marks the texts have.
export const marks = (texts) => texts.join('').split(MARK).length - 1;
// What a function gives for a stream: its texts, or the name and the reason of the error that it raises.
export function told(decode, reads) {
  try { return decode(reads); } catch (error) {
    if (error.name !== 'UnicodeDecodeError') throw error;
    return `UnicodeDecodeError: ${error.message}`;
  }
}
// A text as Python's ascii writes it: in quotes, with every character that is not a letter of ASCII as its number.
export function ascii(text) {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  const digits = (point, width) => point.toString(16).padStart(width, '0');
  const short = { '\n': 'n', '\r': 'r', '\t': 't' };
  let out = '';
  for (const character of text) {
    const point = character.codePointAt(0);
    if (character === quote || character === '\\') out += `\\${character}`;
    else if (short[character]) out += `\\${short[character]}`;
    else if (point >= 0x20 && point < 0x7f) out += character;
    else if (point <= 0xff) out += `\\x${digits(point, 2)}`;
    else if (point <= 0xffff) out += `\\u${digits(point, 4)}`;
    else out += `\\U${digits(point, 8)}`;
  }
  return `${quote}${out}${quote}`;
}

export function buildTrace(data) {
  const bytes = encoded(data.reply);
  const { cuts } = data;
  // The picture has room for forty bytes, and a read in it has at least one byte.
  if (bytes.length === 0 || bytes.length > CELLS.room) throw named('ValueError', `one to ${CELLS.room} bytes`);
  if (cuts.some((cut, place) => !Number.isInteger(cut) || cut <= (place === 0 ? 0 : cuts[place - 1]) || cut >= bytes.length)) throw named('ValueError', 'the cuts are in order, each inside the bytes');
  const reads = readsOf(bytes, cuts);
  if (!Number.isInteger(data.early) || data.early < 1 || data.early > reads.length) throw named('ValueError', 'the stream stops after one of its reads');
  if (Object.keys(data.practice).length === 0) throw named('ValueError', 'the practice variation has a stream');
  const alone = decodedAlone(reads), inStep = decodedInStep(reads);
  const waits = stepped(reads).rows.map((row) => row.kept);
  const practice = {};
  for (const name of Object.keys(data.practice)) {
    const stream = data.practice[name];
    practice[name] = { reads: stream, shipped: told((given) => relayed(given, 'shipped'), stream), answer: told((given) => relayed(given, 'answer'), stream) };
  }
  let start = 0;
  return { reply: data.reply, bytes, cuts, characters: scan(bytes, true).pieces.map((piece) => [piece.text, piece.start, piece.end]),
    reads: reads.map((read, place) => { const row = { start, end: start + read.length, alone: alone[place], marks: marks([alone[place]]), step: inStep[place], kept: waits[place] }; start += read.length; return row; }),
    shipped: { text: alone.join(''), marks: marks(alone) }, rule: { text: inStep.join(''), marks: marks(inStep), same: inStep.join('') === data.reply },
    early: { reads: data.early, result: told(decodedInStep, reads.slice(0, data.early)) }, practice };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The reply and its bytes, the reads, each read alone, the decoder
// read by read, what the rule gives, a stream that stops early, and the practice variation.
const DURATION = { reply: 4.2, reads: 4.2, shipped: 4.4, step: 4.4, rule: 4.2, early: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The characters of more than one byte, each once, in the order in which they come, with their bytes.
export const wide = (trace) => {
  const seen = new Map();
  for (const [text, start, end] of trace.characters) if (end - start > 1) seen.set(text, end - start);
  return [...seen];
};
// The character that a place in the bytes falls inside, or nothing when the place is between two characters.
export const cutCharacter = (trace, place) => { const found = trace.characters.find(([text, start, end]) => start < place && place < end); return found ? found[0] : null; };
// The cuts that fall inside a character, each with that character.
export const insideCuts = (trace) => trace.cuts.map((cut) => [cut, cutCharacter(trace, cut)]).filter(([cut, character]) => character !== null);
// The most bytes that wait after a read.
export const mostKept = (trace) => Math.max(...trace.reads.map((read) => read.kept));
// Whether the result of a stream is an error, and its reason.
export const failed = (result) => typeof result === 'string';
export const reasonOf = (result) => result.slice(result.indexOf(': ') + 2);
// The texts of a stream in a row, as the Python output writes them.
export const shown = (texts) => texts.map(ascii).join(', ');
// The stream of the practice variation that the picture tells of: the first that is an error as the file ships.
export const practiceOf = (trace) => { const name = Object.keys(trace.practice).find((one) => failed(trace.practice[one].shipped)) ?? Object.keys(trace.practice)[0]; return { name, ...trace.practice[name] }; };
// The two lines of the practice variation in the picture: that stream as the file ships, and with the change.
export const practiceLines = (trace) => {
  const practice = practiceOf(trace);
  return [`practice: the stream named ${practice.name}, as shipped: ${failed(practice.shipped) ? `UnicodeDecodeError, ${reasonOf(practice.shipped)}` : shown(practice.shipped)}`, `practice: with the change: ${shown(practice.answer)}`];
};

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { reads, cuts } = trace;
  const broad = wide(trace), inside = insideCuts(trace);
  const kept = reads.map((read, place) => [place + 1, read.kept]).filter(([number, count]) => count > 0);
  const stop = reads[trace.early.reads - 1].end, practice = practiceOf(trace);
  push('reply', `The reply has ${several(trace.characters.length, 'character', 'characters')} and ${several(trace.bytes.length, 'byte', 'bytes')}. ${broad.length
    ? `${joined(broad.slice(0, 3).map(([text, size]) => `${text} is ${size} bytes`))}${broad.length > 3 ? `, and ${several(broad.length - 3, 'more character has', 'more characters have')} several bytes too` : ''}. Every other character is one byte.`
    : 'Every character is one byte.'}`);
  push('reads', `The network hands the bytes over in ${several(reads.length, 'read', 'reads')}, cut wherever it happens. ${cuts.length === 0 ? 'Here nothing is cut.' : (inside.length
    ? `${inside.length} of the ${several(cuts.length, 'cut', 'cuts')} ${inside.length === 1 ? 'falls' : 'fall'} inside a character: ${joined(inside.map(([cut, character]) => `the cut after byte ${cut} inside ${character}`))}.`
    : `None of the ${several(cuts.length, 'cut', 'cuts')} falls inside a character.`)}`);
  push('shipped', `What shipped turned each read into text alone. The bytes of a character before a cut are one mark, and each byte of it after the cut is a mark of its own. ${trace.shipped.marks === 0
    ? 'Here no character is cut, and the text has no mark.' : `The customer gets ${several(trace.shipped.marks, 'mark', 'marks')} where ${joined([...new Set(inside.map(([cut, character]) => character))])} ${new Set(inside.map(([cut, character]) => character)).size === 1 ? 'was' : 'were'}.`}`);
  push('step', `The rule has one decoder for the whole stream. It gives back the characters that are complete, and keeps the bytes of an unfinished one. ${kept.length
    ? kept.map(([number, count]) => `After read ${number} it keeps ${several(count, 'byte', 'bytes')}, and ${cutCharacter(trace, reads[number - 1].end)} comes with read ${number + 1}.`).join(' ') : 'Here no read ends inside a character, so nothing waits.'}`);
  push('rule', `With the rule the text has ${several(trace.rule.marks, 'mark', 'marks')} and is the reply as it was sent. ${kept.length
    ? `A bar stands under each byte that waited. No more than ${several(mostKept(trace), 'byte', 'bytes')} waited, and only until the next read.` : 'No byte had to wait.'}`);
  push('early', `When the stream is over, the decoder is told so. ${failed(trace.early.result)
    ? `A stream that stops after ${several(trace.early.reads, 'read', 'reads')} ends inside ${cutCharacter(trace, stop)}: the decoder raises UnicodeDecodeError, ${reasonOf(trace.early.result)}, and half a reply is not passed off as a whole one.`
    : `A stream that stops after ${several(trace.early.reads, 'read', 'reads')} ends between two characters, and the decoder has nothing to say against it.`}`);
  push('practice', `Practice variation: a byte that is no UTF-8 should not cost the customer the rest of the reply. As the file ships, the stream named ${practice.name} ${failed(practice.shipped)
    ? `raises UnicodeDecodeError, ${reasonOf(practice.shipped)}` : `comes as ${shown(practice.shipped)}`}. With the change it comes as ${shown(practice.answer)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops (or a line of text rises) into its place, and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: a drop, the gap between the pieces of one read, the growth of a line or a bar, the rise of a line of text,
// and the closing and the fading of a ring.
const LAND = 0.35, STAGGER = 0.02, GROW = 0.35, RISE = 0.5, RING_CLOSE = 0.3, RING_FADE = 0.4;
// A sign as the practice line writes the mark, and the width of a sign where the canvas cannot measure one.
const MARK_WRITTEN = '\\ufffd';
export const CHAR = 6.3;

// A cell for each byte, in one row across the picture. Over the cells the characters of the reply, each over the
// bytes that spell it; in the cells the bytes as two hexadecimal digits; under them the number of each read, and a
// line between two cells where a read ends, which stays clear of the characters. Then a row for what shipped, with
// a red box for each mark, and a row for the rule, with a bar under each byte that waited.
export const X_NOTE = 28;
export const CELLS = { room: 40, from: 90, cell: 20, reply: 84, bytes: 104, read: 124, shipped: 166, rule: 208, top: 92, foot: 130, box: 12, inset: 3, waited: 214, stop: 220, note: 252 };
// The left edge of the cell of a byte, and the middle of the cells from one byte to another.
export const xOf = (byte) => CELLS.from + CELLS.cell * byte;
export const middle = (start, end) => CELLS.from + CELLS.cell * (start + end) / 2;
// A byte as two hexadecimal digits.
export const hex = (byte) => byte.toString(16).padStart(2, '0');

// The drawable state at `elapsed` seconds: how many bytes and how many reads are there, how many reads each way
// has decoded, whether the bars of the bytes that waited and the place where the stream stops are drawn, how much
// of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  const count = trace.reads.length;

  // The motion, all of it on the way to the picture that the fields below describe: a byte, a character, the number
  // of a read and a piece of text each drop in as they come, the pieces of one read one after another; the line
  // where a read ends grows down from its top; a bar grows from its left; a line of text rises in as it fades in;
  // and rings close on the parts that make the point of a step, and fade once they have made it.
  const { reads } = trace, size = trace.bytes.length;
  const streams = readsOf(trace.bytes, trace.cuts);
  const rows = stepped(streams).rows;
  const byteAt = (byte) => 0.4 + 2.4 * byte / size;
  const readAt = (place) => 0.4 + 1.8 * place / count;
  const stepAt = (place) => 0.4 + 2.4 * place / count;
  const readOf = (byte) => reads.findIndex((read) => read.start <= byte && byte < read.end);
  // The characters that a cut falls inside: each with the read of its first byte and the read of its last.
  const split = trace.characters.filter(([text, start, end]) => trace.cuts.some((cut) => start < cut && cut < end)).map(([text, start, end]) => ({ start, end, first: readOf(start), last: readOf(end - 1) }));
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf_(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A box over the cells of some bytes, `inset` in from both sides.
  const cells = (start, end, top, high, inset) => ({ box: [xOf(start) + inset, top, CELLS.cell * (end - start) - 2 * inset, high] });
  // The bytes of each character of more than one byte, as its last byte comes.
  for (const [text, start, end] of trace.characters) if (end - start > 1) ringOn(cells(start, end, CELLS.bytes - 11, 15, 2), INK, 'reply', byteAt(end - 1), byteAt(end - 1) + 0.8);
  // A character that a cut falls inside, with its bytes, as the line of that cut comes.
  for (const one of split) ringOn(cells(one.start, one.end, CELLS.reply - 12, CELLS.bytes + 4 - (CELLS.reply - 12), 2), INK, 'reads', readAt(one.first + 1), readAt(one.first + 1) + 0.8);
  // As shipped, the marks of each such character, once the read of its last byte has come.
  for (const one of split) ringOn(cells(one.start, one.end, CELLS.shipped - CELLS.box, CELLS.box + 4, 1), RED, 'shipped', readAt(one.last), readAt(one.last) + 0.8);
  // With the rule, the bytes of it that wait after the read of its first byte, until the read of its last; and then
  // the character, whole.
  for (const one of split) {
    ringOn(cells(one.start, reads[one.first].end, CELLS.bytes - 11, 15, 2), DIM, 'step', stepAt(one.first), stepAt(one.last));
    ringOn(cells(one.start, one.end, CELLS.rule - 12, 16, 1), GREEN, 'step', stepAt(one.last), stepAt(one.last) + 0.8);
  }
  // The row of the rule, the reply as it was sent.
  ringOn(cells(0, size, CELLS.rule - 12, 16, 1), GREEN, 'rule', 1.2, 2.0);
  // The bytes that still wait when the stream stops early.
  const stop = reads[trace.early.reads - 1].end, left = reads[trace.early.reads - 1].kept;
  if (left) ringOn(cells(stop - left, stop, CELLS.bytes - 11, 15, 2), RED, 'early', 0.8, 1.6);
  // The practice variation: the error as the file ships, and then the mark that stands for the bad byte with the
  // change. A part of a line of text is measured where it is drawn.
  const [asShipped, withChange] = practiceLines(trace);
  if (failed(practiceOf(trace).shipped)) ringOn({ text: asShipped, y: 342, from: asShipped.indexOf('UnicodeDecodeError'), to: asShipped.length }, RED, 'practice', 1.0, 1.8);
  if (withChange.includes(MARK_WRITTEN)) ringOn({ text: withChange, y: 364, from: withChange.indexOf(MARK_WRITTEN), to: withChange.indexOf(MARK_WRITTEN) + MARK_WRITTEN.length }, AMBER, 'practice', 1.6, 2.4);
  // The bars of the bytes that waited grow one after another.
  let bar = 0;
  const bars = rows.reduce((sum, row) => sum + row.kept, 0), gap = Math.min(0.3, 1.2 / Math.max(1, bars));
  const motion = { rings,
    bytes: trace.bytes.map((byte, place) => state('reply', byteAt(place), LAND)),
    characters: trace.characters.map(([text, start, end]) => state('reply', byteAt(end - 1), LAND)),
    numbers: reads.map((read, place) => state('reads', readAt(place), LAND)),
    lines: reads.map((read, place) => state('reads', readAt(place), GROW)),
    shipped: streams.map((read, place) => scan(read, true).pieces.map((piece, order) => state('shipped', readAt(place) + order * STAGGER, LAND))),
    step: rows.map((row, place) => row.pieces.map((piece, order) => state('step', stepAt(place) + order * STAGGER, LAND))),
    waited: rows.map((row) => Array.from({ length: row.kept }, () => { bar += 1; return state('rule', 0.4 + gap * (bar - 1), GROW); })),
    stop: state('early', 0.4, GROW),
    texts: { note: state('early', 1.6, RISE), practice: state('practice', 0.4, RISE), shippedLine: state('shipped', 2.8, RISE), ruleLine: state('rule', 2.6, RISE), practiceLine: state('practice', 2.6, RISE) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    bytes: Math.ceil(state('reply', 0.4, 2.4) * trace.bytes.length),
    reads: Math.ceil(state('reads', 0.4, 1.8) * count),
    shipped: Math.ceil(state('shipped', 0.4, 1.8) * count),
    shippedLine: state('shipped', 2.8, 0.5),
    step: Math.ceil(state('step', 0.4, 2.4) * count),
    waited: since('rule', 0.4),
    ruleLine: state('rule', 2.6, 0.5),
    stop: since('early', 0.4),
    note: state('early', 1.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], bytes: [], characters: [], numbers: [], lines: [], shipped: [], step: [], waited: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The width of a text at the size it is drawn; where the canvas cannot measure, CHAR a sign.
export const widthOf = (ctx, text) => {
  const measured = typeof ctx.measureText === 'function' ? ctx.measureText(text) : undefined;
  return measured && Number.isFinite(measured.width) ? measured.width : text.length * CHAR;
};
// The box of a ring on a part of a line of text: from the left of its first sign to the right of its last, 2 px out.
function textBox(ctx, ring) {
  ctx.font = `10.5px ${MONO}`;
  const left = X_NOTE + widthOf(ctx, ring.text.slice(0, ring.from)), right = X_NOTE + widthOf(ctx, ring.text.slice(0, ring.to));
  return [left - 2, ring.y - 11, right - left + 4, 15];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide_, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide_, high); };
  const { trace } = scene;
  const { reads } = trace;
  const m = scene.motion || REST;
  const inside = insideCuts(trace);
  const streams = readsOf(trace.bytes, trace.cuts);
  label_(ctx, `${several(trace.bytes.length, 'byte', 'bytes')} in ${several(reads.length, 'read', 'reads')}: as shipped ${several(trace.shipped.marks, 'mark', 'marks')} for bytes that could not be read, and with the rule ${trace.rule.marks}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a cell is a byte; a character stands over the bytes that spell it, and a line is where a read from the network ends', X_NOTE, 50, DIM);

  // The names of the rows, the characters and the bytes that have come, and the reads with the lines where they end.
  label_(ctx, 'reply', X_NOTE, CELLS.reply);
  label_(ctx, 'bytes', X_NOTE, CELLS.bytes);
  label_(ctx, 'read', X_NOTE, CELLS.read);
  label_(ctx, 'shipped', X_NOTE, CELLS.shipped, RED);
  label_(ctx, 'the rule', X_NOTE, CELLS.rule, GREEN);
  trace.characters.forEach(([text, start, end], index) => {
    const drop = got(m.characters, index);
    if (end <= scene.bytes && drop > 0) label_(ctx, text, middle(start, end), CELLS.reply - away(drop), INK, 10.5, 'center');
  });
  trace.bytes.slice(0, scene.bytes).forEach((byte, place) => {
    const drop = got(m.bytes, place);
    if (drop > 0) label_(ctx, hex(byte), middle(place, place + 1), CELLS.bytes - away(drop), byte > 0x7f ? INK : DIM, 10.5, 'center');
  });
  // A line where a read ends grows down from its top.
  reads.slice(0, scene.reads).forEach((read, place) => {
    const drop = got(m.numbers, place), grown = got(m.lines, place);
    if (drop > 0) label_(ctx, String(place + 1), middle(read.start, read.end), CELLS.read - away(drop), DIM, 10.5, 'center');
    if (place > 0 && grown > 0) bar(xOf(read.start), CELLS.top, 1, grown === 1 ? CELLS.foot - CELLS.top : (CELLS.foot - CELLS.top) * ease(grown), cutCharacter(trace, read.start) === null ? DIM : INK);
  });

  // Each read alone: its characters in grey, and a red box over the bytes of each mark.
  streams.slice(0, scene.shipped).forEach((read, place) => {
    scan(read, true).pieces.forEach((piece, order) => {
      const drop = got(m.shipped[place], order);
      if (drop <= 0) return;
      const lift = away(drop);
      const start = reads[place].start + piece.start, end = reads[place].start + piece.end;
      if (piece.reason) bar(xOf(start) + CELLS.inset, CELLS.shipped - CELLS.box + 2 - lift, CELLS.cell * (end - start) - 2 * CELLS.inset, CELLS.box, RED);
      else label_(ctx, piece.text, middle(start, end), CELLS.shipped - lift, DIM, 10.5, 'center');
    });
  });
  // The decoder read by read: the characters that each read completes in green, and a bar under a byte that waited.
  stepped(streams).rows.slice(0, scene.step).forEach((row, place) => {
    row.pieces.forEach((piece, order) => {
      const drop = got(m.step[place], order);
      if (drop > 0) label_(ctx, piece.text, middle(piece.start, piece.end), CELLS.rule - away(drop), GREEN, 10.5, 'center');
    });
    // A bar grows from its left.
    if (scene.waited) for (let byte = reads[place].end - row.kept; byte < reads[place].end; byte += 1) {
      const grown = got(m.waited[place], byte - (reads[place].end - row.kept));
      if (grown > 0) bar(xOf(byte) + CELLS.inset, CELLS.waited, grown === 1 ? CELLS.cell - 2 * CELLS.inset : (CELLS.cell - 2 * CELLS.inset) * ease(grown), 2, DIM);
    }
  });

  // Where the stream stops early, and what the decoder says to it: a red bar under the bytes that still waited, or
  // a green one between two cells when none did. Then the practice variation.
  const stop = reads[trace.early.reads - 1].end, left = reads[trace.early.reads - 1].kept;
  const grown = got(m, 'stop'), long = left ? CELLS.cell * left - 2 * CELLS.inset : 3;
  if (scene.stop && grown > 0) bar(left ? xOf(stop - left) + CELLS.inset : xOf(stop) - 1, CELLS.stop, grown === 1 ? long : long * ease(grown), 3, left ? RED : GREEN);
  // A line of text rises into its place as it fades in.
  const rise = (key) => away(got(m.texts, key));
  say(scene.note, `a stream that stops after ${several(trace.early.reads, 'read', 'reads')}: ${failed(trace.early.result) ? `UnicodeDecodeError, ${reasonOf(trace.early.result)}` : 'no error, since it ends between two characters'}`, X_NOTE, CELLS.note + rise('note'), INK);
  const [asShipped, withChange] = practiceLines(trace);
  say(scene.practice, asShipped, X_NOTE, 342 + rise('practice'), AMBER);
  say(scene.practice, withChange, X_NOTE, 364 + rise('practice'), AMBER);

  say(scene.shippedLine, `as shipped: ${several(trace.shipped.marks, 'mark', 'marks')} in the text${inside.length ? `, since ${several(inside.length, 'cut falls', 'cuts fall')} inside a character` : ', since no cut falls inside a character'}`, X_NOTE, 386 + rise('shippedLine'), RED);
  say(scene.ruleLine, `with the rule: ${several(trace.rule.marks, 'mark', 'marks')}; the reply arrives as it was sent, and at most ${several(mostKept(trace), 'byte waits', 'bytes wait')} for the next read`, X_NOTE, 404 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, 'practice: a byte that cannot be read becomes one mark, and the rest of the reply arrives', X_NOTE, 422 + rise('practiceLine'), AMBER);

  // The key.
  bar(30, 443, 8, 8, RED);
  label_(ctx, 'a mark for bytes that could not be read', 44, 451);
  bar(334, 446, 18, 2, DIM);
  label_(ctx, 'a byte that waited for the next read', 359, 451);
  bar(628, 443, 8, 8, GREEN);
  label_(ctx, 'the rule', 642, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const box = ring.box || textBox(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(box[0] - out, box[1] - out, box[2] + 2 * out, box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
