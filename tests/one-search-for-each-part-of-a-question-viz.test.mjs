// The lesson animation must replay the real search: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, match, search, namesOf, asShipped, takeTurns, byParts, answered, above, two, three, listOf, placeWord, rowY, partX,
  X_NOTE, ROW_TOP, ROW_GAP, BAR, SCALE, X_WHOLE, X_PART, PART_GAP, HEAD, X_ORDER, W, H } from '../scenarios/one-search-for-each-part-of-a-question/visuals/questionPartsModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down what is drawn: texts, bars, boxes, dots, lines, and rings, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const boxes = [];
  const dots = [];
  const paths = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      if (name === 'beginPath') { arc = null; points = []; }
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, dots, paths, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, line, dot, bar, box and ring is the same, numbers to a millionth. A
// progress within a billionth of its start or of its end is that start or that end; the step at t; how far a part of a
// step has come at t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at
// t: it closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one, other_) => (Array.isArray(one) ? Array.isArray(other_) && one.length === other_.length && one.every((each, index) => same(each, other_[index]))
  : (typeof one === 'number' && typeof other_ === 'number' ? Math.abs(one - other_) < 1e-6 : one === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
  picture.paths.map((each) => [each.points, each.color, each.width, each.alpha]), picture.dots.map((each) => [each.x, each.y, each.r, each.color, each.alpha]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.boxes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.width, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const into = (kind, seconds, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + seconds;
const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
// The number of words in a text, counted another way: split at single spaces, the marks cut from both ends one at a time.
const wordsAnother = (text) => new Set(text.toLowerCase().split(' ').map((word) => { let cut = word; while (cut && '.,?!:;'.includes(cut[0])) cut = cut.slice(1); while (cut && '.,?!:;'.includes(cut[cut.length - 1])) cut = cut.slice(0, -1); return cut; }).filter((word) => word !== '')).size;
// Where the captions point in a run, worked out here: the line of the part with more words, when there are two parts of
// unequal length, 3 px around its text at 6.3 px a character, after the texts before it and four spaces after each; the
// dot of the first answer that the whole question leaves out; and the number beside the best match of each part.
const scheduleOf = (traced) => {
  const counts = traced.parts.map(wordsAnother), texts = traced.parts.map((part, place) => `part ${place + 1}: ${part}`);
  const longer = traced.parts.length === 2 && counts[0] !== counts[1] ? (counts[0] > counts[1] ? 0 : 1) : -1;
  const row = (name) => traced.chunks.findIndex((chunk) => chunk.name === name), lost = traced.answers.filter((answer) => !traced.shipped.includes(answer))[0];
  return { longer: longer < 0 ? null : [X_NOTE + 6.3 * texts.slice(0, longer).reduce((sum, text) => sum + text.length + 4, 0) - 3, 55, 6.3 * texts[longer].length + 6, 14],
    lost: lost === undefined ? null : [X_NOTE - 14.5, Y(row(lost)) - 5.5, 11, 11],
    bests: traced.lists.map((found, which) => (found.length ? [PX(which) + found[0][1] * 220 + 3, Y(row(found[0][0])) - 7, 37.5, 14] : null)) };
};
const other = (given) => { const traced = buildTrace(given), line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const reordered = (names) => Object.fromEntries(names.map((name) => [name, data.chunks[name]]));
// The runs the motion is checked on: the lesson, and six others. The parts the other way round, with the chunks about
// exceptions first, so that the part with more words is the second, and the answer left out and the best matches stand
// in other rows. Room for four, where the whole question finds both answers and nothing is left out. A second part that
// matches nothing, so that only the first part has a best match. Two parts of four words each, where no part has more
// words and the whole question finds both answers. The whole question as its only part, one column, where the answer
// of the second part is left out all the same. And room for one, taken by an entry that asks the whole question, so that
// both answers are left out, and the chunks about exceptions stand above refunds-1: the first answer left out, in the
// order of the answers, is refunds-1, though exceptions-1 stands first among the chunks.
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene },
  { name: 'the parts the other way round', ...other({ ...data, question: 'Who approves an exception, and how long is the refund window for annual plans?', parts: [data.parts[1], data.parts[0]], answers: ['exceptions-1', 'refunds-1'],
    chunks: reordered(['exceptions-1', 'exceptions-2', 'team-1', 'refunds-1', 'refunds-2', 'refunds-3', 'plans-1', 'plans-2']) }) },
  { name: 'room for four', ...other({ ...data, room: 4 }) },
  { name: 'a part that nothing answers', ...other({ ...data, question: 'How long is the refund window for annual plans, and zebra?', parts: [data.parts[0], 'zebra'], answers: ['refunds-1'] }) },
  { name: 'two parts of four words', ...other({ ...data, question: 'Who approves an exception, and when do plans renew?', parts: ['who approves an exception', 'when do plans renew'], answers: ['exceptions-1', 'plans-1'] }) },
  { name: 'the whole question as one part', ...other({ ...data, parts: [data.question] }) },
  { name: 'an entry that asks the whole question', ...other({ ...data, room: 1, chunks: { 'faq-1': 'Who approves an exception to the refund window for annual plans?', ...reordered(['exceptions-1', 'exceptions-2', 'team-1', 'refunds-1', 'refunds-2', 'refunds-3', 'plans-1']) } }) }];
const run = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the trace: each row fades and rises
// DROP px into its place as it comes, with its dot; each bar has the eased share of its length, and the number beside
// it stands 6 px on; each heading, each number of a chunk taken, the words beside the answer left out, the words of the
// floor and each result rise into their places as they fade in, and each number of a chunk taken fades in as it comes;
// the box around the answer left out closes in from CLOSE_IN px out as it fades in; the floor grows down each column
// from its top with the ease of its fade; and the rings close where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), now = resting(t, c.of), { traced, line } = c, { chunks, parts, shipped, taken } = traced;
  const rows = comeAt(line, t, 'start', 0.4, 1.6) * chunks.length, marks = comeAt(line, t, 'shipped', 2.0, 1.4) * shipped.length, picks = comeAt(line, t, 'turns', 0.6, 2.6) * taken.length;
  const wholeAt = (chunk, share) => X_WHOLE + chunk.whole * 220 * share, partAt = (chunk, which, share) => PX(which) + chunk.parts[which] * 220 * share;
  const written = rest.written.map((each) => {
    const lift = (p) => ({ ...each, y: each.y + awayOf(p), alpha: p });
    if (each.y < 70 || each.y > 430) return each;
    if (each.y === HEAD) {
      if (each.text === 'the whole question') return lift(now.wholeBars);
      if (/^part \d+$/.test(each.text)) return lift(now.partBars);
      return { ...each, y: each.y + awayOf(now.practiceLine) };
    }
    if (each.y > 376) return { ...each, y: each.y + awayOf(each.alpha) };
    const place = Math.round((each.y - 4 - 112) / 25), chunk = chunks[place];
    if (each.x === X_NOTE) return lift(Math.max(0, Math.min(1, rows - place)));
    if (each.text.endsWith(': left out')) return { ...each, y: each.y + awayOf(now.miss) };
    if (each.color === RED && each.text.startsWith('#')) return lift(Math.max(0, Math.min(1, marks - (Number(each.text.slice(1)) - 1))));
    if (each.color === GREEN && each.text.startsWith('#')) return lift(Math.max(0, Math.min(1, picks - (Number(each.text.slice(1)) - 1))));
    if (Math.abs(each.x - (wholeAt(chunk, now.wholeBars) + 6)) < 1e-9 && each.text === chunk.whole.toFixed(3)) return { ...each, x: wholeAt(chunk, ease(now.wholeBars)) + 6 };
    const which = parts.findIndex((part, index) => Math.abs(each.x - (partAt(chunk, index, now.partBars) + 6)) < 1e-9 && each.text === chunk.parts[index].toFixed(3));
    assert.ok(which >= 0, `a text the motion does not know: ${each.text} at ${t}`);
    return { ...each, x: partAt(chunk, which, ease(now.partBars)) + 6 };
  });
  const rects = rest.rects.map((each) => {
    if (each.y > 376) return each;
    const chunk = chunks[Math.round((each.y + 4 - 112) / 25)];
    if (each.x === X_WHOLE) return { ...each, w: chunk.whole * 220 * ease(now.wholeBars) };
    return { ...each, w: chunk.parts[parts.findIndex((part, index) => PX(index) === each.x)] * 220 * ease(now.partBars) };
  });
  const out = CLOSE_IN * (1 - ease(now.miss)), front = 98 + (Y(chunks.length - 1) + 14 - 98) * ease(now.practiceLine);
  const schedule = scheduleOf(traced);
  return [written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
    rest.paths.filter((each) => each.points[0][1] > 376 || each.points[0][1] < front).map((each) => [each.points[0][1] > 376 ? each.points : [each.points[0], [each.points[1][0], Math.min(front, each.points[1][1])]], each.color, each.width, each.alpha]),
    rest.dots.map((each) => (each.y > 376 ? [each.x, each.y, each.r, each.color, each.alpha] : [each.x, each.y + awayOf(Math.max(0, Math.min(1, rows - Math.round((each.y - 112) / 25)))), each.r, each.color, Math.max(0, Math.min(1, rows - Math.round((each.y - 112) / 25)))])),
    rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    rest.boxes.map((each) => [each.x - out, each.y - out, each.w + 2 * out, each.h + 2 * out, each.color, each.width, each.alpha]),
    [...(schedule.longer ? ringAt(line, t, 'shipped', 0.5, schedule.longer, INK) : []), ...(schedule.lost ? ringAt(line, t, 'miss', 1.3, schedule.lost, INK) : []),
      ...schedule.bests.flatMap((box, which) => (box ? ringAt(line, t, 'parts', 1.9 + 0.4 * which, box, INK) : []))]];
}

test('in motion each row fades and rises into its place as it comes, with its dot, and what is drawn after the rows stands at full strength', () => {
  const names = (picture) => picture.written.filter((each) => each.x === X_NOTE && each.y > 100 && each.y < 376).map((each) => [each.text, each.y, each.alpha]);
  // 1.28 seconds in, 0.55 of the way from 0.4 to 2 seconds: 4.4 of the 8 rows have come. Four stand whole, and plans-2
  // is at 0.4 strength, 8 * (1 - 4 * 0.4^3) = 5.952 px low, where at rest it stands whole in its place.
  const rising = moving(1.28);
  assert.ok(same(names(rising), [['refunds-1', 116, 1], ['refunds-2', 141, 1], ['refunds-3', 166, 1], ['plans-1', 191, 1], ['plans-2', 221.952, 0.4]]), 'the fifth row rising in');
  assert.ok(same(names(drawn(1.28)), [['refunds-1', 116, 1], ['refunds-2', 141, 1], ['refunds-3', 166, 1], ['plans-1', 191, 1], ['plans-2', 216, 1]]), 'at rest it stands whole as soon as it comes');
  // 1.48 seconds in, 5.4 rows: exceptions-1, which answers part 2, is at 0.4 strength, its dot and its name 5.952 px low.
  const dot = moving(1.48);
  assert.ok(same([dot.dots.filter((each) => each.y < 376).map((each) => [each.x, each.y, each.alpha]), names(dot).slice(5)], [[[19, 112, 1], [19, 242.952, 0.4]], [['exceptions-1', 246.952, 0.4]]]), 'a row with its dot rising in');
  assert.ok(same(rising.written.filter((each) => each.y < 70 || each.y > 430).map((each) => each.alpha), [1, 1, 1, 1, 1, 1, 1, 1]), 'the heading, the question, the parts and the key at full strength');
});

test('in motion the bars of the whole question grow with an ease, its heading rises in, and a white ring closes on the part with more words', () => {
  const wide = (picture) => picture.rects.filter((each) => each.x === X_WHOLE && each.y < 376).slice(0, 2).map((each) => each.w);
  // 0.76 seconds into the step, 0.3 of the way from 0.4 to 1.6 seconds: each bar has an eased 4 * 0.3^3 = 0.108 of its
  // length, where at rest it has 0.3. refunds-1 has 0.518875 * 220 * 0.108 = 12.32847 px, not 34.24575, and refunds-2
  // 0.44475 * 220 * 0.108 = 10.56726, not 29.3535. The number of refunds-1 stands 6 px on, at 0.3 strength, and the
  // heading at 0.3 strength 8 * (1 - 0.108) = 7.136 px low.
  const growing = moving(into('shipped', 0.76));
  assert.ok(same([wide(growing), wide(drawn(into('shipped', 0.76)))], [[12.32847, 10.56726], [34.24575, 29.3535]]), 'the bars grow with an ease');
  assert.ok(same([growing.written.filter((each) => each.text === '0.519').map((each) => [each.x, each.y, each.alpha]), growing.written.filter((each) => each.y > HEAD - 1 && each.y < HEAD + DROP).map((each) => [each.text, each.x, each.y, each.alpha])],
    [[[158.32847, 116, 0.3]], [['the whole question', 140, 97.136, 0.3]]]), 'the number beside its bar, and the heading rising in');
  // The first part has 9 words and the second 4, and a white ring closes on the first, 'part 1: How long is the refund
  // window for annual plans', 54 characters: 3 px around [28, 66], from 0.5 seconds. 0.59 seconds in it is 0.3 closed,
  // 6 * (1 - 0.108) = 5.352 px out; 1.07 seconds in it is closed and 0.55 gone.
  assert.ok(same([rings(moving(into('shipped', 0.59))), rings(moving(into('shipped', 1.07)))], [[[19.648, 49.648, 356.904, 24.704, INK, 1, 1.5]], [[25, 55, 346.2, 14, INK, 0.45, 1.5]]]), 'the ring on the part with more words');
  assert.deepEqual([into('shipped', 0.49), into('shipped', 1.26)].map((t) => rings(moving(t))).concat([drawn(into('shipped', 0.59)).strokes]), [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the chunks that one search takes are numbered as they come, rising in one after another', () => {
  // 2.63 seconds into the step, 0.45 of the way from 2 to 3.4 seconds: 1.35 of the 3 numbers have come. #1 stands whole
  // 46 px past the end of the bar of refunds-1, and #2 is at 0.35 strength, 8 * (1 - 4 * 0.35^3) = 6.628 px low, where
  // at rest it stands whole in its place.
  const marks = (picture) => picture.written.filter((each) => each.color === RED && each.text.startsWith('#')).map((each) => [each.text, each.x, each.y, each.alpha]);
  assert.ok(same([marks(moving(into('shipped', 2.63))), marks(drawn(into('shipped', 2.63)))], [[['#1', 300.1525, 116, 1], ['#2', 283.845, 147.628, 0.35]], [['#1', 300.1525, 116, 1], ['#2', 283.845, 141, 1]]]), 'the second number rising in');
});

test('in motion the box around the answer left out closes in as it fades in, its words rise in, and a white ring closes on its dot', () => {
  // 0.68 seconds into the step, 0.3 of the way from 0.5 to 1.1 seconds: the box around the bar of exceptions-1, which is
  // 0.356348 * 220 = 78.39656 px long, is at 0.3 strength 5.352 px out, and its words 7.136 px low.
  const closing = moving(into('miss', 0.68));
  assert.ok(same([closing.boxes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.width, each.alpha]), closing.written.filter((each) => each.text.endsWith('left out')).map((each) => [each.text, each.x, each.y, each.alpha])],
    [[[130.648, 222.648, 97.10056, 28.704, RED, 1.5, 0.3]], [['#4: left out', 264.39656, 248.136, 0.3]]]), 'the box closing in and its words rising in');
  // From 1.3 seconds a white ring closes on the dot of exceptions-1, 3 px around it: 1.39 seconds in it is 0.3 closed.
  assert.ok(same(rings(moving(into('miss', 1.39))), [[8.148, 226.148, 21.704, 21.704, INK, 1, 1.5]]), 'the ring on the dot of the answer left out');
  assert.deepEqual([into('miss', 1.29), into('miss', 2.06)].map((t) => rings(moving(t))).concat([drawn(into('miss', 1.39)).strokes, rings(moving(into('miss', 1.39, run('room for four').line), run('room for four').of))]), [[], [], [], []],
    'none before it comes, once it is gone, at rest, or when nothing is left out');
});

test('in motion each part is searched alone: its bars grow with an ease, its heading rises in, and white rings close on the best match of each part, one after the other', () => {
  // 0.82 seconds into the step, 0.3 of the way from 0.4 to 1.8 seconds: refunds-1 has 0.64715 * 220 * 0.108 = 15.376284 px
  // of its bar for part 1, and exceptions-1 0.5 * 220 * 0.108 = 11.88 for part 2; both headings at 0.3 strength 7.136 px low.
  const growing = moving(into('parts', 0.82));
  assert.ok(same([growing.rects.filter((each) => (each.x === X_PART && each.y === 108) || (each.x === X_PART + 260 && each.y === 233)).map((each) => each.w), growing.written.filter((each) => /^part \d$/.test(each.text)).map((each) => [each.text, each.x, each.y, each.alpha])],
    [[15.376284, 11.88], [['part 1', 380, 97.136, 0.3], ['part 2', 640, 97.136, 0.3]]]), 'the bars of both parts grow with an ease, and their headings rise in');
  // From 1.9 seconds a white ring closes on 0.647 beside the bar of refunds-1 for part 1, and from 2.3 seconds on 0.500
  // beside the bar of exceptions-1 for part 2, 3 px around each number. 1.99 seconds in, the first is 0.3 closed; 2.39
  // seconds in, it is closed and 0.35 gone, and the second is 0.3 closed.
  assert.ok(same([rings(moving(into('parts', 1.99))), rings(moving(into('parts', 2.39)))], [[[520.021, 99.648, 48.204, 24.704, INK, 1, 1.5]], [[525.373, 105, 37.5, 14, INK, 0.65, 1.5], [747.648, 224.648, 48.204, 24.704, INK, 1, 1.5]]]),
    'the rings on the best match of each part');
  assert.deepEqual([into('parts', 1.89), into('parts', 3.06)].map((t) => rings(moving(t))).concat([drawn(into('parts', 2.39)).strokes]), [[], [], []], 'none before the first comes, once the second is gone, or at rest');
});

test('in motion the turns number the chunks they take as they come, rising in one after another', () => {
  const marks = (picture) => picture.written.filter((each) => each.color === GREEN && each.text.startsWith('#')).map((each) => [each.text, each.x, each.y, each.alpha]);
  // 0.86 seconds into the step, 0.1 of the way from 0.6 to 3.2 seconds: 0.3 of the 3 turns. #1 for refunds-1 in the
  // column of part 1 is at 0.3 strength 7.136 px low, where at rest it stands whole.
  assert.ok(same([marks(moving(into('turns', 0.86))), marks(drawn(into('turns', 0.86)))], [[['#1', 568.373, 123.136, 0.3]], [['#1', 568.373, 116, 1]]]), 'the first turn rising in');
  // 1.4 of the 3 turns: #1 whole, and #2 for exceptions-1 in the column of part 2 at 0.4 strength 5.952 px low.
  assert.ok(same(marks(moving(into('turns', 0.6 + (2.6 * 1.4) / 3))), [['#1', 568.373, 116, 1], ['#2', 796, 246.952, 0.4]]), 'the second turn rising in');
  // With room for four, the turns take four: 2.68 seconds in, 0.8 of the way, 3.2 have come, and #4 for exceptions-2 in
  // the column of part 2, 0.377964 * 220 + 46 px on from it, is at 0.2 strength 8 * (1 - 4 * 0.2^3) = 7.744 px low.
  const four = run('room for four');
  assert.ok(same(marks(moving(into('turns', 2.68, four.line), four.of)), [['#1', 568.373, 116, 1], ['#3', 548.034, 141, 1], ['#2', 796, 241, 1], ['#4', 769.15208, 273.744, 0.2]]), 'four turns at the pace of four');
});

test('in motion the results rise in, and the floor of the practice variation grows down each column as its words rise in', () => {
  const results_ = (picture) => results(picture).map((each) => [each.color, each.y, each.alpha]);
  // 0.6 seconds into the step the result as shipped is at 0.2 strength 7.744 px low; 1.58 seconds in it stands whole and
  // the result of the rule is at 0.36 strength 8 * (1 - 4 * 0.36^3) = 6.507008 px low.
  assert.ok(same([results_(moving(into('totals', 0.6))), results_(moving(into('totals', 1.58)))], [[[RED, 393.744, 0.2]], [[RED, 386, 1], [GREEN, 410.507008, 0.36]]]), 'the results rising in');
  // 0.9 seconds into the practice variation, 0.6 of the way from 0.6 to 1.1 seconds: the floor has grown an eased
  // 1 - (2 - 1.2)^3 / 2 = 0.744 of the way from 98 to 301, to 249.032, in each column: six pieces whole and the seventh
  // cut there, where at rest all nine stand; its words and the practice line are at 0.6 strength 2.048 px low.
  const growing = moving(into('practice', 0.9));
  const pieces = [[98, 104], [120, 129], [145, 154], [170, 179], [195, 204], [220, 229], [245, 249.032]];
  assert.ok(same([growing.paths.filter((each) => each.color === AMBER && each.points[0][1] < 376).map((each) => [each.points[0][0], each.points[0][1], each.points[1][1], each.alpha]), growing.written.filter((each) => each.color === AMBER).map((each) => [each.x, each.y, each.alpha])],
    [[457, 717].flatMap((x) => pieces.map(([from, to]) => [x, from, to, 0.6])), [[463, 92.048, 0.6], [723, 92.048, 0.6], [28, 424.048, 0.6]]]), 'the floor growing down each column, and its words rising in');
  assert.equal(drawn(into('practice', 0.9)).paths.filter((each) => each.color === AMBER && each.points[0][1] < 376).length, 18, 'at rest every piece stands');
});

test('in the other runs the rings close on the part with more words wherever it stands, and on the answer left out and the best matches in their rows, and never where the captions point at nothing', () => {
  const at = (name, kind, seconds) => rings(moving(into(kind, seconds, run(name).line), run(name).of));
  // The parts the other way round: the second part has the 9 words, and its ring starts 6.3 * (33 + 4) = 233.1 px on;
  // the answer left out, exceptions-1, stands in the first row, and the best match of part 1 there, 0.500, while the best
  // match of part 2 is refunds-1, 0.647, in the fourth row.
  assert.ok(same([at('the parts the other way round', 'shipped', 0.59), at('the parts the other way round', 'miss', 1.39), at('the parts the other way round', 'parts', 1.99), at('the parts the other way round', 'parts', 2.39)],
    [[[252.748, 49.648, 356.904, 24.704, INK, 1, 1.5]], [[8.148, 101.148, 21.704, 21.704, INK, 1, 1.5]], [[487.648, 99.648, 48.204, 24.704, INK, 1, 1.5]], [[493, 105, 37.5, 14, INK, 0.65, 1.5], [780.021, 174.648, 48.204, 24.704, INK, 1, 1.5]]]), 'the parts the other way round');
  // Room for one, taken by the entry that asks the whole question: both answers are left out, and the ring closes on the
  // dot of refunds-1, the first in the order of the answers, in the fifth row, and not on exceptions-1 in the second.
  assert.ok(same(at('an entry that asks the whole question', 'miss', 1.39), [[8.148, 201.148, 21.704, 21.704, INK, 1, 1.5]]), 'the first answer left out, in the order of the answers');
  // Two parts of four words: no ring on either part; the best matches are exceptions-1 for part 1 and plans-1, 0.316, for
  // part 2. The whole question as one part: no ring on it, and one ring in the step of the parts, on 0.519 of refunds-1.
  // A part that matches nothing: the ring on the first part, and in the step of the parts only the ring of the first.
  assert.ok(same([at('two parts of four words', 'shipped', 0.59), at('two parts of four words', 'parts', 2.39), at('the whole question as one part', 'shipped', 0.59), at('the whole question as one part', 'parts', 1.99), at('the whole question as one part', 'parts', 2.39),
    at('a part that nothing answers', 'shipped', 0.59), at('a part that nothing answers', 'parts', 2.39)],
  [[], [[493, 230, 37.5, 14, INK, 0.65, 1.5], [707.21816, 174.648, 48.204, 24.704, INK, 1, 1.5]], [], [[491.8005, 99.648, 48.204, 24.704, INK, 1, 1.5]], [[497.1525, 105, 37.5, 14, INK, 0.65, 1.5]],
    [[19.648, 49.648, 356.904, 24.704, INK, 1, 1.5]], [[525.373, 105, 37.5, 14, INK, 0.65, 1.5]]]), 'rings only where the captions point at something');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the part with more words, the row of the answer left out, and the rows of the
  // best matches.
  const facts = RUNS.map((c) => { const schedule = scheduleOf(c.traced); return [c.name, schedule.longer && schedule.longer[0], schedule.lost && schedule.lost[1], schedule.bests.map((box) => box && box[1])]; });
  assert.ok(same(facts, [['the lesson', 25, 231.5, [105, 230]], ['the parts the other way round', 258.1, 106.5, [105, 180]], ['room for four', 25, null, [105, 230]], ['a part that nothing answers', 25, null, [105, null]],
    ['two parts of four words', null, null, [230, 180]], ['the whole question as one part', null, 231.5, [105]], ['an entry that asks the whole question', 25, 206.5, [205, 105]]]), 'what each run is');
  assert.deepEqual(RUNS.map((c) => [c.traced.shipped, c.traced.taken]), [[['refunds-1', 'refunds-2', 'exceptions-2'], ['refunds-1', 'exceptions-1', 'refunds-2']], [['refunds-1', 'refunds-2', 'exceptions-2'], ['exceptions-1', 'refunds-1', 'exceptions-2']],
    [['refunds-1', 'refunds-2', 'exceptions-2', 'exceptions-1'], ['refunds-1', 'exceptions-1', 'refunds-2', 'exceptions-2']], [['refunds-1', 'refunds-2', 'plans-1'], ['refunds-1', 'refunds-2', 'plans-1']],
    [['exceptions-1', 'exceptions-2', 'plans-1'], ['exceptions-1', 'plans-1', 'exceptions-2']], [['refunds-1', 'refunds-2', 'exceptions-2'], ['refunds-1', 'refunds-2', 'exceptions-2']], [['faq-1'], ['refunds-1']]], 'what each run takes');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1531 + 6 * 613, 'every moment counted');
  assert.ok(held > 300 && moved > 1700, `${held} moments with a ring, ${moved} in motion`);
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
    for (let t = 0; t <= c.line.duration; t += 0.05) { assert.equal(drawn(t, c.of).strokes.length, 0, `${c.name} at rest at ${t.toFixed(2)}`); for (const name of moving(t, c.of).calls) calls.add(name); }
  }
  assert.deepEqual([...calls].sort(), ['arc', 'beginPath', 'fill', 'fillRect', 'fillText', 'lineTo', 'moveTo', 'rect', 'stroke', 'strokeRect'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: every row that has come whole, with its dot; each bar at its share of the length at an even pace,
  // with its number beside it; every heading and every number of a chunk taken whole in its place; the box at its size;
  // and every piece of the floor with its words in their places.
  const rows = drawn(1.48), bars_ = drawn(into('shipped', 0.76)), box = drawn(into('miss', 0.68)), floor = drawn(into('practice', 0.9));
  assert.ok(same([rows.written.filter((each) => each.x === X_NOTE && each.y > 100 && each.y < 376).map((each) => [each.y, each.alpha]), rows.dots.filter((each) => each.y < 376).map((each) => [each.y, each.alpha])],
    [[116, 141, 166, 191, 216, 241].map((y) => [y, 1]), [[112, 1], [237, 1]]]), 'the rows');
  assert.ok(same([bars_.written.filter((each) => each.text === '0.519' || each.text === 'the whole question').map((each) => [each.text, each.x, each.y, each.alpha]), box.boxes.map((each) => [each.x, each.y, each.w, each.h, each.alpha])],
    [[['the whole question', 140, 90, 1], ['0.519', 180.24575, 116, 0.3]], [[136, 228, 86.39656, 18, 0.3]]]), 'the heading, a number, and the box');
  assert.ok(same([floor.written.filter((each) => each.color === AMBER).map((each) => [each.x, each.y, each.alpha]), drawn(into('turns', 0.86)).written.filter((each) => each.text === '#1' && each.color === GREEN).map((each) => [each.y, each.alpha])],
    [[[463, 90, 0.6], [723, 90, 0.6], [28, 422, 0.6]], [[116, 1]]]), 'the floor, its words, and a number of a turn');
});
