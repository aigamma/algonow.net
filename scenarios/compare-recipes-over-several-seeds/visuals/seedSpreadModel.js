// The lesson's animation, without a DOM: the same mean, gap, and chance as
// solution.py (and the chance of the practice answer), run on the same runs
// (python/fixtures/runs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const sum = (values) => values.reduce((total, value) => total + value, 0);
const round6 = (value) => Math.round(value * 1e6) / 1e6;

// mean: the mean of a list of numbers.
export const mean = (values) => sum(values) / values.length;

// gap: how far the second group is ahead of the first, as a whole number: the difference of the two means, times both sizes.
export const gap = (first, second) => sum(second) * first.length - sum(first) * second.length;

// combinations: every way to pick `size` of `count` places, each once, in the order of itertools.combinations.
export function combinations(count, size) {
  const out = [];
  const pick = (start, picked) => {
    if (picked.length === size) { out.push(picked); return; }
    for (let place = start; place <= count - (size - picked.length); place += 1) pick(place + 1, [...picked, place]);
  };
  pick(0, []);
  return out;
}

// gapsOf: the gap of every split of the runs of both recipes into two groups of these sizes.
export function gapsOf(first, second) {
  const pooled = [...first, ...second];
  return combinations(pooled.length, first.length).map((picked) => gap(pooled.filter((value, place) => picked.includes(place)), pooled.filter((value, place) => !picked.includes(place))));
}

// chance: the share of the splits that are at least as far apart as the two recipes, and the two counts.
export function chance(first, second) {
  const observed = Math.abs(gap(first, second));
  const gaps = gapsOf(first, second);
  const far = gaps.filter((value) => Math.abs(value) >= observed).length;
  return [far / gaps.length, far, gaps.length];
}

// chanceAhead: the practice variation, the share of the splits in which the second group is at least as far ahead.
export function chanceAhead(first, second) {
  const observed = gap(first, second);
  const gaps = gapsOf(first, second);
  const far = gaps.filter((value) => value >= observed).length;
  return [far / gaps.length, far, gaps.length];
}

