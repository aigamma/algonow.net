// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, latest, asOf, asShipped, byTheRule, counted, named, inForce, onRecord, several, all, pair, told, rate, safer, reversed, dayNumber, span, xOfDay, yOfRow, X_NOTE, DAYS, ROWS, TEXT, W, H, DROP, CLOSE_IN }
  from '../scenarios/join-each-example-with-the-value-it-had-then/visuals/asOfModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/join-each-example-with-the-value-it-had-then/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tiers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part in the place that the fields of the scene give it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const TICKETS = expected.rows, CUSTOMERS = ['acme', 'birch', 'cedar', 'delta', 'elm'];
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
// Places in the picture, worked out here. The days run from January 5, the first change, to April 21, six days
// after the last ticket: 106 days on 650 points from 150 to 800. The customers stand at 92 and then every 48. A
// line is 6 high, a ticket that escalated is a mark 6 wide and 16 high, and one that did not is 8 high. The tier a
// ticket gets as shipped stands 13 over its row and the tier from before its day 21 under it.
const dayOfYear = (day) => { const [year, month, date] = day.split('-').map(Number); return [0, 31, 59, 90, 120, 151][month - 1] + date; };
const xOf = (day) => 150 + Math.round((dayOfYear(day) - 5) * 650 / 106);
const yOf = (customer) => 92 + CUSTOMERS.indexOf(customer) * 48;
const namesOf = (picture) => picture.written.filter((entry) => entry.x === 28 && entry.y > 60 && entry.y < 300).map((entry) => [entry.text, entry.y, entry.color]);
const segmentsOf = (picture) => picture.rects.filter((rect) => rect.h === 6 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const wantedSegments = (count) => CUSTOMERS.slice(0, count).flatMap((customer) => data.history[customer].map(([day, tier], index, changes) => [xOf(day), yOf(customer) - 3, (index + 1 < changes.length ? xOf(changes[index + 1][0]) : 800) - xOf(day), tier === 'priority' ? DIM : TRACK]));
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 6 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const wantedMarks = (count) => TICKETS.filter((row) => CUSTOMERS.indexOf(row.customer) < count).map((row) => [xOf(row.day) - 3, yOf(row.customer) - (row.escalated ? 8 : 4), row.escalated ? 16 : 8, INK]);
const wordsOf = (picture, color) => picture.written.filter((entry) => entry.align === 'center' && entry.color === color).map((entry) => [entry.text, entry.x, entry.y]);
const wantedOver = (count) => TICKETS.slice(0, count).map((row) => [row.shipped, xOf(row.day), yOf(row.customer) - 13]);
const wantedUnder = (count) => TICKETS.slice(0, count).map((row) => [row.rule, xOf(row.day), yOf(row.customer) + 21]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.h === 2).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const wantedBars = TICKETS.filter((row) => row.shipped !== row.rule).map((row) => [xOf(row.day) - 26, yOf(row.customer) - 10, 52, RED]);
const todayOf = (picture) => picture.written.filter((entry) => entry.x === 808).map((entry) => [entry.text, entry.y, entry.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const leftOf = (entry) => (entry.align === 'center' ? entry.x - entry.text.length * 6.3 * 1.1 / 2 : entry.x);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.customers, trace.shipped, trace.rule, trace.other, trace.unknown, trace.rows.map((row) => row.shipped === 'priority' ? 'p' : 's').join(''), trace.rows.map((row) => row.rule[0]).join(''), trace.practice.shipped.other, trace.practice.answer.other,
    trace.practice.answer.rows.map((row) => [row[3], row[4]])],
    [CUSTOMERS, { standard: [1, 4], priority: [4, 7] }, { 'not known': [0, 1], standard: [4, 7], priority: [1, 3] }, ['t01', 't02', 't03', 't05', 't08'], ['t01'], 'sppsppsppsp', 'nsssspsspsp', [], ['t04', 't05', 't08'],
      [['standard', 'standard'], ['standard', 'standard'], ['priority', 'priority'], ['priority', 'standard'], ['trial', 'standard'], ['priority', 'priority'], ['priority', 'priority'], ['trial', 'standard'], ['priority', 'priority']]]);
  // The parts of the port on seeded histories, against the same tiers found another way.
  const next = seeded(1421);
  const dayAt = (number) => `2026-${String(1 + Math.floor(number / 28)).padStart(2, '0')}-${String(1 + number % 28).padStart(2, '0')}`;
  for (let round = 0; round < 300; round += 1) {
    const where = `round ${round}`;
    const history = {}, practiceHistory = {};
    const names = Array.from({ length: 1 + Math.floor(next() * 4) }, (unused, place) => `c${place}`);
    for (const name of names) {
      const days = [...new Set(Array.from({ length: 1 + Math.floor(next() * 4) }, () => Math.floor(next() * 150)))].sort((one, two) => one - two);
      history[name] = days.map((day) => [dayAt(day), next() < 0.5 ? 'standard' : 'priority']);
      practiceHistory[name] = days.map((day, place) => [dayAt(day), `tier${place}`, dayAt(Math.max(0, Math.min(167, day + Math.floor(next() * 30) - 10)))]);
    }
    const tickets = Array.from({ length: Math.floor(next() * 9) }, (unused, place) => [`t${place}`, names[Math.floor(next() * names.length)], dayAt(Math.floor(next() * 160)), next() < 0.4]);
    const given = { history, tickets, practice: { history: practiceHistory, tickets: tickets.map((ticket) => ticket.slice(0, 3)) } };
    const before = (name, day) => { const earlier = history[name].filter((change) => change[0] < day); return earlier.length ? earlier[earlier.length - 1][1] : null; };
    assert.deepEqual([asShipped(given), byTheRule(given)], [tickets.map(([ticket, name, day, escalated]) => [ticket, history[name][history[name].length - 1][1], escalated]), tickets.map(([ticket, name, day, escalated]) => [ticket, before(name, day), escalated])], where);
    const traced = buildTrace(given);
    const tally = (pick) => { const out = {}; for (const row of traced.rows) { const tier = row[pick]; out[tier] = out[tier] || [0, 0]; out[tier][0] += row.escalated ? 1 : 0; out[tier][1] += 1; } return out; };
    assert.deepEqual([traced.shipped, traced.rule, traced.other, traced.unknown], [tally('shipped'), tally('rule'), traced.rows.filter((row) => row.shipped !== row.rule).map((row) => row.ticket), traced.rows.filter((row) => before(row.customer, row.day) === null).map((row) => row.ticket)], where);
    for (const [ticket, name, day] of tickets) {
      const known = practiceHistory[name].filter((change) => change[0] < day && change[2] < day), force = practiceHistory[name].filter((change) => change[0] < day);
      assert.deepEqual([onRecord(practiceHistory[name], day, 'answer'), onRecord(practiceHistory[name], day, 'shipped'), inForce(practiceHistory[name], day)],
        [known.length ? known[known.length - 1][1] : null, force.length ? force[force.length - 1][1] : null, force.length ? force[force.length - 1][1] : null], where);
    }
  }
  assert.deepEqual([latest(data.history.acme), latest(data.history.birch), ['2026-01-05', '2026-01-06', '2026-03-12', '2026-03-13'].map((day) => asOf(data.history.acme, day)), asOf(data.history.elm, '2026-03-30'), asOf([], '2026-01-01'), named(null), named('priority'),
    counted([['a', 'x', true], ['b', 'x', false], ['c', null, true]]), counted([]), several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), pair({ standard: [1, 4] }, 'priority'), rate({ standard: [1, 4] }, 'standard'),
    rate({}, 'standard'), safer({ standard: [1, 4], priority: [4, 7] }), safer({ standard: [3, 4], priority: [3, 7] }), safer({ standard: [1, 4], priority: [2, 8] }), safer({ standard: [1, 4] }), reversed(trace), dayNumber('2026-01-05') - dayNumber('2026-01-01'),
    dayNumber('2026-04-21') - dayNumber('2026-01-05'), span(data).last - span(data).first, xOfDay(data, '2026-01-05'), xOfDay(data, '2026-04-21'), yOfRow(0), yOfRow(4)],
    ['priority', 'standard', [null, 'standard', 'standard', 'priority'], 'standard', null, 'not known', 'priority', { x: [1, 2], 'not known': [1, 1] }, {}, '1 ticket', '0 tickets', 'a', 'a and b', 'a, b, and c', [0, 0], 0.25, null, 'standard', 'priority', null, null, true, 4, 106, 106,
      150, 800, 92, 284]);
  assert.deepEqual(TICKETS.map((row) => [xOfDay(data, row.day), xOf(row.day)]), [[291, 291], [328, 328], [395, 395], [432, 432], [536, 536], [573, 573], [604, 604], [665, 665], [720, 720], [739, 739], [763, 763]], 'the day of every ticket, laid out by the model and by a count of the days of the months');
  // Other inputs, on which the words fall another way.
  const flat = Object.fromEntries(Object.entries(data.history).map(([customer, changes]) => [customer, changes.slice(0, 1)]));
  const never = other({ history: flat }), one = other({ history: { acme: data.history.acme }, tickets: data.tickets.filter((ticket) => ticket[1] === 'acme').slice(1, 2) }), none = other({ tickets: [] }),
    calm = other({ tickets: data.tickets.map((ticket) => [ticket[0], ticket[1], ticket[2], false]) }), early = other({ history: { ...data.history, delta: [['2026-01-02', 'standard']] } }),
    same = other({ practice: { history: Object.fromEntries(Object.entries(data.practice.history).map(([customer, changes]) => [customer, changes.map(([began, tier]) => [began, tier, began])])), tickets: data.practice.tickets } }),
    lower = other({ history: { ...flat, acme: [['2026-01-05', 'priority'], ['2026-03-12', 'standard']] } }), turned = other({ tickets: data.tickets.map((ticket) => [ticket[0], ticket[1], ticket[2], !ticket[3]]) }),
    later = other({ history: { ...data.history, elm: [['2026-02-10', 'standard'], ['2026-04-03', 'priority']] } }), twice = other({ history: { ...data.history, cedar: [['2026-01-20', 'standard'], ['2026-02-14', 'priority']] } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([never.words.includes('none of the 5 is priority today.'), never.words.includes('No customer is priority today, so no ticket is a priority ticket.'), never.words.includes('In the training set as shipped, 5 of 11 standard tickets escalated, and there is no priority ticket.'),
    never.words.includes('1 of 11 tickets had another tier then. For 1 the tier is not known: no record is that old.'), never.words.includes('With the tier that the customer had then, 5 of 10 standard tickets escalated, and there is no priority ticket.'), never.words.includes('other way round'),
    segmentsOf(end(never)).every((segment) => segment[3] === TRACK), todayOf(end(never)).map((entry) => entry[0]).join(' '), barsOf(end(never)).length, results(end(never)).map((entry) => entry.text)[1]],
    [true, true, true, true, true, false, true, 'today standard standard standard standard standard', 1, 'with the rule: 5 of 10 standard tickets escalated, and there is no priority ticket; 1 ticket of 11 had another tier then'],
    'with no customer who is raised, every line is dark and the only ticket with another tier is the one from before the first record');
  assert.deepEqual([one.words.includes('Orbit trains a model on 1 ticket of 1 customer.'), one.words.includes('1 of the 1 is priority today.'), one.words.includes('So the 1 ticket of acme is a priority ticket, whenever it was opened.'),
    one.words.includes('In the training set as shipped, 1 of 1 priority tickets escalated, and there is no standard ticket.'),
    one.words.includes('1 of 1 tickets had another tier then. 1 of them escalated while its customer was still standard: as shipped it has the priority tier that came afterwards.'), end(one).written[0].text, marksOf(end(one)).length,
    none.words.includes('Orbit trains a model on 0 tickets of 5 customers.'), none.words.includes('No ticket belongs to acme, cedar, and elm, so no ticket is a priority ticket.'), none.words.includes('In the training set as shipped, there is no ticket with a tier.'),
    none.words.includes('No ticket had another tier then: both joins give the same training set here.'), marksOf(end(none)), wordsOf(end(none), RED), wordsOf(end(none), GREEN), onLine(end(none), 332), segmentsOf(end(none)).length,
    results(end(none)).map((entry) => entry.text).slice(0, 2)],
    [true, true, true, true, true, '1 ticket, and the tier of 1 customer over time: which tier does a ticket get?', 1, true, true, true, true, [], [], [], [], 8, ['as shipped: there is no ticket with a tier', 'with the rule: there is no ticket with a tier; 0 tickets of 0 had another tier then']],
    'one ticket of one customer is not plural; with no ticket the lines are drawn and nothing else');
  assert.deepEqual([calm.words.includes('In the training set as shipped, 0 of 4 standard tickets escalated and 0 of 7 priority tickets.'), calm.words.includes('looks like the safer one'), calm.words.includes('5 of 11 tickets had another tier then. For 1 the tier is not known: no record is that old.'),
    calm.words.includes('other way round'), marksOf(end(calm)).every((mark) => mark[2] === 8), early.words.includes('4 of 11 tickets had another tier then. 3 of them escalated while their customer was still standard: as shipped each has the priority tier that came afterwards.'),
    early.words.includes('not known'), same.words.includes('0 practice tickets get another tier that way.'), results(end(same)).map((entry) => entry.text)[2], lower.words.includes('none of the 5 is priority today.'),
    lower.words.includes('With the tier that the customer had then, 4 of 8 standard tickets escalated and 1 of 2 priority tickets.'), lower.words.includes('other way round'), lower.words.includes('3 of 11 tickets had another tier then. For 1 the tier is not known'),
    segmentsOf(end(lower)).slice(0, 2).map((segment) => segment[3]), todayOf(end(lower))[1]],
    [true, false, true, false, true, true, false, true, 'practice: 0 tickets of 9 had another tier on record than in force; as the file shipped, 0', true, true, false, true, [DIM, TRACK], ['standard', 96, DIM]],
    'with no escalation neither tier looks safer; with a record that is old enough no tier is unknown; a customer who was lowered is light first and dark afterwards');
  assert.deepEqual([turned.traced.shipped, turned.traced.rule, turned.words.includes('In the training set as shipped, 3 of 4 standard tickets escalated and 3 of 7 priority tickets. A priority customer looks like the safer one.'),
    turned.words.includes('With the tier that the customer had then, 3 of 7 standard tickets escalated and 2 of 3 priority tickets. That is the other way round.'), later.words.includes('Here that is so'),
    later.words.includes('A change on the day itself does not count, since it may have come after the ticket. With'), twice.words.includes('Here that is so for 2 tickets of cedar and elm.'), twice.traced.rows[2].rule, trace.rows[7].rule,
    timeline.beats[3].caption.includes('Here that is so for 1 ticket of elm.')],
    [{ standard: [3, 4], priority: [3, 7] }, { 'not known': [1, 1], standard: [3, 7], priority: [2, 3] }, true, true, false, false, true, 'standard', 'standard', true],
    'with the escalations turned round the tables are reversed the other way; a ticket on the day of a raise is named only when there is one');
  // A customer who is raised after all its tickets: as shipped its tickets are priority tickets, and then no ticket is.
  const late = other({ history: { ...flat, cedar: [['2026-01-20', 'standard'], ['2026-04-01', 'priority']] } });
  assert.deepEqual([late.traced.shipped, late.traced.rule, safer(late.traced.shipped), safer(late.traced.rule), late.words.includes('other way round'),
    late.words.includes('With the tier that the customer had then, 5 of 10 standard tickets escalated, and there is no priority ticket.')],
    [{ standard: [4, 9], priority: [1, 2] }, { 'not known': [0, 1], standard: [5, 10] }, 'standard', null, false, true], 'a table with only one tier has no safer tier, and is not called the other way round');
  const empty = other({ history: {}, tickets: [] });
  assert.deepEqual([empty.words.includes('Orbit trains a model on 0 tickets of 0 customers.'), empty.words.includes('none of the 0 is priority today.'), todayOf(end(empty)), segmentsOf(end(empty)), namesOf(end(empty)), span({ history: {}, tickets: [] }),
    span({ history: { a: [['2026-01-01', 'standard']] }, tickets: [['t', 'a', '2026-01-11', true]] })],
    [true, true, [], [], [], { first: 0, last: 1 }, { first: dayNumber('2026-01-01'), last: dayNumber('2026-01-17') }], 'with no customer nothing stands at the end of the lines, and a picture with no day still has a first and a last day');
  for (const some of [never, one, none, calm, early, same, lower, turned, later, twice, empty, late]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W && leftOf(entry) >= 0), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([Object.keys(data.history), data.history.elm, data.tickets.length, data.tickets[7], Object.keys(data.practice.history), data.practice.tickets.length], [CUSTOMERS, [['2026-02-10', 'standard'], ['2026-03-30', 'priority']], 11, ['t08', 'elm', '2026-03-30', true], ['acme', 'cedar', 'elm'], 9],
    'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'table', 'rule', 'other', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit trains a model on 11 tickets of 5 customers. One of its inputs is the tier of the customer. Support raises a customer to priority after an escalation: 3 of the 5 are priority today.',
    'As shipped, every ticket is joined with the customer table of today. So all 7 tickets of acme, cedar, and elm are priority tickets, whenever they were opened.',
    'In the training set as shipped, 1 of 4 standard tickets escalated and 4 of 7 priority tickets. A standard customer looks like the safer one.',
    'With the rule, a ticket gets the tier from the last change before its day: the line that leads up to its mark. A change on the day itself does not count, since it may have come after the ticket. Here that is so for 1 ticket of elm.',
    '5 of 11 tickets had another tier then. 3 of them escalated while their customer was still standard: as shipped each has the priority tier that came afterwards. For 1 the tier is not known: no record is that old.',
    'With the tier that the customer had then, 4 of 7 standard tickets escalated and 1 of 3 priority tickets. That is the other way round.',
    'Practice variation: a change is not always written down on the day it comes into force. What counts is what the record said when the ticket was opened: 3 practice tickets get another tier that way.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['11 tickets, and the tier of 5 customers over time', 'as shipped, every ticket gets the tier that its customer has today\n  standard: 1 of 4 tickets escalated\n  priority: 4 of 7 tickets escalated',
    'with the rule, every ticket gets the tier from the last change before its day\n  standard: 4 of 7 tickets escalated\n  priority: 1 of 3 tickets escalated\n  not known yet: t01, opened before the first record of its customer\n  5 of 11 tickets had another tier then: t01, t02, t03, t05, t08\nOK'])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '3 of 9 tickets get another tier from the record than from what was in force: t04, t05, t08\nt04 of acme, opened on 2026-03-15: standard on record, and priority in force\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a line for each customer is dark while it is standard and light from the day it is priority, with a mark for each ticket', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['11 tickets, and the tier of 5 customers over time: which tier does a ticket get?', 28, 30, INK], ['a line for each customer, light from the day it is priority; a mark for each ticket, tall when it escalated', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.4, still);
  assert.deepEqual([scene(beatOf('start').start + 1.4).lines, namesOf(some), segmentsOf(some), marksOf(some)], [3, [['acme', 96, INK], ['birch', 144, INK], ['cedar', 192, INK]], wantedSegments(3), wantedMarks(3)], 'the customers come in one after another, each with its tickets');
  const start = drawn(endOf('start'));
  assert.deepEqual([scene(endOf('start')).lines, namesOf(start), segmentsOf(start), marksOf(start), wordsOf(start, RED), wordsOf(start, GREEN), todayOf(start), barsOf(start)],
    [5, CUSTOMERS.map((customer) => [customer, yOf(customer) + 4, INK]), wantedSegments(5), wantedMarks(5), [], [], [], []]);
  assert.deepEqual([segmentsOf(start), marksOf(start).map((mark) => mark.slice(0, 3))],
    [[[150, 89, 405, TRACK], [555, 89, 245, DIM], [175, 137, 625, TRACK], [242, 185, 178, TRACK], [420, 185, 380, DIM], [322, 233, 478, TRACK], [371, 281, 294, TRACK], [665, 281, 135, DIM]],
      [[288, 232, 8], [325, 88, 8], [392, 180, 16], [429, 136, 8], [533, 84, 16], [570, 184, 8], [601, 232, 8], [662, 276, 16], [717, 84, 16], [736, 132, 16], [760, 280, 8]]],
    'acme, cedar, and elm turn light on the day they are raised, and birch and delta stay dark; the line of delta begins after its first ticket; five marks are tall');
  assert.deepEqual([xOf('2026-03-30') - 3 <= 665 && 665 < xOf('2026-03-30') + 3, 288 + 6 < 322, DAYS, ROWS, 284 + 21 + 4 < 332 - 9, 92 - 13 - 9 > 64 + 2, 48 - 21 - 13 > 9 + 2],
    [true, true, { left: 150, right: 800, margin: 6 }, { top: 92, pitch: 48, line: 6, tall: 16, short: 8, mark: 6, over: -13, under: 21 }, true, true, true],
    'the mark of the ticket from the day elm was raised stands where its line turns light; the first ticket of delta stands before its line begins; the words over and under the rows do not touch');
});

