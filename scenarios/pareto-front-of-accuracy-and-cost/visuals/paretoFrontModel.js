// The lesson's animation, without a DOM: the same best_shipped, beats,
// beaten_by, front, and cheapest_reaching as solution.py (and the practice
// answer's beats with the seconds), run on the same configurations
// (python/fixtures/configs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further sets of configurations, and
// buildTrace refuses any configurations it cannot draw truthfully.

import { along, clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// best_shipped: the most accurate configuration, the first of two equal ones.
export function bestShipped(configs) {
  let best = configs[0];
  for (const config of configs) if (config.accuracy > best.accuracy) best = config;
  return best;
}

// beats: at least as accurate and at most as costly, and better on one of the two.
export function beats(one, other) {
  const noWorse = one.accuracy >= other.accuracy && one.cost <= other.cost;
  const better = one.accuracy > other.accuracy || one.cost < other.cost;
  return noWorse && better;
}

// beats from the practice answer: the seconds are a third count.
export function beatsOnThree(one, other) {
  const noWorse = one.accuracy >= other.accuracy && one.cost <= other.cost && one.seconds <= other.seconds;
  const better = one.accuracy > other.accuracy || one.cost < other.cost || one.seconds < other.seconds;
  return noWorse && better;
}

// beaten_by: the cheapest configuration that beats this one, the most accurate of two that cost the same.
export function beatenBy(config, configs, wins = beats) {
  let winner = null;
  for (const other of configs) {
    if (!wins(other, config)) continue;
    if (winner === null || other.cost < winner.cost || (other.cost === winner.cost && other.accuracy > winner.accuracy)) winner = other;
  }
  return winner;
}

// front: the configurations that no other one beats, cheapest first.
export function front(configs, wins = beats) {
  return configs.filter((config) => beatenBy(config, configs, wins) === null)
    .sort((one, other) => (one.cost - other.cost) || (one.name < other.name ? -1 : (one.name > other.name ? 1 : 0)));
}

// cheapest_reaching: the cheapest configuration on the front that is accurate enough, or null.
export function cheapestReaching(configs, target) {
  for (const config of front(configs)) if (config.accuracy >= target) return config;
  return null;
}

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
const namesOf = (configs) => configs.map((config) => config.name);

// ------------------------------------------------------------------ limits

// The figure draws any configurations whose steps it can tell truthfully and whose picture fits: the lesson's own and
// two further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused
// here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these configurations cannot be drawn truthfully: ';
export const FIELDS = ['target', 'configs', 'practice'];
export const CONFIG_FIELDS = ['name', 'accuracy', 'cost'];
export const PRACTICE_FIELDS = ['name', 'accuracy', 'cost', 'seconds'];
export const CONFIGS = 8;                // the title counts eight configurations
export const BEATEN = 2;                 // the caption says that the one that beats them is more accurate than either
export const CHAR = 6.3;                 // a character of the 10.5 px text, 0.6 em, as the audits measure it
export const ASCENT = 8.19;              // a text reaches 0.78 of its size above its baseline
export const DESCENT = 2.31;             // and 0.22 below it
export const GAP = 1;                    // the least space between two texts or marks of the finished picture
export const DOT = 4;                    // the radius of a point
export const RING = 10;                  // a ring of radius 9, drawn 2 px wide, reaches 10 px from its point
export const STEP = 0.75;                // half the width of the steps of the front, drawn 1.5 px wide
export const LINE = 0.5;                 // half the width of a red line
// Where a name may stand: clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from
// 310, and 28 px from the right edge, as the figure starts 28 px from the left. No name reaches up to the title, which
// ends at 33 px: the highest point stands at 87.6, 75.1 px down, and no name stands more than 14 px above its point.
export const AREA = { left: 104, right: 872, bottom: 306 };
const NAME = /^[a-z0-9-]{1,16}$/;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const writes = (value, places) => Number(value.toFixed(places)) === value;   // the number is exactly what its text with so many decimals says

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { target, configs, practice } = data;
  if (!(isNumber(target) && writes(target, 1) && target >= FLOOR && target <= TOP)) {
    cannotDraw(`the target is ${shown(target)}: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top`);
  }
  if (!Array.isArray(configs)) cannotDraw(`the configurations are ${shown(configs)}: a list of ${CONFIGS}, as the title counts eight`);
  if (configs.length !== CONFIGS) cannotDraw(`the list holds ${counted(configs.length, 'configuration', 'configurations')}: ${CONFIGS}, as the title counts eight`);
  const odd = configs.findIndex((config) => !keyed(config, CONFIG_FIELDS));
  if (odd >= 0) cannotDraw(`configuration ${odd + 1} is ${shown(configs[odd])}: exactly a name, an accuracy and a cost`);
  const unnamed = configs.find((config) => !(typeof config.name === 'string' && NAME.test(config.name)));
  if (unnamed) {
    cannotDraw(`a configuration is named ${shown(unnamed.name)}: 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0`);
  }
  const names = configs.map((config) => config.name);
  const twice = names.find((name, place) => names.indexOf(name) !== place);
  if (twice !== undefined) cannotDraw(`two configurations are named ${twice}: each name once, as the figure finds a point by its name`);
  const vague = configs.find((config) => !(isNumber(config.accuracy) && writes(config.accuracy, 1) && yOf(config.accuracy) - DOT >= yOf(TOP) && yOf(config.accuracy) + DOT <= PLOT_BOTTOM));
  if (vague) {
    cannotDraw(`the accuracy of ${vague.name} is ${shown(vague.accuracy)}: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top`);
  }
  const priced = configs.find((config) => !(isNumber(config.cost) && writes(config.cost, 2) && xOf(config.cost) - DOT >= PLOT_X && xOf(config.cost) + DOT <= PLOT_RIGHT));
  if (priced) {
    cannotDraw(`the cost of ${priced.name} is ${shown(priced.cost)}: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869`);
  }
  const same = configs.find((config, place) => configs.findIndex((other) => other.cost === config.cost) !== place);
  if (same) cannotDraw(`two configurations cost ${same.cost.toFixed(2)}: each cost once, as the caption says that the one that beats the beaten ones costs less, and each step of the front has a width`);
  if (!keyed(practice, ['configs'])) cannotDraw(`the practice is ${shown(practice)}: exactly configs, the lesson's configurations with the seconds of a reply`);
  const three = practice.configs;
  if (!(Array.isArray(three) && three.length === CONFIGS && three.every((config, place) => keyed(config, PRACTICE_FIELDS) && config.name === names[place]
    && config.accuracy === configs[place].accuracy && config.cost === configs[place].cost && isNumber(config.seconds) && config.seconds > 0))) {
    cannotDraw(`the configurations of the practice are ${shown(three)}: the lesson's ${CONFIGS} in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count`);
  }
  if (cheapestReaching(configs, target) === null) cannotDraw(`no configuration reaches the target, ${target.toFixed(1)}: one or more, as the caption names the cheapest configuration on the front that reaches it`);
}

