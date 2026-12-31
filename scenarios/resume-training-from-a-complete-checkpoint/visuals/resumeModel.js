// The lesson's animation, without a DOM: the same learning_rate, train, save,
// load, and load_weights_only as solution.py, run with the same settings
// (python/fixtures/run.json), recorded as a trace, laid out on a reading-pace
// timeline, and turned into a drawable scene for any moment. Tests compare
// the trace with python/fixtures/expected-trace.json, which the Python suite
// derives from the real functions, so the picture cannot drift. One honest
// shortcut: the two ends of the practice variation, which draws its noise
// from Python's random generator, come from the fixture, where a Python test
// pins them to the practice answer (the generator is not reimplemented here).
//
// After each rest the figure replays two further runs with settings of their
// own (python/fixtures/alternate-inputs.json), each traced by the same
// functions and pinned by the Python suite to solution.py and practice_answer.py
// run on those settings (alternate-traces.json). A run it is handed has to be
// one it can draw truthfully: the limits at the end of this file refuse any
// other, each at the edge where the drawing or a caption would stop being true.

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
  refuseInput(data);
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
  refuseRun(data, { whole, wholeWeights, first, shipped, shippedWeights });
  const trace = {
    steps, checkpointAt, target: data.target,
    rates: rates(steps),
    whole: four(wholeWeights),
    checkpoint: { w: first.w.toFixed(4), velocity: first.velocity.toFixed(4), step: first.step },
    shipped: { weights: four(shippedWeights), rates: rates(steps - checkpointAt), end: shipped.w.toFixed(4), away: Math.abs(shipped.w - whole.w).toFixed(4) },
    resumed: { weights: four(resumedWeights), end: resumed.w.toFixed(4), same: resumed.w === whole.w && resumed.velocity === whole.velocity && resumed.step === whole.step },
    end: whole.w.toFixed(4),
    practice: { ...data.practice },
  };
  refusePace(trace);
  return trace;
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
export const LEFT = 28, PLOT_X = 84, PLOT_W = 500, FACTS_X = 624;
export const RATE = { top: 80, height: 104, max: 0.26 };
export const WEIGHT = { top: 232, height: 156, max: 4.8 };
export const CHECKPOINT_LABEL = 'checkpoint, then the machine is lost';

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
    label(ctx, CHECKPOINT_LABEL, crashX + 8, RATE.top + RATE.height + 30, RED);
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

// ------------------------------------------------------------------- limits

// The edges of what this figure can draw truthfully. Each further run is
// checked against them before it is drawn, and so is the lesson's own.
export const MAX_STEPS = 248;          // 500 px over 248 steps is 2.016 px a step; over 252 it would be 1.984, less than the 2 px line
export const CHAR = 0.6 * 10.5;        // a character of a 10.5 px label, measured at 0.6 em, the widest face the figure gets
export const LABEL_END = 8 + CHECKPOINT_LABEL.length * CHAR;   // the checkpoint's label starts 8 px after its line
const SETTINGS = ['target', 'steps', 'warmup', 'peak', 'momentum', 'checkpointAt', 'batchNoise', 'practice'];
const END = /^-?[0-9]+\.[0-9]{4}$/;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasFields = (value, fields) => isObject(value) && Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));
const why = (text) => { throw new Error(`this run cannot be drawn truthfully: ${text}`); };
const shown = (value) => JSON.stringify(value);

// A number that toFixed here and Python's format print with different last
// digits: one exactly halfway between two printed numbers (for three decimals
// an odd multiple of 1/16, for four of 1/32, both exact in binary), where
// JavaScript takes the number above and Python the even one, here the one below.
export function printsApart(value, decimals) {
  const halves = Math.abs(value) * (decimals === 3 ? 16 : 32);
  return Number.isInteger(halves) && halves % 2 === 1 && Math.floor(Math.abs(value) * 10 ** decimals) % 2 === 0;
}

