// The lesson's animation, without a DOM: the same merged_shipped, merged, and
// disagreements as solution.py (and the practice answer's training_table), run
// on the same labels (python/fixtures/labels.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. The same model draws the further inputs of
// python/fixtures/alternate-inputs.json, and refuses any labels whose steps it
// cannot tell truthfully or whose picture it cannot hold.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const has = (labels, ticket) => Object.hasOwn(labels, ticket);

// merged_shipped from solution.py: where both have a label, the later dictionary wins.
export const mergedShipped = (gold, teacher) => ({ ...gold, ...teacher });

// merged from solution.py: the teacher's labels first, the gold labels written over them, each with its source.
export function merged(gold, teacher) {
  const labels = {};
  for (const [ticket, label] of Object.entries(teacher)) labels[ticket] = [label, 'teacher'];
  for (const [ticket, label] of Object.entries(gold)) labels[ticket] = [label, 'gold'];
  return labels;
}

// disagreements from solution.py: the tickets that both labeled, and labeled differently.
export function disagreements(gold, teacher) {
  const found = [];
  for (const [ticket, label] of Object.entries(gold)) {
    if (has(teacher, ticket) && teacher[ticket] !== label) found.push([ticket, label, teacher[ticket]]);
  }
  return found;
}

// training_table from practice_answer.py: the merge without the tickets that are held out.
export function trainingTable(gold, teacher, heldOut) {
  const table = {};
  for (const [ticket, entry] of Object.entries(merged(gold, teacher))) {
    if (heldOut.includes(ticket)) continue;
    table[ticket] = entry;
  }
  return table;
}

// ------------------------------------------------------------------ limits

// The figure draws any two sets of labels and tickets held out whose steps stay true and whose picture fits: a row for
// every ticket, two gold labels or more that the teacher's replace as shipped, tickets held out and a training table
// that the steps name, and lines that stay on the canvas. buildTrace refuses every other input with the first limit it
// breaks, in words that say what would go wrong.
export const PREFIX = 'these labels cannot be drawn truthfully: ';
export const FIELDS = ['teacher', 'gold', 'heldOut'];
export const MOST_ID = 10;          // an id is written from 28 px, and 10 characters end at 91 px, before the teacher's column at 96
export const MOST_LABEL = 14;       // a label is written in the middle of its box of 96 px, and 14 characters take 88.2 px of it
export const MOST_TICKETS = 11;     // a twelfth row would end at 376 px, below the line of the counts and its bar at 370
export const MOST_LINE = 133;       // a line of 133 characters written from 28 px ends at 865.9 px, within the canvas less its margin, 872
export const PACE = 60;             // characters a second that a caption can be read at
// With the rule the gold labels are written 0.5 s apart from 0.5 s into the step, each in 0.25 s, as sceneAt writes
// them, and the count that says all of them are in the table comes in at 3.3 s.
export const GOLD_FROM = 0.5, GOLD_PACE = 0.5, WRITING = 0.25, COUNTED_AT = 3.3;
const ID = /^[a-z][a-z0-9]*$/;
const LABEL = /^[A-Za-z0-9_-]+$/;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const isId = (id) => typeof id === 'string' && id.length <= MOST_ID && ID.test(id);

