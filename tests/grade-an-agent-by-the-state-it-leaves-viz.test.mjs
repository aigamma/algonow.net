// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, TOOLS, PRACTICE_TOOLS, fresh, replay, equal, bySteps, byState, differences, comparable, several, all, capital, readers, reordered, rescued, yOfRow, boxText, emailsText,
  X_NOTE, ROWS, BOX, COLUMN, W, H } from '../scenarios/grade-an-agent-by-the-state-it-leaves/visuals/endStateModel.js';

const from = (relative) => new URL(`../scenarios/grade-an-agent-by-the-state-it-leaves/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('runs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', READ = '#1b2334', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const R = data.reference;
const NAMES = ['run 1', 'run 2', 'run 3', 'run 4', 'run 5'];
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
// Places in the picture, worked out here. The reference stands at 104 and the rows of the runs follow 30 apart. A
// box is 74 wide and 18 high, 13 above the line of its row; the boxes of a row stand 78 apart from 104, and the
// text of a box is centered in it. The verdict by the steps stands at 502, the cells of the three orders at 556,
// 628, and 700, the cell of the emails at 772, and the verdict by the state at 846. The heads stand at 78.
const yOf = (place) => 104 + place * 30;
const boxesOf = (picture) => picture.rects.filter((rect) => rect.w === 74 && rect.h === 18).map((rect) => [rect.x, rect.y, rect.color]);
const boxTextsOf = (picture) => picture.written.filter((entry) => entry.align === 'center').map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const wantedBoxes = (calls, place, upTo = calls.length) => calls.slice(0, upTo).map((call, at) => [104 + at * 78, yOf(place) - 13, call[0] === 'lookup' ? READ : TRACK]);
const wantedBoxTexts = (calls, place, upTo = calls.length) => calls.slice(0, upTo).map((call, at) => [`${call[0]} ${call[1]}`, 141 + at * 78, yOf(place), call[0] === 'lookup' ? DIM : INK]);
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.align !== 'center' && entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.y, entry.color]);
const labels = (picture) => column(picture, 28).map((row) => row[0]);
const emailsWord = (state) => (state.emails.length === 0 ? 'none' : (state.emails.length === 1 ? '1 email' : `${state.emails.length} emails`));
// The cells of a state: the three orders and the emails, gray where the cell is what the reference leaves and red
// where it is not; the row of the reference itself is white.
const sameEmails = (state) => JSON.stringify(state.emails) === JSON.stringify(expected.expected.emails);
const wantedCells = (state, place, own) => [
  ...['o17', 'o18', 'o19'].map((order, at) => [state.orders[order], 556 + at * 72, yOf(place), own ? INK : (state.orders[order] === expected.expected.orders[order] ? DIM : RED)]),
  [emailsWord(state), 772, yOf(place), own ? INK : (sameEmails(state) ? DIM : RED)]];
const cellsOf = (picture) => picture.written.filter((entry) => [556, 628, 700, 772].includes(entry.x) && entry.y >= 100 && entry.y < 300).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
// The cells of the states that a scene has reached: that of the reference first, then one for each run.
const wantedStates = (count) => [...(count > 0 ? wantedCells(expected.expected, 0, true) : []), ...expected.runs.slice(0, Math.max(0, count - 1)).flatMap((run, at) => wantedCells(run.state, at + 1, false))];
// The verdicts of a column: its head, and pass or fail for each run that the scene has reached. The verdict by the state is the field same of the trace.
const passes = (run, key) => (key === 'steps' ? run.steps : run.same);
const wantedVerdicts = (count, key) => [...(count > 0 ? [[key, 78, DIM]] : []), ...expected.runs.slice(0, count).map((run, at) => [passes(run, key) ? 'pass' : 'fail', yOf(at + 1), passes(run, key) ? GREEN : RED])];
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 4 && rect.h === 12 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The state that a list of calls leaves, worked out another way: one pass over the calls with the rules written out.
function straight(start, calls) {
  const orders = { ...start.orders }, sent = new Set(start.emails.map((pair) => pair.join('|')));
  for (const [name, order, kind] of calls) {
    if (name === 'refund' && order in orders) orders[order] = 'refunded';
    if (name === 'cancel' && orders[order] === 'paid') orders[order] = 'cancelled';
    if (name === 'email') sent.add(`${order}|${kind}`);
  }
  return { orders, emails: [...sent].sort().map((text) => text.split('|')) };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.task, trace.reference, trace.expected, trace.passed, trace.runs.map((run) => [run.name, run.calls.length, run.steps, run.same]), trace.runs[3].state, trace.runs[3].differs, trace.runs[4].differs,
    trace.practice.shipped, trace.practice.answer],
    ['refund o17 and tell the customer, and cancel o18', [['refund', 'o17'], ['email', 'o17', 'refunded'], ['cancel', 'o18']], { orders: { o17: 'refunded', o18: 'cancelled', o19: 'shipped' }, emails: [['o17', 'refunded']] }, { steps: 1, state: 3 },
      [['run 1', 3, true, true], ['run 2', 5, false, true], ['run 3', 3, false, true], ['run 4', 4, false, false], ['run 5', 2, false, false]],
      { orders: { o17: 'refunded', o18: 'paid', o19: 'shipped' }, emails: [['o17', 'refunded'], ['o19', 'cancelled']] }, ['o18 is paid where cancelled is expected', 'a cancelled email for o19 that was not asked for'], ['no refunded email for o17'],
      [['run 1', true], ['run 2', false], ['run 3', false], ['run 4', false]], [['run 1', true], ['run 2', true], ['run 3', false], ['run 4', false]]]);
  // The parts of the port on seeded lists of calls, against states worked out another way.
  const next = seeded(1451);
  const pick = (items) => items[Math.floor(next() * items.length)];
  const some = () => Array.from({ length: Math.floor(next() * 7) }, () => { const name = pick(['lookup', 'refund', 'cancel', 'email']); const order = pick(['o17', 'o18', 'o19', 'o99']); return name === 'email' ? [name, order, pick(['refunded', 'cancelled'])] : [name, order]; });
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const calls = some(), reference = some();
    const kept = JSON.stringify(data.start);
    const left = replay(data.start, calls, TOOLS), right = replay(data.start, reference, TOOLS);
    assert.deepEqual([left, right, JSON.stringify(data.start), bySteps(calls, reference), byState(data.start, calls, reference, TOOLS)],
      [straight(data.start, calls), straight(data.start, reference), kept, JSON.stringify(calls) === JSON.stringify(reference), JSON.stringify(straight(data.start, calls)) === JSON.stringify(straight(data.start, reference))], where);
    // What differs: the orders in the order of their names, then the emails that are missing, then those too many.
    const told = [...Object.keys(right.orders).sort().filter((order) => left.orders[order] !== right.orders[order]).map((order) => `${order} is ${left.orders[order]} where ${right.orders[order]} is expected`),
      ...right.emails.filter((pair) => !left.emails.some((one) => one.join('|') === pair.join('|'))).map((pair) => `no ${pair[1]} email for ${pair[0]}`),
      ...left.emails.filter((pair) => !right.emails.some((one) => one.join('|') === pair.join('|'))).map((pair) => `a ${pair[1]} email for ${pair[0]} that was not asked for`)];
    assert.deepEqual([differences(left, right), differences(left, right).length === 0, differences(left, left)], [told, equal(left, right), []], where);
    // A call that only reads changes nothing, wherever it stands.
    const read = calls.slice();
    read.splice(Math.floor(next() * (read.length + 1)), 0, ['lookup', pick(['o17', 'o18', 'o99'])]);
    assert.deepEqual(replay(data.start, read, TOOLS), left, where);
  }
  // The practice variation: the notes of an order by their number, and the state that is given left as it was.
  const noted = replay(data.practice.start, [['note', 'o17', 'one'], ['note', 'o18', 'two'], ['note', 'o17', 'three'], ['refund', 'o17'], ['email', 'o17', 'refunded'], ['lookup', 'o18']], PRACTICE_TOOLS);
  const before = JSON.stringify(noted);
  assert.deepEqual([noted, comparable(noted, 'answer'), comparable(noted, 'shipped') === noted, comparable(noted, 'answer') === noted, JSON.stringify(noted) === before, Object.keys(PRACTICE_TOOLS).sort(), Object.keys(TOOLS).sort()],
    [{ orders: { o17: 'refunded', o18: 'paid' }, emails: [['o17', 'refunded']], notes: { o17: ['one', 'three'], o18: ['two'] } }, { orders: { o17: 'refunded', o18: 'paid' }, emails: [['o17', 'refunded']], notes: { o17: 2, o18: 1 } }, true, false, true,
      ['email', 'lookup', 'note', 'refund'], ['cancel', 'email', 'lookup', 'refund']]);
  const state = fresh(data.start);
  assert.deepEqual([TOOLS.lookup(state, 'o17'), TOOLS.lookup(state, 'o99'), JSON.stringify(state) === JSON.stringify(data.start), state === data.start, state.orders === data.start.orders, equal({ a: 1, b: [1, { c: 2, d: 3 }] }, { b: [1, { d: 3, c: 2 }], a: 1 }),
    equal([1, 2], [2, 1]), equal({ a: 1 }, { a: 1, b: 2 }), replay(data.start, [['email', 'o18', 'x'], ['email', 'o17', 'y'], ['email', 'o17', 'b'], ['email', 'o18', 'x']], TOOLS).emails, several(1, 'run', 'runs'), several(0, 'run', 'runs'),
    all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), capital('run 2'), readers(trace), reordered(trace), rescued(trace), yOfRow(0), yOfRow(5), boxText(['email', 'o17', 'refunded']), boxText(['lookup', 'o18']),
    emailsText({ emails: [] }), emailsText({ emails: [['o17', 'x']] }), emailsText({ emails: [['o17', 'x'], ['o18', 'y']] })],
    ['paid', 'no such order', true, false, false, true, false, false, [['o17', 'b'], ['o17', 'y'], ['o18', 'x']], '1 run', '0 runs', 'a', 'a and b', 'a, b, and c', 'Run 2', ['run 2'], ['run 3'], ['run 2', 'run 3'], 104, 254, 'email o17', 'lookup o18',
      'none', '1 email', '2 emails']);
  // Other inputs, on which the words fall another way.
  const none = other({ runs: {} }), one = other({ runs: { 'run 1': R } }), allright = other({ runs: { 'run 1': R, 'run 2': [['lookup', 'o17'], ...R], 'run 3': [...R].reverse() } }),
    allwrong = other({ runs: { 'run 1': [['refund', 'o18']], 'run 2': [], 'run 3': [...R, ['email', 'o18', 'cancelled']] } }), agree = other({ runs: { 'run 1': R, 'run 2': [['refund', 'o17']] } }),
    long = other({ runs: { 'run 1': [['lookup', 'o17'], ['lookup', 'o18'], ['lookup', 'o19'], ...R, ['lookup', 'o17']] } }),
    many = other({ runs: Object.fromEntries(Array.from({ length: 8 }, (unused, place) => [`run ${place + 1}`, place % 2 ? R : [['lookup', 'o17'], ...R]])) }),
    wide = other({ start: { orders: { o17: 'paid', o18: 'paid', o19: 'shipped', o20: 'paid' }, emails: [] }, runs: { 'run 1': [...R, ['cancel', 'o20']] } }),
    twoemails = other({ reference: [...R, ['email', 'o18', 'cancelled']], runs: { 'run 1': R, 'run 2': [...R, ['email', 'o18', 'cancelled']] } }), empty = other({ reference: [], runs: { 'run 1': [], 'run 2': [['lookup', 'o17']] } }),
    threefail = other({ runs: { 'run 1': [], 'run 2': [['refund', 'o17']], 'run 3': [['cancel', 'o18']], 'run 4': [['refund', 'o19']] } }), practiceall = other({ practice: { ...data.practice, runs: { 'run 1': data.practice.reference } } }),
    practicenone = other({ practice: { ...data.practice, runs: { 'run 1': [['refund', 'o17']], 'run 2': [] } } }), orders2 = other({ runs: { 'run 1': [...R].reverse(), 'run 2': [R[1], R[0], R[2]], 'run 3': [...R, ['cancel', 'o19']] } });
  const end = (given) => drawn(999, given.of);
  assert.deepEqual([none.words.includes('Here are 0 runs of the task. As shipped, a run passes when its calls are the reference calls: 0 of 0 here. The rule'), none.words.includes('Here no run failed by its steps alone: both graders agree on every run.'),
    labels(end(none)), boxesOf(end(none)), cellsOf(end(none)), column(end(none), 502), column(end(none), 846), marksOf(end(none)), end(none).written[0].text, results(end(none)).map((entry) => entry.text).slice(0, 2)],
    [true, true, ['reference'], wantedBoxes(R, 0), wantedCells(expected.expected, 0, true), [], [], [], '0 runs of one task; passed by the steps: 0; by the state at the end: 0',
      ['as shipped: 0 of 0 runs passed, by having the calls of the reference', 'by the state: 0 of 0 runs passed; 0 of them failed by their steps']],
    'with no run the picture has the reference and its state, and no verdict');
  assert.deepEqual([one.words.includes('Here is 1 run of the task. As shipped'), one.words.includes('1 of 1 here. The rule'), end(one).written[0].text, results(end(one)).map((entry) => entry.text).slice(0, 2), column(end(one), 502), column(end(one), 846), marksOf(end(one)),
    allright.words.includes('Here are 3 runs of the task. Run 2 has 1 call that only reads. Run 3 makes the reference calls in another order.'), allright.words.includes('3 of 3 here. So run 2 and run 3 did the task'),
    marksOf(end(allright)), cellsOf(end(allright)).some((cell) => cell[3] === RED), results(end(allright)).map((entry) => entry.text)[1]],
    [true, true, '1 run of one task; passed by the steps: 1; by the state at the end: 1', ['as shipped: 1 of 1 run passed, by having the calls of the reference', 'by the state: 1 of 1 run passed; 0 of them failed by their steps'],
      [['steps', 78, DIM], ['pass', yOf(1), GREEN]], [['state', 78, DIM], ['pass', yOf(1), GREEN]], [], true, true, [[14, yOf(2) - 10, INK], [14, yOf(3) - 10, INK]], false, 'by the state: 3 of 3 runs passed; 2 of them failed by their steps'],
    'one run is not plural; when every run leaves the state of the reference no cell is red');
  assert.deepEqual([allwrong.words.includes('0 of 3 here. Run 1 fails: o17 is paid where refunded is expected; o18 is refunded where cancelled is expected; and 1 more. Run 2 fails: o17 is paid where refunded is expected; o18 is paid where cancelled is expected; and 1 more. And 1 run more.'),
    allwrong.words.includes('That only read'), allwrong.words.includes('Here no run failed by its steps alone'), boxesOf(end(allwrong)).length, column(end(allwrong), 846).map((row) => row[0]),
    cellsOf(end(allwrong)).filter((cell) => cell[3] === RED).map((cell) => [cell[0], cell[1], cell[2]]), agree.words.includes('1 of 2 here. Run 2 fails: o18 is paid where cancelled is expected; no refunded email for o17. Here no run failed by its steps alone'),
    threefail.words.includes('Run 2 fails: o18 is paid where cancelled is expected; no refunded email for o17. And 2 runs more.')],
    [true, false, true, 3 + 1 + 0 + 4, ['state', 'fail', 'fail', 'fail'],
      [['paid', 556, yOf(1)], ['refunded', 628, yOf(1)], ['none', 772, yOf(1)], ['paid', 556, yOf(2)], ['paid', 628, yOf(2)], ['none', 772, yOf(2)], ['2 emails', 772, yOf(3)]], true, true],
    'at most two failing runs are told, each with at most two differences; a run with no call has a row with no box');
  assert.deepEqual([long.words.includes('Here is 1 run of the task. Run 1 has 4 calls that only read.'), boxesOf(end(long)), boxTextsOf(end(long)).slice(3), end(long).written.filter((entry) => entry.text.endsWith('more')).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    long.traced.runs[0].calls.length, column(end(long), 502).map((row) => row[0]), column(end(long), 846).map((row) => row[0]), marksOf(end(long)), results(end(long)).map((entry) => entry.text).slice(0, 2)],
    [true, [...wantedBoxes(R, 0), ...wantedBoxes(long.traced.runs[0].calls, 1, 5)], wantedBoxTexts(long.traced.runs[0].calls, 1, 5), [['and 2 calls more', 104, yOf(1) + 14, DIM]], 7, ['steps', 'fail'], ['state', 'pass'], [[14, yOf(1) - 10, INK]],
      ['as shipped: 0 of 1 run passed, by having the calls of the reference', 'by the state: 1 of 1 run passed; 1 of them failed by its steps']],
    'a run with seven calls has five boxes, and a count of the two that have no room stands under them');
  assert.deepEqual([many.words.includes('Here are 8 runs of the task. Run 1, run 3, run 5, and run 7 have calls that only read.'), labels(end(many)), column(end(many), 846).length, marksOf(end(many)), end(many).written[0].text,
    wide.words.includes('Run 1 fails: o20 is cancelled where paid is expected.'), end(wide).written[1].text, cellsOf(end(wide)).some((cell) => cell[3] === RED), column(end(wide), 846).map((row) => row[0]),
    end(wide).written.some((entry) => entry.text === 'o20'), end(none).written[1].text],
    [true, ['reference', 'run 1', 'run 2', 'run 3', 'run 4', 'run 5', 'run 6', 'and 2 runs more'], 7, [1, 3, 5].map((place) => [14, yOf(place) - 10, INK]), '8 runs of one task; passed by the steps: 4; by the state at the end: 8', true,
      'a row for each run, and a box for each of its calls; on the right, the state that the calls leave (3 of 4 orders)', false, ['state', 'fail'], false,
      'a row for each run, and a box for each of its calls; on the right, the state that the calls leave'],
    'with eight runs six rows are drawn and the two others are counted; with four orders three are drawn, and the line under the heading says so');
  assert.deepEqual([twoemails.words.includes('the reference: 4 calls.'), twoemails.words.includes('Run 1 fails: no cancelled email for o18.'), cellsOf(end(twoemails)).filter((cell) => cell[1] === 772).map((cell) => [cell[0], cell[3]]),
    empty.words.includes('the reference: 0 calls.'), empty.words.includes('Run 2 has 1 call that only reads.'), empty.words.includes('So run 2 did the task, and failed the test that shipped.'), boxesOf(end(empty)), cellsOf(end(empty)).slice(0, 4).map((cell) => cell[0]),
    practiceall.words.includes('then 1 of 1 runs pass, where word for word 1 does.'), results(end(practiceall)).map((entry) => entry.text)[2],
    practicenone.words.includes('then 0 of 2 runs pass, where word for word 0 do.'), results(end(practicenone)).map((entry) => entry.text)[2]],
    [true, true, [['2 emails', INK], ['1 email', RED], ['2 emails', DIM]], true, true, true, [[104, yOf(2) - 13, READ]], ['paid', 'paid', 'shipped', 'none'], true,
      'practice: 1 of 1 run passed with the notes compared by their number, and 1 word for word', true, 'practice: 0 of 2 runs passed with the notes compared by their number, and 0 word for word'],
    'a reference with two emails; a reference with no call leaves the start, and a run that only reads passes by the state');
  // Two runs in another order; and a run with a cancel more that the tool refuses, which is told in neither list.
  assert.deepEqual([orders2.words.includes('Here are 3 runs of the task. Run 1 and run 2 make the reference calls in another order.'), orders2.words.includes('3 of 3 here. So run 1, run 2, and run 3 did the task'), readers(orders2.traced),
    reordered(orders2.traced), rescued(orders2.traced), marksOf(end(orders2)), results(end(orders2)).map((entry) => entry.text).slice(0, 2)],
    [true, true, [], ['run 1', 'run 2'], ['run 1', 'run 2', 'run 3'], [1, 2, 3].map((place) => [14, yOf(place) - 10, INK]),
      ['as shipped: 0 of 3 runs passed, by having the calls of the reference', 'by the state: 3 of 3 runs passed; 3 of them failed by their steps']],
    'two runs in another order are plural; a run with a call more that the tool refused leaves the state of the reference');
  // Two runs that read; a run with an email of another kind; six runs, which the picture has room for; and the eight runs again, at more moments.
  const tworead = other({ runs: { 'run 1': [['lookup', 'o17'], ...R], 'run 2': [['lookup', 'o17'], ['lookup', 'o18'], ...R], 'run 3': R } }),
    wrongkind = other({ runs: { 'run 1': [['refund', 'o17'], ['email', 'o17', 'cancelled'], ['cancel', 'o18']] } }), six = other({ runs: Object.fromEntries(Array.from({ length: 6 }, (unused, place) => [`run ${place + 1}`, R])) });
  const more = (picture) => picture.written.filter((entry) => entry.text.endsWith('more')).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
  assert.deepEqual([tworead.words.includes('Here are 3 runs of the task. Run 1 and run 2 have calls that only read. As shipped'), long.words.includes('0 of 1 here. A read more, or another order, is a failure.'),
    orders2.words.includes('0 of 3 here. A read more, or another order, is a failure.'), many.of(many.line.beats[1].start + 1.6).runs, [many.of(999).runs, many.of(999).stepped, many.of(999).states, many.of(999).stated],
    cellsOf(end(wrongkind)).filter((cell) => cell[1] === 772), wrongkind.traced.runs[0].differs, more(end(six)), labels(end(six)).length, more(drawn(0.1, many.of)), more(end(many)),
    results(end(many)).map((entry) => entry.text).slice(0, 2)],
    [true, true, true, 3, [6, 6, 7, 6], [['1 email', 772, yOf(0), INK], ['1 email', 772, yOf(1), RED]], ['no refunded email for o17', 'a cancelled email for o17 that was not asked for'], [], 7, [], [['and 2 runs more', 28, yOf(7), DIM]],
      ['as shipped: 4 of 8 runs passed, by having the calls of the reference', 'by the state: 8 of 8 runs passed; 4 of them failed by their steps']],
    'two runs that read are told together; one email of another kind is as many emails and still red; six runs have six rows and no count; with eight runs the six rows come in at the pace of six, and the results count all eight');
  // The calls of a replay are made once each, in their order, with what they were called with.
  const logged = replay({ log: [] }, [['say', 'a'], ['say', 'b', 'c'], ['say', 'd']], { say: (state, ...parts) => { state.log.push(parts.join('+')); } });
  assert.deepEqual(logged.log, ['a', 'b+c', 'd']);
  for (const given of [none, one, allright, allwrong, agree, long, many, wide, twoemails, empty, threefail, practiceall, practicenone, orders2, tworead, wrongkind, six]) {
    assert.ok(!/undefined|null|NaN/.test(given.words), given.words);
    for (let t = 0; t <= given.line.duration; t += 0.7) assert.ok(drawn(t, given.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.start, data.reference.length, Object.keys(data.runs), data.runs['run 4'].length, Object.keys(data.practice.runs), data.practice.start],
    [{ orders: { o17: 'paid', o18: 'paid', o19: 'shipped' }, emails: [] }, 3, NAMES, 4, ['run 1', 'run 2', 'run 3', 'run 4'], { orders: { o17: 'paid', o18: 'paid' }, emails: [], notes: {} }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'runs', 'shipped', 'replay', 'rule', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's agent works with tools. The task: refund o17 and tell the customer, and cancel o18. The test keeps one list of calls for it, the reference: 3 calls.",
    'Here are 5 runs of the task. Run 2 has 2 calls that only read. Run 3 makes the reference calls in another order.',
    'As shipped, a run passes when its calls are the reference calls: 1 of 5 here. A read more, or another order, is a failure.',
    'The rule runs the calls of a run on a fresh copy of the starting state, and the reference calls on another. A call that only reads changes nothing.',
    'A run passes when the two states are equal: 3 of 5 here. Run 4 fails: o18 is paid where cancelled is expected; a cancelled email for o19 that was not asked for. Run 5 fails: no refunded email for o17.',
    'So run 2 and run 3 did the task, and failed the test that shipped. A grader that matches the steps passes one path, and a task can be done by many.',
    'Practice variation: the agent writes a note in its own words. Compare how many notes an order has, and not what they say: then 2 of 4 runs pass, where word for word 1 does.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['the task: refund o17 and tell the customer, and cancel o18\n\nrun    calls  by its steps  by the state it leaves\nrun 1      3  pass          pass\nrun 2      5  fail          pass\nrun 3      3  fail          pass\n',
    'run 4      4  fail          fail\n           o18 is paid where cancelled is expected\n           a cancelled email for o19 that was not asked for\nrun 5      2  fail          fail\n           no refunded email for o17\n',
    'passed by their steps: 1 of 5 runs; by the state they leave: 3 of 5\nOK\n'])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'run 1  pass\nrun 2  pass\nrun 3  fail\nrun 4  fail\n2 of 4 runs pass, with the notes compared by their number\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the calls of the reference and of the runs come in as boxes, and by the steps one run passes', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['5 runs of one task; passed by the steps: 1; by the state at the end: 3', 28, 30, INK], ['a row for each run, and a box for each of its calls; on the right, the state that the calls leave', 28, 50, DIM]], []]);
  const first = drawn(beatOf('start').start + 1.2);
  assert.deepEqual([scene(beatOf('start').start + 1.2).reference, boxesOf(first), boxTextsOf(first), labels(first), onLine(first, 78)], [2, wantedBoxes(R, 0, 2), wantedBoxTexts(R, 0, 2), ['reference'], [['calls', 104, DIM]]],
    'the calls of the reference come in one after another');
  const start = drawn(endOf('start'));
  assert.deepEqual([boxesOf(start), boxTextsOf(start), boxTextsOf(start).map((row) => row[0]), cellsOf(start), column(start, 502)],
    [wantedBoxes(R, 0), wantedBoxTexts(R, 0), ['refund o17', 'email o17', 'cancel o18'], [], []], 'three boxes for the reference: a refund, an email, and a cancel');
  const some = drawn(beatOf('runs').start + 1.6);
  assert.deepEqual([scene(beatOf('runs').start + 1.6).runs, labels(some), boxesOf(some)], [3, ['reference', 'run 1', 'run 2', 'run 3'], [...wantedBoxes(R, 0), ...[0, 1, 2].flatMap((place) => wantedBoxes(expected.runs[place].calls, place + 1))]],
    'the runs come in row by row');
  const runs = drawn(endOf('runs'));
  assert.deepEqual([labels(runs), boxesOf(runs), boxTextsOf(runs), boxesOf(runs).length, boxesOf(runs).filter((box) => box[2] === READ), boxTextsOf(runs).filter((row) => row[3] === DIM).map((row) => row[0]),
    boxTextsOf(runs).filter((row) => row[2] === yOf(4)).map((row) => row[0]), column(runs, 502), results(runs).length],
    [['reference', ...NAMES], [...wantedBoxes(R, 0), ...expected.runs.flatMap((run, place) => wantedBoxes(run.calls, place + 1))], [...wantedBoxTexts(R, 0), ...expected.runs.flatMap((run, place) => wantedBoxTexts(run.calls, place + 1))], 20,
      [[104, yOf(2) - 13, READ], [338, yOf(2) - 13, READ]], ['lookup o17', 'lookup o18'], ['refund o17', 'email o17', 'cancel o19', 'email o19'], [], 0],
    'twenty boxes: three for the reference and seventeen for the runs; the two reads of run 2 are darker');
  const part = drawn(beatOf('shipped').start + 1.2);
  assert.deepEqual([scene(beatOf('shipped').start + 1.2).stepped, column(part, 502), results(part).length], [3, wantedVerdicts(3, 'steps'), 0]);
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([column(shipped, 502), column(shipped, 502).map((row) => row[0]), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.3)).length, cellsOf(shipped), column(shipped, 846), X_NOTE, ROWS, BOX, COLUMN],
    [wantedVerdicts(5, 'steps'), ['steps', 'pass', 'fail', 'fail', 'fail', 'fail'], [['as shipped: 1 of 5 runs passed, by having the calls of the reference', RED]], 0, [], [], 28, { top: 104, pitch: 30, most: 6, calls: 5 },
      { left: 104, wide: 74, pitch: 78, high: 18, up: 13, under: 14 }, { steps: 502, orders: 556, pitch: 72, most: 3, emails: 772, state: 846, head: 78, mark: 14 }],
    'by the steps run 1 passes and the four others fail');
  assert.deepEqual([104 + 4 * 78 + 74 < 502, 28 + 9 * 6.3 * 1.1 < 104, 10 * 6.3 * 1.1 < 74, 502 + 5 * 6.3 * 1.1 < 556, 556 + 9 * 6.3 * 1.1 < 628, 772 + 8 * 6.3 * 1.1 < 846, 846 + 5 * 6.3 * 1.1 < W, yOf(5) + 5 < 364 - 9, 78 + 3 < yOf(0) - 13, 14 + 4 < 28],
    [true, true, true, true, true, true, true, true, true, true], 'five boxes end before the verdicts, a call of ten characters has room in its box, and every column has room for its longest word');
});

test('the state of every run stands beside it, red where it is not what the reference leaves, and by the state three runs pass', () => {
  const first = drawn(beatOf('replay').start + 0.5);
  assert.deepEqual([scene(beatOf('replay').start + 0.5).states, cellsOf(first), onLine(first, 78).map((row) => row[0])], [1, wantedCells(expected.expected, 0, true), ['calls', 'steps', 'o17', 'o18', 'o19', 'emails']],
    'the state that the reference leaves comes first: o17 refunded, o18 cancelled, o19 shipped, and one email');
  const part = drawn(beatOf('replay').start + 1.6);
  assert.deepEqual([scene(beatOf('replay').start + 1.6).states, cellsOf(part)], [3, wantedStates(3)]);
  const replayed = drawn(endOf('replay'));
  assert.deepEqual([cellsOf(replayed), cellsOf(replayed).length, cellsOf(replayed).filter((cell) => cell[3] === RED), cellsOf(replayed).filter((cell) => cell[3] === INK).map((cell) => cell[0]), cellsOf(replayed).filter((cell) => cell[2] === yOf(2)).map((cell) => [cell[0], cell[3]]),
    column(replayed, 846), marksOf(replayed)],
    [wantedStates(6), 24, [['paid', 628, yOf(4), RED], ['2 emails', 772, yOf(4), RED], ['none', 772, yOf(5), RED]], ['refunded', 'cancelled', 'shipped', '1 email'], [['refunded', DIM], ['cancelled', DIM], ['shipped', DIM], ['1 email', DIM]], [], []],
    'run 2, with its two reads, leaves what the reference leaves; run 4 leaves o18 paid and has an email too many; run 5 has no email');
  const part2 = drawn(beatOf('rule').start + 1.2);
  assert.deepEqual([scene(beatOf('rule').start + 1.2).stated, column(part2, 846), results(part2).length], [3, wantedVerdicts(3, 'state'), 1]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([column(rule, 846), column(rule, 846).map((row) => row[0]), results(rule).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('rule').start + 2.3)).length, marksOf(rule)],
    [wantedVerdicts(5, 'state'), ['state', 'pass', 'pass', 'pass', 'fail', 'fail'],
      [['as shipped: 1 of 5 runs passed, by having the calls of the reference', RED], ['by the state: 3 of 5 runs passed; 2 of them failed by their steps', GREEN]], 1, []],
    'by the state runs 1, 2, and 3 pass');
  const result = drawn(endOf('result'));
  assert.deepEqual([marksOf(result), marksOf(drawn(beatOf('result').start + 0.4)), expected.runs.map((run) => run.same && !run.steps)], [[[14, yOf(2) - 10, INK], [14, yOf(3) - 10, INK]], [], [false, true, true, false, false]],
    'a mark before run 2 and run 3: they fail by their steps and leave the state of the reference');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length],
    [[], [['practice: the agent writes a note in its own words; compare how many notes an order has', 28, AMBER]], ['practice: 2 of 4 runs passed with the notes compared by their number, and 1 word for word', AMBER], 2]);
});

test('the steps come in order: the reference, the runs, the verdicts by the steps, the states, the verdicts by the state, the marks, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.reference, now.runs, now.stepped, now.states, now.stated].every(Number.isInteger) && now.reference >= 0 && now.reference <= 3 && now.runs >= 0 && now.runs <= 5 && now.stepped >= 0 && now.stepped <= 5
      && now.states >= 0 && now.states <= 6 && now.stated >= 0 && now.stated <= 5, where);
    if (now.runs > 0) assert.equal(now.reference, 3, where);
    if (now.stepped > 0) assert.equal(now.runs, 5, where);
    if (now.shippedLine > 0) assert.equal(now.stepped, 5, where);
    if (now.states > 0) assert.equal(now.shippedLine, 1, where);
    if (now.stated > 0) assert.equal(now.states, 6, where);
    if (now.ruleLine > 0) assert.equal(now.stated, 5, where);
    if (now.marks > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.marks, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).reference, scene(beatOf('start').start + 0.5).reference, scene(beatOf('runs').start + 0.3).runs, scene(beatOf('runs').start + 0.5).runs, scene(beatOf('shipped').start + 0.3).stepped,
    scene(beatOf('shipped').start + 0.5).stepped, scene(beatOf('replay').start + 0.3).states, scene(beatOf('replay').start + 0.5).states, scene(beatOf('rule').start + 0.3).stated, scene(beatOf('rule').start + 0.5).stated],
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], 'the first box, row, verdict, and state are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the boxes are those of the calls that have come in, the
  // verdicts and the states are those that the scene has reached, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([boxesOf(picture), boxTextsOf(picture), column(picture, 28), column(picture, 502), cellsOf(picture), column(picture, 846), marksOf(picture)],
      [[...wantedBoxes(R, 0, now.reference), ...expected.runs.slice(0, now.runs).flatMap((run, place) => wantedBoxes(run.calls, place + 1))],
        [...wantedBoxTexts(R, 0, now.reference), ...expected.runs.slice(0, now.runs).flatMap((run, place) => wantedBoxTexts(run.calls, place + 1))],
        [...(now.reference > 0 ? [['reference', yOf(0), INK]] : []), ...NAMES.slice(0, now.runs).map((name, place) => [name, yOf(place + 1), INK])], wantedVerdicts(now.stepped, 'steps'), wantedStates(now.states), wantedVerdicts(now.stated, 'state'),
        now.marks > 0 ? [[14, yOf(2) - 10, INK], [14, yOf(3) - 10, INK]] : []], where);
    assert.deepEqual([onLine(picture, 78).map((row) => row[0]), onLine(picture, 364).length, results(picture).length],
      [[...(now.reference > 0 ? ['calls'] : []), ...(now.stepped > 0 ? ['steps'] : []), ...(now.states > 0 ? ['o17', 'o18', 'o19', 'emails'] : []), ...(now.stated > 0 ? ['state'] : [])], now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && !entry.text.endsWith('more')), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds every row, both verdicts, the marks, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.reference, now.runs, now.stepped, now.shippedLine, now.states, now.stated, now.ruleLine, now.marks, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [3, 5, 5, 1, 6, 5, 1, 1, 1, 1]);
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
  for (const text of ['5 runs of one task; passed by the steps: 1; by the state at the end: 3', 'a row for each run, and a box for each of its calls; on the right, the state that the calls leave', 'reference', 'run 5', 'calls', 'steps', 'o17', 'emails',
    'state', 'refund o17', 'lookup o18', 'cancel o19', 'email o19', 'refunded', 'cancelled', 'shipped', 'paid', '1 email', '2 emails', 'none', 'pass', 'fail',
    'practice: the agent writes a note in its own words; compare how many notes an order has', 'as shipped: 1 of 5 runs passed, by having the calls of the reference', 'by the state: 3 of 5 runs passed; 2 of them failed by their steps',
    'practice: 2 of 4 runs passed with the notes compared by their number, and 1 word for word', 'a call that only reads', 'not what the reference leaves', 'fails only by its steps', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, six names, five heads and the heads of three orders, twenty box texts, twice five verdicts, twenty four cells, the practice line, three results, and four labels of the key.
  assert.deepEqual([last.written.length, 2 + 6 + 3 + 4 + 20 + 10 + 24 + 1 + 3 + 4], [77, 77]);
  assert.deepEqual([boxesOf(last).length, column(last, 28), column(last, 502), cellsOf(last), column(last, 846), marksOf(last)],
    [20, [['reference', yOf(0), INK], ...NAMES.map((name, place) => [name, yOf(place + 1), INK])], wantedVerdicts(5, 'steps'), wantedStates(6), wantedVerdicts(5, 'state'), [[14, yOf(2) - 10, INK], [14, yOf(3) - 10, INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, READ], [228, 442, 16, 10, RED], [478, 441, 4, 12, INK], [778, 444, 18, 6, AMBER]], [['a call that only reads', 52, DIM], ['not what the reference leaves', 251, DIM], ['fails only by its steps', 489, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 489 + 23 * 6.3 * 1.1 < 778, 251 + 29 * 6.3 * 1.1 < 478, 52 + 22 * 6.3 * 1.1 < 228,
    last.rects.filter((rect) => rect.y < 430).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, 22]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
