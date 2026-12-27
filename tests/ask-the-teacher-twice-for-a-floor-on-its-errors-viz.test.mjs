// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, differing, rightAsShipped, wrongAtLeast, wavering, told, wrong, hidden, atLeastWrong, several, are, percent, xOfTicket, short, X_NOTE, GRID, Y, BARS, PAIRS, W, H, STEP_MS }
  from '../scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors/visuals/askTwiceModel.js';

const from = (relative) => new URL(`../scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('askings.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', READ = '#1b2334', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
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
// Places in the picture, worked out here. The column of a ticket is 33 wide and the columns stand 37 apart from 132
// on. A cell is 18 high, 13 above the line of its row: the first asking stands at 100 and the second at 124. The
// number of a ticket stands at 80, the mark under the two askings is 4 high at 136, and the label by hand stands at
// 164 with no cell. The three bars are 10 high, 9 above their lines at 270, 292, and 314, and begin at 300; their
// track is 560 wide, which is every label.
const xOf = (place) => 132 + place * 37;
// The cells of a row as the picture has them: what a cell says, its left edge, its color, and the color of its text, which is centered in it.
function cellsOf(picture, y) {
  const boxes = picture.rects.filter((rect) => rect.h === 18 && rect.y === y - 13);
  const texts = picture.written.filter((entry) => entry.align === 'center' && entry.y === y);
  assert.equal(boxes.length, texts.length, 'every cell has a text');
  boxes.forEach((box, at) => assert.deepEqual([texts[at].x, box.w], [box.x + 16.5, 33], 'a cell is 33 wide, and its text is centered in it'));
  return boxes.map((box, at) => [texts[at].text, box.x, box.color, texts[at].color]);
}
// The labels of the lesson as the cells say them, the places of the tickets that differ, and the places at which each asking is wrong by hand.
const FIRST = ['bil', 'bil', 'bil', 'acc', 'bug', 'bil', 'bil', 'acc', 'bug', 'bil', 'bil', 'acc', 'ref', 'acc', 'bil', 'bil', 'acc', 'ref', 'bug', 'bil'];
const SECOND = ['bil', 'bil', 'bil', 'acc', 'bug', 'ref', 'bil', 'bug', 'bug', 'bil', 'bil', 'acc', 'ref', 'acc', 'bil', 'bil', 'acc', 'bil', 'bug', 'bil'];
const BY_HAND = ['bil', 'bil', 'ref', 'acc', 'bug', 'ref', 'bil', 'acc', 'bug', 'ref', 'bil', 'acc', 'ref', 'bug', 'bil', 'ref', 'acc', 'bil', 'bug', 'bil'];
const DIFFER = [5, 7, 17], WRONG_FIRST = [2, 5, 9, 13, 15, 17], WRONG_SECOND = [2, 7, 9, 13, 15];
// A row of cells: gray with a white label, and dark with a gray label where the label by hand has come in and says that it is wrong.
const wantedRow = (labels, off, asked, checked) => labels.slice(0, asked).map((label, place) => (place < checked && off.includes(place) ? [label, xOf(place), READ, DIM] : [label, xOf(place), TRACK, INK]));
// The marks: red under a ticket with the same label twice once what shipped has come to it, green under a ticket that differs once the rule has.
const wantedMarks = (same, differ) => FIRST.map((label, place) => place).filter((place) => (DIFFER.includes(place) ? place < differ : place < same)).map((place) => [xOf(place), 136, 33, DIFFER.includes(place) ? GREEN : RED]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.h === 4 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const centered = (picture, y) => picture.written.filter((entry) => entry.align === 'center' && entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const wantedNumbers = (asked) => FIRST.slice(0, asked).map((label, place) => [String(place + 1), xOf(place) + 16.5, DIM]);
const wantedByHand = (count) => BY_HAND.slice(0, count).map((label, place) => [label, xOf(place) + 16.5, INK]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.h === 10 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const SHARES = [[[300, 261, 560, READ], [300, 261, 84, RED]], [[300, 283, 560, READ], [300, 283, 42, GREEN]], [[300, 305, 560, READ], [300, 305, 154, INK]]];
const SHARE_TEXTS = [[['as the plan has it', 28, RED], ['15.0%', 250, RED]], [['at the least, by the rule', 28, GREEN], ['7.5%', 250, GREEN]], [['by hand', 28, INK], ['27.5%', 250, INK]]];
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align === 'left').map((entry) => [entry.text, entry.x, entry.color]);
const PAIRS_LINE = [['the teacher wavers between billing and refund (2), access and bug (1)', 28, GREEN]];
const HIDDEN_LINE = [['by hand: 11 wrong labels, 8 of them in tickets with the same label twice', 28, INK]];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets, trace.first.map(short), trace.second.map(short), trace.byHand.map(short), trace.differing, trace.shipped, trace.floor, trace.pairs, trace.wrong, trace.practice.shipped, trace.practice.answer,
    trace.practice.third.map((label, place) => place).filter((place) => trace.practice.third[place] !== trace.first[place])],
    [20, FIRST, SECOND, BY_HAND, 3, 0.85, 0.075, [[['billing', 'refund'], 2], [['access', 'bug'], 1]], { first: 6, second: 5, hidden: 4 }, { count: 3, two: 3 }, { count: 5, two: 3 }, [4, 5, 12, 17]]);
  // The parts of the port on seeded askings, against counts worked out another way. Some labels begin with a
  // capital letter and some are numbers, which sort before the small letters; Zed and zed are two labels.
  const next = seeded(1491);
  const names = ['billing', 'refund', 'access', 'bug', 'Zed', 'zed', '10', '9'];
  const some = (size) => Array.from({ length: size }, () => names[Math.floor(next() * names.length)]);
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const size = 1 + Math.floor(next() * 12);
    const right = some(size);
    const noisy = () => right.map((label) => (next() < 0.6 ? label : names[Math.floor(next() * names.length)]));
    const first = noisy(), second = noisy(), third = noisy();
    const kept = JSON.stringify([first, second, third, right]);
    let differ = 0, firstWrong = 0, secondWrong = 0, twice = 0;
    const counts = {};
    for (let place = 0; place < size; place += 1) {
      if (first[place] !== second[place]) {
        differ += 1;
        const key = [first[place], second[place]].sort().join('\u0000');
        counts[key] = (counts[key] || 0) + 1;
      }
      if (first[place] !== right[place]) firstWrong += 1;
      if (second[place] !== right[place]) secondWrong += 1;
      if (first[place] === second[place] && first[place] !== right[place]) twice += 1;
    }
    // The pairs: the largest count first, and equal counts by the two names.
    const pairs = Object.keys(counts).sort((one, two) => counts[two] - counts[one] || (one < two ? -1 : 1)).map((key) => [key.split('\u0000'), counts[key]]);
    let text = '';
    for (const [[one, two], count] of pairs) text += `${text ? ', ' : ''}${one} and ${two} (${count})`;
    assert.deepEqual([differing(first, second), rightAsShipped(first, second), wrongAtLeast(first, second), wavering(first, second), told(wavering(first, second)), wrong(first, right), wrong(second, right), hidden(first, second, right),
      differ <= firstWrong + secondWrong, JSON.stringify([first, second, third, right])],
      [differ, (size - differ) / size, differ / (2 * size), pairs, text, firstWrong, secondWrong, twice, true, kept], where);
    // The floor for any number of askings: the fewest wrong labels that any choice of right labels leaves.
    for (const askings of [[first], [first, second], [first, second, third], [first, second, third, right, first]]) {
      let least = 0;
      for (let place = 0; place < size; place += 1) least += Math.min(...names.map((guess) => askings.filter((asking) => asking[place] !== guess).length));
      assert.deepEqual([atLeastWrong(askings, 'answer'), askings.length > 1 ? atLeastWrong(askings, 'shipped') : 0, JSON.stringify([first, second, third, right])], [least, askings.length > 1 ? differ : 0, kept], where);
    }
    const traced = buildTrace({ first, second, byHand: right, third });
    assert.deepEqual([traced.tickets, traced.differing, traced.shipped, traced.floor, traced.pairs, traced.wrong, traced.practice.shipped, traced.practice.answer.two, traced.practice.answer.count >= differ],
      [size, differ, (size - differ) / size, differ / (2 * size), pairs, { first: firstWrong, second: secondWrong, hidden: twice }, { count: differ, two: differ }, differ, true], where);
  }
  for (const lists of [[['a'], []], [[], ['a']], [['a', 'b'], ['a']]]) {
    for (const count of [differing, rightAsShipped, wrongAtLeast, wavering, wrong]) assert.throws(() => count(lists[0], lists[1]), /different lengths/);
  }
  assert.throws(() => hidden(['a'], ['a'], []), /different lengths/);
  assert.throws(() => hidden(['a'], [], ['a']), /different lengths/);
  assert.throws(() => atLeastWrong([['a', 'b'], ['a'], ['a', 'b']], 'answer'), /different lengths/);
  assert.throws(() => rightAsShipped([], []), /division by zero/);
  assert.throws(() => wrongAtLeast([], []), /division by zero/);
  assert.throws(() => buildTrace({ first: [], second: [], byHand: [], third: [] }), /division by zero/);
  assert.deepEqual([differing(['Billing', 'bug'], ['billing', 'bug']), wavering(['Billing'], ['billing']), differing([], []), wavering([], []), told([]), wrong([], []), hidden([], [], []), atLeastWrong([], 'answer'), atLeastWrong([['a'], ['b'], ['c']], 'answer'), atLeastWrong([['a'], ['a'], ['b'], ['b']], 'answer'),
    atLeastWrong([['a'], ['b'], ['b']], 'shipped'), atLeastWrong([['a'], ['a'], ['b']], 'shipped'), wavering(['refund', 'b'], ['billing', 'a']), wavering(['x', 'b', 'b'], ['y', 'a', 'a']), wavering(['a', 'a'], ['c', 'b']), wavering(['a', 'a'], ['b', 'c']), wavering(['b', 'a'], ['c', 'c']),
    several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'), are(1), are(0), are(2), percent(3, 40), percent(17, 20), percent(1, 3), percent(0, 5), percent(5, 5), xOfTicket(0), xOfTicket(19), short('billing'), short('ok'), PAIRS],
    [1, [[['Billing', 'billing'], 1]], 0, [], '', 0, 0, 0, 2, 2, 1, 0, [[['a', 'b'], 1], [['billing', 'refund'], 1]], [[['a', 'b'], 2], [['x', 'y'], 1]], [[['a', 'b'], 1], [['a', 'c'], 1]], [[['a', 'b'], 1], [['a', 'c'], 1]], [[['a', 'c'], 1], [['b', 'c'], 1]], '1 ticket', '0 tickets', 'is', 'are', 'are', '7.5%', '85.0%', '33.3%', '0.0%',
      '100.0%', 132, 835, 'bil', 'ok', 3]);
  // Other inputs, on which the words fall another way.
  const four = { first: ['a', 'b', 'c', 'd'], second: ['a', 'b', 'c', 'd'], byHand: ['a', 'b', 'c', 'd'], third: ['a', 'b', 'c', 'd'] };
  const one = other({ first: ['billing'], second: ['billing'], byHand: ['billing'], third: ['billing'] }), oneWrong = other({ first: ['billing'], second: ['refund'], byHand: ['bug'], third: ['billing'] }), same = other({ second: data.first }),
    right = other(four), attained = other({ ...four, second: ['a', 'b', 'c', 'x'] }), habit = other({ ...four, byHand: ['x', 'b', 'c', 'd'] }), apart = other({ ...four, second: ['b', 'a', 'd', 'c'] }),
    manyPairs = other({ first: ['a', 'a', 'a', 'b', 'b', 'c'], second: ['b', 'c', 'd', 'c', 'd', 'd'], byHand: ['a', 'a', 'a', 'b', 'b', 'c'], third: ['a', 'a', 'a', 'b', 'b', 'c'] }),
    fourPairs = other({ first: ['a', 'a', 'a', 'b'], second: ['b', 'c', 'd', 'c'], byHand: ['a', 'a', 'a', 'b'], third: ['a', 'a', 'a', 'b'] }),
    threePairs = other({ first: ['a', 'a', 'a'], second: ['b', 'c', 'd'], byHand: ['a', 'a', 'a'], third: ['a', 'a', 'a'] }), oneSame = other({ first: ['a', 'b'], second: ['a', 'c'], byHand: ['a', 'b'], third: ['a', 'b'] }),
    long = other({ first: [...data.first, 'bug', 'bug', 'refund', 'access'], second: [...data.second, 'bug', 'access', 'refund', 'access'], byHand: [...data.byHand, 'bug', 'bug', 'billing', 'access'], third: [...data.third, 'bug', 'bug', 'refund', 'access'] }),
    thirdSame = other({ third: data.first });
  const end = (given) => drawn(999, given.of);
  const bars = (given) => barsOf(end(given)).filter((bar, place) => place % 2 === 1).map((bar) => bar[2]);
  const shares = (given) => end(given).written.filter((entry) => entry.x === 250).map((entry) => entry.text);
  assert.deepEqual([one.words.includes('the teacher is asked twice about 1 ticket.'), one.words.includes('1 ticket has the same label twice, of 1, so the plan says that 100.0% of the labels are right.'),
    one.words.includes('Here no ticket differs, so the floor is nothing: two askings say that no label has to be wrong, and no more.'), one.words.includes('No pair of labels is there to name. About the 1 ticket with the same label twice, two askings say nothing.'),
    one.words.includes('by hand: 0 of the 2 labels are wrong, 0.0%. The floor held, and here it is the truth.'), one.words.includes('Here no label is wrong by hand. Two askings could not show that: they would look the same if a label were wrong twice.'),
    end(one).written[0].text, cellsOf(end(one), 100), cellsOf(end(one), 124), marksOf(end(one)), onLine(end(one), 196), onLine(end(one), 216), results(end(one)).map((entry) => entry.text).slice(0, 2), bars(one), shares(one), centered(end(one), 80)],
    [true, true, true, true, true, true, '1 ticket asked twice: 1 called right as shipped, at least 0 of 2 labels wrong, 0 wrong by hand', [['bil', 132, TRACK, INK]], [['bil', 132, TRACK, INK]], [[132, 136, 33, RED]],
      [['no ticket got two labels, so there is no pair to name', 28, GREEN]], [['by hand: 0 wrong labels, 0 of them in tickets with the same label twice', 28, INK]],
      ['as shipped: the same label twice for 1 of 1 ticket, read as 100.0% of the labels right', 'with the rule: 0 tickets differ, so at least 0 of the 2 labels are wrong: 0.0% or more'], [0, 0, 0], ['0.0%', '0.0%', '0.0%'], [['1', 148.5, DIM]]],
    'one ticket with the same right label twice: said as one, with one red mark and three empty bars');
  assert.deepEqual([oneWrong.words.includes('so at least 1 of the 2 labels is wrong: 50.0% or more.'), oneWrong.words.includes('by hand: 2 of the 2 labels are wrong, 100.0%. The floor held, and the truth is above it.'),
    oneWrong.words.includes('The pairs say where the teacher wavers: billing and refund (1). Here no ticket got the same label twice.'),
    oneWrong.words.includes('Here no ticket got the same wrong label twice: every wrong label is in a ticket that differs. Only the labels by hand could show that.'),
    oneWrong.words.includes('0 tickets have the same label twice, of 1, so the plan says that 0.0% of the labels are right.'), cellsOf(end(oneWrong), 100), cellsOf(end(oneWrong), 124), marksOf(end(oneWrong)), bars(oneWrong), shares(oneWrong),
    results(end(oneWrong)).map((entry) => entry.text).slice(1), onLine(end(oneWrong), 216)],
    [true, true, true, true, true, [['bil', 132, READ, DIM]], [['ref', 132, READ, DIM]], [[132, 136, 33, GREEN]], [560, 280, 560], ['100.0%', '50.0%', '100.0%'],
      ['with the rule: 1 ticket differs, so at least 1 of the 2 labels is wrong: 50.0% or more', 'practice: with three askings at least 1 of the 3 labels is wrong; the first two alone give 1'],
      [['by hand: 2 wrong labels, 0 of them in tickets with the same label twice', 28, INK]]],
    'one ticket with two labels that are both wrong by hand: one label is said with is, both cells are dark, and two bars are full');
  assert.deepEqual([same.traced.differing, same.traced.wrong, same.words.includes('12 of the 12 wrong labels are in 6 tickets that got the same label twice.'), same.words.includes('by hand: 12 of the 40 labels are wrong, 30.0%. The floor held, and the truth is above it.'),
    marksOf(end(same)).map((mark) => mark[3]).every((color) => color === RED), marksOf(end(same)).length, onLine(end(same), 196), bars(same), same.traced.practice, right.words.includes('by hand: 0 of the 8 labels are wrong, 0.0%.'),
    right.words.includes('Here no label is wrong by hand.'), cellsOf(end(right), 100).map((cell) => cell[2]).every((color) => color === TRACK)],
    [0, { first: 6, second: 6, hidden: 6 }, true, true, true, 20, [['no ticket got two labels, so there is no pair to name', 28, GREEN]], [0, 0, 168], { third: data.third, shipped: { count: 0, two: 0 }, answer: { count: 4, two: 0 } }, true, true, true],
    'a teacher that gives the same label twice for every ticket has a floor of nothing, and may be wrong for six tickets twice');
  assert.deepEqual([attained.words.includes('by hand: 1 of the 8 labels is wrong, 12.5%. The floor held, and here it is the truth.'), onLine(end(attained), 216), onLine(end(attained), 196), marksOf(end(attained)).map((mark) => [mark[0], mark[3]]),
    cellsOf(end(attained), 124)[3], cellsOf(end(attained), 100)[3], habit.words.includes('2 of the 2 wrong labels are in 1 ticket that got the same label twice.'), habit.words.includes('Here no ticket differs, so the floor is nothing'),
    cellsOf(end(habit), 100)[0], cellsOf(end(habit), 124)[0], marksOf(end(habit))[0], centered(end(habit), 164)[0]],
    [true, [['by hand: 1 wrong label, 0 of them in tickets with the same label twice', 28, INK]], [['the teacher wavers between d and x (1)', 28, GREEN]], [[xOf(0), RED], [xOf(1), RED], [xOf(2), RED], [xOf(3), GREEN]],
      ['x', xOf(3), READ, DIM], ['d', xOf(3), TRACK, INK], true, true, ['a', 132, READ, DIM], ['a', 132, READ, DIM], [132, 136, 33, RED], ['x', 148.5, INK]],
    'when the first asking is right throughout, the floor is the truth and only the second label of the ticket that differs is dark; a habit is dark twice over a red mark');
  assert.deepEqual([apart.words.includes('The pairs say where the teacher wavers: a and b (2), c and d (2). Here no ticket got the same label twice.'), marksOf(end(apart)).map((mark) => mark[3]), bars(apart), shares(apart),
    manyPairs.words.includes('The pairs say where the teacher wavers: a and b (1), a and c (1), a and d (1), b and c (1), b and d (1), c and d (1). Here no ticket got the same label twice.'), onLine(end(manyPairs), 196),
    onLine(end(fourPairs), 196), fourPairs.traced.pairs.length, onLine(end(threePairs), 196),
    oneSame.words.includes('The pairs say where the teacher wavers: b and c (1). About the 1 ticket with the same label twice, two askings say nothing.')],
    [true, [GREEN, GREEN, GREEN, GREEN], [560, 280, 280], ['100.0%', '50.0%', '50.0%'], true, [['the teacher wavers between a and b (1), a and c (1), a and d (1), and 3 pairs more', 28, GREEN]],
      [['the teacher wavers between a and b (1), a and c (1), a and d (1), and 1 pair more', 28, GREEN]], 4, [['the teacher wavers between a and b (1), a and c (1), a and d (1)', 28, GREEN]], true],
    'the caption names every pair, and the line in the picture three of them and how many more there are');
  assert.deepEqual([end(long).written[1].text, end(long).written[0].text, [long.of(999).asked, long.of(999).same, long.of(999).differ, long.of(999).byHand], cellsOf(end(long), 100).length, cellsOf(end(long), 124).length, centered(end(long), 164).length,
    centered(end(long), 80).length, marksOf(end(long)).filter((mark) => mark[3] === GREEN).length, marksOf(end(long)).length, long.traced.differing, long.words.includes('at least 4 of the 48 labels are wrong: 8.3% or more.'),
    thirdSame.words.includes('at least 3 of 60, where the first two askings alone give 3.'), results(end(thirdSame)).map((entry) => entry.text)[2]],
    ['a column for each ticket: the label of the first asking, of the second, and the label by hand (the first 20 of 24 tickets)', '24 tickets asked twice: 20 called right as shipped, at least 4 of 48 labels wrong, 14 wrong by hand', [20, 20, 20, 20],
      20, 20, 20, 20, 3, 20, 4, true, true, 'practice: with three askings at least 3 of the 60 labels are wrong; the first two alone give 3'],
    'of 24 tickets twenty are drawn and the line under the heading says so, where the counts are of all of them; a third asking that is the first again adds nothing to the floor');
  for (const given of [one, oneWrong, same, right, attained, habit, apart, manyPairs, fourPairs, threePairs, oneSame, long, thirdSame]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W), 'every text of every other input ends inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'rule', 'pairs', 'hand', 'hidden', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit distills a ticket classifier from a teacher that does not always give the same answer. Before the labels of a whole run are bought, the teacher is asked twice about 20 tickets.',
    'As shipped, a label that comes twice is taken for right. 17 tickets have the same label twice, of 20, so the plan says that 85.0% of the labels are right.',
    'With the rule the tickets that differ are counted: 3. Two labels that differ hold at least one wrong label, so at least 3 of the 40 labels are wrong: 7.5% or more.',
    'The pairs say where the teacher wavers: billing and refund (2), access and bug (1). About the 17 tickets with the same label twice, two askings say nothing.',
    'Then a support lead labels the tickets by hand: 11 of the 40 labels are wrong, 27.5%. The floor held, and the truth is above it.',
    '8 of the 11 wrong labels are in 4 tickets that got the same label twice. There the teacher is wrong in the same way each time, which no second asking shows.',
    'Practice variation: a third asking. For any number of askings, all labels of a ticket but the most frequent one are wrong: at least 5 of 60, where the first two askings alone give 3.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['20 tickets, each labeled twice by the teacher\n\n',
    'as shipped, a label that comes twice is taken for right\n  the same twice for 17 of 20 tickets: the plan says that 85.0% of the labels are right\n',
    'with the rule, two labels that differ hold at least one wrong label\n  3 tickets differ: at least 3 of the 40 labels are wrong, 7.5% or more\n  the teacher wavers between billing and refund (2), access and bug (1)\n',
    'checked by hand afterwards\n  the first asking is right for 14 of 20 tickets: 70.0%\n  11 of the 40 labels are wrong, and 8 of them are in the 17 tickets with the same label twice\nOK\n',
    `${trace.tickets} tickets, each labeled twice`, `the same twice for ${trace.tickets - trace.differing} of ${trace.tickets} tickets: the plan says that ${percent(trace.tickets - trace.differing, trace.tickets)} of the labels are right\n`,
    `  ${trace.differing} tickets differ: at least ${trace.differing} of the ${2 * trace.tickets} labels are wrong, ${percent(trace.differing, 2 * trace.tickets)} or more\n`, `  the teacher wavers between ${told(trace.pairs)}\n`,
    `right for ${trace.tickets - trace.wrong.first} of ${trace.tickets} tickets: ${percent(trace.tickets - trace.wrong.first, trace.tickets)}\n`,
    `  ${trace.wrong.first + trace.wrong.second} of the ${2 * trace.tickets} labels are wrong, and ${2 * trace.wrong.hidden} of them are in the ${trace.tickets - trace.differing} tickets with the same label twice\nOK\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '20 tickets, each labeled 3 times by the teacher\nat least 5 of the 60 labels are wrong: 8.3% or more\nwith the first two askings alone: at least 3 of 40, 7.5% or more\nOK\n');
  assert.equal(practiceOutput, `${trace.tickets} tickets, each labeled 3 times by the teacher\nat least ${trace.practice.answer.count} of the ${3 * trace.tickets} labels are wrong: ${percent(trace.practice.answer.count, 3 * trace.tickets)} or more\n`
    + `with the first two askings alone: at least ${trace.practice.answer.two} of ${2 * trace.tickets}, ${percent(trace.practice.answer.two, 2 * trace.tickets)} or more\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the two askings come in ticket by ticket, and as shipped a red mark stands under every ticket with the same label twice', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['20 tickets asked twice: 17 called right as shipped, at least 3 of 40 labels wrong, 11 wrong by hand', 28, 30, INK], ['a column for each ticket: the label of the first asking, of the second, and the label by hand', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.2);
  assert.deepEqual([scene(beatOf('start').start + 1.2).asked, cellsOf(some, 100), cellsOf(some, 124), centered(some, 80), onLine(some, 100), onLine(some, 124), marksOf(some)],
    [7, wantedRow(FIRST, WRONG_FIRST, 7, 0), wantedRow(SECOND, WRONG_SECOND, 7, 0), wantedNumbers(7), [['first asking', 28, DIM]], [['second asking', 28, DIM]], []], 'the columns come in from the left, each with its number and its two labels');
  const start = drawn(endOf('start'));
  assert.deepEqual([cellsOf(start, 100).map((cell) => cell[0]), cellsOf(start, 124).map((cell) => cell[0]), cellsOf(start, 100).every((cell) => cell[2] === TRACK && cell[3] === INK), centered(start, 80).map((entry) => entry[0]).join(' '), marksOf(start),
    centered(start, 164), onLine(start, 164)],
    [FIRST, SECOND, true, '1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20', [], [], []]);
  const part = drawn(beatOf('shipped').start + 1.05);
  assert.deepEqual([scene(beatOf('shipped').start + 1.05).same, marksOf(part), marksOf(part).length], [7, wantedMarks(7, 0), 6], 'the marks come in from the left, and none under the sixth ticket, which differs');
  const marked = drawn(beatOf('shipped').start + 2.5);
  assert.deepEqual([marksOf(marked), marksOf(marked).length, marksOf(marked).every((mark) => mark[3] === RED), barsOf(marked), onLine(marked, 248), results(marked).length], [wantedMarks(20, 0), 17, true, [], [], 0],
    'seventeen red marks, and gaps under tickets 6, 8, and 18');
  const bar = drawn(beatOf('shipped').start + 3.15);
  assert.deepEqual([barsOf(bar), onLine(bar, 248), onLine(bar, 270), results(bar).length], [SHARES[0], [['the share of the labels that are wrong', 28, DIM]], SHARE_TEXTS[0], 0], 'the first bar: 15.0 percent of the labels wrong, as the plan has it');
  const fading = results(drawn(beatOf('shipped').start + 3.45));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([results(shipped).map((entry) => [entry.text, entry.color]), marksOf(shipped).length, X_NOTE, GRID, Y, BARS],
    [[['as shipped: the same label twice for 17 of 20 tickets, read as 85.0% of the labels right', RED]], 17, 28, { left: 132, pitch: 37, wide: 33, high: 18, up: 13, most: 20 },
      { number: 80, first: 100, second: 124, mark: 136, byHand: 164, pairs: 196, hidden: 216, share: 248, bars: 270 }, { value: 250, left: 300, pitch: 22, high: 10, up: 9, full: 560 }]);
  assert.deepEqual([xOf(19) + 33 < W, 28 + 13 * 6.3 * 1.1 < 132, 3 * 6.3 * 1.1 < 33, 2 * 6.3 * 1.1 < 37, 80 + 3 < 100 - 13, 100 + 5 < 124 - 13, 124 + 5 < 136, 136 + 4 < 164 - 9, 164 + 3 < 196 - 9, 216 + 3 < 248 - 9, 270 + 1 < 292 - 9, 314 + 3 < 364 - 9,
    28 + 25 * 6.3 * 1.1 < 250, 250 + 6 * 6.3 * 1.1 < 300, 300 + 560 < W],
    [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true],
    'twenty columns end before the right edge, the names of the rows end before the first column, three letters have room in a cell and two digits in a column, the rows do not touch, and a share of all labels has room before its bar');
});

test('the rule marks the three tickets that differ, and the labels by hand darken the wrong labels: both labels of four tickets with a red mark', () => {
  const part = drawn(beatOf('rule').start + 1.0);
  assert.deepEqual([scene(beatOf('rule').start + 1.0).differ, marksOf(part), marksOf(part).filter((mark) => mark[3] === GREEN)], [9, wantedMarks(20, 9), [[xOf(5), 136, 33, GREEN], [xOf(7), 136, 33, GREEN]]],
    'the green marks come in from the left: under the sixth and the eighth ticket first');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([marksOf(rule), marksOf(rule).filter((mark) => mark[3] === GREEN).map((mark) => mark[0]), marksOf(rule).length, barsOf(rule), onLine(rule, 292), results(rule).map((entry) => [entry.text, entry.color]), onLine(rule, 196)],
    [wantedMarks(20, 20), [xOf(5), xOf(7), xOf(17)], 20, [...SHARES[0], ...SHARES[1]], SHARE_TEXTS[1], [['as shipped: the same label twice for 17 of 20 tickets, read as 85.0% of the labels right', RED],
      ['with the rule: 3 tickets differ, so at least 3 of the 40 labels are wrong: 7.5% or more', GREEN]], []],
    'three green marks under tickets 6, 8, and 18, and a second bar half as long as the first: three of forty labels');
  assert.deepEqual([barsOf(drawn(beatOf('rule').start + 2.1)).length, barsOf(drawn(beatOf('rule').start + 2.75)).length, results(drawn(beatOf('rule').start + 2.9)).length], [2, 4, 1]);
  const pairs = drawn(endOf('pairs'));
  assert.deepEqual([onLine(pairs, 196), onLine(drawn(beatOf('pairs').start + 0.4), 196), centered(pairs, 164), onLine(pairs, 216)], [PAIRS_LINE, [], [], []]);
  const some = drawn(beatOf('hand').start + 1.2);
  assert.deepEqual([scene(beatOf('hand').start + 1.2).byHand, centered(some, 164), onLine(some, 164), cellsOf(some, 100), cellsOf(some, 124), cellsOf(some, 100).filter((cell) => cell[2] === READ).map((cell) => cell[1]),
    cellsOf(some, 124).filter((cell) => cell[2] === READ).map((cell) => cell[1])],
    [8, wantedByHand(8), [['by hand', 28, DIM]], wantedRow(FIRST, WRONG_FIRST, 20, 8), wantedRow(SECOND, WRONG_SECOND, 20, 8), [xOf(2), xOf(5)], [xOf(2), xOf(7)]],
    'the labels by hand come in from the left, and a label of the teacher goes dark as soon as the label by hand under it says that it is wrong');
  const hand = drawn(endOf('hand'));
  assert.deepEqual([centered(hand, 164).map((entry) => entry[0]), cellsOf(hand, 100), cellsOf(hand, 124), cellsOf(hand, 100).filter((cell) => cell[2] === READ).length, cellsOf(hand, 124).filter((cell) => cell[2] === READ).length, barsOf(hand), onLine(hand, 314),
    onLine(hand, 216), barsOf(drawn(beatOf('hand').start + 2.7)).length],
    [BY_HAND, wantedRow(FIRST, WRONG_FIRST, 20, 20), wantedRow(SECOND, WRONG_SECOND, 20, 20), 6, 5, [...SHARES[0], ...SHARES[1], ...SHARES[2]], SHARE_TEXTS[2], [], 4],
    'eleven dark cells: six of the first asking and five of the second. The third bar, by hand, is longer than both others');
  // The dark cells over a red mark are the labels that were wrong twice, and there is one dark cell over every green mark.
  const twice = FIRST.map((label, place) => place).filter((place) => WRONG_FIRST.includes(place) && WRONG_SECOND.includes(place));
  assert.deepEqual([twice, twice.every((place) => !DIFFER.includes(place)), DIFFER.map((place) => Number(WRONG_FIRST.includes(place)) + Number(WRONG_SECOND.includes(place))), 2 * twice.length + DIFFER.length], [[2, 9, 13, 15], true, [1, 1, 1], 11]);
  const hid = drawn(endOf('hidden'));
  assert.deepEqual([onLine(hid, 216), onLine(drawn(beatOf('hidden').start + 0.4), 216), results(hid).length, onLine(hid, 364)], [HIDDEN_LINE, [], 2, []]);
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('hidden')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length],
    [[], [['practice: a third asking, and a floor for any number of askings', 28, AMBER]], ['practice: with three askings at least 5 of the 60 labels are wrong; the first two alone give 3', AMBER], 2]);
});

test('the steps come in order: the two askings, the marks as shipped, the marks of the rule, the pairs, the labels by hand, where the wrong labels are, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.asked, now.same, now.differ, now.byHand].every((value) => Number.isInteger(value) && value >= 0 && value <= 20), where);
    assert.ok([now.shippedBar, now.shippedLine, now.ruleBar, now.ruleLine, now.pairs, now.handBar, now.hidden, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where);
    if (now.same > 0) assert.equal(now.asked, 20, where);
    if (now.shippedBar > 0) assert.equal(now.same, 20, where);
    if (now.shippedLine > 0) assert.equal(now.shippedBar, 1, where);
    if (now.differ > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleBar > 0) assert.equal(now.differ, 20, where);
    if (now.ruleLine > 0) assert.equal(now.ruleBar, 1, where);
    if (now.pairs > 0) assert.equal(now.ruleLine, 1, where);
    if (now.byHand > 0) assert.equal(now.pairs, 1, where);
    if (now.handBar > 0) assert.equal(now.byHand, 20, where);
    if (now.hidden > 0) assert.equal(now.handBar, 1, where);
    if (now.practice > 0) assert.equal(now.hidden, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).asked, scene(beatOf('start').start + 0.45).asked, scene(beatOf('shipped').start + 0.3).same, scene(beatOf('shipped').start + 0.45).same, scene(beatOf('rule').start + 0.3).differ,
    scene(beatOf('rule').start + 0.45).differ, scene(beatOf('hand').start + 0.3).byHand, scene(beatOf('hand').start + 0.45).byHand],
    [0, 1, 0, 1, 0, 1, 0, 1], 'the first column, the first mark, and the first label by hand are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the columns that have come in, the marks, the labels by hand
  // and the cells that they darken, the bars, and each line of text with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const there = [now.shippedBar > 0, now.ruleBar > 0, now.handBar > 0];
    assert.deepEqual([cellsOf(picture, 100), cellsOf(picture, 124), centered(picture, 80), marksOf(picture), centered(picture, 164), barsOf(picture), onLine(picture, 196), onLine(picture, 216)],
      [wantedRow(FIRST, WRONG_FIRST, now.asked, now.byHand), wantedRow(SECOND, WRONG_SECOND, now.asked, now.byHand), wantedNumbers(now.asked), wantedMarks(now.same, now.differ), wantedByHand(now.byHand),
        SHARES.filter((share, place) => there[place]).flat(), now.pairs > 0 ? PAIRS_LINE : [], now.hidden > 0 ? HIDDEN_LINE : []], where);
    assert.deepEqual([onLine(picture, 100).length, onLine(picture, 124).length, onLine(picture, 164).length, onLine(picture, 248).length, [270, 292, 314].map((y) => onLine(picture, y)), onLine(picture, 364).length, results(picture).length,
      picture.rects.filter((rect) => rect.y < 430).length],
      [now.asked > 0 ? 1 : 0, now.asked > 0 ? 1 : 0, now.byHand > 0 ? 1 : 0, there[0] ? 1 : 0, SHARE_TEXTS.map((texts, place) => (there[place] ? texts : [])), now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), 2 * now.asked + wantedMarks(now.same, now.differ).length + 2 * there.filter(Boolean).length], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && !/pairs? more$/.test(entry.text)), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the twenty tickets with their marks and labels by hand, the three bars, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.asked, now.same, now.shippedBar, now.shippedLine, now.differ, now.ruleBar, now.ruleLine, now.pairs, now.byHand, now.handBar, now.hidden, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [20, 20, 1, 1, 20, 1, 1, 1, 20, 1, 1, 1, 1]);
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
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of ['20 tickets asked twice: 17 called right as shipped, at least 3 of 40 labels wrong, 11 wrong by hand', 'a column for each ticket: the label of the first asking, of the second, and the label by hand', 'first asking', 'second asking',
    'by hand', '20', 'bil', 'ref', 'acc', 'bug', 'the teacher wavers between billing and refund (2), access and bug (1)', 'by hand: 11 wrong labels, 8 of them in tickets with the same label twice', 'the share of the labels that are wrong',
    'as the plan has it', '15.0%', 'at the least, by the rule', '7.5%', '27.5%', 'practice: a third asking, and a floor for any number of askings', 'as shipped: the same label twice for 17 of 20 tickets, read as 85.0% of the labels right',
    'with the rule: 3 tickets differ, so at least 3 of the 40 labels are wrong: 7.5% or more', 'practice: with three askings at least 5 of the 60 labels are wrong; the first two alone give 3', 'a label', 'wrong by hand',
    'taken for right as shipped', 'one of the two is wrong at least', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, the names of the two askings, twenty numbers, forty labels, the name of the row by hand and its twenty labels, the line of the pairs, the line of the wrong labels, the
  // head of the bars, three names and three shares, the practice line, three results, and five labels of the key. Every box: forty cells, twenty marks, three tracks and three bars, and the five of the key.
  assert.deepEqual([last.written.length, 2 + 2 + 20 + 40 + 1 + 20 + 1 + 1 + 1 + 6 + 1 + 3 + 5, last.rects.length, 40 + 20 + 6 + 5], [103, 103, 71, 71]);
  assert.deepEqual([cellsOf(last, 100), cellsOf(last, 124), centered(last, 80), marksOf(last), centered(last, 164), barsOf(last), onLine(last, 196), onLine(last, 216), [270, 292, 314].map((y) => onLine(last, y)), onLine(last, 248)],
    [wantedRow(FIRST, WRONG_FIRST, 20, 20), wantedRow(SECOND, WRONG_SECOND, 20, 20), wantedNumbers(20), wantedMarks(20, 20), wantedByHand(20), SHARES.flat(), PAIRS_LINE, HIDDEN_LINE, SHARE_TEXTS, [['the share of the labels that are wrong', 28, DIM]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [118, 442, 16, 10, READ], [252, 445, 18, 4, RED], [478, 445, 18, 4, GREEN], [778, 444, 18, 6, AMBER]],
      [['a label', 52, DIM], ['wrong by hand', 141, DIM], ['taken for right as shipped', 277, DIM], ['one of the two is wrong at least', 503, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 503 + 32 * 6.3 * 1.1 < 778, 277 + 26 * 6.3 * 1.1 < 478,
    141 + 13 * 6.3 * 1.1 < 252, 52 + 7 * 6.3 * 1.1 < 118], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
