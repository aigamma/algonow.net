// The lesson's animation, without a DOM: the same days_between, as_shipped,
// label, tally, and changed as solution.py (and the ready_on of the practice
// answer), run on the same tickets (python/fixtures/tickets.json), recorded
// as a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const DAY_MS = 86400000;
// A day as text, 2026-03-31, to a count of days; and back.
export const dayNumber = (day) => { const [year, month, date] = day.split('-').map(Number); return Date.UTC(year, month - 1, date) / DAY_MS; };
export const dayText = (number) => new Date(number * DAY_MS).toISOString().slice(0, 10);

// days_between: how many days the second day lies after the first.
export const daysBetween = (first, second) => dayNumber(second) - dayNumber(first);

// as_shipped: a yes if an escalation is on file, and a no otherwise.
export const asShipped = (escalated) => (escalated !== null ? 1 : 0);

// label: the rule. 1 for yes, 0 for no, and null for not yet: nothing is said while a day of the window is still to come.
export function label(opened, escalated, today, window) {
  if (escalated !== null && daysBetween(opened, escalated) < 0) throw new Error(`escalated on ${escalated}, before it was opened on ${opened}`);
  if (daysBetween(opened, today) < window) return null;
  if (escalated !== null && daysBetween(opened, escalated) < window) return 1;
  return 0;
}

// ready_on, from the practice answer: the first day on which the window of a ticket has closed.
export const readyOn = (opened, window) => dayText(dayNumber(opened) + window);

export const textOf = (answer) => (answer === null ? 'not yet' : (answer === 1 ? 'yes' : 'no'));

// tally: how many of the labels are yes, no, and not yet.
export function tally(labels) {
  let yes = 0, no = 0, waiting = 0;
  for (const answer of Object.values(labels)) {
    if (answer === null) waiting += 1;
    else if (answer === 1) yes += 1;
    else no += 1;
  }
  return [yes, no, waiting];
}

// changed: the names whose label was given before and is another one after.
export function changed(before, after) {
  const names = [];
  for (const name of Object.keys(before)) if (before[name] !== null && before[name] !== after[name]) names.push(name);
  return names;
}

