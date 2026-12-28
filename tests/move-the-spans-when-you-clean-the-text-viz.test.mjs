// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other texts, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, lettersOf, isBlank, tidy, cleaned, bisectLeft, moved, marked, unseen, runsOf, several, joined, quoted, places, takenOut, still, off, fine, lengthOfAll, cameWith, areKept, stillSaid, runsSaid, xOf, fits,
  X_NOTE, ROWS, W, H, STEP_MS } from '../scenarios/move-the-spans-when-you-clean-the-text/visuals/movedSpansModel.js';

const from = (relative) => new URL(`../scenarios/move-the-spans-when-you-clean-the-text/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('ticket.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('cleaning.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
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
// The lesson, written out here: the ticket as it came, the cleaned text, the three spans, where they move, and the six places that cleaning takes out.
const TEXT = 'Order A-5512 is late.  Send it to Ana Ruiz,\n    12 Mill Lane.\n\nThank you';
const CLEAN = 'Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane. Thank you';
const SPANS = [[6, 12, 'order'], [34, 42, 'name'], [48, 60, 'address']];
const MOVED = [[6, 12, 'order'], [33, 41, 'name'], [43, 55, 'address']];
const OUT = [22, 44, 45, 46, 47, 62];
const BLANKS = ' \t\n';
// Places in the picture, worked out here. A cell is 11 wide and the first begins at 28. The three rows of characters stand at 96, 164 and 232, each with a line of words 20 above it. A blank is a dot of 2 by 2, 2 right of where its cell begins and 4 above the row. A
// blank that is taken out stands on a box of 10 by 13 that begins 2 left of its cell and 10 above the row. A span is a line 3 high and 5 under the row, from 1 left of its first cell to 4 short of the cell after its last, and its name stands in the middle of the
// line, 20 under the row.
const X = (place) => 28 + 11 * place;
const HEADS = ['the ticket as it came: 72 characters, with 3 spans at 6:12, 34:42 and 48:60', 'as shipped: the cleaned text, 66 characters, and the spans where they were', 'the rule: the cleaned text, and the spans at 6:12, 33:41 and 43:55'];
const TITLE = 'after cleaning, 1 of 3 spans still marks its text as shipped, and 3 of 3 with the rule';
const SECOND = 'a span is where a marked piece of the text starts and where it ends; cleaning takes blanks out, so these places move';
const RUNS = 'the places of the characters that are kept: 0 to 21, 23 to 43, 48 to 61 and 63 to 71';
const COUNTS = 'kept characters before the start of a span: 6 before place 6, 33 before place 34 and 43 before place 48';
const PRACTICE = 'practice: this ticket came with 4 characters that cannot be seen; as shipped they are kept, and the spans mark 28 characters';
const PRACTICE_OUT = 'practice: left out, with every place still that of the ticket as it came, they mark 26: A-5512, Ana Ruiz and 12 Mill Lane';
const SHIPPED_LINE = "as shipped: 1 of 3 spans still marks its text; the old places mark 'na Ruiz,' and 'll Lane. Tha', and no line failed";
const RULE_LINE = 'with the rule: 3 of 3 spans mark their text; each moved as many places to the left as characters were taken out before it';
const PRACTICE_LINE = 'practice: the list of places works for anything that is taken out, as long as each kept character has its own place';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts and the boxes of the three rows: the lines of words, the characters, the boxes, the lines of the spans and their names.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 270).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the rows must hold for a state of the scene, in the order in which it is drawn.
const lettersOf_ = (text, shown, y) => [...text].slice(0, shown).flatMap((letter, place) => (BLANKS.includes(letter) ? [] : [[letter, X(place), y, INK, 'left']]));
const dotsOf = (text, shown, y) => [...text].slice(0, shown).flatMap((letter, place) => (BLANKS.includes(letter) ? [[X(place) + 2, y - 4, 2, 2, DIM]] : []));
const namesOf = (spans, shown, y, color) => spans.slice(0, shown).map(([start, end, label]) => [label, X(start) + ((end - start) * 11 - 5) / 2, y + 20, color, 'center']);
const linesOf = (spans, shown, y, color) => spans.slice(0, shown).map(([start, end]) => [X(start) - 1, y + 5, (end - start) * 11 - 3, 3, color]);
const wantedTable = (now) => [[HEADS[0], 28, 76, DIM, 'left'], ...lettersOf_(TEXT, now.letters ?? 0, 96), ...namesOf(SPANS, now.spans ?? 0, 96, INK), ...(now.shippedHead ? [[HEADS[1], 28, 144, RED, 'left']] : []),
  ...lettersOf_(CLEAN, now.shippedLetters ?? 0, 164), ...namesOf(SPANS, now.shippedSpans ?? 0, 164, RED), ...(now.keptHead ? [[HEADS[2], 28, 212, GREEN, 'left']] : []), ...lettersOf_(CLEAN, now.keptLetters ?? 0, 232), ...namesOf(MOVED, now.movedSpans ?? 0, 232, GREEN)];
const wantedBoxes = (now) => [...OUT.slice(0, now.out ?? 0).map((place) => [X(place) - 2, 86, 10, 13, TRACK]), ...dotsOf(TEXT, now.letters ?? 0, 96), ...linesOf(SPANS, now.spans ?? 0, 96, INK), ...dotsOf(CLEAN, now.shippedLetters ?? 0, 164),
  ...linesOf(SPANS, now.shippedSpans ?? 0, 164, RED), ...dotsOf(CLEAN, now.keptLetters ?? 0, 232), ...linesOf(MOVED, now.movedSpans ?? 0, 232, GREEN)];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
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

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.text, trace.clean, trace.shipped, trace.kept.length, trace.kept.filter((place, index) => place !== index).length, trace.spans.map((span) => [span.start, span.end, span.label]), trace.spans.map((span) => [...span.moved, span.label]),
    trace.spans.map((span) => span.marked), trace.spans.map((span) => span.shipped), trace.spans.map((span) => span.now), takenOut(trace), trace.practice.unseen, trace.practice.shipped.marked.map((piece) => [...piece].length), trace.practice.answer.marked,
    trace.practice.shipped.kept.length, trace.practice.answer.kept.length, trace.practice.answer.clean, [...trace.practice.text].length],
    [TEXT, CLEAN, CLEAN, 66, 44, SPANS, MOVED, ['A-5512', 'Ana Ruiz', '12 Mill Lane'], ['A-5512', 'na Ruiz,', 'll Lane. Tha'], ['A-5512', 'Ana Ruiz', '12 Mill Lane'], OUT, 4, [7, 8, 13], ['A-5512', 'Ana Ruiz', '12 Mill Lane'], 71, 66, CLEAN, 77]);
  assert.deepEqual([[...TEXT].length, [...CLEAN].length, [...TEXT].filter((letter, place) => !OUT.includes(place)).map((letter) => (BLANKS.includes(letter) ? ' ' : letter)).join('') === CLEAN, SPANS.map(([start, end]) => TEXT.slice(start, end)),
    MOVED.map(([start, end]) => CLEAN.slice(start, end)), SPANS.map(([start]) => OUT.filter((place) => place < start).length), SPANS.map(([start], index) => start - MOVED[index][0])],
    [72, 66, true, ['A-5512', 'Ana Ruiz', '12 Mill Lane'], ['A-5512', 'Ana Ruiz', '12 Mill Lane'], [0, 1, 5], [0, 1, 5]], 'the ticket without its six places is the cleaned text, and each span moves by the places that were taken out before it');

  // The port of the functions, against what Python gives: for every character whether it is a blank, and for 26 texts made by hand and 120 seeded tickets the cleaned text, the places, the spans moved, and what they mark.
  const blanks = new Set(python.blanks);
  let differing = 0;
  for (let number = 0; number <= 0x10ffff; number += 1) if (isBlank(String.fromCodePoint(number)) !== blanks.has(number)) differing += 1;
  assert.deepEqual([differing, python.blanks.length, python.texts.length, isBlank(''), isBlank('  '), isBlank('a '), isBlank(' a')], [0, 29, 146, false, false, false, false], 'a character is a blank for the port where it is one for Python, and nowhere else');
  for (const record of python.texts) {
    const [clean, kept] = cleaned(record.text);
    const [neat, others] = cleaned(record.text, python.drop);
    assert.deepEqual([clean, kept, tidy(record.text), record.spans.map((span) => moved(span, kept)), record.spans.map((span) => marked(clean, moved(span, kept))), record.spans.map((span) => marked(clean, span)), neat, others,
      record.spans.map((span) => marked(neat, moved(span, others))), unseen(record.text, python.drop)],
      [record.clean, record.kept, record.shipped, record.moved, record.marked, record.old, record.answer.clean, record.answer.kept, record.answer.marked, record.unseen], JSON.stringify(record.text));
  }
  // The same functions, against what they must give, worked out by hand.
  assert.deepEqual([cleaned(''), cleaned('   '), cleaned('a'), cleaned(' a'), cleaned('a '), cleaned('a  b'), cleaned('a\n\tb'), cleaned('  a \t b\n'), cleaned('a\u200bb'), cleaned(' a  b  c '), cleaned('a \u200b b', '\u200b'), cleaned('\ufeffa', '\u200b\ufeff'),
    cleaned('a\u{1f600}  b'), cleaned('a\u{1f600}  b', '\u{1f600}'), cleaned('a-b', '-'), cleaned('a b', ' '), cleaned('a\u200b', '\u200b'), cleaned('ab', 'ab')],
    [['', []], ['', []], ['a', [0]], ['a', [1]], ['a', [0]], ['a b', [0, 1, 3]], ['a b', [0, 1, 3]], ['a b', [2, 3, 6]], ['a\u200bb', [0, 1, 2]], ['a b c', [1, 2, 4, 5, 7]], ['a b', [0, 1, 4]], ['a', [1]], ['a\u{1f600} b', [0, 1, 2, 4]], ['a b', [0, 2, 4]],
      ['ab', [0, 2]], ['ab', [0, 2]], ['a', [0]], ['', []]],
    'the space that is kept of a run has the place of its first blank; a character that JavaScript counts as two is one character with one place; and what is to be left out is left out before it is asked whether it is a blank');
  const sorted = [0, 1, 3, 4, 7];
  assert.deepEqual([[3, 2, 8, 0, -1, 7, 7.5, 4].map((value) => bisectLeft(sorted, value)), bisectLeft([], 3), bisectLeft([5], 5), bisectLeft([5], 6), bisectLeft([1, 1, 1], 1), bisectLeft([1, 1, 1], 2), bisectLeft([1, 2, 2, 2, 3], 2),
    Array.from({ length: 40 }, (unused, value) => bisectLeft([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31], value)).join(' ')],
    [[2, 2, 5, 0, 0, 4, 5, 3], 0, 0, 1, 0, 3, 1, Array.from({ length: 40 }, (unused, value) => [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31].filter((item) => item < value).length).join(' ')],
    'bisectLeft is the number of items under a value, also where an item stands several times, as a count one by one gives it');
  assert.deepEqual([moved([3, 4, 'x'], sorted), moved([0, 8, 'all'], sorted), moved([2, 4, 'x'], sorted), moved([5, 7, 'gap'], sorted), moved([3, 7, 'x'], sorted), moved([0, 4, 'x'], sorted), moved([7, 99, 'x'], sorted), moved([99, 120, 'x'], sorted), moved([3, 4, 'x'], []),
    marked('abc', [1, 2]), marked('abc', [2, 9]), marked('abc', [5, 9]), marked('abc', [2, 1]), marked('', [0, 3]), marked('a\u{1f600}b', [1, 2]), marked('a\u{1f600}b', [2, 3]), marked('abcdef', [-3, 5]), marked('abc', [0, -1]),
    unseen('a\u200bb\u00ad\ufeff', '\u200b\u00ad\ufeff'), unseen('abc', ''), unseen('a\u{1f600}\u{1f600}', '\u{1f600}'), unseen('', 'a'), lettersOf('a\u{1f600}b'), lettersOf(''), tidy('  a \t b\n'), tidy(''), tidy('a\u200bb\u00a0c'), tidy('a\x1fb\x85c\ufeffd')],
    [[2, 3, 'x'], [0, 5, 'all'], [2, 3, 'x'], [4, 4, 'gap'], [2, 4, 'x'], [0, 3, 'x'], [4, 5, 'x'], [5, 5, 'x'], [0, 0, 'x'], 'b', 'c', '', '', '', '\u{1f600}', 'b', 'de', 'ab', 3, 0, 2, 0, ['a', '\u{1f600}', 'b'], [], 'a b', '', 'a\u200bb c', 'a b c\ufeffd'],
    'a span that begins in a blank that was taken out begins at the next kept character; a slice never fails; and places count characters, also where JavaScript counts two for one');
  assert.deepEqual([runsOf([]), runsOf([4]), runsOf([0, 1, 3]), runsOf([0, 2, 4]), runsOf(trace.kept), runsSaid([]), runsSaid([4]), runsSaid([0, 1, 3]), runsSaid([0, 2, 4]), runsSaid(trace.kept), several(1, 'span', 'spans'), several(0, 'span', 'spans'), several(3, 'span', 'spans'),
    joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), quoted('a b'), quoted(''), places(6, 12), lengthOfAll([]), lengthOfAll(['ab', '', 'c\u{1f600}']), cameWith(1), cameWith(4), areKept(1), areKept(0), areKept(4), stillSaid(1, 3), stillSaid(0, 1),
    stillSaid(1, 1), stillSaid(2, 2), xOf(0), xOf(6), xOf(71), fits('order', 6), fits('address', 4), fits('address', 5), fits('ab', 1), fits('a', 1), fits('', 0), fits('a\u{1f600}', 1), fits('a', 0), fits('\u{1f600}', 1), X_NOTE, ROWS],
    [[], [[4, 4]], [[0, 1], [3, 3]], [[0, 0], [2, 2], [4, 4]], [[0, 21], [23, 43], [48, 61], [63, 71]], '', '4', '0 to 1 and 3', '0, 2 and 4', '0 to 21, 23 to 43, 48 to 61 and 63 to 71', '1 span', '0 spans', '3 spans', '', 'a', 'a and b', 'a, b and c', "'a b'", "''",
      '6:12', 0, 4, 'this ticket came with 1 character that cannot be seen', 'this ticket came with 4 characters that cannot be seen', 'it is kept', 'they are kept', 'they are kept', '1 of 3 spans still marks its text', '0 of 1 span still mark their text',
      '1 of 1 span still marks its text', '2 of 2 spans still mark their text', 28, 94, 809, true, false, true, false, true, true, false, false, true, 28,
      { room: 79, pitch: 11, wide: 6.3 * 1.1, head: [76, 144, 212], cells: [96, 164, 232], line: 5, name: 20, runs: 284, counts: 302 }],
    'kept places are said as runs, and a place that stands alone as itself; a name fits under a span when its characters, at 6.93 each, are no wider than the cells of the span, at 11 each');
  assert.deepEqual([takenOut(trace), still(trace).map((span) => span.label), off(trace).map((span) => span.label), fine(trace).map((span) => span.label), 7 * 6.3 * 1.1 <= 5 * 11, 7 * 6.3 * 1.1 <= 4 * 11, 28 + 11 * 78 + 6.3 * 1.1 <= W, 28 + 11 * 79 + 6.3 * 1.1 <= W],
    [OUT, ['order'], ['name', 'address'], ['order', 'name', 'address'], true, false, true, false], 'a ticket of 79 characters is the longest whose last character, at place 78, ends inside the picture');

  // Inputs that the picture refuses, each with the name of its error.
  const ROOM = 'a ticket of one to 79 characters', LIE = 'the spans lie in the ticket, one after another', WIDE = 'a span is wide enough for its name, also after cleaning';
  for (const [changed, name, message] of [[{ text: '' }, 'ValueError', ROOM], [{ text: 'x'.repeat(80), spans: [[0, 5, 'x']] }, 'ValueError', ROOM], [{ text: '\u{1f600}'.repeat(80), spans: [[0, 5, 'x']] }, 'ValueError', ROOM], [{ spans: [] }, 'ValueError', 'one to three spans'],
    [{ spans: [[0, 2, 'a'], [3, 5, 'b'], [6, 8, 'c'], [9, 11, 'd']] }, 'ValueError', 'one to three spans'], [{ spans: [[34, 42, 'name'], [6, 12, 'order']] }, 'ValueError', LIE], [{ spans: [[6, 12, 'order'], [11, 20, 'name']] }, 'ValueError', LIE],
    [{ spans: [[6, 6, 'order']] }, 'ValueError', LIE], [{ spans: [[12, 6, 'order']] }, 'ValueError', LIE], [{ spans: [[66, 73, 'order']] }, 'ValueError', LIE], [{ spans: [[-2, 6, 'order']] }, 'ValueError', LIE], [{ spans: [[6.5, 12, 'order']] }, 'ValueError', LIE],
    [{ spans: [[6, 11.5, 'order']] }, 'ValueError', LIE], [{ spans: [['6', '12', 'order']] }, 'ValueError', LIE], [{ spans: [[6, 10, 'address']] }, 'ValueError', WIDE], [{ text: 'a     b', spans: [[1, 6, 'gap']] }, 'ValueError', WIDE],
    [{ text: 'ab   cd', spans: [[1, 6, 'thing']] }, 'ValueError', WIDE]])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));
  assert.deepEqual([buildTrace({ ...data, text: 'x'.repeat(79), spans: [[0, 5, 'x']] }).kept.length, buildTrace({ ...data, text: '\u{1f600}'.repeat(79), spans: [[74, 79, 'x']] }).spans[0].moved, buildTrace({ ...data, spans: [[6, 12, 'order'], [12, 20, 'next'], [60, 72, 'last']] }).spans.length,
    buildTrace({ ...data, spans: [[6, 11, 'address']] }).spans[0].marked, buildTrace({ ...data, text: 'ab   cd', spans: [[1, 6, 'both']] }).spans[0].now, 4 * 6.3 * 1.1 <= 3 * 11, 5 * 6.3 * 1.1 <= 3 * 11],
    [79, [74, 79], 3, 'A-551', 'b c', true, false], 'what is at the edge of the room of the picture is drawn: 79 characters, three spans that touch, a span that ends with the ticket, and a name of four characters under a span that cleaning left three cells wide');

  // Other inputs, on which the words fall another way.
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  const none = other({ text: 'Order A-5512 for Ana Ruiz', spans: [[6, 12, 'order'], [17, 25, 'name']] }), single = other({ text: ' A-5512 ok', spans: [[1, 7, 'order']] }), inner = other({ text: 'to Ana  Ruiz now', spans: [[3, 12, 'name']] }),
    sloppy = other({ text: 'A-5512 is  late', spans: [[0, 7, 'order']] }), alone = other({ text: 'x  y', spans: [[0, 1, 'a'], [3, 4, 'b']] }), astral = other({ text: 'ok \u{1f600}  A-5512', spans: [[6, 12, 'order']] }),
    exotic = other({ text: 'a\u2003\u00a0A-5512\x1f\u200bz', spans: [[3, 9, 'order']] }), plain = other(practiced({ text: 'A-5512  for Ana', spans: [[0, 6, 'order'], [12, 15, 'name']], drop: '\u200b' })),
    lone = other(practiced({ text: 'A-5512 x\u2060y  z', spans: [[0, 6, 'order'], [7, 10, 'word']], drop: '\u2060\u{1f600}' })), loose = other({ text: 'Ana  Ruiz is', spans: [[0, 10, 'name']] }), tiny = other({ text: 'x', spans: [[0, 1, 'a']], ...practiced({ text: 'a  b', spans: [[0, 1, 'a']], drop: '\u200b' }) });
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const heads = (given_) => [76, 144, 212].map((y) => textsAt(end(given_), y)[0][0]);
  const lines = (given_) => boxes(end(given_)).filter((rect) => rect[3] === 3).map((rect) => [rect[0], rect[1], rect[2], rect[4]]);
  const names = (given_) => table(end(given_)).filter((entry) => entry[4] === 'center').map((entry) => [entry[0], entry[1], entry[2], entry[3]]);
  assert.deepEqual([none.traced.kept.length, takenOut(none.traced), none.words.includes('A ticket of 25 characters, as it came. People marked 2 pieces of it: the order and the name.'),
    none.words.includes('Here it takes out 0 characters: the text is 25 characters long afterwards'), none.words.includes('they point at the same places as before: 2 of 2 spans still mark their text.'),
    none.words.includes('Here every span still marks its text, since nothing was taken out before any of them. No line failed'), none.words.includes('that it keeps: 0 to 24. A span moves by counting: before place 17 stand 17 kept characters, and before place 25 stand 25.'),
    none.words.includes('So every span stays where it is. All 2 spans mark their text again.'), title(none), told(none).slice(0, 2), heads(none), boxes(end(none)).filter((rect) => rect[4] === TRACK).length, lines(none), names(none),
    [none.of(999).letters, none.of(999).spans, none.of(999).out, none.of(999).shippedLetters, none.of(999).shippedSpans, none.of(999).keptLetters, none.of(999).movedSpans], textsAt(end(none), 284)[0][0], textsAt(end(none), 302)[0][0]],
    [25, [], true, true, true, true, true, true, 'after cleaning, 2 of 2 spans still mark their text as shipped, and 2 of 2 with the rule',
      ['as shipped: 2 of 2 spans still mark their text, and no line failed', 'with the rule: 2 of 2 spans mark their text; each moved as many places to the left as characters were taken out before it'],
      ['the ticket as it came: 25 characters, with 2 spans at 6:12 and 17:25', 'as shipped: the cleaned text, 25 characters, and the spans where they were', 'the rule: the cleaned text, and the spans at 6:12 and 17:25'], 0,
      [[93, 101, 63, INK], [214, 101, 85, INK], [93, 169, 63, RED], [214, 169, 85, RED], [93, 237, 63, GREEN], [214, 237, 85, GREEN]],
      [['order', 124.5, 116, INK], ['name', 256.5, 116, INK], ['order', 124.5, 184, RED], ['name', 256.5, 184, RED], ['order', 124.5, 252, GREEN], ['name', 256.5, 252, GREEN]], [25, 2, 0, 25, 2, 25, 2],
      'the places of the characters that are kept: 0 to 24', 'kept characters before the start of a span: 6 before place 6 and 17 before place 17'],
    'a ticket with tidy blanks: nothing is taken out, no box is drawn, every span stays where it is, and the three rows are the same');
  assert.deepEqual([single.traced.spans.map((span) => [span.marked, span.shipped, span.moved, span.now]), single.traced.kept, single.words.includes('A ticket of 10 characters, as it came. People marked 1 piece of it: the order.'),
    single.words.includes('Here it takes out 1 character: the text is 9 characters long afterwards'), single.words.includes('0 of 1 span still mark their text.'), single.words.includes("The old places of the order now mark '-5512 '. No line failed"),
    single.words.includes('that it keeps: 1 to 9. A span moves by counting: before place 1 stand 0 kept characters, and before place 7 stand 6.'), single.words.includes('So the order moves from 1:7 to 0:6. The span marks its text again.'), title(single), told(single).slice(0, 2),
    heads(single), boxes(end(single)).filter((rect) => rect[4] === TRACK), lines(single), names(single), textsAt(end(single), 302)[0][0]],
    [[['A-5512', '-5512 ', [0, 6], 'A-5512']], [1, 2, 3, 4, 5, 6, 7, 8, 9], true, true, true, true, true, true, 'after cleaning, 0 of 1 span still mark their text as shipped, and 1 of 1 with the rule',
      ["as shipped: 0 of 1 span still mark their text; the old places mark '-5512 ', and no line failed", 'with the rule: 1 of 1 span marks its text; each moved as many places to the left as characters were taken out before it'],
      ['the ticket as it came: 10 characters, with 1 span at 1:7', 'as shipped: the cleaned text, 9 characters, and the spans where they were', 'the rule: the cleaned text, and the spans at 0:6'], [[26, 86, 10, 13, TRACK]],
      [[38, 101, 63, INK], [38, 169, 63, RED], [27, 237, 63, GREEN]], [['order', 69.5, 116, INK], ['order', 69.5, 184, RED], ['order', 58.5, 252, GREEN]], 'kept characters before the start of a span: 0 before place 1'],
    'a blank at the start of the ticket: one span, which moves one cell to the left, and words in the singular');
  assert.deepEqual([loose.traced.spans.map((span) => [span.marked, span.shipped, span.moved, span.now]), loose.words.includes("So the name moves from 0:10 to 0:9. The spans now mark 'Ana Ruiz '."), fine(loose.traced).length, still(loose.traced).length, title(loose),
    still(inner.traced).length, inner.words.includes('0 of 1 span still mark their text.'), title(inner), takenOut(astral.traced), boxes(end(astral)).filter((rect) => rect[4] === TRACK), astral.words.includes('A ticket of 12 characters, as it came.'),
    astral.words.includes('Here it takes out 1 character: the text is 11 characters long afterwards')],
    [[['Ana  Ruiz ', 'Ana Ruiz i', [0, 9], 'Ana Ruiz ']], true, 0, 0, 'after cleaning, 0 of 1 span still mark their text as shipped, and 0 of 1 with the rule', 0, true, 'after cleaning, 0 of 1 span still mark their text as shipped, and 1 of 1 with the rule', [5],
      [[81, 86, 10, 13, TRACK]], true, true],
    'a span with a run of blanks inside and a blank at its end moves its end and marks its two words and that blank, which is said as it is; a span that begins where it began is not for that reason still right; and a ticket is as long as its characters, also where JavaScript counts two for one');
  assert.deepEqual([inner.traced.spans.map((span) => [span.marked, span.shipped, span.moved, span.now]), inner.words.includes("The old places of the name now mark 'Ana Ruiz '."), inner.words.includes('So the name moves from 3:12 to 3:11. The span marks its text again.'),
    inner.words.includes('before place 3 stand 3 kept characters, and before place 12 stand 11.'), lines(inner), fine(inner.traced).length, sloppy.traced.spans.map((span) => [span.marked, span.shipped, span.moved, span.now]),
    sloppy.words.includes("So every span stays where it is. The spans now mark 'A-5512 '."), sloppy.words.includes('1 of 1 span still marks its text.'), sloppy.words.includes('Here every span still marks its text'), title(sloppy), told(sloppy)[1], fine(sloppy.traced).length,
    still(sloppy.traced).length],
    [[['Ana  Ruiz', 'Ana Ruiz ', [3, 11], 'Ana Ruiz']], true, true, true, [[60, 101, 96, INK], [60, 169, 96, RED], [60, 237, 85, GREEN]], 1, [['A-5512 ', 'A-5512 ', [0, 7], 'A-5512 ']], true, true, true,
      'after cleaning, 1 of 1 span still marks its text as shipped, and 0 of 1 with the rule', 'with the rule: 0 of 1 span marks its text; each moved as many places to the left as characters were taken out before it', 0, 1],
    'a run of blanks inside a span makes it one cell shorter, and it marks its two words with one space; a span that was marked with a blank at its end marks that blank after cleaning too, and is not counted as one that marks its words');
  assert.deepEqual([alone.traced.kept, alone.words.includes('that it keeps: 0 to 1 and 3.'), alone.words.includes("The old places of the b now mark ''."), alone.words.includes('People marked 2 pieces of it: the a and the b.'), alone.words.includes('1 of 2 spans still marks its text.'),
    alone.words.includes('So the b moves from 3:4 to 2:3. All 2 spans mark their text again.'), names(alone), astral.traced.spans.map((span) => [span.marked, span.shipped, span.moved, span.now]), astral.traced.kept, [...astral.traced.clean].length,
    table(end(astral)).filter((entry) => entry[0] === '\u{1f600}').map((entry) => [entry[1], entry[2]]), exotic.traced.clean, exotic.traced.kept, exotic.traced.spans.map((span) => [span.shipped, span.moved, span.now]),
    boxes(end(exotic)).filter((rect) => rect[4] === TRACK).map((rect) => rect[0]), boxes(end(exotic)).filter((rect) => rect[1] === 92).map((rect) => rect[0])],
    [[0, 1, 3], true, true, true, true, true, [['a', 31, 116, INK], ['b', 64, 116, INK], ['a', 31, 184, RED], ['b', 64, 184, RED], ['a', 31, 252, GREEN], ['b', 53, 252, GREEN]], [['A-5512', '-5512', [5, 11], 'A-5512']], [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11], 11,
      [[61, 96], [61, 164], [61, 232]], 'a A-5512 \u200bz', [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11], [['-5512 ', [2, 8], 'A-5512']], [48], [41, 52, 129]],
    'a kept place that stands alone is said as itself; a character that JavaScript counts as two has one cell; a wide space and a space that does not break are a run of blanks, a separator is a blank, and a space of no width is a character like any other');
  assert.deepEqual([plain.traced.practice, plain.words.includes('Practice variation: this ticket came with 0 characters that cannot be seen. As shipped they are kept, and the spans mark 9 characters. Left out, with every place still that of the ticket as it came, they mark 9: A-5512 and Ana.'),
    textsAt(end(plain), 342)[0][0], textsAt(end(plain), 364)[0][0], lone.traced.practice.unseen, lone.traced.practice.shipped.marked, lone.traced.practice.answer,
    lone.words.includes('Practice variation: this ticket came with 1 character that cannot be seen. As shipped it is kept, and the spans mark 9 characters. Left out, with every place still that of the ticket as it came, they mark 8: A-5512 and xy.'),
    textsAt(end(lone), 342)[0][0], textsAt(end(lone), 364)[0][0]],
    [{ text: 'A-5512  for Ana', unseen: 0, shipped: { clean: 'A-5512 for Ana', kept: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14], marked: ['A-5512', 'Ana'] }, answer: { clean: 'A-5512 for Ana', kept: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14], marked: ['A-5512', 'Ana'] } },
      true, 'practice: this ticket came with 0 characters that cannot be seen; as shipped they are kept, and the spans mark 9 characters', 'practice: left out, with every place still that of the ticket as it came, they mark 9: A-5512 and Ana', 1, ['A-5512', 'x\u2060y'],
      { clean: 'A-5512 xy z', kept: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 12], marked: ['A-5512', 'xy'] }, true, 'practice: this ticket came with 1 character that cannot be seen; as shipped it is kept, and the spans mark 9 characters',
      'practice: left out, with every place still that of the ticket as it came, they mark 8: A-5512 and xy'],
    'the practice variation has its own ticket, its own spans and its own characters to leave out');
  assert.deepEqual([tiny.words.includes('A ticket of 1 character, as it came. People marked 1 piece of it: the a.'), tiny.words.includes('Here it takes out 0 characters: the text is 1 character long afterwards'),
    tiny.words.includes('As shipped they are kept, and the spans mark 1 character. Left out, with every place still that of the ticket as it came, they mark 1: a.'), heads(tiny), textsAt(end(tiny), 342)[0][0], tiny.traced.kept, runsSaid(tiny.traced.kept),
    table(end(tiny)).filter((entry) => entry[0] === 'x').map((entry) => [entry[1], entry[2]]), lines(tiny)],
    [true, true, true, ['the ticket as it came: 1 character, with 1 span at 0:1', 'as shipped: the cleaned text, 1 character, and the spans where they were', 'the rule: the cleaned text, and the spans at 0:1'],
      'practice: this ticket came with 0 characters that cannot be seen; as shipped they are kept, and the spans mark 1 character', [0], '0', [[28, 96], [28, 164], [28, 232]], [[27, 101, 8, INK], [27, 169, 8, RED], [27, 237, 8, GREEN]]],
    'a ticket of one character: every count of one is said in the singular');
  for (const given_ of [none, single, inner, sloppy, loose, alone, astral, exotic, plain, lone, tiny, other({ text: 'x'.repeat(79), spans: [[0, 5, 'x'], [39, 44, 'y'], [74, 79, 'z']] })]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['ticket', 'out', 'shipped', 'silent', 'kept', 'moved', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.4, 4.2, 4.4, 4.2, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A ticket of 72 characters, as it came. People marked 3 pieces of it: the order, the name and the address. A mark is a span: the place where a piece starts and the place where it ends, counted in characters from 0.',
    'Cleaning makes one space of every run of blanks, and leaves none at the ends of the text. Here it takes out 6 characters: the text is 66 characters long afterwards, and what stood after a gap has moved to the left.',
    'What shipped cleaned the text and left the spans as they were. A span is two numbers, and they point at the same places as before: 1 of 3 spans still marks its text.',
    "The old places of the name and the address now mark 'na Ruiz,' and 'll Lane. Tha'. No line failed: a slice of a string gives what is there, and never an error.",
    'The rule cleans the text one character at a time and writes down the place of every character that it keeps: 0 to 21, 23 to 43, 48 to 61 and 63 to 71. A span moves by counting: before place 34 stand 33 kept characters, and before place 42 stand 41.',
    'So the name moves from 34:42 to 33:41 and the address moves from 48:60 to 43:55. All 3 spans mark their text again.',
    'Practice variation: this ticket came with 4 characters that cannot be seen. As shipped they are kept, and the spans mark 28 characters. Left out, with every place still that of the ticket as it came, they mark 26: A-5512, Ana Ruiz and 12 Mill Lane.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const row = (span) => `${span.label.padEnd(9)}${quoted(span.marked).padEnd(16)}${quoted(span.shipped).padEnd(16)}${quoted(span.now)}\n`;
  for (const printed of ['72 characters as they came, 66 after cleaning, and 3 spans\n\n         marked          as shipped      with the rule\n',
    "order    'A-5512'        'A-5512'        'A-5512'\nname     'Ana Ruiz'      'na Ruiz,'      'Ana Ruiz'\naddress  '12 Mill Lane'  'll Lane. Tha'  '12 Mill Lane'\n\n",
    'as shipped 1 of 3 spans still marks its text, and no line failed\nwith the rule the name at (34, 42) is now at (33, 41), and the address at (48, 60) at (43, 55)\nOK\n', trace.spans.map(row).join(''),
    `${[...trace.text].length} characters as they came, ${[...trace.clean].length} after cleaning, and ${trace.spans.length} spans\n`, `as shipped ${stillSaid(still(trace).length, trace.spans.length)}, and no line failed\n`,
    `with the rule the name at (${trace.spans[1].start}, ${trace.spans[1].end}) is now at (${trace.spans[1].moved.join(', ')}), and the address at (${trace.spans[2].start}, ${trace.spans[2].end}) at (${trace.spans[2].moved.join(', ')})\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, "77 characters as they came, 4 of them cannot be seen; 66 after cleaning\nthe spans mark 'A-5512', 'Ana Ruiz' and '12 Mill Lane'\nOK\n");
  assert.equal(practiceOutput.split('\n').slice(0, 2).join('\n'), `${[...trace.practice.text].length} characters as they came, ${trace.practice.unseen} of them cannot be seen; ${[...trace.practice.answer.clean].length} after cleaning\nthe spans mark ${
    joined(trace.practice.answer.marked.map(quoted))}`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the ticket comes character by character with its three spans, and six of its blanks stand on dark boxes', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 270 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [[HEADS[0], 28, 76, DIM, 'left']], [], 0], 'at first the heading and the first line of words are there, and no character');
  const some = drawn(1.13);
  assert.deepEqual([scene(1.13).letters, table(some), boxes(some), [0.25, 0.35, 1.13, 1.85, 1.95].map((seconds) => scene(seconds).letters), [2.15, 2.25, 2.65, 2.8, 3.35, 3.45].map((seconds) => scene(seconds).spans)],
    [38, wantedTable({ letters: 38 }), wantedBoxes({ letters: 38 }), [0, 3, 38, 70, 72], [0, 1, 2, 2, 3, 3]], 'the characters come from the left, 72 of them in 1.6 seconds, and then the spans one after another');
  const ticket = drawn(endOf('ticket'));
  assert.deepEqual([table(ticket), boxes(ticket), table(ticket).filter((entry) => entry[4] === 'center'), boxes(ticket).filter((rect) => rect[3] === 3), boxes(ticket).filter((rect) => rect[3] === 2).length, table(ticket).filter((entry) => entry[2] === 96).length,
    table(ticket).filter((entry) => entry[2] === 96).map((entry) => entry[0]).join('')],
    [wantedTable({ letters: 72, spans: 3 }), wantedBoxes({ letters: 72, spans: 3 }), [['order', 124.5, 116, INK, 'center'], ['name', 443.5, 116, INK, 'center'], ['address', 619.5, 116, INK, 'center']], [[93, 101, 63, 3, INK], [401, 101, 85, 3, INK], [555, 101, 129, 3, INK]], 19, 53,
      'OrderA-5512islate.SendittoAnaRuiz,12MillLane.Thankyou'],
    'the ticket has 53 characters that can be seen and 19 blanks, each a dot; the lines of the spans lie under A-5512, under Ana Ruiz and under 12 Mill Lane');
  assert.deepEqual([[...TEXT].filter((letter) => BLANKS.includes(letter)).length, [...CLEAN].filter((letter) => letter === ' ').length, 'OrderA-5512islate.SendittoAnaRuiz,12MillLane.Thankyou'.length], [19, 13, 53], 'six of the 19 blanks are taken out, and 13 spaces stay');
  const marking = drawn(at('out', 1.3));
  assert.deepEqual([scene(at('out', 1.3)).out, table(marking), boxes(marking), [0.35, 0.45, 1.3, 2.35, 2.45].map((seconds) => scene(at('out', seconds)).out), boxes(drawn(endOf('out'))).filter((rect) => rect[4] === TRACK)],
    [3, wantedTable({ letters: 72, spans: 3 }), wantedBoxes({ letters: 72, spans: 3, out: 3 }), [0, 1, 3, 6, 6], [[268, 86, 10, 13, TRACK], [510, 86, 10, 13, TRACK], [521, 86, 10, 13, TRACK], [532, 86, 10, 13, TRACK], [543, 86, 10, 13, TRACK], [708, 86, 10, 13, TRACK]]],
    'the boxes come one after another: the second of two spaces, four spaces after a line end, and the second of two line ends');
  assert.deepEqual([28 + 11 * 71 + 6.3 * 1.1 < W, 11 > 6.3 * 1.1, 86 + 13 < 101, 101 + 3 < 116 - 8, 116 + 3 < 144 - 8, 144 + 3 < 164 - 8, 252 + 3 < 284 - 8, 302 + 3 < 342 - 8, 5 * 6.3 * 1.1 < 63, 7 * 6.3 * 1.1 < 129],
    [true, true, true, true, true, true, true, true, true, true], 'a character is narrower than its cell, a box ends above the line of its span, and a name is narrower than its line');
});

