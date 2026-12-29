// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, floorDiv, asSeconds, inWindow, reading, filed, moment, told, counted, unitsOf, joined, dayWords, sourcesOf, some, rowY, UNITS, DAY, X_NOTE, ROWS, LINES, ROOM, W, H, STEP_MS, COME } from '../scenarios/read-a-timestamp-in-the-unit-that-fits-the-window/visuals/stampUnitsModel.js';
import { DROP } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/read-a-timestamp-in-the-unit-that-fits-the-window/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('events.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('stamps.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written_ = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written_.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written_.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written: written_, rects, clears };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the ten events with their source and their stamp as it was written, the day each is filed under as shipped, and how the rule reads each: its unit, its moment and its day, or nothing when it is set aside.
const START = 1704067200, BATCH = 1767225600, END = 1767398400;
const LINES_ = [{ id: 1, source: 'api', stamp: '1767225600.5', old: 20454, fresh: ['seconds', '2026-01-01 00:00:00', 20454] }, { id: 2, source: 'web', stamp: '1767225660000', old: 20454000, fresh: ['milliseconds', '2026-01-01 00:01:00', 20454] },
  { id: 3, source: 'export', stamp: '1767225720000000', old: 20454001388, fresh: ['microseconds', '2026-01-01 00:02:00', 20454] }, { id: 4, source: 'api', stamp: '1767229200.25', old: 20454, fresh: ['seconds', '2026-01-01 01:00:00', 20454] },
  { id: 5, source: 'web', stamp: '1767232800123', old: 20454083, fresh: ['milliseconds', '2026-01-01 02:00:00', 20454] }, { id: 6, source: 'web', stamp: '0', old: 0, fresh: null },
  { id: 7, source: 'export', stamp: '1767312000000000', old: 20455000000, fresh: ['microseconds', '2026-01-02 00:00:00', 20455] }, { id: 8, source: 'api', stamp: '1767315600', old: 20455, fresh: ['seconds', '2026-01-02 01:00:00', 20455] },
  { id: 9, source: 'web', stamp: '1767319200456', old: 20455083, fresh: ['milliseconds', '2026-01-02 02:00:00', 20455] }, { id: 10, source: 'api', stamp: '1767322800000', old: 20455125, fresh: ['milliseconds', '2026-01-02 03:00:00', 20455] }];
const inBatch = (day) => day === 20454 || day === 20455;
// Places in the picture, worked out apart from the model. An event has a line: the first at 92 and the others 21 apart, under headings at 72. Its id stands at 28, its source at 56, its stamp at 112, its day as shipped at 252, and the reading of the rule at 392, 492 and 644:
// the unit, the moment and the day. A box of 6 stands 12 left of a day as shipped that is no day of the batch, 7 above its line, and of a reading of the rule that files the event under a day of the batch. Under the lines, at 304 and 320, stand the first moment of the batch
// in three units and the window of the rule.
const Y = (place) => 92 + 21 * place;
const TITLE = '3 of 10 events are filed under a day of the batch as shipped, and 9 of 10 with the rule';
const SECOND = 'a stamp is a number counted from the first moment of 1970; nothing in the number says which unit it is counted in';
const UNITS_LINE = 'the first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds';
const WINDOW_LINE = 'the window is from 2024-01-01 to 2026-01-03: a stamp is read in the one unit that puts it inside';
const PRACTICE = 'practice: as shipped a source keeps its last unit: api milliseconds, web milliseconds, export microseconds';
const PRACTICE_MIXED = 'practice: with the answer 1 of 3 sources writes more than one unit: api';
const OLD_LINE = 'as shipped: 3 of 10 events under a day of the batch, 6 under later days and 1 under earlier days';
const NEW_LINE = 'with the rule: 9 of 10 events under a day of the batch, 1 set aside; 3 in seconds, 4 in milliseconds, 2 in microseconds';
const PRACTICE_LINE = 'practice: a source that changes its unit shows in its list';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the headings, the events and the two lines under them, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn.
const wantedTable = (now) => [['id', 28, 72, DIM, 1], ['source', 56, 72, DIM, 1], ['stamp', 112, 72, DIM, 1], ...((now.shipped ?? 0) > 0 ? [['as shipped', 252, 72, DIM, 1]] : []), ...((now.ruled ?? 0) > 0 ? [['with the rule', 392, 72, DIM, 1]] : []),
  ...LINES_.slice(0, now.rows ?? 0).flatMap((line, place) => [[String(line.id), 28, Y(place), INK, 1], [line.source, 56, Y(place), DIM, 1], [line.stamp, 112, Y(place), INK, 1],
    ...(place < (now.shipped ?? 0) ? [[`day ${line.old}`, 252, Y(place), inBatch(line.old) ? INK : RED, 1]] : []),
    ...(place < (now.ruled ?? 0) ? (line.fresh === null ? [['set aside', 392, Y(place), DIM, 1]] : [[line.fresh[0], 392, Y(place), GREEN, 1], [line.fresh[1], 492, Y(place), DIM, 1], [`day ${line.fresh[2]}`, 644, Y(place), INK, 1]]) : [])]),
  ...((now.unitsLine ?? 0) > 0 ? [[UNITS_LINE, 28, 304, INK, four(now.unitsLine)]] : []), ...((now.windowLine ?? 0) > 0 ? [[WINDOW_LINE, 28, 320, GREEN, four(now.windowLine)]] : [])];
