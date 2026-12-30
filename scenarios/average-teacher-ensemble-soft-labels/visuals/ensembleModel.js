// The lesson's animation, without a DOM: the same average_rows, top_label, and
// vote as solution.py (with the practice answer's weights), run on the same
// six tickets (python/fixtures/tickets.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure plays further sets of tickets
// (python/fixtures/alternate-inputs.json), each traced by the same functions,
// and refuse() turns away any input the captions could not state truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const f2 = (x) => x.toFixed(2);
const spaced = (row) => row.map(f2).join(' ');
const sumOf = (values) => values.reduce((total, value) => total + value, 0);

// average_rows from solution.py; with weights, the practice answer's version.
export function averageRows(rows, weights = null) {
  if (!rows.length) throw new Error('no rows to average');
  for (const row of rows) {
    if (Math.abs(sumOf(row) - 1) > 1e-6) throw new Error(`a row must sum to 1, got ${f2(sumOf(row))}`);
  }
  const width = rows[0].length;
  rows.forEach((row, index) => {
    if (row.length !== width) throw new Error(`zip() argument ${index + 1} is ${row.length < width ? 'shorter' : 'longer'} than argument 1`);
  });
  const weightList = weights === null ? rows.map(() => 1) : weights;
  if (weightList.length !== rows.length) throw new Error(`zip() argument 2 is ${weightList.length < rows.length ? 'shorter' : 'longer'} than argument 1`);
  const total = sumOf(weightList);
  if (total <= 0) throw new Error(`weights must sum to more than 0, got ${total}`);
  const averaged = [];
  for (let column = 0; column < width; column += 1) {      // one column per class, as zip(*rows) hands them out
    let weightedSum = 0;
    for (let row = 0; row < rows.length; row += 1) weightedSum += rows[row][column] * weightList[row];
    averaged.push(weightedSum / total);
  }
  return averaged;
}

// top_label from solution.py: the earliest label wins a tie.
export const topLabel = (row, labels) => labels[row.indexOf(Math.max(...row))];

// vote from solution.py: the label named most often; the earliest label wins a tie.
export function vote(rows, labels) {
  const votes = rows.map((row) => topLabel(row, labels));
  const count = (label) => votes.filter((candidate) => candidate === label).length;
  return labels.reduce((best, label) => (count(label) > count(best) ? label : best));
}

export function buildTrace(data) {
  const { labels, teachers, weights } = data;
  const right = { vote: 0, average: 0, weighted: 0 };
  for (const name of teachers) right[name] = 0;
  const tickets = data.tickets.map((ticket) => {
    const rows = ticket.teachers;
    const tops = rows.map((row) => topLabel(row, labels));
    const averaged = averageRows(rows);
    const weighted = averageRows(rows, weights);
    const record = { id: ticket.id, gold: ticket.gold, rows, tops, vote: vote(rows, labels),
      averaged: averaged.map(six), top: topLabel(averaged, labels), weighted: weighted.map(six), weightedTop: topLabel(weighted, labels) };
    teachers.forEach((name, index) => { right[name] += tops[index] === ticket.gold ? 1 : 0; });
    right.vote += record.vote === ticket.gold ? 1 : 0;
    right.average += record.top === ticket.gold ? 1 : 0;
    right.weighted += record.weightedTop === ticket.gold ? 1 : 0;
    return record;
  });
  return { labels, teachers, weights, tickets, right };
}

// How a ticket's teachers stand against its gold label: everyone right, one
// teacher wrong alone, the wrong ones split between labels (one label each, so
// a vote falls to the earliest), several wrong on one label but the average
// still right, or several wrong and the average wrong with them.
export function ticketKind(ticket) {
  const wrong = ticket.tops.filter((label) => label !== ticket.gold);
  if (wrong.length === 0) return 'agree';
  if (wrong.length === 1) return 'alone';
  if (new Set(wrong).size > 1) return 'split';
  return ticket.top === ticket.gold ? 'rescued' : 'shared';
}

