// The lesson's animation, without a DOM: the same matched, split_by_name,
// split_by_shape, check_groups, and kept as solution.py (and the practice
// answer's split_sparing_embeddings), run on the same parameters
// (python/fixtures/parameters.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further inputs
// (python/fixtures/alternate-inputs.json), and buildTrace refuses any input it
// could not draw truthfully, with the reason.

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

// ------------------------------------------------------------------ limits

// The inputs the figure can draw truthfully. Any other is refused with the first limit it breaks, in words that say
// what would go wrong.
export const PREFIX = 'these parameters cannot be drawn truthfully: ';
export const FIELDS = ['pieces', 'rate', 'decay', 'steps', 'parameters'];
export const PARAMETER_FIELDS = ['name', 'shape'];
export const ROWS_MAX = 12;          // the twelfth row ends at 341 px; a thirteenth would reach 362, into the sums, whose text starts at 351.8
export const NAME_MAX = 17;          // a name of 17 characters at 28 px ends at 135.1 px, inside the box that walks the names, which ends at 140
export const SHAPE_MAX = 12;         // a shape written in 12 characters at 150 px ends at 225.6 px, 10.4 px before its picture at 236
export const FIRST_MAX = 4;          // the first piece in quotes, at 130 px, ends 8.2 px before what it is in, at 176
export const SECOND_MAX = 18;        // the second piece in quotes, at 300 px, ends 10 px before what it is in, at 436
export const PULL_MAX = 0.001;       // a step multiplies a decayed weight by 1 - rate * decay, which the captions call a little less than 1
export const PULL_MIN = 1e-10;       // rounding 1 - rate * decay moves what is left by at most 2e-15 / (rate * decay) points of a percent: 2e-5 here, inside the 0.001 that HALF keeps
export const RINGS_MAX = 5;          // the rings of the rows that differ close 0.5 s apart from 0.5 s, and leave together at 3.2 s
export const MARKS_MAX = 11;         // a mark grows as the walking box reaches its row; those of the first eleven rows have grown by 2.5 s, when the count is written
export const HALF = 0.006;           // points of a percent: the four places the trace keeps are within 0.005 of the weight left
export const TIE = 1e-6;             // of a fourth place: JavaScript and Python write a number apart only on a tie
export const PACE = 60;              // characters a second that a caption can be read at
const NAME = /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/;   // parts of letters, digits and _ joined by dots, as PyTorch names a parameter
const PIECE = /^[A-Za-z0-9_.]+$/;                     // a piece of such a name
const NORM = /(^|_)ln|norm/i;                         // a layer named for normalization: ln at the start of its name or after _, or norm
const why = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const whole = (value, least) => Number.isSafeInteger(value) && value >= least;
const counted = (count, word, words = `${word}s`) => `${count} ${count === 1 ? word : words}`;
// The weight of a normalization layer: a name that ends in weight, after a layer named for normalization.
export const isNormWeight = (name) => {
  const parts = name.split('.');
  return parts.length >= 2 && parts.at(-1) === 'weight' && NORM.test(parts.at(-2));
};
// The layers that the parameters decayed by mistake belong to, each named once, in the order of the model.
export const layersOf = (mistaken) => [...new Set(mistaken.map((name) => name.split('.').at(-2)))];
const listed = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) why(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { pieces, rate, decay, steps, parameters } = data;
  if (!(Array.isArray(pieces) && pieces.length === 2 && pieces.every((piece) => typeof piece === 'string' && PIECE.test(piece)))) {
    why(`the old list is ${shown(pieces)}: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other`);
  }
  const [first, second] = pieces;
  if (first.length > FIRST_MAX) why(`the first piece, ${first}, has ${first.length} characters: at most ${FIRST_MAX}, which end in quotes before what it is in`);
  if (second.length > SECOND_MAX) why(`the second piece, ${second}, has ${second.length} characters: at most ${SECOND_MAX}, which end in quotes before what it is in`);
  const setting = ['rate', 'decay'].find((key) => !positive(data[key]));
  if (setting) why(`the ${setting} is ${shown(data[setting])}: a number above 0`);
  if (rate * decay > PULL_MAX) why(`a step multiplies a decayed weight by 1 - ${rate} times ${decay}, ${1 - rate * decay}: the captions call it a little less than 1, at least ${1 - PULL_MAX}`);
  if (rate * decay < PULL_MIN) why(`rate times decay is ${rate * decay}: at least ${PULL_MIN}, or rounding 1 - rate * decay could change the percent the figure writes`);
  if (!whole(steps, 2)) why(`the steps are ${shown(steps)}: a whole number from 2, which the captions count in the plural, that JavaScript holds exactly`);
  if (!(Array.isArray(parameters) && parameters.length >= 2 && parameters.length <= ROWS_MAX && parameters.every((parameter) => keyed(parameter, PARAMETER_FIELDS)))) {
    why(`the parameters are 2 to ${ROWS_MAX} records of a name and a shape: the twelfth row is the last above the sums`);
  }
  const odd = parameters.find(({ name }) => !(typeof name === 'string' && NAME.test(name)));
  if (odd) why(`a parameter is named ${shown(odd.name)}: parts of letters, digits and _ joined by dots, as PyTorch names a parameter`);
  const long = parameters.find(({ name }) => name.length > NAME_MAX);
  if (long) why(`the name ${long.name} has ${long.name.length} characters: at most ${NAME_MAX}, which end inside the box that walks the names`);
  if (new Set(parameters.map(({ name }) => name)).size !== parameters.length) why('two parameters have the same name: each is in the groups once');
  const loose = parameters.find(({ shape }) => !(Array.isArray(shape) && shape.length >= 1 && shape.length <= 2 && shape.every((size) => whole(size, 1))));
  if (loose) why(`the shape of ${loose.name} is ${shown(loose.shape)}: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say`);
  const wide = parameters.find(({ shape }) => shapeText(shape).length > SHAPE_MAX);
  if (wide) why(`the shape of ${wide.name} is written ${shapeText(wide.shape)}, in ${shapeText(wide.shape).length} characters: at most ${SHAPE_MAX}, which end before its picture`);
}

