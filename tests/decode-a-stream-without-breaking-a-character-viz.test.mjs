// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the UTF-8 decoder with streams that Python decoded and
// with the decoder of the platform, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, MARK, encoded, scan, readsOf, decodedAlone, stepped, decodedInStep, relayed, marks, told, ascii, several, joined, wide, cutCharacter, insideCuts, mostKept, failed, reasonOf, shown, practiceOf, xOf, middle, hex, X_NOTE,
  CELLS, W, H, STEP_MS, DROP, CLOSE_IN, CHAR, practiceLines } from '../scenarios/decode-a-stream-without-breaking-a-character/visuals/streamDecodeModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/decode-a-stream-without-breaking-a-character/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('stream.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const streams = JSON.parse(fs.readFileSync(from('decoding.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The picture at rest at a moment: every part that is there, in its place, as a reader with motion off sees it.
const still = (seconds) => { const out = recorder(); drawScene(out.ctx, { ...scene(seconds), motion: undefined }); return out; };
// The lesson, written out here. The reply has 37 characters in 40 bytes: the euro sign is bytes 26 to 28 and the e
// with a circumflex bytes 36 and 37, counted from 0. The cuts at 10, 27 and 37 make four reads, of which the second
// ends after the first byte of the euro sign and the third after the first byte of the e.
const EURO = '\u20ac', E_HAT = '\u00ea';
const REPLY = `Votre remboursement de 12 ${EURO} est pr${E_HAT}t.`;
const BYTES = [...Buffer.from(REPLY, 'utf8')];
const READS = [[0, 10], [10, 27], [27, 37], [37, 40]];
// The place of every character: one byte each, but for the two that have more.
const CHARACTERS = [];
for (const character of REPLY) { const start = CHARACTERS.length ? CHARACTERS[CHARACTERS.length - 1][2] : 0; CHARACTERS.push([character, start, start + Buffer.byteLength(character, 'utf8')]); }
// What each read gives alone: its plain characters, and the bytes that become marks. And what the decoder of the rule
// gives with each read: the characters that are complete with it, and the bytes that wait after it.
const ALONE_MARKS = [[], [[26, 27]], [[27, 28], [28, 29], [36, 37]], [[37, 38]]];
const WAITED = [[], [26], [36], []];
const plainOf = (read) => CHARACTERS.filter(([text, start, end]) => start >= READS[read][0] && end <= READS[read][1]);
const stepOf = (read) => CHARACTERS.filter(([text, start, end]) => end > READS[read][0] && end <= READS[read][1]);
// Places in the picture, worked out here. A cell is 20 wide and the first begins at 90, so byte 26 begins at 610
// and the middle of the euro sign, over three cells, stands at 640. The rows stand at 84, 104 and 124, what shipped
// at 166 and the rule at 208. A line between two cells runs from 92 to 130. A red box is 12 high and 14 wide for
// one byte; a bar under a byte that waited stands at 214, and the bar of a stream that stops early at 220.
const X = (byte) => 90 + 20 * byte;
const MID = (start, end) => 90 + 10 * (start + end);
const TITLE = '40 bytes in 4 reads: as shipped 5 marks for bytes that could not be read, and with the rule 0';
const SECOND = 'a cell is a byte; a character stands over the bytes that spell it, and a line is where a read from the network ends';
const HEADS = [['reply', 28, 84, DIM, 'left'], ['bytes', 28, 104, DIM, 'left'], ['read', 28, 124, DIM, 'left'], ['shipped', 28, 166, RED, 'left'], ['the rule', 28, 208, GREEN, 'left']];
const NOTE = 'a stream that stops after 3 reads: UnicodeDecodeError, unexpected end of data';
const PRACTICE = 'practice: the stream named bad byte, as shipped: UnicodeDecodeError, invalid start byte';
const PRACTICE_ANSWER = "practice: with the change: 're\\xe7u \\ufffd', 'envoy\\xe9', ''";
const SHIPPED_LINE = 'as shipped: 5 marks in the text, since 2 cuts fall inside a character';
const RULE_LINE = 'with the rule: 0 marks; the reply arrives as it was sent, and at most 1 byte waits for the next read';
const PRACTICE_LINE = 'practice: a byte that cannot be read becomes one mark, and the rest of the reply arrives';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts and the boxes of the rows: the names of the rows, the characters, the bytes, the reads, and both ways.
const rows = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 230).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the rows must hold for a state of the scene, in the order in which it is drawn.
const wantedRows = (now) => [...HEADS,
  ...CHARACTERS.filter(([text, start, end]) => end <= now.bytes).map(([text, start, end]) => [text, MID(start, end), 84, INK, 'center']),
  ...BYTES.slice(0, now.bytes).map((byte, place) => [byte.toString(16).padStart(2, '0'), MID(place, place + 1), 104, byte > 127 ? INK : DIM, 'center']),
  ...READS.slice(0, now.reads ?? 0).map(([start, end], read) => [String(read + 1), MID(start, end), 124, DIM, 'center']),
  ...READS.slice(0, now.shipped ?? 0).flatMap((unused, read) => plainOf(read).map(([text, start, end]) => [text, MID(start, end), 166, DIM, 'center'])),
  ...READS.slice(0, now.step ?? 0).flatMap((unused, read) => stepOf(read).map(([text, start, end]) => [text, MID(start, end), 208, GREEN, 'center']))];
const wantedBoxes = (now) => [...READS.slice(1, now.reads ?? 0).map(([start], place) => [X(start), 92, 1, 38, place === 0 ? DIM : INK]),
  ...ALONE_MARKS.slice(0, now.shipped ?? 0).flat().map(([start, end]) => [X(start) + 3, 156, 20 * (end - start) - 6, 12, RED]),
  ...(now.waited ? WAITED.slice(0, now.step ?? 0).flat().map((byte) => [X(byte) + 3, 214, 14, 2, DIM]) : []),
  ...(now.stop ? [[X(36) + 3, 220, 14, 3, RED]] : [])];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [leftOf(entry), rightOf(entry), entry.text]).sort((one, other_) => one[0] - other_[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What Python's ascii gives for some awkward texts, as Python printed it.
const ASCII = [['plain', "'plain'"], ["it's", '"it\'s"'], ['say "hi"', '\'say "hi"\''], ['both \' and "', '\'both \\\' and "\''], ['back\\slash', "'back\\\\slash'"], ['tab\there', "'tab\\there'"], ['line\nbreak', "'line\\nbreak'"], ['cr\rhere', "'cr\\rhere'"],
  ['nul\u0000\u001f\u007f', "'nul\\x00\\x1f\\x7f'"], ['caf\u00e9', "'caf\\xe9'"], ['\u20ac', "'\\u20ac'"], ['\ud83d\ude00', "'\\U0001f600'"], ['\ufffd', "'\\ufffd'"], ['\u0080\u00ff', "'\\x80\\xff'"], ['', "''"], [' ', "' '"], ['\u0100', "'\\u0100'"],
  ["a'\u00e9", '"a\'\\xe9"']];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.reply, trace.bytes, trace.cuts, trace.characters, trace.reads.map((read) => [read.start, read.end]), trace.reads.map((read) => read.alone), trace.reads.map((read) => read.marks), trace.reads.map((read) => read.step), trace.reads.map((read) => read.kept),
    trace.shipped, trace.rule, trace.early, Object.keys(trace.practice), Object.values(trace.practice).map((one) => [one.shipped, one.answer])],
    [REPLY, BYTES, [10, 27, 37], CHARACTERS, READS, ['Votre remb', `oursement de 12 ${MARK}`, `${MARK}${MARK} est pr${MARK}`, `${MARK}t.`], [0, 1, 3, 1], ['Votre remb', 'oursement de 12 ', `${EURO} est pr`, `${E_HAT}t.`], [0, 1, 1, 0],
      { text: `Votre remboursement de 12 ${MARK}${MARK}${MARK} est pr${MARK}${MARK}t.`, marks: 5 }, { text: REPLY, marks: 0, same: true }, { reads: 3, result: 'UnicodeDecodeError: unexpected end of data' }, ['cut', 'bad byte', 'ends early'],
      [[['re', '\u00e7u envoy', '\u00e9'], ['re', '\u00e7u envoy', '\u00e9', '']], ['UnicodeDecodeError: invalid start byte', ['re\u00e7u \ufffd', 'envoy\u00e9', '']], ['UnicodeDecodeError: unexpected end of data', ['re\u00e7u envoy', '\ufffd']]]]);
  assert.deepEqual([BYTES.length, CHARACTERS.length, CHARACTERS[26], CHARACTERS[34], BYTES.slice(26, 29), BYTES.slice(36, 38), MARK, MARK.length], [40, 37, [EURO, 26, 29], [E_HAT, 36, 38], [0xe2, 0x82, 0xac], [0xc3, 0xaa], '\ufffd', 1]);
  // The port of the decoder, against what Python made of 240 seeded streams: every read alone, the stream in step, and the stream in step with marks.
  assert.deepEqual([streams.length, streams.filter((one) => JSON.stringify(decodedAlone(one.reads)) !== JSON.stringify(one.alone)).length, streams.filter((one) => JSON.stringify(told(decodedInStep, one.reads)) !== JSON.stringify(one.step)).length,
    streams.filter((one) => JSON.stringify(relayed(one.reads, 'answer')) !== JSON.stringify(one.relayed)).length, streams.filter((one) => JSON.stringify(told((reads) => relayed(reads, 'shipped'), one.reads)) !== JSON.stringify(one.step)).length,
    streams.filter((one) => typeof one.step === 'string').length, [...new Set(streams.filter((one) => typeof one.step === 'string').map((one) => one.step))].sort()],
    [240, 0, 0, 0, 0, 107, ['UnicodeDecodeError: invalid continuation byte', 'UnicodeDecodeError: invalid start byte', 'UnicodeDecodeError: unexpected end of data']],
    'every stream has the texts that Python gave it, and each stream that Python could not decode has the reason of Python');
  // The same port against the decoder of the platform: alone, in step, and with marks, for the same 240 streams and for bytes drawn at random.
  const next = seeded(1581);
  const drawnBytes = Array.from({ length: 300 }, () => Array.from({ length: 1 + Math.floor(next() * 12) }, () => [0x41, 0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80, 0xff, 0xc0, 0xed, 0xa0, 0xf4, 0x90, 0x20, 0x7f, 0xe0, 0x80][Math.floor(next() * 20)]));
  for (const reads of [...streams.map((one) => one.reads), ...drawnBytes.map((bytes) => [bytes.slice(0, Math.floor(bytes.length / 2)), bytes.slice(Math.floor(bytes.length / 2))])]) {
    const plain = new TextDecoder('utf-8', { ignoreBOM: true });
    assert.deepEqual(decodedAlone(reads), reads.map((read) => plain.decode(new Uint8Array(read))), JSON.stringify(reads));
    const marking = new TextDecoder('utf-8', { ignoreBOM: true });
    assert.deepEqual(relayed(reads, 'answer'), [...reads.map((read) => marking.decode(new Uint8Array(read), { stream: true })), marking.decode()], JSON.stringify(reads));
    const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    let platform;
    try { platform = [...reads.map((read) => strict.decode(new Uint8Array(read), { stream: true }))]; strict.decode(); } catch (error) { platform = error.name; }
    assert.deepEqual(typeof told(decodedInStep, reads) === 'string' ? 'TypeError' : decodedInStep(reads), platform, JSON.stringify(reads));
  }
  for (let round = 0; round < 200; round += 1) {
    const text = Array.from({ length: Math.floor(next() * 12) }, () => ['a', ' ', '\u00e9', '\u20ac', '\ud83d\ude00', '\u00df', '\u65e5', '\u0000', 'z'][Math.floor(next() * 9)]).join('');
    assert.deepEqual([encoded(text), scan(encoded(text), true).pieces.map((piece) => piece.text).join(''), scan(encoded(text), true).kept], [[...new TextEncoder().encode(text)], text, 0], JSON.stringify(text));
  }
  // The first and the last character of every length, and the characters on both sides of the surrogates: each is encoded as the platform encodes it, and decoded back.
  for (const point of [0x00, 0x7f, 0x80, 0x416, 0x7ff, 0x800, 0xfff, 0x1000, 0xd7ff, 0xe000, 0xffff, 0x10000, 0x3ffff, 0x40000, 0x10ffff]) {
    const text = String.fromCodePoint(point);
    assert.deepEqual([encoded(text), scan(encoded(text), true), encoded(text).length], [[...new TextEncoder().encode(text)], { pieces: [{ start: 0, end: encoded(text).length, text }], kept: 0 }, point < 0x80 ? 1 : (point < 0x800 ? 2 : (point < 0x10000 ? 3 : 4))], point.toString(16));
  }
  // The pieces of the port, with their places and reasons, worked out by hand.
  assert.deepEqual([scan([0x61, 0xe2, 0x82, 0xac], true), scan([0x61, 0xe2, 0x82], false), scan([0x61, 0xe2, 0x82], true), scan([0xe2, 0x28, 0xa1], true), scan([0xf0, 0x9f], false), scan([0xf0, 0x9f, 0x98, 0x80], false), scan([0xed, 0xa0, 0x80], true), scan([0xc0, 0xaf], true),
    scan([0xf4, 0x90], false), scan([], false), scan([0xc3], false), scan([0xc3], true)],
    [{ pieces: [{ start: 0, end: 1, text: 'a' }, { start: 1, end: 4, text: EURO }], kept: 0 }, { pieces: [{ start: 0, end: 1, text: 'a' }], kept: 2 }, { pieces: [{ start: 0, end: 1, text: 'a' }, { start: 1, end: 3, text: MARK, reason: 'unexpected end of data' }], kept: 0 },
      { pieces: [{ start: 0, end: 1, text: MARK, reason: 'invalid continuation byte' }, { start: 1, end: 2, text: '(' }, { start: 2, end: 3, text: MARK, reason: 'invalid start byte' }], kept: 0 }, { pieces: [], kept: 2 },
      { pieces: [{ start: 0, end: 4, text: '\ud83d\ude00' }], kept: 0 }, { pieces: [{ start: 0, end: 1, text: MARK, reason: 'invalid continuation byte' }, { start: 1, end: 2, text: MARK, reason: 'invalid start byte' }, { start: 2, end: 3, text: MARK, reason: 'invalid start byte' }], kept: 0 },
      { pieces: [{ start: 0, end: 1, text: MARK, reason: 'invalid start byte' }, { start: 1, end: 2, text: MARK, reason: 'invalid start byte' }], kept: 0 },
      { pieces: [{ start: 0, end: 1, text: MARK, reason: 'invalid continuation byte' }, { start: 1, end: 2, text: MARK, reason: 'invalid start byte' }], kept: 0 }, { pieces: [], kept: 0 }, { pieces: [], kept: 1 }, { pieces: [{ start: 0, end: 1, text: MARK, reason: 'unexpected end of data' }], kept: 0 }],
    'the bytes of an unfinished character are kept when more may follow, and are one mark when the stream is over; a byte that cannot follow the one before it ends the character there, and is looked at again as a first byte');
  // The functions of the lesson, against what they must give.
  const euro = [0xe2, 0x82, 0xac], face = [0xf0, 0x9f, 0x98, 0x80];
  assert.deepEqual([readsOf([1, 2, 3, 4, 5, 6], [2, 4]), readsOf([1, 2, 3], []), readsOf([1, 2, 3], [0]), readsOf([1, 2, 3], [3]), readsOf([], []), readsOf(BYTES, [10, 27, 37]).map((read) => read.length), decodedAlone([euro.slice(0, 1), euro.slice(1)]),
    decodedAlone([euro.slice(0, 2), euro.slice(2)]), decodedAlone([face.slice(0, 1), face.slice(1)]), decodedAlone([face.slice(0, 2), face.slice(2)]), decodedAlone([face.slice(0, 3), face.slice(3)]), decodedAlone([[], [0x61]]), decodedAlone([]),
    decodedInStep([euro.slice(0, 1), euro.slice(1)]), decodedInStep([face.slice(0, 1), face.slice(1, 2), face.slice(2, 3), face.slice(3)]), decodedInStep([[], [0x61, 0x62], []]), decodedInStep([]), decodedInStep([euro.slice(0, 1), [], euro.slice(1)]),
    decodedInStep([[0x61, ...face.slice(0, 3)], [face[3], 0x62]]), marks([]), marks(['']), marks([`a${MARK}`, `${MARK}${MARK}b`]), marks(['?']), relayed([face.slice(0, 1), face.slice(1, 2), face.slice(2, 3), face.slice(3)], 'answer'), relayed([[0xe2, 0xff, 0xac]], 'answer'),
    relayed([], 'answer'), relayed([[]], 'answer'), relayed([[0xc3], [0xc3]], 'answer'), relayed([[0x61, 0xf0], [0x9f, 0x98], [0x62]], 'answer'), relayed([[0x6f, 0x6b]], 'shipped')],
    [[[1, 2], [3, 4], [5, 6]], [[1, 2, 3]], [[], [1, 2, 3]], [[1, 2, 3], []], [[]], [10, 17, 10, 3], [MARK, `${MARK}${MARK}`], [MARK, MARK], [MARK, `${MARK}${MARK}${MARK}`], [MARK, `${MARK}${MARK}`], [MARK, MARK], ['', 'a'], [], ['', EURO], ['', '', '', '\ud83d\ude00'],
      ['', 'ab', ''], [], ['', '', EURO], ['a', '\ud83d\ude00b'], 0, 0, 3, 0, ['', '', '', '\ud83d\ude00', ''], [`${MARK}${MARK}${MARK}`, ''], [''], ['', ''], ['', MARK, MARK], ['a', '', `${MARK}b`, ''], ['ok']],
    'decoded alone, the bytes of a character before a cut are one mark and each byte after it is a mark of its own; in step, a character comes with the read that has its last byte');
  for (const [reads, reason] of [[[[0x61, 0xc3]], 'unexpected end of data'], [[[0xe2, 0x82]], 'unexpected end of data'], [[[0xf0, 0x9f], [0x98]], 'unexpected end of data'], [[[0xff]], 'invalid start byte'], [[[0x80]], 'invalid start byte'],
    [[[0x61, 0xc3], [0x62]], 'invalid continuation byte'], [[[0xe2], [0x82], [0x78]], 'invalid continuation byte']]) {
    assert.throws(() => decodedInStep(reads), named('UnicodeDecodeError', reason), JSON.stringify(reads));
    assert.throws(() => relayed(reads, 'shipped'), named('UnicodeDecodeError', reason), JSON.stringify(reads));
    assert.equal(told(decodedInStep, reads), `UnicodeDecodeError: ${reason}`);
  }
  assert.throws(() => told(() => { throw new RangeError('another error'); }, []), named('RangeError', 'another error'), 'an error that is not that of the decoder is not taken for a result');
  for (let first = 0; first <= BYTES.length; first += 1) {
    for (let second = first; second <= BYTES.length; second += 3) assert.deepEqual([decodedInStep(readsOf(BYTES, [first, second])).join(''), stepped(readsOf(BYTES, [first, second])).last], [REPLY, []], `cuts at ${first} and ${second}`);
  }
  assert.deepEqual([stepped(readsOf(BYTES, [10, 27, 37])).rows.map((row) => [row.pieces.length, row.kept, row.pieces[0].start, row.pieces[row.pieces.length - 1].end]), stepped(readsOf(BYTES, [10, 27, 37])).rows[2].pieces[0], stepped([[0x61, 0xc3]]).last,
    stepped([[0xe2], [0x82]]).last, stepped([[0xe2], [0x82]]).rows],
    [[[10, 0, 0, 10], [16, 1, 10, 26], [8, 1, 26, 36], [3, 0, 36, 40]], { start: 26, end: 29, text: EURO }, [{ start: 1, end: 2, text: MARK, reason: 'unexpected end of data' }], [{ start: 0, end: 2, text: MARK, reason: 'unexpected end of data' }],
      [{ pieces: [], kept: 1 }, { pieces: [], kept: 2 }]], 'a piece is placed in the stream: the euro sign that the third read completes begins at byte 26, in the read before');
  assert.deepEqual(ASCII.map(([text]) => ascii(text)), ASCII.map(([text, written]) => written), 'a text as the ascii of Python writes it: double quotes only for a text with a single quote and no double one, and a number for every character that is not plain');
  assert.deepEqual([several(1, 'read', 'reads'), several(0, 'read', 'reads'), several(4, 'read', 'reads'), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), wide(trace), wide({ characters: [['a', 0, 1], [EURO, 1, 4], ['b', 4, 5], [EURO, 5, 8]] }),
    [0, 10, 26, 27, 28, 29, 36, 37, 38, 40].map((place) => cutCharacter(trace, place)), insideCuts(trace), mostKept(trace), failed('UnicodeDecodeError: x'), failed(['x']), reasonOf('UnicodeDecodeError: unexpected end of data'), shown([]), shown(['a']),
    shown(['\u00e7', '', MARK]), practiceOf(trace).name, practiceOf({ practice: { one: { shipped: ['a'] }, two: { shipped: ['b'] } } }).name, [0, 26, 40].map(xOf), [middle(0, 1), middle(26, 29), middle(36, 38)], [0, 10, 0x2e, 0xe2, 255].map(hex), X_NOTE, CELLS],
    ['1 read', '0 reads', '4 reads', '', 'a', 'a and b', 'a, b and c', [[EURO, 3], [E_HAT, 2]], [[EURO, 3]], [null, null, null, EURO, EURO, null, null, E_HAT, null, null], [[27, EURO], [37, E_HAT]], 1, true, false, 'unexpected end of data', '', "'a'", "'\\xe7', '', '\\ufffd'",
      'bad byte', 'one', [90, 610, 890], [100, 640, 830], ['00', '0a', '2e', 'e2', 'ff'], 28,
      { room: 40, from: 90, cell: 20, reply: 84, bytes: 104, read: 124, shipped: 166, rule: 208, top: 92, foot: 130, box: 12, inset: 3, waited: 214, stop: 220, note: 252 }],
    'a place is inside a character when bytes of it stand on both sides; the practice stream that the picture tells of is the first that is an error as the file ships');
  // Inputs that the picture refuses, each with the name of its error.
  for (const [changed, name, message] of [[{ reply: '', cuts: [] }, 'ValueError', 'one to 40 bytes'], [{ reply: 'x'.repeat(41), cuts: [] }, 'ValueError', 'one to 40 bytes'], [{ reply: `${'x'.repeat(38)}${EURO}`, cuts: [] }, 'ValueError', 'one to 40 bytes'],
    [{ cuts: [27, 10] }, 'ValueError', 'the cuts are in order, each inside the bytes'], [{ cuts: [10, 10] }, 'ValueError', 'the cuts are in order, each inside the bytes'], [{ cuts: [0, 10] }, 'ValueError', 'the cuts are in order, each inside the bytes'],
    [{ cuts: [10, 40] }, 'ValueError', 'the cuts are in order, each inside the bytes'], [{ cuts: [10.5] }, 'ValueError', 'the cuts are in order, each inside the bytes'], [{ cuts: [-1] }, 'ValueError', 'the cuts are in order, each inside the bytes'],
    [{ early: 0 }, 'ValueError', 'the stream stops after one of its reads'], [{ early: 5 }, 'ValueError', 'the stream stops after one of its reads'], [{ early: 1.5 }, 'ValueError', 'the stream stops after one of its reads'],
    [{ practice: {} }, 'ValueError', 'the practice variation has a stream'], [{ reply: 'a\ud83d', cuts: [] }, 'UnicodeEncodeError', 'surrogates not allowed'], [{ reply: '\ude00b', cuts: [] }, 'UnicodeEncodeError', 'surrogates not allowed']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));

  // Other inputs, on which the words fall another way.
  const plain = other({ reply: 'Your refund is ready.', cuts: [5, 12], early: 2 }), single = other({ reply: `12 ${EURO}`, cuts: [], early: 1 }), faceCut = other({ reply: 'ok \ud83d\ude00', cuts: [5], early: 1 }),
    many = other({ reply: `${EURO}\u00e9\u00e8\u00e0\u00fc ${EURO}`, cuts: [1, 4, 8], early: 4 }), between = other({ early: 1 }), practiceFine = other({ practice: { whole: [[0x6f, 0x6b], [0x21]] } }),
    full = other({ reply: `${'\u65e5'.repeat(13)}x`, cuts: [1, 5, 9, 13, 17, 21, 25, 29, 33, 37], early: 10 }), three = other({ reply: `\u00e9 ${EURO} \u65e5 ${EURO}`, cuts: [], early: 1 });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const told_ = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([plain.words.includes('The reply has 21 characters and 21 bytes. Every character is one byte.'), plain.words.includes('The network hands the bytes over in 3 reads, cut wherever it happens. None of the 2 cuts falls inside a character.'),
    plain.words.includes('Here no character is cut, and the text has no mark.'), plain.words.includes('Here no read ends inside a character, so nothing waits.'), plain.words.includes('With the rule the text has 0 marks and is the reply as it was sent. No byte had to wait.'),
    plain.words.includes('A stream that stops after 2 reads ends between two characters, and the decoder has nothing to say against it.'), title(plain), told_(plain).slice(0, 2), textsAt(end(plain), 252)[0][0], boxes(end(plain)),
    plain.traced.reads.map((read) => [read.alone === read.step, read.marks, read.kept]), plain.traced.early],
    [true, true, true, true, true, true, '21 bytes in 3 reads: as shipped 0 marks for bytes that could not be read, and with the rule 0',
      ['as shipped: 0 marks in the text, since no cut falls inside a character', 'with the rule: 0 marks; the reply arrives as it was sent, and at most 0 bytes wait for the next read'],
      'a stream that stops after 2 reads: no error, since it ends between two characters', [[190, 92, 1, 38, DIM], [330, 92, 1, 38, DIM], [329, 220, 3, 3, GREEN]], [[true, 0, 0], [true, 0, 0], [true, 0, 0]], { reads: 2, result: ['Your ', 'refund '] }],
    'a reply in plain letters: no cut can fall inside a character, both ways give the same texts, both lines are grey, and a stream that stops early is no error and has a small green bar between two cells');
  assert.deepEqual([single.words.includes(`The reply has 4 characters and 6 bytes. ${EURO} is 3 bytes. Every other character is one byte.`), single.words.includes('The network hands the bytes over in 1 read, cut wherever it happens. Here nothing is cut.'), title(single),
    single.words.includes('A stream that stops after 1 read ends between two characters'), boxes(end(single)), rows(end(single)).filter((entry) => entry[2] === 124), rows(end(single)).filter((entry) => entry[0] === EURO).map((entry) => [entry[1], entry[2], entry[3]])],
    [true, true, '6 bytes in 1 read: as shipped 0 marks for bytes that could not be read, and with the rule 0', true, [[90 + 20 * 6 - 1, 220, 3, 3, GREEN]], [['read', 28, 124, DIM, 'left'], ['1', 150, 124, DIM, 'center']],
      [[90 + 10 * (3 + 6), 84, INK], [180, 166, DIM], [180, 208, GREEN]]], 'one read: words in the singular, no line, and the euro sign stands over the middle of its three bytes in every row');
  assert.deepEqual([faceCut.traced.reads.map((read) => [read.alone, read.marks, read.step, read.kept]), faceCut.words.includes('1 of the 1 cut falls inside a character: the cut after byte 5 inside \ud83d\ude00.'), faceCut.words.includes('The customer gets 3 marks where \ud83d\ude00 was.'),
    faceCut.words.includes('After read 1 it keeps 2 bytes, and \ud83d\ude00 comes with read 2.'), faceCut.words.includes('No more than 2 bytes waited, and only until the next read.'),
    faceCut.words.includes('A stream that stops after 1 read ends inside \ud83d\ude00: the decoder raises UnicodeDecodeError, unexpected end of data, and half a reply is not passed off as a whole one.'), boxes(end(faceCut)), told_(faceCut).slice(0, 2),
    rows(end(faceCut)).filter((entry) => entry[0] === '\ud83d\ude00').map((entry) => [entry[1], entry[2], entry[3]])],
    [[['ok \ufffd', 1, 'ok ', 2], ['\ufffd\ufffd', 2, '\ud83d\ude00', 0]], true, true, true, true, true,
      [[190, 92, 1, 38, INK], [153, 156, 34, 12, RED], [193, 156, 14, 12, RED], [213, 156, 14, 12, RED], [153, 214, 14, 2, DIM], [173, 214, 14, 2, DIM], [153, 220, 34, 3, RED]],
      ['as shipped: 3 marks in the text, since 1 cut falls inside a character', 'with the rule: 0 marks; the reply arrives as it was sent, and at most 2 bytes wait for the next read'], [[90 + 10 * (3 + 7), 84, INK], [190, 208, GREEN]]],
    'a character of four bytes cut after its second: the two bytes before the cut are one mark over two cells, each byte after it is a mark, two bars show the bytes that waited, and the bar of the early stop is under both');
  assert.deepEqual([many.words.includes(`${EURO} is 3 bytes, \u00e9 is 2 bytes and \u00e8 is 2 bytes, and 2 more characters have several bytes too. Every other character is one byte.`),
    many.words.includes(`3 of the 3 cuts fall inside a character: the cut after byte 1 inside ${EURO}, the cut after byte 4 inside \u00e9 and the cut after byte 8 inside \u00e0.`), many.words.includes(`The customer gets 7 marks where ${EURO}, \u00e9 and \u00e0 were.`),
    many.words.includes(`After read 1 it keeps 1 byte, and ${EURO} comes with read 2. After read 2 it keeps 1 byte, and \u00e9 comes with read 3. After read 3 it keeps 1 byte, and \u00e0 comes with read 4.`), many.traced.reads.map((read) => [read.marks, read.kept]),
    many.words.includes('A stream that stops after 4 reads ends between two characters'), between.words.includes('A stream that stops after 1 read ends between two characters, and the decoder has nothing to say against it.'), boxes(end(between)).slice(-1),
    textsAt(end(between), 252)[0][0], between.traced.early],
    [true, true, true, true, [[1, 1], [3, 1], [2, 1], [1, 0]], true, true, [[90 + 200 - 1, 220, 3, 3, GREEN]], 'a stream that stops after 1 read: no error, since it ends between two characters', { reads: 1, result: ['Votre remb'] }],
    'of more than three characters with several bytes the first three are named; a stream that stops after its last read, or after a read that ends between two characters, is no error');
  assert.deepEqual([practiceFine.traced.practice, practiceFine.words.includes("As the file ships, the stream named whole comes as 'ok', '!'. With the change it comes as 'ok', '!', ''."), textsAt(end(practiceFine), 342)[0][0], textsAt(end(practiceFine), 364)[0][0]],
    [{ whole: { reads: [[0x6f, 0x6b], [0x21]], shipped: ['ok', '!'], answer: ['ok', '!', ''] } }, true, "practice: the stream named whole, as shipped: 'ok', '!'", "practice: with the change: 'ok', '!', ''"],
    'a practice variation whose streams are all fine as shipped is told with its first stream');
  assert.deepEqual([full.traced.bytes.length, full.traced.reads.length, full.traced.shipped.marks, full.traced.rule, title(full), end(full).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), meeting(end(full)),
    boxes(end(full)).filter((rect) => rect[4] === RED && rect[3] === 12).length, boxes(end(full)).filter((rect) => rect[3] === 2).length],
    [40, 11, 4 * 3 + 3 * 2, { text: `${'\u65e5'.repeat(13)}x`, marks: 0, same: true }, '40 bytes in 11 reads: as shipped 18 marks for bytes that could not be read, and with the rule 0', true, [], 18, 4 * 1 + 3 * 2],
    'forty bytes in eleven reads: of ten cuts four fall after the first byte of a character of three, which makes three marks each, three after its second byte, which makes two, and three between two characters; ten bytes waited, and nothing is outside the picture');
  assert.deepEqual([three.words.includes(`\u00e9 is 2 bytes, ${EURO} is 3 bytes and \u65e5 is 3 bytes. Every other character is one byte.`), three.words.includes('more character'), wide(three.traced), [plain.of(999).bytes, plain.of(999).reads, plain.of(999).shipped, plain.of(999).step],
    [plain.of(1.03).bytes, plain.of(2.71).bytes], [single.of(999).bytes, single.of(999).reads]],
    [true, false, [['\u00e9', 2], [EURO, 3], ['\u65e5', 3]], [21, 3, 3, 3], [Math.ceil(21 * 0.63 / 2.4), Math.ceil(21 * 2.31 / 2.4)], [6, 1]],
    'three characters of several bytes are all named, and a character that comes twice is named once; a reply of 21 bytes comes in 21 steps, not in forty');
  for (const given of [plain, single, faceCut, many, between, practiceFine, full, three]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given)), [], 'no two texts of a line meet');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['reply', 'reads', 'shipped', 'step', 'rule', 'early', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.2, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of [`The reply has 37 characters and 40 bytes. ${EURO} is 3 bytes and ${E_HAT} is 2 bytes. Every other character is one byte.`,
    `The network hands the bytes over in 4 reads, cut wherever it happens. 2 of the 3 cuts fall inside a character: the cut after byte 27 inside ${EURO} and the cut after byte 37 inside ${E_HAT}.`,
    `What shipped turned each read into text alone. The bytes of a character before a cut are one mark, and each byte of it after the cut is a mark of its own. The customer gets 5 marks where ${EURO} and ${E_HAT} were.`,
    `The rule has one decoder for the whole stream. It gives back the characters that are complete, and keeps the bytes of an unfinished one. After read 2 it keeps 1 byte, and ${EURO} comes with read 3. After read 3 it keeps 1 byte, and ${E_HAT} comes with read 4.`,
    'With the rule the text has 0 marks and is the reply as it was sent. A bar stands under each byte that waited. No more than 1 byte waited, and only until the next read.',
    `When the stream is over, the decoder is told so. A stream that stops after 3 reads ends inside ${E_HAT}: the decoder raises UnicodeDecodeError, unexpected end of data, and half a reply is not passed off as a whole one.`,
    "Practice variation: a byte that is no UTF-8 should not cost the customer the rest of the reply. As the file ships, the stream named bad byte raises UnicodeDecodeError, invalid start byte. With the change it comes as 're\\xe7u \\ufffd', 'envoy\\xe9', ''."]) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  for (const printed of ['37 characters, 40 bytes, and 4 reads from the network\n\nas shipped, each read is turned into text alone\n', "  b'oursement de 12 \\xe2'     'oursement de 12 \\ufffd'\n  b'\\x82\\xac est pr\\xc3'      '\\ufffd\\ufffd est pr\\ufffd'\n",
    "  5 marks for bytes that could not be read\nwith the rule, one decoder keeps the bytes of an unfinished character\n  b'Votre remb'               'Votre remb'\n  b'oursement de 12 \\xe2'     'oursement de 12 '\n",
    "  b'\\x82\\xac est pr\\xc3'      '\\u20ac est pr'\n  b'\\xaat.'                   '\\xeat.'\n  0 marks, and the text is the reply: True\na stream that stops after 3 reads: UnicodeDecodeError, unexpected end of data\nOK\n",
    `${trace.characters.length} characters, ${trace.bytes.length} bytes, and ${trace.reads.length} reads from the network\n`, `  ${trace.shipped.marks} marks for bytes that could not be read\n`, `  ${trace.rule.marks} marks, and the text is the reply: True\n`,
    `a stream that stops after ${trace.early.reads} reads: UnicodeDecodeError, ${reasonOf(trace.early.result)}\n`, ...trace.reads.map((read) => `${ascii(read.alone)}\n`), ...trace.reads.map((read) => `${ascii(read.step)}\n`)])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, "3 streams; a byte that cannot be read becomes one mark, and the rest of the reply arrives\n  cut         're', '\\xe7u envoy', '\\xe9', ''\n  bad byte    're\\xe7u \\ufffd', 'envoy\\xe9', ''\n  ends early  're\\xe7u envoy', '\\ufffd'\nOK\n");
  assert.equal(practiceOutput.split('\n').slice(1, 4).join('\n'), Object.keys(trace.practice).map((name) => `  ${name.padEnd(12)}${shown(trace.practice[name].answer)}`).join('\n'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the bytes of the reply come cell by cell with the characters over them, and lines show where the four reads end', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), rows(early), boxes(early), early.written.filter((entry) => entry.y > 230 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], HEADS, [], 0], 'at first the heading and the names of the rows are there, and no byte');
  const some = still(1.03);
  assert.deepEqual([scene(1.03).bytes, rows(some), [0.35, 0.45, 1.03, 2.71, 2.77, 4.1].map((seconds) => scene(seconds).bytes)], [11, wantedRows({ bytes: 11 }), [0, 1, 11, 39, 40, 40]], 'the bytes come one after another, each with its two digits, and a character comes with its last byte');
  const cut = still(2.47);
  const centered = (picture, y) => rows(picture).filter((entry) => entry[2] === y && entry[4] === 'center');
  assert.deepEqual([scene(2.47).bytes, centered(cut, 84).length, centered(cut, 104).length, centered(cut, 104).slice(26).map((entry) => [entry[0], entry[3]]), [2.05, 2.11].map((seconds) => scene(seconds).bytes),
    [2.05, 2.11].map((seconds) => centered(still(seconds), 84).filter((entry) => entry[0] === EURO).length), centered(still(2.05), 104).slice(26).map((entry) => entry[0])],
    [35, 26 + 1 + 6, 35, [['e2', INK], ['82', INK], ['ac', INK], ['20', DIM], ['65', DIM], ['73', DIM], ['74', DIM], ['20', DIM], ['70', DIM]], [28, 29], [0, 1], ['e2', '82']],
    'the bytes of a character of more than one byte are bright; with 28 bytes two bytes of the euro sign are there and the sign is not, and it comes with its third byte');
  const whole = drawn(endOf('reply'));
  assert.deepEqual([rows(whole), rows(whole).filter((entry) => entry[0] === EURO || entry[0] === E_HAT).map((entry) => entry[1])], [wantedRows({ bytes: 40 }), [640, 830]], 'the euro sign stands over the middle of its three cells and the e over the line between its two');
  const reading = still(at('reads', 1.0));
  assert.deepEqual([scene(at('reads', 1.0)).reads, rows(reading), boxes(reading), [0.35, 0.45, 1.0, 1.7, 1.8].map((seconds) => scene(at('reads', seconds)).reads)], [2, wantedRows({ bytes: 40, reads: 2 }), wantedBoxes({ reads: 2 }), [0, 1, 2, 3, 4]],
    'the reads come one after another, each with its number under its bytes and a line where the one before it ends');
  const read = drawn(endOf('reads'));
  assert.deepEqual([rows(read), boxes(read), boxes(read).map((rect) => rect[4]), rows(read).filter((entry) => entry[2] === 124).map((entry) => entry[1])], [wantedRows({ bytes: 40, reads: 4 }), [[290, 92, 1, 38, DIM], [630, 92, 1, 38, INK], [830, 92, 1, 38, INK]], [DIM, INK, INK],
    [28, 190, 460, 730, 860]], 'the line after byte 10 is grey, since it stands between two letters, and the two that fall inside a character are bright');
  assert.deepEqual([28 + 8 * 6.3 * 1.1 < 90, 90 + 20 * 40 < W, 2 * 6.3 * 1.1 < 20, 92 > 84 + 3, 130 > 124 + 3, 130 < 166 - 12, 166 + 4 < 208 - 8, 208 + 3 < 214, 214 + 2 < 220, 220 + 3 < 252 - 8, 252 + 3 < 342 - 8, 20 - 2 * 3],
    [true, true, true, true, true, true, true, true, true, true, true, 14],
    'the names of the rows end before the first cell and the last cell ends inside the picture; two digits fit a cell; a line stands under the characters and ends above the row of what shipped; and the bars under the rule stand clear of its letters and of each other');
});

