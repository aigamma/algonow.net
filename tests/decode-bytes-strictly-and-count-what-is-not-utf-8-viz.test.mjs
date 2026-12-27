// The lesson animation must replay the real reads: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, bytesOf, utf8, cp1252, ignoring, decode, textOf, pieces, rowY, widthOf,
  X_NUMBER, X_SHIPPED, X_READ, X_RULED, X_TALLY, ROW_TOP, ROW, CHAR, W, H } from '../scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/visuals/strictDecodeModel.js';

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
  const some = drawn(beatOf('shipped').start + 0.4 + 1.17);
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
  const fading = drawn(beatOf('dropped').start + 0.5 + 0.3);
  assert.deepEqual([4, 5, 6].map((index) => fine(marksOf(fading, index)[0][4])), [0.5, 0.5, 0.5], 'the marks come in together');
  const measured = drawn(endOf('dropped'), 7);
  assert.deepEqual([4, 5, 6].map((index) => marksOf(measured, index)[0][0]), [4, 5, 6].map((index) => fine(X_SHIPPED + oddByte(RECORDS[index])[0] * 7)), 'where the canvas measures a text, a mark stands at the measured place');
});

test('by the rule four records are read as utf-8, two get their signs back from the second encoding, and one is set aside', () => {
  const first = drawn(endOf('first'));
  assert.deepEqual(columnOf(first, X_READ), [[0, 'utf-8', GREEN], [1, 'utf-8', GREEN], [2, 'utf-8', GREEN], [3, 'utf-8', GREEN], [4, 'not utf-8', INK], [5, 'not utf-8', INK], [6, 'not utf-8', INK]], 'the strict read: four records fit, and three raise an error');
  RECORDS.forEach((bytes, index) => assert.deepEqual(ruledOf(first, index), index < 4 ? [[MEANT[index], INK, X_RULED]] : [], `record ${index + 1}: a text by the rule only where the strict read fits`));
  const some = drawn(beatOf('first').start + 0.4 + 1.17);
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
  const turn = drawn(beatOf('second').start + 0.4 + 1.17);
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
