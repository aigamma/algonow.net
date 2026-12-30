// The lesson's animation, without a DOM: the same join_with_report and
// join_silently as solution.py (and the practice answer's
// join_with_clean_ids), run on the same six tickets and eight label rows
// (python/fixtures/tables.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further tables
// (python/fixtures/alternate-inputs.json), each checked the same way against
// alternate-traces.json; refuse() turns away any table the captions cannot
// state truthfully or the canvas has no room for.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const EM = 0.62;                // the widest a character of the monospace font is drawn, in ems
export const PACE = 60;                // the most characters a second a caption may ask a reader to take in
export const wide = (text, size = 10.5) => text.length * size * EM;

// join_with_report from solution.py: the joined rows, and a report of everything else.
export function joinWithReport(tickets, labels) {
  const texts = new Map();
  for (const [ticketId, text] of tickets) {
    if (texts.has(ticketId)) throw new Error(`ticket ${ticketId} appears twice`);
    texts.set(ticketId, text);
  }
  const found = new Map();                         // ticket id -> every label it was given
  for (const [ticketId, label] of labels) {
    if (!found.has(ticketId)) found.set(ticketId, []);
    found.get(ticketId).push(label);
  }
  const rows = [];
  const report = { unlabeled: [], orphans: [...found.keys()].filter((id) => !texts.has(id)).sort(), agreeing: [], conflicts: {} };
  for (const [ticketId, text] of texts) {
    const given = found.get(ticketId) ?? [];
    if (!given.length) report.unlabeled.push(ticketId);
    else if (new Set(given).size > 1) report.conflicts[ticketId] = given;
    else {
      rows.push([ticketId, text, given[0]]);
      if (given.length > 1) report.agreeing.push(ticketId);
    }
  }
  return { rows, report };
}

// join_silently from solution.py: what shipped. A repeated id keeps only its last label.
export function joinSilently(tickets, labels) {
  const labelOf = new Map(labels);
  return tickets.filter(([ticketId]) => labelOf.has(ticketId)).map(([ticketId, text]) => [ticketId, text, labelOf.get(ticketId)]);
}

// join_with_clean_ids from practice_answer.py.
export function joinWithCleanIds(tickets, labels) {
  const clean = (rows) => rows.map(([id, value]) => [id.trim().toLowerCase(), value]);
  return joinWithReport(clean(tickets), clean(labels));
}