test('over each ticket stands the tier of today and under it the tier from before its day, and a bar marks the five that differ', () => {
  const part = drawn(beatOf('shipped').start + 2.3, still);
  assert.deepEqual([scene(beatOf('shipped').start + 2.3).over, wordsOf(part, RED), wordsOf(part, GREEN), todayOf(part)],
    [6, wantedOver(6), [], [['today', 64, INK], ['priority', 96, INK], ['standard', 144, DIM], ['priority', 192, INK], ['standard', 240, DIM], ['priority', 288, INK]]], 'the tier of today stands at the right end of every line, and the tickets take it one after another');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([wordsOf(shipped, RED), wordsOf(shipped, RED).map((word) => word[0]), wordsOf(shipped, GREEN), barsOf(shipped), results(shipped).length],
    [wantedOver(11), ['standard', 'priority', 'priority', 'standard', 'priority', 'priority', 'standard', 'priority', 'priority', 'standard', 'priority'], [], [], 0], 'as shipped all seven tickets of acme, cedar, and elm are priority tickets');
  const table = drawn(endOf('table'));
  assert.deepEqual([results(table).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('table').start + 0.4, still)).length, wordsOf(table, GREEN)], [[['as shipped: 1 of 4 standard tickets escalated and 4 of 7 priority tickets', RED]], 0, []]);
  const half = drawn(beatOf('rule').start + 1.9, still);
  assert.deepEqual([scene(beatOf('rule').start + 1.9).under, wordsOf(half, GREEN), onLine(half, 332)], [6, wantedUnder(6), [['over a ticket, in red: the tier of today, which it gets as shipped; under it, in green: the tier from before its day', 28, DIM]]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([wordsOf(rule, GREEN), wordsOf(rule, GREEN).map((word) => word[0]), wordsOf(rule, RED), barsOf(rule)],
    [wantedUnder(11), ['not known', 'standard', 'standard', 'standard', 'standard', 'priority', 'standard', 'standard', 'priority', 'standard', 'priority'], wantedOver(11), []],
    'with the rule the ticket of delta from before its first record is not known, and four tickets of acme, cedar, and elm are standard tickets');
  const marked = drawn(endOf('other'));
  assert.deepEqual([barsOf(marked), wantedBars, barsOf(drawn(beatOf('other').start + 0.3, still)), results(marked).length],
    [[[265, 226, 52, RED], [302, 82, 52, RED], [369, 178, 52, RED], [510, 82, 52, RED], [639, 274, 52, RED]], [[265, 226, 52, RED], [302, 82, 52, RED], [369, 178, 52, RED], [510, 82, 52, RED], [639, 274, 52, RED]], [], 1],
    'a bar under the tier of today for the five tickets that had another tier then');
  const result = drawn(endOf('result'));
  assert.deepEqual(results(result).map((entry) => [entry.text, entry.color]), [['as shipped: 1 of 4 standard tickets escalated and 4 of 7 priority tickets', RED], ['with the rule: 4 of 7 standard tickets escalated and 1 of 3 priority tickets; 5 tickets of 11 had another tier then', GREEN]]);
  assert.deepEqual([808 + 8 * 6.3 * 1.1 < W, 763 + 8 * 6.3 * 1.1 / 2 < 800, 291 - 9 * 6.3 * 1.1 / 2 > 28 + 5 * 6.3 * 1.1, 52 >= 8 * 6.3, TEXT], [true, true, true, true, { today: 64, legend: 332, call: 364 }], 'the words at the tickets stand clear of the names and of the tier of today');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2, still)).length],
    [[], [['practice: a change counts only once it is written down, and that may be later than the day it came into force', 28, AMBER]], ['practice: 3 tickets of 9 had another tier on record than in force; as the file shipped, 0', AMBER], 2]);
});

