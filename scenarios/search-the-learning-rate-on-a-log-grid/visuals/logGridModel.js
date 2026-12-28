// The lesson's animation, without a DOM: the same loss_after, equal_steps,
// equal_factors, and tried as solution.py (and both versions of drawn of the
// practice variation, on the random numbers that Python drew), run on the
// same sweep (python/fixtures/sweep.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// loss_after: the loss after some steps of gradient descent at one rate, in a steep and a shallow direction.
export function lossAfter(rate, steps, steep, shallow) {
  let high = 1, flat = 1;
  for (let step = 0; step < steps; step += 1) {
    high -= rate * steep * high;
    flat -= rate * shallow * flat;
  }
  return (steep * high * high + shallow * flat * flat) / 2;
}
// equal_steps: what shipped, rates that are equal steps apart. One rate has no step to the next, as in Python.
export function equalSteps(low, high, count) {
  if (count === 1) throw new Error('division by zero');
  return Array.from({ length: count }, (unused, place) => low + place * (high - low) / (count - 1));
}
// equal_factors: the rule, equal steps in the power of ten. An end that is not above nothing has no power of ten.
export function equalFactors(low, high, count) {
  if (!(low > 0 && high > 0)) throw new Error('math domain error');
  if (count === 1) throw new Error('division by zero');
  const first = Math.log10(low), last = Math.log10(high);
  return Array.from({ length: count }, (unused, place) => 10 ** (first + place * (last - first) / (count - 1)));
}
// tried: the loss of every rate, the lowest of them with its rate, and how many trials ended above the start.
export function tried(rates, steps, steep, shallow) {
  if (rates.length === 0) throw new Error('no rate to try');
  const start = lossAfter(0, steps, steep, shallow);
  const losses = rates.map((rate) => lossAfter(rate, steps, steep, shallow));
  const lowest = losses.reduce((least, loss) => Math.min(least, loss), Infinity);
  return { losses, lowest, where: rates[losses.indexOf(lowest)], above: losses.filter((loss) => loss > start).length };
}
// drawn, of the practice variation: as the file ships every rate has the same chance; in the answer the power of
// ten is drawn. Both on random numbers between 0 and 1, as uniform uses them: first + (last - first) * number.
export function drawn(low, high, numbers, how) {
  const first = Math.log10(low), last = Math.log10(high);
  return numbers.map((number) => (how === 'shipped' ? low + (high - low) * number : 10 ** (first + (last - first) * number)));
}
// The powers of ten that a range touches: five from 0.00001 to 1, whose last power of ten begins at 0.1.
export const powersIn = (low, high) => Math.ceil(Math.log10(high)) - Math.floor(Math.log10(low));
// The power of ten that a rate lies in, counted from that of the low end; a rate at the high end is counted in the last.
export const powerOf = (rate, low, powers) => Math.min(Math.floor(Math.log10(rate)) - Math.floor(Math.log10(low)), powers - 1);
// A number with nine digits, as the Python fixture keeps it: the last digit of a power or a logarithm decides nothing.
export const nine = (value) => Number(value.toPrecision(9));

