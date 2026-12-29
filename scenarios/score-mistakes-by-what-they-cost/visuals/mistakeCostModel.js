// The lesson's animation, without a DOM: the same right, confusion,
// total_cost, by_accuracy, and by_cost as solution.py (and the expected_cost
// and decide of the practice answer), run on the same tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ramp, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const keyOf = (true_, queue) => `${true_}|${queue}`;

// right: how many tickets got the queue they belong to.
export const right = (truth, chosen) => truth.filter((true_, index) => true_ === chosen[index]).length;

// confusion: how often each pair occurs, the true queue and the chosen queue.
export function confusion(truth, chosen) {
  const counts = new Map();
  truth.forEach((true_, index) => counts.set(keyOf(true_, chosen[index]), (counts.get(keyOf(true_, chosen[index])) ?? 0) + 1));
  return counts;
}

// total_cost: for every pair of two different queues, its count times its cost; a mistake without a cost is an error.
export function totalCost(counts, cost) {
  let total = 0;
  for (const [pair, count] of counts) {
    const [true_, queue] = pair.split('|');
    if (true_ === queue) continue;
    if (!cost.has(pair)) throw new RangeError(`no cost for ${pair}`);
    total += count * cost.get(pair);
  }
  return total;
}

// The first name with the highest, or the lowest, score.
const pick = (names, score, better) => names.reduce((best, name) => (better(score(name), score(best)) ? name : best), names[0]);
// by_accuracy: what shipped, the model with the most right answers.
export const byAccuracy = (truth, models) => pick(Object.keys(models), (name) => right(truth, models[name]), (one, other) => one > other);
// by_cost: the model whose mistakes cost the least.
export const byCost = (truth, models, cost) => pick(Object.keys(models), (name) => totalCost(confusion(truth, models[name]), cost), (one, other) => one < other);

// The practice variation: what it costs on average to choose a queue, and the queue with the lowest expected cost.
export function expectedCost(chances, cost, queue, queues) {
  let total = 0;
  for (const true_ of queues) if (true_ !== queue) total += chances[true_] * cost.get(keyOf(true_, queue));
  return total;
}
export const decide = (chances, cost, queues) => pick(queues, (queue) => expectedCost(chances, cost, queue, queues), (one, other) => one < other);
export const mostProbable = (chances, queues) => pick(queues, (queue) => chances[queue], (one, other) => one > other);

