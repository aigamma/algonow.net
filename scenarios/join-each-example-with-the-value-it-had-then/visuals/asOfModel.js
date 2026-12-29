// The lesson's animation, without a DOM: the same latest, as_of,
// as_shipped, by_the_rule, and counted as solution.py (and both versions of
// on_record of the practice variation), run on the same eleven tickets and
// five customers (python/fixtures/tiers.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// latest: what shipped, the tier of today, which is the last change.
export const latest = (history) => history[history.length - 1][1];
// as_of: the tier of the last change before a day, and null when there is no earlier change.
export function asOf(history, day) {
  let tier = null;
  for (const [changed, value] of history) {
    if (changed >= day) break;
    tier = value;
  }
  return tier;
}
// as_shipped and by_the_rule: every ticket with a tier, [ticket, tier, escalated].
export const asShipped = (data) => data.tickets.map(([ticket, customer, day, escalated]) => [ticket, latest(data.history[customer]), escalated]);
export const byTheRule = (data) => data.tickets.map(([ticket, customer, day, escalated]) => [ticket, asOf(data.history[customer], day), escalated]);
// A tier as a word, with a word for a tier that is not known.
export const named = (tier) => (tier === null ? 'not known' : tier);
// counted: for each tier, the tickets that escalated and all tickets.
export function counted(rows) {
  const counts = {};
  for (const [ticket, tier, escalated] of rows) {
    const name = named(tier);
    if (!(name in counts)) counts[name] = [0, 0];
    if (escalated) counts[name][0] += 1;
    counts[name][1] += 1;
  }
  return counts;
}
// The practice variation: in_force, and on_record as the file ships and as the answer has it.
export function inForce(history, day) {
  let tier = null;
  for (const [began, value] of history) {
    if (began >= day) break;
    tier = value;
  }
  return tier;
}
export function onRecord(history, day, how) {
  if (how === 'shipped') return inForce(history, day);
  let tier = null;
  for (const [began, value, written] of history) {
    if (began >= day) break;
    if (written >= day) continue;
    tier = value;
  }
  return tier;
}

