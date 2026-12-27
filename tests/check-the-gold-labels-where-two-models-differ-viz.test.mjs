// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, score, differing, checked, toCheck, offBy, several, all, X_NOTE, GRID, NOTES, TEXT, W, H }
  from '../scenarios/check-the-gold-labels-where-two-models-differ/visuals/goldAuditModel.js';

const from = (relative) => new URL(`../scenarios/check-the-gold-labels-where-two-models-differ/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('cases.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const C = expected.cases, NAMES = C.map((row) => row[0]);
const GOLD = C.map((row) => row[1]), OLD = C.map((row) => row[2]), NEW = C.map((row) => row[3]), PERSON = C.map((row) => row[4]), FIXED = expected.rule.fixed;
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
// Places in the picture, worked out here. A case has a column 60 after the column before it, the first at 150: its
// name at 84, and boxes of 56 by 18 for its gold label at 92, the answer of the old model at 120, the answer of the
// new model at 148, and what the person says at 186. A bar of 3 at 172 marks a column.
const xOf = (place) => 150 + place * 60;
const ROW = { gold: 92, old: 120, fresh: 148, person: 186 };
const boxesOf = (picture, y) => picture.rects.filter((rect) => rect.y === y && rect.h === 18).map((rect) => [rect.x, rect.w, rect.color]);
const lettersOf = (picture, y) => picture.written.filter((entry) => entry.y === y + 13 && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.color]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.y === 172).map((rect) => [rect.x, rect.w, rect.h, rect.color]);
// A row as it must be drawn: a box for each of the first `count` cases with its label, in the color that `colorOf`
// gives for its place; light letters stand on a dark box, and dark ones on a colored box.
const wantedBoxes = (labels, count, colorOf) => labels.slice(0, count).map((label, place) => [xOf(place), 56, colorOf(place)]);
const wantedLetters = (labels, count, colorOf) => labels.slice(0, count).map((label, place) => [label, xOf(place) + 28, colorOf(place) === TRACK ? INK : BG]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped, trace.rule.cases, trace.rule.changed, trace.rule.old, trace.rule.new, trace.truth, trace.practice.answer, trace.practice.shipped.cases, offBy(trace)],
    [{ old: 11, new: 9 }, ['c03', 'c06', 'c11', 'c12'], ['c03', 'c06'], 9, 11, { old: 8, new: 10, left: ['c09'] }, { cases: ['c01', 'c03', 'c05', 'c06', 'c09', 'c11', 'c12'], changed: ['c03', 'c06', 'c09'], old: 8, new: 10 }, ['c03', 'c06', 'c11', 'c12'], 1]);
  // The parts of the port on seeded cases, against counts made another way.
  const next = seeded(1391);
  const labels = ['billing', 'login', 'shipping'];
  for (let round = 0; round < 300; round += 1) {
    const rows = Array.from({ length: Math.floor(next() * 13) }, (unused, place) => [`n${String(place).padStart(2, '0')}`, ...Array.from({ length: 4 }, () => labels[Math.floor(next() * 3)])]);
    const where = `round ${round}`;
    const gold = Object.fromEntries(rows.map((row) => [row[0], row[1]])), old = Object.fromEntries(rows.map((row) => [row[0], row[2]])), fresh = Object.fromEntries(rows.map((row) => [row[0], row[3]])), person = Object.fromEntries(rows.map((row) => [row[0], row[4]]));
    const apart = rows.filter((row) => row[2] !== row[3]).map((row) => row[0]), same = rows.filter((row) => row[2] === row[3]).map((row) => row[0]);
    const [fixed, changed] = checked(gold, apart, person);
    assert.deepEqual([score(old, gold), score(fresh, gold), differing(old, fresh), changed, rows.map((row) => fixed[row[0]]), toCheck(old, fresh), gold],
      [rows.filter((row) => row[2] === row[1]).length, rows.filter((row) => row[3] === row[1]).length, apart, apart.filter((name) => person[name] !== gold[name]), rows.map((row) => (row[2] !== row[3] ? row[4] : row[1])),
        rows.filter((row) => apart.includes(row[0]) || same.indexOf(row[0]) % 3 === 0).map((row) => row[0]), Object.fromEntries(rows.map((row) => [row[0], row[1]]))], where);
    // After the check, the difference between the two scores is the one by what the person says, and each score is
    // off by the same number.
    assert.deepEqual([score(fresh, fixed) - score(old, fixed), score(old, fixed) - score(old, person)], [score(fresh, person) - score(old, person), score(fresh, fixed) - score(fresh, person)], where);
    const traced = buildTrace({ cases: rows, sample: [] });
    assert.deepEqual([traced.rule.cases, traced.rule.old, traced.rule.new, traced.truth.left, traced.practice.shipped.cases, traced.practice.answer.cases.length, offBy(traced)],
      [apart, score(old, fixed), score(fresh, fixed), rows.filter((row) => fixed[row[0]] !== row[4]).map((row) => row[0]), apart, apart.length + Math.ceil(same.length / 3), score(old, fixed) - score(old, person)], where);
  }
  assert.deepEqual([score({ a: 'x', b: 'y' }, { a: 'x', b: 'z' }), score({}, {}), differing({ a: 'x' }, { a: 'x' }), checked({ a: 'x' }, [], { a: 'y' }), checked({ a: 'x', b: 'y' }, ['b', 'a'], { a: 'q', b: 'y' }), toCheck({}, {}),
    toCheck(Object.fromEntries('abcdefg'.split('').map((name) => [name, 'x'])), Object.fromEntries('abcdefg'.split('').map((name) => [name, name === 'b' ? 'q' : 'x']))), several(1, 'case', 'cases'), several(0, 'case', 'cases'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c'])],
    [1, 0, [], [{ a: 'x' }, []], [{ a: 'q', b: 'y' }, ['a']], [], ['a', 'b', 'e'], '1 case', '0 cases', 'a', 'a and b', 'a, b, and c']);
  // Other inputs, on which the words fall another way.
  const same = other({ cases: C.map(([name, gold, old, fresh, person]) => [name, gold, old, old, person]) }), clean = other({ cases: C.map(([name, gold, old, fresh, person]) => [name, person, old, fresh, person]) });
  const one = other({ cases: C.slice(0, 3) }), none = other({ cases: [] }), slip = other({ cases: C.map((row) => (row[0] === 'c11' ? ['c11', 'shipping', 'login', 'billing', 'login'] : row)) }), swapped = other({ cases: C.map(([name, gold, old, fresh, person]) => [name, gold, fresh, old, person]) });
  const low = other({ cases: C.map((row) => (row[0] === 'c01' ? ['c01', 'login', 'billing', 'billing', 'billing'] : (row[0] === 'c09' ? ['c09', 'billing', 'billing', 'billing', 'billing'] : row))) });
  const cancel = other({ cases: C.map((row) => (row[0] === 'c01' ? ['c01', 'login', 'billing', 'billing', 'billing'] : row)) });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([same.traced.rule.cases, same.words.includes('so the two models are level.'), same.words.includes('Here there is none: the two models get the same score, whatever the gold labels are.'), same.words.includes('Here there is no case to check.'),
    same.words.includes('3 wrong labels are left: c03, c06, and c09, where both models give the same answer. Nobody looked at them. Each score is 3 too high, and the difference is off by nothing.'), marksOf(end(same)).filter((mark) => mark[3] === INK), boxesOf(end(same), 186),
    onLine(end(same), 300), results(end(same))[1].text, clean.words.includes('A person checks the gold label of each of those 4 cases, and finds every one right.'), clean.words.includes('Both models are scored again: the old model has 8 of 12 and the new one 10, so the new model is 2 ahead.'),
    clean.words.includes('No wrong label is left here: both scores are the true ones.'), onLine(end(clean), 300), boxesOf(end(clean), 92).filter((box) => box[2] === GREEN)],
    [[], true, true, true, true, [], [], [['left: 3 wrong labels where both models give the same answer (c03, c06, and c09): each score is 3 too high', 28, RED]], 'with the rule: old model 11 of 12, new model 11 of 12, after a person looked at 0 cases', true, true, true, [], []],
    'two models that give the same answers have no case to check, and three wrong labels stay; with gold labels that are all right the check changes nothing and nothing is left');
  assert.deepEqual([one.words.includes('on 3 test cases.'), one.words.includes('list the cases where the two models give different answers: c03. Only that case can change which model wins'), one.words.includes("A person checks the gold label of that case. The gold label of c03 is wrong: a copy of the old model's mistake."),
    one.words.includes('1 label is corrected, and both models are scored again: the old model has 2 of 3 and the new one 3, so the new model is 1 ahead.'), one.words.includes('every third case on which the two models agree: 1 case more. That sample finds no wrong label,'),
    results(end(one)).map((entry) => entry.text), none.words.includes('on 0 test cases.'), end(none).rects.filter((rect) => rect.y < 430), end(none).written.filter((entry) => entry.y > 60 && entry.y < 230),
    slip.words.includes('The gold labels of c03, c06, and c11 are wrong.'), slip.words.includes('3 labels are corrected,'), swapped.words.includes('The gold labels of c03 and c06 are wrong.'), swapped.words.includes('the old model has 11 of 12 and the new one 9, so the old model is 2 ahead. That difference is the true one.')],
    [true, true, true, true, true, ['as shipped: old model 3 of 3, new model 2 of 3', 'with the rule: old model 2 of 3, new model 3 of 3, after a person looked at 1 case', 'practice: old model 2 of 3, new model 3 of 3, after 1 case more'], true, [], [], true, true, true, true],
    'one case to check is not plural; with no case nothing is drawn; a wrong label that is not the answer of the old model is not called a copy, and neither is any label when the models change places');
  assert.deepEqual([low.traced.truth.left, offBy(low.traced), low.words.includes('1 wrong label is left: c01, where both models give the same answer. Nobody looked at it. Each score is 1 too low, and the difference is off by nothing.'), onLine(end(low), 300),
    cancel.traced.truth.left, offBy(cancel.traced), cancel.words.includes('2 wrong labels are left: c01 and c09, where both models give the same answer. Nobody looked at them. In each score they cancel out, and the difference is off by nothing.'), onLine(end(cancel), 300)],
    [['c01'], -1, true, [['left: 1 wrong label where both models give the same answer (c01): each score is 1 too low', 28, RED]], ['c01', 'c09'], 0, true, [['left: 2 wrong labels where both models give the same answer (c01 and c09): they cancel out in each score', 28, RED]]],
    'a wrong label on which both models are right takes a point from each score, and one of each kind cancel out');
  for (const some of [same, clean, one, none, slip, swapped, low, cancel]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.cases.length, data.cases[2], data.sample], [12, ['c03', 'billing', 'billing', 'shipping', 'shipping'], ['c01', 'c05', 'c09']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'differ', 'person', 'fixed', 'left', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the words the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit compares a new ticket model with the old one on 12 test cases. Each case has a gold label, which the old model proposed and a person kept or changed in a hurry.',
    'As shipped, both models are scored on the gold labels as they are: the old model has 11 of 12 and the new one 9, so the old model is 2 ahead.',
    'With the rule, list the cases where the two models give different answers: c03, c06, c11, and c12. Only those cases can change which model wins: on every other case both models get the same point, or none.',
    "A person checks the gold label of each of those 4 cases. The gold labels of c03 and c06 are wrong: copies of the old model's mistakes.",
    '2 labels are corrected, and both models are scored again: the old model has 9 of 12 and the new one 11, so the new model is 2 ahead. That difference is the true one.',
    '1 wrong label is left: c09, where both models give the same answer. Nobody looked at it. Each score is 1 too high, and the difference is off by nothing.',
    'Practice variation: the person also looks at every third case on which the two models agree: 3 cases more. That sample finds c09, and the old model has 8 of 12 and the new one 10.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 test cases with a gold label each, and the answers of two models', 'as shipped, both models are scored on the gold labels as they are\n  old model 11 of 12, new model 9 of 12',
    'with the rule, a person checks the 4 cases where the two models differ\n  c03: the gold label billing is wrong, it is shipping\n  c06: the gold label login is wrong, it is shipping\n  c11: the gold label login is right\n  c12: the gold label shipping is right',
    '  old model 9 of 12, new model 11 of 12, after 2 labels changed\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '7 of 12 cases checked: the 4 where the models differ, and 3 of the 8 where they agree\n3 labels changed: c03, c06, c09\nold model 8 of 12, new model 10 of 12\n1 of the 3 sampled labels was wrong, so about 2 of the 5 that nobody checked may be wrong\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the twelve cases come in from the left, each with its gold label and the two answers', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['12 test cases, two models, and gold labels that one of them helped to make: which model is better?', 28, 30, INK], ['a column for each case: its gold label, the answer of the old model, and the answer of the new one', 28, 50, DIM]], []]);
  const some = beatOf('start').start + 0.3 + 1.1;
  const now = scene(some).cases;
  assert.deepEqual([now > 3 && now < 9, boxesOf(drawn(some), 92), lettersOf(drawn(some), 92), boxesOf(drawn(some), 148).length, drawn(some).written.filter((entry) => entry.y === 84).map((entry) => entry.text)],
    [true, wantedBoxes(GOLD, now, () => TRACK), wantedLetters(GOLD, now, () => TRACK), now, NAMES.slice(0, now)], 'the cases come one after another');
  const start = drawn(endOf('start'));
  assert.deepEqual([boxesOf(start, 92), lettersOf(start, 92), boxesOf(start, 120), lettersOf(start, 120), boxesOf(start, 148), lettersOf(start, 148), start.written.filter((entry) => entry.y === 84).map((entry) => [entry.text, entry.x, entry.color, entry.align]),
    [105, 133, 161, 199].map((y) => onLine(start, y)), marksOf(start), boxesOf(start, 186), results(start).length, GRID],
    [wantedBoxes(GOLD, 12, () => TRACK), wantedLetters(GOLD, 12, () => TRACK), wantedBoxes(OLD, 12, () => TRACK), wantedLetters(OLD, 12, () => TRACK), wantedBoxes(NEW, 12, () => TRACK), wantedLetters(NEW, 12, () => TRACK),
      NAMES.map((name, place) => [name, xOf(place) + 28, DIM, 'center']), [[['gold label', 28, INK]], [['old model', 28, INK]], [['new model', 28, INK]], []], [], [], 0,
      { left: 150, pitch: 60, wide: 56, high: 18, names: 84, gold: 92, old: 120, fresh: 148, mark: 172, person: 186 }],
    'three rows of twelve boxes with a label each, and nothing is judged yet: no box is red');
  assert.deepEqual([xOf(11) + 56 < W, 56 < 60, 8 * 6.3 * 1.1 < 60, 28 + 13 * 6.3 * 1.1 < 150, 92 + 18 < 120, 148 + 18 < 172, 172 + 3 < 186, 186 + 18 < 240 - 9], [true, true, true, true, true, true, true, true],
    'a label has room in its box, and the rows, the marks, and the lines of text do not touch');
});

test('as shipped one answer of the old model and three of the new are not the gold label', () => {
  const shipped = drawn(endOf('shipped'));
  const oldColor = (place) => (OLD[place] !== GOLD[place] ? RED : TRACK), newColor = (place) => (NEW[place] !== GOLD[place] ? RED : TRACK);
  assert.deepEqual([boxesOf(shipped, 92), boxesOf(shipped, 120), lettersOf(shipped, 120), boxesOf(shipped, 148), lettersOf(shipped, 148), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.0)).length,
    NAMES.filter((name, place) => oldColor(place) === RED), NAMES.filter((name, place) => newColor(place) === RED), boxesOf(drawn(beatOf('shipped').start + 0.2), 120).filter((box) => box[2] === RED)],
    [wantedBoxes(GOLD, 12, () => TRACK), wantedBoxes(OLD, 12, oldColor), wantedLetters(OLD, 12, oldColor), wantedBoxes(NEW, 12, newColor), wantedLetters(NEW, 12, newColor), [['as shipped: old model 11 of 12, new model 9 of 12', RED]], 0, ['c12'], ['c03', 'c06', 'c11'], []],
    'an answer that is not the gold label is a red box with dark letters: c12 for the old model, and c03, c06, and c11 for the new one');
});

test('the four cases where the models differ are marked, the person speaks about each, and two gold labels are corrected', () => {
  const CHECKED = [2, 5, 10, 11];
  const some = beatOf('differ').start + 0.8 + 0.9;
  assert.deepEqual([scene(some).differ, marksOf(drawn(some)), onLine(drawn(some), 240), onLine(drawn(some), 258)], [2, [[xOf(2), 56, 3, INK], [xOf(5), 56, 3, INK]], [['1  list the cases where the two models give different answers: only those can change which one wins', 28, INK]], []],
    'the cases where the two models differ are marked one after another, from the left');
  const differ = drawn(endOf('differ'));
  assert.deepEqual([marksOf(differ), CHECKED.map((place) => OLD[place] !== NEW[place]), NAMES.filter((name, place) => OLD[place] !== NEW[place]), boxesOf(differ, 186), onLine(differ, 199)],
    [CHECKED.map((place) => [xOf(place), 56, 3, INK]), [true, true, true, true], ['c03', 'c06', 'c11', 'c12'], [], []]);
  const asked = beatOf('person').start + 0.8 + 1.0;
  assert.deepEqual([scene(asked).asked, boxesOf(drawn(asked), 186), lettersOf(drawn(asked), 186), onLine(drawn(asked), 199)], [2, [[xOf(2), 56, DIM], [xOf(5), 56, DIM]], [['shipping', xOf(2) + 28, BG], ['shipping', xOf(5) + 28, BG]], [['a person says', 28, INK]]]);
  const person = drawn(endOf('person'));
  assert.deepEqual([boxesOf(person, 186), lettersOf(person, 186), CHECKED.map((place) => PERSON[place]), boxesOf(person, 92).filter((box) => box[2] !== TRACK), onLine(person, 258), results(person).length],
    [CHECKED.map((place) => [xOf(place), 56, DIM]), CHECKED.map((place) => [PERSON[place], xOf(place) + 28, BG]), ['shipping', 'shipping', 'login', 'shipping'], [], [['2  a person checks the gold label of each of those cases, and corrects it when it is wrong', 28, DIM]], 1],
    'a gray box under each marked case gives what the person says; the gold labels are not changed yet');
  const fixed = drawn(endOf('fixed'));
  const goldColor = (place) => (expected.rule.changed.includes(NAMES[place]) ? GREEN : TRACK), oldColor = (place) => (OLD[place] !== FIXED[place] ? RED : TRACK), newColor = (place) => (NEW[place] !== FIXED[place] ? RED : TRACK);
  assert.deepEqual([boxesOf(fixed, 92), lettersOf(fixed, 92), boxesOf(fixed, 120), boxesOf(fixed, 148), lettersOf(fixed, 148), NAMES.filter((name, place) => oldColor(place) === RED), NAMES.filter((name, place) => newColor(place) === RED),
    results(fixed).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('fixed').start + 2.2)).length, onLine(fixed, 276), boxesOf(drawn(beatOf('fixed').start + 0.5), 92).filter((box) => box[2] === GREEN)],
    [wantedBoxes(FIXED, 12, goldColor), wantedLetters(FIXED, 12, goldColor), wantedBoxes(OLD, 12, oldColor), wantedBoxes(NEW, 12, newColor), wantedLetters(NEW, 12, newColor), ['c03', 'c06', 'c12'], ['c11'],
      ['with the rule: old model 9 of 12, new model 11 of 12, after a person looked at 4 cases', GREEN], 1, [['3  score both models again on the corrected labels', 28, DIM]], []],
    'the gold labels of c03 and c06 are green boxes that say shipping, and the answers are judged again: c03, c06, and c12 are red for the old model, and c11 alone for the new one');
  const left = drawn(endOf('left')), practice = drawn(endOf('practice'));
  assert.deepEqual([onLine(drawn(endOf('fixed')), 300), onLine(left, 300), FIXED[8] !== PERSON[8], OLD[8] === NEW[8], marksOf(practice).filter((mark) => mark[3] === AMBER), onLine(drawn(endOf('left')), 364), onLine(practice, 364),
    results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, marksOf(drawn(beatOf('practice').start + 0.9 + 0.7)).filter((mark) => mark[3] === AMBER).length, NOTES, TEXT],
    [[], [['left: 1 wrong label where both models give the same answer (c09): each score is 1 too high', 28, RED]], true, true, [[xOf(0), 56, 3, AMBER], [xOf(4), 56, 3, AMBER], [xOf(8), 56, 3, AMBER]], [],
      [['practice: the person also looks at every third case on which the two models agree', 28, AMBER]], ['practice: old model 8 of 12, new model 10 of 12, after 3 cases more', AMBER], 2, 2, { top: 240, row: 18 }, { call: 364 }],
    'the wrong label of c09 is named in red; the practice variation marks c01, c05, and c09 in amber');
});

test('the steps come in order: the cases, the scores as shipped, the marks, the person, the correction, what is left, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.cases, now.differ, now.asked, now.sample].every((count) => Number.isInteger(count) && count >= 0) && now.cases <= 12 && now.differ <= 4 && now.asked <= 4 && now.sample <= 3, where);
    if (now.judged > 0) assert.equal(now.cases, 12, where);
    if (now.shippedLine > 0) assert.equal(now.judged, 1, where);
    if (now.notes[0] > 0) assert.equal(now.shippedLine, 1, where);
    if (now.differ > 0) assert.ok(now.notes[0] > 0, where);
    if (now.notes[1] > 0) assert.deepEqual([now.notes[0], now.differ], [1, 4], where);
    if (now.asked > 0) assert.ok(now.notes[1] > 0, where);
    if (now.notes[2] > 0) assert.deepEqual([now.notes[1], now.asked], [1, 4], where);
    if (now.fixed > 0) assert.ok(now.notes[2] > 0, where);
    if (now.ruleLine > 0) assert.equal(now.fixed, 1, where);
    if (now.left > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.left, 1, where);
    if (now.sample > 0) assert.ok(now.practice > 0, where);
    if (now.practiceLine > 0) assert.deepEqual([now.practice, now.sample], [1, 3], where);
  }
  // At every moment the picture agrees with itself: the boxes are those of the cases that the scene has reached, an
  // answer is red exactly when it is not the gold label that is shown over it, a gold label is green only after the
  // correction, and each mark and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const corrected = now.fixed > 0, judging = corrected || now.judged > 0, shown = corrected ? FIXED : GOLD;
    const goldColor = (place) => (corrected && expected.rule.changed.includes(NAMES[place]) ? GREEN : TRACK);
    const answerColor = (answers) => (place) => (judging && answers[place] !== shown[place] ? RED : TRACK);
    assert.deepEqual([boxesOf(picture, 92), lettersOf(picture, 92), boxesOf(picture, 120), lettersOf(picture, 120), boxesOf(picture, 148), lettersOf(picture, 148)],
      [wantedBoxes(shown, now.cases, goldColor), wantedLetters(shown, now.cases, goldColor), wantedBoxes(OLD, now.cases, answerColor(OLD)), wantedLetters(OLD, now.cases, answerColor(OLD)), wantedBoxes(NEW, now.cases, answerColor(NEW)), wantedLetters(NEW, now.cases, answerColor(NEW))], where);
    assert.deepEqual([marksOf(picture).filter((mark) => mark[3] === INK).length, marksOf(picture).filter((mark) => mark[3] === AMBER).length, boxesOf(picture, 186).length, onLine(picture, 199).length, [240, 258, 276].map((y) => onLine(picture, y).length), onLine(picture, 300).length,
      onLine(picture, 364).length, results(picture).length, [105, 133, 161].map((y) => onLine(picture, y).length)],
      [now.differ, now.sample, now.asked, now.asked > 0 ? 1 : 0, now.notes.map((value) => (value > 0 ? 1 : 0)), now.left > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0),
        now.cases > 0 ? [1, 1, 1] : [0, 0, 0]], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'center' || entry.y === 451 || entry.y < 60 || (entry.x === 28 && [105, 133, 161, 199].includes(entry.y))).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the corrected labels, the marks, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.cases, now.judged, now.shippedLine, ...now.notes, now.differ, now.asked, now.fixed, now.ruleLine, now.left, now.practice, now.sample, now.practiceLine];
  assert.deepEqual(fields(end), [12, 1, 1, 1, 1, 1, 4, 4, 1, 1, 1, 1, 3, 1]);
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
  for (const text of ['12 test cases, two models, and gold labels that one of them helped to make: which model is better?', 'a column for each case: its gold label, the answer of the old model, and the answer of the new one', 'gold label', 'old model', 'new model', 'a person says', ...NAMES,
    '1  list the cases where the two models give different answers: only those can change which one wins', '2  a person checks the gold label of each of those cases, and corrects it when it is wrong', '3  score both models again on the corrected labels',
    'left: 1 wrong label where both models give the same answer (c09): each score is 1 too high', 'practice: the person also looks at every third case on which the two models agree', 'as shipped: old model 11 of 12, new model 9 of 12',
    'with the rule: old model 9 of 12, new model 11 of 12, after a person looked at 4 cases', 'practice: old model 8 of 12, new model 10 of 12, after 3 cases more', 'an answer that is the gold label', 'one that is not', 'a corrected gold label', 'the models differ', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([marksOf(last), boxesOf(last, 92).filter((box) => box[2] === GREEN), boxesOf(last, 186).length],
    [[[xOf(2), 56, 3, INK], [xOf(5), 56, 3, INK], [xOf(10), 56, 3, INK], [xOf(11), 56, 3, INK], [xOf(0), 56, 3, AMBER], [xOf(4), 56, 3, AMBER], [xOf(8), 56, 3, AMBER]], [[xOf(2), 56, GREEN], [xOf(5), 56, GREEN]], 4]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [290, 442, 16, 10, RED], [434, 442, 16, 10, GREEN], [626, 446, 18, 3, INK], [778, 444, 18, 6, AMBER]],
      [['an answer that is the gold label', 52, DIM], ['one that is not', 313, DIM], ['a corrected gold label', 457, DIM], ['the models differ', 651, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 651 + 17 * 6.3 * 1.1 < 778, 457 + 22 * 6.3 * 1.1 < 626, 313 + 15 * 6.3 * 1.1 < 434, 52 + 32 * 6.3 * 1.1 < 290],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
