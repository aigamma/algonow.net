// The lesson's animation, without a DOM: the same as_seconds, in_window,
// filed, moment, told and counted as solution.py (and the units_of of both
// practice files), run on the same input (python/fixtures/events.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ramp, got, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a part rises into its place in COME seconds.
export const COME = 0.4;

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The units of a stamp, as solution.py has them: a name, and how many of the unit make a second.
export const UNITS = [['seconds', 1], ['milliseconds', 1000], ['microseconds', 1000000]];
export const DAY = 86400;
// A division that rounds down, as two slashes do in Python, also below zero. What is left over is taken away
// first, so that the division itself comes out even; below zero what is left over counts from the step below.
export const floorDiv = (value, by) => { const left = value % by; return (value - (left < 0 ? left + by : left)) / by; };
// as_seconds, as shipped: every stamp is a number of seconds.
export const asSeconds = (stamp) => [stamp, 'seconds'];
// in_window, the rule: the stamp in seconds, read in the one unit that puts it inside the window, with the name of
// that unit. A stamp that no unit puts there, or more than one, is refused; and what is no number cannot be
// divided, which in Python is a TypeError.
export function inWindow(stamp, start, end) {
  if (typeof stamp !== 'number') throw named('TypeError', 'a stamp is a number');
  const fits = UNITS.map(([unit, perSecond]) => [stamp / perSecond, unit]).filter(([seconds]) => start <= seconds && seconds < end);
  if (fits.length !== 1) throw named('ValueError', `no single unit puts ${stamp} between ${start} and ${end}`);
  return fits[0];
}
// filed: each event under its day, counted from the first day of 1970, as a list of days in order, each with its
// ids; and the ids that were set aside because their stamp was refused.
export function filed(events, read) {
  const days = new Map();
  const aside = [];
  for (const [number, source, stamp] of events) {
    let seconds;
    try { [seconds] = read(stamp); } catch (error) { if (error.name !== 'ValueError') throw error; aside.push(number); continue; }
    const day = floorDiv(seconds, DAY);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(number);
  }
  return [[...days].sort((one, other) => one[0] - other[0]), aside];
}
// moment: a time in seconds as a date and a time of day, in UTC. As Python does, the time is first rounded to a
// whole number of millionths of a second, and what is left of a second after that is cut off.
export function moment(seconds) {
  let whole = Math.floor(seconds);
  if (Math.round((seconds - whole) * 1e6) >= 1e6) whole += 1;
  const text = new Date(whole * 1000).toISOString();
  return `${text.slice(0, 10)} ${text.slice(11, 19)}`;
}
// The reading of the rule, or nothing when the stamp is refused. Any other error goes on.
export const reading = (stamp, start, end) => { try { return inWindow(stamp, start, end); } catch (error) { if (error.name !== 'ValueError') throw error; return null; } };
// told: one stamp as the rule reads it, in words.
export function told(stamp, start, end) {
  const read = reading(stamp, start, end);
  return read === null ? 'set aside' : `${read[1].padEnd(14)}${moment(read[0])}`;
}
// counted: how many events are filed under a day of the batch, under a later day, and under an earlier one.
export function counted(days, first, last) {
  const sum = (keep) => days.filter(([day]) => keep(day)).reduce((total, [day, ids]) => total + ids.length, 0);
  return [sum((day) => day >= first && day <= last), sum((day) => day > last), sum((day) => day < first)];
}
// units_of of the practice files: for each source, in the order of its first stamp that could be read, as shipped
// the unit of its last stamp, and with the answer a list of its units, each once, in the order they came.
export function unitsOf(events, start, end, answer = true) {
  const seen = new Map();
  for (const [number, source, stamp] of events) {
    const read = reading(stamp, start, end);
    if (read === null) continue;
    const unit = read[1];
    if (!answer) seen.set(source, unit);
    else if (!seen.has(source)) seen.set(source, [unit]);
    else if (!seen.get(source).includes(unit)) seen.get(source).push(unit);
  }
  return [...seen];
}

