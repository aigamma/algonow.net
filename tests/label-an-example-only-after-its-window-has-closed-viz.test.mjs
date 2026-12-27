// The lesson animation must replay the real labels: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dayNumber, dayText, daysBetween, asShipped, label, readyOn, textOf, tally, changed, listOf, axisOf, dayX, rowY,
  PLOT, ROW_TOP, ROW_GAP, BAR, X_NOTE, TICK_DAYS, X_SHIPPED, X_RULE, X_SHIPPED_LATER, X_RULE_LATER, HEAD_GROUP, HEAD, W, H } from '../scenarios/label-an-example-only-after-its-window-has-closed/visuals/labelWindowModel.js';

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
// A context that writes down what is drawn: texts, lines, dots, filled bars, and outlined boxes, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const paths = [];
  const dots = [];
  const rects = [];
  const boxes = [];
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
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, paths, dots, rects, boxes };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
