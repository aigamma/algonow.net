// The lesson's animation, without a DOM: the same yesterday, same_weekday,
// off, alerts and named as solution.py (and both versions of off of the
// practice variation), run on the same input (python/fixtures/counts.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// yesterday: what to expect of a day as shipped, the count of the day before. Nothing for the first day; and, as
// in Python, a day past the end has no day before it in the list.
export function yesterday(counts, day) {
  if (day < 1) return null;
  if (day > counts.length) throw named('IndexError', `no day ${day - 1} among ${counts.length}`);
  return counts[day - 1];
}
// The median as the statistics module of Python gives it: the middle one of the sorted values, or the mean of the
// two in the middle. No median of nothing.
export function median(values) {
  if (values.length === 0) throw named('StatisticsError', 'no median for empty data');
  const sorted = [...values].sort((one, other) => one - other);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
// same_weekday: what to expect of a day with the rule, the median of the last days that have its weekday. Nothing
// while there are too few of them. The loop is the slice of Python from the day so many weeks before up to the
// day, every seventh item, cut off at the end of the list.
export function sameWeekday(counts, day, weeks) {
  if (day < 7 * weeks) return null;
  const found = [];
  for (let place = day - 7 * weeks; place < Math.min(day, counts.length); place += 7) found.push(counts[place]);
  return median(found);
}
// off: whether a count is under its share of what is expected. A day with nothing to expect is not off.
export const off = (count, expected, low) => expected !== null && count * 100 < expected * low;
// off as the answer of the practice variation has it: too low, or over the upper share.
export const offBothWays = (count, expected, low, high) => expected !== null && (count * 100 < expected * low || count * 100 > expected * high);
// alerts: the days on which a check fires, as places in the list.
export function alerts(counts, expect, isOff) {
  const found = [];
  counts.forEach((count, day) => { if (isOff(count, expect(counts, day))) found.push(day); });
  return found;
}
// A date as a number of days, and back: the days are counted from the first of March of the year 0, which puts the
// day that a leap year adds at the end of a year of the count.
const whole = (value) => Math.floor(value);
export function dayNumber(year, month, date) {
  const shifted = month <= 2 ? year - 1 : year;
  const era = whole(shifted / 400);
  const inEra = shifted - era * 400;
  const inYear = whole((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + date - 1;
  return era * 146097 + inEra * 365 + whole(inEra / 4) - whole(inEra / 100) + inYear;
}
export function dateOf(number) {
  const era = whole(number / 146097);
  const inEra = number - era * 146097;
  const yearOfEra = whole((inEra - whole(inEra / 1460) + whole(inEra / 36524) - whole(inEra / 146096)) / 365);
  const inYear = inEra - (365 * yearOfEra + whole(yearOfEra / 4) - whole(yearOfEra / 100));
  const shifted = whole((5 * inYear + 2) / 153);
  const month = shifted < 10 ? shifted + 3 : shifted - 9;
  return [yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, inYear - whole((153 * shifted + 2) / 5) + 1];
}
// The start of the counts as a number of days. A text that is not a date written as 2026-01-05 is refused, with
// the error that Python has for a text that is no date.
export function startNumber(start) {
  const parts = String(start).split('-');
  if (start.length !== 10 || parts.length !== 3 || parts[0].length !== 4 || parts[1].length !== 2 || parts.some((part) => [...part].some((sign) => sign < '0' || sign > '9'))) throw named('ValueError', `Invalid isoformat string: ${start}`);
  const [year, month, date] = parts.map(Number);
  const number = dayNumber(year, month, date);
  if (year < 1 || dateOf(number).join('-') !== [year, month, date].join('-')) throw named('ValueError', `no such day: ${start}`);
  return number;
}
const two = (value) => String(value).padStart(2, '0');
// named: a day as its date and its weekday, 2026-02-09 Mon, for the days that Python has, from the year 1 on. The
// first of March of the year 0 is a Wednesday.
export function namedDay(start, names, day) {
  const number = startNumber(start) + day;
  const [year, month, date] = dateOf(number);
  return `${String(year).padStart(4, '0')}-${two(month)}-${two(date)} ${names[(number + 2) % 7]}`;
}
const lengthOf = (text) => [...text].length;
const isCount = (value) => Number.isInteger(value) && value >= 1 && value <= ROOM.count;

// The room of the picture: counts for whole weeks, six at most and one more than the rule looks back, each count
// a whole number from 1 to 2,400, so that every share has something to be a share of; a rule that looks back two
// to five weeks; limits as whole numbers in 100, the lower one under 100 and the upper one from 101 to 240; seven
// names of three characters at most without a space; a start in this century; and three alerts of the rule and of
// the answer at most.
export const ROOM = { weeks: [2, 5], days: 42, count: 2400, name: 3, alerts: 3, high: [101, 240], years: [2000, 2099] };

// The three days that the picture tells its story with: the first day that the rule finds and the check as shipped
// lets through, the last day on which the check as shipped fires and the rule, which can judge it, does not, and
// the first day that only the answer of the practice variation finds.
export function story(trace) {
  return { missed: trace.alerts.rule.find((day) => !trace.alerts.shipped.includes(day)),
    quiet: [...trace.alerts.shipped].reverse().find((day) => trace.days[day].usual !== null && !trace.alerts.rule.includes(day)),
    high: trace.practice.alerts.answer.find((day) => !trace.practice.alerts.shipped.includes(day)) };
}

export function buildTrace(data) {
  const { start, names, low, weeks, counts, practice } = data;
  if (!(Number.isInteger(weeks) && weeks >= ROOM.weeks[0] && weeks <= ROOM.weeks[1])) throw named('ValueError', `a rule that looks back ${ROOM.weeks[0]} to ${ROOM.weeks[1]} weeks`);
  if (counts.length % 7 !== 0 || counts.length < 7 * (weeks + 1) || counts.length > ROOM.days || !counts.every(isCount)) throw named('ValueError', `counts for whole weeks, one more than the rule looks back and ${ROOM.days / 7} at most, each a whole number from 1 to ${ROOM.count}`);
  if (practice.counts.length !== counts.length || !practice.counts.every(isCount)) throw named('ValueError', `as many counts for the practice variation, each a whole number from 1 to ${ROOM.count}`);
  if (!(Number.isInteger(low) && low >= 1 && low <= 99)) throw named('ValueError', 'a lower limit from 1 to 99 in 100');
  if (!(Number.isInteger(practice.high) && practice.high >= ROOM.high[0] && practice.high <= ROOM.high[1])) throw named('ValueError', `an upper limit from ${ROOM.high[0]} to ${ROOM.high[1]} in 100`);
  if (names.length !== 7 || names.some((name) => lengthOf(name) === 0 || lengthOf(name) > ROOM.name || name.includes(' '))) throw named('ValueError', `seven names of weekdays without a space, each of ${ROOM.name} characters at most`);
  const year = dateOf(startNumber(start))[0];
  if (year < ROOM.years[0] || year > ROOM.years[1]) throw named('ValueError', `a start from ${ROOM.years[0]} to ${ROOM.years[1]}`);

  const expect = (list, day) => sameWeekday(list, day, weeks);
  const isOff = (count, expected) => off(count, expected, low);
  const old = alerts(counts, yesterday, isOff);
  const fresh = alerts(counts, expect, isOff);
  const days = counts.map((count, day) => ({ day, name: namedDay(start, names, day), count, yesterday: yesterday(counts, day), usual: expect(counts, day), shipped: old.includes(day), rule: fresh.includes(day) }));
  const first = counts.length - 7;
  const week = practice.counts.slice(first).map((count, place) => ({ day: first + place, name: namedDay(start, names, first + place), count, usual: expect(practice.counts, first + place) }));
  const trace = { start, low, weeks, days, alerts: { shipped: old, rule: fresh },
    practice: { high: practice.high, week, alerts: { shipped: alerts(practice.counts, expect, isOff), answer: alerts(practice.counts, expect, (count, expected) => offBothWays(count, expected, low, practice.high)) } } };
  const told = story(trace);
  if (told.missed === undefined || told.quiet === undefined) throw named('ValueError', 'the picture tells of a day that the rule finds and the check as shipped lets through, and of a day on which the check as shipped fires alone');
  if (told.high === undefined || told.high < first) throw named('ValueError', 'the picture tells of a day of the last week that only the answer of the practice variation finds');
  if (fresh.length > ROOM.alerts || trace.practice.alerts.answer.length > ROOM.alerts) throw named('ValueError', `${ROOM.alerts} alerts of the rule and of the answer at most`);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The counts, the check as shipped on every day, the day that it lets
// through, the rule on that day, the rule on a quiet day, the two side by side, and the practice variation.
const DURATION = { counts: 4.2, shipped: 4.2, missed: 4.4, rule: 4.4, quiet: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// How many in 100 of what is expected a count is, cut to a whole number as the lesson cuts it.
export const inHundred = (count, expected) => Math.floor(count * 100 / expected);
// One alert or several, in words.
export const alertsSaid = (count) => `${count} ${count === 1 ? 'alert' : 'alerts'}`;
// The weekday of a day of the trace: the word after its date.
export const weekdayOf = (trace, day) => trace.days[day].name.split(' ')[1];
// The alerts as shipped, by weekday in the order in which each weekday first fires: 6 on a Sat.
export function byWeekday(trace) {
  const found = [];
  trace.alerts.shipped.forEach((day) => {
    const name = weekdayOf(trace, day);
    const entry = found.find((one) => one[0] === name);
    if (entry) entry[1] += 1;
    else found.push([name, 1]);
  });
  return joined(found.map(([name, count]) => `${count} on a ${name}`));
}
// The days of the same weekday that the rule looks at for a day, the earliest first.
export const lookedAt = (trace, day) => Array.from({ length: trace.weeks }, (_, place) => day - 7 * (trace.weeks - place));
// The day of the practice variation in its week.
export const practiceDay = (trace, day) => trace.practice.week[day - trace.practice.week[0].day];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { missed, quiet, high } = story(trace);
  const lost = trace.days[missed];
  const calm = trace.days[quiet];
  const twice = practiceDay(trace, high);
  const size = trace.days.length;
  push('counts', `${size / 7} weeks of counts, one a day, from ${trace.days[0].name} on. The check is there to find a day like ${lost.name}, which has ${lost.count}.`);
  push('shipped', `As shipped a day is held against the day before, and fewer than ${trace.low} in 100 of it is an alert. That fires on ${trace.alerts.shipped.length} of ${size} days: ${byWeekday(trace)}.`);
  push('missed', `And ${lost.name} goes through: it has ${lost.count} after ${lost.yesterday} the day before, which is ${inHundred(lost.count, lost.yesterday)} in 100.`);
  push('rule', `The rule holds a day against its own weekday: the ${trace.weeks} days before with that weekday have ${joined(lookedAt(trace, missed).map((day) => String(trace.days[day].count)))}, and the median is ${lost.usual}. ${lost.count} is ${
    inHundred(lost.count, lost.usual)} in 100 of that: an alert.`);
  push('quiet', `And ${calm.name}, where the check as shipped fires: the ${trace.weeks} days before with that weekday have a median of ${calm.usual}, and ${calm.count} is ${inHundred(calm.count, calm.usual)} in 100 of that. No alert.`);
  push('both', `As shipped the check knows nothing of the week: ${alertsSaid(trace.alerts.shipped.length)}, and ${lost.name} is not among them. With the rule: ${alertsSaid(trace.alerts.rule.length)}, on ${
    joined(trace.alerts.rule.map((day) => trace.days[day].name))}. The rule needs ${trace.weeks} weeks of counts before it can judge a day.`);
  push('practice', `Practice variation: a count can be wrong the other way. ${twice.name} has ${twice.count} where ${twice.usual} are expected, ${inHundred(twice.count, twice.usual)} in 100. The answer calls a count over ${trace.practice.high} in 100 off as well, and fires on ${
    joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

// One bar for each day, a week after a week with a gap between them, as high as the count of the day. Under a
// bar a red mark where the check as shipped fires and a green mark where the rule fires, and the first letter of
// the weekday. A line across the days that the rule looks at shows what it expects, and a broken line its limit.
export const X_NOTE = 28;
export const BARS = { left: 56, pitch: 18, gap: 8, wide: 12, base: 296, high: 190, old: 300, fresh: 306, mark: 4, letters: 322, dash: 6, step: 10 };
export const NOTES = { missed: 76, rule: 94, quiet: 112 };
export const xOf = (day) => BARS.left + BARS.pitch * day + BARS.gap * Math.floor(day / 7);
export const yOf = (count) => BARS.base - BARS.high * count / ROOM.count;

// The drawable state at `elapsed` seconds: how many bars are there, how many days the check as shipped has
// judged, how many of the days that the rule looks at are lit, how much of each fading part is drawn, and the
// caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // In motion the k-th of `many` parts that come one after another in `over` seconds from 0.45 comes in COME seconds.
  const each = (kind, many, over) => Array.from({ length: many }, (_, k) => state(kind, 0.45 + over * k / many, COME));
  // Rings close on the place under the day that the check as shipped lets through, on the mark of the rule there, on
  // the mark as shipped of the quiet day, on every mark of the rule as the results come, and on the day that only
  // the answer of the practice variation finds.
  const { missed, quiet, high } = story(trace), [rings, ring] = ringsFor(beat.kind, local), around = (day, y) => ({ box: [xOf(day) - 2, y - 2, BARS.wide + 4, BARS.mark + 4] });
  const top = yOf(practiceDay(trace, high).count);
  ring(around(missed, BARS.old), RED, 'missed', 1.2);
  ring(around(missed, BARS.fresh), GREEN, 'rule', 3.0);
  ring(around(quiet, BARS.old), RED, 'quiet', 3.0);
  trace.alerts.rule.forEach((day) => ring(around(day, BARS.fresh), GREEN, 'both', 2.0));
  ring({ box: [xOf(high) - 2, top - 2, BARS.wide + 4, BARS.base - top + 4] }, AMBER, 'practice', 2.8);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, practiceCounts: data.practice.counts,
    bars: Math.ceil(state('counts', 0.45, 3.0) * trace.days.length),
    judged: Math.ceil(state('shipped', 0.45, 3.0) * trace.days.length),
    pair: state('missed', 0.4, 0.5),
    missedNote: state('missed', 1.2, 0.5),
    ruleLit: Math.ceil(state('rule', 0.45, 1.6) * trace.weeks),
    ruleLine: state('rule', 2.3, 0.5),
    ruleMark: state('rule', 3.0, 0.5),
    quietLit: Math.ceil(state('quiet', 0.45, 1.6) * trace.weeks),
    quietLine: state('quiet', 2.3, 0.5),
    quietNote: state('quiet', 3.0, 0.5),
    oldResult: state('both', 0.4, 0.5),
    newResult: state('both', 2.0, 0.5),
    grown: state('practice', 0.45, 1.2),
    practiceLine: state('practice', 1.9, 0.5),
    practiceResult: state('practice', 2.8, 0.5),
    // In motion each bar grows from the line it stands on as it comes, each red mark grows from its middle as its day
    // is judged, and each day that the rule looks at grows lit up its bar.
    motion: { bars: each('counts', trace.days.length, 3), marks: each('shipped', trace.days.length, 3), ruleLit: each('rule', trace.weeks, 1.6), quietLit: each('quiet', trace.weeks, 1.6), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  // In motion a text rises into its place as it fades in, a lit bar grows up from the line it stands on, a mark grows
  // from its middle, and a line is drawn from its left.
  const m = scene.motion, grow = (alpha) => (m ? ease(alpha) : 1);
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y + (m ? away(alpha) : 0), color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const column = (day, count, color, p = 1) => bar(xOf(day), yOf(count * p), BARS.wide, BARS.base - yOf(count * p), color);
  const mark = (day, y, color, p) => bar(xOf(day) + BARS.wide * (1 - p) / 2, y, BARS.wide * p, BARS.mark, color);
  // A line across the days that the rule looks at and the day itself, whole or broken.
  const line = (day, count, color, broken, p = 1) => {
    const from = xOf(day - 7 * scene.trace.weeks);
    const to = from + (xOf(day) + BARS.wide - from) * p;
    if (!broken) bar(from, yOf(count), to - from, 1, color);
    else for (let x = from; x < to; x += BARS.step) bar(x, yOf(count), Math.min(BARS.dash, to - x), 1, color);
  };
  const { trace } = scene;
  const { missed, quiet, high } = story(trace);
  const lost = trace.days[missed];
  const calm = trace.days[quiet];
  const twice = practiceDay(trace, high);
  label_(ctx, `held against the day before: ${alertsSaid(trace.alerts.shipped.length)} in ${trace.days.length / 7} weeks, and ${lost.name} is not one of them`, X_NOTE, 30, INK, 13);
  label_(ctx, 'one count a day; a red mark under a day where the check as shipped fires, a green mark where the rule fires', X_NOTE, 50, DIM);

  // The bars, as far as they have come. In the practice variation a day whose count is another one grows to it.
  bar(BARS.left, BARS.base, xOf(trace.days.length - 1) + BARS.wide - BARS.left, 1, TRACK);
  trace.days.slice(0, scene.bars).forEach((row) => {
    const other = scene.practiceCounts[row.day];
    if (scene.grown > 0 && other !== row.count) column(row.day, row.count + (other - row.count) * (m ? ease(scene.grown) : scene.grown), AMBER);
    else column(row.day, row.count, TRACK, ease(got(m?.bars, row.day)));
    say(m ? got(m.bars, row.day) : 1, [...weekdayOf(trace, row.day)][0], xOf(row.day) + 3, BARS.letters, DIM);
  });

  // The day that the check as shipped lets through and the day before it, lit; then the days that the rule looks
  // at for it, and for the quiet day, which is lit with its line.
  const pair = grow(scene.pair), ruled = grow(scene.ruleLine), quieted = grow(scene.quietLine);
  faded(scene.pair, () => { column(missed - 1, lost.yesterday, INK, pair); column(missed, lost.count, INK, pair); });
  lookedAt(trace, missed).slice(0, scene.ruleLit).forEach((day, k) => column(day, trace.days[day].count, INK, ease(got(m?.ruleLit, k))));
  lookedAt(trace, quiet).slice(0, scene.quietLit).forEach((day, k) => column(day, trace.days[day].count, INK, ease(got(m?.quietLit, k))));
  faded(scene.ruleLine, () => { line(missed, lost.usual, GREEN, false, ruled); line(missed, lost.usual * trace.low / 100, GREEN, true, ruled); });
  faded(scene.quietLine, () => { column(quiet, calm.count, INK, quieted); line(quiet, calm.usual, GREEN, false, quieted); line(quiet, calm.usual * trace.low / 100, GREEN, true, quieted); });
  faded(scene.practiceLine, () => line(high, twice.usual * trace.practice.high / 100, AMBER, true, grow(scene.practiceLine)));

  // The marks under the days: red as far as the check as shipped has judged, green for the rule.
  trace.alerts.shipped.filter((day) => day < scene.judged).forEach((day) => mark(day, BARS.old, RED, ease(got(m?.marks, day))));
  faded(scene.ruleMark, () => trace.alerts.rule.forEach((day) => mark(day, BARS.fresh, GREEN, grow(scene.ruleMark))));
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // What each check makes of the two days, in words.
  say(scene.missedNote, `as shipped: ${lost.name} has ${lost.count} after ${lost.yesterday} the day before: ${inHundred(lost.count, lost.yesterday)} in 100, no alert`, BARS.left, NOTES.missed, RED);
  say(scene.ruleMark, `the rule: the ${trace.weeks} days before with its weekday have a median of ${lost.usual}; ${lost.count} is ${inHundred(lost.count, lost.usual)} in 100: ALERT`, BARS.left, NOTES.rule, GREEN);
  say(scene.quietNote, `the rule: ${calm.name} has ${calm.count} where ${calm.usual} are expected: ${inHundred(calm.count, calm.usual)} in 100, no alert`, BARS.left, NOTES.quiet, GREEN);

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: ${twice.name} has ${twice.count} where ${twice.usual} are expected, ${inHundred(twice.count, twice.usual)} in 100; as shipped the check lets it through`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: with the answer the check fires on ${joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))}`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: ${trace.alerts.shipped.length} of ${trace.days.length} days are alerts, and ${lost.name} goes through`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: ${alertsSaid(trace.alerts.rule.length)}, on ${joined(trace.alerts.rule.map((day) => trace.days[day].name))}`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, `practice: a count over ${trace.practice.high} in 100 of what is expected is off as well`, X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: against the day before', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: against its weekday', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
