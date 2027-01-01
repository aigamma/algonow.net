// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byPlace, byName, top, joined, verdict, misread, half, lowest, oldName, taught, slotX, bandTop, X_NOTE, BANDS, ROOM, W, H, STEP_MS, CHAR, widthOf } from '../scenarios/keep-the-class-names-with-a-soft-label/visuals/classNamesModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/keep-the-class-names-with-a-soft-label/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('rows.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('reading.json'), 'utf8'));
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
// A context that writes down what is drawn: texts, filled boxes and rings around boxes, and apart from them the boxes
// that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals: the model and this file work a place out in other ways, and they agree to far more than that.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the five classes of the training code, and for each row its text, the names that it has, its shares, the place among the classes of the training code that each of its names has, and what it teaches by place and by name.
const CLASSES = ['account', 'billing', 'other', 'returns', 'shipping'];
const FOUR = ['account', 'billing', 'other', 'shipping'];
const ROWS = [{ text: 'where is my parcel', names: FOUR, shares: [0.02, 0.03, 0.05, 0.9], at: [0, 1, 2, 4], shipped: 'returns 0.90', rule: 'shipping 0.90' }, { text: 'I was charged twice', names: FOUR, shares: [0.04, 0.9, 0.04, 0.02], at: [0, 1, 2, 4], shipped: 'billing 0.90', rule: 'billing 0.90' },
  { text: 'I want to send the shoes back', names: CLASSES, shares: [0.02, 0.03, 0.05, 0.8, 0.1], at: [0, 1, 2, 3, 4], shipped: 'returns 0.80', rule: 'returns 0.80' },
  { text: 'I cannot log in', names: ['shipping', 'account', 'returns', 'other', 'billing'], shares: [0.02, 0.85, 0.01, 0.08, 0.04], at: [4, 0, 3, 2, 1], shipped: 'billing 0.85', rule: 'account 0.85' }];
// Places in the picture, worked out here. The places of the five classes begin at 300 and stand 112 apart. The band of a row begins 92 down for the first row and 58 further for each row after it; in a band the text and the names stand 12 down, the shares as the row wrote
// them 18 down, what the row teaches as shipped 28 down, the shares by name 34 down, and what the row teaches with the rule 44 down. A share of one is a bar 100 wide and 8 high. The marks of the rows that are read wrong are 8 wide and high, at 14, 20 down in their band.
const SLOT = (place) => 300 + 112 * place;
const BAND = (row) => 92 + 58 * row;
const TITLE = 'rows that teach another class than the teacher named: 2 of 4 by place, 0 by name';
const SECOND = 'a row has the names of its classes and a share for each; the training code has its own list, in its own order';
const PRACTICE = 'practice: "the app keeps crashing" still says misc for other; as shipped the row is refused';
const PRACTICE_ANSWER = 'practice: with the answer it teaches other 0.70';
const OLD_LINE = 'as shipped: another class than the teacher named in 2 of 4 rows, and no row adds up to less than 1.00';
const NEW_LINE = 'with the rule: the class that the teacher named in 4 of 4 rows';
const PRACTICE_LINE = 'practice: an old name of a class is read under its new name';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the bands, with the line of the classes above them, and every box above the key, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, four(entry.x), entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [four(rect.x), four(rect.y), four(rect.w), four(rect.h), rect.color, four(rect.alpha)]);
// What the texts of the bands must be for a state of the scene, in the order in which they are drawn: the classes of the training code; for each row that is there its text and its names, and what it teaches as shipped once it is read by place; then what each row teaches
// with the rule once all its shares have arrived.
const wantedTable = (now) => [['the training code:', 28, 78, DIM, 1], ...CLASSES.map((name, place) => [name, SLOT(place), 78, INK, 1]),
  ...ROWS.slice(0, now.shown ?? 0).flatMap((row, place) => [[row.text, 28, BAND(place) + 12, INK, 1], ...row.names.map((name, slot) => [name, SLOT(slot), BAND(place) + 12, DIM, 1]), ...(place < (now.read ?? 0) ? [[`as shipped: ${row.shipped}`, 28, BAND(place) + 28, RED, 1]] : [])]),
  ...ROWS.flatMap((row, place) => (((now.moved ?? [])[place] ?? 0) >= 1 ? [[`the rule: ${row.rule}`, 28, BAND(place) + 44, GREEN, 1]] : []))];
