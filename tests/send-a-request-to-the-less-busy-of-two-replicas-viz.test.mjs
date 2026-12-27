// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, leastOfAll, twoAtRandom, lessBusy, asShipped, byTheRule, loads, told, practiceRule, generator, several, either, idle, xOfColumn, yOfBox, X_NOTE, HALF, STACK, W, H }
  from '../scenarios/send-a-request-to-the-less-busy-of-two-replicas/visuals/twoChoicesModel.js';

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
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
