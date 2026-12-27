// The lesson's animation, without a DOM: the same predict, loss, train,
// sweep_as_shipped, and sweep as solution.py, run on the same fourteen rows
// (python/fixtures/trials.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// predict: the chance of the label 1 for a row, from a bias and two weights; the score is held between -30 and 30.
export function predict(weights, row) {
  const score = Math.max(-30, Math.min(30, weights[0] + weights[1] * row[0] + weights[2] * row[1]));
  return 1 / (1 + Math.exp(-score));
}

// loss: the mean loss over some rows.
export function loss(weights, rows) {
  let total = 0;
  for (const row of rows) {
    const chance = predict(weights, row);
    total += row[2] === 1 ? -Math.log(chance) : -Math.log(1 - chance);
  }
  return total / rows.length;
}

// train: gradient descent, in place. The array that is handed in is changed, and nothing is returned.
export function train(weights, rows, rate, steps) {
  for (let step = 0; step < steps; step += 1) {
    const slope = [0, 0, 0];
    for (const row of rows) {
      const miss = predict(weights, row) - row[2];
      slope[0] += miss;
      slope[1] += miss * row[0];
      slope[2] += miss * row[1];
    }
    for (let place = 0; place < 3; place += 1) weights[place] -= rate * slope[place] / rows.length;
  }
}

// sweep_as_shipped: a second name for the starting weights, so every trial trains the same array.
export function sweepAsShipped(start, rates, rows, heldOut, steps) {
  const results = [];
  const weights = start;
  for (const rate of rates) {
    train(weights, rows, rate, steps);
    results.push([loss(weights, heldOut), rate]);
  }
  return results;
}

// sweep: every trial trains its own copy of the starting weights.
export function sweep(start, rates, rows, heldOut, steps) {
  const results = [];
  for (const rate of rates) {
    const weights = [...start];
    train(weights, rows, rate, steps);
    results.push([loss(weights, heldOut), rate]);
  }
  return results;
}

