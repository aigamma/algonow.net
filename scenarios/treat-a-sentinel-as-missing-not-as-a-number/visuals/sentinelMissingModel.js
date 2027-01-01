// The lesson's animation, without a DOM: the same mean_as_shipped, clean,
// mean_of, and kept as solution.py (and the clean of the practice answer and
// of the practice file as shipped), run on the same ratings
// (python/fixtures/ratings.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// mean_as_shipped: the mean of the list as it was exported, in which every sentinel counts as a rating.
// An empty list has no mean: Python raises an error for the division by zero, and so does this.
export function meanAsShipped(ratings) {
  if (ratings.length === 0) throw new RangeError('division by zero');
  return ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
}

// clean: a rating as it is, and null where the export wrote the sentinel.
export const clean = (value, missing) => (value === missing ? null : value);
// clean, from the practice answer: null for every value of the set of sentinels.
export const cleanBySet = (value, sentinels) => (sentinels.includes(value) ? null : value);

// mean_of: the mean of the ratings that are present, and how many there are; [null, 0] when none is present.
// `cleaned` turns one exported value into a rating or null.
export function meanOf(ratings, cleaned) {
  const present = ratings.map(cleaned).filter((rating) => rating !== null);
  if (present.length === 0) return [null, 0];
  return [present.reduce((sum, rating) => sum + rating, 0) / present.length, present.length];
}

// kept: whether an answer with this mean is kept. No mean, no decision to keep.
export const kept = (mean, keep) => mean !== null && mean >= keep;

const six = (value) => Math.round(value * 1e6) / 1e6;
const countOf = (list) => list.filter(Boolean).length;

