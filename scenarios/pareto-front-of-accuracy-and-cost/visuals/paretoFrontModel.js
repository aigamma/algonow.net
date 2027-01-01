// The lesson's animation, without a DOM: the same best_shipped, beats,
// beaten_by, front, and cheapest_reaching as solution.py (and the practice
// answer's beats with the seconds), run on the same configurations
// (python/fixtures/configs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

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

export function buildTrace(data) {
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
    const [dx, dy, align] = NAME_AT[point.name] || [9, 4, 'left'];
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
