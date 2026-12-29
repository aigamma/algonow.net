// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, yesterday, median, sameWeekday, off, offBothWays, alerts, dayNumber, dateOf, startNumber, namedDay, story, joined, inHundred, alertsSaid, weekdayOf, byWeekday, lookedAt, practiceDay, xOf, yOf, X_NOTE, BARS, NOTES,
  ROOM, W, H, STEP_MS } from '../scenarios/check-a-daily-count-against-the-same-weekday/visuals/sameWeekdayModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/check-a-daily-count-against-the-same-weekday/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('counts.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('checking.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, apart from them the boxes that clear the canvas, and the rings that are stroked.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears, strokes };
}
// The scene without its motion: the picture at rest, which the figure draws for a reader who has turned motion off, and on which every step starts and ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals: the model and this file work a place out in other ways, and they agree to far more than that.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: 42 counts from a Monday on, the six Saturdays on which the check as shipped fires, and the five Mondays and five Saturdays that the rule looks at for the last Monday and the last Saturday.
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COUNTS = [1128, 1087, 1036, 1000, 923, 386, 308, 1136, 1100, 1067, 1024, 950, 371, 306, 1142, 1048, 1019, 1015, 934, 382, 294, 1147, 1065, 1041, 994, 964, 390, 308, 1119, 1110, 1026, 1033, 959, 372, 305, 582, 1087, 1071, 1031, 928, 380, 295];
const SATURDAYS = [5, 12, 19, 26, 33, 40];
const MONDAYS = [0, 7, 14, 21, 28];
const LETTERS = 'MTWTFSS';
// Places in the picture, worked out here. A bar is 12 wide, the bars of a week stand 18 apart and a week stands 8 further from the week before, and the first bar stands at 56. The bars stand on a line 296 down, and 2,400 tickets are 190 high. A line across the days that the
// rule looks at and the day itself is 682 wide; broken, it has 69 pieces 10 apart, each 6 wide but the last, which is 2. The marks of the check as shipped stand 300 down and those of the rule 306, each 4 high, and the letters of the weekdays 322 down, 3 right of their bar.
const X = (day) => 56 + 18 * day + 8 * Math.floor(day / 7);
const Y = (count) => 296 - 190 * count / 2400;
const column = (day, count, color, alpha = 1) => [X(day), Y(count), 12, 296 - Y(count), color, alpha];
const whole = (day, count, color, alpha) => [X(day - 35), Y(count), 682, 1, color, alpha];
const broken = (day, count, color, alpha) => Array.from({ length: 69 }, (unused, place) => [X(day - 35) + 10 * place, Y(count), place === 68 ? 2 : 6, 1, color, alpha]);
const TITLE = 'held against the day before: 6 alerts in 6 weeks, and 2026-02-09 Mon is not one of them';
const SECOND = 'one count a day; a red mark under a day where the check as shipped fires, a green mark where the rule fires';
const MISSED_NOTE = 'as shipped: 2026-02-09 Mon has 582 after 305 the day before: 190 in 100, no alert';
const RULE_NOTE = 'the rule: the 5 days before with its weekday have a median of 1136; 582 is 51 in 100: ALERT';
const QUIET_NOTE = 'the rule: 2026-02-14 Sat has 380 where 382 are expected: 99 in 100, no alert';
const PRACTICE = 'practice: 2026-02-12 Thu has 2062 where 1015 are expected, 203 in 100; as shipped the check lets it through';
const PRACTICE_FIRES = 'practice: with the answer the check fires on 2026-02-09 Mon and 2026-02-12 Thu';
const OLD_LINE = 'as shipped: 6 of 42 days are alerts, and 2026-02-09 Mon goes through';
const NEW_LINE = 'with the rule: 1 alert, on 2026-02-09 Mon';
const PRACTICE_LINE = 'practice: a count over 140 in 100 of what is expected is off as well';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The letters under the bars and the three notes, and every box above the key, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, four(entry.x), entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [four(rect.x), four(rect.y), four(rect.w), four(rect.h), rect.color, four(rect.alpha)]);
// What the letters and the notes must be for a state of the scene, in the order in which they are drawn.
const wantedTable = (now) => [...COUNTS.slice(0, now.bars ?? 0).map((count, day) => [LETTERS[day % 7], X(day) + 3, 322, DIM, 1]), ...((now.missedNote ?? 0) > 0 ? [[MISSED_NOTE, 56, 76, RED, four(now.missedNote)]] : []),
  ...((now.ruleMark ?? 0) > 0 ? [[RULE_NOTE, 56, 94, GREEN, four(now.ruleMark)]] : []), ...((now.quietNote ?? 0) > 0 ? [[QUIET_NOTE, 56, 112, GREEN, four(now.quietNote)]] : [])];
