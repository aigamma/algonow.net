// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, handle, handleDown, asShipped, byTheRule, byTheAnswer, supervise, several, listed, at, kindOf, told, parts, after, X_NOTE, BOX, ROWS, LINES, W, H }
  from '../scenarios/set-aside-a-record-that-fails-every-time/visuals/setAsideModel.js';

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
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
