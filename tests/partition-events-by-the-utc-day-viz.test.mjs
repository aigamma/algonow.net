// The lesson animation must replay the real days: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dayShipped, moment, dayAt, partition, rowsOf, DAY_COLORS, MIDNIGHTS,
  X_ID, X_STAMP, X_SHIPPED, X_RULE, CHIP, xOf, rowY, W, H } from '../scenarios/partition-events-by-the-utc-day/visuals/utcDaysModel.js';

const at = (relative) => new URL(`../scenarios/partition-events-by-the-utc-day/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('events.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const EVENTS = data.events;
const STAMPS = Object.fromEntries(EVENTS);
const DAYS = { '2026-03-03': ['e01', 'e04', 'e03'], '2026-03-04': ['e05', 'e02', 'e06', 'e09', 'e12'], '2026-03-05': ['e07', 'e10'] };
const ORDER = ['e01', 'e04', 'e03', 'e05', 'e02', 'e06', 'e09', 'e12', 'e07', 'e10', 'e08', 'e11'];
const RED = '#e2606c', INK = '#e9edf6';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
// The day of a timestamp another way: the seconds from the start of 2026, counted from the digits of the text without any clock.
function dayBySeconds(stamp, hours = 0) {
  if (![20, 25].includes(stamp.length) || !stamp.startsWith('2026-') || stamp[10] !== 'T') return null;
  let offset = 0;
  if (stamp.slice(19) !== 'Z') offset = (stamp[19] === '-' ? -1 : 1) * (Number(stamp.slice(20, 22)) * 60 + Number(stamp.slice(23, 25))) * 60;
  const days = MONTH_DAYS.slice(0, Number(stamp.slice(5, 7)) - 1).reduce((sum, length) => sum + length, 0) + Number(stamp.slice(8, 10)) - 1;
  const seconds = days * 86400 + Number(stamp.slice(11, 13)) * 3600 + Number(stamp.slice(14, 16)) * 60 + Number(stamp.slice(17, 19)) - offset;
  let number = Math.floor((seconds + hours * 3600) / 86400);
  let month = 0;
  while (number >= MONTH_DAYS[month]) { number -= MONTH_DAYS[month]; month += 1; }
  return `2026-${String(month + 1).padStart(2, '0')}-${String(number + 1).padStart(2, '0')}`;
}
// A context that writes down the text, the rectangles, the circles, and the outlines that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const circles = [];
  const state = { globalAlpha: 1 };
  let path = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle });
      if (name === 'beginPath') path = [];
      if (name === 'arc') path.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const piece of path) circles.push({ ...piece, color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines, circles };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The box of a day in one column of one row: the color of the box, the text in it, and whether it has a red outline.
function chipAt(picture, x, place) {
  const box = picture.rects.find((rect) => rect.w === CHIP && near(rect.x, x) && near(rect.y, rowY(place) + 3));
  if (!box) return null;
  const text = picture.written.find((entry) => near(entry.x, x + CHIP / 2) && near(entry.y, rowY(place) + 15));
  const outline = picture.outlines.some((entry) => near(entry.x, x - 3) && near(entry.y, rowY(place)) && entry.color === RED);
  return [box.color, text.text, outline];
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(partition(EVENTS), [DAYS, [['e08', 'no offset'], ['e11', 'not a timestamp']]]);
  for (const [id, stamp] of EVENTS) {
    const [when, reason] = moment(stamp);
    if (when === null) assert.equal(dayBySeconds(stamp), null, `${id}: ${reason}`);
    else for (const hours of [0, 9, -5, 5.5]) assert.equal(dayAt(when, hours), dayBySeconds(stamp, hours), `${id} on a clock ${hours} hours ahead, counted in seconds`);
  }
  assert.deepEqual([moment('2026-03-04T00:00:00+01:00')[0] === moment('2026-03-03T23:00:00Z')[0], moment('2026-03-04T12:00:00'), moment('03/04/2026 14:00'), moment('')],
    [true, [null, 'no offset'], [null, 'not a timestamp'], [null, 'not a timestamp']], 'two texts for one moment, and two kinds of text that name none');
  assert.deepEqual(EVENTS.map(([, stamp]) => dayShipped(stamp)),
    ['2026-03-03', '2026-03-03', '2026-03-04', '2026-03-04', '2026-03-04', '2026-03-04', '2026-03-04', '2026-03-04', '2026-03-05', '2026-03-05', '03/04/2026', '2026-03-05']);
  assert.deepEqual(partition([['b', '2026-03-04T10:00:00Z'], ['a', '2026-03-04T11:00:00+01:00'], ['c', '2026-03-04T09:59:59Z']]), [{ '2026-03-04': ['c', 'a', 'b'] }, []], 'two events at one moment stand in the order of their ids');
  assert.deepEqual(partition(EVENTS, 9)[0], { '2026-03-04': ['e01', 'e04', 'e03', 'e05', 'e02', 'e06'], '2026-03-05': ['e09', 'e12', 'e07', 'e10'] });
  assert.deepEqual(rowsOf(trace).map((row) => row.id), ORDER, 'the rows: the events with a moment in the order of time, and then the two without');
  assert.deepEqual([EVENTS.length, EVENTS[11]], [12, ['e12', '2026-03-05T00:10:00+01:00']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'moments', 'shipped', 'rule', 'aside', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 events, each with its timestamp as a server wrote it', 'the 10 events with an offset stand in this order, across two midnights',
    'That makes 4 files, and 6 events are in another day than their moment',
    'By the day of the moment in UTC there are 3 files', '2 timestamps name no moment: one has no offset, and one is in another format',
    'As shipped: 4 files, one of them named 03/04/2026. By the day in UTC: 3 files, and 2 events set aside',
    'a clock 9 hours ahead of UTC. The 10 events fall into 2 days there, 6 and 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 events, with their timestamps as they were written', 'e02  2026-03-03T23:40:00-05:00   2026-03-03      03-04 04:40       2026-03-04',
    'e08  2026-03-04T12:00:00         2026-03-04      none              set aside: no offset', 'as shipped, 4 files:', '  03/04/2026  e11',
    'by the day in UTC, 3 files, each in the order of time:', '  2026-03-04  e05 e02 e06 e09 e12', 'set aside: 2; in another day than as shipped: 6']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the day on a clock that is 9 hours ahead of UTC', '  2026-03-04  e01 e04 e03 e05 e02 e06', '  2026-03-05  e09 e12 e07 e10', 'days: 2']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every event with a moment is a dot at its minute in UTC, in the color of its day, and the dots cross the midnights in order', () => {
  const end = drawn(timeline.duration);
  const base = Date.UTC(2026, 2, 3, 12, 0, 0);
  ORDER.slice(0, 10).forEach((id, place) => {
    const [when] = moment(STAMPS[id]);
    const dot = end.circles.find((circle) => circle.r === 6 && near(circle.y, rowY(place) + 11));
    assert.ok(dot && near(dot.x, xOf((when - base) / 60000)), `${id}: at its minute in UTC`);
    assert.equal(dot.color, DAY_COLORS[dayAt(when)], `${id}: in the color of its day in UTC`);
  });
  assert.equal(end.circles.filter((circle) => circle.r === 6 && circle.y < 400).length, 10, 'the two events without a moment have no dot');
  const xs = ORDER.slice(0, 10).map((id, place) => end.circles.find((circle) => near(circle.y, rowY(place) + 11)).x);
  assert.ok(xs.every((x, index) => index === 0 || x >= xs[index - 1]), 'down the rows, the dots run to the right: the order of time');
  // A dot is left of a midnight exactly when its day is before that midnight.
  const lines = end.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 100).map((rect) => rect.x);
  assert.deepEqual(lines, MIDNIGHTS.map((minute) => xOf(minute)));
  ORDER.slice(0, 10).forEach((id, place) => {
    const day = dayAt(moment(STAMPS[id])[0]);
    assert.equal(xs[place] < lines[0], day === '2026-03-03', `${id}: before the first midnight only on the third`);
    assert.equal(xs[place] >= lines[1], day === '2026-03-05', `${id}: after the second midnight only on the fifth`);
  });
});

test('beside every row stand the day as shipped and the day in UTC, with a red outline where the two differ', () => {
  const end = drawn(timeline.duration);
  ORDER.forEach((id, place) => {
    const stamp = STAMPS[id];
    const [when, reason] = moment(stamp);
    const shippedDay = dayShipped(stamp);
    const isDay = shippedDay.startsWith('2026-');
    assert.deepEqual(chipAt(end, X_SHIPPED, place), [isDay ? DAY_COLORS[shippedDay] : RED, isDay ? shippedDay.slice(5) : shippedDay, when !== null && dayAt(when) !== shippedDay], `${id}: as shipped`);
    if (when !== null) assert.deepEqual(chipAt(end, X_RULE, place), [DAY_COLORS[dayAt(when)], dayAt(when).slice(5), false], `${id}: its day in UTC`);
    else {
      assert.equal(chipAt(end, X_RULE, place), null);
      assert.ok(end.written.some((entry) => entry.text === reason && near(entry.x, X_RULE) && near(entry.y, rowY(place) + 15)), `${id}: its reason`);
    }
    assert.ok(end.written.some((entry) => entry.text === stamp && near(entry.x, X_STAMP)) && end.written.some((entry) => entry.text === id && near(entry.x, X_ID)), `${id}: named with its timestamp`);
  });
  assert.equal(end.outlines.filter((entry) => entry.color === RED && entry.y < 400).length, 6, 'six events are filed under another day than their moment');
});

test('the steps come in order: the moments, then the day as shipped, then the day in UTC, then the events set aside', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.dots > 0) assert.ok(near(now.listed, 12), where);
    if (now.shippedRows > 0) assert.ok(near(now.dots, 10), `every moment is shown before a day is written ${where}`);
    if (now.ruleRows > 0) assert.ok(near(now.shippedRows, 12), where);
    if (now.asideRows > 0) assert.ok(near(now.ruleRows, 10), where);
    if (now.shippedLine > 0) assert.equal(now.asideRows, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(chipAt(shipped, X_SHIPPED, 0) && chipAt(shipped, X_RULE, 0) === null, 'the day in UTC is not written while what shipped is told');
  assert.ok(!shipped.written.some((entry) => entry.text === 'no offset'), 'and no reason yet');
  const early = drawn(endOf('intro'));
  assert.equal(early.circles.filter((circle) => circle.y < 400).length, 0, 'at first there are only the timestamps');
});

test('the final scene holds every row, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.dots, end.shippedRows, end.ruleRows, end.asideRows, end.shippedLine, end.ruleLine, end.practiceLine, end.timed, end.moved], [12, 10, 12, 10, 1, 1, 1, 1, 10, 6]);
  assert.deepEqual([end.days, end.aside, Object.keys(end.shipped)], [DAYS, [['e08', 'no offset'], ['e11', 'not a timestamp']], ['03/04/2026', '2026-03-03', '2026-03-04', '2026-03-05']]);
  assert.deepEqual(end.practice, { hours: 9, days: { '2026-03-04': ['e01', 'e04', 'e03', 'e05', 'e02', 'e06'], '2026-03-05': ['e09', 'e12', 'e07', 'e10'] } });
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, now.dots, now.shippedRows, now.ruleRows, now.asideRows, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve events on the clock of UTC, and the day that each way files them under', 'timestamp as written', 'as shipped', 'day in UTC', '3 March', '4 March', '5 March', 'midnight',
    'as shipped, by the first ten characters: 4 files, and 6 events in another day than their moment',
    'by the day of the moment in UTC: 3 files, each in the order of time, and 2 events set aside',
    'practice: on a clock 9 hours ahead of UTC the same events fall into 2 days, 6 and 4',
    'the moment of an event, in the color of its day in UTC', 'filed under another day than its moment', 'no offset', 'not a timestamp']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === 'midnight').length, 2);
});
