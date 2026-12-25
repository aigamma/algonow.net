// The lesson's animation, without a DOM: the same learning_rate, train, save,
// load, and load_weights_only as solution.py, run with the same settings
// (python/fixtures/run.json), recorded as a trace, laid out on a reading-pace
// timeline, and turned into a drawable scene for any moment. Tests compare
// the trace with python/fixtures/expected-trace.json, which the Python suite
// derives from the real functions, so the picture cannot drift. One honest
// shortcut: the two ends of the practice variation, which draws its noise
// from Python's random generator, come from the fixture, where a Python test
// pins them to the practice answer (the generator is not reimplemented here).

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// learning_rate from solution.py: climb to the peak over the warmup, then fall in a straight line.
export function learningRate(settings, step) {
  if (step < settings.warmup) return settings.peak * (step + 1) / settings.warmup;
  return settings.peak * (settings.steps - step) / (settings.steps - settings.warmup);
}

// train from solution.py: run the steps from state.step up to `until`, changing the state in place.
export function train(settings, state, until) {
  const weights = [];
  for (let step = state.step; step < until; step += 1) {
    const gradient = 2 * (state.w - settings.target) + settings.batchNoise[step];
    state.velocity = settings.momentum * state.velocity + gradient;
    state.w -= learningRate(settings, step) * state.velocity;
    state.step = step + 1;
    weights.push(state.w);
  }
  return weights;
}

// save and load from solution.py: a checkpoint as text, refused when the loop cannot go on from it.
export const save = (state) => JSON.stringify(state);
export function load(text) {
  const state = JSON.parse(text);
  for (const name of ['w', 'velocity', 'step']) if (!(name in state)) throw new RangeError(`the checkpoint has no ${name}`);
  return state;
}

// load_weights_only from solution.py: what shipped.
export const loadWeightsOnly = (text) => ({ w: JSON.parse(text).w, velocity: 0, step: 0 });

const fresh = () => ({ w: 0, velocity: 0, step: 0 });
const four = (values) => values.map((value) => value.toFixed(4));