export function buildTrace(data) {
  const { examples, limit, runs, thin } = data;
  const old = runs.old;
  const recipes = Object.keys(runs).map((name) => ({ name, runs: runs[name], mean: round6(mean(runs[name])), lowest: Math.min(...runs[name]), highest: Math.max(...runs[name]) }));
  const tests = ['new', 'wide'].map((name) => {
    const [share, far, splits] = chance(old, runs[name]);
    const counts = new Map();
    for (const value of gapsOf(old, runs[name])) counts.set(value, (counts.get(value) ?? 0) + 1);
    const gaps = [...counts.keys()].sort((one, other) => one - other).map((value) => [value, counts.get(value)]);
    return { name, gap: gap(old, runs[name]), far, splits, chance: round6(share), shown: share < limit, gaps };
  });
  const all = { ...runs, thin };
  const practice = ['new', 'wide', 'thin'].map((name) => {
    const [share, far, splits] = chanceAhead(old, all[name]);
    return { name, gap: gap(old, all[name]), far, splits, chance: round6(share), ahead: share < limit };
  });
  return { examples, limit, recipes, shipped: runs.new[0] - old[0], bySeed: old.map((one, seed) => runs.new[seed] - one), tests, practice };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two runs that shipped, the
// other seeds, the means, every split of old and new, the recipe wide and its
// splits, the totals, and the practice variation.
const DURATION = { intro: 4.0, seeds: 4.6, means: 4.2, splits: 5.0, wide: 5.0, totals: 4.2, practice: 4.4 };

// A number of right answers as percentage points, and a gap as the difference of the two means in points.
export const pointsOf = (right, examples) => 100 * right / examples;
export const gapPoints = (value, trace) => {
  const sizes = trace.recipes[0].runs.length * trace.recipes[0].runs.length;
  return pointsOf(value / sizes, trace.examples);
};

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [old, fresh, wide] = trace.recipes;
  const [newTest, wideTest] = trace.tests;
  const [newAhead, wideAhead, thinAhead] = trace.practice;
  const points = (right) => pointsOf(Math.abs(right), trace.examples).toFixed(1);
  const behindSeed = trace.bySeed.findIndex((difference) => difference < 0);
  const seeds = old.runs.length;
  push('intro', `As shipped, each recipe was run once, with the seed 0: old got ${old.runs[0]} of ${trace.examples.toLocaleString('en-US')} right and new ${fresh.runs[0]}. New is ${points(trace.shipped)} points ahead.`);
  push('seeds', `With ${seeds - 1} more seeds, the runs of the two recipes lie across each other. With the seed ${behindSeed}, new is ${points(trace.bySeed[behindSeed])} points behind.`);
  push('means', `The means are ${pointsOf(old.mean, trace.examples).toFixed(2)} and ${pointsOf(fresh.mean, trace.examples).toFixed(2)}: ${gapPoints(newTest.gap, trace).toFixed(2)} points apart. The runs of old alone spread over ${points(old.highest - old.lowest)} points.`);
  push('splits', `The ${2 * seeds} runs can be split into two groups of ${seeds} in ${newTest.splits} ways. In ${newTest.far} of them the groups are at least ${gapPoints(newTest.gap, trace).toFixed(2)} points apart: a chance of ${newTest.chance.toFixed(3)}, so the difference is not shown.`);
  push('wide', `Every run of wide is above every run of old: the means are ${gapPoints(wideTest.gap, trace).toFixed(2)} points apart. Only ${wideTest.far} of the ${wideTest.splits} splits are as far apart, that one and its mirror: a chance of ${wideTest.chance.toFixed(3)}.`);
  push('totals', `One seed named a winner. ${seeds} seeds say that new is not shown to differ from old, and that wide is.`);
  push('practice', `Practice variation: is a recipe ahead? One direction is counted: new in ${newAhead.far} of the ${newAhead.splits} splits, wide in ${wideAhead.far}, and thin, which is behind, in all ${thinAhead.far}.`);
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
  const seeds = trace.recipes[0].runs.length;
  // Rings close where the captions point: in white around the two runs of the first seed with which new is behind,
  // once the last seed has come; on the two means, once they are written whole, and then around the lowest and the
  // highest run of old, the ends of its spread; around the heading and the count of the splits of old and new once the
  // count is written whole, in the colour of the count; around the white part of each bar of the splits of old and wide
  // once the bars stand; and, in the step of what it all means, around the heading and the count of each picture, in
  // the colour of its count. A ring stands 3 px around a dot with its seed, and around a text at 6.3 px a character,
  // from 11 px over its foot to 3 px under it; a ring around a bar stands 1 px off its sides, 3 px over and under it.
  const [rings, ring] = ringsFor(beat.kind, local), [old, fresh] = trace.recipes;
  const runAt = (index, seed) => ({ box: [xOf(trace.recipes[index].runs[seed]) - DOT - 3, rowY(index) - SEED_UP - 9, 2 * DOT + 6, SEED_UP + 2 * DOT + 7] });
  const meanAt = (index) => ({ box: [X_MEAN - 3, rowY(index) - 7, 6.3 * `mean ${pointsOf(trace.recipes[index].mean, trace.examples).toFixed(2)}`.length + 6, 14] });
  const countOf = (which) => { const test = trace.tests[which], texts = [headingOf(test, seeds), countText(test)];
    return [{ box: [CENTERS[which] - BINS * BIN_W - 3, 201, 6.3 * Math.max(...texts.map((text) => text.length)) + 6, 30] }, test.shown ? GREEN : INK]; };
  const behind = trace.bySeed.findIndex((difference) => difference < 0);
  if (behind >= 0) [0, 1].forEach((index) => ring(runAt(index, behind), INK, 'seeds', 3.7));
  [0, 1].forEach((index) => ring(meanAt(index), INK, 'means', 1.3));
  [old.lowest, old.highest].forEach((run) => ring(runAt(0, old.runs.indexOf(run)), INK, 'means', 2.3));
  ring(...countOf(0), 'splits', 3.7);
  binsOf(trace.tests[1], trace).filter((bin) => bin.far > 0).forEach((bin) => ring({ box: [barX(bin, CENTERS[1]), BASE - bin.count * BAR_SCALE - 3, BIN_W, bin.far * BAR_SCALE + 6] }, INK, 'wide', 3.7));
  ring(...countOf(0), 'totals', 2.2);
  ring(...countOf(1), 'totals', 2.8);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The runs of old and new that are drawn: the seed 0 first, then one seed after another.
    seedDots: state('intro', 0.4, 0.6) + state('seeds', 0.5, 3.0) * (seeds - 1),
    shippedMark: state('intro', 1.4, 0.5),
    meanTicks: state('means', 0.5, 0.6),
    leftBars: state('splits', 0.6, 2.0),
    leftVerdict: state('splits', 3.0, 0.5),
    wideDots: state('wide', 0.4, 1.0) * seeds,
    wideMean: state('wide', 1.5, 0.4),
    rightBars: state('wide', 2.0, 1.6),
    rightVerdict: state('wide', 3.9, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion the parts above come as they fade in, and the rings close.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8', VIOLET = '#b78cff', TEAL = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const TINT = { old: SLATE, new: VIOLET, wide: TEAL };

// The rows of runs: one row for each recipe, on an axis of right answers.
export const X_NAME = 28, X_AXIS = 110, X_AXIS_END = 800, LOW = 780, HIGH = 835, X_MEAN = 812, ROW_TOP = 98, ROW = 28, AXIS_Y = 176, DOT = 5, MARK_TOP = 10, MARK = 7, SEED_UP = 12, SHIPPED_Y = 71;
export const xOf = (right) => X_AXIS + (right - LOW) * (X_AXIS_END - X_AXIS) / (HIGH - LOW);
export const rowY = (index) => ROW_TOP + index * ROW;

// The two pictures of the splits: bars of a quarter point, the first group ahead on the left and the second on the right.
export const BIN = 0.25, BIN_W = 20, BINS = 10, CENTERS = [228, 672], BASE = 346, BAR_SCALE = 2.3;

// binsOf: the splits of one comparison in bars of a quarter point: for each bar its side, its place from the middle, its count, and how many of them are at least as far apart as the two recipes.
export function binsOf(test, trace) {
  const bins = new Map();
  for (const [value, count] of test.gaps) {
    const side = value >= 0 ? 1 : -1;
    const index = Math.min(BINS - 1, Math.floor(Math.abs(gapPoints(value, trace)) / BIN + 1e-9));
    const key = `${side}:${index}`;
    const bin = bins.get(key) ?? { side, index, count: 0, far: 0 };
    bin.count += count;
    if (Math.abs(value) >= Math.abs(test.gap)) bin.far += count;
    bins.set(key, bin);
  }
  return [...bins.values()].sort((one, other) => one.side * (one.index + 0.5) - other.side * (other.index + 0.5));
}
export const barX = (bin, center) => (bin.side > 0 ? center + bin.index * BIN_W : center - (bin.index + 1) * BIN_W);
// The heading of a picture of the splits, and its count.
const headingOf = (test, seeds) => `old against ${test.name}: the ${test.splits} splits of their ${2 * seeds} runs`;
const countText = (test) => `${test.far} of ${test.splits} as far apart: chance ${test.chance.toFixed(3)}, ${test.shown ? 'shown' : 'not shown'}`;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, DOT, 0, 2 * Math.PI);
  ctx.fill();
}