test('as shipped the lines stay under the same cells, in red, and with the rule they move to their words, in green', () => {
  const head = drawn(at('shipped', 0.35));
  assert.deepEqual([table(drawn(at('shipped', 0.25))), table(head), boxes(head), [0.25, 0.35, 1.13, 1.85, 1.95].map((seconds) => scene(at('shipped', seconds)).shippedLetters), [2.15, 2.25, 2.65, 2.8, 3.35, 3.45].map((seconds) => scene(at('shipped', seconds)).shippedSpans)],
    [wantedTable({ letters: 72, spans: 3 }), wantedTable({ letters: 72, spans: 3, shippedHead: true, shippedLetters: 3 }), wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 3 }), [0, 3, 35, 64, 66], [0, 1, 2, 2, 3, 3]],
    'the second row begins with its line of words in red and its first characters');
  const shipped = drawn(endOf('shipped'));
  const under = (picture, y, [start, end]) => picture.written.filter((entry) => entry.y === y && entry.x >= X(start) && entry.x < X(end)).map((entry) => entry.text).join('');
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped).filter((rect) => rect[4] === RED), SPANS.map((span) => under(shipped, 164, span)), SPANS.map((span) => under(shipped, 96, span)), results(shipped).length,
    table(shipped).filter((entry) => entry[3] === RED && entry[4] === 'center').map((entry) => [entry[0], entry[1], entry[2]])],
    [wantedTable({ letters: 72, spans: 3, shippedHead: true, shippedLetters: 66, shippedSpans: 3 }), wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 66, shippedSpans: 3 }), [[93, 169, 63, 3, RED], [401, 169, 85, 3, RED], [555, 169, 129, 3, RED]],
      ['A-5512', 'naRuiz,', 'llLane.Tha'], ['A-5512', 'AnaRuiz', '12MillLane'], 0, [['order', 124.5, 184], ['name', 443.5, 184], ['address', 619.5, 184]]],
    'the red lines begin at the same cells as the white ones, and the characters above them are now those of na Ruiz with a comma and of ll Lane. Tha');
  const silent = drawn(at('silent', 0.85));
  assert.deepEqual([results(drawn(at('silent', 0.55))).length, results(silent).map((entry) => [entry.text, entry.x, entry.y, entry.color, Math.round(entry.alpha * 100)]), results(drawn(endOf('silent'))).map((entry) => entry.alpha), boxes(drawn(endOf('silent')))],
    [0, [[SHIPPED_LINE, 28, 386, RED, 50]], [1], wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 66, shippedSpans: 3 })]);
  const kept = drawn(at('kept', 1.13));
  assert.deepEqual([table(drawn(at('kept', 0.25))).length - table(shipped).length, table(kept), boxes(kept), [0.25, 0.35, 1.13, 1.85, 1.95].map((seconds) => scene(at('kept', seconds)).keptLetters), textsAt(drawn(at('kept', 2.3)), 284), textsAt(drawn(at('kept', 2.65)), 284),
    Math.round(drawn(at('kept', 2.65)).written.find((entry) => entry.y === 284).alpha * 100), textsAt(drawn(endOf('kept')), 302)],
    [0, wantedTable({ letters: 72, spans: 3, shippedHead: true, shippedLetters: 66, shippedSpans: 3, keptHead: true, keptLetters: 35 }), wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 66, shippedSpans: 3, keptLetters: 35 }), [0, 3, 35, 64, 66], [],
      [[RUNS, 28, INK, 'left']], 50, []], 'the third row comes as the second did, and then the line with the places that were kept');
  const moving = drawn(at('moved', 1.7));
  assert.deepEqual([textsAt(drawn(at('moved', 0.25)), 302), textsAt(drawn(at('moved', 0.55)), 302), Math.round(drawn(at('moved', 0.55)).written.find((entry) => entry.y === 302).alpha * 100), [0.95, 1.05, 1.5, 1.7, 2.35, 2.45].map((seconds) => scene(at('moved', seconds)).movedSpans),
    table(moving), boxes(moving)],
    [[], [[COUNTS, 28, DIM, 'left']], 50, [0, 1, 2, 2, 3, 3], wantedTable({ letters: 72, spans: 3, shippedHead: true, shippedLetters: 66, shippedSpans: 3, keptHead: true, keptLetters: 66, movedSpans: 2 }),
      wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 66, shippedSpans: 3, keptLetters: 66, movedSpans: 2 })], 'the counts come first, and then the green lines one after another');
  const rule = drawn(endOf('moved'));
  assert.deepEqual([table(rule), boxes(rule), boxes(rule).filter((rect) => rect[4] === GREEN), MOVED.map((span) => under(rule, 232, span)), table(rule).filter((entry) => entry[3] === GREEN && entry[4] === 'center').map((entry) => [entry[0], entry[1], entry[2]]),
    results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]), results(drawn(at('moved', 2.9))).length, Math.round(results(drawn(at('moved', 3.25)))[1].alpha * 100), rule.written.filter((entry) => entry.color === AMBER).length],
    [wantedTable({ letters: 72, spans: 3, shippedHead: true, shippedLetters: 66, shippedSpans: 3, keptHead: true, keptLetters: 66, movedSpans: 3 }), wantedBoxes({ letters: 72, spans: 3, out: 6, shippedLetters: 66, shippedSpans: 3, keptLetters: 66, movedSpans: 3 }),
      [[93, 237, 63, 3, GREEN], [390, 237, 85, 3, GREEN], [500, 237, 129, 3, GREEN]], ['A-5512', 'AnaRuiz', '12MillLane'], [['order', 124.5, 252], ['name', 432.5, 252], ['address', 564.5, 252]], [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 1, 50, 0],
    'the green line of the name begins one cell to the left of the red one, and that of the address five cells: under Ana Ruiz and under 12 Mill Lane');
  assert.deepEqual([401 - 390, 555 - 500], [11, 55]);
});

