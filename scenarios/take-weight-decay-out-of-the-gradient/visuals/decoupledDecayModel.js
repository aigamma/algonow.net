// The lesson's animation, without a DOM: the same adaptive_step, step_plain,
// step_shipped, step_decoupled, and train as solution.py (and the pull of the
// practice answer), run with the same settings
// (python/fixtures/settings.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// adaptive_step: the average of the gradients over the root of the average of their squares,
// both corrected for their start at zero. `state` holds the two averages and is brought up to date.
export function adaptiveStep(gradient, state, step, settings) {
  const { lr, beta1, beta2, tiny } = settings;
  state.m = beta1 * state.m + (1 - beta1) * gradient;
  state.v = beta2 * state.v + (1 - beta2) * gradient * gradient;
  const average = state.m / (1 - beta1 ** step);
  const square = state.v / (1 - beta2 ** step);
  return lr * average / (Math.sqrt(square) + tiny);
}

// The three kinds of step: without decay, with the decay in the gradient (what shipped), and with the decay
// taken from the weight itself, pulling toward `anchor` (zero in the worked example).
export const STEPS = {
  plain: (weight, gradient, state, step, settings) => weight - adaptiveStep(gradient, state, step, settings),
  shipped: (weight, gradient, state, step, settings) => weight - adaptiveStep(gradient + settings.decay * weight, state, step, settings),
  decoupled: (weight, gradient, state, step, settings, anchor = 0) => weight - settings.lr * settings.decay * (weight - anchor) - adaptiveStep(gradient, state, step, settings),
};

// train: the weight after each step, for a gradient of one size that changes its sign at every step.
export function train(start, size, steps, how, settings, anchor = 0) {
  let weight = start;
  const state = { m: 0, v: 0 };
  const history = [];
  for (let step = 1; step <= steps; step += 1) {
    const gradient = step % 2 === 0 ? -size : size;
    weight = STEPS[how](weight, gradient, state, step, settings, anchor);
    history.push(weight);
  }
  return history;
}

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

