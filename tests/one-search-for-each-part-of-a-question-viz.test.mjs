// The lesson animation must replay the real search: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, match, search, namesOf, asShipped, takeTurns, byParts, answered, above, two, three, listOf, placeWord, rowY, partX,
  X_NOTE, ROW_TOP, ROW_GAP, BAR, SCALE, X_WHOLE, X_PART, PART_GAP, HEAD, X_ORDER, W, H } from '../scenarios/one-search-for-each-part-of-a-question/visuals/questionPartsModel.js';

const at = (relative) => new URL(`../scenarios/one-search-for-each-part-of-a-question/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('question.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second, by = 1e-12) => Math.abs(first - second) < by;
const fine = (value) => Math.round(value * 1000) / 1000;
// The match another way: every word of either text is a place, with 1 where a text has the word and 0 where not, and
// the match is the cosine of the two lists of numbers.
function matchAnother(query, text) {
  const clean = (given) => given.toLowerCase().split(' ').map((word) => { let cut = word; while (cut && '.,?!:;'.includes(cut[0])) cut = cut.slice(1); while (cut && '.,?!:;'.includes(cut[cut.length - 1])) cut = cut.slice(0, -1); return cut; }).filter((word) => word !== '');
  const asked = clean(query);
  const there = clean(text);
  const places = [...new Set([...asked, ...there])];
  const first = places.map((word) => (asked.includes(word) ? 1 : 0));
  const second = places.map((word) => (there.includes(word) ? 1 : 0));
  const norm = Math.sqrt(first.reduce((sum, value) => sum + value, 0)) * Math.sqrt(second.reduce((sum, value) => sum + value, 0));
  return norm ? first.reduce((sum, value, place) => sum + value * second[place], 0) / norm : 0;
}
// The turns another way: every list is a queue; in each round every queue drops the names that are taken and gives its first.
function turnsAnother(lists, k) {
  const queues = lists.map((names) => [...names]);
  const taken = [];
  while (taken.length < k && queues.some((queue) => queue.length)) {
    for (const queue of queues) {
      while (queue.length && taken.includes(queue[0])) queue.shift();
      if (queue.length && taken.length < k) taken.push(queue.shift());
    }
  }
  return taken;
}
function seeded(seed) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000) / 10000; };
  return next;
}
// A context that writes down what is drawn: texts, bars, boxes, dots, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const boxes = [];
  const dots = [];
  const paths = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'beginPath') { arc = null; points = []; }
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle });
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, dots, paths };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const CHUNKS = expected.chunks;                     // the matches as the Python run made them
const N = CHUNKS.length;
const Y = (place) => 112 + place * 25;
const PX = (which) => 380 + which * 260;
const bars = (picture, color, x) => picture.rects.filter((rect) => rect.color === color && rect.x === x && rect.y < 376).map((rect) => [rect.y, fine(rect.w), rect.h]);
const textsAt = (picture, color, low = 100, high = 376) => picture.written.filter((entry) => entry.color === color && entry.y > low && entry.y < high).map((entry) => [entry.text, fine(entry.x), entry.y]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const shown = (local, from, span, count) => Math.ceil(Math.max(0, Math.min(1, (local - from) / span)) * count);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped, trace.taken, trace.givers, trace.shippedAnswered, trace.ruleAnswered, trace.practice.taken, trace.practice.without, trace.lists.map(namesOf)],
    [['refunds-1', 'refunds-2', 'exceptions-2'], ['refunds-1', 'exceptions-1', 'refunds-2'], [0, 1, 0], 1, 2, ['refunds-1', 'refunds-2'], ['refunds-1', 'exceptions-2', 'refunds-2'], [['refunds-1', 'refunds-2', 'plans-1'], ['exceptions-1', 'exceptions-2']]]);
  const texts = [...Object.values(data.chunks), ...data.parts, data.question, '', 'plans', 'Plans, plans?'];
  for (const first of texts) for (const second of texts) assert.ok(near(match(first, second), matchAnother(first, second)) && match(first, second) === match(second, first), `${first} | ${second}`);
  assert.deepEqual([[...words('The refund, the REFUND?')].sort(), words('').size, words(' . ').size, match('a b', 'B a.'), match('', 'a'), fine(match(data.question, data.chunks['refunds-1'])), fine(match(data.parts[0], data.chunks['refunds-1']))], [['refund', 'the'], 0, 0, 1, 0, 0.519, 0.647]);
  const all = search(data.parts[0], data.chunks, 8);
  assert.deepEqual([namesOf(all).slice(3, 5), all.every(([, score], place) => place === 0 || score <= all[place - 1][1]), search(data.parts[1], data.chunks, 8).length, search('zebra', data.chunks, 3), search(data.parts[0], data.chunks, 0), asShipped(data.question, data.chunks, 4)[3]],
    [['exceptions-2', 'team-1'], true, 2, [], [], 'exceptions-1'], 'equal matches come in the order of their names, and a chunk without a word in common is left out');
  const next = seeded(114);
  for (let round = 0; round < 400; round += 1) {
    const lists = Array.from({ length: 1 + Math.floor(next() * 3) }, () => Array.from({ length: Math.floor(next() * 5) }, () => `n${Math.floor(next() * 7)}`));
    const k = Math.floor(next() * 7);
    const { taken, givers } = takeTurns(lists, k);
    assert.deepEqual(taken, turnsAnother(lists, k), JSON.stringify(lists));
    assert.ok(taken.length <= k && new Set(taken).size === taken.length && givers.length === taken.length && taken.every((name, place) => lists[givers[place]].includes(name)), 'each name once, from the list that gave it');
  }
  assert.deepEqual([takeTurns([['a', 'b'], ['a', 'c']], 3), takeTurns([['a'], []], 3).taken, takeTurns([], 3).taken, takeTurns([['a', 'b']], 0).taken, byParts(data.parts, data.chunks, 3), byParts([...data.parts].reverse(), data.chunks, 3), byParts([data.question], data.chunks, 3), answered(['refunds-1'], data.answers),
    above([['a', 0.9], ['b', 0.1], ['c', 0.35]], 0.35), two(0.35), three(0.5), listOf(['a', 'b', 'c']), placeWord(3), placeWord(11)],
    [{ taken: ['a', 'c', 'b'], givers: [0, 1, 0] }, ['a'], [], [], ['refunds-1', 'exceptions-1', 'refunds-2'], ['exceptions-1', 'refunds-1', 'exceptions-2'], ['refunds-1', 'refunds-2', 'exceptions-2'], 1, [['a', 0.9], ['c', 0.35]], '0.35', '0.500', 'a, b, and c', 'fourth', 'in place 12']);
  // Other questions, on which the words fall another way: one whose whole search already finds both answers, one with a part that
  // matches nothing, and one in three parts.
  const roomy = buildTrace({ ...data, room: 4 });
  const blank = buildTrace({ ...data, question: 'How long is the refund window for annual plans, and zebra?', parts: [data.parts[0], 'zebra'], answers: ['refunds-1'] });
  const triple = buildTrace({ ...data, question: `${data.question} Plans renew when?`, parts: [...data.parts, 'when do annual plans renew'], answers: [...data.answers, 'plans-1'], room: 4 });
  const wordsOf = (other) => buildTimeline(other).beats.map((beat) => beat.caption).join(' ');
  assert.ok(wordsOf(roomy).includes('The 4 best matches are refunds-1, refunds-2, exceptions-2, and exceptions-1.') && wordsOf(roomy).includes('Here one search has the answer of every part among its chunks.') && wordsOf(roomy).includes('As shipped, 2 of 2 parts can be answered from the 4 chunks.'), wordsOf(roomy));
  assert.ok(wordsOf(blank).includes('For part 2 nothing matches.') && wordsOf(blank).includes('until the room is full: refunds-1, refunds-2, and plans-1.') && wordsOf(blank).includes('As shipped, 1 of 2 parts can be answered'), wordsOf(blank));
  assert.deepEqual([triple.taken, triple.givers, triple.ruleAnswered, triple.shippedAnswered, wordsOf(triple).includes('One question in 3 parts'), wordsOf(triple).includes('outweigh')], [['refunds-1', 'exceptions-1', 'plans-1', 'refunds-2'], [0, 1, 2, 0], 3, 2, true, false],
    'three parts take turns in their order, and the fourth turn is the first part again');
  for (const other of [roomy, blank, triple]) assert.ok(!/undefined|null|NaN/.test(wordsOf(other)), wordsOf(other));
  const drawnRoomy = recorder();
  drawScene(drawnRoomy.ctx, sceneAt(buildTimeline(roomy), roomy, data, 999));
  assert.ok(drawnRoomy.boxes.length === 0 && drawnRoomy.written.every((entry) => !entry.text.includes('left out')) && drawnRoomy.written.some((entry) => entry.text === '#4' && entry.color === RED), 'when no answer is left out, no box is drawn');
  assert.deepEqual([Object.keys(data.chunks).length, data.room, data.parts.length, data.answers, data.practice], [8, 3, 2, ['refunds-1', 'exceptions-1'], { parts: ['How long is the refund window for annual plans', 'what is the office dog called'], least: 0.35 }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'miss', 'parts', 'turns', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['One question in 2 parts, 8 chunks, and room for 3. A dot marks the chunk that answers each part: refunds-1 and exceptions-1.',
    'The 9 words of one part outweigh the 4 of the other. The 3 best matches are refunds-1, refunds-2, and exceptions-2.', 'exceptions-1, the chunk that answers part 2, is fourth, at 0.356. With room for 3, the model never sees it.',
    'For part 1, refunds-1 matches best, at 0.647. For part 2, exceptions-1 matches best, at 0.500.', 'until the room is full: refunds-1, exceptions-1, and refunds-2. A chunk that is already taken is passed over.',
    'As shipped, 1 of 2 parts can be answered from the 3 chunks. With one search for each part, 2 of 2.', 'a floor of 0.35 for a match. A part that the handbook does not answer then gives its turns away: refunds-1 and refunds-2 in place of refunds-1, exceptions-2, and refunds-2.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['one question in 2 parts, 8 chunks, and room for 3', '  0.519  refunds-1     The refund window for annual plans is 30 days from the day of purchase.', '  0.404  exceptions-2  An exception is recorded in the ticket.', '  0.647  refunds-1', '  0.500  exceptions-1',
    'taken in turns: refunds-1, exceptions-1, refunds-2', 'as shipped: 1 of 2 parts can be answered from the 3 chunks', 'with the rule: 2 of 2 parts can be answered from the 3 chunks']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a floor of 0.35', '  nothing reaches the floor', 'taken in turns: refunds-1, refunds-2']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the chunks stand in rows, and one search for the whole question takes the three best matches', () => {
  const local = 0.4 + 0.7;
  const early = drawn(beatOf('start').start + local);
  assert.deepEqual([early.written.filter((entry) => entry.x === X_NOTE && entry.y > 100 && entry.y < 376).length, shown(local, 0.4, 1.6, N)], [4, 4], 'the chunks come one after another');
  const start = drawn(endOf('start'));
  assert.deepEqual(start.written.filter((entry) => entry.x === X_NOTE && entry.y > 100 && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color]), CHUNKS.map((chunk, place) => [chunk.name, Y(place) + 4, INK]));
  assert.deepEqual([start.dots.filter((dot) => dot.y < 376).map((dot) => [dot.x, dot.y, dot.r, dot.color]), start.rects.length, start.written.filter((entry) => entry.y === HEAD).length], [[[X_NOTE - 9, Y(0), 2.5, INK], [X_NOTE - 9, Y(5), 2.5, INK]], 3, 0], 'a dot before refunds-1 and exceptions-1, the chunks that answer a part; no bar yet but the three of the key');
  assert.deepEqual(start.written.filter((entry) => entry.y < 70).map((entry) => [entry.text, entry.x, entry.y]), [['a question in parts: one search for each part, and turns between the results', X_NOTE, 30], [`the question: ${data.question}`, X_NOTE, 50], [`part 1: ${data.parts[0]}    part 2: ${data.parts[1]}`, X_NOTE, 66]]);
  const half = drawn(beatOf('shipped').start + 0.4 + 0.6);
  assert.deepEqual([bars(half, TRACK, X_WHOLE), bars(half, RED, X_WHOLE).length], [CHUNKS.map((chunk, place) => [Y(place) - 4, fine(chunk.whole * 220 * 0.5), 8]), 0], 'halfway, every bar has half its length: 220 units for a match of one');
  const marks = drawn(beatOf('shipped').start + 2.0 + 0.7);
  assert.deepEqual([bars(marks, RED, X_WHOLE).length, shown(2.7, 2.0, 1.4, 3)], [2, 2], 'the chunks that one search takes turn red one after another, the best first');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([bars(shipped, RED, X_WHOLE), bars(shipped, TRACK, X_WHOLE).map(([y]) => y)], [[0, 1, 6].map((place) => [Y(place) - 4, fine(CHUNKS[place].whole * 220), 8]), [2, 3, 4, 5, 7].map((place) => Y(place) - 4)], 'refunds-1, refunds-2, and exceptions-2 are taken');
  assert.deepEqual(textsAt(shipped, RED), [[0, '#1'], [1, '#2'], [6, '#3']].flatMap(([place, order]) => [[CHUNKS[place].whole.toFixed(3), fine(X_WHOLE + CHUNKS[place].whole * 220 + 6), Y(place) + 4], [order, fine(X_WHOLE + CHUNKS[place].whole * 220 + 46), Y(place) + 4]]).sort((first, second) => first[2] - second[2] || first[1] - second[1]));
  assert.deepEqual([textsAt(shipped, INK).filter(([, x]) => x > 100).map(([text, , y]) => [text, y]), shipped.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x, entry.color]), shipped.boxes.length],
    [[2, 3, 4, 5, 7].map((place) => [CHUNKS[place].whole.toFixed(3), Y(place) + 4]), [['the whole question', X_WHOLE, DIM]], 0]);
  assert.deepEqual([CHUNKS.map((chunk) => chunk.whole.toFixed(3)), ROW_TOP, ROW_GAP, BAR, SCALE, X_WHOLE, X_ORDER, rowY(7), X_WHOLE + 0.519 * 220 + 46 + 2 * 6.3 * 1.1 < X_PART - 10 && X_WHOLE + CHUNKS[5].whole * 220 + 46 + 12 * 6.3 * 1.1 < X_PART - 10], [['0.519', '0.445', '0.094', '0.254', '0.161', '0.356', '0.404', '0.202'], 112, 25, 8, 220, 140, 46, 287, true],
    'the place of the longest bar, and the words beside the bar that is left out, end before the column of the first part');
});

test('the chunk that answers the second part is fourth, and is left out', () => {
  const miss = drawn(endOf('miss'));
  const wide = CHUNKS[5].whole * 220;
  assert.deepEqual([miss.boxes.map((box) => [box.x, box.y, fine(box.w), box.h, box.color, box.width]), miss.written.filter((entry) => entry.text.includes('left out')).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color])],
    [[[X_WHOLE - 4, Y(5) - 9, fine(wide + 8), 18, RED, 1.5]], [['#4: left out', fine(X_WHOLE + wide + 46), Y(5) + 4, RED]]], 'a red box around the bar of exceptions-1, with its place among the matches');
  assert.deepEqual([[...CHUNKS].sort((first, second) => second.whole - first.whole).map((chunk) => chunk.name).indexOf('exceptions-1'), bars(miss, RED, X_WHOLE).length, bars(miss, TRACK, X_WHOLE).length, drawn(endOf('shipped')).boxes.length], [3, 3, 5, 0], 'its bar stays in the color of a chunk that was not taken');
  assert.deepEqual(miss.rects.filter((rect) => rect.x >= X_PART && rect.y < 376).length, 0, 'the parts are not searched yet');
});

test('each part is searched alone, and the results take turns until the room is full', () => {
  const parts = drawn(endOf('parts'));
  assert.deepEqual([bars(parts, TRACK, PX(0)), bars(parts, TRACK, PX(1))], [CHUNKS.map((chunk, place) => [Y(place) - 4, fine(chunk.parts[0] * 220), 8]), [5, 6].map((place) => [Y(place) - 4, fine(CHUNKS[place].parts[1] * 220), 8])],
    'every chunk shares a word with the first part, and only the two chunks about exceptions with the second');
  assert.deepEqual([parts.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x]), textsAt(parts, INK).filter(([, x]) => x > X_PART).length, bars(parts, GREEN, PX(0)).length + bars(parts, GREEN, PX(1)).length, CHUNKS.map((chunk) => chunk.parts.map((value) => value.toFixed(3)))[5], partX(1), PART_GAP],
    [[['the whole question', X_WHOLE], ['part 1', X_PART], ['part 2', X_PART + 260]], 10, 0, ['0.111', '0.500'], 640, 260], 'a number for every bar, and nothing is taken yet');
  const local = 0.6 + 1.5;
  const two_ = drawn(beatOf('turns').start + local);
  assert.deepEqual([bars(two_, GREEN, PX(0)).map(([y]) => y), bars(two_, GREEN, PX(1)).map(([y]) => y), shown(local, 0.6, 2.6, 3)], [[Y(0) - 4], [Y(5) - 4], 2], 'after two turns: the best of part 1, and the best of part 2');
  const turns = drawn(endOf('turns'));
  assert.deepEqual([bars(turns, GREEN, PX(0)), bars(turns, GREEN, PX(1)), bars(turns, TRACK, PX(0)).length, bars(turns, TRACK, PX(1)).map(([y]) => y)], [[0, 1].map((place) => [Y(place) - 4, fine(CHUNKS[place].parts[0] * 220), 8]), [[Y(5) - 4, 110, 8]], 6, [Y(6) - 4]],
    'refunds-1 and refunds-2 are taken from the first part, and exceptions-1 from the second');
  assert.deepEqual(textsAt(turns, GREEN), [['0.647', fine(PX(0) + CHUNKS[0].parts[0] * 220 + 6), Y(0) + 4], ['#1', fine(PX(0) + CHUNKS[0].parts[0] * 220 + 46), Y(0) + 4], ['0.555', fine(PX(0) + CHUNKS[1].parts[0] * 220 + 6), Y(1) + 4], ['#3', fine(PX(0) + CHUNKS[1].parts[0] * 220 + 46), Y(1) + 4],
    ['0.500', PX(1) + 110 + 6, Y(5) + 4], ['#2', PX(1) + 110 + 46, Y(5) + 4]], 'each with the number of its turn');
  assert.ok(PX(0) + 0.647 * 220 + 46 + 2 * 6.3 * 1.1 < PX(1) - 10 && PX(1) + 0.5 * 220 + 46 + 2 * 6.3 * 1.1 < W - 10, 'the columns stand clear of each other');
});

test('the steps come in order: the chunks, one search, what it leaves out, the parts, the turns, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.rows) && now.rows >= 0 && now.rows <= N && Number.isInteger(now.shippedMarks) && now.shippedMarks <= 3 && Number.isInteger(now.picks) && now.picks <= 3, where);
    if (now.wholeBars > 0) assert.equal(now.rows, N, where);
    if (now.shippedMarks > 0) assert.equal(now.wholeBars, 1, where);
    if (now.miss > 0) assert.equal(now.shippedMarks, 3, where);
    if (now.partBars > 0) assert.equal(now.miss, 1, where);
    if (now.picks > 0) assert.equal(now.partBars, 1, where);
    if (now.shippedLine > 0) assert.equal(now.picks, 3, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // At every moment the picture agrees with itself: as many red bars as chunks marked, as many green bars as turns taken,
  // a box only for the answer that is left out, and the floor only with the practice variation.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.equal(bars(picture, RED, X_WHOLE).length, now.shippedMarks, where);
    assert.equal(bars(picture, GREEN, PX(0)).length + bars(picture, GREEN, PX(1)).length, now.picks, where);
    assert.equal(bars(picture, RED, X_WHOLE).length + bars(picture, TRACK, X_WHOLE).length, now.wholeBars > 0 ? N : 0, where);
    assert.equal(picture.boxes.length, now.miss > 0 ? 1 : 0, where);
    assert.equal(picture.paths.some((path) => path.color === AMBER && path.points[0][1] < 376), results(picture).some((entry) => entry.color === AMBER), where);
    assert.equal(picture.written.filter((entry) => entry.text.startsWith('#') && entry.color === GREEN).length, now.picks, where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('turns'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the turns are taken, and the practice variation waits for its own step');
});

test('the final scene holds the three searches, the chunks taken both ways, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.wholeBars, end.shippedMarks, end.miss, end.partBars, end.picks, end.shippedLine, end.ruleLine, end.practiceLine], [8, 1, 3, 1, 1, 3, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.wholeBars, now.shippedMarks, now.miss, now.partBars, now.picks, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'arc', 'fill', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a question in parts: one search for each part, and turns between the results', 'as shipped: refunds-1, refunds-2, exceptions-2: 1 of 2 parts can be answered', 'with the rule: refunds-1, exceptions-1, refunds-2: 2 of 2 parts can be answered',
    'practice: with a floor of 0.35, a part that nothing answers gives its turns away: refunds-1, refunds-2', 'floor 0.35', 'answers a part', 'a match', 'taken as shipped', 'taken in turns', 'practice: a floor']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  const floor = (which) => PX(which) + 0.35 * 220;
  const pieces = Array.from({ length: 9 }, (unused, gap) => [gap === 0 ? 112 - 14 : Y(gap - 1) + 8, gap === 8 ? Y(7) + 14 : Y(gap) - 8]);
  assert.deepEqual(last.paths.filter((path) => path.color === AMBER && path.points[0][1] < 376).map((path) => [fine(path.points[0][0]), path.points[0][1], fine(path.points[1][0]), path.points[1][1], path.width]), [0, 1].flatMap((which) => pieces.map(([from, to]) => [fine(floor(which)), from, fine(floor(which)), to, 1.5])),
    'the floor is a line in the column of each part, in pieces between the rows, so that it runs through no bar and no number');
  assert.deepEqual([last.written.filter((entry) => entry.text === 'floor 0.35').map((entry) => [fine(entry.x), entry.y, entry.color]), pieces.every(([from, to]) => to > from && CHUNKS.every((chunk, place) => to <= Y(place) - 8 || from >= Y(place) + 8))], [[[fine(floor(0) + 6), HEAD, AMBER], [fine(floor(1) + 6), HEAD, AMBER]], true]);
  assert.deepEqual([CHUNKS.filter((chunk) => chunk.parts[0] >= 0.35).map((chunk) => chunk.name), CHUNKS.filter((chunk) => chunk.parts[1] >= 0.35).map((chunk) => chunk.name), trace.practice.lists.map(namesOf)], [['refunds-1', 'refunds-2'], ['exceptions-1', 'exceptions-2'], [['refunds-1', 'refunds-2'], []]],
    'two chunks reach the floor for the first part; for the part about the office dog none does');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.dots.filter((dot) => dot.y > 400).map((dot) => [dot.x, dot.y, dot.r, dot.color]), last.paths.filter((path) => path.points[0][1] > 400).map((path) => [path.color, path.points[0][0], path.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[160, 443, 18, 8, TRACK], [256, 443, 18, 8, RED], [414, 443, 18, 8, GREEN]], [[32, 447, 2.5, INK]], [[AMBER, 562, 1.5]], [['answers a part', 42, DIM], ['a match', 186, DIM], ['taken as shipped', 282, DIM], ['taken in turns', 440, DIM], ['practice: a floor', 572, DIM]]],
    'the key names the dot, a match, both ways of taking chunks, and the floor of the practice variation');
  assert.deepEqual([bars(last, RED, X_WHOLE).length, bars(last, GREEN, PX(0)).length, bars(last, GREEN, PX(1)).length, last.boxes.length, written.filter((entry) => entry.color === AMBER).length], [3, 2, 1, 1, 3]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.dots, out.paths]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
