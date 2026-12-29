// The lesson's animation, without a DOM: the same mean_of_row, mean_of_real,
// cosine, closest and shown as solution.py (and the unit and dot of both
// practice files), run on the same input (python/fixtures/batch.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// Python walks two lists together with zip and stops with a ValueError when one of them is shorter.
const together = (one, other) => { if (one.length !== other.length) throw named('ValueError', 'two lists of one length'); };
// The first vector of a row says how many numbers a vector has; a row without a vector has no first one.
const places = (vectors) => { if (vectors.length === 0) throw named('IndexError', 'list index out of range'); return vectors[0].length; };
// mean_of_row, as shipped: the mean of every vector of a row, pads and all.
export function meanOfRow(vectors) {
  const total = Array(places(vectors)).fill(0);
  for (const vector of vectors) total.forEach((value, place) => { total[place] += vector[place]; });
  return total.map((value) => value / vectors.length);
}
// mean_of_real, the rule: the mean of the vectors where the mask is 1. A row without a real token has no mean.
export function meanOfReal(vectors, mask) {
  const total = Array(places(vectors)).fill(0);
  together(vectors, mask);
  let real = 0;
  vectors.forEach((vector, at) => {
    if (!mask[at]) return;
    real += 1;
    total.forEach((value, place) => { total[place] += vector[place]; });
  });
  if (real === 0) throw named('ValueError', 'a row without a real token has no mean');
  return total.map((value) => value / real);
}
// cosine: how nearly two vectors point the same way. A vector of zeros has no direction: a division by zero.
export function cosine(one, other) {
  together(one, other);
  let dot = 0;
  let first = 0;
  let second = 0;
  one.forEach((value, place) => { dot += value * other[place]; first += value * value; second += other[place] * other[place]; });
  if (first * second === 0) throw named('ZeroDivisionError', 'division by zero');
  return dot / Math.sqrt(first * second);
}
// closest: the name of the text whose vector points most nearly the way of the query, the first of them, and its
// cosine. The texts are pairs of a name and a vector, in the order of the dictionary of the lesson.
export function closest(query, kept) {
  let best = null;
  let score = -2;
  for (const [name, vector] of kept) {
    const found = cosine(query, vector);
    if (found > score) { best = name; score = found; }
  }
  return [best, score];
}
// A number with two places, as an f-string of Python rounds it. Where the number ends exactly on a 5 after its
// second place Python goes to the even digit and toFixed away from zero; such a number is an odd number of
// eighths, and of each four eighths the first is the one that differs, so it is cut off here.
export const twoPlaces = (value) => { const size = Math.abs(value); return (size * 8 % 4 === 1 ? Math.sign(value) * Math.floor(size * 100) / 100 : value).toFixed(2); };
// shown: a vector as the file prints it, each number with two places at the right of a width of 5.
export const shown = (vector) => `[${vector.map((value) => twoPlaces(value).padStart(5)).join(', ')}]`;
// dot of the practice files: the sum of the products of two vectors, place by place.
export function dot(one, other) {
  together(one, other);
  return one.reduce((total, value, place) => total + value * other[place], 0);
}
// unit of the practice files: as shipped a copy of the vector, and with the answer the vector divided by its
// length, which a vector of zeros does not have.
export function unit(vector, answer = true) {
  if (!answer) return [...vector];
  const squares = vector.reduce((total, value) => total + value * value, 0);
  if (squares === 0) throw named('ValueError', 'a vector of zeros has no direction');
  return vector.map((value) => value / Math.sqrt(squares));
}
// What a practice file prints: for each text the dot product of the query with its vector as kept, and with both
// made by unit; and the name with the largest of the second kind, the first such name.
export function dotsOf(kept, query, answer) {
  const rows = kept.map(([name, vector]) => [name, dot(query, vector), dot(unit(query, answer), unit(vector, answer))]);
  let best = null;
  let score = -2;
  for (const [name, plain, found] of rows) if (found > score) { best = name; score = found; }
  return { rows, closest: best };
}