// What the boxes must be: for each row that is there its shares as it wrote them, red once the row is read by place; the marks of the first and the last row; and for each row that is on its way its shares in green, each as far as it has come from its place to the place of
// its name.
const wantedBoxes = (now) => [...ROWS.slice(0, now.shown ?? 0).flatMap((row, place) => row.shares.map((share, slot) => [SLOT(slot), BAND(place) + 18, 100 * share, 8, place < (now.read ?? 0) ? RED : TRACK, 1])),
  ...((now.marks ?? 0) > 0 ? [[14, 112, 8, 8, RED, now.marks], [14, 286, 8, 8, RED, now.marks]] : []),
  ...ROWS.flatMap((row, place) => { const gone = (now.moved ?? [])[place] ?? 0; return gone > 0 ? row.shares.map((share, slot) => [SLOT(slot) + (SLOT(row.at[slot]) - SLOT(slot)) * gone, BAND(place) + 34, 100 * share, 8, GREEN, 1]) : []; })].map((box) => box.map(four));
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What a function gives, or the name of its error, as the fixture has it.
const tried = (run) => { try { return run(); } catch (error) { return { error: error.name }; } };
const said = (run) => { try { return run(); } catch (error) { return `${error.name}: ${error.message}`; } };
const rowOf = (classes, shares) => ({ classes, shares });
// The second calculation of a target by name: for each class of the training code, walk through the row and look for its name.
const searched = (names, shares, classes) => classes.map((wanted) => { let found = 0; names.forEach((name, place) => { if (name === wanted) found = shares[place]; }); return found; });

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.classes, data.rows.map((row) => [row.text, row.classes, row.shares]), data.practice, trace.rows.map((row) => row.told), trace.rows.map((row) => row.shipped.top), trace.rows.map((row) => row.rule.top), trace.rows.map((row) => row.shipped.sum), trace.wrong, trace.fixed,
    trace.practice.shipped, trace.practice.answer],
    [CLASSES, ROWS.map((row) => [row.text, row.names, row.shares]), { renamed: { misc: 'other' }, row: { text: 'the app keeps crashing', classes: ['account', 'billing', 'misc', 'shipping'], shares: [0.1, 0.05, 0.7, 0.15] } },
      [['shipping', 0.9], ['billing', 0.9], ['returns', 0.8], ['account', 0.85]], [['returns', 0.9], ['billing', 0.9], ['returns', 0.8], ['billing', 0.85]], [['shipping', 0.9], ['billing', 0.9], ['returns', 0.8], ['account', 0.85]], [1, 1, 1, 1], 2, 4, { error: 'ValueError' },
      { target: [0.1, 0.05, 0.7, 0, 0.15], top: ['other', 0.7] }]);
  // The lesson once more, by hand. The parcel has 0.90 as its fourth share, and the fourth class of the training code is returns, where the row says shipping. The login has 0.85 as its second share, and the second class of the training code is billing, where the row says
  // account. The two other rows have their largest share at a place where the training code has the same name.
  assert.deepEqual([CLASSES[3], FOUR[3], CLASSES[1], ROWS[3].names[1], CLASSES[ROWS[1].shares.indexOf(0.9)], FOUR[ROWS[1].shares.indexOf(0.9)], CLASSES[ROWS[2].shares.indexOf(0.8)], ROWS.map((row) => searched(row.names, row.shares, CLASSES)),
    ROWS.map((row) => row.at.map((place) => CLASSES[place])), ROWS.map((row) => Math.round(row.shares.reduce((total, share) => total + share, 0) * 1e9) / 1e9)],
    ['returns', 'shipping', 'billing', 'account', 'billing', 'billing', 'returns', trace.rows.map((row) => row.rule.target), ROWS.map((row) => row.names), [1, 1, 1, 1]]);

  // The port of the functions, against what Python gives: 21 rows made by hand, each read by place, by name, and by both versions of the practice variation, with the name of the error where there is one; 7 calls of top; and 40 seeded rows with their classes in a seeded
  // order, of which some are left out or still have an old name.
  for (const [[names, shares, classes], place, name, starter, answer] of python['by hand']) {
    assert.deepEqual([tried(() => byPlace(rowOf(names, shares), classes)), tried(() => byName(rowOf(names, shares), classes)), tried(() => byName(rowOf(names, shares), classes, {})), tried(() => byName(rowOf(names, shares), classes, { misc: 'other' }))], [place, name, starter, answer],
      JSON.stringify([names, shares, classes]));
  }
  for (const [given, found] of python.tops) assert.deepEqual(tried(() => top(...given)), found, JSON.stringify(given));
  for (const [names, shares, place, name, starter, answer] of python.seeded) {
    assert.deepEqual([tried(() => byPlace(rowOf(names, shares), CLASSES)), tried(() => byName(rowOf(names, shares), CLASSES)), tried(() => byName(rowOf(names, shares), CLASSES)), tried(() => byName(rowOf(names, shares), CLASSES, { misc: 'other' }))], [place, name, starter, answer],
      JSON.stringify(names));
    if (!names.includes('misc')) assert.deepEqual(byName(rowOf(names, shares), CLASSES), searched(names, shares, CLASSES), 'the second calculation agrees');
  }
  assert.deepEqual([python['by hand'].length, python.tops.length, python.seeded.length, python.seeded.filter((row) => row[3].error === 'ValueError').length, python.seeded.filter((row) => row[5].error === 'ValueError').length], [21, 7, 40, 9, 0]);

  // The same functions, against what they must give, worked out by hand, and what their errors say.
  const kept = rowOf(['shipping', 'account'], [0.25, 0.75]);
  assert.deepEqual([byPlace(kept, CLASSES), byName(kept, CLASSES), kept, byPlace(rowOf(['x'], [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), CLASSES), byPlace(rowOf([], []), CLASSES), byPlace(rowOf(['a', 'b'], [0.25, 0.75]), ['billing', 'account', 'billing']), byName(rowOf([], []), CLASSES),
    byName(rowOf(['b'], [1]), ['a', 'b', 'c']), byName(rowOf(['misc', 'billing'], [0.7, 0.3]), CLASSES, { misc: 'other' }), byName(rowOf(['old'], [1]), ['new'], { old: 'new' }), byName(rowOf(['toString'], [1]), ['toString'], {}), top([0.2, 0.5, 0.3], ['a', 'b', 'c']), top([0.5, 0.5], ['a', 'b']),
    top([0, 0, 0], ['a', 'b', 'c']), top([0.3, 0.1, 0.6], ['a', 'b', 'c', 'd']), byPlace(rowOf(FOUR, ROWS[0].shares), CLASSES) !== ROWS[0].shares],
    [[0.25, 0.75, 0, 0, 0], [0.75, 0, 0, 0, 0.25], rowOf(['shipping', 'account'], [0.25, 0.75]), [0.1, 0.2, 0.3, 0.4, 0.5], [0, 0, 0, 0, 0], [0.25, 0.75, 0.25], [0, 0, 0, 0, 0], [0, 1, 0], [0, 0.3, 0.7, 0, 0], [1], [1], ['b', 0.5], ['a', 0.5], ['a', 0], ['c', 0.6], true],
    'by place the first share goes to the first class of the training code and a share past the last class is dropped; by name a share goes to the class of its name, a class that the row does not have gets nothing, and an old name is read as its new one; of two equal shares '
      + 'the first is named, and the row is left as it was');
  assert.deepEqual([said(() => byName(rowOf(['billing', 'spam'], [0.6, 0.4]), CLASSES)), said(() => byName(rowOf(['spam', 'billing', 'eggs'], [0.2, 0.5]), CLASSES)), said(() => byName(rowOf(['billing', 'billing'], [0.6, 0.4]), CLASSES)), said(() => byName(rowOf(['billing'], [0.6, 0.4]), CLASSES)),
    said(() => byName(rowOf(['billing', 'spam'], [0.6]), CLASSES)), said(() => byName(rowOf(['account', 'misc'], [0.5, 0.5]), CLASSES)), said(() => byName(rowOf(['misc', 'other'], [0.5, 0.5]), CLASSES, { misc: 'other' })),
    said(() => byName(rowOf(['other', 'misc'], [0.5, 0.5]), CLASSES, { misc: 'other' })), said(() => byName(rowOf(['misc'], [1]), ['account', 'billing'], { misc: 'other' })), said(() => byName(rowOf(['spam', 'spam'], [0.5, 0.5]), CLASSES)), said(() => byName(rowOf([], [0.5]), CLASSES)),
    said(() => byName(rowOf(['other'], []), CLASSES)), said(() => top([], [])), said(() => top([0.2, 0.9], ['a'])), said(() => byName(rowOf(['Billing'], [1]), CLASSES)), said(() => byName(rowOf(['toString'], [1]), CLASSES)), said(() => top([0.2, 0.1, 0.9], ['a']))],
    ['ValueError: the row names the class spam, which the training code lacks', 'ValueError: the row names the class spam, which the training code lacks', 'ValueError: the row names the class billing twice', 'ValueError: the row has a name or a share too many',
      'ValueError: the row has a name or a share too many', 'ValueError: the row names the class misc, which the training code lacks', 'ValueError: the row names the class other twice', 'ValueError: the row names the class other twice',
      'ValueError: the row names the class other, which the training code lacks', 'ValueError: the row names the class spam, which the training code lacks', 'ValueError: the row has a name or a share too many', 'ValueError: the row has a name or a share too many', 'ValueError: no shares',
      'IndexError: no class 1 among 1', 'ValueError: the row names the class Billing, which the training code lacks', 'ValueError: the row names the class toString, which the training code lacks', 'IndexError: no class 2 among 1'],
    'a name that the training code lacks is refused where it stands, before a name or a share too many is found at the end; a class under both of its names is named twice; and a name is not a class because the language has something of that name');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), verdict(['returns', 0.9]), verdict(['other', 0.7]), verdict(['a', 1]), verdict(['b', 0.125]), misread(trace), half(trace), half({ rows: [1, 2, 3] }), half({ rows: [1, 2] }), lowest(trace),
    lowest({ rows: [{ shipped: { sum: 1 } }, { shipped: { sum: 0.75 } }] }), oldName(trace), taught(trace, 'shipped', 0, 2), taught(trace, 'rule', 3, 4), taught(trace, 'rule', 2, 2), [0, 1, 4].map(slotX), [0, 1, 3].map(bandTop), X_NOTE, BANDS, ROOM],
    ['', 'a', 'a and b', 'a, b and c', 'returns 0.90', 'other 0.70', 'a 1.00', 'b 0.13', [0, 3], 2, 2, 1, 1, 0.75, 'misc for other', '"where is my parcel" teaches returns 0.90 and "I was charged twice" teaches billing 0.90', '"I cannot log in" teaches account 0.85', '', [300, 412, 748],
      [92, 150, 266], 28, { top: 92, high: 58, text: 12, shipped: 28, rule: 44, names: 12, old: 18, fresh: 34, bar: 8, wide: 100, left: 300, pitch: 112, head: 78, mark: 14, markTop: 20, markSize: 8 }, { classes: [2, 5], name: 8, rows: [2, 4], text: 36 }],
    'the first and the last row are read wrong by place; of four rows two are read by name in the first step and of three rows two; and the fifth class stands at 748');

  // Inputs that the picture refuses, each with the name of its error.
  const rows = (changes) => ({ rows: data.rows.map((row, place) => ({ ...row, ...(changes[place] ?? {}) })) });
  const practiced = (row, renamed = { misc: 'other' }) => ({ practice: { renamed, row: { text: 'the app keeps crashing', classes: ['account', 'billing', 'misc', 'shipping'], shares: [0.1, 0.05, 0.7, 0.15], ...row } } });
  const CLASSES_ = '2 to 5 classes, each once, with names of 8 characters at most without a space';
  const ROWS_ = '2 to 4 rows and one for the practice variation, each with a text of 36 characters at most, a name for every share, no more names than the training code has classes, and shares that add up to one at most';
  const STORY_ = 'the picture tells of a row with one old name, which the worked example refuses and the answer reads';
  for (const [changed, name, message] of [[{ classes: ['billing'] }, 'ValueError', CLASSES_], [{ classes: [...CLASSES, 'spam'] }, 'ValueError', CLASSES_], [{ classes: ['account', 'billing', 'other', 'returns', 'shipments'] }, 'ValueError', CLASSES_],
    [{ classes: ['account', 'billing', 'other', 're turns', 'shipping'] }, 'ValueError', CLASSES_], [{ classes: ['account', 'billing', 'other', '', 'shipping'] }, 'ValueError', CLASSES_], [{ classes: ['account', 'billing', 'other', 'billing', 'shipping'] }, 'ValueError', CLASSES_],
    [{ classes: ['account', 'billing', 'other', 7, 'shipping'] }, 'ValueError', CLASSES_], [{ classes: [] }, 'ValueError', CLASSES_], [{ rows: data.rows.slice(0, 1) }, 'ValueError', ROWS_], [{ rows: [...data.rows, data.rows[0]] }, 'ValueError', ROWS_], [{ rows: [] }, 'ValueError', ROWS_],
    [rows({ 1: { text: 'x'.repeat(37) } }), 'ValueError', ROWS_], [rows({ 1: { text: '' } }), 'ValueError', ROWS_], [rows({ 1: { text: 7 } }), 'ValueError', ROWS_], [rows({ 1: { classes: [], shares: [] } }), 'ValueError', ROWS_],
    [rows({ 1: { classes: [...CLASSES, 'spam'], shares: [0.1, 0.1, 0.1, 0.1, 0.1, 0.5] } }), 'ValueError', ROWS_], [rows({ 1: { shares: [0.04, 0.9, 0.04] } }), 'ValueError', ROWS_], [rows({ 1: { shares: [0.04, 0.9, 0.04, 0.01, 0.01] } }), 'ValueError', ROWS_],
    [rows({ 1: { shares: [0.04, 1.2, 0.04, 0.02] } }), 'ValueError', ROWS_], [rows({ 1: { shares: [0.04, -0.1, 0.04, 0.02] } }), 'ValueError', ROWS_], [rows({ 1: { shares: [0.04, '0.9', 0.04, 0.02] } }), 'ValueError', ROWS_], [rows({ 1: { shares: [0.4, 0.9, 0.04, 0.02] } }), 'ValueError', ROWS_], [rows({ 1: { classes: ['billing'], shares: ['1'] } }), 'ValueError', ROWS_], [rows({ 1: { classes: ['billing'], shares: [true] } }), 'ValueError', ROWS_],
    [rows({ 1: { classes: ['account', 'billing', 'ot her', 'shipping'] } }), 'ValueError', ROWS_], [rows({ 1: { classes: ['account', 'billing', 'everything', 'shipping'] } }), 'ValueError', ROWS_], [rows({ 3: { classes: ['account', 'billing', 'other', 'returns', ''] } }), 'ValueError', ROWS_],
    [practiced({ text: 'x'.repeat(37) }), 'ValueError', ROWS_], [practiced({ shares: [0.1, 0.05, 0.7] }), 'ValueError', ROWS_], [practiced({ shares: [0.1, 0.05, 0.9, 0.15] }), 'ValueError', ROWS_], [practiced({ classes: [], shares: [] }), 'ValueError', ROWS_],
    [rows({ 1: { classes: ['account', 'billing', 'spam', 'shipping'] } }), 'ValueError', 'the row names the class spam, which the training code lacks'], [rows({ 1: { classes: ['account', 'billing', 'billing', 'shipping'] } }), 'ValueError', 'the row names the class billing twice'],
    [rows({ 0: { classes: ['account', 'billing', 'misc', 'shipping'] } }), 'ValueError', 'the row names the class misc, which the training code lacks'], [practiced({ classes: ['account', 'billing', 'other', 'shipping'] }), 'ValueError', STORY_],
    [practiced({ classes: ['account', 'billing', 'spam', 'shipping'] }), 'ValueError', STORY_], [practiced({}, {}), 'ValueError', STORY_], [practiced({ classes: ['account', 'billing', 'other', 'shipping'] }, { other: 'returns' }), 'ValueError', STORY_], [practiced({ classes: ['account', 'billing', 'misc', 'old'] }, { misc: 'other', old: 'returns' }), 'ValueError', STORY_],
    [practiced({ classes: ['account', 'spam', 'misc', 'shipping'] }), 'ValueError', 'the row names the class spam, which the training code lacks'], [practiced({}, { misc: 'general' }), 'ValueError', 'the row names the class general, which the training code lacks'],
    [practiced({ classes: ['account', 'other', 'misc', 'shipping'] }), 'ValueError', 'the row names the class other twice'], [{ classes: ['billing'], rows: [] }, 'ValueError', CLASSES_], [{ rows: [], ...practiced({ classes: ['account', 'billing', 'other', 'shipping'] }) }, 'ValueError', ROWS_],
    [{ ...rows({ 1: { classes: ['account', 'billing', 'spam', 'shipping'] } }), ...practiced({ classes: ['account', 'billing', 'other', 'shipping'] }) }, 'ValueError', 'the row names the class spam, which the training code lacks']]) {
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 160));
  }

  // Other inputs, on which the words fall another way, and what stands at the edge of the room.
  const two = other({ classes: ['spam', 'ham'], rows: [{ text: 'win a prize now', classes: ['ham', 'spam'], shares: [0.1, 0.9] }, { text: 'lunch at noon?', classes: ['spam', 'ham'], shares: [0.2, 0.8] }],
    practice: { renamed: { junk: 'spam' }, row: { text: 'cheap pills', classes: ['junk', 'ham'], shares: [0.75, 0.25] } } });
  const ties = other({ classes: ['a', 'b', 'c'], rows: [{ text: 'one', classes: ['b', 'a'], shares: [0.5, 0.5] }, { text: 'two', classes: ['c'], shares: [0.4] }, { text: 'three', classes: ['a', 'b', 'c'], shares: [0.2, 0.3, 0.5] }],
    practice: { renamed: { z: 'c' }, row: { text: 'four', classes: ['z'], shares: [1] } } });
  const faces = Array.from({ length: 5 }, (unused, place) => String.fromCodePoint(0x1f600 + place).repeat(8));
  const long = 'm'.repeat(36);
  const wide = other({ classes: faces, rows: [0, 1, 2, 3].map((place) => ({ text: long, classes: [faces[4], faces[3], faces[2], faces[1], faces[0]], shares: [1, 0, 0, 0, 0] })),
    practice: { renamed: { [String.fromCodePoint(0x1f680).repeat(8)]: faces[4] }, row: { text: long, classes: [String.fromCodePoint(0x1f680).repeat(8)], shares: [1] } } });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced.rows.map((row) => [row.told, row.shipped.top, row.rule.top, row.shipped.target, row.rule.target]), two.traced.wrong, two.traced.fixed, two.traced.practice.shipped, two.traced.practice.answer, misread(two.traced), half(two.traced), lines(two),
    two.line.beats.map((beat) => beat.caption), table(end(two)).map((entry) => entry[0]), boxes(end(two)), [1.1, 1.75].map((seconds) => two.of(two.line.beats[3].start + seconds).moved.map(four)), [1.1, 1.75].map((seconds) => two.of(two.line.beats[4].start + seconds).moved.map(four)),
    [0.5, 1.6, 1.7].map((seconds) => two.of(seconds).shown), [0.5, 1.6, 1.7].map((seconds) => two.of(two.line.beats[1].start + seconds).read)],
    [[[['spam', 0.9], ['ham', 0.9], ['spam', 0.9], [0.1, 0.9], [0.9, 0.1]], [['ham', 0.8], ['ham', 0.8], ['ham', 0.8], [0.2, 0.8], [0.2, 0.8]]], 1, 2, { error: 'ValueError' }, { target: [0.75, 0.25], top: ['spam', 0.75] }, [0], 1,
      ['rows that teach another class than the teacher named: 1 of 2 by place, 0 by name', 'practice: "cheap pills" still says junk for spam; as shipped the row is refused', 'practice: with the answer it teaches spam 0.75',
        'as shipped: another class than the teacher named in 1 of 2 rows, and no row adds up to less than 1.00', 'with the rule: the class that the teacher named in 2 of 2 rows', PRACTICE_LINE],
      ['2 rows that a teacher wrote: a text, the names of its classes, and a share for each name. The training code has 2 classes of its own, in its own order: spam and ham.',
        'As shipped the training code takes the shares by place: the first share for its first class, and so on, whatever name the row has for it. "win a prize now" teaches ham 0.90 and "lunch at noon?" teaches ham 0.80.',
        'That is another class than the teacher named, in 1 of 2 rows: "win a prize now", where the teacher named spam. No row adds up to less than 1.00, so no sum shows it.',
        'The rule takes each share by its name. "win a prize now" teaches spam 0.90. A class that the row does not have gets nothing.', 'The same for the rest: "lunch at noon?" teaches ham 0.80. The order in which a row was written does not matter any more.',
        'Read by place: another class than the teacher named, in 1 of 2 rows. Read by name: the class that the teacher named, in 2 of 2, and a name that the training code lacks is refused in place of being read as something else.',
        'Practice variation: the row "cheap pills" still says junk for spam. As shipped it is refused; with the answer, which reads an old name under its new one, it teaches spam 0.75.'],
      ['the training code:', 'spam', 'ham', 'win a prize now', 'ham', 'spam', 'as shipped: ham 0.90', 'lunch at noon?', 'spam', 'ham', 'as shipped: ham 0.80', 'the rule: spam 0.90', 'the rule: ham 0.80'],
      [[300, 110, 10, 8, RED, 1], [412, 110, 90, 8, RED, 1], [300, 168, 20, 8, RED, 1], [412, 168, 80, 8, RED, 1], [14, 112, 8, 8, RED, 1], [412, 126, 10, 8, GREEN, 1], [300, 126, 90, 8, GREEN, 1], [300, 184, 20, 8, GREEN, 1], [412, 184, 80, 8, GREEN, 1]],
      [[0.5, 0], [1, 0]], [[1, 0.5], [1, 1]], [1, 1, 2], [1, 1, 2]],
    'with two classes and two rows the first row is read by name in the first step and the second in the second; the two bars of the row that is read wrong change places');
  assert.deepEqual([ties.traced.rows.map((row) => [row.told, row.shipped.top, row.rule.top]), ties.traced.wrong, ties.traced.fixed, ties.traced.rows[1].shipped, ties.traced.rows[1].rule.target, lowest(ties.traced), misread(ties.traced), half(ties.traced), lines(ties)[0], lines(ties)[3],
    lines(ties)[4], ties.line.beats[2].caption, boxes(end(ties)).filter((box) => box[4] === RED && box[2] === 8 && box[0] === 14).map((box) => box[1]), [0.5, 1.2, 1.3, 2.0, 2.1].map((seconds) => ties.of(seconds).shown), ties.of(ties.line.beats[3].start + 3.5).moved.map(four),
    ties.of(ties.line.beats[4].start + 1.1).moved.map(four)],
    [[[['b', 0.5], ['a', 0.5], ['a', 0.5]], [['c', 0.4], ['a', 0.4], ['c', 0.4]], [['c', 0.5], ['c', 0.5], ['c', 0.5]]], 2, 2, { target: [0.4, 0, 0], top: ['a', 0.4], sum: 0.4 }, [0, 0, 0.4], 0.4, [0, 1], 2,
      'rows that teach another class than the teacher named: 2 of 3 by place, 1 by name', 'as shipped: another class than the teacher named in 2 of 3 rows, and no row adds up to less than 0.40', 'with the rule: the class that the teacher named in 2 of 3 rows',
      'That is another class than the teacher named, in 2 of 3 rows: "one", where the teacher named b and "two", where the teacher named c. No row adds up to less than 0.40, so no sum shows it.', [112, 170], [1, 1, 2, 2, 3], [1, 1, 0], [1, 1, 0.5]],
    'a row whose two largest shares are equal teaches the first of them, which is another class once the shares stand in the order of the training code: by name 2 of 3 rows teach what the teacher named; and a row whose shares add up to 0.40 is told as that');
  // Shares that do not add up to one: the sum of a row is kept to nine places, so that 0.1 and 0.7, which a computer adds up to a little less than 0.8, are told as 0.8.
  const sums = other({ classes: ['a', 'b', 'c'], rows: [{ text: 'p', classes: ['a', 'b'], shares: [0.1, 0.7] }, { text: 'q', classes: ['b', 'c'], shares: [0.25, 0.5] }], practice: { renamed: { z: 'c' }, row: { text: 'r', classes: ['z'], shares: [1] } } });
  assert.deepEqual([sums.traced.rows.map((row) => row.shipped.sum), 0.1 + 0.7 === 0.8, 0.1 + 0.7 < 0.8, lowest(sums.traced), sums.traced.rows.map((row) => [row.told, row.shipped.top, row.rule.top]), sums.traced.wrong, sums.traced.fixed, lines(sums)[3], sums.line.beats[2].caption],
    [[0.8, 0.75], false, true, 0.75, [[['b', 0.7], ['b', 0.7], ['b', 0.7]], [['c', 0.5], ['b', 0.5], ['c', 0.5]]], 1, 2, 'as shipped: another class than the teacher named in 1 of 2 rows, and no row adds up to less than 0.75',
      'That is another class than the teacher named, in 1 of 2 rows: "q", where the teacher named c. No row adds up to less than 0.75, so no sum shows it.']);
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.wrong, wide.traced.fixed, wide.traced.rows[0].shipped.top, wide.traced.rows[0].rule.top, [...faces[0]].length, faces[0].length, Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.map(rightOf))),
    textsAt(lastWide, 342)[0][0], boxes(lastWide).filter((box) => box[4] === GREEN).map((box) => [box[0], box[2]]).slice(0, 5), boxes(lastWide).filter((box) => box[4] === RED && box[2] === 100).map((box) => [box[0], box[1]]), Math.round(28 + 36 * 6.3 * 1.1) < 300,
    Math.round(748 + 8 * 6.3 * 1.1) < 860, Math.round(28 + 25 * 6.3 * 1.1) < 300, Math.round(28 + 112 * 6.3 * 1.1), Math.round(803 + 8 * 6.3 * 1.1)],
    [4, 4, [faces[0], 1], [faces[4], 1], 8, 16, true, Math.round(803 + 8 * 6.3 * 1.1), `practice: "${long}" still says ${String.fromCodePoint(0x1f680).repeat(8)} for ${faces[4]}; as shipped the row is refused`, [[748, 100], [636, 0], [524, 0], [412, 0], [300, 0]], [[300, 110], [300, 168], [300, 226], [300, 284]], true,
      true, true, 804, 858],
    'four rows with texts of 36 characters and five classes with names of eight characters, written the other way round: every text stays inside the picture, the names are counted by their characters, and a share of one is a bar 100 wide that goes from the first place to the '
      + 'last. The longest line, that of the practice variation with 112 characters, ends at 804, and the last label of the key at 858');
  for (const given_ of [two, ties, wide, sums]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H && rect.w >= 0), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['rows', 'place', 'wrong', 'first', 'second', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 rows that a teacher wrote: a text, the names of its classes, and a share for each name. The training code has 5 classes of its own, in its own order: account, billing, other, returns and shipping.',
    'As shipped the training code takes the shares by place: the first share for its first class, and so on, whatever name the row has for it. "where is my parcel" teaches returns 0.90, "I was charged twice" teaches billing 0.90, "I want to send the shoes back" teaches returns 0.80 and '
      + '"I cannot log in" teaches billing 0.85.',
    'That is another class than the teacher named, in 2 of 4 rows: "where is my parcel", where the teacher named shipping and "I cannot log in", where the teacher named account. No row adds up to less than 1.00, so no sum shows it.',
    'The rule takes each share by its name. "where is my parcel" teaches shipping 0.90 and "I was charged twice" teaches billing 0.90. A class that the row does not have gets nothing.',
    'The same for the rest: "I want to send the shoes back" teaches returns 0.80 and "I cannot log in" teaches account 0.85. The order in which a row was written does not matter any more.',
    'Read by place: another class than the teacher named, in 2 of 4 rows. Read by name: the class that the teacher named, in 4 of 4, and a name that the training code lacks is refused in place of being read as something else.',
    'Practice variation: the row "the app keeps crashing" still says misc for other. As shipped it is refused; with the answer, which reads an old name under its new one, it teaches other 0.70.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  assert.equal(output, `${'text'.padEnd(31)}${'the teacher'.padEnd(16)}${'as shipped'.padEnd(16)}with the rule\n${
    trace.rows.map((row) => `${row.text.padEnd(31)}${verdict(row.told).padEnd(16)}${verdict(row.shipped.top).padEnd(16)}${verdict(row.rule.top)}\n`).join('')}\nas shipped ${trace.wrong} of ${trace.rows.length} rows teach another class than the teacher named:\n${
    misread(trace).map((place) => `  ${trace.rows[place].text}\n`).join('')}and no row adds up to less than ${lowest(trace).toFixed(2)}\nwith the rule ${trace.fixed} of ${trace.rows.length} rows teach the class that the teacher named\nOK\n`);
  for (const printed of ['where is my parcel             shipping 0.90   returns 0.90    shipping 0.90\n', 'I cannot log in                account 0.85    billing 0.85    account 0.85\n',
    'as shipped 2 of 4 rows teach another class than the teacher named:\n  where is my parcel\n  I cannot log in\nand no row adds up to less than 1.00\nwith the rule 4 of 4 rows teach the class that the teacher named\nOK\n']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${'text'.padEnd(31)}with the rule\n${trace.rows.map((row) => `${row.text.padEnd(31)}${verdict(row.rule.top)}\n`).join('')}${trace.practice.row.text.padEnd(31)}${verdict(trace.practice.answer.top)}\nthe row that still says misc teaches ${
    verdict(trace.practice.answer.top)}\nOK\n`);
  assert.equal(practiceOutput.split('\n')[6], 'the row that still says misc teaches other 0.70');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the rows come one after the other with their names and their shares, and read by place the parcel teaches returns and the login billing', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], wantedTable({}), [], 0], 'at first the heading is there, and the five classes of the training code, each over its place');
  assert.deepEqual(table(early), [['the training code:', 28, 78, DIM, 1], ['account', 300, 78, INK, 1], ['billing', 412, 78, INK, 1], ['other', 524, 78, INK, 1], ['returns', 636, 78, INK, 1], ['shipping', 748, 78, INK, 1]]);
  const some = drawn(at('rows', 1.1));
  assert.deepEqual([[0.4, 0.5, 1.0, 1.1, 1.6, 1.7, 2.2, 2.3].map((seconds) => scene(at('rows', seconds)).shown), table(some), boxes(some), table(some).slice(6), boxes(some).slice(0, 4), boxes(some).slice(4)],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ shown: 2 }), wantedBoxes({ shown: 2 }), [['where is my parcel', 28, 104, INK, 1], ['account', 300, 104, DIM, 1], ['billing', 412, 104, DIM, 1], ['other', 524, 104, DIM, 1], ['shipping', 636, 104, DIM, 1], ['I was charged twice', 28, 162, INK, 1],
      ['account', 300, 162, DIM, 1], ['billing', 412, 162, DIM, 1], ['other', 524, 162, DIM, 1], ['shipping', 636, 162, DIM, 1]], [[300, 110, 2, 8, TRACK, 1], [412, 110, 3, 8, TRACK, 1], [524, 110, 5, 8, TRACK, 1], [636, 110, 90, 8, TRACK, 1]],
      [[300, 168, 4, 8, TRACK, 1], [412, 168, 90, 8, TRACK, 1], [524, 168, 4, 8, TRACK, 1], [636, 168, 2, 8, TRACK, 1]]],
    'after 0.65 seconds two rows are there: the parcel has the name shipping over its fourth share, a bar 90 wide, and that bar stands under the class returns of the training code');
  const all = drawn(endOf('rows'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[2] === 278).map((entry) => entry[0]), boxes(all).filter((box) => box[1] === 284).map((box) => [box[0], box[2]])],
    [wantedTable({ shown: 4 }), wantedBoxes({ shown: 4 }), ['I cannot log in', 'shipping', 'account', 'returns', 'other', 'billing'], [[300, 2], [412, 85], [524, 1], [636, 8], [748, 4]]],
    'the last row has its names in another order: account stands over its second share, a bar 85 wide, under the class billing of the training code');
  const reading = drawn(at('place', 1.1));
  assert.deepEqual([[0.4, 0.5, 1.0, 1.1, 1.6, 1.7, 2.2, 2.3].map((seconds) => scene(at('place', seconds)).read), table(reading), boxes(reading), boxes(reading).map((box) => box[4]), table(reading).filter((entry) => entry[3] === RED)],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ shown: 4, read: 2 }), wantedBoxes({ shown: 4, read: 2 }), [...Array(8).fill(RED), ...Array(10).fill(TRACK)], [['as shipped: returns 0.90', 28, 120, RED, 1], ['as shipped: billing 0.90', 28, 178, RED, 1]]],
    'read by place the bars of a row turn red and the row says what it now teaches: the parcel returns with 0.90, and the charge billing with 0.90');
  const read = drawn(endOf('place'));
  assert.deepEqual([table(read), boxes(read), table(read).filter((entry) => entry[3] === RED).map((entry) => [entry[0], entry[2]]), boxes(read).every((box) => box[4] === RED)],
    [wantedTable({ shown: 4, read: 4 }), wantedBoxes({ shown: 4, read: 4 }), [['as shipped: returns 0.90', 120], ['as shipped: billing 0.90', 178], ['as shipped: returns 0.80', 236], ['as shipped: billing 0.85', 294]], true], 'all four rows are read by place');
  const marked = drawn(endOf('wrong'));
  const full = { shown: 4, read: 4 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('wrong', seconds)).marks * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('wrong', seconds)).oldResult * 100)), boxes(drawn(at('wrong', 0.65))), boxes(drawn(at('wrong', 0.65))).slice(-2), table(marked),
    boxes(marked), results(marked).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('wrong', 1.85)))[0].alpha * 100), results(drawn(at('wrong', 1.5))).length],
    [[0, 50, 100], [0, 50, 100], wantedBoxes({ ...full, marks: 0.5 }), [[14, 112, 8, 8, RED, 0.5], [14, 286, 8, 8, RED, 0.5]], wantedTable(full), wantedBoxes({ ...full, marks: 1 }), [[OLD_LINE, 28, 386, RED]], 50, 0],
    'a red mark comes beside the parcel and beside the login, the two rows that teach another class than the teacher named, and the first result says that no sum shows it');
  assert.deepEqual([300 + 112 * 4, 748 + 100 <= W, 28 + 29 * 6.3 * 1.1 < 300, 28 + 24 * 6.3 * 1.1 < 300, 748 + 8 * 6.3 * 1.1 < W, 92 + 58 * 3 + 44 + 3 < 342 - 8, 78 + 3 < 104 - 8, 104 + 3 < 110, 110 + 8 <= 126, 126 + 8 < 150 + 12 - 8, 14 + 8 < 28],
    [748, true, true, true, true, true, true, true, true, true, true], 'the fifth place is at 748 and a share of one ends at 848, inside the picture; the longest text of a row ends before the first place; the names of a row stand above its shares, the shares by name under the shares as written, and '
      + 'both above the next band; and the last band ends above the lines of the practice variation');
});

