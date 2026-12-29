// The lesson animation must replay the real reads: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, bytesOf, utf8, cp1252, ignoring, decode, textOf, pieces, rowY, widthOf,
  X_NUMBER, X_SHIPPED, X_READ, X_RULED, X_TALLY, ROW_TOP, ROW, CHAR, W, H, DROP, CLOSE_IN, resultsOf } from '../scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/visuals/strictDecodeModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('records.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const RECORDS = data.records.map(bytesOf);
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const CAFE = 'caf\u00e9', NAIVE = 'na\u00efve', EURO = '\u20ac';
const SHIPPED = ['the invoice is wrong', `${CAFE} order not delivered`, `${NAIVE} question about the plan`, `${EURO} 20 refund please`, 'caf order not delivered', 'price is 20  too high', 'broken  record'];
const MEANT = [...SHIPPED.slice(0, 4), `${CAFE} order not delivered`, `price is 20 ${EURO} too high`, null];
const near = (one, other) => Math.abs(one - other) < 1e-6;
const fine = (value) => Math.round(value * 1000) / 1000;

// The two encodings read another way: by the decoders that the platform brings along.
const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const lenient = new TextDecoder('utf-8', { ignoreBOM: true });
const withoutMark = new TextDecoder('utf-8', { fatal: true });
const windows = new TextDecoder('windows-1252');
const UNDEFINED = [0x81, 0x8d, 0x8f, 0x90, 0x9d];
function utf8Another(bytes) { try { return strict.decode(new Uint8Array(bytes)); } catch { return null; } }
const cp1252Another = (bytes) => (bytes.some((byte) => UNDEFINED.includes(byte)) ? null : windows.decode(new Uint8Array(bytes)));
function decodeAnother(bytes) {
  if (utf8Another(bytes) !== null) return [utf8Another(bytes), 'utf-8'];
  return cp1252Another(bytes) !== null ? [cp1252Another(bytes), 'cp1252'] : [null, null];
}
// The bytes that a text and the bytes dropped from it came from: each dropped byte is put back at its place.
function putBack(text, drops) {
  const signs = [...text];
  const bytes = [];
  for (let place = 0; place <= signs.length; place += 1) {
    for (const [where, byte] of drops) if (where === place) bytes.push(byte);
    if (place < signs.length) bytes.push(...new TextEncoder().encode(signs[place]));
  }
  return bytes;
}
// Seeded byte strings: plain letters with pieces of UTF-8, whole and broken, and single bytes from 0x80 on among them.
// The pieces hold the edges of the rules: the smallest and the largest character of each length, a character written
// longer than it needs, a surrogate, and one past the last character.
function stringsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const parts = [[0x61], [0x62, 0x20], [0xc3, 0xa9], [0xe2, 0x82, 0xac], [0xf0, 0x9f, 0x98, 0x80], [0xe9], [0x80], [0x81], [0xc3], [0xe2, 0x82], [0xa9], [0xed, 0xa0, 0x80], [0xc0, 0xaf], [0xf4, 0x90, 0x80, 0x80], [0x9d], [0xef, 0xbb, 0xbf], [0x7a],
    [0xc2, 0x80], [0xdf, 0xbf], [0xc1, 0xbf], [0xe0, 0xa0, 0x80], [0xe0, 0x9f, 0xbf], [0xed, 0x9f, 0xbf], [0xee, 0x80, 0x80], [0xef, 0xbf, 0xbf], [0xf0, 0x90, 0x80, 0x80], [0xf0, 0x8f, 0xbf, 0xbf], [0xf4, 0x8f, 0xbf, 0xbf], [0xf5, 0x80, 0x80, 0x80], [0xf8, 0x90, 0x80, 0x80], [0xff], [0xe2, 0xc3, 0xa9], [0x7f]];
  return Array.from({ length: count }, () => Array.from({ length: 1 + next(7) }, () => (next(4) === 0 ? [0x80 + next(128)] : parts[next(parts.length)])).flat());
}
// A context that writes down the text and the rectangles that are drawn, with their color. With `measure`, it also
// measures a text, at that many pixels a sign.
function recorder(measure) {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'measureText' && measure) return { width: [...String(args[0])].length * measure };
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, measure) => { const out = recorder(measure); drawScene(out.ctx, scene(seconds)); return out; };
// The picture at rest at a moment: every part that is there, in its place, as a reader with motion off sees it.
const still = (seconds, measure) => { const out = recorder(measure); drawScene(out.ctx, { ...scene(seconds), motion: undefined }); return out; };
const indexAt = (y) => { const index = Math.round((y - ROW_TOP) / ROW); return index >= 0 && index < RECORDS.length && near(rowY(index), y) ? index : null; };
// What stands in one column of the rows, from the top: [the row, the text, its color].
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && indexAt(entry.y) !== null).map((entry) => [indexAt(entry.y), entry.text, entry.color]);
// The text by the rule of one row, as it is drawn: its pieces from left to right, as [the text, its color, its x].
const ruledOf = (picture, index) => picture.written.filter((entry) => entry.x >= X_RULED && entry.x < X_TALLY && near(entry.y, rowY(index))).sort((one, other) => one.x - other.x).map((entry) => [entry.text, entry.color, fine(entry.x)]);
// The marks of dropped bytes in one row: [the x of the mark, the byte under it, the color of the mark, its alpha].
function marksOf(picture, index) {
  const y = rowY(index);
  return picture.rects.filter((rect) => rect.w === 2 && rect.h === 15 && near(rect.y, y - 11)).map((rect) => {
    const under = picture.written.filter((entry) => near(entry.y, y + 13) && near(entry.x, rect.x + 1));
    return [fine(rect.x + 1), under.map((entry) => entry.text).join('|'), rect.color, under.map((entry) => [entry.color, entry.align, entry.alpha === rect.alpha]).join('|'), rect.alpha];
  });
}
// The one byte from 0x80 on in a record of the lesson that holds a single one: [its place, the byte].
const oddByte = (bytes) => [bytes.findIndex((byte) => byte >= 0x80), bytes.find((byte) => byte >= 0x80)];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.shipped), trace.rows.map((row) => row.text), trace.rows.map((row) => row.encoding), trace.rows.map((row) => row.dropped), trace.dropped, trace.counts, trace.practice.known, trace.practice.knownShipped, trace.probes.length],
    [SHIPPED, MEANT, ['utf-8', 'utf-8', 'utf-8', 'utf-8', 'cp1252', 'cp1252', null], [0, 0, 0, 0, 1, 1, 1], 3, [4, 2, 1], 3, 2, 60]);
  let refused = 0;
  for (const bytes of [...RECORDS, ...data.probes.map(bytesOf), ...data.practice.records.map(bytesOf), ...stringsOf(106, 600), [], [0xef, 0xbb, 0xbf], [0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf, 0x61]]) {
    const hex = bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
    assert.equal(utf8(bytes), utf8Another(bytes), `utf-8: ${hex}`);
    assert.equal(cp1252(bytes), cp1252Another(bytes), `cp1252: ${hex}`);
    assert.deepEqual(decode(bytes, data.encodings), decodeAnother(bytes), `decode: ${hex}`);
    const shipped = ignoring(bytes);
    if (!hex.includes('efbfbd')) assert.equal(shipped.text, lenient.decode(new Uint8Array(bytes)).replaceAll('\ufffd', ''), `errors ignored: ${hex}`);
    assert.deepEqual([putBack(shipped.text, shipped.drops), shipped.drops.length, utf8(bytes) === null], [bytes, bytes.length - new TextEncoder().encode(shipped.text).length, shipped.drops.length > 0], `the dropped bytes, put back at their places, give the record again: ${hex}`);
    assert.equal(textOf(bytes, false), utf8Another(bytes));
    if (utf8Another(bytes) !== null) assert.equal(textOf(bytes, true), withoutMark.decode(new Uint8Array(bytes)), `one mark at the start is skipped: ${hex}`);
    refused += decode(bytes, data.encodings)[1] === null;
  }
  assert.ok(refused > 100, `${refused} of the byte strings fit neither encoding`);
  for (let byte = 0; byte < 256; byte += 1) assert.equal(cp1252([byte]), cp1252Another([byte]), `the byte ${byte.toString(16)} in Windows-1252`);
  assert.deepEqual([[0x81, 0x8d, 0x8f, 0x90, 0x9d].map((byte) => cp1252([byte])), cp1252([0x80, 0xe9, 0x41]), Array.from({ length: 128 }, (unused, place) => cp1252([0x80 + place])).filter((text) => text !== null).length, Array.from({ length: 128 }, (unused, place) => utf8([0x80 + place])).filter((text) => text !== null).length],
    [[null, null, null, null, null], `${EURO}\u00e9A`, 123, 0], 'Windows-1252 reads 123 of the 128 bytes from 0x80 on, and UTF-8 reads none of them when it stands alone');
  assert.deepEqual([decode([0x63, 0x61, 0x66, 0xc3, 0xa9], ['cp1252', 'utf-8']), decode([0x63, 0x61, 0x66, 0xe9], ['utf-8']), textOf([0xef, 0xbb, 0xbf, 0x61], true), textOf([0xef, 0xbb, 0xbf, 0x61], false), textOf([0x61, 0xef, 0xbb, 0xbf], true), textOf([0xef, 0xbc, 0x81], true)],
    [['caf\u00c3\u00a9', 'cp1252'], [null, null], 'a', '\ufeffa', 'a\ufeff', '\uff01'], 'the order of the encodings matters, and only a mark at the start is skipped');
  assert.deepEqual([pieces('caf\u00e9 x'), pieces(`${EURO}${EURO}a`), pieces(''), pieces('abc')], [[['caf', true], ['\u00e9', false], [' x', true]], [[`${EURO}${EURO}`, false], ['a', true]], [], [['abc', true]]]);
  assert.deepEqual([data.records.length, data.encodings, RECORDS.map((bytes) => bytes.length), data.practice.records.length, data.practice.known], [7, ['utf-8', 'cp1252'], [20, 25, 30, 20, 24, 22, 15], 4, ['id-1001', 'id-1002', 'id-1003']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['shipped', 'dropped', 'first', 'second', 'counts', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['7 records, as the loader that shipped reads them: as UTF-8, with whatever does not decode ignored. Nothing looks broken', '3 bytes were dropped without a word: e9, 80, and 81',
    'By the rule, a record is read strictly. 4 records are UTF-8 from end to end. The other 3 raise an error, and lose nothing', 'Those 3 are read with the second encoding, Windows-1252, strictly too. 2 fit, and their signs are back. 1 fits neither, and is set aside with its 15 bytes',
    'Every kind is counted: 4 read as utf-8, 2 as cp1252, and 1 set aside', 'as shipped 3 bytes are gone and nothing says so, and by the rule no byte is dropped',
    'the mark sticks to the first id: ids known: 2 of 4. With the mark skipped: 3 of 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['7 records as bytes, read as shipped and by the rule', "'caf\\xe9 order not delivered'       utf-8    'caf\\xe9 order not delivered'", "'caf order not delivered'           cp1252   'caf\\xe9 order not delivered'", "'price is 20  too high'             cp1252   'price is 20 \\u20ac too high'",
    "'broken  record'                    neither  set aside, with its 15 bytes", 'as shipped: 3 bytes dropped without a word', 'by the rule: 4 records read as utf-8, 2 as cp1252, and 1 set aside']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4 records of one file, which begins with a byte order mark', "'id-1001'       known", "'id-9001'       not known", '3 of 4 ids are known']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every record is a row with its text as the loader that shipped reads it, and nothing says that a byte is missing', () => {
  const start = drawn(endOf('shipped'));
  assert.deepEqual(columnOf(start, X_SHIPPED), SHIPPED.map((text, index) => [index, text, INK]), 'each text as shipped, in its row');
  assert.deepEqual(columnOf(start, X_NUMBER), SHIPPED.map((text, index) => [index, String(index + 1), DIM]));
  assert.deepEqual([columnOf(start, X_READ).length, RECORDS.flatMap((bytes, index) => ruledOf(start, index)).length, RECORDS.flatMap((bytes, index) => marksOf(start, index)).length, start.rects.filter((rect) => rect.color === RED && rect.y < 400).length], [0, 0, 0, 0],
    'no mark, no encoding, and no text by the rule yet');
  assert.deepEqual(start.written.filter((entry) => entry.y === 90).map((entry) => [entry.text, entry.x, entry.color]), [['as shipped: errors ignored', X_SHIPPED, RED], ['read as', X_READ, DIM], ['by the rule: strictly', X_RULED, GREEN]]);
  const some = still(beatOf('shipped').start + 0.4 + 1.17);
  assert.deepEqual([columnOf(some, X_SHIPPED).map(([index]) => index), some.written.filter((entry) => entry.x === X_SHIPPED && indexAt(entry.y) !== null).map((entry) => entry.alpha < 1)], [[0, 1, 2], [false, false, true]], 'the records come in from the top, one after another');
  const longest = Math.max(...SHIPPED.map((text) => [...text].length), ...MEANT.map((text) => [...(text ?? 'set aside, with its 15 bytes')].length));
  assert.ok(X_SHIPPED + longest * CHAR * 1.1 + 8 < X_READ && X_READ + 'not utf-8'.length * CHAR * 1.1 + 8 < X_RULED && X_RULED + longest * CHAR * 1.1 + 8 < X_TALLY && X_TALLY + 'bytes dropped as shipped: 3'.length * CHAR * 1.1 + 8 < W
    && X_NUMBER + CHAR * 1.1 + 8 < X_SHIPPED && rowY(6) + 13 + 4 < 386 - 14 && rowY(1) - rowY(0) === ROW && ROW >= 13 + 4 + 11, 'the columns do not run into each other, and the byte under a mark stands clear of the row beneath');
  assert.deepEqual([widthOf({ measureText: (text) => ({ width: text.length * 7 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc'), widthOf({ measureText: () => undefined }, `${EURO}\u00e9`)], [21, 3 * CHAR, 2 * CHAR], 'a text is measured by the canvas where it can measure, and counted in signs where it cannot');
});

test('a red mark stands at the place of each dropped byte, with the byte under it', () => {
  const before = drawn(beatOf('dropped').start + 0.3);
  assert.equal(RECORDS.flatMap((bytes, index) => marksOf(before, index)).length, 0, 'no mark before its moment');
  const end = drawn(endOf('dropped'));
  RECORDS.forEach((bytes, index) => {
    if (trace.rows[index].dropped === 0) { assert.deepEqual(marksOf(end, index), [], `record ${index + 1} lost nothing, and has no mark`); return; }
    const [place, byte] = oddByte(bytes);
    assert.deepEqual(marksOf(end, index), [[fine(X_SHIPPED + place * CHAR), byte.toString(16), RED, [RED, 'center', true].join(','), 1]], `record ${index + 1}: one mark, after ${place} signs, with the byte ${byte.toString(16)} under it`);
    assert.equal([...SHIPPED[index]].slice(0, place).join('') + [...SHIPPED[index]].slice(place).join(''), SHIPPED[index]);
  });
  assert.deepEqual([4, 5, 6].map((index) => [[...SHIPPED[index]].slice(0, oddByte(RECORDS[index])[0]).join(''), marksOf(end, index)[0][1]]), [['caf', 'e9'], ['price is 20 ', '80'], ['broken ', '81']], 'the marks stand after caf, after the price, and after the word broken');
  assert.deepEqual(columnOf(end, X_SHIPPED), SHIPPED.map((text, index) => [index, text, INK]), 'the texts as shipped stay as they are');
  const fading = still(beatOf('dropped').start + 0.5 + 0.3);
  assert.deepEqual([4, 5, 6].map((index) => fine(marksOf(fading, index)[0][4])), [0.5, 0.5, 0.5], 'the marks come in together');
  const measured = drawn(endOf('dropped'), 7);
  assert.deepEqual([4, 5, 6].map((index) => marksOf(measured, index)[0][0]), [4, 5, 6].map((index) => fine(X_SHIPPED + oddByte(RECORDS[index])[0] * 7)), 'where the canvas measures a text, a mark stands at the measured place');
});

test('by the rule four records are read as utf-8, two get their signs back from the second encoding, and one is set aside', () => {
  const first = drawn(endOf('first'));
  assert.deepEqual(columnOf(first, X_READ), [[0, 'utf-8', GREEN], [1, 'utf-8', GREEN], [2, 'utf-8', GREEN], [3, 'utf-8', GREEN], [4, 'not utf-8', INK], [5, 'not utf-8', INK], [6, 'not utf-8', INK]], 'the strict read: four records fit, and three raise an error');
  RECORDS.forEach((bytes, index) => assert.deepEqual(ruledOf(first, index), index < 4 ? [[MEANT[index], INK, X_RULED]] : [], `record ${index + 1}: a text by the rule only where the strict read fits`));
  const some = still(beatOf('first').start + 0.4 + 1.17);
  assert.deepEqual(columnOf(some, X_READ).map(([index]) => index), [0, 1], 'the records are read one after another from the top');
  const end = drawn(endOf('second'));
  assert.deepEqual(columnOf(end, X_READ), [[0, 'utf-8', GREEN], [1, 'utf-8', GREEN], [2, 'utf-8', GREEN], [3, 'utf-8', GREEN], [4, 'cp1252', GREEN], [5, 'cp1252', GREEN], [6, 'neither', GREEN]]);
  assert.deepEqual([ruledOf(end, 4), ruledOf(end, 5), ruledOf(end, 6)], [[['caf', INK, X_RULED], ['\u00e9', GREEN, fine(X_RULED + 3 * CHAR)], [' order not delivered', INK, fine(X_RULED + 4 * CHAR)]],
    [['price is 20 ', INK, X_RULED], [EURO, GREEN, fine(X_RULED + 12 * CHAR)], [' too high', INK, fine(X_RULED + 13 * CHAR)]], [['set aside, with its 15 bytes', GREEN, X_RULED]]], 'the sign that was lost is green, in its place in the text');
  RECORDS.forEach((bytes, index) => {
    if (MEANT[index] === null) return;
    const parts = ruledOf(end, index);
    assert.equal(parts.map(([text]) => text).join(''), MEANT[index], `record ${index + 1}: the pieces make the text that was meant`);
    let signs = 0;
    for (const [text, color, x] of parts) {
      assert.equal(x, fine(X_RULED + signs * CHAR), 'each piece begins where the piece before it ends');
      if (trace.rows[index].encoding === 'cp1252') assert.equal(color, [...text].every((sign) => sign.codePointAt(0) >= 0x80) ? GREEN : INK);
      signs += [...text].length;
    }
  });
  for (const index of [4, 5]) {
    const green = ruledOf(end, index).find(([, color]) => color === GREEN);
    assert.equal(fine(green[2] - X_RULED), fine(marksOf(end, index)[0][0] - X_SHIPPED), `record ${index + 1}: the sign is back at the very place where the byte was dropped`);
    assert.deepEqual(cp1252([oddByte(RECORDS[index])[1]]), green[0], 'and it is the dropped byte, read as Windows-1252');
  }
  const turn = still(beatOf('second').start + 0.4 + 1.17);
  assert.deepEqual(columnOf(turn, X_READ).slice(4), [[4, 'cp1252', GREEN], [5, 'not utf-8', INK], [6, 'not utf-8', INK]], 'the three records that failed are read with the second encoding one after another');
  const measured = drawn(endOf('second'), 7);
  assert.deepEqual([ruledOf(measured, 4).map(([, , x]) => x), ruledOf(measured, 5).map(([, , x]) => x)], [[X_RULED, X_RULED + 21, X_RULED + 28], [X_RULED, X_RULED + 84, X_RULED + 91]], 'where the canvas measures a text, the pieces follow the measured widths');
});

test('the steps come in order: the records as shipped, the marks, the strict read, the second encoding, the counts, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.rows >= 0 && now.rows <= 7 + 1e-9 && now.first <= 7 + 1e-9 && now.second <= 3 + 1e-9, where);
    if (now.drops > 0) assert.ok(near(now.rows, 7), where);
    if (now.first > 0) assert.equal(now.drops, 1, where);
    if (now.second > 0) assert.ok(near(now.first, 7), where);
    if (now.tally > 0) assert.ok(near(now.second, 3), where);
    if (now.shippedLine > 0) assert.equal(now.tally, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // No record is read by the rule before it stands there as shipped, no sign is green before its record is read with
  // the second encoding, and a record that raised an error has no text by the rule.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const shown = picture.written.filter((entry) => entry.x === X_SHIPPED && indexAt(entry.y) !== null && entry.alpha === 1).map((entry) => indexAt(entry.y));
    for (const [index, text] of columnOf(picture, X_READ)) {
      assert.ok(shown.includes(index), `at ${t.toFixed(1)}`);
      const parts = ruledOf(picture, index);
      assert.equal(parts.length > 0, text !== 'not utf-8', `at ${t.toFixed(1)}: record ${index + 1} is ${text}`);
      assert.equal(parts.some(([, color]) => color === GREEN), text === 'cp1252' || text === 'neither', `at ${t.toFixed(1)}`);
    }
    RECORDS.forEach((bytes, index) => { if (ruledOf(picture, index).length > 0) assert.ok(columnOf(picture, X_READ).some(([row]) => row === index), `at ${t.toFixed(1)}`); });
  }
  const counts = drawn(beatOf('counts').start + 0.3);
  assert.equal(counts.written.filter((entry) => entry.x === X_TALLY).length, 0, 'the counts come after the last record is read');
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([drawn(endOf('counts')).written.filter((entry) => entry.y > 376 && entry.y < 430).length, drawn(endOf('totals')).written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color)], [0, [RED, GREEN]],
    'no result stands there before the counts are done, and the practice variation waits for its own step');
});

test('the final scene holds every row both ways, the counts, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.drops, end.first, end.second, end.tally, end.shippedLine, end.ruleLine, end.practiceLine], [7, 1, 7, 3, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.drops, now.first, now.second, now.tally, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['bytes that are not UTF-8: dropped without a word, or read strictly and counted?', 'a red mark is the place of a byte that the loader dropped; a green sign is one that the rule reads back',
    'as shipped: errors ignored', 'read as', 'by the rule: strictly', 'counted', 'as shipped: 3 bytes dropped without a word, in 3 of 7 records', 'by the rule: 4 records read as utf-8, 2 as cp1252, and 1 set aside; no byte is dropped',
    'practice: a byte order mark at the start of a file is skipped; ids known: 3 of 4, and not 2', 'a byte was dropped here', 'a sign that the second encoding reads back']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NUMBER, 386], [GREEN, X_NUMBER, 404], [AMBER, X_NUMBER, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual(key.written.filter((entry) => entry.x === X_TALLY).map((entry) => [entry.text, entry.y, entry.color]), [['counted', 90, DIM], ['read as utf-8: 4', rowY(0), GREEN], ['read as cp1252: 2', rowY(1), GREEN], ['set aside: 1', rowY(2), GREEN], ['bytes dropped as shipped: 3', rowY(3), RED]],
    'the counts are those of the Python output');
  assert.deepEqual([key.rects.filter((rect) => rect.y === 440).map((rect) => [rect.color, rect.w, rect.h]), key.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[RED, 2, 15]], [['a byte was dropped here', DIM], ['\u00e9', GREEN], ['a sign that the second encoding reads back', DIM]]], 'the key has a mark of a dropped byte and a sign that is read back');
  assert.deepEqual([columnOf(key, X_SHIPPED).map(([, text]) => text), columnOf(key, X_READ).map(([, text]) => text), RECORDS.map((bytes, index) => ruledOf(key, index).map(([text]) => text).join('')), RECORDS.map((bytes, index) => marksOf(key, index).length)],
    [SHIPPED, ['utf-8', 'utf-8', 'utf-8', 'utf-8', 'cp1252', 'cp1252', 'neither'], [...MEANT.slice(0, 6), 'set aside, with its 15 bytes'], [0, 0, 0, 0, 1, 1, 1]]);
  assert.equal(key.written.filter((entry) => entry.color === AMBER).length, 1, 'amber is the practice variation alone');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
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
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A bar that grows: its length in each frame where it is drawn, from under a third of its full length to all of it,
// smoothly. Gives when it was first drawn and when it was whole.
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
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const found = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!found.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) found.push({ color: item.color, x, y });
    }
  }
  return found;
};
// Worked out here, where the canvas cannot measure and a sign is CHAR wide: the box of a run of rows in the column of
// the encodings, 4 px out; of the byte under the mark of a dropped byte; and of a part of a line, `pad` px out.
const runBox = (from, to, text) => [X_READ - 4, rowY(from) - 11, text.length * CHAR + 8, rowY(to) - rowY(from) + 15];
const byteBox = (index) => [X_SHIPPED + oddByte(RECORDS[index])[0] * CHAR - 9, rowY(index) + 5, 18, 12];
const partBox = (x, y, before, text, pad) => [x + [...before].length * CHAR - pad, y - 11, [...text].length * CHAR + 2 * pad, 15];
const RESULTS = ['as shipped: 3 bytes dropped without a word, in 3 of 7 records', 'by the rule: 4 records read as utf-8, 2 as cp1252, and 1 set aside; no byte is dropped',
  'practice: a byte order mark at the start of a file is skipped; ids known: 3 of 4, and not 2'];

test('in motion each record drops into its row as it fades in, one after another from the top, its number with it, and nothing is ringed yet', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = SHIPPED.map((text, index) => {
    const y = rowY(index);
    const own = settles(frames, (item) => item.text === text && item.x === X_SHIPPED && item.y <= y && item.y >= y - DROP, y, `record ${index + 1}`);
    assert.ok(within(settles(frames, (item) => item.text === String(index + 1) && item.x === X_NUMBER && item.y <= y && item.y >= y - DROP, y, `the number ${index + 1}`), own), `the number of record ${index + 1} drops with it`);
    return own;
  });
  oneWay(came, 'the records, from the top');
  assert.ok(howMany(came) === 7 && within(came[0], when('shipped', 0.4), 0.03), 'the records come one after another, the first as the step begins to fill');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion the mark of each dropped byte grows down from its top as the byte drops in under it, all three together, and then a red ring closes on each byte in turn', () => {
  const frames = framesOf(beatOf('dropped'));
  const marks = [4, 5, 6].map((index) => {
    const [place, byte] = oddByte(RECORDS[index]);
    const x = X_SHIPPED + place * CHAR, y = rowY(index);
    const [first, whole] = growing(frames, (rect) => rect.color === RED && rect.w === 2 && within(rect.x, x - 1, 1e-6) && within(rect.y, y - 11, 1e-6), (rect) => rect.h, 15, `the mark in record ${index + 1}`);
    const under = settles(frames, (item) => item.text === byte.toString(16) && within(item.x, x) && item.y <= y + 13 && item.y >= y + 13 - DROP, y + 13, `the byte ${byte.toString(16)} under its mark`, false, 0.7);
    assert.ok(within(under, first), `the byte ${byte.toString(16)} drops in as its mark grows`);
    return [first, whole];
  });
  assert.ok(marks.every(([first]) => within(first, marks[0][0])) && within(marks[0][0], when('dropped', 0.5), 0.03), 'the three marks come together');
  const rings = [4, 5, 6].map((index) => closesOn(frames, RED, byteBox(index), `the byte dropped from record ${index + 1}`));
  oneWay(rings, 'the rings, from the top');
  assert.ok(howMany(rings) === 3 && rings[0] > marks[0][1], 'the rings come one after another, once the marks are whole');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('in motion the strict read of each record drops into its row as it comes, one after another, its text by the rule with it, and an ink ring closes on the three records that raise an error once the last of them is read', () => {
  const frames = framesOf(beatOf('first'));
  const came = RECORDS.map((bytes, index) => {
    const y = rowY(index), label = index < 4 ? 'utf-8' : 'not utf-8';
    const own = settles(frames, (item) => item.text === label && item.x === X_READ && item.y <= y && item.y >= y - DROP, y, `the read of record ${index + 1}`);
    if (index < 4) assert.ok(within(settles(frames, (item) => item.text === MEANT[index] && item.x === X_RULED && item.y <= y && item.y >= y - DROP, y, `the text of record ${index + 1} by the rule`), own), `the text of record ${index + 1} drops with its read`);
    return own;
  });
  oneWay(came, 'the reads, from the top');
  assert.ok(howMany(came) === 7 && within(came[0], when('first', 0.8), 0.03), 'the records are read one after another');
  const ring = closesOn(frames, INK, runBox(4, 6, 'not utf-8'), 'the three records that raise an error');
  assert.ok(within(ring, came[6], 0.03), 'the ring comes with the read of the last of them');
  assert.equal(ringsOf(frames).length, 1, 'one ring in this step');
});

test('in motion each of the three records that failed is read again with the second encoding, one after another: its encoding and its text drop in, and a green ring closes on each sign that comes back and on the record that is set aside', () => {
  const frames = framesOf(beatOf('second'));
  const came = [[4, 'cp1252', [['caf', 0], ['\u00e9', 3], [' order not delivered', 4]]], [5, 'cp1252', [['price is 20 ', 0], [EURO, 12], [' too high', 13]]], [6, 'neither', [['set aside, with its 15 bytes', 0]]]].map(([index, label, parts]) => {
    const y = rowY(index);
    const own = settles(frames, (item) => item.text === label && item.x === X_READ && item.y <= y && item.y >= y - DROP, y, `the second read of record ${index + 1}`);
    for (const [text, signs] of parts) assert.ok(within(settles(frames, (item) => item.text === text && within(item.x, X_RULED + signs * CHAR) && item.y <= y && item.y >= y - DROP, y, `${text} in record ${index + 1}`), own), `${text} drops with the second read of record ${index + 1}`);
    return own;
  });
  oneWay(came, 'the second reads, from the top');
  assert.equal(howMany(came), 3);
  const rings = [[GREEN, partBox(X_RULED, rowY(4), 'caf', '\u00e9', 2), 'the e with an accent, back'], [GREEN, partBox(X_RULED, rowY(5), 'price is 20 ', EURO, 2), 'the euro sign, back'], [GREEN, partBox(X_RULED, rowY(6), '', 'set aside, with its 15 bytes', 4), 'the record set aside']]
    .map(([color, box, what]) => closesOn(frames, color, box, what));
  rings.forEach((ring, k) => assert.ok(within(ring, came[k], 0.03), 'each ring comes with its second read'));
  assert.equal(ringsOf(frames).length, 3, 'no ring on a plain sign');
});

test('in motion the counts drop in as they fade in, and then each count is ringed with what it counts, one after another: the four records read as utf-8, the two read as cp1252, the one set aside, and the three bytes dropped as shipped', () => {
  const frames = framesOf(beatOf('counts'));
  const lines = [['counted', 90], ['read as utf-8: 4', rowY(0)], ['read as cp1252: 2', rowY(1)], ['set aside: 1', rowY(2)], ['bytes dropped as shipped: 3', rowY(3)]]
    .map(([text, y]) => settles(frames, (item) => item.text === text && item.x === X_TALLY && item.y <= y && item.y >= y - DROP, y, text, false, 0.7));
  assert.ok(lines.every((line) => within(line, lines[0])) && within(lines[0], when('counts', 0.5), 0.03), 'the counts come together');
  const groups = [[GREEN, 'read as utf-8: 4', [runBox(0, 3, 'utf-8')]], [GREEN, 'read as cp1252: 2', [runBox(4, 5, 'cp1252')]], [GREEN, 'set aside: 1', [runBox(6, 6, 'neither')]], [RED, 'bytes dropped as shipped: 3', [4, 5, 6].map(byteBox)]]
    .map(([color, text, boxes_], k) => {
      const count = closesOn(frames, color, partBox(X_TALLY, rowY(k), '', text, 4), text);
      boxes_.forEach((box, place) => assert.ok(within(closesOn(frames, color, box, `what ${text} counts, ${place + 1}`), count), `what ${text} counts is ringed with it`));
      return count;
    });
  oneWay(groups, 'the counts, from the top');
  assert.ok(howMany(groups) === 4 && groups[0] > lines[0] + 0.6, 'one count after another, once the counts are in');
  assert.equal(ringsOf(frames).length, 2 + 2 + 2 + 4, 'ten rings in this step');
});

test('in motion the result as shipped rises in and a red ring closes on the bytes it says are gone; then the result of the rule rises in and a green ring closes on no byte is dropped', () => {
  const frames = framesOf(beatOf('totals'));
  assert.deepEqual(resultsOf(trace), RESULTS);
  const shipped = settles(frames, (item) => item.text === RESULTS[0], 386, 'the result as shipped', true, 0.6);
  const red = closesOn(frames, RED, partBox(X_NUMBER, 386, 'as shipped: ', '3 bytes dropped without a word', 2), 'the bytes that are gone as shipped');
  const rule = settles(frames, (item) => item.text === RESULTS[1], 404, 'the result of the rule', true, 0.6);
  const green = closesOn(frames, GREEN, partBox(X_NUMBER, 404, 'by the rule: 4 records read as utf-8, 2 as cp1252, and 1 set aside; ', 'no byte is dropped', 2), 'no byte is dropped');
  assert.ok(shipped + 0.5 < red && red < rule && rule + 0.5 < green, 'each result, then its ring, once it is in place');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the practice result rises in, and an amber ring closes on the ids it knows with the mark skipped', () => {
  const frames = framesOf(beatOf('practice'));
  const told_ = settles(frames, (item) => item.text === RESULTS[2], 422, 'the result of the practice', true, 0.6);
  const ring = closesOn(frames, AMBER, partBox(X_NUMBER, 422, 'practice: a byte order mark at the start of a file is skipped; ', 'ids known: 3 of 4', 2), 'the ids known with the mark skipped');
  assert.ok(told_ + 0.5 < ring, 'the result, then its ring');
  assert.equal(ringsOf(frames).length, 1, 'one ring in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, motion.drops, ...motion.first, ...motion.second, motion.tally, ...Object.values(motion.texts)];
    assert.ok(values.length === 7 + 1 + 7 + 7 + 1 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other records too every step ends on the picture at rest, and a count rings each run of the rows it counts apart', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const records of [['6869', 'e9e9e9e9e9e9e9e9', '81', '6869e9'], ['6869', '81', '6869']]) {
    const given = { ...data, records }, traced = buildTrace(given), line = buildTimeline(traced);
    const of = (seconds) => sceneAt(line, traced, given, seconds);
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(of(end).motion.rings, [], `${records}, ${beat.kind}: no ring`);
      assert.equal(picture(frame(W, H, of, drawScene, end)), picture(frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, end)), `${records}, ${beat.kind}: the picture at rest`);
    }
  }
  // Read as cp1252: the second record and the fourth, which are not next to one another: a ring on each.
  const given = { ...data, records: ['6869', 'e9e9e9e9e9e9e9e9', '81', '6869e9'] }, traced = buildTrace(given), line = buildTimeline(traced);
  assert.deepEqual(traced.rows.map((row) => row.encoding), ['utf-8', 'cp1252', null, 'cp1252']);
  const counts = line.beats.find((beat) => beat.kind === 'counts');
  const rung = frame(W, H, (seconds) => sceneAt(line, traced, given, seconds), drawScene, counts.start + 1.8 + 0.35).paths.filter((item) => item.color === GREEN && item.alpha === 1 && within(item.box[0], X_READ - 4, 1e-6));
  assert.deepEqual(rung.map((item) => [(item.box[1] + item.box[3]) / 2, item.box[3] - item.box[1]]), [[rowY(1) - 3.5, 15], [rowY(3) - 3.5, 15]], 'two runs of one row each');
});
