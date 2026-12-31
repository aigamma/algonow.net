// The lesson's animation, without a DOM: the same smoothed_shipped, smoothed,
// and steps_until_close as solution.py (and the practice answer's spikes), run
// on the same losses (python/fixtures/losses.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. The same model draws the further runs of
// python/fixtures/alternate-inputs.json, and refuses any input whose captions it
// cannot state truthfully or whose picture would not fit.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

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

// ------------------------------------------------------------------ limits

// The figure draws any run whose captions stay true and whose picture fits. buildTrace refuses every other input with
// the first limit it breaks, in words that say what would go wrong.
export const PREFIX = 'these losses cannot be drawn truthfully: ';
export const FIELDS = ['beta', 'losses', 'tolerance', 'betas', 'run', 'factor'];
export const BETA = 0.9;              // the step writes 1 - beta with one decimal, and with 0.8 the 83% of step 8 would reach into the title of the bars
export const STEP_COUNT = 12;         // a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts
export const SCALE_TOP = 2.5;         // the scale of the loss runs from 0 to 2.5
export const TOLERANCE = 0.05;        // the steps say the curve from 0 is more than 5% too low
export const FACTOR = 2;              // the practice's own factor, which the step does not say
export const END_APART = 1200;        // ten-thousandths: the labels at the end of the curves are 10.5 px tall, and 1 on the scale is 90 px
export const SPIKE_MAX = 100;         // the practice tells of one noisy loss, not of a run that diverged
export const TIE = 0.0001;            // a loss nearer than this to twice the average before it is a spike or not by rounding alone
export const PACE = 60;               // characters a second that a caption can be read at

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
// A number written with at most `places` decimals: it reads back from its text.
const hasDecimals = (value, places) => isNumber(value) && Number(value.toFixed(places)) === value;
const four = (value) => value.toFixed(4);
const tenThousandths = (text) => Math.round(Number(text) * 10000);
const listed = (steps) => (steps.length === 1 ? `step ${steps[0]}` : `steps ${steps.slice(0, -1).join(', ')} and ${steps.at(-1)}`);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { beta, losses, tolerance, betas, factor } = data;
  if (beta !== BETA) {
    cannotDraw(`the beta is ${shown(beta)}: ${BETA}, as the step writes 1 - beta with one decimal, which leaves 0.9 and below, and with 0.8 or less the share of step 8 would reach into the title of the bars`);
  }
  if (!(Array.isArray(losses) && losses.length === STEP_COUNT)) {
    cannotDraw(`the losses are ${Array.isArray(losses) ? losses.length : shown(losses)}: exactly ${STEP_COUNT}, as the chart is laid out for twelve steps: a thirteenth point would come after the rises are counted, and its labels past 664 px, where the panel starts`);
  }
  const bad = losses.findIndex((loss) => !hasDecimals(loss, 2) || !(loss > 0 && loss <= SCALE_TOP));
  if (bad >= 0) cannotDraw(`the loss of step ${bad + 1} is ${shown(losses[bad])}: a number above 0 and at most ${SCALE_TOP}, with at most two decimals, as the scale runs from 0 to ${SCALE_TOP} and the losses are written with two decimals`);
  if (!(losses[STEP_COUNT - 1] < losses[0])) {
    cannotDraw(`the loss goes from ${losses[0].toFixed(2)} at the first step to ${losses[STEP_COUNT - 1].toFixed(2)} at the last: it falls, as the first step says`);
  }
  if (risesOf(losses) === 0) cannotDraw('the loss goes up at no step: at one step at least, as the first step says it goes up at some of them and still falls');
  if (tolerance !== TOLERANCE) cannotDraw(`the tolerance is ${shown(tolerance)}: ${TOLERANCE}, as the steps say the curve from 0 is more than 5% too low`);
  if (!(Array.isArray(betas) && betas.length === 2 && betas[0] === BETA)) {
    cannotDraw(`the betas are ${shown(betas)}: two, the first the figure's own ${BETA}, as the step says how long the curve from 0 stays too low with each`);
  }
  if (!(hasDecimals(betas[1], 3) && betas[1] > BETA && betas[1] < 1)) {
    cannotDraw(`the second beta is ${shown(betas[1])}: above ${BETA} and below 1, with at most three decimals, as the step compares ${BETA} with a beta nearer 1, written in full`);
  }
  if (factor !== FACTOR) cannotDraw(`the factor is ${shown(factor)}: ${FACTOR}, the practice's own, as the step does not say it`);
}

