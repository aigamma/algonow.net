// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chunkId, documentOf, sortedKeys, writeAsShipped, write, nightly, wordsOf, found, built, practiceNightly, several, all, changes, oldOf, yOfRow, shown, X_NOTE, LIST, TEXT, W, H,
  DROP, CLOSE_IN, CHAR, resultsOf } from '../scenarios/delete-old-chunks-when-a-document-changes/visuals/chunkSyncModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/delete-old-chunks-when-a-document-changes/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('documents.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLOTS = ['exports#1', 'exports#2', 'exports#3', 'refunds#1', 'refunds#2', 'refunds#3', 'refunds#4', 'refunds#5', 'trials#1', 'trials#2'];
const OLD = ['refunds#4', 'refunds#5', 'trials#1', 'trials#2'];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The picture at rest at a moment: every part that is there, in its place, as a reader with motion off sees it.
const still = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// Places in the picture, worked out here. A row is 18 high and the first stands at 98. The list as shipped has
// the name of a chunk at 42 and its text at 126; the list of the rule has them at 482 and 566. A mark 4 wide and
// 12 high stands 14 before the name of a chunk that the question finds.
const yOf = (place) => 98 + place * 18;
const listOf = (picture, x) => picture.written.filter((entry) => (entry.x === x || entry.x === x + 84) && entry.y >= 98 && entry.y <= 280).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
// The chunks of tonight in the order they are written, and the texts of the night before.
const TONIGHT = Object.entries(data.now).flatMap(([name, chunks]) => chunks.map((text, place) => [`${name}#${place + 1}`, text]));
const BEFORE = Object.fromEntries(Object.entries(data.before).flatMap(([name, chunks]) => chunks.map((text, place) => [`${name}#${place + 1}`, text])));
// The list as shipped: the chunks of the night before that have come in, with the chunks of tonight written over
// them as far as the scene says, and in red the chunks of old text once they are marked as such.
function wantedShipped(before, written, old) {
  const texts = { ...BEFORE };
  TONIGHT.slice(0, written).forEach(([key, text]) => { texts[key] = text; });
  const visible = [...expected.before.slice(0, before), ...TONIGHT.slice(0, written).map(([key]) => key).filter((key) => !(key in BEFORE))];
  return SLOTS.flatMap((key, place) => (visible.includes(key) ? [[key, 42, yOf(place), old && OLD.includes(key) ? RED : INK], [texts[key], 126, yOf(place), old && OLD.includes(key) ? RED : DIM]] : []));
}
const NOW = Object.fromEntries(TONIGHT);
const wantedRule = (count) => SLOTS.slice(0, count).flatMap((key, place) => [[key, 482, yOf(place), key in NOW ? INK : DIM], key in NOW ? [NOW[key], 566, yOf(place), DIM] : ['removed', 566, yOf(place), GREEN]]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 4 && rect.h === 12 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => entry.x + entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.question, trace.live, trace.before.length, trace.shipped.keys, trace.rule.keys, trace.removed, trace.shipped.found, trace.rule.found.map((pair) => pair[0]), trace.practice.shipped.unread, trace.practice.answer.unread,
    trace.practice.shipped.removed.length, trace.practice.answer.removed, trace.practice.answer.keys],
    ['within how many days are refunds possible', 6, 9, SLOTS, SLOTS.filter((key) => !OLD.includes(key)), OLD, [['refunds#2', 'Refunds are possible within 30 days.'], ['refunds#4', 'Refunds are possible within 60 days.']], ['refunds#2', 'refunds#1'], [],
      ['exports'], 8, ['refunds#4', 'refunds#5', 'trials#1', 'trials#2', 'faq#1', 'faq#2'], ['exports#1', 'exports#2', 'refunds#1', 'refunds#2', 'refunds#3']]);
  // The parts of the port on seeded documents, against an index made another way: straight from the documents.
  const next = seeded(1441);
  const names = ['a', 'ab', 'b', 'c#x', 'd'];
  const some = () => { const documents = {}; for (const name of names) if (next() < 0.6) documents[name] = Array.from({ length: Math.floor(next() * 5) }, () => `text w${Math.floor(next() * 12)} w${Math.floor(next() * 12)} w${Math.floor(next() * 12)}.`); return documents; };
  const straight = (documents) => Object.fromEntries(Object.entries(documents).flatMap(([name, chunks]) => chunks.map((text, place) => [`${name}#${place + 1}`, text])));
  for (let round = 0; round < 300; round += 1) {
    const where = `round ${round}`;
    const before = some(), now = some();
    const ruled = new Map(), shipped = new Map();
    assert.deepEqual([nightly(ruled, before, true), nightly(shipped, before, false), Object.fromEntries(ruled), Object.fromEntries(shipped)], [[], [], straight(before), straight(before)], where);
    const removed = nightly(ruled, now, true);
    assert.deepEqual([nightly(shipped, now, false), Object.fromEntries(ruled), removed.slice().sort(), Object.fromEntries(shipped)],
      [[], straight(now), Object.keys(straight(before)).filter((key) => !(key in straight(now))).sort(), { ...straight(before), ...straight(now) }], where);
    // In the order of the lesson: what each document of tonight lost, document by document, and then the chunks of the documents that are not listed.
    const lost = [...Object.keys(now).flatMap((name) => Object.keys(straight(before)).filter((key) => documentOf(key) === name && !(key in straight(now))).sort()), ...Object.keys(straight(before)).filter((key) => !(documentOf(key) in now)).sort()];
    assert.deepEqual(removed, lost, where);
    // The search, against the count of shared words done another way.
    const question = `w${Math.floor(next() * 12)} W${Math.floor(next() * 12)} w${Math.floor(next() * 12)}`, count = Math.floor(next() * 4);
    const scored = Object.entries(straight(now)).map(([key, text]) => [new Set(text.toLowerCase().split('.').join('').split(' ').filter((word) => question.toLowerCase().split(' ').includes(word))).size, key]).filter((pair) => pair[0] > 0)
      .sort((one, two) => two[0] - one[0] || (one[1] < two[1] ? -1 : 1));
    assert.deepEqual(found(ruled, question, count), scored.slice(0, count).map(([shared, key]) => [key, straight(now)[key]]), where);
    // The practice variation: a document that could not be read, in both versions.
    const tonight = { ...now };
    for (const name of Object.keys(tonight)) if (next() < 0.3) tonight[name] = null;
    const answer = new Map(Object.entries(straight(before))), asShipped = new Map(Object.entries(straight(before)));
    const told = practiceNightly(answer, tonight, 'answer'), plain = practiceNightly(asShipped, tonight, 'shipped');
    const unread = Object.keys(tonight).filter((name) => tonight[name] === null), read = Object.fromEntries(Object.entries(tonight).filter(([name, chunks]) => chunks !== null));
    assert.deepEqual([told.unread, plain.unread, Object.fromEntries(answer), Object.fromEntries(asShipped)],
      [unread, [], { ...Object.fromEntries(Object.entries(straight(before)).filter(([key]) => unread.includes(documentOf(key)))), ...straight(read) }, straight(read)], where);
  }
  const gaps = new Map([['a#1', 'x'], ['a#3', 'y'], ['a#7', 'z'], ['ab#1', 'other']]);
  assert.deepEqual([chunkId('refunds', 4), documentOf('refunds#4'), documentOf('c#-guide#12'), documentOf('plain'), write(gaps, 'a', ['new']), Object.fromEntries(gaps), wordsOf('Refunds are possible within 30 days...'), wordsOf(''), sortedKeys(new Map([['b#1', 1], ['a#2', 1], ['a#10', 1]])),
    several(1, 'chunk', 'chunks'), several(0, 'chunk', 'chunks'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), shown('short'), shown('A very long chunk of text that will not fit into one row.'), shown('x'.repeat(40)), yOfRow(0), yOfRow(9),
    oldOf(data, trace.shipped.keys), changes(data), found(new Map([['b#1', 'Days.'], ['a#1', 'days'], ['c#1', 'DAYS are days.']]), 'Days', 5).map((pair) => pair[0])],
    ['refunds#4', 'refunds', 'c#-guide', 'plain', ['a#3', 'a#7'], { 'a#1': 'new', 'ab#1': 'other' }, ['refunds', 'are', 'possible', 'within', '30', 'days'], [], ['a#10', 'a#2', 'b#1'], '1 chunk', '0 chunks', 'a', 'a and b', 'a, b, and c', 'short',
      'A very long chunk of text that will n...', 'x'.repeat(40), 98, 260, OLD, ['refunds has 3 chunks where it had 5', 'exports has 3 chunks where it had 2', 'trials was taken down'], ['a#1', 'b#1', 'c#1']]);
  const empty = new Map();
  writeAsShipped(empty, 'new', ['one', 'two']);
  assert.deepEqual([Object.fromEntries(empty), [...built(data, false).index.keys()].sort(), built(data, true).removed, built(data, false).removed], [{ 'new#1': 'one', 'new#2': 'two' }, SLOTS, OLD, []]);
  // Other inputs, on which the words fall another way.
  const same = other({ now: data.before }), one = other({ before: { refunds: data.before.refunds }, now: { refunds: data.before.refunds.slice(0, 4) } }), none = other({ before: {}, now: {} }), wiped = other({ now: {} }), fresh = other({ before: {}, now: data.now }),
    rewritten = other({ now: { ...data.before, trials: ['A trial lasts 30 days.', 'A trial needs no card.'] } }), another = other({ question: 'how are exports made' }), nohit = other({ question: 'zebra' }),
    readable = other({ practice: { index: data.practice.index, tonight: { ...data.practice.tonight, exports: ['An export has up to 10,000 rows.'] } } }),
    long = other({ now: { ...data.now, exports: [...data.now.exports, 'A very long chunk of text that will not fit into one row of the picture at all.'] } }), single = other({ question: 'mail' }),
    beyond = other({ now: { ...data.before, zeta: ['One.', 'Two with a zebra.'] }, question: 'zebra' }), two = other({ practice: { index: data.practice.index, tonight: { ...data.practice.tonight, trials: null } } }),
    shrunk = other({ now: { ...data.now, exports: data.before.exports.slice(0, 1) } });
  const end = (given) => drawn(999, given.of);
  assert.deepEqual([same.words.includes('Tonight every document is as it was.'), same.words.includes('So the index holds 9 chunks, and all of them are in the documents of today.'), same.words.includes('finds refunds#4 and refunds#1. Here all of them are in the documents of today.'),
    same.words.includes('Here there is none to remove.'), listOf(end(same), 42).some((row) => row[3] === RED), listOf(end(same), 482).some((row) => row[0] === 'removed'), marksOf(end(same)), results(end(same)).map((entry) => entry.text).slice(0, 2)],
    [true, true, true, true, false, false, [[28, yOf(5) - 10, INK], [28, yOf(2) - 10, INK], [468, yOf(5) - 10, INK], [468, yOf(2) - 10, INK]],
      ['as shipped: 9 chunks in the index, 0 from text that is gone; every chunk found is in the documents of today', 'with the rule: 0 chunks removed and 9 left, and every chunk found is in the documents of today']],
    'when no document changed, no row is red, no row says removed, and both lists find the same chunks');
  assert.deepEqual([one.words.includes('The night before, 1 document gave 5 chunks.'), one.words.includes('Tonight refunds has 4 chunks where it had 5.'), one.words.includes('and 1 of them is from text that is gone: refunds#5.'), one.words.includes('1 chunk here.'),
    none.words.includes('The night before, the index was empty.'), none.words.includes('So the index is empty, as the documents are.'), none.words.includes('finds no chunk.'), listOf(end(none), 42), listOf(end(none), 482), marksOf(end(none)),
    results(end(none)).map((entry) => entry.text).slice(0, 2), end(none).written[0].text],
    [true, true, true, true, true, true, true, [], [], [], ['as shipped: 0 chunks in the index, 0 from text that is gone; the question finds no chunk', 'with the rule: 0 chunks removed and 0 left'], '0 chunks in the index, and 0 chunks in the documents of today'],
    'one document and one old chunk are not plural; with no document both lists are empty');
  assert.deepEqual([wiped.words.includes('Tonight refunds was taken down, exports was taken down, and trials was taken down.'), wiped.words.includes('Of these, refunds#4 and refunds#1 are from text that is gone, and the assistant reads them like any other chunk.'),
    wiped.words.includes('Now the index holds 0 chunks, the same as the documents of today.'), listOf(end(wiped), 42).every((row) => row[3] === RED), listOf(end(wiped), 482).filter((row) => row[0] === 'removed').length, marksOf(end(wiped)),
    results(end(wiped)).map((entry) => entry.text).slice(0, 2), fresh.words.includes('Tonight refunds is new and exports is new.'), fresh.traced.removed, rewritten.words.includes('Tonight trials has new text in its 2 chunks.'), listOf(end(rewritten), 42).find((row) => row[2] === yOf(7) && row[1] === 126)[0],
    another.words.includes('The question, how are exports made, finds exports#2 and exports#3. Here all of them are in the documents of today.'), marksOf(end(another)), nohit.words.includes('The question, zebra, finds no chunk.'), marksOf(end(nohit)),
    results(end(nohit)).map((entry) => entry.text)[0]],
    [true, true, true, true, 9, [[28, yOf(5) - 10, RED], [28, yOf(2) - 10, RED]], ['as shipped: 9 chunks in the index, 9 from text that is gone; so are 2 of the 2 chunks found', 'with the rule: 9 chunks removed and 0 left'], true, [], true, 'A trial lasts 30 days.', true, [[28, 106, INK], [28, 124, INK], [468, 106, INK], [468, 124, INK]], true, [],
      'as shipped: 10 chunks in the index, 4 from text that is gone; the question finds no chunk'],
    'when every document was taken down every row is red and both chunks found are old; a new text in the same places leaves nothing to remove; another question marks other rows, and a question that finds nothing marks none');
  assert.deepEqual([readable.words.includes('It keeps its chunks, and is reported. Here every document could be read.'), results(end(readable)).map((entry) => entry.text)[2], long.traced.shipped.keys.length, listOf(end(long), 42).length, listOf(end(long), 482).length,
    onLine(end(long), yOf(10)), listOf(end(long), 42).filter((row) => row[0].endsWith('...')), listOf(end(long), 42).some((row) => row[0] === 'trials#2'), end(long).written[0].text],
    [true, 'practice: every document could be read, and the file as shipped removes the same chunks', 11, 21, 20, [['and 1 chunk more', 42, DIM]], [['A very long chunk of text that will n...', 126, yOf(3), DIM]], false,
      '11 chunks in the index, and 7 chunks in the documents of today'],
    'with eleven chunks ten rows are drawn, the eleventh (the second chunk of trials) is counted in a line under the list, and the long text of the fourth chunk of exports is cut short');
  assert.deepEqual([single.words.includes('The question, mail, finds exports#3. Here it is in the documents of today.'), marksOf(end(single)), results(end(single)).map((entry) => entry.text).slice(0, 2),
    beyond.traced.shipped.found.map((pair) => pair[0]), beyond.traced.rule.found.map((pair) => pair[0]), beyond.traced.shipped.keys.indexOf('zeta#2'), marksOf(end(beyond)), onLine(end(beyond), yOf(10)),
    results(end(beyond)).map((entry) => entry.text).slice(0, 2), two.words.includes('It keeps its chunks, and is reported: here exports keeps 2 and trials keeps 2.'), results(end(two)).map((entry) => entry.text)[2]],
    [true, [[28, yOf(2) - 10, INK], [468, yOf(2) - 10, INK]], ['as shipped: 10 chunks in the index, 4 from text that is gone; every chunk found is in the documents of today', 'with the rule: 4 chunks removed and 6 left, and every chunk found is in the documents of today'],
      ['zeta#2'], ['zeta#2'], 10, [], [['and 1 chunk more', 42, DIM]],
      ['as shipped: 11 chunks in the index, 0 from text that is gone; every chunk found is in the documents of today', 'with the rule: 0 chunks removed and 11 left, and every chunk found is in the documents of today'],
      true, 'practice: 2 documents could not be read and keep their chunks; as the file shipped, 4 of them were removed'],
    'one chunk found is said as one; a chunk that is found beyond the ten rows has no mark in either list; two unread documents are plural');
  // A document that sorts first lost a chunk: the rows of the rule's list are still those of the list as shipped, so its marks stand in the same rows.
  assert.deepEqual([fresh.words.includes('The night before, the index was empty.'), shrunk.words.includes('Tonight refunds has 3 chunks where it had 5, exports has 1 chunk where it had 2, and trials was taken down.'),
    shrunk.words.includes('So the index holds 9 chunks, and 5 of them are from text that is gone: exports#2, refunds#4, refunds#5, trials#1, and trials#2.'), shrunk.traced.removed, marksOf(end(shrunk)),
    listOf(end(shrunk), 482).filter((row) => row[0] === 'removed').map((row) => row[2]), listOf(end(shrunk), 42).filter((row) => row[3] === RED && row[1] === 42).map((row) => row[0])],
    [true, true, true, ['refunds#4', 'refunds#5', 'exports#2', 'trials#1', 'trials#2'], [[28, yOf(3) - 10, INK], [28, yOf(5) - 10, RED], [468, yOf(3) - 10, INK], [468, yOf(2) - 10, INK]], [1, 5, 6, 7, 8].map(yOf),
      ['exports#2', 'refunds#4', 'refunds#5', 'trials#1', 'trials#2']],
    'a night before with no document is told as an empty index; when a document that sorts first loses a chunk, the marks of the rule stand in the rows of the chunks they belong to');
  for (const given of [same, one, none, wiped, fresh, rewritten, another, nohit, readable, long, single, beyond, two, shrunk]) {
    assert.ok(!/undefined|null|NaN/.test(given.words), given.words);
    for (let t = 0; t <= given.line.duration; t += 0.7) assert.ok(drawn(t, given.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([Object.keys(data.before), Object.keys(data.now), data.now.refunds.length, data.question, Object.keys(data.practice.index).length, data.practice.tonight.exports, data.practice.tonight.trials],
    [['refunds', 'exports', 'trials'], ['refunds', 'exports'], 3, 'within how many days are refunds possible', 11, null, []], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'change', 'shipped', 'search', 'rule', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's assistant answers from an index of chunks, each filed under its document and its place in it. The night before, 3 documents gave 9 chunks.",
    'Tonight refunds has 3 chunks where it had 5, exports has 3 chunks where it had 2, and trials was taken down. As shipped, the chunks of today are written, and nothing is removed.',
    'So the index holds 10 chunks, and 4 of them are from text that is gone: refunds#4, refunds#5, trials#1, and trials#2.',
    'The question, within how many days are refunds possible, finds refunds#2 and refunds#4. Of these, refunds#4 is from text that is gone, and the assistant reads it like any other chunk.',
    'With the rule, the chunks that a document no longer has are removed when it is written again, and so are the chunks of a document that was taken down: 4 chunks here.',
    'Now the index holds 6 chunks, the same as the documents of today, and the question finds refunds#2 and refunds#1.',
    'Practice variation: a document that could not be read is not a document with no text. It keeps its chunks, and is reported: here exports keeps 2.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['2 documents with 6 chunks today; the question: within how many days are refunds possible',
    'as shipped, the chunks of a changed document are written and none is removed\n  the index holds 10 chunks, 4 of them from text that is gone\n  found refunds#2: Refunds are possible within 30 days.\n  found refunds#4: Refunds are possible within 60 days.',
    'with the rule, the chunks that a document no longer has are removed\n  4 chunks removed: refunds#4, refunds#5, trials#1, trials#2\n  the index holds 6 chunks\n  found refunds#2: Refunds are possible within 30 days.\n  found refunds#1: Refunds are for annual plans.\nOK'])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '6 chunks removed; exports could not be read and keeps its 2 chunks\nremoved: refunds#4, refunds#5, trials#1, trials#2, faq#1, faq#2\nthe index holds 5 chunks\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped the chunks of tonight are written over those of the night before, and four rows are left over and turn red', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['10 chunks in the index, and 6 chunks in the documents of today', 28, 30, INK], ['a row for each chunk in the index: its name and its text; a red row is a chunk of text that is gone', 28, 50, DIM]], []]);
  const some = still(beatOf('start').start + 1.4);
  assert.deepEqual([scene(beatOf('start').start + 1.4).before, listOf(some, 42), onLine(some, 76), listOf(some, 482)], [5, wantedShipped(5, 0, false), [['as shipped', 42, INK]], []], 'the chunks of the night before come in one after another');
  const start = drawn(endOf('start'));
  assert.deepEqual([listOf(start, 42), listOf(start, 42).length, listOf(start, 42).find((row) => row[2] === yOf(4) && row[1] === 126), listOf(start, 42).some((row) => row[0] === 'exports#3')],
    [wantedShipped(9, 0, false), 18, ['Ask for a refund in the billing page.', 126, yOf(4), DIM], false], 'nine chunks of the night before: the third row is still empty, and the second chunk of refunds says how to ask');
  const half = still(beatOf('change').start + 1.6);
  assert.deepEqual([scene(beatOf('change').start + 1.6).written, listOf(half, 42), listOf(half, 42).find((row) => row[2] === yOf(4) && row[1] === 126)[0], listOf(half, 42).find((row) => row[2] === yOf(5) && row[1] === 126)[0]],
    [3, wantedShipped(9, 3, false), 'Refunds are possible within 30 days.', 'Ask for a refund in the billing page.'], 'the three chunks of refunds are written first: the second now gives the window of 30 days, and the third is what the second was');
  const change = drawn(endOf('change'));
  assert.deepEqual([listOf(change, 42), listOf(change, 42).length, listOf(change, 42).some((row) => row[3] === RED), listOf(change, 42).find((row) => row[2] === yOf(2) && row[1] === 126)[0], results(change).length],
    [wantedShipped(9, 6, false), 20, false, 'Large exports are sent by mail.', 0], 'all six chunks of tonight are written, the third chunk of exports is new, and the four other rows are as they were');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([listOf(shipped, 42), listOf(shipped, 42).filter((row) => row[3] === RED).map((row) => row[0]), listOf(drawn(beatOf('shipped').start + 0.3), 42).some((row) => row[3] === RED), results(shipped).map((entry) => [entry.text, entry.color]),
    results(drawn(beatOf('shipped').start + 1.9)).length, LIST],
    [wantedShipped(9, 6, true), ['refunds#4', 'Refunds are possible within 60 days.', 'refunds#5', 'After 60 days a credit is given.', 'trials#1', 'A trial lasts 14 days.', 'trials#2', 'A trial needs no card.'], false,
      [['as shipped: 10 chunks in the index, 4 from text that is gone', RED]], 0, { shipped: 42, rule: 482, text: 84, top: 98, row: 18, mark: 14, most: 10 }],
    'the fourth and fifth chunk of refunds and both chunks of trials are from text that is gone: their names and their texts turn red');
  assert.deepEqual([126 + 40 * 6.3 * 1.1 < 482 - 14, 566 + 40 * 6.3 * 1.1 < W, 42 + 10 * 6.3 * 1.1 < 126, yOf(9) + 4 < 294 - 9, 76 + 3 < 98 - 9, 28 + 4 < 42], [true, true, true, true, true, true],
    'a text of forty characters has room in either list, a name has room before its text, and the rows end over the line of the question');
});

