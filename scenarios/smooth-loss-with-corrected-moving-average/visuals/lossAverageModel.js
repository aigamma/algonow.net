// The lesson's animation, without a DOM: the same smoothed_shipped, smoothed,
// and steps_until_close as solution.py (and the practice answer's spikes), run
// on the same losses (python/fixtures/losses.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const refuse = (message) => Object.assign(new Error(message), { name: 'ValueError' });

// smoothed_shipped from solution.py: a moving average that starts at 0.
export function smoothedShipped(losses, beta) {
  let average = 0;
  const curve = [];
  for (const loss of losses) {
    average = beta * average + (1 - beta) * loss;
    curve.push(average);
  }
  return curve;
}

// smoothed from solution.py: the average divided by the share that real losses have filled.
export function smoothed(losses, beta) {
  if (!(beta >= 0 && beta < 1)) throw refuse('beta has to be at least 0 and below 1');
  let average = 0;
  const curve = [];
  losses.forEach((loss, index) => {
    const step = index + 1;
    average = beta * average + (1 - beta) * loss;
    curve.push(average / (1 - beta ** step));
  });
  return curve;
}

// steps_until_close from solution.py: the first step at which the curve from 0 is within the tolerance.
export function stepsUntilClose(beta, tolerance) {
  if (!(beta >= 0 && beta < 1) || !(tolerance > 0)) throw refuse('beta has to be at least 0 and below 1, and the tolerance above 0');
  let step = 1;
  while (beta ** step > tolerance) step += 1;
  return step;
}

// spikes from practice_answer.py: the steps whose loss is more than `factor` times the curve at the step before.
export function spikes(losses, curve, factor) {
  const found = [];
  for (let index = 1; index < losses.length; index += 1) {
    if (losses[index] > factor * curve[index - 1]) found.push(index + 1);
  }
  return found;
}

const risesOf = (curve) => curve.filter((value, index) => index > 0 && value > curve[index - 1]).length;

