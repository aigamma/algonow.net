// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, leastOfAll, twoAtRandom, lessBusy, asShipped, byTheRule, loads, told, practiceRule, generator, several, either, idle, xOfColumn, yOfBox, X_NOTE, HALF, STACK, W, H,
  COME, FALL, ABOVE } from '../scenarios/send-a-request-to-the-less-busy-of-two-replicas/visuals/twoChoicesModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/send-a-request-to-the-less-busy-of-two-replicas/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('burst.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const NAMES = ['r1', 'r2', 'r3', 'r4'];
const DRAWN = [['r2', 'r1'], ['r3', 'r1'], ['r3', 'r2'], ['r1', 'r3'], ['r1', 'r3'], ['r1', 'r2'], ['r2', 'r4'], ['r1', 'r2']];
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// Places in the picture, worked out here. The half as shipped begins at 42 and the half of the rule at 482. The
// columns of a half stand 92 apart, and a column is 64 wide. The line that the boxes stand on is at 300; a box is
// 16 high and the boxes of a column are 18 apart, so the lowest begins at 282. The number of a request stands in
// the middle of its box, 12 under its top. The name of a replica stands at 316, and the bar under a drawn one at 321.
const xOf = (half, column) => half + column * 92;
const yOf = (place) => 300 - (place + 1) * 18;
// The boxes of one half, column by column: the requests of the report in gray, and on them the requests of the
// burst that went to the replica so far, in the color of the half. With them, the numbers in the boxes of the burst.
function wanted(half, sends, upTo, color, columns, report = data.report, names = NAMES) {
  const boxes = [], numbers = [];
  names.slice(0, columns).forEach((name, column) => {
    let place = 0;
    for (let count = 0; count < report[name]; count += 1) { boxes.push([xOf(half, column), yOf(place), TRACK]); place += 1; }
    sends.slice(0, upTo).forEach((to, at) => {
      if (to !== name) return;
      boxes.push([xOf(half, column), yOf(place), color]);
      numbers.push([String(at + 1), xOf(half, column) + 32, yOf(place) + 12, BG]);
      place += 1;
    });
  });
  return { boxes, numbers };
}
const inHalf = (half) => (entry) => entry.x >= half && entry.x < half + 400;
const boxesOf = (picture, half) => picture.rects.filter((rect) => rect.w === 64 && rect.h === 16 && inHalf(half)(rect)).map((rect) => [rect.x, rect.y, rect.color]);
const numbersOf = (picture, half) => picture.written.filter((entry) => entry.align === 'center' && entry.color === BG && inHalf(half)(entry)).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const namesOf = (picture) => picture.written.filter((entry) => entry.y === 316).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const wantedNames = (columns, names = NAMES) => [42, 482].flatMap((half) => names.slice(0, columns).map((name, column) => [name, xOf(half, column) + 32, INK, 'center']));
const linesOf = (picture) => picture.rects.filter((rect) => rect.h === 1).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.h === 3 && rect.w === 64).map((rect) => [rect.x, rect.y, rect.color]);
// The bars under the two replicas that were drawn for the latest request of the rule.
const wantedMarks = (count, pairs = DRAWN, names = NAMES) => (count > 0 ? pairs[count - 1].filter((name) => names.includes(name)).map((name) => [xOf(482, names.indexOf(name)), 321, INK]) : []);
// The numbers over the columns: what a replica holds, 6 over the top of its highest box.
const countsOf = (picture) => picture.written.filter((entry) => entry.align === 'center' && entry.color === INK && entry.y < 300 && entry.y > 100).map((entry) => [entry.text, entry.x, entry.y]);
const wantedCounts = (half, held, names = NAMES) => names.map((name, column) => [String(held[name]), xOf(half, column) + 32, 300 - Math.min(held[name], 9) * 18 - 6]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The picks worked out another way: the second of a pair by its place among all the names, stepping over the first.
function straightPair(names, one, two) {
  const first = Math.floor(one * names.length);
  if (names.length === 1) return [names[0], names[0]];
  const place = Math.floor(two * (names.length - 1));
  return [names[first], names[place < first ? place : place + 1]];
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.report, trace.burst, trace.shipped.sends, trace.shipped.loads, trace.shipped.busiest, trace.rule.drawn, trace.rule.sends, trace.rule.loads, trace.rule.busiest, trace.practice.shipped.sends, trace.practice.answer.sends,
    trace.practice.answer.loads, trace.practice.answer.busiest, data.draws.length, data.seed],
    [{ r1: 2, r2: 0, r3: 3, r4: 1 }, 8, Array(8).fill('r2'), { r1: 2, r2: 8, r3: 3, r4: 1 }, 8, DRAWN, ['r2', 'r1', 'r2', 'r1', 'r1', 'r2', 'r2', 'r2'], { r1: 5, r2: 5, r3: 3, r4: 1 }, 5, ['r2', 'r1', 'r2', 'r1', 'r1', 'r2', 'r2', 'r2'],
      ['r2', 'r1', 'r2', 'r1', 'r3', 'r2', 'r4', 'r2'], { r1: 4, r2: 4, r3: 4, r4: 2 }, 4, 16, 7]);
  // The parts of the port on seeded reports, against picks worked out another way.
  const next = seeded(1461);
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const names = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].slice(0, 1 + Math.floor(next() * 6));
    const report = Object.fromEntries(names.map((name) => [name, Math.floor(next() * 4)]));
    const burst = Math.floor(next() * 10);
    const draws = Array.from({ length: 2 * burst + 2 }, () => next());
    const kept = JSON.stringify(report);
    // As shipped: the first replica with the fewest requests, for every request.
    const least = names.slice().sort((one, two) => report[one] - report[two] || names.indexOf(one) - names.indexOf(two))[0];
    assert.deepEqual([leastOfAll(report), asShipped(report, burst)], [least, Array(burst).fill(least)], where);
    // By the rule: the pairs from the numbers two by two (one number for a replica that is alone), and the less busy of each.
    const pairs = [], sends = [], counted = [], sent = Object.fromEntries(names.map((name) => [name, 0]));
    let at = 0;
    for (let count = 0; count < burst; count += 1) {
      const pair = straightPair(names, draws[at], draws[at + 1]);
      at += names.length === 1 ? 1 : 2;
      pairs.push(pair);
      sends.push(report[pair[1]] < report[pair[0]] ? pair[1] : pair[0]);
      const target = report[pair[1]] + sent[pair[1]] < report[pair[0]] + sent[pair[0]] ? pair[1] : pair[0];
      sent[target] += 1;
      counted.push(target);
    }
    const ruled = byTheRule(report, burst, generator(draws));
    assert.deepEqual([ruled.drawn, ruled.sends, practiceRule(report, burst, generator(draws), 'shipped'), practiceRule(report, burst, generator(draws), 'answer'), JSON.stringify(report)], [pairs, sends, sends, counted, kept], where);
    const held = loads(report, sends);
    assert.deepEqual([names.map((name) => held[name]), Object.values(held).reduce((sum, value) => sum + value, 0), JSON.stringify(report)],
      [names.map((name) => report[name] + sends.filter((to) => to === name).length), Object.values(report).reduce((sum, value) => sum + value, 0) + burst, kept], where);
  }
  const numbers = generator([0.1, 0.2, 0.3]);
  assert.deepEqual([[numbers(), numbers(), numbers(), numbers(), numbers()], twoAtRandom(NAMES, generator([0.0, 0.0])), twoAtRandom(NAMES, generator([0.3, 0.34])), twoAtRandom(NAMES, generator([0.99, 0.99])), twoAtRandom(['a'], generator([0.7])),
    lessBusy({ a: 1, b: 1 }, 'a', 'b'), lessBusy({ a: 1, b: 1 }, 'b', 'a'), lessBusy({ a: 2, b: 1 }, 'a', 'b'), lessBusy({ a: 2, b: 1 }, 'b', 'a'), leastOfAll({ c: 0, b: 0 }), leastOfAll({ a: 5 }), told({ b: 1, a: 12 }), told({}),
    several(1, 'request', 'requests'), several(0, 'request', 'requests'), either(['a']), either(['a', 'b']), either(['a', 'b', 'c']), idle(trace, trace.rule.sends), idle(trace, trace.shipped.sends),
    xOfColumn(42, 0), xOfColumn(482, 3), yOfBox(0), yOfBox(8)],
    [[0.1, 0.2, 0.3, 0.1, 0.2], ['r1', 'r2'], ['r2', 'r3'], ['r4', 'r3'], ['a', 'a'], 'a', 'b', 'b', 'b', 'c', 'a', 'a 12, b 1', '', '1 request', '0 requests', 'a', 'a or b', 'a, b, or c', ['r3', 'r4'], ['r1', 'r3', 'r4'],
      42, 758, 282, 138]);
  // Other inputs, on which the words fall another way.
  const none = other({ burst: 0 }), one = other({ burst: 1 }), two = other({ report: { r1: 1, r2: 0 } }), alone = other({ report: { r1: 3 }, burst: 2 }), even = other({ report: { r1: 1, r2: 1, r3: 1, r4: 1 } }), unlucky = other({ draws: [0.3, 0.0] }),
    six = other({ report: { r1: 2, r2: 0, r3: 3, r4: 1, r5: 4, r6: 2 } }), big = other({ burst: 14, draws: [...data.draws, ...data.draws] }),
    spread = other({ draws: [0.0, 0.9, 0.3, 0.9, 0.6, 0.9, 0.9, 0.0, 0.0, 0.4, 0.3, 0.4, 0.6, 0.0, 0.9, 0.4] });
  const end = (given) => drawn(999, given.of);
  assert.deepEqual([none.words.includes('Then 0 requests come in before the next report.'), none.words.includes('Here no request comes in.'), none.words.includes('Now r2 gets 0 of the 0 requests. The busiest replica holds 3.'),
    none.words.includes('No request went to r1, r2, r3, or r4. What the rule does is to keep one replica from getting everything.'), boxesOf(end(none), 42), boxesOf(end(none), 482), numbersOf(end(none), 42), marksOf(end(none)), onLine(end(none), 338),
    end(none).written[0].text, results(end(none)).map((entry) => entry.text).slice(0, 2), countsOf(end(none))],
    [true, true, true, true, wanted(42, [], 0, RED, 4).boxes, wanted(482, [], 0, GREEN, 4).boxes, [], [], [], '0 requests and a report that is old: the busiest replica holds 3 as shipped, and 3 with the rule',
      ['as shipped: 0 requests go to r2; the busiest replica holds 3', 'with the rule: r2 gets 0 of the 0 requests; the busiest replica holds 3'], [...wantedCounts(42, data.report), ...wantedCounts(482, data.report)]],
    'with no request both halves show the report, and a column with no box has a 0 over its line');
  assert.deepEqual([one.words.includes('Then 1 request comes in before the next report.'), one.words.includes('so the request goes to r2.'), one.words.includes('the less busy: r2 or r1 to r2. Here every request drew r2, so it gets all of them again.'),
    one.words.includes('With these draws the rule did not spread the burst.'), end(one).written[0].text, results(end(one)).map((entry) => entry.text).slice(0, 2), onLine(end(one), 338)],
    [true, true, true, true, '1 request and a report that is old: the busiest replica holds 3 as shipped, and 3 with the rule', ['as shipped: 1 request goes to r2; the busiest replica holds 3', 'with the rule: r2 gets 1 of the 1 request; the busiest replica holds 3'],
      [['request 1: the least busy of the report, r2', 42, DIM], ['request 1: r2 or r1, to r2', 482, DIM]]],
    'one request is not plural');
  assert.deepEqual([two.traced.rule.sends, two.traced.shipped.sends, two.words.includes('Here every request drew r2, so it gets all of them again. The busiest replica holds 8.'), two.words.includes('No request went to r1. With these draws the rule did not spread the burst.'),
    two.traced.practice.answer.loads, namesOf(end(two)), boxesOf(end(two), 482).length, alone.traced.rule.drawn, alone.words.includes('Here r1 is alone, so there is nothing to pick.'), alone.words.includes('After the burst r1 holds 5 requests. The busiest replica holds 5.'),
    alone.words.includes('The report is as old as it was, and the rule does not make it true. With these draws the rule did not spread the burst.'), onLine(end(alone), 338), marksOf(end(alone)), namesOf(end(alone))],
    [Array(8).fill('r2'), Array(8).fill('r2'), true, true, { r1: 5, r2: 4 }, wantedNames(2, ['r1', 'r2']), 9, [['r1', 'r1'], ['r1', 'r1']], true, true, true,
      [['request 2: the least busy of the report, r1', 42, DIM], ['request 2: r1, which is alone', 482, DIM]], [[482, 321, INK], [482, 321, INK]], wantedNames(1, ['r1'])],
    'with two replicas both are drawn for every request, and the rule sends what shipped sends; a replica that is alone gets every request');
  assert.deepEqual([even.traced.shipped.sends, even.traced.rule.sends, even.words.includes('so all 8 go to r1.'), even.words.includes('Now r1 gets 4 of the 8 requests. The busiest replica holds 5.'), even.words.includes('No request went to r4. What the rule does'),
    unlucky.traced.rule.drawn.every((pair) => pair.join() === 'r2,r1'), unlucky.traced.rule.busiest, unlucky.words.includes('No request went to r1, r3, or r4. With these draws the rule did not spread the burst.'),
    spread.traced.rule.loads, spread.words.includes('Now r2 gets 3 of the 8 requests. The busiest replica holds 4.'), spread.words.includes('No request went to r3. What the rule does')],
    [Array(8).fill('r1'), ['r2', 'r3', 'r3', 'r1', 'r1', 'r1', 'r2', 'r1'], true, true, true, true, 8, true, { r1: 4, r2: 3, r3: 3, r4: 4 }, true, true],
    'with as many requests everywhere in the report the first replica gets all as shipped, and the first of each pair by the rule; when every draw falls on one pair the rule does not spread the burst, and the words say so');
  assert.deepEqual([end(six).written[1].text, namesOf(end(six)), linesOf(end(six)).length, six.traced.rule.drawn[6], marksOf(drawn(beatOf('rule').start + 0.4 + 3.2 * 6.5 / 8, six.of)), marksOf(end(six)), six.words.includes('No request went to r3 or r5.'),
    boxesOf(end(big), 42).filter((box) => box[0] === 134).length, end(big).written.filter((entry) => entry.text.startsWith('+')).map((entry) => [entry.text, entry.x, entry.y, entry.color]), countsOf(end(big)).slice(0, 4), big.traced.shipped.loads.r2,
    end(big).written[0].text, onLine(end(big), 338).map((row) => row[0])],
    ['a column for each replica: a gray box is a request of the report, and a box with a number one of the burst (4 of 6 replicas)', wantedNames(4), 8, ['r3', 'r6'], [[xOf(482, 2), 321, INK]], [[xOf(482, 0), 321, INK], [xOf(482, 2), 321, INK]], true,
      9, [['+5', 201, yOf(8) + 12, DIM]], [['2', 74, 258], ['14', 166, yOf(8) - 6], ['3', 258, 240], ['1', 350, 276]], 14, '14 requests and a report that is old: the busiest replica holds 14 as shipped, and 8 with the rule',
      ['request 14: the least busy of the report, r2', 'request 14: r1 or r2, to r2']],
    'with six replicas four columns are drawn and the line under the heading says so, and a drawn replica that has no column has no bar; a column of fourteen boxes shows nine and a count of the five others');
  // Two requests; nine requests, which a column has room for; and how many numbers a pair takes from the generator.
  const pair = other({ burst: 2 }), nine = other({ burst: 9, draws: [...data.draws, ...data.draws] });
  let asked = 0;
  const counting = () => { asked += 1; return 0.7; };
  const lone = [twoAtRandom(['a'], counting), asked];
  asked = 0;
  const both = [twoAtRandom(['a', 'b'], counting), asked];
  assert.deepEqual([lone, both, pair.words.includes('so all 2 go to r2.'), pair.words.includes('the less busy: r2 or r1 to r2, r3 or r1 to r1. Now r2 gets 1 of the 2 requests.'),
    two.words.includes('After the burst r2 holds 8 requests, and the other holds what the report said. The busiest replica holds 8.'), two.words.includes('the less busy: r1 or r2 to r2, r2 or r1 to r2, and so on.'),
    alone.words.includes('and the other'), six.of(999).report, two.of(999).report, alone.of(999).report, nine.traced.shipped.loads.r2, end(nine).written.filter((entry) => entry.text.startsWith('+')).length,
    countsOf(end(nine))[1], boxesOf(end(nine), 42).filter((box) => box[0] === 134).length],
    [[['a', 'a'], 1], [['b', 'a'], 2], true, true, true, true, false, 4, 2, 1, 9, 0, ['9', 166, yOf(8) - 6], 9],
    'one number is drawn for a replica that is alone and two for a pair; two requests are all 2, with no and so on; with two replicas the other one is told as one; a column of nine boxes has no count of more');
  for (const given of [none, one, two, alone, even, unlucky, six, big, spread, pair, nine]) {
    assert.ok(!/undefined|null|NaN/.test(given.words), given.words);
    for (let t = 0; t <= given.line.duration; t += 0.7) assert.ok(drawn(t, given.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.report, data.burst, data.draws.length, data.draws.every((number) => number >= 0 && number < 1)], [{ r1: 2, r2: 0, r3: 3, r4: 1 }, 8, 16, true], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'herd', 'rule', 'result', 'old', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's balancers share one report of the loads, written every few seconds. It says: r1 2, r2 0, r3 3, r4 1. Then 8 requests come in before the next report.",
    'As shipped, a request goes to the replica that the report calls the least busy. The report does not change, so all 8 go to r2.',
    'After the burst r2 holds 8 requests, and the others hold what the report said. The busiest replica holds 8.',
    'With the rule, two replicas are picked at random for each request, and it goes to the one that the report calls the less busy: r2 or r1 to r2, r3 or r1 to r1, and so on.',
    'Now r2 gets 5 of the 8 requests. The busiest replica holds 5.',
    'The report is as old as it was, and the rule does not make it true. No request went to r3 or r4. What the rule does is to keep one replica from getting everything.',
    'Practice variation: a balancer knows what it has sent since the report. Count that on top of the report: then the busiest replica holds 4, where it held 5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['the report, written a moment ago: r1 2, r2 0, r3 3, r4 1\nthen 8 requests come in before the next report\n\n',
    'as shipped, every request goes to the least busy replica of the report\n  all 8 go to r2\n  after the burst: r1 2, r2 8, r3 3, r4 1; the busiest holds 8\n',
    'with the rule, a request goes to the less busy of two replicas picked at random\n  request 1: r2 or r1, to r2\n  request 2: r3 or r1, to r1\n  request 3: r3 or r2, to r2\n  request 4: r1 or r3, to r1\n  request 5: r1 or r3, to r1\n',
    '  request 6: r1 or r2, to r2\n  request 7: r2 or r4, to r2\n  request 8: r1 or r2, to r2\n  after the burst: r1 5, r2 5, r3 3, r4 1; the busiest holds 5\nOK\n'])
    assert.ok(output.includes(printed), printed);
  assert.ok(practiceOutput.endsWith('request 7: r2 or r4, to r4\nrequest 8: r1 or r2, to r2\nafter the burst: r1 4, r2 4, r3 4, r4 2; the busiest holds 4\nOK\n'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the columns of the report come in, and as shipped the eight requests stack on one replica', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['8 requests and a report that is old: the busiest replica holds 8 as shipped, and 5 with the rule', 28, 30, INK], ['a column for each replica: a gray box is a request of the report, and a box with a number one of the burst', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.2);
  assert.deepEqual([scene(beatOf('start').start + 1.2).report, namesOf(some), boxesOf(some, 42), boxesOf(some, 482), onLine(some, 76), linesOf(some)],
    [2, wantedNames(2), [[42, 282, TRACK], [42, 264, TRACK]], [[482, 282, TRACK], [482, 264, TRACK]], [['as shipped', 42, INK], ['with the rule', 482, INK]], [[42, 300, 64, DIM], [134, 300, 64, DIM], [482, 300, 64, DIM], [574, 300, 64, DIM]]],
    'the columns come in one after another in both halves: r1 with its two requests, and r2 with none');
  const start = drawn(endOf('start'));
  assert.deepEqual([namesOf(start), boxesOf(start, 42), boxesOf(start, 482), boxesOf(start, 42).length, numbersOf(start, 42), marksOf(start), onLine(start, 338), countsOf(start), results(start).length],
    [wantedNames(4), wanted(42, [], 0, RED, 4).boxes, wanted(482, [], 0, GREEN, 4).boxes, 6, [], [], [], [], 0], 'the report: six gray boxes in each half, two for r1, none for r2, three for r3, and one for r4');
  const part = drawn(beatOf('shipped').start + 1.6);
  assert.deepEqual([scene(beatOf('shipped').start + 1.6).shipped, boxesOf(part, 42), numbersOf(part, 42), onLine(part, 338), boxesOf(part, 482)],
    [4, wanted(42, expected.shipped.sends, 4, RED, 4).boxes, [['1', 166, 294, BG], ['2', 166, 276, BG], ['3', 166, 258, BG], ['4', 166, 240, BG]], [['request 4: the least busy of the report, r2', 42, DIM]], wanted(482, [], 0, GREEN, 4).boxes],
    'the requests stack on r2 one after another, each with its number');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([boxesOf(shipped, 42), boxesOf(shipped, 42).filter((box) => box[2] === RED), numbersOf(shipped, 42).map((row) => row[0]), onLine(shipped, 338), results(shipped).length, X_NOTE, HALF, STACK],
    [wanted(42, expected.shipped.sends, 8, RED, 4).boxes, [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [134, yOf(place), RED]), ['1', '2', '3', '4', '5', '6', '7', '8'], [['request 8: the least busy of the report, r2', 42, DIM]], 0, 28,
      { shipped: 42, rule: 482, head: 76, line: 338 }, { pitch: 92, wide: 64, base: 300, high: 16, step: 18, most: 4, tall: 9, name: 316, mark: 321 }],
    'eight red boxes on r2, from the line up');
  const herd = drawn(endOf('herd'));
  assert.deepEqual([results(herd).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('herd').start + 0.4)).length, boxesOf(herd, 482), countsOf(herd)],
    [[['as shipped: 8 requests go to r2; the busiest replica holds 8', RED]], 0, wanted(482, [], 0, GREEN, 4).boxes, []]);
  assert.deepEqual([42 + 3 * 92 + 64 < 482 - 20, 482 + 3 * 92 + 64 < W, yOf(8) - 6 - 9 > 76, 316 + 5 < 338 - 9, 321 + 3 < 338 - 9, 300 + 1 < 316 - 9, 2 * 6.3 * 1.1 < 64, 338 + 3 < 364 - 9], [true, true, true, true, true, true, true, true],
    'four columns of a half end before the next half, nine boxes and the number over them stay under the heads, and the names, the bars, and the lines under them do not touch');
});