// The ids of a set of labels are checked before its labels, so that JavaScript, which puts a key of digits alone first,
// and Python, which keeps the order of the file, refuse the same set for the same reason.
function refuseLabels(labels, whose) {
  if (!isRecord(labels)) cannotDraw(`${whose} are ${shown(labels)}: the label of each ticket, by its id`);
  for (const id of Object.keys(labels)) {
    if (!isId(id)) {
      cannotDraw(`${whose} name the ticket ${shown(id)}: an id of 1 to ${MOST_ID} lowercase letters and digits that begins with a letter, as an id is written in the ${X_TEACHER - LEFT} px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString`);
    }
  }
  for (const [id, text] of Object.entries(labels)) {
    if (!(typeof text === 'string' && text.length <= MOST_LABEL && LABEL.test(text))) {
      cannotDraw(`${whose} give ${id} the label ${shown(text)}: 1 to ${MOST_LABEL} letters, digits, underscores and hyphens, as a label is written in the middle of its box of ${PILL} px`);
    }
  }
}

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  refuseLabels(data.teacher, "the teacher's labels");
  refuseLabels(data.gold, 'the gold labels');
  const { heldOut } = data;
  if (!Array.isArray(heldOut)) cannotDraw(`the tickets held out are ${shown(heldOut)}: a list of ids`);
  heldOut.forEach((id, index) => {
    if (!(typeof id === 'string' && (Object.hasOwn(data.teacher, id) || Object.hasOwn(data.gold, id)))) {
      cannotDraw(`ticket ${index + 1} held out is ${shown(id)}: a ticket that has a label, as its row is marked and the step says it stays out of the training table`);
    }
    if (heldOut.indexOf(id) < index) cannotDraw(`the ticket ${id} is held out twice: once, as the step names each ticket held out`);
  });
}