// The settings, before the run is trained.
function refuseInput(data) {
  if (!hasFields(data, SETTINGS)) why('the settings are an object of exactly target, steps, warmup, peak, momentum, checkpointAt, batchNoise and practice');
  const { steps, warmup, peak, momentum, target, checkpointAt, batchNoise, practice } = data;
  if (!(Number.isInteger(steps) && steps % 4 === 0 && steps >= 4 && steps <= MAX_STEPS)) {
    why(`a run of ${shown(steps)} step${steps === 1 ? '' : 's'}: a run is a whole number of steps from 4 to ${MAX_STEPS} that 4 divides, as the axis of the steps is labeled at its quarters, and over more than ${MAX_STEPS} steps two would stand less than 2 px apart, closer than the line is wide`);
  }
  if (!(Number.isInteger(warmup) && warmup >= 2 && warmup <= steps - 2)) {
    why(`a warmup of ${shown(warmup)}: the caption says the learning rate climbs for the steps of the warmup and then falls, so the warmup is a whole number from 2, as a warmup of one step would start at the peak, to 2 short of the run, as one step short would end on it`);
  }
  if (!(isNumber(peak) && peak > 0 && peak <= RATE.max)) why(`a peak of ${shown(peak)}: the learning rate is drawn on a chart from 0 to ${RATE.max}, so the peak is more than 0 and at most ${RATE.max}`);
  if (!(isNumber(momentum) && momentum > 0 && momentum < 1)) {
    why(`a momentum of ${shown(momentum)}: a momentum is more than 0, or the velocity in the checkpoint would carry nothing for the caption to say was gone, and less than 1, or the velocity would never fade`);
  }
  if (!(isNumber(target) && Number(target.toFixed(1)) === target && target >= 0.4 && target <= WEIGHT.max)) {
    why(`a target of ${shown(target)}: the target is written with one decimal, and its label stands on the chart of the weight from 0.4, 2.5 px clear of the label 0 at its foot, where 0.3 would touch it, to ${WEIGHT.max}, its top`);
  }
  if (!(Number.isInteger(checkpointAt) && steps <= 2 * checkpointAt && PLOT_X + PLOT_W * checkpointAt / steps + LABEL_END + CHAR <= FACTS_X)) {
    why(`a checkpoint after step ${shown(checkpointAt)} of ${steps}: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, ${(LABEL_END - 8).toFixed(1)} px from 8 px after its line, ends at least a character's width, ${CHAR.toFixed(1)} px, before the facts at ${FACTS_X} px`);
  }
  if (!(Array.isArray(batchNoise) && batchNoise.length === steps && batchNoise.every(isNumber))) why(`the batch noise is a list of ${steps} numbers, one for each step`);
  if (!(hasFields(practice, ['seed', 'whole', 'restarted']) && Number.isInteger(practice.seed) && [practice.whole, practice.restarted].every((end) => typeof end === 'string' && END.test(end))
    && practice.whole !== practice.restarted)) {
    why('the practice line needs the seed of the practice run, a whole number, and its two ends, each a number with four decimals, which differ, as the caption says the resumed run ends at one where the other belongs');
  }
}

// The run, once it is trained: what the figure prints and draws of it.
function refuseRun(data, { whole, wholeWeights, first, shipped, shippedWeights }) {
  const { steps, warmup, target } = data;
  const rates = Array.from({ length: steps }, (_, step) => learningRate(data, step));
  const away = Math.abs(shipped.w - whole.w);
  const halfway = rates.find((rate) => printsApart(rate, 3)) ?? [...wholeWeights, ...shippedWeights, first.w, first.velocity, shipped.w, away].find((value) => printsApart(value, 4));
  if (halfway !== undefined) why(`${halfway} lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution`);
  const outside = [...wholeWeights, ...shippedWeights].find((value) => !(value >= 0 && value <= WEIGHT.max));
  if (outside !== undefined) why(`the weight reaches ${outside.toFixed(4)}, off the chart of the weight, which runs from 0 to ${WEIGHT.max}`);
  const printed = rates.map((rate) => rate.toFixed(3));
  const read = printed.indexOf([...printed].sort().reverse()[0]) + 1;
  if (read !== warmup) why(`the learning rates print the peak, ${printed[read - 1]}, after ${read} of the ${warmup} steps of the warmup: the caption reads the warmup off the printed rates, and would say ${read}`);
  if (!(Math.abs(whole.w - target) < 0.05)) why(`the run ends at ${whole.w.toFixed(4)}, which does not read as its target, ${target.toFixed(1)}, at one decimal: the caption says it ends close to it`);
  if (['0.0000', '-0.0000'].includes(first.velocity.toFixed(4))) why('the velocity in the checkpoint prints as zero, so the caption could not say the momentum was gone');
  if (away * WEIGHT.height / WEIGHT.max < 2) {
    why(`what shipped ends ${away.toFixed(4)} from the run never interrupted, less than 0.0615, which is 2 px on the chart of the weight, the width of the line: its end would sit on the end of the other`);
  }
}

// The captions, read at the calm pace.
function refusePace(trace) {
  const fastest = Math.max(...buildTimeline(trace).beats.map((beat) => beat.caption.length / beat.duration));
  if (fastest > 60) why(`a caption would be read at ${fastest.toFixed(1)} characters a second, more than the 60 the captions keep to`);
}

// Within these limits the rest of the picture fits. A weight on the chart
// prints in six characters. The velocity in the checkpoint took the weight a
// step of the learning rate times itself without leaving the chart, so it is
// at most 4.8 over that rate, which is at least 0.40 of the peak (the
// checkpoint stands from half to 0.598 of the run); and the warmup is read off
// the printed rates only when the peak prints above 0.000, at 0.0005 or more.
// So the velocity is at most 24000, and its line of facts, at most 35
// characters from 624 px, ends by 845 px of the 900.
