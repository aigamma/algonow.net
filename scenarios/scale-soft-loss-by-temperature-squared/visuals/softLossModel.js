// The lesson's animation, without a DOM: the same softmax, hard_loss,
// soft_loss, slopes, pull, and pulls as solution.py (and the practice answer's
// batch_soft_loss), run on the same ticket (python/fixtures/ticket.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. Every number in the trace is
// text with a fixed number of decimals, as the Python side writes it.
//
// After each rest the figure replays further tickets
// (python/fixtures/alternate-inputs.json), each traced the same way by the
// Python suite in alternate-traces.json. refuseInput() and refuse() turn away
// tickets the captions cannot state truthfully or the canvas has no room for;
// the lesson's own ticket passes every check.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// softmax from solution.py: probabilities from logits, flattened by a temperature above 1.
export function softmax(logits, temperature = 1) {
  const top = Math.max(...logits);
  const weights = logits.map((value) => Math.exp((value - top) / temperature));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

// hard_loss from solution.py: the loss against the label.
export const hardLoss = (student, label) => -Math.log(softmax(student)[label]);

// soft_loss from solution.py: the divergence from the softened teacher to the softened student.
export function softLoss(student, teacher, temperature) {
  const p = softmax(teacher, temperature);
  const q = softmax(student, temperature);
  let total = 0;
  for (let index = 0; index < p.length; index += 1) total += p[index] * Math.log(p[index] / q[index]);
  return total;
}

// slopes from solution.py: the slope of a loss along each logit, measured by nudging it up and down.
export function slopes(loss, logits, step = 1e-6) {
  return logits.map((_, index) => {
    const up = [...logits];
    up[index] += step;
    const down = [...logits];
    down[index] -= step;
    return (loss(up) - loss(down)) / (2 * step);
  });
}

// pull from solution.py: the sizes of the slopes, added up.
export const pull = (loss, logits) => slopes(loss, logits).reduce((sum, slope) => sum + Math.abs(slope), 0);

// pulls from solution.py: the pull of the label term and of the teacher term, with the soft loss times `scale`.
export function pulls(student, teacher, label, temperature, alpha, scale) {
  const fromLabel = alpha * pull((logits) => hardLoss(logits, label), student);
  const fromTeacher = (1 - alpha) * scale * pull((logits) => softLoss(logits, teacher, temperature), student);
  return [fromLabel, fromTeacher];
}

// batch_soft_loss from practice_answer.py: the mean over the examples, times the temperature squared.
export function batchSoftLoss(students, teachers, temperature) {
  let total = 0;
  students.forEach((student, index) => { total += softLoss(student, teachers[index], temperature); });
  return temperature * temperature * total / students.length;
}

export function buildTrace(data) {
  refuseInput(data);
  const { teacher, student, label, alpha } = data;
  // Every number the figure writes, kept with the places it is written to, so that refuse() can tell how near each one
  // comes to rounding the other way.
  const written = [];
  const fixed = (value, places) => { written.push([value, places]); return value.toFixed(places); };
  const percent = (values) => values.map((value) => fixed(100 * value, 1));
  const rows = data.temperatures.map((temperature) => {
    const [fromLabel, fromTeacher] = pulls(student, teacher, label, temperature, alpha, 1);
    const scaled = pulls(student, teacher, label, temperature, alpha, temperature * temperature)[1];
    const soft = softLoss(student, teacher, temperature);
    return { temperature, teacher: percent(softmax(teacher, temperature)), student: percent(softmax(student, temperature)),
      soft: fixed(soft, 4), softScaled: fixed(temperature * temperature * soft, 4), label: fixed(fromLabel, 4),
      shipped: { teacher: fixed(fromTeacher, 4), share: fixed(100 * fromTeacher / (fromLabel + fromTeacher), 1) },
      scaled: { teacher: fixed(scaled, 4), share: fixed(100 * scaled / (fromLabel + scaled), 1) } };
  });
  const { students, teachers, temperature } = data.practice;
  const batch = batchSoftLoss(students, teachers, temperature);
  const trace = { classes: data.classes, label, alpha, rows,
    practice: { temperature, examples: students.length, classes: students[0].length, batch: fixed(batch, 4), perEntry: fixed(batch / students[0].length, 4) } };
  refuse(trace, written);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two distributions, the
// temperature softening them, the shares as shipped, why the teacher fades,
// the shares with the factor, and the practice variation.
const DURATION = { intro: 4.2, soften: 4.6, shipped: 5.0, why: 4.4, fixed: 5.0, practice: 4.6 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { classes, rows, practice } = trace;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const top = (shares) => shares.indexOf([...shares].sort((a, b) => b - a)[0]);
  const teacherTop = top(first.teacher.map(Number));
  const studentTop = top(first.student.map(Number));
  const second = [...last.teacher.map(Number)].sort((a, b) => b - a)[1];
  const secondAt = last.teacher.map(Number).indexOf(second);
  const temps = rows.map((row) => `T = ${row.temperature}`);
  push('intro', `One ticket, ${classes.length} classes, and the label is ${classes[trace.label]}. The teacher says ${classes[teacherTop]} with ${first.teacher[teacherTop]}%. The student says ${classes[studentTop]} with ${first.student[studentTop]}%. Two terms pull on the student: the label, and the teacher's whole distribution.`);
  push('soften', `A temperature softens both distributions, so that the teacher's second choices show. At T = ${last.temperature} the teacher gives ${classes[teacherTop]} ${last.teacher[teacherTop]}% and ${classes[secondAt]} ${last.teacher[secondAt]}%.`);
  push('shipped', `What shipped weighted the two terms half and half. The teacher's share of the pull is ${listed(rows.map((row, index) => `${row.shipped.share}% at ${temps[index]}`))}. The label does nearly all the work.`);
  push('why', `The softer the distributions, the flatter the soft loss. The teacher's pull falls from ${rows.map((row) => row.shipped.teacher).join(' to ')}: about as 1 over T squared.`);
  push('fixed', `Multiply the soft loss by T squared. The teacher's pull is ${listed(rows.map((row) => row.scaled.teacher))}, and its share ${listed(rows.map((row) => `${row.scaled.share}%`))}. Raising the temperature no longer turns the teacher down.`);
  push('practice', `Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it ${practice.classes} times too small: ${practice.perEntry} where ${practice.batch} belongs.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: as each class appears, its two bars grow out from the axis, the value riding the end of the
// bar; the temperature flattens them as before; each share bar sweeps out from the left with the teacher's part in
// proportion all the way, its share riding the end; the headings, the lines of pulls and the practice line drop in.
export const DROP = 8;
const GROW_AT = 0.4, GROW_EVERY = 0.5, GROW_FOR = 0.5, SWEEP_FOR = 0.9;
const SOFTEN_AT = [0.6, 2.4];          // when the bars move from one temperature to the next
const SOFTEN_TAKES = 1.2;
const ROW_FROM = 0.6, ROW_EVERY = 1.2; // each temperature's share bar in turn

// The drawable state at `elapsed` seconds: the two distributions at the
// temperature on show, the share bars that have appeared, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { rows } = trace;

  // How far along the list of temperatures the distributions are: 0 is the first, 1 the second, and so on.
  let stage = 0;
  rows.slice(1).forEach((_, index) => { stage += state('soften', SOFTEN_AT[index] ?? SOFTEN_AT[SOFTEN_AT.length - 1] + (index - 1) * 1.8, SOFTEN_TAKES); });
  const from = rows[Math.min(rows.length - 1, Math.floor(stage))];
  const to = rows[Math.min(rows.length - 1, Math.floor(stage) + 1)];
  const part = stage - Math.floor(stage);
  const blend = (key) => from[key].map((value, index) => Number(value) + (Number(to[key][index]) - Number(value)) * part);
  const shown = beatIndex > 0 ? trace.classes.length : (local >= 0.4 ? Math.min(trace.classes.length, Math.floor((local - 0.4) / 0.5) + 1) : 0);

  const bars = (kind, key) => rows.map((row, index) => ({ temperature: row.temperature, share: Number(row[key].share), shareText: row[key].share, pull: row[key].teacher,
    alpha: state(kind, ROW_FROM + index * ROW_EVERY, 0.5), sweep: state(kind, ROW_FROM + index * ROW_EVERY, SWEEP_FOR) }));
  // How far each class's bars have grown out from the axis since the class appeared.
  const grow = trace.classes.map((name, index) => (beatIndex > 0 ? 1 : ramp(local, GROW_AT + index * GROW_EVERY, GROW_FOR)));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, classes: trace.classes, label: trace.label, alpha: trace.alpha,
    temperature: part >= 0.5 ? to.temperature : from.temperature, settled: part === 0,
    teacher: blend('teacher'), student: blend('student'), classesShown: shown, grow,
    shipped: bars('shipped', 'shipped'), shippedPulls: state('why', 0.6, 0.6),
    scaled: bars('fixed', 'scaled'), scaledPulls: state('fixed', ROW_FROM + rows.length * ROW_EVERY, 0.5),
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const TEACHER_TINT = '#5fd4d0', STUDENT_TINT = '#b78cff', LABEL_TINT = '#8696b8';
export const COLOR = { ink: INK, green: GREEN, amber: AMBER, teacher: TEACHER_TINT, student: STUDENT_TINT, label: LABEL_TINT };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, RIGHT = 468;
export const DIST_Y = 76, DIST_ROW = 19, DIST_BAR_X = 62, DIST_SCALE = 3.2;      // pixels for one percent
export const SHARE_Y = 232, SHARE_ROW = 30, SHARE_BAR_X = 52, SHARE_W = 280, SHARE_H = 16;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawDistribution(ctx, scene, x, title, values, tint) {
  label(ctx, `${title} at T = ${scene.temperature}`, x, DIST_Y - 12);
  scene.classes.forEach((name, index) => {
    if (index >= scene.classesShown) return;
    const y = DIST_Y + index * DIST_ROW;
    label(ctx, name, x, y + 11, index === scene.label ? INK : DIM);
    const width = values[index] * DIST_SCALE * ease(scene.grow[index]);   // the bar grows out, its value riding its end
    ctx.fillStyle = tint;
    ctx.fillRect(x + DIST_BAR_X, y, width, 13);
    label(ctx, `${values[index].toFixed(1)}%`, x + DIST_BAR_X + width + 8, y + 11, INK);
  });
}

function drawShares(ctx, bars, x, title, color, pullsAlpha) {
  if (bars[0].alpha <= 0) return;
  ctx.globalAlpha = bars[0].alpha;
  label(ctx, title, x, SHARE_Y - 14 - DROP * (1 - ease(bars[0].alpha)));
  ctx.globalAlpha = 1;
  bars.forEach((bar, index) => {
    if (bar.alpha <= 0) return;
    const y = SHARE_Y + index * SHARE_ROW;
    // The bar sweeps out from the left, the teacher's part in proportion all the way, its share riding the end.
    const sweep = ease(bar.sweep);
    const teacherWidth = SHARE_W * bar.share / 100;
    const labelWidth = (SHARE_W - teacherWidth) * sweep;
    ctx.globalAlpha = bar.alpha;
    label(ctx, `T = ${bar.temperature}`, x, y + 12, INK);
    ctx.fillStyle = LABEL_TINT;
    ctx.fillRect(x + SHARE_BAR_X, y, labelWidth, SHARE_H);
    ctx.fillStyle = color;
    ctx.fillRect(x + SHARE_BAR_X + labelWidth, y, teacherWidth * sweep, SHARE_H);
    label(ctx, `${bar.shareText}%`, x + SHARE_BAR_X + SHARE_W * sweep + 10, y + 12, color);
    ctx.globalAlpha = 1;
  });
  if (pullsAlpha > 0) {
    ctx.globalAlpha = pullsAlpha;
    label(ctx, `the teacher's pull: ${bars.map((bar) => bar.pull).join(', ')}`, x, SHARE_Y + bars.length * SHARE_ROW + 12 - DROP * (1 - ease(pullsAlpha)), color);
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'weight the soft loss by T squared, so that the teacher keeps its share', LEFT, 36, INK, 13);
  drawDistribution(ctx, scene, LEFT, 'the teacher', scene.teacher, TEACHER_TINT);
  drawDistribution(ctx, scene, RIGHT, 'the student', scene.student, STUDENT_TINT);
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(LEFT, 176.5); ctx.lineTo(W - LEFT, 176.5); ctx.stroke();

  if (scene.shipped[0].alpha > 0) {
    ctx.globalAlpha = scene.shipped[0].alpha;
    label(ctx, `who pulls on the student: the label, and the teacher (alpha ${scene.alpha})`, LEFT, 198 - DROP * (1 - ease(scene.shipped[0].alpha)), INK, 11.5);
    ctx.globalAlpha = 1;
  }
  drawShares(ctx, scene.shipped, LEFT, 'what shipped: the soft loss as it is', AMBER, scene.shippedPulls);
  drawShares(ctx, scene.scaled, RIGHT, 'this lesson: the soft loss times T squared', GREEN, scene.scaledPulls);
  if (scene.practice > 0) {
    const practice = scene.practiceTrace;
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: a batch is averaged over its ${practice.examples} examples, not its ${practice.examples * practice.classes} entries: ${practice.batch}, not ${practice.perEntry}`, LEFT, 376 - DROP * (1 - ease(scene.practice)), AMBER);
    ctx.globalAlpha = 1;
  }

  // The key.
  ctx.fillStyle = LABEL_TINT; ctx.fillRect(LEFT, 424, 22, 11);
  ctx.fillStyle = AMBER; ctx.fillRect(300, 424, 22, 11);
  ctx.fillStyle = GREEN; ctx.fillRect(574, 424, 22, 11);
  label(ctx, 'the label\'s part of the pull', LEFT + 30, 434);
  label(ctx, 'the teacher\'s part, as shipped', 330, 434);
  label(ctx, 'the teacher\'s part, with T squared', 604, 434);
  label(ctx, 'the pull of a term is measured by nudging each of the student\'s logits and adding up the slopes', LEFT, 460);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// refuseInput() and refuse() turn away a ticket the figure cannot draw truthfully: the captions would say what is not
// so, or the canvas has no room for it. refuseInput() looks at the ticket before the lesson's functions run on it, and
// refuse() at what they give. The lesson's own ticket passes every check, and so do the further inputs.
// The pulls are measured by nudging logits, which magnifies the last bits in which JavaScript's exp and log differ
// from Python's: over 4,000 tickets, the numbers the figure writes came out up to 0.0002 of a last place apart in the
// two languages at temperatures up to 10, and up to 0.0009 at 20. A number written within ROUND_APART of a place of
// where it would round the other way, ten times that gap, could be written otherwise by the Python solution.
export const ROUND_APART = 0.002;
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const why = (text) => { throw new Error(`this ticket cannot be drawn truthfully: ${text}`); };
// How far a number is from where it would round the other way, in parts of the last place it is written to.
export const margin = (value, places) => { const scaled = value * 10 ** places; return Math.abs(scaled - Math.floor(scaled) - 0.5); };

export function refuseInput(data) {
  const { classes, teacher, student, label, alpha, temperatures, practice } = data;
  // A row of bars for each class ends above the line at 176 px, five rows at most; each class is written before its
  // bars, which start 62 px in, and eight letters of 10.5 px, at 0.62 em, end 52 px in.
  if (classes.length < 2 || classes.length > 5) why(`it has ${plural(classes.length, 'class', 'classes')}: the figure draws two to five, a row of bars for each above the line at 176 px`);
  classes.forEach((name, index) => {
    if (typeof name !== 'string' || !/^[a-z]{1,8}$/.test(name) || classes.indexOf(name) !== index) why(`the class ${JSON.stringify(name)} is not a name of its own in one to eight small letters, written before its bars`);
  });
  // With every logit from -15 to 15, no probability is exactly 0 or 1 in floating point, so every logarithm and every
  // share is a number, and the practice's loss stays under 1000, written in digits as Python writes it.
  const logits = (row) => Array.isArray(row) && row.length === classes.length && row.every((value) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 15);
  if (!logits(teacher) || !logits(student)) why(`the teacher and the student each need ${classes.length} logits, one for each class, each from -15 to 15, where no probability is exactly 0 or 1`);
  if (!Number.isInteger(label) || label < 0 || label >= classes.length) why(`the label ${label} is not one of the ${classes.length} classes`);
  if (alpha !== 0.5) why(`alpha is ${alpha}: the captions say what shipped weighted the two terms half and half`);
  // The step that softens moves the bars twice, and the steps that share sweep out three bars each.
  if (temperatures.length !== 3) why(`it has ${plural(temperatures.length, 'temperature')}: the steps that soften and share have time for three`);
  if (temperatures[0] !== 1) why(`the first temperature is ${temperatures[0]}: the intro says what the teacher and the student say at T = 1`);
  temperatures.forEach((temperature, index) => {
    if (!Number.isInteger(temperature) || temperature > 10 || (index > 0 && temperature <= temperatures[index - 1])) why(`the temperature ${temperature} is not a whole number above the one before it, up to 10, where the two languages write the pulls alike`);
  });
  const { students, teachers } = practice;
  if (students.length < 2 || teachers.length !== students.length) why(`the practice batch has ${plural(students.length, 'student')} and ${plural(teachers.length, 'teacher')}: the practice line averages two examples or more, each with its teacher`);
  if (![...students, ...teachers].every(logits)) why(`every example of the practice batch needs ${classes.length} logits, one for each class, each from -15 to 15`);
  if (!Number.isInteger(practice.temperature) || practice.temperature < 1 || practice.temperature > 10) why(`the practice's temperature ${practice.temperature} is not a whole number from 1 to 10, like the figure's own`);
}

export function refuse(trace, written) {
  const { classes, rows } = trace;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const ranked = (values) => values.map(Number).sort((a, b) => b - a);
  // The intro names the one class the teacher says and the one the student says; the step that softens names the
  // teacher's first two choices at the last temperature.
  for (const who of ['teacher', 'student']) {
    const [top, next] = ranked(first[who]);
    if (top === next) why(`at T = 1 the ${who} gives two classes ${top.toFixed(1)}%: the intro names the one class it says`);
  }
  const lasts = ranked(last.teacher);
  if (lasts[0] === lasts[1] || lasts[1] === lasts[2]) why(`at T = ${last.temperature} the teacher gives ${lasts.slice(0, 3).map((value) => `${value.toFixed(1)}%`).join(', ')}: the step that softens names its first two choices, each a class of its own`);
  // Each value is written after its bar: a student's 100.0% would run past the right edge.
  for (const row of rows) {
    const index = row.student.findIndex((value) => Number(value) >= 100);
    if (index >= 0) why(`at T = ${row.temperature} the student gives ${classes[index]} ${row.student[index]}%: written after its bar, it runs past the right edge`);
  }
  // What the captions say: the teacher's pull falls, about as 1 over T squared, so that times T squared it stays within
  // a quarter of itself; as shipped the label does nearly all the work at the last temperature, the teacher under 5%;
  // and with the factor the teacher keeps its share, within 5 points. solution.py asserts the last two for the
  // lesson's own ticket.
  const pulled = rows.map((row) => row.shipped.teacher);
  if (pulled.some((value, index) => index > 0 && Number(value) >= Number(pulled[index - 1]))) why(`the teacher's pull goes ${pulled.join(', ')}: the captions say it falls`);
  const times = rows.map((row) => row.scaled.teacher);
  if (Math.max(...times.map(Number)) > 1.25 * Math.min(...times.map(Number))) why(`the teacher's pull times T squared goes ${times.join(', ')}: the captions say the pull falls about as 1 over T squared, which keeps that within a quarter of itself`);
  if (Number(last.shipped.share) >= 5) why(`as shipped the teacher has ${last.shipped.share}% of the pull at T = ${last.temperature}: the captions say the label does nearly all the work, the teacher under 5%`);
  const shares = rows.map((row) => row.scaled.share);
  if (Math.max(...shares.map(Number)) - Math.min(...shares.map(Number)) >= 5) why(`with the factor the teacher's share goes ${shares.map((share) => `${share}%`).join(', ')}: the title says it keeps its share, within 5 points`);
  const near = written.find(([value, places]) => margin(value, places) < ROUND_APART);
  if (near) why(`${near[0].toFixed(near[1] + 4)} is written to ${near[1]} places, within ${ROUND_APART} of a place of where it would round the other way: the Python solution could write it otherwise`);
  // Under these limits no caption is read faster than sixty characters a second: a test fills every caption with the
  // longest names and numbers they allow and measures it.
}
