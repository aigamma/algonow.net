// The lesson's animation, without a DOM: the same day_shipped, moment, and
// partition as solution.py (and the day_at of the practice answer), run on
// the same twelve events (python/fixtures/events.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, lerp, away, CLOSE_IN, RING_CLOSE } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// day_shipped: the first ten characters of the timestamp.
export const dayShipped = (stamp) => stamp.slice(0, 10);

// The timestamps of the lesson: a date, a T, a time, and then nothing, a Z, or an offset such as +01:00.
// (Python reads more forms than this one. A test compares every event with the Python run.)
const FORM = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(Z|[+-]\d\d:\d\d)?$/;

// moment: the moment that a timestamp names, in milliseconds of UTC, and no reason; or nothing and the reason.
export function moment(stamp) {
  const found = FORM.exec(stamp);
  if (!found) return [null, 'not a timestamp'];
  const [, year, month, day, hour, minute, second, offset] = found;
  if (offset === undefined) return [null, 'no offset'];
  let ahead = 0;
  if (offset !== 'Z') ahead = (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return [Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)) - ahead * 60000, null];
}

// The day of a moment on a clock that is `hours` ahead of UTC (zero for UTC itself).
export const dayAt = (when, hours = 0) => new Date(when + hours * 3600000).toISOString().slice(0, 10);

// partition: the ids of the events of each day, in the order of time, and the [id, reason] pairs that are set aside.
export function partition(events, hours = 0) {
  const found = new Map();
  const aside = [];
  for (const [id, stamp] of events) {
    const [when, reason] = moment(stamp);
    if (when === null) { aside.push([id, reason]); continue; }
    const day = dayAt(when, hours);
    if (!found.has(day)) found.set(day, []);
    found.get(day).push([when, id]);
  }
  const days = {};
  for (const day of [...found.keys()].sort()) {
    days[day] = found.get(day).sort((one, other) => one[0] - other[0] || (one[1] < other[1] ? -1 : 1)).map(([, id]) => id);
  }
  return [days, aside];
}

const BASE = Date.UTC(2026, 2, 3, 12, 0, 0);        // noon in UTC on the third of March

