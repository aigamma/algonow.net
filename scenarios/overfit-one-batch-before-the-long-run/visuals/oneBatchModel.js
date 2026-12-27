// The lesson's animation, without a DOM: the same predict, loss_of,
// slopes_of, step_as_shipped, step, and overfit as solution.py (and the
// needed of the practice answer), run on the same batch
// (python/fixtures/batch.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// predict: the chance that the label is 1, one weight for each number and the last weight on its own; written so
// that no total, however large or small, can overflow.
export function predict(weights, features) {
  let total = weights[weights.length - 1];
  features.forEach((value, place) => { total += weights[place] * value; });
  if (total >= 0) return 1 / (1 + Math.exp(-total));
  const grown = Math.exp(total);
  return grown / (1 + grown);
}

// loss_of: the mean loss on a batch; `tiny` is the least chance that it takes the log of.
export function lossOf(weights, batch, tiny) {
  let total = 0;
  for (const [features, label] of batch) {
    const chance = predict(weights, features);
    total -= label === 1 ? Math.log(Math.max(chance, tiny)) : Math.log(Math.max(1 - chance, tiny));
  }
  return total / batch.length;
}

// slopes_of: for each weight, how the loss changes when that weight grows.
export function slopesOf(weights, batch) {
  const slopes = new Array(weights.length).fill(0);
  for (const [features, label] of batch) {
    const error = predict(weights, features) - label;
    features.forEach((value, place) => { slopes[place] += error * value / batch.length; });
    slopes[slopes.length - 1] += error / batch.length;
  }
  return slopes;
}

// step_as_shipped: the new value of each weight is worked out and given to a name; the list is returned as it was.
export function stepAsShipped(weights, batch, rate) {
  const slopes = slopesOf(weights, batch);
  let place = 0;
  for (let weight of weights) { weight -= rate * slopes[place]; place += 1; }       // changes the name, and not the list
  return weights;
}

// step: one step, repaired: a new list of weights, each moved against its slope.
export const step = (weights, batch, rate) => { const slopes = slopesOf(weights, batch); return weights.map((weight, place) => weight - rate * slopes[place]); };

// overfit: the rule, train on one batch alone; the loss on that same batch before the first step and after every step.
export function overfit(stepOf, data, steps) {
  let weights = new Array(data.batch[0][0].length + 1).fill(0);
  const losses = [lossOf(weights, data.batch, data.tiny)];
  for (let count = 0; count < steps; count += 1) {
    weights = stepOf(weights, data.batch, data.rate);
    losses.push(lossOf(weights, data.batch, data.tiny));
  }
  return losses;
}

