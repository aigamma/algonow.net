// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, scored, rightAt, grid, ordered, auc, bestThreshold, strip, orderedQueues, several, two, share, X_NOTE, LINE, GRID, TEXT, W, H }
  from '../scenarios/score-a-detector-by-counting-pairs/visuals/countPairsModel.js';

const from = (relative) => new URL(`../scenarios/score-a-detector-by-counting-pairs/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tickets.json'), 'utf8'));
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
const TICKETS = expected.tickets;
const fine = (value) => Math.round(value * 1000) / 1000;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The line of a version runs from 110 to 470, for the scores 0 to 1, at
// 104 for version A and at 176 for version B. An urgent ticket is a box of 8 by 8 that ends 4 over the line; a
// ticket that is not urgent is a box of 6 by 6 that begins 6 under it; two of one kind with one score stand on
// top of each other. The bar of the threshold is 2 wide and 40 high. The grid of a version begins at 716, at 84
// for A and at 156 for B, with cells 16 apart and rows 13 apart.
const LINES = { A: 104, B: 176 }, COLUMN = { A: 2, B: 3 }, TOP = { A: 84, B: 156 };
const xOf = (score) => 110 + score * 360;
function wantedLine(name, now, tickets = TICKETS, thresholdOf = (which) => now.thresholds[which]) {
  const y = LINES[name], column = COLUMN[name], threshold = thresholdOf(name), out = { urgent: [], other: [], texts: [], bars: [] };
  if (now.marks[name] === 0) return out;
  out.texts.push([`version ${name}`, 28, y + 4, INK], [threshold.toFixed(2), fine(xOf(threshold) - 12), y - 26, DIM]);
  out.bars.push([110, y, 360, 1, TRACK], [fine(xOf(threshold) - 1), y - 22, 2, 40, INK]);
  const seen = {};
  tickets.slice(0, now.marks[name]).forEach((ticket) => {
    const urgent = ticket[1], score = ticket[column], key = `${urgent}:${score}`, level = seen[key] || 0;
    seen[key] = level + 1;
    const wrong = now.counted[name] > 0 && (score >= threshold) !== urgent;
    if (urgent) out.urgent.push([fine(xOf(score) - 4), y - 12 - level * 10, wrong ? RED : INK]);
    else out.other.push([fine(xOf(score) - 3), y + 6 + level * 8, wrong ? RED : DIM]);
  });
  if (now.counted[name] > 0) out.texts.push([`${tickets.filter((ticket) => (ticket[column] >= threshold) === ticket[1]).length} of ${tickets.length} right at ${threshold.toFixed(2)}`, 484, y + 4, INK]);
  return out;
}
function lineOf(picture, name) {
  const y = LINES[name];
  return { urgent: picture.rects.filter((rect) => rect.w === 8 && rect.h === 8 && rect.y < y && rect.y > y - 60).map((rect) => [fine(rect.x), rect.y, rect.color]),
    other: picture.rects.filter((rect) => rect.w === 6 && rect.h === 6 && rect.y > y && rect.y < y + 40).map((rect) => [fine(rect.x), rect.y, rect.color]),
    texts: picture.written.filter((entry) => (entry.y === y + 4 || entry.y === y - 26) && entry.x < 700).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]),
    bars: picture.rects.filter((rect) => (rect.h === 1 && rect.y === y) || (rect.h === 40 && rect.y === y - 22)).map((rect) => [fine(rect.x), rect.y, rect.w, rect.h, rect.color]) };
}
const sameLine = (picture, name, now, message) => assert.deepEqual(lineOf(picture, name), wantedLine(name, now), message);
// The cells of a grid as they must be drawn: one box for a pair, and two halves for a tie.
function wantedGrid(name, cells, total, version = expected.versions[name]) {
  const flat = version.grid.flat(), wide = version.grid[0].length, out = { cells: [], head: [] };
  if (cells > 0) out.head.push(total ? [`${name}: ${version.wins} of ${version.pairs}, ${version.auc.toFixed(2)}`, 716, TOP[name] - 6, GREEN] : [`${name}: every pair`, 716, TOP[name] - 6, DIM]);
  flat.slice(0, cells).forEach((value, place) => {
    const x = 716 + (place % wide) * 16, top = TOP[name] + Math.floor(place / wide) * 13;
    if (value === 0.5) out.cells.push([x, top, 7, GREEN], [x + 7, top, 7, RED]);
    else out.cells.push([x, top, 14, value === 1 ? GREEN : RED]);
  });
  return out;
}
const gridOf = (picture, name) => ({ cells: picture.rects.filter((rect) => rect.h === 11 && rect.y >= TOP[name] && rect.y < TOP[name] + 60).map((rect) => [rect.x, rect.y, rect.w, rect.color]),
  head: picture.written.filter((entry) => entry.y === TOP[name] - 6 && entry.x === 716).map((entry) => [entry.text, entry.x, entry.y, entry.color]) });
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const { A, B } = trace.versions;
  assert.deepEqual([A.right, B.right, A.flagged, B.flagged, A.wins, B.wins, A.pairs, A.auc, B.auc, A.best, B.best, A.strip, B.strip, A.grid[3], trace.practice.every, trace.practice.within],
    [10, 8, ['t01', 't02', 't03', 't05'], [], 26.5, 31, 32, 0.828125, 0.96875, [0.55, 10], [0.3, 11], 'u u n u n n n u=n n=n n', 'u u u n u n n=n n n=n n', [0, 0, 0, 0, 0.5, 1, 1, 1], [26, 32], [8, 12]]);
  // The parts of the port, on seeded tickets: the pairs against a count from one sorted list, the count at a
  // threshold against four counts, the best threshold against a search over every score, and the pairs inside a
  // queue against one count for each queue.
  const next = seeded(1331);
  for (let round = 0; round < 300; round += 1) {
    const digits = 1 + (round % 3), size = Math.floor(next() * 40);
    const pairs = Array.from({ length: size }, () => [next() < 0.4, Number(next().toFixed(digits))]);
    const low = pairs.filter(([urgent]) => !urgent).map(([, score]) => score).sort((a, b) => a - b);
    let wins = 0;
    for (const [urgent, score] of pairs) if (urgent) wins += low.filter((value) => value < score).length + low.filter((value) => value === score).length / 2;
    const count = pairs.filter(([urgent]) => urgent).length * low.length;
    assert.deepEqual(ordered(pairs), [wins, count], `ordered, round ${round}`);
    assert.deepEqual(grid(pairs).flat().length, count);
    if (count > 0) assert.ok(Math.abs(auc(pairs) - wins / count) < 1e-12 && Math.abs(auc(pairs) + auc(pairs.map(([urgent, score]) => [urgent, -score])) - 1) < 1e-12, `auc, round ${round}`);
    else assert.throws(() => auc(pairs), /no pair: every ticket is urgent, or none is/);
    const threshold = Number(next().toFixed(2));
    assert.equal(rightAt(pairs, threshold), pairs.filter(([urgent, score]) => urgent && score >= threshold).length + pairs.filter(([urgent, score]) => !urgent && score < threshold).length, `right at, round ${round}`);
    const tries = [...new Set(pairs.map(([, score]) => score))].sort((a, b) => a - b).map((value) => [value, rightAt(pairs, value)]);
    const most = Math.max(-1, ...tries.map(([, right]) => right));
    assert.deepEqual(bestThreshold(pairs), tries.length ? tries.find(([, right]) => right === most) : [null, -1], `best threshold, round ${round}`);
    const queued = pairs.map(([urgent, score], at) => [`q${at}`, ['x', 'y', 'z'][Math.floor(next() * 3)], urgent, score]);
    const each = ['x', 'y', 'z'].map((queue) => ordered(queued.filter((row) => row[1] === queue).map((row) => [row[2], row[3]])));
    assert.deepEqual([orderedQueues(queued, true), orderedQueues(queued, false)], [[each.reduce((sum, [won]) => sum + won, 0), each.reduce((sum, [, pairs_]) => sum + pairs_, 0)], [wins, count]], `queues, round ${round}`);
  }
  const a = scored(TICKETS, 2), b = scored(TICKETS, 3);
  assert.deepEqual([a[0], b[11], rightAt(a, 0.5), rightAt(b, 0.5), rightAt(a, 0), rightAt(a, 1.01), rightAt(b, 0.3), rightAt([[true, 0.5]], 0.5), ordered(a), ordered(b), ordered([[true, 0.3], [false, 0.3]]), ordered([[true, 0.3]]), auc([[true, 0.3], [false, 0.3], [false, 0.3]]),
    auc([[true, 0.9], [false, 0.1]]), ordered(a.map(([urgent, score]) => [urgent, score / 2])), ordered(a.map(([urgent, score]) => [urgent, score * score])), rightAt(a.map(([urgent, score]) => [urgent, score / 2]), 0.5), bestThreshold(a), bestThreshold(b), bestThreshold([]),
    strip(TICKETS, 2), strip([['a', true, 0.5], ['b', false, 0.5], ['c', true, 0.5]], 2), strip([], 2), several(1, 'tie', 'ties'), several(2, 'tie', 'ties'), two(0.828125), two(0.3), share([26.5, 32]), share([0, 0])],
    [[true, 0.9], [false, 0.05], 10, 8, 4, 8, 11, 1, [26.5, 32], [31, 32], [0.5, 1], [0, 0], 0.5, 1, [26.5, 32], [26.5, 32], 8, [0.55, 10], [0.3, 11], [null, -1], 'u u n u n n n u=n n=n n', 'u=n=u', '', '1 tie', '2 ties', '0.83', '0.30', '0.83', 'no pair']);
  // Other inputs, on which the words fall another way.
  const change = (name, column, value) => data.tickets.map((ticket) => (ticket[0] === name ? ticket.map((part, at) => (at === column ? value : part)) : ticket));
  const same = other({ tickets: data.tickets.map(([name, urgent, one]) => [name, urgent, one, one]) }), flip = other({ tickets: data.tickets.map(([name, urgent, one, two_]) => [name, urgent, two_, one]) }), low = other({ threshold: 0.3 });
  const perfect = other({ tickets: change('t05', 3, 0.28) }), noties = other({ tickets: change('t04', 2, 0.25) }), one = other({ practice: { tickets: data.practice.tickets.map(([name, queue, urgent, score]) => [name, 'all', urgent, score]) } });
  const lone = other({ practice: { tickets: data.practice.tickets.filter(([, , urgent]) => urgent) } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([same.words.includes('At 0.50, version A gets 10 of 12 tickets right and version B 10. Version B flags 4 tickets there. So the two look the same.'), same.words.includes('with 1 tie counted as half: 0.83. The two order the tickets equally well.'),
    results(end(same)).slice(0, 2).map((entry) => entry.text), flip.words.includes('So version B looks better.'), flip.words.includes('Version B has 26.5 of 32 pairs in the right order, with 1 tie counted as half: 0.83. Version A orders the tickets better, though it looked worse at 0.50.'),
    results(end(flip))[0].text, gridOf(end(flip), 'A').head],
    [true, true, ['at 0.50: A gets 10 of 12 tickets right and B 10, so the two look the same', 'by pairs: A 0.83, B 0.83; at its own threshold A gets 10 of 12 right, and B 10'], true, true, 'at 0.50: A gets 8 of 12 tickets right and B 10, so version B looks better', [['A: 31 of 32, 0.97', 716, 78, GREEN]]],
    'two versions with the same scores look the same and order the same; with the two columns changed over, every word about A and B changes over too');
  assert.deepEqual([low.words.includes('At 0.30, version A gets 7 of 12 tickets right and version B 11. Version B flags 5 tickets there. So version B looks better.'), low.words.includes('Version B orders the tickets better.'), low.words.includes('though it looked worse'),
    lineOf(end(low), 'B').texts.slice(-1), lineOf(drawn(8, low.of), 'A').texts.slice(-1), lineOf(drawn(8, low.of), 'A').urgent.filter((mark) => mark[2] === RED).length, lineOf(drawn(8, low.of), 'A').other.filter((mark) => mark[2] === RED).length],
    [true, true, false, [['11 of 12 right at 0.30', 484, 180, INK]], [['7 of 12 right at 0.30', 484, 108, INK]], 0, 5],
    'with the shipped threshold at 0.30 version B looks better at the threshold as well, and nothing is said about looking worse; version A then flags five tickets that are not urgent');
  assert.deepEqual([perfect.traced.versions.B.wins, perfect.words.includes('Version B has 32 of 32 pairs in the right order: 1.00.'), perfect.words.includes('and version B 12 at 0.30'), gridOf(end(perfect), 'B').cells.filter((cell) => cell[3] === RED).length,
    noties.traced.versions.A.wins, noties.words.includes('Version A has the urgent ticket higher in 26 of them: 0.81.'), noties.words.includes('tie'), gridOf(end(noties), 'A').cells.length, gridOf(end(noties), 'A').cells.filter((cell) => cell[2] === 7).length],
    [32, true, true, 0, 26, true, false, 32, 0], 'a version that orders every pair rightly has no red cell; without a tie no cell is in two halves and no tie is named');
  assert.deepEqual([one.traced.practice, one.words.includes('Every pair: 26 of 32, 0.81. Only pairs inside a queue: 26 of 32, 0.81.'), results(end(one))[2].text, lone.traced.practice.every, lone.words.includes('Every pair: 0 of 0, no pair. Only pairs inside a queue: 0 of 0, no pair.'), results(end(lone))[2].text],
    [{ tickets: one.given.practice.tickets, every: [26, 32], within: [26, 32] }, true, 'practice: every pair 0.81; only pairs inside a queue 0.81', [0, 0], true, 'practice: every pair no pair; only pairs inside a queue no pair'],
    'one queue for every ticket: the two counts are one; only urgent tickets: no pair, and no division by zero');
  const level = other({ threshold: 0.45 });
  assert.deepEqual([level.traced.versions.A.right, level.traced.versions.B.right, level.words.includes('At 0.45, version A gets 9 of 12 tickets right and version B 9. Version B flags 1 ticket there. So the two look the same.'),
    level.words.includes('Version B has 31 of 32 pairs in the right order: 0.97. Version B orders the tickets better.'), level.words.includes('equally well'), level.words.includes('though it looked worse'), results(end(level))[0].text],
    [9, 9, true, true, false, false, 'at 0.45: A gets 9 of 12 tickets right and B 9, so the two look the same'], 'two versions that are level at the threshold can still order the tickets differently, and the words say so');
  for (const some of [same, flip, low, perfect, noties, one, lone, level]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.threshold, data.tickets.length, data.tickets[3], data.tickets[4], data.practice.tickets.length], [0.5, 12, ['t04', true, 0.3, 0.3], ['t05', false, 0.6, 0.32], 12], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'pairsA', 'pairsB', 'own', 'order', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Here are 12 tickets, 4 of them urgent, each at its score: version A above and version B below. A ticket is flagged when its score reaches 0.50.',
    'At 0.50, version A gets 10 of 12 tickets right and version B 8. Version B flags nothing there: every one of its scores is lower. So version A looks better.',
    'Now take every pair of one urgent ticket and one that is not: 32 pairs. Version A has the urgent ticket higher in 26.5 of them, with 1 tie counted as half: 0.83.',
    'Version B has 31 of 32 pairs in the right order: 0.97. Version B orders the tickets better, though it looked worse at 0.50.', 'Version A gets 10 of 12 right at 0.55, and version B 11 at 0.30. The order of the scores decides what any threshold can reach.',
    'Highest score first, version A reads u u n u n n n u=n n=n n.', 'Every pair: 26 of 32, 0.81. Only pairs inside a queue: 8 of 12, 0.67.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['at the threshold 0.50: A gets 10 of 12 tickets right, B gets 8 of 12', 'by pairs: A has 26.5 of 32 pairs in the right order, 0.83', 'by pairs: B has 31.0 of 32 pairs in the right order, 0.97', 'at its own best threshold, 0.55: A gets 10 of 12 right',
    'at its own best threshold, 0.30: B gets 11 of 12 right', 'A, highest score first: u u n u n n n u=n n=n n', 'B, highest score first: u u u n u n n=n n n=n n\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'every pair: 26.0 of 32 in the right order, 0.81\nwithin a queue: 8.0 of 12 pairs in the right order, 0.67\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('at the threshold version A has two tickets wrong and version B four, because every score of B is lower', () => {
  const half = beatOf('start').start + 0.3 + 0.45;
  assert.deepEqual([scene(half).marks, lineOf(drawn(half), 'B').texts], [{ A: 5, B: 0 }, []]);
  sameLine(drawn(half), 'A', scene(half), 'the tickets of version A come one after another, and version B after them');
  const start = drawn(endOf('start'));
  sameLine(start, 'A', scene(endOf('start')), 'twelve tickets on the line of version A, and no ticket red yet');
  sameLine(start, 'B', scene(endOf('start')));
  assert.deepEqual([lineOf(start, 'A').urgent, lineOf(start, 'A').other.slice(0, 2), lineOf(start, 'A').other.slice(-3), lineOf(start, 'A').bars, lineOf(start, 'A').texts, lineOf(start, 'B').urgent.map((mark) => mark[0])],
    [[[430, 92, INK], [358, 92, INK], [304, 92, INK], [214, 92, INK]], [[323, 110, DIM], [269, 110, DIM]], [[179, 110, DIM], [179, 118, DIM], [143, 110, DIM]], [[110, 104, 360, 1, TRACK], [289, 82, 2, 40, INK]], [['version A', 28, 108, INK], ['0.50', 278, 78, DIM]],
      [268, 250, 232, 214]], 'the four urgent tickets of A stand at 0.90, 0.70, 0.55, and 0.30; two tickets with a score of 0.20 stand on top of each other; under B the four urgent tickets all stand left of the bar');
  const early = beatOf('shipped').start + 1.2;
  sameLine(drawn(early), 'A', scene(early), 'version A is counted first');
  assert.deepEqual([scene(early).counted.A, scene(early).counted.B, lineOf(drawn(early), 'A').texts.slice(-1), lineOf(drawn(early), 'B').texts.length, results(drawn(early)).length], [1, 0, [['10 of 12 right at 0.50', 484, 108, INK]], 2, 0]);
  const shipped = drawn(endOf('shipped'));
  sameLine(shipped, 'A', scene(endOf('shipped')));
  sameLine(shipped, 'B', scene(endOf('shipped')));
  assert.deepEqual([lineOf(shipped, 'A').urgent.map((mark) => mark[2]), lineOf(shipped, 'A').other.map((mark) => mark[2]).indexOf(RED), lineOf(shipped, 'B').urgent.map((mark) => mark[2]), lineOf(shipped, 'B').other.filter((mark) => mark[2] === RED).length,
    lineOf(shipped, 'B').texts.slice(-1), results(shipped).map((entry) => [entry.text, entry.color])],
    [[INK, INK, INK, RED], 0, [RED, RED, RED, RED], 0, [['8 of 12 right at 0.50', 484, 180, INK]], [['at 0.50: A gets 10 of 12 tickets right and B 8, so version A looks better', RED]]],
    'under version A the urgent ticket at 0.30 is missed and the ticket at 0.60 is a false alarm; under version B all four urgent tickets are missed');
  assert.deepEqual([LINE, 110 + 360 < 484, 484 + 22 * 6.3 * 1.1 < 716, 28 + 9 * 6.3 * 1.1 < 110, LINES.A + 6 + 8 + 6 < LINES.B - 26 - 12], [{ left: 110, wide: 360, A: 104, B: 176, note: 484 }, true, true, true, true]);
});

test('a grid has one cell for every pair: green when the urgent ticket is higher, red when it is lower, and half of each for a tie', () => {
  assert.deepEqual(gridOf(drawn(endOf('shipped')), 'A'), { cells: [], head: [] });
  const some = beatOf('pairsA').start + 0.4 + 1.2;
  assert.deepEqual([scene(some).cells, gridOf(drawn(some), 'A'), gridOf(drawn(some), 'B')], [{ A: 15, B: 0 }, wantedGrid('A', 15, false), { cells: [], head: [] }], 'the cells come one after another, row by row');
  const a = drawn(endOf('pairsA'));
  assert.deepEqual(gridOf(a, 'A'), wantedGrid('A', 32, true));
  assert.deepEqual([gridOf(a, 'A').cells.length, gridOf(a, 'A').cells.filter((cell) => cell[3] === RED).map((cell) => [cell[0], cell[1], cell[2]]), gridOf(a, 'A').cells.filter((cell) => cell[2] === 7), gridOf(a, 'A').head, gridOf(drawn(beatOf('pairsA').start + 3.1), 'A').head],
    [33, [[716, 110, 14], [716, 123, 14], [732, 123, 14], [748, 123, 14], [764, 123, 14], [787, 123, 7]], [[780, 123, 7, GREEN], [787, 123, 7, RED]], [['A: 26.5 of 32, 0.83', 716, 78, GREEN]], [['A: every pair', 716, 78, DIM]]],
    'five red cells and one cell in two halves: the urgent ticket at 0.55 is under one ticket, and the one at 0.30 is under four and level with a fifth');
  const b = drawn(endOf('pairsB'));
  assert.deepEqual(gridOf(b, 'B'), wantedGrid('B', 32, true));
  assert.deepEqual([gridOf(b, 'B').cells.filter((cell) => cell[3] === RED), gridOf(b, 'B').head, gridOf(b, 'A'), scene(beatOf('pairsB').start + 0.4 + 0.5).cells], [[[716, 195, 14, RED]], [['B: 31 of 32, 0.97', 716, 150, GREEN]], wantedGrid('A', 32, true), { A: 32, B: 7 }],
    'version B has one red cell: its urgent ticket at 0.30 is under the ticket at 0.32');
  assert.deepEqual([GRID, 716 + 8 * 16 < W, 716 + 19 * 6.3 * 1.1 < W, 84 + 4 * 13 < 150 - 10, 156 + 4 * 13 < 232 - 10], [{ left: 716, A: 84, B: 156, cell: 16, row: 13 }, true, true, true, true]);
});

test('each bar moves to the threshold that suits its version, and the order of the tickets and the practice variation follow', () => {
  const half = beatOf('own').start + 0.4 + 1.0;
  assert.deepEqual([fine(scene(half).thresholds.A), fine(scene(half).thresholds.B)], [0.531, 0.375]);
  sameLine(drawn(half), 'A', scene(half), 'on its way the bar of version A stands at 0.53');
  sameLine(drawn(half), 'B', scene(half), 'and the bar of version B between 0.40 and 0.35, where it has caught two of its urgent tickets');
  assert.deepEqual([lineOf(drawn(half), 'B').texts.slice(-1), lineOf(drawn(half), 'B').urgent.map((mark) => mark[2])], [[['10 of 12 right at 0.38', 484, 180, INK]], [INK, INK, RED, RED]]);
  const own = drawn(endOf('own'));
  sameLine(own, 'A', scene(endOf('own')));
  sameLine(own, 'B', scene(endOf('own')));
  assert.deepEqual([lineOf(own, 'A').texts.slice(1), lineOf(own, 'B').texts.slice(1), lineOf(own, 'B').urgent.map((mark) => mark[2]), lineOf(own, 'B').other.filter((mark) => mark[2] === RED), lineOf(own, 'A').bars[1], lineOf(own, 'B').bars[1],
    results(own).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('own').start + 2.8)).length],
    [[['0.55', 296, 78, DIM], ['10 of 12 right at 0.55', 484, 108, INK]], [['0.30', 206, 150, DIM], ['11 of 12 right at 0.30', 484, 180, INK]], [INK, INK, INK, INK], [[fine(xOf(0.32) - 3), 182, RED]], [307, 82, 2, 40, INK], [217, 154, 2, 40, INK],
      ['by pairs: A 0.83, B 0.97; at its own threshold A gets 10 of 12 right, and B 11', GREEN], 1], 'at 0.30 version B catches all four urgent tickets and has one false alarm, the ticket at 0.32');
  assert.deepEqual([onLine(drawn(endOf('own')), 232), onLine(drawn(endOf('order')), 232), onLine(drawn(endOf('order')), 250), onLine(drawn(endOf('order')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2],
    results(drawn(beatOf('practice').start + 2.4)).length, TEXT],
    [[], [['highest score first   A: u u n u n n n u=n n=n n   B: u u u n u n n=n n n=n n', 28, INK]], [['u urgent, n not, = one score: the pairs count this order and nothing else', 28, DIM]], [],
      [['practice: tickets in queues; every pair 26 of 32, only pairs inside a queue 8 of 12', 28, AMBER]], ['practice: every pair 0.81; only pairs inside a queue 0.67', AMBER], 2, { strips: 232, call: 364 }]);
});

test('the steps come in order: the tickets, the count at the threshold, the pairs of A, the pairs of B, the thresholds, the order, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.marks.A, now.marks.B, now.cells.A, now.cells.B].every((count) => Number.isInteger(count) && count >= 0) && now.marks.A <= 12 && now.marks.B <= 12 && now.cells.A <= 32 && now.cells.B <= 32, where);
    if (now.marks.B > 0) assert.equal(now.marks.A, 12, where);
    if (now.counted.A > 0) assert.equal(now.marks.B, 12, where);
    if (now.counted.B > 0) assert.equal(now.counted.A, 1, where);
    if (now.shippedLine > 0) assert.equal(now.counted.B, 1, where);
    if (now.cells.A > 0) assert.equal(now.shippedLine, 1, where);
    if (now.totals.A > 0) assert.equal(now.cells.A, 32, where);
    if (now.cells.B > 0) assert.equal(now.totals.A, 1, where);
    if (now.totals.B > 0) assert.equal(now.cells.B, 32, where);
    if (now.thresholds.A !== 0.5 || now.thresholds.B !== 0.5) assert.equal(now.totals.B, 1, where);
    if (now.ruleLine > 0) assert.deepEqual([now.thresholds.A, now.thresholds.B], [0.55, 0.3], where);
    if (now.strips > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.strips, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: both lines and both grids show what the fixture of the Python
  // run says for the parts that the scene counts, and each result stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    for (const name of ['A', 'B']) {
      sameLine(picture, name, now, where);
      assert.deepEqual(gridOf(picture, name), wantedGrid(name, now.cells[name], now.totals[name] > 0), where);
    }
    assert.deepEqual([onLine(picture, 232).length, onLine(picture, 250).length, onLine(picture, 364).length, results(picture).length],
      [now.strips > 0 ? 1 : 0, now.strips > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
  }
});

test('the final scene holds both lines at their own thresholds, both grids, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.marks.A, now.marks.B, now.counted.A, now.counted.B, now.shippedLine, now.cells.A, now.totals.A, now.cells.B, now.totals.B, now.ruleLine, now.strips, now.practice, now.practiceLine];
  assert.deepEqual([fields(end), end.thresholds], [[12, 12, 1, 1, 1, 32, 1, 32, 1, 1, 1, 1, 1], { A: 0.55, B: 0.3 }]);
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
  for (const text of ['two detectors on the same tickets: which one tells urgent from not?', 'every ticket at its score, a threshold, and every pair of an urgent ticket and one that is not', 'at 0.50: A gets 10 of 12 tickets right and B 8, so version A looks better',
    'by pairs: A 0.83, B 0.97; at its own threshold A gets 10 of 12 right, and B 11', 'practice: every pair 0.81; only pairs inside a queue 0.67', 'urgent', 'not urgent', 'a pair in the right order', 'wrong: a pair, or a ticket at its threshold', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 443, 8, 8, INK], [104, 445, 6, 6, DIM], [214, 444, 18, 6, GREEN], [432, 444, 18, 6, RED], [778, 444, 18, 6, AMBER]], [['urgent', 44, DIM], ['not urgent', 117, DIM], ['a pair in the right order', 239, DIM], ['wrong: a pair, or a ticket at its threshold', 457, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 457 + 43 * 6.3 * 1.1 < 778, 239 + 25 * 6.3 * 1.1 < 432, 117 + 10 * 6.3 * 1.1 < 214, 44 + 6 * 6.3 * 1.1 < 104],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
