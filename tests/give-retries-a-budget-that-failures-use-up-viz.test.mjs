// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, backend, settle, mayRetry, asShipped, byTheRule, summed, practiceRun, parts, struck, shown, tryWord, several, all, X_NOTE, CALLS, BUDGET, NOTES, TEXT, W, H }
  from '../scenarios/give-retries-a-budget-that-failures-use-up/visuals/retryBudgetModel.js';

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
