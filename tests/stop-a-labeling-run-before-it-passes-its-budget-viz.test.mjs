// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, teacher, cost, dollars, asShipped, byTheRule, run, reach, placeOf, several, all, X_NOTE, AXIS, ROW, NOTES, TEXT, W, H }
  from '../scenarios/stop-a-labeling-run-before-it-passes-its-budget/visuals/spendCapModel.js';

const from = (relative) => new URL(`../scenarios/stop-a-labeling-run-before-it-passes-its-budget/python/fixtures/${relative}`, import.meta.url);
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
const BUDGET = expected.budget, ROWS = expected.rows, STEPS = expected.rule.steps;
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
// Money as text, made another way: the digits of the whole number, with a point six places from the end.
const money = (amount) => { const digits = String(amount).padStart(7, '0'); return `$${digits.slice(0, -6)}.${digits.slice(-6)}`; };
// Places in the picture, worked out here. The whole width of 700 from 150 stands for the largest amount in the
// picture, which is the bill of the run as it shipped. The estimate is a bar at 94, the calls of the run as it
// shipped are segments at 144, and those of the rule are segments at 204, each 18 high and one less than its
// money wide, with the name of its ticket in the middle. What the next call could cost is a bar of 4 at 195.
const WIDEST = expected.shipped.spent;
const xOf = (amount, widest = WIDEST) => 150 + Math.round((amount / widest) * 700);
const Y = { estimate: 94, shipped: 144, rule: 204, aside: 195 };
const boxes = (calls) => calls.map(([name, begin, end, color]) => [xOf(begin) + 1, Math.max(1, xOf(end) - xOf(begin) - 1), 18, color]);
const namesOf = (calls) => calls.filter(([name, begin, end]) => xOf(end) - xOf(begin) >= 22).map(([name, begin, end, color]) => [name, (xOf(begin) + xOf(end)) / 2, color === TRACK ? INK : BG]);
// The calls of the run as it shipped: each begins where the one before it ended, and is red when the money has
// passed the budget by its end.
const SHIPPED = (() => { let sum = 0; return ROWS.map((row) => { const begin = sum; sum += row.cost; return [row.name, begin, sum, sum > BUDGET ? RED : TRACK]; }); })();
const RULED = STEPS.map((step) => [step.name, step.before, step.after, GREEN]);
const rowOf = (picture, y) => picture.rects.filter((rect) => rect.y === y).map((rect) => [rect.x, rect.w, rect.h, rect.color]);
const namesIn = (picture, y) => picture.written.filter((entry) => entry.y === y + 13 && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const budgetBar = (picture) => picture.rects.filter((rect) => rect.w === 2 && rect.y === 78).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'right' ? entry.x : (entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide); };
const leftOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'right' ? entry.x - wide : (entry.align === 'center' ? entry.x - wide / 2 : entry.x); };
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped, trace.rule.labeled, trace.rule.spent, trace.rule.stopped, trace.rule.steps.map((step) => [step.name, step.before, step.set_aside, step.after]), trace.rows.map((row) => row.worst), trace.practice, reach(trace)],
    [{ estimate: 14460, labeled: 8, spent: 48360 }, 3, 19350, 't4', [['t1', 0, 7860, 6510], ['t2', 6510, 13950, 10650], ['t3', 10650, 19350, 19350]], [7860, 7440, 8700, 7050, 8100, 7560, 8430, 7320],
      { at_once: 4, shipped: { labeled: 4, spent: 24000, groups: 1 }, answer: { labeled: 3, spent: 19350, groups: 2 } }, 48360]);
  // The parts of the port on seeded tickets, against counts made another way.
  const next = seeded(1371);
  for (let round = 0; round < 300; round += 1) {
    const tickets = Array.from({ length: Math.floor(next() * 13) }, (unused, place) => [`k${place}`, 100 + Math.floor(next() * 900), 20 + Math.floor(next() * 381)]);
    const given = { budget: Math.floor(next() * 90000), prices: [1 + Math.floor(next() * 5), 5 + Math.floor(next() * 20)], limit: 400, tickets, at_once: 1 + Math.floor(next() * 6) };
    const price = (tokensIn, tokensOut) => tokensIn * given.prices[0] + tokensOut * given.prices[1];
    // The rule: the longest beginning of the tickets for which what is spent and the next worst case fit the budget.
    let labeled = 0, spent = 0;
    const steps = [];
    while (labeled < tickets.length && spent + price(tickets[labeled][1], 400) <= given.budget) {
      steps.push({ name: tickets[labeled][0], before: spent, set_aside: spent + price(tickets[labeled][1], 400), after: spent + price(tickets[labeled][1], tickets[labeled][2]) });
      spent += price(tickets[labeled][1], tickets[labeled][2]);
      labeled += 1;
    }
    const estimate = tickets.reduce((sum, ticket) => sum + ticket[1] * given.prices[0], 0), bill = tickets.reduce((sum, ticket) => sum + price(ticket[1], ticket[2]), 0);
    const where = `round ${round}`;
    assert.deepEqual(byTheRule(given), { labeled, spent, stopped: labeled < tickets.length ? tickets[labeled][0] : null, steps }, where);
    assert.deepEqual(asShipped(given), estimate > given.budget ? { estimate, labeled: 0, spent: 0 } : { estimate, labeled: tickets.length, spent: bill }, where);
    const answer = run(given, given.at_once, true), shipped = run(given, given.at_once, false), single = run(given, 1, true);
    assert.ok(answer.spent <= given.budget && spent <= given.budget && shipped.labeled >= answer.labeled && answer.groups <= answer.labeled && answer.labeled <= answer.groups * given.at_once, where);
    assert.deepEqual([[single.labeled, single.spent, single.groups], run(given, 1, false), answer.labeled <= labeled], [[labeled, spent, labeled], single, true], `with one call at a time the practice file is the rule, ${where}`);
    const traced = buildTrace(given);
    assert.deepEqual([traced.rows.length, traced.rows.every((row, place) => row.cost === price(tickets[place][1], tickets[place][2]) && row.worst >= row.cost && row.input === tickets[place][1] * given.prices[0]), reach(traced) >= given.budget], [tickets.length, true, true], where);
    const amount = Math.floor(next() * 10 ** (1 + Math.floor(next() * 9)));
    assert.equal(dollars(amount), money(amount), `${amount}`);
  }
  assert.deepEqual([asShipped({ ...data, budget: 14460 }), asShipped({ ...data, budget: 14459 }), byTheRule({ ...data, budget: 19350 }).labeled, byTheRule({ ...data, budget: 19349 }).labeled],
    [{ estimate: 14460, labeled: 8, spent: 48360 }, { estimate: 14460, labeled: 0, spent: 0 }, 3, 2], 'an estimate that is the whole budget lets the run begin, and a call whose worst case fits to the millionth is made');
  assert.deepEqual([teacher(['t1', 620, 310]), cost([3, 15], 620, 310), cost([3, 15], 350, 400), dollars(0), dollars(650), dollars(1234567), dollars(12000000), several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']),
    placeOf(trace, 0), placeOf(trace, 48360), placeOf(trace, 20000), xOf(20000)],
    [['label of t1', 620, 310], 6510, 7050, '$0.000000', '$0.000650', '$1.234567', '$12.000000', '1 ticket', '0 tickets', 'a', 'a and b', 'a, b, and c', 150, 850, 439, 439]);
  for (let amount = 0; amount <= WIDEST; amount += 371) assert.equal(placeOf(trace, amount), xOf(amount), `the place of ${amount}`);
  // Other inputs, on which the words fall another way.
  const roomy = other({ budget: 60000 }), tight = other({ budget: 5000 }), one = other({ budget: 8000 }), exact = other({ budget: 48360 }), single = other({ tickets: data.tickets.slice(0, 1) }), alone = other({ at_once: 1 }), none = other({ tickets: [] });
  const flush = other({ budget: 19350 });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([[roomy.traced.rule.labeled, roomy.traced.rule.stopped], roomy.words.includes('The run labels 8 of 8 tickets for $0.048360: $0.011640 under the budget.'), roomy.words.includes('The calls of t2, t3, t4, t5, t6, t7, and t8 are made the same way, and $0.048360 is spent.'),
    roomy.words.includes('No call could pass the budget, so the run goes to the end: 8 of 8 tickets labeled for $0.048360, and $0.011640 is left.'), results(end(roomy)).map((entry) => entry.text), onLine(end(roomy), 242), rowOf(end(roomy), 195),
    onLine(end(roomy), 86), budgetBar(end(roomy)), rowOf(end(roomy), 204).length, rowOf(end(roomy), 144).map((rect) => rect[3]).includes(RED)],
    [[8, null], true, true, true, ['as shipped: 8 of 8 tickets labeled for $0.048360, $0.011640 under the budget', 'with the rule: 8 of 8 tickets labeled for $0.048360, and $0.011640 is left', 'practice: $0.048360 as the file shipped, and $0.048360 with the answer'], [], [],
      [['budget $0.060000', 844, INK]], [[850, 78, 2, 150, INK]], 8, false],
    'with room for everything no call is stopped, nothing is red, and the words of the budget stand on the left of a bar at the right edge');
  assert.deepEqual([[tight.traced.shipped.labeled, tight.traced.rule.labeled, tight.traced.rule.stopped], tight.words.includes('That is over the budget, so the run does not begin: no ticket is labeled.'), tight.words.includes('As shipped the run is all or nothing: with an estimate over the budget, nothing is spent and nothing is labeled'),
    tight.words.includes('For t1 that is $0.007860, more than the budget, so no call is made.'), tight.words.includes('Here no call is made, and nothing is spent.'), tight.words.includes('So the run stops before that call: 0 of 8 tickets labeled for $0.000000, and $0.005000 is left.'),
    results(end(tight)).map((entry) => entry.text).slice(0, 2), onLine(end(tight), 157), rowOf(end(tight), 144), rowOf(end(tight), 204), rowOf(end(tight), 94).map((rect) => rect[3]), onLine(end(tight), 242), rowOf(end(tight), 195).map((rect) => rect[3])],
    [[0, 0, 't1'], true, true, true, true, true, ['as shipped: the estimate is over the budget, and no ticket is labeled', 'with the rule: 0 of 8 tickets labeled for $0.000000, and $0.005000 is left'], [['as shipped', 28, INK], ['the run does not begin', 150, DIM]], [], [], [RED],
      [['the call of t1 could cost $0.007860: stop', 150, RED]], [RED]],
    'with a budget under the estimate the run as it shipped does not begin, the bar of the estimate is red, and with the rule the first call is the one that is not made');
  assert.deepEqual([[one.traced.shipped.labeled, one.traced.rule.labeled, one.traced.rule.stopped], one.words.includes('It costs $0.006510. After a call, what it really cost is added, and the rest of what was set aside is free again. $0.006510 is spent.'),
    one.words.includes('The call of t2 could cost $0.007440'), one.words.includes('$0.010650, $0.002650 over the budget. With their worst cases counted: $0.006510.'), exact.words.includes('The run labels 8 of 8 tickets for $0.048360: the whole budget.'),
    exact.words.includes('So the run stops before that call: 7 of 8 tickets labeled for $0.043140, and $0.005220 is left.'), rowOf(end(exact), 144).map((rect) => rect[3]).includes(RED), single.words.includes('to label 1 ticket, with a budget of $0.020000'),
    single.words.includes('The run labels 1 of 1 ticket for $0.006510: $0.013490 under the budget.'), single.words.includes('so the run goes to the end: 1 of 1 ticket labeled for $0.006510'), alone.words.includes('Practice variation: 1 call goes out at once.'),
    onLine(end(alone), 364)[0][0], none.words.includes('to label 0 tickets'), none.words.includes('Here there is no ticket, so no call is made.'), none.words.includes('Here no call is made, and nothing is spent.'), results(end(none)).map((entry) => entry.text).slice(0, 2)],
    [[0, 1, 't2'], true, true, true, true, true, false, true, true, true, true, 'practice: 1 call at once, and the worst cases of the calls on their way count as spent', true, true, true,
      ['as shipped: 0 of 0 tickets labeled for $0.000000, $0.020000 under the budget', 'with the rule: 0 of 0 tickets labeled for $0.000000, and $0.020000 is left']],
    'one call and then a stop; a bill that is the whole budget is not red; one ticket and one call are not plural; with no ticket nothing is said to be called');
  // The width of the money is the largest amount of the picture, whichever that is: nothing is drawn past it.
  const ends = (picture) => Math.max(...picture.rects.filter((rect) => rect.y < 430).map((rect) => rect.x + rect.w));
  assert.deepEqual([reach(tight.traced), rowOf(end(tight), 94).map((rect) => rect[0] + rect[1]), reach(exact.traced), rowOf(end(exact), 195).map((rect) => [rect[0] + rect[1], rect[3]]), [roomy, tight, one, exact, single, alone, none, flush].map((some) => ends(end(some)) <= 852),
    flush.words.includes('So the run stops before that call: 3 of 8 tickets labeled for $0.019350, and nothing is left.'), results(end(flush))[1].text, reach(none.traced), reach(other({ tickets: [], budget: 0 }).traced)],
    [14460, [850], 50460, [[850, RED]], [true, true, true, true, true, true, true, true], true, 'with the rule: 3 of 8 tickets labeled for $0.019350, and nothing is left', 20000, 1],
    'an estimate over the budget is the widest thing of its picture, and so is a call that was not made after the last one that was; a run that spends its budget to the millionth has nothing left');
  for (const some of [roomy, tight, one, exact, single, alone, none, flush]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) {
      const picture = drawn(t, some.of);
      assert.ok(picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && leftOf(entry) >= 0 && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
    }
  }
  assert.deepEqual([data.budget, data.prices, data.limit, data.tickets.length, data.at_once, data.tickets[3]], [20000, [3, 15], 400, 8, 4, ['t4', 350, 240]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'estimate', 'shipped', 'first', 'more', 'stop', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit pays a teacher model to label 8 tickets, with a budget of $0.020000. A million tokens cost $3 to read and $15 to write, and an answer may be 400 tokens long at the most.',
    'Before the run, the script that shipped adds up what the input costs: $0.014460. That is within the budget, so the run begins. What the teacher will write is not in the estimate.',
    'Nobody looks at the money again. The run labels 8 of 8 tickets for $0.048360: $0.028360 over the budget.', 'With the rule, the most that a call can cost is set aside before the call: its input and an answer of 400 tokens. For t1 that is $0.007860, within the budget, so the call is made. It costs $0.006510.',
    'After a call, what it really cost is added, and the rest of what was set aside is free again. The calls of t2 and t3 are made the same way, and $0.019350 is spent.',
    'The call of t4 could cost $0.007050, and with it the run could pass the budget. So the run stops before that call: 3 of 8 tickets labeled for $0.019350, and $0.000650 is left.',
    'Practice variation: 4 calls go out at once. As the practice file shipped, the calls that are on their way are not counted: $0.024000, $0.004000 over the budget. With their worst cases counted: $0.019350.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 tickets, a budget of $0.020000; a million tokens cost $3 to read and $15 to write', 'as shipped: the input alone was estimated at $0.014460, so the run began\n  8 of 8 tickets labeled for $0.048360: $0.028360 over the budget',
    'with the rule: 3 of 8 tickets labeled for $0.019350, and $0.000650 is left\n  the run stopped before t4, whose call could have cost $0.007050\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '3 of 8 tickets labeled for $0.019350, in 2 groups\nwith twice the budget: 6 of 8 tickets labeled for $0.034860, in 2 groups\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the budget is a bar at two cents, and the estimate from the input alone ends before it', () => {
  const early = drawn(0.2);
  assert.deepEqual([budgetBar(early), onLine(early, 86), rowOf(early, 94), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color])],
    [[], [], [], [['a budget of $0.020000 for 8 tickets: when does the run stop?', 28, 30, INK], ['money from left to right: a segment for each call, and a bar at the budget', 28, 50, DIM]]]);
  const start = drawn(endOf('start'));
  assert.deepEqual([budgetBar(start), onLine(start, 86), rowOf(start, 94), onLine(start, 107), AXIS, ROW], [[[xOf(BUDGET), 78, 2, 150, INK]], [['budget $0.020000', xOf(BUDGET) + 8, INK]], [], [], { left: 150, wide: 700, top: 78, bottom: 228 }, { estimate: 94, shipped: 144, rule: 204, high: 18 }],
    'the bar of the budget runs from over the first row to under the last, with its words on the right of it');
  const half = beatOf('estimate').start + 0.4 + 0.5;
  assert.deepEqual([rowOf(drawn(half), 94).map((rect) => rect[0]), rowOf(drawn(half), 94)[0][1] < xOf(14460) - 151, onLine(drawn(half), 126)], [[151], true, []], 'the bar of the estimate grows from the left');
  const estimate = drawn(endOf('estimate'));
  assert.deepEqual([rowOf(estimate, 94), onLine(estimate, 107), onLine(estimate, 126), rowOf(estimate, 144), onLine(estimate, 157), expected.shipped.estimate, ROWS.reduce((sum, row) => sum + row.input, 0), xOf(14460) < xOf(BUDGET)],
    [[[151, xOf(14460) - 151, 18, DIM]], [['the estimate', 28, INK]], [['$0.014460: the input alone', 150, DIM]], [], [], 14460, 14460, true],
    'the estimate is the cost of the input of the eight tickets, and its bar ends before the bar of the budget');
  assert.deepEqual([150 + 26 * 6.3 * 1.1 < xOf(BUDGET), 28 + 13 * 6.3 * 1.1 < 150, xOf(BUDGET) + 8 + 16 * 6.3 * 1.1 < W, 86 < 94 - 4, 126 + 4 < 144], [true, true, true, true, true], 'no words stand under the bar of the budget or run into a row');
});

