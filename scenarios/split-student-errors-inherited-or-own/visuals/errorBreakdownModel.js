// The lesson's animation, without a DOM: the same outcome, breakdown, and
// share_right as solution.py (and the practice answer's breakdown_by_label),
// run on the same twenty rows (python/fixtures/rows.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
//
// After each rest the figure replays two further test sets of its own
// (python/fixtures/alternate-inputs.json), each traced by the Python suite. A
// test set that the captions cannot state truthfully, or that the canvas has
// no room for, is refused with the reason (see the limits at the end), and so
// is any input that breaks them; the lesson's own tickets pass every check.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// outcome from solution.py: one word for what happened on a ticket.
export function outcome(label, teacher, student) {
  if (student === label) return teacher === label ? 'right' : 'fixed';
  if (teacher === label) return 'own';
  return student === teacher ? 'inherited' : 'both wrong';
}

// breakdown from solution.py: how many tickets had each outcome.
export function breakdown(rows) {
  const counts = {};
  for (const [label, teacher, student] of rows) counts[outcome(label, teacher, student)] = (counts[outcome(label, teacher, student)] ?? 0) + 1;
  return counts;
}

// share_right from solution.py: the part of the tickets that the teacher (who 1) or the student (who 2) gets right.
export function shareRight(rows, who) {
  if (!rows.length) throw new RangeError('there are no tickets to score');
  return rows.filter((row) => row[who] === row[0]).length / rows.length;
}

// breakdown_by_label from practice_answer.py: one breakdown for each label.
// The tickets of each label are kept in a Map, so that a label such as constructor is a label like any other.
export function breakdownByLabel(rows) {
  const byLabel = new Map();
  for (const row of rows) {
    if (!byLabel.has(row[0])) byLabel.set(row[0], []);
    byLabel.get(row[0]).push(row);
  }
  return Object.fromEntries([...byLabel].map(([label, own]) => [label, breakdown(own)]));
}