// The room of the picture: 2 or 3 texts with names of 1 to 17 signs without a quotation mark, each name once; each
// with a row of 1 to 6 vectors, all rows of one length, and a mask of that length whose ones stand first; a vector
// has 2 numbers from -9.9 to 9.9 with one place at most; where a mask has a 0 the row holds the vector of a pad;
// a query of 1 to 6 vectors; and for the practice variation 2 or 3 names with a vector each, and a query. A row
// whose mask has no 1 is refused by the rule itself, and a vector of zeros by the cosine. A number that is a text
// is refused by not being equal to itself rounded, and has no check of its own.
export const ROOM = { texts: [2, 3], name: 17, row: [1, 6], most: 9.9, places: 1 };
const isNumber = (value) => Math.abs(value) <= ROOM.most && Math.round(value * 10 ** ROOM.places) / 10 ** ROOM.places === value;
const isVector = (vector) => Array.isArray(vector) && vector.length === 2 && vector.every(isNumber);
const isName = (name) => typeof name === 'string' && name.length >= 1 && name.length <= ROOM.name && !name.includes('"');
const isRow = (row) => Array.isArray(row) && row.length >= ROOM.row[0] && row.length <= ROOM.row[1] && row.every(isVector);
const isMask = (mask, size) => Array.isArray(mask) && mask.length === size && mask.every((keep, at) => (keep === 0 || keep === 1) && (at === 0 || keep <= mask[at - 1]));
const isNamed = (rows) => Array.isArray(rows) && rows.length >= ROOM.texts[0] && rows.length <= ROOM.texts[1] && rows.every((row) => Array.isArray(row) && isName(row[0])) && new Set(rows.map((row) => row[0])).size === rows.length;