test('the question finds an old chunk as shipped, and with the rule the four old rows say removed', () => {
  const search = drawn(endOf('search'));
  assert.deepEqual([marksOf(search), onLine(search, 294), marksOf(drawn(beatOf('search').start + 0.4)), onLine(drawn(beatOf('search').start + 0.4), 294), results(search).map((entry) => entry.text), listOf(search, 482)],
    [[[28, yOf(4) - 10, INK], [28, yOf(6) - 10, RED]], [['the question: within how many days are refunds possible', 28, INK]], [], [], ['as shipped: 10 chunks in the index, 4 from text that is gone; so is 1 of the 2 chunks found'], []],
    'a mark before the second chunk of refunds, and a red one before the fourth, which is from text that is gone');
  const part = still(beatOf('rule').start + 1.6);
  assert.deepEqual([scene(beatOf('rule').start + 1.6).ruled, listOf(part, 482), onLine(part, 76)], [5, wantedRule(5), [['as shipped', 42, INK], ['with the rule', 482, INK]]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([listOf(rule, 482), listOf(rule, 482).filter((row) => row[0] === 'removed').map((row) => [row[2], row[3]]), listOf(rule, 482).filter((row) => row[3] === DIM && row[1] === 482).map((row) => row[0]), marksOf(rule), listOf(rule, 42)],
    [wantedRule(10), [6, 7, 8, 9].map((place) => [yOf(place), GREEN]), OLD, [[28, yOf(4) - 10, INK], [28, yOf(6) - 10, RED]], wantedShipped(9, 6, true)],
    'the list of the rule has the six chunks of today with their texts, and the word removed in the rows of the four old chunks');
  const result = drawn(endOf('result'));
  assert.deepEqual([marksOf(result), marksOf(drawn(beatOf('result').start + 0.4)).length, results(result).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('result').start + 1.5)).length],
    [[[28, yOf(4) - 10, INK], [28, yOf(6) - 10, RED], [468, yOf(4) - 10, INK], [468, yOf(3) - 10, INK]], 2,
      [['as shipped: 10 chunks in the index, 4 from text that is gone; so is 1 of the 2 chunks found', RED], ['with the rule: 4 chunks removed and 6 left, and every chunk found is in the documents of today', GREEN]], 1],
    'with the rule the question finds the second and the first chunk of refunds, and both marks are white');
  assert.deepEqual([468 + 4 < 482, 468 > 126 + 37 * 6.3 * 1.1, yOf(6) - 10 + 12 <= yOf(6) + 2, TEXT], [true, true, true, { head: 76, question: 294, call: 364 }], 'a mark of the right list stands clear of the texts of the left one');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length],
    [[], [['practice: a document that could not be read keeps its chunks, and is reported', 28, AMBER]], ['practice: 1 document could not be read and keeps its chunks; as the file shipped, 2 of them were removed', AMBER], 2]);
});