export function buildTrace(data) {
  const { start, steps, gradients, practice } = data;
  const weights = {};
  const took = {};
  for (const [name, size] of Object.entries(gradients)) {
    const plain = train(start, size, steps, 'plain', data);
    const shipped = train(start, size, steps, 'shipped', data);
    const decoupled = train(start, size, steps, 'decoupled', data);
    weights[name] = { size, plain: plain.map((value) => round(value, 6)), shipped: shipped.map((value) => round(value, 6)), decoupled: decoupled.map((value) => round(value, 6)) };
    took[name] = { shipped: round(plain[steps - 1] - shipped[steps - 1], 4), decoupled: round(plain[steps - 1] - decoupled[steps - 1], 4) };
  }
  return {
    start,
    steps,
    share: round(data.lr * data.decay, 6),
    weights,
    took,
    practice: { towardZero: round(train(start, practice.size, steps, 'decoupled', data, 0)[steps - 1], 4), towardStart: round(train(start, practice.size, steps, 'decoupled', data, start)[steps - 1], 4) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The start, the run without
// decay, the two weights as shipped, the decay taken from the weight, what
// the decay took, and the practice variation.
const DURATION = { intro: 4.2, plain: 4.2, busy: 4.4, quiet: 4.4, decoupled: 4.6, took: 4.4, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { weights, took, practice } = trace;
  const last = trace.steps - 1;
  const f = (value) => value.toFixed(4);
  push('intro', `Two weights start at ${trace.start.toFixed(1)}. Their gradients change sign at every step, ${weights.busy.size.toFixed(1)} for one and ${weights.quiet.size} for the other. A step of decay should take ${(100 * trace.share).toFixed(1)} percent of a weight.`);
  push('plain', `Without any decay, both weights move alike: the first steps of the optimizer take them to ${f(weights.busy.plain[last])}, and there they stay.`);
  push('busy', `As shipped, the decay is added to the gradient. The weight with large gradients ends at ${f(weights.busy.shipped[last])}: the decay took ${f(took.busy.shipped)} from it in ${trace.steps} steps.`);
  push('quiet', `The weight with small gradients ends at ${f(weights.quiet.shipped[last])}. The same decay took ${f(took.quiet.shipped)} from it, about ${Math.round(took.quiet.shipped / took.busy.shipped)} times as much.`);
  push('decoupled', `With the decay taken from the weight itself, both weights follow one line to ${f(weights.busy.decoupled[last])}: the decay took ${f(took.busy.decoupled)} from each.`);
  push('took', 'As shipped, a weight with large gradients was hardly decayed, and one with small gradients far too much. Taken from the weight, the share is the same for both.');
  push('practice', `Practice variation: the decay pulls toward the value that the weight started from. After ${trace.steps} steps the weight stands at ${f(practice.towardStart)}, and not at ${f(practice.towardZero)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The lines of the picture, in the order in which they are drawn.
export const LINES = [
  { key: 'plain', weight: 'busy', beat: 'plain' },
  { key: 'shipped', weight: 'busy', beat: 'busy' },
  { key: 'shipped', weight: 'quiet', beat: 'quiet' },
  { key: 'decoupled', weight: 'busy', beat: 'decoupled' },
];

// The drawable state at `elapsed` seconds: how many steps of each line are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, start: trace.start, steps: trace.steps, weights: trace.weights, took: trace.took, practice: trace.practice,
    axes: state('intro', 0.3, 0.8),
    drawn: LINES.map((line) => Math.round(state(line.beat, 0.5, 2.4) * trace.steps)),       // steps of each line that are drawn
    shippedText: state('quiet', 3.2, 0.5),
    ruleText: state('decoupled', 3.3, 0.5),
    practiceText: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', AXIS = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LABEL = 28, X0 = 90, X1 = 600, Y_TOP = 66, Y_BOTTOM = 330, TOP = 2.05, BOTTOM = 1.05;
export const xOf = (step, steps) => X0 + (X1 - X0) * step / steps;
export const yOf = (weight) => Y_TOP + (Y_BOTTOM - Y_TOP) * (TOP - weight) / (TOP - BOTTOM);
const COLOR = { plain: DIM, shipped: RED, decoupled: GREEN };
// The words at the end of each line, and how far they stand from the height of the line's last point.
const ENDS = [
  { words: (value) => `no decay: ${value}`, shift: -5 },
  { words: (value) => `as shipped, large gradients: ${value}`, shift: 11 },
  { words: (value) => `as shipped, small gradients: ${value}`, shift: 4 },
  { words: (value) => `from the weight, both: ${value}`, shift: 4 },
];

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { steps, took, practice } = scene;
  label(ctx, 'two weights of one size over a hundred steps: what the decay takes from each', X_LABEL, 30, INK, 13);

  // The axes: the weight upward, and the steps to the right.
  if (scene.axes > 0) {
    ctx.globalAlpha = scene.axes;
    for (const weight of [2.0, 1.8, 1.6, 1.4, 1.2]) {
      ctx.fillStyle = AXIS;
      ctx.fillRect(X0, yOf(weight), X1 - X0, 1);
      label(ctx, weight.toFixed(1), X0 - 10, yOf(weight) + 4, DIM, 10.5, 'right');
    }
    for (const step of [0, 25, 50, 75, 100]) {
      ctx.fillStyle = AXIS;
      ctx.fillRect(xOf(step, steps), Y_BOTTOM, 1, 5);
      label(ctx, String(step), xOf(step, steps), Y_BOTTOM + 18, DIM, 10.5, 'center');
    }
    label(ctx, 'weight', X_LABEL, Y_TOP - 8, DIM);
    label(ctx, 'steps', X1 + 14, Y_BOTTOM + 18, DIM);
    ctx.globalAlpha = 1;
  }

  LINES.forEach((line, index) => {
    const upTo = scene.drawn[index];
    if (upTo <= 0) return;
    const history = scene.weights[line.weight][line.key];
    ctx.strokeStyle = COLOR[line.key];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xOf(0, steps), yOf(scene.start));
    for (let step = 1; step <= upTo; step += 1) ctx.lineTo(xOf(step, steps), yOf(history[step - 1]));
    ctx.stroke();
    ctx.lineWidth = 1;
    // The value at the end of the line, when the whole line is there.
    if (upTo >= steps) label(ctx, ENDS[index].words(history[steps - 1].toFixed(4)), X1 + 14, yOf(history[steps - 1]) + ENDS[index].shift, COLOR[line.key]);
  });

  say(scene.shippedText, `as shipped, the decay took ${took.busy.shipped.toFixed(4)} from the weight with large gradients, and ${took.quiet.shipped.toFixed(4)} from the one with small gradients`, X_LABEL, 384, RED);
  say(scene.ruleText, `taken from the weight itself, the decay took ${took.busy.decoupled.toFixed(4)} from each of the two`, X_LABEL, 402, GREEN);
  say(scene.practiceText, `practice: with a decay toward the starting value, the weight stands at ${practice.towardStart.toFixed(4)} after ${steps} steps, and not at ${practice.towardZero.toFixed(4)}`, X_LABEL, 420, AMBER);

  // The key.
  let x = X_LABEL;
  for (const [color, words, width] of [[DIM, 'no decay', 110], [RED, 'decay in the gradient, as shipped', 280], [GREEN, 'decay taken from the weight', 0]]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, 458, 18, 2);
    label(ctx, words, x + 26, 462);
    x += width;
  }
  ctx.globalAlpha = 1;
}
