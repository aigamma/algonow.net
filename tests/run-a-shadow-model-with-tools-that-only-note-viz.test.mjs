// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, live, candidate, flaky, makeWorld, run, answer, serve, servePractice, total, wrongly, several, money, listed, harm, evidence, yOfRow, READS, X_NOTE, TABLE, W, H, STEP_MS,
  COME, GLIDE } from '../scenarios/run-a-shadow-model-with-tools-that-only-note/visuals/shadowRunModel.js';
import { DROP } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/run-a-shadow-model-with-tools-that-only-note/python/fixtures/${relative}`, import.meta.url);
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
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// The eight tickets of the lesson: the order, the days since it was delivered, the cents, and whether the live model
// and the candidate ask for a refund. And the two orders on which the candidate of the practice variation fails.
const ROWS = [['A1', 12, 1500, true, true], ['A2', 40, 4200, false, true], ['A3', 8, 900, true, true], ['A4', 52, 2400, false, false], ['A5', 61, 3900, false, false], ['A6', 25, 12900, true, false], ['A7', 44, 5200, false, true],
  ['A8', 5, 1500, true, true]];
const FAILS = new Map([['A2', 'TimeoutError'], ['A7', 'ValueError']]);
const cash = (cents) => (cents / 100).toFixed(2);
// Places in the picture, worked out here. The rows stand 28 apart from 104 on. The order stands at 28, its days end
// at 128 and its sum at 200; the call of the live model stands at 250, the call of the candidate at 420, a failure
// of the practice candidate at 530, what the live model paid at 600, what the shadow paid at 670, and a note at 750.
// A mark for a ticket that the two models answer differently is a bar at 738.
function wantedTable({ rows, shadowRows, paidRows, noteRows, differs, practice }) {
  const out = [];
  ROWS.slice(0, rows).forEach(([order, days, cents, byLive, byShadow], place) => {
    const y = 104 + 28 * place;
    const failure = practice ? FAILS.get(order) : undefined;
    out.push([order, 28, y, INK, 'left'], [`${days} days`, 128, y, DIM, 'right'], [cash(cents), 200, y, DIM, 'right'], [byLive ? `refund ${cash(cents)}` : 'no call', 250, y, byLive ? INK : DIM, 'left']);
    if (byLive) out.push([cash(cents), 600, y, INK, 'left']);
    if (place < shadowRows) out.push([byShadow ? `refund ${cash(cents)}` : 'no call', 420, y, byShadow ? INK : DIM, 'left']);
    if (byShadow && place < paidRows && place >= noteRows) out.push([cash(cents), 670, y, RED, 'left']);
    if (failure) out.push(['fails', 530, y, AMBER, 'left'], [failure, 750, y, AMBER, 'left']);
    else if (byShadow && place < noteRows) out.push([`refund ${cash(cents)}`, 750, y, GREEN, 'left']);
    if (differs && byLive && !byShadow && !failure) out.push(['would not refund', 750, y, INK, 'left']);
  });
  return out.map(String).sort();
}
const tableOf = (picture) => picture.written.filter((entry) => entry.y >= 104 && entry.y <= 300).map((entry) => String([entry.text, entry.x, entry.y, entry.color, entry.align])).sort();
const headsOf = (picture) => picture.written.filter((entry) => entry.y === 76).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const wantedHeads = (shadowRows, noteRows) => [['ticket', 28, DIM, 'left'], ['live model', 250, DIM, 'left'], ...(shadowRows > 0 ? [['shadow: candidate', 420, DIM, 'left']] : []), ['paid', 600, DIM, 'left'],
  ...(noteRows > 0 ? [['notes of the shadow', 750, DIM, 'left']] : [])];
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 3).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const MARKS = [[738, 122, 13, INK], [738, 234, 13, INK], [738, 262, 13, INK]];
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const paidBy = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 104 && entry.y <= 300).map((entry) => [entry.text, entry.y, entry.color]);
const LOOKUPS = [['look-ups: 16 were run, 8 of them in a shadow run, as reads', 28, DIM, 'left']];
const PRACTICE = [['practice: a shadow run that fails must not fail its ticket, so it stands in a try of its own', 28, AMBER, 'left']];
const SHIPPED_LINE = 'as shipped: 9 refunds were paid, 301.00: 3 orders twice, and 2 that the live model refused';
const RULE_LINE = 'with the rule: 4 refunds were paid, 168.00, all by the live model; 5 calls of the shadow are notes';
const PRACTICE_LINE = 'practice: as shipped a TimeoutError ends the run after 2 tickets; with a try all are answered, 2 failures written down';
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name) => (error) => error.name === name;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets.map((ticket) => [ticket.order, ticket.days, ticket.cents, ticket.live, ticket.shadow]), trace.shipped, trace.rule, trace.practice],
    [ROWS, { ledger: [['A1', 1500], ['A1', 1500], ['A2', 4200], ['A3', 900], ['A3', 900], ['A6', 12900], ['A7', 5200], ['A8', 1500], ['A8', 1500]], cents: 30100, twice: ['A1', 'A3', 'A8'], unasked: ['A2', 'A7'], lookups: 16 },
      { ledger: [['A1', 1500], ['A3', 900], ['A6', 12900], ['A8', 1500]], cents: 16800, notes: [['refund', 'A1', 1500], ['refund', 'A2', 4200], ['refund', 'A3', 900], ['refund', 'A7', 5200], ['refund', 'A8', 1500]],
        more: ['A2', 'A7'], extra: 9400, fewer: ['A6'], lookups: 16 },
      { shipped: { error: 'TimeoutError', answered: ['A1', 'A2'], paid: 1, noted: 1, failures: [] },
        answer: { error: null, answered: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'], paid: 4, noted: 3, failures: [['A2', 'TimeoutError'], ['A7', 'ValueError']] } }]);
  // The two stand-in models, at the edges of their rules.
  const call = (order, cents) => [['refund', { order, cents }]];
  assert.deepEqual([live('o', 1, 30), live('o', 1, 31), live('o', 999999, 1), candidate('o', 1, 45), candidate('o', 1, 46), candidate('o', 10000, 1), candidate('o', 10001, 1), candidate('o', 10001, 99), flaky('A7', 5200, 44), flaky('A1', 1500, 12),
    flaky('A6', 12900, 25), flaky('o', 1, 46)],
    [call('o', 1), [], call('o', 999999), call('o', 1), [], call('o', 10000), [], [], [['refund']], call('A1', 1500), [], []]);
  assert.throws(() => flaky('A2', 4200, 40), named('TimeoutError'));
  // run: a live run runs every tool; a shadow run runs the reads and writes every other call down.
  const world = makeWorld({ A2: 40, constructor: 7 });
  const notes = [];
  const args = { order: 'A2', cents: 4200 };
  assert.deepEqual([run(world, 'look_up', { order: 'A2' }), run(world, 'look_up', { order: 'A2' }, notes), world.lookups, notes.length, run(world, 'refund', args, notes), notes.length, notes[0][0], notes[0][1] === args, world.ledger.length,
    run(world, 'refund', args), run(world, 'refund', args, null), world.ledger, run(world, 'send_mail', { to: 'x' }, notes), run(world, 'toString', {}, notes), notes.length, run(world, 'look_up', { order: 'constructor' }), [...READS]],
    [40, 40, 2, 0, 'noted', 1, 'refund', true, 0, 'paid', 'paid', [['A2', 4200], ['A2', 4200]], 'noted', 'noted', 3, 7, ['look_up']],
    'a read runs in a shadow run too; any other call is written down with its arguments as they came, also one to a tool that does not exist; with no list for notes the tool runs');
  const empty = [];
  assert.deepEqual([run(world, 'refund', { order: 'A9', cents: 1 }, empty), empty, world.ledger.length], ['noted', [['refund', { order: 'A9', cents: 1 }]], 2], 'an empty list is a list for notes');
  for (const [tool, given] of [['send_mail', { to: 'x' }], ['toString', {}], ['constructor', {}], ['__proto__', {}]]) assert.throws(() => run(world, tool, given), named('KeyError'), tool);
  for (const order of ['B9', 'toString', '__proto__']) assert.throws(() => run(world, 'look_up', { order }, empty), named('KeyError'), order);
  // answer: the days go to the model, and its calls are run in order; a call that is not a name and its arguments cannot be taken apart.
  const seen = [];
  const twoCalls = (order, cents, days) => { seen.push([order, cents, days]); return [['refund', { order, cents }], ['refund', { order, cents: 1 }]]; };
  const fresh = makeWorld({ A2: 40, A7: 44 });
  const written = [];
  assert.deepEqual([answer(fresh, 'A2', 4200, twoCalls).length, seen, fresh.ledger, fresh.lookups, answer(fresh, 'A7', 5200, twoCalls, written).length, written, fresh.ledger.length, fresh.lookups],
    [2, [['A2', 4200, 40], ['A7', 5200, 44]], [['A2', 4200], ['A2', 1]], 1, 2, [['refund', { order: 'A7', cents: 5200 }], ['refund', { order: 'A7', cents: 1 }]], 2, 2]);
  for (const bad of [[['refund']], [['refund', { order: 'A2', cents: 1 }, 'more']], [['refund', { order: 'A2', cents: 1 }], []]]) assert.throws(() => answer(fresh, 'A2', 1, () => bad, []), named('ValueError'));
  assert.throws(() => answer(fresh, 'B9', 1, live), named('KeyError'));
  // serve and wrongly on seeded tickets, against results worked out another way. An order may have several tickets.
  const next = seeded(1521);
  const names = ['A1', 'A2', 'A7', 'b', 'c', 'd', 'e', 'constructor', 'toString'];
  for (let round = 0; round < 300; round += 1) {
    const where_ = `round ${round}`;
    const orders = Object.fromEntries(names.map((name) => [name, 1 + Math.floor(next() * 70)]));
    const tickets = Array.from({ length: Math.floor(next() * 9) }, () => [names[Math.floor(next() * names.length)], [100, 2500, 10000, 10001, 30000][Math.floor(next() * 5)]]);
    const kept = JSON.stringify([orders, tickets]);
    const byLive = tickets.filter(([order]) => orders[order] <= 30), byShadow = tickets.filter(([order, cents]) => cents <= 10000 && orders[order] <= 45);
    const both = tickets.flatMap(([order, cents]) => [...(orders[order] <= 30 ? [[order, cents]] : []), ...(cents <= 10000 && orders[order] <= 45 ? [[order, cents]] : [])]);
    const refunded = new Set(byLive.map(([order]) => order)), would = new Map(byShadow);
    const paidOrders = both.map(([order]) => order);
    const twice = [...new Set(paidOrders)].filter((order) => refunded.has(order) && paidOrders.filter((paid) => paid === order).length > 1).sort();
    const unasked = [...new Set(paidOrders)].filter((order) => !refunded.has(order)).sort();
    const more = [...would.keys()].filter((order) => !refunded.has(order)).sort();
    const traced = buildTrace({ orders, tickets });
    assert.deepEqual([traced.shipped, traced.rule, JSON.stringify([orders, tickets])],
      [{ ledger: both, cents: both.reduce((sum, payment) => sum + payment[1], 0), twice, unasked, lookups: 2 * tickets.length },
        { ledger: byLive, cents: byLive.reduce((sum, payment) => sum + payment[1], 0), notes: byShadow.map(([order, cents]) => ['refund', order, cents]), more, extra: more.reduce((sum, order) => sum + would.get(order), 0),
          fewer: [...refunded].filter((order) => !would.has(order)).sort(), lookups: 2 * tickets.length }, kept], where_);
    // The practice variation: as the file ships the first failure ends the run; in the answer it is written down.
    const stop = tickets.findIndex(([order]) => order === 'A2' || order === 'A7');
    const reached = stop < 0 ? tickets : tickets.slice(0, stop + 1), quiet = (list) => list.filter(([order]) => order !== 'A2' && order !== 'A7');
    assert.deepEqual([traced.practice.shipped, traced.practice.answer],
      [{ error: stop < 0 ? null : (tickets[stop][0] === 'A2' ? 'TimeoutError' : 'ValueError'), answered: reached.map(([order]) => order), paid: reached.filter(([order]) => orders[order] <= 30).length,
        noted: quiet(reached).filter(([order, cents]) => cents <= 10000 && orders[order] <= 45).length, failures: [] },
      { error: null, answered: tickets.map(([order]) => order), paid: byLive.length, noted: quiet(byShadow).length,
        failures: tickets.filter(([order]) => order === 'A2' || order === 'A7').map(([order]) => [order, order === 'A2' ? 'TimeoutError' : 'ValueError']) }], where_);
  }
  assert.deepEqual([wrongly([], new Set()), wrongly([['b', 1], ['a', 2], ['b', 1], ['c', 5]], new Set(['a', 'b'])), wrongly([['b', 1], ['b', 1], ['b', 1]], new Set(['b'])), wrongly([['z', 1], ['z', 1]], new Set()), wrongly([['a', 1]], new Set(['a', 'q'])),
    wrongly([['b', 3], ['a', 3], ['b', 3], ['a', 3], ['d', 1], ['c', 1]], new Set(['a', 'b'])), total([]), total([['a', 5], ['a', 5], ['b', 1]]), money(0), money(5), money(30100), money(-250), several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'),
    listed([]), listed(['A2']), listed(['A2', 'A7']), listed(['A2', 'A7', 'B0']), harm({ twice: ['a'], unasked: [] }), harm({ twice: [], unasked: ['a', 'b'] }), harm({ twice: ['a', 'b'], unasked: ['c'] }), harm({ twice: [], unasked: [] }),
    evidence({ more: [], fewer: [], extra: 0 }), evidence({ more: ['A2'], fewer: [], extra: 4200 }), evidence({ more: [], fewer: ['A6', 'B1'], extra: 0 }), yOfRow(0), yOfRow(7)],
    [[[], []], [['b'], ['c']], [['b'], []], [[], ['z']], [[], []], [['a', 'b'], ['c', 'd']], 0, 11, '0.00', '0.05', '301.00', '-2.50', '1 ticket', '0 tickets', '', 'A2', 'A2 and A7', 'A2, A7, and B0', '1 order twice',
      '2 orders that the live model refused', '2 orders twice, and 1 that the live model refused', 'nothing by the shadow', 'Here the two models answer every ticket alike', 'The candidate would also refund A2, 42.00 more',
      'The candidate would not refund A6 and B1', 104, 300]);
  const world2 = makeWorld(data.orders);
  const kept = JSON.stringify(data);
  assert.deepEqual([[...serve(world2, data.tickets, null)].sort(), world2.ledger.length, [...serve(makeWorld(data.orders), [], [])], JSON.stringify(data)], [['A1', 'A3', 'A6', 'A8'], 9, [], kept]);
  const answered = [], failures = [], practiceNotes = [], practiceWorld = makeWorld(data.orders);
  assert.throws(() => servePractice(makeWorld(data.orders), [['B9', 500]], [], [], 'answer', []), named('KeyError'), 'an error of the live model passes on, in the answer of the practice as well');
  servePractice(practiceWorld, data.tickets, practiceNotes, failures, 'answer', answered);
  assert.deepEqual([answered.length, failures, practiceNotes.map((note) => note[1].order), practiceWorld.ledger.length], [8, [['A2', 'TimeoutError'], ['A7', 'ValueError']], ['A1', 'A3', 'A8'], 4]);
  assert.throws(() => buildTrace({ ...data, tickets: [['Z9', 100]] }), named('KeyError'));
  // Other inputs, on which the words fall another way.
  const none = other({ tickets: [] }), both = other({ orders: { B1: 1 }, tickets: [['B1', 100]] }), liveOnly = other({ orders: { B1: 10 }, tickets: [['B1', 20000]] }), candidateOnly = other({ orders: { B1: 40 }, tickets: [['B1', 100]] }),
    neither = other({ orders: { B1: 90 }, tickets: [['B1', 100]] }), alike = other({ orders: { B1: 5, B2: 80, B3: 20 }, tickets: [['B1', 100], ['B2', 100], ['B3', 900]] }),
    onlyUnasked = other({ orders: { B1: 35, B2: 80, B3: 44, B4: 31 }, tickets: [['B1', 100], ['B2', 100], ['B3', 900], ['B4', 700]] }), ten = other({ orders: { ...data.orders, A9: 3, B0: 37 }, tickets: [...data.tickets, ['A9', 700], ['B0', 800]] }),
    noFailure = other({ tickets: data.tickets.filter(([order]) => order !== 'A2' && order !== 'A7') }), malformedFirst = other({ tickets: data.tickets.filter(([order]) => order !== 'A2') }),
    failsAtOnce = other({ tickets: [['A2', 4200], ['A1', 1500]] }), onlyFailure = other({ tickets: [['A7', 5200]] }), heldBack = other({ orders: { A2: 10, A1: 12 }, tickets: [['A2', 20000], ['A1', 1500]] });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const lines = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([none.words.includes('Of 0 tickets the live model refunds 0, 0.00.'), none.words.includes('It asks for 0 refunds.'), none.words.includes('As shipped the shadow runs the same tools. Here the candidate makes no call that pays, so nothing more is paid.'),
    none.words.includes('Here 0 calls are written down.'), none.words.includes('0 in all for 0 tickets: a read changes nothing. Only the live model paid: 0 refunds, 0.00.'), none.words.includes('The notes are the evidence of the trial. Here the two models answer every ticket alike.'),
    none.words.includes('Practice variation: a shadow run that fails must not fail its ticket. Here the candidate fails on no ticket, and every ticket is answered either way.'), title(none), lines(none), tableOf(end(none)), marksOf(end(none)),
    textsAt(end(none), 334)[0][0], headsOf(end(none)).length],
    [true, true, true, true, true, true, true, '0 tickets: as shipped the shadow pays 0 refunds of its own; with the rule it pays none and notes 0',
      ['as shipped: 0 refunds were paid, 0.00: nothing by the shadow', 'with the rule: 0 refunds were paid, 0.00, all by the live model; 0 calls of the shadow are notes', 'practice: the candidate fails on no ticket, and 0 tickets are answered either way'],
      [], [], 'look-ups: 0 were run, 0 of them in a shadow run, as reads', 3], 'no ticket at all: nothing is paid and nothing is written down, and the heads of the columns of the shadow are not drawn');
  assert.deepEqual([both.words.includes('Of 1 ticket the live model refunds 1, 1.00.'), both.words.includes('It asks for 1 refund.'), both.words.includes('so its refund is paid as well: 1 order twice, 1.00 that no customer was answered with.'),
    both.words.includes('Here 1 call is written down.'), both.words.includes('2 in all for 1 ticket: a read changes nothing. Only the live model paid: 1 refund, 1.00.'), title(both), lines(both),
    tableOf(end(both)), liveOnly.words.includes('The candidate would not refund B1.'), lines(liveOnly)[0], marksOf(end(liveOnly)), textsAt(end(liveOnly), 104).map((entry) => entry[0]),
    candidateOnly.words.includes('so its refund is paid as well: 1 order that the live model refused, 1.00 that no customer was answered with.'), candidateOnly.words.includes('The candidate would also refund B1, 1.00 more.'), lines(candidateOnly).slice(0, 2),
    marksOf(end(candidateOnly)), lines(neither)[0], marksOf(end(neither)), textsAt(end(neither), 104).map((entry) => entry[0]), textsAt(end(neither), 334)[0][0]],
    [true, true, true, true, true, '1 ticket: as shipped the shadow pays 1 refund of its own; with the rule it pays none and notes 1',
      ['as shipped: 2 refunds were paid, 2.00: 1 order twice', 'with the rule: 1 refund was paid, 1.00, all by the live model; 1 call of the shadow is a note', 'practice: the candidate fails on no ticket, and 1 ticket is answered either way'],
      [['B1', 28, 104, INK, 'left'], ['1 day', 128, 104, DIM, 'right'], ['1.00', 200, 104, DIM, 'right'], ['refund 1.00', 250, 104, INK, 'left'], ['1.00', 600, 104, INK, 'left'], ['refund 1.00', 420, 104, INK, 'left'], ['refund 1.00', 750, 104, GREEN, 'left']].map(String).sort(),
      true, 'as shipped: 1 refund was paid, 200.00: nothing by the shadow', [[738, 94, 13, INK]], ['B1', '10 days', '200.00', 'refund 200.00', '200.00', 'no call', 'would not refund'], true, true,
      ['as shipped: 1 refund was paid, 1.00: 1 order that the live model refused', 'with the rule: 0 refunds were paid, 0.00, all by the live model; 1 call of the shadow is a note'], [[738, 94, 13, INK]],
      'as shipped: 0 refunds were paid, 0.00: nothing by the shadow', [], ['B1', '90 days', '1.00', 'no call', 'no call'], 'look-ups: 2 were run, 1 of them in a shadow run, as reads'],
    'one ticket that both refund, that the live model alone refunds, that the candidate alone refunds, and that neither does; one day is one day');
  assert.deepEqual([alike.words.includes('so its refunds are paid as well: 2 orders twice, 10.00 that no customer was answered with.'), alike.words.includes('Here the two models answer every ticket alike.'), marksOf(end(alike)),
    onlyUnasked.words.includes('so its refunds are paid as well: 3 orders that the live model refused, 17.00 that no customer was answered with.'), onlyUnasked.words.includes('The candidate would also refund B1, B3, and B4, 17.00 more.'),
    lines(onlyUnasked)[0], marksOf(end(onlyUnasked)).length],
    [true, true, [], true, true, 'as shipped: 3 refunds were paid, 17.00: 3 orders that the live model refused', 3], 'two models that agree leave no mark; three orders are named with commas');
  assert.deepEqual([title(ten), end(ten).written[1].text, ten.of(999).rows, tableOf(end(ten)).length === tableOf(drawn(999)).length, ten.words.includes('Of 10 tickets the live model refunds 5, 175.00.'),
    ten.words.includes('4 orders twice, and 3 that the live model refused, 148.00 that no customer was answered with.'), ten.words.includes('20 in all for 10 tickets'), ten.words.includes('The candidate would also refund A2, A7, and B0, 102.00 more, and would not refund A6.'),
    ten.words.includes('with a try of its own all 10 are answered, and the failures are written down.'), textsAt(end(ten), 334)[0][0], [ten.of(1.4).rows, ten.of(beatOf('shadow').start + 1.4).shadowRows, ten.of(beatOf('rule').start + 1.6).noteRows]],
    ['10 tickets: as shipped the shadow pays 7 refunds of its own; with the rule it pays none and notes 7', 'each ticket is answered by the live model and, in its shadow, by a candidate (the first 8 of 10 tickets)', 8, true, true, true, true, true, true,
      'look-ups: 20 were run, 10 of them in a shadow run, as reads', [4, 4, 4]], 'of ten tickets eight are drawn and the line under the heading says so; the words and the counts are of all ten');
  assert.deepEqual([noFailure.words.includes('Here the candidate fails on no ticket, and every ticket is answered either way.'), lines(noFailure)[2], end(noFailure).written.filter((entry) => entry.color === AMBER && entry.y < 320).length,
    malformedFirst.words.includes('Practice variation: the candidate fails on 1 ticket. As the file ships its error ends the run after 6 tickets; with a try of its own all 7 are answered, and the failure is written down.'), lines(malformedFirst)[2],
    failsAtOnce.words.includes('As the file ships its error ends the run after 1 ticket; with a try of its own all 2 are answered, and the failure is written down.'), lines(failsAtOnce)[2],
    onlyFailure.words.includes('with a try of its own the ticket is answered, and the failure is written down.'), textsAt(end(onlyFailure), 104).map((entry) => [entry[0], entry[1], entry[2]])],
    [true, 'practice: the candidate fails on no ticket, and 6 tickets are answered either way', 0, true, 'practice: as shipped a ValueError ends the run after 6 tickets; with a try all are answered, 1 failure written down', true,
      'practice: as shipped a TimeoutError ends the run after 1 ticket; with a try all are answered, 1 failure written down', true,
      [['A7', 28, INK], ['44 days', 128, DIM], ['52.00', 200, DIM], ['no call', 250, DIM], ['refund 52.00', 420, INK], ['fails', 530, AMBER], ['ValueError', 750, AMBER]]],
    'tickets on which the practice candidate does not fail leave no amber word in the table; the error that ends the run as shipped is the first one');
  // A ticket on which the practice candidate fails, and that the live model alone refunds: its failure stands where the lack of a note was told.
  assert.deepEqual([heldBack.traced.rule.fewer, textsAt(drawn(beatOf('evidence').start + 1, heldBack.of), 104).map((entry) => [entry[0], entry[2]]).slice(4), textsAt(end(heldBack), 104).map((entry) => [entry[0], entry[2]]).slice(4), marksOf(end(heldBack)),
    textsAt(end(heldBack), 132).map((entry) => entry[0])],
    [['A2'], [['200.00', INK], ['no call', DIM], ['would not refund', INK]], [['200.00', INK], ['no call', DIM], ['fails', AMBER], ['TimeoutError', AMBER]], [[738, 94, 13, INK]], ['A1', '12 days', '15.00', 'refund 15.00', '15.00', 'refund 15.00', 'refund 15.00']]);
  for (const given of [none, both, liveOnly, candidateOnly, neither, alike, onlyUnasked, ten, noFailure, malformedFirst, failsAtOnce, onlyFailure, heldBack]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shadow', 'shipped', 'rule', 'reads', 'evidence', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit answers tickets that ask for money back with a model that calls tools: a look-up, which reads, and a refund, which pays. Of 8 tickets the live model refunds 4, 168.00.',
    'A candidate answers the same tickets in the shadow of the live model: its answers are compared and thrown away. It asks for 5 refunds.',
    'But as shipped the shadow runs the same tools, so its refunds are paid as well: 3 orders twice, and 2 that the live model refused, 133.00 that no customer was answered with.',
    'With the rule a shadow run is told that it is one: it comes with a list for notes, and a call to a tool that is not a read is written down and not run. Here 5 calls are written down.',
    'The look-ups of the shadow are still run, 16 in all for 8 tickets: a read changes nothing. Only the live model paid: 4 refunds, 168.00.',
    'The notes are the evidence of the trial. The candidate would also refund A2 and A7, 94.00 more, and would not refund A6.',
    'Practice variation: the candidate fails on 2 tickets. As the file ships its error ends the run after 2 tickets; with a try of its own all 8 are answered, and the failures are written down.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 tickets, each answered by the live model and, in its shadow, by a candidate\n\n',
    'as shipped, the shadow runs the same tools\n  9 refunds were paid, 301.00: 3 orders twice, and 2 that the live model refused\n',
    'with the rule, a shadow run may read, and what it would do is written down\n  4 refunds were paid, 168.00, all by the live model\n  133.00 less than as shipped: what a model paid that answers no customer\n',
    '  noted: the candidate would also refund A2, A7, 94.00 more, and would not refund A6\nOK\n',
    `${trace.tickets.length} tickets, each answered`, `  ${trace.shipped.ledger.length} refunds were paid, ${money(trace.shipped.cents)}: ${trace.shipped.twice.length} orders twice, and ${trace.shipped.unasked.length} that the live model refused\n`,
    `  ${trace.rule.ledger.length} refunds were paid, ${money(trace.rule.cents)}, all by the live model\n  ${money(trace.shipped.cents - trace.rule.cents)} less than as shipped`,
    `  noted: the candidate would also refund ${trace.rule.more.join(', ')}, ${money(trace.rule.extra)} more, and would not refund ${trace.rule.fewer.join(', ')}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '8 tickets were answered by the live model, and 4 refunds were paid\nthe candidate failed on 2 of them: A2 TimeoutError, A7 ValueError\nnoted: 3 refunds that the candidate would pay\nan error of the live model still reaches its caller\nOK\n');
  const answer_ = trace.practice.answer;
  assert.equal(practiceOutput, `${answer_.answered.length} tickets were answered by the live model, and ${answer_.paid} refunds were paid\nthe candidate failed on ${answer_.failures.length} of them: ${answer_.failures.map((failure) => failure.join(' ')).join(', ')}\n`
    + `noted: ${answer_.noted} refunds that the candidate would pay\nan error of the live model still reaches its caller\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tickets come in with the calls of the live model and what it paid, then the calls of the candidate in its shadow, and as shipped its refunds are paid too', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), headsOf(early), tableOf(early),
    early.written.filter((entry) => entry.y > 300 && entry.y < 430).length],
    [[[28, 84, 844, 1, TRACK]], [['8 tickets: as shipped the shadow pays 5 refunds of its own; with the rule it pays none and notes 5', 28, 30, INK],
      ['each ticket is answered by the live model and, in its shadow, by a candidate that answers no customer', 28, 50, DIM]], wantedHeads(0, 0), [], 0], 'at first only the heads of three columns are there, and a line under them');
  const some = drawn(1.4);
  assert.deepEqual([scene(1.4).rows, tableOf(some), paidBy(some, 600)], [4, wantedTable({ rows: 4, shadowRows: 0, paidRows: 0, noteRows: 0 }), [['15.00', 104, INK], ['9.00', 160, INK]]],
    'the tickets come in one after another, each with the call of the live model; a refund stands in the paid column at once');
  const start = drawn(endOf('start'));
  assert.deepEqual([tableOf(start), paidBy(start, 600), headsOf(start), tableOf(start).length], [wantedTable({ rows: 8, shadowRows: 0, paidRows: 0, noteRows: 0 }), [['15.00', 104, INK], ['9.00', 160, INK], ['129.00', 244, INK], ['15.00', 300, INK]],
    wantedHeads(0, 0), 36], 'eight tickets, and four refunds of the live model: the first, the third, the sixth and the eighth');
  const shadowSome = drawn(beatOf('shadow').start + 1.4);
  assert.deepEqual([scene(beatOf('shadow').start + 1.4).shadowRows, tableOf(shadowSome), headsOf(shadowSome), headsOf(drawn(beatOf('shadow').start + 0.3))], [4, wantedTable({ rows: 8, shadowRows: 4, paidRows: 0, noteRows: 0 }), wantedHeads(4, 0), wantedHeads(0, 0)],
    'the calls of the candidate come in beside those of the live model, under a head of their own');
  const shadow = drawn(endOf('shadow'));
  assert.deepEqual([tableOf(shadow), shadow.written.filter((entry) => entry.x === 420 && entry.y >= 104).map((entry) => [entry.text, entry.color]), paidBy(shadow, 670)],
    [wantedTable({ rows: 8, shadowRows: 8, paidRows: 0, noteRows: 0 }), [['refund 15.00', INK], ['refund 42.00', INK], ['refund 9.00', INK], ['no call', DIM], ['no call', DIM], ['no call', DIM], ['refund 52.00', INK], ['refund 15.00', INK]], []],
    'the candidate asks for five refunds; nothing of it is paid yet');
  const paidSome = drawn(beatOf('shipped').start + 1.1);
  assert.deepEqual([scene(beatOf('shipped').start + 1.1).paidRows, paidBy(paidSome, 670), tableOf(paidSome)], [4, [['15.00', 104, RED], ['42.00', 132, RED], ['9.00', 160, RED]], wantedTable({ rows: 8, shadowRows: 8, paidRows: 4, noteRows: 0 })],
    'as shipped the refunds of the shadow are paid, row after row, in red beside those of the live model');
  const shipped = drawn(beatOf('shipped').start + 2.2);
  assert.deepEqual([paidBy(shipped, 670), paidBy(shipped, 600).length, results(shipped).length, [scene(beatOf('shipped').start + 0.3).paidRows, scene(beatOf('shipped').start + 0.45).paidRows, scene(beatOf('shipped').start + 1.5).paidRows]],
    [[['15.00', 104, RED], ['42.00', 132, RED], ['9.00', 160, RED], ['52.00', 272, RED], ['15.00', 300, RED]], 4, 0, [0, 1, 6]], 'five sums in red: three beside a sum of the live model, and two where it paid nothing');
  const fading = results(drawn(beatOf('shipped').start + 2.65));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  assert.deepEqual([results(drawn(endOf('shipped'))).map((entry) => [entry.text, entry.x, entry.y, entry.color]), X_NOTE,
    TABLE], [[[SHIPPED_LINE, 28, 386, RED]], 28, { head: 76, line: 84, first: 104, pitch: 28, most: 8, days: 128, sum: 200, live: 250, shadow: 420, fails: 530, paid: 600, byShadow: 670, mark: 738, notes: 750, right: 872, lookups: 334 }]);
  assert.deepEqual([104 + 28 * 7, 300 + 4 < 334 - 9, 128 - 7 * 6.3 * 1.1 > 28 + 2 * 6.3 * 1.1, 200 - 6 * 6.3 * 1.1 > 128, 250 + 13 * 6.3 * 1.1 < 420, 420 + 12 * 6.3 * 1.1 < 530, 530 + 5 * 6.3 * 1.1 < 600, 600 + 6 * 6.3 * 1.1 < 670, 670 + 6 * 6.3 * 1.1 < 738,
    750 + 19 * 6.3 * 1.1 < W],
    [300, true, true, true, true, true, true, true, true, true], 'eight rows have room over the line of the look-ups, and the columns do not meet: not the widest days, sum, call, failure, or payment');
});

test('with the rule the refunds of the shadow leave the paid column and stand in the notes, its look-ups are still run, and the notes say what it would do differently', () => {
  const before = drawn(beatOf('rule').start + 0.5);
  assert.deepEqual([scene(beatOf('rule').start + 0.5).noteRows, tableOf(before), headsOf(before)], [0, wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 0 }), wantedHeads(8, 0)]);
  const some = drawn(beatOf('rule').start + 1.6);
  assert.deepEqual([scene(beatOf('rule').start + 1.6).noteRows, paidBy(some, 670), paidBy(some, 750), tableOf(some), headsOf(some)],
    [4, [['52.00', 272, RED], ['15.00', 300, RED]], [['refund 15.00', 104, GREEN], ['refund 42.00', 132, GREEN], ['refund 9.00', 160, GREEN]], wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 4 }), wantedHeads(8, 4)],
    'row after row a red sum leaves the paid column and stands in the notes as a call, in green');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([paidBy(rule, 670), paidBy(rule, 750), paidBy(rule, 600), tableOf(rule), textsAt(rule, 334), results(rule).length, [scene(beatOf('rule').start + 0.65).noteRows, scene(beatOf('rule').start + 2.2).noteRows]],
    [[], [['refund 15.00', 104, GREEN], ['refund 42.00', 132, GREEN], ['refund 9.00', 160, GREEN], ['refund 52.00', 272, GREEN], ['refund 15.00', 300, GREEN]], [['15.00', 104, INK], ['9.00', 160, INK], ['129.00', 244, INK], ['15.00', 300, INK]],
      wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 8 }), [], 1, [1, 6]], 'five notes, and the four refunds of the live model are all that is paid');
  const reads = drawn(endOf('reads'));
  assert.deepEqual([textsAt(reads, 334), textsAt(drawn(beatOf('reads').start + 0.4), 334), results(reads).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('reads').start + 2.2)).length, marksOf(reads)],
    [LOOKUPS, [], [[SHIPPED_LINE, RED], [RULE_LINE, GREEN]], 1, []], 'sixteen look-ups were run, eight of them in a shadow run');
  const evidence_ = drawn(endOf('evidence'));
  assert.deepEqual([marksOf(evidence_), marksOf(drawn(beatOf('evidence').start + 0.4)), tableOf(evidence_), evidence_.written.filter((entry) => entry.text === 'would not refund').map((entry) => [entry.x, entry.y, entry.color]), textsAt(evidence_, 364)],
    [MARKS, [], wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 8, differs: true }), [[750, 244, INK]], []],
    'three marks: at the second and the seventh ticket, which the candidate alone refunds, and at the sixth, which it would not refund');
});

test('the practice variation has a line, a failure at two tickets with its name where the note was, and a result', () => {
  const practice = drawn(endOf('practice'));
  assert.deepEqual([textsAt(practice, 364), practice.written.filter((entry) => entry.color === AMBER && entry.y >= 104 && entry.y <= 300).map((entry) => [entry.text, entry.x, entry.y]), paidBy(practice, 750).filter((entry) => entry[2] === GREEN),
    results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, tableOf(drawn(beatOf('practice').start + 0.3)), tableOf(practice), marksOf(practice)],
    [PRACTICE, [['fails', 530, 132], ['TimeoutError', 750, 132], ['fails', 530, 272], ['ValueError', 750, 272]], [['refund 15.00', 104, GREEN], ['refund 9.00', 160, GREEN], ['refund 15.00', 300, GREEN]], [PRACTICE_LINE, AMBER], 2,
      wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 8, differs: true }), wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 8, differs: true, practice: true }), MARKS],
    'the candidate of the practice variation fails on the second and the seventh ticket: there the name of the error is what is written down, and three notes are left');
});

test('the steps come in order: the tickets with the live model, the candidate, what it paid as shipped, the rule, the reads, what the notes say, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.shadowRows, now.paidRows, now.noteRows].every((value) => Number.isInteger(value) && value >= 0 && value <= 8), where_);
    assert.ok([now.lookups, now.differs].every((value) => value === true || value === false) && [now.shippedLine, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.shadowRows > 0) assert.equal(now.rows, 8, where_);
    if (now.paidRows > 0) assert.equal(now.shadowRows, 8, where_);
    if (now.shippedLine > 0) assert.equal(now.paidRows, 8, where_);
    if (now.noteRows > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.lookups) assert.equal(now.noteRows, 8, where_);
    if (now.ruleLine > 0) assert.equal(now.lookups, true, where_);
    if (now.differs) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.differs, true, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  assert.deepEqual([scene(0.3).rows, scene(0.45).rows, scene(2).rows, scene(beatOf('shadow').start + 0.3).shadowRows, scene(beatOf('shadow').start + 0.45).shadowRows, scene(beatOf('shadow').start + 2).shadowRows, scene(beatOf('rule').start + 0.5).noteRows],
    [0, 1, 6, 0, 1, 6, 0], 'the first row is there as soon as its step begins, and the rows come at an even pace');
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['shipped', 2.4, 'shippedLine'], ['reads', 0.5, 'lookups'], ['reads', 2.4, 'ruleLine'], ['evidence', 0.5, 'differs'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(beatOf(kind).start + from_ - 0.05)[field]) > 0, Number(scene(beatOf(kind).start + from_ + 0.05)[field]) > 0], [false, true], field);
  }
  // What fades in is half there in the middle of its half second.
  assert.deepEqual([results(drawn(beatOf('reads').start + 2.65))[1].alpha, results(drawn(beatOf('practice').start + 2.85))[2].alpha, drawn(beatOf('practice').start + 0.65).written.filter((entry) => entry.y === 364)[0].alpha].map((alpha) => Math.round(alpha * 100)),
    [50, 50, 50]);
  // At every moment the picture agrees with itself: the heads, the rows of the table, the marks, the look-ups, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    const table = wantedTable({ rows: now.rows, shadowRows: now.shadowRows, paidRows: now.paidRows, noteRows: now.noteRows, differs: now.differs, practice: now.practice > 0 });
    assert.deepEqual([headsOf(picture), tableOf(picture), marksOf(picture), textsAt(picture, 334), textsAt(picture, 364).length], [wantedHeads(now.shadowRows, now.noteRows), table, now.differs ? MARKS : [], now.lookups ? LOOKUPS : [], now.practice > 0 ? 1 : 0], where_);
    assert.deepEqual([results(picture).length, picture.rects.filter((rect) => rect.y < 430).length, picture.written.length],
      [(now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), 1 + (now.differs ? 3 : 0),
        2 + wantedHeads(now.shadowRows, now.noteRows).length + table.length + (now.lookups ? 1 : 0) + (now.practice > 0 ? 1 : 0) + (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0) + 4], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the eight tickets, what the live model paid, the notes and the failures, the marks, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.rows, now.shadowRows, now.paidRows, now.shippedLine, now.noteRows, now.lookups, now.ruleLine, now.differs, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [8, 8, 8, 1, 8, true, 1, true, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of ['8 tickets: as shipped the shadow pays 5 refunds of its own; with the rule it pays none and notes 5', 'each ticket is answered by the live model and, in its shadow, by a candidate that answers no customer', 'ticket', 'live model',
    'shadow: candidate', 'paid', 'notes of the shadow', 'A1', 'A8', '61 days', '129.00', 'refund 129.00', 'no call', 'refund 52.00', 'fails', 'TimeoutError', 'ValueError', 'would not refund', LOOKUPS[0][0], PRACTICE[0][0], SHIPPED_LINE, RULE_LINE, PRACTICE_LINE,
    'paid by the live model', 'paid by the shadow, as shipped', 'written down, with the rule', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, five heads, four texts for each of eight tickets, four sums that the live model paid, eight calls of the candidate, three notes, two failures with two words each,
  // one lack of a note, the look-ups, the practice line, three results, and four labels of the key. Every box: the line under the heads, three marks, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 5 + 32 + 4 + 8 + 3 + 4 + 1 + 1 + 1 + 3 + 4, last.rects.length, 1 + 3 + 4], [68, 68, 8, 8]);
  assert.deepEqual([headsOf(last), tableOf(last), marksOf(last), textsAt(last, 334), textsAt(last, 364), last.rects[0]],
    [wantedHeads(8, 8), wantedTable({ rows: 8, shadowRows: 8, paidRows: 8, noteRows: 8, differs: true, practice: true }), MARKS, LOOKUPS, PRACTICE, { x: 28, y: 84, w: 844, h: 1, color: TRACK }]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[29, 442, 9, 9, INK], [215, 446, 18, 2, RED], [470, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]],
      [['paid by the live model', 46, DIM, 'left'], ['paid by the shadow, as shipped', 240, DIM, 'left'], ['written down, with the rule', 495, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 495 + 27 * 6.3 * 1.1 < 778, 240 + 30 * 6.3 * 1.1 < 470,
    46 + 22 * 6.3 * 1.1 < 215], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds, as it fades in (or drawn in
// full all along): one way, slowly at first and at the end, with no jump. Gives when it came.
const runs = (items, key, from, to, what, soon, fading = true) => {
  const values = items.map(([, item]) => item[key]), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  const forward = to >= from ? values : values.map((value) => -value);
  oneWay(forward, what);
  if (fading) {
    oneWay(alphas, `${what}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in`);
  } else assert.ok(alphas.every((alpha) => alpha === 1), `${what} is drawn in full all along`);
  assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], from, 1) && within(values.at(-1), to), `${what} runs from ${from} to ${to}`);
  const steps = forward.slice(1).map((value, k) => value - forward[k]), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
const rises = (items, y, what, soon = COME) => runs(items, 'y', y + DROP, y, what, soon);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const soonAs = (t, kind, local) => assert.ok(within(t, when(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// A mark: a bar 3 px wide at the column of the marks, whose middle stands 3.5 px over the line of its row.
const markAt = (y) => (picture) => picture.rects.find((rect) => rect.x === TABLE.mark && rect.w === 3 && within(rect.y + rect.h / 2, y - 3.5));

test('in motion each ticket rises into its row in 0.4 seconds as it fades in, 0.3 seconds apart from 0.4: its order, its days, its sum, the call of the live model and what it paid together', () => {
  const moments = momentsIn(beatOf('start'));
  ROWS.forEach(([order, days, cents, byLive], k) => {
    const y = yOfRow(k);
    for (const [text, x] of [[order, X_NOTE], [`${days} days`, TABLE.days], [cash(cents), TABLE.sum], [byLive ? `refund ${cash(cents)}` : 'no call', TABLE.live], ...(byLive ? [[cash(cents), TABLE.paid]] : [])]) {
      soonAs(rises(track(moments, textAt(text, x, y)), y, `${text} in the row of ${order}`), 'start', 0.4 + 0.3 * k);
    }
  });
});

test('in motion each call of the candidate rises in beside that of the live model at its turn, 0.3 seconds apart from 0.4, the head of its column with the first', () => {
  const moments = momentsIn(beatOf('shadow'));
  soonAs(rises(track(moments, textAt('shadow: candidate', TABLE.shadow, TABLE.head)), TABLE.head, 'the head of the candidate'), 'shadow', 0.4);
  ROWS.forEach(([order, , cents, , byShadow], k) => soonAs(rises(track(moments, textAt(byShadow ? `refund ${cash(cents)}` : 'no call', TABLE.shadow, yOfRow(k))), yOfRow(k), `the call of the candidate for ${order}`), 'shadow', 0.4 + 0.3 * k));
});

test('in motion, as shipped, each refund of the shadow rises in, in red, 0.2 seconds apart from 0.4, and the result rises in with its fade from 2.4', () => {
  const moments = momentsIn(beatOf('shipped'));
  ROWS.forEach(([order, , cents, , byShadow], k) => {
    const red = track(moments, textAt(cash(cents), TABLE.byShadow, yOfRow(k)));
    if (!byShadow) return assert.equal(red.length, 0, `the shadow paid nothing for ${order}`);
    assert.ok(red.every(([, item]) => item.color === RED), 'in red');
    return soonAs(rises(red, yOfRow(k), `what the shadow paid for ${order}`), 'shipped', 0.4 + 0.2 * k);
  });
  soonAs(rises(track(moments, textAt(SHIPPED_LINE, X_NOTE, 386)), 386, 'the result as shipped', 0.5), 'shipped', 2.4);
});

test('in motion, with the rule, each red sum turns into a note, in green, where it stood, and the note glides in 0.6 seconds to the notes, 0.3 seconds apart from 0.6; the head of the notes rises in with the first', () => {
  const moments = momentsIn(beatOf('rule'));
  soonAs(rises(track(moments, textAt('notes of the shadow', TABLE.notes, TABLE.head)), TABLE.head, 'the head of the notes', GLIDE), 'rule', 0.6);
  ROWS.forEach(([order, , cents, , byShadow], k) => {
    const y = yOfRow(k), note = track(moments, (shot) => shot.texts.find((item) => item.text === `refund ${cash(cents)}` && item.y === y && item.color === GREEN));
    if (!byShadow) return assert.equal(note.length, 0, `no note for ${order}`);
    const came = runs(note, 'x', TABLE.byShadow, TABLE.notes, `the note of ${order}`, GLIDE, false);
    soonAs(came, 'rule', 0.6 + 0.3 * k);
    // The red sum stands until its note comes, and not after.
    for (const [t, shot] of moments) assert.equal(shot.texts.some((item) => item.color === RED && item.y === y && item.x === TABLE.byShadow), t < came - 1e-9, `the red sum of ${order} at ${t.toFixed(2)}`);
    return came;
  });
});

test('in motion the line of the look-ups rises in from 0.5 in 0.4 seconds as it fades in, and the result with the rule rises in with its fade from 2.4', () => {
  const moments = momentsIn(beatOf('reads'));
  soonAs(rises(track(moments, textAt(LOOKUPS[0][0], X_NOTE, TABLE.lookups)), TABLE.lookups, 'the look-ups'), 'reads', 0.5);
  soonAs(rises(track(moments, textAt(RULE_LINE, X_NOTE, 404)), 404, 'the result with the rule', 0.5), 'reads', 2.4);
});

test('in motion each of the three marks grows from its middle in 0.4 seconds from 0.5, and the words for the ticket that the candidate would not refund rise in with them', () => {
  const moments = momentsIn(beatOf('evidence'));
  for (const k of [1, 5, 6]) soonAs(runs(track(moments, markAt(yOfRow(k))), 'h', 0, 13, `the mark of ${ROWS[k][0]}`, COME, false), 'evidence', 0.5);
  soonAs(rises(track(moments, textAt('would not refund', TABLE.notes, yOfRow(5))), yOfRow(5), 'would not refund'), 'evidence', 0.5);
  assert.ok(moments.every(([, shot]) => shot.rects.filter((rect) => rect.w === 3).length <= 3), 'no other mark');
});

test('in motion the practice line rises in with its fade from 0.4, each failure rises in where its note stood in 0.4 seconds from 0.4, and the result of the practice rises in with its fade from 2.6', () => {
  const moments = momentsIn(beatOf('practice'));
  soonAs(rises(track(moments, textAt(PRACTICE[0][0], X_NOTE, 364)), 364, 'the practice line', 0.5), 'practice', 0.4);
  for (const [order, error] of FAILS) {
    const y = yOfRow(ROWS.findIndex((row) => row[0] === order));
    soonAs(rises(track(moments, textAt('fails', TABLE.fails, y)), y, `fails at ${order}`), 'practice', 0.4);
    soonAs(rises(track(moments, textAt(error, TABLE.notes, y)), y, `${error} at ${order}`), 'practice', 0.4);
  }
  soonAs(rises(track(moments, textAt(PRACTICE_LINE, X_NOTE, 422)), 422, 'the result of the practice', 0.5), 'practice', 2.6);
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME, GLIDE], [8, 0.4, 0.6], 'a part rises 8 px into its place in 0.4 seconds, and a note glides in 0.6');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.rows, ...motion.shadow, ...motion.paid, ...motion.notes, motion.lookups, motion.marks, motion.fails];
    assert.ok(values.length === 35 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each row comes at its turn, each note glides from where its red sum stood, and each mark grows where the two models differ', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const cases = [other({ tickets: [] }), other({ orders: { B1: 1 }, tickets: [['B1', 100]] }), other({ orders: { A2: 10, A1: 12 }, tickets: [['A2', 20000], ['A1', 1500]] }),
    other({ orders: { B1: 5, B2: 80, B3: 20 }, tickets: [['B1', 100], ['B2', 100], ['B3', 900]] }), other({ orders: { ...data.orders, A9: 3, B0: 37 }, tickets: [...data.tickets, ['A9', 700], ['B0', 800]] })];
  for (const { traced, line, of } of cases) {
    const what = `${traced.tickets.length} tickets`;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const rows = traced.tickets.slice(0, TABLE.most), count = rows.length;
    const [start, , , rule, , marked] = line.beats;
    const starting = momentsIn(start, of), ruling = momentsIn(rule, of), marking = momentsIn(marked, of);
    rows.forEach((ticket, k) => {
      const y = yOfRow(k), turn = 2.4 * k / count;
      assert.ok(within(rises(track(starting, textAt(ticket.order, X_NOTE, y)), y, `${what}: ${ticket.order}`), start.start + 0.4 + turn, 0.03), `${what}: ${ticket.order} comes at its turn`);
      const note = track(ruling, (shot) => shot.texts.find((item) => item.text === `refund ${money(ticket.cents)}` && item.y === y && item.color === GREEN));
      if (ticket.shadow) assert.ok(within(runs(note, 'x', TABLE.byShadow, TABLE.notes, `${what}: the note of ${ticket.order}`, GLIDE, false), rule.start + 0.6 + turn, 0.03), `${what}: the note of ${ticket.order} comes at its turn`);
      else assert.equal(note.length, 0, `${what}: no note for ${ticket.order}`);
      const mark = track(marking, markAt(y));
      if (ticket.live !== ticket.shadow) assert.ok(within(runs(mark, 'h', 0, 13, `${what}: the mark of ${ticket.order}`, COME, false), marked.start + 0.5, 0.03), `${what}: the mark of ${ticket.order} comes at 0.5`);
      else assert.equal(mark.length, 0, `${what}: no mark for ${ticket.order}`);
    });
  }
});