export function buildTrace(data) {
  const { low, high, trials, steps, steep, shallow } = data;
  const sweep = (rates) => {
    const found = tried(rates, steps, steep, shallow);
    return { rates: rates.map(nine), losses: found.losses.map(nine), best: { rate: nine(found.where), loss: nine(found.lowest) }, above: found.above };
  };
  const practice = (how) => {
    const rates = drawn(low, high, data.numbers, how);
    if (rates.length === 0) throw new Error('no rate was drawn');
    const counts = Array.from({ length: powersIn(low, high) }, () => 0);
    for (const rate of rates) counts[powerOf(rate, low, counts.length)] += 1;
    const best = rates.reduce((least, rate) => (lossAfter(rate, steps, steep, shallow) < lossAfter(least, steps, steep, shallow) ? rate : least));
    return { rates: rates.map(nine), counts, best: { rate: nine(best), loss: nine(lossAfter(best, steps, steep, shallow)) } };
  };
  return { low, high, steps, start: lossAfter(0, steps, steep, shallow), shipped: sweep(equalSteps(low, high, trials)), rule: sweep(equalFactors(low, high, trials)),
    curve: equalFactors(low, high, data.curve).map((rate) => [nine(rate), nine(lossAfter(rate, steps, steep, shallow))]),
    practice: { numbers: data.numbers, shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The loss over the range, the trials as shipped, what they found,
// the trials of the rule, what they found, how coarse the grid is, and the practice variation.
const DURATION = { start: 4.4, shipped: 4.4, blown: 4.2, rule: 4.4, found: 4.2, coarse: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// A rate as one digit and a power of ten, and a loss with two decimals or as a power of ten when the run blew up:
// the two formats of the Python file.
export const power = (rate) => { const [digits, exponent] = rate.toExponential(0).split('e'); return `${digits}e${exponent[0]}${exponent.slice(1).padStart(2, '0')}`; };
export const shown = (loss) => (loss < 1000 ? loss.toFixed(2) : power(loss));
// The lowest point of the curve of the loss.
export const lowest = (curve) => curve.reduce((least, point) => (point[1] < least[1] ? point : least));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, practice } = trace;
  // A sweep has two trials or more: one rate has no step to the next.
  const count = shipped.rates.length, top = shipped.rates.filter((rate) => rate >= trace.high / 10).length;
  const low = lowest(trace.curve);
  const total = practice.answer.rates.length;
  push('start', `Before a long fine-tune, Orbit tries ${count} learning rates between ${power(trace.low)} and ${power(trace.high)} for ${several(trace.steps, 'step', 'steps')} each. The dots are the loss after those steps at every rate, on an axis of powers of ten: it starts at ${shown(trace.start)}.`);
  push('shipped', `As shipped the rates are equal steps apart: ${shipped.rates.map(power).join(', ')}. On an axis of powers of ten, ${top} of the ${count} ${top === 1 ? 'lies' : 'lie'} in the last power of ten.`);
  push('blown', `${shipped.above} of the ${count} trials ${shipped.above === 1 ? 'ends' : 'end'} above the loss at the start, and the best loss is ${shown(shipped.best.loss)}, at ${power(shipped.best.rate)}.`);
  push('rule', `With the rule the rates are equal steps apart in the power of ten: ${rule.rates.map(power).join(', ')}. Each is the one before it times the same factor.`);
  push('found', `Now ${rule.above} of the ${count} trials ${rule.above === 1 ? 'ends' : 'end'} above the loss at the start, and the best loss is ${shown(rule.best.loss)}, at ${power(rule.best.rate)}.`);
  push('coarse', low[1] < rule.best.loss
    ? `The grid is coarse: the lowest loss of the curve is ${shown(low[1])}, near ${power(low[0])}, between two trials. A second, finer sweep around the best rate would come closer.`
    : `Here the best trial of the rule is as low as the lowest point of the curve, ${shown(low[1])}.`);
  push('practice', `Practice variation: ${several(total, 'rate', 'rates')} drawn at random. As the file ships every rate has the same chance, and ${practice.shipped.counts[practice.shipped.counts.length - 1]} of ${total} land in the last power of ten. With the power drawn, the ${several(practice.answer.counts.length, 'power of ten gets', 'powers of ten get')} ${practice.answer.counts.join(', ')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many dots of the curve and how many trials are there, which parts
// are there, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf(kind) || (beatIndex === indexOf(kind) && local >= from);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The loss over the range, dot after dot from the low end.
    dots: Math.ceil(state('start', 0.4, 2.4) * trace.curve.length),
    // The trials as shipped, one after another, and what they found.
    shippedTrials: Math.ceil(state('shipped', 0.4, 2.4) * trace.shipped.rates.length),
    shippedLine: state('blown', 0.5, 0.5),
    // The trials of the rule, and what they found.
    ruleTrials: Math.ceil(state('rule', 0.4, 2.4) * trace.rule.rates.length),
    ruleLine: state('found', 0.5, 0.5),
    // The lowest point of the curve.
    low: since('coarse', 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A chart over an axis of powers of ten: a rate that is ten times another stands a fixed distance to its right.
// The height is the loss, on powers of ten as well, and a loss above the chart stands at its top. Under the axis
// are three rows: the rates as shipped, the rates of the rule, and the rates of the practice variation.
export const X_NOTE = 28;
export const CHART = { left: 130, right: 850, top: 78, bottom: 270, floor: 0.1, perTen: 54, ticks: 286, shipped: 308, rule: 326, practice: 344, name: 124 };
export const xOfRate = (rate, trace) => Math.round(CHART.left + (Math.log10(rate) - Math.log10(trace.low)) * (CHART.right - CHART.left) / (Math.log10(trace.high) - Math.log10(trace.low)));
// The height of a loss: a loss at or under the floor of the chart stands at its bottom, and a loss above it at its top.
export const yOfLoss = (loss) => Math.round(Math.max(CHART.top, CHART.bottom - (Math.log10(Math.max(loss, CHART.floor)) - Math.log10(CHART.floor)) * CHART.perTen));

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  // A square with its middle at a place.
  const square = (x, y, side, color) => bar(x - (side - 1) / 2, y - (side - 1) / 2, side, side, color);
  const { trace } = scene;
  const { shipped, rule, practice } = trace;
  const count = shipped.rates.length;
  label_(ctx, `${count} trials: as shipped the best loss is ${shown(shipped.best.loss)}, at ${power(shipped.best.rate)}; with the rule it is ${shown(rule.best.loss)}, at ${power(rule.best.rate)}`, X_NOTE, 30, INK, 13);
  label_(ctx, `the loss after ${several(trace.steps, 'step', 'steps')} at each learning rate, on axes of powers of ten; a loss above the chart stands at its top`, X_NOTE, 50, DIM);

  // The axis of the rates with a mark at the low end and at every ten times it, as far as the high end, and the
  // losses 0.1, 1, 10 and 100 at the left.
  bar(CHART.left, CHART.bottom + 4, CHART.right - CHART.left + 1, 1, TRACK);
  for (let rate = trace.low; rate <= trace.high * 1.000001; rate *= 10) {
    bar(xOfRate(rate, trace), CHART.bottom + 4, 1, 5, TRACK);
    label_(ctx, power(rate), xOfRate(rate, trace), CHART.ticks, DIM, 10.5, 'center');
  }
  for (const loss of [0.1, 1, 10, 100]) label_(ctx, String(loss), CHART.name, yOfLoss(loss) + 4, DIM, 10.5, 'right');
  // The loss at the start, as a line across the chart.
  bar(CHART.left, yOfLoss(trace.start), CHART.right - CHART.left + 1, 1, TRACK);
  label_(ctx, `${shown(trace.start)} at the start`, CHART.left + 6, yOfLoss(trace.start) - 5, DIM);

  // The loss over the range, and a word where it leaves the chart: at the first dot that stands at its top.
  trace.curve.slice(0, scene.dots).forEach(([rate, loss]) => square(xOfRate(rate, trace), yOfLoss(loss), 3, DIM));
  const over = trace.curve.findIndex((point) => yOfLoss(point[1]) === CHART.top);
  if (over >= 0 && over < scene.dots) label_(ctx, 'the loss blows up', xOfRate(trace.curve[over][0], trace) - 10, CHART.top + 4, DIM, 10.5, 'right');
  // The trials: a square on the chart and one in the row of its sweep. A trial of the rule is drawn smaller and
  // later, so that it shows inside a trial as shipped at the same rate.
  label_(ctx, 'as shipped', X_NOTE, CHART.shipped + 4, scene.shippedTrials > 0 ? RED : DIM);
  shipped.rates.slice(0, scene.shippedTrials).forEach((rate, place) => {
    square(xOfRate(rate, trace), yOfLoss(shipped.losses[place]), 11, RED);
    square(xOfRate(rate, trace), CHART.shipped, 9, RED);
  });
  label_(ctx, 'with the rule', X_NOTE, CHART.rule + 4, scene.ruleTrials > 0 ? GREEN : DIM);
  rule.rates.slice(0, scene.ruleTrials).forEach((rate, place) => {
    square(xOfRate(rate, trace), yOfLoss(rule.losses[place]), 7, GREEN);
    square(xOfRate(rate, trace), CHART.rule, 9, GREEN);
  });
  // The best trial of each sweep, named when its result is told. Where both sweeps have their best at one rate,
  // the name of the rule takes the place of the other.
  if (scene.shippedLine > 0 && !(scene.ruleLine > 0 && shipped.best.rate === rule.best.rate)) label_(ctx, shown(shipped.best.loss), xOfRate(shipped.best.rate, trace) + 10, yOfLoss(shipped.best.loss) + 16, RED);
  if (scene.ruleLine > 0) label_(ctx, shown(rule.best.loss), xOfRate(rule.best.rate, trace), yOfLoss(rule.best.loss) + 18, GREEN, 10.5, 'center');
  // The lowest point of the curve.
  if (scene.low) {
    const low = lowest(trace.curve);
    const x = xOfRate(low[0], trace), near = x > CHART.right - 130;
    square(x, yOfLoss(low[1]), 5, INK);
    // The name stands at the right of the mark, and at its left where the right end of the chart is near.
    label_(ctx, `${shown(low[1])}, the lowest`, near ? x - 8 : x + 8, yOfLoss(low[1]) + 4, INK, 10.5, near ? 'right' : 'left');
  }

  // The practice variation: the rates drawn with the power, as marks in a row of their own.
  label_(ctx, 'practice', X_NOTE, CHART.practice + 4, scene.practice > 0 ? AMBER : DIM);
  if (scene.practice > 0) practice.answer.rates.forEach((rate) => bar(xOfRate(rate, trace) - 1, CHART.practice - 4, 3, 9, AMBER));
  say(scene.practice, 'practice: rates drawn at random, with the same chance for every power of ten', X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: ${shipped.above} of ${count} trials above the start, and the best loss is ${shown(shipped.best.loss)}, at ${power(shipped.best.rate)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${rule.above} of ${count} trials above the start, and the best loss is ${shown(rule.best.loss)}, at ${power(rule.best.rate)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: in the ${several(practice.answer.counts.length, 'power', 'powers')} of ten, ${practice.answer.counts.join(' ')} with the power drawn, and ${practice.shipped.counts.join(' ')} as shipped`, X_NOTE, 422, AMBER);

  // The key.
  bar(32, 445, 3, 3, DIM);
  label_(ctx, 'the loss at a rate', 46, 451);
  bar(214, 441, 11, 11, RED);
  label_(ctx, 'a trial, as shipped', 232, 451);
  bar(418, 443, 7, 7, GREEN);
  label_(ctx, 'a trial, with the rule', 432, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