// The curves of the lesson's run, in the four decimals the trace keeps.
function refuseCurves(losses, shipped, right) {
  const old = shipped.map(four);
  // From 0 it climbs at the first step, as every loss is at least 0.01: after one step the curve is at least 0.0010.
  const climbed = old.findIndex((value, index) => index > 0 && !(Number(value) > Number(old[index - 1])));
  if (climbed >= 0) {
    cannotDraw(`as shipped the curve goes from ${old[climbed - 1]} to ${old[climbed]} at step ${climbed + 1}: it climbs at every step, as the step says`);
  }
  const corrected = right.map(four);
  const held = corrected.findIndex((value, index) => index > 0 && value === corrected[index - 1]);
  if (held >= 0) cannotDraw(`the corrected curve stays at ${corrected[held]} from step ${held} to step ${held + 1}: it moves at every step, as the step counts the steps at which it rises`);
  for (const [name, values] of [['as shipped the curve', old], ['the corrected curve', corrected]]) {
    const half = values.findIndex((value) => value.endsWith('50'));
    if (half >= 0) {
      cannotDraw(`${name} is ${values[half]} at step ${half + 1}: no value ends in 50, as halfway between two numbers of two decimals its two decimals would depend on digits the trace does not keep`);
    }
  }
  const [first, last] = [Number(corrected[0]).toFixed(2), Number(corrected[STEP_COUNT - 1]).toFixed(2)];
  if (!(Number(last) < Number(first))) cannotDraw(`the corrected curve goes from ${first} to ${last}: it falls, as the step says it falls as the loss does`);
  const ends = [Math.round(losses[STEP_COUNT - 1] * 10000), tenThousandths(old[STEP_COUNT - 1]), tenThousandths(corrected[STEP_COUNT - 1])];
  const sorted = [...ends].sort((a, b) => a - b);
  if (sorted[1] - sorted[0] < END_APART || sorted[2] - sorted[1] < END_APART) {
    cannotDraw(`the loss ends at ${losses[STEP_COUNT - 1].toFixed(2)}, the curve as shipped at ${old[STEP_COUNT - 1]} and the corrected one at ${corrected[STEP_COUNT - 1]}: at least 0.12 apart, as their labels at the end of the chart are 10.5 px tall and 1 on the scale is 90 px`);
  }
}

