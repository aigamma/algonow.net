// The lesson's animation, without a DOM: the same matched, split_by_name,
// split_by_shape, check_groups, and kept as solution.py (and the practice
// answer's split_sparing_embeddings), run on the same parameters
// (python/fixtures/parameters.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// matched from solution.py: how many names contain the piece.
export const matched = (parameters, piece) => parameters.filter(({ name }) => name.includes(piece)).length;

// One loop that builds two lists of names, as the Python functions do.
function split(parameters, decays) {
  const decay = [];
  const noDecay = [];
  parameters.forEach((parameter) => (decays(parameter) ? decay : noDecay).push(parameter.name));
  return [decay, noDecay];
}

// split_by_name from solution.py: what shipped, no decay for a name that contains one of the pieces.
export const splitByName = (parameters, pieces) => split(parameters, ({ name }) => !pieces.some((piece) => name.includes(piece)));

// split_by_shape from solution.py: decay for a shape of two or more dimensions.
export const splitByShape = (parameters) => split(parameters, ({ shape }) => shape.length >= 2);

// split_sparing_embeddings from practice_answer.py: the embeddings get no decay either.
export const splitSparingEmbeddings = (parameters) => split(parameters, ({ name, shape }) => shape.length >= 2 && !name.startsWith('embed.'));

// check_groups from solution.py: every parameter has to be in the groups exactly once.
export function checkGroups(parameters, groups) {
  for (const { name } of parameters) {
    const found = groups.reduce((count, group) => count + group.filter((entry) => entry === name).length, 0);
    if (found !== 1) throw new RangeError(`${name} is in the groups ${found} times, and has to be there exactly once`);
  }
}

// kept from solution.py: what decay alone leaves of a weight.
export const kept = (steps, rate, decay) => (1 - rate * decay) ** steps;

// A shape as Python prints a tuple: a tuple of one has a comma.
export const shapeText = (shape) => (shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(', ')})`);

export function buildTrace(data) {
  const { parameters, pieces } = data;
  const shipped = splitByName(parameters, pieces);
  const shaped = splitByShape(parameters);
  const sparing = splitSparingEmbeddings(parameters);
  const word = (name, group) => (group.includes(name) ? 'decay' : 'no decay');
  let refused = null;
  try { checkGroups(parameters, [shaped[0].slice(0, -1), shaped[1]]); } catch (error) { refused = error.message; }
  return {
    pieces: pieces.map((piece) => ({ piece, matched: matched(parameters, piece) })),
    parameters: parameters.map(({ name, shape }) => ({ name, shape, shapeText: shapeText(shape), dims: shape.length, values: shape.reduce((product, size) => product * size, 1),
      shipped: word(name, shipped[0]), byShape: word(name, shaped[0]), sparing: word(name, sparing[0]) })),
    counts: { shipped: shipped.map((group) => group.length), byShape: shaped.map((group) => group.length), sparing: sparing.map((group) => group.length) },
    mistaken: shipped[0].filter((name) => !shaped[0].includes(name)),
    steps: data.steps,
    kept: kept(data.steps, data.rate, data.decay).toFixed(4),
    refused,
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The parameters, the old list
// of names and what it is in, the groups as shipped, the groups by shape,
// where the two differ, what decay does to a weight, the check, and the
// practice variation.
const DURATION = { intro: 4.2, list: 4.6, shipped: 4.4, shape: 4.6, differ: 4.2, pull: 4.4, check: 4.2, practice: 4.4 };

const fmt = (number) => number.toLocaleString('en-US');
const percent = (text) => `${Math.round(Number(text) * 100)}%`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { parameters, pieces, counts, mistaken, steps } = trace;
  const [first, second] = pieces;
  push('intro', `The ${parameters.length} parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.`);
  push('list', `What shipped goes by name, with a list from an older project. Its piece ${first.piece} is in ${first.matched} names. Its piece ${second.piece} is in ${second.matched}: this model calls its normalization layers ln_1, ln_2, and ln_f.`);
  push('shipped', `So ${counts.shipped[1]} parameters get no decay and ${counts.shipped[0]} get it. ${mistaken.length} of those ${counts.shipped[0]} are normalization weights, and nothing in the run says so.`);
  push('shape', `The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives ${counts.byShape[0]} parameters with decay and ${counts.byShape[1]} without.`);
  push('differ', `The two rules differ for ${mistaken.length} parameters: ${mistaken.join(', ')}. As shipped they were decayed by mistake.`);
  push('pull', `Each step multiplies a decayed weight by a little less than 1. With nothing to push back, ${percent(trace.kept)} of it is left after ${fmt(steps)} steps.`);
  push('check', `Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: ${trace.refused}.`);
  push('practice', `Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: ${counts.sparing[0]} parameters with decay, and ${counts.sparing[1]} without.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the rows drop in and the pictures of their shapes grow out; an amber box walks down the
