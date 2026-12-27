// The lesson's animation, without a DOM: the same tally, interval,
// as_shipped, verdict, needed, and visible as solution.py (and the
// needed_apart of the practice answer), run on the same pilot and the same
// two comparisons (python/fixtures/comparison.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

export const NEW = 'the new prompt is better', OLD = 'the old prompt is better', UNSURE = 'cannot tell';

// tally: on how many questions only the new prompt was right, on how many only the old one, and how many there are.
// A mark is two digits, the old prompt first.
export function tally(marks) {
  let won = 0, lost = 0;
  for (const pair of marks) {
    if (pair === '01') won += 1;
    else if (pair === '10') lost += 1;
  }
  return { won, lost, questions: marks.length };
}

// interval: the difference on these questions, and 1.96 standard errors to either side.
export function interval(won, lost, questions) {
  const difference = (won - lost) / questions;
  const disagree = (won + lost) / questions;
  const error = Math.sqrt((disagree - difference * difference) / questions);
  return { difference, low: difference - 1.96 * error, high: difference + 1.96 * error };
}

// as_shipped: whichever prompt is ahead is the better one.
export const asShipped = (won, lost) => (won > lost ? NEW : (lost > won ? OLD : 'a tie'));

// verdict: a prompt is better only when the whole range lies on its side of zero.
export function verdict(won, lost, questions) {
  const { low, high } = interval(won, lost, questions);
  return low > 0 ? NEW : (high < 0 ? OLD : UNSURE);
}

// needed: how many questions a comparison needs to see a difference.
export const needed = (disagree, difference, far) => Math.ceil(far * far * (disagree - difference * difference) / (difference * difference));

// visible: the smallest difference that so many questions can show.
export const visible = (disagree, questions, far) => Math.sqrt(far * far * disagree / (questions + far * far));

// needed_apart of the practice answer: how many questions each of two prompts needs on questions of its own.
export function neededApart(shareOld, shareNew, far) {
  const difference = shareNew - shareOld;
  if (difference === 0) return null;
  return Math.ceil(far * far * (shareOld * (1 - shareOld) + shareNew * (1 - shareNew)) / (difference * difference));
}

const six = (value) => Math.round(value * 1e6) / 1e6;
const four = (value) => Math.round(value * 1e4) / 1e4;