// What the boxes must be: the line that the bars stand on; the bars as far as they have come, the Thursday in amber on its way to twice its count once the practice variation is on; the Sunday and the Monday, lit; the Mondays and the Saturdays that the rule looks at, as
// far as they are lit; what the rule expects of the Monday and its limit, 70 in 100 of 1136; the last Saturday, what the rule expects of it and its limit, 70 in 100 of 382; the upper limit of the practice variation, 140 in 100 of 1015; and the marks.
const wantedBoxes = (now) => [[56, 296, 790, 1, TRACK, 1], ...COUNTS.slice(0, now.bars ?? 0).map((count, day) => ((now.grown ?? 0) > 0 && day === 38 ? column(38, 1031 + 1031 * now.grown, AMBER) : column(day, count, TRACK))),
  ...((now.pair ?? 0) > 0 ? [column(34, 305, INK, now.pair), column(35, 582, INK, now.pair)] : []), ...MONDAYS.slice(0, now.ruleLit ?? 0).map((day) => column(day, COUNTS[day], INK)), ...SATURDAYS.slice(0, now.quietLit ?? 0).map((day) => column(day, COUNTS[day], INK)),
  ...((now.ruleLine ?? 0) > 0 ? [whole(35, 1136, GREEN, now.ruleLine), ...broken(35, 795.2, GREEN, now.ruleLine)] : []),
  ...((now.quietLine ?? 0) > 0 ? [column(40, 380, INK, now.quietLine), whole(40, 382, GREEN, now.quietLine), ...broken(40, 267.4, GREEN, now.quietLine)] : []), ...((now.practiceLine ?? 0) > 0 ? broken(38, 1421, AMBER, now.practiceLine) : []),
  ...SATURDAYS.filter((day) => day < (now.judged ?? 0)).map((day) => [X(day), 300, 12, 4, RED, 1]), ...((now.ruleMark ?? 0) > 0 ? [[726, 306, 12, 4, GREEN, now.ruleMark]] : [])].map((box) => box.map(four));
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
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What a function gives, or the name of its error, as the fixture has it.
const tried = (run) => { try { return run(); } catch (error) { return { error: error.name }; } };
const said = (run) => { try { return run(); } catch (error) { return `${error.name}: ${error.message}`; } };
// The second calculation of the name of a day: the clock of JavaScript, which the model does not use.
const byClock = (start, day, names = NAMES) => {
  const [year, month, date] = start.split('-').map(Number);
  const moment = new Date(Date.UTC(year, month - 1, date + day));
  return `${moment.toISOString().slice(0, 10)} ${names[(moment.getUTCDay() + 6) % 7]}`;
};
// The second calculation of the two checks: a day is off when it has fewer than 7 tenths of what is expected, and what the rule expects is the middle one of the sorted counts of the same weekday, or the mean of the two in the middle.
const middle = (values) => { const sorted = [...values].sort((one, another) => one - another); return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2; };
const usualOf = (counts, day, weeks) => (day < 7 * weeks ? null : middle(Array.from({ length: weeks }, (unused, back) => counts[day - 7 * (back + 1)])));
const firesOld = (counts, low = 70) => counts.map((count, day) => day).filter((day) => day > 0 && counts[day] * 100 < counts[day - 1] * low);
const firesNew = (counts, weeks, low = 70, high = Infinity) => counts.map((count, day) => day).filter((day) => day >= 7 * weeks && (counts[day] * 100 < usualOf(counts, day, weeks) * low || counts[day] * 100 > usualOf(counts, day, weeks) * high));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data, trace.start, trace.low, trace.weeks, trace.days.length, trace.alerts, trace.practice.high, trace.practice.alerts, trace.days[35], trace.days[40], trace.days[0], trace.practice.week.map((row) => [row.day, row.name, row.count, row.usual])],
    [{ start: '2026-01-05', names: NAMES, low: 70, weeks: 5, counts: COUNTS, practice: { high: 140, counts: COUNTS.map((count, day) => (day === 38 ? 2062 : count)) } }, '2026-01-05', 70, 5, 42, { shipped: SATURDAYS, rule: [35] }, 140, { shipped: [35], answer: [35, 38] },
      { day: 35, name: '2026-02-09 Mon', count: 582, yesterday: 305, usual: 1136, shipped: false, rule: true }, { day: 40, name: '2026-02-14 Sat', count: 380, yesterday: 928, usual: 382, shipped: true, rule: false },
      { day: 0, name: '2026-01-05 Mon', count: 1128, yesterday: null, usual: null, shipped: false, rule: false },
      [[35, '2026-02-09 Mon', 582, 1136], [36, '2026-02-10 Tue', 1087, 1087], [37, '2026-02-11 Wed', 1071, 1036], [38, '2026-02-12 Thu', 2062, 1015], [39, '2026-02-13 Fri', 928, 950], [40, '2026-02-14 Sat', 380, 382], [41, '2026-02-15 Sun', 295, 306]]]);
  // The lesson once more, by hand. The five Mondays before the last one have 1128, 1136, 1142, 1147 and 1119 tickets, and the middle one of them is 1136. The last Monday has 582: 58,200 against 70 times 1136, which is 79,520, so the rule fires; and against 70 times the 305
  // of the Sunday, which is 21,350, so the check as shipped does not. The last Saturday has 380 after a Friday of 928: 38,000 against 64,960 fires as shipped; and against 70 times the 382 that its weekday expects, 26,740, it does not. The Thursday that was loaded twice
  // has 2062 where 1015 are expected: 206,200 is over 140 times 1015, which is 142,100.
  assert.deepEqual([[1128, 1136, 1142, 1147, 1119].sort((one, another) => one - another)[2], 582 * 100 < 1136 * 70, 582 * 100 < 305 * 70, 380 * 100 < 928 * 70, 380 * 100 < 382 * 70, [386, 371, 382, 390, 372].sort((one, another) => one - another)[2], 2062 * 100 > 1015 * 140,
    [1000, 1024, 1015, 994, 1033].sort((one, another) => one - another)[2], Math.floor(58200 / 305), Math.floor(58200 / 1136), Math.floor(38000 / 382), Math.floor(206200 / 1015), firesOld(COUNTS), firesNew(COUNTS, 5), firesNew(data.practice.counts, 5),
    firesNew(data.practice.counts, 5, 70, 140), COUNTS.map((count, day) => usualOf(COUNTS, day, 5)).slice(34)],
    [1136, true, false, true, false, 382, true, 1015, 190, 51, 99, 203, SATURDAYS, [35], [35], [35, 38], [null, 1136, 1087, 1036, 1015, 950, 382, 306]]);

  // The port of the functions, against what Python gives: 17 calls of same_weekday and 6 of yesterday, each made by hand, with the name of the error where there is one; 16 calls of off, with what the answer of the practice variation makes of them; 40 seeded lists of
  // counts with the days on which each check fires and what the rule expects of every day; the names of 18 days; and 18 texts for the start of the counts, of which 14 are no date.
  for (const [given, found] of python.weekdays) assert.deepEqual(tried(() => sameWeekday(...given)), found, JSON.stringify(given).slice(-40));
  for (const [given, found] of python.yesterdays) assert.deepEqual(tried(() => yesterday(...given)), found, JSON.stringify(given));
  for (const [[count, wanted], plain, shipped, answer] of python.offs) assert.deepEqual([off(count, wanted, 70), off(count, wanted, 70), offBothWays(count, wanted, 70, 140)], [plain, shipped, answer], JSON.stringify([count, wanted]));
  const expect = (counts, day) => sameWeekday(counts, day, 5);
  const low = (count, wanted) => off(count, wanted, 70);
  for (const [counts, old, fresh, shipped, answer, usual] of python.seeded) {
    assert.deepEqual([alerts(counts, yesterday, low), alerts(counts, expect, low), alerts(counts, expect, low), alerts(counts, expect, (count, wanted) => offBothWays(count, wanted, 70, 140)), counts.map((count, day) => expect(counts, day))], [old, fresh, shipped, answer, usual],
      JSON.stringify(counts).slice(0, 60));
    assert.deepEqual([firesOld(counts), firesNew(counts, 5), firesNew(counts, 5, 70, 140), counts.map((count, day) => usualOf(counts, day, 5))], [old, fresh, answer, usual], 'the second calculation agrees with Python as well');
  }
  for (const [day, name] of python.names) assert.deepEqual([namedDay('2026-01-05', NAMES, day), byClock('2026-01-05', day)], [name, name], String(day));
  for (const [text, found] of python.starts) assert.deepEqual(tried(() => namedDay(text, NAMES, 0)), found, text);
  assert.deepEqual([python.weekdays.length, python.yesterdays.length, python.offs.length, python.seeded.length, python.names.length, python.starts.length, python.starts.filter((row) => row[1].error === 'ValueError').length], [17, 6, 16, 40, 18, 18, 14]);

  // The same functions, against what they must give, worked out by hand, and what their errors say.
  const fifty = Array.from({ length: 50 }, (unused, place) => place);
  const kept = [5, 1, 3, 2];
  assert.deepEqual([median(kept), kept, off(-5, null, 70), offBothWays(-5, null, 70, 140)], [2.5, [5, 1, 3, 2], false, false], 'the median leaves the values in their order, and a day with nothing to expect is not off whatever its count');
  assert.deepEqual([yesterday([5, 6, 7], 0), yesterday([5, 6, 7], 1), yesterday([5, 6, 7], 3), yesterday([], 0), yesterday([5, 6, 7], -2), median([5, 1, 3]), median([4, 1, 3, 2]), median([7]), median([10, 9, 100]), median([2, 2]), sameWeekday(fifty, 40, 3), sameWeekday(fifty, 35, 5),
    sameWeekday(fifty, 34, 5), sameWeekday(fifty, 14, 2), sameWeekday(fifty, 49, 7), sameWeekday(fifty, 60, 2), sameWeekday(fifty, 56, 1), sameWeekday(fifty, 7, 1), sameWeekday(fifty, 6, 1), sameWeekday([], 0, 5), sameWeekday(COUNTS, 41, 6), sameWeekday(COUNTS, 41, 5),
    [off(699, 1000, 70), off(700, 1000, 70), off(0, null, 70), off(0, 0, 70), off(5, 10, 51), off(5, 10, 50)], [offBothWays(1400, 1000, 70, 140), offBothWays(1401, 1000, 70, 140), offBothWays(699, 1000, 70, 140), offBothWays(2000, null, 70, 140), offBothWays(10, 0, 70, 140),
      offBothWays(0, 0, 70, 140), offBothWays(1000, 1000, 70, 140)], alerts([100, 69, 100, 70, 49, 34], yesterday, low), alerts([], yesterday, low), alerts([5, 3, 9, 1], () => 6, low), alerts([5, 3, 9, 1], () => 6, (count, wanted) => offBothWays(count, wanted, 70, 140)),
    alerts([5, 3, 9, 1], (counts, day) => counts.length + day, (count, wanted) => count > wanted)],
    [null, 5, 7, null, null, 3, 2.5, 7, 10, 2, 26, 14, null, 3.5, 21, 46, 49, 0, null, null, null, 306, [true, false, false, false, true, false], [false, true, true, false, true, false, false], [1, 5], [], [1, 3], [1, 2, 3], [0, 2]],
    'the day before is the count one place earlier, and the first day has none; the median of four values is the mean of the two in the middle; every seventh day back from day 40 is 19, 26 and 33; and 699 where 1000 are expected is off, where 700 is not');
  assert.deepEqual([said(() => yesterday([5, 6, 7], 4)), said(() => yesterday([], 1)), said(() => median([])), said(() => sameWeekday([7, 7, 7, 7, 7, 7, 7, 7, 7, 7], 30, 2)), said(() => sameWeekday([], 0, 0)), said(() => sameWeekday([3, 4], 1, 0)), said(() => startNumber('2026-1-5')),
    said(() => startNumber('2026-02-30')), said(() => startNumber('0000-01-01')), said(() => startNumber('2026-01-5x')), said(() => startNumber('2026/01/05')), said(() => startNumber('')), said(() => startNumber('20260105')), said(() => startNumber('2026-01-055')),
    said(() => startNumber('2026-013-5')), said(() => startNumber('026-01-005')), said(() => startNumber('2026-13-01')), said(() => startNumber('2026-01-00')), said(() => startNumber('2100-02-29')), said(() => startNumber(20260105)), said(() => startNumber('2026-01--5')), said(() => startNumber('2026-01-5'))],
    ['IndexError: no day 3 among 3', 'IndexError: no day 0 among 0', 'StatisticsError: no median for empty data', 'StatisticsError: no median for empty data', 'StatisticsError: no median for empty data', 'StatisticsError: no median for empty data',
      'ValueError: Invalid isoformat string: 2026-1-5', 'ValueError: no such day: 2026-02-30', 'ValueError: no such day: 0000-01-01', 'ValueError: Invalid isoformat string: 2026-01-5x', 'ValueError: Invalid isoformat string: 2026/01/05', 'ValueError: Invalid isoformat string: ',
      'ValueError: Invalid isoformat string: 20260105', 'ValueError: Invalid isoformat string: 2026-01-055', 'ValueError: Invalid isoformat string: 2026-013-5', 'ValueError: Invalid isoformat string: 026-01-005', 'ValueError: no such day: 2026-13-01',
      'ValueError: no such day: 2026-01-00', 'ValueError: no such day: 2100-02-29', 'ValueError: Invalid isoformat string: 20260105', 'ValueError: Invalid isoformat string: 2026-01--5', 'ValueError: Invalid isoformat string: 2026-01-5'],
    'a day past the end has no day before it in the list, nothing has no median, and a text that is not ten characters of a year, a month and a day, or that names a day that no month has, is no start');
  // The days of the calendar: the count of days starts at the first of March of the year 0, the first of January 1970 is day 719,468 of it, and the model agrees with the clock of JavaScript on every day of sixty years and on days far from them.
  assert.deepEqual([dayNumber(0, 3, 1), dayNumber(0, 3, 2), dayNumber(1, 1, 1), dayNumber(1970, 1, 1), dayNumber(2026, 1, 5) - dayNumber(1970, 1, 1), Date.UTC(2026, 0, 5) / 86400000, dateOf(0), dateOf(305), dateOf(306), dateOf(719468), dateOf(dayNumber(2000, 2, 29)), dateOf(dayNumber(2000, 2, 29) + 1),
    dateOf(dayNumber(2100, 2, 28) + 1), dayNumber(2024, 3, 1) - dayNumber(2024, 2, 28), dayNumber(2023, 3, 1) - dayNumber(2023, 2, 28), dayNumber(2400, 1, 1) - dayNumber(2000, 1, 1), startNumber('2026-01-05'), startNumber('0001-01-01'), startNumber('9999-12-31') - startNumber('0001-01-01')],
    [0, 1, 306, 719468, 20458, 20458, [0, 3, 1], [0, 12, 31], [1, 1, 1], [1970, 1, 1], [2000, 2, 29], [2000, 3, 1], [2100, 3, 1], 2, 1, 146097, 739926, 306, 3652058]);
  for (let number = dayNumber(1990, 1, 1), last = dayNumber(2050, 1, 1); number < last; number += 1) {
    const [year, month, date] = dateOf(number);
    const moment = new Date(Date.UTC(1990, 0, 1 + number - dayNumber(1990, 1, 1)));
    assert.deepEqual([year, month, date, dayNumber(year, month, date)], [moment.getUTCFullYear(), moment.getUTCMonth() + 1, moment.getUTCDate(), number], String(number));
  }
  for (const start of ['2000-01-01', '2000-02-28', '2024-02-29', '2026-01-05', '2028-12-31', '2099-12-31', '2100-02-28', '1999-12-31', '1900-02-28', '1970-01-01', '2400-02-29', '1000-06-15']) {
    for (const day of [-800, -366, -1, 0, 1, 27, 28, 29, 59, 60, 365, 366, 1000, 36524, 146097]) assert.equal(namedDay(start, NAMES, day), byClock(start, day), `${start} and ${day} days`);
  }
  assert.deepEqual([namedDay('2026-01-05', ['a', 'b', 'c', 'd', 'e', 'f', 'g'], 2), namedDay('0001-01-01', NAMES, 0), namedDay('0001-01-01', NAMES, -1), namedDay('0999-12-31', NAMES, 1)], ['2026-01-07 c', '0001-01-01 Mon', '0000-12-31 Sun', '1000-01-01 Wed'],
    'the weekday is the name in the place of its number, from Monday on, and a year has four figures');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), inHundred(582, 1136), inHundred(582, 305), inHundred(4, 10.5), inHundred(700, 1000), inHundred(2062, 1015), inHundred(1, 3), [0, 1, 2, 6].map(alertsSaid),
    weekdayOf(trace, 0), weekdayOf(trace, 40), byWeekday(trace), lookedAt(trace, 35), lookedAt(trace, 40), lookedAt({ weeks: 2 }, 20), practiceDay(trace, 38), practiceDay(trace, 35).count, story(trace), [0, 6, 7, 35, 41].map(xOf), [0, 1200, 2400, 582].map(yOf).map(four), X_NOTE, BARS, NOTES,
    ROOM],
    ['', 'a', 'a and b', 'a, b and c', 51, 190, 38, 70, 203, 33, ['0 alerts', '1 alert', '2 alerts', '6 alerts'], 'Mon', 'Sat', '6 on a Sat', MONDAYS, [5, 12, 19, 26, 33], [6, 13],
      { day: 38, name: '2026-02-12 Thu', count: 2062, usual: 1015 }, 582, { missed: 35, quiet: 40, high: 38 }, [56, 164, 190, 726, 834], [296, 201, 106, 249.925], 28,
      { left: 56, pitch: 18, gap: 8, wide: 12, base: 296, high: 190, old: 300, fresh: 306, mark: 4, letters: 322, dash: 6, step: 10 }, { missed: 76, rule: 94, quiet: 112 }, { weeks: [2, 5], days: 42, count: 2400, name: 3, alerts: 3, high: [101, 240], years: [2000, 2099] }],
    'a share is cut to a whole number in 100; the story is told with the Monday that goes through as shipped, the last Saturday, and the Thursday of the practice variation; and the seventh bar stands 8 further than the pitch of 18 puts it');

  // Inputs that the picture refuses, each with the name of its error.
  const practiced = (counts, high = 140) => ({ practice: { high, counts } });
  const both = (counts) => ({ counts, ...practiced(counts.map((count, day) => (day === counts.length - 4 ? Math.min(count * 2, 2400) : count))) });
  const set = (changes, base = COUNTS) => base.map((count, day) => (day in changes ? changes[day] : count));
  const flat = set({ 34: 500, 35: 500 }, Array(42).fill(1000));
  const WEEKS_ = 'a rule that looks back 2 to 5 weeks';
  const COUNTS_ = 'counts for whole weeks, one more than the rule looks back and 6 at most, each a whole number from 1 to 2400';
  const PRACTICE_ = 'as many counts for the practice variation, each a whole number from 1 to 2400';
  const LOW_ = 'a lower limit from 1 to 99 in 100';
  const HIGH_ = 'an upper limit from 101 to 240 in 100';
  const NAMES_ = 'seven names of weekdays without a space, each of 3 characters at most';
  const STORY_ = 'the picture tells of a day that the rule finds and the check as shipped lets through, and of a day on which the check as shipped fires alone';
  const TWICE_ = 'the picture tells of a day of the last week that only the answer of the practice variation finds';
  const MANY_ = '3 alerts of the rule and of the answer at most';
  for (const [changed, name, message] of [[{ weeks: 1 }, 'ValueError', WEEKS_], [{ weeks: 6 }, 'ValueError', WEEKS_], [{ weeks: 2.5 }, 'ValueError', WEEKS_], [{ weeks: '5' }, 'ValueError', WEEKS_], [{ weeks: 0 }, 'ValueError', WEEKS_], [{ counts: COUNTS.slice(0, 41) }, 'ValueError', COUNTS_],
    [{ counts: COUNTS.slice(0, 35) }, 'ValueError', COUNTS_], [{ weeks: 4, counts: COUNTS.slice(0, 41) }, 'ValueError', COUNTS_], [{ counts: [...COUNTS, ...COUNTS.slice(0, 7)] }, 'ValueError', COUNTS_], [{ counts: [] }, 'ValueError', COUNTS_], [{ counts: set({ 3: 0 }) }, 'ValueError', COUNTS_], [{ counts: set({ 3: 2401 }) }, 'ValueError', COUNTS_],
    [{ counts: set({ 3: 1000.5 }) }, 'ValueError', COUNTS_], [{ counts: set({ 3: '1000' }) }, 'ValueError', COUNTS_], [{ counts: set({ 41: -5 }) }, 'ValueError', COUNTS_], [{ weeks: 2, counts: COUNTS.slice(0, 14) }, 'ValueError', COUNTS_],
    [practiced(data.practice.counts.slice(0, 35)), 'ValueError', PRACTICE_], [practiced([...data.practice.counts, 5]), 'ValueError', PRACTICE_], [practiced(set({ 38: 2401 })), 'ValueError', PRACTICE_], [practiced(set({ 38: 0 })), 'ValueError', PRACTICE_],
    [practiced(set({ 38: 2062.5 })), 'ValueError', PRACTICE_], [{ low: 0 }, 'ValueError', LOW_], [{ low: 100 }, 'ValueError', LOW_], [{ low: 70.5 }, 'ValueError', LOW_], [{ low: '70' }, 'ValueError', LOW_], [practiced(data.practice.counts, 100), 'ValueError', HIGH_],
    [practiced(data.practice.counts, 241), 'ValueError', HIGH_], [practiced(data.practice.counts, 140.5), 'ValueError', HIGH_], [practiced(data.practice.counts, '140'), 'ValueError', HIGH_], [{ names: NAMES.slice(0, 6) }, 'ValueError', NAMES_],
    [{ names: [...NAMES, 'Mon'] }, 'ValueError', NAMES_], [{ names: ['Mon', '', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] }, 'ValueError', NAMES_], [{ names: ['Mond', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] }, 'ValueError', NAMES_],
    [{ names: ['M o', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] }, 'ValueError', NAMES_], [{ start: '2026-1-5' }, 'ValueError', 'Invalid isoformat string: 2026-1-5'], [{ start: '2026-02-30' }, 'ValueError', 'no such day: 2026-02-30'], [{ start: '1999-12-31' }, 'ValueError', 'a start from 2000 to 2099'],
    [{ start: '2100-01-01' }, 'ValueError', 'a start from 2000 to 2099'], [both(set({ 35: 1100 })), 'ValueError', STORY_], [both(Array(42).fill(1000)), 'ValueError', STORY_], [both(set({ 35: 500 }, Array(42).fill(1000))), 'ValueError', STORY_], [both(flat), 'ValueError', STORY_],
    [practiced(COUNTS), 'ValueError', TWICE_], [{ weeks: 4, ...practiced(set({ 31: 2066 })) }, 'ValueError', TWICE_], [{ weeks: 4, counts: set({ 30: 500, 36: 500, 41: 150 }) }, 'ValueError', MANY_], [practiced(set({ 36: 2174, 38: 2062, 39: 1900 })), 'ValueError', MANY_],
    [{ counts: COUNTS.map((count) => count * 2), ...practiced(set({ 38: 2400 }, COUNTS.map((count) => count * 2)), 119) }, 'ValueError', TWICE_], [{ weeks: 6, counts: [] }, 'ValueError', WEEKS_],
    [{ counts: set({ 3: 0 }), ...practiced([]) }, 'ValueError', COUNTS_], [{ low: 0, ...practiced(set({ 38: 0 })) }, 'ValueError', PRACTICE_], [{ low: 0, ...practiced(data.practice.counts, 100) }, 'ValueError', LOW_], [{ names: [], ...practiced(data.practice.counts, 100) }, 'ValueError', HIGH_],
    [{ names: [], start: 'x' }, 'ValueError', NAMES_], [{ start: '1999-12-31', ...both(Array(42).fill(1000)) }, 'ValueError', 'a start from 2000 to 2099'], [{ ...both(Array(42).fill(1000)), practice: { high: 140, counts: Array(42).fill(1000) } }, 'ValueError', STORY_],
    [{ weeks: 4, counts: set({ 30: 500, 36: 500, 41: 150 }), ...practiced(set({ 30: 500, 36: 500, 41: 150 })) }, 'ValueError', TWICE_]]) {
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 160));
  }

  // Other inputs, on which the words fall another way, and what stands at the edge of the room.
  const short = [10, 10, 10, 10, 10, 4, 4, 11, 12, 10, 10, 10, 5, 4, 4, 11, 10, 10, 10, 4, 4];
  const two = other({ start: '2028-02-23', weeks: 2, counts: short, ...practiced(set({ 16: 30 }, short)) });
  const many = other({ weeks: 4, counts: set({ 30: 500, 41: 150 }) });
  const faces = Array.from({ length: 7 }, (unused, place) => String.fromCodePoint(0x1f600 + place).repeat(3));
  const doubled = set({ 10: 2400 }, COUNTS.map((count) => count * 2));
  const edge = other({ start: '2000-02-01', names: faces, low: 70, counts: doubled, ...practiced(set({ 38: 2400 }, doubled), 110) });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 76, 94, 112, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced.alerts, two.traced.practice.alerts, story(two.traced), firesOld(short), firesNew(short, 2), firesNew(two.given.practice.counts, 2, 70, 140), [0, 5, 14, 16, 19, 20].map((day) => two.traced.days[day].name), [0, 5, 14, 16, 19, 20].map((day) => byClock('2028-02-23', day)),
    two.traced.days[14].usual, two.traced.days[19].usual, usualOf(short, 14, 2), usualOf(short, 19, 2), lines(two), two.line.beats.map((beat) => beat.caption)],
    [{ shipped: [5, 12, 19], rule: [14] }, { shipped: [14], answer: [14, 16] }, { missed: 14, quiet: 19, high: 16 }, [5, 12, 19], [14], [14, 16], ['2028-02-23 Wed', '2028-02-28 Mon', '2028-03-08 Wed', '2028-03-10 Fri', '2028-03-13 Mon', '2028-03-14 Tue'],
      ['2028-02-23 Wed', '2028-02-28 Mon', '2028-03-08 Wed', '2028-03-10 Fri', '2028-03-13 Mon', '2028-03-14 Tue'], 10.5, 4.5, 10.5, 4.5,
      ['held against the day before: 3 alerts in 3 weeks, and 2028-03-08 Wed is not one of them', 'as shipped: 2028-03-08 Wed has 4 after 4 the day before: 100 in 100, no alert', 'the rule: the 2 days before with its weekday have a median of 10.5; 4 is 38 in 100: ALERT',
        'the rule: 2028-03-13 Mon has 4 where 4.5 are expected: 88 in 100, no alert', 'practice: 2028-03-10 Fri has 30 where 10 are expected, 300 in 100; as shipped the check lets it through', 'practice: with the answer the check fires on 2028-03-08 Wed and 2028-03-10 Fri',
        'as shipped: 3 of 21 days are alerts, and 2028-03-08 Wed goes through', 'with the rule: 1 alert, on 2028-03-08 Wed', 'practice: a count over 140 in 100 of what is expected is off as well'],
      ['3 weeks of counts, one a day, from 2028-02-23 Wed on. The check is there to find a day like 2028-03-08 Wed, which has 4.', 'As shipped a day is held against the day before, and fewer than 70 in 100 of it is an alert. That fires on 3 of 21 days: 3 on a Mon.',
        'And 2028-03-08 Wed goes through: it has 4 after 4 the day before, which is 100 in 100.', 'The rule holds a day against its own weekday: the 2 days before with that weekday have 10 and 11, and the median is 10.5. 4 is 38 in 100 of that: an alert.',
        'And 2028-03-13 Mon, where the check as shipped fires: the 2 days before with that weekday have a median of 4.5, and 4 is 88 in 100 of that. No alert.',
        'As shipped the check knows nothing of the week: 3 alerts, and 2028-03-08 Wed is not among them. With the rule: 1 alert, on 2028-03-08 Wed. The rule needs 2 weeks of counts before it can judge a day.',
        'Practice variation: a count can be wrong the other way. 2028-03-10 Fri has 30 where 10 are expected, 300 in 100. The answer calls a count over 140 in 100 off as well, and fires on 2028-03-08 Wed and 2028-03-10 Fri.']],
    'three weeks of counts from a Wednesday on, with a rule that looks back two weeks: the median of two counts is their mean, and the leap day of 2028 is among the days');
  const lastTwo = end(two);
  assert.deepEqual([boxes(lastTwo).length, boxes(lastTwo).slice(0, 2), boxes(lastTwo).filter((box) => box[4] === INK).map((box) => box[0]), boxes(lastTwo).filter((box) => box[4] === GREEN && box[2] > 12).map((box) => [box[0], box[1], box[2]]),
    boxes(lastTwo).filter((box) => box[4] === GREEN && box[2] <= 6 && box[3] === 1).length, boxes(lastTwo).filter((box) => box[4] === AMBER).length, boxes(lastTwo).filter((box) => box[4] === AMBER)[0], boxes(lastTwo).filter((box) => box[3] === 4).map((box) => [box[0], box[1], box[4]]),
    table(lastTwo).filter((entry) => entry[2] === 322).map((entry) => entry[0]).join(''), [0.5, 1.2, 1.3, 2.0, 2.1].map((seconds) => two.of(two.line.beats[3].start + seconds).ruleLit), two.of(1.0).bars, two.of(999).bars,
    [0.5, 1.2, 1.3, 2.0, 2.1].map((seconds) => two.of(two.line.beats[4].start + seconds).quietLit), two.of(999).quietLit, two.of(two.line.beats[1].start + 2.0).judged, two.of(999).judged],
    [1 + 21 + 2 + 2 + 2 + 1 + 29 + 29 + 28 + 3 + 1, [[56, 296, 388, 1, TRACK, 1], [56, four(296 - 190 * 10 / 2400), 12, four(190 * 10 / 2400), TRACK, 1]], [X(13), X(14), X(0), X(7), X(5), X(12), X(19)],
      [[56, four(Y(10.5)), 280], [146, four(Y(4.5)), 280]], 56, 29, [X(16), four(Y(30)), 12, four(296 - Y(30)), AMBER, 1], [[X(5), 300, RED], [X(12), 300, RED], [X(19), 300, RED], [X(14), 306, GREEN]], 'WTFSSMTWTFSSMTWTFSSMT', [1, 1, 2, 2, 2], 4, 21,
      [1, 1, 2, 2, 2], 2, 11, 21],
    'three weeks of bars are 388 wide; with two weeks to look back a line is 280 wide, 14 bars at 18 and two gaps of 8 and the 12 of the last bar, and has 28 pieces when it is broken, each drawn in full');
  assert.deepEqual([many.traced.alerts, many.traced.practice.alerts, story(many.traced), firesOld(many.given.counts), firesNew(many.given.counts, 4), firesNew(many.given.practice.counts, 4, 70, 140), [30, 35, 40, 41].map((day) => many.traced.days[day].usual),
    [30, 35, 40, 41].map((day) => usualOf(many.given.counts, day, 4)), lines(many), many.line.beats[1].caption, many.line.beats[3].caption, many.line.beats[5].caption, boxes(end(many)).filter((box) => box[3] === 4).map((box) => [box[0], box[1], box[4]]),
    boxes(end(many)).filter((box) => box[4] === AMBER && box[2] === 12).map((box) => [box[0], box[1]]), boxes(end(many)).filter((box) => box[4] === INK).map((box) => box[0]), boxes(end(many)).filter((box) => box[4] === GREEN && box[2] > 12).map((box) => [box[0], box[2]])],
    [{ shipped: [5, 12, 19, 26, 30, 33, 40, 41], rule: [30, 35, 41] }, { shipped: [35], answer: [35, 38] }, { missed: 35, quiet: 40, high: 38 }, [5, 12, 19, 26, 30, 33, 40, 41], [30, 35, 41], [35, 38], [1038.5, 1139, 377, 305.5], [1038.5, 1139, 377, 305.5],
      ['held against the day before: 8 alerts in 6 weeks, and 2026-02-09 Mon is not one of them', MISSED_NOTE, 'the rule: the 4 days before with its weekday have a median of 1139; 582 is 51 in 100: ALERT', 'the rule: 2026-02-14 Sat has 380 where 377 are expected: 100 in 100, no alert',
        'practice: 2026-02-12 Thu has 2062 where 1019.5 are expected, 202 in 100; as shipped the check lets it through', PRACTICE_FIRES, 'as shipped: 8 of 42 days are alerts, and 2026-02-09 Mon goes through',
        'with the rule: 3 alerts, on 2026-02-04 Wed, 2026-02-09 Mon and 2026-02-15 Sun', PRACTICE_LINE],
      'As shipped a day is held against the day before, and fewer than 70 in 100 of it is an alert. That fires on 8 of 42 days: 6 on a Sat, 1 on a Wed and 1 on a Sun.',
      'The rule holds a day against its own weekday: the 4 days before with that weekday have 1136, 1142, 1147 and 1119, and the median is 1139. 582 is 51 in 100 of that: an alert.',
      'As shipped the check knows nothing of the week: 8 alerts, and 2026-02-09 Mon is not among them. With the rule: 3 alerts, on 2026-02-04 Wed, 2026-02-09 Mon and 2026-02-15 Sun. The rule needs 4 weeks of counts before it can judge a day.',
      [...[5, 12, 19, 26, 30, 33, 40, 41].map((day) => [X(day), 300, RED]), ...[30, 35, 41].map((day) => [X(day), 306, GREEN])], [[X(30), four(Y(1026))], [X(38), four(Y(2062))], [X(41), four(Y(295))]], [X(34), X(35), X(7), X(14), X(21), X(28), X(12), X(19), X(26), X(33), X(40)],
      [[X(7), 12 + X(35) - X(7)], [X(12), 12 + X(40) - X(12)]]],
    'with four weeks to look back the rule can judge two weeks, and fires on three days: the day that goes through as shipped is the second of them, the day on which the check as shipped fires alone is not the last of its alerts, and every day whose count is another one in the '
      + 'practice variation grows to it');
  // What the rule expects of every day comes from the counts of the lesson, and what it expects of the practice week from the counts of the practice variation: the two differ where a day of the history is another one, here for the last Wednesday.
  assert.deepEqual([many.traced.days.map((row) => row.usual), many.traced.practice.week.map((row) => row.usual), many.traced.days[37].usual, many.traced.practice.week[2].usual, [1067, 1019, 1041, 500].sort((one, another) => one - another).slice(1, 3),
    [1067, 1019, 1041, 1026].sort((one, another) => one - another).slice(1, 3)],
    [many.given.counts.map((count, day) => usualOf(many.given.counts, day, 4)), [35, 36, 37, 38, 39, 40, 41].map((day) => usualOf(many.given.practice.counts, day, 4)), 1030, 1033.5, [1019, 1041], [1026, 1041]]);
  const firstHigh = other(practiced(set({ 35: 2400 })));
  assert.deepEqual([firstHigh.traced.practice.alerts, story(firstHigh.traced), lines(firstHigh).slice(4, 6), firesNew(firstHigh.given.practice.counts, 5), firesNew(firstHigh.given.practice.counts, 5, 70, 140), Math.floor(240000 / 1136)],
    [{ shipped: [], answer: [35] }, { missed: 35, quiet: 40, high: 35 }, ['practice: 2026-02-09 Mon has 2400 where 1136 are expected, 211 in 100; as shipped the check lets it through', 'practice: with the answer the check fires on 2026-02-09 Mon'], [], [35], 211],
    'the day that is too high may be the first day of the last week');
  assert.deepEqual([edge.traced.alerts, edge.traced.practice.alerts, story(edge.traced), [35, 38, 40].map((day) => edge.traced.days[day].name), [35, 38, 40].map((day) => byClock('2000-02-01', day, faces)), [...faces[1]].length, faces[1].length, lines(edge),
    table(end(edge)).filter((entry) => entry[2] === 322).slice(0, 8).map((entry) => entry[0]), Math.min(...boxes(end(edge)).map((box) => box[1])), boxes(end(edge)).filter((box) => box[4] === AMBER && box[2] === 12), four(Y(2233)), edge.traced.days[28].name, edge.traced.days[29].name],
    [{ shipped: SATURDAYS, rule: [35] }, { shipped: [35], answer: [35, 38] }, { missed: 35, quiet: 40, high: 38 }, [`2000-03-07 ${faces[1]}`, `2000-03-10 ${faces[4]}`, `2000-03-12 ${faces[6]}`], [`2000-03-07 ${faces[1]}`, `2000-03-10 ${faces[4]}`, `2000-03-12 ${faces[6]}`], 3, 6,
      [`held against the day before: 6 alerts in 6 weeks, and 2000-03-07 ${faces[1]} is not one of them`, `as shipped: 2000-03-07 ${faces[1]} has 1164 after 610 the day before: 190 in 100, no alert`,
        'the rule: the 5 days before with its weekday have a median of 2272; 1164 is 51 in 100: ALERT', `the rule: 2000-03-12 ${faces[6]} has 760 where 764 are expected: 99 in 100, no alert`,
        `practice: 2000-03-10 ${faces[4]} has 2400 where 2030 are expected, 118 in 100; as shipped the check lets it through`, `practice: with the answer the check fires on 2000-03-07 ${faces[1]} and 2000-03-10 ${faces[4]}`,
        `as shipped: 6 of 42 days are alerts, and 2000-03-07 ${faces[1]} goes through`, `with the rule: 1 alert, on 2000-03-07 ${faces[1]}`, 'practice: a count over 110 in 100 of what is expected is off as well'],
      [1, 2, 3, 4, 5, 6, 0, 1].map((place) => String.fromCodePoint(0x1f600 + place)), 106, [[X(38), 106, 12, 190, AMBER, 1]], 119.2208, `2000-02-29 ${faces[1]}`, `2000-03-01 ${faces[2]}`],
    'counts of twice the size, one of them at the top of the room, from a Tuesday of the year 2000 on: a bar of 2,400 tickets is 190 high and stands at 106, the names of the weekdays are counted by their characters, and the leap day of the year 2000 is among the days');
  // The edges of the room for the limits and for the start, and two days that go through as shipped.
  const flatOf = (monday) => [1000, 1000, 1000, 1000, 1000, 9, 300, 1000, 1000, 1000, 1000, 1000, 9, 300, monday, 1000, 1000, 1000, 1000, 9, 300];
  const least = other(practiced(set({ 38: 1100 }), 101)), most = other(practiced(set({ 39: 2400 }), 240));
  const low1 = other({ weeks: 2, low: 1, counts: flatOf(9), ...practiced(set({ 16: 2400 }, flatOf(9))) }), low99 = other({ weeks: 2, low: 99, counts: flatOf(500), ...practiced(set({ 16: 2400 }, flatOf(500))) });
  const late = other({ start: '2099-12-31' }), twoMissed = other({ counts: set({ 36: 600 }), ...practiced(set({ 36: 600, 38: 2062 })) });
  assert.deepEqual([least.traced.practice.alerts, story(least.traced).high, lines(least).slice(4, 6), lines(least)[8], most.traced.practice.alerts, story(most.traced).high, lines(most).slice(4, 6), lines(most)[8], firesNew(least.given.practice.counts, 5, 70, 101),
    firesNew(most.given.practice.counts, 5, 70, 240), Math.floor(107100 / 1036), Math.floor(240000 / 950)],
    [{ shipped: [35], answer: [35, 37, 38] }, 37, ['practice: 2026-02-11 Wed has 1071 where 1036 are expected, 103 in 100; as shipped the check lets it through', 'practice: with the answer the check fires on 2026-02-09 Mon, 2026-02-11 Wed and 2026-02-12 Thu'],
      'practice: a count over 101 in 100 of what is expected is off as well', { shipped: [35], answer: [35, 39] }, 39, ['practice: 2026-02-13 Fri has 2400 where 950 are expected, 252 in 100; as shipped the check lets it through',
        'practice: with the answer the check fires on 2026-02-09 Mon and 2026-02-13 Fri'], 'practice: a count over 240 in 100 of what is expected is off as well', [35, 37, 38], [35, 39], 103, 252],
    'an upper limit of 101 in 100 finds a Wednesday with 1071 tickets where 1036 are expected, and one of 240 in 100 a Friday with 2400 where 950 are expected');
  assert.deepEqual([low1.traced.alerts, story(low1.traced), lines(low1).slice(1, 4), firesOld(flatOf(9), 1), firesNew(flatOf(9), 2, 1), low99.traced.alerts, story(low99.traced), lines(low99).slice(1, 4), firesOld(flatOf(500), 99), firesNew(flatOf(500), 2, 99),
    low1.line.beats[1].caption, low99.line.beats[1].caption],
    [{ shipped: [5, 12, 19], rule: [14] }, { missed: 14, quiet: 19, high: 16 }, ['as shipped: 2026-01-19 Mon has 9 after 300 the day before: 3 in 100, no alert', 'the rule: the 2 days before with its weekday have a median of 1000; 9 is 0 in 100: ALERT',
      'the rule: 2026-01-24 Sat has 9 where 9 are expected: 100 in 100, no alert'], [5, 12, 19], [14], { shipped: [5, 12, 19], rule: [14] }, { missed: 14, quiet: 19, high: 16 }, ['as shipped: 2026-01-19 Mon has 500 after 300 the day before: 166 in 100, no alert',
      'the rule: the 2 days before with its weekday have a median of 1000; 500 is 50 in 100: ALERT', 'the rule: 2026-01-24 Sat has 9 where 9 are expected: 100 in 100, no alert'], [5, 12, 19], [14],
      'As shipped a day is held against the day before, and fewer than 1 in 100 of it is an alert. That fires on 3 of 21 days: 3 on a Sat.', 'As shipped a day is held against the day before, and fewer than 99 in 100 of it is an alert. That fires on 3 of 21 days: 3 on a Sat.'],
    'with a limit of 1 in 100 a Monday with 9 tickets after a Sunday of 300 goes through as shipped, and with a limit of 99 in 100 a Monday with 500');
  assert.deepEqual([[35, 38, 40].map((day) => late.traced.days[day].name), [35, 38, 40].map((day) => byClock('2099-12-31', day)), lines(late)[0], twoMissed.traced.alerts, twoMissed.traced.practice.alerts, story(twoMissed.traced), lines(twoMissed)[7], lines(twoMissed)[5],
    firesNew(twoMissed.given.counts, 5), lines(twoMissed)[1]],
    [['2100-02-04 Thu', '2100-02-07 Sun', '2100-02-09 Tue'], ['2100-02-04 Thu', '2100-02-07 Sun', '2100-02-09 Tue'], 'held against the day before: 6 alerts in 6 weeks, and 2100-02-04 Thu is not one of them', { shipped: SATURDAYS, rule: [35, 36] }, { shipped: [35, 36], answer: [35, 36, 38] },
      { missed: 35, quiet: 40, high: 38 }, 'with the rule: 2 alerts, on 2026-02-09 Mon and 2026-02-10 Tue', 'practice: with the answer the check fires on 2026-02-09 Mon, 2026-02-10 Tue and 2026-02-12 Thu', [35, 36], MISSED_NOTE],
    'counts that start on the last day of 2099 run into a year that has no leap day; and of two days that go through as shipped the story is told with the first');
  for (const given_ of [two, many, edge, least, most, low1, low99, late, twoMissed, firstHigh]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H && rect.h >= 0), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['counts', 'shipped', 'missed', 'rule', 'quiet', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 weeks of counts, one a day, from 2026-01-05 Mon on. The check is there to find a day like 2026-02-09 Mon, which has 582.',
    'As shipped a day is held against the day before, and fewer than 70 in 100 of it is an alert. That fires on 6 of 42 days: 6 on a Sat.', 'And 2026-02-09 Mon goes through: it has 582 after 305 the day before, which is 190 in 100.',
    'The rule holds a day against its own weekday: the 5 days before with that weekday have 1128, 1136, 1142, 1147 and 1119, and the median is 1136. 582 is 51 in 100 of that: an alert.',
    'And 2026-02-14 Sat, where the check as shipped fires: the 5 days before with that weekday have a median of 382, and 380 is 99 in 100 of that. No alert.',
    'As shipped the check knows nothing of the week: 6 alerts, and 2026-02-09 Mon is not among them. With the rule: 1 alert, on 2026-02-09 Mon. The rule needs 5 weeks of counts before it can judge a day.',
    'Practice variation: a count can be wrong the other way. 2026-02-12 Thu has 2062 where 1015 are expected, 203 in 100. The answer calls a count over 140 in 100 off as well, and fires on 2026-02-09 Mon and 2026-02-12 Thu.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const verdict = (fires) => (fires ? 'ALERT' : '-');
  assert.equal(output, `${'day'.padEnd(16)}${'count'.padStart(6)}${'yesterday'.padStart(11)}${'as shipped'.padStart(12)}${'same weekday'.padStart(14)}${'with the rule'.padStart(15)}\n${
    trace.days.slice(35).map((row) => `${row.name.padEnd(16)}${String(row.count).padStart(6)}${String(row.yesterday).padStart(11)}${verdict(row.shipped).padStart(12)}${String(row.usual).padStart(14)}${verdict(row.rule).padStart(15)}\n`).join('')
  }\nas shipped the check fires on ${trace.alerts.shipped.length} of ${trace.days.length} days: every Sat\nwith the rule it fires on ${trace.days[35].name}, which has ${trace.days[35].count} tickets where ${trace.days[35].usual} are expected: ${
    Math.round(trace.days[35].count * 100 / trace.days[35].usual)}%\nOK\n`);
  for (const printed of ['2026-02-09 Mon     582        305           -          1136          ALERT\n', '2026-02-14 Sat     380        928       ALERT           382              -\n',
    'as shipped the check fires on 6 of 42 days: every Sat\nwith the rule it fires on 2026-02-09 Mon, which has 582 tickets where 1136 are expected: 51%\nOK\n']) assert.ok(output.includes(printed), printed);
  assert.deepEqual([new Set(trace.alerts.shipped.map((day) => weekdayOf(trace, day))).size, trace.days.filter((row) => weekdayOf(trace, row.day) === 'Sat' && row.day > 0).every((row) => row.shipped)], [1, true], 'every Saturday, and no other day');
  assert.equal(practiceOutput, `${'day'.padEnd(16)}${'count'.padStart(6)}${'same weekday'.padStart(14)}${'in 100'.padStart(8)}  verdict\n${
    trace.practice.week.map((row) => `${row.name.padEnd(16)}${String(row.count).padStart(6)}${String(row.usual).padStart(14)}${String(inHundred(row.count, row.usual)).padStart(8)}  ${verdict(trace.practice.alerts.answer.includes(row.day))}\n`).join('')
  }the check fires on ${joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))}\nOK\n`);
  assert.equal(practiceOutput.split('\n')[8], 'the check fires on 2026-02-09 Mon and 2026-02-12 Thu');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the bars come a day after a day, the check as shipped marks every Saturday, and the Monday that lost half its tickets gets no mark', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 60 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [], [[56, 296, 790, 1, TRACK, 1]], 0], 'at first the heading is there, and the line that the bars will stand on: from 56 to 846, under 42 bars');
  const some = drawn(at('counts', 2.0));
  assert.deepEqual([[0.4, 0.5, 2.0, 3.3, 3.5].map((seconds) => scene(at('counts', seconds)).bars), table(some), boxes(some), boxes(some).slice(1, 3), boxes(some)[6], boxes(some)[8], table(some).map((entry) => entry[0]).join(''), table(some)[21]],
    [[0, 1, 22, 40, 42], wantedTable({ bars: 22 }), wantedBoxes({ bars: 22 }), [[56, 206.7, 12, 89.3, TRACK, 1], [74, four(296 - 190 * 1087 / 2400), 12, four(190 * 1087 / 2400), TRACK, 1]], [146, 265.4417, 12, 30.5583, TRACK, 1], [190, four(296 - 190 * 1136 / 2400), 12, 89.9333, TRACK, 1],
      'MTWTFSSMTWTFSSMTWTFSSM', ['M', 461, 322, DIM, 1]], 'after 1.55 seconds 22 of the 42 bars are there: the first Monday is 89.3 high for its 1128 tickets, the first Saturday 30.6 for its 386, and the second week starts 8 further to the right');
  const all = drawn(endOf('counts'));
  const high = boxes(all).slice(1).map((box) => box[3]);
  assert.deepEqual([table(all), boxes(all), Math.min(...high.filter((unused, day) => day % 7 < 5 && day < 35)) > 73, Math.max(...high.filter((unused, day) => day % 7 >= 5)) < 31, high[35], four(190 * 582 / 2400), high[28], boxes(all)[42]],
    [wantedTable({ bars: 42 }), wantedBoxes({ bars: 42 }), true, true, 46.075, 46.075, four(190 * 1119 / 2400), [834, four(296 - 190 * 295 / 2400), 12, four(190 * 295 / 2400), TRACK, 1]],
    'every working day of the first five weeks is over 73 high and every Saturday and Sunday under 31; the last Monday, with 582 tickets, is 46.1 high, about half of the Monday before it');
  const judging = drawn(at('shipped', 2.0));
  assert.deepEqual([[0.4, 0.5, 2.0, 3.5].map((seconds) => scene(at('shipped', seconds)).judged), table(judging), boxes(judging), boxes(judging).filter((box) => box[4] === RED)],
    [[0, 1, 22, 42], wantedTable({ bars: 42 }), wantedBoxes({ bars: 42, judged: 22 }), [[146, 300, 12, 4, RED, 1], [280, 300, 12, 4, RED, 1], [414, 300, 12, 4, RED, 1]]], 'the check as shipped goes through the days in order: after 1.55 seconds it has judged 22 and marked three Saturdays');
  const judged = drawn(endOf('shipped'));
  assert.deepEqual([table(judged), boxes(judged), boxes(judged).filter((box) => box[4] === RED).map((box) => box[0]), boxes(judged).some((box) => box[0] === 726 && box[3] === 4), SATURDAYS.map(X)],
    [wantedTable({ bars: 42 }), wantedBoxes({ bars: 42, judged: 42 }), [146, 280, 414, 548, 682, 816], false, [146, 280, 414, 548, 682, 816]], 'six red marks, one under every Saturday, and none under the Monday at 726');
  const lit = drawn(endOf('missed'));
  const full = { bars: 42, judged: 42 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('missed', seconds)).pair * 100)), [1.15, 1.45, 1.75].map((seconds) => Math.round(scene(at('missed', seconds)).missedNote * 100)), table(drawn(at('missed', 0.65))), boxes(drawn(at('missed', 0.65))),
    boxes(drawn(at('missed', 0.65))).filter((box) => box[4] === INK), table(lit), boxes(lit), textsAt(lit, 76)],
    [[0, 50, 100], [0, 50, 100], wantedTable({ bars: 42 }), wantedBoxes({ ...full, pair: 0.5 }), [[700, 271.8542, 12, 24.1458, INK, 0.5], [726, 249.925, 12, 46.075, INK, 0.5]], wantedTable({ bars: 42, missedNote: 1 }), wantedBoxes({ ...full, pair: 1 }), [[MISSED_NOTE, 56, RED]]],
    'the Sunday with 305 tickets and the Monday with 582 light up side by side, and the note says it: 582 is 190 in 100 of the day before, so the check as shipped stays quiet');
  assert.deepEqual([56 + 18 * 41 + 8 * 5 + 12, 846 < W, 56 + 91 * 6.3 * 1.1 < 780, 112 + 3 < 296 - 190 * 2062 / 2400, 834 + 3 + 6.3 * 1.1 < 846 + 6, 322 + 3 < 342 - 8, 306 + 4 < 322 - 8, 18 > 12, 18 - 12 >= 6.3 * 1.1 - 12 + 3], [846, true, true, true, true, true, true, true, true],
    'the last bar ends at 846, inside the picture; the longest note ends left of the Thursday of the practice variation and all three stand above its bar; and a letter is narrower than the pitch of the bars');
});

