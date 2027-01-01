// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, backend, settle, mayRetry, asShipped, byTheRule, summed, practiceRun, parts, struck, shown, tryWord, several, all, X_NOTE, CALLS, BUDGET, NOTES, TEXT, W, H }
  from '../scenarios/give-retries-a-budget-that-failures-use-up/visuals/retryBudgetModel.js';

import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/give-retries-a-budget-that-failures-use-up/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SHIPPED = expected.shipped.calls, RULED = expected.rule.calls;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes with their strength, and rings, but for the one box
// that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A call is a box of 18 at 120 and then every 20: 18 high for a first try,
// and for a retry 10 high and 8 lower. The row as shipped stands at 92 and the row of the rule at 176. Under a first
// try stands the number of its request. A line of 2 runs 6 over the calls of the outage. The budget after a call is
// a bar that ends at 262 and is 8 high for each token.
const xOf = (place) => 120 + place * 20;
const TOP = { shipped: 92, rule: 176 };
const boxesOf = (picture, top) => picture.rects.filter((rect) => rect.w === 18 && ((rect.y === top && rect.h === 18) || (rect.y === top + 8 && rect.h === 10))).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const wantedBoxes = (calls, top, count) => calls.slice(0, count).map(([request, attempt, answered], place) => [xOf(place), top + (attempt > 1 ? 8 : 0), attempt > 1 ? 10 : 18, answered ? TRACK : RED]);
const numbersOf = (picture, top) => picture.written.filter((entry) => entry.y === top + 30 && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.color]);
const wantedNumbers = (calls, count) => calls.slice(0, count).map((call, place) => [call, place]).filter(([call]) => call[1] === 1).map(([call, place]) => [call[0].slice(-2), xOf(place) + 9, DIM]);
const lineOf = (picture, top) => picture.rects.filter((rect) => rect.y === top - 6 && rect.h === 2).map((rect) => [rect.x, rect.w, rect.color]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.w === 18 && rect.y + rect.h === 262 && rect.y > 200).map((rect) => [rect.x, rect.h, rect.color]);
const wantedBars = (count) => RULED.slice(0, count).map((call, place) => [xOf(place), Math.round(call[3] * 8), call[3] > 2 ? GREEN : DIM]).filter((bar) => bar[1] > 0);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.made, trace.shipped.outage, trace.shipped.answered.length, trace.rule.made, trace.rule.outage, trace.rule.answered.length, trace.rule.lost, trace.rule.calls.map((call) => call[3]), parts(trace, trace.shipped.calls), parts(trace, trace.rule.calls),
    trace.practice.shipped.answered.length, trace.practice.shipped.low, trace.practice.answer.answered.length, trace.practice.answer.low, trace.practice.answer.calls.length, struck(trace).length],
    [38, 24, 12, 22, 9, 11, ['r18'], [4, 4, 3, 3.5, 4, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0.5, 1, 1.5, 0.5, 1, 1.5], [7, 24, 7], [7, 9, 6], 6, 0, 8, 3, 14, 8]);
  // The parts of the port on seeded requests, against calls made another way.
  const next = seeded(1401);
  for (let round = 0; round < 300; round += 1) {
    const requests = Array.from({ length: Math.floor(next() * 16) }, (unused, place) => `q${String(place).padStart(2, '0')}`);
    const begin = Math.floor(next() * (requests.length + 1)), down = requests.slice(begin, begin + Math.floor(next() * 6)), once = requests.filter((request) => !down.includes(request) && next() < 0.2);
    const given = { ...data, requests, down, once, attempts: 1 + Math.floor(next() * 4), max_tokens: [2, 4, 6, 8][Math.floor(next() * 4)], back: [0.25, 0.5, 1][Math.floor(next() * 3)] };
    const where = `round ${round}`;
    // As shipped: a request of the outage is called as often as the limit allows, a request that fails once twice
    // when it may be tried again, and every other request once.
    const plain = requests.flatMap((request) => (down.includes(request) ? Array.from({ length: given.attempts }, (unused, tries) => [request, tries + 1, false])
      : (once.includes(request) ? [[request, 1, false], ...(given.attempts > 1 ? [[request, 2, true]] : [])] : [[request, 1, true]])));
    // The rule, with the budget kept another way: in quarters of a token, as whole numbers.
    const ruled = [];
    let quarters = given.max_tokens * 4;
    for (const request of requests) {
      let tries = 0, again = true;
      while (again) {
        tries += 1;
        const answered = !down.includes(request) && !(once.includes(request) && tries === 1);
        quarters = answered ? Math.min(given.max_tokens * 4, quarters + given.back * 4) : Math.max(0, quarters - 4);
        ruled.push([request, tries, answered, quarters / 4]);
        again = !answered && tries < given.attempts && quarters > given.max_tokens * 2;
      }
    }
    assert.deepEqual([asShipped(given), byTheRule(given)], [plain, ruled], where);
    const sums = summed(given, ruled);
    assert.deepEqual([sums.made, sums.answered, sums.outage], [ruled.length, ruled.filter((call) => call[2]).map((call) => call[0]), ruled.filter((call) => down.includes(call[0])).length], where);
    assert.ok(ruled.length <= plain.length && ruled.every((call) => call[3] >= 0 && call[3] <= given.max_tokens), where);
    const traced = buildTrace(given);
    assert.deepEqual([parts(traced, traced.rule.calls).reduce((sum, value) => sum + value, 0), traced.rule.lost.every((request) => once.includes(request)), struck(traced)], [ruled.length, true, down], where);
  }
  assert.deepEqual([backend(data, 'r01', 1), backend(data, 'r07', 3), backend(data, 'r03', 1), backend(data, 'r03', 2), settle(data, 4, true), settle(data, 3, true), settle(data, 0.5, false), settle(data, 3, false), mayRetry(data, 2.5), mayRetry(data, 2), mayRetry(data, 0),
    several(1, 'call', 'calls'), several(0, 'call', 'calls'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), shown(4.399999999999999), shown(0.30000000000000004), shown(2), [1, 2, 3, 4].map(tryWord), parts(trace, []), parts({ down: [] }, [['a', 1, true]])],
    [true, false, false, true, 4, 3.5, 0, 2, true, false, false, '1 call', '0 calls', 'a', 'a and b', 'a, b, and c', '4.4', '0.3', '2', ['first try', 'second try', 'third try', 'try 4'], [0, 0, 0], [1, 0, 0]]);
  // The practice variation of the port, on its own requests and on others.
  const shippedRun = practiceRun(data, 'shipped'), answerRun = practiceRun(data, 'answer');
  assert.deepEqual([shippedRun.calls.map((call) => call[3]), shippedRun.calls.filter((call) => call[0] === 'r02'), answerRun.calls.map((call) => call[3]), answerRun.calls.filter((call) => data.practice.refused.includes(call[0])).map((call) => call.slice(0, 3)),
    practiceRun({ ...data, practice: { requests: [], refused: [], once: [] } }, 'answer').calls],
    [[4, 3, 2, 1, 0, 0, 0, 0.5, 0, 0.5, 1, 1.5, 2], [['r02', 1, 'refused', 3], ['r02', 2, 'refused', 2]], [4, 4, 3, 3.5, 3.5, 3.5, 3.5, 4, 3, 3.5, 4, 4, 4, 4],
      [['r02', 1, 'refused'], ['r04', 1, 'refused'], ['r05', 1, 'refused'], ['r06', 1, 'refused']], []]);
  // Other inputs, on which the words fall another way.
  const well = other({ down: [] }), noblip = other({ once: [] }), short = other({ down: ['r07'] }), big = other({ max_tokens: 10, back: 0.1 }), one = other({ requests: ['r07'] }), none = other({ requests: [] }), two = other({ attempts: 2 }), early = other({ down: ['r01', 'r02', 'r03', 'r04'], once: ['r10'] });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([well.words.includes('The backend is never down here, so a retry is rare.'), well.words.includes('Here the budget stays over half, and the rule sends the retries that were sent as shipped.'), well.words.includes('With the rule: 22 calls for 20 requests, and 20 answered. No request that was answered as shipped is lost.'),
    lineOf(end(well), 92), lineOf(end(well), 176), boxesOf(end(well), 92).filter((box) => box[3] === RED).length, results(end(well)).map((entry) => entry.text).slice(0, 2), end(well).written[0].text,
    noblip.words.includes('The gateway tries a call that fails again, up to 3 times in all. The backend is down'), noblip.words.includes('With the rule: 21 calls for 20 requests, and 12 answered. No request that was answered as shipped is lost.')],
    [true, true, true, [], [], 2, ['as shipped: 22 calls for 20 requests, 0 of them into the outage, and 20 answered', 'with the rule: 22 calls for 20 requests, 0 of them into the outage, and 20 answered'],
      '20 requests and a backend that is down for 0 of them: how many calls does the gateway send?', true, true],
    'with a backend that is never down no line of an outage is drawn and both ways make the same calls; with no call that fails by chance the first words say nothing about one');
  assert.deepEqual([short.words.includes('The backend is down for 1 request. As shipped, it is tried 3 times: 3 calls for 1 request, into a backend that answers none of them.'), short.words.includes('No retry is sent after that: 2 calls for 1 request, where 3 were made as shipped.'),
    big.words.includes('every call settles a budget of 10 tokens: a call that fails takes one away, and a call that is answered gives 0.1 of a token back. A retry is sent only while the budget is over half, which is 5.'),
    big.words.includes('In the outage the second try of r08 takes the budget to 4.4, which is not over half.'), onLine(end(big), 292)[0][0], one.words.includes('1 request goes to the model backend.'), one.words.includes('As shipped, the gateway makes 3 calls for 1 request, and 0 requests are answered.'),
    one.words.includes('The backend is down for 1 request.'), end(one).written[0].text, none.words.includes('0 requests go to the model backend.'), none.words.includes('The backend is never down here'), end(none).rects.filter((rect) => rect.y < 430), two.words.includes('up to 2 times in all.'),
    two.words.includes('each of them is tried 2 times: 16 calls for 8 requests'), early.words.includes('r10 fails once by chance, and its second try is answered.'), early.words.includes('so r10 fails once while it is low and is not tried again: that is the price.'), parts(early.traced, early.traced.rule.calls)],
    [true, true, true, true, 'a call that fails takes a token away, and a call that is answered gives 0.1 back, up to 10', true, true, true, '1 request and a backend that is down for 1 of them: how many calls does the gateway send?', true, true, [], true, true, true, true, [0, 5, 16]],
    'one request of an outage is not plural; other numbers of the budget are written with two places at the most; with no request nothing is drawn; an outage at the start has no calls before it');
  for (const some of [well, noblip, short, big, one, none, two, early]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.requests.length, data.down.length, data.once, data.attempts, data.max_tokens, data.back, data.practice.refused], [20, 8, ['r03', 'r18'], 3, 4, 0.5, ['r02', 'r04', 'r05', 'r06']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'storm', 'shipped', 'budget', 'pause', 'after', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 requests go to the model backend. The gateway tries a call that fails again, up to 3 times in all. r03 fails once by chance, and its second try is answered.',
    'The backend is down for 8 requests. As shipped, each of them is tried 3 times: 24 calls for 8 requests, into a backend that answers none of them.', 'As shipped, the gateway makes 38 calls for 20 requests, and 12 requests are answered.',
    'With the rule, every call settles a budget of 4 tokens: a call that fails takes one away, and a call that is answered gives half a token back. A retry is sent only while the budget is over half, which is 2.',
    'In the outage the second try of r07 takes the budget to 2, which is not over half. No retry is sent after that: 9 calls for 8 requests, where 24 were made as shipped.',
    'With the rule: 22 calls for 20 requests, and 11 answered. The budget comes back slowly, so r18 fails once while it is low and is not tried again: that is the price.',
    'Practice variation: the backend can refuse a request that is wrong in itself. Such a request is sent once and leaves the budget as it is: 8 requests are answered, where the practice file as shipped answers 6.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['20 requests; the backend is down for r07 to r14, and r03 and r18 fail once', 'as shipped, a call that fails is tried again, up to 3 times in all\n  38 calls for 20 requests; 12 answered, 8 failed\n  during the outage: 24 calls for 8 requests',
    'with the rule, a retry is sent only while the budget is over half\n  22 calls for 20 requests; 11 answered, 9 failed\n  during the outage: 9 calls for 8 requests\n  not retried after the outage, and failed: r18\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '8 of the 8 requests that can be answered are answered, in 14 calls\nthe 4 refused requests were sent once each, and the budget never fell under 3\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped every request of the outage has three red boxes', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['20 requests and a backend that is down for 8 of them: how many calls does the gateway send?', 28, 30, INK], ['a box for each call, in the order they were made; a low box is a retry, and the number is the request', 28, 50, DIM]], []]);
  const start = drawn(endOf('start'));
  assert.deepEqual([scene(endOf('start')).shipped, boxesOf(start, 92), numbersOf(start, 92), lineOf(start, 92), onLine(start, 105), boxesOf(start, 176), SHIPPED.slice(0, 7).map((call) => call[0]), boxesOf(start, 92)[3]],
    [7, wantedBoxes(SHIPPED, 92, 7), wantedNumbers(SHIPPED, 7), [], [['as shipped', 28, INK]], [], ['r01', 'r02', 'r03', 'r03', 'r04', 'r05', 'r06'], [xOf(3), 100, 10, TRACK]],
    'seven calls for the six requests before the outage: the first try of r03 is red, and its retry is a low box that is answered');
  const some = beatOf('storm').start + 0.4 + 1.3;
  const reached = scene(some).shipped;
  assert.deepEqual([reached > 7 + 8 && reached < 7 + 20, boxesOf(drawn(some), 92), lineOf(drawn(some), 92), onLine(drawn(some), 81)], [true, wantedBoxes(SHIPPED, 92, reached), [[xOf(7), (reached - 7) * 20 - 2, INK]], [['the backend is down', xOf(7), INK]]],
    'the line over the row grows with the calls of the outage');
  const storm = drawn(endOf('storm'));
  assert.deepEqual([scene(endOf('storm')).shipped, boxesOf(storm, 92).slice(7), lineOf(storm, 92), numbersOf(storm, 92).slice(6).map((entry) => entry[0]), results(storm).length],
    [31, Array.from({ length: 24 }, (unused, place) => [xOf(7 + place), place % 3 ? 100 : 92, place % 3 ? 10 : 18, RED]), [[xOf(7), 24 * 20 - 2, INK]], ['07', '08', '09', '10', '11', '12', '13', '14'], 0],
    '24 red boxes for 8 requests: a first try and two retries each');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([boxesOf(shipped, 92), numbersOf(shipped, 92), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.2)).length, CALLS],
    [wantedBoxes(SHIPPED, 92, 38), wantedNumbers(SHIPPED, 38), [['as shipped: 38 calls for 20 requests, 24 of them into the outage, and 12 answered', RED]], 0, { left: 120, pitch: 20, wide: 18, high: 18, low: 10, shipped: 92, rule: 176 }]);
  assert.deepEqual([xOf(37) + 18 < W, 18 < 20, 2 * 6.3 * 1.1 < 20, 28 + 13 * 6.3 * 1.1 < 120, 92 - 11 > 50 + 10, 92 + 30 + 4 < 176 - 11 - 9], [true, true, true, true, true, true], 'the 38 calls fit the width, a number has room under its box, and the rows do not touch');
});