export function buildTrace(data) {
  refuseInput(data);
  const { rows, notes } = data;
  const counts = breakdown(rows);
  const count = (name) => counts[name] ?? 0;
  const teacher = shareRight(rows, 1);
  const student = shareRight(rows, 2);
  const byLabel = breakdownByLabel(rows);
  const ordered = (found) => Object.fromEntries(Object.keys(notes).filter((name) => found[name]).map((name) => [name, found[name]]));
  const trace = {
    tickets: rows.map(([label, teacherAnswer, studentAnswer]) => ({ label, teacher: teacherAnswer, student: studentAnswer, outcome: outcome(label, teacherAnswer, studentAnswer) })),
    shipped: { teacher: (100 * teacher).toFixed(0), student: (100 * student).toFixed(0), lost: (100 * (teacher - student)).toFixed(0) },
    counts: Object.fromEntries(Object.keys(notes).map((name) => [name, count(name)])),
    notes: { ...notes },
    agree: count('right') + count('inherited'), agreePercent: (100 * (count('right') + count('inherited')) / rows.length).toFixed(0),
    errors: count('inherited') + count('own') + count('both wrong'),
    copy: count('right') + count('own'), studentRight: count('right') + count('fixed'),
    practice: Object.fromEntries(Object.keys(byLabel).sort().map((label) => [label, ordered(byLabel[label])])),
  };
  refuseRun(trace);
  refusePace(trace);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the two numbers
// that shipped, the errors that are not the student's own, the ones that are,
// the rest of the tickets, the verdict, and the practice variation.
const DURATION = { intro: 4.0, shipped: 4.0, errors: 4.6, own: 4.2, rest: 4.0, verdict: 4.4, practice: 4.2 };
// In which beat the outcome of a ticket is marked.
const MARKED_IN = { inherited: 'errors', 'both wrong': 'errors', own: 'own', right: 'rest', fixed: 'rest' };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, shipped, counts, practice } = trace;
  const weak = Object.keys(practice).find((label) => practice[label].inherited === counts.inherited);
  const weakTotal = Object.values(practice[weak]).reduce((sum, value) => sum + value, 0);
  push('intro', `${tickets.length} test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.`);
  push('shipped', `What shipped compared two numbers: the teacher is right on ${shipped.teacher}% and the student on ${shipped.student}%. ${shipped.lost} points were lost, so the plan was to distill for longer.`);
  push('errors', `Look at the ${trace.errors} tickets the student gets wrong. On ${counts.inherited} of them it gives the teacher's wrong answer: those errors are inherited. On ${counts['both wrong']} more, the teacher is wrong as well, in another way.`);
  push('own', `On only ${counts.own} is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.`);
  push('rest', `The other ${tickets.length - trace.errors} tickets: ${counts.right} where both are right, and ${counts.fixed} that the student fixes, where the teacher is wrong.`);
  push('verdict', `The student agrees with the teacher on ${trace.agree} of ${tickets.length} tickets. A perfect copy would get ${trace.copy} right, ${trace.copy - trace.studentRight} more than now. To go further, the teacher's own errors have to be fixed.`);
  push('practice', `Practice variation: make the same breakdown for each label. All ${counts.inherited} inherited errors are ${weak} tickets, where the teacher gets ${(practice[weak].right ?? 0) + (practice[weak].own ?? 0)} of ${weakTotal} right.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: each ticket's column drops in; a mark grows under a ticket as its outcome is set, and then a
// copy of it flies into the next place of its outcome's bar, which grows by one when the copy lands; names and lines
// drop in.
const SHOW_FOR = 0.35, MARK_FOR = 0.3, FLY_FOR = 0.4;
export const DROP = 8;

// The drawable state at `elapsed` seconds: which tickets are on show, which
// have had their outcome marked, the counts, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // Within a beat the tickets of that beat are marked one after another, in the order of the stream.
  // Each ticket's copy flies to the place of its outcome's bar that its rank among the tickets of that outcome names.
  const place = {};
  const rank = {};
  const tickets = trace.tickets.map((ticket, index) => {
    const kind = MARKED_IN[ticket.outcome];
    place[kind] = (place[kind] ?? 0) + 1;
    rank[ticket.outcome] = (rank[ticket.outcome] ?? 0) + 1;
    const every = kind === 'rest' ? 0.12 : 0.8;
    const markAt = 0.5 + (place[kind] - 1) * every;
    return { ...ticket, number: index + 1, shown: state('intro', 0.3 + index * 0.15, SHOW_FOR), marked: state(kind, markAt, MARK_FOR),
      rank: rank[ticket.outcome] - 1, fly: state(kind, markAt + MARK_FOR, FLY_FOR) };
  });
  const names = Object.keys(trace.notes);
  const first = (list) => Math.max(0, ...list.map((ticket) => ticket.marked));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, tickets,
    shipped: { ...trace.shipped, alpha: state('shipped', 0.5, 0.5) },
    marking: first(tickets),
    counts: names.map((name) => ({ name, note: trace.notes[name], count: trace.counts[name], marked: tickets.filter((ticket) => ticket.outcome === name && ticket.marked >= 1).length,
      landed: tickets.filter((ticket) => ticket.outcome === name && ticket.fly >= 1).length, shown: first(tickets.filter((ticket) => ticket.outcome === name)) })),
    verdictLate: state('verdict', 0.7, 0.5),
    verdict: { alpha: state('verdict', 0.5, 0.5), agree: trace.agree, agreePercent: trace.agreePercent, errors: trace.errors, inherited: trace.counts.inherited, own: trace.counts.own, copy: trace.copy, studentRight: trace.studentRight },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const COLOR = { right: '#8696b8', inherited: '#5fd4d0', own: RED, 'both wrong': '#b78cff', fixed: GREEN, cell: CELL, amber: AMBER };
const SHORT = { billing: 'bill', bug: 'bug', access: 'acc' };
// What a box shows of an answer: its short name, or its first four characters.
export const cellText = (word) => (Object.hasOwn(SHORT, word) ? SHORT[word] : word.slice(0, 4));
// The practice line: the breakdown of each label, in the order of the outcomes.
export const practiceLine = (practice) => `practice, by label: ${Object.entries(practice).map(([name, found]) => `${name}: ${Object.entries(found).map(([kind, count]) => `${count} ${kind}`).join(', ')}`).join('   ')}`;
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, GRID_X = 96, PITCH = 39, CELL_W = 35, CELL_H = 19;
export const ROW_Y = { label: 66, teacher: 90, student: 114 }, MARK_Y = 142, MARK_H = 16, BAR_Y = 206, BAR_PITCH = 24, BAR_X = GRID_X + 28, UNIT = 20, UNIT_H = 15;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  ctx.lineWidth = 1;
  label(ctx, 'for every ticket the student gets wrong: is the error its own, or the teacher\'s?', LEFT, 36, INK, 13);
  const fall = (alpha) => DROP * (1 - ease(alpha));
  for (const row of ['label', 'teacher', 'student']) label(ctx, row, LEFT, ROW_Y[row] + 14, row === 'label' ? DIM : INK);
  if (scene.marking > 0) {
    ctx.globalAlpha = scene.marking;
    label(ctx, 'outcome', LEFT, MARK_Y + 13 - fall(scene.marking));
    ctx.globalAlpha = 1;
  }

  // Each ticket's column drops in, and its mark grows down from under it as its outcome is set.
  scene.tickets.forEach((ticket, index) => {
    if (ticket.shown <= 0) return;
    const x = GRID_X + index * PITCH;
    const dy = fall(ticket.shown);
    ctx.globalAlpha = ticket.shown;
    for (const row of ['label', 'teacher', 'student']) {
      const wrong = row !== 'label' && ticket[row] !== ticket.label;
      ctx.fillStyle = CELL;
      ctx.fillRect(x, ROW_Y[row] - dy, CELL_W, CELL_H);
      ctx.strokeStyle = wrong ? RED : LINE;
      ctx.strokeRect(x + 0.5, ROW_Y[row] + 0.5 - dy, CELL_W - 1, CELL_H - 1);
      label(ctx, cellText(ticket[row]), x + CELL_W / 2, ROW_Y[row] + 13 - dy, wrong ? INK : DIM, 10.5, 'center');
    }
    ctx.globalAlpha = 1;
    if (ticket.marked > 0) {
      ctx.fillStyle = COLOR[ticket.outcome];
      ctx.fillRect(x, MARK_Y, CELL_W, MARK_H * ease(ticket.marked));
    }
  });

  const say = (alpha, text, x, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size);
    ctx.globalAlpha = 1;
  };
  say(scene.shipped.alpha, `what shipped reported: the teacher is right on ${scene.shipped.teacher}%, the student on ${scene.shipped.student}%, so ${scene.shipped.lost} points were lost`, LEFT, 184 - fall(scene.shipped.alpha), AMBER);

  // One bar for each outcome: its name and meaning drop in with its first mark, and it grows by one place as each
  // copy lands, as long as the tickets that have been marked with it so far.
  scene.counts.forEach((entry, index) => {
    if (entry.shown <= 0) return;
    const y = BAR_Y + index * BAR_PITCH;
    say(entry.shown, entry.name, LEFT, y + 12 - fall(entry.shown), INK);
    say(entry.shown, entry.note, GRID_X + 330, y + 12 - fall(entry.shown), DIM);
    if (entry.landed <= 0) return;
    ctx.fillStyle = COLOR[entry.name];
    ctx.fillRect(BAR_X, y, entry.landed * UNIT, UNIT_H);
    label(ctx, String(entry.landed), GRID_X + 36 + entry.landed * UNIT, y + 12, INK);
  });
  // The copies of the marks on their way to their bars, drawn over what they pass.
  scene.tickets.forEach((ticket, index) => {
    if (ticket.fly <= 0 || ticket.fly >= 1) return;
    const row = scene.counts.findIndex((entry) => entry.name === ticket.outcome);
    const p = ease(ticket.fly);
    ctx.fillStyle = COLOR[ticket.outcome];
    ctx.fillRect(lerp(GRID_X + index * PITCH, BAR_X + ticket.rank * UNIT, p), lerp(MARK_Y, BAR_Y + row * BAR_PITCH, p), lerp(CELL_W, UNIT, p), lerp(MARK_H, UNIT_H, p));
  });

  const { verdict } = scene;
  say(verdict.alpha, `the student agrees with the teacher on ${verdict.agree} of ${scene.tickets.length} tickets (${verdict.agreePercent}%)`, LEFT, 344 - fall(verdict.alpha), GREEN);
  say(scene.verdictLate, `of its ${verdict.errors} errors, ${verdict.inherited} are inherited and ${verdict.own} are its own; a perfect copy of the teacher gets ${verdict.copy} right, the student ${verdict.studentRight}`, LEFT, 362 - fall(scene.verdictLate), GREEN);
  if (scene.practice > 0) say(scene.practice, practiceLine(scene.practiceTrace), LEFT, 392 - fall(scene.practice), AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 432.5, 21, 12);
  label(ctx, 'an answer that is not the label', LEFT + 30, 443);
  label(ctx, 'an inherited error can only be cured where it came from: in the teacher, or in its labels', LEFT, 468);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------- limits

// The edges of what this figure can draw truthfully. Each further test set is
// checked against them before it is drawn, and so is the lesson's own.
export const MAX_TICKETS = 20;      // 20 columns 39 px apart from 96 px end at 872 px of the 900; a 21st would end at 911
export const MAX_ERRORS_STEP = 5;   // that step sets a mark every 0.8 s from 0.5 s: the fifth lands at 4.4 s of its 4.6, a sixth at 5.2
// The five outcomes that outcome() names, in the order of their bars, each with what it means.
export const NOTES = {
  right: 'both are right',
  inherited: "the student gives the teacher's wrong answer",
  own: 'the teacher is right, and the student is not',
  'both wrong': 'both are wrong, with different answers',
  fixed: 'the student is right where the teacher is wrong',
};
const WORD = /^[A-Za-z][A-Za-z0-9]*$/;
const CHAR = 10.5 * 0.6;            // the width of a character of the practice line
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasFields = (value, fields) => isObject(value) && Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));
const why = (text) => { throw new Error(`these tickets cannot be drawn truthfully: ${text}`); };
const shown = (value) => JSON.stringify(value);
// A count of n tickets is exactly halfway between two whole percents when 200 times it is an odd multiple of n. There
// toFixed rounds up and Python's format to the even one, so the two print it apart when the lower one is even: 62.5
// prints as 63 and as 62, while 37.5 prints as 38 in both. 200 times the count is then n times a number 1 above a
// multiple of 4.
const apart = (count, n) => (200 * Math.abs(count)) % n === 0 && ((200 * Math.abs(count)) / n) % 4 === 1;

// The input, before anything is counted.
function refuseInput(data) {
  if (!hasFields(data, ['rows', 'notes'])) why('the input is an object of exactly rows and notes');
  const { rows, notes } = data;
  if (!(isObject(notes) && JSON.stringify(Object.entries(notes)) === JSON.stringify(Object.entries(NOTES)))) {
    why(`the notes are the five outcomes that outcome() names, ${Object.keys(NOTES).join(', ')}, in the order of their bars, each with what it means`);
  }
  if (!Array.isArray(rows)) why(`the tickets are ${shown(rows)}, where a list is drawn as one column for each ticket`);
  if (rows.length > MAX_TICKETS) why(`${rows.length} tickets: ${MAX_TICKETS} columns fill the width, and the boxes of a 21st would end at 911 px of the 900`);
  const malformed = rows.find((row) => !(Array.isArray(row) && row.length === 3 && row.every((word) => typeof word === 'string' && WORD.test(word))));
  if (malformed !== undefined) {
    why(`the ticket ${shown(malformed)}: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters`);
  }
  const words = [...new Set(rows.flat())];
  const alike = words.find((word, index) => words.findIndex((other) => cellText(other) === cellText(word)) !== index);
  if (alike !== undefined) why(`${words.find((other) => cellText(other) === cellText(alike))} and ${alike} both show as ${cellText(alike)}: each box names one answer`);
  const counts = breakdown(rows);
  const count = (name) => counts[name] ?? 0;
  const plural = (value, word) => `${value} ${word}${value === 1 ? '' : 's'}`;
  if (!(count('own') >= 2)) why(`the student has ${plural(count('own'), 'error')} of its own: the caption speaks of those errors, so two or more`);
  if (!(count('inherited') > count('own'))) {
    why(`${plural(count('inherited'), 'inherited error')} against ${count('own')} of the student's own: the caption says only ${count('own')} are its own, and the lesson that more of the errors are inherited`);
  }
  if (!(count('both wrong') >= 1)) why(`${plural(count('both wrong'), 'ticket')} where both are wrong in different ways: the caption says that on so many more the teacher is wrong as well, at least one`);
  if (!(count('fixed') >= 1 && count('fixed') < count('own'))) {
    why(`the student fixes ${plural(count('fixed'), 'ticket')} against ${plural(count('own'), 'error')} of its own: the caption counts the tickets it fixes, at least one, and says points were lost, so fewer than its own errors`);
  }
  if (!(count('right') >= 1)) why(`${plural(count('right'), 'ticket')} where both are right: the caption counts them, at least one`);
  if (!(count('inherited') + count('both wrong') <= MAX_ERRORS_STEP)) {
    why(`${count('inherited') + count('both wrong')} errors where the teacher is wrong as well: the step that marks them, one every 0.8 s, has room for ${MAX_ERRORS_STEP}, and a sixth would still be flying when it ends`);
  }
  const labels = [...new Set(rows.map((row) => row[0]))];
  if (labels.length < 2) why(`${plural(labels.length, 'label')}: the practice variation makes the breakdown for each label, and its caption sets the tickets of one apart from the others, so two or more`);
  const weak = [...new Set(rows.filter((row) => outcome(...row) === 'inherited').map((row) => row[0]))];
  if (weak.length > 1) why(`inherited errors on tickets of ${weak.join(' and ')}: the caption says they are all tickets of one label`);
  const n = rows.length;
  const shares = [["the teacher's share", count('right') + count('own')], ["the student's share", count('right') + count('fixed')],
    ['where the two agree', count('right') + count('inherited')], ['the points lost', count('own') - count('fixed')]];
  const tie = shares.find(([, value]) => apart(value, n));
  if (tie) {
    const lower = Math.floor((100 * tie[1]) / n);
    why(`${tie[1]} of ${n} tickets, ${tie[0]}, is ${lower}.5%, exactly halfway between two whole percents: JavaScript rounds it up to ${lower + 1} and Python to the even ${lower}, so the two would print it apart`);
  }
}

