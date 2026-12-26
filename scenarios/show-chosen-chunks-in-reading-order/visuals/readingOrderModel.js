// The lesson's animation, without a DOM: the same by_score, in_reading_order,
// and places as solution.py (and the with_gaps of the practice answer and of
// the practice file as shipped), run on the same chunks
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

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
    card(ctx, chunk, X_LEFT, poolY(index), kept || scene.picked < 0.5 ? INK : FAINT);
    ctx.globalAlpha = 1;
  });
  say(scene.picked, `chosen: the ${trace.k} highest scores`, X_RIGHT, poolY(2), INK);
  say(scene.picked, `left out: ${chunks.length - trace.k} chunks, in grey`, X_RIGHT, poolY(3), DIM);

  // As shipped: the chosen chunks, best first. A place is red when an earlier step of its document comes after it.
  say(clamp01(scene.listed), 'as shipped, best first', X_LEFT, LIST_TOP - 20, RED);
  shipped.forEach((chunk, index) => {
    const appear = clamp01(scene.listed - index);
    if (appear <= 0) return;
    const early = shipped.slice(index + 1).some((later) => later[0] === chunk[0] && later[1] < chunk[1]);
    ctx.globalAlpha = appear;
    card(ctx, chunk, X_LEFT, listY(index), INK, early && scene.wrong > 0 ? RED : INK);
    ctx.globalAlpha = 1;
  });

  // By the rule: the same chunks, moved one after another to their place in reading order. In the practice
  // variation a line of its own stands where a place is missing, and the chunks after it move down by one line.
  say(clamp01(scene.moved), 'by the rule, in reading order', X_RIGHT, LIST_TOP - 20, GREEN);
  // The lines of the practice answer say where a gap stands: a line that is not the text of the next chunk.
  let gaps = 0;
  ruled.forEach((chunk, index) => {
    const move = clamp01(scene.moved - index);
    if (move <= 0) return;
    while (index + gaps < trace.practice.lines.length && trace.practice.lines[index + gaps] !== chunk[3]) {
      say(scene.gap, trace.practice.lines[index + gaps], X_RIGHT + AT_TEXT, listY(index + gaps), AMBER);
      gaps += 1;
    }
    const from = shipped.indexOf(chunk);
    const y = listY(from) + (listY(index) - listY(from)) * move + gaps * LINE * scene.gap;
    card(ctx, chunk, X_LEFT + (X_RIGHT - X_LEFT) * move, y, INK, move >= 1 && scene.right > 0 && chunk[0] === document ? GREEN : INK);
  });

  const { practice } = trace;
  say(scene.shippedLine, `as shipped: the steps of the ${document} are read in the order ${trace.stepsShipped.join(', ')}, so the last step comes first`, X_LEFT, 386, RED);
  say(scene.ruleLine, `by the rule: the same ${trace.k} chunks, with the steps of the ${document} in the order ${trace.stepsRuled.join(', ')}`, X_LEFT, 404, GREEN);
  say(scene.practiceLine, `practice: place ${firstGap(trace.stepsRuled)[0] + 1} of the ${document} was not chosen, and a line in the prompt says so: gaps marked: ${practice.gaps}`, X_LEFT, 422, AMBER);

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
}