test('with the rule a bar marks the two replicas drawn for a request, and its box goes on the less busy of the two', () => {
  const first = drawn(beatOf('rule').start + 0.5);
  assert.deepEqual([scene(beatOf('rule').start + 0.5).ruled, boxesOf(first, 482), numbersOf(first, 482), marksOf(first), onLine(first, 338)[1]],
    [1, wanted(482, expected.rule.sends, 1, GREEN, 4).boxes, [['1', 606, 294, BG]], [[574, 321, INK], [482, 321, INK]], ['request 1: r2 or r1, to r2', 482, DIM]],
    'for the first request r2 and r1 are drawn, and it goes to r2, which has no request in the report');
  const part = drawn(beatOf('rule').start + 2.1);
  assert.deepEqual([scene(beatOf('rule').start + 2.1).ruled, boxesOf(part, 482), numbersOf(part, 482), marksOf(part), onLine(part, 338)[1], boxesOf(part, 42)],
    [5, wanted(482, expected.rule.sends, 5, GREEN, 4).boxes, wanted(482, expected.rule.sends, 5, GREEN, 4).numbers, [[482, 321, INK], [666, 321, INK]], ['request 5: r1 or r3, to r1', 482, DIM], wanted(42, expected.shipped.sends, 8, RED, 4).boxes]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([boxesOf(rule, 482), numbersOf(rule, 482), boxesOf(rule, 482).filter((box) => box[2] === GREEN).length, numbersOf(rule, 482).filter((row) => row[1] === 514).map((row) => row[0]), numbersOf(rule, 482).filter((row) => row[1] === 606).map((row) => row[0]),
    boxesOf(rule, 482).filter((box) => box[0] === 666 || box[0] === 758).every((box) => box[2] === TRACK), marksOf(rule), onLine(rule, 338), results(rule).length],
    [wanted(482, expected.rule.sends, 8, GREEN, 4).boxes, wanted(482, expected.rule.sends, 8, GREEN, 4).numbers, 8, ['2', '4', '5'], ['1', '3', '6', '7', '8'], true, [[482, 321, INK], [574, 321, INK]],
      [['request 8: the least busy of the report, r2', 42, DIM], ['request 8: r1 or r2, to r2', 482, DIM]], 1],
    'requests 2, 4, and 5 stand on r1 and requests 1, 3, 6, 7, and 8 on r2; r3 and r4 keep the boxes of the report');
  const result = drawn(endOf('result'));
  assert.deepEqual([results(result).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('result').start + 0.4)).length, countsOf(result)],
    [[['as shipped: 8 requests go to r2; the busiest replica holds 8', RED], ['with the rule: r2 gets 5 of the 8 requests; the busiest replica holds 5', GREEN]], 1, []]);
  const old = drawn(endOf('old'));
  assert.deepEqual([countsOf(old), countsOf(drawn(beatOf('old').start + 0.4)), countsOf(old).map((row) => row[0])],
    [[...wantedCounts(42, expected.shipped.loads), ...wantedCounts(482, expected.rule.loads)], [], ['2', '8', '3', '1', '5', '5', '3', '1']],
    'a number over every column: 2, 8, 3, and 1 as shipped, and 5, 5, 3, and 1 with the rule');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('old')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length],
    [[], [['practice: count what the balancer has sent since the report on top of the report', 28, AMBER]], ['practice: with the sends of the balancer counted, the busiest replica holds 4', AMBER], 2]);
});