// The rate of the lowest loss; of two equal losses, the smaller rate, as min of pairs gives it.
export const pickOf = (results) => results.reduce((best, pair) => (pair[0] < best[0] || (pair[0] === best[0] && pair[1] < best[1]) ? pair : best))[1];

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { steps, rates, start, train: rows, valid } = data;
  // One sweep, trial by trial and step by step: the weights with which a trial begins and ends, and its
  // validation loss after every step.
  const played = (shared) => {
    let weights = [...start];
    return rates.map((rate) => {
      if (!shared) weights = [...start];
      const begin = weights.map(six);
      const curve = [six(loss(weights, valid))];
      for (let step = 0; step < steps; step += 1) {
        train(weights, rows, rate, 1);
        curve.push(six(loss(weights, valid)));
      }
      return { rate, begin, end: weights.map(six), loss: six(loss(weights, valid)), curve };
    });
  };
  const back = [...rates].reverse();
  const layers = data.practice.start;
  const shallow = [...layers];
  const deep = layers.map((layer) => [...layer]);
  return { steps, rates, start, startLoss: six(loss(start, valid)),
    shipped: { trials: played(true), pick: pickOf(sweepAsShipped([...start], rates, rows, valid, steps)) },
    ruled: { trials: played(false), pick: pickOf(sweep(start, rates, rows, valid, steps)) },
    turned: { shipped: pickOf(sweepAsShipped([...start], back, rows, valid, steps)), ruled: pickOf(sweep(start, back, rows, valid, steps)) },
    practice: { start: layers, shallow: [shallow === layers, shallow[0] === layers[0], shallow[1] === layers[1]], deep: [deep === layers, deep[0] === layers[0], deep[1] === layers[1]] } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The sweep, the first trial as
// shipped, the trials that follow it, the trials of the rule, their losses,
// the other order, and the practice variation.
const DURATION = { start: 4.0, first: 4.4, chain: 4.8, fresh: 4.4, picks: 4.4, order: 4.0, practice: 4.4 };
export const three = (value) => value.toFixed(3);
// A rate as Python prints it: 3.0 and not 3.
export const rateText = (rate) => (Number.isInteger(rate) ? rate.toFixed(1) : String(rate));
export const listed = (names) => (names.length === 1 ? names[0] : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`));
// How often a line of losses turns from falling to rising or back.
export const turns = (curve) => curve.filter((value, place) => place > 1 && (value - curve[place - 1]) * (curve[place - 1] - curve[place - 2]) < 0).length;
const lossAt = (trials, rate) => trials.find((trial) => trial.rate === rate).loss;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { steps, rates, startLoss, shipped, ruled, turned } = trace;
  const first = shipped.trials[0];
  const last = rates[rates.length - 1];
  push('start', `A sweep tries ${rates.length} learning rates for ${steps} steps each, and keeps the rate with the lowest validation loss. Every trial is meant to begin at the pretrained weights, where the loss is ${three(startLoss)}.`);
  push('first', `As shipped, the first trial trains the pretrained weights themselves, at a rate of ${rateText(first.rate)}. ${turns(first.curve) >= 4 ? 'That rate overshoots: the loss jumps up and down, and it' : 'The loss'} ends at ${three(first.loss)}.`);
  push('chain', `Every later trial trains the same list, so it begins where the trial before it stopped. ${shipped.trials.length > 2 ? 'The losses are' : 'The loss is'} ${listed(shipped.trials.slice(1).map((trial) => three(trial.loss)))}: the lowest of all is at ${rateText(shipped.pick)}${shipped.pick === last ? ', the rate that was tried last' : ''}.`);
  push('fresh', `With the rule every trial trains its own copy, so all ${rates.length} begin at ${three(startLoss)}. Now the lines differ by their rate, and by nothing else.`);
  push('picks', `From a fresh copy the losses are ${listed(ruled.trials.map((trial) => three(trial.loss)))}. The lowest is at ${rateText(ruled.pick)}${shipped.pick === ruled.pick ? ', the rate that shipped too' : `; the rate that shipped, ${rateText(shipped.pick)}, reaches ${three(lossAt(ruled.trials, shipped.pick))}`}.`);
  push('order', `Tried in the opposite order, what shipped picks ${rateText(turned.shipped)}, and the rule ${turned.ruled === ruled.pick ? 'still ' : ''}picks ${rateText(turned.ruled)}. Only the rule gives an answer about the rates, and not about their order.`);
  push('practice', 'Practice variation: the weights of two layers are a list of two lists. A copy made with list has a new outer list and the same two inner lists, so a trial still changes the start. A fresh copy needs a new list for every layer.');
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
  const { steps, rates } = trace;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // Both charts, empty, with the loss at the start.
    frames: state('start', 0.3, 0.5),
    // What shipped: the steps of its first trial that are drawn, then the steps of all the trials after it, then
    // its pick.
    firstSteps: Math.ceil(state('first', 0.4, 2.6) * steps),
    firstDot: state('first', 3.2, 0.5),
    chainSteps: Math.ceil(state('chain', 0.4, 2.6) * steps * (rates.length - 1)),
    shippedPick: state('chain', 3.3, 0.5),
    shippedLine: state('chain', 3.9, 0.5),
    // The rule: the steps of its trials that are drawn, all at once, then the losses at their ends, then its pick.
    freshSteps: Math.ceil(state('fresh', 0.5, 2.8) * steps),
    ends: state('picks', 0.4, 0.6),
    rulePick: state('picks', 1.6, 0.5),
    ruleLine: state('picks', 2.4, 0.5),
    // What each sweep picks in the opposite order.
    turned: state('order', 0.5, 0.6),
    // The practice variation: a list of two lists, a copy that shares the inner lists, and one that does not.
    practiceStart: state('practice', 0.4, 0.6),
    practiceShared: state('practice', 1.4, 0.6),
    practiceOwn: state('practice', 2.4, 0.6),
    practiceLine: state('practice', 3.2, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two charts of the validation loss, from 0 at the bottom to 1.1 at the top. On the left the whole sweep as it
// shipped, trial after trial; on the right the trials of the rule, all from the same step 0. Under them, the lists
// of the practice variation as boxes.
export const X_NOTE = 28, CHART = { top: 92, base: 262, most: 1.1, title: 70, note: 84, ticks: 278 }, LEFT = { x: 56, wide: 390 }, RIGHT = { x: 520, wide: 280, labels: 808 };
export const BOXES = { title: 300, outer: 310, inner: 342, high: 16, cell: 20, start: 76, shared: 250, own: 560 };
export const lossY = (value) => CHART.base - Math.min(value, CHART.most) / CHART.most * (CHART.base - CHART.top);
export const leftX = (step, all) => LEFT.x + step / all * LEFT.wide;
export const rightX = (step, steps) => RIGHT.x + step / steps * RIGHT.wide;
// Heights for some words that would stand on each other: from the top down, each at least `gap` under the one before.
export function spread(heights, gap) {
  const order = heights.map((height, place) => [height, place]).sort((one, other) => one[0] - other[0] || one[1] - other[1]);
  const out = [];
  let before = -Infinity;
  for (const [height, place] of order) { before = Math.max(height, before + gap); out[place] = before; }
  return out;
}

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

function circle(ctx, x, y, radius, color, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(ctx, fromX, fromY, toX, toY, color, width) {
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A line through some places, in one stroke.
function path(ctx, places, color, width) {
  if (places.length < 2) return;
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
  const { steps, rates, startLoss, shipped, ruled, turned, practice } = trace;
  const all = steps * rates.length;
  label_(ctx, 'a sweep of learning rates: where does each trial begin?', X_NOTE, 30, INK, 13);
  label_(ctx, 'a line is the validation loss of a trial, step by step; a dot is the loss that the sweep reports for its rate', X_NOTE, 50, DIM);

  // Both charts: their axes, the numbers of the loss, and the loss at the start.
  if (scene.frames > 0) {
    say(scene.frames, `as shipped: one list of weights, trained ${rates.length} times in a row`, LEFT.x, CHART.title, RED);
    say(scene.frames, 'with the rule: every trial trains its own copy', RIGHT.x, CHART.title, GREEN);
    ctx.globalAlpha = scene.frames;
    for (const side of [LEFT, RIGHT]) {
      line(ctx, side.x, CHART.top, side.x, CHART.base, TRACK, 1);
      line(ctx, side.x, CHART.base, side.x + side.wide, CHART.base, TRACK, 1);
      dot(ctx, side.x, lossY(startLoss), 3, INK);
    }
    for (let trial = 1; trial < rates.length; trial += 1) line(ctx, leftX(trial * steps, all), CHART.top, leftX(trial * steps, all), CHART.base, TRACK, 1);
    ctx.globalAlpha = 1;
    for (const side of [LEFT, RIGHT]) {
      for (const value of [0, 0.5, 1]) say(scene.frames, value === 0 ? '0' : value.toFixed(1), side.x - 8, lossY(value) + 4, DIM, 10.5, 'right');
      say(scene.frames, 'start', side.x - 8, lossY(startLoss) + 4, INK, 10.5, 'right');
    }
    rates.forEach((rate, trial) => say(scene.frames, `${trial === 0 ? 'rate ' : ''}${rateText(rate)}`, leftX((trial + 0.5) * steps, all), CHART.ticks, DIM, 10.5, 'center'));
    for (const step of [0, steps / 2, steps]) say(scene.frames, String(step), rightX(step, steps), CHART.ticks, DIM, 10.5, 'center');
    say(scene.frames, 'steps', rightX(steps, steps) + 16, CHART.ticks, DIM);
  }

  // What shipped: one line through all the trials, and a dot with its loss at the end of each.
  const drawnOf = (trial) => (trial === 0 ? scene.firstSteps : Math.max(0, Math.min(steps, scene.chainSteps - (trial - 1) * steps)));
  shipped.trials.forEach((one, trial) => {
    const drawn = drawnOf(trial);
    path(ctx, one.curve.slice(0, drawn + 1).map((value, step) => [leftX(trial * steps + step, all), lossY(value)]), INK, 1.5);
    const shown = trial === 0 ? scene.firstDot : (drawn >= steps ? 1 : 0);
    if (shown > 0) {
      const x = leftX((trial + 1) * steps, all), y = lossY(one.loss);
      const picked = scene.shippedPick > 0 && one.rate === shipped.pick;
      ctx.globalAlpha = shown;
      dot(ctx, x, y, 3, picked ? RED : INK);
      if (picked) circle(ctx, x, y, 6, RED);
      ctx.globalAlpha = 1;
      // The loss stands to the left of its dot, over a line that lies still; beside a line that jumps, to the right.
      const busy = turns(one.curve) >= 4;
      say(shown, three(one.loss), busy ? x + 7 : x - 2, y - 9, picked ? RED : INK, 10.5, busy ? 'left' : 'right');
    }
  });

  // The rule: a line for every trial, all from the start, and at their ends the rate and its loss.
  const heights = spread(ruled.trials.map((one) => lossY(one.loss) + 4), 12);
  // A line that jumps is drawn first and dim, so that the others can be read over it; the pick is drawn last.
  const quiet = (one) => turns(one.curve) < 4;
  const inOrder = [...ruled.trials.keys()].sort((one, other) => (quiet(ruled.trials[one]) ? 1 : 0) - (quiet(ruled.trials[other]) ? 1 : 0) || (ruled.trials[one].rate === ruled.pick ? 1 : 0) - (ruled.trials[other].rate === ruled.pick ? 1 : 0) || one - other);
  for (const trial of inOrder) {
    const one = ruled.trials[trial];
    const picked = scene.rulePick > 0 && one.rate === ruled.pick;
    path(ctx, one.curve.slice(0, scene.freshSteps + 1).map((value, step) => [rightX(step, steps), lossY(value)]), picked ? GREEN : (quiet(one) ? INK : DIM), picked ? 2 : (quiet(one) ? 1.5 : 1));
    if (scene.ends > 0) {
      const x = rightX(steps, steps), y = lossY(one.loss);
      ctx.globalAlpha = scene.ends;
      dot(ctx, x, y, 3, picked ? GREEN : INK);
      if (picked) circle(ctx, x, y, 6, GREEN);
      line(ctx, x + 3, y, RIGHT.labels - 2, heights[trial] - 4, picked ? GREEN : TRACK, 1);
      ctx.globalAlpha = 1;
      say(scene.ends, `${rateText(one.rate)}: ${three(one.loss)}`, RIGHT.labels, heights[trial], picked ? GREEN : DIM);
    }
  }

  // What each sweep picks when the rates are tried in the opposite order.
  say(scene.turned, `tried in the other order, the pick is ${rateText(turned.shipped)}`, LEFT.x, CHART.note, RED);
  say(scene.turned, `tried in the other order, the pick is ${turned.ruled === ruled.pick ? 'still ' : ''}${rateText(turned.ruled)}`, RIGHT.x, CHART.note, GREEN);

  // The practice variation: a list of two lists as boxes. The start has an outer list and two inner lists; the
  // copy as shipped has an outer list of its own that leads to the same inner lists; the answer has its own.
  const inner = practice.start.map((layer) => `[${layer.map((value) => (Number.isInteger(value) ? value.toFixed(1) : String(value))).join(', ')}]`);
  const wide = inner.map((text) => Math.round(text.length * 6.3) + 12);
  const group = (alpha, x, name, color, own, lines) => {
    if (alpha <= 0) return;
    const firstX = x - 20, secondX = firstX + wide[0] + 10;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, BOXES.outer + 0.5, 2 * BOXES.cell, BOXES.high);
    line(ctx, x + BOXES.cell + 0.5, BOXES.outer, x + BOXES.cell + 0.5, BOXES.outer + BOXES.high, color, 1);
    if (own) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(firstX + 0.5, BOXES.inner + 0.5, wide[0], BOXES.high);
      ctx.strokeRect(secondX + 0.5, BOXES.inner + 0.5, wide[1], BOXES.high);
    }
    const targets = own ? [firstX + wide[0] / 2, secondX + wide[1] / 2] : lines;
    line(ctx, x + BOXES.cell / 2, BOXES.outer + BOXES.high, targets[0], BOXES.inner, color, 1);
    line(ctx, x + 1.5 * BOXES.cell, BOXES.outer + BOXES.high, targets[1], BOXES.inner, color, 1);
    ctx.globalAlpha = 1;
    say(alpha, name, x + 2 * BOXES.cell + 10, BOXES.outer + 12, color);
    if (own) {
      say(alpha, inner[0], firstX + 6, BOXES.inner + 12, color);
      say(alpha, inner[1], secondX + 6, BOXES.inner + 12, color);
    }
    return [firstX + wide[0] / 2, secondX + wide[1] / 2];
  };
  say(scene.practiceStart, 'practice: the weights of two layers are a list of two lists', LEFT.x, BOXES.title, AMBER);
  const centers = [BOXES.start - 20 + wide[0] / 2, BOXES.start - 20 + wide[0] + 10 + wide[1] / 2];
  group(scene.practiceStart, BOXES.start, 'start', INK, true, null);
  group(scene.practiceShared, BOXES.shared, `list(start): ${practice.shallow[1] && practice.shallow[2] ? 'the same inner lists' : 'its own inner lists'}`, RED, false, centers);
  group(scene.practiceOwn, BOXES.own, `the answer: ${practice.deep[1] || practice.deep[2] ? 'shared inner lists' : 'its own inner lists'}`, AMBER, true, null);

  const last = rates[rates.length - 1];
  say(scene.shippedLine, `as shipped: the lowest loss is at ${rateText(shipped.pick)}${shipped.pick === last ? ', the rate that was tried last' : ''}; from a fresh copy that rate reaches ${three(lossAt(ruled.trials, shipped.pick))}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: the lowest loss is at ${rateText(ruled.pick)}, which reaches ${three(lossAt(ruled.trials, ruled.pick))}; the starting weights come out as they went in`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: list() copies the outer list only; a copy that shares nothing has a new list for every layer', X_NOTE, 422, AMBER);

  // The key.
  dot(ctx, 34, 447, 3, INK);
  label_(ctx, 'the loss that a sweep reports for a rate', 44, 451);
  circle(ctx, 348, 447, 5, RED);
  label_(ctx, 'picked as shipped', 360, 451);
  circle(ctx, 502, 447, 5, GREEN);
  label_(ctx, 'picked with the rule', 514, 451);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1;
  ctx.strokeRect(676.5, 441.5, 12, 10);
  label_(ctx, 'practice: a list of lists', 696, 451);
}