test('the rule lights the five Mondays, draws what it expects and its limit, and marks the Monday; held the same way, the last Saturday is no alert', () => {
  const full = { bars: 42, judged: 42, pair: 1 };
  const said_ = { bars: 42, missedNote: 1 };
  const lighting = drawn(at('rule', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.8, 1.1, 1.45, 1.75, 2.1].map((seconds) => scene(at('rule', seconds)).ruleLit), table(lighting), boxes(lighting), boxes(lighting).filter((box) => box[4] === INK).map((box) => [box[0], box[3]])],
    [[0, 1, 2, 3, 4, 5, 5], wantedTable(said_), wantedBoxes({ ...full, ruleLit: 3 }), [[700, 24.1458], [726, 46.075], [56, 89.3], [190, 89.9333], [324, four(190 * 1142 / 2400)]]], 'the Mondays light up from the earliest on, one every 0.32 seconds: 1128, 1136 and 1142 after 0.65 seconds');
  const lined = drawn(at('rule', 2.55));
  assert.deepEqual([[2.25, 2.55, 2.85].map((seconds) => Math.round(scene(at('rule', seconds)).ruleLine * 100)), table(lined), boxes(lined), boxes(lined).filter((box) => box[4] === GREEN).length, boxes(lined).filter((box) => box[4] === GREEN).slice(0, 3), boxes(lined).filter((box) => box[4] === GREEN)[69]],
    [[0, 50, 100], wantedTable(said_), wantedBoxes({ ...full, ruleLit: 5, ruleLine: 0.5 }), 70, [[56, 206.0667, 682, 1, GREEN, 0.5], [56, 233.0467, 6, 1, GREEN, 0.5], [66, 233.0467, 6, 1, GREEN, 0.5]], [736, 233.0467, 2, 1, GREEN, 0.5]],
    'a line from the first Monday to the last one stands at the 1136 that the rule expects, and a broken line of 69 pieces at 70 in 100 of it, 795.2');
  const marked = drawn(endOf('rule'));
  const ruled = { ...full, ruleLit: 5, ruleLine: 1, ruleMark: 1 };
  assert.deepEqual([[2.95, 3.25, 3.55].map((seconds) => Math.round(scene(at('rule', seconds)).ruleMark * 100)), table(marked), boxes(marked), boxes(marked).filter((box) => box[1] === 306), textsAt(marked, 94), four(Y(582) - Y(795.2)), four(Y(795.2) - Y(1136)),
    table(drawn(at('rule', 3.25))).slice(-1), boxes(drawn(at('rule', 3.25))).slice(-1)],
    [[0, 50, 100], wantedTable({ ...said_, ruleMark: 1 }), wantedBoxes(ruled), [[726, 306, 12, 4, GREEN, 1]], [[RULE_NOTE, 56, GREEN]], 16.8783, 26.98, [[RULE_NOTE, 56, 94, GREEN, 0.5]], [[726, 306, 12, 4, GREEN, 0.5]]],
    'the bar of the Monday ends 16.9 under the broken line, and a green mark comes under it, with the note: 582 is 51 in 100 of 1136');
  const quiet = drawn(at('quiet', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.8, 1.1, 1.45, 1.75, 2.1].map((seconds) => scene(at('quiet', seconds)).quietLit), table(quiet), boxes(quiet), boxes(quiet).filter((box) => box[4] === INK).slice(7).map((box) => [box[0], box[3]])],
    [[0, 1, 2, 3, 4, 5, 5], wantedTable({ ...said_, ruleMark: 1 }), wantedBoxes({ ...ruled, quietLit: 3 }), [[146, 30.5583], [280, four(190 * 371 / 2400)], [414, four(190 * 382 / 2400)]]], 'then the five Saturdays before the last one light up the same way: 386, 371 and 382 after 0.65 seconds');
  const calm = drawn(endOf('quiet'));
  const calmed = { ...ruled, quietLit: 5, quietLine: 1 };
  assert.deepEqual([[2.25, 2.55, 2.85].map((seconds) => Math.round(scene(at('quiet', seconds)).quietLine * 100)), [2.95, 3.25, 3.55].map((seconds) => Math.round(scene(at('quiet', seconds)).quietNote * 100)), table(calm), boxes(calm), textsAt(calm, 112),
    boxes(calm).filter((box) => box[4] === GREEN && box[2] === 682), boxes(calm).filter((box) => box[0] === 816 && box[4] === INK), four(Y(267.4) - Y(380)), four(Y(380) - Y(382)), boxes(calm).filter((box) => box[1] === 306).length, boxes(drawn(at('quiet', 2.55))).filter((box) => box[5] === 0.5).length],
    [[0, 50, 100], [0, 50, 100], wantedTable({ ...said_, ruleMark: 1, quietNote: 1 }), wantedBoxes(calmed), [[QUIET_NOTE, 56, GREEN]], [[56, 206.0667, 682, 1, GREEN, 1], [146, 265.7583, 682, 1, GREEN, 1]], [[816, 265.9167, 12, 30.0833, INK, 1]], 8.9142, 0.1583, 1, 71],
    'what the rule expects of the Saturday is 382, and its bar of 380 tickets ends 8.9 above the broken line at 267.4: no green mark comes under it, and the note says 99 in 100');
  const told = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[0].alpha * 100), results(drawn(at('both', 1.9))).length, Math.round(results(drawn(at('both', 2.25)))[1].alpha * 100), results(told).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    told.written.filter((entry) => entry.color === AMBER).length, told.rects.filter((rect) => rect.color === AMBER && rect.y < 430).length, table(told), boxes(told)],
    [0, 50, 1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, 0, wantedTable({ ...said_, ruleMark: 1, quietNote: 1 }), wantedBoxes(calmed)], 'then the two results come, the one as shipped in red and the one of the rule in green');
});