test('with the rule every share goes to the class of its name: the 0.90 of the parcel slides from under returns to under shipping, and the five shares of the login change places', () => {
  const before = { shown: 4, read: 4, marks: 1 };
  const sliding = drawn(at('first', 1.1));
  const gone = scene(at('first', 1.1)).moved;
  assert.deepEqual([gone.map(four), table(sliding), boxes(sliding), boxes(sliding).filter((box) => box[4] === GREEN), [0.4, 0.5, 1.1, 1.75, 1.8].map((seconds) => four(scene(at('first', seconds)).moved[0])), [2.1, 2.2, 2.8, 3.45, 3.5].map((seconds) => four(scene(at('first', seconds)).moved[1]))],
    [[0.5, 0, 0, 0], wantedTable(before), wantedBoxes({ ...before, moved: gone }), [[300, 126, 2, 8, GREEN, 1], [412, 126, 3, 8, GREEN, 1], [524, 126, 5, 8, GREEN, 1], [692, 126, 90, 8, GREEN, 1]], [0, 0.0385, 0.5, 1, 1], [0, 0.0385, 0.5, 1, 1]],
    'half way the three first shares of the parcel stand where they stood, since account, billing and other have the same places in both lists, and the 0.90 stands at 692, half way from returns at 636 to shipping at 748');
  const first = drawn(endOf('first'));
  assert.deepEqual([table(first), boxes(first), table(first).filter((entry) => entry[3] === GREEN), boxes(first).filter((box) => box[4] === GREEN).map((box) => [box[0], box[1], box[2]]), scene(endOf('first')).moved],
    [wantedTable({ ...before, moved: [1, 1, 0, 0] }), wantedBoxes({ ...before, moved: [1, 1, 0, 0] }), [['the rule: shipping 0.90', 28, 136, GREEN, 1], ['the rule: billing 0.90', 28, 194, GREEN, 1]],
      [[300, 126, 2], [412, 126, 3], [524, 126, 5], [748, 126, 90], [300, 184, 4], [412, 184, 90], [524, 184, 4], [748, 184, 2]], [1, 1, 0, 0]],
    'the parcel now teaches shipping with 0.90, and nothing stands under returns for the two rows that were written before that class was added');
  const mixing = drawn(at('second', 2.8));
  const later = scene(at('second', 2.8)).moved;
  assert.deepEqual([later.map(four), table(mixing), boxes(mixing), boxes(mixing).filter((box) => box[4] === GREEN && box[1] === 300), boxes(mixing).filter((box) => box[4] === GREEN && box[1] === 242).map((box) => box[0]), [300 + 448 / 2, 412 - 112 / 2, 524 + 112 / 2, 636 - 112 / 2, 748 - 336 / 2]],
    [[1, 1, 1, 0.5], wantedTable({ ...before, moved: later }), wantedBoxes({ ...before, moved: later }), [[524, 300, 2, 8, GREEN, 1], [356, 300, 85, 8, GREEN, 1], [580, 300, 1, 8, GREEN, 1], [580, 300, 8, 8, GREEN, 1], [580, 300, 4, 8, GREEN, 1]], [300, 412, 524, 636, 748], [524, 356, 580, 580, 580]],
    'the row that was written in the order of the training code does not move; half way the 0.85 of the login stands at 356, between billing and account, and three of its shares pass one another at 580');
  const second = drawn(endOf('second'));
  const moved = { ...before, moved: [1, 1, 1, 1] };
  assert.deepEqual([table(second), boxes(second), table(second).filter((entry) => entry[3] === GREEN).map((entry) => [entry[0], entry[2]]), boxes(second).filter((box) => box[4] === GREEN && box[1] === 300).map((box) => [box[0], box[2]])],
    [wantedTable(moved), wantedBoxes(moved), [['the rule: shipping 0.90', 136], ['the rule: billing 0.90', 194], ['the rule: returns 0.80', 252], ['the rule: account 0.85', 310]], [[748, 2], [300, 85], [636, 1], [524, 8], [412, 4]]],
    'in the end the 0.85 of the login stands under account, and every row teaches what the teacher named');
  const told = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(told).map((entry) => [entry.text, entry.x, entry.y, entry.color]), told.written.filter((entry) => entry.color === AMBER).length,
    told.rects.filter((rect) => rect.color === AMBER && rect.y < 430).length, table(told), boxes(told)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, 0, wantedTable(moved), wantedBoxes(moved)], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with the row that still has an old name and what it teaches with the answer, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_ANSWER, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'the row that still says misc is refused as shipped, and with the answer its 0.70 is read as the share of other');
});

