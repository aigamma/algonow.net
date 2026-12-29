// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, handle, handleDown, asShipped, byTheRule, byTheAnswer, supervise, several, listed, at, kindOf, told, parts, after, X_NOTE, BOX, ROWS, LINES, W, H, COME, RUN }
  from '../scenarios/set-aside-a-record-that-fails-every-time/visuals/setAsideModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE, ease } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/set-aside-a-record-that-fails-every-time/python/fixtures/${relative}`, import.meta.url);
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
const TICKETS = expected.tickets, PRACTICE = expected.practice.tickets;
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// Places in the picture, worked out here. A ticket box is 66 wide and 24 high, and the boxes begin at 124, 76
// apart. The three rows stand at 80 (as shipped), 178 (the rule), and 300 (practice). The name of a ticket stands
// 5 in and 16 down. A mark of a failed try is 6 by 6, the marks begin 30 under the top of the box, 8 apart, 8 in a
// row. The bar of the saved place is 2 high and stands 4 over the box.
const boxX = (place) => 124 + 76 * place;
const frames = (picture, y) => picture.rects.filter((rect) => rect.h === 24 && rect.y === y).map((rect) => [rect.x, rect.w, rect.color]);
const names = (picture, y) => picture.written.filter((entry) => entry.y === y + 16 && entry.x >= 124).map((entry) => [entry.text, entry.x, entry.color]);
const marks = (picture, y) => picture.rects.filter((rect) => rect.h === 6 && rect.w === 6 && rect.y >= y + 30 && rect.y < y + 50).map((rect) => [rect.x, rect.y, rect.color]);
const placeBar = (picture, y) => picture.rects.filter((rect) => rect.h === 2 && rect.y === y - 4).map((rect) => [rect.x, rect.w, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// What a log says after its first runs, worked out here from the fixture of the Python run, and what a row of the
// picture must then show.
function replay(part, tickets, count) {
  const written = [], aside = [], fails = {};
  let place = 0;
  for (const [began, ended, how] of part.runs.slice(0, count)) {
    for (let at_ = began; at_ < ended; at_ += 1) (Object.hasOwn(part.aside, tickets[at_][0]) ? aside : written).push(tickets[at_][0]);
    if (how !== 'no crash') fails[ended] = [...(fails[ended] || []), how.slice(9)];
    place = ended;
  }
  return { written, aside, fails, place };
}
function wantedRow(part, tickets, count, shown, color, failColor = () => RED) {
  const now = replay(part, tickets, count);
  return {
    frames: tickets.slice(0, shown).map(([name], place) => [boxX(place), 66, now.written.includes(name) ? color : TRACK]),
    names: tickets.slice(0, shown).map(([name, amount], place) => [now.aside.includes(name) ? `${name} aside` : `${name} ${amount}`, boxX(place) + 5, now.written.includes(name) ? INK : DIM]),
    marks: (y) => Object.entries(now.fails).flatMap(([place, list]) => list.map((kind, which) => [boxX(Number(place)) + (which % 8) * 8, y + 30 + Math.floor(which / 8) * 8, failColor(kind)])),
    bar: now.place < tickets.length ? [[boxX(now.place), 66, INK]] : [],
  };
}
const rowOf = (picture, y) => ({ frames: frames(picture, y), names: names(picture, y), marks: marks(picture, y), bar: placeBar(picture, y) });
const same = (picture, y, wanted, message) => assert.deepEqual(rowOf(picture, y), { ...wanted, marks: wanted.marks(y) }, message);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// Where a stream ends, without a loop over runs: for each ticket in turn, how many runs die on it.
function outcome(tickets, blips, kills, most, limit) {
  let used = 0, place = 0;
  const rows = [], aside = {}, tries = {};
  for (const [name, amount] of tickets) {
    const always = kills.includes(name) || amount === 'n/a', fails = blips[name] || 0;
    const need = limit === null ? (always ? most : fails) : (always ? limit : Math.min(fails, limit));
    if (used + need >= most) { if (limit !== null && most - used > 0) tries[name] = most - used; return { place, rows, aside, tries, runs: most }; }
    used += need;
    if (limit !== null) tries[name] = always || fails >= limit ? need : fails + 1;
    if (limit !== null && (always || fails >= limit)) aside[name] = limit; else rows.push(name);
    place += 1;
  }
  return { place, rows, aside, tries, runs: tickets.length ? used + 1 : 0 };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.runs.length, trace.shipped.place, trace.shipped.rows, trace.ruled.runs, trace.ruled.aside, trace.ruled.rows.length, trace.ruled.tries.t4, trace.practice.shipped.aside, trace.practice.answer.aside,
    trace.practice.shipped.runs.length, trace.practice.answer.rows.length],
    [10, 5, ['t1', 't2', 't3', 't4', 't5'], [[0, 3, 'crashed: TimeoutError'], [3, 5, 'crashed: ValueError'], [5, 5, 'crashed: ValueError'], [5, 5, 'crashed: ValueError'], [5, 8, 'crashed: MemoryError'], [8, 8, 'crashed: MemoryError'],
      [8, 8, 'crashed: MemoryError'], [8, 10, 'no crash']], { t6: 3, t9: 3 }, 8, 2, { t1: 3, t2: 3, t8: 3 }, { t8: 3 }, 11, 7]);
  // The parts of the port, on seeded streams: with the rule and as shipped a stream ends where a count without a
  // loop over runs says, and the answer of the practice variation is the rule when the store is never down.
  const next = seeded(1301);
  for (let round = 0; round < 300; round += 1) {
    const tickets = [], blips = {}, kills = [];
    const size = Math.floor(next() * 13);
    for (let place = 0; place < size; place += 1) {
      const pick = next();
      tickets.push([`s${place}`, pick < 0.12 ? 'n/a' : (next() * 50).toFixed(2)]);
      if (pick >= 0.12 && pick < 0.2) kills.push(`s${place}`);
      else if (pick >= 0.2 && pick < 0.55) blips[`s${place}`] = 1 + Math.floor(next() * 5);
    }
    for (const most of [1, 3, 10, 60]) {
      for (const [run, limit, wanted] of [[byTheRule, 3, 3], [byTheRule, 1, 1], [asShipped, 3, null], [byTheAnswer, 3, 3]]) {
        const left = { ...blips };
        const [store, log] = supervise(run, tickets, (ticket) => handle(ticket, left, kills), most, limit);
        assert.deepEqual({ place: store.place, rows: Object.keys(store.rows), aside: store.aside, tries: store.tries, runs: log.length }, outcome(tickets, blips, kills, most, wanted), `round ${round}, at most ${most} runs, ${run.name} with a limit of ${limit}`);
        assert.ok(Object.entries(store.rows).every(([name, value]) => value === Number(tickets.find(([other_]) => other_ === name)[1])), 'a row holds the amount of its ticket as a number');
      }
    }
  }
  const tried = (ticket, blips, kills) => { try { return handle(ticket, blips, kills); } catch (problem) { return problem.message; } };
  const blips = { t4: 1 };
  const run = (one, store, work, limit) => { try { one(TICKETS, store, work, limit); return null; } catch (problem) { return problem.message; } };
  const full = { place: 5, rows: {}, tries: { t6: 3 }, aside: {} }, kept = { place: 0, rows: {}, tries: { t1: 2 }, aside: {} }, world = { down: 1 };
  assert.deepEqual([tried(['t1', '12.50'], blips, []), tried(['t4', '19.99'], blips, []), tried(['t4', '19.99'], blips, []), blips, tried(['t6', 'n/a'], {}, []), tried(['t9', '31.40'], {}, ['t9']), tried(['x', ' 7.5 '], {}, []), tried(['x', '7.5.1'], {}, []),
    run(byTheRule, full, (ticket) => handle(ticket, {}, ['t9']), 3), full, run(byTheAnswer, kept, (ticket) => handleDown(ticket, world), 3), kept.tries, kept.place, world,
    supervise(() => { throw new Error('KeyError'); }, TICKETS.slice(0, 3), null, 4, 3)[1], supervise(asShipped, [], null, 4, 3), supervise(asShipped, TICKETS.slice(0, 3), (ticket) => Number(ticket[1]), 0, 3)[1]],
    [12.5, 'TimeoutError', 19.99, { t4: 0 }, 'ValueError', 'MemoryError', 7.5, 'ValueError', 'MemoryError', { place: 8, rows: { t7: 7.25, t8: 60 }, tries: { t6: 3, t7: 1, t8: 1, t9: 1 }, aside: { t6: 3 } }, 'ConnectionError', { t1: 2 }, 0, { down: 0 },
      [[0, 0, 'crashed: KeyError'], [0, 0, 'crashed: KeyError'], [0, 0, 'crashed: KeyError'], [0, 0, 'crashed: KeyError']], [{ place: 0, rows: {}, tries: {}, aside: {} }, []], []]);
  assert.deepEqual([several(1, 'run', 'runs'), several(8, 'run', 'runs'), listed([]), listed(['t1']), listed(['t1', 't2']), listed(['t1', 't2', 't3']), at(TICKETS, 0), at(TICKETS, 9), at(TICKETS, 10), at([], 0), kindOf('no crash'), kindOf('crashed: ValueError'),
    told(TICKETS, 2, [3, 5, 'crashed: ValueError']), told(TICKETS, 8, [8, 10, 'no crash']), told(TICKETS, 1, [0, 4, 'no crash'])],
    ['1 run', '8 runs', '', 't1', 't1 and t2', 't1, t2, and t3', 't1', 't10', 'the end', 'the end', null, 'ValueError', 'run 2 begins at t4 and dies at t6: ValueError', 'run 8 begins at t9 and gets to the end', 'run 1 begins at t1 and gets to t5']);
  // Every call of the work on the ten tickets: a run begins at the saved place, and a ticket that is set aside is not tried again.
  const called = (run) => { const calls = [], left = { ...data.blips }; supervise(run, TICKETS, (ticket) => { calls.push(ticket[0]); return handle(ticket, left, data.kills); }, data.most, data.limit); return calls.join(' '); };
  assert.deepEqual([called(asShipped), called(byTheRule)], ['t1 t2 t3 t4 t4 t5 t6 t6 t6 t6 t6 t6 t6 t6 t6', 't1 t2 t3 t4 t4 t5 t6 t6 t6 t7 t8 t9 t9 t9 t10']);
  assert.deepEqual(after(trace.ruled, TICKETS, 8).fails, { t4: ['TimeoutError'], t6: ['ValueError', 'ValueError', 'ValueError'], t9: ['MemoryError', 'MemoryError', 'MemoryError'] }, 'the run that gets to the end leaves no mark');
  const part = parts(trace);
  assert.deepEqual([part.stuck, part.moving, part.first, part.counted, part.names, part.full, part.again, part.killed, part.good(trace.practice.shipped), part.good(trace.practice.answer), after(trace.ruled, TICKETS, 5), after(trace.shipped, TICKETS, 0)],
    [2, 2, 4, 4, ['t6', 't9'], ['t6', 't9'], ['t4'], ['t9'], ['t1', 't2'], [], { place: 8, written: ['t1', 't2', 't3', 't4', 't5', 't7', 't8'], aside: ['t6'], fails: { t4: ['TimeoutError'], t6: ['ValueError', 'ValueError', 'ValueError'], t9: ['MemoryError'] }, last: [5, 8, 'crashed: MemoryError'] },
      { place: 0, written: [], aside: [], fails: {}, last: null }]);
  // Other inputs, on which the words fall another way.
  const plain = data.tickets.map(([name, amount]) => [name, amount === 'n/a' ? '6.00' : amount]);
  const calm = other({ tickets: plain, blips: {}, kills: [] }), one = other({ limit: 1 }), last = other({ tickets: [...plain.slice(0, 9), ['t10', 'n/a']], blips: {}, kills: [] }), short = other({ most: 4 });
  const first = other({ tickets: [['t1', 'n/a'], ...plain.slice(1)], blips: {}, kills: [] }), empty = other({ tickets: [], blips: {}, kills: [] }), twice = other({ blips: { t4: 2 } });
  const down0 = other({ practice: { ...data.practice, down: 0 } }), long = other({ practice: { ...data.practice, down: 12 } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([calm.traced.shipped.runs, calm.traced.ruled.aside, calm.words.includes('As shipped, run 1 begins at t1 and gets to the end. As shipped the stream gets to its end after 1 run: here no ticket fails every time.'),
    calm.words.includes('No ticket fails 3 times. So nothing is set aside, and the stream gets to its end. In the end no ticket is set aside and 10 of 10 are written, after 1 run, and the place is at the end.'), results(end(calm)).slice(0, 2).map((entry) => entry.text),
    placeBar(end(calm), 80), placeBar(end(calm), 178), marks(end(calm), 80).length + marks(end(calm), 178).length, onLine(end(calm), 262).length, onLine(end(calm), 146)],
    [[[0, 10, 'no crash']], {}, true, true, ['as shipped: 10 of 10 tickets written after 1 run, and the place is at the end', 'with the rule: 10 of 10 written after 1 run, none set aside, and the place is at the end'], [], [], 0, 0,
      [['run 1 begins at t1 and gets to the end', 28, DIM]]], 'no fault at all: one run either way, no mark, no bar, nothing set aside, and the run as shipped is not red');
  assert.deepEqual([one.traced.ruled.aside, one.traced.ruled.rows.length, one.words.includes('t4 fails on its first try, and the store holds that count. Run 2 finds 1 try for t4 in the store. It sets t4 aside with its count'),
    one.words.includes('In the end 3 tickets are set aside and 7 of 10 are written, after 4 runs'), one.words.includes('those tries set aside t1, t2, t3, t4, t5, t6, and t7, which are good tickets'), results(end(one))[1].text, onLine(end(one), 262)],
    [{ t4: 1, t6: 1, t9: 1 }, 7, true, true, true, 'with the rule: 7 of 10 written after 4 runs, 3 set aside after 1 try, and the place is at the end', [['set aside, with the count of tries: t4 after 1, t6 after 1, t9 after 1', 28, INK]]],
    'a limit of 1: the ticket whose write times out once is set aside as well, and an outage of 7 tries sets aside 7 good tickets');
  assert.deepEqual([last.words.includes('Runs 2 to 10 all begin and die at t10. The place never moves, and no ticket waits behind it: 9 of 10 written.'), last.words.includes('In the end 1 ticket is set aside and 9 of 10 are written, after 4 runs'),
    short.traced.ruled.aside, short.traced.ruled.tries.t6, short.traced.ruled.place, short.words.includes("Orbit's stream: 10 refund tickets.") && short.words.includes('Runs 3 and 4 both begin and die at t6.'), short.words.includes('t6 fails on each of 3 tries, and the store holds that count. No run is left to set t6 aside: the supervisor has started 4 runs, as many as it may.'),
    short.words.includes('In the end no ticket is set aside and 5 of 10 are written, after 4 runs, and the place is at t6.'), results(end(short))[1].text, placeBar(end(short), 178), names(end(short), 178)[5]],
    [true, true, {}, 3, 5, true, true, true, 'with the rule: 5 of 10 written after 4 runs, none set aside, and the place is at t6', [[boxX(5), 66, INK]], ['t6 n/a', boxX(5) + 5, DIM]],
    'the bad ticket last: nothing waits behind it. At most 4 runs: t6 has its 3 tries, and no run is left to set it aside, so the picture does not say that it was');
  assert.deepEqual([first.words.includes('As shipped, run 1 begins at t1 and dies at t1: ValueError. Runs 1 to 10 all begin and die at t1. The place never moves, and 9 tickets wait behind it: 0 of 10 written.'), marks(end(first), 80).length, marks(end(first), 80)[9],
    empty.traced.shipped.runs, empty.words.includes('As shipped no run is started: the stream is empty.'), frames(end(empty), 80).length + frames(end(empty), 178).length, results(end(empty))[0].text,
    twice.words.includes('Then run 2 begins at t4 and dies at t4: TimeoutError. Runs 4 to 10 all begin and die at t6.'), twice.words.includes('t4 fails 2 times and is written on try 3.'), twice.traced.ruled.runs.length],
    [true, 10, [boxX(0) + 8, 118, RED], [], true, 0, 'as shipped: 0 of 0 tickets written after 0 runs, and the place is at the end', true, true, 9],
    'the bad ticket first: ten marks under it, in two rows of the picture. An empty stream: no run and no box. A write that times out twice is written on try 3');
  assert.deepEqual([down0.traced.practice.shipped.aside, down0.words.includes('for 0 tries the store of rows cannot be reached. Counted against the tickets, those tries set aside no good ticket. Not counted, they set aside none.'), results(end(down0))[2].text,
    marks(end(down0), 300).map((mark) => mark[2]), long.traced.practice.shipped.aside, long.words.includes('for 12 tries the store of rows cannot be reached. Counted against the tickets, those tries set aside t1, t2, t3, and t4, which are good tickets.'), results(end(long))[2].text,
    marks(end(long), 300).filter((mark) => mark[2] === AMBER).length],
    [{ t8: 3 }, true, 'practice: the tries of an outage, counted: no good ticket set aside; not counted: none', [RED, RED, RED], { t1: 3, t2: 3, t3: 3, t4: 3, t8: 3 }, true,
      'practice: the tries of an outage, counted: t1, t2, t3, and t4 set aside, though good; not counted: none', 12], 'no outage: only the ticket that fails every time is set aside. An outage of 12 tries: four good tickets, and twelve amber marks');
  for (const some of [calm, one, last, short, first, empty, twice, down0, long]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.limit, data.most, data.tickets.length, data.tickets[5], data.blips, data.kills, data.practice.down, data.practice.tickets.length], [3, 10, 10, ['t6', 'n/a'], { t4: 1 }, ['t9'], 7, 8], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'stuck', 'count', 'aside', 'rest', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's stream: 10 refund tickets. A worker writes a row for each and saves its place.", 'As shipped, run 1 begins at t1 and dies at t4: TimeoutError. Then run 2 begins at t4 and dies at t6: ValueError.',
    'Runs 3 to 10 all begin and die at t6. The place never moves, and 4 tickets wait behind it: 5 of 10 written.', 'The rule counts a try in the store before the work begins. t4 fails once and is written on try 2. t6 fails on each of 3 tries, and the store holds that count.',
    'Run 5 finds 3 tries for t6 in the store. It sets t6 aside with its count, without another try, and goes on to the tickets behind it.',
    't9 kills the process. A killed run writes nothing afterwards, but its try was counted before the work. In the end 2 tickets are set aside and 8 of 10 are written, after 8 runs, and the place is at the end.',
    'for 7 tries the store of rows cannot be reached. Counted against the tickets, those tries set aside t1 and t2, which are good tickets. Not counted, they set aside none.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['as shipped: 10 runs, 5 of 10 tickets written, and the place is at t6', 'the rule: 8 runs, 8 of 10 tickets written, and the place is at the end', '1    t1    t4       crashed: TimeoutError', '2    t4    t6       crashed: ValueError',
    '5    t6    t9       crashed: MemoryError', '8    t9    the end  no crash', 'set aside: t6 after 3 tries\nset aside: t9 after 3 tries\nt4 was written on try 2\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '11 runs, 7 of 8 tickets written\nset aside: t8 after 3 tries\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped the failed tries pile up under one ticket, and the bar of the saved place never moves past it', () => {
  const start = drawn(endOf('start'));
  same(start, 80, wantedRow(expected.shipped, TICKETS, 0, 10, DIM), 'ten boxes that are not written yet, the bar over the first, and no mark');
  assert.deepEqual([onLine(start, 96).slice(0, 2), names(start, 80)[5], placeBar(start, 80), onLine(start, 146), frames(start, 178).length], [[['as shipped', 28, RED], ['t1 12.50', 129, DIM]], ['t6 n/a', 509, DIM], [[124, 66, INK]], [], 0]);
  const some = beatOf('start').start + 0.3 + 0.7;
  assert.deepEqual([scene(some).tickets, frames(drawn(some), 80).length], [5, 5], 'the tickets come one after another');
  const one = beatOf('shipped').start + 0.4 + 0.8;
  same(drawn(one), 80, wantedRow(expected.shipped, TICKETS, 1, 10, DIM), 'after run 1: three tickets written, a mark under t4, and the bar over t4');
  assert.deepEqual([scene(one).shippedRuns, marks(drawn(one), 80), placeBar(drawn(one), 80), onLine(drawn(one), 146)], [1, [[boxX(3), 110, RED]], [[boxX(3), 66, INK]], [['run 1 begins at t1 and dies at t4: TimeoutError', 28, RED]]]);
  const shipped = drawn(endOf('shipped'));
  same(shipped, 80, wantedRow(expected.shipped, TICKETS, 2, 10, DIM), 'after run 2: five tickets written, a mark under t4 and one under t6');
  assert.deepEqual([frames(shipped, 80).filter((frame) => frame[2] === DIM).length, marks(shipped, 80), placeBar(shipped, 80)], [5, [[boxX(3), 110, RED], [boxX(5), 110, RED]], [[boxX(5), 66, INK]]]);
  const middle = beatOf('stuck').start + 0.3 + 1.0;
  assert.deepEqual([scene(middle).shippedRuns, marks(drawn(middle), 80).filter((mark) => mark[0] >= boxX(5)).length, placeBar(drawn(middle), 80), results(drawn(middle)).length], [6, 5, [[boxX(5), 66, INK]], 0], 'run after run dies at t6, and the bar stays');
  const stuck = drawn(endOf('stuck'));
  same(stuck, 80, wantedRow(expected.shipped, TICKETS, 10, 10, DIM), 'after ten runs: the same five tickets, and nine marks under t6');
  assert.deepEqual([marks(stuck, 80).slice(1), names(stuck, 80).slice(5).map((entry) => entry[2]), onLine(stuck, 146), results(stuck).map((entry) => [entry.text, entry.color])],
    [[0, 1, 2, 3, 4, 5, 6, 7].map((which) => [boxX(5) + 8 * which, 110, RED]).concat([[boxX(5), 118, RED]]), [DIM, DIM, DIM, DIM, DIM], [['run 10 begins at t6 and dies at t6: ValueError', 28, RED]],
      [['as shipped: 5 of 10 tickets written after 10 runs, and the place is still at t6', RED]]], 'eight marks in a row and the ninth under them; t6 and the four tickets behind it are never written');
  assert.deepEqual([BOX, ROWS, LINES, boxX(9) + 66 < W, boxX(9) + 5 + 8 * 6.3 * 1.1 < boxX(9) + 66, 8 * 8 <= 66, 80 + 30 + 2 * 8 < 146 - 10],
    [{ left: 124, wide: 66, step: 76, high: 24, mark: 6, pitch: 8, across: 8 }, { shipped: 80, ruled: 178, practice: 300 }, { shipped: 146, ruled: 244, tray: 262 }, true, true, true, true]);
});

test('the rule counts a try before the work, sets a ticket aside when it has three, and the stream gets to its end', () => {
  assert.deepEqual([frames(drawn(endOf('stuck')), 178).length, frames(drawn(beatOf('count').start + 0.4), 178).length, scene(beatOf('count').start + 0.4).ruledRuns], [0, 10, 0], 'the row of the rule comes before its first run');
  const two = beatOf('count').start + 0.6 + 1.3;
  same(drawn(two), 178, wantedRow(expected.ruled, TICKETS, 2, 10, GREEN), 'after run 2: t4 was written on its second try, and t6 has one mark');
  assert.deepEqual([scene(two).ruledRuns, marks(drawn(two), 178), names(drawn(two), 178)[3], frames(drawn(two), 178)[3]], [2, [[boxX(3), 208, RED], [boxX(5), 208, RED]], ['t4 19.99', boxX(3) + 5, INK], [boxX(3), 66, GREEN]]);
  const count = drawn(endOf('count'));
  same(count, 178, wantedRow(expected.ruled, TICKETS, 4, 10, GREEN), 'after run 4: three marks under t6, and the bar still over it');
  assert.deepEqual([marks(count, 178).slice(1), placeBar(count, 178), onLine(count, 194)[0], onLine(count, 244), onLine(count, 262), names(count, 178)[5]],
    [[[boxX(5), 208, RED], [boxX(5) + 8, 208, RED], [boxX(5) + 16, 208, RED]], [[boxX(5), 66, INK]], ['the rule', 28, GREEN], [['run 4 begins at t6 and dies at t6: ValueError', 28, DIM]], [], ['t6 n/a', boxX(5) + 5, DIM]]);
  assert.deepEqual([scene(beatOf('aside').start + 0.5).ruledRuns, scene(beatOf('aside').start + 1.3).ruledRuns], [4, 5], 'the run that sets t6 aside comes after the caption has been read');
  const aside = drawn(endOf('aside'));
  same(aside, 178, wantedRow(expected.ruled, TICKETS, 5, 10, GREEN), 'run 5: t6 is set aside, t7 and t8 are written, and the run dies at t9');
  assert.deepEqual([names(aside, 178)[5], frames(aside, 178)[5], marks(aside, 178).length, placeBar(aside, 178), onLine(aside, 244), onLine(aside, 262)],
    [['t6 aside', boxX(5) + 5, DIM], [boxX(5), 66, TRACK], 5, [[boxX(8), 66, INK]], [['run 5 begins at t6 and dies at t9: MemoryError', 28, DIM]], [['set aside, with the count of tries: t6 after 3', 28, INK]]],
    't6 keeps its three marks, gets no fourth, and is named as set aside with its count');
  const seven = beatOf('rest').start + 0.4 + 1.0;
  assert.deepEqual([scene(seven).ruledRuns, marks(drawn(seven), 178).filter((mark) => mark[0] >= boxX(8)), results(drawn(seven)).length], [7, [[boxX(8), 208, RED], [boxX(8) + 8, 208, RED], [boxX(8) + 16, 208, RED]], 1], 'three marks under t9, one for each run that it killed');
  const rest = drawn(endOf('rest'));
  same(rest, 178, wantedRow(expected.ruled, TICKETS, 8, 10, GREEN), 'after run 8: eight tickets written, two set aside, and no bar, because the place is at the end');
  assert.deepEqual([frames(rest, 178).filter((frame) => frame[2] === GREEN).length, names(rest, 178).filter((entry) => entry[0].endsWith(' aside')).map((entry) => entry[0]), placeBar(rest, 178), onLine(rest, 244), onLine(rest, 262),
    results(rest).map((entry) => [entry.text, entry.color])[1]],
    [8, ['t6 aside', 't9 aside'], [], [['run 8 begins at t9 and gets to the end', 28, GREEN]], [['set aside, with the count of tries: t6 after 3, t9 after 3', 28, INK]],
      ['with the rule: 8 of 10 written after 8 runs, 2 set aside after 3 tries, and the place is at the end', GREEN]]);
  same(rest, 80, wantedRow(expected.shipped, TICKETS, 10, 10, DIM), 'the row as shipped stays as it was');
});

test('the practice row shows an outage whose tries are counted against good tickets', () => {
  assert.equal(frames(drawn(endOf('rest')), 300).length, 0);
  const amber = (kind) => (kind === 'ConnectionError' ? AMBER : RED);
  const six = beatOf('practice').start + 0.4 + 1.1;
  same(drawn(six), 300, wantedRow(expected.practice.shipped, PRACTICE, 6, 8, DIM, amber), 'after six runs of the practice file as shipped: t1 is set aside, and t2 has three tries');
  assert.deepEqual([scene(six).practiceRuns, marks(drawn(six), 300), names(drawn(six), 300)[0], placeBar(drawn(six), 300), results(drawn(six)).length],
    [6, [0, 1, 2].map((which) => [boxX(0) + 8 * which, 330, AMBER]).concat([0, 1, 2].map((which) => [boxX(1) + 8 * which, 330, AMBER])), ['t1 aside', 129, DIM], [[boxX(1), 66, INK]], 2]);
  const practice = drawn(endOf('practice'));
  same(practice, 300, wantedRow(expected.practice.shipped, PRACTICE, 11, 8, DIM, amber), 'after eleven runs: t1, t2, and t8 set aside, and five tickets written');
  assert.deepEqual([marks(practice, 300).map((mark) => [mark[0], mark[2]]), names(practice, 300).map((entry) => entry[0]), onLine(practice, 316)[0], onLine(practice, 290), results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[[boxX(0), AMBER], [boxX(0) + 8, AMBER], [boxX(0) + 16, AMBER], [boxX(1), AMBER], [boxX(1) + 8, AMBER], [boxX(1) + 16, AMBER], [boxX(2), AMBER], [boxX(7), RED], [boxX(7) + 8, RED], [boxX(7) + 16, RED]],
      ['t1 aside', 't2 aside', 't3 40.00', 't4 19.99', 't5 5.00', 't6 7.25', 't7 60.00', 't8 aside'], ['practice', 28, AMBER], [['the store of rows is down for 7 tries, and every try is counted', 124, AMBER]],
      ['practice: the tries of an outage, counted: t1 and t2 set aside, though good; not counted: none', AMBER]],
    'seven amber marks for the seven tries of the outage, three red ones for the ticket that fails every time');
  assert.deepEqual([expected.practice.shipped.runs.filter((run) => run[2] === 'crashed: ConnectionError').length, expected.practice.answer.runs.filter((run) => run[2] === 'crashed: ConnectionError').length, Object.keys(expected.practice.answer.aside)], [7, 7, ['t8']]);
});

test('the steps come in order: the tickets, the runs as shipped, the runs of the rule, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.tickets, now.shippedRuns, now.ruledRuns, now.practiceRuns].every((count) => Number.isInteger(count) && count >= 0) && now.tickets <= 10 && now.shippedRuns <= 10 && now.ruledRuns <= 8 && now.practiceRuns <= 11, where);
    if (now.shippedRuns > 0) assert.equal(now.tickets, 10, where);
    if (now.shippedLine > 0) assert.equal(now.shippedRuns, 10, where);
    if (now.ruledRows > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruledRuns > 0) assert.equal(now.ruledRows, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruledRuns, 8, where);
    if (now.practiceRuns > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceRuns, 11, where);
  }
  // At every moment the picture agrees with itself: each row shows what its log says after the runs that the scene
  // counts, and each result stands with its step.
  const amber = (kind) => (kind === 'ConnectionError' ? AMBER : RED);
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    if (now.tickets > 0) same(picture, 80, wantedRow(expected.shipped, TICKETS, now.shippedRuns, now.tickets, DIM), where);
    else assert.deepEqual(rowOf(picture, 80), { frames: [], names: [], marks: [], bar: [] }, where);
    if (now.ruledRows > 0) same(picture, 178, wantedRow(expected.ruled, TICKETS, now.ruledRuns, 10, GREEN), where);
    else assert.deepEqual(rowOf(picture, 178), { frames: [], names: [], marks: [], bar: [] }, where);
    if (now.practiceRuns > 0) same(picture, 300, wantedRow(expected.practice.shipped, PRACTICE, now.practiceRuns, 8, DIM, amber), where);
    else assert.deepEqual(rowOf(picture, 300), { frames: [], names: [], marks: [], bar: [] }, where);
    assert.deepEqual([onLine(picture, 146).length, onLine(picture, 244).length, onLine(picture, 262).length, onLine(picture, 290).length],
      [now.shippedRuns > 0 ? 1 : 0, now.ruledRuns > 0 ? 1 : 0, replay(expected.ruled, TICKETS, now.ruledRuns).aside.length > 0 ? 1 : 0, now.practiceRuns > 0 ? 1 : 0], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
});