test('the practice variation grows the Thursday to twice its count in amber, draws its upper limit, and has two lines and a result', () => {
  const before = { bars: 42, judged: 42, pair: 1, ruleLit: 5, ruleLine: 1, ruleMark: 1, quietLit: 5, quietLine: 1 };
  const growing = drawn(at('practice', 0.75));
  assert.deepEqual([[0.4, 0.5, 0.75, 1.7].map((seconds) => four(scene(at('practice', seconds)).grown)), boxes(growing), boxes(growing).filter((box) => box[4] === AMBER), four(296 - 190 * 1288.75 / 2400), four(190 * 1288.75 / 2400)],
    [[0, 0.0417, 0.25, 1], wantedBoxes({ ...before, grown: scene(at('practice', 0.75)).grown }), [[780, 193.974, 12, 102.026, AMBER, 1]], 193.974, 102.026], 'a quarter of the way the Thursday stands at 1288.75 tickets, in amber: 1031 and a quarter of 1031 more');
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, boxes(practice), boxes(practice).filter((box) => box[4] === AMBER).length, boxes(practice).filter((box) => box[4] === AMBER).slice(0, 2), boxes(practice).filter((box) => box[4] === AMBER)[69], four(Y(1421) - Y(2062)), results(practice).map((entry) => [entry.text, entry.color])[2],
    results(drawn(at('practice', 2.4))).length, drawn(at('practice', 1.85)).written.filter((entry) => entry.color === AMBER).length, drawn(at('practice', 2.15)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)),
    Math.round(results(drawn(at('practice', 3.05)))[2].alpha * 100), boxes(drawn(at('practice', 2.15))).filter((box) => box[4] === AMBER && box[3] === 1).every((box) => box[5] === 0.5), [1.85, 2.15, 2.45].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.75, 3.05, 3.35].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_FIRES, 28, 364]], wantedBoxes({ ...before, grown: 1, practiceLine: 1 }), 70, [[780, 132.7583, 12, 163.2417, AMBER, 1], [110, 183.5042, 6, 1, AMBER, 1]], [790, 183.5042, 2, 1, AMBER, 1], 50.7458, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, true,
      [0, 50, 100], [0, 50, 100]],
    'the Thursday that was loaded twice is 163.2 high for its 2062 tickets and ends 50.7 above the broken amber line at 1421, which is 140 in 100 of the 1015 that its weekday expects');
});