export function buildTrace(data) {
  const { ratings, missing, keep, practice } = data;
  const rows = Object.entries(ratings).map(([answer, list]) => {
    const shipped = meanAsShipped(list);
    const [mean, count] = meanOf(list, (value) => clean(value, missing));
    return { answer, ratings: list, shipped: six(shipped), mean: mean === null ? null : six(mean), count, keptShipped: kept(shipped, keep), kept: kept(mean, keep) };
  });
  const lists = Object.values(practice.ratings);
  return { missing, keep, rows,
    gaps: Object.values(ratings).flat().filter((value) => value === missing).length, cells: Object.values(ratings).flat().length,
    keptShipped: countOf(rows.map((row) => row.keptShipped)), kept: countOf(rows.map((row) => row.kept)), unrated: countOf(rows.map((row) => row.mean === null)),
    practice: { answers: lists.length,
      kept: countOf(lists.map((list) => kept(meanOf(list, (value) => cleanBySet(value, practice.sentinels))[0], keep))),
      keptShipped: countOf(lists.map((list) => kept(meanOf(list, (value) => clean(value, missing))[0], keep))) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The exported ratings, the mean
// as shipped, the line from which an answer is kept, the sentinels taken out,
// the mean of what is present, the two results, and the practice variation.
const DURATION = { ratings: 4.4, shipped: 4.4, line: 4.2, clean: 4.4, ruled: 4.6, totals: 4.2, practice: 4.4 };
const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, practice } = trace;
  const first = rows.find((row) => row.mean !== null && row.mean !== row.shipped);
  const none = rows.find((row) => row.mean === null);
  const name = (row) => row.answer[0].toUpperCase() + row.answer.slice(1);
  push('ratings', `${rows.length} answers with ${rows[0].ratings.length} exported ratings each. Where a user gave no rating, the export wrote ${trace.missing}: ${trace.gaps} of ${trace.cells} values.`);
  push('shipped', `As shipped, the mean is taken over the list as exported, and every ${trace.missing} counts as a rating: ${first.answer} comes out at ${two(first.shipped)} stars.`);
  push('line', `An answer is kept from a mean of ${trace.keep.toFixed(1)}. As shipped, answers kept: ${trace.keptShipped} of ${rows.length}.`);
  push('clean', `By the rule, a ${trace.missing} is no rating. It becomes None, and it is taken out before the mean: ${trace.gaps} values, one by one.`);
  push('ruled', `The mean of the ratings that are present: ${first.answer} moves from ${two(first.shipped)} to ${two(first.mean)}, from ${first.count} ratings. ${name(none)} has no rating, and so no mean.`);
  push('totals', `The same export, two ways to read it. Answers kept: ${trace.keptShipped} of ${rows.length} as shipped, and ${trace.kept} of ${rows.length} by the rule. Answers with no rating at all: ${trace.unrated}.`);
  push('practice', `Practice variation: a second source writes 0 where a user gave no rating. With both sentinels known, answers kept: ${practice.kept} of ${practice.answers}, and not ${practice.keptShipped}.`);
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
  // Rings close where the two readings part, 3 px around a text at 6.3 px a character, from 11 px over its foot to 3 px
  // under it: red on the mean as shipped of the first answer whose sentinels pull its mean, as that mean comes; white on
  // each answer kept as shipped, as the decisions come; green on the mean of that first answer by the rule and on each
  // answer with no rating, as the means by the rule come; and, as each result comes, on each decision that the rule
  // turns: red as shipped, green by the rule.
  const [rings, ring] = ringsFor(beat.kind, local), { rows } = trace, size = rows.length;
  const around = (x, index, text) => ({ box: [x - 3, rowY(index) - 11, 6.3 * text.length + 6, 14] });
  const first = rows.findIndex((row) => row.mean !== null && row.mean !== row.shipped);
  ring(around(X_SHIPPED, first, two(rows[first].shipped)), RED, 'shipped', 1.1 + (2.4 * first) / size);
  rows.forEach((row, index) => {
    if (row.keptShipped) ring(around(X_SHIPPED + 44, index, 'keep'), INK, 'line', 1.2);
    if (index === first) ring(around(X_RULED, index, `${two(row.mean)} from ${row.count}`), GREEN, 'ruled', 2.9);
    if (row.mean === null) ring(around(X_RULED, index, 'no rating'), GREEN, 'ruled', 2.9);
    if (row.kept !== row.keptShipped) {
      ring(around(X_SHIPPED + 44, index, row.keptShipped ? 'keep' : 'drop'), RED, 'totals', 0.5);
      ring(around(X_RULED + 86, index, row.kept ? 'keep' : 'drop'), GREEN, 'totals', 1.4);
    }
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many answers are shown so far, from the top.
    rows: state('ratings', 0.4, 3.0) * trace.rows.length,
    // The sentinels turn red: as shipped they count. Then the rings of the means as shipped come in, row by row.
    counted: state('shipped', 0.4, 0.5),
    rings: state('shipped', 1.1, 2.4) * trace.rows.length,
    line: state('line', 0.4, 0.6),
    decided: state('line', 1.2, 0.6),
    // How many sentinels are struck out so far, in reading order.
    struck: state('clean', 0.5, 3.0) * trace.gaps,
    // How far the dots have moved from the mean as shipped to the mean of the ratings that are present.
    slide: state('ruled', 0.4, 2.4),
    ruled: state('ruled', 2.9, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: the rings; every other motion follows the parts of the picture at rest.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_CELL = 168, CELL_W = 26, CELL_H = 20, CELL_STEP = 30, ROW_TOP = 118, ROW = 40;
// The line of stars: from -1 at X0 to 5, with PX pixels for one star.
export const X0 = 352, PX = 40, LOW = -1, HIGH = 5, X_SHIPPED = 624, X_RULED = 724, RING = 6, DOT = 3.5;
export const rowY = (index) => ROW_TOP + index * ROW;
export const starX = (stars) => X0 + (stars - LOW) * PX;
export const lineY = (index) => rowY(index) - 4;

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
  const { trace } = scene;
  const { rows } = trace;
  const last = rows.length - 1;
  // In motion a text that fades in rises DROP px into its place as it does.
  const m = scene.motion;
  const rise = (alpha, text, x, y, color, size = 10.5, align = 'left') => say(alpha, text, x, y + (m ? away(alpha) : 0), color, size, align);
  label(ctx, `${rows.length === 6 ? 'six' : rows.length} answers and their ratings: ${trace.missing} stands for no rating, and an answer is kept from a mean of ${trace.keep.toFixed(1)}`, X_NAME, 30, INK, 13);
  label(ctx, 'a box is what the export holds for one user; a ring and a dot on the line are the mean of an answer, in stars', X_NAME, 50, DIM);
  label(ctx, 'exported', X_CELL, 84, DIM);
  label(ctx, 'mean, in stars', X0, 84, DIM);
  label(ctx, 'as shipped', X_SHIPPED, 84, RED);
  label(ctx, 'by the rule', X_RULED, 84, GREEN);

  // The stars under the lines, and the line from which an answer is kept.
  for (let stars = LOW; stars <= HIGH; stars += 1) label(ctx, String(stars), starX(stars), rowY(last) + 26, DIM, 9.5, 'center');
  if (scene.line > 0) {
    ctx.globalAlpha = scene.line;
    ctx.fillStyle = INK;
    ctx.fillRect(starX(trace.keep), 96, 1, (rowY(last) - 96 + 10) * (m ? ease(scene.line) : 1));
    ctx.globalAlpha = 1;
    rise(scene.line, `kept from ${trace.keep.toFixed(1)}`, starX(trace.keep), 84, INK, 10.5, 'center');
  }

  let order = 0;       // the place of a sentinel among all sentinels, in reading order
  rows.forEach((row, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) { order += row.ratings.filter((value) => value === trace.missing).length; return; }
    const lift = m ? away(appear) : 0, y = rowY(index) + lift;
    ctx.globalAlpha = appear;
    label(ctx, row.answer, X_NAME, y, INK);
    row.ratings.forEach((value, place) => {
      const x = X_CELL + place * CELL_STEP;
      ctx.strokeStyle = DIM;
      ctx.strokeRect(x + 0.5, y - 14.5, CELL_W, CELL_H);
      if (value !== trace.missing) { label(ctx, String(value), x + CELL_W / 2, y, INK, 10.5, 'center'); return; }
      // A sentinel: as exported, then red while it counts as a rating, then struck out by the rule.
      const out = scene.struck >= order + 1 - 1e-9;
      label(ctx, String(value), x + CELL_W / 2, y, out ? DIM : (scene.counted > 0 ? RED : INK), 10.5, 'center');
      if (out) { ctx.fillStyle = DIM; ctx.fillRect(x + 4, y - 4, CELL_W - 8, 1); }
      // In motion the strike is drawn across the box, from the left, as the turn of the sentinel comes.
      else if (m && scene.struck > order) { ctx.fillStyle = DIM; ctx.fillRect(x + 4, y - 4, (CELL_W - 8) * ease(scene.struck - order), 1); }
      order += 1;
    });
    // The line of stars of this answer.
    ctx.fillStyle = TRACK;
    ctx.fillRect(X0, lineY(index) + lift, (HIGH - LOW) * PX, 1);
    ctx.globalAlpha = 1;

    // As shipped: a ring at the mean of the list as exported, and the mean as a number.
    const ring = clamp01(scene.rings - index);
    const wrong = row.mean !== row.shipped;
    if (ring > 0) {
      ctx.globalAlpha = ring;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(starX(row.shipped), lineY(index), RING + (m ? CLOSE_IN * (1 - ease(ring)) : 0), 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
      rise(ring, two(row.shipped), X_SHIPPED, y, wrong ? RED : DIM);
    }
    rise(scene.decided, row.keptShipped ? 'keep' : 'drop', X_SHIPPED + 44, y, wrong ? RED : DIM);

    // By the rule: a dot that moves from the mean as shipped to the mean of the ratings that are present.
    if (scene.slide > 0 && row.mean !== null) {
      ctx.fillStyle = GREEN;
      ctx.beginPath();
      ctx.arc(starX(row.shipped + (row.mean - row.shipped) * (m ? ease(scene.slide) : scene.slide)), lineY(index), DOT, 0, Math.PI * 2);
      ctx.fill();
    }
    rise(scene.ruled, row.mean === null ? 'no rating' : `${two(row.mean)} from ${row.count}`, X_RULED, y, GREEN);
    rise(scene.ruled, row.kept ? 'keep' : 'drop', X_RULED + 86, y, GREEN);
  });

  const { practice } = trace;
  rise(scene.shippedLine, `as shipped: ${trace.keptShipped} of ${rows.length} answers kept; every ${trace.missing} counted as a rating, in ${trace.gaps} of ${trace.cells} values`, X_NAME, 386, RED);
  rise(scene.ruleLine, `by the rule: ${trace.kept} of ${rows.length} answers kept; answers with no rating at all, and so with no mean: ${trace.unrated}`, X_NAME, 404, GREEN);
  rise(scene.practiceLine, `practice: a second source writes 0 for no rating; with both sentinels known, ${practice.kept} of ${practice.answers} answers kept, and not ${practice.keptShipped}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.strokeStyle = RED; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 8, 447, RING, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  label(ctx, `the mean as shipped: every ${trace.missing} counts`, x + 24, 451);
  x += 290;
  ctx.fillStyle = GREEN;
  ctx.beginPath(); ctx.arc(x + 8, 447, DOT, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'the mean of the ratings that are present', x + 24, 451);
  x += 310;
  label(ctx, String(trace.missing), x + 8, 451, DIM, 10.5, 'center');
  ctx.fillStyle = DIM; ctx.fillRect(x, 447, 16, 1);
  label(ctx, 'struck out: no rating', x + 24, 451);
  ctx.globalAlpha = 1;
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