test('the steps come in order: the night before, the writes of tonight, the old rows, the question, the rule, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.before, now.written, now.ruled].every(Number.isInteger) && now.before >= 0 && now.before <= 9 && now.written >= 0 && now.written <= 6 && now.ruled >= 0 && now.ruled <= 10, where);
    if (now.written > 0) assert.equal(now.before, 9, where);
    if (now.old > 0) assert.equal(now.written, 6, where);
    if (now.shippedLine > 0) assert.equal(now.old, 1, where);
    if (now.hits > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruled > 0) assert.equal(now.hits, 1, where);
    if (now.ruleHits > 0) assert.equal(now.ruled, 10, where);
    if (now.ruleLine > 0) assert.equal(now.ruleHits, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).before, scene(beatOf('start').start + 0.5).before, scene(beatOf('change').start + 0.3).written, scene(beatOf('change').start + 0.6).written, scene(beatOf('rule').start + 0.3).ruled, scene(beatOf('rule').start + 0.6).ruled],
    [0, 1, 0, 1, 0, 1], 'the first chunk and the first write are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the list as shipped holds the chunks that have come in with the
  // texts that are written so far, the list of the rule has the rows that the scene has reached, the marks stand
  // only once the question is asked, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = still(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([listOf(picture, 42), listOf(picture, 482), marksOf(picture)],
      [wantedShipped(now.before, now.written, now.old > 0), wantedRule(now.ruled), [...(now.hits > 0 ? [[28, yOf(4) - 10, INK], [28, yOf(6) - 10, RED]] : []), ...(now.ruleHits > 0 ? [[468, yOf(4) - 10, INK], [468, yOf(3) - 10, INK]] : [])]], where);
    assert.deepEqual([onLine(picture, 76).length, onLine(picture, 294).length, onLine(picture, 364).length, results(picture).length],
      [(now.before > 0 ? 1 : 0) + (now.ruled > 0 ? 1 : 0), now.hits > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W) && drawn(t).written.every((entry) => rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 60 || entry.y === 76 || (entry.y >= 98 && entry.y <= 280)).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both lists, the marks, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.before, now.written, now.old, now.shippedLine, now.hits, now.ruled, now.ruleHits, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [9, 6, 1, 1, 1, 10, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['10 chunks in the index, and 6 chunks in the documents of today', 'a row for each chunk in the index: its name and its text; a red row is a chunk of text that is gone', 'as shipped', 'with the rule', 'refunds#4', 'Refunds are possible within 60 days.',
    'Refunds are possible within 30 days.', 'removed', 'the question: within how many days are refunds possible', 'practice: a document that could not be read keeps its chunks, and is reported',
    'as shipped: 10 chunks in the index, 4 from text that is gone; so is 1 of the 2 chunks found', 'with the rule: 4 chunks removed and 6 left, and every chunk found is in the documents of today',
    'practice: 1 document could not be read and keeps its chunks; as the file shipped, 2 of them were removed', 'a chunk of text that is gone', 'found by the question', 'removed by the rule', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([listOf(last, 42), listOf(last, 482), marksOf(last)], [wantedShipped(9, 6, true), wantedRule(10), [[28, yOf(4) - 10, INK], [28, yOf(6) - 10, RED], [468, yOf(4) - 10, INK], [468, yOf(3) - 10, INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, RED], [292, 441, 4, 12, INK], [478, 442, 16, 10, GREEN], [778, 444, 18, 6, AMBER]], [['a chunk of text that is gone', 52, DIM], ['found by the question', 303, DIM], ['removed by the rule', 501, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 501 + 19 * 6.3 * 1.1 < 778, 303 + 21 * 6.3 * 1.1 < 478, 52 + 28 * 6.3 * 1.1 < 292,
    last.rects.filter((rect) => rect.y < 430).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, 4]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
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
// A text that fades in from nearly nothing to full, never back.
const fades = (frames, find, what) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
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
  const found_ = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!found_.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) found_.push({ color: item.color, x, y });
    }
  }
  return found_;
};
// Worked out here, where the canvas cannot measure and a sign is CHAR wide: the box of a run of rows of a list, 4 px
// out, from its name (or its column of words, with no lead) to the end of its longest text; and of a part of a line,
// `pad` px out.
const rowsBox = (from, to, x, lead, texts) => [x - 4, yOf(from) - 11, lead + Math.max(...texts.map((text) => text.length * CHAR)) + 8, yOf(to) - yOf(from) + 15];
const partBox = (x, y, before, text, pad) => [x + before.length * CHAR - pad, y - 11, text.length * CHAR + 2 * pad, 15];
const PLAIN = 'as shipped: 10 chunks in the index, 4 from text that is gone', ASKED = `${PLAIN}; so is 1 of the 2 chunks found`,
  RULED = 'with the rule: 4 chunks removed and 6 left, and every chunk found is in the documents of today', PRACTICED = 'practice: 1 document could not be read and keeps its chunks; as the file shipped, 2 of them were removed',
  CALL = 'practice: a document that could not be read keeps its chunks, and is reported';

test('in motion each chunk of the night before drops into its row as it fades in, one after another from the top, its name and its text together, and nothing is ringed yet', () => {
  const frames = framesOf(beatOf('start'));
  const came = expected.before.map((key) => {
    const y = yOf(SLOTS.indexOf(key));
    const name = settles(frames, (item) => item.text === key && item.x === 42 && item.y <= y && item.y >= y - DROP, y, `the name ${key}`);
    assert.ok(within(settles(frames, (item) => item.text === BEFORE[key] && item.x === 126 && item.y <= y && item.y >= y - DROP, y, `the text of ${key}`), name), `the text of ${key} drops with its name`);
    fades(frames, (item) => item.text === key && item.x === 42, `the name ${key}`);
    return name;
  });
  oneWay(came, 'the chunks, from the top');
  assert.ok(howMany(came) === 9 && within(came[0], when('start', 0.3), 0.03), 'the chunks come one after another, the first as the step begins to fill');
  assert.ok(within(settles(frames, (item) => item.text === 'as shipped' && item.y <= 76 && item.y >= 76 - DROP, 76, 'as shipped'), came[0]), 'the head of the list drops with its first chunk');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion each chunk of tonight drops into its row as it is written, one after another: its text, and for the new chunk its name too; the rows that are not written stay still', () => {
  const frames = framesOf(beatOf('change'));
  const wrote = TONIGHT.map(([key, text], j) => {
    const y = yOf(SLOTS.indexOf(key)), at = when('change', 0.4 + 2.6 * j / TONIGHT.length);
    const after = frames.filter(([t]) => t > at + 1e-6);
    const own = settles(after, (item) => item.text === text && item.x === 126 && item.y <= y && item.y >= y - DROP, y, `the text of ${key} as it is written`);
    fades(after, (item) => item.text === text && item.x === 126, `the text of ${key}`);
    if (!(key in BEFORE)) assert.ok(within(settles(after, (item) => item.text === key && item.x === 42 && item.y <= y && item.y >= y - DROP, y, `the name ${key}`), own), `the new chunk ${key} drops in, name and text`);
    assert.ok(own - at < 0.03, `${key} is written as its write comes`);
    return own;
  });
  oneWay(wrote, 'the writes');
  assert.equal(howMany(wrote), 6);
  for (const [key] of TONIGHT.filter(([key]) => key in BEFORE)) {
    const y = yOf(SLOTS.indexOf(key));
    const names = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && item.text === key && item.x === 42));
    assert.ok(names.every((item) => item && item.y === y && item.alpha === 1), `the name ${key} was there the night before and stays still as its text is written`);
  }
  for (const key of OLD) {
    const y = yOf(SLOTS.indexOf(key));
    const seen = frames.map(([, picture]) => picture.texts.filter((item) => item.alpha > 0 && (item.text === key || item.text === BEFORE[key]))).flat();
    assert.ok(seen.length === 2 * frames.length && seen.every((item) => item.y === y && item.alpha === 1), `${key} is not written and stays where it is`);
  }
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion a red ring closes on the four rows of text that is gone as they turn red; then the line as shipped rises in and a red ring closes on how many are gone', () => {
  const frames = framesOf(beatOf('shipped'));
  assert.deepEqual([resultsOf(trace, data, false)[0], resultsOf(trace, data, true)], [PLAIN, [ASKED, RULED, PRACTICED]]);
  const rows = closesOn(frames, RED, rowsBox(6, 9, 42, 84, OLD.map((key) => BEFORE[key])), 'the four rows of text that is gone');
  assert.ok(rows >= when('shipped', 0.4) && rows - when('shipped', 0.4) < 0.15, 'the ring comes as the rows turn red');
  const line = settles(frames, (item) => item.text === PLAIN, 386, 'the line as shipped', true, 0.6);
  const ring = closesOn(frames, RED, partBox(X_NOTE, 386, 'as shipped: 10 chunks in the index, ', '4 from text that is gone', 2), 'how many are gone');
  assert.ok(rows + 0.5 < line && line + 0.5 < ring, 'the rows, then the line, then the ring on the line once it is in place');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the marks of the question grow down from their tops together as the question rises in; then a ring closes on each chunk it finds in turn, red on the one from text that is gone, and a red ring on what that comes to', () => {
  const frames = framesOf(beatOf('search'));
  const marks = [[4, INK], [6, RED]].map(([place, color]) => growing(frames, (rect) => rect.color === color && rect.x === 28 && rect.w === 4 && within(rect.y, yOf(place) - 10, 1e-9), (rect) => rect.h, 12, `the mark before ${SLOTS[place]}`));
  assert.ok(within(marks[0][0], marks[1][0]) && within(marks[0][0], when('search', 0.5), 0.03), 'the two marks grow together, as the question is asked');
  assert.ok(within(settles(frames, (item) => item.text === 'the question: within how many days are refunds possible', 294, 'the question', true, 0.6), marks[0][0]), 'the question rises in with its marks');
  const found_ = [[4, INK, 'Refunds are possible within 30 days.'], [6, RED, 'Refunds are possible within 60 days.']].map(([place, color, text]) => closesOn(frames, color, rowsBox(place, place, 42, 84, [text]), `the row of ${SLOTS[place]}`));
  assert.ok(found_[0] > marks[0][1] && found_[1] > found_[0], 'one found chunk after the other, once the marks are whole');
  const told = closesOn(frames, RED, partBox(X_NOTE, 386, `${PLAIN}; `, 'so is 1 of the 2 chunks found', 2), 'what the old chunk found comes to');
  assert.ok(told > found_[1], 'and then what it comes to');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('in motion each row of the list with the rule drops in as it fades in, one after another from the top, and a green ring closes on the four rows that say removed once the last row is in', () => {
  const frames = framesOf(beatOf('rule'));
  const came = SLOTS.map((key, place) => {
    const y = yOf(place), text = key in NOW ? NOW[key] : 'removed';
    const name = settles(frames, (item) => item.text === key && item.x === 482 && item.y <= y && item.y >= y - DROP, y, `the name ${key} with the rule`);
    assert.ok(within(settles(frames, (item) => item.text === text && item.x === 566 && item.y <= y && item.y >= y - DROP, y, `${text} with the rule`), name), `the text of ${key} drops with its name`);
    fades(frames, (item) => item.text === key && item.x === 482, `the name ${key} with the rule`);
    return name;
  });
  oneWay(came, 'the rows, from the top');
  assert.ok(howMany(came) === 10 && within(came[0], when('rule', 0.4), 0.03), 'the rows come one after another');
  assert.ok(within(settles(frames, (item) => item.text === 'with the rule' && item.y <= 76 && item.y >= 76 - DROP, 76, 'with the rule'), came[0]), 'the head of the list drops with its first row');
  const ring = closesOn(frames, GREEN, rowsBox(6, 9, 566, 0, ['removed']), 'the rows that say removed');
  assert.ok(ring >= came[9] + 0.35 - 0.03, 'the ring comes once the last row is in place');
  assert.equal(ringsOf(frames).length, 1, 'one ring in this step');
});

test('in motion the marks with the rule grow down from their tops together and a ring closes on each chunk found in turn; then the line of the rule rises in and green rings close on what is removed and left, and on every chunk found being of today', () => {
  const frames = framesOf(beatOf('result'));
  const marks = [4, 3].map((place) => growing(frames, (rect) => rect.color === INK && rect.x === 468 && rect.w === 4 && within(rect.y, yOf(place) - 10, 1e-9), (rect) => rect.h, 12, `the mark before ${SLOTS[place]} with the rule`));
  assert.ok(within(marks[0][0], marks[1][0]) && within(marks[0][0], when('result', 0.5), 0.03), 'the two marks grow together');
  assert.ok(frames.every(([, picture]) => picture.rects.filter((rect) => rect.x === 28 && rect.w === 4).every((rect) => rect.h === 12)), 'the marks as shipped stay whole');
  const found_ = [[4, 'Refunds are possible within 30 days.'], [3, 'Refunds are for annual plans.']].map(([place, text]) => closesOn(frames, INK, rowsBox(place, place, 482, 84, [text]), `the row of ${SLOTS[place]} with the rule`));
  assert.ok(found_[0] > marks[0][1] && found_[1] > found_[0], 'one found chunk after the other, once the marks are whole');
  const line = settles(frames, (item) => item.text === RULED, 404, 'the line of the rule', true, 0.6);
  const left = closesOn(frames, GREEN, partBox(X_NOTE, 404, 'with the rule: ', '4 chunks removed and 6 left', 2), 'what is removed and left');
  const today = closesOn(frames, GREEN, partBox(X_NOTE, 404, 'with the rule: 4 chunks removed and 6 left, and ', 'every chunk found is in the documents of today', 2), 'every chunk found being of today');
  assert.ok(found_[1] < line && line + 0.5 < left && left < today, 'the found chunks, then the line, then its two rings in turn');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion the line of the practice rises in and an amber ring closes on what the answer does; then its result rises in and an amber ring closes on what the file as it shipped did', () => {
  const frames = framesOf(beatOf('practice'));
  const call = settles(frames, (item) => item.text === CALL, TEXT.call, 'the line of the practice', true, 0.6);
  const keeps = closesOn(frames, AMBER, partBox(X_NOTE, TEXT.call, 'practice: a document that could not be read ', 'keeps its chunks, and is reported', 2), 'what the answer does');
  const result = settles(frames, (item) => item.text === PRACTICED, 422, 'the result of the practice', true, 0.6);
  const shipped = closesOn(frames, AMBER, partBox(X_NOTE, 422, 'practice: 1 document could not be read and keeps its chunks; ', 'as the file shipped, 2 of them were removed', 2), 'what the file as it shipped did');
  assert.ok(call + 0.5 < keeps && keeps < result && result + 0.5 < shipped, 'each line, then its ring');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.before, ...motion.written, motion.marks, ...motion.ruled, motion.ruleMarks, ...Object.values(motion.texts)];
    assert.ok(values.length === 9 + 6 + 1 + 10 + 1 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other documents too every step ends on the picture at rest, and rows of text that is gone that are apart are ringed apart', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const shrunk = other({ now: { ...data.now, exports: data.before.exports.slice(0, 1) } });
  const inputs = [shrunk, other({ now: data.before }), other({ before: {}, now: {} }), other({ now: {} }), other({ question: 'zebra' }),
    other({ now: { ...data.now, exports: [...data.now.exports, 'A very long chunk of text that will not fit into one row of the picture at all.'] } }),
    other({ practice: { index: data.practice.index, tonight: { ...data.practice.tonight, exports: ['An export has up to 10,000 rows.'] } } })];
  for (const given of inputs) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  // When exports keeps one chunk of two, its second is from text that is gone too, four rows above the others.
  const frames = framesOf(shrunk.line.beats.find((beat) => beat.kind === 'shipped'), shrunk.of);
  assert.deepEqual(oldOf(shrunk.given, shrunk.traced.shipped.keys), ['exports#2', 'refunds#4', 'refunds#5', 'trials#1', 'trials#2']);
  const apart = closesOn(frames, RED, rowsBox(1, 1, 42, 84, ['Exports are made as CSV files.']), 'the second chunk of exports');
  const together = closesOn(frames, RED, rowsBox(5, 8, 42, 84, OLD.map((key) => BEFORE[key])), 'the four rows below');
  assert.ok(within(apart, together), 'both runs are ringed at once');
  // A run is ringed to the end of its longest text, wherever in the run that text is: here the last, cut short.
  const longer = other({ before: { ...data.before, trials: ['A trial lasts 14 days.', 'A trial needs no card and has no fee at all.'] } });
  const texts = ['refunds#4', 'refunds#5', 'trials#1', 'trials#2'].map((key) => shown(built(longer.given, false).index.get(key)));
  assert.deepEqual(texts.map((text) => text.length), [36, 32, 22, 40]);
  closesOn(framesOf(longer.line.beats.find((beat) => beat.kind === 'shipped'), longer.of), RED, rowsBox(6, 9, 42, 84, texts), 'the four rows, to the end of the longest text');
  const rule = framesOf(shrunk.line.beats.find((beat) => beat.kind === 'rule'), shrunk.of);
  assert.ok(within(closesOn(rule, GREEN, rowsBox(1, 1, 566, 0, ['removed']), 'removed, for the second chunk of exports'), closesOn(rule, GREEN, rowsBox(5, 8, 566, 0, ['removed']), 'removed, below')), 'and so are the two runs of removed');
});