// What the captions say of the front holds, and the finished picture has room for every name.
function refuseTrace(trace) {
  const beaten = trace.configs.filter((config) => !config.onFront);
  if (beaten.length !== BEATEN) {
    cannotDraw(`${counted(beaten.length, 'configuration is', 'configurations are')} beaten: ${BEATEN}, as the caption says that the one that beats them is more accurate than either`);
  }
  const winners = [...new Set(beaten.map((config) => config.beatenBy))];
  if (winners.length !== 1) cannotDraw(`the beaten ones are beaten by ${and(winners)}: by one configuration, as the caption names one that is more accurate than either, and costs less`);
  const winner = trace.configs.find((config) => config.name === winners[0]);
  const even = beaten.find((config) => !(winner.accuracy > config.accuracy));
  if (even) cannotDraw(`${winner.name} is as accurate as ${even.name}, ${even.accuracy.toFixed(1)}: more accurate, as the caption says that it is more accurate than either`);
  if (trace.rule.name === trace.front[0]) {
    cannotDraw(`the cheapest configuration on the front, ${trace.front[0]}, reaches the target already: one further along the front, as a dot walks the front from its cheapest point to the choice of the rule`);
  }
  if (trace.rule.name === trace.shipped.name) {
    cannotDraw(`the rule takes ${trace.rule.name}, which is what shipped: a cheaper one, as the caption says that the choice of the rule is less accurate than what shipped, and cheaper`);
  }
  const { back } = trace.practice;
  if (back.length !== 1) {
    cannotDraw(`with the seconds counted ${counted(back.length, 'configuration is', 'configurations are')} back on the front: 1, as the caption says that one of the beaten ones is back`);
  }
  const clash = clashOf(trace);
  if (clash) cannotDraw(clash);
}

