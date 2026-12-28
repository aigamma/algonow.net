// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, numbersAsShipped, numbersWith, namesOf, misread, retire, heldBy, listed, joined, short, xOfTicket, X_NOTE, MAPS, ROWS, W, H, STEP_MS }
  from '../scenarios/keep-the-number-of-each-class-in-a-map-that-only-grows/visuals/classNumbersModel.js';

const from = (relative) => new URL(`../scenarios/keep-the-number-of-each-class-in-a-map-that-only-grows/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('weeks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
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
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A column is 62 wide. The six tickets of week one stand at 136, 198, 260,
// 322, 384 and 446, and those of week two 30 further on than six columns would be, at 538 to 848. The true class
// of a ticket stands at 198, the number as shipped in a box from 214 to 232, what it reads as at 246, the number
// of the rule in a box from 262 to 280, and what that reads as at 294.
const XS = [136, 198, 260, 322, 384, 446, 538, 600, 662, 724, 786, 848];
const TRUTH = ['billing', 'bug', 'shipping', 'bug', 'billing', 'shipping', 'account', 'bug', 'billing', 'account', 'shipping', 'bug'];
const SHIPPED = [0, 1, 2, 1, 0, 2, 0, 2, 1, 0, 3, 2];
const SHIPPED_READ = ['account', 'billing', 'bug', 'billing', 'account', 'bug', 'account', 'bug', 'billing', 'account', 'shipping', 'bug'];
const KEPT = [0, 1, 2, 1, 0, 2, 3, 1, 0, 3, 2, 1];
const LIST_ONE = [['as shipped, week one', 78, DIM], ['0  billing', 96, INK], ['1  bug', 112, INK], ['2  shipping', 128, INK]];
const LIST_TWO = [['as shipped, week two', 78, DIM], ['0  account (new)', 96, INK], ['1  billing (was 0)', 112, RED], ['2  bug (was 1)', 128, RED], ['3  shipping (was 2)', 144, RED]];
const RULE_ONE = [['with the rule, week one', 78, DIM], ['0  billing', 96, INK], ['1  bug', 112, INK], ['2  shipping', 128, INK]];
const RULE_TWO = [['with the rule, week two', 78, DIM], ['0  billing', 96, GREEN], ['1  bug', 112, GREEN], ['2  shipping', 128, GREEN], ['3  account (new)', 144, INK]];
const WEEKS = [['week one', 291, DIM, 'center'], ['week two', 693, DIM, 'center']];
const LINES = [[105, 185, 372, 1, TRACK], [507, 185, 372, 1, TRACK]];
const SAVED = 'the map, saved beside the examples: billing 0, bug 1, shipping 2, account 3';
const PRACTICE_MAP = 'practice: billing 0, bug 1 (retired), shipping 2, account 3, returns 4';
const PRACTICE = 'practice: a class that is retired stays in the map, so that its number is never given again';
const SHIPPED_LINE = 'as shipped: 6 of 12 stored examples read as another class with the numbers of week two';
const RULE_LINE = 'with the rule: 0 of 12 stored examples read as another class, and the map only grew';
const PRACTICE_LINE = 'practice: as shipped the next new class gets 3, the number that account has; with the retired class kept it gets 4';
const TITLE = '12 stored examples: as shipped 6 read as another class after week two; with the rule 0';
const SECOND = 'every class has a number, and an example is stored as the number of its class';
// The list of classes that begins at a place from the left: its head and its rows.
const listAt = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 78 && entry.y <= 160).map((entry) => [entry.text, entry.y, entry.color]);
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts of the columns of the tickets in a row, and the boxes of a row.
const inColumns = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.color]);
const boxesAt = (picture, y) => picture.rects.filter((rect) => rect.y === y && rect.h === 18).map((rect) => [rect.x, rect.w, rect.color]);
const wantedBoxes = (seen) => XS.slice(0, seen).map((x) => [x - 13, 26, TRACK]);
const wanted = (texts, seen, color) => texts.slice(0, seen).map((text, place) => [String(text), XS[place], typeof color === 'function' ? color(place) : color]);
const rowNames = (picture) => picture.written.filter((entry) => entry.x === 28 && entry.y >= 198 && entry.y <= 294).map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const linesOf = (picture) => picture.rects.filter((rect) => rect.h === 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [leftOf(entry), rightOf(entry), entry.text]).sort((one, two) => one[0] - two[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name) => (error) => error.name === name;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.labels, trace.weeks, trace.shipped, trace.rule, trace.practice],
    [TRUTH, [6, 6], { one: ['billing', 'bug', 'shipping'], two: ['account', 'billing', 'bug', 'shipping'], stored: SHIPPED, read: SHIPPED_READ, wrong: 6 },
      { one: ['billing', 'bug', 'shipping'], two: ['billing', 'bug', 'shipping', 'account'], stored: KEPT, read: TRUTH, wrong: 0, map: { billing: 0, bug: 1, shipping: 2, account: 3 } },
      { retire: 'bug', added: 'returns', shipped: { map: { billing: 0, shipping: 2, account: 3, returns: 3 }, order: ['billing', 'shipping', 'account', 'returns'], retired: [], new: 3, shared: [['account', 'returns']] },
        answer: { map: { billing: 0, bug: 1, shipping: 2, account: 3, returns: 4 }, order: ['billing', 'bug', 'shipping', 'account', 'returns'], retired: ['bug'], new: 4, shared: [] } }]);
  assert.deepEqual([Object.keys(trace.rule.map), data.weeks.flat(), Object.keys(data.kept), data.retire, data.new, SHIPPED_READ.filter((name, place) => name !== TRUTH[place]).length, SHIPPED_READ.slice(6), XS.map((x, place) => x - (place < 6 ? 136 + 62 * place : 538 + 62 * (place - 6)))],
    [['billing', 'bug', 'shipping', 'account'], TRUTH, ['billing', 'bug', 'shipping', 'account'], 'bug', 'returns', 6, TRUTH.slice(6), Array(12).fill(0)], 'the map keeps the order in which the classes came; the six examples of week two read as what they are');
  // The functions, against what they must give, worked out another way: the number as shipped is the count of the
  // classes of the batch that come before it in the alphabet, and the number of the rule is the place of the class
  // among all classes in the order in which they first came.
  const POOL = ['account', 'billing', 'bug', 'cancel', 'delivery', 'export', 'invoice', 'login', 'outage', 'pricing', 'Refund', 'shipping', '__proto__', 'constructor'];
  const next = seeded(1541);
  let refused = 0, counted = 0;
  for (let round = 0; round < 300; round += 1) {
    const where_ = `round ${round}`;
    const wide = 2 + Math.floor(next() * 12);
    const batches = Array.from({ length: 1 + Math.floor(next() * 4) }, () => Array.from({ length: Math.floor(next() * 9) }, () => POOL[Math.floor(next() * wide)]));
    const map = new Map(), firstSeen = [], truth = [], stored = [], kept = [];
    let lastClasses = [];
    for (const batch of batches) {
      const [numbers, classes] = numbersAsShipped(batch);
      const distinct = batch.filter((label, place) => batch.indexOf(label) === place);
      assert.ok(classes.length === distinct.length && classes.every((name, place) => batch.includes(name) && (place === 0 || classes[place - 1] < name)), where_);
      assert.deepEqual(numbers, batch.map((label) => distinct.filter((name) => name < label).length), where_);
      const before = [...map];
      const given = numbersWith(map, batch);
      for (const label of batch) if (!firstSeen.includes(label)) firstSeen.push(label);
      assert.deepEqual([given, [...map.keys()], [...map.values()], [...map].slice(0, before.length), namesOf(map)], [batch.map((label) => firstSeen.indexOf(label)), firstSeen, firstSeen.map((name, place) => place), before, firstSeen], where_);
      truth.push(...batch); stored.push(...numbers); kept.push(...given);
      lastClasses = classes;
      assert.equal(misread(kept, namesOf(map), truth), 0, where_);
    }
    // Read with the classes of the last batch: a ticket is still what it was when the number of its class in its own batch is the number that the class has in the last one.
    if (stored.some((number) => number >= lastClasses.length)) { refused += 1; assert.throws(() => misread(stored, lastClasses, truth), named('IndexError'), where_); }
    else {
      counted += 1;
      const rank = (batch, label) => batch.filter((name, place) => batch.indexOf(name) === place && name < label).length;
      const last = batches[batches.length - 1];
      const right = batches.reduce((sum, batch) => sum + batch.filter((label) => last.includes(label) && rank(batch, label) === rank(last, label)).length, 0);
      assert.equal(misread(stored, lastClasses, truth), truth.length - right, where_);
    }
  }
  assert.ok(refused > 20 && counted > 100, `${refused} runs with a number that has no class, ${counted} without`);
  assert.deepEqual([numbersAsShipped([]), numbersAsShipped(['shipping']), numbersAsShipped(['bug', 'Bug', 'bug']), numbersAsShipped(['b', 'a', 'c'])[0], numbersAsShipped(['toString', 'constructor', 'toString']), numbersAsShipped(['billing', 'shipping', 'billing'])],
    [[[], []], [[0], ['shipping']], [[1, 0, 1], ['Bug', 'bug']], [1, 0, 2], [[1, 0, 1], ['constructor', 'toString']], [[0, 1, 0], ['billing', 'shipping']]], 'in a week without bug tickets shipping is 1');
  const grown = new Map([['x', 0], ['y', 1]]);
  assert.deepEqual([numbersWith(grown, ['z', 'x', 'z']), [...grown], numbersWith(grown, []), numbersWith(new Map(), ['c', 'b', 'a', 'c']), numbersWith(new Map(), ['a', 'b'], new Set(['c']))], [[2, 0, 2], [['x', 0], ['y', 1], ['z', 2]], [], [0, 1, 2, 0], [0, 1]]);
  const partly = new Map();
  assert.throws(() => numbersWith(partly, ['a', 'bug', 'c'], new Set(['bug'])), (error) => error.name === 'ValueError' && error.message === 'bug is retired, and no new example may carry it');
  assert.deepEqual([...partly], [['a', 0]], 'the labels before the retired one have their numbers, as in Python');
  assert.deepEqual([namesOf(new Map([['b', 1], ['a', 0]])), namesOf(new Map()), namesOf(new Map([['a', -1], ['b', 0]])), namesOf(new Map([['a', 0], ['b', 0]])), misread([], [], []), misread([0, 1, 1], ['a', 'b'], ['a', 'b', 'a']), misread([1, 0], ['a', 'b'], ['a', 'b']),
    misread([-1], ['a', 'b'], ['b']), misread([-2], ['a', 'b'], ['b']), misread([0, 0], ['a'], ['a', 'a'])],
    [['a', 'b'], [], ['b', 'a'], ['b', null], 0, 1, 2, 0, 1, 0], 'as Python does: a number under nothing counts from the end, and of two classes with one number the later has the place');
  for (const map of [new Map([['a', 5]]), new Map([['a', 1]]), new Map([['a', -3], ['b', 0]])]) assert.throws(() => namesOf(map), named('IndexError'));
  for (const [numbers, names, labels, name] of [[[0, 1], ['a', 'b'], ['a'], 'ValueError'], [[0], ['a'], ['a', 'a'], 'ValueError'], [[2], ['a', 'b'], ['a'], 'IndexError'], [[-3], ['a', 'b'], ['a'], 'IndexError'], [[5, 1], ['a', 'b'], ['a'], 'IndexError'],
    [[0, 9], ['a'], ['a'], 'ValueError']]) assert.throws(() => misread(numbers, names, labels), named(name), `${numbers} read with ${names}`);
  const taken = new Map([['a', 0], ['b', 1]]), marked = new Set(), keptMap = new Map([['a', 0], ['b', 1]]);
  retire(taken, marked, 'a', 'shipped');
  retire(keptMap, marked, 'b', 'answer');
  assert.deepEqual([[...taken], [...marked], [...keptMap]], [[['b', 1]], ['b'], [['a', 0], ['b', 1]]], 'as the file ships the class is taken out of the map and no name is written down; in the answer the map is as it was');
  assert.throws(() => retire(new Map(), new Set(), 'x', 'shipped'), named('KeyError'));
  assert.deepEqual([listed([]), listed(['x']), listed(['billing', 'bug']), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), joined(['a', 'b', 'c', 'd']), short('shipping'), short('warehouse'), short('subscription'), short(''),
    [xOfTicket(0, false), xOfTicket(5, false), xOfTicket(0, true), xOfTicket(5, true), xOfTicket(2, false)], X_NOTE, MAPS, ROWS],
    ['', 'x 0', 'billing 0, bug 1', '', 'a', 'a and b', 'a, b, and c', 'a, b, c, and d', 'shipping', 'warehou.', 'subscri.', '', [136, 446, 538, 848, 260], 28, { head: 78, first: 96, pitch: 16, most: 5, x: [28, 220, 480, 680] },
      { most: 6, first: 136, pitch: 62, gap: 30, week: 180, line: 185, truth: 198, shipped: 214, shippedRead: 246, rule: 262, ruleRead: 294, high: 18, wide: 26, saved: 320, practice: 342 }]);
  // Inputs that the picture refuses, each with the name of its error.
  for (const [changed, name] of [[{ weeks: [[], ['bug']] }, 'ValueError'], [{ weeks: [['bug'], []] }, 'ValueError'], [{ new: 'billing' }, 'ValueError'], [{ new: 'bug' }, 'ValueError'], [{ retire: 'nothing' }, 'KeyError'],
    [{ weeks: [['billing', 'bug', 'shipping'], ['billing', 'bug']] }, 'IndexError']]) assert.throws(() => buildTrace({ ...data, ...changed }), named(name), JSON.stringify(changed));
  assert.throws(() => buildTrace({ ...data, weeks: [[], []] }), (error) => error.name === 'ValueError' && error.message === 'a week without tickets');
  assert.throws(() => buildTrace({ ...data, new: 'account' }), (error) => error.name === 'ValueError' && error.message === 'account is not a new class');
  assert.equal(buildTrace({ ...data, new: 'toString' }).practice.answer.new, 4, 'a class with a name that every object has is new like any other');

  // Other inputs, on which the words fall another way.
  const noNew = other({ weeks: [['billing', 'bug', 'shipping'], ['bug', 'billing', 'shipping', 'bug']] }), newLast = other({ weeks: [['billing', 'bug'], ['bug', 'warranty', 'billing']] }),
    twoNew = other({ weeks: [['billing', 'bug', 'shipping'], ['account', 'bug', 'returns', 'billing', 'shipping']] }), threeNew = other({ weeks: [['bug'], ['account', 'returns', 'bug', 'zebra']] }),
    middle = other({ weeks: [['billing', 'bug', 'shipping'], ['bug', 'outage', 'billing', 'shipping']] }), oneKept = other({ weeks: [['bug', 'bug'], ['bug', 'warranty']] }),
    gone = other({ weeks: [['billing', 'bug', 'shipping'], ['billing', 'shipping', 'warranty']] }),
    many = other({ weeks: [['billing', 'bug', 'shipping', 'bug', 'billing', 'shipping', 'bug', 'bug'], ['account', 'bug', 'billing', 'account', 'shipping', 'bug', 'account', 'returns', 'bug']] }),
    seven = other({ weeks: [['a1', 'b2', 'c3', 'd4', 'e5', 'f6'], ['a0', 'a1', 'b2', 'c3', 'd4', 'e5', 'f6']] }), long = other({ weeks: [['subscription', 'bug'], ['accessibility', 'bug', 'subscription']] }),
    retireLast = other({ retire: 'account' }), retireFirst = other({ retire: 'billing' }), neither = other({ kept: { billing: 0, bug: 1, shipping: 2, account: 7 } }),
    skipped = other({ kept: { billing: 0, bug: 0, shipping: 2, account: 3 }, retire: 'shipping' }), odd = other({ weeks: [['constructor', 'bug'], ['__proto__', 'bug', 'constructor', 'toString']] }),
    late = other({ weeks: [['bug'], ['returns', 'bug', 'account']] }), wideTwo = other({ weeks: [['billing', 'bug', 'shipping'], [...data.weeks[1], 'bug', 'bug', 'account']] });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const second = (given) => end(given).written[1].text;
  const lines = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([noNew.words.includes('In week two no new class appears. As shipped the numbers are made anew from the classes of the week, and here all 3 classes of week one keep their number.'),
    noNew.words.includes('Read with the numbers of week two, the 7 stored examples are still what they were: here no number moved.'), noNew.words.includes('and a new class gets the next free one. Here no class is new, and no number moves.'),
    noNew.words.includes('The 3 tickets of the week are stored as numbers.'), title(noNew), lines(noNew).slice(0, 2), listAt(end(noNew), 220), listAt(end(noNew), 680), inColumns(end(noNew), 246).every((entry) => entry[2] === DIM), inColumns(end(noNew), 246).length,
    [noNew.of(999).tickets, noNew.of(999).read, noNew.of(999).kept], inColumns(end(noNew), 198).map((entry) => entry[1])],
    [true, true, true, true, '7 stored examples: as shipped 0 read as another class after week two; with the rule 0',
      ['as shipped: 0 of 7 stored examples read as another class with the numbers of week two', 'with the rule: 0 of 7 stored examples read as another class, and the map only grew'],
      [['as shipped, week two', 78, DIM], ['0  billing', 96, INK], ['1  bug', 112, INK], ['2  shipping', 128, INK]], [['with the rule, week two', 78, DIM], ['0  billing', 96, GREEN], ['1  bug', 112, GREEN], ['2  shipping', 128, GREEN]], true, 7,
      [7, 7, 7], [136, 198, 260, 538, 600, 662, 724]],
    'a second week without a new class: no number moves, no name of the list is red, and every stored example reads as what it was; three tickets stand under week one and four under week two');
  assert.deepEqual([newLast.words.includes('In week two a new class appears, warranty. As shipped the numbers are made anew from the classes of the week, and here both classes of week one keep their number.'),
    newLast.words.includes('the next free one: warranty is 2. No other number moves.'), listAt(end(newLast), 220), newLast.traced.shipped.wrong, long.words.includes('and neither of the 2 classes of week one keeps its number.'),
    oneKept.words.includes('In week one there is 1 class, numbered in the order of the alphabet: bug 0. The 2 tickets of the week are stored as numbers.'), oneKept.words.includes('and here the class of week one keeps its number.'),
    threeNew.words.includes('The ticket of the week is stored as a number.'), threeNew.words.includes('In week two 3 new classes appear, account, returns, and zebra. As shipped the numbers are made anew from the classes of the week, and the class of week one does not keep its number.'),
    threeNew.words.includes('Read with the numbers of week two, 1 of the 5 stored examples is another class than it was: it was bug, and it reads as account.'), threeNew.words.includes('account is 1, returns is 2, zebra is 3. No other number moves.'),
    late.words.includes('In week two 2 new classes appear, account and returns.'), late.words.includes('and a new class gets the next free one: returns is 1, account is 2. No other number moves.'),
    late.words.includes('It is saved beside the examples and beside the model: bug 0, returns 1, account 2.'), long.words.includes('In week one there are 2 classes, numbered in the order of the alphabet: bug 0, subscription 1.'),
    long.words.includes('It is saved beside the examples and beside the model: subscription 0, bug 1, accessibility 2.')],
    [true, true, [['as shipped, week two', 78, DIM], ['0  billing', 96, INK], ['1  bug', 112, INK], ['2  warranty (new)', 128, INK]], 0, true, true, true, true, true, true, true, true, true, true, true, true],
    'a new class that comes last in the alphabet moves nothing; one class and two classes have words of their own; three new classes are told with commas and an and; as shipped the new classes are named by the alphabet, and with the rule in the order in which they came');
  assert.deepEqual([twoNew.words.includes('In week two 2 new classes appear, account and returns.'), twoNew.words.includes('account is 3, returns is 4. No other number moves.'), listAt(end(twoNew), 220), listAt(end(twoNew), 680).slice(4),
    middle.words.includes('and only 2 of the 3 classes of week one keep their number.'), middle.words.includes('Read with the numbers of week two, 1 of the 7 stored examples is another class than it was: it was shipping, and it reads as outage.'), title(middle), lines(middle)[0],
    listAt(end(middle), 220).slice(3), inColumns(end(middle), 246).filter((entry) => entry[2] === RED), gone.words.includes('and only 1 of the 3 classes of week one keeps its number.'),
    gone.words.includes('2 of the 6 stored examples are other classes than they were: the first of them was bug, and it reads as shipping.'), listAt(end(gone), 220)],
    [true, true, [['as shipped, week two', 78, DIM], ['0  account (new)', 96, INK], ['1  billing (was 0)', 112, RED], ['2  bug (was 1)', 128, RED], ['3  returns (new)', 144, INK], ['4  shipping (was 2)', 160, RED]], [['3  account (new)', 144, INK], ['4  returns (new)', 160, INK]],
      true, true, '7 stored examples: as shipped 1 reads as another class after week two; with the rule 0', 'as shipped: 1 of 7 stored examples reads as another class with the numbers of week two',
      [['2  outage (new)', 128, INK], ['3  shipping (was 2)', 144, RED]], [['outage', 260, RED]], true, true, [['as shipped, week two', 78, DIM], ['0  billing', 96, INK], ['1  shipping (was 2)', 112, RED], ['2  warranty (new)', 128, INK]]],
    'two new classes fill the five rows of a list; a new class in the middle of the alphabet moves only the classes after it; a class without a ticket in week two has no row there, and the class after it moves down');
  assert.deepEqual([second(many), many.traced.weeks, many.traced.shipped.wrong, title(many), inColumns(end(many), 198).length, inColumns(end(many), 198).slice(5, 8), inColumns(end(many), 227).slice(5, 8), inColumns(end(many), 246).slice(5, 8),
    inColumns(end(many), 275).slice(5, 8), boxesAt(end(many), 214).length, many.of(999).tickets, many.of(999).read, second(noNew)],
    ['every class has a number, and an example is stored as the number of its class (the first 6 tickets of a week are drawn)', [8, 9], 8, '17 stored examples: as shipped 8 read as another class after week two; with the rule 0', 12,
      [['shipping', 446, DIM], ['account', 538, DIM], ['bug', 600, DIM]], [['2', 446, INK], ['0', 538, INK], ['2', 600, INK]], [['bug', 446, RED], ['account', 538, DIM], ['bug', 600, DIM]], [['2', 446, INK], ['3', 538, INK], ['1', 600, INK]], 12, 12, 12, SECOND],
    'of weeks of eight and nine tickets the first six of each are drawn, and the line under the heading says so: the seventh column is the first ticket of week two, and not the seventh of week one');
  assert.deepEqual([listAt(end(seven), 28), listAt(end(seven), 220), listAt(end(seven), 480).slice(5), listAt(end(seven), 680), inColumns(end(long), 198), inColumns(end(long), 246).slice(0, 3), listAt(end(long), 220).slice(1), inColumns(end(long), 294).slice(0, 2),
    listAt(end(long), 28).slice(1), listAt(end(long), 480).slice(1), listAt(end(long), 680).slice(1), second(wideTwo), wideTwo.of(999).tickets, title(wideTwo)],
    [[['as shipped, week one', 78, DIM], ['0  a1', 96, INK], ['1  b2', 112, INK], ['2  c3', 128, INK], ['3  d4', 144, INK], ['and 2 more', 160, DIM]],
      [['as shipped, week two', 78, DIM], ['0  a0 (new)', 96, INK], ['1  a1 (was 0)', 112, RED], ['2  b2 (was 1)', 128, RED], ['3  c3 (was 2)', 144, RED], ['and 3 more', 160, DIM]], [['and 2 more', 160, DIM]],
      [['with the rule, week two', 78, DIM], ['0  a1', 96, GREEN], ['1  b2', 112, GREEN], ['2  c3', 128, GREEN], ['3  d4', 144, GREEN], ['and 3 more', 160, DIM]],
      [['subscri.', 136, DIM], ['bug', 198, DIM], ['accessi.', 538, DIM], ['bug', 600, DIM], ['subscri.', 662, DIM]], [['bug', 136, RED], ['accessi.', 198, RED], ['accessi.', 538, DIM]],
      [['0  accessibility (new)', 96, INK], ['1  bug (was 0)', 112, RED], ['2  subscription (was 1)', 128, RED]], [['subscri.', 136, GREEN], ['bug', 198, GREEN]],
      [['0  bug', 96, INK], ['1  subscription', 112, INK]], [['0  subscription', 96, INK], ['1  bug', 112, INK]], [['0  subscription', 96, GREEN], ['1  bug', 112, GREEN], ['2  accessibility (new)', 128, INK]],
      'every class has a number, and an example is stored as the number of its class (the first 6 tickets of a week are drawn)', 9, '12 stored examples: as shipped 3 read as another class after week two; with the rule 0'],
    'a list has room for five rows: of six or seven classes four are named and the last row says how many more there are; a name that is longer than a column is cut there, and not in a list; the list of week one as shipped is by the alphabet, and that of the rule in the order in which the classes came; after a week of three tickets a second week of nine is cut to six, and the line under the heading says so');
  assert.deepEqual([heldBy(trace.practice), heldBy(retireLast.traced.practice), heldBy(retireFirst.traced.practice), heldBy(neither.traced.practice), heldBy(skipped.traced.practice), skipped.traced.practice.shipped.shared,
    retireLast.words.includes('Practice variation: account is retired. As the file ships it is taken out of the map, and the next new class gets the number 3, which account had. Kept in the map, account holds its number, and the new class gets 4.'),
    lines(retireLast)[2], textsAt(end(retireLast), 342)[0][0], textsAt(end(retireFirst), 342)[0][0], retireFirst.words.includes('Practice variation: billing is retired.'),
    neither.words.includes('and the next new class gets the number 3. Kept in the map, bug holds its number, and the new class gets 4.'), lines(neither)[2], textsAt(end(neither), 342)[0][0]],
    [['has', 'account'], ['had', 'account'], ['has', 'account'], ['', ''], ['has', 'account'], [['billing', 'bug'], ['account', 'returns']], true,
      'practice: as shipped the next new class gets 3, the number that account had; with the retired class kept it gets 4', 'practice: billing 0, bug 1, shipping 2, account 3 (retired), returns 4', 'practice: billing 0 (retired), bug 1, shipping 2, account 3, returns 4', true, true,
      'practice: as shipped the next new class gets 3; with the retired class kept it gets 4', 'practice: billing 0, bug 1 (retired), shipping 2, account 7, returns 4'],
    'when the class with the highest number is retired, the next new class gets the number that it had; a map with a gap in its numbers gives a number that nobody has or had; and of two groups that share a number the one with the new class is named');
  assert.deepEqual([odd.traced.shipped.two, odd.traced.rule.two, odd.traced.rule.map.__proto__, Object.keys(odd.traced.rule.map), odd.words.includes('In week two 2 new classes appear, __proto__ and toString.'), listAt(end(odd), 680).slice(3)],
    [['__proto__', 'bug', 'constructor', 'toString'], ['constructor', 'bug', '__proto__', 'toString'], 2, ['constructor', 'bug', '__proto__', 'toString'], true, [['2  __proto__ (new)', 128, INK], ['3  toString (new)', 144, INK]]],
    'classes with the names of things that every object has are classes like any other');
  for (const given of [noNew, newLast, twoNew, threeNew, middle, oneKept, gone, many, seven, long, retireLast, retireFirst, neither, skipped, odd, late, wideTwo]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given)), [], 'no two texts of a line meet');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
    assert.equal(given.traced.rule.wrong, 0, 'with the rule no example is ever misread');
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'second', 'read', 'rule', 'kept', 'saved', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's model sorts tickets into classes, and it works with numbers. In week one there are 3 classes, numbered in the order of the alphabet: billing 0, bug 1, shipping 2. The 6 tickets of the week are stored as numbers.",
    'In week two a new class appears, account. As shipped the numbers are made anew from the classes of the week, and none of the 3 classes of week one keeps its number.',
    'Read with the numbers of week two, 6 of the 12 stored examples are other classes than they were: the first of them was billing, and it reads as account.',
    'With the rule a class keeps the number that it was given, and a new class gets the next free one: account is 3. No other number moves.',
    'Stored that way, 0 of the 12 examples read as another class, whenever they are read.',
    'The map is data. It is saved beside the examples and beside the model: billing 0, bug 1, shipping 2, account 3. Its numbers say in what order the classes came, and nothing more.',
    'Practice variation: bug is retired. As the file ships it is taken out of the map, and the next new class gets the number 3, which account has. Kept in the map, bug holds its number, and the new class gets 4.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const asJson = (order, map) => `{${order.map((name) => `"${name}": ${map[name]}`).join(', ')}}`;
  for (const printed of ['12 tickets of two weeks, and one class that is new in the second: account\n\nas shipped, each week makes its numbers from its own classes, by the alphabet\n',
    '  week one  billing 0, bug 1, shipping 2\n  week two  account 0, billing 1, bug 2, shipping 3\n  stored    0 1 2 1 0 2 0 2 1 0 3 2\n  read with the numbers of week two, 6 of 12 examples are another class than they were\n',
    'with the rule, a class keeps its number, and a new class gets the next one\n  week one  billing 0, bug 1, shipping 2\n  week two  billing 0, bug 1, shipping 2, account 3\n  stored    0 1 2 1 0 2 3 1 0 3 2 1\n',
    '  read with the map that was kept, 0 of 12 examples are another class than they were\n  the map, as it is saved beside the examples: {"billing": 0, "bug": 1, "shipping": 2, "account": 3}\nOK\n',
    `${trace.labels.length} tickets of two weeks, and one class that is new in the second: ${trace.shipped.two.filter((name) => !trace.shipped.one.includes(name)).join(', ')}\n`,
    `  week one  ${listed(trace.shipped.one)}\n  week two  ${listed(trace.shipped.two)}\n  stored    ${trace.shipped.stored.join(' ')}\n  read with the numbers of week two, ${trace.shipped.wrong} of ${trace.labels.length} examples are another class than they were\n`,
    `  week one  ${listed(trace.rule.one)}\n  week two  ${listed(trace.rule.two)}\n  stored    ${trace.rule.stored.join(' ')}\n  read with the map that was kept, ${trace.rule.wrong} of ${trace.labels.length} examples are another class than they were\n`,
    `  the map, as it is saved beside the examples: ${asJson(trace.rule.two, trace.rule.map)}\nOK\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'bug is retired: it keeps the number 1, and no new example may carry it\na class that is new after that, returns, gets the number 4\nthe map: {"billing": 0, "bug": 1, "shipping": 2, "account": 3, "returns": 4}, retired: bug\nOK\n');
  const answer = trace.practice.answer;
  assert.equal(practiceOutput, `${trace.practice.retire} is retired: it keeps the number ${answer.map[trace.practice.retire]}, and no new example may carry it\na class that is new after that, ${trace.practice.added}, gets the number ${answer.new}\n`
    + `the map: ${asJson(answer.order, answer.map)}, retired: ${answer.retired.join(', ')}\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped the list of week two gives every class of week one another number, and the six stored numbers of week one read as other classes, in red', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), listAt(early, 28), listAt(early, 220), listAt(early, 480), listAt(early, 680), textsAt(early, 180), linesOf(early), rowNames(early),
    early.written.filter((entry) => entry.align === 'center' && entry.y > 190).length, early.rects.filter((rect) => rect.y < 430 && rect.h !== 1).length, early.written.filter((entry) => entry.y > 300 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], LIST_ONE, [], [], [], WEEKS, LINES, [['ticket', 198, DIM], ['as shipped', 227, DIM], ['reads as', 246, DIM], ['the rule', 275, DIM], ['reads as', 294, DIM]], 0, 0, 0],
    'at first the list of week one is there, a head and a line for each week, and the names of five rows; no ticket has come');
  const some = drawn(1.6);
  assert.deepEqual([scene(1.6).tickets, inColumns(some, 198), boxesAt(some, 214), inColumns(some, 227), rowNames(some)[1], rowNames(drawn(0.55))[1], [scene(0.55).tickets, scene(0.65).tickets, scene(2.0).tickets, scene(2.5).tickets, scene(2.85).tickets, scene(4.3).tickets]],
    [3, wanted(TRUTH, 3, DIM), wantedBoxes(3), wanted(SHIPPED, 3, INK), ['as shipped', 227, RED], ['as shipped', 227, DIM], [0, 1, 4, 6, 6, 6]],
    'the tickets of week one come one after another: the class of each, and in a box the number that is stored for it; the name of the row turns red with the first');
  const second = drawn(endOf('second'));
  assert.deepEqual([listAt(second, 220), listAt(drawn(at('second', 0.35)), 220), listAt(drawn(at('second', 0.45)), 220), inColumns(second, 198), boxesAt(second, 214), inColumns(second, 227), inColumns(second, 246), boxesAt(second, 262),
    [scene(at('second', 0.95)).tickets, scene(at('second', 1.05)).tickets, scene(at('second', 1.9)).tickets, scene(at('second', 2.6)).tickets, scene(at('second', 3.05)).tickets], results(second).length],
    [LIST_TWO, [], LIST_TWO, wanted(TRUTH, 12, DIM), wantedBoxes(12), wanted(SHIPPED, 12, INK), [], [], [6, 7, 9, 11, 12], 0],
    'the list of week two has the new class first, and the three classes of week one each one higher, in red; six more tickets come, the first a little after the list');
  const reading = drawn(at('read', 1.3));
  assert.deepEqual([scene(at('read', 1.3)).read, inColumns(reading, 246), [scene(at('read', 0.35)).read, scene(at('read', 0.45)).read, scene(at('read', 2.45)).read], results(reading).length],
    [6, wanted(SHIPPED_READ, 6, RED), [0, 1, 12], 0], 'under each stored number the class that it reads as with the numbers of week two: for the six tickets of week one another class than it was, in red');
  const fading = results(drawn(at('read', 3.05)));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const read = drawn(endOf('read'));
  assert.deepEqual([inColumns(read, 246), results(read).map((entry) => [entry.text, entry.x, entry.y, entry.color]), listAt(read, 480), boxesAt(read, 262), inColumns(read, 246).filter((entry) => entry[2] === RED).length],
    [wanted(SHIPPED_READ, 12, (place) => (place < 6 ? RED : DIM)), [[SHIPPED_LINE, 28, 386, RED]], [], [], 6], 'the six examples of week two read as what they are, in grey');
  assert.deepEqual([8 * 6.3 * 1.1 < 62, 848 + 8 * 6.3 * 1.1 / 2 < W, 28 + 10 * 6.3 * 1.1 < 136 - 8 * 6.3 * 1.1 / 2, 28 + 20 * 6.3 * 1.1 < 220, 220 + 20 * 6.3 * 1.1 < 480, 480 + 23 * 6.3 * 1.1 < 680, 680 + 23 * 6.3 * 1.1 < W,
    446 + 31 === 477 && 538 - 31 === 507 && 507 - 477 === 30, 160 + 3 < 180 - 8, 185 + 1 < 198 - 8, 198 + 3 < 214, 232 + 6 <= 246 - 8, 246 + 3 < 262, 280 + 6 <= 294 - 8, 294 + 3 < 320 - 8, 342 + 3 < 364 - 8, 136 + 62 * 5, 538 + 62 * 5, (136 + 446) / 2, (538 + 848) / 2],
    [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, 446, 848, 291, 693],
    'a name of eight letters fits its column and the last column ends inside the picture; the names of the rows end before the first column; no list reaches the next; the two weeks stand thirty apart; and no row stands on another');
});

test('with the rule the new class gets the next free number, no other number moves, and all twelve stored numbers read as what they were, in green', () => {
  const one = drawn(at('rule', 1.0));
  assert.deepEqual([listAt(one, 480), listAt(one, 680), listAt(drawn(at('rule', 0.35)), 480), listAt(drawn(at('rule', 1.55)), 680), listAt(drawn(at('rule', 1.65)), 680), boxesAt(drawn(endOf('rule')), 262)],
    [RULE_ONE, [], [], [], RULE_TWO, []], 'first the list of week one, which is the list as shipped, and then that of week two: the three classes with the numbers that they had, in green, and the new class after them');
  const some = drawn(at('kept', 1.3));
  assert.deepEqual([scene(at('kept', 1.3)).kept, boxesAt(some, 262), inColumns(some, 275), inColumns(some, 294), rowNames(some)[3], rowNames(drawn(at('kept', 0.35)))[3], [scene(at('kept', 0.35)).kept, scene(at('kept', 0.45)).kept, scene(at('kept', 2.45)).kept]],
    [6, wantedBoxes(6), wanted(KEPT, 6, INK), wanted(TRUTH, 6, GREEN), ['the rule', 275, GREEN], ['the rule', 275, DIM], [0, 1, 12]]);
  const kept = drawn(endOf('kept'));
  assert.deepEqual([boxesAt(kept, 262), inColumns(kept, 275), inColumns(kept, 294), results(kept).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('kept', 3.05)))[1].alpha * 100), textsAt(kept, 320)],
    [wantedBoxes(12), wanted(KEPT, 12, INK), wanted(TRUTH, 12, GREEN), [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 50, []],
    'the numbers of week one are the same as shipped; those of week two differ, and every one of the twelve reads as the class of its ticket');
  assert.deepEqual([KEPT.slice(0, 6), SHIPPED.slice(0, 6), KEPT.slice(6).map((number) => ['billing', 'bug', 'shipping', 'account'][number]), SHIPPED.slice(6).map((number) => ['account', 'billing', 'bug', 'shipping'][number]),
    SHIPPED.slice(0, 6).map((number) => ['account', 'billing', 'bug', 'shipping'][number])], [[0, 1, 2, 1, 0, 2], [0, 1, 2, 1, 0, 2], TRUTH.slice(6), TRUTH.slice(6), SHIPPED_READ.slice(0, 6)]);
  const saved = drawn(endOf('saved'));
  assert.deepEqual([textsAt(saved, 320), textsAt(drawn(at('saved', 0.35)), 320), Math.round(drawn(at('saved', 0.65)).written.filter((entry) => entry.y === 320)[0].alpha * 100), textsAt(saved, 342), textsAt(saved, 364)],
    [[[SAVED, 28, GREEN, 'left']], [], 50, [], []], 'the map as it is saved: the classes in the order in which they came');
});

test('the practice variation has the map with its retired class, a line that says the rule, and a result', () => {
  const practice = drawn(endOf('practice'));
  assert.deepEqual([textsAt(practice, 342), textsAt(practice, 364), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, textsAt(drawn(at('practice', 0.35)), 342), textsAt(drawn(at('practice', 0.35)), 364),
    drawn(at('practice', 0.65)).written.filter((entry) => entry.y === 342 || entry.y === 364).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE_MAP, 28, AMBER, 'left']], [[PRACTICE, 28, AMBER, 'left']], [PRACTICE_LINE, AMBER], 2, [], [], [50, 50], 50],
    'the retired class stands in the map with its number, and the class that is new after it has the next one');
});

test('the steps come in order: week one, week two as shipped, what is read back, the lists of the rule, what it stores, the map that is saved, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.tickets, now.read, now.kept].every((value) => Number.isInteger(value) && value >= 0 && value <= 12), where_);
    assert.ok([now.second, now.ruleOne, now.ruleTwo].every((value) => value === true || value === false) && [now.shippedLine, now.ruleLine, now.saved, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.second) assert.ok(now.tickets >= 6, where_);
    if (now.tickets > 6) assert.equal(now.second, true, where_);
    if (now.read > 0) assert.equal(now.tickets, 12, where_);
    if (now.shippedLine > 0) assert.equal(now.read, 12, where_);
    if (now.ruleOne) assert.equal(now.shippedLine, 1, where_);
    if (now.ruleTwo) assert.equal(now.ruleOne, true, where_);
    if (now.kept > 0) assert.equal(now.ruleTwo, true, where_);
    if (now.ruleLine > 0) assert.equal(now.kept, 12, where_);
    if (now.saved > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.saved, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['start', 0.6, 'tickets'], ['second', 0.4, 'second'], ['read', 0.4, 'read'], ['read', 2.8, 'shippedLine'], ['rule', 0.4, 'ruleOne'], ['rule', 1.6, 'ruleTwo'], ['kept', 0.4, 'kept'], ['kept', 2.8, 'ruleLine'],
    ['saved', 0.4, 'saved'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([scene(at('second', 0.95)).tickets, scene(at('second', 1.05)).tickets, scene(at('read', 1.3)).read, scene(at('read', 1.8)).read, scene(at('kept', 1.3)).kept, scene(at('kept', 1.8)).kept], [6, 7, 6, 9, 6, 9],
    'the tickets of week two begin a second into their step, and what is read back comes at an even pace');
  // At every moment the picture agrees with itself: the lists, the heads of the weeks, the names of the rows, the columns of the tickets, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([listAt(picture, 28), listAt(picture, 220), listAt(picture, 480), listAt(picture, 680), textsAt(picture, 180), linesOf(picture)],
      [LIST_ONE, now.second ? LIST_TWO : [], now.ruleOne ? RULE_ONE : [], now.ruleTwo ? RULE_TWO : [], WEEKS, LINES], where_);
    assert.deepEqual([rowNames(picture), inColumns(picture, 198), boxesAt(picture, 214), inColumns(picture, 227), inColumns(picture, 246), boxesAt(picture, 262), inColumns(picture, 275), inColumns(picture, 294)],
      [[['ticket', 198, DIM], ['as shipped', 227, now.tickets > 0 ? RED : DIM], ['reads as', 246, DIM], ['the rule', 275, now.kept > 0 ? GREEN : DIM], ['reads as', 294, DIM]], wanted(TRUTH, now.tickets, DIM), wantedBoxes(now.tickets), wanted(SHIPPED, now.tickets, INK),
        wanted(SHIPPED_READ, now.read, (place) => (place < 6 ? RED : DIM)), wantedBoxes(now.kept), wanted(KEPT, now.kept, INK), wanted(TRUTH, now.kept, GREEN)], where_);
    assert.deepEqual([textsAt(picture, 320).length, textsAt(picture, 342).length, textsAt(picture, 364).length, results(picture).map((entry) => entry.y)],
      [now.saved > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.deepEqual([picture.rects.filter((rect) => rect.y < 430).length, picture.written.length],
      [2 + now.tickets + now.kept,
        2 + 4 + (now.second ? 5 : 0) + (now.ruleOne ? 4 : 0) + (now.ruleTwo ? 5 : 0) + 2 + 5 + 2 * now.tickets + now.read + 2 * now.kept + (now.saved > 0 ? 1 : 0) + (now.practice > 0 ? 2 : 0) + results(picture).length + 4], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the four lists, the twelve tickets with their numbers under both ways and what they read as, the map, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.tickets, now.second, now.read, now.shippedLine, now.ruleOne, now.ruleTwo, now.kept, now.ruleLine, now.saved, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [12, true, 12, 1, true, true, 12, 1, 1, 1, 1]);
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
  for (const text of [TITLE, SECOND, 'as shipped, week one', 'as shipped, week two', 'with the rule, week one', 'with the rule, week two', '1  billing (was 0)', '3  account (new)', 'week one', 'week two', 'ticket', 'as shipped', 'reads as', 'the rule', SAVED, PRACTICE_MAP, PRACTICE,
    SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'a stored number', 'moved, or misread, as shipped', 'kept, with the rule', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, four heads of lists and their fourteen rows, two heads of weeks, five names of rows, five texts for each of twelve tickets, the map, two lines of the practice variation, three results, and
  // four labels of the key. Every box: a line for each week, two boxes for each of twelve tickets, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 4 + 14 + 2 + 5 + 60 + 1 + 2 + 3 + 4, last.rects.length, 2 + 24 + 4], [97, 97, 30, 30]);
  assert.deepEqual([listAt(last, 28), listAt(last, 220), listAt(last, 480), listAt(last, 680), textsAt(last, 180), linesOf(last), inColumns(last, 198), boxesAt(last, 214), inColumns(last, 227), inColumns(last, 246), boxesAt(last, 262), inColumns(last, 275), inColumns(last, 294)],
    [LIST_ONE, LIST_TWO, RULE_ONE, RULE_TWO, WEEKS, LINES, wanted(TRUTH, 12, DIM), wantedBoxes(12), wanted(SHIPPED, 12, INK), wanted(SHIPPED_READ, 12, (place) => (place < 6 ? RED : DIM)), wantedBoxes(12), wanted(KEPT, 12, INK), wanted(TRUTH, 12, GREEN)]);
  assert.deepEqual([rowNames(last), textsAt(last, 320), textsAt(last, 342), textsAt(last, 364)],
    [[['ticket', 198, DIM], ['as shipped', 227, RED], ['reads as', 246, DIM], ['the rule', 275, GREEN], ['reads as', 294, DIM]], [[SAVED, 28, GREEN, 'left']], [[PRACTICE_MAP, 28, AMBER, 'left']], [[PRACTICE, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[29, 442, 9, 9, TRACK], [190, 446, 18, 2, RED], [450, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]],
      [['a stored number', 46, DIM, 'left'], ['moved, or misread, as shipped', 215, DIM, 'left'], ['kept, with the rule', 475, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 475 + 19 * 6.3 * 1.1 < 778, 215 + 29 * 6.3 * 1.1 < 450,
    46 + 15 * 6.3 * 1.1 < 190, last.written.filter((entry) => entry.align === 'left').every((entry) => [28, 46, 215, 220, 475, 480, 680, 803].includes(entry.x)), last.written.filter((entry) => entry.align !== 'left' && entry.align !== 'center').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, 0]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