// The trace, once it is counted: what the captions and the practice line print of it.
function refuseRun(trace) {
  const { teacher, student, lost } = trace.shipped;
  if (Number(lost) !== Number(teacher) - Number(student)) {
    why(`the teacher is right on ${teacher}% and the student on ${student}%, ${Number(teacher) - Number(student)} points apart, and the points lost print as ${lost}: the caption would say that ${lost} points were lost between those two numbers`);
  }
  const line = practiceLine(trace.practice);
  if (LEFT + line.length * CHAR > W - LEFT) why(`the practice line is ${line.length} characters, which end at ${(LEFT + line.length * CHAR).toFixed(1)} px, past ${W - LEFT}: it keeps the margin of ${LEFT} px on the right that it keeps on the left`);
}

// The captions, read at the calm pace.
function refusePace(trace) {
  const fastest = Math.max(...buildTimeline(trace).beats.map((beat) => beat.caption.length / beat.duration));
  if (fastest > 60) why(`a caption would be read at ${fastest.toFixed(1)} characters a second, more than the 60 the captions keep to`);
}

// Within these limits the rest of the picture fits: at least six errors and a
// ticket the student fixes leave at most 13 where both are right, so the count
// beside the longest bar ends 21 px before the meanings; the student's own
// errors, fewer than the at most 4 inherited, are at most 3, and the step that
// marks them lands the third by 2.8 s of its 4.2; the rest of the tickets, at
// most 14, land by 2.76 s of 4.0; the twentieth column has dropped in by 3.5 s
// of the first step's 4.0; and no caption can be read faster than
// 45.7 characters a second (the suites pin the widest), so the check of the
// pace above stands behind the other limits.