// The ticket where the teacher that shipped is right and rescues the average, and the one where it is wrong alone:
// the two the practice follows when that teacher's weight goes up.
export const helpedTicket = (trace) => trace.tickets.find((ticket) => ticketKind(ticket) === 'rescued' && ticket.tops[0] === ticket.gold);
export const hurtTicket = (trace) => trace.tickets.find((ticket) => ticketKind(ticket) === 'alone' && ticket.tops[0] !== ticket.gold);

// What the captions can state truthfully and the canvas has room for. The limits on names leave room for a
// monospace wider than the 0.6 em the layout is measured in, as Apple's are.
function refuse(trace) {
  const { labels, teachers, weights, tickets, right } = trace;
  if (labels.length !== 3) throw new Error(`${labels.length} labels; each row has room for three cells`);
  if (teachers.length !== 3) throw new Error(`${teachers.length} teachers; the vote line names three top labels`);
  if (tickets.length < 2 || tickets.length > 6) throw new Error(`${tickets.length} tickets; the results have room for two to six lines above the key`);
  for (const label of labels) if (label.length > 9) throw new Error(`the label ${label} would crowd the next column of the results`);
  for (const name of teachers) if (name.length > 6) throw new Error(`teacher ${name} would run past the left of its row`);
  if (!(weights[0] > 1) || weights.slice(1).some((weight) => weight !== 1)) {
    throw new Error(`weights ${weights.join(', ')}; the practice says teacher ${teachers[0]} counts ${weights[0]} times as much as each other teacher`);
  }
  if (6.3 * `practice: weights ${weights.join(' ')}`.length > 162) throw new Error(`the weights ${weights.join(' ')} would crowd their score`);
  const oneTop = (row) => row.filter((value) => value === Math.max(...row)).length === 1;
  tickets.forEach((ticket, index) => {
    if (ticket.id.length > 5) throw new Error(`the ticket ${ticket.id} would crowd its gold label`);
    ticket.rows.forEach((row, r) => { if (!oneTop(row)) throw new Error(`${ticket.id}: teacher ${teachers[r]}'s row ties at its top; its verdict names one label`); });
    const printed = f2(ticket.averaged[labels.indexOf(ticket.top)]);
    if (ticket.averaged.filter((value) => f2(value) === printed).length > 1) throw new Error(`${ticket.id}: the average prints ${printed} for two labels; the caption names one top`);
    const kind = ticketKind(ticket);
    const wrong = teachers.filter((name, r) => ticket.tops[r] !== ticket.gold);
    if (index === 0 && kind !== 'agree') throw new Error(`${ticket.id} comes first; its caption says every teacher and the average say one label`);
    if (kind === 'alone' && ticket.top !== ticket.gold) throw new Error(`${ticket.id}: teacher ${wrong[0]}'s mistake is not outvoted; the caption says a mistake only one teacher makes is outvoted`);
    if (wrong.length === teachers.length) throw new Error(`every teacher is wrong on ${ticket.id}; the captions have no words for it`);
    const said = ticket.tops[teachers.indexOf(wrong[0])];
    const given = (name, label) => ticket.rows[teachers.indexOf(name)][labels.indexOf(label)];
    if (kind === 'rescued') {
      for (const name of wrong) if (given(name, said) > 0.6) throw new Error(`${ticket.id}: teacher ${name} gives ${said} ${f2(given(name, said))}; the caption says it leans`);
      const sure = teachers.find((name, r) => ticket.tops[r] === ticket.gold);
      if (given(sure, ticket.gold) < 0.75) throw new Error(`${ticket.id}: teacher ${sure} gives ${ticket.gold} ${f2(given(sure, ticket.gold))}; the caption says it is sure`);
    }
    if (kind === 'shared') {
      if (ticket.top !== said) throw new Error(`${ticket.id}: the average says ${ticket.top}, not ${said}; the caption says the mistake the teachers share survives`);
      for (const name of wrong) if (given(name, said) < 0.7) throw new Error(`${ticket.id}: teacher ${name} gives ${said} ${f2(given(name, said))}; the caption says it is sure`);
    }
  });
  if (!(right.average > right.vote && teachers.every((name) => right.average > right[name]))) throw new Error(`the averaged rows score ${right.average}, not the most; the tally draws them green`);
  if (right.weighted !== right.average) throw new Error(`the weights take the averaged rows from ${right.average} to ${right.weighted}; the practice says still`);
  for (const ticket of [helpedTicket(trace), hurtTicket(trace)]) {
    if (!ticket) continue;
    const column = labels.indexOf(ticket.gold);
    if (f2(ticket.averaged[column]) === f2(ticket.weighted[column])) throw new Error(`${ticket.id} prints ${f2(ticket.averaged[column])} before and after the weights; the practice says it moves`);
  }
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first ticket walks its
// three columns slowly, because that walk is the Python being taught; the
// others sweep them quickly and dwell on what the average decides.
const INTRO = 3.2;
const SWEEP_AT = 0.5;            // inside a ticket beat: the first column is averaged
const SLOW_COLUMN = 0.8;         // the first ticket: one column
const FAST_COLUMN = 0.3;         // every later ticket: one column
const VERDICT_GAP = 0.1;         // after the last column: who says what
const VERDICT_RAMP = 0.3;
const TABLE_GAP = 0.3;           // then the ticket's line in the results
const DURATION = { first: 4.2, agree: 2.6, alone: 3.0, split: 4.2, rescued: 4.2, shared: 4.0 };
const TALLY = 3.4;
const PRACTICE = 3.6;

const nameList = (names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

function ticketCaption(trace, ticket, first, firstAlone) {
  const { labels, teachers } = trace;
  const kind = ticketKind(ticket);
  const wrong = teachers.filter((name, index) => ticket.tops[index] !== ticket.gold);
  const head = `${ticket.id}, gold ${ticket.gold}.`;
  if (first) {
    const walk = labels.map((label, column) => `${label} ${ticket.rows.map((row) => f2(row[column])).join(', ')} gives ${f2(ticket.averaged[column])}`);
    return `${head} Walk the columns, one class at a time: ${walk.join('; ')}. Every teacher and the average say ${ticket.top}.`;
  }
  if (kind === 'agree') return `${head} Everyone agrees, and the average is ${spaced(ticket.averaged)}.`;
  if (kind === 'alone') {
    const index = teachers.indexOf(wrong[0]);
    return `${head} Teacher ${wrong[0]} says ${ticket.tops[index]}, alone. The average is ${spaced(ticket.averaged)}: ${ticket.top}.${firstAlone ? ' A mistake only one teacher makes is outvoted.' : ''}`;
  }
  if (kind === 'split') {
    const others = labels.filter((label) => label !== ticket.top).map((label) => f2(ticket.averaged[labels.indexOf(label)]));
    return `${head} Teachers ${nameList(teachers)} split three ways, ${nameList(ticket.tops)}, so a vote falls to the earliest label, ${ticket.vote}. The average weighs how sure each one is and says ${ticket.top} at ${f2(ticket.averaged[labels.indexOf(ticket.top)])}, against ${nameList(others)}.`;
  }
  const said = ticket.tops[teachers.indexOf(wrong[0])];
  const column = labels.indexOf(said);
  const their = wrong.map((name) => f2(ticket.rows[teachers.indexOf(name)][column]));
  if (kind === 'rescued') {
    const sure = teachers.find((name, index) => ticket.tops[index] === ticket.gold);
    const goldColumn = labels.indexOf(ticket.gold);
    return `${head} Teachers ${nameList(wrong)} lean ${said} at ${nameList(their)}, so a vote says ${ticket.vote}. Teacher ${sure} is sure of ${ticket.gold} at ${f2(ticket.rows[teachers.indexOf(sure)][goldColumn])}, and the average says ${ticket.top}: ${f2(ticket.averaged[goldColumn])} against ${f2(ticket.averaged[column])}.`;
  }
  return `${head} Teachers ${nameList(wrong)} are sure of ${said}, at ${nameList(their)}. The average says ${ticket.top} at ${f2(ticket.averaged[column])}: a mistake the teachers share survives the average.`;
}

export function buildTimeline(trace) {
  refuse(trace);
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { labels, teachers, tickets, right, weights } = trace;
  add({ kind: 'intro',
    caption: `${tickets.length} support tickets and ${teachers.length} teachers. For each ticket every teacher gives a row of ${labels.length} probabilities: ${nameList(labels)}. What shipped trained the student on teacher ${teachers[0]} alone.` }, INTRO);
  const firstAlone = tickets.findIndex((ticket, index) => index > 0 && ticketKind(ticket) === 'alone');
  tickets.forEach((ticket, index) => {
    const first = index === 0;
    add({ kind: 'ticket', label: ticket.id, index, slow: first, caption: ticketCaption(trace, ticket, first, index === firstAlone) }, first ? DURATION.first : DURATION[ticketKind(ticket)]);
  });
  add({ kind: 'tally',
    caption: `Right answers out of ${tickets.length}: each teacher alone ${teachers.map((name) => right[name]).join(', ')}; a vote of top labels ${right.vote}; the averaged rows ${right.average}.` }, TALLY);
  const helped = helpedTicket(trace);
  const hurt = hurtTicket(trace);
  const move = (ticket) => {
    const column = labels.indexOf(ticket.gold);
    return `${ticket.id} moves from ${f2(ticket.averaged[column])} to ${f2(ticket.weighted[column])} on ${ticket.gold}`;
  };
  let practice = `Practice variation: weights ${weights.join(', ')} make teacher ${teachers[0]} count ${weights[0]} times. Still ${right.weighted} of ${tickets.length}.`;
  if (helped) practice += ` Where ${teachers[0]} is right, ${move(helped)}.`;
  if (hurt) practice += ` Where ${teachers[0]} is wrong, ${move(hurt)}.`;
  add({ kind: 'practice', caption: practice, helped: helped ? helped.id : null, hurt: hurt ? hurt.id : null }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the bars of a ticket's cells grow as the ticket comes on show, one cell after another, and
// its title drops in; the amber band grows down over the first column and slides from column to column; the three
// values of the column in hand travel down into the averaged row and arrive as its mean is written, and the mean's
// bar grows; the verdicts and the vote drop in; each ticket's line of the results drops in; the counts drop in one
// after another, and so do the practice lines.
export const DROP = 8, FLYING = 0.8;
const SLIDE_SHARE = 0.3, FLY_SHARE = 0.35, BAR_FOR = 0.3;

// When, inside a ticket beat, the verdicts and the results line appear.
export function ticketMoments(beat, classes) {
  const step = beat.slow ? SLOW_COLUMN : FAST_COLUMN;
  const sweepEnd = SWEEP_AT + classes * step;
  return { step, sweepEnd, verdictAt: sweepEnd + VERDICT_GAP, tableAt: sweepEnd + VERDICT_GAP + VERDICT_RAMP + TABLE_GAP };
}

// The drawable state at `elapsed` seconds: which ticket's rows are on show,
// how many columns of it have been averaged and which one is in hand, whether
// the verdicts are written, the results so far, the tally, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const { labels, tickets } = trace;
  const classes = labels.length;
  const ticketBeats = timeline.beats.map((b, index) => ({ ...b, at: index })).filter((b) => b.kind === 'ticket');
  const last = ticketBeats[ticketBeats.length - 1];

  // The ticket on show: the first during the intro, the last after the walk.
  let shown = 0;
  if (beat.kind === 'ticket') shown = beat.index;
  else if (beatIndex > last.at) shown = last.index;

  let columns = labels.map(() => 0);
  let focusColumn = null;
  let verdict = 0;
  let fade = beat.kind === 'intro' ? ramp(local, 0.3, 0.6) : 1;
  // How far each bar of a teacher's cell has grown, how far the band has slid onto the column in hand, how far that
  // column's values have travelled down, and how far each mean's bar has grown.
  const teachers = tickets[0].rows.length;
  let grow = Array.from({ length: teachers }, () => labels.map(() => 1));
  let focusSlide = 0;
  let flight = 0;
  let grown = labels.map(() => 0);
  if (beat.kind === 'intro') grow = grow.map((row, r) => row.map((one, column) => ramp(local, 0.3 + (r * classes + column) * 0.1, 0.5)));
  if (beat.kind === 'ticket') {
    const { step, verdictAt } = ticketMoments(beat, classes);
    fade = ramp(local, 0, 0.3);
    grow = grow.map((row, r) => row.map((one, column) => ramp(local, (r * classes + column) * 0.03, 0.3)));
    columns = labels.map((label, column) => (local >= SWEEP_AT + (column + 1) * step ? 1 : 0));
    grown = labels.map((label, column) => ramp(local, SWEEP_AT + (column + 1) * step, BAR_FOR));
    const inHand = Math.floor((local - SWEEP_AT) / step);
    if (local >= SWEEP_AT && inHand < classes) {
      focusColumn = inHand;
      focusSlide = ramp(local, SWEEP_AT + inHand * step, SLIDE_SHARE * step);
      flight = ramp(local, SWEEP_AT + (inHand + FLY_SHARE) * step, (1 - FLY_SHARE) * step);   // arrives as the mean is written
    }
    verdict = ramp(local, verdictAt, VERDICT_RAMP);
  } else if (beatIndex > last.at) {
    columns = labels.map(() => 1);
    grown = labels.map(() => 1);
    verdict = 1;
  }

  const results = tickets.map((ticket, index) => {
    const own = ticketBeats[index];
    let alpha = 0;
    if (beatIndex > own.at) alpha = 1;
    else if (beatIndex === own.at) alpha = ramp(local, ticketMoments(own, classes).tableAt, 0.3);
    return { id: ticket.id, gold: ticket.gold, vote: ticket.vote, top: ticket.top, alpha };
  });

  const tallyIndex = timeline.beats.findIndex((b) => b.kind === 'tally');
  const practiceIndex = timeline.beats.findIndex((b) => b.kind === 'practice');
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, labels, teachers: trace.teachers, weights: trace.weights,
    ticket: { ...tickets[shown], index: shown }, fade, columns, focusColumn, verdict, results, grow, focusSlide, flight, grown,
    tally: state(tallyIndex, 0.4, 0.5), practice: finished ? 1 : state(practiceIndex, 0.6, 0.5),
    tallyLines: [0.55, 0.7, 0.85].map((from) => state(tallyIndex, from, 0.5)),
    practiceLines: [0.6, 0.75, 0.9].map((from) => (finished ? 1 : state(practiceIndex, from, 0.5))),
    right: trace.right, tickets, practiceTickets: { helped: timeline.beats[practiceIndex].helped, hurt: timeline.beats[practiceIndex].hurt }, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const BAR = '#2c3852', BAR_TOP = '#51628a';     // a probability as a bar inside its cell; the row's largest is lighter
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, amber: AMBER, green: GREEN, red: RED, bar: BAR, barTop: BAR_TOP };
export const LEFT = 28;
export const MX = 150, MY = 124, CELL_W = 104, CELL_H = 44;      // the three teacher rows
export const AVERAGE_GAP = 22;                                     // between the teacher rows and the averaged row
export const SAYS_X = MX + 3 * CELL_W + 14;
export const TABLE_X = 588, TABLE_Y = 124, TABLE_PITCH = 28;
export const TABLE_COLUMNS = [0, 52, 132, 212];                   // ticket, gold, vote, average

const starred = (label, gold) => (label === gold ? label : `${label}*`);
const verdictColor = (label, gold) => (label === gold ? GREEN : RED);

function drawCell(ctx, x, y, value, isTop, alpha, grow = 1) {
  ctx.strokeStyle = LINE;
  ctx.strokeRect(x, y, CELL_W, CELL_H);
  if (value === null || alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = isTop ? BAR_TOP : BAR;
  ctx.fillRect(x + 4, y + CELL_H - 10, (CELL_W - 8) * value * ease(grow), 6);
  ctx.font = `15px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(f2(value), x + CELL_W / 2, y + 24);
  ctx.globalAlpha = 1;
}

function drawMatrix(ctx, scene) {
  const { ticket, labels, teachers } = scene;
  const averageY = MY + teachers.length * CELL_H + AVERAGE_GAP;
  const fall = (alpha) => DROP * (1 - ease(alpha));
  ctx.font = `12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.globalAlpha = scene.fade;
  ctx.fillStyle = INK;
  ctx.fillText(`ticket ${ticket.id}`, LEFT, MY - 44 - fall(scene.fade));
  ctx.fillStyle = DIM;
  ctx.fillText(`gold label: ${ticket.gold}`, LEFT + 96, MY - 44 - fall(scene.fade));
  ctx.globalAlpha = 1;

  // The column in hand: the same class from every teacher, and its mean below. The band grows down over the first
  // column and slides on to each next one.
  if (scene.focusColumn !== null) {
    const p = ease(scene.focusSlide);
    const full = averageY + CELL_H - MY + 22;
    const x = scene.focusColumn === 0 ? MX : lerp(MX + (scene.focusColumn - 1) * CELL_W, MX + scene.focusColumn * CELL_W, p);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = AMBER;
    ctx.fillRect(x, MY - 22, CELL_W, scene.focusColumn === 0 ? full * p : full);
    ctx.globalAlpha = 1;
  }
  ctx.font = `10.5px ${MONO}`;
  labels.forEach((label, column) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = scene.focusColumn === column ? AMBER : DIM;
    ctx.fillText(label, MX + column * CELL_W + CELL_W / 2, MY - 8);
  });
  teachers.forEach((name, row) => {
    const y = MY + row * CELL_H;
    ctx.font = `12px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.fillText(`teacher ${name}`, MX - 12, y + 27);
    const values = ticket.rows[row];
    const best = values.indexOf(Math.max(...values));
    values.forEach((value, column) => drawCell(ctx, MX + column * CELL_W, y, value, column === best, scene.fade, scene.grow[row][column]));
    if (scene.verdict > 0) {
      ctx.globalAlpha = scene.verdict;
      ctx.font = `12px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = verdictColor(ticket.tops[row], ticket.gold);
      ctx.fillText(starred(ticket.tops[row], ticket.gold), SAYS_X, y + 27 - fall(scene.verdict));
      ctx.globalAlpha = 1;
    }
  });

  ctx.font = `12px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText('average', MX - 12, averageY + 27);
  const best = ticket.averaged.indexOf(Math.max(...ticket.averaged));
  ticket.averaged.forEach((value, column) => {
    const done = scene.columns[column] >= 1;
    drawCell(ctx, MX + column * CELL_W, averageY, done ? value : null, column === best && scene.columns.every((c) => c >= 1), 1, scene.grown[column]);
  });
  // The values of the column in hand, on their way down into the averaged row.
  if (scene.focusColumn !== null && scene.flight > 0) {
    const column = scene.focusColumn;
    const p = ease(scene.flight);
    ctx.globalAlpha = FLYING;
    ctx.font = `15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ticket.rows.forEach((values, row) => ctx.fillText(f2(values[column]), MX + column * CELL_W + CELL_W / 2, lerp(MY + row * CELL_H + 24, averageY + 24, p)));
    ctx.globalAlpha = 1;
  }
  if (scene.verdict > 0) {
    const y = averageY + CELL_H + 30 - fall(scene.verdict);
    ctx.globalAlpha = scene.verdict;
    ctx.font = `12px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = verdictColor(ticket.top, ticket.gold);
    ctx.fillText(starred(ticket.top, ticket.gold), SAYS_X, averageY + 27 - fall(scene.verdict));
    ctx.fillStyle = DIM;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillText('a vote of the three top labels says', LEFT, y);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = verdictColor(ticket.vote, ticket.gold);
    ctx.fillText(starred(ticket.vote, ticket.gold), LEFT + 232, y);
    ctx.globalAlpha = 1;
  }
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('each row is one teacher; each column is one class', LEFT, averageY + CELL_H + 58);
}

function drawResults(ctx, scene) {
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ['ticket', 'gold', 'vote', 'average'].forEach((name, index) => ctx.fillText(name, TABLE_X + TABLE_COLUMNS[index], TABLE_Y - 8));
  scene.results.forEach((result, index) => {
    if (result.alpha <= 0) return;
    const y = TABLE_Y + 16 + index * TABLE_PITCH - DROP * (1 - ease(result.alpha));
    ctx.globalAlpha = result.alpha;
    if (index === scene.ticket.index) {
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.06 * result.alpha;
      ctx.fillRect(TABLE_X - 8, y - 17, 300, TABLE_PITCH - 2);
      ctx.globalAlpha = result.alpha;
    }
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(result.id, TABLE_X + TABLE_COLUMNS[0], y);
    ctx.fillStyle = DIM;
    ctx.fillText(result.gold, TABLE_X + TABLE_COLUMNS[1], y);
    ctx.fillStyle = verdictColor(result.vote, result.gold);
    ctx.fillText(starred(result.vote, result.gold), TABLE_X + TABLE_COLUMNS[2], y);
    ctx.fillStyle = verdictColor(result.top, result.gold);
    ctx.fillText(starred(result.top, result.gold), TABLE_X + TABLE_COLUMNS[3], y);
    ctx.globalAlpha = 1;
  });

  const { right, teachers, tickets } = scene;
  const y = TABLE_Y + 16 + tickets.length * TABLE_PITCH + 14;
  const say = (alpha, offset, color, label, value) => {
    if (alpha <= 0) return;
    const at = y + offset - DROP * (1 - ease(alpha));
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(label, TABLE_X, at);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(value, TABLE_X + 170, at);
    ctx.globalAlpha = 1;
  };
  if (scene.tally > 0) {
    ctx.globalAlpha = scene.tally;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`right answers out of ${tickets.length}`, TABLE_X, y - DROP * (1 - ease(scene.tally)));
    ctx.globalAlpha = 1;
  }
  say(scene.tallyLines[0], 20, INK, 'each teacher alone', teachers.map((name) => right[name]).join('  '));
  say(scene.tallyLines[1], 40, INK, 'a vote of top labels', String(right.vote));
  say(scene.tallyLines[2], 60, GREEN, 'the averaged rows', String(right.average));
  if (scene.practice > 0) {
    const find = (id) => tickets.find((ticket) => ticket.id === id);
    const move = (ticket) => {
      const column = scene.labels.indexOf(ticket.gold);
      return `${ticket.id} ${f2(ticket.averaged[column])} to ${f2(ticket.weighted[column])}`;
    };
    say(scene.practiceLines[0], 88, AMBER, `practice: weights ${scene.weights.join(' ')}`, `${right.weighted} of ${tickets.length}`);
    const helped = find(scene.practiceTickets.helped);
    const hurt = find(scene.practiceTickets.hurt);
    if (helped) say(scene.practiceLines[1], 108, AMBER, `where ${teachers[0]} is right`, move(helped));
    if (hurt) say(scene.practiceLines[2], helped ? 128 : 108, AMBER, `where ${teachers[0]} is wrong`, move(hurt));     // up a line when there is no rescue to follow
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('one soft label from three teachers: the mean of each column of their rows', LEFT, 36);
  drawMatrix(ctx, scene);
  drawResults(ctx, scene);
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the column being averaged', LEFT + 16, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(234, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the gold label', 250, 467);
  ctx.fillStyle = RED; ctx.fillRect(366, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('not the gold label (starred)', 382, 467);
  ctx.globalAlpha = 1;
}