// needed, from the practice answer: the number of the first step after which the loss on the batch is under the bar;
// null when `limit` steps are not enough.
export function needed(stepOf, data, limit) {
  let weights = new Array(data.batch[0][0].length + 1).fill(0);
  for (let count = 1; count <= limit; count += 1) {
    weights = stepOf(weights, data.batch, data.rate);
    if (lossOf(weights, data.batch, data.tiny) < data.bar) return count;
  }
  return null;
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const shipped = overfit(stepAsShipped, data, data.steps);
  const repaired = overfit(step, data, data.steps);
  return { steps: data.steps, bar: data.bar, examples: data.batch.length, shown: data.shown, shipped: shipped.map(six), repaired: repaired.map(six),
    shippedGoes: shipped[shipped.length - 1] < data.bar, repairedGoes: repaired[repaired.length - 1] < data.bar,
    practice: { repaired: needed(step, data, data.steps), shipped: needed(stepAsShipped, data, data.steps) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The batch before any step,
// the loop that shipped, its verdict, the loop repaired, its verdict, the two
// results, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.6, stop: 4.2, repaired: 4.6, go: 4.2, totals: 4.2, practice: 4.4 };
export const three = (value) => value.toFixed(3);
export const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { steps, shipped, repaired, practice } = trace;
  const middle = trace.shown.filter((count) => count > 1 && count < steps);
  push('start', `One batch of ${trace.examples} examples. Before any step every chance is one half, and the loss on the batch is ${three(repaired[0])}. A loop that works learns these examples by heart, and gets under the bar of ${two(trace.bar)}.`);
  push('shipped', `As shipped: ${steps} steps on the same batch, and the loss is ${three(shipped[steps])} after every one of them. The step gives each new weight to the name of a loop, and the list stays as it was.`);
  push('stop', `The loss is ${trace.shippedGoes ? 'under' : 'not under'} the bar, so the check says ${trace.shippedGoes ? 'go' : 'stop'}. A loop that cannot learn ${trace.examples} examples will not learn from all of them.`);
  push('repaired', `Repaired, each new weight goes into a new list. The loss falls: ${three(repaired[middle[0]])} after ${middle[0]} steps, ${three(repaired[middle[2]])} after ${middle[2]}, and ${three(repaired[steps])} after ${steps}.`);
  push('go', `It ends ${trace.repairedGoes ? 'under' : 'over'} the bar, so the check says ${trace.repairedGoes ? 'go: the long run can start' : 'stop'}.`);
  push('totals', `The same batch and the same ${steps} steps: ${three(shipped[steps])} with the step that shipped, and ${three(repaired[steps])} with the step repaired. The check took a moment, where the run that shipped took hours to show nothing.`);
  push('practice', practice.repaired === null ? `Practice variation: how many steps does a working loop need? Here the loss is not under the bar after ${steps} steps.`
    : `Practice variation: how many steps does a working loop need? The loss is first under the bar after ${practice.repaired} steps. The loop that shipped ${practice.shipped === null ? 'never gets there' : `gets there after ${practice.shipped}`}.`);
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
    // The loss before any step: a dot, and its number.
    start: state('start', 0.5, 0.6),
    // How many steps of the loop that shipped are drawn, and then its verdict.
    shippedSteps: Math.floor(state('shipped', 0.5, 3.4) * trace.steps),
    shippedVerdict: state('stop', 0.5, 0.6),
    // How many steps of the repaired loop are drawn, and then its verdict.
    repairedSteps: Math.floor(state('repaired', 0.5, 3.4) * trace.steps),
    repairedVerdict: state('go', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The picture: steps across, and the loss on the batch upward. At the right, the losses that the file prints.
export const PLOT = { left: 90, right: 600, top: 96, bottom: 336 };
export const LOSS_HIGH = 0.8, X_NOTE = 28, X_STEP = 682, X_SHIPPED = 762, X_REPAIRED = 842, TABLE_TOP = 118, TABLE_ROW = 20;
export const stepX = (trace, count) => PLOT.left + count * (PLOT.right - PLOT.left) / trace.steps;
export const lossY = (loss) => PLOT.bottom - Math.min(loss, LOSS_HIGH) * (PLOT.bottom - PLOT.top) / LOSS_HIGH;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function path(ctx, points, color, width = 1) {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], place) => (place === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function dot(ctx, x, y, color, radius = 3) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { steps, shipped, repaired, practice } = trace;
  const x = (count) => stepX(trace, count);
  label(ctx, 'can this loop learn at all? one batch, a few hundred steps, and the loss on that same batch', X_NOTE, 30, INK, 13);
  label(ctx, `steps across, and the loss on the batch upward; a loop that works gets under the bar of ${two(trace.bar)}`, X_NOTE, 50, DIM);

  // The axes: a line and a number for every fifth of the loss, and a number for every hundred steps.
  for (let fifth = 0; fifth <= 4; fifth += 1) {
    path(ctx, [[PLOT.left, lossY(fifth / 5)], [PLOT.right, lossY(fifth / 5)]], TRACK);
    label(ctx, (fifth / 5).toFixed(1), PLOT.left - 8, lossY(fifth / 5) + 4, DIM, 10.5, 'right');
  }
  for (let count = 0; count <= steps; count += 100) label(ctx, String(count), x(count), PLOT.bottom + 18, DIM, 10.5, 'center');
  label(ctx, 'steps', PLOT.right + 14, PLOT.bottom + 18, DIM);
  // The bar.
  path(ctx, [[PLOT.left, lossY(trace.bar)], [PLOT.right, lossY(trace.bar)]], INK);
  label(ctx, `the bar: ${two(trace.bar)}`, x(Math.round(steps * 0.4)), lossY(trace.bar) - 6, INK);
  // The losses that the file prints.
  label(ctx, 'after step', X_STEP, TABLE_TOP - TABLE_ROW, DIM, 10.5, 'right');
  label(ctx, 'as shipped', X_SHIPPED, TABLE_TOP - TABLE_ROW, RED, 10.5, 'right');
  label(ctx, 'repaired', X_REPAIRED, TABLE_TOP - TABLE_ROW, GREEN, 10.5, 'right');
  trace.shown.forEach((count, row) => {
    label(ctx, String(count), X_STEP, TABLE_TOP + row * TABLE_ROW, DIM, 10.5, 'right');
    if (scene.shippedSteps >= count && (count > 0 || scene.shippedSteps > 0)) label(ctx, three(shipped[count]), X_SHIPPED, TABLE_TOP + row * TABLE_ROW, RED, 10.5, 'right');
    if (scene.repairedSteps >= count && (count > 0 || scene.repairedSteps > 0)) label(ctx, three(repaired[count]), X_REPAIRED, TABLE_TOP + row * TABLE_ROW, GREEN, 10.5, 'right');
  });

  // Before any step: one dot for both loops.
  if (scene.start > 0) {
    ctx.globalAlpha = scene.start;
    dot(ctx, x(0), lossY(repaired[0]), INK);
    label(ctx, `${three(repaired[0])} before any step`, x(0) + 10, lossY(repaired[0]) - 8, INK);
    ctx.globalAlpha = 1;
  }
  // As shipped: the loss after every step so far.
  if (scene.shippedSteps > 0) {
    path(ctx, shipped.slice(0, scene.shippedSteps + 1).map((loss, count) => [x(count), lossY(loss)]), RED, 1.5);
    dot(ctx, x(scene.shippedSteps), lossY(shipped[scene.shippedSteps]), RED);
  }
  say(scene.shippedVerdict, `as shipped: ${three(shipped[steps])}: ${trace.shippedGoes ? 'go' : 'stop'}`, PLOT.right - 4, lossY(shipped[steps]) + 16, RED, 10.5, 'right');
  // Repaired: the loss after every step so far.
  if (scene.repairedSteps > 0) {
    path(ctx, repaired.slice(0, scene.repairedSteps + 1).map((loss, count) => [x(count), lossY(loss)]), GREEN, 1.5);
    dot(ctx, x(scene.repairedSteps), lossY(repaired[scene.repairedSteps]), GREEN);
  }
  say(scene.repairedVerdict, `repaired: ${three(repaired[steps])}: ${trace.repairedGoes ? 'go' : 'stop'}`, PLOT.right - 4, lossY(repaired[steps]) - 24, GREEN, 10.5, 'right');

  say(scene.shippedLine, `as shipped: the loss is ${three(shipped[steps])} after ${steps} steps, ${trace.shippedGoes ? 'under' : 'not under'} the bar: ${trace.shippedGoes ? 'go' : 'stop, this loop cannot learn'}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `repaired: the loss is ${three(repaired[steps])} after ${steps} steps, ${trace.repairedGoes ? 'under' : 'not under'} the bar: ${trace.repairedGoes ? 'go' : 'stop'}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.repaired === null ? `practice: a working loop is not under the bar after ${steps} steps`
    : `practice: the repaired loop is under the bar after ${practice.repaired} steps, and the loop that shipped ${practice.shipped === null ? 'never' : `after ${practice.shipped}`}`, X_NOTE, 422, AMBER);
  // The practice variation: a mark at the first step under the bar.
  if (scene.practiceLine > 0 && practice.repaired !== null) {
    ctx.globalAlpha = scene.practiceLine;
    path(ctx, [[x(practice.repaired), lossY(repaired[practice.repaired])], [x(practice.repaired), PLOT.bottom]], AMBER, 1.5);
    label(ctx, String(practice.repaired), x(practice.repaired), PLOT.bottom + 32, AMBER, 10.5, 'center');
    ctx.globalAlpha = 1;
  }

  // The key.
  let at = X_NOTE;
  path(ctx, [[at, 447], [at + 18, 447]], RED, 1.5);
  label(ctx, 'the step that shipped', at + 26, 451);
  at += 190;
  path(ctx, [[at, 447], [at + 18, 447]], GREEN, 1.5);
  label(ctx, 'the step repaired', at + 26, 451);
  at += 166;
  path(ctx, [[at, 447], [at + 18, 447]], INK);
  label(ctx, 'the bar', at + 26, 451);
  at += 104;
  path(ctx, [[at + 9, 441], [at + 9, 453]], AMBER, 1.5);
  label(ctx, 'practice: the first step under the bar', at + 20, 451);
  ctx.globalAlpha = 1;
}