// What the boxes must be: a red box before each day as shipped that is no day of the batch, and a green one before each reading of the rule.
const wantedBoxes = (now) => LINES_.slice(0, now.rows ?? 0).flatMap((line, place) => [...(place < (now.shipped ?? 0) && !inBatch(line.old) ? [[240, Y(place) - 7, 6, 6, RED, 1]] : []), ...(place < (now.ruled ?? 0) && line.fresh !== null ? [[380, Y(place) - 7, 6, 6, GREEN, 1]] : [])]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed_) => { const given = { ...data, ...changed_ }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const rule = (stamp) => inWindow(stamp, START, END);
const refusal = (stamp, start = START, end = END) => { try { inWindow(stamp, start, end); } catch (error) { return `${error.name}: ${error.message}`; } return 'not refused'; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.day, data.start, data.batch, data.end, data.units, data.events.map((event) => [event[0], event[1], String(event[2])]), data.practice.length, JSON.stringify(data.practice) === JSON.stringify(data.events),
    trace.events.map((row) => [row.id, row.source, row.text, row.shipped, row.rule === null ? null : [row.rule.unit, row.rule.moment, row.rule.day]]), trace.window, trace.batch, trace.shipped.counted, trace.shipped.aside, trace.rule.counted, trace.rule.aside, trace.rule.days,
    trace.rule.units, trace.practice.shipped, trace.practice.answer, trace.practice.mixed],
    [86400, START, BATCH, END, [['seconds', 1], ['milliseconds', 1000], ['microseconds', 1000000]], LINES_.map((line) => [line.id, line.source, line.stamp]), 10, true, LINES_.map((line) => [line.id, line.source, line.stamp, line.old, line.fresh]), [START, END],
      [[20454, '2026-01-01'], [20455, '2026-01-02']], [3, 6, 1], [], [9, 0, 0], [6], [[20454, [1, 2, 3, 4, 5]], [20455, [7, 8, 9, 10]]], [['seconds', 3], ['milliseconds', 4], ['microseconds', 2]], [['api', 'milliseconds'], ['web', 'milliseconds'], ['export', 'microseconds']],
      [['api', ['seconds', 'milliseconds']], ['web', ['milliseconds']], ['export', ['microseconds']]], ['api']]);
  // The lesson once more, by hand: the day of each stamp read as seconds, the unit that puts each stamp between the two ends of the window, and the day of that reading.
  const stamps = LINES_.map((line) => Number(line.stamp));
  const unitOf = (stamp) => [['seconds', 1], ['milliseconds', 1000], ['microseconds', 1000000]].filter(([unit, per]) => stamp / per >= START && stamp / per < END).map(([unit, per]) => [unit, Math.floor(stamp / per / 86400)]);
  assert.deepEqual([stamps.map((stamp) => Math.floor(stamp / 86400)), stamps.map(unitOf), 1767225600 / 86400, 1767398400 / 86400 - 1, (1767398400 - 1704067200) / 86400, 1767398400 / 1704067200 < 1000],
    [LINES_.map((line) => line.old), LINES_.map((line) => (line.fresh === null ? [] : [[line.fresh[0], line.fresh[2]]])), 20454, 20455, 733, true],
    'three stamps read as seconds lie on days 20454 and 20455; the others lie from day 20454000 on, and the zero on day 0; read in the unit that fits the window, nine stamps lie on those two days, and the zero fits in no unit');

  // The port of the functions, against what Python gives: for 30 stamps made by hand the day as shipped, the reading of the rule in the window of the lesson and in 5 other windows, and what is told; for 5 lists of them how they are filed and counted each way, and the units of
  // each source by both versions of the practice variation; and 12 moments.
  const same = (stamp, start, end, wanted) => {
    if (wanted.error) return assert.throws(() => inWindow(stamp, start, end), named(wanted.error, wanted.says), `${stamp} ${start} ${end}`);
    const [seconds, unit] = inWindow(stamp, start, end);
    return assert.deepEqual([seconds, unit, floorDiv(seconds, DAY), wanted.moment === null ? null : moment(seconds)], [wanted.seconds, wanted.unit, wanted.day, wanted.moment], `${stamp} ${start} ${end}`);
  };
  for (const [stamp, text, day, read, tale, others] of python.stamps) {
    assert.deepEqual([String(stamp), floorDiv(asSeconds(stamp)[0], DAY), asSeconds(stamp)[1], told(stamp, START, END)], [text, day, 'seconds', tale], text);
    same(stamp, START, END, read);
    python.windows.forEach(([start, end], place) => same(stamp, start, end, others[place]));
  }
  for (const entry of python.lists) {
    const before = JSON.stringify(entry.events);
    const old = filed(entry.events, asSeconds), fresh = filed(entry.events, rule);
    assert.deepEqual([[old[0], old[1], counted(old[0], 20454, 20455)], [fresh[0], fresh[1], counted(fresh[0], 20454, 20455)], [unitsOf(entry.events, START, END, false), unitsOf(entry.events, START, END, true), unitsOf(entry.events, START, END)]],
      [entry.shipped, entry.rule, [...entry.units, entry.units[1]]], before.slice(0, 80));
    assert.equal(JSON.stringify(entry.events), before, 'the events are as they were');
  }
  for (const [seconds, text] of python.moments) assert.equal(moment(seconds), text, String(seconds));
  assert.deepEqual([python.stamps.length, python.windows, python.lists.length, python.moments.length, python.stamps.filter((row) => row[3].error).length, python.stamps.filter((row) => row[3].error).every((row) => row[3].error === 'ValueError')],
    [30, [[1767225600, 1767312000], [1767225660, 1767225661], [1767225660, 1767225660], [1, 10000000000000], [0, 1]], 5, 12, 16, true]);

  // The same functions, against what they must give, worked out by hand.
  assert.deepEqual([floorDiv(1767225660000, 86400), floorDiv(1767225600.5, 86400), floorDiv(-5, 86400), floorDiv(-86400, 86400), floorDiv(-86401, 86400), floorDiv(0, 86400), floorDiv(86399, 86400), floorDiv(86400, 86400), floorDiv(1767312000000000, 86400),
    floorDiv(4e15, 86400), floorDiv(7, 2), floorDiv(-7, 2), floorDiv(0.086399, 86400), floorDiv(-0.086399, 86400), floorDiv(-86400.25, 86400), floorDiv(-1767225600.5, 86400), asSeconds(5), rule(1767225600), rule(1767225600.5), rule(1767225660000), rule(1767225720000000), rule(START), rule(START * 1000), rule(START * 1000000), rule(END - 0.001)[1], rule(END * 1000 - 1)[1],
    rule(END * 1000000 - 1)[1], inWindow(1767225660000, 1767225660, 1767225661), inWindow(1, 1, 10000000000000), inWindow(86399, 0, 1)],
    [20454000, 20454, -1, -1, -2, 0, 0, 1, 20455000000, 46296296296, 3, -4, 0, -1, -2, -20455, [5, 'seconds'], [1767225600, 'seconds'], [1767225600.5, 'seconds'], [1767225660, 'milliseconds'], [1767225720, 'microseconds'], [START, 'seconds'], [START, 'milliseconds'], [START, 'microseconds'], 'seconds',
      'milliseconds', 'microseconds', [1767225660, 'milliseconds'], [1, 'seconds'], [0.086399, 'microseconds']],
    'a division that rounds down gives minus 1 for minus 5 over the seconds of a day, as Python does; the start of the window is inside it in every unit, and so is the last moment before its end');
  assert.deepEqual([refusal(0), refusal(END), refusal(START - 0.001), refusal(END * 1000), refusal(START * 1000 - 1), refusal(-5), refusal(1000000000), refusal(1767225660000, 1767225660, 1767225660), refusal(1767225660000, 1, 10000000000000), refusal(1704067200, 0, END),
    refusal(NaN), refusal(Infinity), refusal(undefined), refusal('1767225600'), refusal(null)],
    ['ValueError: no single unit puts 0 between 1704067200 and 1767398400', 'ValueError: no single unit puts 1767398400 between 1704067200 and 1767398400', 'ValueError: no single unit puts 1704067199.999 between 1704067200 and 1767398400',
      'ValueError: no single unit puts 1767398400000 between 1704067200 and 1767398400', 'ValueError: no single unit puts 1704067199999 between 1704067200 and 1767398400', 'ValueError: no single unit puts -5 between 1704067200 and 1767398400',
      'ValueError: no single unit puts 1000000000 between 1704067200 and 1767398400', 'ValueError: no single unit puts 1767225660000 between 1767225660 and 1767225660', 'ValueError: no single unit puts 1767225660000 between 1 and 10000000000000',
      'ValueError: no single unit puts 1704067200 between 0 and 1767398400', 'ValueError: no single unit puts NaN between 1704067200 and 1767398400', 'ValueError: no single unit puts Infinity between 1704067200 and 1767398400',
      'TypeError: a stamp is a number', 'TypeError: a stamp is a number', 'TypeError: a stamp is a number'],
    'zero, the end of the window, the moment before its start, a stamp of 2001 and a stamp that fits a wide window in two units: each is refused with the stamp and the window in the message; a text, even one of digits, is no stamp, as in Python');
  const few = [[3, 'api', 1767312000], [1, 'web', 1767311999999], [2, 'api', 1767312000.5], [7, 'web', 0], [8, 'web', END]];
  assert.deepEqual([filed(data.events, asSeconds), filed(data.events, rule), filed(few, rule), filed([], rule), filed(few, asSeconds)[0].map((day) => day[0]), counted([[5, [1]], [6, [2, 3]], [7, [4]], [4, [9, 10]], [8, [7, 8]]], 5, 7), counted([], 1, 2), counted([[5, [1, 2]]], 5, 5),
    counted([[4, [1]], [6, [2, 3]]], 5, 5), moment(0), moment(59.999), moment(86400), moment(951782400), moment(1709251199.25), moment(59.9999996), moment(59.9999994), told(1767225600.5, START, END), told(0, START, END), told(END, START, END),
    told(1767322800000, START, END), told(START, START, END)],
    [[[[0, [6]], [20454, [1, 4]], [20455, [8]], [20454000, [2]], [20454083, [5]], [20455083, [9]], [20455125, [10]], [20454001388, [3]], [20455000000, [7]]], []], [[[20454, [1, 2, 3, 4, 5]], [20455, [7, 8, 9, 10]]], [6]], [[[20454, [1]], [20455, [3, 2]]], [7, 8]], [[], []],
      [0, 20455, 20456, 20454999], [4, 2, 2], [0, 0, 0], [2, 0, 0], [0, 2, 1], '1970-01-01 00:00:00', '1970-01-01 00:00:59', '1970-01-02 00:00:00', '2000-02-29 00:00:00', '2024-02-29 23:59:59', '1970-01-01 00:01:00', '1970-01-01 00:00:59',
      'seconds       2026-01-01 00:00:00', 'set aside', 'set aside', 'milliseconds  2026-01-02 03:00:00', 'seconds       2024-01-01 00:00:00'],
    'the days of a filing stand in order, each with its ids in the order they came; the first and the last day of the batch count as days of the batch; and a moment is rounded to a millionth of a second before the part of a second is cut off');
  assert.throws(() => filed([[1, 'api', 1]], () => { throw new TypeError('no number'); }), named('TypeError', 'no number'), 'only a refusal is set aside');
  assert.throws(() => told('1767225600', START, END), named('TypeError', 'a stamp is a number'), 'a stamp that is no number is not told as set aside');
  assert.throws(() => filed([[1, 'api', null]], rule), named('TypeError', 'a stamp is a number'));
  assert.deepEqual([reading(1767225660000, START, END), reading(0, START, END), reading(END, START, END)], [[1767225660, 'milliseconds'], null, null]);
  assert.throws(() => reading(undefined, START, END), named('TypeError', 'a stamp is a number'));
  assert.throws(() => unitsOf([[1, 'api', '5']], START, END), named('TypeError', 'a stamp is a number'));
  const mixedUp = [[1, 'web', 1767225600000000], [2, 'web', 1767225600], [3, 'probe', 0], [4, 'web', 1767225600000000], [5, 'api', 1767225600000], [6, 'web', 1767225600000], [7, 'web', 1767225601], [8, 'probe', END]];
  assert.deepEqual([unitsOf(mixedUp, START, END), unitsOf(mixedUp, START, END, false), unitsOf([], START, END), unitsOf(mixedUp, 1767225600, 1767225601), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), dayWords([[5, ''], [5, '']]),
    dayWords([[5, ''], [6, '']]), dayWords([[5, ''], [9, '']]), sourcesOf([{ source: 'b' }, { source: 'a' }, { source: 'b' }]), some(0, 'day', 'days'), some(1, 'day', 'days'), some(2, 'day', 'days'), [0, 1, 9].map(rowY), UNITS, DAY, X_NOTE, ROWS, LINES, ROOM],
    [[['web', ['microseconds', 'seconds', 'milliseconds']], ['api', ['milliseconds']]], [['web', 'seconds'], ['api', 'milliseconds']], [], [['web', ['microseconds', 'seconds', 'milliseconds']], ['api', ['milliseconds']]], '', 'a', 'a and b', 'a, b and c', 'day 5',
      'days 5 and 6', 'days 5 to 9', ['b', 'a'], '0 days', '1 day', '2 days', [92, 113, 281], [['seconds', 1], ['milliseconds', 1000], ['microseconds', 1000000]], 86400, 28,
      { head: 72, top: 92, pitch: 21, source: 56, stamp: 112, shipped: 252, unit: 392, moment: 492, day: 644, box: 6, boxLeft: 12, boxUp: 7 }, { units: 304, window: 320 },
      { events: [2, 10], practice: [1, 10], id: 99, source: 6, sources: 3, stamp: 4e15, places: 3, last: 4102444800, batch: [1, 7] }],
    'each source has its units once, in the order in which they came, and a source whose stamps are all refused has no entry; as shipped a source has the unit of its last stamp');

  // Inputs that the picture refuses, each with the name of its error. Each is the lesson with one thing changed.
  const UNITS_ = 'a day of 86400 seconds and the units seconds, milliseconds, microseconds';
  const WINDOW_ = 'a window that starts, has its batch and ends at the start of a day after 1970 and before 2100, with 1 to 7 days of batch and an end less than a thousand times its start';
  const ROOM_ = '2 to 10 events and 1 to 10 of the practice variation, each with an id from 1 to 99, once, a source of 6 small letters at most, 3 sources at most, and a stamp from 0 to 4000000000000000 with 3 places at most';
  const row = (changes, of = 'events') => ({ [of]: data[of].map((line, place) => (place === 1 ? changes(line) : line)) });
  // Every event of the web client with another source in its place, so that there are still three sources.
  const renamed = (name, of = 'events') => ({ [of]: data[of].map(([id, source, stamp]) => [id, source === 'web' ? name : source, stamp]) });
  const letters = ['a'];
  const eleventh = [11, 'api', 1767225600];
  for (const [given, message] of [[{ day: 86401 }, UNITS_], [{ day: '86400' }, UNITS_], [{ day: undefined }, UNITS_], [{ units: data.units.slice(0, 2) }, UNITS_], [{ units: [data.units[1], data.units[0], data.units[2]] }, UNITS_],
    [{ units: [['seconds', 1], ['milliseconds', 100], ['microseconds', 1000000]] }, UNITS_], [{ units: [...data.units, ['nanoseconds', 1000000000]] }, UNITS_], [{ units: null }, UNITS_], [{ start: START + 1 }, WINDOW_], [{ start: 0 }, WINDOW_], [{ start: -86400 }, WINDOW_],
    [{ start: START + 0.5 }, WINDOW_], [{ start: String(START) }, WINDOW_], [{ start: undefined }, WINDOW_], [{ start: BATCH + 86400 }, WINDOW_], [{ start: 86400 }, WINDOW_], [{ batch: BATCH + 1 }, WINDOW_], [{ batch: END }, WINDOW_], [{ batch: END + 86400 }, WINDOW_],
    [{ batch: END - 8 * 86400 }, WINDOW_], [{ batch: null }, WINDOW_], [{ end: END + 1 }, WINDOW_], [{ end: 4102531200, batch: 4102444800 }, WINDOW_], [{ end: undefined }, WINDOW_], [{ end: 'soon' }, WINDOW_],
    [{ events: data.events.slice(0, 1) }, ROOM_], [{ events: [...data.events, eleventh] }, ROOM_], [{ events: [] }, ROOM_], [{ events: 'none' }, ROOM_], [{ events: null }, ROOM_], [{ events: [null, null] }, ROOM_], [{ events: ['abc', 'def'] }, ROOM_],
    [row(([id, source, stamp]) => [id, source]), ROOM_], [row(([id, source, stamp]) => [id, source, stamp, 0]), ROOM_], [row(([id, source, stamp]) => [1, source, stamp]), ROOM_], [row(([id, source, stamp]) => [0, source, stamp]), ROOM_],
    [row(([id, source, stamp]) => [100, source, stamp]), ROOM_], [row(([id, source, stamp]) => [2.5, source, stamp]), ROOM_], [row(([id, source, stamp]) => ['2', source, stamp]), ROOM_], [renamed('webpage'), ROOM_], [renamed('Web'), ROOM_], [renamed(''), ROOM_], [renamed(5), ROOM_], [renamed(letters), ROOM_], [renamed('a b'), ROOM_], [renamed('web2'), ROOM_], [renamed('we{'), ROOM_],
    [renamed('WEB'), ROOM_], [renamed(null), ROOM_], [renamed('wEb', 'practice'), ROOM_], [row(([id, source, stamp]) => [id, 'probe', stamp]), ROOM_], [row(([id, source, stamp]) => [id, source, -1]), ROOM_], [row(([id, source, stamp]) => [id, source, 4000000000000001]), ROOM_],
    [row(([id, source, stamp]) => [id, source, 0.1234]), ROOM_], [row(([id, source, stamp]) => [id, source, '0']), ROOM_], [row(([id, source, stamp]) => [id, source, null]), ROOM_], [row(([id, source, stamp]) => [id, source, NaN]), ROOM_],
    [row(([id, source, stamp]) => [id, source, Infinity]), ROOM_], [row(([id, source, stamp]) => [id, source, undefined]), ROOM_], [{ practice: [] }, ROOM_], [{ practice: [...data.practice, eleventh] }, ROOM_], [{ practice: null }, ROOM_],
    [row(([id, source, stamp]) => [1, source, stamp], 'practice'), ROOM_], [row(([id, source, stamp]) => [id, 'probe', stamp], 'practice'), ROOM_], [row(([id, source, stamp]) => [id, source, -1], 'practice'), ROOM_], [{ practice: [null] }, ROOM_]]) {
    assert.throws(() => buildTrace({ ...data, ...given }), named('ValueError', message), JSON.stringify(given).slice(0, 160));
  }
  assert.deepEqual([buildTrace({ ...data, ...row(([id, source, stamp]) => [id, source, 4e15]) }).events[1].shipped, buildTrace({ ...data, ...row(([id, source, stamp]) => [99, source, stamp]) }).events[1].id, buildTrace({ ...data,
    events: data.events.map((line) => [line[0], line[1] === 'export' ? 'zzzzzz' : line[1], line[2]]) }).events[2].source, buildTrace({ ...data, batch: END - 7 * 86400 }).batch.map((day) => day[0]), buildTrace({ ...data, end: 4102444800, batch: 4102444800 - 86400 }).batch,
    buildTrace({ ...data, start: BATCH }).window, buildTrace({ ...data, practice: data.practice.slice(0, 1) }).practice.answer],
    [46296296296, 99, 'zzzzzz', [20449, 20455], [[47481, '2099-12-31'], [47481, '2099-12-31']], [BATCH, END], [['api', ['seconds']]]],
    'the largest stamp, an id of 99, a source of six letters, seven days of batch, a window that ends with the last day before 2100, a window that starts with its batch, and one event of the practice variation are inside the room');

  // Other inputs, on which the stamps fall another way, and what stands at the edge of the room.
  const small = other({ end: 1767312000, events: [[4, 'web', 1767225600000], [9, 'web', 1767229200]], practice: [[1, 'web', 1767225600000]] });
  const names = ['export', 'mobile', 'server'];
  const wide_ = () => other({ end: BATCH + 7 * 86400, events: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((place) => [90 + place, names[place % 3], (BATCH + 60000 * place) * 1000000]),
    practice: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((place) => [90 + place, names[place % 3], (BATCH + 60 * place) * [1, 1000, 1000000][Math.floor(place / 3) % 3]]) });
  const aside2 = other({ events: [[1, 'api', 1735689600], [2, 'api', 0], [3, 'web', 2500000000000], [4, 'export', 1767225720000000], [5, 'web', 1735689600000]], practice: [[1, 'api', 1767225600], [2, 'api', 1767225600000], [3, 'api', 1767225600000000], [4, 'web', 0], [5, 'web', 1767225601]] });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 304, 320, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([small.traced.practice.events, buildTrace({ ...data, ...renamed('aaaaaa') }).events[1].source, buildTrace({ ...data, ...renamed('zzzzzz') }).events[1].source], [[[1, 'web', 1767225600000]], 'aaaaaa', 'zzzzzz'],
    'the practice variation keeps its own events in the trace, and a source may be six times the first or the last letter');
  assert.deepEqual([small.traced.batch, small.traced.shipped, small.traced.rule, small.traced.practice.shipped, small.traced.practice.answer, small.traced.practice.mixed, lines(small), small.words, table(end(small)), boxes(end(small)),
    [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(seconds).rows), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[1].start + seconds).shipped), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[4].start + seconds).ruled),
    [small.of(999).rows, small.of(999).shipped, small.of(999).ruled]],
    [[[20454, '2026-01-01'], [20454, '2026-01-01']], { counted: [1, 1, 0], aside: [], days: [[20454, [9]], [20454000, [4]]] }, { counted: [2, 0, 0], aside: [], days: [[20454, [4, 9]]], units: [['seconds', 1], ['milliseconds', 1], ['microseconds', 0]] }, [['web', 'milliseconds']],
      [['web', ['milliseconds']]], [],
      ['1 of 2 events are filed under a day of the batch as shipped, and 2 of 2 with the rule', UNITS_LINE, 'the window is from 2024-01-01 to 2026-01-02: a stamp is read in the one unit that puts it inside', 'practice: as shipped a source keeps its last unit: web milliseconds',
        'practice: with the answer 0 of 1 source write more than one unit', 'as shipped: 1 of 2 events under a day of the batch, 1 under later days and 0 under earlier days',
        'with the rule: 2 of 2 events under a day of the batch, 0 set aside; 1 in seconds, 1 in milliseconds, 0 in microseconds', PRACTICE_LINE],
      ['2 events from 1 source: web. Each has a stamp, a number counted from the first moment of 1970. The stamp of event 4 is 1767225600000.',
        'As shipped every stamp is read as seconds, and an event is filed under the day that its stamp divided by 86400 gives. 1 of 2 events land on a day of the batch, day 20454.',
        'The other event is filed elsewhere: 1 under later days and 0 under earlier days. A stamp can be counted in another unit: the first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds.',
        'The rule: a time has to lie in a window, here from 2024-01-01 to 2026-01-02. A stamp is tried in each unit and read in the one unit that puts it inside the window. A stamp that no unit puts there is set aside.',
        'With the rule 1 stamp is read as seconds, 1 as milliseconds and 0 as microseconds, and 0 events are set aside.', 'With the rule 2 of 2 events are filed under a day of the batch, where it was 1 as shipped. No event is set aside.',
        'Practice variation: 0 of 1 source write more than one unit. As shipped each source keeps the unit of its last stamp, and with the answer every unit that it wrote, in the order in which they came.'],
      [['id', 28, 72, DIM, 1], ['source', 56, 72, DIM, 1], ['stamp', 112, 72, DIM, 1], ['as shipped', 252, 72, DIM, 1], ['with the rule', 392, 72, DIM, 1], ['4', 28, 92, INK, 1], ['web', 56, 92, DIM, 1], ['1767225600000', 112, 92, INK, 1], ['day 20454000', 252, 92, RED, 1],
        ['milliseconds', 392, 92, GREEN, 1], ['2026-01-01 00:00:00', 492, 92, DIM, 1], ['day 20454', 644, 92, INK, 1], ['9', 28, 113, INK, 1], ['web', 56, 113, DIM, 1], ['1767229200', 112, 113, INK, 1], ['day 20454', 252, 113, INK, 1], ['seconds', 392, 113, GREEN, 1],
        ['2026-01-01 01:00:00', 492, 113, DIM, 1], ['day 20454', 644, 113, INK, 1], [UNITS_LINE, 28, 304, INK, 1], ['the window is from 2024-01-01 to 2026-01-02: a stamp is read in the one unit that puts it inside', 28, 320, GREEN, 1]],
      [[240, 85, 6, 6, RED, 1], [380, 85, 6, 6, GREEN, 1], [380, 106, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [2, 2, 2]],
    'two events of one source and a batch of one day: the stamp in milliseconds is filed far ahead as shipped, in red with a red box, and both are filed under day 20454 with the rule');
  const plain = other({ events: [[1, 'api', 1767225600], [2, 'api', 1767229200.5]] });
  const lone = other({ events: [[1, 'api', 1767225600], [2, 'web', 2500000000000]] });
  assert.deepEqual([plain.traced.shipped.counted, plain.traced.rule.counted, plain.words[2], plain.words[5], boxes(end(plain)), lone.traced.shipped.counted, lone.traced.rule.aside, lone.words[2].startsWith('The other event is filed elsewhere: 1 under later days and 0 under earlier days. A stamp can be counted'), lone.words[5], aside2.traced.events.map((row) => row.told),
    wide_().words[6]],
    [[2, 0, 0], [2, 0, 0], 'No event is filed elsewhere here. A stamp can be counted in another unit: the first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds.',
      'With the rule 2 of 2 events are filed under a day of the batch, where it was 2 as shipped. No event is set aside.', [[380, 85, 6, 6, GREEN, 1], [380, 106, 6, 6, GREEN, 1]], [1, 1, 0], [2],
      true, 'With the rule 1 of 2 events are filed under a day of the batch, where it was 1 as shipped. Event 2 is set aside: no unit puts its stamp, 2500000000000, inside the window.',
      ['seconds       2025-01-01 00:00:00', 'set aside', 'set aside', 'microseconds  2026-01-01 00:02:00', 'milliseconds  2025-01-01 00:00:00'],
      'Practice variation: 3 of 3 sources write more than one unit, export, mobile and server. As shipped each source keeps the unit of its last stamp, and with the answer every unit that it wrote, in the order in which they came.'],
    'two stamps in seconds are filed under the batch both ways, and no box is red; one stamp that no unit puts inside the window is named with its stamp, which is not its day as shipped; and three sources with more than one unit are named with an and');
  assert.deepEqual([aside2.traced.shipped.counted, aside2.traced.rule, aside2.traced.practice.shipped, aside2.traced.practice.answer, aside2.traced.practice.mixed, lines(aside2).slice(3, 7), aside2.words[2], aside2.words[4], aside2.words[5], aside2.words[6],
    table(end(aside2)).filter((entry) => entry[2] === 92), table(end(aside2)).filter((entry) => entry[2] === 113), table(end(aside2)).filter((entry) => entry[2] === 155), table(end(aside2)).filter((entry) => entry[2] === 176), boxes(end(aside2))],
    [[0, 3, 2], { counted: [1, 0, 2], aside: [2, 3], days: [[20089, [1, 5]], [20454, [4]]], units: [['seconds', 1], ['milliseconds', 1], ['microseconds', 1]] }, [['api', 'microseconds'], ['web', 'seconds']],
      [['api', ['seconds', 'milliseconds', 'microseconds']], ['web', ['seconds']]], ['api'],
      ['practice: as shipped a source keeps its last unit: api microseconds, web seconds', 'practice: with the answer 1 of 2 sources writes more than one unit: api', 'as shipped: 0 of 5 events under a day of the batch, 3 under later days and 2 under earlier days',
        'with the rule: 1 of 5 events under a day of the batch, 2 set aside; 1 in seconds, 1 in milliseconds, 1 in microseconds'],
      'The other 5 are filed elsewhere: 3 under later days and 2 under earlier days. A stamp can be counted in another unit: the first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds.',
      'With the rule 1 stamp is read as seconds, 1 as milliseconds and 1 as microseconds, and 2 events are set aside.', 'With the rule 1 of 5 events are filed under a day of the batch, where it was 0 as shipped. 2 events are set aside: no unit puts their stamps inside the window.',
      'Practice variation: 1 of 2 sources writes more than one unit, api. As shipped each source keeps the unit of its last stamp, and with the answer every unit that it wrote, in the order in which they came.',
      [['1', 28, 92, INK, 1], ['api', 56, 92, DIM, 1], ['1735689600', 112, 92, INK, 1], ['day 20089', 252, 92, RED, 1], ['seconds', 392, 92, INK, 1], ['2025-01-01 00:00:00', 492, 92, DIM, 1], ['day 20089', 644, 92, INK, 1]],
      [['2', 28, 113, INK, 1], ['api', 56, 113, DIM, 1], ['0', 112, 113, INK, 1], ['day 0', 252, 113, RED, 1], ['set aside', 392, 113, DIM, 1]],
      [['4', 28, 155, INK, 1], ['export', 56, 155, DIM, 1], ['1767225720000000', 112, 155, INK, 1], ['day 20454001388', 252, 155, RED, 1], ['microseconds', 392, 155, GREEN, 1], ['2026-01-01 00:02:00', 492, 155, DIM, 1], ['day 20454', 644, 155, INK, 1]],
      [['5', 28, 176, INK, 1], ['web', 56, 176, DIM, 1], ['1735689600000', 112, 176, INK, 1], ['day 20089000', 252, 176, RED, 1], ['milliseconds', 392, 176, INK, 1], ['2025-01-01 00:00:00', 492, 176, DIM, 1], ['day 20089', 644, 176, INK, 1]],
      [[240, 85, 6, 6, RED, 1], [240, 106, 6, 6, RED, 1], [240, 127, 6, 6, RED, 1], [240, 148, 6, 6, RED, 1], [380, 148, 6, 6, GREEN, 1], [240, 169, 6, 6, RED, 1]]],
    'a stamp of 2025 lies inside the window and before the batch: the rule reads it as seconds and files it under its own day, without a green box, and so it does with the same moment in milliseconds, whose day as shipped is far after the batch; two stamps are set aside, and '
    + 'every day as shipped is red');
  // What stands at the edge of the room: ten events with ids of two digits, three sources of six letters, stamps of sixteen digits, and a batch of seven days.
  const wide = wide_();
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.batch, wide.traced.shipped.counted, wide.traced.rule.counted, wide.traced.rule.units, wide.traced.rule.days.map((day) => [day[0], day[1].length]), wide.traced.practice.mixed, lines(wide), wide.words[1].endsWith(' 0 of 10 events land on a day of the batch, days 20454 to 20460.'),
    Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.map(rightOf))), Math.round(28 + 122 * 6.3 * 1.1), table(lastWide).filter((entry) => entry[2] === 281).map((entry) => [entry[0], entry[1], entry[3]]),
    Math.round(112 + 16 * 6.3 * 1.1) < 252 - 12, Math.round(252 + 15 * 6.3 * 1.1) < 392 - 12, Math.round(392 + 13 * 6.3 * 1.1) < 492, Math.round(492 + 19 * 6.3 * 1.1) < 644, Math.round(644 + 9 * 6.3 * 1.1) < W, Math.round(56 + 6 * 6.3 * 1.1) < 112, Math.round(28 + 2 * 6.3 * 1.1) < 56],
    [[[20454, '2026-01-01'], [20460, '2026-01-07']], [0, 10, 0], [10, 0, 0], [['seconds', 0], ['milliseconds', 0], ['microseconds', 10]], [[20454, 2], [20455, 1], [20456, 2], [20457, 1], [20458, 2], [20459, 1], [20460, 1]], ['export', 'mobile', 'server'],
      ['0 of 10 events are filed under a day of the batch as shipped, and 10 of 10 with the rule', UNITS_LINE, 'the window is from 2024-01-01 to 2026-01-08: a stamp is read in the one unit that puts it inside',
        'practice: as shipped a source keeps its last unit: export seconds, mobile microseconds, server microseconds', 'practice: with the answer 3 of 3 sources write more than one unit: export, mobile, server',
        'as shipped: 0 of 10 events under a day of the batch, 10 under later days and 0 under earlier days', 'with the rule: 10 of 10 events under a day of the batch, 0 set aside; 0 in seconds, 0 in milliseconds, 10 in microseconds', PRACTICE_LINE],
      true, true, 873, 873, [['99', 28, INK], ['export', 56, DIM], ['1767765600000000', 112, INK], ['day 20460250000', 252, RED], ['microseconds', 392, GREEN], ['2026-01-07 06:00:00', 492, DIM],
        ['day 20460', 644, INK]], true, true, true, true, true, true, true],
    'ids of two digits, sources of six letters, stamps of sixteen digits and seven days of batch: every text stays inside the picture, the widest being the line with the first moment of the batch in three units, which ends at 873');
  for (const given_ of [small, aside2, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['events', 'shipped', 'far', 'window', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 events from 3 sources: api, web and export. Each has a stamp, a number counted from the first moment of 1970. The stamp of event 1 is 1767225600.5.',
    'As shipped every stamp is read as seconds, and an event is filed under the day that its stamp divided by 86400 gives. 3 of 10 events land on a day of the batch, days 20454 and 20455.',
    'The other 7 are filed elsewhere: 6 under later days and 1 under earlier days. A stamp can be counted in another unit: the first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds.',
    'The rule: a time has to lie in a window, here from 2024-01-01 to 2026-01-03. A stamp is tried in each unit and read in the one unit that puts it inside the window. A stamp that no unit puts there is set aside.',
    'With the rule 3 stamps are read as seconds, 4 as milliseconds and 2 as microseconds, and 1 event is set aside.',
    'With the rule 9 of 10 events are filed under a day of the batch, where it was 3 as shipped. Event 6 is set aside: no unit puts its stamp, 0, inside the window.',
    'Practice variation: 1 of 3 sources writes more than one unit, api. As shipped each source keeps the unit of its last stamp, and with the answer every unit that it wrote, in the order in which they came.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const [[first, firstDate], [last, lastDate]] = trace.batch;
  assert.equal(output, `${'id'.padStart(3)}  ${'source'.padEnd(8)}${'stamp'.padEnd(18)}${'as shipped'.padEnd(18)}with the rule\n${trace.events.map((row) => `${String(row.id).padStart(3)}  ${row.source.padEnd(8)}${row.text.padEnd(18)}${`day ${row.shipped}`.padEnd(18)}${row.told}\n`).join('')}\nthe batch is days ${
    first} and ${last}: ${firstDate} and ${lastDate}\nas shipped: ${trace.shipped.counted[0]} of ${trace.events.length} events are filed under a day of the batch, ${trace.shipped.counted[1]} under later days, and ${trace.shipped.counted[2]} under an earlier one\nwith the rule: ${
    trace.rule.counted[0]} of ${trace.events.length} events are filed under a day of the batch, and ${trace.rule.aside.length} is set aside\nOK\n`);
  for (const printed of ['  2  web     1767225660000     day 20454000      milliseconds  2026-01-01 00:01:00\n', '  6  web     0                 day 0             set aside\n', ' 10  api     1767322800000     day 20455125      milliseconds  2026-01-02 03:00:00\n',
    '\nthe batch is days 20454 and 20455: 2026-01-01 and 2026-01-02\nas shipped: 3 of 10 events are filed under a day of the batch, 6 under later days, and 1 under an earlier one\nwith the rule: 9 of 10 events are filed under a day of the batch, and 1 is set aside\nOK\n']) {
    assert.ok(output.includes(printed), printed);
  }
  assert.equal(practiceOutput, `${trace.practice.answer.map(([source, units]) => `${source}: ${units.join(', ')}\n`).join('')}${trace.practice.mixed.length} source writes more than one unit: ${trace.practice.mixed.join(', ')}\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(0, 4), ['api: seconds, milliseconds', 'web: milliseconds', 'export: microseconds', '1 source writes more than one unit: api']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the events come one after the other with their stamps, then the day of each as shipped, and seven of them lie on no day of the batch', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['id', 28, 72, DIM, 1], ['source', 56, 72, DIM, 1], ['stamp', 112, 72, DIM, 1]], [], 0], 'at first the heading is there, and the three headings of the events');
  const some_ = drawn(at('events', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('events', seconds)).rows), table(some_), boxes(some_), table(some_).slice(3)],
    [[0, 1, 1, 2, 2, 3, 9, 10], wantedTable({ rows: 3 }), [], [['1', 28, 92, INK, 1], ['api', 56, 92, DIM, 1], ['1767225600.5', 112, 92, INK, 1], ['2', 28, 113, INK, 1], ['web', 56, 113, DIM, 1], ['1767225660000', 112, 113, INK, 1], ['3', 28, 134, INK, 1], ['export', 56, 134, DIM, 1],
      ['1767225720000000', 112, 134, INK, 1]]], 'after 1.1 seconds three events are there, each with its id, its source and its stamp: ten digits before the point, thirteen digits and sixteen');
  const all = drawn(endOf('events'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 112).map((entry) => [entry[0], entry[2]])],
    [wantedTable({ rows: 10 }), [], [['stamp', 72], ['1767225600.5', 92], ['1767225660000', 113], ['1767225720000000', 134], ['1767229200.25', 155], ['1767232800123', 176], ['0', 197], ['1767312000000000', 218], ['1767315600', 239], ['1767319200456', 260], ['1767322800000', 281]]]);
  const filed_ = drawn(at('shipped', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('shipped', seconds)).shipped), table(filed_), boxes(filed_), table(filed_).filter((entry) => entry[1] === 252)],
    [[0, 1, 1, 2, 2, 3, 9, 10], wantedTable({ rows: 10, shipped: 3 }), wantedBoxes({ rows: 10, shipped: 3 }), [['as shipped', 252, 72, DIM, 1], ['day 20454', 252, 92, INK, 1], ['day 20454000', 252, 113, RED, 1], ['day 20454001388', 252, 134, RED, 1]]],
    'the first stamp lies on day 20454 when it is read as seconds; the second lies on day 20454000 and the third on day 20454001388, each in red with a red box');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped).map((box) => box[1] + 7), table(shipped).filter((entry) => entry[1] === 252 && entry[3] === INK).map((entry) => entry[2])],
    [wantedTable({ rows: 10, shipped: 10 }), wantedBoxes({ rows: 10, shipped: 10 }), [113, 134, 176, 197, 218, 260, 281], [92, 155, 239]], 'seven red boxes; the days of the first, the fourth and the eighth event are days of the batch');
  const far = drawn(endOf('far'));
  const state = { rows: 10, shipped: 10 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('far', seconds)).oldResult * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('far', seconds)).unitsLine * 100)), results(drawn(at('far', 0.65))).map((entry) => [entry.text, four(entry.alpha)]),
    table(drawn(at('far', 1.85))).slice(-1), table(far), boxes(far), results(far).map((entry) => [entry.text, entry.x, entry.y, entry.color]), results(drawn(at('far', 0.3))).length],
    [[0, 50, 100], [0, 50, 100], [[OLD_LINE, 0.5]], [[UNITS_LINE, 28, 304, INK, 0.5]], wantedTable({ ...state, unitsLine: 1 }), wantedBoxes(state), [[OLD_LINE, 28, 386, RED]], 0],
    'the result as shipped comes in red, and under the events the first moment of the batch in the three units: the same moment with ten, thirteen and sixteen digits');
  assert.deepEqual([28 + 2 * 6.3 * 1.1 < 56, 56 + 6 * 6.3 * 1.1 < 112, 112 + 16 * 6.3 * 1.1 < 252 - 12, 252 + 15 * 6.3 * 1.1 < 392 - 12, 392 + 13 * 6.3 * 1.1 < 492, 492 + 19 * 6.3 * 1.1 < 644, 644 + 9 * 6.3 * 1.1 < W, 252 - 12, 392 - 12, 281 + 3 < 304 - 8, 320 + 3 < 342 - 8, 72 + 3 < 92 - 8,
    50 + 3 < 72 - 8], [true, true, true, true, true, true, true, 240, 380, true, true, true, true], 'every column ends before the next begins, and the two lines under the events stand between the last event and the practice variation');
});

test('the rule reads each stamp in the unit that puts it inside the window, files nine events under their day, and sets the zero aside', () => {
  const before = { rows: 10, shipped: 10, unitsLine: 1 };
  const windowed = drawn(endOf('window'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('window', seconds)).windowLine * 100)), table(drawn(at('window', 0.65))).slice(-1), table(windowed), boxes(windowed)],
    [[0, 50, 100], [[WINDOW_LINE, 28, 320, GREEN, 0.5]], wantedTable({ ...before, windowLine: 1 }), wantedBoxes(before)], 'the window of the rule comes in green under the first moment of the batch: two years, from the launch to the end of the batch');
  const ready = { ...before, windowLine: 1 };
  const read = drawn(at('rule', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.9, 3.0].map((seconds) => scene(at('rule', seconds)).ruled), table(read), boxes(read), table(read).filter((entry) => entry[1] >= 392 && entry[2] > 72 && entry[2] < 300), boxes(read).filter((box) => box[4] === GREEN)],
    [[0, 1, 1, 2, 2, 3, 9, 10], wantedTable({ ...ready, ruled: 3 }), wantedBoxes({ ...before, ruled: 3 }), [['seconds', 392, 92, GREEN, 1], ['2026-01-01 00:00:00', 492, 92, DIM, 1], ['day 20454', 644, 92, INK, 1], ['milliseconds', 392, 113, GREEN, 1], ['2026-01-01 00:01:00', 492, 113, DIM, 1],
      ['day 20454', 644, 113, INK, 1], ['microseconds', 392, 134, GREEN, 1], ['2026-01-01 00:02:00', 492, 134, DIM, 1], ['day 20454', 644, 134, INK, 1]], [[380, 85, 6, 6, GREEN, 1], [380, 106, 6, 6, GREEN, 1], [380, 127, 6, 6, GREEN, 1]]],
    'the first three stamps are read in three units, and their moments are a minute apart on the same day');
  const ruled = drawn(endOf('rule'));
  const done = { ...ready, ruled: 10 };
  assert.deepEqual([table(ruled), boxes(ruled), boxes(ruled).filter((box) => box[4] === GREEN).map((box) => box[1] + 7), table(ruled).filter((entry) => entry[1] === 392).map((entry) => entry[0]), table(ruled).filter((entry) => entry[1] === 644).map((entry) => entry[0])],
    [wantedTable(done), wantedBoxes({ ...before, ruled: 10 }), [92, 113, 134, 155, 176, 218, 239, 260, 281], ['with the rule', 'seconds', 'milliseconds', 'microseconds', 'seconds', 'milliseconds', 'set aside', 'microseconds', 'seconds', 'milliseconds', 'milliseconds'],
      ['day 20454', 'day 20454', 'day 20454', 'day 20454', 'day 20454', 'day 20455', 'day 20455', 'day 20455', 'day 20455']],
    'nine green boxes, and the sixth event, whose stamp is zero, is set aside without one; the last stamp of the api is read as milliseconds');
  const both = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(both).map((entry) => [entry.text, entry.x, entry.y, entry.color]), both.written.filter((entry) => entry.color === AMBER).length, table(both), boxes(both)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(done), wantedBoxes({ ...before, ruled: 10 })], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with the unit that each source keeps as shipped and the source that writes two units, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_MIXED, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'as shipped the api keeps milliseconds, the unit of its last stamp; with the answer it is the one source of three with more than one unit');
});

test('the steps come in order: the events, the days as shipped, the stamps that are far away, the window, the readings of the rule, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.shipped, now.ruled].every((value) => Number.isInteger(value) && value >= 0 && value <= 10), where_);
    assert.ok([now.oldResult, now.unitsLine, now.windowLine, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.shipped > 0) assert.equal(now.rows, 10, where_);
    if (now.oldResult > 0) assert.equal(now.shipped, 10, where_);
    if (now.unitsLine > 0) assert.equal(now.oldResult, 1, where_);
    if (now.windowLine > 0) assert.equal(now.unitsLine, 1, where_);
    if (now.ruled > 0) assert.equal(now.windowLine, 1, where_);
    if (now.newResult > 0) assert.equal(now.ruled, 10, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['events', 0.47, 'rows'], ['shipped', 0.47, 'shipped'], ['far', 0.4, 'oldResult'], ['far', 1.6, 'unitsLine'], ['window', 0.4, 'windowLine'], ['rule', 0.47, 'ruled'], ['both', 0.4, 'newResult'], ['practice', 0.4, 'practiceLine'],
    ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('events', seconds)).rows), [3.1, 3.2].map((seconds) => scene(at('shipped', seconds)).shipped), [3.1, 3.2].map((seconds) => scene(at('rule', seconds)).ruled)], [[10, 10], [10, 10], [10, 10]],
    'the ten events, and each way of reading their stamps, take 2.71 seconds to come');
  // At every moment the picture agrees with itself: the events, their days, the readings, the boxes, the two lines under them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the events with their days as shipped and the readings of the rule, the two lines under them, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'events', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.shipped, now.oldResult, now.unitsLine, now.windowLine, now.ruled, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [10, 10, 1, 1, 1, 10, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  said.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = said.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'id', 'source', 'stamp', 'as shipped', 'with the rule', ...LINES_.map((line) => String(line.id)), ...LINES_.map((line) => line.source), ...LINES_.map((line) => line.stamp), ...LINES_.map((line) => `day ${line.old}`),
    ...LINES_.flatMap((line) => (line.fresh === null ? ['set aside'] : [line.fresh[0], line.fresh[1], `day ${line.fresh[2]}`])), UNITS_LINE, WINDOW_LINE, PRACTICE, PRACTICE_MIXED, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: every stamp as seconds',
    'the rule: the unit that fits the window', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; five headings; for each of ten events its id, its source, its stamp and its day as shipped, and for nine of them three texts of the rule and for one the words set aside; the two lines under the events;
  // two lines of the practice variation, three results, and three labels of the key of the picture. Every box: seven red ones, nine green ones, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 5 + 40 + 27 + 1 + 2 + 2 + 3 + 3, last.rects.length, 7 + 9 + 3], [85, 85, 19, 19]);
  const full = { rows: 10, shipped: 10, unitsLine: 1, windowLine: 1, ruled: 10 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_MIXED, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: every stamp as seconds', 55, DIM], ['the rule: the unit that fits the window', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 39 * 6.3 * 1.1 < 778, 55 + 34 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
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
const restingAt = (seconds, of = scene) => frame(W, H, (moment_) => resting(moment_, of), drawScene, seconds);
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
// A part that rises DROP px into its place at y in `soon` seconds, slowly at first and at the end, as it fades in.
// Gives when it came.
const rises = (items, y, what, soon = COME) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), `${what}, rising`);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y) && alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} rises from ${y + DROP} to ${y} as it fades in`);
  const steps = values.slice(1).map((value, k) => values[k] - value), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} rises smoothly, with no jump`));
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item.y, y))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds to rise`);
  return items[0][0];
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && item.x === x && item.y >= y && item.y <= y + DROP);
// A box of 6 whose top is 7 above the line y, anywhere down to DROP px under it, and its top as if it were a line.
const boxAt = (x, y) => (picture) => {
  const item = picture.rects.find((one) => one.x === x && one.w === 6 && one.h === 6 && one.y >= y - 7 && one.y <= y - 7 + DROP && one.alpha > 0);
  return item && { ...item, y: item.y + 7 };
};
const soonAs = (t, kind, local) => assert.ok(within(t, at(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The turn of the row in `place` of a step of rows: the count of the step includes it from then on.
const turnOf = (place, size = 10) => 0.47 + 2.71 * place / size;

test('in motion each event rises into its line in 0.4 seconds as it fades in, its id, its source and its stamp together, 0.271 seconds apart from 0.47', () => {
  const moments = momentsIn(beatOf('events'));
  LINES_.forEach((line, place) => {
    const came = [[String(line.id), 28], [line.source, 56], [line.stamp, 112]].map(([text, x]) => rises(track(moments, textAt(text, x, Y(place))), Y(place), `${text} of event ${line.id}`));
    came.forEach((t) => soonAs(t, 'events', turnOf(place)));
  });
});

test('in motion the day of each event as shipped rises in at its turn, the head with the first, and the red box before a day that is no day of the batch rises with its day', () => {
  const moments = momentsIn(beatOf('shipped'));
  soonAs(rises(track(moments, textAt('as shipped', 252, 72)), 72, 'the head as shipped'), 'shipped', turnOf(0));
  LINES_.forEach((line, place) => {
    const days = track(moments, textAt(`day ${line.old}`, 252, Y(place)));
    soonAs(rises(days, Y(place), `the day of event ${line.id} as shipped`), 'shipped', turnOf(place));
    const red = track(moments, boxAt(240, Y(place)));
    if (inBatch(line.old)) assert.equal(red.length, 0, `no box before the day of event ${line.id}`);
    else {
      soonAs(rises(red, Y(place), `the red box of event ${line.id}`), 'shipped', turnOf(place));
      assert.ok(red.every(([t, item]) => item.color === RED && days.some(([when, day]) => when === t && within(day.y, item.y) && within(day.alpha, item.alpha))), 'the box rises with its day');
    }
  });
});

test('in motion the result as shipped rises in from 0.4 of the step of the far stamps, the first moment of the batch in three units from 1.6, and the window of the rule from 0.4 of its step', () => {
  soonAs(rises(track(momentsIn(beatOf('far')), textAt(OLD_LINE, 28, 386)), 386, 'the result as shipped', 0.5), 'far', 0.4);
  soonAs(rises(track(momentsIn(beatOf('far')), textAt(UNITS_LINE, 28, 304)), 304, 'the first moment in three units', 0.5), 'far', 1.6);
  soonAs(rises(track(momentsIn(beatOf('window')), textAt(WINDOW_LINE, 28, 320)), 320, 'the window', 0.5), 'window', 0.4);
});

test('in motion the reading of the rule of each event rises in at its turn, the head with the first: its unit, its moment, its day and its green box together, and the words set aside for the zero', () => {
  const moments = momentsIn(beatOf('rule'));
  soonAs(rises(track(moments, textAt('with the rule', 392, 72)), 72, 'the head with the rule'), 'rule', turnOf(0));
  LINES_.forEach((line, place) => {
    const parts = line.fresh === null ? [['set aside', 392]] : [[line.fresh[0], 392], [line.fresh[1], 492], [`day ${line.fresh[2]}`, 644]];
    parts.forEach(([text, x]) => soonAs(rises(track(moments, textAt(text, x, Y(place))), Y(place), `${text} of event ${line.id}`), 'rule', turnOf(place)));
    const green = track(moments, boxAt(380, Y(place)));
    if (line.fresh === null) assert.equal(green.length, 0, 'no green box for the event set aside');
    else {
      soonAs(rises(green, Y(place), `the green box of event ${line.id}`), 'rule', turnOf(place));
      assert.ok(green.every(([, item]) => item.color === GREEN));
    }
  });
});

test('in motion the result of the rule rises in from 0.4 of its step, the two lines of the practice from 0.4 of theirs, and the result of the practice from 2.6', () => {
  soonAs(rises(track(momentsIn(beatOf('both')), textAt(NEW_LINE, 28, 404)), 404, 'the result of the rule', 0.5), 'both', 0.4);
  const practice = momentsIn(beatOf('practice'));
  soonAs(rises(track(practice, textAt(PRACTICE, 28, 342)), 342, 'the practice as shipped', 0.5), 'practice', 0.4);
  soonAs(rises(track(practice, textAt(PRACTICE_MIXED, 28, 364)), 364, 'the practice with the answer', 0.5), 'practice', 0.4);
  soonAs(rises(track(practice, textAt(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice', 0.5), 'practice', 2.6);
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
  assert.deepEqual([DROP, COME], [8, 0.4], 'a part rises 8 px into its place in 0.4 seconds');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.rows, ...motion.shipped, ...motion.ruled];
    assert.ok(values.length === 30 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, and each row, its day as shipped and its reading of the rule come at the turn that the number of events gives', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const changed of [{ end: 1767312000, events: [[4, 'web', 1767225600000], [9, 'web', 1767229200]], practice: [[1, 'web', 1767225600000]] },
    { events: [[1, 'api', 1735689600], [2, 'api', 0], [3, 'web', 2500000000000], [4, 'export', 1767225720000000], [5, 'web', 1735689600000]], practice: [[1, 'api', 1767225600], [2, 'api', 1767225600000], [3, 'api', 1767225600000000], [4, 'web', 0], [5, 'web', 1767225601]] },
    { events: [[1, 'api', 1767225600], [2, 'api', 1767229200.5]] }, { events: [[1, 'api', 1767225600], [2, 'web', 2500000000000]] }]) {
    const given = other(changed);
    const what = JSON.stringify(changed.events);
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, given.of)), picture(restingAt(end, given.of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const size = given.traced.events.length;
    const [events, shipped, ruled] = [0, 1, 4].map((step) => [given.line.beats[step], momentsIn(given.line.beats[step], given.of)]);
    given.traced.events.forEach((row, place) => {
      for (const [[beat, moments], text, x] of [[events, row.text, 112], [shipped, `day ${row.shipped}`, 252], [ruled, row.rule === null ? 'set aside' : row.rule.unit, 392]]) {
        const items = track(moments, textAt(text, x, Y(place)));
        assert.ok(within(rises(items, Y(place), `${text} of event ${row.id}`), beat.start + turnOf(place, size), 0.03), `${what}: ${text} of event ${row.id} at its turn`);
      }
    });
  }
});
