// The lesson animation must replay the real days: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dayShipped, moment, dayAt, partition, rowsOf, DAY_COLORS, MIDNIGHTS,
  X_ID, X_STAMP, X_SHIPPED, X_RULE, CHIP, xOf, rowY, W, H, DROP, CLOSE_IN, COME, GLIDE } from '../scenarios/partition-events-by-the-utc-day/visuals/utcDaysModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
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

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
const ROWS = rowsOf(trace);
const AXIS = '#3a4560';
// A line of text of the results rises in, and the reasons set aside, in this many seconds; an outline closes in in 0.3.
const LINE = 0.5, REASONS = 0.8, CLOSE = 0.3;
// The minute that the text of a timestamp names before its offset, counted from noon on the third of March in its
// digits alone; and the day under a point of the clock, by the two midnights, 720 and 2160 minutes after that noon.
const writtenMinute = (stamp) => (Number(stamp.slice(8, 10)) - 3) * 1440 + Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16)) - 720;
const dayUnder = (x) => (x < xOf(720) ? '2026-03-03' : (x < xOf(2160) ? '2026-03-04' : '2026-03-05'));
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds; with `fades`, it fades
// in as it comes, and without, it is drawn in full from the first moment. Gives when it came.
const runs = (items, key, from, to, what, soon, fades = true) => {
  const values = items.map(([, item]) => item[key]);
  assert.ok(values.length > 0, `${what} is drawn`);
  const forward = to >= from ? values : values.map((value) => -value);
  oneWay(forward, what);
  assert.ok(howMany(values) >= 5 && within(values[0], from, 1) && within(values.at(-1), to), `${what} runs from ${from} to ${to}`);
  smooth(forward, what);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds to come into its place`);
  const alphas = items.map(([, item]) => item.alpha);
  if (fades) {
    oneWay(alphas, `${what}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  } else assert.ok(alphas.every((alpha) => alpha === 1), `${what} is drawn in full from the first moment`);
  return items[0][0];
};
// A part that drops DROP px into its place at y (or, with `below`, rises into it from under it) in `soon` seconds.
const settles = (items, y, what, below = false, soon = COME, fades = true) => runs(items, 'y', y + (below ? DROP : -DROP), y, what, soon, fades);
// A text that stands at x, anywhere from DROP px above y (or, with `below`, under it) to y.
const textAt = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// The dot of the row at `place`: its centre, anywhere from DROP px above the middle of its row to it.
const dotOf = (place) => (picture) => {
  const item = picture.paths.find((one) => one.kind === 'fill' && one.alpha > 0 && within(one.box[2] - one.box[0], 12, 1e-6) && (one.box[1] + one.box[3]) / 2 <= rowY(place) + 11 + 1e-6
    && (one.box[1] + one.box[3]) / 2 >= rowY(place) + 11 - DROP - 1e-6);
  return item && { x: (item.box[0] + item.box[2]) / 2, y: (item.box[1] + item.box[3]) / 2, alpha: item.alpha, color: item.color };
};
// The box of a day in the column at x on the row at `place`, anywhere from DROP px above its place to it; and its outline.
const dayBox = (x, place) => (picture) => picture.rects.find((item) => item.alpha > 0 && item.w === CHIP && item.x === x && item.y <= rowY(place) + 3 && item.y >= rowY(place) + 3 - DROP);
const outlineOf = (place) => (picture) => picture.strokes.find((item) => item.color === RED && item.alpha > 0 && within(item.x + item.w / 2, X_SHIPPED + CHIP / 2, 1e-6) && within(item.y + item.h / 2, rowY(place) + 11, 1e-6));
const differs = (row) => row.day !== null && row.day !== row.shipped;

test('in motion the rows rise in one after another from 0.4, 0.15 seconds apart, the id and the timestamp together', () => {
  const moments = momentsIn(beatOf('intro'));
  ROWS.forEach((row, place) => {
    const y = rowY(place) + 15;
    const came = settles(track(moments, textAt(row.stamp, X_STAMP, y, true)), y, `the timestamp of ${row.id}`, true);
    assert.ok(within(came, when('intro', 0.4 + 0.15 * place), 0.03), `${row.id} at its turn`);
    assert.ok(within(settles(track(moments, textAt(row.id, X_ID, y, true)), y, `the id ${row.id}`, true), came), 'its id with it');
  });
  assert.equal(moments.at(-1)[1].paths.filter((item) => item.box[1] < 400).length, 0, 'no dot yet');
});