// The model and its run, as the captions tell them.
function refuseModel(trace, data) {
  const [first, second] = trace.pieces;
  if (first.matched < 2) why(`the piece ${first.piece} is in ${counted(first.matched, 'name')}: the captions say it is in two or more`);
  if (second.matched > 0) why(`the piece ${second.piece} is in ${counted(second.matched, 'name')}: the captions say it is in none, as this model names its normalization layers another way`);
  const spared = trace.parameters.find((row) => row.dims === 2 && row.shipped === 'no decay');
  if (spared) why(`the old list spares the matrix ${spared.name}: the captions say the two rules differ only where a vector is decayed by mistake`);
  const { mistaken } = trace;
  if (mistaken.length < 2) why(`the old list decays ${counted(mistaken.length, 'vector')} by mistake: the captions count two or more`);
  const stray = mistaken.find((name) => !isNormWeight(name));
  if (stray) why(`${stray} is decayed by mistake and is not the weight of a normalization layer, one named with ln or norm: the captions say every one is`);
  const missed = trace.parameters.find((row) => isNormWeight(row.name) && !mistaken.includes(row.name));
  if (missed) why(`${missed.name} is the weight of a normalization layer and is not decayed by mistake: the captions name the layers of all of them`);
  const matrices = trace.parameters.filter((row) => row.dims === 2);
  if (matrices.length < 3) why(`the model has ${counted(matrices.length, 'matrix', 'matrices')}: at least 3, so that with the embeddings spared the practice still counts parameters with decay`);
  const tables = matrices.filter((row) => row.name.startsWith('embed.')).length;
  if (tables !== 1) why(`${tables === 0 ? 'no matrix has' : `${tables} matrices have`} a name that starts with embed.: the practice spares one table of embeddings, a matrix`);
  if (matrices.at(-1).name !== 'head.weight') why(`the last matrix is ${matrices.at(-1).name}: the captions say a grouping that forgets the head, head.weight, is refused`);
  const left = kept(data.steps, data.rate, data.decay);
  const percent = left * 100;
  if (Math.abs(percent - Math.floor(percent) - 0.5) < HALF) {
    why(`decay alone leaves ${percent.toFixed(4)}% of a weight, within ${HALF} of a half: the caption rounds the four places the trace keeps, and the figure and Python round the weight itself, so they could write different percents`);
  }
  if (Math.round(percent) < 1 || Math.round(percent) > 99) why(`decay alone leaves ${percent.toFixed(4)}% of a weight: the bar shows what is left, a share that rounds to 1% to 99%`);
  const places = left * 1e4;
  if (Math.abs(places - Math.floor(places) - 0.5) < TIE) why(`decay alone leaves ${left} of a weight, on a tie at four places: JavaScript and Python could write it apart`);
}

// The figure as it moves: a ring closes in on each row where the rules differ, one after another, and a mark grows
// beside each name that holds the first piece as the box walking down the names reaches it.
function refuseDrawing(trace) {
  if (trace.mistaken.length > RINGS_MAX) {
    why(`${trace.mistaken.length} rows differ: their rings close 0.5 s apart from 0.5 s, and only ${RINGS_MAX} have closed when the rings leave at 3.2 s`);
  }
  const [first] = trace.pieces;
  const last = trace.parameters.map((row) => row.name.includes(first.piece)).lastIndexOf(true);
  if (last >= MARKS_MAX) {
    why(`the last name that holds ${first.piece}, ${trace.parameters[last].name}, is row ${last + 1}: its mark grows as the walking box reaches it, and only those of the first ${MARKS_MAX} rows have grown when the count is written`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) why(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const { parameters, pieces } = data;
  const shipped = splitByName(parameters, pieces);
  const shaped = splitByShape(parameters);
  const sparing = splitSparingEmbeddings(parameters);
  const word = (name, group) => (group.includes(name) ? 'decay' : 'no decay');
  let refused = null;
  try { checkGroups(parameters, [shaped[0].slice(0, -1), shaped[1]]); } catch (error) { refused = error.message; }
  const trace = {
    pieces: pieces.map((piece) => ({ piece, matched: matched(parameters, piece) })),
    parameters: parameters.map(({ name, shape }) => ({ name, shape, shapeText: shapeText(shape), dims: shape.length, values: shape.reduce((product, size) => product * size, 1),
      shipped: word(name, shipped[0]), byShape: word(name, shaped[0]), sparing: word(name, sparing[0]) })),
    counts: { shipped: shipped.map((group) => group.length), byShape: shaped.map((group) => group.length), sparing: sparing.map((group) => group.length) },
    mistaken: shipped[0].filter((name) => !shaped[0].includes(name)),
    steps: data.steps,
    kept: kept(data.steps, data.rate, data.decay).toFixed(4),
    refused,
  };
  refuseModel(trace, data);
  refuseDrawing(trace);
  refusePace(buildTimeline(trace));
  return trace;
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
  push('list', `What shipped goes by name, with a list from an older project. Its piece ${first.piece} is in ${first.matched} names. Its piece ${second.piece} is in ${second.matched}: this model calls its normalization layers ${listed(layersOf(mistaken))}.`);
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