// names as the old list is tried, and the mark of a name that holds the piece grows as the box reaches it; the groups
// grow out of their columns row by row; the length of a shape turns its picture green as it is counted; a red ring
// closes in on the two groups of each row where the rules differ; a green box walks down the names for the check,
// and a red ring closes in on the head, which the refused grouping forgets; the lines drop into place.
export const DROP = 8, CLOSE_IN = 6;
export const SCAN_AT = 0.6, SCAN_EVERY = 0.15, SECOND_AT = 3.1, SECOND_FOR = 0.6, CHECK_AT = 0.2, CHECK_EVERY = 0.1;

// The drawable state at `elapsed` seconds: which rows, marks, and groups are
// on show, how far the weight of the pull has shrunk, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const [first] = trace.pieces;
  const n = trace.parameters.length;
  const rows = trace.parameters.map((parameter, index) => {
    const hit = parameter.name.includes(first.piece);
    return { ...parameter, mistaken: trace.mistaken.includes(parameter.name),
      shown: state('intro', 0.4 + index * 0.2, 0.3),
      hit: hit ? state('list', SCAN_AT + index * SCAN_EVERY, 0.3) : 0,     // as the walking box reaches the row
      shippedShown: state('shipped', 0.4 + index * 0.15, 0.3),
      dimsShown: state('shape', 0.4 + index * 0.2, 0.3),
      shapeShown: state('shape', 0.6 + index * 0.2, 0.3),
      differs: trace.mistaken.includes(parameter.name) ? state('differ', 0.5 + trace.mistaken.indexOf(parameter.name) * 0.5, 0.4) : 0,
      sparingShown: state('practice', 0.5 + index * 0.12, 0.3) };
  });
  // The weight of the pull: the steps that have been played, and what is left of it after them.
  const played = Math.round(state('pull', 0.6, 2.6) * trace.steps);
  // A box walking down the names at a steady pace, one row every `every` seconds, resting `hold` on the last row.
  const walker = (kind, from, every, hold) => {
    if (beat.kind !== kind || local < from || local > from + (n - 1) * every + hold) return null;
    return { row: Math.min(n - 1, (local - from) / every) };
  };
  const scan = walker('list', SCAN_AT, SCAN_EVERY, 0.2) || walker('list', SECOND_AT, SECOND_FOR / (n - 1), 0.1);
  const sweep = walker('check', CHECK_AT, CHECK_EVERY, 0.1);
  // The rings: around both groups of each row where the rules differ, and around the head the refused grouping forgets
  // (the last parameter of the group with decay); each closes in, and leaves before its step ends.
  rows.forEach((row) => { row.ringOut = row.mistaken ? state('differ', 3.2, 0.4) : 0; });
  const forgotten = rows.map((row) => row.byShape).lastIndexOf('decay');
  const forgot = { row: forgotten, close: state('check', 2.4, 0.4), gone: state('check', 3.4, 0.4) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, counts: trace.counts, mistaken: trace.mistaken,
    pieces: trace.pieces.map((entry, index) => ({ ...entry, alpha: state('list', 0.4 + index * 2.6, 0.4), counted: state('list', (index === 0 ? 2.5 : 3.8), 0.4) })),
    shippedSum: state('shipped', 2.5, 0.4), mistakenNote: state('shipped', 3.1, 0.4), shapeSum: state('shape', 3.3, 0.4),
    pull: { alpha: state('pull', 0.3, 0.4), steps: played, left: kept(played, data.rate, data.decay), total: trace.steps, kept: trace.kept },
    check: state('check', 1.4, 0.4), refused: state('check', 2.4, 0.4), practice: state('practice', 2.3, 0.5), finished, scan, sweep, forgot };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, amber: AMBER, red: RED, tint: TINT, bg: BG };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, SHAPE_X = 150, ICON_X = 236, DIMS_X = 278, SHIPPED_X = 350, BY_SHAPE_X = 450, DIFFERS_X = 530, SPARING_X = 610;