// The box of a text of 10.5 px, measured as the audits measure text.
export const textBox = (text, x, y, align) => {
  const width = text.length * CHAR;
  const left = align === 'center' ? x - width / 2 : (align === 'right' ? x - width : x);
  return { left, right: left + width, top: y - ASCENT, bottom: y + DESCENT };
};
// How far apart two boxes stand: less than 0 when they overlap.
export const apart = (one, other) => Math.max(other.left - one.right, one.left - other.right, other.top - one.bottom, one.top - other.bottom);
// How far a box stands from a circle.
export const fromCircle = (box, x, y, radius) => {
  const dx = Math.max(box.left - x, 0, x - box.right);
  const dy = Math.max(box.top - y, 0, y - box.bottom);
  return Math.sqrt(dx * dx + dy * dy) - radius;
};
// Whether the line from (x0, y0) to (x1, y1) enters a box widened by `by` on every side: Liang and Barsky's clipping.
export function crosses(box, x0, y0, x1, y1, by) {
  let [from, to] = [0, 1];
  for (const [p, q] of [[x0 - x1, x0 - (box.left - by)], [x1 - x0, box.right + by - x0], [y0 - y1, y0 - (box.top - by)], [y1 - y0, box.bottom + by - y0]]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) from = Math.max(from, r);
    else to = Math.min(to, r);
    if (from > to) return false;
  }
  return true;
}

// The texts and the marks of the finished picture, where the drawing puts them: the names and the label of the target,
// the points, the two rings, the steps of the front widened by half their width, the red lines and the dashed line.
export function pictureOf(trace) {
  const points = trace.configs.map((config) => ({ ...config, x: xOf(config.cost), y: yOf(config.accuracy) }));
  const byName = Object.fromEntries(points.map((point) => [point.name, point]));
  const names = points.map((point) => {
    const [dx, dy, align] = nameAt(point);
    return { what: `the name of ${point.name}`, ...textBox(point.name, point.x + dx, point.y + dy, align) };
  });
  const label = { what: 'the label of the target', ...textBox(`accurate enough: ${trace.target.toFixed(1)}`, PLOT_X + 8, yOf(trace.target) - 6, 'left') };
  const rings = [['the amber ring on', trace.shipped.name], ['the green ring on', trace.rule.name]].map(([what, name]) => ({ what: `${what} ${name}`, name, x: byName[name].x, y: byName[name].y }));
  const corners = stepsTo(points, trace.front, trace.front[trace.front.length - 1]);
  const steps = corners.slice(1).map((corner, place) => ({ left: Math.min(corners[place].x, corner.x) - STEP, right: Math.max(corners[place].x, corner.x) + STEP,
    top: Math.min(corners[place].y, corner.y) - STEP, bottom: Math.max(corners[place].y, corner.y) + STEP }));
  const lines = points.filter((point) => !point.onFront).map((point) => ({ what: `the red line from ${point.name} to ${point.beatenBy}`, from: point, to: byName[point.beatenBy] }));
  const dashes = { left: PLOT_X, right: PLOT_RIGHT, top: yOf(trace.target), bottom: yOf(trace.target) + 1 };
  return { points, names, label, rings, steps, lines, dashes };
}

