// The lesson animation must replay the real jobs: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, arrivedBy, count, nightAsShipped, nightByAdding, nightByTheRule, lookingBack, run, named, daysLong, several, fromOne, example, rowY, colX, squareAt,
  X_NOTE, X_SHIPPED, X_RULE, HEAD, NIGHTS_Y, ROW_TOP, ROW_GAP, COL_LEFT, COL_WIDE, SQUARE, SQUARE_STEP, X_TOTAL, LIST_TOP, LIST_STEP, NOTE_AGAIN, NOTE_SKIPPED, NOTE_PRACTICE, W, H } from '../scenarios/count-again-the-days-that-late-records-touch/visuals/lateRecordsModel.js';

const at = (relative) => new URL(`../scenarios/count-again-the-days-that-late-records-touch/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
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
const N = data.tickets.length;
// The tickets of each day that have arrived by a night, counted in one pass: totals made another way.
const totalsAnother = (tickets, night) => { const out = {}; for (const [, written, arrived] of tickets) if (arrived <= night) out[written] = (out[written] ?? 0) + 1; return out; };
const plain = (totals) => Object.fromEntries([...totals.entries()].sort((one, other) => one[0] - other[0]));
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A seeded stream: a few tickets a day, some of them one to six days late.
function stream(seed, days) {
  const next = seeded(seed);
  const tickets = [];
  for (let day = 1; day <= days; day += 1) for (let more = 2 + Math.floor(next() * 4); more > 0; more -= 1) tickets.push([`s${tickets.length + 1}`, day, day + (next() < 0.6 ? 0 : 1 + Math.floor(next() * 6)), next() < 0.5 ? 'mobile' : 'web']);
  return tickets;
}
// A context that writes down what is drawn: texts, filled boxes, outlined boxes, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [], lines = [];
  const state = { globalAlpha: 1 };
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') points = [];
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'stroke' && points.length > 1) lines.push({ points, color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Where the square of every ticket stands, worked out here: 62 units after the left edge of a grid come the columns,
// 44 units each; a row is 24 units high, the first at 114; a square is 10 units, 6 units into its column, and a
// second ticket of the same day and night stands 14 units further right.
const LEFT = { shipped: 28, rule: 462 };
const placeOf = (() => { const seen = {}; const out = {}; for (const [name, written, arrived] of data.tickets) { const key = `${written}/${arrived}`; out[name] = seen[key] ?? 0; seen[key] = out[name] + 1; } return out; })();
const squareOf = (left, [name, written, arrived]) => [left + 62 + (arrived - 1) * 44 + 6 + placeOf[name] * 14, 114 + (written - 1) * 24 - 5];
const LATE = data.tickets.filter((ticket) => ticket[2] > ticket[1]);
const ON_TIME = data.tickets.filter((ticket) => ticket[2] === ticket[1]);
const inGrid = (list, left) => list.filter((item) => item.y < 300 && item.x >= left && item.x < left + 300);
const filled = (picture, left, color) => inGrid(picture.rects, left).filter((rect) => rect.color === color).map((rect) => [rect.x, rect.y, rect.w, rect.h]);
const framed = (picture, left, color) => inGrid(picture.boxes, left).filter((box) => box.color === color).map((box) => [box.x, box.y, box.w, box.h, box.width]);
const totals = (picture, left) => picture.written.filter((entry) => entry.x === left + 300 && entry.y > 100 && entry.y < 210).map((entry) => [entry.text, entry.y, entry.color]);
const list = (picture, left) => picture.written.filter((entry) => entry.x === left + 62 && entry.y >= 222 && entry.y < 300).map((entry) => [entry.text, entry.y]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const notes = (picture) => picture.written.filter((entry) => entry.y > 300 && entry.y < 350).map((entry) => [entry.text, entry.y, entry.color]);
const other = (tickets, nights = data.nights, back = 2) => { const given = { tickets, nights, practice: { back } }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.truth, trace.shipped.nights.map((one) => one.totals)[4], trace.rule.nights.map((one) => one.counted), trace.rule.nights.map((one) => one.totals), trace.shipped.inTotal, trace.rule.inTotal, trace.adding.inTotal, trace.shipped.counts, trace.rule.counts,
    trace.late, trace.lateSources, trace.again, trace.skipped, trace.practice],
    [[4, 3, 3, 2], [2, 2, 2, 2], [[1], [1, 2], [2, 3], [1, 4], [3]], [[2, null, null, null], [3, 2, null, null], [3, 3, 2, null], [4, 3, 2, 2], [4, 3, 3, 2]], 8, 12, 12, 5, 8, ['t3', 't4', 't7', 't10'], ['mobile'], { night: 4, adding: 15, rule: 12 }, { night: 4, shippedHasDay: false, rule: 12 },
      { back: 2, totals: [3, 3, 3, 2], inTotal: 11, counts: 12, missed: ['t4'] }]);
  // On seeded streams, with nights that are skipped: after every night the totals of the rule are the totals of
  // everything that has arrived; adding gives the same until a night runs twice; and a run of any night again, on the
  // store of today, changes nothing with the rule.
  const next = seeded(1183);
  for (let round = 0; round < 40; round += 1) {
    const tickets = stream(1184 + round, 6);
    const nights = Array.from({ length: 13 }, (_, place) => place + 1).filter(() => next() < 0.7).concat([14]);
    const ruled = new Map(), added = new Map();
    let last = 0;
    for (const night of nights) {
      nightByTheRule(ruled, arrivedBy(tickets, night), last, night);
      nightByAdding(added, arrivedBy(tickets, night), last, night);
      assert.deepEqual([plain(ruled), plain(added)], [totalsAnother(tickets, night), totalsAnother(tickets, night)], `round ${round}, night ${night}`);
      last = night;
    }
    assert.deepEqual([plain(run(tickets, nights, nightByTheRule).totals), [...ruled.values()].reduce((sum, value) => sum + value, 0)], [plain(ruled), tickets.length]);
    const again = new Map(ruled), twice = new Map(added);
    const night = nights[Math.floor(next() * nights.length)];
    nightByTheRule(again, tickets, night - 1, night);
    nightByAdding(twice, tickets, night - 1, night);
    assert.deepEqual([plain(again), [...twice.values()].reduce((sum, value) => sum + value, 0)], [plain(ruled), tickets.length + tickets.filter((ticket) => ticket[2] === night).length], `a second run of night ${night}`);
  }
  assert.deepEqual([[0, 1, 2, 3, 4, 5, 9].map((night) => arrivedBy(data.tickets, night).length), [1, 2, 3, 4, 5].map((day) => count(data.tickets, day)), count(arrivedBy(data.tickets, 2), 1), plain(run(data.tickets, [1, 2, 3, 5], nightAsShipped).totals),
    plain(run(data.tickets, [1, 2, 3, 5], nightByTheRule).totals), run(data.tickets, [1, 2, 3, 5], nightByTheRule).work, plain(run(data.tickets, data.nights, lookingBack(2)).totals), run(data.tickets, data.nights, lookingBack(2)).work, plain(run(data.tickets, data.nights, lookingBack(3)).totals)],
    [[0, 2, 5, 8, 11, 12, 12], [4, 3, 3, 2, 0], 3, { 1: 2, 2: 2, 3: 2, 5: 0 }, { 1: 4, 2: 3, 3: 3, 4: 2 }, [[1], [1, 2], [2, 3], [1, 3, 4]], { 1: 3, 2: 3, 3: 3, 4: 2, 5: 0 }, [[1], [1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5]], { 1: 4, 2: 3, 3: 3, 4: 2, 5: 0 }],
    'a night that is skipped; a look back of two days misses the ticket that is three days late, and one of three days does not');
  assert.deepEqual([named([3]), named([1, 4]), daysLong(1), daysLong(3), several(1, 'ticket', 'tickets'), several(3, 'ticket', 'tickets'), fromOne(trace), example(trace)],
    ['day 3', 'days 1, 4', '1 day', '3 days', '1 ticket', '3 tickets', 'the mobile app', { place: 1, night: 2, counted: [1, 2], arrivals: 3, day: 1, before: 2, after: 3 }]);
  // Other tickets, on which the words fall another way: none late; late ones from two sources; a night that goes
  // back for one ticket and counts one day; and a ticket that arrives after the last night.
  const none = other(data.tickets.map(([name, written, , source]) => [name, written, written, source]));
  const mixed = other(data.tickets.map((ticket) => (ticket[0] === 't7' ? ['t7', 2, 3, 'web'] : ticket)));
  const single = other([['a', 1, 1, 'web'], ['b', 1, 2, 'mobile'], ['c', 3, 3, 'web']], [1, 2, 3]);
  const beyond = other([['a', 1, 1, 'web'], ['b', 1, 2, 'mobile'], ['c', 2, 2, 'web'], ['d', 2, 9, 'mobile']], [1, 2, 3]);
  assert.deepEqual([example(none.traced), none.traced.shipped.inTotal, none.words.includes('12 of the 12 tickets arrived on the day they were written. None came later.'), none.words.includes('After 5 nights all 12 tickets are in a total: here no ticket came late.'),
    none.words.includes('Here every ticket arrives on its own day, so every night counts that day alone.'), none.words.includes('it misses nothing here'), results(drawn(999, none.of))[0].text, framed(drawn(999, none.of), 28, RED).length, notes(drawn(999, none.of))[2][0]],
    [null, 12, true, true, true, true, 'as shipped: all 12 tickets are in a total, since none came late', 0, 'a look back of 2 days misses no ticket here'], 'when no ticket is late, what shipped is right');
  assert.deepEqual([mixed.traced.lateSources, fromOne(mixed.traced), mixed.words.includes('The 4 that are not are the late ones.'), results(drawn(999, mixed.of))[0].text], [['mobile', 'web'], null, true, 'as shipped: 8 of 12 tickets are in a total; the 4 that are not are the late ones']);
  assert.deepEqual([example(single.traced), single.words.includes('On night 2 that is 1 ticket, of day 1. So that day is counted again, and the total of day 1 is written over: 2 where it was 1.'), single.words.includes('1 came later, the latest 1 day later.'), single.traced.again.night],
    [{ place: 1, night: 2, counted: [1], arrivals: 1, day: 1, before: 1, after: 2 }, true, true, 2]);
  assert.deepEqual([beyond.traced.rule.inTotal, beyond.words.includes('After 3 nights 3 of 4 tickets are in a total'), beyond.words.includes('the latest 7 days later'), inGrid(drawn(999, beyond.of).rects, 462).length + inGrid(drawn(999, beyond.of).boxes, 462).length], [3, true, true, 3],
    'a ticket that arrives after the last night is in no total yet, and has no square');
  // A night on which the job does not run: the two tickets of that day stand in the column of the next night; as
  // shipped they are in no total, though they came on time, and with the rule the next night counts them.
  const gap = other(data.tickets, [1, 2, 3, 5]);
  const gapEnd = drawn(999, gap.of);
  const late4 = data.tickets.filter((ticket) => ticket[1] === 4).map((ticket, place) => 28 + 62 + 3 * 44 + 6 + place * 14);
  assert.deepEqual([gap.traced.shipped.inTotal, gap.traced.rule.inTotal, framed(gapEnd, 28, RED).length, framed(gapEnd, 28, RED).filter((box) => box[1] === 114 + 3 * 24 - 5 + 0.5).map((box) => box[0] - 0.5), filled(gapEnd, 462, GREEN).length, framed(gapEnd, 28, DIM).length,
    totals(gapEnd, 28).map((entry) => entry[0]), totals(gapEnd, 462).map((entry) => entry[0]), list(gapEnd, 462).map((entry) => entry[0])[3]],
    [6, 12, 6, late4, 12, 0, ['2 of 4', '2 of 3', '2 of 3'], ['4 of 4', '3 of 3', '3 of 3', '2 of 2'], 'night 5 counts days 1, 3, 4'], 'a day whose night never ran has no total as shipped, and its tickets get a red frame like the late ones');
  for (const one of [none, mixed, single, beyond, gap]) {
    assert.ok(!/undefined|null|NaN/.test(one.words), one.words);
    for (let t = 0; t <= one.line.duration; t += 1.7) assert.ok(drawn(t, one.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.tickets.length, data.nights, data.tickets[3], data.practice], [12, [1, 2, 3, 4, 5], ['t4', 1, 4, 'mobile'], { back: 2 }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'why', 'asks', 'rule', 'again', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 of the 12 tickets arrived on the day they were written. 4 came later, the latest 3 days later.', 'As shipped, each night counts the day that has just ended, once, and never looks at it again.',
    'After 5 nights, 8 of 12 tickets are in a total. The 4 that are not are the late ones, and they are all from the mobile app', 'On night 2 that is 3 tickets, of days 1, 2. So those days are counted again, and the total of day 1 is written over: 3 where it was 2.',
    'After 5 nights all 12 tickets are in a total, with 8 counts of a day where the job as shipped made 5.', 'by adding, its arrivals are counted twice, and the totals hold 15 tickets. Counted again and written over, they still hold 12.',
    'when night 4 does not run at all, the next night asks what arrived since the last run: 12 of 12.', 'Every night counts the last 2 days again. That takes 12 counts of a day, and it misses t4, which came more than 2 days late: 11 of 12 tickets are in a total.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 tickets written on days 1 to 4, and a job on the nights 1 to 5', '      2  day 2       days 1, 2', '      4  day 4       days 1, 4', '    1        4           2          4              4', '    4        2           2          2              2',
    'as shipped: 8 of 12 tickets are in a total; the 4 that are not are all from the mobile app', 'with the rule: 12 of 12, with 8 counts of a day where the job as shipped made 5',
    'night 4 run a second time: by adding 15 tickets are in the totals, and with the rule still 12', 'night 4 not run at all: as shipped day 4 has no total; with the rule still 12 of 12 in a total']) assert.ok(output.includes(printed), printed);
  for (const printed of ['counting the last 2 days again every night: 11 of 12 tickets are in a total', 'a day was counted 12 times', 'in no total: t4, which was written on day 1 and arrived on day 4']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a square is a ticket: its row is the day it was written, and its column the night it arrived', () => {
  const start = drawn(endOf('start'));
  for (const left of [28, 462]) {
    assert.deepEqual([framed(start, left, DIM), filled(start, left, INK).length + filled(start, left, GREEN).length], [data.tickets.map((ticket) => { const [x, y] = squareOf(left, ticket); return [x + 0.5, y + 0.5, 9, 9, 1]; }), 0], 'twelve squares, none of them counted yet');
    assert.deepEqual([start.written.filter((entry) => entry.y === 94 && entry.x >= left && entry.x < left + 400).map((entry) => [entry.text, entry.x, entry.color, entry.align]), start.written.filter((entry) => entry.x === left && entry.y > 100 && entry.y < 210).map((entry) => [entry.text, entry.y])],
      [[['night', left, DIM, 'left'], ['total', left + 300, DIM, 'left'], ...[1, 2, 3, 4, 5].map((night) => [String(night), left + 62 + (night - 1) * 44 + 22, DIM, 'center'])], [['day 1', 118], ['day 2', 142], ['day 3', 166], ['day 4', 190]]]);
  }
  assert.deepEqual([start.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x, entry.color]), start.lines.map((line) => [line.points, line.color, line.width]), totals(start, 28).length + totals(start, 462).length],
    [[['as shipped: each day is counted once, on its own night', 28, RED], ['with the rule: a day that arrivals touch is counted again', 462, GREEN]], [[[[90, 100.5], [310, 100.5]], TRACK, 1], [[[524, 100.5], [744, 100.5]], TRACK, 1]], 0]);
  assert.deepEqual([ON_TIME.length, LATE.map((ticket) => ticket[0]), LATE.every((ticket) => squareOf(28, ticket)[0] > 28 + 62 + ticket[1] * 44), placeOf.t2, placeOf.t3, squareOf(28, data.tickets[1]), squareOf(462, data.tickets[3])], [8, ['t3', 't4', 't7', 't10'], true, 1, 0, [110, 109], [662, 109]],
    'a late ticket stands to the right of the column of its own day');
  assert.deepEqual([X_NOTE, X_SHIPPED, X_RULE, NIGHTS_Y, ROW_TOP, ROW_GAP, COL_LEFT, COL_WIDE, SQUARE, SQUARE_STEP, X_TOTAL, LIST_TOP, LIST_STEP, rowY(3), colX(4), squareAt(28, 0, 1, 1), X_RULE + X_TOTAL + 6 * 6.3 * 1.1 < W, X_SHIPPED + COL_LEFT + 24 * 6.3 * 1.1 < X_RULE],
    [28, 28, 462, 94, 114, 24, 62, 44, 10, 14, 300, 222, 14, 186, 238, { x: 28 + 62 + 44 + 6 + 14, y: 109 }, true, true]);
});

test('as shipped each night counts its own day, and the late tickets are in no total', () => {
  const local = 0.5 + 1.5;
  const half = drawn(beatOf('shipped').start + local);
  const ran = Math.ceil(Math.max(0, Math.min(1, (local - 0.5) / 3.2)) * 5);
  assert.deepEqual([ran, filled(half, 28, INK).length, list(half, 28), totals(half, 28).map((entry) => entry[0]), half.written.filter((entry) => entry.y === 94 && entry.align === 'center' && entry.x < 400).map((entry) => entry.color), list(half, 462).length],
    [3, 6, [['night 1 counts day 1', 222], ['night 2 counts day 2', 236], ['night 3 counts day 3', 250]], ['2 of 4', '2 of 3', '2 of 3'], [INK, INK, INK, DIM, DIM], 0], 'after three nights the tickets of three days that came on their own day are counted');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([filled(shipped, 28, INK), framed(shipped, 28, DIM), framed(shipped, 28, RED), totals(shipped, 28), list(shipped, 28).length, filled(shipped, 462, GREEN).length],
    [ON_TIME.map((ticket) => [...squareOf(28, ticket), 10, 10]), LATE.map((ticket) => { const [x, y] = squareOf(28, ticket); return [x + 0.5, y + 0.5, 9, 9, 1]; }), [], [['2 of 4', 118, INK], ['2 of 3', 142, INK], ['2 of 3', 166, INK], ['2 of 2', 190, DIM]], 5, 0],
    'the eight tickets that came on their own day are filled; every day has a total of two');
  const why = drawn(endOf('why'));
  assert.deepEqual([framed(why, 28, RED), framed(why, 28, DIM), totals(why, 28).map((entry) => entry[2]), results(why).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('why').start + 2.1)).length],
    [LATE.map((ticket) => { const [x, y] = squareOf(28, ticket); return [x + 0.5, y + 0.5, 9, 9, 1.5]; }), [], [RED, RED, RED, DIM], [['as shipped: 8 of 12 tickets are in a total; the 4 that are not are all from the mobile app', RED]], 0],
    'the four late tickets get a red frame, and the totals that are short turn red');
  assert.ok(LATE.every((ticket) => ticket[3] === 'mobile') && expected.shipped.nights.every((one) => one.counted.length === 1 && one.counted[0] === one.night), 'every night counts the day that has just ended, and nothing else');
});

test('with the rule a night counts again every day that its arrivals touch', () => {
  const asks = drawn(endOf('asks'));
  const byNight = (night) => data.tickets.filter((ticket) => ticket[2] <= night);
  assert.deepEqual([filled(asks, 462, GREEN), framed(asks, 462, DIM).length, totals(asks, 462), list(asks, 462), asks.written.filter((entry) => entry.y === 94 && entry.align === 'center' && entry.x > 460).map((entry) => entry.color)],
    [byNight(2).map((ticket) => [...squareOf(462, ticket), 10, 10]), 7, [['3 of 4', 118, INK], ['2 of 3', 142, INK]], [['night 1 counts day 1', 222], ['night 2 counts days 1, 2', 236]], [INK, INK, DIM, DIM, DIM]],
    'after night 2 five tickets are counted, and day 1 has a total of three: the ticket that came a day late is in it');
  const steps = [];
  for (let t = beatOf('asks').start; t <= endOf('rule'); t += 0.05) { const nights = scene(t).ruleNights; if (steps[steps.length - 1] !== nights) steps.push(nights); }
  assert.deepEqual(steps, [0, 1, 2, 3, 4, 5], 'the nights of the rule run one after another');
  for (const night of [1, 2, 3, 4, 5]) {
    const moment = timeline.beats.flatMap((beat) => Array.from({ length: Math.round(beat.duration / 0.05) }, (_, tick) => beat.start + tick * 0.05)).find((t) => scene(t).ruleNights === night);
    const picture = drawn(moment);
    assert.deepEqual([filled(picture, 462, GREEN).length, totals(picture, 462).map((entry) => entry[0]), list(picture, 462).length], [byNight(night).length, expected.rule.nights[night - 1].totals.map((total, place) => (total === null ? null : `${total} of ${expected.truth[place]}`)).filter(Boolean), night], `night ${night}`);
  }
  const rule = drawn(endOf('rule'));
  assert.deepEqual([filled(rule, 462, GREEN), framed(rule, 462, DIM), totals(rule, 462), list(rule, 462), results(rule).map((entry) => [entry.text, entry.color]).slice(1), results(drawn(beatOf('rule').start + 3.3)).length],
    [data.tickets.map((ticket) => [...squareOf(462, ticket), 10, 10]), [], [['4 of 4', 118, GREEN], ['3 of 3', 142, GREEN], ['3 of 3', 166, GREEN], ['2 of 2', 190, GREEN]],
      [['night 1 counts day 1', 222], ['night 2 counts days 1, 2', 236], ['night 3 counts days 2, 3', 250], ['night 4 counts days 1, 4', 264], ['night 5 counts day 3', 278]], [['with the rule: 12 of 12 tickets are in a total, with 8 counts of a day where the job as shipped made 5', GREEN]], 1],
    'all twelve tickets are counted, and every total is the number of its tickets');
  const again = drawn(endOf('again'));
  assert.deepEqual([notes(drawn(beatOf('again').start + 2.1)).length, notes(again)], [1, [['night 4 run a second time: by adding, 15 tickets are in the totals; counted again and written over, still 12', 306, INK], ['night 4 not run at all: as shipped day 4 has no total; with the rule the next night makes up for it: 12 of 12', 322, INK]]]);
  assert.deepEqual([NOTE_AGAIN, NOTE_SKIPPED, NOTE_PRACTICE, 28 + 109 * 6.3 * 1.1 < W], [306, 322, 342, true]);
});

test('the steps come in order: the tickets, the job as shipped, what it loses, and the nights of the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.shippedNights) && now.shippedNights >= 0 && now.shippedNights <= 5 && Number.isInteger(now.ruleNights) && now.ruleNights >= 0 && now.ruleNights <= 5, where);
    if (now.shippedNights > 0) assert.equal(now.grid, 1, where);
    if (now.lost > 0) assert.equal(now.shippedNights, 5, where);
    if (now.shippedLine > 0) assert.equal(now.lost, 1, where);
    if (now.ruleNights > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleNights, 5, where);
    if (now.againNote > 0) assert.equal(now.ruleLine, 1, where);
    if (now.skippedNote > 0) assert.equal(now.againNote, 1, where);
    if (now.practiceMark > 0) assert.equal(now.skippedNote, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceMark, 1, where);
  }
  // At every moment the picture agrees with itself: every ticket has one square in each grid, filled when it is
  // counted; a line of the list for every night that has run; and each mark only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    for (const left of [28, 462]) assert.equal(inGrid(picture.rects, left).length + inGrid(picture.boxes, left).filter((box) => box.color !== AMBER).length, now.grid > 0 ? 12 : 0, where);
    assert.equal(filled(picture, 28, INK).length, ON_TIME.filter((ticket) => ticket[1] <= now.shippedNights).length, where);
    assert.equal(filled(picture, 462, GREEN).length, data.tickets.filter((ticket) => ticket[2] <= now.ruleNights).length, where);
    assert.equal(framed(picture, 28, RED).length, now.lost > 0 ? 4 : 0, where);
    assert.deepEqual([list(picture, 28).length, list(picture, 462).length], [now.shippedNights, now.ruleNights], where);
    assert.equal(inGrid(picture.boxes, 462).filter((box) => box.color === AMBER).length, now.practiceMark > 0 ? 1 : 0, where);
    assert.equal(notes(picture).length, (now.againNote > 0 ? 1 : 0) + (now.skippedNote > 0 ? 1 : 0) + (now.practiceMark > 0 ? 1 : 0), where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('asks'))).map((entry) => entry.color), results(drawn(endOf('again'))).map((entry) => entry.color)], [[RED], [RED, GREEN]], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds both grids, the notes, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.grid, end.shippedNights, end.lost, end.shippedLine, end.ruleNights, end.ruleLine, end.againNote, end.skippedNote, end.practiceMark, end.practiceLine], [1, 5, 1, 1, 5, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.grid, now.shippedNights, now.lost, now.shippedLine, now.ruleNights, now.ruleLine, now.againNote, now.skippedNote, now.practiceMark, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a job that runs every night: count again the days that late tickets touch', 'a square is a ticket: its row is the day it was written, its column the night it arrived',
    'as shipped: 8 of 12 tickets are in a total; the 4 that are not are all from the mobile app', 'with the rule: 12 of 12 tickets are in a total, with 8 counts of a day where the job as shipped made 5',
    'practice: counting the last 2 days again every night, 11 of 12 are in a total, with 12 counts of a day', 'counted as shipped', 'in no total', 'counted with the rule', 'not yet counted', 'practice: missed by a look back']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  const [x4, y4] = squareOf(462, data.tickets[3]);
  assert.deepEqual([inGrid(last.boxes, 462).filter((box) => box.color === AMBER).map((box) => [box.x, box.y, box.w, box.h, box.width]), notes(last)[2], data.tickets.filter((ticket) => ticket[2] - ticket[1] > 2).map((ticket) => ticket[0]), inGrid(last.boxes, 28).filter((box) => box.color === AMBER).length],
    [[[x4 - 3, y4 - 3, 16, 16, 1.5]], ['a look back of 2 days misses t4: more than 2 days late', 342, AMBER], ['t4'], 0], 'the practice variation: a frame around the one ticket that came more than two days late');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.boxes.filter((box) => box.y > 430).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[28, 442, 10, 10, INK], [310, 442, 10, 10, GREEN]], [[190.5, 442.5, 9, 9, RED, 1.5], [496.5, 442.5, 9, 9, DIM, 1], [640.5, 442.5, 9, 9, AMBER, 1.5]],
      [['counted as shipped', 46, DIM], ['in no total', 208, DIM], ['counted with the rule', 328, DIM], ['not yet counted', 514, DIM], ['practice: missed by a look back', 658, DIM]]], 'the key');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