// mark: a small mark that points up at a row from below.
function mark(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 4, y + MARK);
  ctx.lineTo(x + 4, y + MARK);
  ctx.closePath();
  ctx.fill();
}

function ring(ctx, x, y, color, out = 0) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, DOT + 4 + out, 0, 2 * Math.PI);
  ctx.stroke();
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
  // In motion a part that fades in rises DROP px into its place as it does, where at rest it fades in where it stands.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0), rise = (alpha, text, x, y, color) => say(alpha, text, x, y + lift(alpha), color);
  const { trace } = scene;
  const [old, fresh] = trace.recipes;
  const points = (right) => pointsOf(Math.abs(right), trace.examples).toFixed(1);
  label(ctx, 'three recipes, five seeds each: the runs, and every split of the runs', X_NAME, 30, INK, 13);
  label(ctx, `a dot is one run: its right answers of ${trace.examples.toLocaleString('en-US')}, in percent; the digit over a dot is its seed; the mark under a row is its mean`, X_NAME, 50, DIM);

  // The axis of the runs.
  ctx.fillStyle = DIM;
  ctx.fillRect(X_AXIS, AXIS_Y, X_AXIS_END - X_AXIS, 1);
  for (let right = LOW; right <= HIGH; right += 10) {
    ctx.fillStyle = DIM;
    ctx.fillRect(xOf(right), AXIS_Y, 1, 4);
    label(ctx, `${right / 10}%`, xOf(right), AXIS_Y + 15, DIM, 9, 'center');
  }

  trace.recipes.forEach((recipe, index) => {
    const y = rowY(index);
    const shownDots = recipe.name === 'wide' ? scene.wideDots : scene.seedDots;
    const tick = recipe.name === 'wide' ? scene.wideMean : scene.meanTicks;
    // In motion the name of a row comes with its first run, where at rest it stands whole from the start.
    if (shownDots > 0) say(m ? Math.min(1, shownDots) : 1, recipe.name, X_NAME, y + 4 + lift(Math.min(1, shownDots)), INK);
    recipe.runs.forEach((run, seed) => {
      const appear = clamp01(shownDots - seed);
      if (appear <= 0) return;
      ctx.globalAlpha = appear;
      dot(ctx, xOf(run), y + lift(appear), TINT[recipe.name]);
      label(ctx, `${seed}`, xOf(run), y - SEED_UP + lift(appear), DIM, 9, 'center');
      ctx.globalAlpha = 1;
    });
    // The two runs that shipped stand in a ring.
    if (recipe.name !== 'wide' && scene.shippedMark > 0) {
      ctx.globalAlpha = scene.shippedMark;
      // In motion the ring closes in on its run as it fades in.
      ring(ctx, xOf(recipe.runs[0]), y, RED, m ? CLOSE_IN * (1 - ease(scene.shippedMark)) : 0);
      ctx.globalAlpha = 1;
    }
    if (tick > 0) {
      ctx.globalAlpha = tick;
      mark(ctx, xOf(recipe.mean), y + MARK_TOP + lift(tick), INK);
      label(ctx, `mean ${pointsOf(recipe.mean, trace.examples).toFixed(2)}`, X_MEAN, y + 4 + lift(tick), INK);
      ctx.globalAlpha = 1;
    }
  });
  // What shipped: the distance between the two runs of the seed 0.
  if (scene.shippedMark > 0) {
    ctx.globalAlpha = scene.shippedMark;
    ctx.fillStyle = RED;
    // In motion the line grows from the run of old to the run of new.
    ctx.fillRect(xOf(old.runs[0]), SHIPPED_Y, (xOf(fresh.runs[0]) - xOf(old.runs[0])) * (m ? ease(scene.shippedMark) : 1), 1);
    ctx.fillRect(xOf(old.runs[0]), SHIPPED_Y - 3, 1, 7);
    ctx.fillRect(xOf(fresh.runs[0]), SHIPPED_Y - 3, 1, 7);
    label(ctx, `the seed 0: new is ${points(trace.shipped)} points ahead`, xOf(fresh.runs[0]) + 10, SHIPPED_Y + 4 + lift(scene.shippedMark), RED, 9);
    ctx.globalAlpha = 1;
  }

  // Every split of the ten runs, by how far the second group is ahead of the first.
  trace.tests.forEach((test, which) => {
    const grow = which === 0 ? scene.leftBars : scene.rightBars;
    const verdict = which === 0 ? scene.leftVerdict : scene.rightVerdict;
    if (grow <= 0) return;
    const center = CENTERS[which];
    const left = center - BINS * BIN_W;
    const apart = gapPoints(test.gap, trace);
    // In motion the heading and the axis come in as the bars start to grow, where at rest they stand whole at once.
    const frame = m ? Math.min(1, grow * 4) : 1;
    ctx.globalAlpha = frame;
    label(ctx, headingOf(test, old.runs.length), left, 212 + lift(frame), INK);
    ctx.fillStyle = DIM;
    ctx.fillRect(left, BASE, 2 * BINS * BIN_W, 1);
    for (let whole = -2; whole <= 2; whole += 1) {
      const x = center + whole * BIN_W / BIN;
      ctx.fillStyle = DIM;
      ctx.fillRect(x, BASE, 1, 4);
      label(ctx, whole > 0 ? `+${whole}` : `${whole}`, x, BASE + 15 + lift(frame), DIM, 9, 'center');
    }
    label(ctx, 'the second group minus the first, in points', left, BASE + 29 + lift(frame), DIM, 9);
    ctx.globalAlpha = 1;
    // In motion the bars grow with an ease.
    const grown = m ? ease(grow) : grow;
    for (const bin of binsOf(test, trace)) {
      const x = barX(bin, center);
      const near = (bin.count - bin.far) * BAR_SCALE * grown;
      const far = bin.far * BAR_SCALE * grown;
      if (near > 0) { ctx.fillStyle = SLATE; ctx.fillRect(x + 1, BASE - near, BIN_W - 2, near); }
      if (far > 0) { ctx.fillStyle = INK; ctx.fillRect(x + 1, BASE - near - far, BIN_W - 2, far); }
    }
    if (verdict > 0) {
      ctx.globalAlpha = verdict;
      // The two recipes themselves, and the same distance in the other direction.
      ctx.fillStyle = TINT[test.name];
      // In motion the two lines grow down from their top.
      const long = (BASE - 250) * (m ? ease(verdict) : 1);
      ctx.fillRect(center + apart * BIN_W / BIN, 250, 1, long);
      ctx.fillRect(center - apart * BIN_W / BIN, 250, 1, long);
      const text = `${test.name}: +${apart.toFixed(2)}`;
      if (which === 0) label(ctx, text, center + apart * BIN_W / BIN + 5, 245 + lift(verdict), TINT[test.name], 9);
      else label(ctx, text, center + apart * BIN_W / BIN, 245 + lift(verdict), TINT[test.name], 9, 'right');
      label(ctx, countText(test), left, 228 + lift(verdict), test.shown ? GREEN : INK);
      ctx.globalAlpha = 1;
    }
  });

  const [newTest, wideTest] = trace.tests;
  const [newAhead, wideAhead, thinAhead] = trace.practice;
  rise(scene.shippedLine, `as shipped, the seed 0 alone: new is ${points(trace.shipped)} points ahead of old, and it shipped as the better recipe`, X_NAME, 398, RED);
  rise(scene.ruleLine, `five seeds: new is +${gapPoints(newTest.gap, trace).toFixed(2)} points with a chance of ${newTest.chance.toFixed(3)}, not shown; wide is +${gapPoints(wideTest.gap, trace).toFixed(2)} with ${wideTest.chance.toFixed(3)}, shown`, X_NAME, 416, GREEN);
  rise(scene.practiceLine, `practice, one direction: new is ahead in ${newAhead.far} of ${newAhead.splits} splits, wide in ${wideAhead.far}, and thin, which is behind, in all ${thinAhead.far}`, X_NAME, 434, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 452, 14, 14);
  label(ctx, 'a split that is closer together', x + 22, 463);
  x += 250;
  ctx.fillStyle = INK; ctx.fillRect(x, 452, 14, 14);
  label(ctx, 'a split at least as far apart as the two recipes', x + 22, 463);
  x += 364;
  ring(ctx, x + 9, 459, RED);
  label(ctx, 'the two runs that shipped', x + 26, 463);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
