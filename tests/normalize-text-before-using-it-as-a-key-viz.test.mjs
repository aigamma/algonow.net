// The lesson animation must replay the real keys: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, pyAscii, keyShipped, oneForm, foldCase, squeeze, key, visible, group, STEPS, STEP_BEATS,
  X_NAME, X_TEXT, COLUMNS, CHIP, rowY, W, H, SHIFT, JOIN, groupsOf } from '../scenarios/normalize-text-before-using-it-as-a-key/visuals/textKeysModel.js';

const at = (relative) => new URL(`../scenarios/normalize-text-before-using-it-as-a-key/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('names.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const NAMES = data.records.map(([, name]) => name);
const KEYS = ['jos\u00e9 pe\u00f1a', 'zo\u00eb lambert', 'j\u00f6rg weiss', 'griffin shaw', 'max berg'];
const GROUPS = { shipped: [1, 2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 10], steps: [[1, 1, 2, 3, 3, 4, 5, 6, 7, 7, 8, 9], [1, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 7], [1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5]] };
const WHOLE = { shipped: [false, false, false, false, false, false, false, false, false, false, true, true],
  steps: [[false, false, false, true, true, false, false, false, true, true, false, false], [true, true, true, true, true, false, false, false, true, true, false, false], new Array(12).fill(true)] };
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The group number that is written in one column for one row, with the color of its box, or null when there is none.
function chipAt(picture, column, place) {
  const box = picture.rects.find((rect) => rect.w === CHIP && near(rect.x, COLUMNS[column]) && near(rect.y, rowY(place) + 3));
  if (!box) return null;
  const number = picture.written.find((entry) => near(entry.x, COLUMNS[column] + CHIP / 2) && near(entry.y, rowY(place) + 14.5));
  return { number: Number(number.text), color: box.color, alpha: box.alpha, ink: number.color };
}
const textAt = (picture, x, place) => picture.written.find((entry) => near(entry.x, x) && near(entry.y, rowY(place) + 14));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(NAMES.map(pyAscii), expected.records.map((record) => record.shown), 'ascii, as Python prints every name');
  assert.deepEqual([pyAscii('Jose\u0301'), pyAscii('\ufb03'), pyAscii('a\\b'), pyAscii('\ufeffMax'), pyAscii('\u{1f600}')], ["'Jose\\u0301'", "'\\ufb03'", "'a\\\\b'", "'\\ufeffMax'", "'\\U0001f600'"]);
  assert.deepEqual(NAMES.map(key), [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4].map((customer) => KEYS[customer]));
  assert.deepEqual([keyShipped('  Max Berg '), keyShipped(NAMES[1]) === keyShipped(NAMES[0]), keyShipped(NAMES[7])], ['max berg', false, 'j\u00f6rg  wei\u00df']);
  assert.deepEqual([oneForm(NAMES[1]), oneForm(NAMES[4]), oneForm(NAMES[9]), oneForm('  J\u00d6RG  ')], [NAMES[0], 'Zo\u00eb Lambert', 'Griffin Shaw', '  J\u00d6RG  ']);
  assert.deepEqual([foldCase('Wei\u00df'), foldCase('WEISS'), foldCase('JOS\u00c9'), foldCase('  A  B ')], ['weiss', 'weiss', 'jos\u00e9', '  a  b ']);
  assert.deepEqual([squeeze('  one  two   three '), squeeze('a\u00a0b'), squeeze('a\u200bb'), squeeze('   '), squeeze('\ufeffa')], ['one two three', 'a b', 'a\u200bb', '', '\ufeffa'], 'white space as Python takes it: a no-break space is one, and a byte order mark is not');
  assert.deepEqual([...group(data.records, key)], [[KEYS[0], ['c01', 'c02', 'c03']], [KEYS[1], ['c04', 'c05']], [KEYS[2], ['c06', 'c07', 'c08']], [KEYS[3], ['c09', 'c10']], [KEYS[4], ['c11', 'c12']]]);
  assert.deepEqual([group(data.records, keyShipped).size, STEPS.map(([, make]) => group(data.records, make).size)], [10, [9, 7, 5]]);
  const { more, invisible } = data.practice;
  assert.deepEqual([visible('\ufeffMax', invisible), visible('Grif\u00adfin\u00ad Shaw', invisible), visible(NAMES[0], invisible)], ['Max', 'Griffin Shaw', NAMES[0]]);
  assert.deepEqual(more.map(([, name]) => key(visible(name, invisible))), [KEYS[4], KEYS[1], KEYS[3]]);
  assert.deepEqual([NAMES.length, NAMES[9]], [12, 'Gri\ufb03n Shaw'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'form', 'fold', 'squeeze', 'totals', 'practice']);
  assert.deepEqual(STEP_BEATS, ['form', 'fold', 'squeeze']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 conversations of 5 customers', 'Each name is shown as ascii prints it',
    'It puts the 12 names in 10 groups, where there are 5 customers',
    'Step one, one form: accents join their letters', '9 groups are left of 12',
    'Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. 7 groups are left',
    'Step three, spaces are squeezed: none at the ends, and one between words. 5 groups are left, one for each customer',
    'there are 5 customers, where what shipped counted 10',
    'The 15 conversations are 8 customers before the change, and 5 after it']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 conversations, each with the name of the customer as exported',
    "c02  'Jose\\u0301 Pen\\u0303a'   'jose\\u0301 pen\\u0303a'   'jos\\xe9 pe\\xf1a'", "c07  'J\\xd6RG WEISS'           'j\\xf6rg weiss'           'j\\xf6rg weiss'",
    'as shipped:    10 customers', 'with the rule:  5 customers', "  'j\\xf6rg weiss'     c06 c07 c08"]) assert.ok(output.includes(printed), printed);
  for (const printed of ['15 conversations: the twelve of the worked example, and three more', 'without the change: 8 customers', 'with the change:    5 customers', "  'max berg'          c11 c12 c13"]) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every group number is written in its column, green where the group holds the whole customer and red where it does not', () => {
  const end = drawn(timeline.duration);
  NAMES.forEach((name, place) => {
    assert.deepEqual(chipAt(end, 0, place), { number: GROUPS.shipped[place], color: WHOLE.shipped[place] ? GREEN : RED, alpha: 1, ink: BG }, `as shipped, row ${place}`);
    GROUPS.steps.forEach((groups, step) => {
      assert.deepEqual(chipAt(end, step + 1, place), { number: groups[place], color: WHOLE.steps[step][place] ? GREEN : RED, alpha: 1, ink: BG }, `step ${step + 1}, row ${place}`);
    });
    assert.equal(textAt(end, X_NAME, place).text, pyAscii(name), 'the name as exported');
    assert.deepEqual([textAt(end, X_TEXT, place).text, textAt(end, X_TEXT, place).color], [pyAscii(key(name)), GREEN], 'and its key');
  });
  assert.equal(end.rects.filter((rect) => rect.w === CHIP).length, 48, 'four columns of twelve');
  const under = rowY(12) + 16;
  assert.deepEqual(COLUMNS.map((x) => { const entry = end.written.find((item) => near(item.x, x) && near(item.y, under)); return [entry.text, entry.color]; }),
    [['10 groups', RED], ['9 groups', DIM], ['7 groups', DIM], ['5 groups', GREEN]]);
  assert.deepEqual(COLUMNS.map((x) => end.written.find((item) => near(item.x, x) && item.y === 62).text), ['as shipped', 'one form', 'case folded', 'spaces squeezed']);
  // In the last column the numbers are those of the customers, and each one is whole.
  assert.deepEqual(NAMES.map((name, place) => chipAt(end, 3, place).number), expected.records.map((record) => record.customer));
});

test('the key that shipped is shown first, and each step shows its texts before its groups', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shippedRows > 0) assert.ok(near(now.listed, 12), `the names are listed before a group is written ${where}`);
    if (now.textStep >= 0) assert.ok(near(now.shippedRows, 12) && now.shippedLine === 1, `what shipped is told in full before the first step ${where}`);
    now.stepRows.forEach((rows, step) => {
      if (rows > 0) assert.ok(now.textStep >= step, `the texts of step ${step + 1} are shown before its groups ${where}`);
      if (rows > 0 && step > 0) assert.ok(near(now.stepRows[step - 1], 12), `step ${step} is complete before step ${step + 1} ${where}`);
    });
    if (now.ruleLine > 0) assert.ok(near(now.stepRows[2], 12), where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
    assert.equal(now.stepNow, STEP_BEATS.indexOf(now.beat), where);
  }
  // During a step the texts that it changes stand out, and the others step back.
  const expectChanged = [[1, 4, 9], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [7, 11]];
  STEP_BEATS.forEach((kind, step) => {
    const picture = drawn(beatOf(kind).start + 0.3);
    const bright = NAMES.map((name, place) => (textAt(picture, X_TEXT, place).color === INK ? place : -1)).filter((place) => place >= 0);
    assert.deepEqual(bright, expectChanged[step], `the texts that step ${step + 1} changes`);
    NAMES.forEach((name, place) => assert.equal(textAt(picture, X_TEXT, place).text, expected.records[place].steps[step].text));
    assert.equal(chipAt(picture, step + 1, 0), null, 'the groups of a step come after its texts');
  });
  const early = drawn(endOf('shipped'));
  assert.ok(NAMES.every((name, place) => textAt(early, X_TEXT, place) === undefined), 'before the first step there is no second text');
  assert.ok(!early.written.some((entry) => entry.text === 'one form'), 'and no column for it');
  const half = drawn(beatOf('shipped').start + 1.6);
  assert.ok(chipAt(half, 0, 0) && chipAt(half, 0, 11) === null, 'the groups are written from the top down');
});

test('the final scene holds every name, every column, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.shippedRows, end.stepRows, end.textStep, end.stepNow, end.shippedLine, end.ruleLine, end.practiceLine], [12, 12, [12, 12, 12], 2, -1, 1, 1, 1]);
  assert.deepEqual(end.records.map((record) => [record.id, record.shipped.group, record.steps.map((step) => step.group)]),
    NAMES.map((name, place) => [`c${String(place + 1).padStart(2, '0')}`, GROUPS.shipped[place], GROUPS.steps.map((groups) => groups[place])]));
  assert.deepEqual(end.records.map((record) => [record.shipped.whole, ...record.steps.map((step) => step.whole)]), NAMES.map((name, place) => [WHOLE.shipped[place], ...WHOLE.steps.map((whole) => whole[place])]));
  assert.deepEqual([end.counts, end.practice, end.customers, end.labels], [{ exported: 12, shipped: 10, steps: [9, 7, 5] }, { conversations: 15, before: 8, after: 5 }, 5, ['one form', 'case folded', 'spaces squeezed']]);
  assert.deepEqual(trace.records.map((record) => record.length), [9, 11, 9, 11, 11, 9, 10, 13, 12, 10, 8, 9], 'the names that look alike differ in length');
});

test('every sampled moment is consistent: twelve names, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.records.length, 12);
    const values = [now.listed, now.shippedRows, ...now.stepRows, now.textStep, now.shippedLine, now.ruleLine, now.practiceLine];
    for (const value of [now.listed, now.shippedRows, ...now.stepRows]) assert.ok(value >= 0 && value <= 12);
    for (const value of values.slice(6)) assert.ok(value >= 0 && value <= 1);
    assert.ok([-1, 0, 1, 2].includes(now.textStep));
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).shippedRows, scene(0).textStep], [0, 0, -1]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve names, and the group that each key puts them in', 'id', 'name as exported', 'after step three: the key', 'the key of the lesson, from the names as exported',
    'as shipped, outer spaces removed and lower case: 10 customers are counted, where there are 5',
    'with the rule, one form, case folded, spaces squeezed: 5 customers, each with one key',
    'practice: with three names that hold characters that cannot be seen, 8 customers before the change and 5 after',
    'the group holds the whole customer', 'the customer is in more than one group']) assert.ok(texts.includes(text), text);
  assert.ok(written.every((entry) => /^[\x20-\x7e]*$/.test(entry.text)), 'every text in the picture is plain characters, as in the Python output');
  assert.deepEqual(['after step one', 'after step two'].map((header, step) => drawn(beatOf(STEP_BEATS[step]).start + 0.3).written.some((entry) => entry.text === header)), [true, true]);
});

// ---------------------------------------------------------------- the motion
// Every name slides into the list, every group number is written in from the left as its column is swept down, and
// in each column a line joins the names that share a key, drawn down with the sweep: more names are joined, and the
// lines grow, at every step of the key.
const motionAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END_SCENE = scene(timeline.duration);

test('every name slides into the list, and every group number is written in from the left', () => {
  let names = 0;
  for (const t of momentsOf(timeline, 'intro')) {
    for (const text of motionAt(t).texts.filter((item) => NAMES.some((name) => pyAscii(name) === item.text))) {
      assert.ok(text.x >= X_NAME - SHIFT - 1e-9 && text.x <= X_NAME + 1e-9, `a name keeps between its start and its place (${t})`);
      if (text.x < X_NAME - 1) names += 1;
    }
  }
  assert.ok(names > 5, 'the names are seen sliding in');
  ['shipped', ...STEP_BEATS].forEach((kind, column) => {
    let chips = 0;
    for (const t of momentsOf(timeline, kind)) {
      for (const rect of motionAt(t).rects.filter((item) => item.w === CHIP && item.x > COLUMNS[column] - SHIFT - 1 && item.x < COLUMNS[column] + 1)) {
        assert.ok(rect.x >= COLUMNS[column] - SHIFT - 1e-9 && rect.x <= COLUMNS[column] + 1e-9, `${kind}: a number keeps between its start and its column (${t})`);
        if (rect.x < COLUMNS[column] - 1) chips += 1;
      }
    }
    assert.ok(chips > 5, `${kind}: the numbers are seen coming in`);
  });
});

test('in each column a line joins exactly the names that share a key, drawn down as the column is written', () => {
  const joins = (t, column) => motionAt(t).paths.filter((path) => path.kind === 'stroke' && near(path.box[0], COLUMNS[column] + CHIP + JOIN + 0.5) && path.box[3] > path.box[1]);
  const columns = groupsOf(END_SCENE.records);
  assert.deepEqual(columns, [GROUPS.shipped, ...GROUPS.steps]);
  columns.forEach((groups, column) => {
    const expectedLines = [...new Set(groups)].map((number) => groups.map((value, place) => (value === number ? place : -1)).filter((place) => place >= 0))
      .filter((members) => members.length > 1).map((members) => [rowY(members[0]) + 10.5, rowY(members[members.length - 1]) + 10.5]);
    assert.deepEqual(joins(timeline.duration, column).map((path) => [path.box[1], path.box[3]]), expectedLines, `column ${column}: one line for each key that several names share`);
    const arms = motionAt(timeline.duration).paths.filter((path) => path.kind === 'stroke' && near(path.box[0], COLUMNS[column] + CHIP + 2) && path.box[1] === path.box[3]);
    const joined = groups.map((value, place) => (groups.filter((other) => other === value).length > 1 ? place : -1)).filter((place) => place >= 0);
    assert.deepEqual(arms.map((path) => path.box[1]).sort((a, b) => a - b), joined.map((place) => rowY(place) + 10.5), `column ${column}: an arm to every name that shares its key`);
  });
  assert.deepEqual(columns.map((groups) => new Set(groups).size), [10, 9, 7, 5], 'fewer groups at every step');
  const lastLine = (t) => joins(t, 3).reduce((longest, path) => Math.max(longest, path.box[3] - path.box[1]), 0);
  assert.ok(momentsOf(timeline, 'squeeze').some((t) => lastLine(t) > 0 && lastLine(t) < 2 * ROW_PITCH - 1), 'a line is seen being drawn down');
});
const ROW_PITCH = rowY(1) - rowY(0);
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twelve names (alternate-inputs.json): six customers, each
// written two ways, where the key that shipped counts eleven; then three Japanese customers, each written four ways,
// where it counts nine and no name holds a sharp s. Their traces (alternate-traces.json) are what the Python suite
// derives from the real functions. The tests below hold each to what the lesson's own names are held to, against what is
// worked out here apart from the model: the text after each step by the forms of the Unicode Standard taken another way,
// the customers by the longer recipe for a caseless match, the groups, the practice, the captions, and the picture,
// written again from the published steps.
import { createHash } from 'node:crypto';
import { micro, motionRecorder } from './helpers/lesson-motion.mjs';
import { PREFIX, INPUT, COUNT, MORE, INVISIBLE, ALPHABET, ID, NAME, TEXT } from '../scenarios/normalize-text-before-using-it-as-a-key/visuals/textKeysModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's names");
const FURTHER_LABELS = ['the six customers', 'the three customers'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const BEATS = ['intro', 'shipped', 'form', 'fold', 'squeeze', 'totals', 'practice'];
const SECONDS = { intro: 4.2, shipped: 4.6, form: 4.6, fold: 4.4, squeeze: 4.4, totals: 4.2, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const TITLE = 'twelve names, and the group that each key puts them in';
const LABELS = ['one form', 'case folded', 'spaces squeezed'];
// The three characters that cannot be seen, as the practice answer lists them: a byte order mark, a zero-width space
// and a soft hyphen.
const HIDDEN = ['\ufeff', '\u200b', '\u00ad'];

// What Python takes for white space, by number: the tab, line feed, line and form feeds and return, the four
// separators of files, groups, records and units, the space, the next line, the no-break space, the Ogham space mark,
// the eleven spaces from the en quad to the hair space, the line and paragraph separators, the narrow no-break space, the
// medium mathematical space and the ideographic space.
const WHITE = new Set([0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680, ...Array.from({ length: 11 }, (unused, k) => 0x2000 + k),
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000]);
const isWhite = (char) => WHITE.has(char.codePointAt(0));
// ascii, written again: in quotes, each character outside printable ASCII as its number, in two, four or eight
// hexadecimal digits, and a tab, a line feed, a return and a backslash as their escapes.
const asciiOf = (text) => `'${Array.from(text, (char) => {
  const point = char.codePointAt(0);
  const named = { 0x09: '\\t', 0x0a: '\\n', 0x0d: '\\r', 0x5c: '\\\\' }[point];
  if (named) return named;
  if (point >= 0x20 && point < 0x7f) return char;
  const digits = point < 0x100 ? 2 : (point < 0x10000 ? 4 : 8);
  return `\\${{ 2: 'x', 4: 'u', 8: 'U' }[digits]}${point.toString(16).padStart(digits, '0')}`;
}).join('')}'`;
// The text after each step, worked out another way: one form as the compatibility shapes taken apart and every letter
// joined again; the case folded character by character, as capitals and then small letters, and the forms taken again;
// and the spaces squeezed by a walk through the characters. What shipped is lowered before its outer spaces go.
const formAgain = (text) => text.normalize('NFKD').normalize('NFC');
const foldEach = (text) => Array.from(text, (char) => char.toUpperCase().toLowerCase()).join('');
const foldAgain = (text) => foldEach(text).normalize('NFKD').normalize('NFC');
const wordsOf = (text) => {
  const words = [];
  let word = '';
  for (const char of text) {
    if (!isWhite(char)) word += char;
    else if (word) { words.push(word); word = ''; }
  }
  return word ? [...words, word] : words;
};
const squeezeAgain = (text) => wordsOf(text).join(' ');
const shippedAgain = (text) => {
  const chars = [...text.toLowerCase()];
  let from = 0;
  let to = chars.length;
  while (from < to && isWhite(chars[from])) from += 1;
  while (to > from && isWhite(chars[to - 1])) to -= 1;
  return chars.slice(from, to).join('');
};
// A caseless match of compatible texts, as the Unicode Standard defines it (D146), the case folded character by
// character, with the words of the result joined by one space: the same texts match as under the key of the lesson.
const caselessAgain = (text) => wordsOf(foldEach(foldEach(text.normalize('NFD')).normalize('NFKD')).normalize('NFKD')).join(' ');
// The number of the group of each text, from one, in the order in which the texts are first seen.
const numberedOf = (texts) => {
  const seen = [];
  return texts.map((text) => { if (!seen.includes(text)) seen.push(text); return seen.indexOf(text) + 1; });
};
const rowsOf = (groups, place) => groups.flatMap((value, at) => (value === groups[place] ? [at] : []));
// The trace, worked out another way than the model: the customers by the caseless match, each step as above, each text
// written by asciiOf, the groups numbered by numberedOf, and the practice counted by the caseless match after the
// characters that cannot be seen are taken out.
const WORKED = new WeakMap();
const workedOut = (input) => {
  if (WORKED.has(input)) return WORKED.get(input);
  const names = input.records.map(([, name]) => name);
  const matched = names.map(caselessAgain);
  const customers = numberedOf(matched);
  const shipped = numberedOf(names.map(shippedAgain));
  const texts = names.map((name) => { const one = formAgain(name); const two = foldAgain(one); return [one, two, squeezeAgain(two)]; });
  const stepped = [0, 1, 2].map((step) => numberedOf(texts.map((three) => three[step])));
  const whole = (groups, place) => JSON.stringify(rowsOf(groups, place)) === JSON.stringify(rowsOf(customers, place));
  const everyone = [...input.records, ...input.practice.more].map(([, name]) => name);
  const seen = (name) => [...name].filter((char) => !HIDDEN.includes(char)).join('');
  const worked = {
    records: input.records.map(([id, name], place) => ({
      id, shown: asciiOf(name), length: [...name].length, customer: customers[place],
      shipped: { group: shipped[place], whole: whole(shipped, place) },
      steps: stepped.map((groups, step) => ({ text: asciiOf(texts[place][step]), group: groups[place], whole: whole(groups, place) })),
    })),
    labels: LABELS,
    counts: { exported: new Set(names).size, shipped: Math.max(...shipped), steps: stepped.map((groups) => Math.max(...groups)) },
    keys: [...new Set(matched)].map((text) => asciiOf(text.normalize('NFC'))),
    practice: { conversations: everyone.length, before: new Set(everyone.map(caselessAgain)).size, after: new Set(everyone.map((name) => caselessAgain(seen(name)))).size },
  };
  WORKED.set(input, worked);
  return worked;
};
const traceHolds = (built, input, label) => assert.deepEqual(built, workedOut(input), `${label}: the trace is what the forms of the Unicode Standard and a caseless match give`);
// The group of every row in each column: as shipped, then after each step.
const columnsOf = (worked) => [worked.records.map((record) => record.shipped.group), ...[0, 1, 2].map((step) => worked.records.map((record) => record.steps[step].group))];