test('the practice variation has two lines in amber, with what the spans mark when the characters are kept and when they are left out, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342, 'left'], [PRACTICE_OUT, 28, 364, 'left']], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'with the four characters kept the spans mark 28 characters, and with them left out 26: the three pieces as they read');
});

test('the steps come in order: the ticket, what is taken out, what shipped, why nothing failed, the kept places, the spans moved, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.letters, now.shippedLetters, now.keptLetters].every((value) => Number.isInteger(value) && value >= 0 && value <= 72) && [now.spans, now.shippedSpans, now.movedSpans].every((value) => Number.isInteger(value) && value >= 0 && value <= 3)
      && Number.isInteger(now.out) && now.out >= 0 && now.out <= 6 && [now.shippedHead, now.keptHead].every((value) => value === true || value === false), where_);
    assert.ok([now.shippedLine, now.runs, now.counts, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.spans > 0) assert.equal(now.letters, 72, where_);
    if (now.out > 0) assert.equal(now.spans, 3, where_);
    if (now.shippedHead) assert.equal(now.out, 6, where_);
    if (now.shippedLetters > 0) assert.equal(now.shippedHead, true, where_);
    if (now.shippedSpans > 0) assert.equal(now.shippedLetters, 66, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedSpans, 3, where_);
    if (now.keptHead) assert.equal(now.shippedLine, 1, where_);
    if (now.keptLetters > 0) assert.equal(now.keptHead, true, where_);
    if (now.runs > 0) assert.equal(now.keptLetters, 66, where_);
    if (now.counts > 0) assert.equal(now.runs, 1, where_);
    if (now.movedSpans > 0) assert.equal(now.counts, 1, where_);
    if (now.ruleLine > 0) assert.equal(now.movedSpans, 3, where_);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['ticket', 0.3, 'letters'], ['ticket', 2.2, 'spans'], ['out', 0.4, 'out'], ['shipped', 0.3, 'shippedHead'], ['shipped', 0.3, 'shippedLetters'], ['shipped', 2.2, 'shippedSpans'], ['silent', 0.6, 'shippedLine'], ['kept', 0.3, 'keptHead'],
    ['kept', 0.3, 'keptLetters'], ['kept', 2.4, 'runs'], ['moved', 0.3, 'counts'], ['moved', 1.0, 'movedSpans'], ['moved', 3.0, 'ruleLine'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[1.13, 1.87, 1.93].map((seconds) => scene(seconds).letters), [2.8, 3.37, 3.43].map((seconds) => scene(seconds).spans), [1.3, 2.37, 2.43].map((seconds) => scene(at('out', seconds)).out), [1.13, 1.87, 1.93].map((seconds) => scene(at('shipped', seconds)).shippedLetters),
    [1.13, 1.87, 1.93].map((seconds) => scene(at('kept', seconds)).keptLetters), [1.7, 2.37, 2.43].map((seconds) => scene(at('moved', seconds)).movedSpans)], [[38, 71, 72], [2, 3, 3], [3, 6, 6], [35, 65, 66], [35, 65, 66], [2, 3, 3]],
    'the last character of a row comes 1.6 seconds after the first, the last span 1.2 seconds after the first of the ticket and of what shipped and 1.4 after the first of the rule, and the last box 2 seconds after the first');
  // At every moment the picture agrees with itself: the rows, the boxes, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 284).length, textsAt(picture, 302).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.runs > 0 ? 1 : 0, now.counts > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 270).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the three rows of characters, the six boxes, nine lines of spans with their names, the kept places, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'ticket', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.letters, now.spans, now.out, now.shippedHead, now.shippedLetters, now.shippedSpans, now.shippedLine, now.keptHead, now.keptLetters, now.runs, now.counts, now.movedSpans, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [72, 3, 6, true, 66, 3, 1, true, 66, 1, 1, 3, 1, 1, 1]);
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
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, ...HEADS, 'order', 'name', 'address', RUNS, COUNTS, PRACTICE, PRACTICE_OUT, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'a blank that cleaning takes out', 'as shipped', 'the rule', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, three lines of words, 53 characters of the ticket and 53 of each cleaned row, nine names, the kept places and the counts, two lines of the practice variation, three results, and four labels of the
  // key. Every box: six of what is taken out, 19 dots of the ticket and 13 of each cleaned row, nine lines of spans, and the five of the key.
  assert.deepEqual([last.written.length, 2 + 3 + 3 * 53 + 9 + 2 + 2 + 3 + 4, last.rects.length, 6 + 19 + 2 * 13 + 9 + 5], [184, 184, 65, 65]);
  const full = { letters: 72, spans: 3, out: 6, shippedHead: true, shippedLetters: 66, shippedSpans: 3, keptHead: true, keptLetters: 66, movedSpans: 3 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 284), textsAt(last, 302), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [[RUNS, 28, INK, 'left']], [[COUNTS, 28, DIM, 'left']], [[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_OUT, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 441, 10, 13, TRACK], [34, 447, 2, 2, DIM], [330, 446, 18, 2, RED], [520, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]],
      [['a blank that cleaning takes out', 48, DIM, 'left'], ['as shipped', 355, DIM, 'left'], ['the rule', 545, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 545 + 8 * 6.3 * 1.1 < 778, 355 + 10 * 6.3 * 1.1 < 520,
    48 + 31 * 6.3 * 1.1 < 330, last.written.filter((entry) => entry.align === 'center').length, last.written.filter((entry) => entry.align === 'right').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, 9, 0]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