export function buildTrace(data) {
  const shipped = {}, ruled = {}, shippedLater = {}, ruledLater = {};
  const tickets = data.tickets.map(([name, opened, escalated]) => {
    const onFileLater = Object.hasOwn(data.later, name) ? data.later[name] : escalated;
    shipped[name] = asShipped(escalated);
    ruled[name] = label(opened, escalated, data.today, data.window);
    shippedLater[name] = asShipped(onFileLater);
    ruledLater[name] = label(opened, onFileLater, data.monthLater, data.window);
    return { name, opened, escalated, escalatedLater: onFileLater, days: daysBetween(opened, data.today), shipped: shipped[name], rule: ruled[name],
      shippedLater: shippedLater[name], ruleLater: ruledLater[name], readyOn: readyOn(opened, data.window) };
  });
  const [yes, no] = tally(shipped);
  const [ruleYes, ruleNo, waiting] = tally(ruled);
  const waited = {};
  for (const name of Object.keys(ruled)) if (ruled[name] === null) waited[name] = ruledLater[name];
  const [waitedYes, waitedNo] = tally(waited);
  return { today: data.today, window: data.window, monthLater: data.monthLater, tickets,
    shipped: { yes, no, changed: changed(shipped, shippedLater) },
    rule: { yes: ruleYes, no: ruleNo, waiting, changed: changed(ruled, ruledLater), waitedYes, waitedNo },
    practice: tickets.filter((ticket) => ticket.rule === null).map((ticket) => [ticket.name, ticket.readyOn]) };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets and the snapshot,
// the labels that shipped, the windows, the labels of the rule, a month
// later, the two results, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.4, windows: 4.4, rule: 4.6, later: 4.6, totals: 4.2, practice: 4.4 };
export const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}${names.length > 2 ? ',' : ''} and ${names[names.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, shipped, rule, practice, window } = trace;
  const noes = tickets.filter((ticket) => ticket.shipped === 0);
  const youngest = noes.reduce((best, ticket) => (best === null || ticket.days < best.days ? ticket : best), null);
  const oldest = noes.reduce((best, ticket) => (best === null || ticket.days > best.days ? ticket : best), null);
  const open = tickets.filter((ticket) => ticket.rule === null).map((ticket) => ticket.name);
  const outside = tickets.find((ticket) => ticket.rule === 0 && ticket.escalated !== null);
  const given = rule.yes + rule.no;
  push('start', `${tickets.length} tickets, and a snapshot on ${trace.today}. A dot is an escalation that is on file. The training set wants a yes or a no for each ticket: will it be escalated?`);
  push('shipped', `As shipped: a yes where an escalation is on file, and a no everywhere else: ${shipped.yes} yes and ${shipped.no} no.${youngest && oldest && youngest.days < oldest.days ? ` The ticket of ${youngest.days} days gets the same no as the ticket of ${oldest.days} days.` : ''}`);
  push('windows', `The rule gives every ticket the same window: its first ${window} days. For ${tickets.length - open.length} of the tickets those days are over.${open.length ? ` For ${open.length}, the window is still open: ${listOf(open)}.` : ''}`);
  push('rule', `With the rule, a closed window with an escalation inside is a yes, and one without is a no${outside ? `, also for ${outside.name}, which was escalated ${daysBetween(outside.opened, outside.escalated)} days after it was opened` : ''}. An open window is not yet, with an escalation or without.`);
  push('later', `${shipped.changed.length ? `A month later ${listOf(shipped.changed)} ${shipped.changed.length === 1 ? 'has' : 'have'} been escalated, and the no that shipped has become a yes.` : 'A month later no label that shipped has changed.'} With the rule ${rule.changed.length ? `${rule.changed.length} labels change` : 'no label changes'}${rule.waiting ? `: the ${rule.waiting} that waited are ${rule.waitedYes} yes and ${rule.waitedNo} no` : ''}.`);
  push('totals', `As shipped, ${shipped.changed.length} of ${tickets.length} labels changed within a month. With the rule, ${rule.changed.length} of ${given}. A label of the rule is given once, and it stays.`);
  push('practice', practice.length ? `Practice variation: from which day on can a waiting ticket be labeled? ${listOf(practice.map(([name, day]) => `${name} from ${day}`))}: the day it was opened plus ${window} days.`
    : 'Practice variation: from which day on can a waiting ticket be labeled? Here no ticket waits.');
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
  const count = trace.tickets.length;
  const span = daysBetween(trace.today, trace.monthLater);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many tickets are on the picture, and then the line of the snapshot.
    rows: Math.ceil(state('start', 0.4, 1.6) * count),
    snapshot: state('start', 2.2, 0.6),
    // How many labels are written in each of the two columns of the snapshot, and how many windows are drawn.
    shippedCount: Math.ceil(state('shipped', 0.5, 2.4) * count),
    windowCount: Math.ceil(state('windows', 0.5, 2.4) * count),
    ruleCount: Math.ceil(state('rule', 0.5, 2.4) * count),
    // How many days the line has moved on from the snapshot, and then the two columns of a month later.
    laterDays: Math.floor(state('later', 0.5, 2.0) * span),
    laterLabels: state('later', 2.8, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The picture: days across, and a row for each ticket. At the right, the labels on the day of the snapshot and a month later.
export const PLOT = { left: 84, right: 600, top: 78, bottom: 330 };
export const ROW_TOP = 100, ROW_GAP = 28, BAR = 8, X_NOTE = 28, TICK_DAYS = 15;
export const X_SHIPPED = 716, X_RULE = 774, X_SHIPPED_LATER = 832, X_RULE_LATER = 890, HEAD_GROUP = 68, HEAD = 84;
// The axis begins the day before the first ticket was opened and ends two days after the later day.
export const axisOf = (trace) => { const first = Math.min(...trace.tickets.map((ticket) => dayNumber(ticket.opened))) - 1; return { first, days: dayNumber(trace.monthLater) + 2 - first }; };
export const dayX = (trace, day) => { const axis = axisOf(trace); return PLOT.left + (dayNumber(day) - axis.first) * (PLOT.right - PLOT.left) / axis.days; };
export const rowY = (place) => ROW_TOP + place * ROW_GAP;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function path(ctx, points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], place) => (place === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function dot(ctx, x, y, color, radius = 3.5) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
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
  const { trace } = scene;
  const { tickets, shipped, rule, practice, window } = trace;
  const x = (day) => dayX(trace, day);
  const axis = axisOf(trace);
  const short = (day) => day.slice(5);
  const given = rule.yes + rule.no;
  label_(ctx, `a label is a question with a deadline: was the ticket escalated in its first ${window} days?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a row for each ticket: a bar for its window, from the day it was opened; a dot for an escalation; a line for the snapshot', X_NOTE, 50, DIM);

  // The axis: a line, and a day every fifteen days.
  path(ctx, [[PLOT.left, PLOT.bottom], [PLOT.right, PLOT.bottom]], TRACK);
  for (let offset = 0; offset <= axis.days; offset += TICK_DAYS) {
    const at = PLOT.left + offset * (PLOT.right - PLOT.left) / axis.days;
    path(ctx, [[at, PLOT.bottom], [at, PLOT.bottom + 4]], TRACK);
    label_(ctx, short(dayText(axis.first + offset)), at, PLOT.bottom + 18, DIM, 10.5, 'center');
  }

  // The day the line stands on: the day of the snapshot, and later the days after it.
  const lineDay = dayNumber(trace.today) + scene.laterDays;
  const arrived = lineDay >= dayNumber(trace.monthLater);

  // The tickets: a name, a bar for the window once the windows are drawn, and a dot for an escalation that is on file
  // on the day the line stands on. A bar is filled when its window has closed by that day, and an outline until then.
  tickets.forEach((ticket, place) => {
    if (place >= scene.rows) return;
    const y = rowY(place);
    label_(ctx, ticket.name, PLOT.left - 12, y + 4, INK, 10.5, 'right');
    const from = x(ticket.opened);
    const to = x(ticket.readyOn);
    if (place < scene.windowCount) {
      if (dayNumber(ticket.readyOn) <= lineDay) {
        ctx.fillStyle = TRACK;
        ctx.fillRect(from, y - BAR / 2, to - from, BAR);
      } else {
        ctx.strokeStyle = DIM;
        ctx.lineWidth = 1;
        ctx.strokeRect(from, y - BAR / 2, to - from, BAR);
      }
    } else {
      path(ctx, [[from, y - BAR / 2], [from, y + BAR / 2]], DIM);
    }
    const escalated = ticket.escalated !== null ? ticket.escalated : (ticket.escalatedLater !== null && dayNumber(ticket.escalatedLater) < lineDay ? ticket.escalatedLater : null);
    if (escalated !== null) dot(ctx, x(escalated), y, INK);
  });

  // The line of the snapshot; a month later a second line, and the first one stays where it was.
  if (scene.snapshot > 0) {
    ctx.globalAlpha = scene.snapshot;
    path(ctx, [[x(trace.today), PLOT.top], [x(trace.today), PLOT.bottom]], scene.laterDays > 0 ? DIM : INK);
    label_(ctx, 'snapshot', x(trace.today), PLOT.top - 6, scene.laterDays > 0 ? DIM : INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  }
  if (scene.laterDays > 0) {
    path(ctx, [[x(dayText(lineDay)), PLOT.top], [x(dayText(lineDay)), PLOT.bottom]], INK);
    if (arrived) label_(ctx, 'a month later', x(trace.monthLater), PLOT.top - 6, INK, 10.5, 'center');
  }

  // The labels: two columns for the day of the snapshot, and two for a month later.
  label_(ctx, `on ${short(trace.today)}`, (X_SHIPPED + X_RULE) / 2 - 22, HEAD_GROUP, DIM, 10.5, 'center');
  label_(ctx, 'shipped', X_SHIPPED, HEAD, RED, 10.5, 'right');
  label_(ctx, 'rule', X_RULE, HEAD, GREEN, 10.5, 'right');
  say(scene.laterLabels, `on ${short(trace.monthLater)}`, (X_SHIPPED_LATER + X_RULE_LATER) / 2 - 22, HEAD_GROUP, DIM, 10.5, 'center');
  say(scene.laterLabels, 'shipped', X_SHIPPED_LATER, HEAD, RED, 10.5, 'right');
  say(scene.laterLabels, 'rule', X_RULE_LATER, HEAD, GREEN, 10.5, 'right');
  tickets.forEach((ticket, place) => {
    const y = rowY(place) + 4;
    if (place < scene.shippedCount) label_(ctx, textOf(ticket.shipped), X_SHIPPED, y, RED, 10.5, 'right');
    if (place < scene.ruleCount) label_(ctx, textOf(ticket.rule), X_RULE, y, ticket.rule === null ? DIM : GREEN, 10.5, 'right');
    say(scene.laterLabels, textOf(ticket.shippedLater), X_SHIPPED_LATER, y, RED, 10.5, 'right');
    say(scene.laterLabels, textOf(ticket.ruleLater), X_RULE_LATER, y, ticket.ruleLater === null ? DIM : GREEN, 10.5, 'right');
    // A box around a label that was given on the day of the snapshot and is another one a month later.
    if (scene.laterLabels > 0 && shipped.changed.includes(ticket.name)) { ctx.globalAlpha = scene.laterLabels; ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.strokeRect(X_SHIPPED_LATER - 48, y - 13, 52, 18); ctx.globalAlpha = 1; }
    if (scene.laterLabels > 0 && rule.changed.includes(ticket.name)) { ctx.globalAlpha = scene.laterLabels; ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.strokeRect(X_RULE_LATER - 48, y - 13, 52, 18); ctx.globalAlpha = 1; }
  });

  // The practice variation: the first day on which a waiting ticket can be labeled, at the end of its window.
  if (scene.practiceLine > 0) {
    ctx.globalAlpha = scene.practiceLine;
    tickets.forEach((ticket, place) => {
      if (ticket.rule !== null) return;
      const at = x(ticket.readyOn);
      path(ctx, [[at, rowY(place) - 9], [at, rowY(place) + 9]], AMBER, 1.5);
      label_(ctx, short(ticket.readyOn), at + 6, rowY(place) + 4, AMBER);
    });
    ctx.globalAlpha = 1;
  }

  say(scene.shippedLine, `as shipped: ${tickets.length} labels, ${shipped.yes} yes and ${shipped.no} no; a month later ${shipped.changed.length} of ${tickets.length} changed${shipped.changed.length ? `: ${shipped.changed.join(', ')}` : ''}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${given} labels, ${rule.yes} yes and ${rule.no} no, and ${rule.waiting} not yet; a month later ${rule.changed.length} of ${given} changed`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.length ? `practice: a ticket can be labeled from the day it was opened plus ${window} days: ${practice.map(([name, day]) => `${name} from ${short(day)}`).join(', ')}` : 'practice: no ticket waits', X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = TRACK;
  ctx.fillRect(28, 443, 18, BAR);
  label_(ctx, `a window of ${window} days`, 54, 451);
  dot(ctx, 212, 447, INK);
  label_(ctx, 'an escalation', 224, 451);
  path(ctx, [[340, 439], [340, 455]], INK);
  label_(ctx, 'a snapshot', 352, 451);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(441, 440, 18, 14);
  label_(ctx, 'a label that changed', 467, 451);
  path(ctx, [[632, 439], [632, 455]], AMBER, 1.5);
  label_(ctx, 'practice: labeled from this day', 644, 451);
}