// The first two texts or marks of the finished picture that stand less than GAP apart, or a name outside its area. A
// red line may pass behind a point, as the one from large passes the point of medium-rag-8k in the lesson's own.
function clashOf(trace) {
  const { points, names, label, rings, steps, lines, dashes } = pictureOf(trace);
  const texts = [...names, label];
  const near = (what, other, why) => `${what} comes within ${GAP} px of ${other}: clear of it, as ${why}`;
  const outside = names.find((text) => text.left < AREA.left || text.right > AREA.right || text.bottom > AREA.bottom);
  if (outside) {
    return `${outside.what} leaves the plot: within ${AREA.left} to ${AREA.right} px across and above ${AREA.bottom}, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge`;
  }
  for (const [place, text] of texts.entries()) {
    for (const other of texts.slice(place + 1)) if (apart(text, other) < GAP) return `${text.what} and ${other.what} come within ${GAP} px of each other: apart, as no two texts of the finished picture may touch`;
  }
  for (const text of texts) for (const point of points) if (fromCircle(text, point.x, point.y, DOT) < GAP) return near(text.what, `the dot of ${point.name}`, 'no text may stand over a point');
  for (const text of texts) for (const ring of rings) if (fromCircle(text, ring.x, ring.y, RING) < GAP) return near(text.what, ring.what, 'a ring marks a choice, and is seen whole');
  for (const text of texts) {
    if (steps.some((step) => apart(text, step) < GAP)) return `${text.what} comes within ${GAP} px of the steps of the front: clear of them, as the front passes behind no text`;
  }
  for (const text of texts) {
    for (const line of lines) if (crosses(text, line.from.x, line.from.y, line.to.x, line.to.y, LINE + GAP)) return near(text.what, line.what, 'a red line passes behind no text');
  }
  for (const text of names) if (apart(text, dashes) < GAP) return near(text.what, 'the dashed line of the target', 'the line passes behind no name');
  for (const [place, point] of points.entries()) {
    for (const other of points.slice(place + 1)) {
      const [dx, dy] = [point.x - other.x, point.y - other.y];
      if (Math.sqrt(dx * dx + dy * dy) - 2 * DOT < GAP) return `the dots of ${point.name} and ${other.name} come within ${GAP} px of each other: apart, as each point is seen on its own`;
    }
  }
  for (const point of points) {
    for (const ring of rings) {
      const [dx, dy] = [point.x - ring.x, point.y - ring.y];
      if (ring.name !== point.name && Math.sqrt(dx * dx + dy * dy) - DOT - RING < GAP) return near(`the dot of ${point.name}`, ring.what, 'a ring marks one point');
    }
  }
  for (const point of points.filter((one) => !one.onFront)) {
    if (steps.some((step) => fromCircle(step, point.x, point.y, DOT) < GAP)) return `the dot of ${point.name} comes within ${GAP} px of the steps of the front: clear of them, as the front passes above the points it beats`;
  }
  return null;
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
  const { target, configs, practice } = data;
  const old = bestShipped(configs);
  const now = cheapestReaching(configs, target);
  const kept = namesOf(front(configs));
  const three = namesOf(front(practice.configs, beatsOnThree));
  const pick = (config) => ({ name: config.name, accuracy: config.accuracy, cost: config.cost });
  return {
    target,
    configs: configs.map((config) => {
      const winner = beatenBy(config, configs);
      return { ...pick(config), onFront: winner === null, beatenBy: winner === null ? null : winner.name };
    }),
    front: kept,
    shipped: pick(old),
    rule: pick(now),
    difference: { points: rounded(old.accuracy - now.accuracy, 1), cost: rounded(old.cost - now.cost, 2) },
    practice: { front: three, back: three.filter((name) => !kept.includes(name)) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The configurations, the one
// that shipped, the ones that are beaten, the front, the target and the
// choice on the front, what lies between the two choices, and the practice
// variation.
const DURATION = { intro: 4.2, shipped: 4.2, beaten: 4.8, front: 4.6, target: 4.6, totals: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats_ = [];
  let t = 0;
  const push = (kind, caption) => { beats_.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { configs, shipped, rule, difference, target, practice } = trace;
  const beaten = configs.filter((config) => !config.onFront);
  const winners = [...new Set(beaten.map((config) => config.beatenBy))];
  push('intro', `${configs.length} configurations of one assistant, each with its accuracy and its cost for a thousand requests.`);
  push('shipped', `The report that shipped listed them by accuracy, and the first one was taken: ${shipped.name}, ${shipped.accuracy.toFixed(1)} at ${shipped.cost.toFixed(2)}.`);
  push('beaten', `${and(beaten.map((config) => config.name))} are beaten on both counts: ${and(winners)} is more accurate than either, and costs less.`);
  push('front', `The other ${trace.front.length} are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.`);
  push('target', `The assistant needs ${target.toFixed(1)}. The cheapest configuration on the front that reaches it is ${rule.name}, ${rule.accuracy.toFixed(1)} at ${rule.cost.toFixed(2)}.`);
  push('totals', `That is ${difference.points.toFixed(1)} points less than what shipped, for ${difference.cost.toFixed(2)} less a thousand requests.`);
  push('practice', `Practice variation: count the seconds of a reply too. Then ${and(practice.back)} is back on the front, and ${practice.front.length} of ${configs.length} are on it.`);
  return { beats: beats_, duration: t, markers: beats_.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the grid grows from the left; each point rises from the cost axis to its accuracy, the
// cheapest first; a line sweeps down from the top until it meets the most accurate point, and a ring closes in on
// it; a red line grows from each beaten point to the one that beats it; the front is drawn as steps; the target line
// runs across; a walker follows the front from the cheapest point until the first one that reaches the target, and
// a ring closes in on it; lines drop in.
const RISE_FOR = 0.6, SWEEP_AT = 0.1, SWEEP_FOR = 0.4, SWEEP_GONE_AT = 1.0, WALK_AT = 1.0, WALK_FOR = 0.9;
export const DROP = 8, CLOSE_IN = 12, TOP = 88;

// The drawable state at `elapsed` seconds: how far every point, mark, and line is on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const byCost = [...trace.configs].sort((one, other) => one.cost - other.cost).map((config) => config.name);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, target: trace.target, front: trace.front, shipped: trace.shipped, rule: trace.rule,
    difference: trace.difference, practice: trace.practice,
    sweep: state('shipped', SWEEP_AT, SWEEP_FOR), sweepGone: state('shipped', SWEEP_GONE_AT, 0.4), walk: state('target', WALK_AT, WALK_FOR),
    points: trace.configs.map((config) => ({ ...config, shown: state('intro', 0.5 + byCost.indexOf(config.name) * 0.3, RISE_FOR),
      beaten: config.onFront ? 0 : state('beaten', 0.5, 0.5),
      link: config.onFront ? 0 : state('beaten', 1.4, 0.8) })),
    axes: state('intro', 0.1, 0.4),
    shippedRing: state('shipped', 0.5, 0.5),
    stairs: state('front', 0.5, 2.0),
    targetLine: state('target', 0.4, 0.6),
    ruleRing: state('target', WALK_AT + WALK_FOR, 0.5),
    shippedLine: state('shipped', 1.4, 0.5),
    beatenLine: state('beaten', 2.6, 0.5),
    ruleLine: state('target', 2.4, 0.5),
    totalsLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, PLOT_X = 110, PER_DOLLAR = 115, PLOT_BOTTOM = 300, FLOOR = 70, PER_POINT = 230 / 18;
export const COLOR = { ink: INK, green: GREEN, amber: AMBER, red: RED, grid: GRID };

export const xOf = (cost) => PLOT_X + cost * PER_DOLLAR;
export const yOf = (accuracy) => PLOT_BOTTOM - (accuracy - FLOOR) * PER_POINT;
export const PLOT_RIGHT = xOf(6.6);

// The corners of the front drawn as steps, from its cheapest point up to the point named `last`: to the right at the
// accuracy of one point, then up to the next.
export function stepsTo(points, frontNames, last) {
  const byName = Object.fromEntries(points.map((point) => [point.name, point]));
  const steps = frontNames.slice(0, frontNames.indexOf(last) + 1).map((name) => byName[name]);
  const corners = [{ x: xOf(steps[0].cost), y: yOf(steps[0].accuracy) }];
  for (let place = 1; place < steps.length; place += 1) {
    corners.push({ x: xOf(steps[place].cost), y: yOf(steps[place - 1].accuracy) }, { x: xOf(steps[place].cost), y: yOf(steps[place].accuracy) });
  }
  return corners;
}

// Where the name of a configuration stands beside its point, so that no two names meet. medium-rag-8k's stands below
// the dashed line of the target, which runs 6.39 px under its point, and clear of the red line from large.
export const NAME_AT = {
  small: [-9, 4, 'right'], 'small-rag': [-9, 4, 'right'], 'small-rag-8k': [9, 14, 'left'], medium: [9, 15, 'left'],
  'medium-rag': [0, -14, 'center'], 'medium-rag-8k': [9, 18, 'left'], large: [9, 4, 'left'], 'large-rag': [0, -14, 'center'],
};
// Any other name stands above its point on the front, where the steps leave the point to the right and come to it from
// below, and to the right of a beaten point, whose red line leaves it up and to the left.
export const ABOVE = [0, -14, 'center'];
export const BESIDE = [9, 4, 'left'];
export const nameAt = (point) => (Object.hasOwn(NAME_AT, point.name) ? NAME_AT[point.name] : (point.onFront ? ABOVE : BESIDE));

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
  const fall = (alpha) => DROP * (1 - ease(alpha));
  // A ring that closes in on a point as it appears.
  const ring = (alpha, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9 + CLOSE_IN * (1 - ease(alpha)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  };
  label(ctx, 'eight configurations by cost and accuracy, and the ones that no other one beats', LEFT, 30, INK, 13);

  // The axes: accuracy upward, cost to the right; the grid grows from the left.
  if (scene.axes > 0) {
    ctx.globalAlpha = scene.axes;
    for (const accuracy of [70, 75, 80, 85]) {
      ctx.fillStyle = GRID;
      ctx.fillRect(PLOT_X, yOf(accuracy), (PLOT_RIGHT - PLOT_X) * ease(scene.axes), 1);
      label(ctx, String(accuracy), PLOT_X - 10, yOf(accuracy) + 4, DIM, 10.5, 'right');
    }
    for (const cost of [0, 1, 2, 3, 4, 5, 6]) label(ctx, cost.toFixed(2), xOf(cost), PLOT_BOTTOM + 18, DIM, 10.5, 'center');
    label(ctx, 'accuracy', LEFT, 62, INK);
    label(ctx, 'cost for a thousand requests', xOf(3.3), PLOT_BOTTOM + 36, INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  }

  // What the assistant needs: a line that runs across the plot.
  if (scene.targetLine > 0) {
    const reach = PLOT_X + (PLOT_RIGHT - PLOT_X) * ease(scene.targetLine);
    ctx.globalAlpha = scene.targetLine;
    ctx.fillStyle = GREEN;
    for (let x = PLOT_X; x < reach; x += 10) ctx.fillRect(x, yOf(scene.target), Math.min(5, reach - x), 1);
    ctx.globalAlpha = 1;
    say(scene.targetLine, `accurate enough: ${scene.target.toFixed(1)}`, PLOT_X + 8, yOf(scene.target) - 6 - fall(scene.targetLine), GREEN);
  }
  // What shipped took the most accurate one: a solid line sweeps down from the top until it meets it.
  if (scene.sweep > 0 && scene.sweepGone < 1) {
    ctx.globalAlpha = 1 - scene.sweepGone;
    ctx.fillStyle = AMBER;
    ctx.fillRect(PLOT_X, lerp(yOf(TOP), yOf(scene.shipped.accuracy), ease(scene.sweep)), PLOT_RIGHT - PLOT_X, 1);
    ctx.globalAlpha = 1;
  }

  // The front as steps: to the right at the accuracy of one configuration, then up to the next.
  const byName = Object.fromEntries(scene.points.map((point) => [point.name, point]));
  if (scene.stairs > 0) {
    const steps = scene.front.map((name) => byName[name]);
    const upTo = scene.stairs * (steps.length - 1);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xOf(steps[0].cost), yOf(steps[0].accuracy));
    for (let place = 1; place < steps.length; place += 1) {
      const part = clamp01(upTo - (place - 1));
      if (part <= 0) break;
      const fromX = xOf(steps[place - 1].cost);
      const toX = xOf(steps[place].cost);
      const fromY = yOf(steps[place - 1].accuracy);
      const toY = yOf(steps[place].accuracy);
      ctx.lineTo(fromX + (toX - fromX) * Math.min(1, part * 2), fromY);
      if (part > 0.5) ctx.lineTo(toX, fromY + (toY - fromY) * (part - 0.5) * 2);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // A beaten configuration is joined to the one that beats it: the line grows from it to the winner.
  for (const point of scene.points) {
    if (point.link <= 0) continue;
    const winner = byName[point.beatenBy];
    const p = ease(point.link);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = RED;
    ctx.beginPath();
    ctx.moveTo(xOf(point.cost), yOf(point.accuracy));
    ctx.lineTo(lerp(xOf(point.cost), xOf(winner.cost), p), lerp(yOf(point.accuracy), yOf(winner.accuracy), p));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The rule walks the front from the cheapest point until the first one that is accurate enough.
  if (scene.walk > 0 && scene.walk < 1) {
    const at = along(stepsTo(scene.points, scene.front, scene.rule.name), scene.walk);
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Each point rises from the cost axis to its accuracy.
  for (const point of scene.points) {
    if (point.shown <= 0) continue;
    const x = xOf(point.cost);
    const y = lerp(PLOT_BOTTOM, yOf(point.accuracy), ease(point.shown));
    const color = point.beaten > 0 ? RED : INK;
    ctx.globalAlpha = clamp01(point.shown * 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    const [dx, dy, align] = nameAt(point);
    label(ctx, point.name, x + dx, y + dy, color, 10.5, align);
    ctx.globalAlpha = 1;
  }
  ring(scene.shippedRing, xOf(scene.shipped.cost), yOf(scene.shipped.accuracy), AMBER);
  ring(scene.ruleRing, xOf(scene.rule.cost), yOf(scene.rule.accuracy), GREEN);

  const beaten = scene.points.filter((point) => !point.onFront);
  const winners = [...new Set(beaten.map((point) => point.beatenBy))];
  say(scene.shippedLine, `as shipped, the most accurate one: ${scene.shipped.name}, ${scene.shipped.accuracy.toFixed(1)} at ${scene.shipped.cost.toFixed(2)}`, LEFT, 366 - fall(scene.shippedLine), RED);
  say(scene.beatenLine, `${beaten.map((point) => point.name).join(' and ')} are beaten on both counts by ${winners.join(' and ')}: less accurate, and dearer`, LEFT, 384 - fall(scene.beatenLine), RED);
  say(scene.ruleLine, `the cheapest on the front with ${scene.target.toFixed(1)} or more: ${scene.rule.name}, ${scene.rule.accuracy.toFixed(1)} at ${scene.rule.cost.toFixed(2)}`, LEFT, 402 - fall(scene.ruleLine), GREEN);
  say(scene.totalsLine, `${scene.difference.points.toFixed(1)} points less than what shipped, for ${scene.difference.cost.toFixed(2)} less a thousand requests`, LEFT, 420 - fall(scene.totalsLine), INK);
  say(scene.practiceLine, `practice: with the seconds counted, ${scene.practice.back.join(' and ')} is back, and ${scene.practice.front.length} of ${scene.points.length} are on the front`, LEFT, 438 - fall(scene.practiceLine), AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + 5, 461, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'on the front', x + 16, 465);
  x += 122;
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x + 5, 461, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'beaten on both counts', x + 16, 465);
  x += 190;
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 8, 461, 7, 0, Math.PI * 2); ctx.stroke();
  label(ctx, 'taken as shipped', x + 24, 465);
  x += 160;
  ctx.strokeStyle = GREEN; ctx.beginPath(); ctx.arc(x + 8, 461, 7, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
  label(ctx, 'taken with the rule', x + 24, 465);
  ctx.globalAlpha = 1;
}