export function buildTrace(data) {
  const { matters, far } = data;
  const pilot = tally(data.pilot);
  const disagree = (pilot.won + pilot.lost) / pilot.questions;
  const comparisons = data.comparisons.map(([name, won, lost, questions]) => {
    const range = interval(won, lost, questions);
    return { name, won, lost, questions, difference: six(range.difference), low: six(range.low), high: six(range.high), visible: six(visible(disagree, questions, far)), asShipped: asShipped(won, lost), verdict: verdict(won, lost, questions) };
  });
  const { shareOld, shareNew } = data.practice;
  return { matters, far, pilot: { marks: data.pilot, won: pilot.won, lost: pilot.lost, questions: pilot.questions, disagree }, needed: needed(disagree, matters, far), comparisons,
    curve: data.sizes.map((size) => [size, six(visible(disagree, size, far))]),
    practice: { shareOld, shareNew, each: neededApart(shareOld, shareNew, far), curve: data.practice.differences.map((difference) => [neededApart(shareOld, four(shareOld + difference), far), difference]) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The pilot, the comparison that
// shipped, its range, what each number of questions can show, the number that
// the rule gives, the comparison run again, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.2, range: 4.6, curve: 4.6, rule: 4.4, again: 4.4, practice: 4.2 };
// A share as points with one decimal, a count with commas, and a share as a whole percent.
export const points = (value) => (100 * value).toFixed(1);
export const whole = (count) => String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const percent = (share) => (100 * share).toFixed(0);
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${whole(count)} ${many}`);
export const lead = (row) => (row.won > row.lost ? `the new prompt is ahead by ${row.won - row.lost}` : (row.lost > row.won ? `the old prompt is ahead by ${row.lost - row.won}` : 'the two prompts are level'));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { matters, pilot, comparisons, curve, practice } = trace;
  const [first, second] = comparisons;
  const begin = curve[0], end = curve[curve.length - 1];
  push('start', `The pilot: ${several(pilot.questions, 'question', 'questions')}, each answered by both prompts. On ${pilot.won + pilot.lost} of them only one of the two was right, so the prompts disagree on ${percent(pilot.disagree)} percent of the questions.`);
  push('shipped', `The comparison that shipped: on ${several(first.questions, 'question', 'questions')} ${lead(first)}${first.won === first.lost ? '' : `, ${points(Math.abs(first.difference))} points`}. As shipped, whoever is ahead is the better prompt: ${first.asShipped}.`);
  push('range', `The true difference could well lie anywhere from ${points(first.low)} to ${points(first.high)} points. ${first.verdict === UNSURE ? 'That range holds zero, so with the rule this comparison cannot tell.' : `That range is clear of zero, so with the rule too ${first.verdict}.`}`);
  push('curve', `The curve is the smallest difference that a comparison can show: ${points(begin[1])} points with ${whole(begin[0])} questions, falling to ${points(end[1])} with ${whole(end[0])}. The comparison that shipped, with ${several(first.questions, 'question', 'questions')}, could show ${points(first.visible)} points or more.`);
  push('rule', `The rule writes down the smallest difference that matters before anything is compared: ${percent(matters)} points. Where the prompts disagree on ${percent(pilot.disagree)} percent of the questions, that takes ${whole(trace.needed)} questions.`);
  push('again', `Run again on ${several(second.questions, 'question', 'questions')}, ${lead(second)}: ${points(second.difference)} points, and the range runs from ${points(second.low)} to ${points(second.high)}. ${second.verdict === UNSURE ? 'It still holds zero: cannot tell.' : `It is clear of zero: ${second.verdict}.`}`);
  push('practice', `Practice variation: two prompts that answer different questions, ${percent(practice.shareOld)} and ${percent(practice.shareNew)} percent right, ${practice.each === null ? 'have no difference to see' : `need ${whole(practice.each)} questions each`}. No question is shared, so nothing cancels, and the curve lies higher.`);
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The pilot: how many of its squares stand there, and the count of the disagreements.
    squares: Math.ceil(state('start', 0.4, 1.6) * trace.pilot.marks.length),
    pilotNote: state('start', 2.4, 0.5),
    // The comparison that shipped: the scale, the difference as a dot, and what shipped says.
    scale: state('shipped', 0.3, 0.5),
    shippedDot: state('shipped', 0.9, 0.5),
    shippedSaid: state('shipped', 2.2, 0.5),
    // Its range grows from the dot to both ends, and then the rule speaks.
    shippedRange: state('range', 0.4, 1.4),
    ruleSaid: state('range', 2.4, 0.5),
    // The chart: its axes, the curve from left to right, and the mark of the comparison that shipped.
    chart: state('curve', 0.3, 0.5),
    curve: state('curve', 0.9, 1.8),
    shippedMark: state('curve', 3.0, 0.5),
    shippedLine: state('curve', 3.6, 0.5),
    // The difference that matters as a line across the chart, and the number of questions at which the curve meets it.
    target: state('rule', 0.4, 0.8),
    ruleMark: state('rule', 1.6, 0.5),
    // The comparison run again: its dot, its range, and the verdict of the rule.
    againDot: state('again', 0.4, 0.5),
    againRange: state('again', 1.0, 1.2),
    againSaid: state('again', 2.6, 0.5),
    ruleLine: state('again', 3.2, 0.5),
    // The practice variation: its own curve and its own number of questions.
    practiceCurve: state('practice', 0.4, 1.6),
    practiceMark: state('practice', 2.2, 0.5),
    practiceLine: state('practice', 2.8, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// On the left the pilot as a grid of squares and, under it, the range of each comparison on a scale of points; on
// the right a chart of the smallest difference that each number of questions can show.
export const X_NOTE = 28, PILOT = { left: 36, top: 84, cell: 13, step: 16, columns: 10 }, X_PILOT_NOTE = 212;
export const SCALE = { left: 56, right: 396, most: 0.08 }, TICKS = [-0.08, -0.04, 0, 0.04, 0.08], ROW_FIRST = 206, ROW_SECOND = 284, AXIS = 320;
export const CHART = { left: 500, right: 850, top: 84, bottom: 320, most: 0.10 }, X_CHART_TITLE = 470;
export const pilotX = (place) => PILOT.left + (place % PILOT.columns) * PILOT.step;
export const pilotY = (place) => PILOT.top + Math.floor(place / PILOT.columns) * PILOT.step;
// A difference on the scale of the ranges: zero in the middle, and 8 points at either end.
export const scaleX = (value) => SCALE.left + (Math.max(-SCALE.most, Math.min(SCALE.most, value)) + SCALE.most) / (2 * SCALE.most) * (SCALE.right - SCALE.left);
// A number of questions and a difference in the chart: no questions at the left, and 10 points at the top.
export const chartX = (questions, most) => CHART.left + Math.min(1, questions / most) * (CHART.right - CHART.left);
export const chartY = (value) => CHART.bottom - Math.min(1, value / CHART.most) * (CHART.bottom - CHART.top);

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx, fromX, fromY, toX, toY, color, width) {
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A curve through some places, in one stroke.
function path(ctx, places, color, width) {
  ctx.beginPath();
  places.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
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
  const { matters, pilot, comparisons, curve, practice } = trace;
  const [first, second] = comparisons;
  const most = curve[curve.length - 1][0];
  label_(ctx, 'how many questions a comparison of two prompts needs', X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is the range in which the true difference could well lie; a winner is named only when it is clear of zero', X_NOTE, 50, DIM);

  // The pilot: a square for every question, bright where only one of the two prompts was right.
  if (scene.squares > 0) {
    label_(ctx, `the pilot: ${several(pilot.questions, 'question', 'questions')}, each answered by both prompts`, PILOT.left, 76, DIM);
    pilot.marks.slice(0, scene.squares).forEach((pair, place) => {
      ctx.fillStyle = pair === '01' || pair === '10' ? INK : TRACK;
      ctx.fillRect(pilotX(place), pilotY(place), PILOT.cell, PILOT.cell);
    });
  }
  say(scene.pilotNote, `the prompts disagree on ${pilot.won + pilot.lost} of ${pilot.questions}:`, X_PILOT_NOTE, 104, INK);
  say(scene.pilotNote, `${percent(pilot.disagree)} percent`, X_PILOT_NOTE, 120, INK);

  // The scale of the ranges, in points.
  if (scene.scale > 0) {
    ctx.globalAlpha = scene.scale;
    label_(ctx, 'the difference between the two prompts, in points', PILOT.left, 172, DIM);
    line(ctx, SCALE.left, AXIS, SCALE.right, AXIS, TRACK, 1);
    ctx.globalAlpha = 1;
    for (const tick of TICKS) say(scene.scale, String(Math.round(100 * tick)), scaleX(tick), AXIS + 16, DIM, 10.5, 'center');
  }
  // One comparison: its difference as a dot, a short line at zero, and its range as a bar with two ends that grows
  // from the dot.
  const row = (one, y, dotOn, rangeOn) => {
    if (dotOn <= 0) return;
    const middle = scaleX(one.difference);
    say(dotOn, `${one.name}: ${several(one.questions, 'question', 'questions')}, ${lead(one)}`, PILOT.left, y - 14, INK);
    ctx.globalAlpha = dotOn;
    line(ctx, scaleX(0), y - 12, scaleX(0), y + 12, DIM, 1);
    if (rangeOn > 0) {
      const from = middle + (scaleX(one.low) - middle) * rangeOn, to = middle + (scaleX(one.high) - middle) * rangeOn;
      line(ctx, from, y, to, y, INK, 1.5);
      line(ctx, from, y - 5, from, y + 5, INK, 1.5);
      line(ctx, to, y - 5, to, y + 5, INK, 1.5);
    }
    dot(ctx, middle, y, 4, INK);
    ctx.globalAlpha = 1;
  };
  row(first, ROW_FIRST, scene.shippedDot, scene.shippedRange);
  say(scene.shippedSaid, `as shipped: ${first.asShipped}`, PILOT.left, ROW_FIRST + 22, RED);
  say(scene.ruleSaid, `with the rule: ${first.verdict}`, PILOT.left, ROW_FIRST + 38, GREEN);
  row(second, ROW_SECOND, scene.againDot, scene.againRange);
  say(scene.againSaid, `with the rule: ${second.verdict}`, PILOT.left, ROW_SECOND + 22, GREEN);

  // The chart: the smallest difference that a comparison can show, against its number of questions.
  if (scene.chart > 0) {
    ctx.globalAlpha = scene.chart;
    label_(ctx, 'the smallest difference a comparison can show, in points', X_CHART_TITLE, 76, DIM);
    line(ctx, CHART.left, CHART.top, CHART.left, CHART.bottom, TRACK, 1);
    line(ctx, CHART.left, CHART.bottom, CHART.right, CHART.bottom, TRACK, 1);
    ctx.globalAlpha = 1;
    for (const value of [0, 0.05, 0.10]) say(scene.chart, String(Math.round(100 * value)), CHART.left - 8, chartY(value) + 4, DIM, 10.5, 'right');
    for (const part of [0, 0.25, 0.5, 0.75, 1]) say(scene.chart, whole(Math.round(part * most)), chartX(part * most, most), AXIS + 16, DIM, 10.5, 'center');
    say(scene.chart, 'questions', (CHART.left + CHART.right) / 2, AXIS + 32, DIM, 10.5, 'center');
  }
  if (scene.curve > 0) path(ctx, curve.slice(0, Math.max(2, Math.ceil(scene.curve * curve.length))).map(([questions, value]) => [chartX(questions, most), chartY(value)]), INK, 1.5);
  // The difference that matters: a dotted line across the chart.
  if (scene.target > 0) {
    ctx.fillStyle = INK;
    for (let x = CHART.left; x < CHART.left + scene.target * (CHART.right - CHART.left); x += 8) ctx.fillRect(x, chartY(matters) - 0.5, 4, 1);
    say(scene.target >= 1 ? 1 : 0, `what matters: ${percent(matters)} points`, CHART.left + 8, chartY(matters) + 16, INK);
  }
  // The practice variation: the curve of two prompts on different questions, and the number that each of them needs.
  if (scene.practiceCurve > 0) path(ctx, practice.curve.slice(0, Math.max(2, Math.ceil(scene.practiceCurve * practice.curve.length))).map(([questions, value]) => [chartX(questions, most), chartY(value)]), AMBER, 1.5);
  // A mark on the chart: a dot, a line down to the number of questions, and a few words.
  const mark = (alpha, questions, value, color, text, textX, textY, down) => {
    if (alpha <= 0) return;
    const x = chartX(questions, most), y = chartY(value);
    ctx.globalAlpha = alpha;
    if (down) line(ctx, x, y, x, CHART.bottom, color, 1);
    dot(ctx, x, y, 4, color);
    ctx.globalAlpha = 1;
    say(alpha, text, x + textX, y + textY, color);
  };
  mark(scene.shippedMark, first.questions, first.visible, RED, `${several(first.questions, 'question', 'questions')}: ${points(first.visible)} points`, 18, -3, false);
  mark(scene.ruleMark, trace.needed, matters, GREEN, whole(trace.needed), 7, 24, true);
  if (practice.each !== null) mark(scene.practiceMark, practice.each, Math.abs(practice.shareNew - practice.shareOld), AMBER, `${whole(practice.each)} each`, 7, -8, true);

  say(scene.shippedLine, `as shipped: ${first.asShipped}, for a lead of ${Math.abs(first.won - first.lost)} on ${whole(first.questions)} questions, which can show ${points(first.visible)} points or more`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${whole(trace.needed)} questions for ${percent(matters)} points; on ${whole(second.questions)} the range is ${points(second.low)} to ${points(second.high)}: ${second.verdict}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.each === null ? 'practice: two prompts with the same share have no difference to see' : `practice: on different questions, ${whole(practice.each)} for each prompt, where ${whole(trace.needed)} are enough for both on the same questions`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = INK;
  ctx.fillRect(29, 441, 11, 11);
  label_(ctx, 'a question on which the prompts disagree', 48, 451);
  line(ctx, 346, 447, 368, 447, INK, 1.5);
  line(ctx, 346, 443, 346, 451, INK, 1.5);
  line(ctx, 368, 443, 368, 451, INK, 1.5);
  dot(ctx, 357, 447, 3, INK);
  label_(ctx, 'a range', 376, 451);
  dot(ctx, 449, 447, 4, RED);
  label_(ctx, 'as shipped', 460, 451);
  dot(ctx, 563, 447, 4, GREEN);
  label_(ctx, 'the rule', 574, 451);
  line(ctx, 654, 447, 672, 447, AMBER, 1.5);
  label_(ctx, 'practice: different questions', 680, 451);
}