// The captions' claims, checked by the model's functions, called as the lesson calls them: step one joins every accent
// that can join and makes every other shape plain; step two leaves no capital and no sharp s; step three leaves no space
// at an end and one between words; every group, as shipped or after a step, holds names of one customer, so that a red
// box always stands for a customer counted in more than one group and a green one for a whole customer; and each of the
// practice's names holds a character that cannot be seen, which the practice answer takes out.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  for (const [id, name] of input.records) {
    const one = oneForm(name);
    const two = foldCase(one);
    const three = key(name);
    assert.deepEqual([one.normalize('NFC'), one.normalize('NFKC')], [one, one], `${label}, ${id}: after step one every accent that can join its letter has, and every other shape is the plain one`);
    assert.deepEqual([two.toLowerCase(), two.includes('\u00df')], [two, false], `${label}, ${id}: after step two no capital is left, and no sharp s`);
    assert.equal(three, squeezeAgain(three), `${label}, ${id}: after step three no space at an end, and one between words`);
    assert.deepEqual([three, keyShipped(name) === shippedAgain(name), key(keyShipped(name))], [squeeze(two), true, three], `${label}, ${id}`);
  }
  const customers = w.records.map((record) => record.customer);
  columnsOf(w).forEach((groups, column) => {
    groups.forEach((number, place) => {
      assert.deepEqual(new Set(rowsOf(groups, place).map((at) => customers[at])), new Set([customers[place]]), `${label}, column ${column}: a group holds names of one customer`);
      const split = new Set(rowsOf(customers, place).map((at) => groups[at])).size > 1;
      const whole = column === 0 ? w.records[place].shipped.whole : w.records[place].steps[column - 1].whole;
      assert.equal(whole, !split, `${label}, column ${column}, row ${place + 1}: green for a whole customer, red for one in more than one group`);
    });
  });
  assert.deepEqual(columnsOf(w)[3], customers, `${label}: the key of the lesson puts each customer in one group`);
  assert.ok(w.counts.shipped > w.keys.length, `${label}: as shipped a customer is counted twice`);
  assert.deepEqual([group(input.records, keyShipped).size, ...STEPS.map(([, make]) => group(input.records, make).size), group(input.records, key).size],
    [w.counts.shipped, ...w.counts.steps, w.keys.length], `${label}: the groups of the lesson's own group`);
  for (const [id, name] of input.practice.more) {
    assert.ok(HIDDEN.some((char) => name.includes(char)), `${label}, ${id}: the practice's name holds a character that cannot be seen`);
    assert.ok(!HIDDEN.some((char) => visible(name, input.practice.invisible).includes(char)), `${label}, ${id}: and the practice answer takes it out`);
  }
};

