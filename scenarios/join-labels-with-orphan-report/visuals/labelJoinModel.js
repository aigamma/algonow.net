// The lesson's animation, without a DOM: the same join_with_report and
// join_silently as solution.py (and the practice answer's
// join_with_clean_ids), run on the same six tickets and eight label rows
// (python/fixtures/tables.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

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
  return {
    tickets: tickets.map(([id, text]) => ({ id, text, status: joined.has(id) ? 'joined' : (inConflict(id) ? 'conflict' : 'unlabeled') })),
    labels: labels.map(([id, label]) => ({ id, label, status: joined.has(id) ? 'used' : (inConflict(id) ? 'conflict' : 'orphan') })),
    rows,
    report,
    shipped: { rows: shipped, winners },
    practice: { rows: practice.rows, report: practice.report },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two tables, what shipped,
// the label rows grouped by id, the joined tickets, the conflict, the rows
// with no partner, the accounting, and the practice variation.
const DURATION = { intro: 3.4, shipped: 4.0, group: 3.2, join: 3.4, conflict: 3.2, missing: 3.4, account: 3.2, practice: 3.4 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const count = (items, status) => items.filter((item) => item.status === status).length;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, labels, rows, report } = trace;
  const conflictIds = Object.keys(report.conflicts);
  const once = rows.map(([id]) => id).filter((id) => !report.agreeing.includes(id));
  const shippedConflict = trace.shipped.rows.find(([id]) => conflictIds.includes(id));
  const twice = [...report.agreeing, ...conflictIds];
  push('intro', `${tickets.length} tickets on the left, and ${labels.length} label rows from the vendor on the right. A label row points at a ticket by its id.`);
  push('shipped', `What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined ${trace.shipped.rows.length} tickets, ${shippedConflict[0]} with the label ${shippedConflict[2]}, and said nothing else.`);
  push('group', `Now group the label rows by id first. ${listed(twice)} have two rows each. ${listed(report.orphans)} point at no ticket.`);
  push('join', `${listed(once)} have one label each and are joined. The two labels of ${listed(report.agreeing)} agree, so it is joined once.`);
  push('conflict', `The two labels of ${conflictIds[0]} disagree: ${listed(report.conflicts[conflictIds[0]])}. It is held back for a person to decide, and not joined by the order of the file.`);
  push('missing', `${listed(report.unlabeled)} have no label. ${listed(report.orphans)} have no ticket. The report lists all ${report.unlabeled.length + report.orphans.length}, which puts ${report.unlabeled[0]} next to ${report.orphans[0]}.`);
  push('account', `Every row is accounted for. ${rows.length} joined, ${report.unlabeled.length} without a label and ${conflictIds.length} in conflict make ${tickets.length} tickets. ${count(labels, 'used')} used, ${count(labels, 'conflict')} in conflict and ${count(labels, 'orphan')} without a ticket make ${labels.length} label rows.`);
  push('practice', `Practice variation: strip and lowercase every id before joining. ${report.orphans[0]} then joins ${report.unlabeled[0]}, and ${trace.practice.rows.length} rows are joined.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  const links = [];
  labels.forEach((label, labelIndex) => {
    const ticketIndex = tickets.findIndex((ticket) => ticket.id === label.id);
    if (ticketIndex < 0) return;
    const order = winners.indexOf(labelIndex);
    links.push({ ticket: ticketIndex, label: labelIndex, status: label.status,
      shipped: order < 0 ? 0 : state('shipped', 0.5 + order * 0.5, 0.4) * (1 - shippedGone), candidate: grouped, decided: decided[label.status] });
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption,
    tickets: tickets.map((ticket, index) => ({ ...ticket, shown: index < shownTickets, decided: decided[ticket.status] })),
    labels: labels.map((label, index) => ({ ...label, shown: index < shownLabels, decided: decided[label.status] })),
    links, rows: trace.rows, report: trace.report, shipped: trace.shipped,
    results: { joined: decided.joined, conflict: decided.conflict, missing: decided.unlabeled, account: state('account', 0.5, 0.5) },
    shippedLine: state('shipped', 2.8, 0.4), practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const TICKET = { x: 28, y: 78, w: 222, h: 30, pitch: 38 };
const LABEL = { x: 448, y: 78, w: 170, h: 24, pitch: 29 };
const PANEL_X = 650;
const COLOR = { joined: GREEN, used: GREEN, conflict: RED, unlabeled: AMBER, orphan: AMBER };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx, spec, index, row, first, second) {
  if (!row.shown) return;
  const y = spec.y + index * spec.pitch;
  ctx.fillStyle = CELL;
  ctx.fillRect(spec.x, y, spec.w, spec.h);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(spec.x + 0.5, y + 0.5, spec.w - 1, spec.h - 1);
  if (row.decided > 0) {
    const alone = row.status === 'unlabeled' || row.status === 'orphan';
    ctx.globalAlpha = row.decided;
    if (alone) ctx.setLineDash([4, 3]);
    ctx.strokeStyle = COLOR[row.status];
    ctx.lineWidth = 1.5;
    ctx.strokeRect(spec.x + 0.5, y + 0.5, spec.w - 1, spec.h - 1);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  label(ctx, row.id, spec.x + 8, y + spec.h / 2 + 4, INK, 12);
  label(ctx, first, spec.x + 40, y + spec.h / 2 + 4, second);
}

const ticketPoint = (index) => [TICKET.x + TICKET.w, TICKET.y + index * TICKET.pitch + TICKET.h / 2];
const labelPoint = (index) => [LABEL.x, LABEL.y + index * LABEL.pitch + LABEL.h / 2];

function stroke(ctx, link, color, alpha, width = 1.5) {
  if (alpha <= 0) return;
  const [x1, y1] = ticketPoint(link.ticket);
  const [x2, y2] = labelPoint(link.label);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1 + 2, y1); ctx.lineTo(x2 - 2, y2); ctx.stroke();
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
    stroke(ctx, link, DIM, link.candidate * (1 - link.decided) * 0.7, 1);
    stroke(ctx, link, COLOR[link.status], link.decided);
    stroke(ctx, link, AMBER, link.shipped);
  }
  scene.tickets.forEach((ticket, index) => box(ctx, TICKET, index, ticket, ticket.text, DIM));
  scene.labels.forEach((row, index) => box(ctx, LABEL, index, row, row.label, INK));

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
  const practice = scene.practiceTrace;
  say(scene.practice, `practice: with the ids stripped and lowercased first, ${practice.rows.length} rows are joined: ${practice.rows.map(([id]) => id).join(' ')}`, LEFT, 372, AMBER);
  say(scene.practice, `only ${practice.report.unlabeled.join(' ')} has no label then, and only ${practice.report.orphans.join(' ')} has no ticket`, LEFT, 392, AMBER);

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
