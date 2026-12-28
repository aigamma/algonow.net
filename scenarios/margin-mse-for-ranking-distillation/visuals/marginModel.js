// The lesson's animation, without a DOM: the same score_mse, margin_mse, and
// pairs_in_order as solution.py (and the practice answer's worst_pair), run on
// the same four pairs (python/fixtures/pairs.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const f2 = (x) => x.toFixed(2);
const f4 = (x) => x.toFixed(4);

// score_mse from solution.py: what shipped.
export function scoreMse(teacher, student) {
  if (!teacher.length) throw new Error('no pairs to score');
  if (teacher.length !== student.length) throw new Error(`zip() argument 2 is ${student.length < teacher.length ? 'shorter' : 'longer'} than argument 1`);
  let total = 0;
  teacher.forEach(([tPos, tNeg], index) => {
    const [sPos, sNeg] = student[index];
    total += (sPos - tPos) ** 2 + (sNeg - tNeg) ** 2;
  });
  return total / (2 * teacher.length);
}

// The squared difference of the margins, pair by pair.
export function marginErrors(teacher, student) {
  if (!teacher.length) throw new Error('no pairs to score');
  if (teacher.length !== student.length) throw new Error(`zip() argument 2 is ${student.length < teacher.length ? 'shorter' : 'longer'} than argument 1`);
  return teacher.map(([tPos, tNeg], index) => ((student[index][0] - student[index][1]) - (tPos - tNeg)) ** 2);
}

// margin_mse from solution.py.
export function marginMse(teacher, student) {
  const errors = marginErrors(teacher, student);
  return errors.reduce((total, error) => total + error, 0) / errors.length;
}

// pairs_in_order from solution.py.
export const pairsInOrder = (scores) => scores.filter(([pos, neg]) => pos > neg).length;

// worst_pair from practice_answer.py: the earliest pair wins a tie.
export function worstPair(teacher, student) {
  const errors = marginErrors(teacher, student);
  let worst = 0;
  errors.forEach((error, index) => { if (error > errors[worst]) worst = index; });
  return { number: worst + 1, error: errors[worst] };
}