export function buildTrace(data) {
  const { steps, checkpointAt } = data;
  const rates = (count) => Array.from({ length: count }, (_, step) => learningRate(data, step).toFixed(3));
  const whole = fresh();
  const wholeWeights = train(data, whole, steps);
  const first = fresh();
  train(data, first, checkpointAt);
  const text = save(first);
  const shipped = loadWeightsOnly(text);
  const shippedWeights = train(data, shipped, steps - checkpointAt);
  const resumed = load(text);
  const resumedWeights = train(data, resumed, steps);
  return {
    steps, checkpointAt, target: data.target,
    rates: rates(steps),
    whole: four(wholeWeights),
    checkpoint: { w: first.w.toFixed(4), velocity: first.velocity.toFixed(4), step: first.step },
    shipped: { weights: four(shippedWeights), rates: rates(steps - checkpointAt), end: shipped.w.toFixed(4), away: Math.abs(shipped.w - whole.w).toFixed(4) },
    resumed: { weights: four(resumedWeights), end: resumed.w.toFixed(4), same: resumed.w === whole.w && resumed.velocity === whole.velocity && resumed.step === whole.step },
    end: whole.w.toFixed(4),
    practice: { ...data.practice },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The schedule, the run that is
// never interrupted, the checkpoint and the crash, what shipped after it, the
// run resumed from a complete checkpoint, and the practice variation.
const DURATION = { intro: 4.2, whole: 4.4, crash: 4.0, shipped: 5.0, resumed: 4.8, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { steps, checkpointAt, rates, checkpoint, shipped, resumed, practice } = trace;
  const peak = [...rates].sort().reverse()[0];
  const warmup = rates.indexOf(peak) + 1;
  push('intro', `A fine-tune of ${steps} steps on one weight. The learning rate climbs for ${warmup} steps to ${peak}, and then falls in a straight line. This is the run as it was planned.`);
  push('whole', `Left alone, the run takes the weight from 0 to ${trace.end}, close to the ${trace.target.toFixed(1)} that fits the data.`);
  push('crash', `A checkpoint is written after step ${checkpointAt}: the weight is ${checkpoint.w}, the velocity ${checkpoint.velocity}, and the step is ${checkpoint.step}. Then the machine is lost.`);
  push('shipped', `What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first ${steps - checkpointAt} batches were trained on twice. It ends at ${shipped.end}, ${shipped.away} away.`);
  push('resumed', `Read the step and the velocity back as well, and the run goes on at step ${checkpoint.step} with a learning rate of ${rates[checkpointAt]}. It ends at ${resumed.end}: the same number as the uninterrupted run.`);
  push('practice', `Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at ${practice.restarted} where ${practice.whole} belongs.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how far each curve has been drawn,
// whether the crash is on show, and the caption. A curve's progress is a
// number of steps, and may be a fraction while it is growing.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { steps, checkpointAt } = trace;
  const left = steps - checkpointAt;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, steps, checkpointAt, target: trace.target,
    rates: trace.rates.map(Number), ratesShown: state('intro', 0.4, 3.0) * steps,
    whole: [0, ...trace.whole.map(Number)], wholeShown: state('whole', 0.4, 3.2) * steps, end: trace.end,
    crash: state('crash', 0.4, 0.6), checkpoint: trace.checkpoint,
    shipped: { rates: trace.shipped.rates.map(Number), weights: [Number(trace.checkpoint.w), ...trace.shipped.weights.map(Number)], shown: state('shipped', 0.5, 3.4) * left,
      end: trace.shipped.end, away: trace.shipped.away, alpha: state('shipped', 3.9, 0.5) },
    resumed: { weights: [Number(trace.checkpoint.w), ...trace.resumed.weights.map(Number)], shown: state('resumed', 0.5, 3.2) * left, end: trace.resumed.end, alpha: state('resumed', 3.7, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, PLOT_X = 84, PLOT_W = 500, FACTS_X = 624;
const RATE = { top: 80, height: 104, max: 0.26 };
const WEIGHT = { top: 232, height: 156, max: 4.8 };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A line through `values`, which sit at the steps `from`, `from + 1`, and so on, drawn up to `shown` steps.
function curve(ctx, plot, steps, values, from, shown, color, dashed = false) {
  if (shown <= 0) return;
  const x = (step) => PLOT_X + PLOT_W * step / steps;
  const y = (value) => plot.top + plot.height * (1 - value / plot.max);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x(from), y(values[0]));
  const last = Math.min(values.length - 1, Math.floor(shown));
  for (let index = 1; index <= last; index += 1) ctx.lineTo(x(from + index), y(values[index]));
  const part = shown - last;
  if (part > 0 && last < values.length - 1) ctx.lineTo(x(from + last + part), y(values[last] + (values[last + 1] - values[last]) * part));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

function axes(ctx, plot, steps, title, ticks) {
  label(ctx, title, LEFT, plot.top - 12);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(PLOT_X + 0.5, plot.top + 0.5, PLOT_W, plot.height);
  for (const tick of ticks) label(ctx, tick.text, PLOT_X - 8, plot.top + plot.height * (1 - tick.value / plot.max) + 4, DIM, 10.5, 'right');
  for (const step of [0, steps / 4, steps / 2, 3 * steps / 4, steps]) label(ctx, String(step), PLOT_X + PLOT_W * step / steps, plot.top + plot.height + 14, DIM, 10.5, 'center');
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'a checkpoint has to hold the step and the velocity, not only the weight', LEFT, 36, INK, 13);
  const { steps, checkpointAt } = scene;
  axes(ctx, RATE, steps, 'learning rate, by step', [{ value: 0, text: '0' }, { value: 0.12, text: '0.12' }, { value: 0.24, text: '0.24' }]);
  axes(ctx, WEIGHT, steps, 'the weight, after each step', [{ value: 0, text: '0' }, { value: scene.target, text: scene.target.toFixed(1) }]);
  const crashX = PLOT_X + PLOT_W * checkpointAt / steps;

  // The weight that fits the data, as a dotted line.
  ctx.strokeStyle = DIM;
  ctx.setLineDash([2, 4]);
  const targetY = WEIGHT.top + WEIGHT.height * (1 - scene.target / WEIGHT.max);
  ctx.beginPath(); ctx.moveTo(PLOT_X, targetY + 0.5); ctx.lineTo(PLOT_X + PLOT_W, targetY + 0.5); ctx.stroke();
  ctx.setLineDash([]);

  curve(ctx, RATE, steps, scene.rates, 0, scene.ratesShown, TINT);
  curve(ctx, WEIGHT, steps, scene.whole, 0, scene.wholeShown, TINT);
  if (scene.crash > 0) {
    ctx.globalAlpha = scene.crash;
    ctx.strokeStyle = RED;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(crashX + 0.5, RATE.top); ctx.lineTo(crashX + 0.5, WEIGHT.top + WEIGHT.height); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'checkpoint, then the machine is lost', crashX + 8, RATE.top + RATE.height + 30, RED);
    ctx.globalAlpha = 1;
  }
  curve(ctx, RATE, steps, scene.shipped.rates, checkpointAt, scene.shipped.shown, AMBER);
  curve(ctx, WEIGHT, steps, scene.shipped.weights, checkpointAt, scene.shipped.shown, AMBER);
  curve(ctx, RATE, steps, scene.rates.slice(checkpointAt), checkpointAt, Math.min(scene.resumed.shown, steps - checkpointAt - 1), GREEN, true);
  curve(ctx, WEIGHT, steps, scene.resumed.weights, checkpointAt, scene.resumed.shown, GREEN, true);

  const say = (alpha, text, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, FACTS_X, y, color, size);
    ctx.globalAlpha = 1;
  };
  const wholeDone = scene.wholeShown >= steps ? 1 : 0;
  say(wholeDone, 'never interrupted', 92, TINT);
  say(wholeDone, `ends at ${scene.end}`, 110, INK, 12);
  say(scene.crash, `in the checkpoint: step ${scene.checkpoint.step},`, 148, RED);
  say(scene.crash, `weight ${scene.checkpoint.w}, velocity ${scene.checkpoint.velocity}`, 166, RED);
  say(scene.shipped.alpha, 'what shipped: the weight alone', 206, AMBER);
  say(scene.shipped.alpha, `ends at ${scene.shipped.end}`, 224, AMBER, 12);
  say(scene.shipped.alpha, `${scene.shipped.away} away`, 242, AMBER);
  say(scene.resumed.alpha, 'a complete checkpoint', 282, GREEN);
  say(scene.resumed.alpha, `ends at ${scene.resumed.end}`, 300, GREEN, 12);
  say(scene.resumed.alpha, 'the same number, to the last digit', 318, GREEN);
  say(scene.practice, 'practice: save the state of the', 358, AMBER);
  say(scene.practice, 'random generator as well', 376, AMBER);

  // The key.
  const swatch = (x, color, dashed) => { ctx.strokeStyle = color; ctx.lineWidth = 2; if (dashed) ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(x, 440.5); ctx.lineTo(x + 26, 440.5); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; };
  swatch(LEFT, TINT, false);
  swatch(250, AMBER, false);
  swatch(532, GREEN, true);
  label(ctx, 'never interrupted', LEFT + 34, 444);
  label(ctx, 'resumed from the weight alone', 284, 444);
  label(ctx, 'resumed from a complete checkpoint', 566, 444);
  label(ctx, 'the dotted line is the weight that fits the data; the green run lies on top of the one that was never interrupted', LEFT, 468);
  ctx.globalAlpha = 1;
}