test('the run as it shipped makes all eight calls, and is red from the call that passes the budget', () => {
  const some = beatOf('shipped').start + 0.4 + 1.2;
  assert.deepEqual([scene(some).shipped, rowOf(drawn(some), 144), namesIn(drawn(some), 144), onLine(drawn(some), 157), results(drawn(some)).length], [4, boxes(SHIPPED.slice(0, 4)), namesOf(SHIPPED.slice(0, 4)), [['as shipped', 28, INK]], 0],
    'the calls come one after another, each beginning where the one before it ended');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([rowOf(shipped, 144), namesIn(shipped, 144), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 3.0)).length, SHIPPED.map((call) => call[3]), SHIPPED[7][2], rowOf(shipped, 204), onLine(shipped, 217)],
    [boxes(SHIPPED), namesOf(SHIPPED), [['as shipped: 8 of 8 tickets labeled for $0.048360, $0.028360 over the budget', RED]], 0, [TRACK, TRACK, TRACK, RED, RED, RED, RED, RED], 48360, [], []],
    'eight calls to $0.048360; the first three end within the budget, and from the fourth on they are red');
  assert.deepEqual([namesOf(SHIPPED).length, xOf(SHIPPED[3][1]) < xOf(BUDGET) && xOf(BUDGET) < xOf(SHIPPED[3][2]), xOf(SHIPPED[7][2]), boxes(SHIPPED).every((box, place) => place === 0 || box[0] > boxes(SHIPPED)[place - 1][0] + boxes(SHIPPED)[place - 1][1])],
    [8, true, 850, true], 'every call has room for its name; the bar of the budget stands inside the fourth call; the last call ends at the right edge of the money; no two calls touch');
});