export const ROW_Y = 92, ROW_STEP = 21, CHIP_W = 66, CHIP_H = 16, BAR_X = 480, BAR_W = 200, ICON_W = 30;
// The box that walks down the names, and the ring around both groups of a row.
export const CELL = { x: LEFT - 4, dy: 1, w: SHAPE_X - 10 - (LEFT - 4), h: 17 };
export const PAIR = { x: SHIPPED_X - 4, dy: -2, w: BY_SHAPE_X + CHIP_W + 4 - (SHIPPED_X - 4), h: CHIP_H + 4 };
const fall = (p) => DROP * (1 - ease(p));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One group as a chip: filled for decay, an outline for no decay; it grows out from the left as it appears.
function chip(ctx, x, y, word, color, alpha) {
  if (alpha <= 0) return;
  const w = CHIP_W * ease(alpha);
  ctx.globalAlpha = alpha;
  if (word === 'decay') {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, CHIP_H);
  } else {
    ctx.strokeStyle = color;
    ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), CHIP_H - 1);
  }
  label(ctx, word, x + CHIP_W / 2, y + 12, word === 'decay' ? BG : color, 10.5, 'center');
  ctx.globalAlpha = 1;
}

// A shape as a small picture: a block for two or more dimensions, a line for fewer; `share` of it from the left.
function icon(ctx, x, y, dims, color, share = 1) {
  const w = ICON_W * share;
  if (w <= 0) return;
  ctx.fillStyle = color;
  if (dims >= 2) ctx.fillRect(x, y + 2, w, 12);
  else ctx.fillRect(x, y + 6, w, 3);
}