export function buildTrace(data) {
  const { tickets, labels } = data;
  const { rows, report } = joinWithReport(tickets, labels);
  const joined = new Set(rows.map(([ticketId]) => ticketId));
  const inConflict = (id) => Object.hasOwn(report.conflicts, id);
  const shipped = joinSilently(tickets, labels);
  const winners = {};
  for (const [ticketId] of shipped) winners[ticketId] = labels.map(([labelId]) => labelId).lastIndexOf(ticketId);
  const practice = joinWithCleanIds(tickets, labels);
  const out = {
    tickets: tickets.map(([id, text]) => ({ id, text, status: joined.has(id) ? 'joined' : (inConflict(id) ? 'conflict' : 'unlabeled') })),
    labels: labels.map(([id, label]) => ({ id, label, status: joined.has(id) ? 'used' : (inConflict(id) ? 'conflict' : 'orphan') })),
    rows,
    report,
    shipped: { rows: shipped, winners },
    practice: { rows: practice.rows, report: practice.report },
  };
  refuse(out);
  return out;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two tables, what shipped,
// the label rows grouped by id, the joined tickets, the conflict, the rows
// with no partner, the accounting, and the practice variation.
const DURATION = { intro: 3.4, shipped: 4.0, group: 3.2, join: 3.4, conflict: 3.2, missing: 3.4, account: 3.2, practice: 3.4 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const count = (items, status) => items.filter((item) => item.status === status).length;

// The ids labeled twice, in the order of the tickets: the one whose labels agree and the one whose labels disagree.
const twiceOf = (trace) => trace.tickets.map((ticket) => ticket.id)
  .filter((id) => trace.report.agreeing.includes(id) || Object.hasOwn(trace.report.conflicts, id));

// The two practice lines: the rows the cleaned ids join, and the ids still without a partner.
export function practiceLines(practice) {
  const { unlabeled, orphans } = practice.report;
  const each = (ids) => `only ${listed(ids)} ${ids.length === 1 ? 'has' : 'have'}`;
  return [`practice: with the ids stripped and lowercased first, ${practice.rows.length} rows are joined: ${practice.rows.map(([id]) => id).join(' ')}`,
    `${each(unlabeled)} no label then, and ${each(orphans)} no ticket`];
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, labels, rows, report } = trace;
  const conflictIds = Object.keys(report.conflicts);
  const once = rows.map(([id]) => id).filter((id) => !report.agreeing.includes(id));
  const shippedConflict = trace.shipped.rows.find(([id]) => conflictIds.includes(id));
  const twice = twiceOf(trace);
  push('intro', `${tickets.length} tickets on the left, and ${labels.length} label rows from the vendor on the right. A label row points at a ticket by its id.`);
  push('shipped', `What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined ${trace.shipped.rows.length} tickets, ${shippedConflict[0]} with the label ${shippedConflict[2]}, and said nothing else.`);
  push('group', `Now group the label rows by id first. ${listed(twice)} have two rows each. ${listed(report.orphans)} point at no ticket.`);
  push('join', `${listed(once)} ${once.length === 1 ? 'has one label and is' : 'have one label each and are'} joined. The two labels of ${listed(report.agreeing)} agree, so it is joined once.`);
  push('conflict', `The two labels of ${conflictIds[0]} disagree: ${listed(report.conflicts[conflictIds[0]])}. It is held back for a person to decide, and not joined by the order of the file.`);
  push('missing', `${listed(report.unlabeled)} have no label. ${listed(report.orphans)} have no ticket. The report lists all ${report.unlabeled.length + report.orphans.length}, which puts ${report.unlabeled[0]} next to ${report.orphans[0]}.`);
  push('account', `Every row is accounted for. ${rows.length} joined, ${report.unlabeled.length} without a label and ${conflictIds.length} in conflict make ${tickets.length} tickets. ${count(labels, 'used')} used, ${count(labels, 'conflict')} in conflict and ${count(labels, 'orphan')} without a ticket make ${labels.length} label rows.`);
  push('practice', `Practice variation: strip and lowercase every id before joining. ${report.orphans[0]} then joins ${report.unlabeled[0]}, and ${trace.practice.rows.length} rows are joined.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which rows are on show, which
// links are drawn and how, what has been decided about each row, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { tickets, labels } = trace;
  const shownTickets = beatIndex > 0 ? tickets.length : (local >= 0.3 ? Math.min(tickets.length, Math.floor((local - 0.3) / 0.2) + 1) : 0);
  const shownLabels = beatIndex > 0 ? labels.length : (local >= 1.5 ? Math.min(labels.length, Math.floor((local - 1.5) / 0.16) + 1) : 0);
  const grouped = state('group', 0.6, 0.5);
  const decided = { joined: state('join', 0.6, 0.5), used: state('join', 0.6, 0.5), conflict: state('conflict', 0.6, 0.5), unlabeled: state('missing', 0.6, 0.5), orphan: state('missing', 0.6, 0.5) };
  const shippedGone = state('group', 0.2, 0.4);
  const winners = Object.values(trace.shipped.winners);
  // A line is drawn out from where it starts: what shipped from the ticket to the row it takes, every other line from
  // the label row to its ticket. Each grows in its turn: the shipped lines one after another, the grey ones row by row,
  // and the decided ones in the step that decides them.
  const growKind = { joined: 'join', used: 'join', conflict: 'conflict' };
  const links = [];
  let decidedTurn = { join: 0, conflict: 0 };
  labels.forEach((label, labelIndex) => {
    const ticketIndex = tickets.findIndex((ticket) => ticket.id === label.id);
    if (ticketIndex < 0) return;
    const order = winners.indexOf(labelIndex);
    const kind = growKind[label.status];
    const turn = kind ? decidedTurn[kind]++ : 0;
    links.push({ ticket: ticketIndex, label: labelIndex, status: label.status,
      shipped: order < 0 ? 0 : state('shipped', 0.5 + order * 0.5, 0.4) * (1 - shippedGone), candidate: grouped, decided: decided[label.status],
      grow: { shipped: order < 0 ? 0 : state('shipped', 0.4 + order * 0.5, 0.6), candidate: state('group', 0.5 + labelIndex * 0.08, 0.6),
        decided: kind ? state(kind, 0.5 + turn * 0.1, 0.6) : 0 } });
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption,
    tickets: tickets.map((ticket, index) => ({ ...ticket, shown: index < shownTickets, decided: decided[ticket.status], enter: state('intro', 0.3 + index * 0.2, 0.4) })),
    labels: labels.map((label, index) => ({ ...label, shown: index < shownLabels, decided: decided[label.status], enter: state('intro', 1.5 + index * 0.16, 0.4) })),
    links, rows: trace.rows, report: trace.report, shipped: trace.shipped,
    results: { joined: decided.joined, conflict: decided.conflict, missing: decided.unlabeled, account: state('account', 0.5, 0.5) },
    shippedLine: state('shipped', 2.8, 0.4), practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const TICKET = { x: 28, y: 78, w: 222, h: 30, pitch: 38 };
export const LABEL = { x: 448, y: 78, w: 170, h: 24, pitch: 29 };
const PANEL_X = 650;
const COLOR = { joined: GREEN, used: GREEN, conflict: RED, unlabeled: AMBER, orphan: AMBER };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx, spec, index, row, first, second, from) {
  if (!row.shown) return;
  const y = spec.y + index * spec.pitch;
  const x = spec.x + from * (1 - ease(row.enter));          // a row slides in from its own side
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, spec.w, spec.h);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(x + 0.5, y + 0.5, spec.w - 1, spec.h - 1);
  if (row.decided > 0) {
    const alone = row.status === 'unlabeled' || row.status === 'orphan';
    const grow = alone ? ease(row.decided) : 1;               // the outline of a row with no partner grows out of its middle
    ctx.globalAlpha = alone ? 1 : row.decided;
    if (alone) ctx.setLineDash([4, 3]);
    ctx.strokeStyle = COLOR[row.status];
    ctx.lineWidth = 1.5;
    const w = (spec.w - 1) * grow;
    const h = (spec.h - 1) * grow;
    ctx.strokeRect(x + 0.5 + (spec.w - 1 - w) / 2, y + 0.5 + (spec.h - 1 - h) / 2, w, h);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  label(ctx, row.id, x + 8, y + spec.h / 2 + 4, INK, 12);
  label(ctx, first, x + 40, y + spec.h / 2 + 4, second);
}

export const ticketPoint = (index) => [TICKET.x + TICKET.w, TICKET.y + index * TICKET.pitch + TICKET.h / 2];
export const labelPoint = (index) => [LABEL.x, LABEL.y + index * LABEL.pitch + LABEL.h / 2];

// A line between a ticket and a label row, grown from one end (the ticket when fromTicket) by `grow`.
function stroke(ctx, link, color, alpha, width = 1.5, grow = 1, fromTicket = false) {
  if (alpha <= 0 || grow <= 0) return;
  const [x1, y1] = ticketPoint(link.ticket);
  const [x2, y2] = labelPoint(link.label);
  const [ax, ay, bx, by] = fromTicket ? [x1 + 2, y1, x2 - 2, y2] : [x2 - 2, y2, x1 + 2, y1];
  const q = ease(grow);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lerp(ax, bx, q), lerp(ay, by, q)); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'a join that says what became of every row', LEFT, 36, INK, 13);
  label(ctx, 'tickets', TICKET.x, TICKET.y - 10);
  label(ctx, 'label rows from the vendor', LABEL.x, LABEL.y - 10);

  for (const link of scene.links) {
    stroke(ctx, link, DIM, link.candidate * (1 - link.grow.decided) * 0.7, 1, link.grow.candidate);
    stroke(ctx, link, COLOR[link.status], 1, 1.5, link.grow.decided);
    stroke(ctx, link, AMBER, link.shipped, 1.5, link.grow.shipped, true);
  }
  scene.tickets.forEach((ticket, index) => box(ctx, TICKET, index, ticket, ticket.text, DIM, -24));
  scene.labels.forEach((row, index) => box(ctx, LABEL, index, row, row.label, INK, 24));

  const say = (alpha, text, x, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size);
    ctx.globalAlpha = 1;
  };
  const { report, results } = scene;
  const conflictIds = Object.keys(report.conflicts);
  const counts = (status) => scene.labels.filter((row) => row.status === status).length;
  say(results.joined, `joined: ${scene.rows.length} rows`, PANEL_X, 88, GREEN, 12);
  scene.rows.forEach(([id, , given], index) => say(results.joined, `${id}  ${given}`, PANEL_X, 108 + index * 18, INK));
  say(results.joined, `labeled twice, the same: ${report.agreeing.join(' ')}`, PANEL_X, 108 + scene.rows.length * 18 + 4, DIM);
  say(results.conflict, `labels disagree: ${conflictIds.join(' ')}`, PANEL_X, 200, RED);
  say(results.conflict, conflictIds.map((id) => report.conflicts[id].join(', ')).join('; '), PANEL_X + 12, 218, RED);
  say(results.missing, `no label for the ticket: ${report.unlabeled.join(' ')}`, PANEL_X, 244, AMBER);
  say(results.missing, `no ticket for the label: ${report.orphans.join(' ')}`, PANEL_X, 262, AMBER);
  say(results.account, `tickets: ${scene.rows.length} + ${report.unlabeled.length} + ${conflictIds.length} = ${scene.tickets.length}`, PANEL_X, 290, INK);
  say(results.account, `label rows: ${counts('used')} + ${counts('conflict')} + ${counts('orphan')} = ${scene.labels.length}`, PANEL_X, 308, INK);

  const shipped = scene.shipped.rows;
  const contested = shipped.filter(([id]) => conflictIds.includes(id)).map(([id, , given]) => `${id} as ${given}`);
  say(scene.shippedLine, `what shipped: ${shipped.length} rows, with ${contested.join(', ')} by its later row, and no report at all`, LEFT, 344, AMBER);
  const [joinedLine, aloneLine] = practiceLines(scene.practiceTrace);
  say(scene.practice, joinedLine, LEFT, 372, AMBER);
  say(scene.practice, aloneLine, LEFT, 392, AMBER);

  // The key.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = GREEN; ctx.beginPath(); ctx.moveTo(LEFT, 437); ctx.lineTo(LEFT + 18, 437); ctx.stroke();
  ctx.strokeStyle = RED; ctx.beginPath(); ctx.moveTo(300, 437); ctx.lineTo(318, 437); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.beginPath(); ctx.moveTo(LEFT, 461); ctx.lineTo(LEFT + 18, 461); ctx.stroke();
  ctx.setLineDash([4, 3]); ctx.strokeRect(300.5, 454.5, 17, 12); ctx.setLineDash([]);
  ctx.lineWidth = 1;
  label(ctx, 'joined', LEFT + 26, 441);
  label(ctx, 'labels that disagree: held back for a person', 326, 441);
  label(ctx, 'matched by what shipped', LEFT + 26, 465);
  label(ctx, 'no partner on the other side', 326, 465);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// The captions are written for one shape of join: one ticket labeled twice alike, one labeled twice differently, at
// least one labeled once, and at least two of each kind without a partner, the first of each being one id written two
// ways, which the practice joins. refuse() turns away, with the reason, any table that does not have it, and any the
// canvas has no room for.
const clean = (id) => id.trim().toLowerCase();
function refuse(trace) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { tickets, labels, rows, report } = trace;
  if (tickets.length > 6) fail(`${tickets.length} tickets: the ticket column has room for 6`);
  if (labels.length > 8) fail(`${labels.length} label rows: the label column has room for 8, above the line of what shipped`);
  const ids = [...tickets, ...labels].map((row) => row.id);
  // An id all of digits would also put itself first among the keys of the trace's objects in JavaScript, which keep
  // the order of the tickets.
  const odd = ids.find((id) => !/^[A-Za-z][A-Za-z0-9]{0,2}$/.test(id));
  if (odd !== undefined) fail(`the id ${JSON.stringify(odd)} is not a letter and up to two more letters or digits: a longer one crowds its row's text, and a space in it would not be seen`);
  const unprintable = [...tickets.map((row) => row.text), ...labels.map((row) => row.label)].find((text) => !/^[ -~]+$/.test(text));
  if (unprintable !== undefined) fail(`${JSON.stringify(unprintable)} is not printable ASCII`);
  const longText = tickets.find((row) => wide(row.text) > TICKET.w - 48);
  if (longText) fail(`the text of ticket ${longText.id} runs out of its row`);
  const longLabel = labels.find((row) => wide(row.label) > LABEL.w - 48);
  if (longLabel) fail(`the label ${longLabel.label} runs out of its row`);
  const rowsOf = (id) => labels.filter((row) => row.id === id).length;
  const conflictIds = Object.keys(report.conflicts);
  if (report.agreeing.length !== 1) fail(`${report.agreeing.length} tickets are labeled twice alike: the captions follow one`);
  if (rowsOf(report.agreeing[0]) !== 2) fail(`ticket ${report.agreeing[0]} has ${rowsOf(report.agreeing[0])} label rows that agree: the captions say two`);
  if (conflictIds.length !== 1) fail(`${conflictIds.length} tickets have labels that disagree: the captions follow one`);
  if (rowsOf(conflictIds[0]) !== 2) fail(`ticket ${conflictIds[0]} has ${rowsOf(conflictIds[0])} label rows that disagree: the captions say two`);
  if (rows.length - report.agreeing.length < 1) fail('no ticket is labeled once: the join step starts with one');
  const repeated = report.orphans.find((id) => rowsOf(id) > 1);
  if (repeated) fail(`the id ${repeated} has ${rowsOf(repeated)} label rows and no ticket: the grouping says only ${listed(twiceOf(trace))} have two rows`);
  if (report.unlabeled.length < 2) fail('fewer than two tickets have no label: the practice line names those still without one');
  if (report.orphans.length < 2) fail('fewer than two label rows have no ticket: the practice line names those still without one');
  const [ticket] = report.unlabeled;
  const [orphan] = report.orphans;
  if (clean(orphan) !== clean(ticket)) fail(`${orphan}, first of the ids without a ticket, is not ticket ${ticket}, first without a label, written another way: the captions put the two next to each other, and the practice joins them`);
  // That pair has one id that is not lowercase; any other would change when cleaned, and the practice line would list
  // it another way.
  const messy = ids.filter((id) => id !== clean(id));
  if (messy.length > 1) fail(`${messy.length} of the ids written are not lowercase: the practice says only ${orphan} and ${ticket} meet once the ids are cleaned`);
  const disagree = report.conflicts[conflictIds[0]].join(', ');
  if (PANEL_X + 12 + wide(disagree) > W - 6) fail(`the labels ${disagree} run off the canvas`);
  // Nothing else needs a check of its own. The limits above leave at most 3 ids in each list of rows without a
  // partner, ids of at most 3 characters and labels of at most 18, so those lists, the line of what shipped and the
  // practice lines stay on the canvas, and no caption reads faster than the accounting's 47.8 characters a second,
  // the conflict's reaching 47.5 with labels of 15 and 18 characters; the tests build every shape of table the limits
  // allow to show it.
}