test('as shipped each read alone gives red boxes for the bytes of a cut character, and with the rule the characters come whole, in green', () => {
  const some = still(at('shipped', 1.0));
  assert.deepEqual([scene(at('shipped', 1.0)).shipped, rows(some), boxes(some), [0.35, 0.45, 1.0, 1.7, 1.8].map((seconds) => scene(at('shipped', seconds)).shipped), results(some).length],
    [2, wantedRows({ bytes: 40, reads: 4, shipped: 2 }), wantedBoxes({ reads: 4, shipped: 2 }), [0, 1, 2, 3, 4], 0], 'the text of one read after another: with the second read comes the first red box, for the first byte of the euro sign');
  const fading = results(drawn(at('shipped', 3.05)));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([rows(shipped), boxes(shipped), boxes(shipped).filter((rect) => rect[4] === RED), rows(shipped).filter((entry) => entry[2] === 166).length, results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color])],
    [wantedRows({ bytes: 40, reads: 4, shipped: 4 }), wantedBoxes({ reads: 4, shipped: 4 }), [[613, 156, 14, 12, RED], [633, 156, 14, 12, RED], [653, 156, 14, 12, RED], [813, 156, 14, 12, RED], [833, 156, 14, 12, RED]], 1 + 35, [[SHIPPED_LINE, 28, 386, RED]]],
    'five red boxes, over the three bytes of the euro sign and the two of the e, and 35 letters in grey');
  const stepping = still(at('step', 1.3));
  assert.deepEqual([scene(at('step', 1.3)).step, rows(stepping), boxes(stepping), [0.35, 0.45, 1.3, 2.15, 2.25].map((seconds) => scene(at('step', seconds)).step), rows(stepping).filter((entry) => entry[3] === GREEN && entry[4] === 'center').length,
    rows(stepping).filter((entry) => entry[0] === EURO && entry[3] === GREEN).length],
    [2, wantedRows({ bytes: 40, reads: 4, shipped: 4, step: 2 }), wantedBoxes({ reads: 4, shipped: 4, step: 2 }), [0, 1, 2, 3, 4], 26, 0], 'with two reads the decoder has given the 26 letters before the euro sign, and the euro sign is not there yet');
  const third = still(at('step', 2.15));
  assert.deepEqual([rows(third).filter((entry) => entry[0] === EURO && entry[3] === GREEN).map((entry) => entry[1]), rows(third).filter((entry) => entry[0] === E_HAT && entry[3] === GREEN).length, rows(third).filter((entry) => entry[3] === GREEN && entry[4] === 'center').length], [[640], 0, 34],
    'the euro sign comes with the third read, whole, and the e with the fourth');
  const stepped_ = drawn(endOf('step'));
  assert.deepEqual([rows(stepped_), boxes(stepped_), rows(stepped_).filter((entry) => entry[3] === GREEN && entry[4] === 'center').map((entry) => entry[0]).join('')], [wantedRows({ bytes: 40, reads: 4, shipped: 4, step: 4 }), wantedBoxes({ reads: 4, shipped: 4, step: 4 }), REPLY],
    'the green row spells the reply, and no bar is there yet');
  const waited = still(at('rule', 0.45));
  assert.deepEqual([boxes(still(at('rule', 0.35))), boxes(waited), boxes(waited).filter((rect) => rect[3] === 2), results(drawn(at('rule', 2.4))).length, results(drawn(endOf('rule'))).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    Math.round(results(drawn(at('rule', 2.85)))[1].alpha * 100)],
    [wantedBoxes({ reads: 4, shipped: 4, step: 4 }), wantedBoxes({ reads: 4, shipped: 4, step: 4, waited: true }), [[613, 214, 14, 2, DIM], [813, 214, 14, 2, DIM]], 1, [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 50],
    'a bar under the first byte of the euro sign and one under the first byte of the e: the two bytes that waited for the next read');
  const stopping = still(at('early', 0.45));
  assert.deepEqual([boxes(still(at('early', 0.35))), boxes(stopping), boxes(stopping).slice(-1), textsAt(drawn(at('early', 1.5)), 252), textsAt(drawn(endOf('early')), 252), Math.round(still(at('early', 1.85)).written.find((entry) => entry.y === 252).alpha * 100)],
    [wantedBoxes({ reads: 4, shipped: 4, step: 4, waited: true }), wantedBoxes({ reads: 4, shipped: 4, step: 4, waited: true, stop: true }), [[813, 220, 14, 3, RED]], [], [[NOTE, 28, INK, 'left']], 50],
    'a red bar under the byte that still waited when the stream stopped after three reads, and then what the decoder says to it');
});