test('in motion the clock grows from 0.6: the two midnights grow down, its line grows to the right, and the names of the days and the midnights rise in', () => {
  const moments = momentsIn(beatOf('moments'));
  for (const minute of [720, 2160]) {
    const line = (picture) => picture.rects.find((item) => item.alpha > 0 && item.w === 1 && item.color === INK && within(item.x, xOf(minute), 1e-6) && item.y === 80);
    assert.ok(within(runs(track(moments, line), 'h', 0, rowY(10) - 84 + 8, `the midnight at ${minute}`, COME, false), when('moments', 0.6), 0.03), 'from 0.6');
    assert.ok(within(settles(track(moments, textAt('midnight', xOf(minute), rowY(10) + 18, true)), rowY(10) + 18, `the word midnight at ${minute}`, true), when('moments', 0.6), 0.03));
  }
  const axis = (picture) => picture.rects.find((item) => item.alpha > 0 && item.h === 1 && item.color === AXIS && item.x === 250 && item.y === rowY(10) + 4);
  assert.ok(within(runs(track(moments, axis), 'w', 0, 370, 'the line of the clock', COME, false), when('moments', 0.6), 0.03));
  const edges = [360, 720, 2160, 2520];
  ['3 March', '4 March', '5 March'].forEach((name, k) => assert.ok(within(settles(track(moments, textAt(name, (xOf(edges[k]) + xOf(edges[k + 1])) / 2, 70, true)), 70, name, true), when('moments', 0.6), 0.03), name));
});

test('in motion each dot drops in at the time its text names, 0.22 seconds apart from 0.6, and then glides in 0.6 seconds by its offset to its moment in UTC, in the color of the day under it: the six filed under another day cross a midnight and change color once', () => {
  const moments = momentsIn(beatOf('moments'));
  const crossing = [];
  ROWS.slice(0, 10).forEach((row, place) => {
    const items = track(moments, dotOf(place));
    const turn = when('moments', 0.6 + 0.22 * place), written = xOf(writtenMinute(row.stamp)), utc = xOf(row.minute);
    assert.ok(within(settles(items, rowY(place) + 11, `the dot of ${row.id}`), turn, 0.03), `${row.id} at its turn`);
    assert.ok(items.filter(([t]) => t < turn + COME - 1e-6).every(([, item]) => within(item.x, written, 1e-6)), `${row.id} drops in at the time as written`);
    if (writtenMinute(row.stamp) === row.minute) assert.ok(items.every(([, item]) => within(item.x, utc, 1e-6)), `${row.id}: its text names its moment in UTC, and it stays`);
    else runs(items.filter(([t]) => t >= turn + COME - 1e-6), 'x', written, utc, `the dot of ${row.id}, gliding by its offset`, GLIDE, false);
    items.forEach(([t, item]) => assert.equal(item.color, DAY_COLORS[dayUnder(item.x)], `${row.id} at ${t.toFixed(2)}: the color of the day under it`));
    const colors = items.map(([, item]) => item.color).filter((color, k, list) => k === 0 || color !== list[k - 1]);
    assert.deepEqual(colors, differs(row) ? [DAY_COLORS[row.shipped], DAY_COLORS[row.day]] : [DAY_COLORS[row.day]], `${row.id}: from the color of the day as written to the color of its day in UTC`);
    if (differs(row)) crossing.push(row.id);
  });
  assert.deepEqual(crossing, ['e04', 'e03', 'e02', 'e09', 'e12', 'e07'], 'the six that are filed under another day');
  assert.deepEqual(ROWS.slice(0, 10).map((row) => writtenMinute(row.stamp) - row.minute), [60, 540, 60, 0, -300, 60, 540, 60, -300, 0], 'the offsets, in minutes');
});

test('in motion each day as shipped drops into its box at its turn, 2.2 / 12 seconds apart from 0.6, and the red outline of each of the six closes in from 6 px out in 0.3 seconds once its box is there', () => {
  const moments = momentsIn(beatOf('shipped'));
  ROWS.forEach((row, place) => {
    const turn = when('shipped', 0.6 + 2.2 * place / 12);
    assert.ok(within(settles(track(moments, dayBox(X_SHIPPED, place)), rowY(place) + 3, `the box of ${row.id} as shipped`), turn, 0.03), `${row.id} at its turn`);
    const text = row.shipped.startsWith('2026-') ? row.shipped.slice(5) : row.shipped;
    assert.ok(within(settles(track(moments, textAt(text, X_SHIPPED + CHIP / 2, rowY(place) + 15)), rowY(place) + 15, `the day of ${row.id} as shipped`), turn, 0.03), 'its day with it');
    const outline = track(moments, outlineOf(place));
    if (!differs(row)) { assert.equal(outline.length, 0, `no outline on ${row.id}`); return; }
    assert.ok(within(runs(outline, 'w', CHIP + 6 + 2 * CLOSE_IN, CHIP + 6, `the outline of ${row.id}`, CLOSE, false), turn + COME, 0.03), `the outline of ${row.id} once its box is there`);
    assert.ok(outline.every(([, item]) => within(item.h - item.w, 22 - CHIP - 6, 1e-6)), `the outline of ${row.id} closes in on every side alike`);
  });
  // No outline rides down with its box: every red outline of the step is drawn in full around the middle of a row
  // whose days differ, so it comes only once its box is there.
  for (const [t, picture] of moments) {
    const red = picture.strokes.filter((item) => item.color === RED && item.alpha > 0 && item.y < 400);
    assert.ok(red.every((item) => item.alpha === 1 && ROWS.some((row, place) => differs(row) && within(item.y + item.h / 2, rowY(place) + 11, 1e-6))), `an outline only around a box that is there, at ${t.toFixed(2)}`);
  }
});