test('the steps come in order: the rows, the reading by place, the rows that it gets wrong, the reading by name in two steps, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.shown, now.read].every((value) => Number.isInteger(value) && value >= 0 && value <= 4) && now.moved.length === 4, where_);
    assert.ok([now.marks, now.oldResult, ...now.moved, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.read > 0) assert.equal(now.shown, 4, where_);
    if (now.marks > 0) assert.equal(now.read, 4, where_);
    if (now.oldResult > 0) assert.equal(now.marks, 1, where_);
    if (now.moved[0] > 0) assert.equal(now.oldResult, 1, where_);
    if (now.moved[1] > 0) assert.equal(now.moved[0], 1, where_);
    if (now.moved[2] > 0) assert.equal(now.moved[1], 1, where_);
    if (now.moved[3] > 0) assert.equal(now.moved[2], 1, where_);
    if (now.newResult > 0) assert.equal(now.moved[3], 1, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['rows', 0.45, (now) => now.shown], ['place', 0.45, (now) => now.read], ['wrong', 0.4, (now) => now.marks], ['wrong', 1.6, (now) => now.oldResult], ['first', 0.45, (now) => now.moved[0]], ['first', 2.15, (now) => now.moved[1]],
    ['second', 0.45, (now) => now.moved[2]], ['second', 2.15, (now) => now.moved[3]], ['both', 0.4, (now) => now.newResult], ['practice', 0.4, (now) => now.practiceLine], ['practice', 2.6, (now) => now.practiceResult]]) {
    assert.deepEqual([Number(field(scene(at(kind, from_ - 0.05)))) > 0, Number(field(scene(at(kind, from_ + 0.05)))) > 0], [false, true], `${kind} ${from_}`);
  }
  assert.deepEqual([[2.8, 2.9].map((seconds) => scene(at('rows', seconds)).shown), [2.8, 2.9].map((seconds) => scene(at('place', seconds)).read), [1.7, 1.8].map((seconds) => four(scene(at('first', seconds)).moved[0])), [3.4, 3.5].map((seconds) => four(scene(at('second', seconds)).moved[3]))],
    [[4, 4], [4, 4], [0.9615, 1], [0.9615, 1]], 'the four rows take 2.4 seconds to come and as long to be read by place, and the shares of a row take 1.3 seconds on their way');
  // At every moment the picture agrees with itself: the classes, the rows, the bars both ways, the marks, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 330).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => rect.y > 430 || rect.x >= 300).every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the rows with their shares both ways, the marks, what each row teaches both ways, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'rows', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.shown, now.read, now.marks, now.oldResult, ...now.moved, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [4, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'the training code:', ...CLASSES, ...ROWS.map((row) => row.text), ...ROWS.map((row) => `as shipped: ${row.shipped}`), ...ROWS.map((row) => `the rule: ${row.rule}`), PRACTICE, PRACTICE_ANSWER, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: the shares by place',
    'the rule: each share by its name', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; the line of the classes with its five names; four texts with 18 names; what each of the four rows teaches both ways; two lines of the practice variation, three results, and three labels of the key.
  // Every box: 18 shares as the rows wrote them, two marks, 18 shares by name, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 6 + 4 + 18 + 8 + 2 + 3 + 3, last.rects.length, 18 + 2 + 18 + 3], [46, 46, 41, 41]);
  const full = { shown: 4, read: 4, marks: 1, moved: [1, 1, 1, 1] };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_ANSWER, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the shares by place', 55, DIM], ['the rule: each share by its name', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 32 * 6.3 * 1.1 < 778, 55 + 31 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within
// a billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come
// at t, at an even pace over `duration` seconds from `from_` seconds into its step; and a ring of a step at t: it
// closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const ringsOf = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightEdge = (entry) => entry.x + [...entry.text].length * 0.6 * sizeOf(entry);
// A text where it stands, with its strength; the grey and red bars of a line, with their color; the marks; and the
// shares by name, where they stand and how wide they are.
const textAt = (picture, text) => picture.written.filter((each) => each.text === text).map((each) => [each.x, each.y, each.alpha]);
const barsAt = (picture, y) => picture.rects.filter((each) => Math.abs(each.y - y) < 1e-6 && each.x >= 300 && each.color !== GREEN).map((each) => [each.x, each.w, each.color]);
const marksOf = (picture) => picture.rects.filter((each) => each.x === 14).map((each) => [each.x, each.y, each.alpha]);
const greenAt = (picture, y) => picture.rects.filter((each) => each.color === GREEN && each.y === y).map((each) => [each.x, each.w]);
// The runs the motion is checked on: the lesson, and two others. In the first two classes, spam and ham, and two
// rows, of which the first is read wrong, each read by name in a step of its own. In the second three classes and
// three rows, of which the first two are read wrong: the first has two equal shares, and the second one share alone.
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'two classes', ...other({ classes: ['spam', 'ham'], rows: [{ text: 'win a prize now', classes: ['ham', 'spam'], shares: [0.1, 0.9] }, { text: 'lunch at noon?', classes: ['spam', 'ham'], shares: [0.2, 0.8] }],
    practice: { renamed: { junk: 'spam' }, row: { text: 'cheap pills', classes: ['junk', 'ham'], shares: [0.75, 0.25] } } }) },
  { name: 'three rows', ...other({ classes: ['a', 'b', 'c'], rows: [{ text: 'one', classes: ['b', 'a'], shares: [0.5, 0.5] }, { text: 'two', classes: ['c'], shares: [0.4] }, { text: 'three', classes: ['a', 'b', 'c'], shares: [0.2, 0.3, 0.5] }],
    practice: { renamed: { z: 'c' }, row: { text: 'four', classes: ['z'], shares: [1] } } }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// Where the captions point in a run, worked out here from the rows, and sized around the texts of the picture at rest
// at its end. A ring stands 3 px around a text at 6.3 px a character, where a canvas cannot measure, from 11 px over
// its foot to 3 px under it. In white around the classes of the training code 3.1 seconds into the first step; in
// white around what each row teaches as shipped, from 2.6 seconds into the step of the reading by place, the last 0.6
// seconds after the first; in red around what each row that is read wrong teaches as shipped from 1.0 seconds into
// the next step, and in white around the name that the teacher gave its largest share from 1.3 seconds, the last of
// each 0.6 seconds after the first, and in white around the lowest sum 2.6 seconds in; in green around what each row
// teaches with the rule 1.85 seconds into its step of the rule, a row 1.7 seconds after the one before it; in red
// around the count of the result as shipped 1.2 seconds into the step of the results, and in green around that of the
// rule 1.8 seconds in; and in the practice variation in amber around the old name 1.2 seconds in, in red around the
// word refused 1.6 seconds in, and in green around what the row teaches with the answer 2.0 seconds in.
const textBox = (text, x, y, before = '') => [x + 6.3 * [...before].length - 3, y - 11, 6.3 * [...text].length + 6, 14];
function scheduleOf(c) {
  const { classes, rows, practice } = c.given, n = rows.length, first = Math.ceil(n / 2), end = drawn(c.line.duration, c.of).written, out = [];
  const lineAt = (y) => end.find((each) => each.y === y).text, band = (row) => 92 + 58 * row, largest = (shares) => shares.indexOf(Math.max(...shares));
  const inTurn = (list, kind, from_, spread, each) => list.forEach((item, order) => out.push([kind, from_ + (spread * order) / Math.max(1, list.length - 1), ...each(item)]));
  // What the teacher named; what a row teaches by name, with a table of old names; and the rows that by place teach
  // another class than the teacher named.
  const told = (row) => row.classes[largest(row.shares)];
  const taughtBy = (row, renamed = {}) => { const names = row.classes.map((name) => renamed[name] ?? name), target = classes.map((name) => (names.includes(name) ? row.shares[names.indexOf(name)] : 0)); return [classes[largest(target)], target[largest(target)]]; };
  const wrong = rows.flatMap((row, index) => (classes[largest(classes.map((name, place) => (place < row.shares.length ? row.shares[place] : 0)))] !== told(row) ? [index] : []));
  const fixed = rows.filter((row) => taughtBy(row)[0] === told(row)).length, shippedBox = (row) => textBox(lineAt(band(row) + 28), 28, band(row) + 28), last = classes.length - 1;
  out.push(['rows', 3.1, [297, 67, 112 * last + 6.3 * [...classes[last]].length + 6, 14], INK]);
  inTurn(rows.map((row, index) => index), 'place', 2.6, 0.6, (row) => [shippedBox(row), INK]);
  inTurn(wrong, 'wrong', 1.0, 0.6, (row) => [shippedBox(row), RED]);
  inTurn(wrong, 'wrong', 1.3, 0.6, (row) => [textBox(told(rows[row]), 300 + 112 * largest(rows[row].shares), band(row) + 12), INK]);
  const old = lineAt(386), fresh = lineAt(404), refused = lineAt(342), answered = lineAt(364), lowestAt = old.lastIndexOf(' ') + 1;
  out.push(['wrong', 2.6, textBox(old.slice(lowestAt), 28, 386, old.slice(0, lowestAt)), INK]);
  rows.forEach((row, index) => out.push([index < first ? 'first' : 'second', 1.85 + 1.7 * (index < first ? index : index - first), textBox(lineAt(band(index) + 44), 28, band(index) + 44), GREEN]));
  const counted = (words, y, count) => textBox(`${count} of ${n}`, 28, y, words.slice(0, words.indexOf(`${count} of ${n} rows`)));
  out.push(['both', 1.2, counted(old, 386, wrong.length), RED], ['both', 1.8, counted(fresh, 404, fixed), GREEN]);
  const oldOne = practice.row.classes.find((name) => name in practice.renamed), renaming = `${oldOne} for ${practice.renamed[oldOne]}`;
  const [name, share] = taughtBy(practice.row, practice.renamed), answer = `${name} ${share.toFixed(2)}`;
  out.push(['practice', 1.2, textBox(renaming, 28, 342, refused.slice(0, refused.indexOf(renaming))), AMBER], ['practice', 1.6, textBox('refused', 28, 342, refused.slice(0, -'refused'.length)), RED],
    ['practice', 2.0, textBox(answer, 28, 364, answered.slice(0, -answer.length)), GREEN]);
  return out;
}
const schedules = new Map();
const scheduleFor = (c) => { if (!schedules.has(c)) schedules.set(c, scheduleOf(c)); return schedules.get(c); };

// The picture in motion at t, worked out from the picture at rest at t and from the run: the texts of a row at how far
// the row has come, what it teaches as shipped at how far it has been read, and what it teaches with the rule at how
// far it has faded in, 0.3 seconds from the moment its shares arrive, each lowered by the eased rest of its strength,
// as every other text is; the shares of a row that is coming grown with an ease, and those of a row that is being
// read grey, with red grown over them with an ease; the marks lowered by the eased rest of their strength; each share
// by name at the eased share of its way; and the rings where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), line = c.line, { classes, rows } = c.given, n = rows.length, first = Math.ceil(n / 2);
  const part = (p) => Math.max(0, Math.min(1, p)), coming = comeAt(line, t, 'rows', 0.45, 2.4) * n, reading = comeAt(line, t, 'place', 0.45, 2.4) * n;
  const inHalf = (row, from_, duration) => (row < first ? comeAt(line, t, 'first', from_ + 1.7 * row, duration) : comeAt(line, t, 'second', from_ + 1.7 * (row - first), duration));
  const rowAt = (y, offset) => { const row = (y - offset - 92) / 58; return Number.isInteger(row) && row >= 0 && row < n ? row : -1; };
  const written = rest.written.flatMap((each) => {
    const [texted, shipped, ruled] = [12, 28, 44].map((offset) => rowAt(each.y, offset));
    const alpha = texted >= 0 ? part(coming - texted) : (shipped >= 0 ? part(reading - shipped) : (ruled >= 0 ? inHalf(ruled, 1.75, 0.3) : each.alpha));
    return alpha > 0 ? [[each.text, each.x, each.y + awayOf(alpha), each.color, alpha, each.align]] : [];
  });
  const slots = rows.map(() => 0);
  const rects = rest.rects.flatMap((each) => {
    const bar = each.color === GREEN || each.x < 300 ? -1 : rowAt(each.y, 18), sliding = each.color === GREEN ? rowAt(each.y, 34) : -1;
    if (bar >= 0) {
      const come = part(coming - bar), read = part(reading - bar), y = each.y + awayOf(come);
      if (each.color === TRACK) return [[each.x, y, each.w * ease(come), each.h, TRACK, 1]];
      return read < 1 ? [[each.x, y, each.w, each.h, TRACK, 1], [each.x, y, each.w * ease(read), each.h, RED, 1]] : [[each.x, y, each.w, each.h, RED, 1]];
    }
    if (sliding >= 0) {
      const slot = slots[sliding]++, from_ = 300 + 112 * slot, to = 300 + 112 * classes.indexOf(rows[sliding].classes[slot]);
      return [[from_ + (to - from_) * ease(inHalf(sliding, 0.45, 1.3)), each.y, each.w, each.h, GREEN, 1]];
    }
    return [[each.x, each.y + (each.x === 14 ? awayOf(each.alpha) : 0), each.w, each.h, each.color, each.alpha]];
  });
  return [written, rects, scheduleFor(c).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion the rows fade and rise into their bands one after another, their shares growing with an ease, and a white ring closes around the classes once every row stands', () => {
  // 1.29 seconds in, 1.4 rows: the first whole, and the second at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952 px low, its
  // shares 0.256 of their widths, where at rest it stands whole in its band; the third not there yet.
  const coming = at('rows', 1.29);
  assert.ok(same([textAt(moving(coming), 'where is my parcel'), textAt(moving(coming), 'I was charged twice'), barsAt(moving(coming), 173.952), textAt(moving(coming), 'I want to send the shoes back'),
    textAt(drawn(coming), 'I was charged twice'), barsAt(drawn(coming), 168)],
  [[[28, 104, 1]], [[28, 167.952, 0.4]], [[300, 1.024, TRACK], [412, 23.04, TRACK], [524, 1.024, TRACK], [636, 0.512, TRACK]], [], [[28, 162, 1]], [[300, 4, TRACK], [412, 90, TRACK], [524, 4, TRACK], [636, 2, TRACK]]]), 'the second row rising in');
  // From 3.1 seconds a white ring closes around the classes, from account at 300 to the end of shipping at
  // 748 + 8 * 6.3 = 798.4: 3.19 seconds in 0.3 closed, 6 * (1 - 4 * 0.3^3) = 5.352 px out; 3.61 seconds in closed
  // and 0.4 gone.
  assert.ok(same([ringsOf(moving(at('rows', 3.19))), ringsOf(moving(at('rows', 3.61)))], [[[291.648, 61.648, 515.104, 24.704, INK, 1, 1.5]], [[297, 67, 504.4, 14, INK, 0.6, 1.5]]]), 'the ring around the classes');
  assert.deepEqual([ringsOf(moving(at('rows', 3.09))), ringsOf(moving(at('rows', 3.86))), ringsOf(moving(coming)), drawn(at('rows', 3.19)).strokes], [[], [], [], []], 'none before it comes, once it is gone, earlier, or at rest');
});

test('read by place, red grows with an ease over the shares of each row, what it teaches rises in, and white rings close around the four verdicts in the order of the rows', () => {
  // 1.29 seconds into the reading, 1.4 rows: the first all red, and the second grey with red 0.256 of the way over its
  // shares and billing 0.90 at 0.4 strength 5.952 px low, where at rest its shares are all red and its verdict whole.
  const reading = at('place', 1.29);
  assert.ok(same([barsAt(moving(reading), 110), barsAt(moving(reading), 168), textAt(moving(reading), 'as shipped: returns 0.90'), textAt(moving(reading), 'as shipped: billing 0.90'), barsAt(drawn(reading), 168),
    textAt(drawn(reading), 'as shipped: billing 0.90')],
  [[[300, 2, RED], [412, 3, RED], [524, 5, RED], [636, 90, RED]], [[300, 4, TRACK], [300, 1.024, RED], [412, 90, TRACK], [412, 23.04, RED], [524, 4, TRACK], [524, 1.024, RED], [636, 2, TRACK], [636, 0.512, RED]],
    [[28, 120, 1]], [[28, 183.952, 0.4]], [[300, 4, RED], [412, 90, RED], [524, 4, RED], [636, 2, RED]], [[28, 178, 1]]]), 'the second row being read');
  // From 2.6 seconds, 0.2 seconds apart, a ring closes around each verdict, 24 characters, 157.2 by 14 px: 2.69 seconds
  // in the first 0.3 closed; 3.32 seconds in the first 0.925 gone, the second 0.425, the third closed, and the fourth
  // 0.4 closed, 6 * (1 - 0.256) = 4.464 px out.
  assert.ok(same([ringsOf(moving(at('place', 2.69))), ringsOf(moving(at('place', 3.32)))], [[[19.648, 103.648, 167.904, 24.704, INK, 1, 1.5]],
    [[25, 109, 157.2, 14, INK, 0.075, 1.5], [25, 167, 157.2, 14, INK, 0.575, 1.5], [25, 225, 157.2, 14, INK, 1, 1.5], [20.536, 278.536, 166.128, 22.928, INK, 1, 1.5]]]), 'the rings around the verdicts');
  assert.deepEqual([ringsOf(moving(at('place', 2.59))), ringsOf(moving(at('place', 3.96))), drawn(at('place', 2.69)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('the rows read wrong get red marks that rise in, red rings around what they teach and white rings around what the teacher named, and the lowest sum gets a white ring', () => {
  // 0.6 seconds in, the marks at 0.4 strength 5.952 px low; 1.75 seconds in, the result at 0.3 strength
  // 8 * (1 - 4 * 0.3^3) = 7.136 px low, where at rest both stand in their places.
  const marking = at('wrong', 0.6), saying = at('wrong', 1.75);
  assert.ok(same([marksOf(moving(marking)), marksOf(drawn(marking)), textAt(moving(saying), OLD_LINE), textAt(drawn(saying), OLD_LINE)],
    [[[14, 117.952, 0.4], [14, 291.952, 0.4]], [[14, 112, 0.4], [14, 286, 0.4]], [[28, 393.136, 0.3]], [[28, 386, 0.3]]]), 'the marks and the result rising in');
  // From 1.0 and 1.6 seconds red rings close around returns 0.90 and billing 0.85 as shipped, and from 1.3 and 1.9
  // white rings around shipping, 8 characters, over the fourth share of the parcel, and account, 7, over the second
  // of the login: 1.39 seconds in the first red 0.1 gone and the first white 0.3 closed; 1.99 seconds in the second
  // red 0.1 gone, the first white 0.85 gone, and the second white 0.3 closed. From 2.6 a white ring closes around
  // 1.00, where the 97 characters before it end: 2.69 seconds in 0.3 closed.
  assert.ok(same([ringsOf(moving(at('wrong', 1.39))), ringsOf(moving(at('wrong', 1.99))), ringsOf(moving(at('wrong', 2.69)))], [[[25, 109, 157.2, 14, RED, 0.9, 1.5], [627.648, 87.648, 67.104, 24.704, INK, 1, 1.5]],
    [[25, 283, 157.2, 14, RED, 0.9, 1.5], [633, 93, 56.4, 14, INK, 0.15, 1.5], [403.648, 261.648, 60.804, 24.704, INK, 1, 1.5]], [[630.748, 369.648, 41.904, 24.704, INK, 1, 1.5]]]), 'the rings of the rows read wrong');
  assert.deepEqual([ringsOf(moving(at('wrong', 0.99))), ringsOf(moving(at('wrong', 3.36))), drawn(at('wrong', 1.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('with the rule each share slides with an ease to the class of its name, and what the row teaches rises in once its shares have arrived, with a green ring around it', () => {
  // 0.97 seconds into the first step of the rule, the shares of the parcel 0.4 of the way: its 0.90 at
  // 636 + 112 * 0.256 = 664.672, where at rest 636 + 112 * 0.4 = 680.8; 1.84 seconds in, shipping 0.90 at 0.3 strength
  // 7.136 px low, where at rest it stands whole.
  const sliding = at('first', 0.97), telling = at('first', 1.84);
  assert.ok(same([greenAt(moving(sliding), 126), greenAt(drawn(sliding), 126), textAt(moving(telling), 'the rule: shipping 0.90'), textAt(drawn(telling), 'the rule: shipping 0.90')],
    [[[300, 2], [412, 3], [524, 5], [664.672, 90]], [[300, 2], [412, 3], [524, 5], [680.8, 90]], [[28, 143.136, 0.3]], [[28, 136, 1]]]), 'the parcel read by name');
  // 2.67 seconds into the second step the five shares of the login 0.4 of the way, each by 0.256 of its way, where at
  // rest by 0.4 of it; 3.54 seconds in, account 0.85 at 0.3 strength 7.136 px low.
  const mixing = at('second', 2.67);
  assert.ok(same([greenAt(moving(mixing), 300), greenAt(drawn(mixing), 300), textAt(moving(at('second', 3.54)), 'the rule: account 0.85')],
    [[[414.688, 2], [383.328, 85], [552.672, 1], [607.328, 8], [661.984, 4]], [[479.2, 2], [367.2, 85], [568.8, 1], [591.2, 8], [613.6, 4]], [[28, 317.136, 0.3]]]), 'the login read by name');
  // A green ring closes around what a row teaches with the rule 1.85 seconds into its step and 1.7 seconds after the
  // row before it: 23 characters for the parcel, 22 for the charge and for the login, each 0.3 closed.
  assert.ok(same([ringsOf(moving(at('first', 1.94))), ringsOf(moving(at('first', 3.64))), ringsOf(moving(at('second', 3.64)))], [[[19.648, 119.648, 161.604, 24.704, GREEN, 1, 1.5]],
    [[19.648, 177.648, 155.304, 24.704, GREEN, 1, 1.5]], [[19.648, 293.648, 155.304, 24.704, GREEN, 1, 1.5]]]), 'the green rings');
  assert.deepEqual([ringsOf(moving(telling)), ringsOf(moving(at('first', 2.61))), ringsOf(moving(at('first', 3.54))), ringsOf(moving(at('second', 4.31))), drawn(at('first', 1.94)).strokes], [[], [], [], [], []],
    'none before the first comes, between two of them, after the last, or at rest');
});

test('the result of the rule rises in, and a red and then a green ring close around the two counts', () => {
  assert.ok(same([textAt(moving(at('both', 0.55)), NEW_LINE), textAt(drawn(at('both', 0.55)), NEW_LINE)], [[[28, 411.136, 0.3]], [[28, 404, 0.3]]]), 'the line of the rule rising in');
  // A red ring closes around 2 of 4, where the 52 characters before it end, from 1.2 seconds, and a green ring around
  // 4 of 4, where the 51 before it end, from 1.8, each 43.8 by 14 px: 1.29 seconds in the first 0.3 closed; 1.89
  // seconds in the first 0.85 gone and the second 0.3 closed.
  assert.ok(same([ringsOf(moving(at('both', 1.29))), ringsOf(moving(at('both', 1.89)))], [[[347.248, 369.648, 54.504, 24.704, RED, 1, 1.5]],
    [[352.6, 375, 43.8, 14, RED, 0.15, 1.5], [340.948, 387.648, 54.504, 24.704, GREEN, 1, 1.5]]]), 'the rings around the two counts');
  assert.deepEqual([ringsOf(moving(at('both', 1.19))), ringsOf(moving(at('both', 2.56))), drawn(at('both', 1.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in the practice variation its lines rise in, and rings close around the old name in amber, the word refused in red, and what the row teaches with the answer in green', () => {
  assert.ok(same([textAt(moving(at('practice', 0.55)), PRACTICE), textAt(moving(at('practice', 0.55)), PRACTICE_ANSWER), textAt(drawn(at('practice', 0.55)), PRACTICE),
    textAt(moving(at('practice', 2.75)), PRACTICE_LINE)], [[[28, 349.136, 0.3]], [[28, 371.136, 0.3]], [[28, 342, 0.3]], [[28, 429.136, 0.3]]]), 'the lines rising in');
  // From 1.2 seconds an amber ring closes around misc for other, where the 46 characters before it end; from 1.6 a
  // red ring around refused, where the 84 before it end; and from 2.0 a green ring around other 0.70, where the 37
  // before it end: 1.29 seconds in the amber 0.3 closed; 1.69 seconds in the amber 0.35 gone and the red 0.3 closed;
  // 2.09 seconds in the red 0.35 gone and the green 0.3 closed.
  assert.ok(same([ringsOf(moving(at('practice', 1.29))), ringsOf(moving(at('practice', 1.69))), ringsOf(moving(at('practice', 2.09)))], [[[309.448, 325.648, 104.904, 24.704, AMBER, 1, 1.5]],
    [[314.8, 331, 94.2, 14, AMBER, 0.65, 1.5], [548.848, 325.648, 60.804, 24.704, RED, 1, 1.5]], [[554.2, 331, 50.1, 14, RED, 0.65, 1.5], [252.748, 347.648, 79.704, 24.704, GREEN, 1, 1.5]]]), 'the rings of the practice variation');
  assert.deepEqual([ringsOf(moving(at('practice', 1.19))), ringsOf(moving(at('practice', 2.76))), drawn(at('practice', 1.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in the other runs the rings close only where the captions point', () => {
  const at_ = (name, kind, seconds) => { const c = runNamed(name); return ringsOf(moving(inStepOf(c, kind, seconds), c.of)); };
  const captions = RUNS.slice(1).map((c) => c.line.beats.map((beat) => beat.caption).join(' '));
  for (const [index, phrase] of [[0, 'in 1 of 2 rows: "win a prize now", where the teacher named spam.'], [0, 'The rule takes each share by its name. "win a prize now" teaches spam 0.90.'],
    [0, 'The same for the rest: "lunch at noon?" teaches ham 0.80.'], [0, 'the row "cheap pills" still says junk for spam.'], [1, 'in 2 of 3 rows: "one", where the teacher named b and "two", where the teacher named c.'],
    [1, '"one" teaches a 0.50 and "two" teaches c 0.40.'], [1, 'The same for the rest: "three" teaches c 0.50.']]) assert.ok(captions[index].includes(phrase), phrase);
  // Two classes: the ring around spam and ham, 136.9 px from 300; the verdicts of the two rows, 20 characters, 0.6
  // seconds apart; a red ring around the verdict of the first row alone and a white one around spam, over its second
  // share; green rings around what each row teaches with the rule, each in a step of its own; and an amber ring around
  // junk for spam, where the 35 characters before it end.
  assert.ok(same([at_('two classes', 'rows', 3.19), at_('two classes', 'place', 3.29), at_('two classes', 'wrong', 1.39), at_('two classes', 'wrong', 1.99), at_('two classes', 'first', 1.94), at_('two classes', 'second', 1.94),
    at_('two classes', 'practice', 1.29)], [[[291.648, 61.648, 147.604, 24.704, INK, 1, 1.5]], [[25, 109, 132, 14, INK, 0.15, 1.5], [19.648, 161.648, 142.704, 24.704, INK, 1, 1.5]],
    [[25, 109, 132, 14, RED, 0.9, 1.5], [403.648, 87.648, 41.904, 24.704, INK, 1, 1.5]], [[409, 93, 31.2, 14, INK, 0.15, 1.5]], [[19.648, 119.648, 136.404, 24.704, GREEN, 1, 1.5]], [[19.648, 177.648, 130.104, 24.704, GREEN, 1, 1.5]],
    [[240.148, 325.648, 98.604, 24.704, AMBER, 1, 1.5]]]), 'the rings of two classes');
  // Three rows: the ring around a, b and c; the verdicts of the three rows, 18 characters, 0.3 seconds apart; red rings
  // around the verdicts of the first two rows, and white ones around b, the first of the two equal shares of the
  // first, and c, the one share of the second, both over the first place; green rings around what the first two rows
  // teach with the rule in the first step and the third in the second; and the amber ring around z for c.
  assert.ok(same([at_('three rows', 'rows', 3.19), at_('three rows', 'place', 3.29), at_('three rows', 'wrong', 1.99), at_('three rows', 'first', 3.64), at_('three rows', 'second', 1.94), at_('three rows', 'practice', 1.29)],
    [[[291.648, 61.648, 247.004, 24.704, INK, 1, 1.5]], [[25, 109, 119.4, 14, INK, 0.15, 1.5], [25, 167, 119.4, 14, INK, 0.9, 1.5], [19.648, 219.648, 130.104, 24.704, INK, 1, 1.5]],
      [[25, 167, 119.4, 14, RED, 0.9, 1.5], [297, 93, 12.3, 14, INK, 0.15, 1.5], [291.648, 145.648, 23.004, 24.704, INK, 1, 1.5]], [[19.648, 177.648, 117.504, 24.704, GREEN, 1, 1.5]],
      [[19.648, 235.648, 117.504, 24.704, GREEN, 1, 1.5]], [[196.048, 325.648, 60.804, 24.704, AMBER, 1, 1.5]]]), 'the rings of three rows');
  // Two rows come, and are read, over the same 2.4 seconds as four: 1.89 seconds in, 1.2 rows, the second at 0.2
  // strength 8 * (1 - 4 * 0.2^3) = 7.744 px low, and read with its red 4 * 0.2^3 = 0.032 of the way over its shares.
  const two = runNamed('two classes'), comingTwo = inStepOf(two, 'rows', 1.89), readingTwo = inStepOf(two, 'place', 1.89);
  assert.ok(same([textAt(moving(comingTwo, two.of), 'lunch at noon?'), textAt(moving(readingTwo, two.of), 'as shipped: ham 0.80'), barsAt(moving(readingTwo, two.of), 168)],
    [[[28, 169.744, 0.2]], [[28, 185.744, 0.2]], [[300, 20, TRACK], [300, 0.64, RED], [412, 80, TRACK], [412, 2.56, RED]]]), 'two rows coming and being read');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: its rows, the rows read wrong, the places of the largest shares of those
  // rows, the rows that the rule reads as the teacher named, and the number of rings.
  const facts = (c) => [c.name, c.given.rows.length, misread(c.traced), misread(c.traced).map((row) => c.given.rows[row].shares.indexOf(Math.max(...c.given.rows[row].shares))), c.traced.fixed, scheduleFor(c).length];
  assert.deepEqual(RUNS.map(facts), [['the lesson', 4, [0, 3], [3, 1], 4, 19], ['two classes', 2, [0], [1], 2, 13], ['three rows', 3, [0, 1], [0, 0], 2, 17]], 'what each run is');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected_ = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected_), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1501 + 2 * 601, 'every moment counted');
  assert.ok(held > 820 && moved > 1630, `${held} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightEdge(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('a ring is as wide as its text measures on a canvas that can measure, in the font of the lines, and starts where the words before it end', () => {
  // A canvas that measures 7 px a character in the 10.5 px font of the lines and 9 px in any other: the ring around the
  // classes, 3.19 seconds in, ends at 748 + 7 * 8 = 804, and is 504 + 6 + 10.704 = 520.704 px wide; the ring around
  // 1.00, 2.69 seconds into the step of the rows read wrong, starts at 28 + 7 * 97 - 3 - 5.352 = 698.648 and is
  // 7 * 4 + 6 + 10.704 = 44.704 px wide.
  const measuring = (seconds) => { const out = recorder(); let font = '';
    const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? (text) => ({ width: String(text).length * (font.startsWith('10.5px') ? 7 : 9) }) : target[key]),
      set: (target, key, value) => { if (key === 'font') font = value; target[key] = value; return true; } });
    drawScene(ctx, scene(seconds)); return out; };
  assert.ok(same([ringsOf(measuring(at('rows', 3.19))), ringsOf(measuring(at('wrong', 2.69)))], [[[291.648, 61.648, 520.704, 24.704, INK, 1, 1.5]], [[698.648, 369.648, 44.704, 24.704, INK, 1, 1.5]]]), 'the rings measured');
  // Where the canvas cannot measure, 6.3 px a character, counted as a reader counts them: two faces are two characters.
  assert.deepEqual([widthOf({ measureText: (text) => ({ width: text.length * 7 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc'), widthOf({ measureText: () => undefined }, '\u{1F600}\u{1F601}'), CHAR],
    [21, 3 * 6.3, 2 * 6.3, 6.3], 'a text is measured by the canvas where it can measure');
});