test('with the rule a thin bar shows what the next call could cost, and the run stops before the fourth call', () => {
  const first = beatOf('first').start, more = beatOf('more').start;
  const aside = (step) => [[xOf(step.before) + 1, xOf(step.set_aside) - xOf(step.before) - 1, 4, DIM]];
  const asideOne = drawn(first + 1.2);
  assert.deepEqual([scene(first + 1.2).rule, rowOf(asideOne, 195), onLine(asideOne, 242), rowOf(asideOne, 204), onLine(asideOne, 217), onLine(asideOne, 272), onLine(asideOne, 290)],
    [{ paid: 0, aside: 0 }, aside(STEPS[0]), [['the call of t1 could cost $0.007860', 150, DIM]], [], [['with the rule', 28, INK]], [['before a call: what is spent, and the most that the call can cost, must fit the budget', 28, INK]], []],
    'before the first call a thin bar over the row shows its worst case, and no call is paid yet');
  const paidOne = drawn(endOf('first'));
  assert.deepEqual([scene(endOf('first')).rule, rowOf(paidOne, 195), onLine(paidOne, 242), rowOf(paidOne, 204), namesIn(paidOne, 204), onLine(paidOne, 290), onLine(paidOne, 308)],
    [{ paid: 1, aside: -1 }, [], [], boxes(RULED.slice(0, 1)), namesOf(RULED.slice(0, 1)), [['the most that a call can cost: its input, and an answer of 400 tokens', 28, DIM]], []],
    'then the call is paid: a green segment as wide as what it really cost, which is less than the thin bar was');
  assert.deepEqual([[scene(more + 0.8).rule, rowOf(drawn(more + 0.8), 195), onLine(drawn(more + 0.8), 242), rowOf(drawn(more + 0.8), 204).length], [scene(more + 1.6).rule, rowOf(drawn(more + 1.6), 195), rowOf(drawn(more + 1.6), 204)],
    [scene(more + 2.3).rule, rowOf(drawn(more + 2.3), 195), onLine(drawn(more + 2.3), 242)], onLine(drawn(more + 0.8), 308)],
    [[{ paid: 1, aside: 1 }, aside(STEPS[1]), [['the call of t2 could cost $0.007440', 150, DIM]], 1], [{ paid: 2, aside: -1 }, [], boxes(RULED.slice(0, 2))], [{ paid: 2, aside: 2 }, aside(STEPS[2]), [['the call of t3 could cost $0.008700', 150, DIM]]],
      [['after a call: what it really cost is added, and the rest is free again', 28, DIM]]],
    'the second and the third call the same way: the thin bar begins at what is spent');
  const paid = drawn(endOf('more'));
  assert.deepEqual([scene(endOf('more')).rule, rowOf(paid, 204), namesIn(paid, 204), rowOf(paid, 195), STEPS.map((step) => xOf(step.set_aside) <= xOf(BUDGET)), STEPS[2].set_aside === STEPS[2].after, results(paid).length],
    [{ paid: 3, aside: -1 }, boxes(RULED), namesOf(RULED), [], [true, true, true], true, 1], 'three calls are paid; no thin bar of theirs reached past the budget, and the third call cost its whole worst case');
  const stopAt = beatOf('stop').start + 0.5 + 0.6 + 0.2, stopped = drawn(stopAt), worst = ROWS[3].worst;
  assert.deepEqual([rowOf(stopped, 195), onLine(stopped, 242), rowOf(stopped, 204), xOf(19350 + worst) > xOf(BUDGET), 19350 + worst, results(stopped).length, results(drawn(endOf('stop'))).map((entry) => [entry.text, entry.color])[1]],
    [[[xOf(19350) + 1, xOf(19350 + worst) - xOf(19350) - 1, 4, RED]], [['the call of t4 could cost $0.007050: stop', 150, RED]], boxes(RULED), true, 26400, 1, ['with the rule: 3 of 8 tickets labeled for $0.019350, and $0.000650 is left', GREEN]],
    'the thin bar of the fourth call is red and reaches past the bar of the budget: that call is not made');
  assert.deepEqual([onLine(drawn(endOf('stop')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, NOTES, TEXT,
    150 + 41 * 6.3 * 1.1 < W, 242 - 9 > 228, 242 + 4 < 272 - 9, 195 > 144 + 18, 195 + 4 < 204],
    [[], [['practice: 4 calls at once, and the worst cases of the calls on their way count as spent', 28, AMBER]], ['practice: $0.024000 as the file shipped, and $0.019350 with the answer', AMBER], 2, { top: 272, row: 18 }, { aside: 242, call: 364 },
      true, true, true, true, true], 'the words for the thin bar stand under the row, below the end of the bar of the budget; the thin bar stands between the two rows');
});

test('the steps come in order: the budget, the estimate, the run as it shipped, the calls of the rule, the stop, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.shipped) && now.shipped >= 0 && now.shipped <= 8 && Number.isInteger(now.rule.paid) && now.rule.paid >= 0 && now.rule.paid <= 3 && [-1, 0, 1, 2].includes(now.rule.aside), where);
    if (now.estimate > 0) assert.equal(now.axis, 1, where);
    if (now.estimateNote > 0) assert.equal(now.estimate, 1, where);
    if (now.shippedOn > 0) assert.equal(now.estimateNote, 1, where);
    if (now.shipped > 0) assert.ok(now.shippedOn > 0, where);
    if (now.shippedLine > 0) assert.equal(now.shipped, 8, where);
    if (now.notes[0] > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rule.paid > 0 || now.rule.aside >= 0) assert.ok(now.notes[0] > 0, where);
    if (now.rule.aside >= 0) assert.equal(now.rule.aside, now.rule.paid, `the bar is for the call after those that are paid, ${where}`);
    if (now.notes[1] > 0) assert.equal(now.notes[0], 1, where);
    if (now.notes[2] > 0) assert.deepEqual([now.notes[1], now.rule.paid >= 1], [1, true], where);
    if (now.stop > 0) assert.deepEqual([now.rule, now.notes[2]], [{ paid: 3, aside: -1 }, 1], where);
    if (now.ruleLine > 0) assert.equal(now.stop, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: the segments of each row are those of the calls that the scene
  // has reached, nothing green and no gray thin bar reaches past the budget, and each line of text stands with its
  // step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const thin = rowOf(picture, 195);
    assert.deepEqual([rowOf(picture, 144), namesIn(picture, 144), rowOf(picture, 204), namesIn(picture, 204)], [boxes(SHIPPED.slice(0, now.shipped)), namesOf(SHIPPED.slice(0, now.shipped)), boxes(RULED.slice(0, now.rule.paid)), namesOf(RULED.slice(0, now.rule.paid))], where);
    assert.deepEqual([thin.length, thin.map((rect) => rect[3]), onLine(picture, 242).length, onLine(picture, 242).map((entry) => entry[2])],
      [(now.rule.aside >= 0 ? 1 : 0) + (now.stop > 0 ? 1 : 0), now.rule.aside >= 0 ? [DIM] : (now.stop > 0 ? [RED] : []), (now.rule.aside >= 0 ? 1 : 0) + (now.stop > 0 ? 1 : 0), now.rule.aside >= 0 ? [DIM] : (now.stop > 0 ? [RED] : [])], where);
    for (const rect of [...rowOf(picture, 204), ...thin.filter((one) => one[3] === DIM)]) assert.ok(rect[0] + rect[1] <= xOf(BUDGET), `nothing that the rule allows reaches past the budget, ${where}`);
    for (const rect of thin.filter((one) => one[3] === RED)) assert.ok(rect[0] + rect[1] > xOf(BUDGET) + 2, where);
    assert.deepEqual([budgetBar(picture).length, rowOf(picture, 94).length, onLine(picture, 126).length, onLine(picture, 157).length, onLine(picture, 217).length, [272, 290, 308].map((y) => onLine(picture, y).length), onLine(picture, 364).length, results(picture).length],
      [now.axis > 0 ? 1 : 0, now.estimate > 0 ? 1 : 0, now.estimateNote > 0 ? 1 : 0, now.shippedOn > 0 ? 1 : 0, now.rule.paid > 0 || now.rule.aside >= 0 || now.stop > 0 ? 1 : 0, now.notes.map((value) => (value > 0 ? 1 : 0)), now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => leftOf(entry) >= 0 && rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'center' || entry.y === 451 || entry.y < 60 || (entry.x === 28 && [107, 157, 217].includes(entry.y))).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the three rows, the call that was not made, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.axis, now.estimate, now.estimateNote, now.shippedOn, now.shipped, now.shippedLine, now.rule.paid, ...now.notes, now.stop, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual([fields(end), end.rule.aside], [[1, 1, 1, 1, 8, 1, 3, 1, 1, 1, 1, 1, 1, 1], -1]);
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
  for (const text of ['a budget of $0.020000 for 8 tickets: when does the run stop?', 'money from left to right: a segment for each call, and a bar at the budget', 'budget $0.020000', 'the estimate', '$0.014460: the input alone', 'as shipped', 'with the rule',
    'the call of t4 could cost $0.007050: stop', 'as shipped: 8 of 8 tickets labeled for $0.048360, $0.028360 over the budget', 'with the rule: 3 of 8 tickets labeled for $0.019350, and $0.000650 is left', 'practice: $0.024000 as the file shipped, and $0.019350 with the answer',
    'a call that is paid', 'what the next call could cost', 'past the budget', 'paid with the rule', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([rowOf(last, 94), rowOf(last, 144), rowOf(last, 204), rowOf(last, 195), budgetBar(last)], [[[151, xOf(14460) - 151, 18, DIM]], boxes(SHIPPED), boxes(RULED), [[xOf(19350) + 1, xOf(26400) - xOf(19350) - 1, 4, RED]], [[xOf(BUDGET), 78, 2, 150, INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [198, 445, 18, 4, DIM], [440, 442, 16, 10, RED], [588, 442, 16, 10, GREEN], [778, 444, 18, 6, AMBER]],
      [['a call that is paid', 52, DIM], ['what the next call could cost', 223, DIM], ['past the budget', 463, DIM], ['paid with the rule', 611, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 611 + 18 * 6.3 * 1.1 < 778, 463 + 15 * 6.3 * 1.1 < 588, 223 + 29 * 6.3 * 1.1 < 440, 52 + 19 * 6.3 * 1.1 < 198],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