test('the final scene holds the three rows and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.tickets, now.shippedRuns, now.shippedLine, now.ruledRows, now.ruledRuns, now.ruleLine, now.practiceRuns, now.practiceLine];
  assert.deepEqual(fields(end), [10, 10, 1, 1, 8, 1, 11, 1]);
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
  for (const text of ['one ticket fails every time: does the stream stop behind it?', '10 tickets in a stream, the saved place, and one run after another', 'as shipped: 5 of 10 tickets written after 10 runs, and the place is still at t6',
    'with the rule: 8 of 10 written after 8 runs, 2 set aside after 3 tries, and the place is at the end', 'practice: the tries of an outage, counted: t1 and t2 set aside, though good; not counted: none', 'the saved place', 'a try that failed', 'written with the rule',
    'practice: a try in an outage']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 448, 18, 2, INK], [190, 445, 6, 6, RED], [350, 444, 18, 6, GREEN], [560, 445, 6, 6, AMBER]], [['the saved place', 54, DIM], ['a try that failed', 203, DIM], ['written with the rule', 375, DIM], ['practice: a try in an outage', 573, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 573 + 28 * 6.3 * 1.1 < W, 375 + 21 * 6.3 * 1.1 < 560, 203 + 17 * 6.3 * 1.1 < 350, 54 + 15 * 6.3 * 1.1 < 190],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true]);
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
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item !== undefined);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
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
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
const band = (item, y) => item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9;
// Whatever does not move is drawn as at rest: every text, box and path for which `moves` is false at that moment.
const still = (moments, moves = () => false) => {
  const kept = (picture, t) => JSON.stringify(['texts', 'rects', 'strokes', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind, t))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving, t), kept(rest, t), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
