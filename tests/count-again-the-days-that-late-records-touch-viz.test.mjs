// The lesson animation must replay the real jobs: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, arrivedBy, count, nightAsShipped, nightByAdding, nightByTheRule, lookingBack, run, named, daysLong, several, fromOne, example, rowY, colX, squareAt,
  X_NOTE, X_SHIPPED, X_RULE, HEAD, NIGHTS_Y, ROW_TOP, ROW_GAP, COL_LEFT, COL_WIDE, SQUARE, SQUARE_STEP, X_TOTAL, LIST_TOP, LIST_STEP, NOTE_AGAIN, NOTE_SKIPPED, NOTE_PRACTICE, W, H, COME, placesOf } from '../scenarios/count-again-the-days-that-late-records-touch/visuals/lateRecordsModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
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
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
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
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A length that grows from nothing to `size` in `soon` seconds. Gives when it started.
const grows = (items, size, what, soon) => {
  const values = items.map(([, value]) => value);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < size / 20 && within(values.at(-1), size) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} grows from nothing to ${size}`);
  return eased(items, values, size, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
// The outline of a square at (x, y), or as far below it as a part that rises.
const outlineAt = (x, y) => (picture) => picture.strokes.find((item) => item.alpha > 0 && item.w === 9 && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
// How wide the filled square with its middle at (x, y) is drawn, if it is.
const fillAt = (x, y, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.color === color && within(rect.x + rect.w / 2, x) && within(rect.y + rect.h / 2, y) && within(rect.w, rect.h))?.w;
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// A ring is a stroked path around a box; the line under the nights is a stroked path with no height.
const isRing = (item, kind = 'paths') => kind === 'paths' && item.kind === 'stroke' && item.box[3] > item.box[1];
// Whatever does not move in a step is drawn as at rest: every text, box, outline and path for which `moves` is false.
const still = (moments, moves = () => false) => {
  const kept = (picture) => JSON.stringify(['texts', 'rects', 'strokes', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving), kept(rest), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
// The ring drawn around [x, y, w, h], if one is: a ring with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => isRing(item) && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as have come and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local, color] of expected) {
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
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.filter((item) => isRing(item)).length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// Where each ticket stands, worked out here from the rows and the nights: its column is the first night on or after
// the day it arrived (none after the last night), its row the place of its day, and a ticket stands 14 units right of
// the one before it of the same day in the same column. x is from the left edge of a grid.
const layoutOf = (rows, nights) => {
  const days = [...new Set(rows.map((row) => row[1]))].sort((one, two) => one - two), seen = {};
  return rows.map(([name, written, arrived]) => {
    const column = nights.findIndex((night) => night >= arrived), key = `${written}/${column}`, before = seen[key] ?? 0;
    seen[key] = before + 1;
    return { name, written, arrived, column, x: 62 + column * 44 + 6 + before * 14, y: 114 + days.indexOf(written) * 24 - 5 };
  });
};
// The step and the moment in it at which the night in `column` runs: as shipped, the k-th of n nights 3.2 k / n seconds
// after the first at 0.5; with the rule, the nights up to the first that counts a ticket of an earlier day (or the first
// two, when none does) 1.6 k / that many seconds after 0.6 in the step that asks, and the rest 2.6 seconds apart in all
// after 0.4 in the step of the rule.
const runsAt = (rows, nights, column, way) => {
  const n = nights.length;
  if (way === 'shipped') return ['shipped', 0.5 + 3.2 * column / n];
  const back = Math.min(...layoutOf(rows, nights).filter((one) => one.column >= 0 && nights[one.column] !== one.written).map((one) => one.column));
  const first = Math.min(n, Number.isFinite(back) ? back + 1 : 2);
  return column < first ? ['asks', 0.6 + 1.6 * column / first] : ['rule', 0.4 + 2.6 * (column - first) / (n - first)];
};
// The rings of a run in a step, worked out from its rows apart from the model, each around a square (3 px out) or a
// total: white on each ticket that came late, in both grids, the k-th of n at 1.4 + 2 k / n seconds into the first step;
// red on each ticket that stands in the column of a night that is not its own day, as that night as shipped runs and
// passes over it, and green on the same ticket as the same night of the rule counts it; and red on each total as
// shipped that is short, as it turns red half a second into its step.
const ringsOf = (rows, nights, kind) => {
  const placed = layoutOf(rows, nights).filter((one) => one.column >= 0), box = (left, one) => [left + one.x - 3, one.y - 3, 16, 16];
  const late = placed.filter((one) => one.arrived > one.written), over = placed.filter((one) => nights[one.column] !== one.written);
  if (kind === 'start') return late.flatMap((one, k) => [28, 462].map((left) => [box(left, one), 1.4 + 2 * k / late.length, INK]));
  if (kind === 'shipped') return over.map((one) => [box(28, one), runsAt(rows, nights, one.column, 'shipped')[1], RED]);
  if (kind === 'asks' || kind === 'rule') return over.filter((one) => runsAt(rows, nights, one.column, 'rule')[0] === kind).map((one) => [box(462, one), runsAt(rows, nights, one.column, 'rule')[1], GREEN]);
  if (kind !== 'why') return [];
  const days = [...new Set(rows.map((row) => row[1]))].sort((one, two) => one - two);
  return days.flatMap((day, place) => {
    const all = rows.filter((row) => row[1] === day).length, kept = nights.includes(day) ? rows.filter((row) => row[1] === day && row[2] === day).length : null;
    return kept !== null && kept < all ? [[[324, 106 + place * 24, `${kept} of ${all}`.length * 6.3 + 8, 16], 0.5, RED]] : [];
  });
};
const hundredths = (value) => Math.round(value * 100) / 100;
const ringOn = (left, name, local) => { const [x, y] = squareOf(left, data.tickets.find((ticket) => ticket[0] === name)); return [[x - 3, y - 3, 16, 16], local]; };
const named_ = (days) => (days.length === 1 ? `day ${days[0]}` : `days ${days.join(', ')}`);

test('in motion the two grids rise into place as they fade in, and a white ring closes in turn on each ticket that came late, in both grids', () => {
  assert.deepEqual([COME, DROP, CLOSE_IN, RING_CLOSE, RING_HOLD + RING_FADE], [0.4, 8, 6, 0.3, 0.75], 'what a night writes comes in 0.4 seconds; a part rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('start'));
  for (const [left, head] of [[28, 'as shipped: each day is counted once, on its own night'], [462, 'with the rule: a day that arrivals touch is counted again']]) {
    for (const [text, x, y] of [[head, left, HEAD], ['night', left, 94], ['total', left + 300, 94], ['5', left + 62 + 4 * 44 + 22, 94], ['day 1', left, 118], ['day 4', left, 190]]) soonAs(rises(track(moments, textAt(text, x, y)), y, `${text} at ${x}`, 0.6), 'start', 0.4);
    for (const one of layoutOf(data.tickets, data.nights)) soonAs(rises(track(moments, outlineAt(left + one.x + 0.5, one.y + 0.5)), one.y + 0.5, `the square of ${one.name} at ${left}`, 0.6), 'start', 0.4);
    const line = (picture) => { const item = picture.paths.find((one) => one.kind === 'stroke' && one.box[1] === one.box[3] && within(one.box[0], left + 62)); return item && { y: item.box[1], alpha: item.alpha }; };
    soonAs(rises(track(moments, line), 100.5, `the line under the nights at ${left}`, 0.6), 'start', 0.4);
  }
  const expected_ = ringsOf(data.tickets, data.nights, 'start');
  assert.deepEqual(expected_.map(([box, local, color]) => [box, hundredths(local), color]), [['t3', 1.4], ['t4', 1.9], ['t7', 2.4], ['t10', 2.9]].flatMap(([name, local]) => [28, 462].map((left) => [...ringOn(left, name, local), INK])),
    'the four late tickets, half a second apart, each in both grids');
  ringsOn(moments, expected_, beatOf('start').start, 'the tickets that came late');
  still(moments, (item, kind) => kind === 'paths' || (item.y > 60 && item.y < 300));
});

test('in motion each night as shipped fills the tickets it counts from their middle as it runs, its line and its total rise in, and a red ring closes on each ticket it passes over', () => {
  const moments = momentsIn(beatOf('shipped'));
  const placed = layoutOf(data.tickets, data.nights);
  data.nights.forEach((night, column) => {
    const local = 0.5 + 3.2 * column / data.nights.length;
    for (const one of placed.filter((item) => item.column === column && item.written === night)) soonAs(grows(track(moments, fillAt(28 + one.x + 5, one.y + 5, INK)), 10, `the square of ${one.name}`, COME), 'shipped', local);
    soonAs(rises(track(moments, textAt(`night ${night} counts day ${night}`, 90, 222 + 14 * column)), 222 + 14 * column, `the line of night ${night}`, COME), 'shipped', local);
    const day = expected.days.indexOf(night);
    if (day >= 0) {
      const text = `${data.tickets.filter((ticket) => ticket[1] === night && ticket[2] === night).length} of ${expected.truth[day]}`;
      soonAs(rises(track(moments, textAt(text, 328, 118 + 24 * day)), 118 + 24 * day, `the total of day ${night}`, COME), 'shipped', local);
    }
  });
  // While a night writes its total, the totals of the days before it stand in their places at full strength.
  for (const [t, picture] of moments) {
    const ran = data.nights.filter((night, column) => t - beatOf('shipped').start > 0.5 + 3.2 * column / data.nights.length + 1e-9).length;
    for (let day = 0; day < Math.min(ran - 1, 4); day += 1) assert.ok(picture.texts.some((item) => item.x === 328 && item.y === 118 + 24 * day && item.alpha === 1), `the total of day ${day + 1} stands at ${t.toFixed(2)}`);
  }
  const expected_ = ringsOf(data.tickets, data.nights, 'shipped');
  assert.deepEqual(expected_.map(([box, local, color]) => [box, hundredths(local), color]), [['t3', 1.14], ['t4', 2.42], ['t7', 1.78], ['t10', 3.06]].map(([name, local]) => [...ringOn(28, name, local), RED]),
    'each late ticket, as the night of its column counts another day');
  ringsOn(moments, expected_, beatOf('shipped').start, 'the tickets passed over');
  still(moments, (item, kind) => isRing(item, kind) || (kind !== 'texts' && kind !== 'paths' && item.x < 462 && item.y > 100 && item.y < 210) || (kind === 'texts' && ((item.x === 90 && item.y >= 222) || (item.x === 328 && item.y > 100 && item.y < 210))));
});

test('in motion a red ring closes on each total as shipped that is short as it turns red, and the line as shipped rises in', () => {
  const moments = momentsIn(beatOf('why'));
  const expected_ = ringsOf(data.tickets, data.nights, 'why');
  assert.deepEqual(expected_, [['2 of 4', 0], ['2 of 3', 1], ['2 of 3', 2]].map(([text, place]) => [[324, 106 + 24 * place, text.length * 6.3 + 8, 16], 0.5, RED]), 'the totals of days 1, 2 and 3, which are short; day 4 has both of its tickets');
  ringsOn(moments, expected_, beatOf('why').start, 'the totals that are short');
  const line = 'as shipped: 8 of 12 tickets are in a total; the 4 that are not are all from the mobile app';
  soonAs(rises(track(moments, textAt(line, 28, 386)), 386, line, 0.5), 'why', 2.2);
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'texts' && item.text === line));
});

test('in motion each night of the rule fills what arrived since the last run from its middle, its line and every total it changes rise in, and a green ring closes on each ticket of an earlier day that it counts', () => {
  const placed = layoutOf(data.tickets, data.nights);
  const total = (day, column) => (column < 0 ? null : data.tickets.filter((ticket) => ticket[1] === day && ticket[2] <= data.nights[column]).length || null);
  const pinned = { asks: [['t3', 1.4]], rule: [['t4', 1.27], ['t7', 0.4], ['t10', 2.13]] };
  for (const kind of ['asks', 'rule']) {
    const moments = momentsIn(beatOf(kind));
    data.nights.forEach((night, column) => {
      const [step, local] = runsAt(data.tickets, data.nights, column, 'rule');
      if (step !== kind) return;
      const here = placed.filter((one) => one.column === column);
      for (const one of here) soonAs(grows(track(moments, fillAt(462 + one.x + 5, one.y + 5, GREEN)), 10, `the square of ${one.name}`, COME), kind, local);
      soonAs(rises(track(moments, textAt(`night ${night} counts ${named_([...new Set(here.map((one) => one.written))].sort((one, two) => one - two))}`, 524, 222 + 14 * column)), 222 + 14 * column, `the line of night ${night}`, COME), kind, local);
      expected.days.forEach((day, place) => {
        const now = total(day, column), text = `${now} of ${expected.truth[place]}`, y = 118 + 24 * place;
        if (now === null) return;
        if (now !== total(day, column - 1)) soonAs(rises(track(moments, textAt(text, 762, y)), y, `the total of day ${day} after night ${night}`, COME), kind, local);
        else for (const [t, picture] of moments) if (t > when(kind, local) && t < when(kind, local) + COME) assert.ok(picture.texts.some((item) => item.text === text && item.x === 762 && item.y === y && item.alpha === 1), `the total of day ${day}, which night ${night} does not change, stands at ${t.toFixed(2)}`);
      });
    });
    const expected_ = ringsOf(data.tickets, data.nights, kind);
    assert.deepEqual(expected_.map(([box, local, color]) => [box, hundredths(local), color]), pinned[kind].map(([name, local]) => [...ringOn(462, name, local), GREEN]), `${kind}: each late ticket, as the night of its column counts it`);
    ringsOn(moments, expected_, beatOf(kind).start, `the tickets of an earlier day that the rule counts, ${kind}`);
    const line = 'with the rule: 12 of 12 tickets are in a total, with 8 counts of a day where the job as shipped made 5';
    if (kind === 'rule') soonAs(rises(track(moments, textAt(line, 28, 404)), 404, line, 0.5), 'rule', 3.4);
    still(moments, (item, kind_) => isRing(item, kind_) || (kind_ !== 'texts' && kind_ !== 'paths' && item.x >= 462 && item.y > 100 && item.y < 210) || (kind_ === 'texts' && ((item.x === 524 && item.y >= 222) || (item.x === 762 && item.y > 100 && item.y < 210) || item.text === line)));
  }
});

test('in motion the notes rise in with their fades, and the frame of the practice closes in on the ticket that a look back misses as it fades in', () => {
  const again = momentsIn(beatOf('again'));
  const twice = 'night 4 run a second time: by adding, 15 tickets are in the totals; counted again and written over, still 12', skipped = 'night 4 not run at all: as shipped day 4 has no total; with the rule the next night makes up for it: 12 of 12';
  soonAs(rises(track(again, textAt(twice, 28, 306)), 306, 'the note of a second run', 0.5), 'again', 0.5);
  soonAs(rises(track(again, textAt(skipped, 28, 322)), 322, 'the note of a night not run', 0.5), 'again', 2.2);
  still(again, (item, kind) => kind === 'texts' && (item.text === twice || item.text === skipped));
  const practice = momentsIn(beatOf('practice'));
  const [x, y] = squareOf(462, data.tickets[3]);
  const frames = track(practice, (picture) => picture.strokes.find((item) => item.color === AMBER && item.y < 300));
  const outs = frames.map(([, item]) => x - 3 - item.x);
  frames.forEach(([t, item], k) => assert.ok(within(item.y, y - 3 - outs[k]) && within(item.w, 16 + 2 * outs[k]) && within(item.h, 16 + 2 * outs[k]) && outs[k] >= -1e-9 && outs[k] <= CLOSE_IN + 1e-9, `the frame is around the square of t4 at ${t.toFixed(2)}`));
  oneWay(frames.map(([, item]) => item.alpha), 'the frame, fading in');
  assert.ok(within(outs[0], CLOSE_IN, 0.5) && frames.at(-1)[1].alpha === 1, 'it comes from 6 px out and ends at full strength');
  soonAs(eased(frames, outs.map((out) => -out), 0, 'the frame of the practice', 0.6), 'practice', 0.5);
  const note = 'a look back of 2 days misses t4: more than 2 days late', line = 'practice: counting the last 2 days again every night, 11 of 12 are in a total, with 12 counts of a day';
  soonAs(rises(track(practice, textAt(note, 28, 342)), 342, note, 0.6), 'practice', 0.5);
  soonAs(rises(track(practice, textAt(line, 28, 422)), 422, line, 0.5), 'practice', 1.4);
  still(practice, (item, kind) => (kind === 'strokes' && item.color === AMBER && item.y < 300) || (kind === 'texts' && (item.text === note || item.text === line)));
});

test('with motion off nothing moves: every text, square and frame drawn at any moment stands at a place where one stands when a step ends, and no ring is drawn', () => {
  // A total changes its number within a step, so a text is held to its place and not to its words.
  const place = { texts: (item) => [item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h], strokes: (item) => [item.x, item.y, item.w, item.h], paths: (item) => item.box };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.filter((item) => isRing(item)).length, 0, `no ring at ${t.toFixed(2)} s`);
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every night has written what it writes, and no ring is left; and the squares stand where they are worked out here', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6, { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring is left`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  assert.deepEqual(layoutOf(data.tickets, data.nights).map((one) => [28 + one.x, one.y]), data.tickets.map((ticket) => squareOf(28, ticket)), 'the squares as the earlier tests place them');
  assert.deepEqual([...placesOf(trace)].map(([name, one]) => [name, squareAt(28, one.row, one.column, one.within)]), layoutOf(data.tickets, data.nights).map((one) => [one.name, { x: 28 + one.x, y: one.y }]));
});