// A ring that closes in on a box from CLOSE_IN outside it, and leaves as `gone` goes to 1.
function ring(ctx, x, y, w, h, color, close, gone) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - out, y - out, w + 2 * out, h + 2 * out);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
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
  label(ctx, 'weight decay for the matrices, and for nothing else', LEFT, 30, INK, 13);

  // The list from the older project, and how many names each piece is in.
  const [first, second] = scene.pieces;
  say(first.alpha, 'the old list:', LEFT, 54 - fall(first.alpha), DIM);
  say(first.alpha, `"${first.piece}"`, 130, 54 - fall(first.alpha), AMBER);
  say(first.counted, `is in ${first.matched} names`, 176, 54 - fall(first.counted), AMBER);
  say(second.alpha, `"${second.piece}"`, 300, 54 - fall(second.alpha), AMBER);
  say(second.counted, `is in ${second.matched} names`, 436, 54 - fall(second.counted), second.matched === 0 ? RED : AMBER);

  // The parameters: name, shape, a picture of the shape, and the group under each rule.
  label(ctx, 'parameter', LEFT, 80);
  label(ctx, 'shape', SHAPE_X, 80);
  const { rows } = scene;
  say(rows[0].shippedShown, 'as shipped', SHIPPED_X, 80 - fall(rows[0].shippedShown), AMBER);
  say(rows[0].shapeShown, 'by shape', BY_SHAPE_X, 80 - fall(rows[0].shapeShown), GREEN);
  say(rows[0].sparingShown, 'sparing the embeddings', SPARING_X, 80 - fall(rows[0].sparingShown), TINT);
  rows.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP;
    if (row.hit > 0) {             // the mark grows from its middle
      const h = 10 * ease(row.hit);
      ctx.globalAlpha = row.hit;
      ctx.fillStyle = AMBER;
      ctx.fillRect(LEFT - 10, y + 8 - h / 2, 4, h);
      ctx.globalAlpha = 1;
    }
    say(row.shown, row.name, LEFT, y + 12 - fall(row.shown), INK);
    say(row.shown, row.shapeText, SHAPE_X, y + 12 - fall(row.shown), DIM);
    if (row.shown > 0) {           // the picture grows out, and turns green from the left as the length is counted
      ctx.globalAlpha = row.shown;
      if (row.dimsShown >= 1) icon(ctx, ICON_X, y, row.dims, GREEN);
      else {
        icon(ctx, ICON_X, y, row.dims, DIM, ease(row.shown));
        if (row.dimsShown > 0) icon(ctx, ICON_X, y, row.dims, GREEN, ease(row.dimsShown));
      }
      ctx.globalAlpha = 1;
    }
    say(row.dimsShown, `len ${row.dims}`, DIMS_X, y + 12 - fall(row.dimsShown), GREEN);
    chip(ctx, SHIPPED_X, y, row.shipped, row.mistaken ? RED : AMBER, row.shippedShown);
    chip(ctx, BY_SHAPE_X, y, row.byShape, GREEN, row.shapeShown);
    ring(ctx, PAIR.x, y + PAIR.dy, PAIR.w, PAIR.h, RED, row.differs, row.ringOut);
    say(row.differs, 'differs', DIFFERS_X, y + 12 - fall(row.differs), RED);
    chip(ctx, SPARING_X, y, row.sparing, TINT, row.sparingShown);
  });
  // The box walking down the names: amber as the old list is tried, green for the check.
  for (const [walk, color] of [[scene.scan, AMBER], [scene.sweep, GREEN]]) {
    if (!walk) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(CELL.x, ROW_Y + walk.row * ROW_STEP + CELL.dy, CELL.w, CELL.h);
    ctx.lineWidth = 1;
  }
  const { forgot } = scene;
  ring(ctx, CELL.x, ROW_Y + forgot.row * ROW_STEP + CELL.dy, CELL.w, CELL.h, RED, forgot.close, forgot.gone);

  // What each rule comes to, what decay does to a weight, and the check.
  const { counts, pull } = scene;
  say(scene.shippedSum, `as shipped: ${counts.shipped[0]} with decay, ${counts.shipped[1]} without`, LEFT, 360 - fall(scene.shippedSum), AMBER);
  say(scene.mistakenNote, `${scene.mistaken.length} of the ${counts.shipped[0]} are normalization weights`, 330, 360 - fall(scene.mistakenNote), RED);
  say(scene.shapeSum, `by shape:   ${counts.byShape[0]} with decay, ${counts.byShape[1]} without`, LEFT, 378 - fall(scene.shapeSum), GREEN);
  if (pull.alpha > 0) {
    say(pull.alpha, `decay alone, after ${fmt(pull.steps)} steps, leaves ${Math.round(pull.left * 100)}% of a weight`, LEFT, 396 - fall(pull.alpha), RED);
    ctx.globalAlpha = pull.alpha;
    ctx.strokeStyle = LINE;
    ctx.strokeRect(BAR_X + 0.5, 386.5, BAR_W - 1, 11);
    ctx.fillStyle = RED;
    ctx.fillRect(BAR_X, 386, BAR_W * pull.left, 12);
    ctx.globalAlpha = 1;
  }
  say(scene.check, 'check: every parameter is in the groups exactly once', LEFT, 414 - fall(scene.check), GREEN);
  say(scene.refused, 'a grouping without the head is refused', 400, 414 - fall(scene.refused), RED);
  say(scene.practice, `practice: the embeddings are spared too, by name: ${counts.sparing[0]} with decay, ${counts.sparing[1]} without`, LEFT, 432 - fall(scene.practice), AMBER);

  // The key.
  ctx.fillStyle = DIM; ctx.fillRect(LEFT, 449, 30, 12);
  label(ctx, 'a matrix', LEFT + 38, 459);
  ctx.fillStyle = DIM; ctx.fillRect(140, 454, 30, 3);
  label(ctx, 'a vector', 178, 459);
  ctx.fillStyle = DIM; ctx.fillRect(262, 448, 40, 14);
  label(ctx, 'decay', 282, 459, BG, 10.5, 'center');
  ctx.strokeStyle = DIM; ctx.strokeRect(318.5, 448.5, 59, 13);
  label(ctx, 'no decay', 348, 459, DIM, 10.5, 'center');
  ctx.fillStyle = RED; ctx.fillRect(408, 448, 40, 14);
  label(ctx, 'decay', 428, 459, BG, 10.5, 'center');
  label(ctx, 'decayed by mistake', 456, 459);
  ctx.globalAlpha = 1;
}