export function buildTrace(data) {
  const { events, practice } = data;
  const [days, aside] = partition(events);
  const shipped = {};
  let moved = 0;
  const rows = events.map(([id, stamp]) => {
    const day = dayShipped(stamp);
    if (!shipped[day]) shipped[day] = [];
    shipped[day].push(id);
    const [when, reason] = moment(stamp);
    const row = { id, stamp, shipped: day, minute: null, utc: null, day: null, reason };
    if (when !== null) {
      const text = new Date(when).toISOString();
      row.minute = Math.floor((when - BASE) / 60000);
      row.utc = `${text.slice(5, 10)} ${text.slice(11, 16)}`;
      row.day = dayAt(when);
      if (row.day !== row.shipped) moved += 1;
    }
    return row;
  });
  return {
    events: rows,
    shipped: Object.fromEntries(Object.keys(shipped).sort().map((day) => [day, shipped[day]])),
    days,
    aside,
    moved,
    practice: { hours: practice.hours, days: partition(events, practice.hours)[0] },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The timestamps, their moments
// on one clock, the day as shipped, the day in UTC, the events set aside,
// the totals, and the practice variation.
const DURATION = { intro: 4.2, moments: 4.6, shipped: 4.6, rule: 4.4, aside: 4.2, totals: 4.4, practice: 4.4 };

// The rows of the picture: the events with a moment in the order of time, and then the ones without.
export function rowsOf(trace) {
  const timed = trace.events.filter((event) => event.minute !== null).sort((one, other) => one.minute - other.minute || (one.id < other.id ? -1 : 1));
  return [...timed, ...trace.events.filter((event) => event.minute === null)];
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.events.length;
  const timed = trace.events.filter((event) => event.minute !== null).length;
  const files = Object.keys(trace.shipped);
  const junk = files.filter((day) => !/^\d{4}-\d\d-\d\d$/.test(day));
  const practiceDays = Object.entries(trace.practice.days);
  push('intro', `${total} events, each with its timestamp as a server wrote it: the time of its own clock, and how far that clock is from UTC.`);
  push('moments', `Each timestamp names a moment. On one clock, UTC, the ${timed} events with an offset stand in this order, across two midnights.`);
  push('shipped', `As shipped, the day is the first ten characters of the text. That makes ${files.length} files, and ${trace.moved} events are in another day than their moment.`);
  push('rule', `By the day of the moment in UTC there are ${Object.keys(trace.days).length} files. Each holds the events between two midnights, in the order of time.`);
  push('aside', `${trace.aside.length} timestamps name no moment: one has no offset, and one is in another format. They are set aside, each with its reason.`);
  push('totals', `As shipped: ${files.length} files, one of them named ${junk[0]}. By the day in UTC: ${Object.keys(trace.days).length} files, and ${trace.aside.length} events set aside.`);
  push('practice', `Practice variation: the day on a clock ${trace.practice.hours} hours ahead of UTC. The ${timed} events fall into ${practiceDays.length} days there, ${practiceDays.map(([, ids]) => ids.length).join(' and ')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place, and how far an outline closes in, the shared values of every
// lesson figure; and in seconds how long a part takes to come into its place, and a dot to glide by its offset.
export { DROP, CLOSE_IN } from '../../../src/viz/lessonMotion.js';
export const COME = 0.4, GLIDE = 0.6;

// The drawable state at `elapsed` seconds: how many rows of each column are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = rowsOf(trace);
  const timed = rows.filter((row) => row.minute !== null).length;
  // The motion, all of it on the way to the picture that the fields below describe. A part comes at its turn, as in
  // the fields: the k-th of `length` parts `span` seconds times k / length after the first, and it takes COME seconds
  // (or `duration`). A row rises in; the clock grows; a dot drops in at the time as written, the minute its text
  // names before the offset, and then glides by the offset to its moment in UTC, in the color of the day under it;
  // a day drops into its box, and the red outline of a day that is not the day of its moment closes in once its box
  // is there.
  const each = (kind, from, span, length, duration = COME) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, duration));
  const motion = { listed: each('intro', 0.4, 1.8, rows.length), clock: state('moments', 0.6, COME), dots: each('moments', 0.6, 2.2, timed), glide: each('moments', 1, 2.2, timed, GLIDE),
    written: rows.map((row) => (row.minute === null ? null : Math.floor((moment(`${row.stamp.slice(0, 19)}Z`)[0] - BASE) / 60000))),
    shipped: each('shipped', 0.6, 2.2, rows.length), outline: each('shipped', 1, 2.2, rows.length, RING_CLOSE), rule: each('rule', 0.6, 2, timed) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, timed, shipped: trace.shipped, days: trace.days, aside: trace.aside, moved: trace.moved, practice: trace.practice, motion,
    listed: state('intro', 0.4, 1.8) * rows.length,
    dots: state('moments', 0.6, 2.2) * timed,
    shippedRows: state('shipped', 0.6, 2.2) * rows.length,
    ruleRows: state('rule', 0.6, 2.0) * timed,
    asideRows: state('aside', 0.6, 0.8),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', AXIS = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// One color for each day: they tell the days apart, and say nothing about right or wrong.
export const DAY_COLORS = { '2026-03-03': '#8696b8', '2026-03-04': '#b78cff', '2026-03-05': '#5fd4d0' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_STAMP = 58, X0 = 250, X1 = 620, FROM = 360, TO = 2520, X_SHIPPED = 650, X_RULE = 770, CHIP = 84, ROW_TOP = 84, ROW = 22;
export const xOf = (minute) => X0 + (X1 - X0) * (minute - FROM) / (TO - FROM);
export const rowY = (place) => ROW_TOP + place * ROW;
export const MIDNIGHTS = [720, 2160];           // minutes from noon on the third: the two midnights in UTC

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A day written in a box of the color of that day; a text that is no day gets a red box. Its outline closes in from
// CLOSE_IN px out as `close` runs from 0 to 1, and stands in its place at 1.
function chip(ctx, x, y, text, outline, close = 1) {
  ctx.fillStyle = DAY_COLORS[text] || RED;
  ctx.fillRect(x, y + 3, CHIP, 16);
  label(ctx, text.startsWith('2026-') ? text.slice(5) : text, x + CHIP / 2, y + 15, BG, 10.5, 'center');
  if (outline && close > 0) {
    const out = CLOSE_IN * (1 - ease(close));
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3 - out, y - out, CHIP + 6 + 2 * out, 22 + 2 * out);
    ctx.lineWidth = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion;
  // How far the k-th part of a list has come: in motion its own run, at rest its share of the count.
  const come = (list, count, k) => (m ? list[k] : clamp01(count - k));
  // A text that fades in, and in motion rises into its place as it does.
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { rows } = scene;
  label(ctx, 'twelve events on the clock of UTC, and the day that each way files them under', X_ID, 30, INK, 13);
  label(ctx, 'timestamp as written', X_STAMP, 70, DIM);
  if (scene.shippedRows > 0) label(ctx, 'as shipped', X_SHIPPED, 70, DIM);
  if (scene.ruleRows > 0 || scene.asideRows > 0) label(ctx, 'day in UTC', X_RULE, 70, DIM);

  // The clock of UTC: a line at each midnight, and the name of each day between them.
  // In motion the midnights grow down, the line of the clock grows to the right, and their names rise in.
  if (scene.dots > 0) {
    const bottom = rowY(scene.timed), shown = m ? m.clock : 1;
    for (const minute of MIDNIGHTS) {
      ctx.fillStyle = INK;
      ctx.fillRect(xOf(minute), ROW_TOP - 4, 1, (bottom - ROW_TOP + 8) * ease(shown));
    }
    ctx.fillStyle = AXIS;
    ctx.fillRect(X0, bottom + 4, (X1 - X0) * ease(shown), 1);
    const edges = [FROM, ...MIDNIGHTS, TO];
    Object.keys(DAY_COLORS).forEach((day, index) => say(shown, `${Number(day.slice(8))} March`, (xOf(edges[index]) + xOf(edges[index + 1])) / 2, 70, DAY_COLORS[day], 10.5, 'center'));
    say(shown, 'midnight', xOf(MIDNIGHTS[0]), bottom + 18, DIM, 10.5, 'center');
    say(shown, 'midnight', xOf(MIDNIGHTS[1]), bottom + 18, DIM, 10.5, 'center');
  }

  rows.forEach((row, place) => {
    const appear = come(m?.listed, scene.listed, place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, row.id, X_ID, y + 15, DIM);
    say(appear, row.stamp, X_STAMP, y + 15, INK);
    const lit = row.minute === null ? 0 : come(m?.dots, scene.dots, place);
    if (lit > 0) {
      // In motion the dot stands at the time as written until it glides, and takes the color of the day under it.
      const minute = m ? lerp(m.written[place], row.minute, ease(m.glide[place])) : row.minute;
      ctx.globalAlpha = lit;
      ctx.fillStyle = DAY_COLORS[dayAt(BASE + minute * 60000)];
      ctx.beginPath();
      ctx.arc(xOf(minute), y + 11 - (m ? away(lit) : 0), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const filed = come(m?.shipped, scene.shippedRows, place);
    if (filed > 0) {
      ctx.globalAlpha = filed;
      chip(ctx, X_SHIPPED, y - (m ? away(filed) : 0), row.shipped, row.day !== null && row.day !== row.shipped, m ? m.outline[place] : 1);
      ctx.globalAlpha = 1;
    }
    if (row.minute !== null) {
      const filedByRule = come(m?.rule, scene.ruleRows, place);
      if (filedByRule > 0) {
        ctx.globalAlpha = filedByRule;
        chip(ctx, X_RULE, y - (m ? away(filedByRule) : 0), row.day, false);
        ctx.globalAlpha = 1;
      }
    } else say(scene.asideRows, row.reason, X_RULE, y + 15, INK);
  });

  const files = Object.keys(scene.shipped).length;
  say(scene.shippedLine, `as shipped, by the first ten characters: ${files} files, and ${scene.moved} events in another day than their moment`, X_ID, 376, RED);
  say(scene.ruleLine, `by the day of the moment in UTC: ${Object.keys(scene.days).length} files, each in the order of time, and ${scene.aside.length} events set aside`, X_ID, 394, GREEN);
  const practiceDays = Object.values(scene.practice.days).map((ids) => ids.length);
  say(scene.practiceLine, `practice: on a clock ${scene.practice.hours} hours ahead of UTC the same events fall into ${practiceDays.length} days, ${practiceDays.join(' and ')}`, X_ID, 412, AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = DAY_COLORS['2026-03-04'];
  ctx.beginPath(); ctx.arc(x + 6, 456, 6, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'the moment of an event, in the color of its day in UTC', x + 20, 460);
  x += 420;
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x, 448, 22, 16); ctx.lineWidth = 1;
  label(ctx, 'filed under another day than its moment', x + 32, 460);
  ctx.globalAlpha = 1;
}