export function buildTrace(data) {
  const side = (scores) => ({ pairs: scores, margins: scores.map(([pos, neg]) => six(pos - neg)), inOrder: pairsInOrder(scores) });
  const worst = worstPair(data.teacher, data.b);
  return {
    teacher: side(data.teacher),
    a: { ...side(data.a), scoreMse: six(scoreMse(data.teacher, data.a)), marginMse: six(marginMse(data.teacher, data.a)) },
    b: { ...side(data.b), scoreMse: six(scoreMse(data.teacher, data.b)), marginMse: six(marginMse(data.teacher, data.b)) },
    practice: { errors: marginErrors(data.teacher, data.b).map(six), worst: worst.number, worstError: six(worst.error) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The teacher's pairs, then each
// student with its margins and its two losses, then which student each loss
// prefers, then the practice variation.
const INTRO = 3.6;
const STUDENT = 4.0;
const LOSSES = 3.6;
const VERDICT = 3.8;
const PRACTICE = 3.4;
const ROW_AT = 0.4;             // inside a beat that shows a column: its first pair
const ROW_STEP = 0.5;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const n = trace.teacher.pairs.length;
  const margins = (side) => side.margins.map(f2).join(', ');
  const shift = trace.a.pairs[0][0] - trace.teacher.pairs[0][0];
  add({ kind: 'intro',
    caption: `${n} queries. For each one the teacher scores a relevant passage and another one, and the gap between the two scores is the margin: ${margins(trace.teacher)}.` }, INTRO);
  add({ kind: 'student', label: 'a',
    caption: `Student a scores on another scale, ${Math.round(shift)} higher everywhere, and keeps every gap: ${margins(trace.a)}. It ranks ${trace.a.inOrder} of ${n} pairs.` }, STUDENT);
  add({ kind: 'losses', label: 'a',
    caption: `The loss that shipped compares scores. Every one is off by ${Math.round(shift)}, so its value is ${f4(trace.a.scoreMse)}. The margin loss compares gaps, and its value is ${f4(trace.a.marginMse)}.` }, LOSSES);
  const largest = Math.max(...trace.b.pairs.flatMap(([pos, neg], index) => [Math.abs(pos - trace.teacher.pairs[index][0]), Math.abs(neg - trace.teacher.pairs[index][1])]));
  add({ kind: 'student', label: 'b',
    caption: `Student b stays on the teacher's scale, but its gaps nearly vanish: ${margins(trace.b)}. It ranks ${trace.b.inOrder} of ${n} pairs.` }, STUDENT);
  add({ kind: 'losses', label: 'b',
    caption: `None of its scores is more than ${f2(largest)} from the teacher's, so the loss that shipped is only ${f4(trace.b.scoreMse)}. Its margin loss is ${f4(trace.b.marginMse)}.` }, LOSSES);
  add({ kind: 'verdict',
    caption: `Training on the loss that shipped prefers student b, ${f4(trace.b.scoreMse)} against ${f4(trace.a.scoreMse)}, although it ranks ${trace.b.inOrder} pairs where student a ranks ${trace.a.inOrder}. The margin loss prefers student a.` }, VERDICT);
  const total = trace.practice.errors.reduce((sum, error) => sum + error, 0);
  add({ kind: 'practice',
    caption: `Practice variation: which pair costs the most? For student b it is pair ${trace.practice.worst}, with ${f4(trace.practice.worstError)} of the ${f4(total)} total.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many pairs of each column are
// on show, which losses are written, the verdict, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind, label) => timeline.beats.findIndex((b) => b.kind === kind && (label === undefined || b.label === label));
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));
  const n = trace.teacher.pairs.length;
  const rowsOf = (index) => (beatIndex > index ? n : (beatIndex === index && local >= ROW_AT ? Math.min(n, Math.floor((local - ROW_AT) / ROW_STEP) + 1) : 0));
  const column = (key, name, studentBeat, lossBeat) => ({ key, name, ...trace[key], rows: rowsOf(studentBeat),
    // A pair's points slide out from the start of the scale to their scores, and its margin grows between them.
    enter: trace[key].pairs.map((pair, index) => state(studentBeat, ROW_AT + index * ROW_STEP, 0.6)),
    // When a student's losses are told, the teacher's margin of each pair slides across onto the student's row.
    ghost: trace[key].pairs.map((pair, index) => (lossBeat < 0 ? 0 : state(lossBeat, 0.9 + index * 0.15, 0.7))),
    inOrderAlpha: key === 'teacher' ? 0 : state(studentBeat, ROW_AT + n * ROW_STEP, 0.4),
    scoreAlpha: lossBeat < 0 ? 0 : state(lossBeat, 0.5, 0.4), marginAlpha: lossBeat < 0 ? 0 : state(lossBeat, 1.7, 0.4) });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption,
    columns: [column('teacher', 'teacher', indexOf('intro'), -1), column('a', 'student a', indexOf('student', 'a'), indexOf('losses', 'a')),
      column('b', 'student b', indexOf('student', 'b'), indexOf('losses', 'b'))],
    verdict: state(indexOf('verdict'), 0.6, 0.5), practice: finished ? 1 : state(indexOf('practice'), 0.6, 0.5),
    boxGrow: state(indexOf('practice'), 0.6, 0.6),
    worst: trace.practice.worst, worstError: trace.practice.worstError, focus: beat.kind === 'student' || beat.kind === 'losses' ? beat.label : null, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const COLUMN_X = [70, 356, 642], SCALE_W = 170, ROW_Y = 126, ROW_PITCH = 40;
export const GHOST = '#b78cff';                   // the teacher's margin, laid over a student's
export const lowOf = (column) => Math.floor(Math.min(...column.pairs.flat()));
const READOUT_Y = ROW_Y + 4 * ROW_PITCH + 14;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawColumn(ctx, scene, column, x) {
  const low = lowOf(column);                                           // each column on its own unit-wide scale
  const xOf = (score) => x + (score - low) * SCALE_W;
  const teacher = scene.columns[0];
  label(ctx, column.name, x, ROW_Y - 44, scene.focus === column.key ? INK : DIM, 12);
  label(ctx, `scores from ${low} to ${low + 1}`, x + 78, ROW_Y - 44);
  column.pairs.forEach(([pos, neg], index) => {
    if (index >= column.rows) return;
    const y = ROW_Y + index * ROW_PITCH;
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + SCALE_W, y); ctx.stroke();
    const margin = column.margins[index];
    const q = ease(column.enter[index]);
    const [negX, posX] = [lerp(x, xOf(neg), q), lerp(x, xOf(pos), q)];
    ctx.strokeStyle = margin > 0 ? GREEN : RED;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(negX, y); ctx.lineTo(posX, y); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = DIM;
    ctx.beginPath(); ctx.arc(negX, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(posX, y, 5, 0, Math.PI * 2); ctx.fill();
    // The teacher's margin of this pair, as an outline that slides over from the teacher's row and ends where the
    // student's relevant passage stands: where the two lengths differ is what the margin loss counts.
    if (column.ghost[index] > 0) {
      const [tPos, tNeg] = teacher.pairs[index];
      const wide = (tPos - tNeg) * SCALE_W;
      const from = COLUMN_X[0] + (tNeg - lowOf(teacher)) * SCALE_W;
      const ghostX = lerp(from, xOf(pos) - wide, ease(column.ghost[index]));
      ctx.strokeStyle = GHOST;
      ctx.strokeRect(ghostX + 0.5, y - 5.5, wide, 11);
    }
    if (margin <= 0 && q >= 1) {                                       // no gap to draw: ring the point instead
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(xOf(pos), y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1;
    }
    label(ctx, f2(margin), x + SCALE_W + 46, y + 4, margin > 0 ? GREEN : RED, 12, 'right');
    if (column.key === 'b' && scene.practice > 0 && index + 1 === scene.worst) {
      const grow = ease(scene.boxGrow);                                // the box grows around the pair that costs the most
      const [w, h] = [(SCALE_W + 62) * grow, 28 * grow];
      ctx.strokeStyle = AMBER;
      ctx.strokeRect(x - 8.5 + (SCALE_W + 62 - w) / 2, y - 14.5 + (28 - h) / 2, w, h);
    }
  });
  if (column.rows > 0) label(ctx, 'margin', x + SCALE_W + 46, ROW_Y - 24, DIM, 10.5, 'right');
  const say = (alpha, offset, color, title, value) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, title, x, READOUT_Y + offset);
    label(ctx, value, x + SCALE_W + 46, READOUT_Y + offset, color, 12, 'right');
    ctx.globalAlpha = 1;
  };
  say(column.inOrderAlpha, 0, INK, 'pairs in order', `${column.inOrder} of ${column.pairs.length}`);
  say(column.scoreAlpha, 22, AMBER, 'score mse (shipped)', column.scoreMse === undefined ? '' : f4(column.scoreMse));
  say(column.marginAlpha, 44, GREEN, 'margin mse', column.marginMse === undefined ? '' : f4(column.marginMse));
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'a ranker only has to keep the gap: match the margins, not the raw scores', LEFT, 36, INK, 13);
  label(ctx, 'pair', LEFT, ROW_Y - 24);
  scene.columns[0].pairs.forEach((pair, index) => { if (index < scene.columns[0].rows) label(ctx, String(index + 1), LEFT + 8, ROW_Y + index * ROW_PITCH + 4, DIM, 12); });
  scene.columns.forEach((column, index) => drawColumn(ctx, scene, column, COLUMN_X[index]));
  const [, a, b] = scene.columns;
  if (scene.verdict > 0) {
    ctx.globalAlpha = scene.verdict;
    label(ctx, `the loss that shipped prefers student b: ${f4(b.scoreMse)} against ${f4(a.scoreMse)}, with ${b.inOrder} pairs in order against ${a.inOrder}`, LEFT, 392, AMBER);
    label(ctx, `the margin loss prefers student a: ${f4(a.marginMse)} against ${f4(b.marginMse)}`, LEFT, 412, GREEN);
    ctx.globalAlpha = 1;
  }
  if (scene.practice > 0) {
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: the pair that costs student b the most is pair ${scene.worst}, a squared difference of ${f4(scene.worstError)}`, LEFT, 434, AMBER);
    ctx.globalAlpha = 1;
  }
  // The key.
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(LEFT + 5, 463, 5, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'the relevant passage', LEFT + 16, 467);
  ctx.fillStyle = DIM; ctx.beginPath(); ctx.arc(196, 463, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'the other passage', 206, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(346, 461, 18, 3);
  label(ctx, 'the margin between them', 372, 467);
  ctx.strokeStyle = RED; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(567, 463, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  label(ctx, 'no margin: the pair is not ranked', 582, 467);
  ctx.strokeStyle = GHOST; ctx.strokeRect(LEFT + 0.5, 443.5, 18, 9);
  label(ctx, "the teacher's margin, laid over a student's to compare their lengths", LEFT + 26, 452);
  ctx.globalAlpha = 1;
}
