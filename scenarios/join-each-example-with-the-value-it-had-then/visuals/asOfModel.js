// The lesson's animation, without a DOM: the same latest, as_of,
// as_shipped, by_the_rule, and counted as solution.py (and both versions of
// on_record of the practice variation), run on the same eleven tickets and
// five customers (python/fixtures/tiers.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The customers come in one after another, each with its line and its tickets.
    lines: Math.ceil(state('start', 0.3, 2.4) * trace.customers.length),
    // The tier of today at the end of each line, and then over each ticket the tier it gets as shipped.
    today: state('shipped', 0.3, 0.5),
    over: Math.ceil(state('shipped', 1.0, 2.4) * trace.rows.length),
    shippedLine: state('table', 0.6, 0.5),
    // Under each ticket the tier from before its day.
    under: Math.ceil(state('rule', 0.6, 2.6) * trace.rows.length),
    // The tickets with another tier are marked.
    marked: state('other', 0.5, 0.5),
    ruleLine: state('result', 0.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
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
  const { trace, data } = scene;
  const { rows, customers, practice } = trace;
  label_(ctx, `${several(rows.length, 'ticket', 'tickets')}, and the tier of ${several(customers.length, 'customer', 'customers')} over time: which tier does a ticket get?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a line for each customer, light from the day it is priority; a mark for each ticket, tall when it escalated', X_NOTE, 50, DIM);

  // The customers: a name, and a line from the first record to today.
  customers.slice(0, scene.lines).forEach((customer, place) => {
    const y = yOfRow(place), changes = data.history[customer];
    label_(ctx, customer, X_NOTE, y + 4, INK);
    changes.forEach(([day, tier], index) => {
      const from = xOfDay(data, day), to = index + 1 < changes.length ? xOfDay(data, changes[index + 1][0]) : DAYS.right;
      bar(from, y - ROWS.line / 2, to - from, ROWS.line, tier === 'priority' ? DIM : TRACK);
    });
  });
  // The tickets of the customers that are drawn: a mark on the day.
  rows.forEach((row, place) => {
    const line = customers.indexOf(row.customer);
    if (line >= scene.lines) return;
    const x = xOfDay(data, row.day), y = yOfRow(line), high = row.escalated ? ROWS.tall : ROWS.short;
    bar(x - ROWS.mark / 2, y - high / 2, ROWS.mark, high, INK);
    // Over the mark, the tier it gets as shipped; under it, the tier from before its day.
    if (place < scene.over) label_(ctx, row.shipped, x, y + ROWS.over, RED, 10.5, 'center');
    if (place < scene.under) label_(ctx, row.rule, x, y + ROWS.under, GREEN, 10.5, 'center');
    // A ticket that had another tier then: a bar under the tier it got as shipped.
    if (scene.marked > 0 && row.shipped !== row.rule) bar(x - 26, y + ROWS.over + 3, 52, 2, RED);
  });
  // The tier of today, at the end of each line.
  if (customers.length) {
    say(scene.today, 'today', DAYS.right + 8, TEXT.today, INK);
    customers.forEach((customer, place) => say(scene.today, latest(data.history[customer]), DAYS.right + 8, yOfRow(place) + 4, latest(data.history[customer]) === 'priority' ? INK : DIM));
  }

  say(scene.under > 0 ? 1 : 0, 'over a ticket, in red: the tier of today, which it gets as shipped; under it, in green: the tier from before its day', X_NOTE, TEXT.legend, DIM);

  // The practice variation.
  say(scene.practice, 'practice: a change counts only once it is written down, and that may be later than the day it came into force', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: ${told(trace.shipped)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${told(trace.rule)}; ${several(trace.other.length, 'ticket', 'tickets')} of ${rows.length} had another tier then`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${several(practice.answer.other.length, 'ticket', 'tickets')} of ${practice.answer.rows.length} had another tier on record than in force; as the file shipped, ${practice.shipped.other.length}`, X_NOTE, 422, AMBER);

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
}