test('the steps come in order: the bars, the check as shipped, the day it lets through, the rule on that day, the rule on a quiet day, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.bars, now.judged].every((value) => Number.isInteger(value) && value >= 0 && value <= 42) && [now.ruleLit, now.quietLit].every((value) => Number.isInteger(value) && value >= 0 && value <= 5), where_);
    assert.ok([now.pair, now.missedNote, now.ruleLine, now.ruleMark, now.quietLine, now.quietNote, now.oldResult, now.newResult, now.grown, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.judged > 0) assert.equal(now.bars, 42, where_);
    if (now.pair > 0) assert.equal(now.judged, 42, where_);
    if (now.missedNote > 0) assert.equal(now.pair, 1, where_);
    if (now.ruleLit > 0) assert.equal(now.missedNote, 1, where_);
    if (now.ruleLine > 0) assert.equal(now.ruleLit, 5, where_);
    if (now.ruleMark > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.quietLit > 0) assert.equal(now.ruleMark, 1, where_);
    if (now.quietLine > 0) assert.equal(now.quietLit, 5, where_);
    if (now.quietNote > 0) assert.equal(now.quietLine, 1, where_);
    if (now.oldResult > 0) assert.equal(now.quietNote, 1, where_);
    if (now.newResult > 0) assert.equal(now.oldResult, 1, where_);
    if (now.grown > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.grown, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['counts', 0.45, 'bars'], ['shipped', 0.45, 'judged'], ['missed', 0.4, 'pair'], ['missed', 1.2, 'missedNote'], ['rule', 0.45, 'ruleLit'], ['rule', 2.3, 'ruleLine'], ['rule', 3.0, 'ruleMark'], ['quiet', 0.45, 'quietLit'], ['quiet', 2.3, 'quietLine'],
    ['quiet', 3.0, 'quietNote'], ['both', 0.4, 'oldResult'], ['both', 2.0, 'newResult'], ['practice', 0.45, 'grown'], ['practice', 1.9, 'practiceLine'], ['practice', 2.8, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.4, 3.5].map((seconds) => scene(at('counts', seconds)).bars), [3.4, 3.5].map((seconds) => scene(at('shipped', seconds)).judged), [1.7, 1.8, 2.0, 2.1].map((seconds) => scene(at('rule', seconds)).ruleLit), [1.7, 1.8, 2.0, 2.1].map((seconds) => scene(at('quiet', seconds)).quietLit),
    [1.6, 1.7].map((seconds) => four(scene(at('practice', seconds)).grown))],
    [[42, 42], [42, 42], [4, 5, 5, 5], [4, 5, 5, 5], [0.9583, 1]], 'the 42 bars take 3 seconds, and so do the 42 days of the check as shipped; the five days that the rule looks at take 1.6 seconds, and the Thursday grows for 1.2');
  // At every moment the picture agrees with itself: the bars, the lit days, the lines, the marks, the letters, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y === 322 || entry.y < 60).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => rect.y > 430).every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the bars, the lit days, the two lines of the rule with their limits, the marks, the three notes, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace, end.practiceCounts === data.practice.counts],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'counts', 0, true, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.bars, now.judged, now.pair, now.missedNote, now.ruleLit, now.ruleLine, now.ruleMark, now.quietLit, now.quietLine, now.quietNote, now.oldResult, now.newResult, now.grown, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [42, 42, 1, 1, 5, 1, 1, 5, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'M', 'T', 'W', 'F', 'S', MISSED_NOTE, RULE_NOTE, QUIET_NOTE, PRACTICE, PRACTICE_FIRES, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: against the day before', 'the rule: against its weekday', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; 42 letters; three notes; two lines of the practice variation, three results, and three labels of the key. Every box: the line under the bars and 42 bars; the Sunday and the Monday, five Mondays and five
  // Saturdays, lit; a line and 69 pieces of a broken one for the Monday; the last Saturday with a line and 69 pieces; 69 pieces of the upper limit; six red marks and a green one; and the three of the key.
  assert.deepEqual([last.written.length, 2 + 42 + 3 + 2 + 3 + 3, last.rects.length, 1 + 42 + 2 + 5 + 5 + 70 + 71 + 69 + 6 + 1 + 3], [55, 55, 275, 275]);
  const full = { bars: 42, judged: 42, pair: 1, missedNote: 1, ruleLit: 5, ruleLine: 1, ruleMark: 1, quietLit: 5, quietLine: 1, quietNote: 1, grown: 1, practiceLine: 1 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_FIRES, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: against the day before', 55, DIM], ['the rule: against its weekday', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 29 * 6.3 * 1.1 < 778, 55 + 34 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ the motion
// The motion, worked out here from the steps and from the moments at which the parts come, and not from the model: a part that starts `from` seconds into
// the step of `kind` and lasts `long` seconds has not come before that step, has come all the way after it, and in it has come this far; a progress within
// a billionth of its start or of its end is that start or that end. A part comes in 0.4 seconds, DROP px into its place as it fades in; a ring closes from
// 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const ringAt = (line, t, kind, start, [x, y, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = 6 * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, y - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// A run of the figure and what this file knows of it: its counts and those of the practice variation, the weeks that the rule looks back, its alerts, and
// the three days that the story is told with, found here from the alerts: the first day that only the rule finds, the last day that only the check as
// shipped finds and that the rule can judge, and the first day that only the answer of the practice variation finds.
const caseOf = (run) => {
  const { given, traced, line, of } = run, { weeks } = given, n = given.counts.length;
  const shipped = traced.alerts.shipped, rule = traced.alerts.rule, answer = traced.practice.alerts.answer;
  return { given, line, of, n, weeks, shipped, rule, missed: rule.filter((day) => !shipped.includes(day))[0], quiet: shipped.filter((day) => day >= 7 * weeks && !rule.includes(day)).slice(-1)[0],
    high: answer.filter((day) => !traced.practice.alerts.shipped.includes(day))[0], back: (day) => Array.from({ length: weeks }, (unused, k) => day - 7 * weeks + 7 * k) };
};
// A line across the days that the rule looks at for `day` and across the day itself, drawn from its left as far as the ease of `alpha` takes it: whole, or
// in pieces 6 wide that start 10 apart, the last one cut where the line ends.
const across = (c, day, count, color, alpha, broken) => {
  const from = X(day - 7 * c.weeks), long = (X(day) + 12 - from) * ease(alpha);
  return broken ? Array.from({ length: Math.ceil(long / 10) }, (unused, k) => [from + 10 * k, Y(count), Math.min(6, long - 10 * k), 1, color, alpha]) : [[from, Y(count), long, 1, color, alpha]];
};
// A mark under a day, grown from its middle as far as p.
const markOf = (day, y, color, alpha, p) => [X(day) + 6 - 6 * p, y, 12 * p, 4, color, alpha];
// The picture in motion at t, worked out here: every box above the key, every text between the heading and the key, and every ring, in the order in which
// the figure draws them. The words of the texts are those of the picture at rest, which the tests above hold; here each one stands where its part has
// taken it. A bar grows from the line it stands on, and the letter of its weekday rises in with it; a lit bar grows up from that line too.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long);
  const { counts, low } = c.given, others = c.given.practice.counts, { n, weeks, missed, quiet, high } = c;
  const usual = (day, list = counts) => usualOf(list, day, weeks), came = (day) => come('counts', 0.45 + 3 * day / n, 0.4);
  const bars = Math.ceil(come('counts', 0.45, 3) * n), judged = Math.ceil(come('shipped', 0.45, 3) * n), pair = come('missed', 0.4, 0.5);
  const ruleLit = Math.ceil(come('rule', 0.45, 1.6) * weeks), ruleLine = come('rule', 2.3, 0.5), ruleMark = come('rule', 3, 0.5);
  const quietLit = Math.ceil(come('quiet', 0.45, 1.6) * weeks), quietLine = come('quiet', 2.3, 0.5), grown = come('practice', 0.45, 1.2), practiceLine = come('practice', 1.9, 0.5);
  const parts = [[56, 296, X(n - 1) + 12 - 56, 1, TRACK, 1]];
  for (let day = 0; day < bars; day += 1) parts.push(grown > 0 && others[day] !== counts[day] ? column(day, counts[day] + (others[day] - counts[day]) * ease(grown), AMBER) : column(day, counts[day] * ease(came(day)), TRACK));
  if (pair > 0) parts.push(column(missed - 1, counts[missed - 1] * ease(pair), INK, pair), column(missed, counts[missed] * ease(pair), INK, pair));
  c.back(missed).slice(0, ruleLit).forEach((day, k) => parts.push(column(day, counts[day] * ease(come('rule', 0.45 + 1.6 * k / weeks, 0.4)), INK)));
  c.back(quiet).slice(0, quietLit).forEach((day, k) => parts.push(column(day, counts[day] * ease(come('quiet', 0.45 + 1.6 * k / weeks, 0.4)), INK)));
  if (ruleLine > 0) parts.push(...across(c, missed, usual(missed), GREEN, ruleLine, false), ...across(c, missed, usual(missed) * low / 100, GREEN, ruleLine, true));
  if (quietLine > 0) parts.push(column(quiet, counts[quiet] * ease(quietLine), INK, quietLine), ...across(c, quiet, usual(quiet), GREEN, quietLine, false), ...across(c, quiet, usual(quiet) * low / 100, GREEN, quietLine, true));
  if (practiceLine > 0) parts.push(...across(c, high, usual(high, others) * c.given.practice.high / 100, AMBER, practiceLine, true));
  c.shipped.filter((day) => day < judged).forEach((day) => parts.push(markOf(day, 300, RED, 1, ease(come('shipped', 0.45 + 3 * day / n, 0.4)))));
  if (ruleMark > 0) c.rule.forEach((day) => parts.push(markOf(day, 306, GREEN, ruleMark, ease(ruleMark))));
  const rise = { 76: come('missed', 1.2, 0.5), 94: ruleMark, 112: come('quiet', 3, 0.5), 342: practiceLine, 364: practiceLine, 386: come('both', 0.4, 0.5), 404: come('both', 2, 0.5), 422: come('practice', 2.8, 0.5) };
  const texts = drawn(t, c.of).written.filter((entry) => entry.y > 60 && entry.y < 430).map((entry, k) => [entry, entry.y === 322 ? came(k) : rise[entry.y]])
    .filter(([, q]) => q > 0).map(([entry, q]) => [entry.text, four(entry.x), four(entry.y + DROP * (1 - ease(q))), entry.color, four(q)]);
  const rings = [...ringAt(c.line, t, 'missed', 1.2, [X(missed) - 2, 298, 16, 8], RED), ...ringAt(c.line, t, 'rule', 3, [X(missed) - 2, 304, 16, 8], GREEN), ...ringAt(c.line, t, 'quiet', 3, [X(quiet) - 2, 298, 16, 8], RED),
    ...c.rule.flatMap((day) => ringAt(c.line, t, 'both', 2, [X(day) - 2, 304, 16, 8], GREEN)), ...ringAt(c.line, t, 'practice', 2.8, [X(high) - 2, Y(others[high]) - 2, 16, 296 - Y(others[high]) + 4], AMBER)];
  return [parts.map((box) => box.map(four)), texts, rings.map((ring) => ring.map(four))];
}
// What the figure draws in motion at t, in the same form; and parts of it.
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const seen = (c, t) => { const out = moving(t, c.of); return [boxes(out), out.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry.text, four(entry.x), four(entry.y), entry.color, four(entry.alpha)]), ringsOf(out)]; };
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [four(entry.x), four(entry.y), entry.color, four(entry.alpha)]);
const colored = (picture, color) => boxes(picture).filter((box) => box[4] === color);
// The lesson, and five other runs: three weeks from a Wednesday with a rule that looks back two; a rule that looks back four, with three days that the
// practice variation changes; two days that only the rule finds; a practice variation whose day that is too high is the Monday that only the rule finds;
// and counts of twice the size, one of them at the top of the room, with names of weekdays that are faces.
const changedAt = (changes, base = COUNTS) => base.map((count, day) => (day in changes ? changes[day] : count));
const practicing = (counts, high = 140) => ({ practice: { high, counts } });
const SHORT = [10, 10, 10, 10, 10, 4, 4, 11, 12, 10, 10, 10, 5, 4, 4, 11, 10, 10, 10, 4, 4];
const DOUBLED = changedAt({ 10: 2400 }, COUNTS.map((count) => count * 2));
const LESSON = caseOf({ given: data, traced: trace, line: timeline, of: scene });
const RUNS = Object.fromEntries(Object.entries({
  'three weeks': { start: '2028-02-23', weeks: 2, counts: SHORT, ...practicing(changedAt({ 16: 30 }, SHORT)) },
  'four weeks back': { weeks: 4, counts: changedAt({ 30: 500, 41: 150 }) },
  'two days that only the rule finds': { counts: changedAt({ 36: 600 }), ...practicing(changedAt({ 36: 600, 38: 2062 })) },
  'the Monday too high': practicing(changedAt({ 35: 2400 })),
  'faces': { start: '2000-02-01', names: Array.from({ length: 7 }, (unused, place) => String.fromCodePoint(0x1f600 + place).repeat(3)), counts: DOUBLED, ...practicing(changedAt({ 38: 2400 }, DOUBLED), 110) },
}).map(([name, changed]) => [name, caseOf(other(changed))]));