// The room of the picture: the three units of the lesson and a day of 86400 seconds; a window that starts, has
// its batch and ends at the start of a day, after 1970 and before 2100, with one to seven days of batch and an end
// less than a thousand times its start; two to ten events and one to ten of the practice variation, each with a
// whole id from 1 to 99, once, a source of six small letters at most, three sources at most, and a stamp from 0
// to four thousand million million with three places at most. A start at or before 1970 is refused by the rule
// about a thousand times, and a stamp that is a text by not being equal to itself rounded: neither has a check
// of its own.
export const ROOM = { events: [2, 10], practice: [1, 10], id: 99, source: 6, sources: 3, stamp: 4e15, places: 3, last: 4102444800, batch: [1, 7] };
const isDay = (seconds) => Number.isInteger(seconds) && seconds <= ROOM.last && seconds % DAY === 0;
const isSource = (text) => typeof text === 'string' && text.length >= 1 && text.length <= ROOM.source && [...text].every((sign) => sign >= 'a' && sign <= 'z');
const isStamp = (stamp) => stamp >= 0 && stamp <= ROOM.stamp && Math.round(stamp * 10 ** ROOM.places) / 10 ** ROOM.places === stamp;
const isEvent = (event) => Array.isArray(event) && event.length === 3 && Number.isInteger(event[0]) && event[0] >= 1 && event[0] <= ROOM.id && isSource(event[1]) && isStamp(event[2]);
const fits = (events, [least, most]) => Array.isArray(events) && events.length >= least && events.length <= most && events.every(isEvent) && new Set(events.map((event) => event[0])).size === events.length
  && new Set(events.map((event) => event[1])).size <= ROOM.sources;