test('the steps come in order: the report, the burst as shipped, its result, the burst with the rule, its result, the numbers, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.report, now.shipped, now.ruled].every(Number.isInteger) && now.report >= 0 && now.report <= 4 && now.shipped >= 0 && now.shipped <= 8 && now.ruled >= 0 && now.ruled <= 8, where);
    if (now.shipped > 0) assert.equal(now.report, 4, where);
    if (now.shippedLine > 0) assert.equal(now.shipped, 8, where);
    if (now.ruled > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruled, 8, where);
    if (now.counts > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.counts, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).report, scene(beatOf('start').start + 0.5).report, scene(beatOf('shipped').start + 0.3).shipped, scene(beatOf('shipped').start + 0.5).shipped, scene(beatOf('rule').start + 0.3).ruled,
    scene(beatOf('rule').start + 0.5).ruled], [0, 1, 0, 1, 0, 1], 'the first column and the first request are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the columns that have come in, on them the requests of the
  // burst that the scene has reached, the bars of the latest request of the rule, and each line of text with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const left = wanted(42, expected.shipped.sends, now.shipped, RED, now.report), right = wanted(482, expected.rule.sends, now.ruled, GREEN, now.report);
    assert.deepEqual([boxesOf(picture, 42), numbersOf(picture, 42), boxesOf(picture, 482), numbersOf(picture, 482), namesOf(picture), linesOf(picture).length, marksOf(picture)],
      [left.boxes, left.numbers, right.boxes, right.numbers, wantedNames(now.report), 2 * now.report, wantedMarks(now.ruled)], where);
    assert.deepEqual([onLine(picture, 76).length, onLine(picture, 338), countsOf(picture).length, onLine(picture, 364).length, results(picture).length],
      [now.report > 0 ? 2 : 0, [...(now.shipped > 0 ? [[`request ${now.shipped}: the least busy of the report, r2`, 42, DIM]] : []),
        ...(now.ruled > 0 ? [[`request ${now.ruled}: ${DRAWN[now.ruled - 1][0]} or ${DRAWN[now.ruled - 1][1]}, to ${expected.rule.sends[now.ruled - 1]}`, 482, DIM]] : [])],
        now.counts > 0 ? 8 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && !entry.text.startsWith('+')), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both halves, the numbers over the columns, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.report, now.shipped, now.shippedLine, now.ruled, now.ruleLine, now.counts, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [4, 8, 1, 8, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['8 requests and a report that is old: the busiest replica holds 8 as shipped, and 5 with the rule', 'a column for each replica: a gray box is a request of the report, and a box with a number one of the burst', 'as shipped',
    'with the rule', 'r1', 'r4', 'request 8: the least busy of the report, r2', 'request 8: r1 or r2, to r2', 'practice: count what the balancer has sent since the report on top of the report',
    'as shipped: 8 requests go to r2; the busiest replica holds 8', 'with the rule: r2 gets 5 of the 8 requests; the busiest replica holds 5', 'practice: with the sends of the balancer counted, the busiest replica holds 4', 'held by the report',
    'sent as shipped', 'sent by the rule', 'the two that were drawn', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  const left = wanted(42, expected.shipped.sends, 8, RED, 4), right = wanted(482, expected.rule.sends, 8, GREEN, 4);
  // Every text of the last frame: the heading and the line under it, two heads, eight names, sixteen numbers in boxes, eight numbers over columns, two lines under the halves, the practice line, three results, and five labels of the key.
  assert.deepEqual([last.written.length, 2 + 2 + 8 + 16 + 8 + 2 + 1 + 3 + 5, last.rects.length, 8 + 28 + 2 + 5], [47, 47, 43, 43]);
  assert.deepEqual([boxesOf(last, 42), numbersOf(last, 42), boxesOf(last, 482), numbersOf(last, 482), namesOf(last), marksOf(last), countsOf(last), onLine(last, 76)],
    [left.boxes, left.numbers, right.boxes, right.numbers, wantedNames(4), [[482, 321, INK], [574, 321, INK]], [...wantedCounts(42, expected.shipped.loads), ...wantedCounts(482, expected.rule.loads)], [['as shipped', 42, INK], ['with the rule', 482, INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [200, 442, 16, 10, RED], [350, 442, 16, 10, GREEN], [508, 446, 24, 3, INK], [778, 444, 18, 6, AMBER]],
      [['held by the report', 52, DIM], ['sent as shipped', 223, DIM], ['sent by the rule', 373, DIM], ['the two that were drawn', 540, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 540 + 23 * 6.3 * 1.1 < 778, 373 + 16 * 6.3 * 1.1 < 508,
    223 + 15 * 6.3 * 1.1 < 350, 52 + 18 * 6.3 * 1.1 < 200], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + local;
// Every 0.02 s of a step, and its very last moment: the picture in motion and the picture at rest.
const momentsIn = (beat, of = scene) => {
  const out = [];
  const add = (t) => out.push([t, movingAt(t, of), restingAt(t, of)]);
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) add(t);
  add(beat.start + beat.duration - 1e-6);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item !== undefined);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A text that rises DROP px into its place at `y` as it fades in, in `soon` seconds. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A value that goes one way from `from` to `to` in `soon` seconds, eased (a width that grows, a place that glides).
// An eased run barely moves in its first 0.02 s: the first moment at which it is drawn is within 1 px of its start.
// Gives when it started.
const goes = (items, from, to, what, soon) => {
  const values = items.map(([, value]) => value), sign = to >= from ? 1 : -1;
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => sign * value), what);
  assert.ok(Math.abs(values[0] - from) < 1 && within(values.at(-1), to) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} goes from ${from} to ${to}, not from ${values[0]}`);
  return eased(items, values.map((value) => sign * value), sign * to, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// Whatever does not move in a step is drawn as at rest: every text, box and path for which `moves` is false.
const still = (moments, moves = () => false) => {
  const kept = (picture) => JSON.stringify(['texts', 'rects', 'strokes', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving), kept(rest), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
const isRing = (item, kind) => kind === 'paths' && item.kind === 'stroke';
// The ring drawn around [x, y, w, h], if one is: a ring with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as have come and are not yet gone.
const ringsOn = (moments, expected_, start, what) => {
  for (const [[x, y, w, h], local, color] of expected_) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected_.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.filter((item) => item.kind === 'stroke').length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a step, worked out apart from the model from the report and the requests of the trace. A column of a
// half is ringed from the top of its highest box (or of the count over it) to under its name, and a box 2 px out: red
// on the replica that the report calls the least busy, as shipped, 1.2 seconds into the step of the herd; green on it
// with the rule, 1.2 seconds into the step of the result; white on each replica with a column that the rule sends
// nothing to, with its count, the k-th of n at 1.4 + k / n seconds into the step of the old report; and amber on the
// box of each request that the balancer of the practice sends to another replica, the k-th of n drawn at 1 + 1.5 k / n
// seconds into the practice.
const ringsOf = (traced, kind) => {
  const { report, shipped, rule, practice } = traced, order = Object.keys(report), shown = order.slice().sort().slice(0, 4);
  const least = order.slice().sort((one, two) => report[one] - report[two] || order.indexOf(one) - order.indexOf(two))[0];
  const column = (half, name, held, counted) => { const top = 300 - Math.min(held, 9) * 18 - (counted ? 18 : 0); return [xOf(half, shown.indexOf(name)) - 2, top - 2, 68, 322 - top]; };
  if (kind === 'herd' && shown.includes(least)) return [[column(42, least, shipped.loads[least], false), 1.2, RED]];
  if (kind === 'result' && shown.includes(least)) return [[column(482, least, rule.loads[least], false), 1.2, GREEN]];
  if (kind === 'old') {
    const unsent = shown.filter((name) => !rule.sends.includes(name));
    return unsent.map((name, k) => [column(482, name, rule.loads[name], true), 1.4 + k / unsent.length, INK]);
  }
  if (kind === 'practice') {
    const held = { ...report }, boxes = [];
    rule.sends.forEach((to, k) => {
      if (practice.answer.sends[k] !== to && shown.includes(to) && held[to] < 9) boxes.push([xOf(482, shown.indexOf(to)) - 2, yOf(held[to]) - 2, 68, 20]);
      held[to] += 1;
    });
    return boxes.map((box, k) => [box, 1 + 1.5 * k / boxes.length, AMBER]);
  }
  return [];
};
const LINES = { shipped: 'as shipped: 8 requests go to r2; the busiest replica holds 8', rule: 'with the rule: r2 gets 5 of the 8 requests; the busiest replica holds 5',
  call: 'practice: count what the balancer has sent since the report on top of the report', practice: 'practice: with the sends of the balancer counted, the busiest replica holds 4' };
const band = (item, y) => item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9;
const marksAt = (picture) => picture.rects.filter((rect) => rect.h === 3 && rect.y === 321);
// The number of request k (counted from 0) in a column at x, and its box falling with it: the same alpha, 12 px higher.
const numberOf = (k, x) => (picture) => picture.texts.find((item) => item.text === String(k + 1) && item.color === BG && item.x === x + 32 && item.alpha > 0);
const falls = (moments, k, x, place, color, kind, local, line = timeline) => {
  const fell = track(moments, numberOf(k, x));
  soonAs(goes(fell.map(([t, item]) => [t, item.y]), yOf(place) + 12 - ABOVE, yOf(place) + 12, `request ${k + 1} falling into its place`, FALL), kind, local, line);
  oneWay(fell.map(([, item]) => item.alpha), `request ${k + 1}, fading in`);
  assert.ok(fell[0][1].alpha < 0.2 && fell.at(-1)[1].alpha === 1, `request ${k + 1} fades in as it falls`);
  for (const [t, picture] of moments) {
    const item = numberOf(k, x)(picture);
    if (item) assert.ok(picture.rects.some((rect) => rect.color === color && rect.w === 64 && rect.h === 16 && rect.x === x && within(rect.y, item.y - 12, 1e-6) && rect.alpha === item.alpha), `request ${k + 1}: its box falls with its number at ${t.toFixed(2)}`);
  }
};

// The marks under the two replicas drawn for each request of the rule (pairs), in the step whose moments are given: a
// mark under each drawn replica with a column. For the first request, and where the mark before it stood under a
// replica with no column, it grows from its middle; else it glides from the column of the same mark of the request
// before, or stays there. Each moves in FALL seconds from the moment its request comes. Gives how many glide.
const marksGo = (moments, pairs, shown, of, line, burst) => {
  let glided = 0;
  pairs.forEach((pair, k) => {
    const during = moments.filter(([t]) => of(t).ruled === k + 1), at = 0.4 + 3.2 * k / burst;
    assert.ok(during.length > 0 && during.every(([, picture]) => marksAt(picture).length === pair.filter((name) => shown.includes(name)).length), `request ${k + 1}: a mark under each drawn replica with a column`);
    let mark = 0;
    pair.forEach((name, j) => {
      if (!shown.includes(name)) return;
      const to = xOf(482, shown.indexOf(name)), before = k > 0 ? pairs[k - 1][j] : undefined, own = mark;
      mark += 1;
      const marks = track(during, (picture) => marksAt(picture)[own]);
      if (!shown.includes(before)) {
        soonAs(goes(marks.map(([t, rect]) => [t, rect.w]), 0, 64, `request ${k + 1}: the mark under ${name} growing`, FALL), 'rule', at, line);
        assert.ok(marks.every(([, rect]) => within(rect.x + rect.w / 2, to + 32)), `request ${k + 1}: the mark under ${name} grows from its middle`);
      } else if (xOf(482, shown.indexOf(before)) === to) assert.ok(marks.every(([, rect]) => rect.x === to && rect.w === 64), `request ${k + 1}: the mark under ${name} stays`);
      else {
        assert.ok(marks.every(([, rect]) => rect.w === 64), `request ${k + 1}: the mark under ${name} is whole as it glides`);
        soonAs(goes(marks.map(([t, rect]) => [t, rect.x]), xOf(482, shown.indexOf(before)), to, `request ${k + 1}: a mark gliding from ${before} to ${name}`, FALL), 'rule', at, line);
        glided += 1;
      }
    });
  });
  return glided;
};

test('in motion each column of the report comes in, one after another in both halves: its line grows from its left as its name and its boxes rise in, and the heads rise in with the first', () => {
  assert.deepEqual([COME, FALL, ABOVE, DROP, CLOSE_IN, RING_CLOSE, RING_HOLD + RING_FADE], [0.4, 0.3, 36, 8, 6, 0.3, 0.75],
    'a column comes in 0.4 seconds and a request falls 36 px in 0.3; a text rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('start'));
  for (const half of [42, 482]) {
    NAMES.forEach((name, k) => {
      const x = xOf(half, k), from_ = 0.4 + 1.8 * k / 4;
      soonAs(goes(track(moments, (picture) => picture.rects.find((rect) => rect.h === 1 && rect.y === 300 && rect.x === x)?.w), 0, 64, `the line under ${name}`, COME), 'start', from_);
      soonAs(rises(track(moments, textAt(name, x + 32, 316)), 316, `the name of ${name}`, COME), 'start', from_);
      // The boxes of the report rise with the name and fade in with it.
      for (const [t, picture] of moments) {
        const item = textAt(name, x + 32, 316)(picture), boxes = picture.rects.filter((rect) => rect.w === 64 && rect.h === 16 && rect.x === x);
        if (item) assert.ok(boxes.length === data.report[name] && boxes.every((rect, place) => rect.color === TRACK && rect.alpha === item.alpha && within(rect.y, yOf(place) + item.y - 316, 1e-6)), `the boxes of ${name} rise with its name at ${t.toFixed(2)}`);
      }
    });
    soonAs(rises(track(moments, textAt(half === 42 ? 'as shipped' : 'with the rule', half, 76)), 76, `the head at ${half}`, COME), 'start', 0.4);
  }
  assert.ok(moments.every(([, picture]) => picture.rects.filter((rect) => rect.h === 1 && rect.y === 300).every((rect) => rect.alpha === 1)), 'a line grows, and does not fade in');
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0) && ringsOf(trace, 'start').length === 0, 'no ring while the report comes in');
  still(moments, (item, kind) => (kind === 'rects' && ((item.h === 1 && item.y === 300) || (item.w === 64 && item.h === 16))) || (kind === 'texts' && (band(item, 316) || band(item, 76))));
});

test('in motion each request as shipped falls into its place on r2 as it fades in, one after another, with its number', () => {
  const moments = momentsIn(beatOf('shipped'));
  for (let k = 0; k < 8; k += 1) falls(moments, k, 134, k, RED, 'shipped', 0.4 + 2.8 * k / 8);
  for (const [t, moving, rest] of moments) {
    const red = (picture) => picture.rects.filter((rect) => rect.color === RED && rect.w === 64).length;
    assert.equal(red(moving), red(rest), `as many requests as at rest at ${t.toFixed(2)}`);
  }
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0) && ringsOf(trace, 'shipped').length === 0, 'no ring while the requests come');
  still(moments, (item, kind) => (kind === 'rects' && item.color === RED && item.w === 64) || (kind === 'texts' && item.color === BG && item.x === 166));
});

test('in motion the line as shipped rises in and a red ring closes on r2 as shipped, which holds all eight; then the line of the rule rises in and a green ring closes on r2 with the rule, which gets five', () => {
  const herd = momentsIn(beatOf('herd'));
  soonAs(rises(track(herd, textAt(LINES.shipped, 28, 386)), 386, 'the line as shipped', 0.5), 'herd', 0.5);
  const red = ringsOf(trace, 'herd');
  assert.deepEqual(red, [[[132, 154, 68, 166], 1.2, RED]], 'r2 as shipped, from the top of its eighth box to under its name');
  ringsOn(herd, red, beatOf('herd').start, 'the herd');
  still(herd, (item, kind) => isRing(item, kind) || (kind === 'texts' && band(item, 386)));
  const result = momentsIn(beatOf('result'));
  soonAs(rises(track(result, textAt(LINES.rule, 28, 404)), 404, 'the line of the rule', 0.5), 'result', 0.5);
  const green = ringsOf(trace, 'result');
  assert.deepEqual(green, [[[572, 208, 68, 112], 1.2, GREEN]], 'r2 with the rule, from the top of its fifth box to under its name');
  ringsOn(result, green, beatOf('result').start, 'the result');
  still(result, (item, kind) => isRing(item, kind) || (kind === 'texts' && band(item, 404)));
});

test('in motion each request with the rule falls into its place on the less busy of its two as it fades in, as the two marks glide from the two replicas drawn for the request before; for the first request they grow from their middle', () => {
  const moments = momentsIn(beatOf('rule'));
  const held = { ...data.report };
  expected.rule.sends.forEach((to, k) => {
    falls(moments, k, xOf(482, NAMES.indexOf(to)), held[to], GREEN, 'rule', 0.4 + 3.2 * k / 8);
    held[to] += 1;
  });
  assert.equal(marksGo(moments, DRAWN, NAMES, scene, timeline, 8), 9, 'both marks of the first request grow; then nine marks glide, and five stay: under r1 for requests 2, 5, and 6, and under r3 for requests 3 and 5');
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0) && ringsOf(trace, 'rule').length === 0, 'no ring while the requests come');
  still(moments, (item, kind) => (kind === 'rects' && ((item.color === GREEN && item.w === 64) || (item.h === 3 && item.y === 321))) || (kind === 'texts' && item.color === BG && item.x > 482));
});

test('in motion the counts rise in over every column, and a white ring closes in turn on each replica that the rule sends nothing to, with its count', () => {
  const moments = momentsIn(beatOf('old'));
  const counts = [...wantedCounts(42, expected.shipped.loads), ...wantedCounts(482, expected.rule.loads)];
  const countAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && item.x === x && item.color === INK && band(item, y));
  for (const [text, x, y] of counts) soonAs(rises(track(moments, countAt(text, x, y)), y, `the count ${text} over the column at ${x}`, 0.5), 'old', 0.5);
  const unsent = ringsOf(trace, 'old');
  assert.deepEqual(unsent, [[[664, 226, 68, 94], 1.4, INK], [[756, 262, 68, 58], 1.9, INK]], 'r3 and r4 with the rule, each with its count');
  ringsOn(moments, unsent, beatOf('old').start, 'the replicas that get nothing');
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'texts' && counts.some(([text, x, y]) => item.text === text && item.x === x && item.color === INK && band(item, y))));
});

test('in motion the practice rises in, an amber ring closes in turn on each request that the balancer sends to another replica once it counts what it has sent, and the line of the practice rises in', () => {
  const moments = momentsIn(beatOf('practice'));
  soonAs(rises(track(moments, textAt(LINES.call, 28, 364)), 364, 'the practice', 0.5), 'practice', 0.4);
  const elsewhere = ringsOf(trace, 'practice');
  assert.deepEqual(elsewhere, [[[480, 208, 68, 20], 1, AMBER], [[572, 226, 68, 20], 1.75, AMBER]], 'request 5, on r1, which the balancer sends to r3, and request 7, on r2, which it sends to r4');
  ringsOn(moments, elsewhere, beatOf('practice').start, 'the practice');
  soonAs(rises(track(moments, textAt(LINES.practice, 28, 422)), 422, 'the line of the practice', 0.5), 'practice', 2.6);
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'texts' && (band(item, 364) || band(item, 422))));
});

test('with motion off nothing moves: every box stands whole at its place in a column, every line and mark is whole under a column, every text stands where texts stand when a step ends, and no ring is drawn', () => {
  const places = new Set();
  for (const beat of timeline.beats) restingAt(beat.start + beat.duration - 1e-6).texts.forEach((item) => places.add(`${item.x}/${item.y}`));
  const columns = [42, 482].flatMap((half) => [0, 1, 2, 3].map((k) => xOf(half, k)));
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration)), where = `at ${t.toFixed(2)} s`;
    assert.equal(picture.paths.length, 0, `no ring ${where}`);
    for (const rect of picture.rects.filter((one) => one.h === 16)) assert.ok(rect.w === 64 && rect.alpha === 1 && columns.includes(rect.x) && [0, 1, 2, 3, 4, 5, 6, 7, 8].some((place) => rect.y === yOf(place)), `a whole box at its place ${where}: ${JSON.stringify(rect)}`);
    for (const rect of picture.rects.filter((one) => (one.h === 1 && one.y === 300) || (one.h === 3 && one.y === 321))) assert.ok(rect.w === 64 && rect.alpha === 1 && columns.includes(rect.x), `a whole line under a column ${where}`);
    for (const item of picture.texts) if (item.alpha > 0) assert.ok(places.has(`${item.x}/${item.y}`), `${item.text} stands where texts stand when a step ends ${where}`);
  }
});

test('every step ends on the picture at rest, with no ring left; and for other inputs too, with the rings that their trace gives, and each part paced by their own columns and requests', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.deepEqual(scene(end).motion.rings, [], `${beat.kind}: no ring is left`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const twice = [...data.draws, ...data.draws];
  const inputs = { none: other({ burst: 0 }), two: other({ report: { r1: 1, r2: 0 } }), alone: other({ report: { r1: 3 }, burst: 2 }), six: other({ report: { r1: 2, r2: 0, r3: 3, r4: 1, r5: 4, r6: 2 } }),
    big: other({ burst: 14, draws: twice }), tall: other({ report: { r1: 1, r2: 0 }, burst: 14, draws: twice }), hidden: other({ report: { r1: 2, r2: 1, r3: 3, r4: 1, r5: 0 } }), deep: other({ report: { r1: 11, r2: 0, r3: 3, r4: 1 } }),
    masked: other({ report: { r1: 2, r2: 0, r3: 3, r4: 1, r5: 4, r6: 2 }, draws: [0.75, 0.85, 0.95, 0.75, 0.55, 0.45, 0.75, 0.25, 0.85, 0.75, 0.75, 0.25, 0.45, 0.85, 0.75, 0.45] }) };
  const counts = { base: timeline.beats.map((beat) => ringsOf(trace, beat.kind).length) };
  for (const [label, some] of Object.entries(inputs)) {
    counts[label] = [];
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, some.of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, some.of), drawScene, end)), `${label}, ${beat.kind}: the picture at rest`);
      const expected_ = ringsOf(some.traced, beat.kind);
      counts[label].push(expected_.length);
      if (expected_.length > 0) ringsOn(momentsIn(beat, some.of), expected_, beat.start, `${label}, ${beat.kind}`);
      else for (let t = beat.start; t < end; t += 0.05) assert.equal(frame(W, H, some.of, drawScene, t).paths.length, 0, `${label}, ${beat.kind}: no ring at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual(counts, { base: [0, 0, 1, 0, 1, 2, 2], none: [0, 0, 1, 0, 1, 4, 0], two: [0, 0, 1, 0, 1, 1, 4], alone: [0, 0, 1, 0, 1, 0, 0], six: [0, 0, 1, 0, 1, 1, 1], big: [0, 0, 1, 0, 1, 2, 4], tall: [0, 0, 1, 0, 1, 1, 4],
    hidden: [0, 0, 0, 0, 0, 1, 2], deep: [0, 0, 1, 0, 1, 2, 1], masked: [0, 0, 1, 0, 1, 1, 2] }, 'rings in each step: the least busy of the report as shipped and with the rule; the replicas that the rule sends nothing to; and the requests that the practice sends elsewhere');
  const { two, big, deep, masked } = inputs;
  // Two columns come in 0.9 seconds apart, and fourteen requests 0.2 seconds apart as shipped and 0.23 with the rule.
  const startOfTwo = momentsIn(two.line.beats[0], two.of);
  ['r1', 'r2'].forEach((name, k) => soonAs(rises(track(startOfTwo, textAt(name, xOf(42, k) + 32, 316)), 316, `${name} of two replicas`, COME), 'start', 0.4 + 1.8 * k / 2, two.line));
  const shippedOfBig = momentsIn(big.line.beats[1], big.of);
  for (let k = 0; k < 9; k += 1) falls(shippedOfBig, k, 134, k, RED, 'shipped', 0.4 + 2.8 * k / 14, big.line);
  still(shippedOfBig, (item, kind) => (kind === 'rects' && item.color === RED && item.w === 64) || (kind === 'texts' && item.color === BG && item.x === 166));
  const ruleOfBig = momentsIn(big.line.beats[3], big.of), held = { ...big.given.report };
  big.traced.rule.sends.forEach((to, k) => {
    falls(ruleOfBig, k, xOf(482, NAMES.indexOf(to)), held[to], GREEN, 'rule', 0.4 + 3.2 * k / 14, big.line);
    held[to] += 1;
  });
  // Six replicas, of which the two with no column are drawn: a mark grows where the mark before stood under one of them.
  assert.deepEqual([masked.traced.rule.drawn, masked.traced.rule.sends, masked.traced.practice.answer.sends],
    [[['r5', 'r6'], ['r6', 'r4'], ['r4', 'r3'], ['r5', 'r2'], ['r6', 'r4'], ['r5', 'r2'], ['r3', 'r6'], ['r5', 'r3']], ['r6', 'r4', 'r4', 'r2', 'r4', 'r2', 'r6', 'r3'], ['r6', 'r4', 'r4', 'r2', 'r6', 'r2', 'r3', 'r5']],
    'the practice sends requests 5, 7, and 8 elsewhere; request 7 went to r6, which has no column');
  assert.equal(marksGo(momentsIn(masked.line.beats[3], masked.of), masked.traced.rule.drawn, NAMES, masked.of, masked.line, 8), 4,
    'four marks glide: from r4 to r3, from r3 to r2, from r2 to r4, and back to r2; the marks of requests 2, 3, 7, and 8 grow, as the mark before them stood under a replica with no column');
  // A column with more boxes than it has room for: the number of the others rises with it.
  const startOfDeep = momentsIn(deep.line.beats[0], deep.of);
  for (const half of [42, 482]) soonAs(rises(track(startOfDeep, textAt('+2', half + 67, yOf(8) + 12)), yOf(8) + 12, `the +2 of r1 at ${half}`, COME), 'start', 0.4, deep.line);
});
