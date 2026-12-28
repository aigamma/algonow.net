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