export function buildTrace(data) {
  const { queues, truth, models, chances } = data;
  const cost = new Map(data.cost.map(([true_, queue, minutes]) => [keyOf(true_, queue), minutes]));
  const rows = Object.keys(models).map((name) => {
    const counts = confusion(truth, models[name]);
    return { name, right: right(truth, models[name]), table: queues.map((true_) => queues.map((queue) => counts.get(keyOf(true_, queue)) ?? 0)), cost: totalCost(counts, cost) };
  });
  const likely = chances.map((one) => mostProbable(one, queues));
  const chosen = chances.map((one) => decide(one, cost, queues));
  const sum = (picked) => Math.round(1e6 * chances.reduce((total, one, index) => total + expectedCost(one, cost, picked[index], queues), 0)) / 1e6;
  return { queues, tickets: truth.length, cost: queues.flatMap((true_) => queues.filter((queue) => queue !== true_).map((queue) => [true_, queue, cost.get(keyOf(true_, queue))])), models: rows,
    shipped: byAccuracy(truth, models), cheapest: byCost(truth, models, cost),
    practice: { tickets: chances.length, changed: likely.filter((queue, index) => queue !== chosen[index]).length, plain: sum(likely), best: sum(chosen) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The table of one model, the
// table of the other, the comparison that shipped, the costs, what the
// mistakes cost, the pick by cost, and the practice variation.
const DURATION = { tableA: 4.2, tableB: 4.2, shipped: 4.0, costs: 4.6, totals: 4.6, pick: 4.2, practice: 4.4 };

// The mistakes of a model as products for a caption: "2 times 60", "2 times 15 and 10".
export function sumOf(model, trace) {
  const terms = [];
  trace.cost.forEach(([true_, queue, minutes]) => {
    const count = model.table[trace.queues.indexOf(true_)][trace.queues.indexOf(queue)];
    if (count > 0) terms.push(count === 1 ? `${minutes}` : `${count} times ${minutes}`);
  });
  return terms.join(' and ');
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [first, second] = trace.models;
  const percent = (model) => `${Math.round(100 * model.right / trace.tickets)}%`;
  const costOf = (true_, queue) => trace.cost.find(([one, other]) => one === true_ && other === queue)[2];
  const shipped = trace.models.find((model) => model.name === trace.shipped);
  const cheapest = trace.models.find((model) => model.name === trace.cheapest);
  push('tableA', `${trace.tickets} tickets with a known queue. A row is the true queue, and a column is the queue that model ${first.name} chose: ${first.right} of ${trace.tickets} lie on the diagonal.`);
  push('tableB', `Model ${second.name} is right for ${second.right} of ${trace.tickets}. Its ${trace.tickets - second.right} mistakes lie in two other cells of the table.`);
  push('shipped', `As shipped, the models are compared by their right answers: ${percent(first)} against ${percent(second)}. So model ${trace.shipped} is picked.`);
  push('costs', `Each kind of mistake has a cost. An outage that is filed as a question waits ${costOf('outage', 'question')} minutes, and a question that is filed as an outage costs ${costOf('question', 'outage')}.`);
  push('totals', `Model ${first.name}: ${sumOf(first, trace)} is ${first.cost} minutes. Model ${second.name}: ${sumOf(second, trace)} is ${second.cost} minutes.`);
  push('pick', `By the cost of its mistakes, model ${trace.cheapest} is picked: ${shipped.right - cheapest.right} right answer less, and ${cheapest.cost} minutes against ${shipped.cost}.`);
  push('practice', `Practice variation: the costs decide. ${trace.practice.changed} of ${trace.practice.tickets} tickets change their queue, and the expected cost falls from ${trace.practice.plain.toFixed(1)} to ${trace.practice.best.toFixed(1)} minutes.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part rises into its place in COME seconds as it fades in.
export const COME = 0.4;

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
  const cells = trace.queues.length * trace.queues.length;
  // In motion: each cell of a table, from the moment at which the picture at rest takes it in.
  const each = (kind) => Array.from({ length: cells }, (_, k) => state(kind, 0.4 + 2.4 * k / cells, COME));
  // A white ring closes on each cell that a line under the tables counts, as the line comes: the right answers on the
  // diagonal, and the mistakes that the sum of costs of each model adds up.
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.models.forEach((model, panel) => model.table.forEach((row, r) => row.forEach((count, c) => {
    if (count > 0) ring({ box: [cellX(panel, c) - 2, cellY(r) - 2, CELL_W + 4, CELL_H + 4] }, INK, r === c ? 'shipped' : 'totals', r === c ? 0.4 : [0.5, 2.2][panel]);
  })));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The cells of each table that are filled in so far, row by row.
    cells: [state('tableA', 0.4, 2.4) * cells, state('tableB', 0.4, 2.4) * cells],
    accuracy: state('shipped', 0.4, 0.5),
    shippedMark: state('shipped', 1.6, 0.5),
    costs: state('costs', 0.5, 0.6),
    totals: [state('totals', 0.5, 0.5), state('totals', 2.2, 0.5)],
    cheapestMark: state('pick', 0.5, 0.5),
    shippedLine: state('pick', 1.2, 0.5),
    ruleLine: state('pick', 2.0, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished,
    motion: { rings, cells: [each('tableA'), each('tableB')] } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, PANELS = [40, 480], ROW_HEAD = 96, CELL_W = 84, CELL_H = 40, GAP = 4, TABLE_TOP = 118;
export const cellX = (panel, column) => PANELS[panel] + ROW_HEAD + column * (CELL_W + GAP);
export const cellY = (row) => TABLE_TOP + row * (CELL_H + GAP);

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
  const m = scene.motion;
  // In motion a part that fades in rises into its place as it does.
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { queues } = trace;
  label(ctx, 'twenty tickets, two models: how often each is right, and what its mistakes cost', X_NAME, 30, INK, 13);
  label(ctx, 'a row is the true queue, and a column is the queue that the model chose; a number off the diagonal is a kind of mistake', X_NAME, 50, DIM);

  trace.models.forEach((model, panel) => {
    if (scene.cells[panel] <= 0) return;
    const left = PANELS[panel];
    const isShipped = model.name === trace.shipped;
    const isCheapest = model.name === trace.cheapest;
    // In motion the name and the headings of a table rise in with its first cell.
    const first = got(m?.cells[panel], 0);
    say(first, `model ${model.name}`, left, 78, INK, 12);
    if (isShipped) say(scene.shippedMark, 'picked by right answers', left + 76, 78, RED);
    if (isCheapest) say(scene.cheapestMark, 'picked by cost', left + 76, 78, GREEN);
    say(first, 'true, and chosen:', left, 104, DIM, 9);
    queues.forEach((queue, column) => say(first, queue, cellX(panel, column) + CELL_W / 2, 104, DIM, 9.5, 'center'));
    queues.forEach((true_, row) => {
      say(first, true_, left, cellY(row) + 24, DIM);
      queues.forEach((queue, column) => {
        const appear = clamp01(scene.cells[panel] - (row * queues.length + column));
        if (appear <= 0) return;
        const count = model.table[row][column];
        const x = cellX(panel, column);
        // In motion each cell rises into its place as it fades in.
        const y = cellY(row) + (m ? away(got(m.cells[panel], row * queues.length + column)) : 0);
        const mistake = row !== column && count > 0;
        ctx.globalAlpha = appear;
        ctx.fillStyle = BAND;
        ctx.fillRect(x, y, CELL_W, CELL_H);
        if (mistake) { ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1); }
        // A right answer is white, a mistake is red, and a cell that holds nothing is dim.
        label(ctx, `${count}`, x + 16, y + 26, row === column ? INK : (count > 0 ? RED : DIM), 15, 'center');
        ctx.globalAlpha = 1;
        if (mistake) say(Math.min(appear, scene.costs), `x ${trace.cost.find(([one, other]) => one === true_ && other === queue)[2]} min`, x + 30, y + 25, RED, 9.5);
      });
    });
    const under = cellY(queues.length) + 14;
    say(scene.accuracy, `${model.right} of ${trace.tickets} right: ${Math.round(100 * model.right / trace.tickets)}%`, left, under, isShipped && scene.shippedMark > 0 ? RED : INK);
    say(scene.totals[panel], `its mistakes cost ${sumOf(model, trace)} = ${model.cost} minutes`, left, under + 18, isCheapest && scene.cheapestMark > 0 ? GREEN : INK);
  });

  // What a mistake costs: the whole table, in two lines.
  if (scene.costs > 0) {
    const named = (true_, queue, minutes) => `${true_} as ${queue} ${minutes}`;
    const all = trace.cost.map(([true_, queue, minutes]) => named(true_, queue, minutes));
    say(scene.costs, `what a mistake costs, in minutes: ${all.slice(0, 3).join(', ')},`, X_NAME, 318, DIM, 9.5);
    say(scene.costs, `${all.slice(3).join(', ')}`, X_NAME + 190, 334, DIM, 9.5);
  }
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  const shipped = trace.models.find((model) => model.name === trace.shipped);
  const cheapest = trace.models.find((model) => model.name === trace.cheapest);
  say(scene.shippedLine, `as shipped, by right answers: model ${shipped.name}, with ${shipped.right} of ${trace.tickets}; its mistakes cost ${shipped.cost} minutes`, X_NAME, 372, RED);
  say(scene.ruleLine, `by the cost of the mistakes: model ${cheapest.name}, with ${cheapest.cost} minutes; it is right for ${cheapest.right} of ${trace.tickets}`, X_NAME, 390, GREEN);
  say(scene.practiceLine, `practice: the costs decide; ${trace.practice.changed} of ${trace.practice.tickets} tickets change their queue, and the expected cost falls from ${trace.practice.plain.toFixed(1)} to ${trace.practice.best.toFixed(1)} minutes`, X_NAME, 408, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = BAND; ctx.fillRect(x, 436, 26, 16);
  label(ctx, '6', x + 13, 449, INK, 11, 'center');
  label(ctx, 'tickets in their own queue', x + 34, 448);
  x += 250;
  ctx.fillStyle = BAND; ctx.fillRect(x, 436, 26, 16);
  ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, 436.5, 25, 15);
  label(ctx, '2', x + 13, 449, RED, 11, 'center');
  label(ctx, 'tickets in a wrong queue, and what each one costs', x + 34, 448);
  ctx.globalAlpha = 1;
}
