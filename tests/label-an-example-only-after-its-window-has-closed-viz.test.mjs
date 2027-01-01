// The lesson animation must replay the real labels: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dayNumber, dayText, daysBetween, asShipped, label, readyOn, textOf, tally, changed, listOf, axisOf, dayX, rowY,
  PLOT, ROW_TOP, ROW_GAP, BAR, X_NOTE, TICK_DAYS, X_SHIPPED, X_RULE, X_SHIPPED_LATER, X_RULE_LATER, HEAD_GROUP, HEAD, W, H } from '../scenarios/label-an-example-only-after-its-window-has-closed/visuals/labelWindowModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/label-an-example-only-after-its-window-has-closed/python/fixtures/${relative}`, import.meta.url);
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
const fine = (value) => Math.round(value * 1000) / 1000;
// A calendar written out by hand, so that no day here comes from the Date of the model.
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const leap = (year) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
const nextDay = ([year, month, day]) => { const last = month === 2 && leap(year) ? 29 : LENGTHS[month - 1]; return day < last ? [year, month, day + 1] : (month < 12 ? [year, month + 1, 1] : [year + 1, 1, 1]); };
const partsOf = (day) => day.split('-').map(Number);
const textOfDay = ([year, month, day]) => `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const plusDays = (day, count) => { let now = partsOf(day); for (let step = 0; step < count; step += 1) now = nextDay(now); return textOfDay(now); };
const daysAnother = (first, second) => { if (first > second) return -daysAnother(second, first); let now = partsOf(first); let count = 0; while (textOfDay(now) !== second) { now = nextDay(now); count += 1; } return count; };
// The label made from the days of the window written out as text: no difference of two days is taken.
const labelAnother = (opened, escalated, today, window) => { const days = []; for (let offset = 0; offset < window; offset += 1) days.push(plusDays(opened, offset)); if (days[days.length - 1] >= today) return null; return days.includes(escalated) ? 1 : 0; };
function seeded(seed) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000) / 10000; };
  return { next, day: () => plusDays('2023-01-01', Math.floor(next() * 2500)) };
}
// A context that writes down what is drawn: texts, lines, dots, filled bars, outlined boxes, and rings, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const paths = [];
  const dots = [];
  const rects = [];
  const boxes = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'beginPath') { arc = null; points = []; }
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, paths, dots, rects, boxes, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Where a day stands across, worked out here from the scale: the axis begins on March 1, and 62 days fill 516 units.
const X = (day) => 84 + daysAnother('2026-03-01', day) * 516 / 62;
const Y = (place) => 100 + place * 28;
const OPENED = data.tickets.map(([, opened]) => opened);
const N = data.tickets.length;
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y > HEAD && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color, entry.align]);
const bars = (picture) => picture.rects.filter((rect) => rect.y < 376).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.h, rect.color]);
const outlines = (picture) => picture.boxes.filter((box) => box.y < 376 && box.color === DIM).map((box) => [fine(box.x), box.y, fine(box.w), box.h]);
const marks = (picture) => picture.boxes.filter((box) => box.y < 376 && box.color === RED).map((box) => [box.x, box.y, box.w, box.h, box.width]);
const plotDots = (picture) => picture.dots.filter((dot) => dot.y < 376).map((dot) => [fine(dot.x), dot.y, dot.r, dot.color]);
const uprights = (picture, color) => picture.paths.filter((path) => path.color === color && path.points.length === 2 && path.points[0][0] === path.points[1][0] && path.points[0][1] === PLOT.top && path.points[1][1] === PLOT.bottom).map((path) => fine(path.points[0][0]));
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const shown = (local, from, span, count) => Math.ceil(Math.max(0, Math.min(1, (local - from) / span)) * count);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets.map((ticket) => ticket.shipped), trace.tickets.map((ticket) => ticket.rule), trace.tickets.map((ticket) => ticket.shippedLater), trace.tickets.map((ticket) => ticket.ruleLater), trace.tickets.map((ticket) => ticket.days), trace.shipped, trace.rule, trace.practice],
    [[1, 0, 1, 0, 1, 0, 1, 0], [1, 0, 0, 0, 1, null, null, null], [1, 0, 1, 0, 1, 1, 1, 0], [1, 0, 0, 0, 1, 1, 1, 0], [29, 27, 25, 21, 17, 11, 7, 2], { yes: 4, no: 4, changed: ['t6'] }, { yes: 2, no: 3, waiting: 3, changed: [], waitedYes: 2, waitedNo: 1 }, [['t6', '2026-04-03'], ['t7', '2026-04-07'], ['t8', '2026-04-12']]]);
  const draw = seeded(112);
  const seen = { null: 0, 0: 0, 1: 0 };
  for (let round = 0; round < 400; round += 1) {
    const first = draw.day();
    const second = draw.day();
    assert.equal(daysBetween(first, second), daysAnother(first, second), `${first} to ${second}`);
    assert.equal(dayText(dayNumber(first)), first, 'a day comes back from its number as the same text');
    const window = 1 + Math.floor(draw.next() * 30);
    const today = plusDays(first, Math.floor(draw.next() * 65));
    const escalated = draw.next() < 0.6 ? plusDays(first, Math.floor(draw.next() * 45)) : null;
    const got = label(first, escalated, today, window);
    assert.equal(got, labelAnother(first, escalated, today, window), `${first} ${escalated} ${today} ${window}`);
    seen[got] += 1;
    assert.equal(readyOn(first, window), plusDays(first, window), 'the day it was opened plus the days of the window, on the calendar written out by hand');
    assert.deepEqual([label(first, null, readyOn(first, window), window), label(first, null, plusDays(first, window - 1), window)], [0, null], 'on that day the ticket has its label, and on the day before it waits');
  }
  assert.ok(seen.null > 60 && seen[0] > 100 && seen[1] > 40, JSON.stringify(seen));
  assert.deepEqual([daysBetween('2026-03-02', '2026-03-31'), daysBetween('2026-03-31', '2026-03-02'), daysBetween('2028-02-28', '2028-03-01'), daysBetween('2026-02-28', '2026-03-01'), readyOn('2028-02-20', 14), readyOn('2026-12-25', 14), readyOn('2026-03-02', 0)], [29, -29, 2, 1, '2028-03-05', '2027-01-08', '2026-03-02']);
  assert.deepEqual([asShipped(null), asShipped('2026-03-05'), label('2026-03-17', null, '2026-03-31', 14), label('2026-03-18', null, '2026-03-31', 14), label('2026-03-18', '2026-03-18', '2026-03-31', 14), label('2026-03-02', '2026-03-15', '2026-03-31', 14), label('2026-03-02', '2026-03-16', '2026-03-31', 14), label('2026-03-10', '2026-03-10', '2026-03-31', 14)],
    [0, 1, 0, null, null, 1, 0, 1], 'the edges of the window, to the day');
  assert.throws(() => label('2026-03-10', '2026-03-09', '2026-03-31', 14), { message: 'escalated on 2026-03-09, before it was opened on 2026-03-10' });
  assert.deepEqual([tally({ a: 1, b: 0, c: null, d: 1, e: 0 }), tally({}), changed({ a: 1, b: 0, c: null, d: 1 }, { a: 1, b: 1, c: 1, d: 0 }), changed({ z: 0, a: 1 }, { a: 0, z: 1 }), changed({ a: 1 }, { a: null }), [textOf(null), textOf(1), textOf(0)], [listOf([]), listOf(['t6']), listOf(['t6', 't7']), listOf(['t6', 't7', 't8'])]],
    [[2, 2, 1], [0, 0, 0], ['b', 'd'], ['z', 'a'], ['a'], ['not yet', 'yes', 'no'], ['', 't6', 't6 and t7', 't6, t7, and t8']], 'a label that was not given yet cannot change, and the names come in the order of the first labels');
  // Other tickets, on which the answers fall another way: a window of 10 days, no label that changes, and one that the rule gives a yes where what shipped has a no.
  const other = { tickets: [['a1', '2026-01-05', '2026-01-06'], ['a2', '2026-01-12', null], ['a3', '2026-01-25', null], ['a4', '2026-01-28', '2026-01-30'], ['a5', '2026-01-30', null]], today: '2026-02-01', window: 10, later: { a3: '2026-02-20' }, monthLater: '2026-03-03' };
  const second = buildTrace(other);
  assert.deepEqual([second.tickets.map((ticket) => ticket.rule), second.tickets.map((ticket) => labelAnother(ticket.opened, ticket.escalated, other.today, other.window)), second.tickets.map((ticket) => ticket.ruleLater), second.tickets.map((ticket) => ticket.shippedLater), second.shipped, second.rule, second.practice],
    [[1, 0, null, null, null], [1, 0, null, null, null], [1, 0, 0, 1, 0], [1, 0, 1, 1, 0], { yes: 2, no: 3, changed: ['a3'] }, { yes: 1, no: 1, waiting: 3, changed: [], waitedYes: 1, waitedNo: 2 }, [['a3', '2026-02-04'], ['a4', '2026-02-07'], ['a5', '2026-02-09']]],
    'a3 was escalated 26 days after it was opened: a yes as shipped a month later, and a no for a window of 10 days');
  const still = buildTrace({ ...other, later: {}, tickets: other.tickets.slice(0, 2) });
  const words = buildTimeline(still).beats.map((beat) => beat.caption).join(' ');
  assert.deepEqual([still.shipped.changed, still.rule.waiting, still.practice, words.includes('A month later no label that shipped has changed. With the rule no label changes.'), words.includes('Here no ticket waits.'), words.includes('the window is still open'), words.includes('undefined') || words.includes('null')],
    [[], 0, [], true, true, false, false], 'tickets of which none waits and none changes have their own words');
  const drawnStill = recorder();
  drawScene(drawnStill.ctx, sceneAt(buildTimeline(still), still, other, 999));
  assert.ok(drawnStill.written.some((entry) => entry.text === 'practice: no ticket waits') && drawnStill.written.some((entry) => entry.text === 'as shipped: 2 labels, 1 yes and 1 no; a month later 0 of 2 changed') && drawnStill.boxes.every((box) => box.y > 376) && drawnStill.paths.every((path) => path.color !== AMBER || path.points[0][1] > 400));
  const drawnSecond = recorder();
  drawScene(drawnSecond.ctx, sceneAt(buildTimeline(second), second, other, 999));
  const secondWords = buildTimeline(second).beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['everywhere else: 2 yes and 3 no. The ticket of 2 days gets the same no as the ticket of 20 days.', 'its first 10 days. For 2 of the tickets those days are over. For 3, the window is still open: a3, a4, and a5.', 'the 3 that waited are 1 yes and 2 no', 'As shipped, 1 of 5 labels changed within a month. With the rule, 0 of 2.']) assert.ok(secondWords.includes(phrase), phrase);
  for (const text of ['as shipped: 5 labels, 2 yes and 3 no; a month later 1 of 5 changed: a3', 'with the rule: 2 labels, 1 yes and 1 no, and 3 not yet; a month later 0 of 2 changed', 'a label is a question with a deadline: was the ticket escalated in its first 10 days?', 'a window of 10 days']) assert.ok(drawnSecond.written.some((entry) => entry.text === text), text);
  assert.deepEqual([drawnSecond.boxes.filter((box) => box.y < 376 && box.color === RED).map((box) => [box.x, box.y]), axisOf(second).days, dayText(axisOf(second).first)], [[[X_SHIPPED_LATER - 48, rowY(2) + 4 - 13]], 60, '2026-01-04'], 'the box stands on the row of a3, and the axis begins the day before the first ticket');
  assert.deepEqual([data.tickets.length, data.today, data.window, data.later, data.monthLater, data.tickets[2]], [8, '2026-03-31', 14, { t6: '2026-04-01' }, '2026-04-30', ['t3', '2026-03-06', '2026-03-28']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'windows', 'rule', 'later', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 tickets, and a snapshot on 2026-03-31. A dot is an escalation that is on file', 'As shipped: a yes where an escalation is on file, and a no everywhere else: 4 yes and 4 no. The ticket of 2 days gets the same no as the ticket of 27 days',
    'its first 14 days. For 5 of the tickets those days are over. For 3, the window is still open: t6, t7, and t8', 'also for t3, which was escalated 22 days after it was opened. An open window is not yet, with an escalation or without',
    'A month later t6 has been escalated, and the no that shipped has become a yes. With the rule no label changes: the 3 that waited are 2 yes and 1 no', 'As shipped, 1 of 8 labels changed within a month. With the rule, 0 of 5',
    't6 from 2026-04-03, t7 from 2026-04-07, and t8 from 2026-04-12: the day it was opened plus 14 days']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['a window of 14 days, and a snapshot on 2026-03-31', 't3      2026-03-06    25  yes         no', 't6      2026-03-20    11  no          not yet', 't7      2026-03-24     7  yes         not yet',
    'as shipped: 8 labels, 4 yes and 4 no', 'with the rule: 5 labels, 2 yes and 3 no, and 3 not yet', 'as shipped, 1 of 8 labels changed: t6', 'with the rule, 0 of 5 labels changed, and the 3 that waited are 2 yes and 1 no']) assert.ok(output.includes(printed), printed);
  for (const printed of ['t6 opened 2026-03-20: it can be labeled from 2026-04-03', 't7 opened 2026-03-24: it can be labeled from 2026-04-07', 't8 opened 2026-03-29: it can be labeled from 2026-04-12']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tickets stand on a line of days with their escalations and the snapshot, and as shipped each one gets a label', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual(start.written.filter((entry) => entry.x === PLOT.left - 12).map((entry) => [entry.text, entry.y, entry.color, entry.align]), data.tickets.map(([name], place) => [name, Y(place) + 4, INK, 'right']), 'a row for each ticket, with its name');
  assert.deepEqual(start.paths.filter((path) => path.color === DIM && path.points[0][1] < 376).map((path) => path.points.map(([px, py]) => [fine(px), py])), OPENED.map((opened, place) => [[fine(X(opened)), Y(place) - 4], [fine(X(opened)), Y(place) + 4]]), 'a mark on the day each ticket was opened');
  assert.deepEqual(plotDots(start), [[fine(X('2026-03-05')), Y(0), 3.5, INK], [fine(X('2026-03-28')), Y(2), 3.5, INK], [fine(X('2026-03-20')), Y(4), 3.5, INK], [fine(X('2026-03-26')), Y(6), 3.5, INK]], 'a dot for each of the four escalations on file, and none yet for t6');
  assert.deepEqual([uprights(start, INK), start.written.filter((entry) => entry.text === 'snapshot').map((entry) => [fine(entry.x), entry.y, entry.color, entry.align])], [[fine(X('2026-03-31'))], [[fine(X('2026-03-31')), PLOT.top - 6, INK, 'center']]], 'a line on the day of the snapshot');
  assert.deepEqual([start.paths.filter((path) => path.color === TRACK && path.points[0][1] === path.points[1][1]).map((path) => path.points), start.written.filter((entry) => entry.y === PLOT.bottom + 18).map((entry) => [entry.text, fine(entry.x), entry.align])],
    [[[[PLOT.left, PLOT.bottom], [PLOT.right, PLOT.bottom]]], ['2026-03-01', '2026-03-16', '2026-03-31', '2026-04-15', '2026-04-30'].map((day) => [day.slice(5), fine(X(day)), 'center'])], 'the axis has a day every fifteen days');
  assert.deepEqual([dayX(trace, '2026-03-01'), dayX(trace, '2026-05-02'), rowY(0), rowY(7), [ROW_TOP, ROW_GAP, BAR, TICK_DAYS, X_NOTE], axisOf(trace).days, dayText(axisOf(trace).first)], [84, 600, 100, 296, [100, 28, 8, 15, 28], 62, '2026-03-01']);
  assert.deepEqual([start.written.filter((entry) => entry.y === HEAD_GROUP).map((entry) => [entry.text, entry.x, entry.align]), start.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x, entry.color, entry.align]), column(start, X_SHIPPED).length + column(start, X_RULE).length, bars(start).length, outlines(start).length],
    [[['on 03-31', (X_SHIPPED + X_RULE) / 2 - 22, 'center']], [['shipped', X_SHIPPED, RED, 'right'], ['rule', X_RULE, GREEN, 'right']], 0, 0, 0], 'two columns wait for the labels of the snapshot, and no window is drawn yet');
  const early = drawn(beatOf('start').start + 0.4 + 0.5);
  assert.deepEqual([early.written.filter((entry) => entry.x === PLOT.left - 12).length, shown(0.9, 0.4, 1.6, N), uprights(early, INK).length], [3, 3, 0], 'the tickets come one after another, and the line of the snapshot after them');
  const local = 0.5 + 1.3;
  const half = drawn(beatOf('shipped').start + local);
  assert.deepEqual([column(half, X_SHIPPED).length, shown(local, 0.5, 2.4, N), column(half, X_RULE).length], [5, 5, 0]);
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([column(shipped, X_SHIPPED), column(shipped, X_RULE).length, bars(shipped).length], [['yes', 'no', 'yes', 'no', 'yes', 'no', 'yes', 'no'].map((text, place) => [text, Y(place) + 4, RED, 'right']), 0, 0], 'as shipped: a yes on each row with a dot, and a no on every other row');
  assert.ok(X_SHIPPED - 7 * 6.3 * 1.1 > PLOT.right + 13 * 6.3 * 1.1 / 2 + 20 && X_RULE - 7 * 6.3 * 1.1 > X_SHIPPED + 6 && X_SHIPPED_LATER - 7 * 6.3 * 1.1 > X_RULE + 6 && X_RULE_LATER - 7 * 6.3 * 1.1 > X_SHIPPED_LATER + 6 && X_RULE_LATER + 8 < W && Y(N - 1) + 14 < PLOT.bottom, 'the columns stand clear of the picture and of each other');
});

test('each ticket gets the same window: five have closed by the snapshot and three are open, and the rule labels only the closed ones', () => {
  const local = 0.5 + 1.3;
  const half = drawn(beatOf('windows').start + local);
  assert.deepEqual([bars(half).length + outlines(half).length, shown(local, 0.5, 2.4, N), half.paths.filter((path) => path.color === DIM && path.points[0][1] < 376 && path.points[0][1] !== PLOT.top).length], [5, 5, 3], 'the windows are drawn one after another, and a ticket without one keeps its mark');
  const windows = drawn(endOf('windows'));
  const wide = 14 * 516 / 62;
  assert.deepEqual([bars(windows), outlines(windows)], [OPENED.slice(0, 5).map((opened, place) => [fine(X(opened)), Y(place) - 4, fine(wide), 8, TRACK]), OPENED.slice(5).map((opened, place) => [fine(X(opened)), Y(place + 5) - 4, fine(wide), 8])],
    'a bar of 14 days from the day of the opening: filled for the five windows that have closed, and an outline for the three that are open');
  const line = X('2026-03-31');
  assert.ok(OPENED.slice(0, 5).every((opened) => X(opened) + wide <= line) && OPENED.slice(5).every((opened) => X(opened) < line && X(opened) + wide > line), 'a closed bar ends on or before the line of the snapshot, and the line cuts an open one');
  assert.deepEqual([column(windows, X_RULE).length, plotDots(windows).length, windows.paths.filter((path) => path.color === DIM && path.points[0][1] < 376).length], [0, 4, 0]);
  const ruleLocal = 0.5 + 1.3;
  const part = drawn(beatOf('rule').start + ruleLocal);
  assert.deepEqual([column(part, X_RULE).length, shown(ruleLocal, 0.5, 2.4, N)], [5, 5]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual(column(rule, X_RULE), [['yes', GREEN], ['no', GREEN], ['no', GREEN], ['no', GREEN], ['yes', GREEN], ['not yet', DIM], ['not yet', DIM], ['not yet', DIM]].map(([text, color], place) => [text, Y(place) + 4, color, 'right']),
    'a yes or a no for a closed window, and not yet for an open one, with an escalation or without');
  const dotOf = (day) => X(day);
  assert.ok(dotOf('2026-03-05') < X('2026-03-02') + wide && dotOf('2026-03-20') < X('2026-03-14') + wide && dotOf('2026-03-28') > X('2026-03-06') + wide && dotOf('2026-03-26') < X('2026-03-24') + wide, 'the dots of t1, t5, and t7 lie inside their bars, and the dot of t3 lies after its bar');
  assert.deepEqual([column(rule, X_SHIPPED_LATER).length, column(rule, X_RULE_LATER).length, marks(rule).length, uprights(rule, INK), rule.written.filter((entry) => entry.y === HEAD_GROUP).length], [0, 0, 0, [fine(line)], 1], 'nothing of a month later is shown yet');
});

test('a month later one label that shipped has changed, and no label of the rule: the three that waited are labeled now', () => {
  const local = 0.5 + 0.37;                      // the line has moved on 5 days, to April 5
  const moving = drawn(beatOf('later').start + local);
  const days = Math.floor(Math.max(0, Math.min(1, (local - 0.5) / 2.0)) * daysAnother('2026-03-31', '2026-04-30'));
  assert.deepEqual([days, scene(beatOf('later').start + local).laterDays, uprights(moving, INK), uprights(moving, DIM), moving.written.filter((entry) => entry.text === 'snapshot').map((entry) => entry.color), moving.written.filter((entry) => entry.text === 'a month later').length],
    [5, 5, [fine(X('2026-04-05'))], [fine(X('2026-03-31'))], [DIM], 0], 'the line moves on, and the line of the snapshot stays where it was, dimmed');
  assert.deepEqual([bars(moving).length, outlines(moving).map(([, y]) => y), plotDots(moving).map(([px, py]) => [px, py]).filter(([, py]) => py === Y(5))], [6, [Y(6) - 4, Y(7) - 4], [[fine(X('2026-04-01')), Y(5)]]],
    'on April 5 the window of t6 has closed and its escalation of April 1 is on file; t7 and t8 are still open');
  const before = drawn(beatOf('later').start + 0.5 + 0.05);
  assert.deepEqual([plotDots(before).filter(([, py]) => py === Y(5)).length, scene(beatOf('later').start + 0.55).laterDays], [0, 0], 'a snapshot holds every day before its own, so the dot of April 1 comes when the line stands on April 2 or later');
  // The line a day at a time: with the days after the snapshot as 1.5, 2.5, and 3.5 of the 30, it stands on April 1, 2, and 3.
  const onDay = (days) => beatOf('later').start + 0.5 + 2.0 * (days + 0.5) / 30;
  assert.deepEqual([1, 2, 3].map((days) => [scene(onDay(days)).laterDays, plotDots(drawn(onDay(days))).filter(([, py]) => py === Y(5)).length, bars(drawn(onDay(days))).length, outlines(drawn(onDay(days))).length]), [[1, 0, 5, 3], [2, 1, 5, 3], [3, 1, 6, 2]],
    'on April 1 the escalation of that day is not on file yet; on April 2 it is; and on April 3, the day its window closes, the bar of t6 is filled');
  const later = drawn(endOf('later'));
  assert.deepEqual([uprights(later, INK), later.written.filter((entry) => entry.text === 'a month later').map((entry) => [fine(entry.x), entry.y, entry.color, entry.align]), bars(later).length, outlines(later).length], [[fine(X('2026-04-30'))], [[fine(X('2026-04-30')), PLOT.top - 6, INK, 'center']], 8, 0], 'on April 30 every window has closed');
  assert.deepEqual([column(later, X_SHIPPED_LATER), column(later, X_RULE_LATER)], [['yes', 'no', 'yes', 'no', 'yes', 'yes', 'yes', 'no'].map((text, place) => [text, Y(place) + 4, RED, 'right']), ['yes', 'no', 'no', 'no', 'yes', 'yes', 'yes', 'no'].map((text, place) => [text, Y(place) + 4, GREEN, 'right'])]);
  assert.deepEqual([marks(later), later.written.filter((entry) => entry.y === HEAD_GROUP).map((entry) => [entry.text, entry.x]), later.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x, entry.color])],
    [[[X_SHIPPED_LATER - 48, Y(5) + 4 - 13, 52, 18, 1.5]], [['on 03-31', (X_SHIPPED + X_RULE) / 2 - 22], ['on 04-30', (X_SHIPPED_LATER + X_RULE_LATER) / 2 - 22]], [['shipped', X_SHIPPED, RED], ['rule', X_RULE, GREEN], ['shipped', X_SHIPPED_LATER, RED], ['rule', X_RULE_LATER, GREEN]]],
    'one box, around the label of t6 that shipped as a no and is a yes now; the labels of the rule have none');
  assert.deepEqual([column(later, X_SHIPPED).map(([text]) => text), column(later, X_RULE).map(([text]) => text)], [['yes', 'no', 'yes', 'no', 'yes', 'no', 'yes', 'no'], ['yes', 'no', 'no', 'no', 'yes', 'not yet', 'not yet', 'not yet']], 'the labels of the snapshot stay as they were given');
});

test('the steps come in order: the tickets, the labels that shipped, the windows, the labels of the rule, a month later, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const count of [now.rows, now.shippedCount, now.windowCount, now.ruleCount]) assert.ok(Number.isInteger(count) && count >= 0 && count <= N, where);
    assert.ok(Number.isInteger(now.laterDays) && now.laterDays >= 0 && now.laterDays <= 30, where);
    if (now.snapshot > 0) assert.equal(now.rows, N, where);
    if (now.shippedCount > 0) assert.equal(now.snapshot, 1, where);
    if (now.windowCount > 0) assert.equal(now.shippedCount, N, where);
    if (now.ruleCount > 0) assert.equal(now.windowCount, N, where);
    if (now.laterDays > 0) assert.equal(now.ruleCount, N, where);
    if (now.laterLabels > 0) assert.equal(now.laterDays, 30, where);
    if (now.shippedLine > 0) assert.equal(now.laterLabels, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // At every moment the picture agrees with itself: a window is filled only when it has closed by the day the line
  // stands on, a label of the rule is written only for a ticket whose window is drawn, and a box only with the later labels.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const lineDay = plusDays('2026-03-31', now.laterDays);
    assert.deepEqual([bars(picture).length, outlines(picture).length], [OPENED.slice(0, now.windowCount).filter((opened) => plusDays(opened, 14) <= lineDay).length, OPENED.slice(0, now.windowCount).filter((opened) => plusDays(opened, 14) > lineDay).length], where);
    assert.ok(column(picture, X_RULE).length <= bars(picture).length + outlines(picture).length && column(picture, X_SHIPPED).length >= column(picture, X_RULE).length, where);
    assert.equal(marks(picture).length, column(picture, X_SHIPPED_LATER).length === N ? 1 : 0, where);
    assert.equal(column(picture, X_SHIPPED_LATER).length, column(picture, X_RULE_LATER).length, where);
    assert.equal(plotDots(picture).filter(([, py]) => py === Y(5)).length, now.rows === N && lineDay > '2026-04-01' ? 1 : 0, where);
    assert.equal(picture.paths.some((path) => path.color === AMBER && path.points[0][1] < 376), results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('later'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the later labels, and the practice variation waits for its own step');
});

test('the final scene holds the windows, both pairs of columns, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.snapshot, end.shippedCount, end.windowCount, end.ruleCount, end.laterDays, end.laterLabels, end.shippedLine, end.ruleLine, end.practiceLine], [8, 1, 8, 8, 8, 30, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.snapshot, now.shippedCount, now.windowCount, now.ruleCount, now.laterDays, now.laterLabels, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'arc', 'fill', 'stroke', 'moveTo', 'lineTo', 'strokeRect']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a label is a question with a deadline: was the ticket escalated in its first 14 days?', 'a row for each ticket: a bar for its window, from the day it was opened; a dot for an escalation; a line for the snapshot',
    'as shipped: 8 labels, 4 yes and 4 no; a month later 1 of 8 changed: t6', 'with the rule: 5 labels, 2 yes and 3 no, and 3 not yet; a month later 0 of 5 changed',
    'practice: a ticket can be labeled from the day it was opened plus 14 days: t6 from 04-03, t7 from 04-07, t8 from 04-12', 'snapshot', 'a month later', 'on 03-31', 'on 04-30',
    'a window of 14 days', 'an escalation', 'a snapshot', 'a label that changed', 'practice: labeled from this day']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.paths.filter((path) => path.color === AMBER && path.points[0][1] < 376).map((path) => [path.points.map(([px, py]) => [fine(px), py]), path.width]), last.written.filter((entry) => entry.color === AMBER && entry.y < 376).map((entry) => [entry.text, fine(entry.x), entry.y, entry.align])],
    [[['2026-04-03', 5], ['2026-04-07', 6], ['2026-04-12', 7]].map(([day, place]) => [[[fine(X(day)), Y(place) - 9], [fine(X(day)), Y(place) + 9]], 1.5]), [['04-03', 5], ['04-07', 6], ['04-12', 7]].map(([text, place]) => [text, fine(X(`2026-${text}`) + 6), Y(place) + 4, 'left'])],
    'an amber mark at the end of each window that was open, with the day from which the ticket can be labeled');
  assert.ok([5, 6, 7].every((place) => fine(X(plusDays(OPENED[place], 14))) === fine(X(OPENED[place]) + 14 * 516 / 62)), 'the mark stands where the bar ends');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.dots.filter((dot) => dot.y > 400).map((dot) => [dot.x, dot.y, dot.color]), last.paths.filter((path) => path.points[0][1] > 400).map((path) => [path.color, path.width, path.points[0][0]]),
    last.boxes.filter((box) => box.y > 400).map((box) => [box.x, box.y, box.w, box.h, box.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[28, 443, 18, 8, TRACK]], [[212, 447, INK]], [[INK, 1, 340], [AMBER, 1.5, 632]], [[441, 440, 18, 14, RED]], [['a window of 14 days', 54, DIM], ['an escalation', 224, DIM], ['a snapshot', 352, DIM], ['a label that changed', 467, DIM], ['practice: labeled from this day', 644, DIM]]],
    'the key names the window, the escalation, the snapshot, the label that changed, and the mark of the practice variation');
  assert.deepEqual([bars(last).length, plotDots(last).length, marks(last).length, column(last, X_SHIPPED).length, column(last, X_RULE).length, column(last, X_SHIPPED_LATER).length, column(last, X_RULE_LATER).length, written.filter((entry) => entry.color === AMBER).length], [8, 5, 1, 8, 8, 8, 8, 4]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.paths, out.dots, out.rects, out.boxes]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, line, dot, bar, box and ring is the same, numbers to a millionth. A
// progress within a billionth of its start or of its end is that start or that end; the step at t; how far a part of a
// step has come at t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at
// t: it closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one, other_) => (Array.isArray(one) ? Array.isArray(other_) && one.length === other_.length && one.every((each, index) => same(each, other_[index]))
  : (typeof one === 'number' && typeof other_ === 'number' ? Math.abs(one - other_) < 1e-6 : one === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]),
  picture.paths.map((each) => [each.points, each.color, each.width, each.alpha]), picture.dots.map((each) => [each.x, each.y, each.r, each.color, each.alpha]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.boxes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.width, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const into = (kind, seconds) => beatOf(kind).start + seconds;
const rowOf = (y) => Math.round((y - 100) / 28);
const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const labelsOf = (picture, x) => picture.written.filter((each) => each.x === x && each.y > HEAD + DROP && each.y < 376).map((each) => [each.text, each.y, each.color, each.alpha]);
// Where a day stands across in a run, on the calendar written out by hand: the axis begins the day before the first
// ticket was opened and ends two days after the later day; `plus` days further on for a line between whole days.
const acrossOf = (traced) => {
  const first = traced.tickets.map((ticket) => ticket.opened).sort()[0], days = daysAnother(first, traced.monthLater) + 3, known = new Map();
  return (day, plus = 0) => { if (!known.has(day)) known.set(day, daysAnother(first, day)); return 84 + (known.get(day) + 1 + plus) * 516 / days; };
};
// Where the captions point in a run, worked out here: the youngest and the oldest ticket with a no as shipped, the
// first of equals, ringed only when they differ in age; the first ticket whose window closed with no escalation
// inside it while one is on file; and each ticket whose escalation is filed after the snapshot, with the count of days
// the line has moved on when its dot comes (the day after its escalation), ringed only if that is within the month.
const scheduleOf = (traced) => {
  const { tickets } = traced, noes = tickets.filter((ticket) => ticket.shipped === 0).map((ticket) => [ticket, daysAnother(ticket.opened, traced.today)]);
  const young = [...noes].sort((one, two) => one[1] - two[1])[0], old = [...noes].sort((one, two) => two[1] - one[1])[0];
  const span = daysAnother(traced.today, traced.monthLater);
  return { ages: young && young[1] < old[1] ? [tickets.indexOf(young[0]), tickets.indexOf(old[0])] : [], outside: tickets.findIndex((ticket) => ticket.rule === 0 && ticket.escalated !== null),
    filed: tickets.map((ticket, place) => (ticket.escalated === null && ticket.escalatedLater !== null && ticket.escalatedLater >= traced.today ? [place, daysAnother(traced.today, ticket.escalatedLater) + 1] : null)).filter((each) => each && each[1] <= span), span };
};
const other = (given) => { const traced = buildTrace(given), line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds), across: acrossOf(traced) }; };
// The runs the motion is checked on: the lesson, and five others. Five tickets with a window of 10 days, where no
// ticket is escalated after its window and the ticket escalated a month later was opened 7 days before the snapshot.
// Four tickets that are all escalated, with a window of 7 days, so that no label that shipped is a no, and two tickets
// escalated after their windows, of which the caption names the first. Four tickets with a window of 35 days, two of
// them still open a month later, opened on the same day, so that the youngest ticket with a no is the first of equals;
// one of them has an escalation filed the day after the snapshot. Eight tickets, the room of the figure, across the new
// year, where the two oldest tickets with a no were opened on the same day, one escalation is filed on the later day
// itself, too late for its dot, and one escalation inside its window is filed only a month later, which turns a label
// of the rule. And three tickets with a single no, which is the youngest and the oldest at once.
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene, across: acrossOf(trace) },
  { name: 'five tickets, a window of 10 days', ...other({ tickets: [['a1', '2026-01-05', '2026-01-06'], ['a2', '2026-01-12', null], ['a3', '2026-01-25', null], ['a4', '2026-01-28', '2026-01-30'], ['a5', '2026-01-30', null]], today: '2026-02-01', window: 10, later: { a3: '2026-02-20' }, monthLater: '2026-03-03' }) },
  { name: 'four tickets all escalated, a window of 7 days', ...other({ tickets: [['b1', '2026-06-01', '2026-06-03'], ['b2', '2026-06-05', '2026-06-20'], ['b3', '2026-06-10', '2026-06-25'], ['b4', '2026-06-24', '2026-06-26']], today: '2026-06-28', window: 7, later: {}, monthLater: '2026-07-28' }) },
  { name: 'a window of 35 days, two still open a month later', ...other({ tickets: [['c1', '2026-09-01', null], ['c2', '2026-09-20', '2026-10-05'], ['c3', '2026-10-12', null], ['c4', '2026-10-12', null]], today: '2026-10-15', window: 35, later: { c3: '2026-10-16' }, monthLater: '2026-11-14' }) },
  { name: 'eight tickets across the new year', ...other({ tickets: [['d1', '2026-11-10', null], ['d2', '2026-11-12', '2026-11-20'], ['d3', '2026-11-10', null], ['d4', '2026-11-18', '2026-12-05'], ['d5', '2026-11-25', '2026-12-09'], ['d6', '2026-11-30', null], ['d7', '2026-12-04', '2026-12-06'], ['d8', '2026-12-08', null]], today: '2026-12-10', window: 14, later: { d1: '2026-11-23', d3: '2026-12-20', d6: '2027-01-09' }, monthLater: '2027-01-09' }) },
  { name: 'a single no, a window of 21 days', ...other({ tickets: [['e1', '2026-04-01', '2026-04-10'], ['e2', '2026-04-15', null], ['e3', '2026-04-20', '2026-04-22']], today: '2026-05-01', window: 21, later: { e2: '2026-05-20' }, monthLater: '2026-05-31' }) }];

// The picture in motion at t, worked out here from the picture at rest at t and from the trace. Each row fades and
// rises DROP px into its place as it comes, with its name, its mark or its window and its dot, one after another over
// 1.6 seconds from 0.4 seconds into the first step, at the pace at which the rows come at rest; each label that shipped
// and each label of the rule fades and rises in the same way, one after another over 2.4 seconds from half a second into
// its step. Every other text that fades in rises DROP px as it does, and the days of the practice variation drop DROP px
// into their places with their marks. The line of the snapshot grows down from its top as it fades in, and each window
// grows from the day its ticket was opened, one after another as the windows come. A month later the line peels off the
// line of the snapshot and glides on between whole days; its words rise in over 0.4 seconds once it has arrived; and each
// box around a label that changed closes in from CLOSE_IN px out as it fades in. Rings close 3 px around a label at 6.3 px
// a character, from 11 px over its foot to 3 px under it, 3 px around a dot, and 4.5 px to each side of a line: white on
// the no that shipped for the youngest ticket with a no and for the oldest, as each comes; white where the line of the
// snapshot cuts each open window, as its window has come; green on the no of the rule for the first ticket escalated
// after its window, and on its dot, and white on each not yet, as each comes; and a month later white on each dot that
// comes, as it comes, and green on the label of the rule of each ticket that waited and has one now, 3.1 seconds in.
function inMotion(c, t) {
  const still = drawn(t, c.of), { traced, line, across } = c, { tickets } = traced, count = tickets.length;
  const rise = (alpha) => DROP * (1 - ease(alpha)), clamp = (value) => Math.max(0, Math.min(1, value));
  const rows = comeAt(line, t, 'start', 0.4, 1.6) * count, windows = comeAt(line, t, 'windows', 0.5, 2.4) * count;
  const columns = { [X_SHIPPED]: comeAt(line, t, 'shipped', 0.5, 2.4) * count, [X_RULE]: comeAt(line, t, 'rule', 0.5, 2.4) * count };
  const { ages, outside, filed, span } = scheduleOf(traced), days = comeAt(line, t, 'later', 0.5, 2.0) * span, month = comeAt(line, t, 'later', 2.5, 0.4);
  const inRows = (y) => y > HEAD && y < PLOT.bottom, rowAlpha = (y) => clamp(rows - rowOf(y)), grown = (y) => ease(clamp(windows - rowOf(y)));
  const texts = [];
  for (const each of still.written) {
    let { alpha } = each;
    if (each.x === PLOT.left - 12 && inRows(each.y)) alpha = rowAlpha(each.y);
    else if ((each.x === X_SHIPPED || each.x === X_RULE) && inRows(each.y)) alpha = clamp(columns[each.x] - rowOf(each.y));
    else if (each.text === 'a month later') alpha = month;
    if (alpha <= 0) continue;
    texts.push([each.text, each.x, each.color === AMBER && each.y < 376 ? each.y - rise(alpha) : each.y + rise(alpha), each.color, alpha, each.align]);
  }
  const paths = [];
  for (const each of still.paths) {
    const [[x0, y0], [x1, y1]] = each.points, upright = x0 === x1 && y0 === PLOT.top && y1 === PLOT.bottom;
    if (each.color === DIM && x0 === x1 && y1 - y0 === BAR && inRows(y0)) paths.push([[[x0, y0 + rise(rowAlpha(y0))], [x1, y1 + rise(rowAlpha(y0))]], each.color, each.width, rowAlpha(y0)]);
    else if (upright && Math.abs(x0 - across(traced.today)) < 1e-9) {
      paths.push([[[x0, y0], [x1, PLOT.top + (PLOT.bottom - PLOT.top) * ease(each.alpha)]], each.color, each.width, each.alpha]);
      if (days > 0) paths.push([[[across(traced.today, days), PLOT.top], [across(traced.today, days), PLOT.bottom]], INK, 1, 1]);
    } else if (upright) continue;
    else if (each.color === AMBER && y0 < 376) paths.push([[[x0, y0 - rise(each.alpha)], [x1, y1 - rise(each.alpha)]], each.color, each.width, each.alpha]);
    else paths.push([each.points, each.color, each.width, each.alpha]);
  }
  const dots = still.dots.map((each) => (each.y > 400 ? [each.x, each.y, each.r, each.color, each.alpha] : [each.x, each.y + rise(rowAlpha(each.y)), each.r, each.color, rowAlpha(each.y)]));
  const rects = still.rects.map((each) => (each.y > 400 ? [each.x, each.y, each.w, each.h, each.color, each.alpha] : [each.x, each.y + rise(rowAlpha(each.y)), each.w * grown(each.y), each.h, each.color, rowAlpha(each.y)]));
  const boxes = still.boxes.map((each) => {
    if (each.y > 400) return [each.x, each.y, each.w, each.h, each.color, each.width, each.alpha];
    if (each.color === RED) { const out = CLOSE_IN * (1 - ease(each.alpha)); return [each.x - out, each.y - out, each.w + 2 * out, each.h + 2 * out, each.color, each.width, each.alpha]; }
    return [each.x, each.y + rise(rowAlpha(each.y)), each.w * grown(each.y), each.h, each.color, each.width, rowAlpha(each.y)];
  });
  const when = (place) => 0.5 + (2.4 * place) / count, Yof = (place) => 100 + 28 * place;
  const around = (right, place, text) => [right - 6.3 * text.length - 3, Yof(place) - 7, 6.3 * text.length + 6, 14], onDot = (day, place) => [across(day) - 6.5, Yof(place) - 6.5, 13, 13];
  const strokes = [];
  for (const place of ages) strokes.push(...ringAt(line, t, 'shipped', when(place), around(X_SHIPPED, place, 'no'), INK));
  if (outside >= 0) strokes.push(...ringAt(line, t, 'rule', when(outside), around(X_RULE, outside, 'no'), GREEN), ...ringAt(line, t, 'rule', when(outside), onDot(tickets[outside].escalated, outside), GREEN));
  tickets.forEach((ticket, place) => {
    const dotFiled = filed.find(([at]) => at === place);
    if (dotFiled) strokes.push(...ringAt(line, t, 'later', 0.5 + (2.0 * dotFiled[1]) / span, onDot(ticket.escalatedLater, place), INK));
    if (ticket.rule !== null) return;
    strokes.push(...ringAt(line, t, 'windows', when(place + 1), [across(traced.today) - 4.5, Yof(place) - 7, 9, 14], INK), ...ringAt(line, t, 'rule', when(place), around(X_RULE, place, 'not yet'), INK));
    if (ticket.ruleLater !== null) strokes.push(...ringAt(line, t, 'later', 3.1, around(X_RULE_LATER, place, textOf(ticket.ruleLater)), GREEN));
  });
  return [texts, paths, dots, rects, boxes, strokes];
}

test('in motion each row fades and rises into its place as it comes, and the line of the snapshot grows down from its top as it fades in', () => {
  // 1.28 seconds in, 4.4 of the eight rows have come: four are whole, and t5 has 0.4 of its way, eased to 4 * 0.4^3 = 0.256 (where an even pace would
  // have 0.4 and a square 0.16): its name, its mark and its dot at 0.4 strength, 8 * 0.744 = 5.952 px low; no other row yet.
  const rising = moving(1.28);
  assert.ok(same([rising.written.filter((each) => each.x === PLOT.left - 12).map((each) => [each.text, each.y, each.alpha]),
    rising.paths.filter((each) => each.color === DIM && each.points[0][1] < 376).map((each) => [each.points[0][0], each.points[0][1], each.points[1][1], each.alpha]),
    rising.dots.filter((each) => each.y < 376).map((each) => [each.x, each.y, each.alpha])],
  [[['t1', 104, 1], ['t2', 132, 1], ['t3', 160, 1], ['t4', 188, 1], ['t5', 221.952, 0.4]],
    [[X('2026-03-02'), 96, 104, 1], [X('2026-03-04'), 124, 132, 1], [X('2026-03-06'), 152, 160, 1], [X('2026-03-10'), 180, 188, 1], [X('2026-03-14'), 213.952, 221.952, 0.4]],
    [[X('2026-03-05'), 100, 1], [X('2026-03-28'), 156, 1], [X('2026-03-20'), 217.952, 0.4]]]), 'the fifth row rising in');
  assert.deepEqual(rising.written.filter((each) => each.y === HEAD || each.y === HEAD_GROUP).map((each) => [each.text, each.alpha]), [['on 03-31', 1], ['shipped', 1], ['rule', 1]], 'what is drawn after the rows at full strength');
  // 0.12 seconds after the line of the snapshot starts to fade in, a fifth of its fade: it reaches an eased 4 * 0.2^3 = 0.032 of the way down its 252 px
  // (to 86.064), and its word stands 8 * 0.968 = 7.744 px low; 0.48 seconds in, 0.968 of the way (to 321.936), its word 0.256 px low.
  const snapshot = (picture) => [picture.paths.filter((each) => each.color === INK && each.points[0][1] === PLOT.top).map((each) => [each.points[0][0], each.points[1][1], each.alpha]),
    picture.written.filter((each) => each.text === 'snapshot').map((each) => [each.y, each.alpha])];
  assert.ok(same([snapshot(moving(2.32)), snapshot(moving(2.68))], [[[[X('2026-03-31'), 86.064, 0.2]], [[79.744, 0.2]]], [[[X('2026-03-31'), 321.936, 0.8]], [[72.256, 0.8]]]]), 'the line of the snapshot growing down');
});

test('in motion each label that shipped fades and rises in as it comes, and white rings close on the no of the youngest ticket with a no and of the oldest', () => {
  // 0.89 seconds into the step, 1.3 of the labels have come: yes for t1, whole, and no for t2 at 0.3 strength, 8 * (1 - 4 * 0.3^3) = 7.136 px low. The
  // white ring on it came at 0.8 seconds, as it came, 2.4 / 8 seconds after the first label: 0.3 closed, eased to 0.108, it is 6 * 0.892 = 5.352 px out
  // around [700.4, 121, 18.6, 14], 3 px around no at 6.3 px a character, from 11 px over its foot to 3 px under it.
  const first = moving(into('shipped', 0.89));
  assert.ok(same([labelsOf(first, X_SHIPPED), rings(first)], [[['yes', 104, RED, 1], ['no', 139.136, RED, 0.3]], [[695.048, 115.648, 29.304, 24.704, INK, 1, 1.5]]]), 'no for t2, the oldest ticket with a no, rising in with its ring');
  // 2.69 seconds in, no for t8, the youngest ticket with a no, at 0.3 strength 7.136 px low, with its ring 0.3 closed; the ring of t2 is gone. 1.22
  // seconds in, the ring of t2 was whole and 0.175 gone.
  const last = moving(into('shipped', 2.69));
  assert.ok(same([labelsOf(last, X_SHIPPED).slice(-1), rings(last), rings(moving(into('shipped', 1.22)))], [[['no', 307.136, RED, 0.3]], [[695.048, 283.648, 29.304, 24.704, INK, 1, 1.5]], [[700.4, 121, 18.6, 14, INK, 0.825, 1.5]]]), 'no for t8 and its ring');
  assert.deepEqual([rings(moving(into('shipped', 0.79))), rings(moving(into('shipped', 1.56))), rings(moving(into('shipped', 2.59))), rings(moving(into('shipped', 3.36))), rings(drawn(into('shipped', 0.89)))], [[], [], [], [], []],
    'no ring before it comes or once it is gone, and none at rest');
});

test('in motion each window grows from the day its ticket was opened, and white rings close where the line of the snapshot cuts each open window once it has come', () => {
  // 1.22 seconds into the windows, 2.4 of them have come: the windows of t1 and t2 are whole, 14 * 516 / 62 px wide, and the window of t3 has 0.4 of
  // its way, eased to 0.256 of its width, from the day t3 was opened; the other five tickets keep their marks.
  const wide = 14 * 516 / 62, growing = moving(into('windows', 1.22));
  assert.ok(same([growing.rects.filter((each) => each.y < 376).map((each) => [each.x, each.y, each.w, each.h, each.color]), growing.paths.filter((each) => each.color === DIM && each.points[0][1] < 376 && each.points[0][1] !== PLOT.top).length],
    [[[X('2026-03-02'), 96, wide, 8, TRACK], [X('2026-03-04'), 124, wide, 8, TRACK], [X('2026-03-06'), 152, wide * 0.256, 8, TRACK]], 5]), 'the window of t3 growing');
  // 2.39 seconds in, the open window of t6 is whole, and the open window of t7 has 0.3 of its way, eased to 0.108 of its width; the white ring where the
  // line of the snapshot cuts the window of t6 came at 2.3 seconds, once that window had come, and is 0.3 closed, 5.352 px out around a box 4.5 px to
  // each side of the line.
  const cut = moving(into('windows', 2.39)), line = X('2026-03-31');
  assert.ok(same([cut.boxes.filter((each) => each.y < 376).map((each) => [each.x, each.y, each.w, each.h, each.color]), rings(cut)],
    [[[X('2026-03-20'), 236, wide, 8, DIM], [X('2026-03-24'), 264, wide * 0.108, 8, DIM]], [[line - 4.5 - 5.352, 233 - 5.352, 9 + 10.704, 14 + 10.704, INK, 1, 1.5]]]), 'the ring where the line cuts the window of t6');
  // 3.14 seconds in, the ring of t7 is 0.475 gone, and the ring of t8 is 0.8 closed, eased to 0.968, 0.192 px out.
  assert.ok(same(rings(moving(into('windows', 3.14))), [[line - 4.5, 261, 9, 14, INK, 0.525, 1.5], [line - 4.692, 288.808, 9.384, 14.384, INK, 1, 1.5]]), 'the rings of t7 and t8');
  assert.deepEqual([rings(moving(into('windows', 2.29))), rings(moving(into('windows', 3.66))), rings(drawn(into('windows', 2.39)))], [[], [], []], 'no ring before the first comes or once the last is gone, and none at rest');
});

test('in motion each label of the rule fades and rises in as it comes, green rings close on the no of t3 and on its dot after its window, and white rings on each not yet', () => {
  // 1.22 seconds into the rule, 2.4 of the labels have come: yes and no for t1 and t2, whole, and no for t3 at 0.4 strength, 5.952 px low. Green rings
  // came at 1.1 seconds, as it came, on it and on the dot of t3, escalated on March 28, eight days after its window closed: 0.4 closed, they are
  // 6 * 0.744 = 4.464 px out.
  const outside = moving(into('rule', 1.22));
  assert.ok(same([labelsOf(outside, X_RULE), rings(outside)], [[['yes', 104, GREEN, 1], ['no', 132, GREEN, 1], ['no', 165.952, GREEN, 0.4]],
    [[758.4 - 4.464, 149 - 4.464, 18.6 + 8.928, 14 + 8.928, GREEN, 1, 1.5], [X('2026-03-28') - 6.5 - 4.464, 149.5 - 4.464, 13 + 8.928, 13 + 8.928, GREEN, 1, 1.5]]]), 'no for t3 and the rings on it and on its dot');
  // 2.09 seconds in, not yet for t6 at 0.3 strength, 7.136 px low, in the dim color of a label not given, and a white ring 0.3 closed around it.
  const open = moving(into('rule', 2.09));
  assert.ok(same([labelsOf(open, X_RULE).slice(-1), rings(open)], [[['not yet', 251.136, DIM, 0.3]], [[726.9 - 5.352, 233 - 5.352, 50.1 + 10.704, 14 + 10.704, INK, 1, 1.5]]]), 'not yet for t6 and its ring');
  assert.deepEqual([rings(moving(into('rule', 1.09))), rings(moving(into('rule', 1.86))), rings(moving(into('rule', 3.36))), rings(drawn(into('rule', 1.22)))], [[], [], [], []], 'no ring before it comes or once it is gone, and none at rest');
});

test('a month later in motion the line peels off the line of the snapshot and glides on, rings close on the dot that comes and on the labels of the three that waited, and the box closes in', () => {
  // 0.56 seconds into the month, 0.9 of a day has gone by: the line has peeled 0.9 * 516 / 62 px off the line of the snapshot, which is still white,
  // where at rest no second line stands before a whole day has gone by; 1.11 seconds in, 9.15 days, the line glides between whole days at
  // 84 + 39.15 * 516 / 62, where at rest it stands on April 9.
  const uprights_ = (picture) => picture.paths.filter((each) => each.points[0][1] === PLOT.top && each.points[1][1] === PLOT.bottom && each.points[0][0] === each.points[1][0]).map((each) => [each.points[0][0], each.color]);
  const snapshot = X('2026-03-31');
  assert.ok(same([uprights_(moving(into('later', 0.56))), uprights_(drawn(into('later', 0.56))), uprights_(moving(into('later', 1.11))), uprights_(drawn(into('later', 1.11)))],
    [[[snapshot, INK], [84 + 30.9 * 516 / 62, INK]], [[snapshot, INK]], [[snapshot, DIM], [84 + 39.15 * 516 / 62, INK]], [[snapshot, DIM], [X('2026-04-09'), INK]]]), 'the line peeling off and gliding');
  // The dot of t6, escalated on April 1, comes when the line reaches April 2, 0.5 + 2.0 * 2 / 30 seconds in, and a white ring comes with it: 0.09
  // seconds later it is 0.3 closed, 5.352 px out around [342 - 6.5, 233.5, 13, 13]; 0.004 seconds before, there is neither the dot nor its ring.
  const dotOf = (picture) => picture.dots.filter((each) => each.y === Y(5)).map((each) => [each.x, each.alpha]);
  const comes = moving(into('later', 0.5 + 4 / 30 + 0.09)), before = moving(into('later', 0.5 + 4 / 30 - 0.004));
  assert.ok(same([dotOf(comes), rings(comes), dotOf(before), rings(before)], [[[342, 1]], [[335.5 - 5.352, 233.5 - 5.352, 23.704, 23.704, INK, 1, 1.5]], [], []]), 'the dot of t6 and its ring');
  // 3.04 seconds in, the labels a month later have 0.4 of their fade, 5.952 px low, with the heads of their columns, and the box around the label of t6
  // that shipped closes in from 4.464 px out; a month later came at 2.5 seconds and is whole, where 0.08 seconds after it came it had a fifth of its
  // fade, 7.744 px low, and stood whole in its place at rest.
  const labels = moving(into('later', 3.04)), month = (picture) => picture.written.filter((each) => each.text === 'a month later').map((each) => [each.y, each.alpha]);
  assert.ok(same([labelsOf(labels, X_SHIPPED_LATER).map(([text, y, , alpha]) => [text, y, alpha]).slice(4, 6), labels.written.filter((each) => each.y < HEAD + 8 && each.x > X_RULE).map((each) => [each.text, each.y, each.alpha]),
    labels.boxes.filter((each) => each.color === RED && each.y < 376).map((each) => [each.x, each.y, each.w, each.h, each.alpha]), month(labels), month(moving(into('later', 2.58))), month(drawn(into('later', 2.58)))],
  [[['yes', 221.952, 0.4], ['yes', 249.952, 0.4]], [['on 04-30', 73.952, 0.4], ['shipped', 89.952, 0.4], ['rule', 89.952, 0.4]], [[779.536, 226.536, 60.928, 26.928, 0.4]], [[72, 1]], [[79.744, 0.2]], [[72, 1]]]), 'the labels a month later rising in, and the box closing in');
  assert.ok(same(labelsOf(labels, X_RULE_LATER).slice(5), [['yes', 249.952, GREEN, 0.4], ['yes', 277.952, GREEN, 0.4], ['no', 305.952, GREEN, 0.4]]), 'the labels of the rule a month later rising in with them');
  // 3.22 seconds in, green rings 0.4 closed, 4.464 px out, close on the labels of the rule of t6, t7 and t8, the three that waited, labeled now: yes, yes,
  // and no.
  assert.ok(same(rings(moving(into('later', 3.22))), [[868.1 - 4.464, 233 - 4.464, 33.828, 22.928, GREEN, 1, 1.5], [868.1 - 4.464, 261 - 4.464, 33.828, 22.928, GREEN, 1, 1.5], [874.4 - 4.464, 289 - 4.464, 27.528, 22.928, GREEN, 1, 1.5]]), 'the rings on the three that waited');
  assert.deepEqual([rings(moving(into('later', 3.09))), rings(moving(into('later', 3.86))), rings(drawn(into('later', 3.22)))], [[], [], []], 'no ring before they come or once they are gone, and none at rest');
  // In the run of eight tickets across the new year, the escalation of d1 inside its window, filed only a month later, turns its label of the rule from
  // no to yes: 3.04 seconds into the month, the box around that label closes in from 4.464 px out at 0.4 strength, as the box of the labels that shipped.
  const turned = RUNS.find((c) => c.name === 'eight tickets across the new year'), turning = moving(into('later', 3.04), turned.of);
  assert.ok(same(turning.boxes.filter((each) => each.color === RED && each.y < 376).map((each) => [each.x, each.y, each.w, each.h, each.alpha]),
    [[779.536, 86.536, 60.928, 26.928, 0.4], [837.536, 86.536, 60.928, 26.928, 0.4], [779.536, 142.536, 60.928, 26.928, 0.4], [779.536, 226.536, 60.928, 26.928, 0.4]]), 'the boxes of d1, both, and of d3 and d6 as shipped, closing in');
});

test('in motion the results rise in, and the marks of the practice variation drop into their places with their days', () => {
  const bottom = (picture) => picture.written.filter((each) => each.y > 376 && each.y < 440).map((each) => [each.y, each.color, each.alpha]);
  // 0.6 seconds into the results, the result as shipped at 0.2 strength 7.744 px low; 1.58 seconds in, it is whole and the result of the rule at 0.36
  // strength, 8 * (1 - 4 * 0.36^3) = 6.507008 px low.
  assert.ok(same([bottom(moving(into('totals', 0.6))), bottom(moving(into('totals', 1.58)))], [[[393.744, RED, 0.2]], [[386, RED, 1], [410.507008, GREEN, 0.36]]]), 'the results rising in');
  // 0.7 seconds into the practice variation, a fifth of its fade: its line 7.744 px low, and each mark with its day 7.744 px above its place.
  const practice = moving(into('practice', 0.7));
  assert.ok(same([bottom(practice), practice.paths.filter((each) => each.color === AMBER && each.points[0][1] < 376).map((each) => [each.points[0][0], each.points[0][1], each.points[1][1], each.alpha]),
    practice.written.filter((each) => each.color === AMBER && each.y < 376).map((each) => [each.text, each.y, each.alpha])],
  [[[386, RED, 1], [404, GREEN, 1], [429.744, AMBER, 0.2]], [[X('2026-04-03'), 223.256, 241.256, 0.2], [X('2026-04-07'), 251.256, 269.256, 0.2], [X('2026-04-12'), 279.256, 297.256, 0.2]],
    [['04-03', 236.256, 0.2], ['04-07', 264.256, 0.2], ['04-12', 292.256, 0.2]]]), 'the marks dropping into their places with their days');
});

test('in the other runs the rings close on the first of equals and on the first ticket escalated after its window, and never on a single no, a dot that never comes, or a label not given', () => {
  const run = (name) => RUNS.find((c) => c.name === name), at = (c, kind, seconds) => rings(moving(c.line.beats.find((beat) => beat.kind === kind).start + seconds, c.of));
  const equals = run('a window of 35 days, two still open a month later'), eight = run('eight tickets across the new year'), all = run('four tickets all escalated, a window of 7 days'), single = run('a single no, a window of 21 days');
  // With four tickets a label comes every 0.6 seconds. c3 and c4 were opened on the same day, and the youngest ticket with a no is c3, the first of
  // equals: 1.79 seconds into the labels that shipped, 0.09 seconds after it came, its ring is 0.3 closed, where the ring of c4 would come 0.6 seconds
  // later. Among the eight, d1 and d3 were opened on the same day, and the oldest is d1: 0.59 seconds in its ring is 0.3 closed, where the ring of d3
  // would come at 1.1 seconds.
  assert.ok(same([at(equals, 'shipped', 1.79), at(eight, 'shipped', 0.59)], [[[695.048, 143.648, 29.304, 24.704, INK, 1, 1.5]], [[695.048, 87.648, 29.304, 24.704, INK, 1, 1.5]]]), 'the first of equals');
  // A single no is the youngest and the oldest at once, and no ring closes on it: none 1.39 seconds in, 0.09 seconds after it came.
  assert.deepEqual(at(single, 'shipped', 1.39), [], 'no ring on a single no');
  // b2 and b3 are both escalated after their windows, and the caption names b2, the first: 1.19 seconds into the rule, green rings 0.3 closed on its no
  // and on its dot of June 20, which stands at 84 + 20 * 516 / 60 = 256 on an axis of 60 days from May 31.
  assert.ok(same(at(all, 'rule', 1.19), [[753.048, 115.648, 29.304, 24.704, GREEN, 1, 1.5], [244.148, 116.148, 23.704, 23.704, GREEN, 1, 1.5]]), 'the first ticket escalated after its window');
  // The escalation of d6 is filed on the later day itself, and its dot never comes, so no ring closes on it: none 2.66 seconds into the month. c3 and c4
  // are still open a month later, and only c2, labeled yes now, has a green ring 3.22 seconds in.
  assert.deepEqual(at(eight, 'later', 2.66), [], 'no ring on a dot that never comes');
  assert.ok(same(at(equals, 'later', 3.22), [[863.636, 116.536, 33.828, 22.928, GREEN, 1, 1.5]]), 'no ring on a label not given');
});

test('the whole picture in motion is the picture at rest moved as the steps bring each part, for the lesson and five other runs, at every moment', () => {
  let moments = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let k = 0; k * every <= c.line.duration + 1e-9; k += 1) {
      const t = k * every, picture = pictureOf(moving(t, c.of));
      assert.ok(same(picture, inMotion(c, t)), `${c.name} at ${t.toFixed(2)}`);
      moments += 1;
      held += picture[5].length > 0 ? 1 : 0;
      moved += same(picture, pictureOf(drawn(t, c.of))) ? 0 : 1;
    }
    assert.ok(same(pictureOf(moving(999, c.of)), pictureOf(drawn(999, c.of))), `${c.name}: the last picture in motion is the picture at rest`);
  }
  // 30.8 seconds: 1,540 intervals of 0.02 s in the lesson, and 616 of 0.05 s in each other run, each with its moment at 0.
  assert.deepEqual([moments, held > 700, moved > 2000], [1541 + 5 * 617, true, true], `${moments} moments, ${held} with a ring and ${moved} in motion`);
  // What each run is, worked out by hand: for each ticket its label as shipped, its label by the rule, its label by the rule a month later, and its age on
  // the day of the snapshot; the labels that shipped and changed; and where the captions point: the youngest and the oldest ticket with a no, the first
  // ticket escalated after its window, and each dot that comes a month later, with the days the line has moved on when it comes.
  assert.deepEqual(RUNS.map((c) => [c.traced.tickets.map((ticket) => [ticket.shipped, ticket.rule, ticket.ruleLater, daysAnother(ticket.opened, c.traced.today)]), c.traced.shipped.changed, c.traced.rule.changed, scheduleOf(c.traced)]),
    [[[[1, 1, 1, 29], [0, 0, 0, 27], [1, 0, 0, 25], [0, 0, 0, 21], [1, 1, 1, 17], [0, null, 1, 11], [1, null, 1, 7], [0, null, 0, 2]], ['t6'], [], { ages: [7, 1], outside: 2, filed: [[5, 2]], span: 30 }],
      [[[1, 1, 1, 27], [0, 0, 0, 20], [0, null, 0, 7], [1, null, 1, 4], [0, null, 0, 2]], ['a3'], [], { ages: [4, 1], outside: -1, filed: [[2, 20]], span: 30 }],
      [[[1, 1, 1, 27], [1, 0, 0, 23], [1, 0, 0, 18], [1, null, 1, 4]], [], [], { ages: [], outside: 1, filed: [], span: 30 }],
      [[[0, 0, 0, 44], [1, null, 1, 25], [0, null, null, 3], [0, null, null, 3]], ['c3'], [], { ages: [2, 0], outside: -1, filed: [[2, 2]], span: 30 }],
      [[[0, 0, 1, 30], [1, 1, 1, 28], [0, 0, 0, 30], [1, 0, 0, 22], [1, 0, 0, 15], [0, null, 0, 10], [1, null, 1, 6], [0, null, 0, 2]], ['d1', 'd3', 'd6'], ['d1'], { ages: [7, 0], outside: 3, filed: [[2, 11]], span: 30 }],
      [[[1, 1, 1, 30], [0, null, 0, 16], [1, null, 1, 11]], ['e2'], [], { ages: [], outside: -1, filed: [[1, 20]], span: 30 }]]);
});

test('every step starts and ends on the picture at rest, with no ring, and the picture at rest never holds a ring', () => {
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}: ${beat.kind} at ${t}`);
      }
    }
    for (let k = 0; k * 0.05 <= c.line.duration + 1e-9; k += 1) assert.equal(drawn(k * 0.05, c.of).strokes.length, 0, `${c.name}: no ring at rest at ${k * 0.05}`);
  }
  const calls = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(calls.ctx, scene(t));
  assert.deepEqual([...calls.calls].sort(), ['arc', 'beginPath', 'fill', 'fillRect', 'fillText', 'lineTo', 'moveTo', 'rect', 'stroke', 'strokeRect'], 'in motion the rings are outlined boxes, and nothing else is drawn another way');
});