test('for other inputs too every step ends on the picture at rest, and the rings and the fills of every step follow the rows and the nights', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const inputs = { none: [data.tickets.map(([name, written, , source]) => [name, written, written, source])], mixed: [data.tickets.map((ticket) => (ticket[0] === 't7' ? ['t7', 2, 3, 'web'] : ticket))],
    single: [[['a', 1, 1, 'web'], ['b', 1, 2, 'mobile'], ['c', 3, 3, 'web']], [1, 2, 3]], beyond: [[['a', 1, 1, 'web'], ['b', 1, 2, 'mobile'], ['c', 2, 2, 'web'], ['d', 2, 9, 'mobile']], [1, 2, 3]], gap: [data.tickets, [1, 2, 3, 5]],
    later: [[['a', 1, 1, 'web'], ['b', 2, 2, 'web'], ['c', 2, 3, 'mobile'], ['d', 3, 3, 'web']], [1, 2, 3]] };
  const counts = {};
  for (const [label, [rows, nights = data.nights]] of Object.entries(inputs)) {
    const { line, of } = other(rows, nights);
    counts[label] = [];
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, of), drawScene, end)), `${label}, ${beat.kind}: the picture at rest`);
      const expected_ = ringsOf(rows, nights, beat.kind);
      counts[label].push(expected_.length);
      if (expected_.length > 0) ringsOn(momentsIn(beat, of), expected_, beat.start, `${label}, ${beat.kind}`);
    }
    if (label === 'gap') {
      const moments = momentsIn(line.beats.find((beat) => beat.kind === 'rule'), of);
      for (const one of layoutOf(rows, nights).filter((item) => item.column === 3)) soonAs(grows(track(moments, fillAt(462 + one.x + 5, one.y + 5, GREEN)), 10, `the square of ${one.name} on night 5`, COME), 'rule', 1.7, line);
    }
  }
  assert.deepEqual(counts, { none: [0, 0, 0, 0, 0, 0, 0], mixed: [8, 4, 3, 1, 3, 0, 0], single: [2, 1, 1, 1, 0, 0, 0], beyond: [2, 1, 2, 1, 0, 0, 0], gap: [8, 6, 3, 1, 5, 0, 0], later: [2, 1, 1, 1, 0, 0, 0] },
    'rings in each step: none when no ticket is late; on the two tickets of day 4 too when night 4 does not run; none on a ticket that arrives after the last night; and all three nights in the step that asks when the first that goes back is the third');
});