// The captions and the lines at the bottom, written from what is worked out here.
const captionsFor = (input) => {
  const w = workedOut(input);
  const customers = w.keys.length;
  const sharp = input.records.some(([, name]) => formAgain(name).includes('\u00df'));
  return [
    `12 conversations of ${customers} customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.`,
    `As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in ${w.counts.shipped} groups, where there are ${customers} customers.`,
    `Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. ${w.counts.steps[0]} groups are left of ${w.counts.exported}.`,
    `Step two, the case is folded: capitals become small letters${sharp ? ', and a sharp s becomes ss' : ''}. ${w.counts.steps[1]} groups are left.`,
    `Step three, spaces are squeezed: none at the ends, and one between words. ${customers} groups are left, one for each customer.`,
    `With the rule there are ${customers} customers, where what shipped counted ${w.counts.shipped}. A customer who is counted twice can land on both sides of a split.`,
    `Practice variation: three more names hold characters that cannot be seen. The 15 conversations are ${w.practice.before} customers before the change, and ${w.practice.after} after it.`,
  ];
};
const linesUnder = (w) => [
  `as shipped, outer spaces removed and lower case: ${w.counts.shipped} customers are counted, where there are ${w.keys.length}`,
  `with the rule, one form, case folded, spaces squeezed: ${w.keys.length} customers, each with one key`,
  `practice: with three names that hold characters that cannot be seen, ${w.practice.before} customers before the change and ${w.practice.after} after`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
const PLAIN_ID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
// The characters a name may hold, as ranges of numbers.
const ALLOWED = [[0x09, 0x09], [0x20, 0x26], [0x28, 0x5b], [0x5d, 0x7e], [0xa0, 0xac], [0xae, 0x130], [0x132, 0x24f], [0x300, 0x34e], [0x350, 0x36f], [0x1e00, 0x1e9d],
  [0x1e9f, 0x1eff], [0x2000, 0x200a], [0x202f, 0x202f], [0x205f, 0x205f], [0x3000, 0x3000], [0xfb00, 0xfb06], [0xff10, 0xff19], [0xff21, 0xff3a], [0xff41, 0xff5a]];
const allowedChar = (char) => ALLOWED.some(([low, high]) => char.codePointAt(0) >= low && char.codePointAt(0) <= high);
// The picture that sets the limits, written here again: an id from 28 px, a name from 62 px and the text after a step
// from 236 px, in characters of 6.3 px, 0.6 em of the 10.5 px text; the box of a group as shipped from 420 px; and each
// text ends at least 2 px before what follows it on its row.
const CHARACTER = 6.3;
const endsBefore = (from, length, next) => from + CHARACTER * length <= next - 2;
// The accents a text holds apart from their letters, by their category of mark.
const marksIn = (text) => [...text].filter((char) => /\p{M}/u.test(char)).length;
// Each is asked only once those before it hold.
const conditionsOf = (input) => {
  const everyone = () => [...input.records, ...input.practice.more];
  const names = () => input.records.map(([, name]) => name);
  const w = () => workedOut(input);
  // Each line beside a column joins rows that no other line reaches: no row inside the rows a line joins is of another
  // group of more than one name.
  const linesApart = () => columnsOf(w()).every((groups) => groups.every((number, place) => {
    const rows = rowsOf(groups, place);
    if (rows.length < 2) return true;
    return groups.slice(rows[0], rows[rows.length - 1] + 1).every((other) => other === number || groups.filter((value) => value === other).length === 1);
  }));
  return [
    ['the input is records and practice', () => holdsJust(input, INPUT)],
    ['the practice is more names and the three characters that cannot be seen, as the practice answer lists them',
      () => holdsJust(input.practice, ['more', 'invisible']) && Array.isArray(input.practice.invisible) && input.practice.invisible.length === 3
        && HIDDEN.every((char, k) => input.practice.invisible[k] === char)],
    ['twelve records, as the title counts twelve names', () => Array.isArray(input.records) && input.records.length === 12],
    ['three more, as the caption of the practice says three more names', () => Array.isArray(input.practice.more) && input.practice.more.length === 3],
    ['each record an id and a name, two texts', () => everyone().every((one) => Array.isArray(one) && one.length === 2 && one.every((part) => typeof part === 'string'))],
    ['each id of plain letters and digits, ending at least 2 px before the names', () => everyone().every(([id]) => id.length > 0 && [...id].every((char) => PLAIN_ID.includes(char)) && endsBefore(28, id.length, 62))],
    ['an id for each record', () => new Set(everyone().map(([id]) => id)).size === everyone().length],
    ["each character of a name one a name may hold, and one that cannot be seen only in the practice's names",
      () => names().every((name) => [...name].every(allowedChar)) && input.practice.more.every(([, name]) => [...name].every((char) => allowedChar(char) || HIDDEN.includes(char)))],
    ["each of the practice's names holds a character that cannot be seen", () => input.practice.more.every(([, name]) => HIDDEN.some((char) => name.includes(char)))],
    ['each name, as ascii writes it, ends at least 2 px before the text of its key', () => names().every((name) => endsBefore(62, asciiOf(name).length, 236))],
    ['each text after a step ends at least 2 px before the box of its group as shipped', () => w().records.every((record) => record.steps.every((step) => endsBefore(236, step.text.length, 420)))],
    ['two customers at least, as the captions count them in the plural', () => w().keys.length >= 2],
    ['more groups as shipped than customers, as the captions say a customer is counted twice', () => w().counts.shipped > w().keys.length],
    ['a name with an accent apart from its letter, and one with another shape of a character',
      () => names().some((name) => marksIn(name.normalize('NFC')) < marksIn(name)) && names().some((name) => name.normalize('NFKD') !== name.normalize('NFD'))],
    ['a name with a capital in its one form', () => names().some((name) => /\p{Lu}/u.test(name.normalize('NFKC')))],
    ['each line beside a column joins rows that no other line reaches', linesApart],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const COLUMN_AT = [420, 540, 660, 780];
const rowAt = (place) => 78 + 21 * place;
// Where everything stands at a moment, from the published steps alone: the twelve names are listed in 1.8 s from 0.4 s;
// the groups as shipped are written down in 2.0 s from 0.6 s, and the line of what shipped comes in over 0.5 s from 3.0
// s; in each step the texts change at its start, and its groups are written down in 1.8 s from 1.2 s; the line of the
// rule comes in over 0.5 s from 0.5 s into the totals, and the practice line from 0.6 s into the practice. Each row
// slides in from 24 px to the left while its sweep goes down three rows more, as the same sweep carried on for fifteen
// rows in fifteen twelfths of its time.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of BEATS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[BEATS[place]]);
  if (index < 0) index = BEATS.length - 1;
  const local = t - starts[index];
  const of = (step, from, duration) => {
    const at = BEATS.indexOf(step);
    return index > at ? 1 : (index === at ? ramp01(local, from, duration) : 0);
  };
  const sweep = (step, from, duration) => [of(step, from, duration) * 12, of(step, from, duration * (12 + 3) / 12) * (12 + 3)];
  const w = workedOut(replay.data);
  const [listed, listedSlide] = sweep('intro', 0.4, 1.8);
  const [shippedRows, shippedSlide] = sweep('shipped', 0.6, 2.0);
  const steps = ['form', 'fold', 'squeeze'].map((step) => sweep(step, 1.2, 1.8));
  return {
    t, index, kind: BEATS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w,
    textStep: index < 2 ? -1 : Math.min(index - 2, 2), stepNow: index >= 2 && index <= 4 ? index - 2 : -1,
    listed, shippedRows, stepRows: steps.map(([rows]) => rows),
    shippedLine: of('shipped', 3.0, 0.5), ruleLine: of('totals', 0.5, 0.5), practiceLine: of('practice', 0.6, 0.5),
    slides: { listed: listedSlide, shipped: shippedSlide, steps: steps.map(([, slide]) => slide) },
  };
};
const SCENE_KEYS = ['beat', 'beatIndex', 'caption', 'counts', 'customers', 'finished', 'labels', 'listed', 'practice', 'practiceLine', 'records', 'ruleLine', 'shippedLine',
  'shippedRows', 'slides', 'stepNow', 'stepRows', 't', 'textStep'];
const microAll = (value) => (typeof value === 'number' ? micro(value) : (Array.isArray(value) ? value.map(microAll)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, microAll(one)])) : value)));
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t), now.textStep, now.stepNow], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t), paced.textStep, paced.stepNow], where);
  assert.deepEqual([now.records, now.labels, now.counts, now.practice, now.customers], [paced.w.records, paced.w.labels, paced.w.counts, paced.w.practice, paced.w.keys.length], where);
  assert.deepEqual(microAll([now.listed, now.shippedRows, now.stepRows, now.shippedLine, now.ruleLine, now.practiceLine, now.slides]),
    microAll([paced.listed, paced.shippedRows, paced.stepRows, paced.shippedLine, paced.ruleLine, paced.practiceLine, paced.slides]), `${where}: how far each sweep, slide and line has come`);
  return paced;
};
// Where a row's number in a column stands and how solid it is, or null before it is written.
const chipsOf = (paced, place) => {
  const record = paced.w.records[place];
  const one = (alpha, column, number, whole, slide) => (alpha > 0 ? { alpha, x: COLUMN_AT[column] - 24 * (1 - easeOf(slide)), number, whole } : null);
  return [one(clampOf(paced.shippedRows - place), 0, record.shipped.group, record.shipped.whole, clampOf((paced.slides.shipped - place) / 3)),
    ...record.steps.map((step, k) => one(clampOf(paced.stepRows[k] - place), k + 1, step.group, step.whole, clampOf((paced.slides.steps[k] - place) / 3)))];
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const add = (text, x, y, color, alpha = 1, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  add(TITLE, 28, 30, INK_COLOR, 1, 'left', 13);
  add('id', 28, 62, DIM_COLOR);
  add('name as exported', 62, 62, DIM_COLOR);
  if (paced.textStep >= 0) add(['after step one', 'after step two', 'after step three: the key'][paced.textStep], 236, 62, DIM_COLOR);
  if (paced.shippedRows > 0) add('as shipped', 420, 62, DIM_COLOR);
  LABELS.forEach((text, k) => { if (paced.stepRows[k] > 0 || paced.textStep >= k) add(text, COLUMN_AT[k + 1], 62, DIM_COLOR); });
  if (paced.textStep >= 0) add('the key of the lesson, from the names as exported', 540, 46, DIM_COLOR);
  w.records.forEach((record, place) => {
    const shown = clampOf(paced.listed - place);
    if (shown <= 0) return;
    const y = rowAt(place);
    const enter = 24 * (1 - easeOf(clampOf((paced.slides.listed - place) / 3)));
    add(record.id, 28 - enter, y + 14, DIM_COLOR, shown);
    add(record.shown, 62 - enter, y + 14, INK_COLOR, shown);
    if (paced.textStep >= 0) {
      const text = record.steps[paced.textStep].text;
      const changed = text !== (paced.textStep === 0 ? record.shown : record.steps[paced.textStep - 1].text);
      add(text, 236, y + 14, paced.stepNow === paced.textStep ? (changed ? INK_COLOR : DIM_COLOR) : GREEN_COLOR);
    }
    for (const chip of chipsOf(paced, place)) if (chip) add(String(chip.number), chip.x + 20, y + 14.5, BG_COLOR, chip.alpha, 'center');
  });
  const under = rowAt(12) + 16;
  if (paced.shippedRows >= 12) add(`${w.counts.shipped} groups`, 420, under, RED_COLOR);
  w.counts.steps.forEach((count, k) => { if (paced.stepRows[k] >= 12) add(`${count} groups`, COLUMN_AT[k + 1], under, count === w.keys.length ? GREEN_COLOR : DIM_COLOR); });
  const lines = linesUnder(w);
  add(lines[0], 28, 376, RED_COLOR, paced.shippedLine);
  add(lines[1], 28, 394, GREEN_COLOR, paced.ruleLine);
  add(lines[2], 28, 412, AMBER_COLOR, paced.practiceLine);
  add('the group holds the whole customer', 54, 461, DIM_COLOR);
  add('the customer is in more than one group', 334, 461, DIM_COLOR);
  add('names that share a key', 650, 461, DIM_COLOR);
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. The box of
// each group number, green for a whole customer and red for one in more than one group, where it has slid to and as
// solid as it has come in, and the key's swatches.
const rectsAt = (replay, paced) => {
  const out = [[0, 0, W, H, BG_COLOR, 1]];
  paced.w.records.forEach((record, place) => {
    if (clampOf(paced.listed - place) <= 0) return;
    for (const chip of chipsOf(paced, place)) if (chip) out.push([chip.x, rowAt(place) + 3, 40, 15, chip.whole ? GREEN_COLOR : RED_COLOR, chip.alpha]);
  });
  out.push([28, 452, 18, 10, GREEN_COLOR, 1], [308, 452, 18, 10, RED_COLOR, 1]);
  return out;
};
// Every line the figure draws at a moment, as the box of its path: [left, top, right, bottom, colour, alpha]. In each
// column, for each group of more than one name, a line 8.5 px right of the boxes from its first row down to where the
// sweep has come, and an arm from 2 px right of the boxes to each of its names the line has reached; and the key's
// bracket.
const pathsAt = (replay, paced) => {
  const out = [];
  const sweeps = [paced.shippedRows, ...paced.stepRows];
  columnsOf(paced.w).forEach((groups, column) => {
    const x = COLUMN_AT[column] + 48.5;
    [...new Set(groups)].forEach((number) => {
      const members = rowsOf(groups, groups.indexOf(number));
      if (members.length < 2) return;
      const reach = Math.min(members[members.length - 1], sweeps[column] - 1);
      if (reach <= members[0]) return;
      out.push([x, rowAt(members[0]) + 10.5, x, rowAt(reach) + 10.5, DIM_COLOR, 1]);
      for (const place of members) if (place <= reach + 1e-9) out.push([COLUMN_AT[column] + 42, rowAt(place) + 10.5, x, rowAt(place) + 10.5, DIM_COLOR, 1]);
    });
  });
  out.push([628, 450, 636.5, 464, DIM_COLOR, 1]);
  return out;
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below,
// and centred on its place where it is written centred.
const drawnBox = (item) => {
  const size = fontSize(item.font);
  const wide = item.text.length * 0.6 * size;
  const left = item.align === 'center' ? item.x - wide / 2 : item.x;
  return { text: item.text, left, right: left + wide, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, no two texts touch, each group number keeps inside its own box,
// and no text touches another box, a swatch or a line of 1 px. That holds where the figure rests, at the end of each
// step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const where = `${what} at ${moment.toFixed(2)}`;
    const texts = drawn.texts.filter((item) => item.alpha > 0);
    const boxes = texts.map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ rect, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    const lines = drawn.paths.filter((path) => path.alpha > 0).map(({ box }) => ({ left: box[0] - 0.5, top: box[1] - 0.5, right: box[2] + 0.5, bottom: box[3] + 0.5 }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${where}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${where}: "${one.text}" and "${other.text}" touch`); }));
    texts.forEach((item, index) => {
      const box = boxes[index];
      for (const solid of solids) {
        const own = item.align === 'center' && near(item.x, solid.rect.x + 20) && near(item.y, solid.rect.y + 11.5);
        if (own && !inside(box, solid)) assert.fail(`${where}: the number "${box.text}" inside its box at ${micro(solid.left)}, ${micro(solid.top)}`);
        if (!own && !clear(box, solid)) assert.fail(`${where}: "${box.text}" keeps clear of the box or swatch at ${micro(solid.left)}, ${micro(solid.top)}`);
      }
      for (const line of lines) if (!clear(box, line)) assert.fail(`${where}: "${box.text}" keeps clear of the line at ${micro(line.left)}, ${micro(line.top)}`);
    });
  }
};
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const shapesMatch = (drawn, replay, paced, where) => {
  const got = drawn.rects.filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${where}: the rectangles`);
  const lines = drawn.paths.filter((path) => path.alpha > 0).map((path) => [path.kind, ...path.box.map(micro), path.color, micro(path.alpha)]);
  assert.deepEqual(lines, pathsAt(replay, paced).map(([left, top, right, bottom, color, alpha]) => ['stroke', micro(left), micro(top), micro(right), micro(bottom), color, micro(alpha)]),
    `${where}: the lines`);
  assert.deepEqual(drawn.strokes, [], `${where}: no outlined rectangle`);
};
const shapesHold = (replay, moment, paced) => shapesMatch(drawnFor(replay, moment), replay, paced, `${replay.label} at ${moment.toFixed(2)}`);
// The instant a column's sweep stands at a whole number of rows exactly, which the sampled moments pass between: the
// scene of the middle of that column's sweep, with its sweep set at that number, drawn by the model and worked out here
// alike. A line is drawn only once the sweep has passed the first of its names, with an arm to each name it reaches.
const SWEPT_COLUMNS = [['shipped', 1.6], ['form', 2.1], ['fold', 2.1], ['squeeze', 2.1]];
const exactHolds = (replay, column, rows) => {
  const [kind, into] = SWEPT_COLUMNS[column];
  const moment = replay.timeline.beats.find((beat) => beat.kind === kind).start + into;
  const scene = { ...replay.at(moment) };
  const paced = { ...pacedOf(replay, moment) };
  for (const held of [scene, paced]) {
    if (column === 0) held.shippedRows = rows;
    else held.stepRows = held.stepRows.map((value, step) => (step === column - 1 ? rows : value));
  }
  const drawn = motionRecorder(W, H);
  drawScene(drawn.ctx, scene);
  shapesMatch(drawn, replay, paced, `${replay.label}, the column ${['as shipped', ...LABELS][column]} written down to ${rows} rows exactly`);
};

const PUBLISHED = [
  "12 conversations of 5 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
  "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 10 groups, where there are 5 customers.",
  "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 9 groups are left of 12.",
  "Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. 7 groups are left.",
  "Step three, spaces are squeezed: none at the ends, and one between words. 5 groups are left, one for each customer.",
  "With the rule there are 5 customers, where what shipped counted 10. A customer who is counted twice can land on both sides of a split.",
  "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 8 customers before the change, and 5 after it.",
];
const PUBLISHED_TEXTS = [
  ["twelve names, and the group that each key puts them in",28,30,"#e9edf6"],
  ["id",28,62,"#9aa5bd"],
  ["name as exported",62,62,"#9aa5bd"],
  ["after step three: the key",236,62,"#9aa5bd"],
  ["as shipped",420,62,"#9aa5bd"],
  ["one form",540,62,"#9aa5bd"],
  ["case folded",660,62,"#9aa5bd"],
  ["spaces squeezed",780,62,"#9aa5bd"],
  ["the key of the lesson, from the names as exported",540,46,"#9aa5bd"],
  ["c01",28,92,"#9aa5bd"],
  ["'Jos\\xe9 Pe\\xf1a'",62,92,"#e9edf6"],
  ["'jos\\xe9 pe\\xf1a'",236,92,"#62d98a"],
  ["1",440,92.5,"#0d1119"],
  ["1",560,92.5,"#0d1119"],
  ["1",680,92.5,"#0d1119"],
  ["1",800,92.5,"#0d1119"],
  ["c02",28,113,"#9aa5bd"],
  ["'Jose\\u0301 Pen\\u0303a'",62,113,"#e9edf6"],
  ["'jos\\xe9 pe\\xf1a'",236,113,"#62d98a"],
  ["2",440,113.5,"#0d1119"],
  ["1",560,113.5,"#0d1119"],
  ["1",680,113.5,"#0d1119"],
  ["1",800,113.5,"#0d1119"],
  ["c03",28,134,"#9aa5bd"],
  ["'JOS\\xc9 PE\\xd1A'",62,134,"#e9edf6"],
  ["'jos\\xe9 pe\\xf1a'",236,134,"#62d98a"],
  ["1",440,134.5,"#0d1119"],
  ["2",560,134.5,"#0d1119"],
  ["1",680,134.5,"#0d1119"],
  ["1",800,134.5,"#0d1119"],
  ["c04",28,155,"#9aa5bd"],
  ["'Zo\\xeb Lambert'",62,155,"#e9edf6"],
  ["'zo\\xeb lambert'",236,155,"#62d98a"],
  ["3",440,155.5,"#0d1119"],
  ["3",560,155.5,"#0d1119"],
  ["2",680,155.5,"#0d1119"],
  ["2",800,155.5,"#0d1119"],
  ["c05",28,176,"#9aa5bd"],
  ["'Zo\\xeb\\xa0Lambert'",62,176,"#e9edf6"],
  ["'zo\\xeb lambert'",236,176,"#62d98a"],
  ["4",440,176.5,"#0d1119"],
  ["3",560,176.5,"#0d1119"],
  ["2",680,176.5,"#0d1119"],
  ["2",800,176.5,"#0d1119"],
  ["c06",28,197,"#9aa5bd"],
  ["'J\\xf6rg Wei\\xdf'",62,197,"#e9edf6"],
  ["'j\\xf6rg weiss'",236,197,"#62d98a"],
  ["5",440,197.5,"#0d1119"],
  ["4",560,197.5,"#0d1119"],
  ["3",680,197.5,"#0d1119"],
  ["3",800,197.5,"#0d1119"],
  ["c07",28,218,"#9aa5bd"],
  ["'J\\xd6RG WEISS'",62,218,"#e9edf6"],
  ["'j\\xf6rg weiss'",236,218,"#62d98a"],
  ["6",440,218.5,"#0d1119"],
  ["5",560,218.5,"#0d1119"],
  ["3",680,218.5,"#0d1119"],
  ["3",800,218.5,"#0d1119"],
  ["c08",28,239,"#9aa5bd"],
  ["'  J\\xf6rg  Wei\\xdf '",62,239,"#e9edf6"],
  ["'j\\xf6rg weiss'",236,239,"#62d98a"],
  ["7",440,239.5,"#0d1119"],
  ["6",560,239.5,"#0d1119"],
  ["4",680,239.5,"#0d1119"],
  ["3",800,239.5,"#0d1119"],
  ["c09",28,260,"#9aa5bd"],
  ["'Griffin Shaw'",62,260,"#e9edf6"],
  ["'griffin shaw'",236,260,"#62d98a"],
  ["8",440,260.5,"#0d1119"],
  ["7",560,260.5,"#0d1119"],
  ["5",680,260.5,"#0d1119"],
  ["4",800,260.5,"#0d1119"],
  ["c10",28,281,"#9aa5bd"],
  ["'Gri\\ufb03n Shaw'",62,281,"#e9edf6"],
  ["'griffin shaw'",236,281,"#62d98a"],
  ["9",440,281.5,"#0d1119"],
  ["7",560,281.5,"#0d1119"],
  ["5",680,281.5,"#0d1119"],
  ["4",800,281.5,"#0d1119"],
  ["c11",28,302,"#9aa5bd"],
  ["'Max Berg'",62,302,"#e9edf6"],
  ["'max berg'",236,302,"#62d98a"],
  ["10",440,302.5,"#0d1119"],
  ["8",560,302.5,"#0d1119"],
  ["6",680,302.5,"#0d1119"],
  ["5",800,302.5,"#0d1119"],
  ["c12",28,323,"#9aa5bd"],
  ["'max berg '",62,323,"#e9edf6"],
  ["'max berg'",236,323,"#62d98a"],
  ["10",440,323.5,"#0d1119"],
  ["9",560,323.5,"#0d1119"],
  ["7",680,323.5,"#0d1119"],
  ["5",800,323.5,"#0d1119"],
  ["10 groups",420,346,"#e2606c"],
  ["9 groups",540,346,"#9aa5bd"],
  ["7 groups",660,346,"#9aa5bd"],
  ["5 groups",780,346,"#62d98a"],
  ["as shipped, outer spaces removed and lower case: 10 customers are counted, where there are 5",28,376,"#e2606c"],
  ["with the rule, one form, case folded, spaces squeezed: 5 customers, each with one key",28,394,"#62d98a"],
  ["practice: with three names that hold characters that cannot be seen, 8 customers before the change and 5 after",28,412,"#f0b94b"],
  ["the group holds the whole customer",54,461,"#9aa5bd"],
  ["the customer is in more than one group",334,461,"#9aa5bd"],
  ["names that share a key",650,461,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '47e673482586b2f0b0ca38fe77e10ae629aad251c3347e88a8f7a4412d053bd8';
const FURTHER_CAPTIONS = [
  [
    "12 conversations of 6 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
    "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 11 groups, where there are 6 customers.",
    "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 9 groups are left of 12.",
    "Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. 7 groups are left.",
    "Step three, spaces are squeezed: none at the ends, and one between words. 6 groups are left, one for each customer.",
    "With the rule there are 6 customers, where what shipped counted 11. A customer who is counted twice can land on both sides of a split.",
    "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 9 customers before the change, and 6 after it.",
  ],
  [
    "12 conversations of 3 customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.",
    "As shipped, the key was the name without outer spaces and in lower case. It puts the 12 names in 9 groups, where there are 3 customers.",
    "Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. 8 groups are left of 12.",
    "Step two, the case is folded: capitals become small letters. 5 groups are left.",
    "Step three, spaces are squeezed: none at the ends, and one between words. 3 groups are left, one for each customer.",
    "With the rule there are 3 customers, where what shipped counted 9. A customer who is counted twice can land on both sides of a split.",
    "Practice variation: three more names hold characters that cannot be seen. The 15 conversations are 6 customers before the change, and 4 after it.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's names");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), INPUT, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
  }
  const practice = { invisible: HIDDEN };
  assert.deepEqual(ALTERNATES, [
    { records: [['c21', 'Ren\u00e9e Dubois'], ['c22', 'Rene\u0301e Dubois'], ['c23', 'Nguy\u1ec5n V\u0103n Minh'], ['c24', 'NGUY\u1ec4N V\u0102N MINH'], ['c25', 'Sofia Lindqvist'],
      ['c26', 'So\ufb01a Lindqvist'], ['c27', 'Lena Strau\u00df'], ['c28', 'LENA STRAUSS'], ['c29', 'Amara Okafor'], ['c30', 'Amara  Okafor'], ['c31', 'Kwame Mensah'], ['c32', 'Kwame\u00a0Mensah']],
    practice: { more: [['c33', '\ufeffKwame Mensah'], ['c34', 'Amara\u200b Okafor'], ['c35', 'Sofia Lind\u00adqvist']], ...practice } },
    { records: [['c41', 'Tar\u014d Yamada'], ['c42', 'Taro\u0304 Yamada'], ['c43', 'TAR\u014c YAMADA'], ['c44', 'Tar\u014d\u3000Yamada'], ['c45', 'Emi Sato'], ['c46', '\uff25\uff4d\uff49 Sato'],
      ['c47', 'EMI SATO'], ['c48', 'Emi\tSato'], ['c49', 'Ry\u016bji Kond\u014d'], ['c50', 'RY\u016aJI KOND\u014c'], ['c51', 'Ryu\u0304ji Kondo\u0304'], ['c52', ' Ry\u016bji  Kond\u014d']],
    practice: { more: [['c53', '\ufeffHaruto It\u014d'], ['c54', 'Emi\u200b Sato'], ['c55', 'Ta\u00adr\u014d Yamada']], ...practice } }]);
  // For each, the groups as shipped, after each step and at the end, the counts, the keys and the practice: the
  // lesson's, the six customers' and the three customers'.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [columnsOf(built), built.counts, built.keys, built.practice]), [
    [[[1, 2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 10], [1, 1, 2, 3, 3, 4, 5, 6, 7, 7, 8, 9], [1, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 7], [1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5]],
      { exported: 12, shipped: 10, steps: [9, 7, 5] }, ["'jos\\xe9 pe\\xf1a'", "'zo\\xeb lambert'", "'j\\xf6rg weiss'", "'griffin shaw'", "'max berg'"], { conversations: 15, before: 8, after: 5 }],
    [[[1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9], [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 7], [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]],
      { exported: 12, shipped: 11, steps: [9, 7, 6] }, ["'ren\\xe9e dubois'", "'nguy\\u1ec5n v\\u0103n minh'", "'sofia lindqvist'", "'lena strauss'", "'amara okafor'", "'kwame mensah'"],
      { conversations: 15, before: 9, after: 6 }],
    [[[1, 2, 1, 3, 4, 5, 4, 6, 7, 7, 8, 9], [1, 1, 2, 1, 3, 3, 4, 5, 6, 7, 6, 8], [1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 4, 5], [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]],
      { exported: 12, shipped: 9, steps: [8, 5, 3] }, ["'tar\\u014d yamada'", "'emi sato'", "'ry\\u016bji kond\\u014d'"], { conversations: 15, before: 6, after: 4 }],
  ]);
  // The texts after each step of the names that the six customers write two ways and the three customers four, as ascii
  // prints them: the accent typed as a character of its own joins its letter, the ligature out of a PDF and the fullwidth
  // letters become plain, the sharp s becomes ss, and the ideographic space, the tab and the no-break space become one
  // space.
  const [six, three] = further().map(({ trace: built }) => built.records.map((record) => record.steps.map((step) => step.text)));
  assert.deepEqual([six[1], six[5], six[6], six[11], three[5], three[7], three[11]], [
    ["'Ren\\xe9e Dubois'", "'ren\\xe9e dubois'", "'ren\\xe9e dubois'"], ["'Sofia Lindqvist'", "'sofia lindqvist'", "'sofia lindqvist'"],
    ["'Lena Strau\\xdf'", "'lena strauss'", "'lena strauss'"], ["'Kwame Mensah'", "'kwame mensah'", "'kwame mensah'"], ["'Emi Sato'", "'emi sato'", "'emi sato'"],
    ["'Emi\\tSato'", "'emi\\tsato'", "'emi sato'"], ["' Ry\\u016bji  Kond\\u014d'", "' ry\\u016bji  kond\\u014d'", "'ry\\u016bji kond\\u014d'"]]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another set of names than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // The customers, the groups as shipped, and whether a name holds a sharp s: no two inputs share the first two, and
  // the three customers hold none.
  const features = all.map(({ trace: built }) => [built.keys.length, built.counts.shipped, built.records.some((record) => record.steps[0].text.includes('\\xdf'))]);
  assert.deepEqual(features, [[5, 10, true], [6, 11, true], [3, 9, false]]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      [0, 1].forEach((which) => assert.notEqual(features[one][which], features[other][which], `each further input is another set of names than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
  assert.ok(!FURTHER_CAPTIONS[1][3].includes('sharp s'), 'the caption of the fold names a sharp s only where a name holds one');
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from the names worked out here`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), BEATS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every name, group number and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a line that comes in over 0.5 s is a twenty-fifth of the way.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every box, swatch and line is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.01, 0.03, 0.05 and 0.08 s later: a sweep passes a row in 0.15 s, so each box and line is seen
    // at several places as it comes in.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.01, t + 0.03, t + 0.05, t + 0.08]) shapesHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) shapesHold(replay, moment, pacedOf(replay, moment));
    // And each column written down exactly to each row, from none to all twelve.
    for (let column = 0; column < 4; column += 1) for (let rows = 0; rows <= 12; rows += 1) exactHolds(replay, column, rows);
  }
});

test('each further input ends on the picture its names give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.listed, end.shippedRows, end.stepRows, end.textStep, end.stepNow, end.shippedLine, end.ruleLine, end.practiceLine], [12, 12, [12, 12, 12], 2, -1, 1, 1, 1], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each group number, read back: in every column its box, green where the group holds the whole customer and red
    // where it does not, with the number in it.
    const columns = columnsOf(w);
    columns.forEach((groups, column) => groups.forEach((number, place) => {
      const box = drawn.rects.filter((rect) => rect.w === 40 && near(rect.x, COLUMN_AT[column]) && near(rect.y, rowAt(place) + 3));
      const inBox = drawn.texts.filter((item) => near(item.x, COLUMN_AT[column] + 20) && near(item.y, rowAt(place) + 14.5));
      const whole = column === 0 ? w.records[place].shipped.whole : w.records[place].steps[column - 1].whole;
      assert.deepEqual([box.map((rect) => [rect.color, rect.alpha]), inBox.map((item) => [item.text, item.color])], [[[whole ? GREEN_COLOR : RED_COLOR, 1]], [[String(number), BG_COLOR]]],
        `${replay.label}: column ${column}, row ${place + 1}`);
    }));
    assert.equal(drawn.rects.filter((rect) => rect.w === 40).length, 48, `${replay.label}: four columns of twelve`);
    const texts = drawn.texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color]);
    const written = (text, x, y, color) => assert.ok(texts.some(([one, atX, atY, ink]) => one === text && atX === micro(x) && atY === micro(y) && ink === color),
      `${replay.label}: "${text}" at ${micro(x)}, ${micro(y)} in ${color} in the finished picture`);
    w.records.forEach((record, place) => {
      written(record.id, 28, rowAt(place) + 14, DIM_COLOR);
      written(record.shown, 62, rowAt(place) + 14, INK_COLOR);
      written(record.steps[2].text, 236, rowAt(place) + 14, GREEN_COLOR);
    });
    written(`${w.counts.shipped} groups`, 420, 346, RED_COLOR);
    w.counts.steps.forEach((count, k) => written(`${count} groups`, COLUMN_AT[k + 1], 346, count === w.keys.length ? GREEN_COLOR : DIM_COLOR));
    linesUnder(w).forEach((line, k) => written(line, 28, [376, 394, 412][k], [RED_COLOR, GREEN_COLOR, AMBER_COLOR][k]));
    // In each column a line joins exactly the names of each group of more than one, with an arm to each of them.
    columns.forEach((groups, column) => {
      const x = COLUMN_AT[column] + 48.5;
      const joined = [...new Set(groups)].map((number) => rowsOf(groups, groups.indexOf(number))).filter((rows) => rows.length > 1);
      const joins = drawn.paths.filter((path) => near(path.box[0], x) && near(path.box[2], x)).map((path) => [path.box[1], path.box[3]]);
      assert.deepEqual(joins, joined.map((rows) => [rowAt(rows[0]) + 10.5, rowAt(rows[rows.length - 1]) + 10.5]), `${replay.label}: column ${column}, a line for each group of more than one name`);
      const arms = drawn.paths.filter((path) => near(path.box[0], COLUMN_AT[column] + 42)).map((path) => path.box[1]).sort((a, b) => a - b);
      assert.deepEqual(arms, joined.flat().sort((a, b) => a - b).map((place) => rowAt(place) + 10.5), `${replay.label}: column ${column}, an arm to each name it joins`);
    });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// names, the six customers' or the three customers' with changes, a path and a value each (GONE takes the name away),
// or a whole input.
// Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "no records", "base": "lesson", "changes": [[["records"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["customers"], 5]], "key": "input"},
  {"name": "a third key named __proto__", "base": null, "input": {"records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}, ["__proto__"]: 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [[["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "the practice before the records", "base": null, "input": {"practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}, "records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]]}, "key": null},
  {"name": "a practice with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], "@gone@"]], "key": "practice"},
  {"name": "a practice without its more names", "base": "lesson", "changes": [[["practice", "more"], "@gone@"]], "key": "practice"},
  {"name": "the characters that cannot be seen in another order", "base": "lesson", "changes": [[["practice", "invisible"], ["\u200b", "\ufeff", "\u00ad"]]], "key": "practice"},
  {"name": "a zero-width joiner among the characters that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], ["\ufeff", "\u200b", "\u00ad", "\u200d"]]], "key": "practice"},
  {"name": "only two characters that cannot be seen", "base": "lesson", "changes": [[["practice", "invisible"], ["\ufeff", "\u200b"]]], "key": "practice"},
  {"name": "a practice with a key more", "base": "lesson", "changes": [[["practice", "visible"], []]], "key": "practice"},
  {"name": "the practice written as a list", "base": "lesson", "changes": [[["practice"], [[["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], ["\ufeff", "\u200b", "\u00ad"]]]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "three more"]], "key": "practice"},
  {"name": "a practice with a key named __proto__", "base": null, "input": {"records": [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"], ["__proto__"]: 1}}, "key": "practice"},
  {"name": "eleven records", "base": "lesson", "changes": [[["records"], [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"]]]], "key": "count"},
  {"name": "thirteen records", "base": "lesson", "changes": [[["records"], [["c01", "Jos\u00e9 Pe\u00f1a"], ["c02", "Jose\u0301 Pen\u0303a"], ["c03", "JOS\u00c9 PE\u00d1A"], ["c04", "Zo\u00eb Lambert"], ["c05", "Zo\u00eb\u00a0Lambert"], ["c06", "J\u00f6rg Wei\u00df"], ["c07", "J\u00d6RG WEISS"], ["c08", "  J\u00f6rg  Wei\u00df "], ["c09", "Griffin Shaw"], ["c10", "Gri\ufb03n Shaw"], ["c11", "Max Berg"], ["c12", "max berg "], ["c99", "Max Berg"]]]], "key": "count"},
  {"name": "no record", "base": "lesson", "changes": [[["records"], []]], "key": "count"},
  {"name": "the records written as an object", "base": "lesson", "changes": [[["records"], {"c01": "Jos\u00e9 Pe\u00f1a", "c02": "Jose\u0301 Pen\u0303a", "c03": "JOS\u00c9 PE\u00d1A", "c04": "Zo\u00eb Lambert", "c05": "Zo\u00eb\u00a0Lambert", "c06": "J\u00f6rg Wei\u00df", "c07": "J\u00d6RG WEISS", "c08": "  J\u00f6rg  Wei\u00df ", "c09": "Griffin Shaw", "c10": "Gri\ufb03n Shaw", "c11": "Max Berg", "c12": "max berg "}]], "key": "count"},
  {"name": "the records as nothing", "base": "lesson", "changes": [[["records"], null]], "key": "count"},
  {"name": "two more names", "base": "lesson", "changes": [[["practice", "more"], [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"]]]], "key": "more"},
  {"name": "four more names", "base": "lesson", "changes": [[["practice", "more"], [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"], ["c16", "\u200bJos\u00e9 Pe\u00f1a"]]]], "key": "more"},
  {"name": "the more names written as text", "base": "lesson", "changes": [[["practice", "more"], "c13 c14 c15"]], "key": "more"},
  {"name": "a record of three", "base": "lesson", "changes": [[["records", 0], ["c01", "Jos\u00e9 Pe\u00f1a", "vip"]]], "key": "record"},
  {"name": "a record of one", "base": "lesson", "changes": [[["records", 0], ["c01"]]], "key": "record"},
  {"name": "a record with a number for its id", "base": "lesson", "changes": [[["records", 0, 0], 1]], "key": "record"},
  {"name": "a record whose name is nothing", "base": "lesson", "changes": [[["records", 0, 1], null]], "key": "record"},
  {"name": "a record whose name is a list", "base": "lesson", "changes": [[["records", 0, 1], ["Jos\u00e9", "Pe\u00f1a"]]], "key": "record"},
  {"name": "a record written as an object", "base": "lesson", "changes": [[["records", 0], {"id": "c01", "name": "Jos\u00e9 Pe\u00f1a"}]], "key": "record"},
  {"name": "a record written as text", "base": "lesson", "changes": [[["records", 0], "c01 Jos\u00e9 Pe\u00f1a"]], "key": "record"},
  {"name": "a practice record with a number for its name", "base": "lesson", "changes": [[["practice", "more", 0, 1], 13]], "key": "record"},
  {"name": "a practice record of three", "base": "lesson", "changes": [[["practice", "more", 1], ["c14", "Zo\u00eb\u200b Lambert", "x"]]], "key": "record"},
  {"name": "an id of 5 characters", "base": "lesson", "changes": [[["records", 0, 0], "c0001"]], "key": null},
  {"name": "an id of 6 characters", "base": "lesson", "changes": [[["records", 0, 0], "c00001"]], "key": "id"},
  {"name": "an id of one character", "base": "lesson", "changes": [[["records", 0, 0], "a"]], "key": null},
  {"name": "an empty id", "base": "lesson", "changes": [[["records", 0, 0], ""]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["records", 0, 0], "c-01"]], "key": "id"},
  {"name": "an id with a space", "base": "lesson", "changes": [[["records", 0, 0], "c 01"]], "key": "id"},
  {"name": "an id with an accent", "base": "lesson", "changes": [[["records", 0, 0], "\u00e901"]], "key": "id"},
  {"name": "an id with a line feed after it", "base": "lesson", "changes": [[["records", 0, 0], "c01\n"]], "key": "id"},
  {"name": "an id of fullwidth digits", "base": "lesson", "changes": [[["records", 0, 0], "c\uff10\uff11"]], "key": "id"},
  {"name": "a practice id of 6 characters", "base": "lesson", "changes": [[["practice", "more", 0, 0], "c00013"]], "key": "id"},
  {"name": "ids of capitals and digits", "base": "lesson", "changes": [[["records", 0, 0], "A1"], [["records", 1, 0], "ZZ99"]], "key": null},
  {"name": "two records with one id", "base": "lesson", "changes": [[["records", 1, 0], "c01"]], "key": "unique"},
  {"name": "a practice id that a record has", "base": "lesson", "changes": [[["practice", "more", 0, 0], "c12"]], "key": "unique"},
  {"name": "two practice records with one id", "base": "lesson", "changes": [[["practice", "more", 1, 0], "c13"]], "key": "unique"},
  {"name": "two ids that differ in case only", "base": "lesson", "changes": [[["records", 1, 0], "C01"], [["records", 0, 0], "c01"]], "key": null},
  {"name": "U+0026 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg &"]], "key": null},
  {"name": "U+0027 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg '"]], "key": "alphabet"},
  {"name": "U+0028 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ("]], "key": null},
  {"name": "U+005B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ["]], "key": null},
  {"name": "U+005C after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \\"]], "key": "alphabet"},
  {"name": "U+005D after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ]"]], "key": null},
  {"name": "U+007E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg ~"]], "key": null},
  {"name": "U+007F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u007f"]], "key": "alphabet"},
  {"name": "U+0085 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0085"]], "key": "alphabet"},
  {"name": "U+009F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u009f"]], "key": "alphabet"},
  {"name": "U+00A0 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00a0"]], "key": null},
  {"name": "U+00AC after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ac"]], "key": null},
  {"name": "U+00AD after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ad"]], "key": "alphabet"},
  {"name": "U+00AE after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u00ae"]], "key": null},
  {"name": "U+0130 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0130"]], "key": null},
  {"name": "U+0131 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0131"]], "key": "alphabet"},
  {"name": "U+0132 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0132"]], "key": null},
  {"name": "U+024F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u024f"]], "key": null},
  {"name": "U+0250 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0250"]], "key": "alphabet"},
  {"name": "U+02BC after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u02bc"]], "key": "alphabet"},
  {"name": "U+0300 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0300"]], "key": null},
  {"name": "U+034E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u034e"]], "key": null},
  {"name": "U+034F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u034f"]], "key": "alphabet"},
  {"name": "U+0350 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0350"]], "key": null},
  {"name": "U+036F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u036f"]], "key": null},
  {"name": "U+0370 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u0370"]], "key": "alphabet"},
  {"name": "U+03A3 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u03a3"]], "key": "alphabet"},
  {"name": "U+1DFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1dff"]], "key": "alphabet"},
  {"name": "U+1E00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e00"]], "key": null},
  {"name": "U+1E9D after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9d"]], "key": null},
  {"name": "U+1E9E after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9e"]], "key": "alphabet"},
  {"name": "U+1E9F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1e9f"]], "key": null},
  {"name": "U+1EFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1eff"]], "key": null},
  {"name": "U+1F00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u1f00"]], "key": "alphabet"},
  {"name": "U+2000 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2000"]], "key": null},
  {"name": "U+200A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u200a"]], "key": null},
  {"name": "U+200B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u200b"]], "key": "alphabet"},
  {"name": "U+2028 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2028"]], "key": "alphabet"},
  {"name": "U+202F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u202f"]], "key": null},
  {"name": "U+205F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u205f"]], "key": null},
  {"name": "U+2060 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u2060"]], "key": "alphabet"},
  {"name": "U+3000 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u3000"]], "key": null},
  {"name": "U+3001 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \u3001"]], "key": "alphabet"},
  {"name": "U+FB00 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb00"]], "key": null},
  {"name": "U+FB06 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb06"]], "key": null},
  {"name": "U+FB07 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufb07"]], "key": "alphabet"},
  {"name": "U+FEFF after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ufeff"]], "key": "alphabet"},
  {"name": "U+FF01 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff01"]], "key": "alphabet"},
  {"name": "U+FF07 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff07"]], "key": "alphabet"},
  {"name": "U+FF0F after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff0f"]], "key": "alphabet"},
  {"name": "U+FF10 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff10"]], "key": null},
  {"name": "U+FF19 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff19"]], "key": null},
  {"name": "U+FF1A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff1a"]], "key": "alphabet"},
  {"name": "U+FF20 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff20"]], "key": "alphabet"},
  {"name": "U+FF21 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff21"]], "key": null},
  {"name": "U+FF3A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3a"]], "key": null},
  {"name": "U+FF3B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3b"]], "key": "alphabet"},
  {"name": "U+FF3C after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff3c"]], "key": "alphabet"},
  {"name": "U+FF40 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff40"]], "key": "alphabet"},
  {"name": "U+FF41 after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff41"]], "key": null},
  {"name": "U+FF5A after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff5a"]], "key": null},
  {"name": "U+FF5B after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \uff5b"]], "key": "alphabet"},
  {"name": "a tab inside a name", "base": "lesson", "changes": [[["records", 11, 1], "max\tberg "]], "key": null},
  {"name": "a line feed inside a name", "base": "lesson", "changes": [[["records", 11, 1], "max\nberg "]], "key": "alphabet"},
  {"name": "a Greek name", "base": "lesson", "changes": [[["records", 11, 1], "\u0396\u03c9\u03ae"]], "key": "alphabet"},
  {"name": "a Cyrillic letter that looks like a Latin one", "base": "lesson", "changes": [[["records", 11, 1], "M\u0430x Berg"]], "key": "alphabet"},
  {"name": "a face after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ud83d\ude00"]], "key": "alphabet"},
  {"name": "a lone surrogate after the last name", "base": "lesson", "changes": [[["records", 11, 1], "max berg \ud800"]], "key": "alphabet"},
  {"name": "a byte order mark in a practice name, where it belongs", "base": "lesson", "changes": [[["practice", "more", 1, 1], "\ufeffZo\u00eb Lambert"]], "key": null},
  {"name": "a zero-width joiner in a practice name", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax\u200d Berg"]], "key": "alphabet"},
  {"name": "an apostrophe in a practice name", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax O'Berg"]], "key": "alphabet"},
  {"name": "a practice name with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "more", 0, 1], "Max Berg"]], "key": "hidden"},
  {"name": "the last practice name with nothing that cannot be seen", "base": "lesson", "changes": [[["practice", "more", 2, 1], "Griffin Shaw"]], "key": "hidden"},
  {"name": "a practice name of nothing but a byte order mark", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeff"]], "key": null},
  {"name": "a practice name with all three", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMax\u200b Be\u00adrg"]], "key": null},
  {"name": "a practice name of 40 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "\ufeffMaximilian BergMaximilian Bergensteiner"]], "key": null},
  {"name": "a name of 27 characters as ascii writes it", "base": "lesson", "changes": [[["records", 11, 1], "max berg                 "]], "key": null},
  {"name": "a name of 28 characters as ascii writes it", "base": "lesson", "changes": [[["records", 11, 1], "max berg                  "]], "key": "name"},
  {"name": "a name of 27 characters with escapes", "base": "lesson", "changes": [[["records", 11, 1], "Max\u00a0Berg\u00a0\u00e9\u00e9ab"]], "key": null},
  {"name": "a name of 28 characters with escapes", "base": "lesson", "changes": [[["records", 11, 1], "Max\u00a0Berg\u00a0\u00e9\u00e9abc"]], "key": "name"},
  {"name": "an empty name", "base": "lesson", "changes": [[["records", 11, 1], ""]], "key": null},
  {"name": "a name of spaces only", "base": "lesson", "changes": [[["records", 11, 1], "   "]], "key": null},
  {"name": "a name whose text after step one is 28 characters", "base": "lesson", "changes": [[["records", 11, 1], "max bergaa\u00bc\u00bc"]], "key": null},
  {"name": "a name whose text after step one is 29 characters", "base": "lesson", "changes": [[["records", 11, 1], "max bergaaa\u00bc\u00bc"]], "key": "text"},
  {"name": "a name whose text after step two is 29 characters", "base": "lesson", "changes": [[["records", 11, 1], "Ali \u0130\u0130 Bergmann"]], "key": "text"},
  {"name": "a name whose text after step two is 28 characters", "base": "lesson", "changes": [[["records", 11, 1], "Ali \u0130\u0130 Bergman"]], "key": null},
  {"name": "a ligature that is shorter once plain", "base": "lesson", "changes": [[["records", 11, 1], "\ufb03\ufb03\ufb03 Shaw"]], "key": null},
  {"name": "twelve names of one customer", "base": null, "input": {"records": [["r01", "Max Berg"], ["r02", "max berg "], ["r03", "MAX BERG"], ["r04", "Max  Berg"], ["r05", "Max\u00a0Berg"], ["r06", " max berg"], ["r07", "\uff2dax Berg"], ["r08", "Max Berg"], ["r09", "MAX  BERG"], ["r10", "max\tberg"], ["r11", "Max Berg  "], ["r12", "Max Berg"]], "practice": {"more": [["c13", "\ufeffMax Berg"], ["c14", "Zo\u00eb\u200b Lambert"], ["c15", "Grif\u00adfin Shaw"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": "customers"},
  {"name": "twelve names of two customers", "base": null, "input": {"records": [["r01", "Ren\u00e9e Dubois"], ["r02", "Rene\u0301e Dubois"], ["r03", "REN\u00c9E DUBOIS"], ["r04", "Ren\u00e9e  Dubois"], ["r05", "Ren\u00e9e\u00a0Dubois"], ["r06", " ren\u00e9e dubois"], ["r07", "Lena Strau\u00df"], ["r08", "lena strau\u00df"], ["r09", "LENA STRAUSS"], ["r10", "Lena Strauss"], ["r11", "Lena\u3000Strau\u00df"], ["r12", "Lena  Strau\u00df"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": null},
  {"name": "every customer written one way only", "base": "lesson", "changes": [[["records", 0, 1], "Jos\u00e9 Pe\u00f1a"], [["records", 1, 1], "Zo\u00eb Lambert"], [["records", 2, 1], "J\u00f6rg Wei\u00df"], [["records", 3, 1], "Griffin Shaw"], [["records", 4, 1], "Max Berg"], [["records", 5, 1], "Ren\u00e9e Dubois"], [["records", 6, 1], "Lena Strau\u00df"], [["records", 7, 1], "Amara Okafor"], [["records", 8, 1], "Kwame Mensah"], [["records", 9, 1], "Emi Sato"], [["records", 10, 1], "Tar\u014d Yamada"], [["records", 11, 1], "Sofia Lindqvist"]], "key": "shipped"},
  {"name": "two ways of writing each name that the key that shipped joins", "base": null, "input": {"records": [["r01", "Rene\u0301e Dubois"], ["r02", "RENE\u0301E DUBOIS"], ["r03", "So\ufb01a Lindqvist"], ["r04", "SO\ufb01A LINDQVIST"], ["r05", "Amara Okafor"], ["r06", " amara okafor "], ["r07", "Kwame\u00a0Mensah"], ["r08", "KWAME\u00a0MENSAH"], ["r09", "Emi Sato"], ["r10", "emi sato"], ["r11", "Lena Strau\u00df"], ["r12", "lena strau\u00df"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": "shipped"},
  {"name": "one more group as shipped than customers", "base": null, "input": {"records": [["r01", "Rene\u0301e Dubois"], ["r02", "RENE\u0301E DUBOIS"], ["r03", "So\ufb01a Lindqvist"], ["r04", "SO\ufb01A LINDQVIST"], ["r05", "Amara Okafor"], ["r06", " amara okafor "], ["r07", "Kwame\u00a0Mensah"], ["r08", "KWAME\u00a0MENSAH"], ["r09", "Emi Sato"], ["r10", "emi sato"], ["r11", "Lena Strau\u00df"], ["r12", "LENA STRAUSS"]], "practice": {"more": [["c33", "\ufeffKwame Mensah"], ["c34", "Amara\u200b Okafor"], ["c35", "Sofia Lind\u00adqvist"]], "invisible": ["\ufeff", "\u200b", "\u00ad"]}}, "key": null},
  {"name": "no accent apart from its letter", "base": "lesson", "changes": [[["records", 1, 1], "Jos\u00e9 Pe\u00f1a"]], "key": "form"},
  {"name": "no other shape of a character", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "neither an accent apart nor another shape", "base": "lesson", "changes": [[["records", 1, 1], "Jos\u00e9 Pe\u00f1a"], [["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "an accent that joins only a fullwidth letter made plain", "base": "lesson", "changes": [[["records", 1, 1], "Jos\uff45\u0301 Pe\u00f1a"], [["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW"]], "key": "form"},
  {"name": "the one accent apart on a capital", "base": "lesson", "changes": [[["records", 1, 1], "JOSE\u0301 PE\u00d1A"], [["records", 4, 1], "Zo\u00eb  Lambert"]], "key": null},
  {"name": "the one other shape a fullwidth letter", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "Gri\uff46\uff46in Shaw"]], "key": null},
  {"name": "the one other shape a superscript two", "base": "lesson", "changes": [[["records", 4, 1], "Zo\u00eb  Lambert"], [["records", 9, 1], "GRIFFIN SHAW\u00b2"]], "key": null},
  {"name": "no capital in any name", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "]], "key": "capitals"},
  {"name": "the one capital a fullwidth one", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "], [["records", 10, 1], "\uff2dax berg"]], "key": null},
  {"name": "the one capital a dotted I", "base": "lesson", "changes": [[["records", 0, 1], "jos\u00e9 pe\u00f1a"], [["records", 1, 1], "jose\u0301 pen\u0303a"], [["records", 2, 1], "jos\u00e9 pe\u00f1a"], [["records", 3, 1], "zo\u00eb lambert"], [["records", 4, 1], "zo\u00eb\u00a0lambert"], [["records", 5, 1], "j\u00f6rg wei\u00df"], [["records", 6, 1], "j\u00f6rg weiss"], [["records", 7, 1], "  j\u00f6rg  wei\u00df "], [["records", 8, 1], "griffin shaw"], [["records", 9, 1], "gri\ufb03n shaw"], [["records", 10, 1], "max berg"], [["records", 11, 1], "max berg "], [["records", 10, 1], "max berg\u0130"]], "key": null},
  {"name": "two lines that cross after the fold", "base": "lesson", "changes": [[["records", 2], ["c04", "Zo\u00eb Lambert"]], [["records", 3], ["c03", "JOS\u00c9 PE\u00d1A"]]], "key": "lines"},
  {"name": "a line inside another after the squeeze", "base": "lesson", "changes": [[["records", 1], ["c04", "Zo\u00eb Lambert"]], [["records", 2], ["c05", "Zo\u00eb\u00a0Lambert"]], [["records", 3], ["c02", "Jose\u0301 Pen\u0303a"]], [["records", 4], ["c03", "JOS\u00c9 PE\u00d1A"]]], "key": "lines"},
  {"name": "two lines that cross as shipped", "base": "six", "changes": [[["records", 2], ["c24", "NGUY\u1ec4N V\u0102N MINH"]], [["records", 3], ["c23", "Nguy\u1ec5n V\u0103n Minh"]]], "key": null},
  {"name": "the Vietnamese names apart", "base": "six", "changes": [[["records", 1], ["c23", "Nguy\u1ec5n V\u0103n Minh"]], [["records", 2], ["c22", "Rene\u0301e Dubois"]]], "key": "lines"},
  {"name": "names of one customer next to each other", "base": "lesson", "changes": [[["records", 1], ["c03", "JOS\u00c9 PE\u00d1A"]], [["records", 2], ["c02", "Jose\u0301 Pen\u0303a"]]], "key": null},
  {"name": "a line past a name of another customer as shipped", "base": "three", "changes": [[["records", 2], ["c45", "Emi Sato"]], [["records", 4], ["c43", "TAR\u014c YAMADA"]]], "key": "lines"},
  {"name": "the six customers without the sharp s", "base": "six", "changes": [[["records", 6, 1], "Lena Strauss"]], "key": null},
  {"name": "a sharp s only in a practice name", "base": "three", "changes": [[["practice", "more", 1, 1], "Emi\u200b Sato\u00df"]], "key": null},
  {"name": "the three customers with a sharp s", "base": "three", "changes": [[["records", 4, 1], "Emi Sat\u00df"], [["records", 5, 1], "\uff25mi Sat\u00df"], [["records", 6, 1], "EMI SATSS"], [["records", 7, 1], "Emi\tSatss"]], "key": null},
  {"name": "two records with the same name", "base": "lesson", "changes": [[["records", 11, 1], "Max Berg"]], "key": null},
];
const BASES = { lesson: data, six: ALTERNATES[0], three: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no practice": "the input holds exactly records and practice",
  "no records": "the input holds exactly records and practice",
  "a key the figure does not know": "the input holds exactly records and practice",
  "a third key named __proto__": "the input holds exactly records and practice",
  "a list in place of the input": "the input holds exactly records and practice",
  "nothing in place of the input": "the input holds exactly records and practice",
  "a practice with nothing that cannot be seen": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "a practice without its more names": "the practice is {\"invisible\":[\"\ufeff\",\"\u200b\",\"\u00ad\"]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "the characters that cannot be seen in another order": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],\"invisible\":[\"\u200b\",\"\ufeff\",\"\u00ad\"]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "a zero-width joiner among the characters that cannot be seen": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],\"invisible\":[\"\ufeff\",\"\u200b\",\"\u00ad\",\"\u200d\"]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "only two characters that cannot be seen": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],\"invisible\":[\"\ufeff\",\"\u200b\"]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "a practice with a key more": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],\"invisible\":[\"\ufeff\",\"\u200b\",\"\u00ad\"],\"visible\":[]}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "the practice written as a list": "the practice is [[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],[\"\ufeff\",\"\u200b\",\"\u00ad\"]]: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "the practice written as text": "the practice is \"three more\": exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "a practice with a key named __proto__": "the practice is {\"more\":[[\"c13\",\"\ufeffMax Berg\"],[\"c14\",\"Zo\u00eb\u200b Lambert\"],[\"c15\",\"Grif\u00adfin Shaw\"]],\"invisible\":[\"\ufeff\",\"\u200b\",\"\u00ad\"],\"__proto__\":1}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them",
  "eleven records": "the records are a list of 11: a list of 12, as the title counts twelve names",
  "thirteen records": "the records are a list of 13: a list of 12, as the title counts twelve names",
  "no record": "the records are a list of 0: a list of 12, as the title counts twelve names",
  "the records written as an object": "the records are {\"c01\":\"Jos\u00e9 Pe\u00f1a\",\"c02\":\"Jose\u0301 Pen\u0303a\",\"c03\":\"JOS\u00c9 PE\u00d1A\",\"c04\":\"Zo\u00eb Lambert\",\"c05\":\"Zo\u00eb\u00a0Lambert\",\"c06\":\"J\u00f6rg Wei\u00df\",\"c07\":\"J\u00d6RG WEISS\",\"c08\":\"  J\u00f6rg  Wei\u00df \",\"c09\":\"Griffin Shaw\",\"c10\":\"Gri\ufb03n Shaw\",\"c11\":\"Max Berg\",\"c12\":\"max berg \"}: a list of 12, as the title counts twelve names",
  "the records as nothing": "the records are null: a list of 12, as the title counts twelve names",
  "two more names": "the practice's more names are a list of 2: a list of 3, as its caption says three more names",
  "four more names": "the practice's more names are a list of 4: a list of 3, as its caption says three more names",
  "the more names written as text": "the practice's more names are \"c13 c14 c15\": a list of 3, as its caption says three more names",
  "a record of three": "record 1 is [\"c01\",\"Jos\u00e9 Pe\u00f1a\",\"vip\"]: an id and a name, two texts",
  "a record of one": "record 1 is [\"c01\"]: an id and a name, two texts",
  "a record with a number for its id": "record 1 is [1,\"Jos\u00e9 Pe\u00f1a\"]: an id and a name, two texts",
  "a record whose name is nothing": "record 1 is [\"c01\",null]: an id and a name, two texts",
  "a record whose name is a list": "record 1 is [\"c01\",[\"Jos\u00e9\",\"Pe\u00f1a\"]]: an id and a name, two texts",
  "a record written as an object": "record 1 is {\"id\":\"c01\",\"name\":\"Jos\u00e9 Pe\u00f1a\"}: an id and a name, two texts",
  "a record written as text": "record 1 is \"c01 Jos\u00e9 Pe\u00f1a\": an id and a name, two texts",
  "a practice record with a number for its name": "the practice's record 1 is [\"c13\",13]: an id and a name, two texts",
  "a practice record of three": "the practice's record 2 is [\"c14\",\"Zo\u00eb\u200b Lambert\",\"x\"]: an id and a name, two texts",
  "an id of 6 characters": "record 1 has the id \"c00001\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an empty id": "record 1 has the id \"\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an id with a hyphen": "record 1 has the id \"c-01\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an id with a space": "record 1 has the id \"c 01\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an id with an accent": "record 1 has the id \"\u00e901\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an id with a line feed after it": "record 1 has the id \"c01\\n\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "an id of fullwidth digits": "record 1 has the id \"c\uff10\uff11\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "a practice id of 6 characters": "the practice's record 1 has the id \"c00013\": 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px",
  "two records with one id": "record 1 and record 2 both have the id c01: an id for each record, as each row is told by its id",
  "a practice id that a record has": "record 12 and the practice's record 1 both have the id c12: an id for each record, as each row is told by its id",
  "two practice records with one id": "the practice's record 1 and the practice's record 2 both have the id c13: an id for each record, as each row is told by its id",
  "U+0027 after the last name": "the name of c12 holds U+0027: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+005C after the last name": "the name of c12 holds U+005C: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+007F after the last name": "the name of c12 holds U+007F: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+0085 after the last name": "the name of c12 holds U+0085: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+009F after the last name": "the name of c12 holds U+009F: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+00AD after the last name": "the name of c12 holds U+00AD: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+0131 after the last name": "the name of c12 holds U+0131: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+0250 after the last name": "the name of c12 holds U+0250: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+02BC after the last name": "the name of c12 holds U+02BC: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+034F after the last name": "the name of c12 holds U+034F: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+0370 after the last name": "the name of c12 holds U+0370: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+03A3 after the last name": "the name of c12 holds U+03A3: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+1DFF after the last name": "the name of c12 holds U+1DFF: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+1E9E after the last name": "the name of c12 holds U+1E9E: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+1F00 after the last name": "the name of c12 holds U+1F00: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+200B after the last name": "the name of c12 holds U+200B: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+2028 after the last name": "the name of c12 holds U+2028: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+2060 after the last name": "the name of c12 holds U+2060: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+3001 after the last name": "the name of c12 holds U+3001: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FB07 after the last name": "the name of c12 holds U+FB07: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FEFF after the last name": "the name of c12 holds U+FEFF: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF01 after the last name": "the name of c12 holds U+FF01: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF07 after the last name": "the name of c12 holds U+FF07: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF0F after the last name": "the name of c12 holds U+FF0F: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF1A after the last name": "the name of c12 holds U+FF1A: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF20 after the last name": "the name of c12 holds U+FF20: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF3B after the last name": "the name of c12 holds U+FF3B: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF3C after the last name": "the name of c12 holds U+FF3C: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF40 after the last name": "the name of c12 holds U+FF40: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "U+FF5B after the last name": "the name of c12 holds U+FF5B: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a line feed inside a name": "the name of c12 holds U+000A: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a Greek name": "the name of c12 holds U+0396: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a Cyrillic letter that looks like a Latin one": "the name of c12 holds U+0430: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a face after the last name": "the name of c12 holds U+1F600: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a lone surrogate after the last name": "the name of c12 holds U+D800: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a zero-width joiner in a practice name": "the name of c13 holds U+200D: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "an apostrophe in a practice name": "the name of c13 holds U+0027: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names",
  "a practice name with nothing that cannot be seen": "the name of c13, 'Max Berg', holds no character that cannot be seen: each of the practice's three names holds one, as its caption says",
  "the last practice name with nothing that cannot be seen": "the name of c15, 'Griffin Shaw', holds no character that cannot be seen: each of the practice's three names holds one, as its caption says",
  "a name of 28 characters as ascii writes it": "the name of c12 is written 'max berg                  ', 28 characters: at most 27, as a name is written from 62 px in characters of 6.3 px and ends at least 2 px before the text of its key at 236 px",
  "a name of 28 characters with escapes": "the name of c12 is written 'Max\\xa0Berg\\xa0\\xe9\\xe9abc', 28 characters: at most 27, as a name is written from 62 px in characters of 6.3 px and ends at least 2 px before the text of its key at 236 px",
  "a name whose text after step one is 29 characters": "after step one the text of c12 is written 'max bergaaa1\\u204441\\u20444', 29 characters: at most 28, as it is written from 236 px in characters of 6.3 px and ends at least 2 px before the box of its group as shipped at 420 px",
  "a name whose text after step two is 29 characters": "after step two the text of c12 is written 'ali i\\u0307i\\u0307 bergmann', 29 characters: at most 28, as it is written from 236 px in characters of 6.3 px and ends at least 2 px before the box of its group as shipped at 420 px",
  "twelve names of one customer": "the key of the lesson puts the twelve names in 1 group: at least 2, as the captions count the customers in the plural",
  "every customer written one way only": "the key that shipped puts the names in 12 groups, and the key of the lesson in 12: more as shipped, as the captions say that what shipped counts a customer twice",
  "two ways of writing each name that the key that shipped joins": "the key that shipped puts the names in 6 groups, and the key of the lesson in 6: more as shipped, as the captions say that what shipped counts a customer twice",
  "no accent apart from its letter": "no name holds an accent apart from its letter, which one form joins to it: one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one",
  "no other shape of a character": "no name holds another shape of a character, which one form makes plain: one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one",
  "neither an accent apart nor another shape": "no name holds an accent apart from its letter, nor another shape of a character: one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one",
  "an accent that joins only a fullwidth letter made plain": "no name holds an accent apart from its letter, which one form joins to it: one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one",
  "no capital in any name": "no name holds a capital: one at least, as the caption of step two says capitals become small letters",
  "two lines that cross after the fold": "in the column case folded, the line that joins c01, c02 and c03 and the line that joins c04 and c05 reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it",
  "a line inside another after the squeeze": "in the column one form, the line that joins c01 and c02 and the line that joins c04 and c05 reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it",
  "the Vietnamese names apart": "in the column case folded, the line that joins c21 and c22 and the line that joins c23 and c24 reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it",
  "a line past a name of another customer as shipped": "in the column as shipped, the line that joins c41 and c43 and the line that joins c45 and c47 reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const LIMIT_KEYS = [
  ['input', /^the input holds exactly records and practice$/],
  ['practice', /^the practice is .*: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them$/s],
  ['count', /^the records are .*: a list of 12, as the title counts twelve names$/s],
  ['more', /^the practice's more names are .*: a list of 3, as its caption says three more names$/s],
  ['record', /^(record [0-9]+|the practice's record [0-9]+) is .*: an id and a name, two texts$/s],
  ['id', /^(record [0-9]+|the practice's record [0-9]+) has the id .*: 1 to 5 plain letters or digits, as an id is written from 28 px in characters of 6\.3 px and ends at least 2 px before the names at 62 px$/s],
  ['unique', /^(record [0-9]+|the practice's record [0-9]+) and (record [0-9]+|the practice's record [0-9]+) both have the id [A-Za-z0-9]{1,5}: an id for each record, as each row is told by its id$/],
  ['alphabet', /^the name of [A-Za-z0-9]{1,5} holds U\+[0-9A-F]{4,6}: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names$/],
  ['hidden', /^the name of [A-Za-z0-9]{1,5}, '[\x20-\x7e]*', holds no character that cannot be seen: each of the practice's three names holds one, as its caption says$/],
  ['name', /^the name of [A-Za-z0-9]{1,5} is written '[\x20-\x7e]*', [0-9]+ characters: at most 27, as a name is written from 62 px in characters of 6\.3 px and ends at least 2 px before the text of its key at 236 px$/],
  ['text', /^after step (one|two|three) the text of [A-Za-z0-9]{1,5} is written '[\x20-\x7e]*', [0-9]+ characters: at most 28, as it is written from 236 px in characters of 6\.3 px and ends at least 2 px before the box of its group as shipped at 420 px$/],
  ['customers', /^the key of the lesson puts the twelve names in [0-9]+ group: at least 2, as the captions count the customers in the plural$/],
  ['shipped', /^the key that shipped puts the names in [0-9]+ groups, and the key of the lesson in [0-9]+: more as shipped, as the captions say that what shipped counts a customer twice$/],
  ['form', /^no name holds (another shape of a character, which one form makes plain|an accent apart from its letter, which one form joins to it|an accent apart from its letter, nor another shape of a character): one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one$/],
  ['capitals', /^no name holds a capital: one at least, as the caption of step two says capitals become small letters$/],
  ['lines', /^in the column (as shipped|one form|case folded|spaces squeezed), the line that joins [A-Za-z0-9, ]+ and the line that joins [A-Za-z0-9, ]+ reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it$/],
];
const keyOf = (message) => {
  const keys = LIMIT_KEYS.filter(([, pattern]) => pattern.test(message)).map(([name]) => name);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(LIMIT_KEYS.map(([name]) => name), ['input', 'practice', 'count', 'more', 'record', 'id', 'unique', 'alphabet', 'hidden', 'name', 'text', 'customers', 'shipped', 'form',
    'capitals', 'lines']);
  assert.equal(PREFIX, 'these names cannot be drawn truthfully: ');
  assert.deepEqual([INPUT, COUNT, MORE, INVISIBLE, ID, NAME, TEXT], [['records', 'practice'], 12, 3, HIDDEN, 5, 27, 28]);
  // The characters a name may hold are those of the ranges written here, every one of them.
  const differ = [];
  for (let point = 0; point < 0x110000; point += 1) {
    const char = String.fromCodePoint(point);
    if (ALPHABET.test(char) !== allowedChar(char)) differ.push(point);
  }
  assert.deepEqual(differ, [], 'the alphabet is the ranges written here');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [160, 160]);
  const refusals = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refusals[entry.name] = reason;
  }
  assert.deepEqual(refusals, REFUSALS);
  assert.equal(drawn.length, 62, 'Sixty-two inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refusals).map(keyOf)), new Set(LIMIT_KEYS.map(([name]) => name)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      shapesHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits keep the names to what both do alike: Python writes a text that holds an
  // apostrophe between double quotes; capitals and then small letters turn the dotless i into a dotted one and the
  // capital sharp s into a small one, where Python folds the one into itself and the other into ss; and one form turns
  // a fullwidth apostrophe into a plain one. Each of them is refused, and the dotted capital I, which both fold alike,
  // is drawn.
  assert.deepEqual([pyAscii("a'b"), '\u0131'.toUpperCase().toLowerCase(), '\u1e9e'.toUpperCase().toLowerCase(), '\uff07'.normalize('NFKC'), foldCase('\u0130')],
    ["'a'b'", 'i', '\u00df', "'", 'i\u0307']);
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, entry]));
  for (const [name, found] of [['U+0027 after the last name', 'alphabet'], ['U+0131 after the last name', 'alphabet'], ['U+1E9E after the last name', 'alphabet'],
    ['U+FF07 after the last name', 'alphabet'], ['U+0130 after the last name', null], ['a byte order mark in a practice name, where it belongs', null],
    ['a lone surrogate after the last name', 'alphabet'], ['a third key named __proto__', 'input']]) {
    assert.equal(byName[name].key, found, name);
  }
  // An id of 5 characters of 6.3 px from 28 px ends at 59.5, at least 2 px before the names at 62, and one of 6 at 65.8.
  // A name of 27 characters from 62 px ends at 232.1, before the texts of the keys at 236, and one of 28 at 238.4. A text
  // of 28 characters from 236 px ends at 412.4, before the boxes at 420, and one of 29 at 418.7, 1.3 px from them.
  assert.deepEqual([[28, 5], [28, 6], [62, 27], [62, 28], [236, 28], [236, 29]].map(([from, length]) => micro(from + CHARACTER * length)), [59.5, 65.8, 232.1, 238.4, 412.4, 418.7]);
});

// The sweep of the count tests, the same in both suites: the lesson's names with each of 636 characters after the last
// name; with 23 ids for the first record; each of the three sets of names turned round by 0 to 11 rows; each with two
// neighbouring records swapped; the lesson's practice with its first name each of the lesson's twelve after a byte
// order mark; the last name with 0 to 20 spaces more; and the last name with 0 to 6 fractions of a quarter.
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
const SWEEP_POINTS = [[0x00, 0x17f], [0x300, 0x36f], [0x1e9b, 0x1ea0], [0x2000, 0x200f], [0x2028, 0x202f], [0x205f, 0x2064], [0x3000, 0x3000], [0xfb00, 0xfb07], [0xfeff, 0xfeff],
  [0xff01, 0xff5e]].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (unused, at) => from + at));
const SWEEP_IDS = ['', 'c', 'c0', 'c01', 'c001', 'c0001', 'c00001', 'C01', 'c-1', 'c_1', 'c.1', 'c 1', 'c01 ', '\u00e91', 'c\u0660\u0661', 'c\uff10\uff11', '12345', '123456',
  'abcde', 'abcdef', 'c02', 'c13', 'c99'];
const SWEEP_SETS = [['the lesson\'s names', data], ['the six customers', ALTERNATES[0]], ['the three customers', ALTERNATES[1]]];
const SWEEP_HEX = (point) => point.toString(16).toUpperCase().padStart(4, '0');
const SWEEP = [];
for (const point of SWEEP_POINTS) {
  SWEEP.push(['appended', `the lesson's names with U+${SWEEP_HEX(point)} after the last name`, sweepInput(data, (input) => { input.records[11][1] = `max berg ${String.fromCodePoint(point)}`; })]);
}
for (const id of SWEEP_IDS) {
  SWEEP.push(['id', `the lesson's names with the id ${JSON.stringify(id)} for the first`, sweepInput(data, (input) => { input.records[0][0] = id; })]);
}
for (const [label, base] of SWEEP_SETS) {
  for (let turn = 0; turn < 12; turn += 1) {
    SWEEP.push(['turned', `${label} turned round by ${turn} rows`, sweepInput(base, (input) => { input.records = [...input.records.slice(turn), ...input.records.slice(0, turn)]; })]);
  }
}
for (const [label, base] of SWEEP_SETS) {
  for (let place = 0; place < 11; place += 1) {
    SWEEP.push(['swapped', `${label} with records ${place + 1} and ${place + 2} swapped`, sweepInput(base, (input) => { [input.records[place], input.records[place + 1]] = [input.records[place + 1], input.records[place]]; })]);
  }
}
for (let place = 0; place < 12; place += 1) {
  SWEEP.push(['practice', `the lesson's practice with the name of record ${place + 1} after a byte order mark first`, sweepInput(data, (input) => { input.practice.more[0][1] = `\ufeff${data.records[place][1]}`; })]);
}
for (let spaces = 0; spaces <= 20; spaces += 1) {
  SWEEP.push(['padded', `the last name with ${spaces} spaces more`, sweepInput(data, (input) => { input.records[11][1] = `max berg ${' '.repeat(spaces)}`; })]);
}
for (let quarters = 0; quarters <= 6; quarters += 1) {
  SWEEP.push(['quarters', `the last name with ${quarters} quarters after it`, sweepInput(data, (input) => { input.records[11][1] = `max berg${'\u00bc'.repeat(quarters)}`; })]);
}
// The lesson's names with each of 636 characters after the last name; with 23 ids for the first record; each of the
// three sets of names turned round by 0 to 11 rows; each with two neighbouring records swapped; the lesson's practice
// with its first name each of the lesson's twelve after a byte order mark; the last name with 0 to 20 spaces more; and
// the last name with 0 to 6 fractions of a quarter: the model draws exactly those every condition holds of, worked out
// here, and refuses every other. Every caption is read at 60 characters a second at most, and the picture keeps every
// text on the canvas and apart where it rests.
test('the further inputs: every set of names the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['appended', 'id', 'turned', 'swapped', 'practice', 'padded', 'quarters'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"appended": 636, "id": 23, "turned": 36, "swapped": 33, "practice": 12, "padded": 21, "quarters": 7});
  assert.deepEqual(allowed, {"appended": 515, "id": 9, "turned": 14, "swapped": 22, "practice": 12, "padded": 17, "quarters": 3}, 'the counts allowed');
  assert.equal(longest, 110, 'the longest line at the bottom in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
