// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wanted, asShipped, byTheRule, run, wantedAtLeast, several, changes, minuteX, requestY, steps,
  X_NOTE, CHART, UPPER, LOWER, X_PANEL, TOTALS, NIGHT, W, H } from '../scenarios/scale-down-only-after-the-load-has-stayed-low/visuals/steadyScaleModel.js';

const at = (relative) => new URL(`../scenarios/scale-down-only-after-the-load-has-stayed-low/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('loads.json'), 'utf8'));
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
const fine = (value) => Math.round(value * 1000) / 1000;
// The plans and the play of a plan another way. The plan: for every minute, look at each minute of the window
// before it in turn. The play: for every replica the minute of its start, and it answers once that is as many
// minutes ago as a replica loads.
function planAnother(loads, start, capacity, window) {
  const plan = [start];
  for (let minute = 1; minute < loads.length; minute += 1) {
    let most = 0;
    for (let back = 1; back <= window && minute - back >= 0; back += 1) most = Math.max(most, Math.floor((loads[minute - back] + capacity - 1) / capacity));
    plan.push(most);
  }
  return plan;
}
function runAnother(plan, loads, capacity, warmup) {
  const started = Array(plan[0]).fill(-warmup);
  const ready = [], away = [];
  let starts = 0, paid = 0;
  for (let minute = 0; minute < loads.length; minute += 1) {
    while (started.length < plan[minute]) { started.push(minute); starts += 1; }
    while (started.length > plan[minute]) started.pop();
    const up = started.filter((since) => minute - since >= warmup).length;
    ready.push(up);
    away.push(loads[minute] - Math.min(loads[minute], up * capacity));
    paid += plan[minute];
  }
  return { ready, away, starts, paid };
}
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, and lines with every place on them.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], lines = [];
  const state = { globalAlpha: 1 };
  let places = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'beginPath') places = [];
      if (name === 'moveTo' || name === 'lineTo') places.push([args[0], args[1]]);
      if (name === 'stroke' && places.length > 1) lines.push({ from: places[0], to: places[places.length - 1], places: [...places], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here: a minute is 24 units wide from 60 on, and a request is 2.7 units high,
// up from 190 in the upper chart and from 344 in the lower one.
const across = (minute) => 60 + 24 * minute;
const up = (requests, base) => base - Math.min(requests, 40) * 2.7;
const stepped = (values, left, step, base) => values.flatMap((value, minute) => [[left + minute * step, fine(up(value * 10, base))], [left + (minute + 1) * step, fine(up(value * 10, base))]]);
const inUpper = (y) => y > 76 && y <= 190, inLower = (y) => y > 230 && y <= 344;
const bars = (picture, inChart) => picture.rects.filter((rect) => rect.color === TRACK && rect.w === 20 && inChart(rect.y + rect.h)).map((rect) => [rect.x, fine(rect.y), fine(rect.h)]);
const caps = (picture, inChart) => picture.rects.filter((rect) => rect.color === RED && rect.w === 20 && inChart(rect.y)).map((rect) => [rect.x, fine(rect.y), fine(rect.h)]);
const stepLines = (picture, color, width, inChart, panel = false) => picture.lines.filter((line) => line.color === color && line.width === width && line.places.length > 2 && inChart(line.from[1]) && (line.from[0] >= 668) === panel).map((line) => line.places.map(([x, y]) => [x, fine(y)]));
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.color, entry.align]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const panel = (entry) => entry.x >= 668 && entry.y > 60 && entry.y < 376;
const other = (changes_) => { const given = { ...data, ...changes_ }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.wants, trace.shipped.plan, trace.shipped.ready, trace.shipped.away, [trace.shipped.starts, trace.shipped.lost, trace.shipped.paid], trace.ruled.plan, trace.ruled.ready, trace.ruled.away, [trace.ruled.starts, trace.ruled.lost, trace.ruled.paid], trace.falls, trace.practice],
    [[3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 2, 2, 4, 3, 2, 4, 2, 2, 2, 2, 2, 2, 2, 2], [3, 3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 2, 2, 4, 3, 2, 4, 2, 2, 2, 2, 2, 2, 2], [...Array(11).fill(3), ...Array(13).fill(2)], [0, 1, 0, 3, 0, 4, 0, 2, 0, 5, 0, 0, 13, 10, 0, 11, 0, 0, 0, 0, 0, 0, 0, 0], [9, 49, 69],
      [3, 3, ...Array(19).fill(4), 2, 2, 2], [3, 3, 3, 3, ...Array(17).fill(4), 2, 2, 2], [0, 1, 0, 3, ...Array(20).fill(0)], [1, 4, 88], [21], { night: [12, 6, 0, 0, 0, 7, 15], least: 1, plain: [2, 1, 0, 0, 0, 1, 2], kept: [2, 1, 1, 1, 1, 1, 2] }]);
  // On seeded loads: both plans and the play of a plan are those of versions made another way; the plan of the
  // rule is never under what the minute before needed; a longer window never plans fewer replicas; and no more
  // replicas are ever ready than planned.
  const next = seeded(1224);
  for (let round = 0; round < 60; round += 1) {
    let level = 5 + Math.floor(next() * 40);
    const loads = Array.from({ length: 50 }, () => { level = Math.max(0, level + Math.floor(next() * 13) - 6); if (next() < 0.08) level = Math.floor(next() * 60); return level; });
    assert.deepEqual(asShipped(loads, 3, 10), planAnother(loads, 3, 10, 1), `as shipped, round ${round}`);
    let before = null;
    for (const window of [1, 2, 5, 9]) {
      const plan = byTheRule(loads, 3, 10, window);
      assert.deepEqual(plan, planAnother(loads, 3, 10, window), `round ${round}, a window of ${window}`);
      assert.ok(plan.every((count, minute) => minute === 0 || count >= wanted(loads[minute - 1], 10)), 'the plan rises at once');
      if (before) assert.ok(plan.every((count, minute) => count >= before[minute]), 'a longer window never plans fewer replicas');
      before = plan;
      for (const warmup of [0, 2, 3]) {
        const mine = run(plan, loads, 10, warmup);
        assert.deepEqual(mine, runAnother(plan, loads, 10, warmup), `round ${round}, a window of ${window}, a warmup of ${warmup}`);
        assert.ok(mine.ready.every((count, minute) => count <= plan[minute]));
      }
    }
  }
  assert.deepEqual([[0, 1, 9, 10, 11, 35].map((load) => wanted(load, 10)), asShipped([31], 2, 10), asShipped([31, 5, 99], 2, 10), byTheRule([31, 5, 5, 5, 5], 2, 10, 3), byTheRule([5, 5, 31, 5], 1, 10, 2), run([1, 2, 2, 2, 2], [10, 20, 20, 20, 20], 10, 2), run([2, 3, 2, 3, 3, 3], [20, 30, 30, 30, 30, 30], 10, 2),
    run([3, 2, 3, 3, 3], [30, 20, 30, 30, 30], 10, 2), [0, 25, 5].map((load) => wantedAtLeast(load, 10)), wantedAtLeast(5, 10, 2), wantedAtLeast(0, 10, 0)],
    [[0, 1, 1, 1, 2, 4], [2], [2, 4, 1], [2, 4, 4, 4, 1], [1, 1, 1, 4], { ready: [1, 1, 1, 2, 2], away: [0, 10, 10, 0, 0], starts: 1, paid: 9 }, { ready: [2, 2, 2, 2, 2, 3], away: [0, 10, 10, 10, 10, 0], starts: 2, paid: 16 },
      { ready: [3, 2, 2, 2, 3], away: [0, 0, 10, 10, 0], starts: 1, paid: 14 }, [1, 3, 1], 2, 0]);
  assert.deepEqual([several(1, 'start', 'starts'), several(9, 'start', 'starts'), several(0, 'start', 'starts'), changes([3, 3, 4, 3]), changes([2, 2, 2]), changes([]), changes(trace.wants), changes(trace.shipped.plan), changes(trace.ruled.plan)], ['1 start', '9 starts', '0 starts', 2, 0, 0, 15, 15, 2]);
  // Other inputs, on which the words fall another way: a load that never changes, a replica that loads for one
  // minute, a window of one minute, replicas that answer twice as much, a plan that falls in its first minutes,
  // and a floor of two replicas.
  const flat = other({ loads: Array(24).fill(25) });
  const quick = other({ warmup: 1 });
  const narrow = other({ window: 1 });
  const strong = other({ capacity: 20, start: 2 });
  const early = other({ start: 4, loads: [12, 12, 12, 12, ...data.loads.slice(4)] });
  const higher = other({ practice: { ...data.practice, least: 2 } });
  assert.deepEqual([flat.words.includes('so the load wants 3 replicas all the time.'), flat.words.includes('The plan changes 0 times:'), flat.words.includes('0 starts, and 0 of 600 requests turned away. At most 3 replicas were ever ready, where the plan asked for up to 3.'),
    flat.words.includes('On this load the plan of the rule never falls: no 5 minutes in a row were quiet.'), flat.traced.falls, drawn(999, flat.of).lines.filter((line) => line.color === GREEN && line.width === 1.5).length, caps(drawn(999, flat.of), inUpper).length, results(drawn(999, flat.of))[0].text],
    [true, true, true, true, [], 0, 0, 'as shipped: 0 starts, 0 of 600 requests turned away, 72 replica minutes'], 'a load that never changes: no start, nothing turned away, and no fall to mark');
  assert.deepEqual([quick.words.includes('A new replica answers 1 minute after its start'), [quick.traced.shipped.starts, quick.traced.shipped.lost], [quick.traced.ruled.starts, quick.traced.ruled.lost], quick.traced.ruled.ready.indexOf(4)], [true, [9, 49], [1, 1], 3], 'a replica that loads for one minute');
  assert.deepEqual([narrow.words.includes('the most replicas wanted in the 1 minute before it.'), narrow.traced.ruled.plan, texts(drawn(999, narrow.of), (entry) => entry.y === 226 && entry.x === 60)[0][0], results(drawn(999, narrow.of))[1].text, narrow.traced.falls.length],
    [true, trace.shipped.plan, 'with the rule: the plan is the most wanted in the last 1 minute', 'with the rule: 9 starts, 49 of 529 requests turned away, 69 replica minutes', 8], 'a window of one minute is what shipped: its plan falls eight times');
  assert.deepEqual([strong.traced.wants.slice(0, 6), strong.words.includes('One replica answers 20 requests a minute, so the load wants 1 to 2 replicas'), drawn(999, strong.of).written.filter((entry) => entry.y === 50)[0].text, texts(drawn(999, strong.of), (entry) => entry.align === 'right' && entry.x === 52 && entry.y < 200).map((entry) => entry[0])],
    [[2, 2, 2, 2, 2, 2], true, 'a bar is the requests of a minute; the lines across mark what 1 to 2 replicas can answer', ['1', '2']], 'replicas that answer twice as much: two lines across');
  assert.deepEqual([early.traced.falls[0], early.words.includes('the plan falls at minute 1, after 1 minute that wanted no more than 2 replicas.'), texts(drawn(999, early.of), (entry) => entry.color === GREEN && entry.align === 'center')[0], drawn(999, early.of).lines.filter((line) => line.color === GREEN && line.width === 1.5)[0].from],
    [1, true, ['1 quiet minute', fine((across(0) + 6 + across(1) - 6) / 2), 256, GREEN, 'center'], [across(0) + 6, 262]], 'the replicas of the first minute are not in the window, so a plan can fall after one minute');
  assert.deepEqual([higher.traced.practice.kept, higher.words.includes('With a floor of 2, the plan never falls under 2.'), results(drawn(999, higher.of))[2].text, texts(drawn(999, higher.of), (entry) => panel(entry) && entry.color === AMBER).map((entry) => entry[0])],
    [[2, 2, 2, 2, 2, 2, 2], true, 'practice: a minute without requests keeps 2 replicas, where the plan fell to 0', ['practice: a floor of 2 replicas', 'a floor: 2, 2, 2, 2, 2, 2, 2']], 'a floor of two replicas');
  for (const some of [flat, quick, narrow, strong, early, higher]) {
    assert.ok(!/undefined|null|NaN|Infinity/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN|Infinity/.test(entry.text)));
  }
  assert.deepEqual([data.capacity, data.warmup, data.window, data.start, data.loads.length, data.loads.slice(0, 4), data.practice], [10, 2, 5, 3, 24, [24, 31, 28, 33], { night: [12, 6, 0, 0, 0, 7, 15], least: 1 }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'plan', 'ready', 'rule', 'held', 'down', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The requests of 24 minutes: 529 in all. One replica answers 10 requests a minute, so the load wants 2 to 4 replicas, and what it wants changes 15 times.', 'The plan changes 15 times: every dip stops a replica, and every rise starts one.',
    'A new replica answers 2 minutes after its start, and by then the plan has often stopped it again. 9 starts, and 49 of 529 requests turned away. At most 3 replicas were ever ready, where the plan asked for up to 4.',
    'the most replicas wanted in the 5 minutes before it. It rises at once, and it changes 2 times where the plan that shipped changed 15.', '1 start, and a replica that is ready stays through every dip: 4 of 529 requests are turned away. The price is 88 replica minutes, where what shipped paid 69.',
    'the plan falls at minute 21, after 5 minutes in a row that wanted no more than 2 replicas.', 'the load wants 0 replicas, and the first request of the morning waits for one to load. With a floor of 1, the plan never falls under 1.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['minute      0  1  2  3', 'requests   24 31 28 33 27 34 29 32 28 35 14 12 33 30 13 31 12 11 13 12 11 12 13 11', 'wanted      3  4  3  4  3  4  3  4  3  4  2  2  4  3  2  4  2  2  2  2  2  2  2  2',
    'as shipped: what the minute before needed\n  plan      3  3  4  3  4  3  4  3  4  3  4  2  2  4  3  2  4  2  2  2  2  2  2  2\n  ready     3  3  3  3  3  3  3  3  3  3  3  2  2  2', '  starts: 9 | turned away: 49 of 529 requests | replica minutes: 69',
    'with the rule: the most wanted in the last 5 minutes\n  plan      3  3  4  4  4  4', '  ready     3  3  3  3  4  4', '  starts: 1 | turned away: 4 of 529 requests | replica minutes: 88\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['requests in each minute of a night: [12, 6, 0, 0, 0, 7, 15]', 'replicas wanted without a floor:    [2, 1, 0, 0, 0, 1, 2]', 'replicas wanted with a floor of 1:  [2, 1, 1, 1, 1, 1, 2]']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a bar is the requests of a minute, and the lines across mark what one to four replicas can answer', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([bars(start, inUpper), start.lines.filter((line) => line.color === TRACK).map((line) => [line.from.map(fine), line.to.map(fine), line.width]),
    texts(start, (entry) => entry.y > 60 && entry.y < 376)],
    [data.loads.map((load, minute) => [across(minute) + 2, fine(up(load, 190)), fine(load * 2.7)]), [...[1, 2, 3, 4].map((replicas) => [[60, fine(up(10 * replicas, 190))], [636, fine(up(10 * replicas, 190))], 1]), [[60, 190], [636, 190], 1]],
      [['as shipped: the plan for a minute is what the minute before needed', 60, 72, RED, 'left'], ...[1, 2, 3, 4].map((replicas) => [String(replicas), 52, fine(up(10 * replicas, 190) + 4), DIM, 'right']), ...[0, 4, 8, 12, 16, 20].map((minute) => [String(minute), across(minute) + 12, 204, DIM, 'center'])]],
    'twenty four bars as high as their requests, four lines across and the ground line, and the numbers of the replicas and of every fourth minute');
  assert.deepEqual([bars(start, inLower).length, caps(start, inUpper).length, start.lines.filter((line) => line.places.length > 2).length, texts(start, panel).length, results(start).length], [0, 0, 0, 0, 0], 'no plan yet, and the lower chart waits for its step');
  const local = 0.6 + 1.05;
  const some = drawn(local);
  assert.deepEqual([scene(local).bars, bars(some, inUpper).length, bars(some, inUpper), bars(drawn(0.5), inUpper).length, drawn(0.5).lines.filter((line) => line.color === TRACK).length], [12, 12, bars(start, inUpper).slice(0, 12), 0, 5], 'the bars come one after another, from the first minute on, into a chart that stands');
  assert.deepEqual([CHART, UPPER, LOWER, minuteX(0), minuteX(24), requestY(0, 190), requestY(40, 190), requestY(99, 190), fine(requestY(31, 344)), fine(up(31, 344))], [{ left: 60, step: 24, high: 108, most: 40, bar: 20 }, { title: 72, base: 190, ticks: 204 }, { title: 226, base: 344, ticks: 358 }, 60, 636, 190, 82, 82, 260.3, 260.3]);
  assert.deepEqual(steps([3, 4], 60, 24, (count) => 100 - count), [[60, 97], [84, 97], [84, 96], [108, 96]], 'a line of steps is level for a minute, and then goes straight to the level of the next');
});

test('the plan is a thin line and the replicas that are ready a thick one; what no ready replica could take is red', () => {
  const plan = drawn(endOf('plan'));
  assert.deepEqual([stepLines(plan, DIM, 1, inUpper), stepLines(plan, RED, 2, inUpper).length, caps(plan, inUpper).length], [[stepped(trace.shipped.plan, 60, 24, 190)], 0, 0], 'the plan that shipped, minute by minute; the replicas that are ready wait for their step');
  assert.equal(stepLines(plan, DIM, 1, inUpper)[0].filter(([, y], index, all) => index > 0 && y !== all[index - 1][1]).length, 15, 'the line of the plan that shipped changes its level 15 times');
  const moment = beatOf('plan').start + 0.4 + 1.25;
  assert.deepEqual([scene(moment).shippedPlan, stepLines(drawn(moment), DIM, 1, inUpper)[0], stepLines(drawn(beatOf('plan').start + 0.2), DIM, 1, inUpper).length], [12, stepped(trace.shipped.plan.slice(0, 12), 60, 24, 190), 0], 'the plan is drawn from the left');
  const ready = drawn(endOf('ready'));
  const lost = trace.shipped.away.map((count, minute) => [minute, count]).filter(([, count]) => count > 0);
  assert.deepEqual([stepLines(ready, RED, 2, inUpper), caps(ready, inUpper), lost.map(([minute]) => minute), results(ready).map((entry) => [entry.text, entry.color])],
    [[stepped(trace.shipped.ready, 60, 24, 190)], lost.map(([minute, count]) => [across(minute) + 2, fine(up(data.loads[minute], 190)), fine(count * 2.7)]), [1, 3, 5, 7, 9, 12, 13, 15], [['as shipped: 9 starts, 49 of 529 requests turned away, 69 replica minutes', RED]]],
    'the thick line never rises above three replicas; in eight minutes the bar reaches higher, and that part of it is red');
  assert.ok(caps(ready, inUpper).every(([x, y, high]) => { const minute = (x - 2 - 60) / 24; return Math.abs(y + high - up(trace.shipped.ready[minute] * 10, 190)) < 0.002; }), 'a red part begins at the top of its bar and ends at the thick line');
  const partly = beatOf('ready').start + 0.4 + 1.25;
  assert.deepEqual([scene(partly).shippedReady, stepLines(drawn(partly), RED, 2, inUpper)[0].length, caps(drawn(partly), inUpper).length, results(drawn(partly)).length], [13, 26, 6, 0], 'the thick line is drawn from the left, and a red part comes with its minute');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([bars(rule, inLower), stepLines(rule, DIM, 1, inLower), stepLines(rule, GREEN, 2, inLower).length, caps(rule, inLower).length, texts(rule, (entry) => entry.y > 210 && entry.y < 376 && entry.x < 660).slice(0, 2), bars(drawn(endOf('ready')), inLower).length],
    [data.loads.map((load, minute) => [across(minute) + 2, fine(up(load, 344)), fine(load * 2.7)]), [stepped(trace.ruled.plan, 60, 24, 344)], 0, 0, [['with the rule: the plan is the most wanted in the last 5 minutes', 60, 226, GREEN, 'left'], ['1', 52, fine(up(10, 344) + 4), DIM, 'right']], 0],
    'the lower chart has the same bars, and the plan of the rule');
  assert.equal(stepLines(rule, DIM, 1, inLower)[0].filter(([, y], index, all) => index > 0 && y !== all[index - 1][1]).length, 2, 'the line of the plan of the rule changes its level twice');
  const held = drawn(endOf('held'));
  assert.deepEqual([stepLines(held, GREEN, 2, inLower), caps(held, inLower), results(held).map((entry) => [entry.text, entry.color])[1], stepLines(held, RED, 2, inLower).length],
    [[stepped(trace.ruled.ready, 60, 24, 344)], [[across(1) + 2, fine(up(31, 344)), fine(2.7)], [across(3) + 2, fine(up(33, 344)), fine(3 * 2.7)]], ['with the rule: 1 start, 4 of 529 requests turned away, 88 replica minutes', GREEN], 0],
    'the fourth replica is ready from minute 4, two minutes after the plan rises; only minutes 1 and 3 have a red part');
  assert.deepEqual([trace.ruled.plan.indexOf(4), trace.ruled.ready.indexOf(4), data.warmup], [2, 4, 2]);
});

test('the totals stand side by side, the quiet minutes are marked, and the practice variation has its own small chart', () => {
  const ready = drawn(endOf('ready'));
  assert.deepEqual([texts(ready, panel), texts(drawn(beatOf('ready').start + 3.0), panel).length],
    [[['starts', 764, 96, DIM, 'right'], ['away', 812, 96, DIM, 'right'], ['minutes', 872, 96, DIM, 'right'], ['as shipped', 668, 116, RED, 'left'], ['9', 764, 116, RED, 'right'], ['49', 812, 116, RED, 'right'], ['69', 872, 116, RED, 'right']], 0], 'the totals of what shipped come when its line is drawn');
  const held = drawn(endOf('held'));
  assert.deepEqual(texts(held, panel).slice(7), [['the rule', 668, 134, GREEN, 'left'], ['1', 764, 134, GREEN, 'right'], ['4', 812, 134, GREEN, 'right'], ['88', 872, 134, GREEN, 'right']], 'and those of the rule under them');
  const down = drawn(endOf('down'));
  assert.deepEqual([down.lines.filter((line) => line.color === GREEN && line.width === 1.5).map((line) => [line.from, line.to]), texts(down, (entry) => entry.color === GREEN && entry.align === 'center'), drawn(endOf('held')).lines.filter((line) => line.color === GREEN && line.width === 1.5).length],
    [[[[across(16) + 6, 262], [across(21) - 6, 262]], [[across(16) + 6, 258], [across(16) + 6, 266]], [[across(21) - 6, 258], [across(21) - 6, 266]]], [['5 quiet minutes', fine((across(16) + across(21)) / 2), 256, GREEN, 'center']], 0],
    'a line with two ends over minutes 16 to 20, after which the plan falls');
  assert.deepEqual([trace.wants.slice(16, 21), trace.wants[15], trace.ruled.plan.slice(20, 22)], [[2, 2, 2, 2, 2], 4, [4, 2]], 'those five minutes all want two replicas, and the minute before them wanted four');
  const practice = drawn(endOf('practice'));
  const night = data.practice.night;
  assert.deepEqual([texts(practice, (entry) => panel(entry) && entry.y > 210), practice.rects.filter((rect) => rect.x >= 668 && rect.y < 376).map((rect) => [rect.x, fine(rect.y), rect.w, fine(rect.h), rect.color]), stepLines(practice, DIM, 1, inLower, true), stepLines(practice, AMBER, 2, inLower, true),
    practice.lines.filter((line) => line.color === TRACK && line.from[0] >= 668).map((line) => [line.from, line.to]), results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[['practice: a floor of 1 replica', 668, 226, AMBER, 'left'], ['wanted: 2, 1, 0, 0, 0, 1, 2', 668, 244, DIM, 'left'], ['a floor: 2, 1, 1, 1, 1, 1, 2', 668, 262, AMBER, 'left']], night.map((load, minute) => [668 + 28 * minute + 2, fine(up(load, 344)), 24, fine(load * 2.7), TRACK]),
      [stepped([2, 1, 0, 0, 0, 1, 2], 668, 28, 344)], [stepped([2, 1, 1, 1, 1, 1, 2], 668, 28, 344)], [[[668, 344], [668 + 7 * 28, 344]]], ['practice: a minute without requests keeps 1 replica, where the plan fell to 0', AMBER]],
    'seven bars of a night, a thin line that falls to the ground in the three empty minutes, and a thick one that stays at one replica');
  const first = beatOf('practice').start + 1.2;
  assert.deepEqual([stepLines(drawn(first), DIM, 1, inLower, true).length, stepLines(drawn(first), AMBER, 2, inLower, true).length, texts(drawn(first), (entry) => panel(entry) && entry.color === AMBER).length, stepLines(drawn(endOf('down')), DIM, 1, inLower, true).length], [1, 0, 1, 0],
    'the night comes first, and its floor after it');
  assert.deepEqual([X_PANEL, TOTALS, NIGHT, X_PANEL + 7 * NIGHT.step < W, TOTALS.starts - 3 * 6.3 * 1.1 > X_PANEL + 10 * 6.3 * 1.1, TOTALS.paid - 7 * 6.3 * 1.1 > TOTALS.away], [668, { head: 96, shipped: 116, ruled: 134, starts: 764, away: 812, paid: 872 }, { step: 28, plain: 244, kept: 262 }, true, true, true]);
});

test('the steps come in order: the load, the plan that shipped, what it does, the plan of the rule, what that does, and the quiet minutes', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const count of [now.bars, now.shippedPlan, now.shippedReady, now.rulePlan, now.ruleReady]) assert.ok(Number.isInteger(count) && count >= 0 && count <= 24, where);
    if (now.bars > 0) assert.equal(now.grid, 1, where);
    if (now.shippedPlan > 0) assert.equal(now.bars, 24, where);
    if (now.shippedReady > 0) assert.equal(now.shippedPlan, 24, where);
    if (now.shippedTotals > 0) assert.equal(now.shippedReady, 24, where);
    if (now.shippedLine > 0) assert.equal(now.shippedTotals, 1, where);
    if (now.ruleChart > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rulePlan > 0) assert.equal(now.ruleChart, 1, where);
    if (now.ruleReady > 0) assert.equal(now.rulePlan, 24, where);
    if (now.ruleTotals > 0) assert.equal(now.ruleReady, 24, where);
    if (now.ruleLine > 0) assert.equal(now.ruleTotals, 1, where);
    if (now.quiet > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceChart > 0) assert.equal(now.quiet, 1, where);
    if (now.practiceFloor > 0) assert.equal(now.practiceChart, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceFloor, 1, where);
  }
  // At every moment the picture agrees with itself: a bar for every minute that has come, a line of steps as long
  // as the minutes drawn, a red part exactly where a drawn minute turned requests away, and each mark only with
  // its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([bars(picture, inUpper).length, bars(picture, inLower).length], [now.bars, now.ruleChart > 0 ? 24 : 0], where);
    const long = (lines) => (lines.length === 0 ? 0 : lines[0].length / 2);
    assert.deepEqual([long(stepLines(picture, DIM, 1, inUpper)), long(stepLines(picture, RED, 2, inUpper)), long(stepLines(picture, DIM, 1, inLower)), long(stepLines(picture, GREEN, 2, inLower))], [now.shippedPlan, now.shippedReady, now.rulePlan, now.ruleReady].map((count) => (count < 2 ? 0 : count)), where);
    assert.deepEqual([caps(picture, inUpper).length, caps(picture, inLower).length], [trace.shipped.away.slice(0, now.shippedReady).filter((count) => count > 0).length, trace.ruled.away.slice(0, now.ruleReady).filter((count) => count > 0).length], where);
    assert.equal(picture.lines.filter((line) => line.color === GREEN && line.width === 1.5).length, now.quiet > 0 ? 3 : 0, where);
    assert.deepEqual([stepLines(picture, DIM, 1, inLower, true).length, stepLines(picture, AMBER, 2, inLower, true).length], [now.practiceChart > 0 ? 1 : 0, now.practiceFloor > 0 ? 1 : 0], where);
    assert.equal(picture.written.filter(panel).filter((entry) => entry.y < 200).length, (now.shippedTotals > 0 ? 7 : 0) + (now.ruleTotals > 0 ? 4 : 0), where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('rule'))).map((entry) => entry.color), results(drawn(endOf('down'))).map((entry) => entry.color), results(drawn(endOf('plan'))).length], [[RED], [RED, GREEN], 0], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds both charts, the totals, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.grid, now.bars, now.shippedPlan, now.shippedReady, now.shippedTotals, now.shippedLine, now.ruleChart, now.rulePlan, now.ruleReady, now.ruleTotals, now.ruleLine, now.quiet, now.practiceChart, now.practiceFloor, now.practiceLine];
  assert.deepEqual(fields(end), [1, 24, 24, 24, 1, 1, 1, 24, 24, 1, 1, 1, 1, 1, 1]);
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
  for (const needs of ['fillRect', 'fillText', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['scale down only after the load has stayed low', 'a bar is the requests of a minute; the lines across mark what 1 to 4 replicas can answer', 'as shipped: 9 starts, 49 of 529 requests turned away, 69 replica minutes',
    'with the rule: 1 start, 4 of 529 requests turned away, 88 replica minutes', 'practice: a minute without requests keeps 1 replica, where the plan fell to 0', 'requests of a minute', 'turned away', 'the plan', 'ready, as shipped', 'ready, the rule', 'practice: a floor']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.lines.filter((line) => line.from[1] > 430).map((line) => [line.from, line.to, line.color, line.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 12, 10, TRACK], [203, 442, 12, 10, RED]], [[[314, 447], [332, 447], DIM, 1], [[411, 447], [429, 447], RED, 2], [[571, 447], [589, 447], GREEN, 2], [[717, 447], [735, 447], AMBER, 2]],
      [['requests of a minute', 48, DIM], ['turned away', 222, DIM], ['the plan', 340, DIM], ['ready, as shipped', 437, DIM], ['ready, the rule', 597, DIM], ['practice: a floor', 743, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 743 + 17 * 6.3 * 1.1 < W, X_PANEL + 30 * 6.3 * 1.1 < W], [[[28, 30, INK], [28, 50, DIM]], true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