test('in motion each bar grows from the line it stands on as it comes, one after another, as the letter of its weekday rises in; and each red mark grows from its middle as the check as shipped judges its day', () => {
  const half = moving(0.65), marked = moving(at('shipped', 0.65 + 15 / 42));
  assert.deepEqual([boxes(half).length, boxes(half)[1], sayAt(half, 'M'), colored(marked, RED), colored(moving(at('shipped', 0.45 + 15 / 42 - 0.01)), RED)],
    [4, [56, 251.35, 12, 44.65, TRACK, 1], [[59, 326, DIM, 0.5]], [[149, 300, 6, 4, RED, 1]], []]);
});

test('in motion the Sunday and the Monday grow lit as they fade in, the note on the Monday rises in, and a red ring closes on the place under the Monday where the check as shipped puts no mark', () => {
  assert.deepEqual([colored(moving(at('missed', 0.65)), INK), sayAt(moving(at('missed', 1.45)), MISSED_NOTE), [1.1, 1.35, 1.75, 2].map((seconds) => ringsOf(moving(at('missed', seconds))))],
    [[[700, 283.9271, 12, 12.0729, INK, 0.5], [726, 272.9625, 12, 23.0375, INK, 0.5]], [[56, 80, RED, 0.5]], [[], [[721, 295, 22, 14, RED, 1, 1.5]], [[724, 298, 16, 8, RED, 0.5, 1.5]], []]]);
});

