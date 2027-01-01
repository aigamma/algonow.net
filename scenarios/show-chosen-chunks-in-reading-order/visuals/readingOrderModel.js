// The lesson's animation, without a DOM: the same by_score, in_reading_order,
// and places as solution.py (and the with_gaps of the practice answer and of
// the practice file as shipped), run on the same chunks
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A chunk is [document, place in the document, score, text].
// by_score: what shipped, the k chunks with the highest score, best first. Equal scores keep their order.
export const byScore = (chunks, k) => [...chunks].sort((one, other) => other[2] - one[2]).slice(0, Math.max(0, k));

// in_reading_order: the same chunks, document by document: the document of the best chunk first, and inside a
// document in the order of the places.
export function inReadingOrder(chosen) {
  const first = new Map();
  chosen.forEach((chunk, place) => { if (!first.has(chunk[0])) first.set(chunk[0], place); });
  return [...chosen].sort((one, other) => first.get(one[0]) - first.get(other[0]) || one[1] - other[1]);
}

// places: the places of the chunks of one document, in the order of a listing.
export const places = (listing, document) => listing.filter((chunk) => chunk[0] === document).map((chunk) => chunk[1]);

// with_gaps, from the practice answer: the texts of a listing of [document, place, text], with the text of the gap
// between two chunks of the same document when a place between them is missing.
export function withGaps(listing, gap) {
  const lines = [];
  listing.forEach(([document, place, text], number) => {
    const before = number > 0 ? listing[number - 1] : null;
    if (before !== null && before[0] === document && place > before[1] + 1) lines.push(gap);
    lines.push(text);
  });
  return lines;
}
// with_gaps as the practice file ships: the texts of the listing, one after another.
export const withGapsShipped = (listing) => listing.map((chunk) => chunk[2]);