// Every line of this picture is a filled box: a stroked path is a ring.
const isRing = (item, kind) => kind === 'paths' && item.kind === 'stroke';
const ringPaths = (picture) => picture.paths.filter((item) => isRing(item, 'paths'));
const ringAround = ([x, y, w, h]) => (picture) => ringPaths(picture).find((item) => within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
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
    assert.equal(ringPaths(picture).length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// How far a motion that begins at `start` and lasts `long` seconds has come at `t`.
const progress = (t, start, long) => { const p = Math.max(0, Math.min(1, (t - start) / long)); return p < 1e-9 ? 0 : (p > 1 - 1e-9 ? 1 : p); };
// When each run moves, worked out here from the steps. As shipped, the runs before the place stops come one after
// another 0.4 + 2.6 k / n seconds into the first step as shipped, and the runs that begin and die where it stops
// 0.3 + 2.2 k / n seconds into the next. With the rule, the runs before the first run that sets a ticket aside come
// 0.6 + 3.0 k / n seconds into the count, that run 0.6 seconds into the step after it, and the rest 0.4 + 2.2 k / n
// seconds into the rest; and the runs of the practice 0.4 + 2.2 k / n seconds into it. Each moves for RUN seconds,
// or for the time until the next run of its step if that is shorter.
function paceOf(traced, line = timeline) {
  const { tickets, shipped, ruled, practice } = traced;
  const spread = (kind, from_, over, n) => Array.from({ length: n }, (_, k) => ({ kind, start: when(kind, from_ + over * k / n, line), long: Math.min(RUN, over / n) }));
  const stops = shipped.place < tickets.length ? shipped.runs.findIndex(([began, ended]) => began === shipped.place && ended === shipped.place) : -1;
  const moving = stops < 0 ? shipped.runs.length : stops;
  const sets = ruled.runs.findIndex(([began, ended]) => tickets.slice(began, ended).some(([name]) => Object.hasOwn(ruled.aside, name)));
  const counted = sets < 0 ? ruled.runs.length : sets, one = sets < 0 ? 0 : 1;
  return { stops, counted, shipped: [...spread('shipped', 0.4, 2.6, moving), ...spread('stuck', 0.3, 2.2, shipped.runs.length - moving)],
    ruled: [...spread('count', 0.6, 3.0, counted), ...spread('aside', 0.6, 0.6, one), ...spread('rest', 0.4, 2.2, ruled.runs.length - counted - one)],
    practice: spread('practice', 0.4, 2.2, practice.shipped.runs.length) };
}
// The rings of a step, worked out here from the trace, each [box, moment, colour], 2 px out around a ticket box or
// the marks under it: red on the ticket where the place as shipped stops, 3 seconds into the step of the runs that die
// there; white on the marks of each ticket that the runs of the count leave with a mark for every try it may have,
// 3.6 seconds into the count; green on each ticket that the rule sets aside, as the run that sets it aside ends; and
// amber on each good ticket (its amount is a number) that the practice file as shipped sets aside, as the run that
// sets it aside ends.
function ringsOf(traced, kind, line = timeline) {
  const { tickets, limit, shipped, ruled, practice } = traced, pace = paceOf(traced, line), out = [];
  const box = (place, y) => [boxX(place) - 2, y - 2, 70, 28];
  const local = (run) => run.start + run.long - when(run.kind, 0, line);
  if (kind === 'stuck' && pace.stops >= 0) out.push([box(shipped.place, 80), 3.0, RED]);
  if (kind === 'count') {
    const fails = {};
    for (const [, ended, how] of ruled.runs.slice(0, pace.counted)) if (how !== 'no crash') fails[ended] = (fails[ended] || 0) + 1;
    for (const [place, n] of Object.entries(fails)) if (n >= limit) out.push([[boxX(Number(place)) - 2, 178 + 28, Math.min(n, 8) * 8 + 2, Math.ceil(n / 8) * 8 + 2], 3.6, INK]);
  }
  ruled.runs.forEach(([began, ended], k) => { if (pace.ruled[k].kind === kind) for (let place = began; place < ended; place += 1) if (Object.hasOwn(ruled.aside, tickets[place][0])) out.push([box(place, 178), local(pace.ruled[k]), GREEN]); });
  if (kind === 'practice') {
    practice.shipped.runs.forEach(([began, ended], k) => {
      for (let place = began; place < ended; place += 1) {
        const [name, amount] = practice.tickets[place];
        if (Object.hasOwn(practice.shipped.aside, name) && /^\d+(\.\d+)?$/.test(amount.trim())) out.push([box(place, 300), local(pace.practice[k]), AMBER]);
      }
    });
  }
  return out;
}
// One run moving, at every moment while it moves: the bar of the saved place where the run began plus the way to where
// it ended times its eased progress, as solid as its row (and fading out as it goes, and gone then, when the run gets
// to the end); every ticket that the bar has gone past written or set aside, and the others not yet; the mark of the
// try that failed growing from its middle to 6 px; the words of the run, and of what is set aside when the run sets a
// ticket aside, rising in; and every other ticket of the row drawn as at rest once the row is in place. `rise` is the
// motion of the row itself, when it comes in while the run moves.
const moves = (moments, { part, list, y, color, k, run: { start, long }, line = null, tray = null, failColor = () => RED, rise = null }) => {
  const [began, ended, how] = part.runs[k];
  const fails = part.runs.slice(0, k + 1).filter(([, end, kind]) => end === ended && kind !== 'no crash').length;
  const setsAside = list.slice(began, ended).some(([name]) => Object.hasOwn(part.aside, name));
  let seen = 0;
  for (const [t, picture, rest] of moments) {
    if (t <= start + 1e-6 || t >= start + long - 1e-6) continue;
    const p = progress(t, start, long), along = began + (ended - began) * ease(p), where = `run ${k + 1} at ${t.toFixed(2)}`;
    const come = rise ? progress(t, rise.start, rise.long) : 1, lift = DROP * (1 - ease(come));
    seen += 1;
    const bars = picture.rects.filter((rect) => rect.h === 2 && rect.w === 66 && rect.y > y - 5 && rect.y < y + DROP);
    if (p < 1 || ended < list.length) {
      assert.ok(bars.length === 1 && within(bars[0].x, 124 + 76 * along, 1e-6) && within(bars[0].y, y - 4 + lift, 1e-6) && within(bars[0].alpha, come * (ended === list.length ? 1 - p : 1), 1e-6) && bars[0].color === INK,
        `${where}: the bar at ${124 + 76 * along}, not ${JSON.stringify(bars)}`);
    } else assert.equal(bars.length, 0, `${where}: no bar once the run gets to the end`);
    for (let place = began; place < ended; place += 1) {
      if (Math.abs(along - place - 1) < 1e-6) continue;
      const [name, amount] = list[place], passed = along > place + 1, aside = Object.hasOwn(part.aside, name);
      const box = picture.rects.find((rect) => rect.x === boxX(place) && rect.w === 66 && rect.h === 24 && rect.y >= y - 1e-9 && rect.y <= y + DROP + 1e-9), label = picture.texts.find((item) => item.x === boxX(place) + 5 && item.y > y && item.y < y + 30);
      assert.deepEqual([box.color, label.text, label.color], passed ? [aside ? TRACK : color, aside ? `${name} aside` : `${name} ${amount}`, aside ? DIM : INK] : [TRACK, `${name} ${amount}`, DIM], `${where}: ${name} ${passed ? 'done' : 'not yet'}`);
    }
    if (how !== 'no crash') {
      const which = fails - 1, x0 = boxX(ended) + (which % 8) * 8 + 3, y0 = y + lift + 30 + Math.floor(which / 8) * 8 + 3;
      const mark = picture.rects.find((rect) => rect.w === rect.h && rect.w <= 6 && within(rect.x + rect.w / 2, x0, 1e-6) && within(rect.y + rect.h / 2, y0, 1e-6));
      assert.ok(mark && within(mark.w, 6 * ease(p), 1e-6) && mark.color === failColor(how.slice(9)) && within(mark.alpha, come, 1e-6), `${where}: the mark of the try that failed grows to ${6 * ease(p)}, not ${JSON.stringify(mark)}`);
    }
    for (const [lineY, risen] of [[line, true], [tray, setsAside]]) {
      const words = lineY === null ? undefined : rest.texts.find((item) => item.x === 28 && item.y === lineY);
      if (!words) continue;
      const shown = picture.texts.filter((item) => item.x === 28 && band(item, lineY));
      assert.ok(shown.length === 1 && shown[0].text === words.text && (risen ? within(shown[0].y, lineY + DROP * (1 - ease(p)), 1e-6) && within(shown[0].alpha, p, 1e-6) : shown[0].y === lineY && shown[0].alpha === 1),
        `${where}: the words at ${lineY}, ${risen ? 'rising in' : 'standing'}`);
    }
    if (come === 1) {
      for (let place = 0; place < list.length; place += 1) {
        if (place >= began && place <= ended) continue;
        const of_ = (shot) => JSON.stringify([shot.rects.filter((rect) => rect.x >= boxX(place) && rect.x < boxX(place) + 66 && rect.y >= y && rect.y < y + 50), shot.texts.filter((item) => item.x === boxX(place) + 5 && item.y === y + 16)]);
        assert.equal(of_(picture), of_(rest), `${where}: ticket ${list[place][0]} is drawn as at rest`);
      }
    }
  }
  assert.ok(seen >= Math.round(long / 0.02) - 2, `run ${k + 1} is seen moving at ${seen} moments`);
};
// A ticket box that rises DROP px into its place as it fades in, in `long` seconds from `start`: its frame, the box
// inside it, and its name, at every moment while it moves.
const comesIn = (moments, { y, place, text, start, long }) => {
  let seen = 0;
  for (const [t, picture] of moments) {
    if (t <= start + 1e-6 || t > start + long + 0.05) continue;
    const come = progress(t, start, long), top = y + DROP * (1 - ease(come)), where = `${text} at ${t.toFixed(2)}`;
    seen += 1;
    const inRow = (rect, top_) => rect.y >= top_ - 1e-9 && rect.y <= top_ + DROP + 1e-9;
    const outer = picture.rects.find((rect) => rect.x === boxX(place) && rect.w === 66 && rect.h === 24 && inRow(rect, y)), inner = picture.rects.find((rect) => rect.x === boxX(place) + 1 && rect.w === 64 && rect.h === 22 && inRow(rect, y + 1));
    const label = picture.texts.find((item) => item.x === boxX(place) + 5 && item.text === text && band(item, y + 16));
    assert.ok(outer && inner && label && within(outer.y, top, 1e-6) && within(inner.y, top + 1, 1e-6) && within(label.y, top + 16, 1e-6) && [outer, inner, label].every((item) => within(item.alpha, come, 1e-6)) && inner.color === BG,
      `${where}: the ticket ${DROP * (1 - ease(come))} px low, as solid as ${come}`);
  }
  assert.ok(seen >= Math.floor(long / 0.02) - 1, `${text} is seen coming in`);
};
const SAID = { shipped: 'as shipped: 5 of 10 tickets written after 10 runs, and the place is still at t6', rule: 'with the rule: 8 of 10 written after 8 runs, 2 set aside after 3 tries, and the place is at the end',
  practice: 'practice: the tries of an outage, counted: t1 and t2 set aside, though good; not counted: none' };
const pace = paceOf(trace);
// When a run of a log moves, in a step: from just as it begins to just after it ends.
const inRun = (list, kind) => (t) => list.some((run) => run.kind === kind && t > run.start - 1e-6 && t < run.start + run.long + 1e-6);
const amber = (kind) => (kind === 'ConnectionError' ? AMBER : RED);

test('in motion each ticket of the stream rises into place as it fades in, one after another, with the name of the row, and the bar of the saved place with the first', () => {
  assert.deepEqual([COME, RUN, DROP, CLOSE_IN, RING_CLOSE, Math.round((RING_HOLD + RING_FADE) * 1000) / 1000], [0.4, 0.6, 8, 6, 0.3, 0.75],
    'a ticket comes in 0.4 seconds and a run moves in 0.6; a text rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('start'));
  TICKETS.forEach(([name, amount], place) => {
    const local = 0.3 + 1.6 * place / 10;
    comesIn(moments, { y: 80, place, text: `${name} ${amount}`, start: when('start', local), long: COME });
    soonAs(rises(track(moments, textAt(`${name} ${amount}`, boxX(place) + 5, 96)), 96, `ticket ${name}`, COME), 'start', local);
  });
  soonAs(rises(track(moments, textAt('as shipped', 28, 96)), 96, 'as shipped', COME), 'start', 0.3);
  for (const [t, picture] of moments) {
    const bar = picture.rects.find((rect) => rect.h === 2 && rect.w === 66 && rect.y < 100), first = picture.rects.find((rect) => rect.x === boxX(0) && rect.h === 24);
    if (first && first.alpha > 0) assert.ok(bar && bar.x === boxX(0) && within(bar.y, first.y - 4, 1e-6) && bar.alpha === first.alpha, `the bar comes with t1 at ${t.toFixed(2)}`);
  }
  assert.ok(moments.every(([, picture]) => ringPaths(picture).length === 0) && ringsOf(trace, 'start').length === 0, 'no ring while the stream comes in');
  still(moments, (item, kind) => (kind === 'rects' && item.y >= 76 - 1e-9 && item.y < 112) || (kind === 'texts' && band(item, 96)));
});

test('in motion each run as shipped moves: the bar glides from where it began to where it died, each ticket it goes past is written, the mark of the try that failed grows under the ticket where it died, and the words of the run rise in; and a red ring closes on t6, where the place stops, as the line as shipped rises in', () => {
  assert.deepEqual(pace.shipped.map(({ kind, start, long }) => [kind, Math.round((start - when(kind, 0)) * 1000) / 1000, Math.round(long * 1000) / 1000]),
    [['shipped', 0.4, 0.6], ['shipped', 1.7, 0.6], ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ['stuck', Math.round((0.3 + 0.275 * k) * 1000) / 1000, 0.275])], 'two runs that move the place, and eight that die at t6');
  for (const kind of ['shipped', 'stuck']) {
    const moments = momentsIn(beatOf(kind)), running = inRun(pace.shipped, kind);
    trace.shipped.runs.forEach((run, k) => { if (pace.shipped[k].kind === kind) moves(moments, { part: trace.shipped, list: TICKETS, y: 80, color: DIM, k, run: pace.shipped[k], line: 146 }); });
    still(moments, (item, kind_, t) => isRing(item, kind_) || (kind_ === 'texts' && band(item, 386)) || (running(t) && ((kind_ === 'rects' && item.y >= 76 - 1e-9 && item.y < 130) || (kind_ === 'texts' && ((item.y === 96 && item.x >= 124) || band(item, 146))))));
    if (kind === 'shipped') assert.ok(moments.every(([, picture]) => ringPaths(picture).length === 0) && ringsOf(trace, kind).length === 0, 'no ring while the place still moves');
    else {
      const red = ringsOf(trace, kind);
      assert.deepEqual(red, [[[502, 78, 70, 28], 3.0, RED]], 't6, where the place as shipped stops');
      ringsOn(moments, red, beatOf(kind).start, 'the place as shipped');
      soonAs(rises(track(moments, textAt(SAID.shipped, 28, 386)), 386, 'the line as shipped', 0.5), kind, 3.0);
    }
  }
  const run1 = momentsIn(beatOf('shipped')).filter(([t]) => t > when('shipped', 0.4) && t < when('shipped', 1.1));
  const lit = (picture) => picture.rects.filter((rect) => rect.y === 80 && rect.h === 24 && rect.color === DIM).length;
  assert.deepEqual([...new Set(run1.map(([, picture]) => lit(picture)))], [0, 1, 2, 3], 'run 1 writes t1, t2, and t3 one after another as the bar goes past them');
});

test('in motion the row of the rule rises into place as it fades in, each run of the rule moves as a run as shipped does, and a white ring closes on the three marks of t6 when the runs of the count are done', () => {
  const moments = momentsIn(beatOf('count'));
  TICKETS.forEach(([name, amount], place) => comesIn(moments, { y: 178, place, text: `${name} ${amount}`, start: when('count', 0.2), long: 0.4 }));
  soonAs(rises(track(moments, textAt('the rule', 28, 194)), 194, 'the rule', 0.4), 'count', 0.2);
  for (const [t, picture] of moments) {
    const bar = picture.rects.find((rect) => rect.h === 2 && rect.w === 66 && rect.y > 170 && rect.y < 186), first = picture.rects.find((rect) => rect.x === boxX(0) && rect.h === 24 && rect.y >= 178 && rect.y < 190);
    if (first && first.alpha > 0 && t < when('count', 0.6)) assert.ok(bar && bar.x === boxX(0) && within(bar.y, first.y - 4, 1e-6) && bar.alpha === first.alpha, `the bar comes with the row at ${t.toFixed(2)}`);
  }
  assert.deepEqual(pace.ruled.map(({ kind, start, long }) => [kind, Math.round((start - when(kind, 0)) * 1000) / 1000, Math.round(long * 1000) / 1000]),
    [['count', 0.6, 0.6], ['count', 1.35, 0.6], ['count', 2.1, 0.6], ['count', 2.85, 0.6], ['aside', 0.6, 0.6], ['rest', 0.4, 0.6], ['rest', 1.133, 0.6], ['rest', 1.867, 0.6]], 'four runs in the count, the run that sets t6 aside, and three more');
  const white = ringsOf(trace, 'count');
  assert.deepEqual(white, [[[502, 206, 26, 10], 3.6, INK]], 'the three marks of t6');
  ringsOn(moments, white, beatOf('count').start, 'the tries of t6');
  for (const kind of ['count', 'aside', 'rest']) {
    const shots = kind === 'count' ? moments : momentsIn(beatOf(kind)), running = inRun(pace.ruled, kind);
    trace.ruled.runs.forEach((run, k) => { if (pace.ruled[k].kind === kind) moves(shots, { part: trace.ruled, list: TICKETS, y: 178, color: GREEN, k, run: pace.ruled[k], line: 244, tray: 262 }); });
    still(shots, (item, kind_, t) => isRing(item, kind_) || (kind_ === 'texts' && band(item, 404)) || (kind === 'count' && t < when('count', 0.6 + 1e-6) && ((kind_ === 'rects' && item.y >= 174 - 1e-9 && item.y < 196) || (kind_ === 'texts' && band(item, 194))))
      || (running(t) && ((kind_ === 'rects' && item.y >= 174 - 1e-9 && item.y < 230) || (kind_ === 'texts' && (band(item, 194) || band(item, 244) || band(item, 262))))));
  }
});

test('in motion the run that sets t6 aside writes the tickets behind it, the line of what is set aside rises in with it, and a green ring closes on t6 and later on t9 as the runs that set them aside end, before the line of the rule rises in', () => {
  const aside = momentsIn(beatOf('aside')), rest = momentsIn(beatOf('rest'));
  const greenAside = ringsOf(trace, 'aside'), greenRest = ringsOf(trace, 'rest');
  const rounded = (list) => list.map(([box, local, color]) => [box, Math.round(local * 1000) / 1000, color]);
  assert.deepEqual([rounded(greenAside), rounded(greenRest)], [[[[502, 176, 70, 28], 1.2, GREEN]], [[[730, 176, 70, 28], 2.467, GREEN]]], 't6 as run 5 ends, and t9 as run 8 ends');
  ringsOn(aside, greenAside, beatOf('aside').start, 't6 set aside');
  ringsOn(rest, greenRest, beatOf('rest').start, 't9 set aside');
  const tray = (shot) => shot.texts.find((item) => item.x === 28 && band(item, 262));
  assert.deepEqual([tray(aside[0][1]), tray(aside.at(-1)[1]).text, tray(rest.at(-1)[1]).text], [undefined, 'set aside, with the count of tries: t6 after 3', 'set aside, with the count of tries: t6 after 3, t9 after 3'], 'the line of what is set aside comes with run 5 and changes with run 8');
  soonAs(rises(track(rest, textAt(SAID.rule, 28, 404)), 404, 'the line of the rule', 0.5), 'rest', 3.2);
  const run5 = aside.filter(([t]) => t > when('aside', 0.6) && t < when('aside', 1.3));
  assert.deepEqual([...new Set(run5.map(([, shot]) => shot.texts.filter((item) => item.y === 194 && /^t[678] /.test(item.text)).map((item) => `${item.text}/${item.color}`).join(' ')))],
    ['t6 n/a/#9aa5bd t7 7.25/#9aa5bd t8 60.00/#9aa5bd', 't6 aside/#9aa5bd t7 7.25/#9aa5bd t8 60.00/#9aa5bd', 't6 aside/#9aa5bd t7 7.25/#e9edf6 t8 60.00/#9aa5bd', 't6 aside/#9aa5bd t7 7.25/#e9edf6 t8 60.00/#e9edf6'],
    'run 5 sets t6 aside, and writes t7 and t8, one after another as the bar goes past them');
});

test('in motion the practice row rises into place as it fades in with its words, its runs move as the runs above do, with the marks of the outage in amber, and an amber ring closes on t1 and on t2, good tickets that the outage sets aside', () => {
  const moments = momentsIn(beatOf('practice')), rise = { start: when('practice', 0.4), long: COME };
  PRACTICE.forEach(([name, amount], place) => comesIn(moments, { y: 300, place, text: `${name} ${amount}`, start: rise.start, long: COME }));
  soonAs(rises(track(moments, textAt('practice', 28, 316)), 316, 'practice', COME), 'practice', 0.4);
  soonAs(rises(track(moments, textAt('the store of rows is down for 7 tries, and every try is counted', 124, 290)), 290, 'the words of the outage', COME), 'practice', 0.4);
  assert.deepEqual(pace.practice.map(({ start, long }) => [Math.round((start - when('practice', 0)) * 1000) / 1000, Math.round(long * 1000) / 1000]), Array.from({ length: 11 }, (_, k) => [Math.round((0.4 + 0.2 * k) * 1000) / 1000, 0.2]));
  trace.practice.shipped.runs.forEach((run, k) => moves(moments, { part: trace.practice.shipped, list: PRACTICE, y: 300, color: DIM, k, run: pace.practice[k], failColor: amber, rise }));
  const copies = ringsOf(trace, 'practice');
  assert.deepEqual(copies.map(([box, local, color]) => [box, Math.round(local * 1000) / 1000, color]), [[[122, 298, 70, 28], 1.2, AMBER], [[198, 298, 70, 28], 1.8, AMBER]], 't1 and t2, which are good tickets');
  ringsOn(moments, copies, beatOf('practice').start, 'the practice');
  soonAs(rises(track(moments, textAt(SAID.practice, 28, 422)), 422, 'the line of the practice', 0.5), 'practice', 3.0);
  const running = inRun(pace.practice, 'practice');
  still(moments, (item, kind, t) => isRing(item, kind) || (kind === 'texts' && band(item, 422)) || ((running(t) || t < rise.start + COME + 1e-6) && ((kind === 'rects' && item.y >= 296 - 1e-9 && item.y < 360) || (kind === 'texts' && (band(item, 290) || band(item, 316))))));
});

test('with motion off nothing moves: every ticket box stands whole in its row, every mark is whole, every bar stands over a ticket, every text stands on a line where texts stand when a step ends, and no ring is drawn', () => {
  const lines = new Set();
  for (const beat of timeline.beats) restingAt(beat.start + beat.duration - 1e-6).texts.forEach((item) => lines.add(item.y));
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration)), where = `at ${t.toFixed(2)} s`;
    assert.equal(ringPaths(picture).length, 0, `no ring ${where}`);
    for (const rect of picture.rects.filter((one) => one.h === 24)) assert.ok([80, 178, 300].includes(rect.y) && rect.alpha === 1 && (rect.x - 124) % 76 === 0, `a whole ticket box in its row ${where}`);
    for (const rect of picture.rects.filter((one) => one.w === one.h && one.w <= 6 && one.y < 430)) assert.ok(rect.w === 6 && rect.alpha === 1, `a whole mark ${where}`);
    for (const rect of picture.rects.filter((one) => one.h === 2 && one.y < 430)) assert.ok([76, 174, 296].includes(rect.y) && rect.alpha === 1 && (rect.x - 124) % 76 === 0, `a bar over a ticket ${where}`);
    for (const item of picture.texts) if (item.alpha > 0) assert.ok(lines.has(item.y), `${item.text} stands on a line where texts stand when a step ends ${where}`);
  }
});