export function buildTrace(data) {
  if (data.day !== DAY || JSON.stringify(data.units) !== JSON.stringify(UNITS)) throw named('ValueError', `a day of ${DAY} seconds and the units ${UNITS.map((unit) => unit[0]).join(', ')}`);
  const days = (data.end - data.batch) / DAY;
  if (!isDay(data.start) || !isDay(data.batch) || !isDay(data.end) || data.start > data.batch || days < ROOM.batch[0] || days > ROOM.batch[1] || data.end >= 1000 * data.start) {
    throw named('ValueError', `a window that starts, has its batch and ends at the start of a day after 1970 and before 2100, with ${ROOM.batch[0]} to ${ROOM.batch[1]} days of batch and an end less than a thousand times its start`);
  }
  if (!fits(data.events, ROOM.events) || !fits(data.practice, ROOM.practice)) {
    throw named('ValueError', `${ROOM.events[0]} to ${ROOM.events[1]} events and ${ROOM.practice[0]} to ${ROOM.practice[1]} of the practice variation, each with an id from 1 to ${ROOM.id}, once, a source of ${ROOM.source} small letters at most, ${
      ROOM.sources} sources at most, and a stamp from 0 to ${ROOM.stamp} with ${ROOM.places} places at most`);
  }
  const { start, batch, end, events, practice } = data;
  const first = batch / DAY;
  const last = end / DAY - 1;
  const read = (stamp) => inWindow(stamp, start, end);
  const [old, none] = filed(events, asSeconds);
  const [fresh, aside] = filed(events, read);
  const rows = events.map(([number, source, stamp]) => {
    const found = reading(stamp, start, end);
    return { id: number, source, stamp, text: String(stamp), shipped: floorDiv(stamp, DAY), rule: found === null ? null : { seconds: found[0], unit: found[1], moment: moment(found[0]), day: floorDiv(found[0], DAY) }, told: told(stamp, start, end) };
  });
  const answer = unitsOf(practice, start, end, true);
  return { window: [start, end], batch: [[first, moment(first * DAY).slice(0, 10)], [last, moment(last * DAY).slice(0, 10)]], events: rows,
    shipped: { counted: counted(old, first, last), aside: none, days: old },
    rule: { counted: counted(fresh, first, last), aside, days: fresh, units: UNITS.map(([unit]) => [unit, rows.filter((row) => row.rule !== null && row.rule.unit === unit).length]) },
    practice: { events: practice, shipped: unitsOf(practice, start, end, false), answer, mixed: answer.filter(([source, units]) => units.length > 1).map(([source]) => source) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The events, the days as shipped, the stamps that are far away, the
// window of the rule, the stamps as the rule reads them, the two results, and the practice variation.
const DURATION = { events: 4.2, shipped: 4.2, far: 4.4, window: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The days of a batch in words, and the sources of some events in the order in which they first come.
export const dayWords = ([[first], [last]]) => (first === last ? `day ${first}` : (last === first + 1 ? `days ${first} and ${last}` : `days ${first} to ${last}`));
export const sourcesOf = (rows) => [...new Set(rows.map((row) => row.source))];
// A number of things with its word, the word in the plural unless there is one.
export const some = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.events.length;
  const sources = sourcesOf(trace.events);
  const [inside, later, earlier] = trace.shipped.counted;
  const [kept] = trace.rule.counted;
  const aside = trace.rule.aside.length;
  const lost = trace.events.find((row) => row.rule === null);
  const [seconds, millis, micros] = trace.rule.units.map((unit) => unit[1]);
  const second = trace.batch[0][0] * DAY;
  const mixed = trace.practice.mixed;
  push('events', `${size} events from ${some(sources.length, 'source', 'sources')}: ${joined(sources)}. Each has a stamp, a number counted from the first moment of 1970. The stamp of event ${trace.events[0].id} is ${trace.events[0].text}.`);
  push('shipped', `As shipped every stamp is read as seconds, and an event is filed under the day that its stamp divided by ${DAY} gives. ${inside} of ${size} events land on a day of the batch, ${dayWords(trace.batch)}.`);
  push('far', `${size === inside ? 'No event is filed elsewhere here.' : `${size - inside === 1 ? 'The other event is' : `The other ${size - inside} are`} filed elsewhere: ${later} under later days and ${earlier} under earlier days.`
  } A stamp can be counted in another unit: the first moment of the batch is ${second} in seconds, ${second * 1000} in milliseconds and ${second * 1000000} in microseconds.`);
  push('window', `The rule: a time has to lie in a window, here from ${moment(trace.window[0]).slice(0, 10)} to ${moment(trace.window[1]).slice(0, 10)}. A stamp is tried in each unit and read in the one unit that puts it inside the window. A stamp that no unit puts there is set aside.`);
  push('rule', `With the rule ${some(seconds, 'stamp is', 'stamps are')} read as seconds, ${millis} as milliseconds and ${micros} as microseconds, and ${some(aside, 'event is', 'events are')} set aside.`);
  push('both', `With the rule ${kept} of ${size} events are filed under a day of the batch, where it was ${inside} as shipped. ${aside === 0 ? 'No event is set aside.'
    : (aside === 1 ? `Event ${lost.id} is set aside: no unit puts its stamp, ${lost.text}, inside the window.` : `${aside} events are set aside: no unit puts their stamps inside the window.`)}`);
  push('practice', `Practice variation: ${mixed.length} of ${some(trace.practice.answer.length, 'source', 'sources')} ${mixed.length === 1 ? 'writes' : 'write'} more than one unit${mixed.length === 0 ? '' : `, ${joined(mixed)}`}. As shipped each source keeps the unit of its last stamp, and `
    + 'with the answer every unit that it wrote, in the order in which they came.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// A line for each event: its id, its source, its stamp as it was written, the day it is filed under as shipped,
// and how the rule reads it: its unit, its moment, and its day. Under the lines stand the first moment of the batch
// in the three units, and the window of the rule.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 92, pitch: 21, source: 56, stamp: 112, shipped: 252, unit: 392, moment: 492, day: 644, box: 6, boxLeft: 12, boxUp: 7 };
export const LINES = { units: 304, window: 320 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;

// The drawable state at `elapsed` seconds: how many events are there, how many are filed as shipped and read by
// the rule, how much of each fading part is drawn, and the caption. The motion on the way there: how far each row,
// its day as shipped and its reading of the rule have come, each from the moment that the count first includes it.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.events.length;
  const each = (kind) => Array.from({ length: size }, (_, k) => state(kind, 0.47 + 2.71 * k / size, COME));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('events', 0.47, 2.71) * size),
    shipped: Math.ceil(state('shipped', 0.47, 2.71) * size),
    oldResult: state('far', 0.4, 0.5),
    unitsLine: state('far', 1.6, 0.5),
    windowLine: state('window', 0.4, 0.5),
    ruled: Math.ceil(state('rule', 0.47, 2.71) * size),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    motion: { rows: each('events'), shipped: each('shipped'), ruled: each('rule') },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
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
  // In motion a text or a box rises DROP px into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y + (m ? away(alpha) : 0), color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const box = (alpha, x, y, color) => faded(alpha, () => bar(x - ROWS.boxLeft, y - ROWS.boxUp + (m ? away(alpha) : 0), ROWS.box, ROWS.box, color));
  const { trace } = scene;
  const size = trace.events.length;
  const [[first], [last]] = trace.batch;
  const [inside, later, earlier] = trace.shipped.counted;
  const [kept] = trace.rule.counted;
  const [seconds, millis, micros] = trace.rule.units.map((unit) => unit[1]);
  const second = first * DAY;
  const { shipped, answer, mixed } = trace.practice;
  label_(ctx, `${inside} of ${size} events are filed under a day of the batch as shipped, and ${kept} of ${size} with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a stamp is a number counted from the first moment of 1970; nothing in the number says which unit it is counted in', X_NOTE, 50, DIM);

  // The events, as far as they have come, with the day of each as shipped and the reading of the rule. A day as
  // shipped that is no day of the batch is red, with a box before it; a reading of the rule that files the event
  // under a day of the batch has a green box. The window ends with the batch, so a reading is never after it.
  label_(ctx, 'id', X_NOTE, ROWS.head);
  label_(ctx, 'source', ROWS.source, ROWS.head);
  label_(ctx, 'stamp', ROWS.stamp, ROWS.head);
  if (scene.shipped > 0) say(got(m?.shipped, 0), 'as shipped', ROWS.shipped, ROWS.head);
  if (scene.ruled > 0) say(got(m?.ruled, 0), 'with the rule', ROWS.unit, ROWS.head);
  trace.events.slice(0, scene.rows).forEach((row, place) => {
    const y = rowY(place);
    const [come, file, read] = [m?.rows, m?.shipped, m?.ruled].map((list) => got(list, place));
    say(come, String(row.id), X_NOTE, y, INK);
    say(come, row.source, ROWS.source, y);
    say(come, row.text, ROWS.stamp, y, INK);
    if (place < scene.shipped) {
      const right = row.shipped >= first && row.shipped <= last;
      say(file, `day ${row.shipped}`, ROWS.shipped, y, right ? INK : RED);
      if (!right) box(file, ROWS.shipped, y, RED);
    }
    if (place < scene.ruled) {
      if (row.rule === null) say(read, 'set aside', ROWS.unit, y);
      else {
        const right = row.rule.day >= first;
        say(read, row.rule.unit, ROWS.unit, y, right ? GREEN : INK);
        say(read, row.rule.moment, ROWS.moment, y);
        say(read, `day ${row.rule.day}`, ROWS.day, y, INK);
        if (right) box(read, ROWS.unit, y, GREEN);
      }
    }
  });
  // The first moment of the batch in the three units, and the window of the rule.
  say(scene.unitsLine, `the first moment of the batch is ${second} in seconds, ${second * 1000} in milliseconds and ${second * 1000000} in microseconds`, X_NOTE, LINES.units, INK);
  say(scene.windowLine, `the window is from ${moment(trace.window[0]).slice(0, 10)} to ${moment(trace.window[1]).slice(0, 10)}: a stamp is read in the one unit that puts it inside`, X_NOTE, LINES.window, GREEN);

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: as shipped a source keeps its last unit: ${shipped.map(([source, unit]) => `${source} ${unit}`).join(', ')}`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: with the answer ${mixed.length} of ${some(answer.length, 'source', 'sources')} ${mixed.length === 1 ? 'writes' : 'write'} more than one unit${mixed.length === 0 ? '' : `: ${mixed.join(', ')}`}`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: ${inside} of ${size} events under a day of the batch, ${later} under later days and ${earlier} under earlier days`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: ${kept} of ${size} events under a day of the batch, ${trace.rule.aside.length} set aside; ${seconds} in seconds, ${millis} in milliseconds, ${micros} in microseconds`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: a source that changes its unit shows in its list', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: every stamp as seconds', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: the unit that fits the window', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