export function buildTrace(data) {
  if (!isVector(data.pad) || !isNamed(data.batch) || !data.batch.every((text) => text.length === 3 && isRow(text[1]) && text[1].length === data.batch[0][1].length && isMask(text[2], text[1].length)
    && text[1].every((vector, at) => text[2][at] === 1 || (vector[0] === data.pad[0] && vector[1] === data.pad[1])))) {
    throw named('ValueError', `${ROOM.texts[0]} or ${ROOM.texts[1]} texts with names of 1 to ${ROOM.name} signs, each name once; each with a row of ${ROOM.row[0]} to ${ROOM.row[1]} vectors, all rows of one length, and a mask of that length whose ones stand first; a vector has 2 numbers from -${
      ROOM.most} to ${ROOM.most} with ${ROOM.places} place at most; where a mask has a 0 the row holds the vector of a pad`);
  }
  if (!isRow(data.query) || !data.practice || !isNamed(data.practice.vectors) || !data.practice.vectors.every((text) => text.length === 2 && isVector(text[1])) || !isVector(data.practice.query)) {
    throw named('ValueError', `a query of ${ROOM.row[0]} to ${ROOM.row[1]} vectors; and for the practice variation ${ROOM.texts[0]} or ${ROOM.texts[1]} names with a vector each, and a query that is a vector`);
  }
  const { pad, batch, practice } = data;
  const query = meanOfRow(data.query);
  const shipped = batch.map(([name, vectors]) => [name, meanOfRow(vectors)]);
  const ruled = batch.map(([name, vectors, mask]) => [name, meanOfReal(vectors, mask)]);
  const texts = batch.map(([name, vectors, mask], at) => ({ name, row: vectors, mask, real: mask.reduce((total, keep) => total + keep, 0), shipped: shipped[at][1], rule: ruled[at][1], shown: [shown(shipped[at][1]), shown(ruled[at][1])],
    cosines: [cosine(query, shipped[at][1]), cosine(query, ruled[at][1])] }));
  const [wrong, low] = closest(query, shipped);
  const [right, high] = closest(query, ruled);
  return { pad, longest: batch[0][2].length, texts, query: { tokens: data.query, vector: query, shown: shown(query) },
    shipped: { closest: wrong, cosine: low, text: twoPlaces(low), own: twoPlaces(texts.find((text) => text.name === right).cosines[0]) }, rule: { closest: right, cosine: high, text: twoPlaces(high) },
    alone: meanOfRow(batch[0][1].slice(0, texts[0].real)),
    practice: { vectors: practice.vectors, query: practice.query, shipped: dotsOf(practice.vectors, practice.query, false), answer: dotsOf(practice.vectors, practice.query, true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tokens of the texts, the pads that fill the rows, the means as
// shipped, the mask, the means of the rule, the query with the two results, and the practice variation.
const DURATION = { tokens: 4.2, pads: 4.2, shipped: 4.4, mask: 4.4, rule: 4.4, query: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A number of things with its word, the word in the plural unless there is one.
export const some = (count, one, many) => `${count} ${count === 1 ? one : many}`;
// A token vector as the picture writes it, each number with one place.
export const cell = (vector) => vector.map((value) => value.toFixed(1)).join(', ');
// The text of a practice file with the largest dot product: its name and the product, with two places.
export const largest = (rows, column) => { const top = rows.reduce((best, row) => (row[column] > best[column] ? row : best)); return [top[0], twoPlaces(top[column])]; };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.texts.length;
  const pads = trace.texts.reduce((total, text) => total + trace.longest - text.real, 0);
  // The text with the most pads, the first of them: the one whose mean as shipped is farthest from its own.
  const short = trace.texts.reduce((most, text) => (text.real < most.real ? text : most));
  const [asKept, product] = largest(trace.practice.shipped.rows, 1);
  const [asUnit, score] = largest(trace.practice.answer.rows, 2);
  push('tokens', `${size} texts go to the embedding model as one batch. The model writes a vector for every token, here of 2 numbers. The texts have ${joined(trace.texts.map((text) => String(text.real)))} tokens.`);
  push('pads', `A batch is a table, so every row is filled up with pads to the ${some(trace.longest, 'place', 'places')} of the longest text. The model writes a vector at a pad too, here ${cell(trace.pad)}. ${pads} of ${size * trace.longest} places hold a pad.`);
  push('shipped', `As shipped the vector of a text is the mean of its whole row. "${short.name}" has ${some(short.real, 'real token', 'real tokens')} and ${some(trace.longest - short.real, 'pad', 'pads')}, so as shipped its vector is ${short.shown[0]}.`);
  push('mask', 'With a batch comes a mask: a 1 for each real token and a 0 for each pad. The rule takes the mean only where the mask is 1.');
  push('rule', `With the rule "${short.name}" is ${short.shown[1]}, the mean of its ${some(short.real, 'real token', 'real tokens')}. That is the vector it has alone, without pads. A row without pads has the same vector both ways.`);
  push('query', `The query is embedded alone: ${trace.query.shown}. As shipped its closest text is "${trace.shipped.closest}", with a cosine of ${trace.shipped.text}, and "${trace.rule.closest}" has ${trace.shipped.own}. With the rule the closest text is "${
    trace.rule.closest}", with ${trace.rule.text}.`);
  push('practice', `Practice variation: an index often keeps vectors with a length of one, so that the dot product is the cosine. As kept the largest dot product is that of "${asKept}", ${product}. With a length of one it is that of "${asUnit}", ${score}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a text drops (or rises) into place, at full strength; px a ring closes in from
const LAND = 0.35, SWEEP = 0.4, FADE = 0.4, RING_CLOSE = 0.3, RING_FADE = 0.4;

// A line for each text: its name, the vectors of its row with the mask under them, its mean as shipped and its
// mean by the rule. Under the lines stand the sentence about the mask and the query.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 100, pitch: 56, cell: 160, wide: 74, mask: 18, shipped: 620, rule: 760, box: 6, boxLeft: 12, boxUp: 7 };
export const LINES = { mask: 262, query: 280 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;
export const cellX = (place) => ROWS.cell + ROWS.wide * place;
// The width of a text at 6.3 px a character, and the line that a mean takes its vectors from: under a row, from its
// first vector to the end of its last one, the whole row as shipped and only the real tokens with the rule.
const textWidth = (text) => Math.ceil(text.length * 6.3);
export const sweepLine = (text, place, upTo) => [cellX(0), rowY(place) + 5, cellX(upTo - 1) + textWidth(cell(text.row[upTo - 1])) - cellX(0), 2];
// The boxes the rings close on: the pads of a row with their zeros under them, and a mean as the picture writes it.
export const padsBox = (text, place) => [cellX(text.real) - 5, rowY(place) - 12, cellX(text.row.length - 1) + textWidth(cell(text.row[text.row.length - 1])) + 10 - cellX(text.real), 12 + ROWS.mask + 4];
export const meanBox = (words, x, y) => [x - 3, y - 11, textWidth(words) + 6, 15];

// The drawable state at `elapsed` seconds: how many real tokens and how many pads are there, how many texts have
// their mean as shipped and their mean by the rule, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.texts.length;
  const real = trace.texts.reduce((total, text) => total + text.real, 0);
  const padCount = size * trace.longest - real;
  // A token, a pad, or a mean comes when its count first reaches it, and drops into place in LAND seconds.
  const cameAt = (from, duration, place, count) => from + duration * place / count;
  const into = (kind, from, duration, place, count) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, cameAt(from, duration, place, count), LAND) : 0));
  // The line under the vectors a mean takes: drawn out in the SWEEP before the mean comes, and faded once it is in place.
  const sweep = (kind, place) => {
    if (beatIndex !== indexOf_(kind)) return null;
    const at = cameAt(0.47, 2.7, place, size);
    const reach = ramp(local, at - SWEEP, SWEEP);
    const gone = ramp(local, at + LAND, FADE);
    return reach > 0 && gone < 1 ? { reach, gone } : null;
  };
  // A ring closes on a box `at` seconds into the step and fades from `goneAt`. The mask: the pads of each row that has
  // them. The query: the mean as shipped that it finds, and then the mean of the rule that it finds.
  const rings = [];
  const ring = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  if (beat.kind === 'mask') trace.texts.map((text, place) => [text, place]).filter(([text]) => text.real < trace.longest)
    .forEach(([text, place], k) => ring(padsBox(text, place), DIM, 2.3 + k * 0.15, 3.0 + k * 0.15));
  if (beat.kind === 'query') {
    const wrong = trace.texts.findIndex((text) => text.name === trace.shipped.closest);
    const right = trace.texts.findIndex((text) => text.name === trace.rule.closest);
    ring(meanBox(trace.texts[wrong].shown[0], ROWS.shipped, rowY(wrong)), RED, 1.65, 2.4);
    ring(meanBox(trace.texts[right].shown[1], ROWS.rule, rowY(right)), GREEN, 2.85, 3.5);
  }
  const motion = { rings,
    tokens: Array.from({ length: real }, (_, k) => into('tokens', 0.47, 2.71, k, real)),
    pads: Array.from({ length: padCount }, (_, k) => into('pads', 0.47, 2.71, k, padCount)),
    shipped: trace.texts.map((_, place) => into('shipped', 0.47, 2.7, place, size)),
    ruled: trace.texts.map((_, place) => into('rule', 0.47, 2.7, place, size)),
    sweeps: { shipped: trace.texts.map((_, place) => sweep('shipped', place)), rule: trace.texts.map((_, place) => sweep('rule', place)) },
    lines: { maskDigits: state('mask', 0.4, 0.5), maskLine: state('mask', 1.6, 0.5), queryLine: state('query', 0.4, 0.5), oldResult: state('query', 1.6, 0.5), newResult: state('query', 2.8, 0.5),
      practiceLine: state('practice', 0.4, 0.5), practiceResult: state('practice', 2.6, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    tokens: Math.ceil(state('tokens', 0.47, 2.71) * real),
    pads: Math.ceil(state('pads', 0.47, 2.71) * (size * trace.longest - real)),
    shipped: Math.ceil(state('shipped', 0.47, 2.7) * size),
    maskDigits: state('mask', 0.4, 0.5),
    maskLine: state('mask', 1.6, 0.5),
    ruled: Math.ceil(state('rule', 0.47, 2.7) * size),
    queryLine: state('query', 0.4, 0.5),
    oldResult: state('query', 1.6, 0.5),
    newResult: state('query', 2.8, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, red: RED };
const away = (value) => DROP * (1 - ease(value));
// How far a part has come into its place: a scene without motion is at rest, which is how every step ends.
const REST = { rings: [], tokens: [], pads: [], shipped: [], ruled: [], sweeps: { shipped: [], rule: [] }, lines: {} };
const got = (list, place) => (list[place] === undefined ? 1 : list[place]);

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const m = scene.motion || REST;
  const [asKept, product] = largest(trace.practice.shipped.rows, 1);
  const [asUnit, score] = largest(trace.practice.answer.rows, 2);
  label_(ctx, `the query finds "${trace.shipped.closest}" as shipped, and "${trace.rule.closest}" with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a batch is a table: every row is filled up with pads to the longest text, and the model writes a vector at a pad too', X_NOTE, 50, DIM);

  label_(ctx, 'text', X_NOTE, ROWS.head);
  label_(ctx, scene.pads > 0 ? 'the vectors of its row: tokens, then pads' : 'the vectors of its tokens', ROWS.cell, ROWS.head);
  if (scene.shipped > 0) label_(ctx, 'as shipped', ROWS.shipped - ROWS.boxLeft, ROWS.head);
  if (scene.ruled > 0) label_(ctx, 'the rule', ROWS.rule - ROWS.boxLeft, ROWS.head);
  // The texts. A real token comes in its turn, counted through the batch, and so does a pad, which is dim. Under
  // each vector stands its place in the mask, a 1 in green or a 0. The mean as shipped is red, with a red box,
  // where it is not the mean of the rule; the mean of the rule is green, with a green box.
  // A token, a pad, and a mean drop into place as they come; a text's name comes with its first token. Before a
  // mean comes, a line is drawn out under the vectors it takes, red under the whole row as shipped and green under
  // the real tokens with the rule; it fades once the mean is in place.
  let real = 0;
  let pads = 0;
  const swept = (line, color, sweep) => {
    if (!sweep) return;
    const [x, y, wide, high] = line;
    ctx.globalAlpha = 1 - sweep.gone;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(x, y, wide * (sweep.reach === 1 ? 1 : ease(sweep.reach)), high);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  trace.texts.forEach((text, place) => {
    const y = rowY(place);
    if (real < scene.tokens) label_(ctx, text.name, X_NOTE, y - away(got(m.tokens, real)), INK);
    text.row.forEach((vector, at) => {
      const keep = text.mask[at] === 1;
      const there = keep ? real < scene.tokens : pads < scene.pads;
      const lift = away(keep ? got(m.tokens, real) : got(m.pads, pads));
      if (keep) real += 1; else pads += 1;
      if (!there) return;
      label_(ctx, cell(vector), cellX(at), y - lift, keep ? INK : DIM);
      say(scene.maskDigits, keep ? '1' : '0', cellX(at), y + ROWS.mask - away(got(m.lines, 'maskDigits')), keep ? GREEN : DIM);
    });
    swept(sweepLine(text, place, text.row.length), RED, m.sweeps.shipped[place]);
    swept(sweepLine(text, place, text.real), GREEN, m.sweeps.rule[place]);
    if (place < scene.shipped) {
      const same = text.shipped.every((value, at) => value === text.rule[at]);
      const lift = away(got(m.shipped, place));
      label_(ctx, text.shown[0], ROWS.shipped, y - lift, same ? INK : RED);
      if (!same) bar(ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp - lift, ROWS.box, ROWS.box, RED);
    }
    if (place < scene.ruled) {
      const lift = away(got(m.ruled, place));
      label_(ctx, text.shown[1], ROWS.rule, y - lift, GREEN);
      bar(ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp - lift, ROWS.box, ROWS.box, GREEN);
    }
  });
  // The sentence about the mask, and the query: each rises into place.
  say(scene.maskLine, 'the mask has a 1 for each real token and a 0 for each pad: the rule takes the mean where it is 1', X_NOTE, LINES.mask + away(got(m.lines, 'maskLine')), GREEN);
  say(scene.queryLine, `the query has ${some(trace.query.tokens.length, 'token', 'tokens')} and is embedded alone, without pads: ${trace.query.shown}`, X_NOTE, LINES.query + away(got(m.lines, 'queryLine')), INK);

  // The practice variation, which drops in, and the three results, which rise in.
  say(scene.practiceLine, `practice: as kept the largest dot product is that of "${asKept}", ${product}`, X_NOTE, 342 - away(got(m.lines, 'practiceLine')), AMBER);
  say(scene.practiceLine, `practice: with a length of one it is that of "${asUnit}", ${score}`, X_NOTE, 364 - away(got(m.lines, 'practiceLine')), AMBER);
  say(scene.oldResult, `as shipped: the closest text is "${trace.shipped.closest}", cosine ${trace.shipped.text}; "${trace.rule.closest}" has ${trace.shipped.own}`, X_NOTE, 386 + away(got(m.lines, 'oldResult')), RED);
  say(scene.newResult, `with the rule: the closest text is "${trace.rule.closest}", cosine ${trace.rule.text}`, X_NOTE, 404 + away(got(m.lines, 'newResult')), GREEN);
  say(scene.practiceResult, 'practice: with a length of one the dot product is the cosine', X_NOTE, 422 + away(got(m.lines, 'practiceResult')), AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the mean of the whole row', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: the mean of the real tokens', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last: each closes in on its box from CLOSE_IN px out, then fades once it has made its point.
  ctx.lineWidth = 1.5;
  for (const item of m.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