test('in motion the rule lights the five Mondays one after another, each growing up its bar, draws its line and its limit from their left, and grows its green mark from its middle as a green ring closes on it and its note rises in', () => {
  const green = colored(moving(at('rule', 2.55)), GREEN), marked = moving(at('rule', 3.25));
  assert.deepEqual([colored(moving(at('rule', 0.65)), INK).slice(2), green.length, green[0], green[1], green[35], colored(marked, GREEN).filter((box) => box[1] === 306), sayAt(marked, RULE_NOTE),
    [2.9, 3.15].map((seconds) => ringsOf(moving(at('rule', seconds))))],
    [[[56, 251.35, 12, 44.65, INK, 1]], 36, [56, 206.0667, 341, 1, GREEN, 0.5], [56, 233.0467, 6, 1, GREEN, 0.5], [396, 233.0467, 1, 1, GREEN, 0.5], [[729, 306, 6, 4, GREEN, 0.5]], [[56, 98, GREEN, 0.5]],
      [[], [[721, 301, 22, 14, GREEN, 1, 1.5]]]]);
});

test('in motion the five Saturdays before the last one light up one after another, the last Saturday grows lit as its line and its limit are drawn from their left, and a red ring closes on its red mark as its note rises in', () => {
  assert.deepEqual([colored(moving(at('quiet', 0.65)), INK).slice(7), colored(moving(at('quiet', 2.55)), INK).slice(12), sayAt(moving(at('quiet', 3.25)), QUIET_NOTE), [2.9, 3.15].map((seconds) => ringsOf(moving(at('quiet', seconds))))],
    [[[146, 280.7208, 12, 15.2792, INK, 1]], [[816, 280.9583, 12, 15.0417, INK, 0.5]], [[56, 116, GREEN, 0.5]], [[], [[811, 295, 22, 14, RED, 1, 1.5]]]]);
});