test('the steps come in order: the lines, the tier of today, the tier from before the day, the five that differ, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.lines, now.over, now.under].every(Number.isInteger) && now.lines >= 0 && now.lines <= 5 && now.over >= 0 && now.over <= 11 && now.under >= 0 && now.under <= 11, where);
    if (now.today > 0) assert.equal(now.lines, 5, where);
    if (now.over > 0) assert.equal(now.today, 1, where);
    if (now.shippedLine > 0) assert.equal(now.over, 11, where);
    if (now.under > 0) assert.equal(now.shippedLine, 1, where);
    if (now.marked > 0) assert.equal(now.under, 11, where);
    if (now.ruleLine > 0) assert.equal(now.marked, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).lines, scene(beatOf('start').start + 0.5).lines, scene(beatOf('shipped').start + 0.9).over, scene(beatOf('shipped').start + 1.1).over, scene(beatOf('rule').start + 0.5).under, scene(beatOf('rule').start + 0.7).under],
    [0, 1, 0, 1, 0, 1], 'the first line and the first word are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the lines and marks are those of the customers that the scene
  // has reached, the words over and under the marks are those of the tickets reached, the bars stand only when the
  // tickets that differ are marked, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([namesOf(picture).length, segmentsOf(picture), marksOf(picture), wordsOf(picture, RED), wordsOf(picture, GREEN), barsOf(picture), todayOf(picture).length],
      [now.lines, wantedSegments(now.lines), wantedMarks(now.lines), wantedOver(now.over), wantedUnder(now.under), now.marked > 0 ? wantedBars : [], now.today > 0 ? 6 : 0], where);
    assert.deepEqual([onLine(picture, 332).length, onLine(picture, 364).length, results(picture).length], [now.under > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'center' || entry.y === 451 || entry.y < 60 || entry.y === 332 || (entry.x === 28 && entry.y < 300)).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the lines, both tiers of every ticket, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.lines, now.today, now.over, now.shippedLine, now.under, now.marked, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [5, 1, 11, 1, 11, 1, 1, 1, 1]);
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
  for (const text of ['11 tickets, and the tier of 5 customers over time: which tier does a ticket get?', 'a line for each customer, light from the day it is priority; a mark for each ticket, tall when it escalated', 'acme', 'birch', 'cedar', 'delta', 'elm', 'today', 'not known',
    'over a ticket, in red: the tier of today, which it gets as shipped; under it, in green: the tier from before its day', 'practice: a change counts only once it is written down, and that may be later than the day it came into force',
    'as shipped: 1 of 4 standard tickets escalated and 4 of 7 priority tickets', 'with the rule: 4 of 7 standard tickets escalated and 1 of 3 priority tickets; 5 tickets of 11 had another tier then',
    'practice: 3 tickets of 9 had another tier on record than in force; as the file shipped, 0', 'standard', 'priority', 'a ticket that escalated', 'one that did not', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([namesOf(last).length, segmentsOf(last), marksOf(last), wordsOf(last, RED), wordsOf(last, GREEN), barsOf(last), todayOf(last).length], [5, wantedSegments(5), wantedMarks(5), wantedOver(11), wantedUnder(11), wantedBars, 6]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 16, 6, TRACK], [128, 444, 16, 6, DIM], [232, 438, 6, 16, INK], [424, 442, 6, 8, INK], [778, 444, 18, 6, AMBER]],
      [['standard', 52, DIM], ['priority', 151, DIM], ['a ticket that escalated', 246, DIM], ['one that did not', 438, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 438 + 16 * 6.3 * 1.1 < 778, 246 + 23 * 6.3 * 1.1 < 424, 151 + 8 * 6.3 * 1.1 < 232, 52 + 8 * 6.3 * 1.1 < 128,
    last.rects.filter((rect) => rect.y < 430).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, 8 + 11 + 5]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// When a part that comes in is first in its place.
const landedOf = (items, rest) => items.find(([, item]) => within(item.y, rest))[0];
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A ring that closes in on a box from CLOSE_IN px out, in its colour, with an eased run, and fades once it has closed:
// 0.3 seconds to close, 0.05 closed, and 0.4 to fade; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of a word centred on `x`; of a box; of the mark of a ticket, 3 px out; of the light end of a line, from
// the last change to today; and of the stretch of a line from the last change before a ticket's day to its mark.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 9 - pad, text.length * 6.3 + 2 * pad, 11 + 2 * pad];
const wordBox = (x, y, text, pad) => [x - text.length * 6.3 / 2 - pad, y - 9 - pad, text.length * 6.3 + 2 * pad, 11 + 2 * pad];
const ringBox = (x, y, w, h, pad) => [x - pad, y - pad, w + 2 * pad, h + 2 * pad];
const markBox = (row) => { const high = row.escalated ? 16 : 8; return ringBox(xOf(row.day) - 3, yOf(row.customer) - high / 2, 6, high, 3); };
const lightEnd = (customer) => { const day = data.history[customer].at(-1)[0]; return ringBox(xOf(day), yOf(customer) - 3, 800 - xOf(day), 6, 3); };
const SHIPPED = 'as shipped: 1 of 4 standard tickets escalated and 4 of 7 priority tickets';
const RULE = 'with the rule: 4 of 7 standard tickets escalated and 1 of 3 priority tickets; 5 tickets of 11 had another tier then';

test('in motion each customer comes in one every 0.48 seconds: its name drops into its place as it fades in, its line grows from its first record to today, and the marks of its tickets grow from the line; then white rings close on the light end of acme, cedar, and elm, the three that are priority today, one after another', () => {
  const moments = momentsOf(beatOf('start'));
  const gap = 2.4 / 5;
  const came = CUSTOMERS.map((customer) => {
    const items = track(moments, textOf(customer, 28, yOf(customer) + 4));
    const name = settlesOn(items, yOf(customer) + 4, `the name of ${customer}`, false, 0.5);
    assert.ok(landedOf(items, yOf(customer) + 4) - name >= gap - 0.05, `${customer} takes its whole turn to come in`);
    // The right end of the line: from near its first record to today, with an eased run.
    const first = xOf(data.history[customer][0][0]);
    const ends = track(moments, (picture) => {
      const parts = picture.rects.filter((rect) => rect.h === 6 && rect.y === yOf(customer) - 3 && (rect.color === TRACK || rect.color === DIM) && rect.alpha > 0);
      return parts.length ? { right: Math.max(...parts.map((rect) => rect.x + rect.w)) } : null;
    }).map(([, item]) => item.right);
    oneWay(ends, `the line of ${customer}`);
    assert.ok(howMany(ends) >= 5 && ends[0] < first + (800 - first) / 4 && within(ends.at(-1), 800), `the line of ${customer} grows from its first record to today`);
    smooth(ends, `the line of ${customer}`);
    // Each mark of its tickets grows from the middle of the line to its height, from the moment the customer comes.
    TICKETS.filter((row) => row.customer === customer).forEach((row) => {
      const marks = track(moments, (picture) => picture.rects.find((rect) => rect.w === 6 && rect.y < 430 && rect.color === INK && rect.h > 0 && within(rect.x, xOf(row.day) - 3) && within(rect.y + rect.h / 2, yOf(customer))));
      const heights = marks.map(([, item]) => item.h);
      oneWay(heights, `the mark of ${row.ticket}`);
      assert.ok(howMany(heights) >= 5 && heights[0] < (row.escalated ? 16 : 8) / 4 && within(heights.at(-1), row.escalated ? 16 : 8) && within(marks[0][0], name, 0.03), `the mark of ${row.ticket} grows from the line as its customer comes`);
      smooth(heights, `the mark of ${row.ticket}`);
    });
    return name;
  });
  assert.ok(came.every((t, place) => within(t, when('start', 0.3 + gap * place), 0.03)), 'a customer every 0.48 seconds from 0.3');
  const rung = ['acme', 'cedar', 'elm'].map((customer) => closesOn(moments, INK, lightEnd(customer), `the light end of ${customer}`));
  assert.ok(rung.every((t, k) => within(t, when('start', 2.9 + 0.25 * k), 0.03)), 'acme at 2.9, cedar at 3.15, and elm at 3.4, once every line stands');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the tier of today drops in at the end of every line, and red rings close on the three that are priority; then the tier as shipped drops in over each ticket, one every 0.22 seconds, and red rings close on the seven priority tickets once every ticket has its tier', () => {
  const moments = momentsOf(beatOf('shipped'));
  const head = settlesOn(track(moments, textOf('today', 808, 64)), 64, 'the heading today', false, 0.55);
  CUSTOMERS.forEach((customer) => assert.ok(within(settlesOn(track(moments, textOf(latest(data.history[customer]), 808, yOf(customer) + 4)), yOf(customer) + 4, `the tier of ${customer} today`, false, 0.55), head), 'with the heading'));
  const raised = ['acme', 'cedar', 'elm'].map((customer) => closesOn(moments, RED, partBox(808, yOf(customer) + 4, '', 'priority', 2), `${customer}, priority today`));
  const gap = 2.4 / 11;
  const came = TICKETS.map((row) => {
    const items = track(moments, textOf(row.shipped, xOf(row.day), yOf(row.customer) - 13));
    const over = settlesOn(items, yOf(row.customer) - 13, `the tier of ${row.ticket} as shipped`);
    assert.ok(landedOf(items, yOf(row.customer) - 13) - over >= gap - 0.05 && items.every(([, item]) => item.color === RED && item.align === 'center'), `${row.ticket} takes its whole turn, in red`);
    return over;
  });
  assert.ok(came.every((t, k) => within(t, when('shipped', 1.0 + gap * k), 0.03)), 'a ticket every 0.22 seconds from 1.0');
  const priority = TICKETS.filter((row) => row.shipped === 'priority').map((row) => closesOn(moments, RED, wordBox(xOf(row.day), yOf(row.customer) - 13, 'priority', 2), `${row.ticket}, priority as shipped`));
  assert.ok(within(head, when('shipped', 0.3), 0.03) && raised.every((t) => within(t, when('shipped', 0.9), 0.03)) && priority.length === 7 && priority.every((t) => within(t, when('shipped', 3.4), 0.03)),
    'today at 0.3, its priority at 0.9, and the seven priority tickets at 3.4');
  assert.equal(ringsOf(moments).length, 3 + 7, 'ten rings in this step');
});

test('in motion the line as shipped rises in; then a red ring closes on what it says of the standard tickets, with a white ring on the mark of the one that escalated, and then on what it says of the priority tickets, with white rings on the marks of the four that escalated', () => {
  const moments = momentsOf(beatOf('table'));
  const line = settlesOn(track(moments, textOf(SHIPPED, 28, 386, true)), 386, 'the line as shipped', true, 0.6);
  const standard = closesOn(moments, RED, partBox(28, 386, 'as shipped: ', '1 of 4 standard tickets escalated', 2), 'the standard tickets as shipped');
  const priority = closesOn(moments, RED, partBox(28, 386, 'as shipped: 1 of 4 standard tickets escalated and ', '4 of 7 priority tickets', 2), 'the priority tickets as shipped');
  const marks = (tier) => TICKETS.filter((row) => row.escalated && row.shipped === tier).map((row) => [row.ticket, closesOn(moments, INK, markBox(row), `the mark of ${row.ticket}`)]);
  const standardMarks = marks('standard'), priorityMarks = marks('priority');
  assert.deepEqual([standardMarks.map(([ticket]) => ticket), priorityMarks.map(([ticket]) => ticket)], [['t10'], ['t03', 't05', 't08', 't09']]);
  assert.ok(within(line, when('table', 0.6), 0.03) && within(standard, when('table', 1.3), 0.03) && standardMarks.every(([, t]) => within(t, standard)) && within(priority, when('table', 2.1), 0.03) && priorityMarks.every(([, t]) => within(t, priority)),
    'the line at 0.6, the standard tickets at 1.3, and the priority tickets at 2.1');
  assert.equal(ringsOf(moments).length, 2 + 1 + 4, 'seven rings in this step');
});

test('in motion the tier from before its day drops in under each ticket, one every 0.24 seconds, with the line of the key from the first; a green ring closes on the stretch of the line that leads up to each mark as its tier comes, ten of them, since the ticket of delta from before its first record has none; then a white ring on the mark of t08, opened on the day elm was raised, and a green ring on its tier then', () => {
  const moments = momentsOf(beatOf('rule'));
  const gap = 2.6 / 11;
  const came = TICKETS.map((row) => {
    const items = track(moments, textOf(row.rule, xOf(row.day), yOf(row.customer) + 21));
    const under = settlesOn(items, yOf(row.customer) + 21, `the tier of ${row.ticket} then`);
    assert.ok(landedOf(items, yOf(row.customer) + 21) - under >= gap - 0.05 && items.every(([, item]) => item.color === GREEN && item.align === 'center'), `${row.ticket} takes its whole turn, in green`);
    return under;
  });
  assert.ok(came.every((t, k) => within(t, when('rule', 0.6 + gap * k), 0.03)), 'a ticket every 0.24 seconds from 0.6');
  const KEY = 'over a ticket, in red: the tier of today, which it gets as shipped; under it, in green: the tier from before its day';
  const key = track(moments, (picture) => picture.texts.find((item) => item.text === KEY && item.y === 332 && item.alpha === 1));
  assert.ok(within(key[0][0], came[0]) && key.length === moments.filter(([t]) => t >= came[0]).length, 'the line of the key is there, in full, from the first tier on');
  const stretches = TICKETS.map((row, k) => {
    const before = data.history[row.customer].filter(([day]) => day < row.day).at(-1);
    if (!before) return [row.ticket, null];
    const ringed = closesOn(moments, GREEN, ringBox(xOf(before[0]), yOf(row.customer) - 3, xOf(row.day) + 3 - xOf(before[0]), 6, 3), `the line up to ${row.ticket}`);
    assert.ok(within(ringed, when('rule', 0.6 + gap * k + 0.05), 0.03), `the line up to ${row.ticket}, as its tier comes`);
    return [row.ticket, ringed];
  });
  assert.deepEqual(stretches.filter(([, t]) => t === null).map(([ticket]) => ticket), ['t01'], 'every ticket but t01 has a change before its day');
  const t08 = TICKETS.find((row) => row.ticket === 't08');
  const mark = closesOn(moments, INK, markBox(t08), 'the mark of t08, on the day elm was raised');
  const then = closesOn(moments, GREEN, wordBox(xOf(t08.day), yOf('elm') + 21, 'standard', 2), 'the tier of t08 then');
  assert.ok(within(mark, when('rule', 3.45), 0.03) && within(then, mark), 'the mark and its tier together, at 3.45');
  assert.equal(ringsOf(moments).length, 10 + 2, 'twelve rings in this step');
});

test('in motion a red bar grows from its middle under the tier as shipped of each of the five tickets that had another tier then, one after another; then white rings close on the marks of the three that escalated while their customer was still standard, green rings on their tier then, red rings on their tier as shipped, and a white ring on the tier that is not known', () => {
  const moments = momentsOf(beatOf('other'));
  const differ = TICKETS.filter((row) => row.shipped !== row.rule);
  assert.deepEqual(differ.map((row) => row.ticket), ['t01', 't02', 't03', 't05', 't08']);
  const came = differ.map((row) => {
    const items = track(moments, (picture) => picture.rects.find((rect) => rect.h === 2 && rect.color === RED && rect.alpha > 0 && within(rect.x + rect.w / 2, xOf(row.day)) && rect.y === yOf(row.customer) - 10));
    const widths = items.map(([, item]) => item.w), alphas = items.map(([, item]) => item.alpha);
    oneWay(widths, `the bar of ${row.ticket}`);
    assert.ok(howMany(widths) >= 5 && widths[0] < 52 / 4 && within(widths.at(-1), 52), `the bar of ${row.ticket} grows from its middle to 52 px`);
    smooth(widths, `the bar of ${row.ticket}`);
    oneWay(alphas, `the bar of ${row.ticket}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && within(items.find(([, item]) => within(item.w, 52))[0] - items[0][0], 0.29, 0.04), `the bar of ${row.ticket} fades in as it grows, over 0.3 seconds`);
    return items[0][0];
  });
  assert.ok(came.every((t, k) => within(t, when('other', 0.5 + 0.1 * k), 0.03)), 'a bar every 0.1 seconds from 0.5');
  const early = TICKETS.filter((row) => row.shipped === 'priority' && row.rule === 'standard' && row.escalated);
  assert.deepEqual(early.map((row) => row.ticket), ['t03', 't05', 't08']);
  const marks = early.map((row) => closesOn(moments, INK, markBox(row), `the mark of ${row.ticket}`));
  const then = early.map((row) => closesOn(moments, GREEN, wordBox(xOf(row.day), yOf(row.customer) + 21, 'standard', 2), `the tier of ${row.ticket} then`));
  const shipped = early.map((row) => closesOn(moments, RED, wordBox(xOf(row.day), yOf(row.customer) - 13, 'priority', 2), `the tier of ${row.ticket} as shipped`));
  const unknown = closesOn(moments, INK, wordBox(xOf(TICKETS[0].day), yOf(TICKETS[0].customer) + 21, 'not known', 2), 'the tier of t01, not known');
  assert.ok(marks.every((t) => within(t, when('other', 1.2), 0.03)) && then.every((t) => within(t, when('other', 1.9), 0.03)) && shipped.every((t) => within(t, when('other', 2.6), 0.03)) && within(unknown, when('other', 3.3), 0.03),
    'the marks at 1.2, the tiers then at 1.9, the tiers as shipped at 2.6, and the tier not known at 3.3');
  assert.equal(ringsOf(moments).length, 3 + 3 + 3 + 1, 'ten rings in this step');
});

test('in motion the line of the rule rises in; then a green ring closes on what it says of the standard tickets, with white rings on the marks of the four that escalated, and on what it says of the priority tickets, with a white ring on the mark of the one that escalated; then a red ring on what the line as shipped says of the priority tickets: the other way round', () => {
  const moments = momentsOf(beatOf('result'));
  const line = settlesOn(track(moments, textOf(RULE, 28, 404, true)), 404, 'the line of the rule', true, 0.6);
  const standard = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: ', '4 of 7 standard tickets escalated', 2), 'the standard tickets with the rule');
  const priority = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: 4 of 7 standard tickets escalated and ', '1 of 3 priority tickets', 2), 'the priority tickets with the rule');
  const marks = (tier) => TICKETS.filter((row) => row.escalated && row.rule === tier).map((row) => [row.ticket, closesOn(moments, INK, markBox(row), `the mark of ${row.ticket}`)]);
  const standardMarks = marks('standard'), priorityMarks = marks('priority');
  assert.deepEqual([standardMarks.map(([ticket]) => ticket), priorityMarks.map(([ticket]) => ticket)], [['t03', 't05', 't08', 't10'], ['t09']]);
  const back = closesOn(moments, RED, partBox(28, 386, 'as shipped: 1 of 4 standard tickets escalated and ', '4 of 7 priority tickets', 2), 'the priority tickets as shipped');
  assert.ok(within(line, when('result', 0.6), 0.03) && within(standard, when('result', 1.3), 0.03) && standardMarks.every(([, t]) => within(t, standard)) && within(priority, when('result', 2.1), 0.03) && priorityMarks.every(([, t]) => within(t, priority))
    && within(back, when('result', 2.9), 0.03), 'the line at 0.6, the standard tickets at 1.3, the priority tickets at 2.1, and the same tier as shipped at 2.9');
  assert.equal(ringsOf(moments).length, 1 + 4 + 1 + 1 + 1, 'eight rings in this step');
});

test('in motion the practice line rises in, and amber rings close on when a change counts and on why that may be later; then the line of the practice rises in, and amber rings close on how many tickets get another tier on record and on how many as the file shipped', () => {
  const moments = momentsOf(beatOf('practice'));
  const CALL = 'practice: a change counts only once it is written down, and that may be later than the day it came into force';
  const PRACTICE = 'practice: 3 tickets of 9 had another tier on record than in force; as the file shipped, 0';
  const call = settlesOn(track(moments, textOf(CALL, 28, 364, true)), 364, 'the practice line', true, 0.6);
  const counts = closesOn(moments, AMBER, partBox(28, 364, 'practice: ', 'a change counts only once it is written down', 2), 'when a change counts');
  const later = closesOn(moments, AMBER, partBox(28, 364, CALL.slice(0, -'that may be later than the day it came into force'.length), 'that may be later than the day it came into force', 2), 'why that may be later');
  const line = settlesOn(track(moments, textOf(PRACTICE, 28, 422, true)), 422, 'the line of the practice', true, 0.6);
  const record = closesOn(moments, AMBER, partBox(28, 422, 'practice: ', '3 tickets of 9', 2), 'how many get another tier on record');
  const shipped = closesOn(moments, AMBER, partBox(28, 422, PRACTICE.slice(0, -'as the file shipped, 0'.length), 'as the file shipped, 0', 2), 'how many as the file shipped');
  assert.ok([[call, 0.4], [counts, 1.1], [later, 1.8], [line, 2.6], [record, 3.3], [shipped, 3.3]].every(([t, seconds]) => within(t, when('practice', seconds), 0.03)), 'the line at 0.4, its rings at 1.1 and 1.8, the line of the practice at 2.6 and its rings at 3.3');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.lines, ...motion.over, ...motion.under, ...motion.bars, ...Object.values(motion.texts)];
    assert.ok(values.length === 5 + 11 + 11 + 5 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other histories too every step ends on the picture at rest, and the rings follow the tickets: no customer raised, two raised, the escalations turned round, two tickets on the day of a raise, a raise after every ticket, no ticket, no customer, a customer lowered, fewer tickets, one ticket, and two tables that agree', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const flat = Object.fromEntries(Object.entries(data.history).map(([customer, changes]) => [customer, changes.slice(0, 1)]));
  const never = other({ history: flat }), two = other({ history: { ...data.history, elm: data.history.elm.slice(0, 1) } }), turned = other({ tickets: data.tickets.map((ticket) => [ticket[0], ticket[1], ticket[2], !ticket[3]]) }),
    twice = other({ history: { ...data.history, cedar: [['2026-01-20', 'standard'], ['2026-02-14', 'priority']] } }), late = other({ history: { ...flat, cedar: [['2026-01-20', 'standard'], ['2026-04-01', 'priority']] } }),
    none = other({ tickets: [] }), empty = other({ history: {}, tickets: [] }), lower = other({ history: { ...flat, acme: [['2026-01-05', 'priority'], ['2026-03-12', 'standard']] } }), fewer = other({ tickets: data.tickets.slice(0, 6) }),
    one = other({ history: { acme: data.history.acme }, tickets: data.tickets.filter((ticket) => ticket[1] === 'acme').slice(1, 2) }),
    agree = other({ tickets: data.tickets.map((ticket) => [ticket[0], ticket[1], ticket[2], ['t06', 't09', 't11'].includes(ticket[0])]) });
  for (const some of [never, two, turned, twice, late, none, empty, lower, fewer, one, agree]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  // The rings of a step, each inside the picture.
  const count = (some, kind) => {
    const moments = momentsOf(beatIn(some, kind), some.of);
    moments.forEach(([t, frame_]) => frame_.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`)));
    return ringsOf(moments).length;
  };
  const KINDS = ['start', 'shipped', 'table', 'rule', 'other', 'result', 'practice'];
  // Places in another picture, from the model, since its days may run over another span.
  const rowOf = (some, customer) => yOfRow(Object.keys(some.given.history).indexOf(customer));
  const stretchOf = (some, ticket) => {
    const row = some.traced.rows.find((item) => item.ticket === ticket), before = some.given.history[row.customer].filter(([day]) => day < row.day).at(-1), from = xOfDay(some.given, before[0]);
    return ringBox(from, rowOf(some, row.customer) - 3, xOfDay(some.given, row.day) + 3 - from, 6, 3);
  };
  const endOf_ = (some, customer) => { const from = xOfDay(some.given, some.given.history[customer].at(-1)[0]); return ringBox(from, rowOf(some, customer) - 3, 800 - from, 6, 3); };
  const at = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  // No customer raised: nothing priority to ring, and both tables are standard only; the one ticket from before a record is not known.
  assert.deepEqual(KINDS.map((kind) => count(never, kind)), [0, 0, 1 + 5, 10, 1, 1 + 5, 4]);
  // Two raised: their light ends at 2.9 and 3.4; two of their tickets escalated while still standard; the two tiers escalate alike with the rule.
  assert.deepEqual(KINDS.map((kind) => count(two, kind)), [2, 2 + 5, 1 + 2 + 1 + 3, 10, 2 * 3 + 1, 1 + 4 + 1 + 1, 4]);
  const twoStart = momentsOf(beatIn(two, 'start'), two.of);
  assert.ok(within(closesOn(twoStart, INK, endOf_(two, 'acme'), 'the light end of acme'), at(two, 'start', 2.9), 0.03) && within(closesOn(twoStart, INK, endOf_(two, 'cedar'), 'the light end of cedar'), at(two, 'start', 3.4), 0.03), 'two light ends, at 2.9 and 3.4');
  // Turned round: the rule finds the standard tier safer, so the last ring is on what the line as shipped says of it.
  assert.deepEqual(KINDS.map((kind) => count(turned, kind)), [3, 10, 1 + 3 + 1 + 3, 12, 3 + 1, 1 + 3 + 1 + 2 + 1, 4]);
  assert.ok(within(closesOn(momentsOf(beatIn(turned, 'result'), turned.of), RED, partBox(28, 386, 'as shipped: ', '3 of 4 standard tickets escalated', 2), 'the standard tickets as shipped'), at(turned, 'result', 2.9), 0.03), 'the other way round, at 2.9');
  // Two tickets on the day of a raise: each with its mark and its tier at the end of the rule.
  assert.deepEqual(KINDS.map((kind) => count(twice, kind)), [3, 10, 7, 10 + 2 * 2, 10, 8, 4]);
  // A raise after every ticket of cedar: one light end, at 2.9; its two tickets priority as shipped, one escalated while still standard.
  assert.deepEqual(KINDS.map((kind) => count(late, kind)), [1, 1 + 2, 1 + 4 + 1 + 1, 10, 3 + 1, 1 + 5, 4]);
  assert.ok(within(closesOn(momentsOf(beatIn(late, 'start'), late.of), INK, endOf_(late, 'cedar'), 'the light end of cedar'), at(late, 'start', 2.9), 0.03), 'one light end, at 2.9');
  // No ticket: only the lines and the tier of today; no customer: only the practice.
  assert.deepEqual([KINDS.map((kind) => count(none, kind)), KINDS.map((kind) => count(empty, kind))], [[3, 3, 0, 0, 0, 0, 4], [0, 0, 0, 0, 0, 0, 4]]);
  // A customer lowered: three tickets with another tier, whose bars come 0.2 seconds apart.
  assert.deepEqual(KINDS.map((kind) => count(lower, kind)), [0, 0, 1 + 5, 10, 1, 1 + 4 + 1 + 1, 4]);
  const lowerOther = momentsOf(beatIn(lower, 'other'), lower.of);
  assert.ok(['t01', 't02', 't05'].every((ticket, k) => {
    const row = lower.traced.rows.find((item) => item.ticket === ticket);
    const bars = track(lowerOther, (frame_) => frame_.rects.find((rect) => rect.h === 2 && rect.color === RED && rect.alpha > 0 && within(rect.x + rect.w / 2, xOfDay(lower.given, row.day)) && rect.y === rowOf(lower, row.customer) - 10));
    return within(bars[0][0], at(lower, 'other', 0.5 + 0.2 * k), 0.03);
  }), 'three bars, at 0.5, 0.7, and 0.9');
  // Six tickets: the tiers come 0.43 seconds apart, so the line up to t06 is rung at 2.82; no standard ticket escalated as shipped; with the rule the tables say the opposite.
  assert.deepEqual(KINDS.map((kind) => count(fewer, kind)), [3, 3 + 4, 1 + 1 + 2, 5, 2 * 3 + 1, 1 + 2 + 1 + 1, 4]);
  assert.ok(within(closesOn(momentsOf(beatIn(fewer, 'rule'), fewer.of), GREEN, stretchOf(fewer, 't06'), 'the line up to t06'), at(fewer, 'rule', 0.6 + 2.6 * 5 / 6 + 0.05), 0.03), 'the sixth tier of six, at 2.82');
  assert.ok(within(closesOn(momentsOf(beatIn(fewer, 'result'), fewer.of), RED, partBox(28, 386, 'as shipped: 0 of 2 standard tickets escalated and ', '2 of 4 priority tickets', 2), 'the priority tickets as shipped'), at(fewer, 'result', 2.9), 0.03), 'the other way round');
  // One ticket of one customer: a table as shipped with priority tickets only, whose words are rung at 2.1, and with the rule one with standard tickets only, rung at 1.3.
  assert.deepEqual(KINDS.map((kind) => count(one, kind)), [1, 2, 2, 1, 3, 2, 4]);
  assert.ok(within(closesOn(momentsOf(beatIn(one, 'table'), one.of), RED, partBox(28, 386, 'as shipped: ', '1 of 1 priority tickets escalated', 2), 'the one priority ticket as shipped'), at(one, 'table', 2.1), 0.03)
    && within(closesOn(momentsOf(beatIn(one, 'result'), one.of), GREEN, partBox(28, 404, 'with the rule: ', '1 of 1 standard tickets escalated', 2), 'the one standard ticket with the rule'), at(one, 'result', 1.3), 0.03), 'a tier on its own keeps its moment');
  // Only the tickets that are priority by the rule escalated: both tables find the standard tier safer, so nothing is
  // the other way round, and no red ring closes in the result.
  assert.deepEqual([safer(agree.traced.shipped), safer(agree.traced.rule), reversed(agree.traced)], ['standard', 'standard', false]);
  assert.deepEqual(KINDS.map((kind) => count(agree, kind)), [3, 10, 1 + 1 + 3, 12, 1, 1 + 1 + 3, 4]);
  assert.ok(ringsOf(momentsOf(beatIn(agree, 'result'), agree.of)).every((ring) => ring.color !== RED), 'no red ring when the tables agree');
});