function refuseTrace(trace) {
  const { tickets, gold, differ, practice } = trace;
  if (tickets.length > MOST_TICKETS) {
    cannotDraw(`there are ${tickets.length} tickets: at most ${MOST_TICKETS}, as a row is drawn for each, and row ${MOST_TICKETS + 1} would end at ${ROW_Y + MOST_TICKETS * ROW_STEP + ROW_H} px, below the line of the counts at 370`);
  }
  const lastGold = GOLD_FROM + (gold.count - 1) * GOLD_PACE + WRITING;
  if (lastGold > COUNTED_AT) {
    cannotDraw(`there are ${gold.count} gold labels: with the rule the last would be written ${lastGold} s into its step, after the count that says all of them are in the table, at ${COUNTED_AT} s`);
  }
  const replaced = tickets.filter((ticket) => ticket.replaced).map((ticket) => ticket.id);
  if (replaced.length < 2) {
    cannotDraw(`the teacher's labels replace ${replaced.length ? `the gold label of ${replaced[0]} alone` : 'no gold label'} as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections`);
  }
  if (practice.heldOut.length < 2) cannotDraw(`${practice.heldOut.length ? `only ${practice.heldOut[0]} is` : 'no ticket is'} held out: two or more, as the step says the tickets held out stay out of the training table`);
  if (practice.tickets < 2) cannotDraw(`the training table has ${practice.tickets === 1 ? 'one ticket' : 'no tickets'}: two or more, as the step counts its tickets`);
  const lines = [['disagreements', `both labeled ${trace.both} tickets, and disagree on ${differ.length}: ${differ.map((entry) => `${entry.id} (gold ${entry.gold}, the teacher ${entry.teacher})`).join(', ')}`],
    ['practice', `practice: ${and(practice.heldOut)} are held out for evaluation, and the training table has ${practice.tickets} tickets`]];
  for (const [what, line] of lines) {
    if (line.length > MOST_LINE) {
      cannotDraw(`the line of the ${what} has ${line.length} characters: at most ${MOST_LINE}, as it is written from ${LEFT} px and would end at ${(LEFT + line.length * 6.3).toFixed(1)} px, past ${W - LEFT}`);
    }
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) cannotDraw(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  refusePace(buildTimeline(trace));
  return trace;
}

function traceOf(data) {
  const { gold, teacher, heldOut } = data;
  const shipped = mergedShipped(gold, teacher);
  const labels = merged(gold, teacher);
  const table = Object.values(trainingTable(gold, teacher, heldOut));
  const golden = Object.entries(gold);
  return {
    tickets: Object.keys(labels).sort().map((id) => ({ id, teacher: teacher[id] ?? null, gold: gold[id] ?? null, shipped: shipped[id], rule: labels[id][0],
      source: labels[id][1], replaced: has(gold, id) && shipped[id] !== gold[id] })),
    gold: { count: golden.length, shipped: golden.filter(([id, label]) => shipped[id] === label).length,
      rule: golden.filter(([id, label]) => labels[id][0] === label && labels[id][1] === 'gold').length },
    both: golden.filter(([id]) => has(teacher, id)).length,
    differ: disagreements(gold, teacher).map(([id, ours, theirs]) => ({ id, gold: ours, teacher: theirs })),
    practice: { heldOut: [...heldOut].sort(), tickets: table.length, gold: table.filter(([, source]) => source === 'gold').length,
      teacher: table.filter(([, source]) => source === 'teacher').length },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two sets of labels, the
// shipped merge in its two passes, what is left of the gold labels, the rule
// in its two passes, the disagreements, and the practice variation.
const DURATION = { intro: 4.2, shippedGold: 4.2, shippedTeacher: 4.6, shippedCount: 4.0, ruleTeacher: 4.2, ruleGold: 4.4, differ: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, gold, both, differ, practice } = trace;
  const byTeacher = tickets.filter((ticket) => ticket.teacher !== null).length;
  const goldOnly = tickets.filter((ticket) => ticket.teacher === null).length;
  const replaced = tickets.filter((ticket) => ticket.replaced).map((ticket) => ticket.id);
  push('intro', `The teacher labeled ${byTeacher} tickets, and people labeled ${gold.count} by hand. Both labeled ${both} of them, and ${goldOnly === 1 ? 'one ticket has' : `${goldOnly} tickets have`} a gold label only.`);
  push('shippedGold', `As shipped, the merge starts from the gold labels: ${gold.count} tickets have one.`);
  push('shippedTeacher', `Then the teacher's labels are written over them. Where both have a label the later one wins, so ${and(replaced)} lose the label that a person gave them.`);
  push('shippedCount', `${gold.shipped} of ${gold.count} gold labels are left in the table. The other ${gold.count - gold.shipped} were corrections of the teacher.`);
  push('ruleTeacher', "With the rule, the teacher's labels go in first, each with its source.");
  push('ruleGold', `Then the gold labels are written over them, so a ticket that a person labeled keeps that label. ${gold.rule} of ${gold.count} gold labels are in the table.`);
  push('differ', `Where both labeled, they disagree on ${differ.length} of ${both} tickets: ${and(differ.map((entry) => entry.id))}. That list is a first check of the teacher as well.`);
  push('practice', `Practice variation: ${and(practice.heldOut)} are held out for evaluation, so they stay out of the training table, which has ${practice.tickets} tickets.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// A label flies along its row from the column it is read from to the merged column, and lands just as it is written.
export const FLY = 0.55;

// The drawable state at `elapsed` seconds: for every ticket which of its
// labels are on show in each column, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // A label is written when its turn comes in the dictionary it is read from.
  const turn = { gold: Object.keys(data.gold), teacher: Object.keys(data.teacher) };
  const written = (kind, from, pace, source, id) => (turn[source].includes(id) ? state(kind, from + turn[source].indexOf(id) * pace, 0.25) : 0);
  const flown = (kind, from, pace, source, id) => (turn[source].includes(id) ? state(kind, from + turn[source].indexOf(id) * pace + 0.25 - FLY, FLY) : 0);
  const rows = trace.tickets.map((ticket, index) => ({ ...ticket,
    shown: state('intro', 0.4 + index * 0.25, 0.25),
    shippedGold: written('shippedGold', 0.5, 0.45, 'gold', ticket.id),
    shippedTeacher: written('shippedTeacher', 0.4, 0.3, 'teacher', ticket.id),
    ruleTeacher: written('ruleTeacher', 0.4, 0.3, 'teacher', ticket.id),
    ruleGold: written('ruleGold', 0.5, 0.5, 'gold', ticket.id),
    fly: { shippedGold: flown('shippedGold', 0.5, 0.45, 'gold', ticket.id), shippedTeacher: flown('shippedTeacher', 0.4, 0.3, 'teacher', ticket.id),
      ruleTeacher: flown('ruleTeacher', 0.4, 0.3, 'teacher', ticket.id), ruleGold: flown('ruleGold', 0.5, 0.5, 'gold', ticket.id) },
    held: trace.practice.heldOut.includes(ticket.id) ? state('practice', 0.5, 0.5) : 0 }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, gold: trace.gold, both: trace.both, differ: trace.differ, practice: trace.practice,
    headers: state('intro', 0.1, 0.3),
    shippedHeader: state('shippedGold', 0.1, 0.3),
    shippedCount: state('shippedCount', 0.5, 0.5),
    shippedBar: state('shippedCount', 0.8, 0.9),
    ruleBar: state('ruleGold', 3.5, 0.8),
    ruleHeader: state('ruleTeacher', 0.1, 0.3),
    ruleCount: state('ruleGold', 3.3, 0.4),
    differing: state('differ', 0.5, 0.5),
    practiceLine: state('practice', 1.4, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TEACHER = '#b78cff', GOLD = '#5fd4d0', HELD = '#d98ec2';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X_TEACHER = 96, X_GOLD = 206, X_SHIPPED = 364, X_RULE = 494, X_SOURCE = 606, X_NOTE = 672, PILL = 96, ROW_Y = 72, ROW_STEP = 26, ROW_H = 18;
export const COUNT_BAR = { x: 640, per: 20 };          // the gold labels in a table, as a bar: 20 px a label

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One label in a box: an outline for a label of the teacher, and a filled box for a gold one.
function pill(ctx, x, y, text, source, alpha, edge = null) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  if (source === 'gold') {
    ctx.fillStyle = GOLD;
    ctx.fillRect(x, y, PILL, ROW_H);
  } else {
    ctx.fillStyle = BG;
    ctx.fillRect(x, y, PILL, ROW_H);
    ctx.strokeStyle = TEACHER;
    ctx.strokeRect(x + 0.5, y + 0.5, PILL - 1, ROW_H - 1);
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, PILL + 4, ROW_H + 4);
    ctx.lineWidth = 1;
  }
  label(ctx, text, x + PILL / 2, y + 13, source === 'gold' ? BG : INK, 10.5, 'center');
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { rows, gold, both, differ, practice } = scene;
  label(ctx, 'two sets of labels, and which one wins where both have one', LEFT, 30, INK, 13);
  say(scene.headers, 'ticket', LEFT, 60, DIM);
  say(scene.headers, 'the teacher', X_TEACHER, 60, DIM);
  say(scene.headers, 'gold', X_GOLD, 60, DIM);
  say(scene.shippedHeader, 'as shipped', X_SHIPPED, 60, AMBER);
  say(scene.ruleHeader, 'with the rule', X_RULE, 60, GREEN);
  say(scene.ruleHeader, 'source', X_SOURCE, 60, DIM);

  const flying = [];
  // A label in a merged column: on its way along its row while it flies, and at rest once it has been written.
  const merged = (x, y, text, source, alpha, fly, from, edge = null) => {
    if (fly > 0 && fly < 1) flying.push([lerp(from, x, ease(fly)), y, text, source]);
    else pill(ctx, x, y, text, source, alpha, edge);
  };
  rows.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP;
    const slide = 24 * (1 - ease(row.shown));
    say(row.shown, row.id, LEFT - slide, y + 13, INK);
    if (row.teacher !== null) pill(ctx, X_TEACHER - slide, y, row.teacher, 'teacher', row.shown);
    if (row.gold !== null) pill(ctx, X_GOLD - slide, y, row.gold, 'gold', row.shown);
    if (row.teacher !== null && row.gold !== null && row.teacher !== row.gold) say(scene.differing, 'differ', (X_GOLD + PILL + X_SHIPPED) / 2, y + 13, INK, 10.5, 'center');
    // As shipped: the gold label first, and then the teacher's label over it.
    if (row.gold !== null) merged(X_SHIPPED, y, row.gold, 'gold', row.shippedGold * (1 - (row.teacher !== null ? row.shippedTeacher : 0)), row.fly.shippedGold, X_GOLD);
    if (row.teacher !== null) merged(X_SHIPPED, y, row.teacher, 'teacher', row.shippedTeacher, row.fly.shippedTeacher, X_TEACHER, row.replaced ? RED : null);
    if (row.replaced) say(row.shippedTeacher, 'the gold label was replaced', X_NOTE, y + 13, RED);
    // With the rule: the teacher's label first, and then the gold label over it.
    if (row.teacher !== null) merged(X_RULE, y, row.teacher, 'teacher', row.ruleTeacher * (1 - (row.gold !== null ? row.ruleGold : 0)), row.fly.ruleTeacher, X_TEACHER);
    if (row.gold !== null) merged(X_RULE, y, row.gold, 'gold', row.ruleGold, row.fly.ruleGold, X_GOLD);
    const sourced = row.gold !== null ? row.ruleGold : 0;
    if (row.teacher !== null) say(row.ruleTeacher * (1 - sourced), 'teacher', X_SOURCE, y + 13, TEACHER);
    say(sourced, 'gold', X_SOURCE, y + 13, GOLD);
    // The practice variation: a ticket that is held out for evaluation.
    if (row.held > 0) {
      ctx.fillStyle = HELD;
      ctx.fillRect(LEFT - 12, y - 2, 3, (ROW_H + 4) * ease(row.held));      // the mark grows down the ticket's row
    }
  });
  // The labels in flight, over everything at rest: a later pass lands on top of an earlier one.
  for (const [x, y, text, source] of flying) pill(ctx, x, y, text, source, 1);

  say(scene.shippedCount, `as shipped, ${gold.shipped} of ${gold.count} gold labels are in the table: the teacher's label replaced the other ${gold.count - gold.shipped}`, LEFT, 378, RED);
  say(scene.ruleCount, `with the rule, ${gold.rule} of ${gold.count} gold labels are in the table, and every label has its source`, LEFT, 396, GREEN);
  // The gold labels each table keeps, as a bar: as shipped the replaced ones are red at its end.
  if (scene.shippedBar > 0) {
    const grow = ease(scene.shippedBar);
    ctx.fillStyle = GOLD; ctx.fillRect(COUNT_BAR.x, 370, gold.shipped * COUNT_BAR.per * grow, 8);
    ctx.fillStyle = RED; ctx.fillRect(COUNT_BAR.x + gold.shipped * COUNT_BAR.per * grow, 370, (gold.count - gold.shipped) * COUNT_BAR.per * grow, 8);
  }
  if (scene.ruleBar > 0) { ctx.fillStyle = GOLD; ctx.fillRect(COUNT_BAR.x, 388, gold.rule * COUNT_BAR.per * ease(scene.ruleBar), 8); }
  say(scene.differing, `both labeled ${both} tickets, and disagree on ${differ.length}: ${differ.map((entry) => `${entry.id} (gold ${entry.gold}, the teacher ${entry.teacher})`).join(', ')}`, LEFT, 414, INK);
  say(scene.practiceLine, `practice: ${and(practice.heldOut)} are held out for evaluation, and the training table has ${practice.tickets} tickets`, LEFT, 432, AMBER);

  // The key.
  ctx.fillStyle = BG; ctx.fillRect(LEFT, 452, 30, 14);
  ctx.strokeStyle = TEACHER; ctx.strokeRect(LEFT + 0.5, 452.5, 29, 13);
  label(ctx, "a label of the teacher", LEFT + 38, 463);
  ctx.fillStyle = GOLD; ctx.fillRect(238, 452, 30, 14);
  label(ctx, 'a gold label', 276, 463);
  ctx.fillStyle = HELD; ctx.fillRect(400, 451, 3, 16);
  label(ctx, 'held out for evaluation (practice)', 412, 463);
  ctx.globalAlpha = 1;
}