export function buildTrace(data) {
  const { beta, losses, run, factor } = data;
  const shipped = smoothedShipped(losses, beta);
  const right = smoothed(losses, beta);
  const curve = smoothed(run, beta);
  const found = spikes(run, curve, factor);
  const spike = found[0];
  return {
    beta,
    steps: losses.map((loss, index) => ({ step: index + 1, loss: loss.toFixed(2), shipped: shipped[index].toFixed(4),
      filled: (1 - beta ** (index + 1)).toFixed(4), corrected: right[index].toFixed(4) })),
    rises: { loss: risesOf(losses), shipped: risesOf(shipped), corrected: risesOf(right), of: losses.length - 1 },
    until: data.betas.map((value) => ({ beta: value, step: stepsUntilClose(value, data.tolerance) })),
    practice: { factor, spikes: found, loss: run[spike - 1].toFixed(2), before: curve[spike - 2].toFixed(4),
      alarms: spikes(run, smoothedShipped(run, beta), factor) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The losses, the average as
// shipped after one step, its climb, the share that is filled, the division,
// the corrected curve, how long the old curve stays too low, and the practice
// variation.
const DURATION = { intro: 4.0, start: 4.4, climb: 4.6, share: 4.6, divide: 4.4, corrected: 4.4, howlong: 4.2, practice: 4.4 };

const two = (text) => Number(text).toFixed(2);
const three = (text) => Number(text).toFixed(3);
export const percent = (text) => `${Math.round(Number(text) * 100)}%`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { steps, rises, until, practice, beta } = trace;
  const first = steps[0];
  const last = steps[steps.length - 1];
  const middle = steps[Math.floor(steps.length / 2) - 1];
  push('intro', `The loss of the first ${steps.length} steps of a run. It goes up at ${rises.loss} of the ${rises.of} steps, and still falls, from ${first.loss} to ${last.loss}.`);
  push('start', `As shipped, the average starts at 0. Every step keeps ${beta} of it and adds ${(1 - beta).toFixed(1)} of the loss, so after 1 step it is ${two(first.shipped)}.`);
  push('climb', `Step by step it climbs toward the loss, and after ${steps.length} steps it is ${two(last.shipped)}. It rose at ${rises.shipped} of ${rises.of} steps, while the loss fell.`);
  push('share', `Why: the 0 it started from still fills part of the average. Real losses fill ${percent(first.filled)} of it after 1 step, ${percent(middle.filled)} after ${middle.step}, and ${percent(last.filled)} after ${last.step}.`);
  push('divide', `So divide by the share that is filled. After 1 step, ${three(first.shipped)} divided by ${three(first.filled)} is ${two(first.corrected)}: the first loss itself.`);
  push('corrected', `The corrected curve goes from ${two(first.corrected)} to ${two(last.corrected)}. It falls as the loss does, and rises at ${rises.corrected} of ${rises.of} steps.`);
  push('howlong', `With a beta of ${until[0].beta}, the curve that starts at 0 is more than 5% too low until step ${until[0].step}. With a beta of ${until[1].beta}, until step ${until[1].step}.`);
  push('practice', `Practice variation: a loss of ${practice.loss} at step ${practice.spikes[0]}, against an average of ${two(practice.before)} before it, is a spike. Against the curve from 0, steps ${practice.alarms[0]} to ${practice.alarms[practice.alarms.length - 1]} would all be spikes.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
const lastOn = (list) => list.reduce((best, value, index) => (value > 0 ? index : best), -1);

// The drawable state at `elapsed` seconds: which losses, which points of the
// two curves, and which bars are on show, the step whose numbers the panel
// holds, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const steps = trace.steps.map((step, index) => ({ ...step,
    dot: state('intro', 0.4 + index * 0.2, 0.25),
    old: index === 0 ? state('start', 0.8, 0.3) : state('climb', 0.5 + (index - 1) * 0.3, 0.25),
    bar: state('share', 0.5 + index * 0.25, 0.3),
    right: index === 0 ? state('divide', 1.2, 0.3) : state('corrected', 0.5 + (index - 1) * 0.28, 0.25) }));
  // The step whose numbers the panel holds: the last one that the newest thing on show has reached.
  const reached = { intro: 'dot', start: 'old', climb: 'old', share: 'bar', divide: 'right', corrected: 'right' }[beat.kind];
  const focus = reached ? Math.max(0, lastOn(steps.map((step) => step[reached]))) : steps.length - 1;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, steps, focus, beta: trace.beta, rises: trace.rises, until: trace.until, practice: trace.practice,
    zero: state('start', 0.3, 0.4),
    climbed: state('climb', 3.9, 0.4),
    shareTitle: state('share', 0.2, 0.3),
    fell: state('corrected', 3.7, 0.4),
    howlong: state('howlong', 0.5, 0.5),
    spike: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', LOSS = '#8696b8', SHARE = '#b78cff', TEAL = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, X0 = 100, DX = 44, Y0 = 300, UNIT = 90, BAR_Y = 390, BAR_H = 60, PANEL = 664;
const xOf = (index) => X0 + index * DX;
const yOf = (value) => Y0 - value * UNIT;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, radius, color, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A curve through the points that are on show: each piece comes in with the point it leads to.
function curve(ctx, points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (let index = 1; index < points.length; index += 1) {
    const alpha = Math.min(points[index - 1].alpha, points[index].alpha);
    if (alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(points[index - 1].x, points[index - 1].y);
    ctx.lineTo(points[index].x, points[index].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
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
  const { steps, rises, until, practice } = scene;
  const last = steps[steps.length - 1];
  const end = xOf(steps.length - 1);
  label(ctx, 'a moving average that starts at 0, and one that is right from the first step', LEFT, 30, INK, 13);

  // The scale of the loss.
  for (const value of [0, 0.5, 1, 1.5, 2, 2.5]) {
    ctx.fillStyle = LINE;
    ctx.fillRect(48, yOf(value), end + 14 - 48, 1);
    label(ctx, value.toFixed(1), 40, yOf(value) + 4, DIM, 10.5, 'right');
  }

  // The loss of each step.
  curve(ctx, steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.loss)), alpha: step.dot * 0.5 })), LOSS, 1);
  steps.forEach((step, index) => dot(ctx, xOf(index), yOf(Number(step.loss)), 3, LOSS, step.dot));
  say(last.dot, last.loss, end + 12, yOf(Number(last.loss)) + 4, LOSS);

  // The average as shipped: it starts at 0, one step before the first loss.
  const old = [{ x: xOf(-1), y: yOf(0), alpha: scene.zero }, ...steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.shipped)), alpha: step.old }))];
  curve(ctx, old, AMBER, 2);
  old.forEach((point) => dot(ctx, point.x, point.y, 3.5, AMBER, point.alpha));
  say(last.old, two(last.shipped), end + 12, yOf(Number(last.shipped)) + 4, AMBER);

  // The corrected average.
  const right = steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.corrected)), alpha: step.right }));
  curve(ctx, right, GREEN, 2);
  right.forEach((point) => dot(ctx, point.x, point.y, 3.5, GREEN, point.alpha));
  say(last.right, two(last.corrected), end + 12, yOf(Number(last.corrected)) + 4, GREEN);

  // The share of the average that real losses have filled, step by step.
  say(scene.shareTitle, 'the share of the average that real losses have filled', xOf(0) - 10, 326, SHARE);
  steps.forEach((step, index) => {
    label(ctx, String(step.step), xOf(index), BAR_Y + 15, DIM, 10.5, 'center');
    if (step.bar <= 0) return;
    const height = BAR_H * Number(step.filled) * step.bar;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = SHARE;
    ctx.fillRect(xOf(index) - 10, BAR_Y - height, 20, height);
    ctx.globalAlpha = 1;
    say(step.bar, percent(step.filled), xOf(index), BAR_Y - BAR_H * Number(step.filled) - 4, SHARE, 10.5, 'center');
  });
  ctx.fillStyle = LINE;
  ctx.fillRect(48, BAR_Y, end + 14 - 48, 1);
  label(ctx, 'step', 40, BAR_Y + 15, DIM, 10.5, 'right');

  // The practice variation: one loss far above the scale.
  if (scene.spike > 0) {
    const x = xOf(practice.spikes[0] - 1);
    ctx.globalAlpha = scene.spike;
    ctx.fillStyle = TEAL;
    ctx.fillRect(x - 1, 60, 2, 22);
    ctx.globalAlpha = 1;
    say(scene.spike, `${practice.loss}, above this scale`, x + 8, 58, TEAL);
  }

  // The key, and the numbers of one step.
  dot(ctx, PANEL + 6, 66, 3, LOSS, 1);
  label(ctx, 'the loss of each step', PANEL + 20, 70);
  ctx.fillStyle = AMBER; ctx.fillRect(PANEL, 87, 13, 2);
  label(ctx, 'the average as shipped', PANEL + 20, 92);
  ctx.fillStyle = GREEN; ctx.fillRect(PANEL, 109, 13, 2);
  label(ctx, 'the corrected average', PANEL + 20, 114);
  const now = steps[scene.focus];
  const first = steps[0];
  const row = (alpha, name, value, y, color) => { say(alpha, name, PANEL, y, DIM); say(alpha, value, PANEL + 200, y, color, 10.5, 'right'); };
  say(first.dot, `step ${now.step} of ${steps.length}`, PANEL, 160, INK);
  row(first.dot, 'loss', now.loss, 184, LOSS);
  row(first.old, 'as shipped', two(now.shipped), 204, AMBER);
  row(first.bar, 'filled', percent(now.filled), 224, SHARE);
  row(first.right, 'corrected', two(now.corrected), 244, GREEN);
  say(first.right, 'as shipped, divided by filled', PANEL, 262, DIM);

  say(scene.climbed, `as shipped the curve rises at ${rises.shipped} of ${rises.of} steps, from ${two(first.shipped)} to ${two(last.shipped)}, while the loss falls`, LEFT, 426, RED);
  say(scene.fell, `corrected, it goes from ${two(first.corrected)} to ${two(last.corrected)}, and rises at ${rises.corrected} of ${rises.of} steps`, LEFT, 442, GREEN);
  say(scene.howlong, `from 0, the curve is more than 5% too low until step ${until[0].step} with a beta of ${until[0].beta}, and until step ${until[1].step} with ${until[1].beta}`, LEFT, 458, INK);
  say(scene.spike, `practice: step ${practice.spikes[0]} has a loss of ${practice.loss} against an average of ${two(practice.before)} before it: a spike`, LEFT, 474, AMBER);
  ctx.globalAlpha = 1;
}