test('every step ends on the picture at rest, with no ring left; and for other inputs too, with the rings that their trace gives, and every run moving as its own pace says', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.deepEqual(scene(end).motion.rings, [], `${beat.kind}: no ring is left`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const plain = data.tickets.map(([name, amount]) => [name, amount === 'n/a' ? '6.00' : amount]);
  const inputs = { calm: other({ tickets: plain, blips: {}, kills: [] }), one: other({ limit: 1 }), last: other({ tickets: [...plain.slice(0, 9), ['t10', 'n/a']], blips: {}, kills: [] }), short: other({ most: 4 }),
    first: other({ tickets: [['t1', 'n/a'], ...plain.slice(1)], blips: {}, kills: [] }), empty: other({ tickets: [], blips: {}, kills: [] }), twice: other({ blips: { t4: 2 } }),
    down0: other({ practice: { ...data.practice, down: 0 } }), long: other({ practice: { ...data.practice, down: 12 } }) };
  const counts = { base: timeline.beats.map((beat) => ringsOf(trace, beat.kind).length) };
  for (const [label, some] of Object.entries(inputs)) {
    counts[label] = [];
    const paced = paceOf(some.traced, some.line), { tickets } = some.traced;
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, some.of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, some.of), drawScene, end)), `${label}, ${beat.kind}: the picture at rest`);
      const moments = momentsIn(beat, some.of), expected_ = ringsOf(some.traced, beat.kind, some.line);
      counts[label].push(expected_.length);
      if (expected_.length > 0) ringsOn(moments, expected_, beat.start, `${label}, ${beat.kind}`);
      else assert.ok(moments.every(([, shot]) => ringPaths(shot).length === 0), `${label}, ${beat.kind}: no ring`);
      some.traced.shipped.runs.forEach((run, k) => { if (paced.shipped[k].kind === beat.kind) moves(moments, { part: some.traced.shipped, list: tickets, y: 80, color: DIM, k, run: paced.shipped[k], line: 146 }); });
      some.traced.ruled.runs.forEach((run, k) => { if (paced.ruled[k].kind === beat.kind) moves(moments, { part: some.traced.ruled, list: tickets, y: 178, color: GREEN, k, run: paced.ruled[k], line: 244, tray: 262 }); });
      if (beat.kind === 'practice') some.traced.practice.shipped.runs.forEach((run, k) => moves(moments, { part: some.traced.practice.shipped, list: some.traced.practice.tickets, y: 300, color: DIM, k, run: paced.practice[k], failColor: amber, rise: { start: when('practice', 0.4, some.line), long: COME } }));
    }
  }
  assert.deepEqual(counts, { base: [0, 0, 1, 1, 1, 1, 2], calm: [0, 0, 0, 0, 0, 0, 2], one: [0, 0, 1, 1, 1, 2, 7], last: [0, 0, 1, 1, 1, 0, 2], short: [0, 0, 1, 1, 0, 0, 2], first: [0, 0, 1, 1, 1, 0, 2], empty: [0, 0, 0, 0, 0, 0, 2],
    twice: [0, 0, 1, 1, 1, 1, 2], down0: [0, 0, 1, 1, 1, 1, 0], long: [0, 0, 1, 1, 1, 1, 4] }, 'rings in each step: where the place as shipped stops, the marks of a ticket that has used its tries, each ticket that the rule sets aside, and each good ticket that the outage sets aside');
  const first = paceOf(inputs.first.traced, inputs.first.line);
  assert.deepEqual([first.shipped.length, first.shipped.every((run) => run.kind === 'stuck' && within(run.long, 0.22)), first.ruled.map((run) => run.kind), paceOf(inputs.one.traced, inputs.one.line).practice.every((run) => within(run.long, 2.2 / 9))],
    [10, true, ['count', 'count', 'count', 'aside'], true], 'when the bad ticket comes first, all ten runs as shipped die at it, 0.22 seconds apart; with a limit of 1 the practice has nine runs');
});