test('with the rule the budget is a bar under each call, green while a retry may be sent', () => {
  const budget = drawn(endOf('budget'));
  assert.deepEqual([scene(endOf('budget')).rule, boxesOf(budget, 176), numbersOf(budget, 176), barsOf(budget), lineOf(budget, 176), onLine(budget, 189), onLine(budget, 258), budget.rects.filter((rect) => rect.h === 1).map((rect) => [rect.x, rect.y, rect.w, rect.color]), onLine(budget, 250),
    RULED.slice(0, 7).map((call) => call[3])],
    [7, wantedBoxes(RULED, 176, 7), wantedNumbers(RULED, 7), [[xOf(0), 32, GREEN], [xOf(1), 32, GREEN], [xOf(2), 24, GREEN], [xOf(3), 28, GREEN], [xOf(4), 32, GREEN], [xOf(5), 32, GREEN], [xOf(6), 32, GREEN]], [], [['with the rule', 28, INK]], [['the budget', 28, INK]],
      [[120, 246, 22 * 20 - 2, DIM]], [['half', xOf(22) + 4, DIM]], [4, 4, 3, 3.5, 4, 4, 4]],
    'before the outage the budget is 4, falls to 3 with the call that fails by chance, and is 3.5 after its retry: every bar is green and reaches over the line at half');
  const pause = drawn(endOf('pause'));
  assert.deepEqual([scene(endOf('pause')).rule, boxesOf(pause, 176).slice(7), barsOf(pause).slice(7), lineOf(pause, 176), RULED.slice(7, 16).map((call) => call[3]), numbersOf(pause, 176).slice(6).map((entry) => entry[0])],
    [16, [[xOf(7), 176, 18, RED], [xOf(8), 184, 10, RED], ...Array.from({ length: 7 }, (unused, place) => [xOf(9 + place), 176, 18, RED])], [[xOf(7), 24, GREEN], [xOf(8), 16, DIM], [xOf(9), 8, DIM]], [[xOf(7), 9 * 20 - 2, INK]], [3, 2, 1, 0, 0, 0, 0, 0, 0],
      ['07', '08', '09', '10', '11', '12', '13', '14']],
    'r07 has a first try and one retry; after that the bar is at half and gray, and every request of the outage has one box; a budget of nothing has no bar');
  const after = drawn(endOf('after'));
  assert.deepEqual([boxesOf(after, 176), numbersOf(after, 176), barsOf(after), barsOf(after).slice(-6), boxesOf(after, 176).slice(-3), results(after).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('after').start + 2.2)).length, BUDGET],
    [wantedBoxes(RULED, 176, 22), wantedNumbers(RULED, 22), wantedBars(22), [[xOf(16), 4, DIM], [xOf(17), 8, DIM], [xOf(18), 12, DIM], [xOf(19), 4, DIM], [xOf(20), 8, DIM], [xOf(21), 12, DIM]], [[xOf(19), 176, 18, RED], [xOf(20), 176, 18, TRACK], [xOf(21), 176, 18, TRACK]],
      ['with the rule: 22 calls for 20 requests, 9 of them into the outage, and 11 answered', GREEN], 1, { base: 262, token: 8 }],
    'after the outage the bars grow by half a token a call and stay gray; the call of r18 fails with the budget at 1.5 and has no retry');
  assert.deepEqual([262 - 4 * 8 > 176 + 30 + 6, 246 < 262 && 246 > 230, xOf(22) + 4 + 4 * 6.3 * 1.1 < W, 262 + 4 < 292 - 9], [true, true, true, true], 'the bars stand between the row of the rule and the lines of text');
});