test('at rest nothing rises, grows, glides or closes in: each part comes whole where it stands, or fades in where it stands', () => {
  // 1.28 seconds in, t5 stands whole in its place with its dot; 2.32 seconds in, the line of the snapshot is whole at 0.2 strength, its word in its place.
  const rows = drawn(1.28), snap = drawn(2.32);
  assert.ok(same([rows.written.filter((each) => each.x === PLOT.left - 12).map((each) => [each.text, each.y, each.alpha]).slice(-1), rows.dots.filter((each) => each.y < 376).map((each) => [each.y, each.alpha]).slice(-1),
    snap.paths.filter((each) => each.color === INK && each.points[0][1] === PLOT.top).map((each) => [each.points[1][1], each.alpha]), snap.written.filter((each) => each.text === 'snapshot').map((each) => [each.y, each.alpha])],
  [[['t5', 216, 1]], [[212, 1]], [[PLOT.bottom, 0.2]], [[72, 0.2]]]), 'the rows and the line of the snapshot');
  // 0.89 seconds into the labels that shipped, no for t2 stands whole in its place; 1.22 seconds into the windows, the window of t3 is whole; 2.39
  // seconds in, so is the open window of t7.
  const wide = 14 * 516 / 62;
  assert.ok(same([labelsOf(drawn(into('shipped', 0.89)), X_SHIPPED), drawn(into('windows', 1.22)).rects.filter((each) => each.y < 376).map((each) => each.w), drawn(into('windows', 2.39)).boxes.filter((each) => each.y < 376).map((each) => each.w),
    labelsOf(drawn(into('rule', 2.09)), X_RULE).slice(-1)],
  [[['yes', 104, RED, 1], ['no', 132, RED, 1]], [wide, wide, wide], [wide, wide], [['not yet', 244, DIM, 1]]]), 'the labels and the windows');
  // 3.04 seconds into the month, the box around the label of t6 stands at its size at 0.4 strength, and the labels in their places; 0.7 seconds into
  // the practice variation, the marks and their days stand in their places; and the lines at the bottom fade in where they stand.
  const labels = drawn(into('later', 3.04)), practice = drawn(into('practice', 0.7));
  assert.ok(same([labels.boxes.filter((each) => each.color === RED && each.y < 376).map((each) => [each.x, each.y, each.w, each.h, each.alpha]), labelsOf(labels, X_SHIPPED_LATER).map(([, y]) => y).slice(4, 6),
    practice.paths.filter((each) => each.color === AMBER && each.points[0][1] < 376).map((each) => [each.points[0][1], each.alpha]), practice.written.filter((each) => each.y > 376 && each.y < 440).map((each) => [each.y, each.alpha]),
    drawn(into('totals', 1.58)).written.filter((each) => each.y > 376 && each.y < 440).map((each) => [each.y, each.alpha])],
  [[[784, 231, 52, 18, 0.4]], [216, 244], [[231, 0.2], [259, 0.2], [287, 0.2]], [[386, 1], [404, 1], [422, 0.2]], [[386, 1], [404, 0.36]]]), 'the box, the marks and the lines at the bottom');
});