test('in motion the two results rise in, and a green ring closes on the mark of the rule as its result rises in', () => {
  assert.deepEqual([sayAt(moving(at('both', 0.65)), OLD_LINE), sayAt(moving(at('both', 2.25)), NEW_LINE), [1.9, 2.15].map((seconds) => ringsOf(moving(at('both', seconds))))],
    [[[28, 390, RED, 0.5]], [[28, 408, GREEN, 0.5]], [[], [[721, 301, 22, 14, GREEN, 1, 1.5]]]]);
});

test('in motion the Thursday grows eased to twice its count in amber, its upper limit is drawn from its left as the two lines of the practice variation rise in, and an amber ring closes on the Thursday as the result rises in', () => {
  const drawing = moving(at('practice', 2.15)), amber = colored(drawing, AMBER);
  assert.deepEqual([colored(moving(at('practice', 0.75)), AMBER), amber.length, amber[35], [PRACTICE, PRACTICE_FIRES].map((text) => sayAt(drawing, text)[0]), sayAt(moving(at('practice', 3.05)), PRACTICE_LINE),
    [2.7, 2.95].map((seconds) => ringsOf(moving(at('practice', seconds))))],
    [[[780, 209.2779, 12, 86.7221, AMBER, 1]], 36, [450, 183.5042, 1, 1, AMBER, 0.5], [[28, 346, AMBER, 0.5], [28, 368, AMBER, 0.5]], [[28, 426, AMBER, 0.5]], [[], [[775, 127.7583, 22, 173.2417, AMBER, 1, 1.5]]]]);
});

test('in motion every box, text and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of five other runs', () => {
  assert.deepEqual([LESSON.missed, LESSON.quiet, LESSON.high, Object.values(RUNS).map((c) => [c.missed, c.quiet, c.high, c.rule.length, c.weeks, c.n])],
    [35, 40, 38, [[14, 19, 16, 1, 2, 21], [35, 40, 38, 3, 4, 42], [35, 40, 38, 2, 5, 42], [35, 40, 35, 1, 5, 42], [35, 40, 38, 1, 5, 42]]]);
  let samples = 0, ringed = 0, rising = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t);
      assert.deepEqual(seen(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[2].length > 0 ? 1 : 0;
      rising += wanted[1].some((entry) => !Number.isInteger(entry[2])) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > 300, rising > 600], [1501 + 5 * 601, true, true], `${samples} moments, ${ringed} with a ring and ${rising} with a text on its way`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and without motion nothing moves and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.strokes], [still.written, still.rects, []], `at ${t}`);
    }
  }
  const places = new Set([30, 50, 76, 94, 112, 322, 342, 364, 386, 404, 422, 451]);
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) {
    const still = drawn(i * 0.05);
    assert.deepEqual([[...still.calls].sort(), still.strokes, still.written.every((entry) => places.has(entry.y))], [['fillRect', 'fillText'], [], true], `at ${i * 0.05}`);
  }
});