test('three lines say what the rule does, and the practice variation has a line and a result', () => {
  const lines = (seconds) => [292, 310, 328].map((y) => onLine(drawn(seconds), y));
  assert.deepEqual([lines(endOf('shipped')), lines(beatOf('budget').start + 1.2), lines(endOf('budget')), lines(endOf('pause'))],
    [[[], [], []], [[['a call that fails takes a token away, and a call that is answered gives 0.5 back, up to 4', 28, INK]], [], []],
      [[['a call that fails takes a token away, and a call that is answered gives 0.5 back, up to 4', 28, INK]], [['a retry is sent only while the budget is over half: a green bar', 28, DIM]], []],
      [[['a call that fails takes a token away, and a call that is answered gives 0.5 back, up to 4', 28, INK]], [['a retry is sent only while the budget is over half: a green bar', 28, DIM]], [['every call counts, first tries and retries alike', 28, DIM]]]]);
  assert.deepEqual([onLine(drawn(endOf('after')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length, NOTES, TEXT],
    [[], [['practice: a request that the backend refuses is sent once and leaves the budget as it is', 28, AMBER]], ['practice: 8 requests answered in 14 calls; as the file shipped, 6', AMBER], 2, { top: 292, row: 18 }, { call: 364 }]);
});

test('the steps come in order: the calls as shipped in three parts, the calls of the rule in three parts, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.shipped) && Number.isInteger(now.rule) && now.shipped >= 0 && now.shipped <= 38 && now.rule >= 0 && now.rule <= 22, where);
    if (now.shippedLine > 0) assert.equal(now.shipped, 38, where);
    if (now.rule > 0 || now.notes[0] > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rule > 0) assert.ok(now.notes[0] > 0, where);
    if (now.notes[1] > 0) assert.equal(now.notes[0], 1, where);
    if (now.notes[2] > 0) assert.deepEqual([now.notes[1], now.rule >= 16], [1, true], where);
    if (now.ruleLine > 0) assert.deepEqual([now.rule, now.notes[2]], [22, 1], where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
    if (now.beat === 'start') assert.ok(now.shipped <= 7, where);
    if (now.beat === 'storm') assert.ok(now.shipped >= 7 && now.shipped <= 31, where);
    if (now.beat === 'budget') assert.ok(now.rule <= 7, where);
    if (now.beat === 'pause') assert.ok(now.rule >= 7 && now.rule <= 16, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).shipped, scene(beatOf('start').start + 0.5).shipped, scene(beatOf('storm').start + 0.5).shipped, scene(beatOf('budget').start + 0.5).rule, scene(beatOf('pause').start + 0.5).rule, scene(beatOf('after').start + 0.5).rule],
    [0, 1, 8, 1, 8, 17], 'the first call of a part is there as soon as the part begins, and not one step later');
  // At every moment the picture agrees with itself: the boxes and numbers of each row are those of the calls that
  // the scene has reached, the line over a row covers the calls of the outage that are drawn, a bar stands under
  // every call of the rule whose budget is not nothing, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const over = (count, before, during) => (count > before ? [[xOf(before), (Math.min(count, before + during) - before) * 20 - 2, INK]] : []);
    assert.deepEqual([boxesOf(picture, 92), numbersOf(picture, 92), lineOf(picture, 92), boxesOf(picture, 176), numbersOf(picture, 176), lineOf(picture, 176), barsOf(picture)],
      [wantedBoxes(SHIPPED, 92, now.shipped), wantedNumbers(SHIPPED, now.shipped), over(now.shipped, 7, 24), wantedBoxes(RULED, 176, now.rule), wantedNumbers(RULED, now.rule), over(now.rule, 7, 9), wantedBars(now.rule)], where);
    assert.deepEqual([onLine(picture, 105).length, onLine(picture, 189).length, onLine(picture, 258).length, picture.rects.filter((rect) => rect.h === 1).length, onLine(picture, 81).length, onLine(picture, 165).length, [292, 310, 328].map((y) => onLine(picture, y).length),
      onLine(picture, 364).length, results(picture).length],
      [now.shipped > 0 ? 1 : 0, now.rule > 0 ? 1 : 0, now.rule > 0 ? 1 : 0, now.rule > 0 ? 1 : 0, now.shipped > 7 ? 1 : 0, now.rule > 7 ? 1 : 0, now.notes.map((value) => (value > 0 ? 1 : 0)), now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'center' || entry.y === 451 || entry.y < 60 || (entry.x === 28 && [105, 189, 258].includes(entry.y))).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both rows, the budget, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.shipped, now.shippedLine, now.rule, ...now.notes, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [38, 1, 22, 1, 1, 1, 1, 1, 1]);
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
  for (const text of ['20 requests and a backend that is down for 8 of them: how many calls does the gateway send?', 'a box for each call, in the order they were made; a low box is a retry, and the number is the request', 'as shipped', 'with the rule', 'the budget', 'half', 'the backend is down',
    'a call that fails takes a token away, and a call that is answered gives 0.5 back, up to 4', 'a retry is sent only while the budget is over half: a green bar', 'every call counts, first tries and retries alike',
    'practice: a request that the backend refuses is sent once and leaves the budget as it is', 'as shipped: 38 calls for 20 requests, 24 of them into the outage, and 12 answered', 'with the rule: 22 calls for 20 requests, 9 of them into the outage, and 11 answered',
    'practice: 8 requests answered in 14 calls; as the file shipped, 6', 'a call that is answered', 'one that fails', 'the budget at half or under', 'the budget over half', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([boxesOf(last, 92).length, boxesOf(last, 176).length, barsOf(last), lineOf(last, 92), lineOf(last, 176), onLine(last, 81), onLine(last, 165)],
    [38, 22, wantedBars(22), [[xOf(7), 24 * 20 - 2, INK]], [[xOf(7), 9 * 20 - 2, INK]], [['the backend is down', xOf(7), INK]], [['the backend is down', xOf(7), INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [226, 442, 16, 10, RED], [362, 446, 16, 6, DIM], [588, 442, 16, 10, GREEN], [778, 444, 18, 6, AMBER]],
      [['a call that is answered', 52, DIM], ['one that fails', 249, DIM], ['the budget at half or under', 385, DIM], ['the budget over half', 611, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 611 + 20 * 6.3 * 1.1 < 778, 385 + 27 * 6.3 * 1.1 < 588, 249 + 14 * 6.3 * 1.1 < 362, 52 + 23 * 6.3 * 1.1 < 226],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within a
// billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at
// t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at t: it closes
// from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const atIn = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const at = (kind, seconds) => beatOf(kind).start + seconds;
// The calls of a row, lifted or not, with their strength; the numbers under them; the words of the row of the rule and
// the word half; and the line at half.
const callsIn = (picture, top) => picture.rects.filter((each) => each.w === 18 && each.y >= top && each.y < top + 30).map((each) => [each.x, each.y, each.h, each.color, each.alpha]);
const numbersIn = (picture, top) => picture.written.filter((each) => each.align === 'center' && each.y >= top + 30 && each.y < top + 40).map((each) => [each.text, each.x, each.y, each.alpha]);
const wordsOf = (picture) => picture.written.filter((each) => ['with the rule', 'the budget', 'half'].includes(each.text)).map((each) => [each.text, each.x, each.y, each.alpha]);
const halfLine = (picture) => picture.rects.filter((each) => each.h === 1).map((each) => [each.x, each.y, each.w, each.color]);
const downWords = (picture) => picture.written.filter((each) => each.text === 'the backend is down').map((each) => [each.x, each.y, each.alpha]);
// The outage in a list of calls, found another way: where the first call of a request of the outage stands, and how
// many calls there are from it to the last one.
const outageOf = (traced, calls) => { const marks = calls.map((call) => traced.down.includes(call[0])), first = marks.indexOf(true); return first < 0 ? [calls.length, 0] : [first, marks.lastIndexOf(true) + 1 - first]; };
// Where the captions point in a run, worked out here. The calls stand 20 apart and are 18 wide, so a ring around calls
// stands 1 px off their sides, 2 px over their top, and 3 px under the numbers at 30 under their top, or 2 px under the
// foot of the bars at 262. Around the two calls of the first request that fails once by chance as shipped, in white,
// 2.8 seconds into the first step, where both come before the outage; around the calls of the outage as shipped, in red,
// 3.2 seconds into its step; on the word half, 4 px past the row and 4 px under the line at half, 3 px around it at 6.3
// px a character, in white, 3 seconds into the step of the budget, where the row of the rule has calls before the
// outage; around the call with the rule after which no retry is sent and its bar, in white, 0.2 seconds after it has
// come whole, in the step of the pause; around the calls of the outage with the rule, in red, 3.6 seconds into that
// step; and around the calls with the rule of each request answered as shipped and never with the rule, with their
// bars, in red, from 2.2 seconds into the step after, 0.3 seconds apart, no more than four.
const scheduleOf = (traced) => {
  const out = [], shipped = traced.shipped.calls, rule = traced.rule.calls, around = (top, first, count, foot = top + 33) => [xOf(first) - 1, top - 2, 20 * count, foot + 2 - top];
  const [before, during] = outageOf(traced, shipped), [ruleBefore, ruleDuring] = outageOf(traced, rule);
  const chance = shipped.findIndex((call) => call[1] > 1 && !traced.down.includes(call[0]));
  if (chance >= 0 && chance < before) out.push(['start', 2.8, around(92, chance - 1, 2), INK]);
  if (during > 0) out.push(['storm', 3.2, around(92, before, during), RED]);
  if (ruleBefore > 0) out.push(['budget', 3.0, [xOf(rule.length) + 4 - 3, 262 - 4 * traced.max_tokens + 4 - 11, 6.3 * 4 + 6, 14], INK]);
  const stopped = rule.findIndex((call) => traced.down.includes(call[0]) && !call[2] && call[3] <= traced.max_tokens / 2);
  if (stopped >= 0) out.push(['pause', 0.4 + 2.6 * (stopped + 1 - ruleBefore) / ruleDuring + 0.2, around(176, stopped, 1, 264), INK]);
  if (ruleDuring > 0) out.push(['pause', 3.6, around(176, ruleBefore, ruleDuring), RED]);
  const lost = [...new Set(shipped.filter((call) => call[2]).map((call) => call[0]))].filter((request) => !rule.some((call) => call[0] === request && call[2]));
  lost.slice(0, 4).forEach((request, number) => out.push(['after', 2.2 + 0.3 * number, around(176, rule.findIndex((call) => call[0] === request), rule.filter((call) => call[0] === request).length, 264), RED]));
  return out;
};
// The runs the motion is checked on: the lesson, and seven others. A backend that is never down. An outage at the start,
// so that neither row has a call before it, and a request that fails once after it. One request, of the outage, so that
// the call after which no retry is sent is the last call of the outage. No request at all. Six requests lost after the
// outage, with two tries at the most so that the row fits. Three requests lost before the outage. And a budget of six
// with an outage of two requests, where the third try of r07 takes the budget to half.
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene }, { name: 'a backend that is never down', ...other({ down: [] }) },
  { name: 'an outage at the start', ...other({ down: ['r01', 'r02', 'r03', 'r04'], once: ['r10'] }) }, { name: 'one request, of the outage', ...other({ requests: ['r07'] }) },
  { name: 'no request at all', ...other({ requests: [] }) }, { name: 'six requests lost after the outage', ...other({ once: ['r15', 'r16', 'r17', 'r18', 'r19', 'r20'], attempts: 2 }) },
  { name: 'requests lost before the outage', ...other({ once: ['r01', 'r02', 'r03', 'r04', 'r05'], attempts: 2 }) }, { name: 'a budget of six and a shorter outage', ...other({ max_tokens: 6, down: ['r07', 'r08'] }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the trace: each call fades and rises
// DROP px into its place as it comes, with its number, at the pace at which the calls of its part come at rest; the
// words as shipped come with the first call of their row; the line over the outage has the share of the calls of the
// outage that have come, and its words come with the first of them; the words of the row of the rule and the word half
// come, and the line at half grows with an ease, from 0.4 seconds into the step in which the first call of that row
// comes; each bar of the budget has the eased share of its height, as its call comes; each line of text rises into its
// place as it fades in; and the rings close where the captions point. A text or a call at no strength at all is not
// drawn, nor a bar of no height.
function inMotion(c, t) {
  const rest = drawn(t, c.of), { traced, line } = c;
  const come = (calls, kinds) => { const [before, during] = outageOf(traced, calls), counts = [before, during, calls.length - before - during]; return kinds.reduce((sum, kind, index) => sum + comeAt(line, t, kind, 0.4, [2.2, 2.6, 1.6][index]) * counts[index], 0); };
  const shippedCome = come(traced.shipped.calls, ['start', 'storm', 'shipped']), ruleCome = come(traced.rule.calls, ['budget', 'pause', 'after']);
  const half = comeAt(line, t, outageOf(traced, traced.rule.calls)[0] > 0 ? 'budget' : 'pause', 0.4, 0.8);
  const rowOf = (y) => (y < 150 ? { come: shippedCome, calls: traced.shipped.calls } : { come: ruleCome, calls: traced.rule.calls });
  const lift = (each, p) => ({ ...each, y: each.y + awayOf(p), alpha: p });
  const written = rest.written.map((each) => {
    if (each.y < 60 || each.y > 440) return each;
    if (each.y >= 292) return { ...each, y: each.y + awayOf(each.alpha) };
    if (each.x === 28) return lift(each, each.y === 105 ? Math.min(1, shippedCome) : half);
    if (each.text === 'half') return lift(each, half);
    const row = rowOf(each.y);
    if (each.align === 'center') return lift(each, Math.min(1, row.come - (each.x - 129) / 20));
    return lift(each, Math.min(1, row.come - outageOf(traced, row.calls)[0]));
  }).filter((each) => each.alpha > 0);
  const rects = rest.rects.map((each) => {
    if (each.y > 430) return each;
    if (each.h === 1) return { ...each, w: each.w * ease(half) };
    if (each.h === 2) { const row = rowOf(each.y + 6), [before, during] = outageOf(traced, row.calls); return { ...each, w: Math.max(0, (Math.min(row.come, before + during) - before) * 20 - 2) }; }
    const place = (each.x - 120) / 20;
    if (each.y + each.h === 262) { const h = Math.round(traced.rule.calls[place][3] * 8 * ease(Math.min(1, ruleCome - place))); return { ...each, y: 262 - h, h }; }
    const p = Math.min(1, rowOf(each.y).come - place);
    return { ...each, y: each.y + awayOf(p), alpha: p };
  }).filter((each) => each.h > 0 && each.alpha > 0);
  return [written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    scheduleOf(traced).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion each call as shipped fades and rises into its place as it comes, with its number and the words of its row, and a white ring closes around the two calls of r03', () => {
  // 0.4 + 2.2 * 3.4 / 7 seconds in, 3.4 of the 7 calls before the outage have come: three calls whole, and the retry of
  // r03, a low box with no number, at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952 px low, where at rest it stands whole.
  const moment = at('start', 0.4 + (2.2 * 3.4) / 7), whole = [[120, 92, 18, TRACK, 1], [140, 92, 18, TRACK, 1], [160, 92, 18, RED, 1]];
  assert.ok(same([callsIn(moving(moment), 92), callsIn(drawn(moment), 92), numbersIn(moving(moment), 92)],
    [[...whole, [180, 105.952, 10, TRACK, 0.4]], [...whole, [180, 100, 10, TRACK, 1]], [['01', 129, 122, 1], ['02', 149, 122, 1], ['03', 169, 122, 1]]]), 'the retry of r03 rising in');
  // 0.3 of the first call: the call, its number and the words as shipped at 0.3 strength 8 * (1 - 4 * 0.3^3) = 7.136 px
  // low, where at rest they stand whole.
  const first = at('start', 0.4 + (2.2 * 0.3) / 7), label = (picture) => picture.written.filter((each) => each.text === 'as shipped').map((each) => [each.x, each.y, each.alpha]);
  assert.ok(same([callsIn(moving(first), 92), numbersIn(moving(first), 92), label(moving(first)), label(drawn(first))], [[[120, 99.136, 18, TRACK, 0.3]], [['01', 129, 129.136, 0.3]], [[28, 112.136, 0.3]], [[28, 105, 1]]]),
    'the first call with the words of its row');
  assert.ok(moving(moment).written.filter((each) => each.y < 60 || each.y > 440).every((each) => each.alpha === 1) && moving(moment).rects.filter((each) => each.y > 430).length === 5, 'the heading and the key at full strength');
  // From 2.8 seconds a white ring closes around the two calls of r03 and its number, 40 px wide and 35 high: 2.89 seconds
  // in it is 0.3 closed, 6 * (1 - 4 * 0.3^3) = 5.352 px out, and 3.31 seconds in it is closed and 0.4 gone.
  assert.ok(same([rings(moving(at('start', 2.89))), rings(moving(at('start', 3.31)))], [[[153.648, 84.648, 50.704, 45.704, INK, 1, 1.5]], [[159, 90, 40, 35, INK, 0.6, 1.5]]]), 'the ring on r03');
  assert.deepEqual([rings(moving(at('start', 2.79))), rings(moving(at('start', 3.56))), drawn(at('start', 2.89)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the line over the outage grows with its calls as they come, its words come with the first of them, and a red ring closes around the calls of the outage as shipped', () => {
  // 0.4325 seconds into the step, 0.3 of the first call of the outage has come: the line is 0.3 * 20 - 2 = 4 long and
  // its words are at 0.3 strength 7.136 px low, where at rest the line is 18 and the words stand whole.
  const early = at('storm', 0.4325);
  assert.ok(same([lineOf(moving(early), 92), lineOf(drawn(early), 92), downWords(moving(early)), downWords(drawn(early)), callsIn(moving(early), 92).slice(7)],
    [[[260, 4, INK]], [[260, 18, INK]], [[260, 88.136, 0.3]], [[260, 81, 1]], [[260, 99.136, 18, RED, 0.3]]]), 'the line and its words with the first call of the outage');
  // As the first call of the outage starts to come, 0.05 of it, the line is 0.05 * 20 - 2 long, less than nothing, so
  // not long at all, and its words are at 0.05 strength 8 * (1 - 4 * 0.05^3) = 7.996 px low.
  const start = at('storm', 0.4 + (2.6 * 0.05) / 24);
  assert.ok(same([lineOf(moving(start), 92), downWords(moving(start))], [[[260, 0, INK]], [[260, 88.996, 0.05]]]), 'the line not yet long at all');
  // 0.4 + 2.6 * 12.4 / 24 seconds in, 12.4 of the 24 calls: the line is 12.4 * 20 - 2 = 246 long where at rest 258, and
  // the first try of r11 with its number is at 0.4 strength 5.952 px low.
  const later = at('storm', 0.4 + (2.6 * 12.4) / 24);
  assert.ok(same([lineOf(moving(later), 92), lineOf(drawn(later), 92), callsIn(moving(later), 92).slice(19), numbersIn(moving(later), 92).slice(-1)],
    [[[260, 246, INK]], [[260, 258, INK]], [[500, 97.952, 18, RED, 0.4]], [['11', 509, 127.952, 0.4]]]), 'the line growing with the calls');
  // From 3.2 seconds a red ring closes around the 24 calls of the outage and their numbers, 480 px wide.
  assert.ok(same([rings(moving(at('storm', 3.29))), rings(moving(at('storm', 3.59)))], [[[253.648, 84.648, 490.704, 45.704, RED, 1, 1.5]], [[259, 90, 480, 35, RED, 0.9, 1.5]]]), 'the ring on the outage');
  assert.deepEqual([rings(moving(at('storm', 3.19))), rings(moving(at('storm', 3.96))), drawn(at('storm', 3.29)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the calls as shipped after the outage rise in, and the result as shipped rises in', () => {
  // 0.4 + 1.6 * 2.4 / 7 seconds in, 2.4 of the 7 calls after the outage: r15 and r16 whole, and r17 at 0.4 strength.
  const moment = at('shipped', 0.4 + (1.6 * 2.4) / 7);
  assert.ok(same([callsIn(moving(moment), 92).slice(31), numbersIn(moving(moment), 92).slice(-3), callsIn(drawn(moment), 92).slice(33)],
    [[[740, 92, 18, TRACK, 1], [760, 92, 18, TRACK, 1], [780, 97.952, 18, TRACK, 0.4]], [['15', 749, 122, 1], ['16', 769, 122, 1], ['17', 789, 127.952, 0.4]], [[780, 92, 18, TRACK, 1]]]), 'r17 rising in');
  // 0.4 seconds into the step a trace of a call, too small to add to 31, counts as a call at rest, so the picture at rest
  // draws 32 calls; in motion that call has not come at all, and neither it nor its number is drawn.
  const edge = at('shipped', 0.4);
  assert.deepEqual([scene(edge).shipped, scene(edge).motion.shipped, callsIn(drawn(edge), 92).length, callsIn(moving(edge), 92).length, numbersIn(moving(edge), 92).filter((each) => each[0] === '15')], [32, 31, 32, 31, []],
    'no call at no strength');
  assert.ok(same(results(moving(at('shipped', 2.75))).map((each) => [each.color, each.y, each.alpha]), [[RED, 393.136, 0.3]]), 'the result as shipped rising in');
});

test('in motion the words of the row of the rule come, the line at half grows with an ease, the bars grow with an ease as their calls come, and a white ring closes on the word half', () => {
  // 0.64 seconds into the step, 0.3 of the way from 0.4 to 1.2 seconds: the words at 0.3 strength 7.136 px low, and the
  // line at half 438 * 4 * 0.3^3 = 47.304 long, where at rest they stand whole and the line is 438.
  const early = at('budget', 0.64);
  assert.ok(same([wordsOf(moving(early)), halfLine(moving(early)), wordsOf(drawn(early)), halfLine(drawn(early))],
    [[['with the rule', 28, 196.136, 0.3], ['the budget', 28, 265.136, 0.3], ['half', 564, 257.136, 0.3]], [[120, 246, 47.304, DIM]], [['with the rule', 28, 189, 1], ['the budget', 28, 258, 1], ['half', 564, 250, 1]], [[120, 246, 438, DIM]]]),
    'the words and the line at half');
  // 0.4 + 2.2 * 3.4 / 7 seconds in, 3.4 of the 7 calls: the retry of r03 at 0.4 strength 5.952 px low, and its bar,
  // 3.5 tokens, 28 * 4 * 0.4^3 = 7.168, so 7 high, where at rest 28.
  const moment = at('budget', 0.4 + (2.2 * 3.4) / 7);
  assert.ok(same([callsIn(moving(moment), 176).slice(3), barsOf(moving(moment)), barsOf(drawn(moment)).slice(3)],
    [[[180, 189.952, 10, TRACK, 0.4]], [[120, 32, GREEN], [140, 32, GREEN], [160, 24, GREEN], [180, 7, GREEN]], [[180, 28, GREEN]]]), 'the bar of the retry of r03 growing');
  // The first two lines of what the rule does rise in: at 0.3 strength 0.45 and 2.55 seconds in.
  assert.ok(same([moving(at('budget', 0.45)).written.filter((each) => each.y > 290 && each.y < 305).map((each) => [each.y, each.alpha]), moving(at('budget', 2.55)).written.filter((each) => each.y > 308 && each.y < 323).map((each) => [each.y, each.alpha])],
    [[[299.136, 0.3]], [[317.136, 0.3]]]), 'the lines of the rule rising in');
  // From 3 seconds a white ring closes on half, 4 characters.
  assert.ok(same([rings(moving(at('budget', 3.09))), rings(moving(at('budget', 3.51)))], [[[555.648, 233.648, 41.904, 24.704, INK, 1, 1.5]], [[561, 239, 31.2, 14, INK, 0.6, 1.5]]]), 'the ring on half');
  assert.deepEqual([rings(moving(at('budget', 2.99))), rings(moving(at('budget', 3.76))), drawn(at('budget', 3.09)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the calls of the outage with the rule rise in with their bars, a white ring closes around the call after which no retry is sent, and a red ring around the calls of the outage', () => {
  // 0.4 + 2.6 * 1.4 / 9 seconds in, 1.4 of the 9 calls of the outage: the retry of r07 at 0.4 strength 5.952 px low, its
  // bar, 2 tokens, 16 * 0.256 = 4.096, so 4 high, where at rest 16; the line 1.4 * 20 - 2 = 26 long where at rest 38;
  // and its words whole.
  const moment = at('pause', 0.4 + (2.6 * 1.4) / 9);
  assert.ok(same([callsIn(moving(moment), 176).slice(7), barsOf(moving(moment)).slice(7), barsOf(drawn(moment)).slice(7), lineOf(moving(moment), 176), lineOf(drawn(moment), 176), downWords(moving(moment)).slice(1)],
    [[[260, 176, 18, RED, 1], [280, 189.952, 10, RED, 0.4]], [[260, 24, GREEN], [280, 4, DIM]], [[260, 24, GREEN], [280, 16, DIM]], [[260, 26, INK]], [[260, 38, INK]], [[260, 165, 1]]]), 'the retry of r07 rising in');
  // The retry of r07, the second call of the outage, has come whole 0.4 + 2.6 * 2 / 9 seconds in, and 0.2 seconds later
  // a white ring closes around it and its bar, 20 px wide and from 174 to 264: 0.09 seconds after it came it is 0.3
  // closed, and 0.49 seconds after it is closed and 0.35 gone.
  const came = 0.4 + (2.6 * 2) / 9 + 0.2;
  assert.ok(same([rings(moving(at('pause', came + 0.09))), rings(moving(at('pause', came + 0.49)))], [[[273.648, 168.648, 30.704, 100.704, INK, 1, 1.5]], [[279, 174, 20, 90, INK, 0.65, 1.5]]]), 'the ring on the retry of r07');
  assert.deepEqual([rings(moving(at('pause', came - 0.01))), rings(moving(at('pause', came + 0.76))), drawn(at('pause', came + 0.09)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  // From 3.6 seconds a red ring closes around the 9 calls of the outage and their numbers, 180 px wide.
  assert.ok(same([rings(moving(at('pause', 3.69))), rings(moving(at('pause', 4.11)))], [[[253.648, 168.648, 190.704, 45.704, RED, 1, 1.5]], [[259, 174, 180, 35, RED, 0.6, 1.5]]]), 'the ring on the outage');
  assert.deepEqual([rings(moving(at('pause', 3.59))), rings(moving(at('pause', 4.36))), drawn(at('pause', 3.69)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  assert.ok(same(moving(at('pause', 3.35)).written.filter((each) => each.y > 326 && each.y < 341).map((each) => [each.y, each.alpha]), [[335.136, 0.3]]), 'the third line of the rule rising in');
});

test('in motion the calls with the rule after the outage rise in, a red ring closes around r18 and its bar, and the result of the rule rises in', () => {
  // 1.28 seconds into the step, 3.3 of the 6 calls after the outage: r18 with its number at 0.3 strength 7.136 px low,
  // and its bar, half a token, 4 * 0.108 = 0.432, so not drawn at all, where at rest it is 4 high.
  const moment = at('after', 1.28);
  assert.ok(same([callsIn(moving(moment), 176).slice(19), numbersIn(moving(moment), 176).slice(-1), barsOf(moving(moment)).slice(-3), barsOf(drawn(moment)).slice(-3)],
    [[[500, 183.136, 18, RED, 0.3]], [['18', 509, 213.136, 0.3]], [[440, 4, DIM], [460, 8, DIM], [480, 12, DIM]], [[460, 8, DIM], [480, 12, DIM], [500, 4, DIM]]]), 'r18 rising in');
  // From 2.2 seconds a red ring closes around r18, its number and its bar.
  assert.ok(same([rings(moving(at('after', 2.29))), rings(moving(at('after', 2.69)))], [[[493.648, 168.648, 30.704, 100.704, RED, 1, 1.5]], [[499, 174, 20, 90, RED, 0.65, 1.5]]]), 'the ring on r18');
  assert.deepEqual([rings(moving(at('after', 2.19))), rings(moving(at('after', 2.96))), drawn(at('after', 2.29)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  assert.ok(same(results(moving(at('after', 2.75))).map((each) => [each.color, each.y, each.alpha]), [[RED, 386, 1], [GREEN, 411.136, 0.3]]), 'the result of the rule rising in');
});

test('in motion the practice line and the result of the practice variation rise in', () => {
  assert.ok(same([moving(at('practice', 0.55)).written.filter((each) => each.color === AMBER && each.y > 360 && each.y < 380).map((each) => [each.y, each.alpha]), results(moving(at('practice', 2.8))).map((each) => [each.color, each.y, each.alpha])],
    [[[371.136, 0.3]], [[RED, 386, 1], [GREEN, 404, 1], [AMBER, 427.952, 0.4]]]), 'the practice line and its result rising in');
});

test('in the other runs the rings close only on what the picture draws, in their turns, and the calls come at the pace of their number', () => {
  const at_ = (name, kind, seconds) => rings(moving(atIn(runNamed(name), kind, seconds), runNamed(name).of));
  // A backend that is never down: 22 calls before it, all in the first step, 0.4 + 2.2 * 2.4 / 22 seconds in 2.4 of
  // them, so the first try of r03 at 0.4 strength; the ring on r03 and the ring on half, and no other.
  const well = runNamed('a backend that is never down');
  assert.ok(same([callsIn(moving(atIn(well, 'start', 0.4 + (2.2 * 2.4) / 22), well.of), 92).slice(2), at_(well.name, 'start', 2.89), at_(well.name, 'budget', 3.09), at_(well.name, 'storm', 3.29), at_(well.name, 'pause', 3.69), at_(well.name, 'after', 2.29)],
    [[[160, 97.952, 18, RED, 0.4]], [[153.648, 84.648, 50.704, 45.704, INK, 1, 1.5]], [[555.648, 233.648, 41.904, 24.704, INK, 1, 1.5]], [], [], []]), 'a backend that is never down');
  // An outage at the start: no ring in the first step or on half in the step of the budget, where the row of the rule
  // has no call yet; its words and the line at half come in the step of the pause, 0.64 seconds in at 0.3 strength, the
  // line 418 * 0.108 = 45.144 long; the ring on the retry of r01, the second of 5 calls of the outage, 0.2 seconds after
  // 0.4 + 2.6 * 2 / 5 = 1.44 seconds; the ring on the 5 calls; and the ring on r10, lost, at 320.
  const early = runNamed('an outage at the start');
  assert.ok(same([at_(early.name, 'start', 2.89), at_(early.name, 'storm', 3.29), at_(early.name, 'budget', 3.09), wordsOf(moving(atIn(early, 'pause', 0.64), early.of)), halfLine(moving(atIn(early, 'pause', 0.64), early.of)),
    at_(early.name, 'pause', 1.73), at_(early.name, 'pause', 3.69), at_(early.name, 'after', 2.29)],
    [[], [[113.648, 84.648, 250.704, 45.704, RED, 1, 1.5]], [], [['with the rule', 28, 196.136, 0.3], ['the budget', 28, 265.136, 0.3], ['half', 544, 257.136, 0.3]], [[120, 246, 45.144, DIM]],
      [[133.648, 168.648, 30.704, 100.704, INK, 1, 1.5]], [[113.648, 168.648, 110.704, 45.704, RED, 1, 1.5]], [[313.648, 168.648, 30.704, 100.704, RED, 1, 1.5]]]), 'an outage at the start');
  // One request, of the outage: the second of its 2 calls with the rule is the last call of the outage, so its ring
  // comes 0.2 seconds after 3.0 seconds, and 3.69 seconds in it is 0.35 gone as the ring on the outage is 0.3 closed.
  const one = 'one request, of the outage';
  assert.ok(same([at_(one, 'storm', 3.29), at_(one, 'budget', 3.09), at_(one, 'pause', 3.29), at_(one, 'pause', 3.69)],
    [[[113.648, 84.648, 70.704, 45.704, RED, 1, 1.5]], [], [[133.648, 168.648, 30.704, 100.704, INK, 1, 1.5]], [[139, 174, 20, 90, INK, 0.65, 1.5], [113.648, 168.648, 50.704, 45.704, RED, 1, 1.5]]]), 'one request');
  // Six requests lost after the outage: rings on the first four only, 0.3 seconds apart, and none on the fifth, which
  // would come at 3.4 seconds.
  const six = 'six requests lost after the outage';
  assert.ok(same([at_(six, 'after', 2.29), at_(six, 'after', 2.59), at_(six, 'after', 3.19), at_(six, 'after', 3.49), at_(six, 'after', 3.79)],
    [[[413.648, 168.648, 30.704, 100.704, RED, 1, 1.5]], [[419, 174, 20, 90, RED, 0.9, 1.5], [433.648, 168.648, 30.704, 100.704, RED, 1, 1.5]],
      [[439, 174, 20, 90, RED, 0.15, 1.5], [459, 174, 20, 90, RED, 0.9, 1.5], [473.648, 168.648, 30.704, 100.704, RED, 1, 1.5]], [[459, 174, 20, 90, RED, 0.15, 1.5], [479, 174, 20, 90, RED, 0.9, 1.5]], [[479, 174, 20, 90, RED, 0.15, 1.5]]]),
    'no more than four');
  // Three requests lost before the outage: the ring on r01 and its retry, the first two calls; the ring on the first try
  // of r07, the first of 8 calls of the outage, 0.2 seconds after 0.4 + 2.6 / 8 = 0.725 seconds; and the rings on r03,
  // r04 and r05, which came in the step of the budget, at 200, 220 and 240.
  const lostEarly = 'requests lost before the outage';
  assert.ok(same([at_(lostEarly, 'start', 2.89), at_(lostEarly, 'pause', 1.015), at_(lostEarly, 'after', 2.29), at_(lostEarly, 'after', 2.89)],
    [[[113.648, 84.648, 50.704, 45.704, INK, 1, 1.5]], [[273.648, 168.648, 30.704, 100.704, INK, 1, 1.5]], [[193.648, 168.648, 30.704, 100.704, RED, 1, 1.5]],
      [[199, 174, 20, 90, RED, 0.15, 1.5], [219, 174, 20, 90, RED, 0.9, 1.5], [233.648, 168.648, 30.704, 100.704, RED, 1, 1.5]]]), 'requests lost before the outage');
  // A budget of six: half is 3, so the word stands at 242 and its ring at 231, past the 24 calls at 604; the third try
  // of r07, the third of 4 calls of the outage, takes the budget to 3, and its ring comes 0.2 seconds after
  // 0.4 + 2.6 * 3 / 4 = 2.35 seconds.
  const six_ = 'a budget of six and a shorter outage';
  assert.ok(same([at_(six_, 'budget', 3.09), at_(six_, 'pause', 2.64), at_(six_, 'pause', 3.69)],
    [[[595.648, 225.648, 41.904, 24.704, INK, 1, 1.5]], [[293.648, 168.648, 30.704, 100.704, INK, 1, 1.5]], [[253.648, 168.648, 90.704, 45.704, RED, 1, 1.5]]]), 'a budget of six');
  // No request at all: nothing but the heading and the key, and no ring, at any moment.
  const none = runNamed('no request at all');
  for (let t = 0; t <= none.line.duration; t += 0.05) assert.ok(moving(t, none.of).strokes.length === 0 && moving(t, none.of).rects.filter((each) => each.y < 430).length === 0, `no request at ${t.toFixed(2)}`);
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the calls as shipped and the calls before the outage and in it, the same with
  // the rule, the requests lost, and the number of its rings.
  assert.deepEqual(RUNS.map((c) => [c.name, c.traced.shipped.calls.length, outageOf(c.traced, c.traced.shipped.calls), c.traced.rule.calls.length, outageOf(c.traced, c.traced.rule.calls), c.traced.rule.lost, scheduleOf(c.traced).length]),
    [['the lesson', 38, [7, 24], 22, [7, 9], ['r18'], 6], ['a backend that is never down', 22, [22, 0], 22, [22, 0], [], 2], ['an outage at the start', 29, [0, 12], 21, [0, 5], ['r10'], 4], ['one request, of the outage', 3, [0, 3], 2, [0, 2], [], 3],
      ['no request at all', 0, [0, 0], 0, [0, 0], [], 0], ['six requests lost after the outage', 34, [6, 16], 21, [6, 9], ['r15', 'r16', 'r17', 'r18', 'r19', 'r20'], 8],
      ['requests lost before the outage', 33, [11, 16], 22, [8, 8], ['r03', 'r04', 'r05'], 8], ['a budget of six and a shorter outage', 26, [7, 6], 24, [7, 4], [], 5]], 'what each run is');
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
  assert.equal(count, 1501 + 7 * 601, 'every moment counted');
  assert.ok(held > 570 && moved > 2600, `${held} moments with a ring, ${moved} in motion`);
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
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: every call that has come whole in its place with its number, the line over the outage over every
  // call of it drawn, the words of the rows and the line at half whole, every bar at its height, and each line of text
  // in its place at its strength.
  const start = drawn(at('start', 0.4 + (2.2 * 3.4) / 7)), storm = drawn(at('storm', 0.4 + (2.6 * 12.4) / 24)), budget = drawn(at('budget', 0.64)), pause = drawn(at('pause', 0.4 + (2.6 * 1.4) / 9));
  assert.ok(same([callsIn(start, 92).map((each) => each.slice(1)), numbersIn(storm, 92).map((each) => each.slice(2)), lineOf(storm, 92), downWords(storm), wordsOf(budget).map((each) => each.slice(2)), halfLine(budget), barsOf(pause).slice(7), lineOf(pause, 176)],
    [[[92, 18, TRACK, 1], [92, 18, TRACK, 1], [92, 18, RED, 1], [100, 10, TRACK, 1]], Array.from({ length: 11 }, () => [122, 1]), [[260, 258, INK]], [[260, 81, 1]], [[189, 1], [258, 1], [250, 1]], [[120, 246, 438, DIM]], [[260, 24, GREEN], [280, 16, DIM]], [[260, 38, INK]]]),
    'the calls, the numbers, the lines and the bars');
  const lines = [drawn(at('budget', 0.45)), drawn(at('practice', 0.55)), drawn(at('after', 2.75))].map((picture) => picture.written.filter((each) => each.y > 290 && each.y < 430 && each.alpha < 1).map((each) => [each.y, each.alpha]));
  assert.ok(same(lines, [[[292, 0.3]], [[364, 0.3]], [[404, 0.3]]]), 'the lines of text in their places at their strength');
});