test('the practice variation has two lines in amber, with a stream as shipped and with the change, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342, 'left'], [PRACTICE_ANSWER, 28, 364, 'left']], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'as shipped the stream with a bad byte is an error, and with the change it has one mark and the rest of its text');
  assert.ok(practiceOutput.includes(PRACTICE_ANSWER.slice('practice: with the change: '.length)), 'the texts of the line are those of the practice output');
});

test('the steps come in order: the bytes, the reads, each read alone, the decoder read by read, the bytes that waited, a stream that stops early, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.bytes) && now.bytes >= 0 && now.bytes <= 40 && [now.reads, now.shipped, now.step].every((value) => Number.isInteger(value) && value >= 0 && value <= 4) && [now.waited, now.stop].every((value) => value === true || value === false), where_);
    assert.ok([now.shippedLine, now.ruleLine, now.note, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.reads > 0) assert.equal(now.bytes, 40, where_);
    if (now.shipped > 0) assert.equal(now.reads, 4, where_);
    if (now.shippedLine > 0) assert.equal(now.shipped, 4, where_);
    if (now.step > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.waited) assert.equal(now.step, 4, where_);
    if (now.ruleLine > 0) assert.equal(now.waited, true, where_);
    if (now.stop) assert.equal(now.ruleLine, 1, where_);
    if (now.note > 0) assert.equal(now.stop, true, where_);
    if (now.practice > 0) assert.equal(now.note, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['reply', 0.4, 'bytes'], ['reads', 0.4, 'reads'], ['shipped', 0.4, 'shipped'], ['shipped', 2.8, 'shippedLine'], ['step', 0.4, 'step'], ['rule', 0.4, 'waited'], ['rule', 2.6, 'ruleLine'], ['early', 0.4, 'stop'], ['early', 1.6, 'note'],
    ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[1.03, 2.71, 2.77].map((seconds) => scene(seconds).bytes), [1.0, 1.7, 1.8].map((seconds) => scene(at('reads', seconds)).reads), [1.0, 1.7, 1.8].map((seconds) => scene(at('shipped', seconds)).shipped),
    [1.3, 2.15, 2.25].map((seconds) => scene(at('step', seconds)).step)], [[11, 39, 40], [2, 3, 4], [2, 3, 4], [2, 3, 4]],
    'the last byte comes 2.8 seconds into its beat, the last read 1.8 seconds into its beat and into that of what shipped, and the last read of the decoder 2.2 seconds into its beat');
  // At every moment the picture agrees with itself: the rows, the lines, the boxes, the bars, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t), rest = still(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([rows(rest), boxes(rest)], [wantedRows(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(rest, 252).length, rest.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(rest).map((entry) => entry.y)],
      [now.note > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 230).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the reply over its bytes, the four reads, both ways, the bytes that waited, the early stop, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'reply', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.bytes, now.reads, now.shipped, now.shippedLine, now.step, now.waited, now.ruleLine, now.stop, now.note, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [40, 4, 4, 1, 4, true, 1, true, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  // The rings are paths, and a ring on a part of a line of text measures it.
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke']);
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'reply', 'bytes', 'read', 'shipped', 'the rule', EURO, E_HAT, 'e2', '82', 'ac', 'c3', 'aa', '56', '2e', '1', '4', NOTE, PRACTICE, PRACTICE_ANSWER, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'a mark for bytes that could not be read',
    'a byte that waited for the next read', 'the rule', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, five names of rows, 37 characters and 40 bytes, four numbers of reads, 35 letters of what shipped and 37 characters of the rule, what the decoder says to the early stop, two lines of the practice
  // variation, three results, and four labels of the key. Every box: three lines, five marks, two bars of bytes that waited, the bar of the early stop, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 5 + 37 + 40 + 4 + 35 + 37 + 1 + 2 + 3 + 4, last.rects.length, 3 + 5 + 2 + 1 + 4], [170, 170, 15, 15]);
  const full = { bytes: 40, reads: 4, shipped: 4, step: 4, waited: true, stop: true };
  assert.deepEqual([rows(last), boxes(last), textsAt(last, 252), textsAt(last, 342), textsAt(last, 364)], [wantedRows(full), wantedBoxes(full), [[NOTE, 28, INK, 'left']], [[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_ANSWER, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 443, 8, 8, RED], [334, 446, 18, 2, DIM], [628, 443, 8, 8, GREEN], [778, 446, 18, 2, AMBER]],
      [['a mark for bytes that could not be read', 44, DIM, 'left'], ['a byte that waited for the next read', 359, DIM, 'left'], ['the rule', 642, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 642 + 8 * 6.3 * 1.1 < 778, 359 + 36 * 6.3 * 1.1 < 628,
    44 + 39 * 6.3 * 1.1 < 334, last.written.filter((entry) => entry.align === 'right').length, last.written.filter((entry) => entry.align === 'center').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, 0, 37 + 40 + 4 + 35 + 37]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const restingAt = (seconds) => frame(W, H, (moment) => ({ ...scene(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, picture]) => [t, picture.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A bar or a line that grows: its length in each frame where it is drawn, from under a third of its full length to all
// of it, smoothly. Gives when it was first drawn and when it was whole.
const growing = (frames, find, length, full, what) => {
  const items = frames.map(([t, picture]) => [t, picture.rects.find(find)]).filter(([, rect]) => rect);
  const values = items.map(([, rect]) => length(rect));
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < full / 3 && within(values.at(-1), full, 1e-6) && howMany(values) >= 5, `${what} grows to its full length`);
  smooth(values, what);
  return [items[0][0], items.find(([, rect]) => within(length(rect), full, 1e-6))[0]];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre.
const ringsOf = (frames) => new Set(frames.flatMap(([, picture]) => picture.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0)
  .map((item) => `${item.color} ${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));

test('in motion each byte drops into its cell as it comes, one after another, each character with its last byte, and an ink ring closes on the bytes of each character of more than one byte as its last byte comes', () => {
  const frames = framesOf(beatOf('reply'));
  const bytes = BYTES.map((byte, place) => settles(frames, (item) => item.text === hex(byte) && within(item.x, MID(place, place + 1)) && item.y <= 104 && item.y >= 104 - DROP, 104, `byte ${place}`));
  oneWay(bytes, 'the bytes, from the first');
  assert.equal(howMany(bytes), 40, 'the bytes come one after another');
  assert.ok(within(bytes[0], at('reply', 0.4), 0.03), 'the first byte drops in as the bytes begin to come');
  CHARACTERS.forEach(([text, start, end]) => assert.ok(within(settles(frames, (item) => item.text === text && within(item.x, MID(start, end)) && item.y <= 84 && item.y >= 84 - DROP, 84, `the character over bytes ${start} to ${end - 1}`), bytes[end - 1]),
    `the character over bytes ${start} to ${end - 1} drops in with its last byte`));
  const euro = closesOn(frames, INK, [X(26) + 2, 93, 56, 15], 'the three bytes of the euro sign');
  const hat = closesOn(frames, INK, [X(36) + 2, 93, 36, 15], 'the two bytes of the e');
  assert.ok(within(euro, bytes[28], 0.03) && within(hat, bytes[37], 0.03), 'each ring comes with the last byte of its character');
  assert.equal(ringsOf(frames).size, 2, 'a ring for each character of more than one byte, and none for the others');
});

test('in motion the reads come one after another: the number of each drops in under its bytes, the line where the read before it ends grows down from its top, and an ink ring closes on each character that a cut falls inside, with its bytes, as the line of that cut comes', () => {
  const frames = framesOf(beatOf('reads'));
  const numbers = READS.map(([start, end], read) => settles(frames, (item) => item.text === String(read + 1) && within(item.x, MID(start, end)) && item.y <= 124 && item.y >= 124 - DROP, 124, `the number of read ${read + 1}`));
  oneWay(numbers, 'the reads, from the first');
  assert.equal(howMany(numbers), 4);
  READS.slice(1).forEach(([start], place) => {
    const [first] = growing(frames, (rect) => rect.x === X(start) && rect.y === 92 && rect.w === 1, (rect) => rect.h, 38, `the line after byte ${start}`);
    assert.ok(within(first, numbers[place + 1]), `the line after byte ${start} grows with the number of the read after it`);
  });
  const euro = closesOn(frames, INK, [X(26) + 2, 72, 56, 36], 'the euro sign and its bytes, cut after the first');
  const hat = closesOn(frames, INK, [X(36) + 2, 72, 36, 36], 'the e and its bytes, cut after the first');
  assert.ok(within(euro, numbers[2], 0.03) && within(hat, numbers[3], 0.03), 'each ring comes with the line of its cut');
  assert.equal(ringsOf(frames).size, 2, 'no ring on the cut after byte 10, which falls between two letters');
});

test('in motion, as shipped, the text of each read alone drops in, its pieces one after another, a red box for a mark like a letter; a red ring closes on the marks of each cut character once the read of its last byte has come; and the result rises in', () => {
  const frames = framesOf(beatOf('shipped'));
  const firsts = READS.map(([start, end], read) => {
    const letters = plainOf(read).map(([text, from_, to]) => [from_, settles(frames, (item) => item.text === text && within(item.x, MID(from_, to)) && item.y <= 166 && item.y >= 166 - DROP, 166, `the letter over byte ${from_}, read alone`)]);
    const marks = ALONE_MARKS[read].map(([from_, to]) => {
      const items = frames.map(([t, picture]) => [t, picture.rects.find((rect) => rect.color === RED && rect.x === X(from_) + 3 && rect.w === 20 * (to - from_) - 6 && rect.h === 12 && rect.y <= 156 && rect.y >= 156 - DROP)]).filter(([, rect]) => rect);
      const ys = items.map(([, rect]) => rect.y);
      oneWay(ys, `the mark over byte ${from_}`);
      assert.ok(howMany(ys) >= 5 && within(ys[0], 156 - DROP, 1) && ys.at(-1) === 156, `the mark over byte ${from_} drops ${DROP} px into place`);
      return [from_, items[0][0]];
    });
    const times = [...letters, ...marks].sort((one, other_) => one[0] - other_[0]).map(([, time]) => time);
    oneWay(times, `the pieces of read ${read + 1}, from the left`);
    assert.equal(howMany(times), times.length, `the pieces of read ${read + 1} come one after another`);
    return times[0];
  });
  oneWay(firsts, 'the reads, from the first');
  assert.equal(howMany(firsts), 4);
  const euro = closesOn(frames, RED, [X(26) + 1, 154, 58, 16], 'the three marks of the euro sign');
  const hat = closesOn(frames, RED, [X(36) + 1, 154, 38, 16], 'the two marks of the e');
  assert.ok(within(euro, firsts[2], 0.03) && within(hat, firsts[3], 0.03), 'each ring comes with the read of the last byte of its character');
  const told_ = settles(frames, (item) => item.text === SHIPPED_LINE, 386, 'the result as shipped', true, 0.6);
  assert.ok(told_ > hat, 'the result comes after the rings');
  assert.equal(ringsOf(frames).size, 2, 'two rings in this step');
});

test('in motion the decoder gives the characters of each read one after another, in green; a dim ring closes on the bytes that wait after a read and holds until the read that completes their character, as a green ring closes on that character, whole', () => {
  const frames = framesOf(beatOf('step'));
  const firsts = READS.map(([start, end], read) => {
    const times = stepOf(read).map(([text, from_, to]) => settles(frames, (item) => item.text === text && item.color === GREEN && within(item.x, MID(from_, to)) && item.y <= 208 && item.y >= 208 - DROP, 208, `the green character over bytes ${from_} to ${to - 1}`));
    oneWay(times, `the characters of read ${read + 1}, from the left`);
    assert.equal(howMany(times), times.length, `the characters of read ${read + 1} come one after another`);
    return times[0];
  });
  oneWay(firsts, 'the reads, from the first');
  assert.equal(howMany(firsts), 4);
  for (const [kept, whole, after, done, what, character] of [[[X(26) + 2, 93, 16, 15], [X(26) + 1, 196, 58, 16], 1, 2, 'the first byte of the euro sign', 'the euro sign'], [[X(36) + 2, 93, 16, 15], [X(36) + 1, 196, 38, 16], 2, 3, 'the first byte of the e', 'the e']]) {
    const waited = closesOn(frames, DIM, kept, what);
    assert.ok(within(waited, firsts[after], 0.03), `the ring on ${what} comes with read ${after + 1}`);
    const held = frames.filter(([t]) => t > waited + 0.35 && t < firsts[done] - 0.01).map(([, picture]) => picture.paths.find((item) => item.color === DIM && within(item.box[0], kept[0], 1e-6)));
    assert.ok(held.length > 5 && held.every((item) => item && item.alpha === 1), `the ring on ${what} holds until read ${done + 1}`);
    const came = closesOn(frames, GREEN, whole, character);
    assert.ok(within(came, firsts[done], 0.03), `the green ring on ${character} comes with read ${done + 1}, which completes it`);
  }
  assert.equal(ringsOf(frames).size, 4, 'four rings in this step');
});

test('in motion the bars of the bytes that waited grow from their left one after another, a green ring closes on the row of the rule, the reply as it was sent, and the result rises in', () => {
  const frames = framesOf(beatOf('rule'));
  const bars = [26, 36].map((byte) => growing(frames, (rect) => rect.color === DIM && rect.h === 2 && rect.y === 214 && rect.x === X(byte) + 3, (rect) => rect.w, 14, `the bar under byte ${byte}`));
  assert.ok(within(bars[0][0], at('rule', 0.4), 0.03) && bars[0][0] < bars[1][0] && bars[0][1] < bars[1][1], 'the bars grow one after another, the first as the bars come');
  const ring = closesOn(frames, GREEN, [X(0) + 1, 196, 798, 16], 'the row of the rule');
  const told_ = settles(frames, (item) => item.text === RULE_LINE, 404, 'the result of the rule', true, 0.6);
  assert.ok(bars[1][1] < ring && ring < told_, 'the bars, then the ring, then the result');
  assert.equal(ringsOf(frames).size, 1, 'one ring in this step');
});

test('in motion the red bar of the stream that stops early grows from its left, a red ring closes on the byte that still waited, and what the decoder says rises in', () => {
  const frames = framesOf(beatOf('early'));
  const [first, whole] = growing(frames, (rect) => rect.color === RED && rect.h === 3 && rect.y === 220 && rect.x === X(36) + 3, (rect) => rect.w, 14, 'the bar of the early stop');
  const ring = closesOn(frames, RED, [X(36) + 2, 93, 16, 15], 'the byte that still waited');
  const told_ = settles(frames, (item) => item.text === NOTE, 252, 'what the decoder says', true, 0.6);
  assert.ok(within(first, at('early', 0.4), 0.03) && whole < ring && ring < told_, 'the bar as the stream stops, then the ring, then what the decoder says');
  assert.equal(ringsOf(frames).size, 1, 'one ring in this step');
});

test('in motion the two lines of the practice variation rise in together, a red ring closes on the error as the file ships, then an amber ring on the mark that stands for the bad byte with the change, and the result rises in', () => {
  const frames = framesOf(beatOf('practice'));
  assert.deepEqual(practiceLines(trace), [PRACTICE, PRACTICE_ANSWER]);
  const shipped = settles(frames, (item) => item.text === PRACTICE, 342, 'the stream as the file ships', true, 0.6);
  const changed = settles(frames, (item) => item.text === PRACTICE_ANSWER, 364, 'the stream with the change', true, 0.6);
  // Where the canvas cannot measure, a sign is CHAR wide: the error runs from its first sign to the end of its line, and the mark is the six signs of \ufffd.
  const error = PRACTICE.indexOf('UnicodeDecodeError'), mark = PRACTICE_ANSWER.indexOf('\\ufffd');
  const red = closesOn(frames, RED, [X_NOTE + error * CHAR - 2, 331, (PRACTICE.length - error) * CHAR + 4, 15], 'the error as the file ships');
  const amber = closesOn(frames, AMBER, [X_NOTE + mark * CHAR - 2, 353, 6 * CHAR + 4, 15], 'the mark with the change');
  const told_ = settles(frames, (item) => item.text === PRACTICE_LINE, 422, 'the result of the practice', true, 0.6);
  assert.ok(within(shipped, changed) && shipped < red && red < amber && amber < told_, 'the two lines together, then the error, then the mark, then the result');
  assert.equal(ringsOf(frames).size, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.bytes, ...motion.characters, ...motion.numbers, ...motion.lines, ...motion.shipped.flat(), ...motion.step.flat(), ...motion.waited.flat(), motion.stop, ...Object.values(motion.texts)];
    assert.ok(values.length === 40 + 37 + 4 + 4 + 40 + 37 + 2 + 1 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other streams too every step ends on the picture at rest: a character of four bytes cut after its second, eleven reads with ten bars, and a reply in plain letters', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const changed of [{ reply: 'ok \ud83d\ude00', cuts: [5], early: 1 }, { reply: `${'\u65e5'.repeat(13)}x`, cuts: [1, 5, 9, 13, 17, 21, 25, 29, 33, 37], early: 10 }, { reply: 'Your refund is ready.', cuts: [5, 12], early: 2 }]) {
    const given = { ...data, ...changed }, traced = buildTrace(given), line = buildTimeline(traced);
    const of = (seconds) => sceneAt(line, traced, given, seconds);
    let rung = 0;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(of(end).motion.rings, [], `${changed.reply}, ${beat.kind}: no ring`);
      assert.equal(picture(frame(W, H, of, drawScene, end)), picture(frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, end)), `${changed.reply}, ${beat.kind}: the picture at rest`);
      for (let local = 0; local < beat.duration; local += 0.1) rung = Math.max(rung, of(beat.start + local).motion.rings.length);
    }
    assert.ok(rung > 0, `${changed.reply}: rings close on its parts`);
  }
});