// The practice run: the lesson's losses with one changed, the spike.
function refusePractice(losses, run, beta, factor) {
  if (!(Array.isArray(run) && run.length === STEP_COUNT && run.every(isNumber))) {
    cannotDraw(`the practice run is ${shown(run)}: ${STEP_COUNT} numbers, the losses with one of them changed`);
  }
  const changed = run.map((value, index) => (value === losses[index] ? 0 : index + 1)).filter(Boolean);
  if (changed.length !== 1 || changed[0] === 1) {
    cannotDraw(`the practice run changes the loss of ${changed.length ? listed(changed) : 'no step'}: of exactly one step after the first, as the step shows one spike against the average before it`);
  }
  const [spike] = changed;
  const value = run[spike - 1];
  if (!(hasDecimals(value, 2) && value > SCALE_TOP && value < SPIKE_MAX)) {
    cannotDraw(`the practice loss of step ${spike} is ${shown(value)}: above ${SCALE_TOP} and below ${SPIKE_MAX}, with at most two decimals, as it shoots up off the scale, which ends at ${SCALE_TOP}, and the practice tells of one noisy loss, not of a run that diverged`);
  }
  const curve = smoothed(run, beta);
  const near = run.findIndex((loss, index) => index > 0 && Math.abs(loss - factor * curve[index - 1]) < TIE);
  if (near >= 0) {
    cannotDraw(`the loss of step ${near + 1} of the practice run, ${run[near].toFixed(2)}, is within ${TIE} of ${factor} times the average before it, ${curve[near - 1].toFixed(4)}: whether it is a spike would come down to rounding`);
  }
  const found = spikes(run, curve, factor);
  if (!(found.length === 1 && found[0] === spike)) {
    cannotDraw(`with a factor of ${factor} the practice finds ${found.length ? `the spikes of ${listed(found)}` : 'no spike'}: exactly one, at step ${spike}, whose loss it changes, as the step tells of one spike`);
  }
  const alarms = spikes(run, smoothedShipped(run, beta), factor);
  if (!(alarms.length >= 2 && alarms.every((step, index) => step === alarms[0] + index))) {
    cannotDraw(`against the curve from 0 the practice finds the spikes of ${listed(alarms)}: a run of two steps at least, one after the other, as the step names the first and the last of them and says they would all be spikes`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) cannotDraw(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refusePace(buildTimeline(trace));
  return trace;
}

function traceOf(data) {
  const { beta, losses, run, factor } = data;
  const shipped = smoothedShipped(losses, beta);
  const right = smoothed(losses, beta);
  refuseCurves(losses, shipped, right);
  refusePractice(losses, run, beta, factor);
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

// How the figure moves: the losses drop into their places one by one; the average as shipped steps out of its 0,
// each point leaving the one before and travelling to its place with its piece of the curve behind it; the shares
// grow as bars with their percentages riding the tops; the division lifts each corrected point straight up out of
// the amber point it divides, the first while rings mark the share and the value it divides; the howlong beat draws
// the share the curve from 0 has to reach to be within the tolerance across the bars, none of which reach it; the
// practice's loss at step 7 shoots up off the scale, and a ring marks the average before it. The lines at the
// bottom drop in.
export const DROP = 8, CLOSE_IN = 6;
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
  const during = (kind, from, duration) => (beat.kind === kind ? ramp(local, from, duration) : 0);
  const steps = trace.steps.map((step, index) => ({ ...step,
    dot: state('intro', 0.4 + index * 0.2, 0.25),
    old: index === 0 ? state('start', 0.8, 0.8) : state('climb', 0.5 + (index - 1) * 0.3, 0.25),
    bar: state('share', 0.5 + index * 0.25, 0.3),
    right: index === 0 ? state('divide', 1.2, 0.9) : state('corrected', 0.5 + (index - 1) * 0.28, 0.25) }));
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
    // What comes and goes within a step: the rings on the first division, the line of the share the curve from 0
    // has to reach, and the ring on the average before the practice's spike; and the spike's rise off the scale.
    divideRings: beat.kind === 'divide' ? { close: during('divide', 0.4, 0.5), gone: during('divide', 2.6, 0.4) } : null,
    within: beat.kind === 'howlong' ? { draw: during('howlong', 0.2, 0.9), gone: during('howlong', 3.4, 0.4) } : null,
    spikeRing: beat.kind === 'practice' ? { close: during('practice', 1.2, 0.5), gone: during('practice', 3.6, 0.4) } : null,
    rise: state('practice', 0.5, 0.6),
    spikeLabel: state('practice', 0.9, 0.4),
    tolerance: data.tolerance,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', LOSS = '#8696b8', SHARE = '#b78cff', TEAL = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER, red: RED, loss: LOSS, share: SHARE, teal: TEAL };
export const LEFT = 28, X0 = 100, DX = 44, Y0 = 300, UNIT = 90, BAR_Y = 390, BAR_H = 60, PANEL = 664, SPIKE_TOP = 60;
export const xOf = (index) => X0 + index * DX;
export const yOf = (value) => Y0 - value * UNIT;
export const BOTTOM = { climbed: 426, fell: 442, howlong: 458, spike: 474 };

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

// A ring that closes in on a box from CLOSE_IN outside it, and leaves as `gone` goes to 1.
function ring(ctx, x, y, w, h, color, close, gone) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(x - out, y - out, w + 2 * out, h + 2 * out);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

// Where each point of a curve stands: it travels from where it comes from to its place as its share goes to 1.
const placed = (points) => points.map((point) => {
  const q = ease(point.p);
  return { x: lerp(point.fromX, point.x, q), y: lerp(point.fromY, point.y, q), alpha: point.alpha === undefined ? Math.min(1, point.p * 4) : point.alpha, p: point.p };
});

// A curve through its points where they stand: the pieces first, then the points on top.
function curve(ctx, at, color, width, radius, pieceAlpha = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (let index = 1; index < at.length; index += 1) {
    const alpha = Math.min(at[index - 1].alpha, at[index].alpha) * pieceAlpha;
    if (at[index - 1].p <= 0 || at[index].p <= 0 || alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(at[index - 1].x, at[index - 1].y);
    ctx.lineTo(at[index].x, at[index].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  if (radius) at.forEach((point) => point.p > 0 && dot(ctx, point.x, point.y, radius, color, point.alpha));
}

// The losses drop into their places; the points of the average as shipped travel out of its 0, each from the point
// before; each corrected point rises straight up out of the amber point it divides.
export function pointsOf(scene) {
  const { steps } = scene;
  const loss = placed(steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.loss)), fromX: xOf(index), fromY: yOf(Number(step.loss)) - DROP, p: step.dot, alpha: step.dot })));
  const old = placed([{ x: xOf(-1), y: yOf(0), fromX: xOf(-1), fromY: yOf(0) - DROP, p: scene.zero, alpha: scene.zero },
    ...steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.shipped)), fromX: xOf(index - 1), fromY: yOf(index ? Number(steps[index - 1].shipped) : 0), p: step.old }))]);
  const right = placed(steps.map((step, index) => ({ x: xOf(index), y: yOf(Number(step.corrected)), fromX: xOf(index), fromY: yOf(Number(step.shipped)), p: step.right })));
  return { loss, old, right };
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
  const fall = (value) => DROP * (1 - ease(value));
  const { steps, rises, until, practice } = scene;
  const last = steps[steps.length - 1];
  const end = xOf(steps.length - 1);
  const at = pointsOf(scene);
  label(ctx, 'a moving average that starts at 0, and one that is right from the first step', LEFT, 30, INK, 13);

  // The scale of the loss.
  for (const value of [0, 0.5, 1, 1.5, 2, 2.5]) {
    ctx.fillStyle = LINE;
    ctx.fillRect(48, yOf(value), end + 14 - 48, 1);
    label(ctx, value.toFixed(1), 40, yOf(value) + 4, DIM, 10.5, 'right');
  }

  // The loss of each step.
  curve(ctx, at.loss, LOSS, 1, 3, 0.5);
  say(last.dot, last.loss, end + 12, at.loss[steps.length - 1].y + 4, LOSS);

  // The average as shipped: it starts at 0, one step before the first loss.
  curve(ctx, at.old, AMBER, 2, 3.5);
  say(last.old, two(last.shipped), end + 12, at.old[steps.length].y + 4, AMBER);

  // The corrected average.
  curve(ctx, at.right, GREEN, 2, 3.5);
  say(last.right, two(last.corrected), end + 12, at.right[steps.length - 1].y + 4, GREEN);

  // The share of the average that real losses have filled, step by step: each bar grows with its share riding its top.
  say(scene.shareTitle, 'the share of the average that real losses have filled', xOf(0) - 10, 326 - fall(scene.shareTitle), SHARE);
  steps.forEach((step, index) => {
    label(ctx, String(step.step), xOf(index), BAR_Y + 15, DIM, 10.5, 'center');
    if (step.bar <= 0) return;
    const height = BAR_H * Number(step.filled) * step.bar;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = SHARE;
    ctx.fillRect(xOf(index) - 10, BAR_Y - height, 20, height);
    ctx.globalAlpha = 1;
    say(step.bar, percent(step.filled), xOf(index), BAR_Y - height - 4, SHARE, 10.5, 'center');
  });
  ctx.fillStyle = LINE;
  ctx.fillRect(48, BAR_Y, end + 14 - 48, 1);
  label(ctx, 'step', 40, BAR_Y + 15, DIM, 10.5, 'right');

  // The first division: a ring around the share it divides by (the bar and its percentage), and one on the value it
  // divides, while the corrected point rises out of that value.
  if (scene.divideRings) {
    const { close, gone } = scene.divideRings;
    const first = steps[0];
    const height = BAR_H * Number(first.filled);
    ring(ctx, xOf(0) - 15, BAR_Y - height - 18, 30, height + 21, SHARE, close, gone);   // around the bar and its share
    ring(ctx, xOf(0) - 6, yOf(Number(first.shipped)) - 6, 12, 12, AMBER, close, gone);
  }
  // How long the curve from 0 stays too low: the share it has to reach, drawn across the bars, which all fall short.
  if (scene.within && scene.within.draw > 0 && scene.within.gone < 1) {
    const y = BAR_Y - BAR_H * (1 - scene.tolerance);
    const x0 = xOf(0) - 14;
    const x1 = end + 14;
    ctx.globalAlpha = 1 - scene.within.gone;
    ctx.strokeStyle = SHARE;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(lerp(x0, x1, ease(scene.within.draw)), y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.globalAlpha = (1 - scene.within.gone) * ease(scene.within.draw);
    label(ctx, `${percent(1 - scene.tolerance)} filled: within ${percent(scene.tolerance)}`, x1 + 6, y + 4, SHARE);
    ctx.globalAlpha = 1;
  }

  // The practice variation: one loss far above the scale, shooting up from where the run's own loss stands.
  if (scene.spike > 0) {
    const index = practice.spikes[0] - 1;
    const x = xOf(index);
    ctx.globalAlpha = scene.spike;
    ctx.fillStyle = TEAL;
    ctx.fillRect(x - 1, lerp(yOf(Number(steps[index].loss)) - 11, SPIKE_TOP, ease(scene.rise)), 2, 22);
    ctx.globalAlpha = 1;
    say(scene.spike * scene.spikeLabel, `${practice.loss}, above this scale`, x + 8, 58 - fall(scene.spikeLabel), TEAL);
  }
  if (scene.spikeRing) {
    const index = practice.spikes[0] - 2;
    ring(ctx, xOf(index) - 6, yOf(Number(steps[index].corrected)) - 6, 12, 12, TEAL, scene.spikeRing.close, scene.spikeRing.gone);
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

  say(scene.climbed, `as shipped the curve rises at ${rises.shipped} of ${rises.of} steps, from ${two(first.shipped)} to ${two(last.shipped)}, while the loss falls`, LEFT, BOTTOM.climbed - fall(scene.climbed), RED);
  say(scene.fell, `corrected, it goes from ${two(first.corrected)} to ${two(last.corrected)}, and rises at ${rises.corrected} of ${rises.of} steps`, LEFT, BOTTOM.fell - fall(scene.fell), GREEN);
  say(scene.howlong, `from 0, the curve is more than 5% too low until step ${until[0].step} with a beta of ${until[0].beta}, and until step ${until[1].step} with ${until[1].beta}`, LEFT, BOTTOM.howlong - fall(scene.howlong), INK);
  say(scene.spike, `practice: step ${practice.spikes[0]} has a loss of ${practice.loss} against an average of ${two(practice.before)} before it: a spike`, LEFT, BOTTOM.spike - fall(scene.spike), AMBER);
  ctx.globalAlpha = 1;
}