export function buildTrace(data) {
  const shipped = asShipped(data), ruled = byTheRule(data);
  const rows = data.tickets.map(([ticket, customer, day, escalated], place) => ({ ticket, customer, day, escalated, shipped: named(shipped[place][1]), rule: named(ruled[place][1]) }));
  const practice = (how) => {
    const told = data.practice.tickets.map(([ticket, customer, day]) => [ticket, customer, day, named(inForce(data.practice.history[customer], day)), named(onRecord(data.practice.history[customer], day, how))]);
    return { rows: told, other: told.filter((row) => row[3] !== row[4]).map((row) => row[0]) };
  };
  return { customers: Object.keys(data.history), rows, shipped: counted(shipped), rule: counted(ruled), other: rows.filter((row) => row.shipped !== row.rule).map((row) => row.ticket),
    unknown: rows.filter((row) => row.rule === 'not known').map((row) => row.ticket), practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The customers and their tickets, the join that shipped, its table,
// the join of the rule, the tickets that had another tier, the table of the rule, and the practice variation.
const DURATION = { start: 4.4, shipped: 4.2, table: 4.2, rule: 4.4, other: 4.4, result: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// A table in words: "1 of 4 standard tickets escalated and 4 of 7 priority tickets".
export const pair = (counts, tier) => (counts[tier] || [0, 0]);
export function told(counts) {
  const [standard, priority] = [pair(counts, 'standard'), pair(counts, 'priority')];
  if (standard[1] && priority[1]) return `${standard[0]} of ${standard[1]} standard tickets escalated and ${priority[0]} of ${priority[1]} priority tickets`;
  if (standard[1]) return `${standard[0]} of ${standard[1]} standard tickets escalated, and there is no priority ticket`;
  if (priority[1]) return `${priority[0]} of ${priority[1]} priority tickets escalated, and there is no standard ticket`;
  return 'there is no ticket with a tier';
}
// The share of a tier that escalated; a tier with no ticket has no share.
export const rate = (counts, tier) => (pair(counts, tier)[1] ? pair(counts, tier)[0] / pair(counts, tier)[1] : null);
// The tier whose tickets escalated less often in a table, and null when neither did or a tier has no ticket.
export function safer(counts) {
  const standard = rate(counts, 'standard'), priority = rate(counts, 'priority');
  if (standard === null || priority === null || standard === priority) return null;
  return standard < priority ? 'standard' : 'priority';
}
// Whether the two tables say the opposite about which tier escalates more.
export const reversed = (trace) => safer(trace.shipped) !== null && safer(trace.rule) !== null && safer(trace.shipped) !== safer(trace.rule);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, customers, other, unknown, practice } = trace;
  const today = customers.filter((customer) => latest(data.history[customer]) === 'priority');
  const moved = rows.filter((row) => row.shipped === 'priority' && row.rule === 'standard');
  const early = moved.filter((row) => row.escalated).length;
  const mine = rows.filter((row) => today.includes(row.customer)).length;
  // The tickets that were opened on the day of a change of their customer, and whose they are.
  const onTheDay = rows.filter((row) => data.history[row.customer].some((change) => change[0] === row.day));
  const theirs = customers.filter((customer) => onTheDay.some((row) => row.customer === customer));
  push('start', `Orbit trains a model on ${several(rows.length, 'ticket', 'tickets')} of ${several(customers.length, 'customer', 'customers')}. One of its inputs is the tier of the customer. Support raises a customer to priority after an escalation: ${today.length ? today.length : 'none'} of the ${customers.length} ${today.length < 2 ? 'is' : 'are'} priority today.`);
  const joinedToday = 'As shipped, every ticket is joined with the customer table of today.';
  if (!today.length) push('shipped', `${joinedToday} No customer is priority today, so no ticket is a priority ticket.`);
  else if (!mine) push('shipped', `${joinedToday} No ticket belongs to ${all(today)}, so no ticket is a priority ticket.`);
  else push('shipped', `${joinedToday} So ${mine === 1 ? 'the 1 ticket' : `all ${mine} tickets`} of ${all(today)} ${mine === 1 ? 'is a priority ticket' : 'are priority tickets'}, whenever ${mine === 1 ? 'it was' : 'they were'} opened.`);
  push('table', `In the training set as shipped, ${told(trace.shipped)}.${safer(trace.shipped) ? ` A ${safer(trace.shipped)} customer looks like the safer one.` : ''}`);
  push('rule', `With the rule, a ticket gets the tier from the last change before its day: the line that leads up to its mark. A change on the day itself does not count, since it may have come after the ticket.${onTheDay.length ? ` Here that is so for ${several(onTheDay.length, 'ticket', 'tickets')} of ${all(theirs)}.` : ''}`);
  push('other', other.length
    ? `${other.length} of ${rows.length} tickets had another tier then.${early ? ` ${early} of them escalated while ${early === 1 ? 'its' : 'their'} customer was still standard: as shipped ${early === 1 ? 'it has' : 'each has'} the priority tier that came afterwards.` : ''}${unknown.length ? ` For ${unknown.length} the tier is not known: no record is that old.` : ''}`
    : `No ticket had another tier then: both joins give the same training set here.`);
  push('result', `With the tier that the customer had then, ${told(trace.rule)}.${reversed(trace) ? ' That is the other way round.' : ''}`);
  push('practice', `Practice variation: a change is not always written down on the day it comes into force. What counts is what the record said when the ticket was opened: ${several(practice.answer.other.length, 'practice ticket gets', 'practice tickets get')} another tier that way.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place from above (a name, a tier) or rises into it from below (a line
// of text), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring.
const RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { customers, rows, unknown } = trace;
  const linesBy = state('start', 0.3, 2.4) * customers.length, overBy = state('shipped', 1.0, 2.4) * rows.length, underBy = state('rule', 0.6, 2.6) * rows.length;
  const today = state('shipped', 0.3, 0.5), shippedLine = state('table', 0.6, 0.5), ruleLine = state('result', 0.6, 0.5);
  const practiceIn = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: each customer's name drops into
  // its place as its line grows from the first record to today and its marks grow from the line; the tier of today
  // drops in; each tier over and under a ticket drops in as it comes; each bar grows from its middle; the lines of
  // text rise in; and rings close on what makes the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (!spec || beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A box `pad` px out; a word centred on `x`; a part of a line of text after the text before it; and a part found where
  // it stands in its line (none when the line does not hold it).
  const box = (x, y, w, h, pad) => ({ kind: 'box', x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad });
  const word = (x, y, text, pad) => ({ kind: 'word', x, y, text, pad });
  const piece = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const found = (x, y, text, part, pad) => { const at = text.indexOf(part); return at < 0 ? null : piece(x, y, text.slice(0, at), part, pad); };
  const said = linesOf(trace);
  const xOf = (row) => xOfDay(data, row.day), yOf = (row) => yOfRow(customers.indexOf(row.customer));
  const markOf = (row) => { const high = row.escalated ? ROWS.tall : ROWS.short; return box(xOf(row) - ROWS.mark / 2, yOf(row) - high / 2, ROWS.mark, high, 3); };
  const overOf = (row) => word(xOf(row), yOf(row) + ROWS.over, row.shipped, 2), underOf = (row) => word(xOf(row), yOf(row) + ROWS.under, row.rule, 2);
  // The start, once every line stands: the light end of each customer that is priority today, one after another.
  const raised = customers.filter((customer) => latest(data.history[customer]) === 'priority');
  raised.forEach((customer, k) => {
    const changes = data.history[customer], from = xOfDay(data, changes[changes.length - 1][0]), at = 2.9 + 0.5 * k / Math.max(1, raised.length - 1);
    ringOn(box(from, yOfRow(customers.indexOf(customer)) - ROWS.line / 2, DAYS.right - from, ROWS.line, 3), INK, 'start', at, at + 0.35);
  });
  // As shipped: the tier of today where it is priority, once it stands; and, once every ticket has its tier, the
  // tickets that are priority.
  raised.forEach((customer) => ringOn(piece(DAYS.right + 8, yOfRow(customers.indexOf(customer)) + 4, '', 'priority', 2), RED, 'shipped', 0.9, 1.25));
  rows.filter((row) => row.shipped === 'priority').forEach((row) => ringOn(overOf(row), RED, 'shipped', 3.4, 3.75));
  // A table: what it says of a tier, with the marks of the tickets of that tier that escalated; the standard tier first.
  const tiers = (counts, y, text, color, kind, pick) => ['standard', 'priority'].forEach((tier, k) => {
    if (!pair(counts, tier)[1]) return;
    const at = 1.3 + 0.8 * k;
    ringOn(found(X_NOTE, y, text, phraseOf(counts, tier), 2), color, kind, at, at + 0.35);
    rows.filter((row) => row.escalated && row[pick] === tier).forEach((row) => ringOn(markOf(row), INK, kind, at, at + 0.35));
  });
  tiers(trace.shipped, 386, said.shipped, RED, 'table', 'shipped');
  // The rule: as the tier of a ticket comes, the stretch of its line from the last change before its day up to its
  // mark; and then, for a ticket opened on the day of a change, its mark and its tier.
  rows.forEach((row, k) => {
    let last = null;
    for (const change of data.history[row.customer]) {
      if (change[0] >= row.day) break;
      last = change;
    }
    if (!last) return;
    const from = xOfDay(data, last[0]), at = 0.6 + 2.6 * k / rows.length + 0.05;
    ringOn(box(from, yOf(row) - ROWS.line / 2, xOf(row) + ROWS.mark / 2 - from, ROWS.line, 3), GREEN, 'rule', at, at + 0.35);
  });
  rows.filter((row) => data.history[row.customer].some((change) => change[0] === row.day)).forEach((row) => {
    ringOn(markOf(row), INK, 'rule', 3.45, 3.8);
    ringOn(underOf(row), GREEN, 'rule', 3.45, 3.8);
  });
  // Another tier then: the marks of the tickets that escalated while their customer was still standard, then their
  // tier then, then their tier as shipped; and the tier that is not known.
  rows.filter((row) => row.shipped === 'priority' && row.rule === 'standard' && row.escalated).forEach((row) => {
    ringOn(markOf(row), INK, 'other', 1.2, 1.55);
    ringOn(underOf(row), GREEN, 'other', 1.9, 2.25);
    ringOn(overOf(row), RED, 'other', 2.6, 2.95);
  });
  rows.filter((row) => unknown.includes(row.ticket)).forEach((row) => ringOn(underOf(row), INK, 'other', 3.3, 3.65));
  // The table of the rule, as the table as shipped; and when the two say the opposite, what the table as shipped says
  // of the tier that the rule finds safer.
  tiers(trace.rule, 404, said.rule, GREEN, 'result', 'rule');
  if (reversed(trace)) ringOn(found(X_NOTE, 386, said.shipped, phraseOf(trace.shipped, safer(trace.rule)), 2), RED, 'result', 2.9, 3.25);
  // The practice: when a change counts, and what that changes.
  ringOn(found(X_NOTE, TEXT.call, said.call, 'a change counts only once it is written down', 2), AMBER, 'practice', 1.1, 1.45);
  ringOn(found(X_NOTE, TEXT.call, said.call, 'that may be later than the day it came into force', 2), AMBER, 'practice', 1.8, 2.15);
  ringOn(found(X_NOTE, 422, said.practice, `${several(trace.practice.answer.other.length, 'ticket', 'tickets')} of ${trace.practice.answer.rows.length}`, 2), AMBER, 'practice', 3.3, 3.65);
  ringOn(found(X_NOTE, 422, said.practice, `as the file shipped, ${trace.practice.shipped.other.length}`, 2), AMBER, 'practice', 3.3, 3.65);
  const each = (by, length) => Array.from({ length }, (_, k) => clamp01(by - k));
  const bars = trace.other.length;
  const motion = { rings, lines: each(linesBy, customers.length), over: each(overBy, rows.length), under: each(underBy, rows.length),
    bars: Array.from({ length: bars }, (_, k) => state('other', 0.5 + 0.4 * k / Math.max(1, bars - 1), 0.3)),
    texts: { today, shippedLine, ruleLine, practice: practiceIn, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data, motion,
    // The customers come in one after another, each with its line and its tickets.
    lines: Math.ceil(linesBy),
    // The tier of today at the end of each line, and then over each ticket the tier it gets as shipped.
    today,
    over: Math.ceil(overBy),
    shippedLine,
    // Under each ticket the tier from before its day.
    under: Math.ceil(underBy),
    // The tickets with another tier are marked.
    marked: state('other', 0.5, 0.5),
    ruleLine,
    practice: practiceIn,
    practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A line for each customer over the days, dark while it is standard and light from the day it is priority. A
// ticket is a mark on its day, tall when it escalated. Over a ticket stands the tier it gets as shipped, and under
// it the tier from before its day.
export const X_NOTE = 28, DAYS = { left: 150, right: 800, margin: 6 }, ROWS = { top: 92, pitch: 48, line: 6, tall: 16, short: 8, mark: 6, over: -13, under: 21 }, TEXT = { today: 64, legend: 332, call: 364 };
// A day as a number of days, so that days can be laid out on a line.
export const dayNumber = (day) => { const [year, month, date] = day.split('-').map(Number); return Date.UTC(year, month - 1, date) / 86400000; };
// The first and the last day of the picture: the first change or ticket, and some days after the last one, which is today.
export function span(data) {
  const days = [...Object.values(data.history).flatMap((changes) => changes.map((change) => dayNumber(change[0]))), ...data.tickets.map((ticket) => dayNumber(ticket[2]))];
  if (!days.length) return { first: 0, last: 1 };
  return { first: Math.min(...days), last: Math.max(...days) + DAYS.margin };
}
export const xOfDay = (data, day) => { const { first, last } = span(data); return DAYS.left + Math.round((dayNumber(day) - first) * (DAYS.right - DAYS.left) / (last - first)); };
export const yOfRow = (place) => ROWS.top + place * ROWS.pitch;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The lines of text: the practice line, and the three results.
export function linesOf(trace) {
  const { rows, practice } = trace;
  return { call: 'practice: a change counts only once it is written down, and that may be later than the day it came into force',
    shipped: `as shipped: ${told(trace.shipped)}`,
    rule: `with the rule: ${told(trace.rule)}; ${several(trace.other.length, 'ticket', 'tickets')} of ${rows.length} had another tier then`,
    practice: `practice: ${several(practice.answer.other.length, 'ticket', 'tickets')} of ${practice.answer.rows.length} had another tier on record than in force; as the file shipped, ${practice.shipped.other.length}` };
}
// The part of a table in words that counts one tier, as told() words it: "4 of 7 standard tickets escalated", "1 of 3
// priority tickets", and "1 of 1 priority tickets escalated" when there is no standard ticket.
export const phraseOf = (counts, tier) => `${pair(counts, tier)[0]} of ${pair(counts, tier)[1]} ${tier} tickets${tier === 'standard' || !pair(counts, 'standard')[1] ? ' escalated' : ''}`;
export const CHAR = 6.3;
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? [...text].length * CHAR;
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], lines: [], over: [], under: [], bars: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is given; a word centred on its place; or a part of a line of text, from the left of
// its first sign to the right of its last; each `pad` px out.
function boxOf(ctx, ring) {
  ctx.font = `10.5px ${MONO}`;
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  if (ring.kind === 'word') { const wide = widthOf(ctx, ring.text); return [ring.x - wide / 2 - ring.pad, ring.y - 9 - ring.pad, wide + 2 * ring.pad, 11 + 2 * ring.pad]; }
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const m = scene.motion || REST;
  // What fades in; a text that drops into its place as it fades in; and how far a text of a step still has to come.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const drop = (come, text, x, y, color, align = 'left') => say(come, text, x, y - away(come), color, 10.5, align);
  const off = (key) => away(got(m.texts, key));
  const { trace, data } = scene;
  const { rows, customers } = trace;
  const said = linesOf(trace);
  label_(ctx, `${several(rows.length, 'ticket', 'tickets')}, and the tier of ${several(customers.length, 'customer', 'customers')} over time: which tier does a ticket get?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a line for each customer, light from the day it is priority; a mark for each ticket, tall when it escalated', X_NOTE, 50, DIM);

  // The customers: a name, and a line from the first record to today.
  customers.slice(0, scene.lines).forEach((customer, place) => {
    const y = yOfRow(place), changes = data.history[customer], come = got(m.lines, place);
    // The name drops into its place as it fades in, and the line grows from its first record to today.
    drop(come, customer, X_NOTE, y + 4, INK);
    const first = changes.length ? xOfDay(data, changes[0][0]) : DAYS.right, reach = first + (DAYS.right - first) * ease(come);
    changes.forEach(([day, tier], index) => {
      const from = xOfDay(data, day), to = index + 1 < changes.length ? xOfDay(data, changes[index + 1][0]) : DAYS.right;
      const end = Math.min(to, reach);
      if (end >= from) bar(from, y - ROWS.line / 2, end - from, ROWS.line, tier === 'priority' ? DIM : TRACK);
    });
  });
  // The tickets of the customers that are drawn: a mark on the day.
  rows.forEach((row, place) => {
    const line = customers.indexOf(row.customer);
    if (line >= scene.lines) return;
    // The mark grows from the line with its customer.
    const x = xOfDay(data, row.day), y = yOfRow(line), high = (row.escalated ? ROWS.tall : ROWS.short) * ease(got(m.lines, line));
    bar(x - ROWS.mark / 2, y - high / 2, ROWS.mark, high, INK);
    // Over the mark, the tier it gets as shipped; under it, the tier from before its day: each drops in as it comes.
    if (place < scene.over) drop(got(m.over, place), row.shipped, x, y + ROWS.over, RED, 'center');
    if (place < scene.under) drop(got(m.under, place), row.rule, x, y + ROWS.under, GREEN, 'center');
    // A ticket that had another tier then: a bar under the tier it got as shipped, which grows from its middle.
    if (scene.marked > 0 && row.shipped !== row.rule) {
      const come = got(m.bars, trace.other.indexOf(row.ticket)), wide = 52 * ease(come);
      faded(come, () => bar(x - wide / 2, y + ROWS.over + 3, wide, 2, RED));
    }
  });
  // The tier of today, at the end of each line, drops in.
  if (customers.length) {
    say(scene.today, 'today', DAYS.right + 8, TEXT.today - off('today'), INK);
    customers.forEach((customer, place) => say(scene.today, latest(data.history[customer]), DAYS.right + 8, yOfRow(place) + 4 - off('today'), latest(data.history[customer]) === 'priority' ? INK : DIM));
  }

  say(scene.under > 0 ? 1 : 0, 'over a ticket, in red: the tier of today, which it gets as shipped; under it, in green: the tier from before its day', X_NOTE, TEXT.legend, DIM);

  // The practice variation, and the three results: each line rises in as it fades in.
  say(scene.practice, said.call, X_NOTE, TEXT.call + off('practice'), AMBER);

  say(scene.shippedLine, said.shipped, X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, said.rule, X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, said.practice, X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(29, 444, 16, 6, TRACK);
  label_(ctx, 'standard', 52, 451);
  bar(128, 444, 16, 6, DIM);
  label_(ctx, 'priority', 151, 451);
  bar(232, 438, 6, 16, INK);
  label_(ctx, 'a ticket that escalated', 246, 451);
  bar(424, 442, 6, 8, INK);
  label_(ctx, 'one that did not', 438, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