export function buildTrace(data) {
  const { question, chunks, k, practice } = data;
  const shipped = byScore(chunks, k);
  const ruled = inReadingOrder(shipped);
  const document = shipped[0][0];
  const lines = withGaps(practice.listing, practice.gap);
  return { question, k, chunks, shipped, ruled, document, stepsShipped: places(shipped, document), stepsRuled: places(ruled, document),
    practice: { lines, gaps: lines.filter((line) => line === practice.gap).length, shipped: withGapsShipped(practice.listing) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks with their scores,
// the ones that are chosen, the listing that shipped, the move into reading
// order, the listing of the rule, the two results, and the practice variation.
const DURATION = { pool: 4.4, chosen: 4.2, shipped: 4.6, move: 4.6, ruled: 4.2, totals: 4.2, practice: 4.4 };
const two = (value) => value.toFixed(2);
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join(''));
const documentsOf = (chunks) => [...new Set(chunks.map((chunk) => chunk[0]))];
// The first two places in a list of places between which a place is missing, or null.
export const firstGap = (steps) => { const at = steps.findIndex((step, index) => index > 0 && step > steps[index - 1] + 1); return at < 0 ? null : [steps[at - 1], steps[at]]; };
// The two lines of the results, each as its words before the order of the steps, that order, and its words after it.
const shippedWords = (trace) => [`as shipped: the steps of the ${trace.document} are read in the order `, trace.stepsShipped.join(', '), ', so the last step comes first'];
const ruleWords = (trace) => [`by the rule: the same ${trace.k} chunks, with the steps of the ${trace.document} in the order `, trace.stepsRuled.join(', '), ''];
// Whether the chunk at `index` of a listing stands before an earlier step of its document.
const isEarly = (listing, index) => listing.slice(index + 1).some((later) => later[0] === listing[index][0] && later[1] < listing[index][1]);
// The listing of the rule in the practice variation, as the drawing puts it: the line of each chunk once the lines of
// the gaps stand between them, and the lines of the gaps.
function practiceRows(trace) {
  const rows = [], gapRows = [];
  let gaps = 0;
  trace.ruled.forEach((chunk, index) => {
    while (index + gaps < trace.practice.lines.length && trace.practice.lines[index + gaps] !== chunk[3]) { gapRows.push(index + gaps); gaps += 1; }
    rows.push(index + gaps);
  });
  return { rows, gapRows };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { chunks, shipped, ruled, document, practice } = trace;
  const other = ruled.find((chunk) => chunk[0] !== document);
  push('pool', `${chunks.length} chunks of ${documentsOf(chunks).length} pages, in the order in which they stand there. Each has a score for the question: ${trace.question}.`);
  push('chosen', `The ${trace.k} chunks with the highest score are chosen: ${listOf(shipped.map((chunk) => two(chunk[2])))}.`);
  push('shipped', `As shipped, they go into the prompt best first. The steps of the ${document} are read in the order ${trace.stepsShipped.join(', ')}: the last step comes first.`);
  push('move', `By the rule, the chunks of one document stand in the order of their places, and the document of the best chunk comes first.`);
  push('ruled', `The same ${trace.k} chunks, in reading order: the steps of the ${document} are read in the order ${trace.stepsRuled.join(', ')}, and the chunk of the ${other[0]} page follows.`);
  push('totals', `Chosen by score, shown in reading order: no chunk is added and none is lost. The order of the steps was ${trace.stepsShipped.join(', ')}, and it is ${trace.stepsRuled.join(', ')}.`);
  const [before, after] = firstGap(trace.stepsRuled);
  push('practice', `Practice variation: place ${before + 1} of the ${document} was not chosen. A line that says so stands between places ${before} and ${after}: gaps marked: ${practice.gaps}.`);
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
  // Rings close where the captions point: in white around the question once every chunk of the pages stands; in white
  // around the score of each chosen chunk, best first, once the others have turned grey; around the place of each chunk
  // of the first document in the listing that shipped, in the order in which it is read there, in red where an earlier
  // step comes after it and in white where none does, once those places are marked; in green around the places of that
  // document in the listing of the rule, in order, once they are green, and then in white around the document of the
  // first chunk of another page, which follows them; in red around the order of the steps in the line as shipped and in
  // green around the order in the line of the rule; and, in the practice variation, in amber around the line of the gap
  // and then in white around the places on either side of it. The rings of one kind start within a fixed window, so
  // that every ring is gone before its step ends. A ring names its text, where its line begins, and the words before
  // it in that line, and the drawing sizes it.
  const [rings, ring] = ringsFor(beat.kind, local);
  const around = (text, x, y, before = '') => ({ text: String(text), x, y, before });
  const inTurn = (list, of, from, spread, each) => list.forEach((item, order) => ring(...each(item), of, from + (spread * order) / Math.max(1, list.length - 1)));
  const ofDocument = (listing) => listing.flatMap((chunk, index) => (chunk[0] === trace.document ? [index] : []));
  ring(around(trace.question, X_RIGHT, poolY(0)), INK, 'pool', 3.5);
  inTurn(trace.shipped, 'chosen', 1.5, 0.9, (chunk) => [around(two(chunk[2]), X_LEFT + AT_SCORE, poolY(trace.chunks.indexOf(chunk))), INK]);
  inTurn(ofDocument(trace.shipped), 'shipped', 3.0, 0.6, (index) => [around(trace.shipped[index][1], X_LEFT + AT_PLACE, listY(index)), isEarly(trace.shipped, index) ? RED : INK]);
  inTurn(ofDocument(trace.ruled), 'ruled', 1.2, 0.6, (index) => [around(trace.ruled[index][1], X_RIGHT + AT_PLACE, listY(index)), GREEN]);
  const follows = trace.ruled.findIndex((chunk) => chunk[0] !== trace.document);
  if (follows >= 0) ring(around(trace.ruled[follows][0], X_RIGHT, listY(follows)), INK, 'ruled', 2.4);
  const [shippedBefore, shippedOrder] = shippedWords(trace), [ruleBefore, ruleOrder] = ruleWords(trace);
  ring(around(shippedOrder, X_LEFT, 386, shippedBefore), RED, 'totals', 2.3);
  ring(around(ruleOrder, X_LEFT, 404, ruleBefore), GREEN, 'totals', 2.9);
  const { rows, gapRows } = practiceRows(trace), gap = firstGap(trace.stepsRuled);
  if (gapRows.length > 0) ring(around(trace.practice.lines[gapRows[0]], X_RIGHT + AT_TEXT, listY(gapRows[0])), AMBER, 'practice', 2.1);
  if (gap) inTurn(gap, 'practice', 2.6, 0.3, (place) => [around(place, X_RIGHT + AT_PLACE, listY(rows[trace.ruled.findIndex((chunk) => chunk[0] === trace.document && chunk[1] === place)])), INK]);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many chunks of the pages are shown so far, from the top.
    pool: state('pool', 0.4, 3.0) * trace.chunks.length,
    // The chunks that are not chosen fade.
    picked: state('chosen', 0.5, 0.8),
    // How many chunks stand in the listing that shipped so far, best first.
    listed: state('shipped', 0.4, 2.0) * trace.k,
    wrong: state('shipped', 2.8, 0.6),
    // How many chunks have moved into the listing of the rule so far, one after another.
    moved: state('move', 0.4, 3.6) * trace.k,
    right: state('ruled', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    gap: state('practice', 0.6, 0.6),
    practiceLine: state('practice', 1.4, 0.5),
    // In motion the parts above come as they fade in, and the rings close.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', FAINT = '#6f7b98';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LEFT = 28, X_RIGHT = 470, AT_PLACE = 56, AT_SCORE = 78, AT_TEXT = 120, LINE = 18;
// The chunks of the pages stand at the top, and the two listings under them, side by side.
export const POOL_TOP = 102, LIST_TOP = 268;
export const poolY = (index) => POOL_TOP + index * LINE;
export const listY = (index) => LIST_TOP + index * LINE;

// A text's width: measured by the canvas where it can measure, and at 0.6 em of its 10.5 px a character where it
// cannot.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? text.length * CHAR;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One chunk as a line: its document, its place, its score, and what it says.
function card(ctx, chunk, x, y, color, placeColor = color) {
  label(ctx, chunk[0], x, y, color);
  label(ctx, String(chunk[1]), x + AT_PLACE, y, placeColor);
  label(ctx, two(chunk[2]), x + AT_SCORE, y, color);
  label(ctx, chunk[3], x + AT_TEXT, y, color);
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
  // In motion a part that fades in rises DROP px into its place as it does, a chunk moves with an ease, and the chunks
  // after a gap move down with an ease; at rest a part fades in where it stands, and a chunk moves at an even pace.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0);
  const rise = (alpha, text, x, y, color, size, align) => say(alpha, text, x, y + lift(alpha), color, size, align);
  const { trace } = scene;
  const { chunks, shipped, ruled, document } = trace;
  label(ctx, 'the score decides which chunks go into the prompt, and the document decides in which order', X_LEFT, 30, INK, 13);
  label(ctx, 'a line is one chunk: its document, its place in the document, its score for the question, and what it says', X_LEFT, 50, DIM);
  label(ctx, 'the chunks of the pages, as they stand there', X_LEFT, 82, DIM);
  label(ctx, 'the question', X_RIGHT, 82, DIM);
  label(ctx, trace.question, X_RIGHT, poolY(0), INK);

  // The chunks of the pages. Once the best are chosen, the others fade.
  const chosen = new Set(shipped.map((chunk) => `${chunk[0]} ${chunk[1]}`));
  chunks.forEach((chunk, index) => {
    const appear = clamp01(scene.pool - index);
    if (appear <= 0) return;
    const kept = chosen.has(`${chunk[0]} ${chunk[1]}`);
    ctx.globalAlpha = appear;
    card(ctx, chunk, X_LEFT, poolY(index) + lift(appear), kept || scene.picked < 0.5 ? INK : FAINT);
    ctx.globalAlpha = 1;
  });
  rise(scene.picked, `chosen: the ${trace.k} highest scores`, X_RIGHT, poolY(2), INK);
  rise(scene.picked, `left out: ${chunks.length - trace.k} chunks, in grey`, X_RIGHT, poolY(3), DIM);

  // As shipped: the chosen chunks, best first. A place is red when an earlier step of its document comes after it.
  rise(clamp01(scene.listed), 'as shipped, best first', X_LEFT, LIST_TOP - 20, RED);
  shipped.forEach((chunk, index) => {
    const appear = clamp01(scene.listed - index);
    if (appear <= 0) return;
    const early = isEarly(shipped, index);
    ctx.globalAlpha = appear;
    card(ctx, chunk, X_LEFT, listY(index) + lift(appear), INK, early && scene.wrong > 0 ? RED : INK);
    ctx.globalAlpha = 1;
  });

  // By the rule: the same chunks, moved one after another to their place in reading order. In the practice
  // variation a line of its own stands where a place is missing, and the chunks after it move down by one line.
  rise(clamp01(scene.moved), 'by the rule, in reading order', X_RIGHT, LIST_TOP - 20, GREEN);
  // The lines of the practice answer say where a gap stands: a line that is not the text of the next chunk.
  let gaps = 0;
  ruled.forEach((chunk, index) => {
    const move = clamp01(scene.moved - index);
    if (move <= 0) return;
    while (index + gaps < trace.practice.lines.length && trace.practice.lines[index + gaps] !== chunk[3]) {
      rise(scene.gap, trace.practice.lines[index + gaps], X_RIGHT + AT_TEXT, listY(index + gaps), AMBER);
      gaps += 1;
    }
    const from = shipped.indexOf(chunk), travel = m ? ease(move) : move;
    const y = listY(from) + (listY(index) - listY(from)) * travel + gaps * LINE * (m ? ease(scene.gap) : scene.gap);
    card(ctx, chunk, X_LEFT + (X_RIGHT - X_LEFT) * travel, y, INK, move >= 1 && scene.right > 0 && chunk[0] === document ? GREEN : INK);
  });

  const { practice } = trace;
  rise(scene.shippedLine, shippedWords(trace).join(''), X_LEFT, 386, RED);
  rise(scene.ruleLine, ruleWords(trace).join(''), X_LEFT, 404, GREEN);
  rise(scene.practiceLine, `practice: place ${firstGap(trace.stepsRuled)[0] + 1} of the ${document} was not chosen, and a line in the prompt says so: gaps marked: ${practice.gaps}`, X_LEFT, 422, AMBER);

  // The key.
  let x = X_LEFT;
  label(ctx, String(trace.stepsShipped[0]), x + 4, 451, RED);
  label(ctx, 'a step that stands before an earlier step', x + 20, 451);
  x += 310;
  label(ctx, String(trace.stepsRuled[0]), x + 4, 451, GREEN);
  label(ctx, 'the steps of a document, in order', x + 20, 451);
  x += 260;
  label(ctx, 'amber: a place is missing here (practice)', x, 451, AMBER);
  ctx.globalAlpha = 1;
  // The rings of the scene, over everything: 3 px around its text, from 11 px over the foot of the text to 3 px under
  // it, starting where the words before it in its line end.
  if (m) {
    ctx.font = `10.5px ${MONO}`;
    drawRings(ctx, m.rings, (each) => [each.x + widthOf(ctx, each.before) - 3, each.y - 11, widthOf(ctx, each.text) + 6, 14]);
  }
}