test('in motion each day in UTC drops into its box at its turn, 0.2 seconds apart from 0.6, with no outline', () => {
  const moments = momentsIn(beatOf('rule'));
  ROWS.slice(0, 10).forEach((row, place) => {
    const turn = when('rule', 0.6 + 0.2 * place);
    assert.ok(within(settles(track(moments, dayBox(X_RULE, place)), rowY(place) + 3, `the box of ${row.id} in UTC`), turn, 0.03), `${row.id} at its turn`);
    assert.ok(within(settles(track(moments, textAt(row.day.slice(5), X_RULE + CHIP / 2, rowY(place) + 15)), rowY(place) + 15, `the day of ${row.id} in UTC`), turn, 0.03), 'its day with it');
  });
  assert.ok(moments.every(([, picture]) => picture.strokes.filter((item) => item.y < 400).length === 6), 'the outlines are the six as shipped, and they stand');
});

test('in motion the two reasons rise in together, and the lines of the results and the practice rise in one after another', () => {
  const aside = momentsIn(beatOf('aside')), totals = momentsIn(beatOf('totals')), practice = momentsIn(beatOf('practice'));
  ['no offset', 'not a timestamp'].forEach((reason, k) => assert.ok(within(settles(track(aside, textAt(reason, X_RULE, rowY(10 + k) + 15, true)), rowY(10 + k) + 15, reason, true, REASONS), when('aside', 0.6), 0.03), reason));
  assert.ok(within(settles(track(totals, textAt('as shipped, by the first ten characters: 4 files, and 6 events in another day than their moment', X_ID, 376, true)), 376, 'the result as shipped', true, LINE), when('totals', 0.5), 0.03));
  assert.ok(within(settles(track(totals, textAt('by the day of the moment in UTC: 3 files, each in the order of time, and 2 events set aside', X_ID, 394, true)), 394, 'the result in UTC', true, LINE), when('totals', 1.4), 0.03));
  assert.ok(within(settles(track(practice, textAt('practice: on a clock 9 hours ahead of UTC the same events fall into 2 days, 6 and 4', X_ID, 412, true)), 412, 'the practice line', true, LINE), when('practice', 0.6), 0.03));
});

test('with motion off nothing moves: every text, box, outline and dot drawn at any moment stands where it stands in the finished picture, and only its strength changes', () => {
  const finished = restingAt(timeline.duration);
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h], strokes: (item) => [item.x, item.y, item.w, item.h], paths: (item) => [item.kind, ...item.box] };
  const known = Object.fromEntries(Object.entries(place).map(([key, of]) => [key, new Set(finished[key].map((item) => JSON.stringify(of(item))))]));
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands at the end`);
    }
  }
});

test('every step ends on the picture at rest: every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, COME, GLIDE], [8, 6, 0.4, 0.6], 'a part comes 8 px into its place in 0.4 seconds, a dot glides in 0.6, and an outline closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.listed, motion.clock, ...motion.dots, ...motion.glide, ...motion.shipped, ...motion.outline, ...motion.rule];
    assert.ok(values.length === 12 * 3 + 10 * 3 + 1 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other events too every step ends on the picture at rest, every dot glides from the time its text names to its moment, and the outlines close on the days that differ', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const events of [EVENTS.filter(([id]) => !['e04', 'e09'].includes(id)), EVENTS.slice(0, 4), EVENTS.filter(([, stamp]) => stamp.endsWith('Z'))]) {
    const given = { ...data, events };
    const traced = buildTrace(given), line = buildTimeline(traced), of = (seconds) => sceneAt(line, traced, given, seconds);
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${events.length} events, ${beat.kind}: the picture at rest`);
    }
    const rows = rowsOf(traced), moments = momentsIn(line.beats[1], of), shipped = momentsIn(line.beats[2], of);
    rows.filter((row) => row.minute !== null).forEach((row, place) => {
      const items = track(moments, dotOf(place));
      assert.ok(within(items[0][1].x, xOf(writtenMinute(row.stamp)), 1e-6) && within(items.at(-1)[1].x, xOf(row.minute), 1e-6), `${row.id}: from the time as written to its moment`);
      assert.equal(track(shipped, outlineOf(place)).length > 0, differs(row), `${row.id}: an outline only where the days differ`);
    });
  }
});
