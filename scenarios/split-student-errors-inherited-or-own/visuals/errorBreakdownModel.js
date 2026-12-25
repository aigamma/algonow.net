// The lesson's animation, without a DOM: the same outcome, breakdown, and
// share_right as solution.py (and the practice answer's breakdown_by_label),
// run on the same twenty rows (python/fixtures/rows.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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
export function breakdownByLabel(rows) {
  const byLabel = {};
  for (const row of rows) (byLabel[row[0]] ??= []).push(row);
  return Object.fromEntries(Object.entries(byLabel).map(([label, own]) => [label, breakdown(own)]));
}

export function buildTrace(data) {
  const { rows, notes } = data;
  const counts = breakdown(rows);
  const count = (name) => counts[name] ?? 0;
  const teacher = shareRight(rows, 1);
  const student = shareRight(rows, 2);
  const byLabel = breakdownByLabel(rows);
  const ordered = (found) => Object.fromEntries(Object.keys(notes).filter((name) => found[name]).map((name) => [name, found[name]]));
  return {
    tickets: rows.map(([label, teacherAnswer, studentAnswer]) => ({ label, teacher: teacherAnswer, student: studentAnswer, outcome: outcome(label, teacherAnswer, studentAnswer) })),
    shipped: { teacher: (100 * teacher).toFixed(0), student: (100 * student).toFixed(0), lost: (100 * (teacher - student)).toFixed(0) },
    counts: Object.fromEntries(Object.keys(notes).map((name) => [name, count(name)])),
    notes: { ...notes },
    agree: count('right') + count('inherited'), agreePercent: (100 * (count('right') + count('inherited')) / rows.length).toFixed(0),
    errors: count('inherited') + count('own') + count('both wrong'),
    copy: count('right') + count('own'), studentRight: count('right') + count('fixed'),
    practice: Object.fromEntries(Object.keys(byLabel).sort().map((label) => [label, ordered(byLabel[label])])),
  };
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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  const place = {};
  const tickets = trace.tickets.map((ticket, index) => {
    const kind = MARKED_IN[ticket.outcome];
    place[kind] = (place[kind] ?? 0) + 1;
    const every = kind === 'rest' ? 0.12 : 0.8;
    return { ...ticket, number: index + 1, shown: state('intro', 0.3 + index * 0.15, 0.2), marked: state(kind, 0.5 + (place[kind] - 1) * every, 0.3) };
  });
  const names = Object.keys(trace.notes);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, tickets,
    shipped: { ...trace.shipped, alpha: state('shipped', 0.5, 0.5) },
    counts: names.map((name) => ({ name, note: trace.notes[name], count: trace.counts[name], marked: tickets.filter((ticket) => ticket.outcome === name && ticket.marked >= 1).length })),
    verdict: { alpha: state('verdict', 0.5, 0.5), agree: trace.agree, agreePercent: trace.agreePercent, errors: trace.errors, inherited: trace.counts.inherited, own: trace.counts.own, copy: trace.copy, studentRight: trace.studentRight },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const COLOR = { right: '#8696b8', inherited: '#5fd4d0', own: RED, 'both wrong': '#b78cff', fixed: GREEN };
const SHORT = { billing: 'bill', bug: 'bug', access: 'acc' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, GRID_X = 96, PITCH = 39, CELL_W = 35, CELL_H = 19;
const ROW_Y = { label: 66, teacher: 90, student: 114 }, MARK_Y = 142, BAR_Y = 206;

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
  for (const row of ['label', 'teacher', 'student']) label(ctx, row, LEFT, ROW_Y[row] + 14, row === 'label' ? DIM : INK);
  if (scene.tickets.some((ticket) => ticket.marked > 0)) label(ctx, 'outcome', LEFT, MARK_Y + 13);

  scene.tickets.forEach((ticket, index) => {
    if (ticket.shown <= 0) return;
    const x = GRID_X + index * PITCH;
    ctx.globalAlpha = ticket.shown;
    for (const row of ['label', 'teacher', 'student']) {
      const wrong = row !== 'label' && ticket[row] !== ticket.label;
      ctx.fillStyle = CELL;
      ctx.fillRect(x, ROW_Y[row], CELL_W, CELL_H);
      ctx.strokeStyle = wrong ? RED : LINE;
      ctx.strokeRect(x + 0.5, ROW_Y[row] + 0.5, CELL_W - 1, CELL_H - 1);
      label(ctx, SHORT[ticket[row]] ?? ticket[row].slice(0, 4), x + CELL_W / 2, ROW_Y[row] + 13, wrong ? INK : DIM, 10.5, 'center');
    }
    if (ticket.marked > 0) {
      ctx.globalAlpha = ticket.marked;
      ctx.fillStyle = COLOR[ticket.outcome];
      ctx.fillRect(x, MARK_Y, CELL_W, 16);
    }
    ctx.globalAlpha = 1;
  });

  const say = (alpha, text, x, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size);
    ctx.globalAlpha = 1;
  };
  say(scene.shipped.alpha, `what shipped reported: the teacher is right on ${scene.shipped.teacher}%, the student on ${scene.shipped.student}%, so ${scene.shipped.lost} points were lost`, LEFT, 184, AMBER);

  // One bar for each outcome, as long as the tickets that have been marked with it so far.
  scene.counts.forEach((entry, index) => {
    if (entry.marked <= 0) return;
    const y = BAR_Y + index * 24;
    label(ctx, entry.name, LEFT, y + 12, INK);
    ctx.fillStyle = COLOR[entry.name];
    ctx.fillRect(GRID_X + 28, y, entry.marked * 20, 15);
    label(ctx, String(entry.marked), GRID_X + 36 + entry.marked * 20, y + 12, INK);
    label(ctx, entry.note, GRID_X + 330, y + 12);
  });

  const { verdict } = scene;
  say(verdict.alpha, `the student agrees with the teacher on ${verdict.agree} of ${scene.tickets.length} tickets (${verdict.agreePercent}%)`, LEFT, 344, GREEN);
  say(verdict.alpha, `of its ${verdict.errors} errors, ${verdict.inherited} are inherited and ${verdict.own} are its own; a perfect copy of the teacher gets ${verdict.copy} right, the student ${verdict.studentRight}`, LEFT, 362, GREEN);
  if (scene.practice > 0) {
    const text = Object.entries(scene.practiceTrace).map(([name, found]) => `${name}: ${Object.entries(found).map(([kind, count]) => `${count} ${kind}`).join(', ')}`).join('   ');
    say(scene.practice, `practice, by label: ${text}`, LEFT, 392, AMBER);
  }

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 432.5, 21, 12);
  label(ctx, 'an answer that is not the label', LEFT + 30, 443);
  label(ctx, 'an inherited error can only be cured where it came from: in the teacher, or in its labels', LEFT, 468);
  ctx.globalAlpha = 1;
}
