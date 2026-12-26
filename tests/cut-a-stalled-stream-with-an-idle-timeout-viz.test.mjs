// The lesson animation must replay the real waits: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, totalOnly, ended, withIdle, lastTaken, longestPause, rowY, secondX,
  X_NAME, X0, PX, X_SHIPPED, X_RULED, ROW_TOP, ROW, BAR, UP, DOWN, NOTE, W, H } from '../scenarios/cut-a-stalled-stream-with-an-idle-timeout/visuals/idleTimeoutModel.js';

const at = (relative) => new URL(`../scenarios/cut-a-stalled-stream-with-an-idle-timeout/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('streams.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const STREAMS = data.streams;
const NAMES = STREAMS.map(([name]) => name);
const TOTAL = data.total;
const IDLE = data.idle;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
// A client played tick by tick, in tenths of a second: it takes the chunks that have arrived, and stops when the end
// marker has come with the last chunk, when it has been silent for longer than the limit that holds, or when the
// total limit is over.
function played(times, done, total, idle = null, first = null) {
  const tenths = times.map((time) => Math.round(time * 10));
  const end = Math.round(total * 10);
  let taken = 0;
  let last = 0;
  for (let now = 0; now <= end; now += 1) {
    while (taken < tenths.length && tenths[taken] === now) { taken += 1; last = now; }
    if (done && taken === tenths.length && (tenths.length === 0 || tenths[tenths.length - 1] <= now)) return ['finished', last / 10];
    if (idle !== null) {
      const limit = Math.round((first !== null && taken === 0 ? first : idle) * 10);
      if (now - last >= limit && last + limit <= end && !(taken < tenths.length && tenths[taken] === last + limit)) return ['stalled', (last + limit) / 10];
    }
  }
  return ['timed out', total];
}
// Seeded streams with times in whole tenths of a second: healthy ones, with a pause now and then, and broken ones.
function streamsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => {
    let tenth = next(6) === 0 ? 50 + next(250) : 2 + next(30);
    const times = [];
    for (let chunk = next(40); chunk > 0; chunk -= 1) { times.push(tenth / 10); tenth += next(25) === 0 ? 20 + next(150) : 1 + next(8); }
    return [times, next(5) !== 0];
  });
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture, by the row of the stream and in seconds on its line.
const rowOf = (y) => Math.round((y - ROW_TOP) / ROW);
const onRow = (y) => near((y - ROW_TOP) / ROW, rowOf(y)) && rowOf(y) >= 0 && rowOf(y) < STREAMS.length;
const toSecond = (x) => tidy((x - X0) / PX);
const byRow = (one, other) => one[0] - other[0] || one[1] - other[1];
const namesOf = (picture) => picture.written.filter((entry) => entry.x === X_NAME && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const ticksOf = (picture) => picture.rects.filter((rect) => rect.w === 1 && rect.h === 9 && onRow(rect.y + 8)).map((rect) => [rowOf(rect.y + 8), toSecond(rect.x + 0.5), rect.color]).sort(byRow);
// The pieces of the wait of one way: [row, from second, to second, color], as shipped above the line (way 0) and by the rule under it (way 1).
const piecesOf = (picture, way) => picture.rects.filter((rect) => rect.h === BAR && rect.w > 0 && onRow(way === 0 ? rect.y + UP : rect.y - DOWN) && rect.y < 440).map((rect) => [rowOf(way === 0 ? rect.y + UP : rect.y - DOWN), toSecond(rect.x), toSecond(rect.x + rect.w), rect.color]).sort(byRow);
const stopsOf = (picture, way) => picture.rects.filter((rect) => rect.w === 2 && rect.h === BAR + 6 && onRow(way === 0 ? rect.y + 3 + UP : rect.y + 3 - DOWN)).map((rect) => [rowOf(way === 0 ? rect.y + 3 + UP : rect.y + 3 - DOWN), toSecond(rect.x + 1), rect.color]).sort(byRow);
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const notesOf = (picture) => picture.written.filter((entry) => entry.x === secondX(0) && onRow(entry.y - NOTE) && entry.text.startsWith('longest pause')).map((entry) => [rowOf(entry.y - NOTE), entry.text, tidy(entry.alpha)]).sort(byRow);
const SHIPPED = [['finished', 1], ['finished', 90], ['finished', 9.5], ['timed out', 120], ['timed out', 120]];
const RULED = [['finished', 1], ['finished', 90], ['finished', 9.5], ['stalled', 11.4], ['stalled', 10]];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.shipped), trace.rows.map((row) => row.ruled), trace.waitedShipped, trace.waitedRuled], [SHIPPED, RULED, 340.5, 121.9]);
  assert.deepEqual(trace.practice, { idle: 5, first: 30, rows: [['quick', 'finished', 0.8], ['thinks first', 'finished', 23.2], ['stalls after thinking', 'stalled', 23.5], ['never starts', 'stalled', 30]],
    shipped: [['quick', 'finished', 0.8], ['thinks first', 'stalled', 5], ['stalls after thinking', 'stalled', 5], ['never starts', 'stalled', 5]] });
  for (const [times, done] of [...STREAMS.map(([, times, done]) => [times, done]), ...streamsOf(61, 600)]) {
    assert.deepEqual(totalOnly(times, done, TOTAL), played(times, done, TOTAL), JSON.stringify(times));
    for (const idle of [2, 5, 10, 30]) assert.deepEqual(withIdle(times, done, TOTAL, idle), played(times, done, TOTAL, idle), `${JSON.stringify(times)} with an idle limit of ${idle}`);
    for (const [idle, first] of [[5, 30], [2, 10], [10, 2]]) assert.deepEqual(withIdle(times, done, TOTAL, idle, first), played(times, done, TOTAL, idle, first), `${JSON.stringify(times)} with ${first} for the first chunk`);
  }
  assert.deepEqual([ended(1.4, 10, 120), ended(115, 10, 120), ended(110, 10, 120), ended(0, 10, 5), withIdle([10], true, 120, 10), withIdle([10.1], true, 120, 10), withIdle([1, 11, 21.1], true, 120, 10), withIdle([], true, 120, 10), totalOnly([], true, 120), totalOnly([130], true, 120)],
    [['stalled', 11.4], ['timed out', 120], ['stalled', 120], ['timed out', 5], ['finished', 10], ['stalled', 10], ['stalled', 21], ['finished', 0], ['finished', 0], ['timed out', 120]], 'a chunk exactly at the limit is taken, and the limit that comes first ends the wait');
  assert.deepEqual([withIdle([22, 22.4], true, 120, 5, 30), withIdle([], false, 120, 5, 30), withIdle([2, 20], true, 120, 5, 30), withIdle([1, 9], true, 120, 10, 2), withIdle([3, 9], true, 120, 10, 2)], [['finished', 22.4], ['stalled', 30], ['stalled', 7], ['finished', 9], ['stalled', 2]]);
  assert.deepEqual([STREAMS.map(([, times]) => longestPause(times)), lastTaken([0.5, 1, 1.4], 11.4), lastTaken([0.5, 12.5, 13], 10.5), lastTaken([], 10), lastTaken([22, 22.4], 5)], [[0.4, 9, 8, 0.5, null], 1.4, 0.5, 0, 0]);
  assert.deepEqual([NAMES, STREAMS.map(([, times]) => times.length), STREAMS.map(([, , done]) => done), TOTAL, IDLE], [['short answer', 'long answer', 'slow start', 'stalled', 'never started'], [4, 11, 4, 3, 0], [true, true, true, false, false], 120, 10], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['streams', 'shipped', 'idle', 'ruled', 'pauses', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['5 streams of chunks on a line of 120 seconds. 3 of them end with their end marker; 2 are broken: one stops after 3 chunks, and one never starts', 'The 2 broken streams are waited for to the last second: 120.0 seconds each',
    'the stream may be silent for 10 seconds, counted from the start or from the last chunk. Whichever limit comes first ends the wait', 'cut after 10 seconds of silence: at second 11.4 and at second 10.0. The 3 healthy streams end as before',
    'the longest pause of the 3 is 9.0 seconds, in the long answer', 'Seconds of waiting in all: 340.5 as shipped, and 121.9 by the rule. The long answer still gets its 90.0 seconds',
    'With 30 seconds for the first chunk and 5 after it, the stream called thinks first finishes at 23.2, where one limit cut it at 5.0']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['5 streams, a total limit of 120 seconds, and an idle limit of 10 seconds', 'long answer    11      finished at 90.0      finished at 90.0', 'stalled        3       timed out at 120.0    stalled at 11.4', 'never started  0       timed out at 120.0    stalled at 10.0',
    'as shipped: 340.5 seconds of waiting in all', 'by the rule: 121.9 seconds of waiting in all']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4 streams, an idle limit of 5 seconds, and 30 seconds for the first chunk', 'thinks first           4       finished at 23.2', 'never starts           0       stalled at 30.0']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every stream is a line of 120 seconds with a tick at the second of each chunk', () => {
  const start = drawn(endOf('streams'));
  assert.deepEqual(namesOf(start), NAMES.map((name, row) => [row, name, INK]));
  assert.deepEqual(ticksOf(start), STREAMS.flatMap(([, times], row) => times.map((time) => [row, time, INK])), 'a tick for each of the 22 chunks, at its second');
  assert.deepEqual(start.rects.filter((rect) => rect.h === 1 && rect.x === X0 && near(rect.w, TOTAL * PX)).map((rect) => [rowOf(rect.y + 4), rect.color]), NAMES.map((name, row) => [row, TRACK]), 'a line of 120 seconds for each stream');
  assert.deepEqual([piecesOf(start, 0).length, piecesOf(start, 1).length, columnOf(start, X_SHIPPED).length, columnOf(start, X_RULED).length], [0, 0, 0, 0], 'no wait is drawn yet');
  assert.deepEqual(namesOf(drawn(beatOf('streams').start + 0.4 + 1.3)).map(([row]) => row), [0, 1, 2], 'the streams come in from the top');
  assert.deepEqual(start.written.filter((entry) => entry.align === 'center' && entry.y === rowY(4) + 40).map((entry) => [entry.text, entry.x]), [0, 30, 60, 90, 120].map((second) => [String(second), secondX(second)]), 'the seconds under the lines');
  assert.ok(secondX(0) === X0 && near(secondX(TOTAL), X0 + TOTAL * PX) && secondX(TOTAL) + 14 < X_SHIPPED && X_NAME + 13 * 6.3 * 1.1 + 8 < X0 && X_SHIPPED + 18 * 6.3 * 1.1 + 12 < X_RULED && X_RULED + 16 * 6.3 * 1.1 + 12 < W
    && ROW > UP + DOWN + BAR + NOTE - 8 && rowY(4) + 40 + 12 < 386 - 12 && UP > 9 && rowY(1) - UP > rowY(0) + NOTE + 2, 'the names, the lines, and the two columns do not touch, and a note stands clear of the bar of the next row');
});

test('as shipped the wait runs to the end marker, or in red through the silence to second 120', () => {
  const end = drawn(endOf('shipped'));
  assert.deepEqual(piecesOf(end, 0), [[0, 0, 1, DIM], [1, 0, 90, DIM], [2, 0, 9.5, DIM], [3, 0, 1.4, DIM], [3, 1.4, 120, RED], [4, 0, 120, RED]], 'grey up to the last chunk, and red for the silence of the two broken streams: 118.6 and 120 seconds');
  assert.deepEqual(stopsOf(end, 0), [[0, 1, DIM], [1, 90, DIM], [2, 9.5, DIM], [3, 120, RED], [4, 120, RED]], 'a mark at the second at which each wait ends');
  assert.deepEqual(columnOf(end, X_SHIPPED), [[0, 'finished at 1.0', DIM], [1, 'finished at 90.0', DIM], [2, 'finished at 9.5', DIM], [3, 'timed out at 120.0', RED], [4, 'timed out at 120.0', RED]]);
  assert.deepEqual([piecesOf(end, 1).length, columnOf(end, X_RULED).length], [0, 0], 'the rule comes later');
  const half = beatOf('shipped').start + 0.4 + 1.5;
  assert.ok(near(scene(half).clockShipped, 60));
  assert.deepEqual([piecesOf(drawn(half), 0), stopsOf(drawn(half), 0).map(([row]) => row), columnOf(drawn(half), X_SHIPPED).map(([row]) => row)], [[[0, 0, 1, DIM], [1, 0, 60, DIM], [2, 0, 9.5, DIM], [3, 0, 1.4, DIM], [3, 1.4, 60, RED], [4, 0, 60, RED]], [0, 2], [0, 2]],
    'at second 60 the short answer and the slow start have ended, the long answer is still coming, and the two broken streams are still waited for');
  assert.ok(end.written.some((entry) => entry.text === 'as shipped' && entry.x === X_SHIPPED && entry.y === 84 && entry.color === RED) && end.written.some((entry) => entry.text === 'by the rule' && entry.x === X_RULED && entry.y === 84 && entry.color === GREEN));
});

test('by the rule the broken streams are cut after a green piece of ten seconds, and the healthy ones end as before', () => {
  const limit = drawn(endOf('idle'));
  assert.deepEqual(limit.rects.filter((rect) => rect.y === 80 && rect.h === 2).map((rect) => [toSecond(rect.x), toSecond(rect.x + rect.w), rect.color]), [[0, IDLE, GREEN]], 'the idle limit as a length of 10 seconds');
  assert.ok(limit.written.some((entry) => entry.text === 'the idle limit: 10 seconds' && entry.color === GREEN && entry.y === 84 && entry.x === secondX(IDLE) + 8));
  assert.equal(piecesOf(limit, 1).length, 0);
  const end = drawn(endOf('ruled'));
  assert.deepEqual(piecesOf(end, 1), [[0, 0, 1, DIM], [1, 0, 90, DIM], [2, 0, 9.5, DIM], [3, 0, 1.4, DIM], [3, 1.4, 11.4, GREEN], [4, 0, 10, GREEN]], 'the same grey waits, and a green piece of 10 seconds for each broken stream');
  assert.deepEqual(piecesOf(end, 1).filter(([, , , color]) => color === GREEN).map(([, from, to]) => tidy(to - from)), [IDLE, IDLE]);
  assert.deepEqual(stopsOf(end, 1), [[0, 1, DIM], [1, 90, DIM], [2, 9.5, DIM], [3, 11.4, GREEN], [4, 10, GREEN]]);
  assert.deepEqual(columnOf(end, X_RULED), [[0, 'finished at 1.0', GREEN], [1, 'finished at 90.0', GREEN], [2, 'finished at 9.5', GREEN], [3, 'stalled at 11.4', GREEN], [4, 'stalled at 10.0', GREEN]]);
  assert.deepEqual(piecesOf(end, 0), piecesOf(drawn(endOf('shipped')), 0), 'the waits as shipped stay above the lines');
  const early = beatOf('ruled').start + 0.4 + 0.2;
  assert.ok(near(scene(early).clockRuled, 8));
  assert.deepEqual([piecesOf(drawn(early), 1), columnOf(drawn(early), X_RULED).map(([row]) => row)], [[[0, 0, 1, DIM], [1, 0, 8, DIM], [2, 0, 8, DIM], [3, 0, 1.4, DIM], [3, 1.4, 8, GREEN], [4, 0, 8, GREEN]], [0]],
    'at second 8 the broken streams have been silent for less than the limit, and are not cut yet');
  const notes = drawn(endOf('pauses'));
  assert.deepEqual(notesOf(notes), [[0, 'longest pause: 0.4 seconds', 1], [1, 'longest pause: 9.0 seconds', 1], [2, 'longest pause: 8.0 seconds', 1]], 'the longest pause of each healthy stream, all under the limit of 10');
  assert.equal(notesOf(end).length, 0);
});

test('the steps come in order: the streams, the wait as shipped, the idle limit, the wait by the rule, the pauses, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.rows >= 0 && now.rows <= 5 + 1e-9 && now.clockShipped <= TOTAL + 1e-9 && now.clockRuled <= TOTAL + 1e-9, where);
    if (now.clockShipped > 0) assert.ok(near(now.rows, 5), where);
    if (now.limit > 0) assert.ok(near(now.clockShipped, TOTAL), where);
    if (now.clockRuled > 0) assert.equal(now.limit, 1, where);
    if (now.pauses > 0) assert.ok(near(now.clockRuled, TOTAL), where);
    if (now.shippedLine > 0) assert.equal(now.pauses, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A wait is never drawn past its clock, and an outcome is written only when its wait is over.
  for (let t = beatOf('shipped').start; t <= endOf('ruled'); t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    for (const [way, clock, column] of [[0, now.clockShipped, X_SHIPPED], [1, now.clockRuled, X_RULED]]) {
      for (const [row, from, to] of piecesOf(picture, way)) assert.ok(to <= clock + 1e-6 && to <= trace.rows[row][way === 0 ? 'shipped' : 'ruled'][1] + 1e-6, `at ${t.toFixed(1)}`);
      for (const [row] of columnOf(picture, column)) assert.ok(clock >= trace.rows[row][way === 0 ? 'shipped' : 'ruled'][1] - 1e-6, `at ${t.toFixed(1)}`);
    }
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds both waits of every stream and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.clockShipped, end.limit, end.clockRuled, end.pauses, end.shippedLine, end.ruleLine, end.practiceLine], [5, 120, 1, 120, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.clockShipped, now.limit, now.clockRuled, now.pauses, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['how long does the client wait for a stream: for the whole answer, and for the next chunk?', 'a tick is a chunk; the bar above a line is the wait as shipped, and the bar under it the wait by the rule',
    'as shipped: 340.5 seconds of waiting in all; a broken stream is waited for to the total limit of 120 seconds', 'by the rule: 121.9 seconds of waiting in all; a broken stream is cut after 10 seconds of silence',
    'practice: 30 seconds for the first chunk and 5 after it: thinks first finished at 23.2, and not stalled at 5.0', 'the wait up to the last chunk', 'silence after it, as shipped', 'silence after it, by the rule', 'seconds', 'the idle limit: 10 seconds']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, 386], [GREEN, X_NAME, 404], [AMBER, X_NAME, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual(key.rects.filter((rect) => rect.y === 445).map((rect) => [rect.color, rect.w, rect.h]), [[DIM, 18, BAR], [RED, 18, BAR], [GREEN, 18, BAR]], 'the key has the three kinds of waiting');
  assert.deepEqual([piecesOf(key, 0).length, piecesOf(key, 1).length, stopsOf(key, 0).length, stopsOf(key, 1).length, ticksOf(key).length, notesOf(key).length], [6, 6, 5, 5, 22, 3]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
