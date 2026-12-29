// The lesson's animation, without a DOM: the same words, cheap, slow, best,
// and rerank as solution.py (and the first_stage_recall of the practice
// answer), run on the same chunks and queries (python/fixtures/chunks.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a row, a score or a place rises into its place in COME seconds.
export const COME = 0.4;

const MARKS = '.,:;?!()';

// words: the words of a text in small letters, without the marks around them.
export function words(text) {
  const out = [];
  for (let word of text.toLowerCase().split(/[ \t\n\r\v\f]+/)) {
    while (word !== '' && MARKS.includes(word[0])) word = word.slice(1);
    while (word !== '' && MARKS.includes(word[word.length - 1])) word = word.slice(0, -1);
    if (word !== '') out.push(word);
  }
  return out;
}

// cheap: the fast scorer, how many words of the query the chunk holds.
export const cheapOf = (texts) => (query, chunk) => {
  const chunkWords = words(texts[chunk]);
  return words(query).filter((word) => chunkWords.includes(word)).length;
};

// slow: the slow scorer, a stand-in that looks its answer up.
export const slowOf = (table, floor) => (query, chunk) => (Object.hasOwn(table[query], chunk) ? table[query][chunk] : floor);

// best: the `count` ids that a scorer rates highest, the best first; ids with one score stay in the order they came in.
export function best(query, ids, score, count) {
  return ids.map((one, position) => [one, score(query, one), position])
    .sort((one, other) => other[1] - one[1] || one[2] - other[2])
    .slice(0, count)
    .map(([one]) => one);
}

// rerank: the best `keep` chunks of the second scorer among the best `wide` of the first, and how many chunks the second scorer read.
export function rerank(query, ids, wide, keep, first, second) {
  const candidates = best(query, ids, first, wide);
  return [best(query, candidates, second, keep), candidates.length];
}

const place = (ids, chunk) => (ids.includes(chunk) ? ids.indexOf(chunk) + 1 : null);

export function buildTrace(data) {
  const { keep, wide, floor, chunks, queries, slow: table } = data;
  const texts = Object.fromEntries(chunks);
  const ids = chunks.map(([chunk]) => chunk);
  const cheap = cheapOf(texts);
  const slow = slowOf(table, floor);
  const rows = queries.map(([query, answer]) => {
    const order = best(query, ids, cheap, ids.length);
    const shipped = best(query, ids, cheap, keep);
    const candidates = best(query, ids, cheap, wide);
    const [kept, reads] = rerank(query, ids, wide, keep, cheap, slow);
    return { query, answer, order, fast: order.map((chunk) => cheap(query, chunk)), shipped, slow: candidates.map((chunk) => slow(query, chunk)), kept, reads,
      fastPlace: place(order, answer), shippedPlace: place(shipped, answer), keptPlace: place(kept, answer) };
  });
  const widths = [keep, wide, ids.length].map((width) => {
    const results = queries.map(([query]) => rerank(query, ids, width, keep, cheap, slow));
    return { wide: width, hits: queries.filter(([, answer], index) => results[index][0].includes(answer)).length, reads: results.reduce((sum, [, reads]) => sum + reads, 0),
      passed: queries.filter(([query, answer]) => best(query, ids, cheap, width).includes(answer)).length / queries.length };
  });
  return { keep, wide, texts, queries: rows, widths };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks in the order of the
// fast scorer, what shipped, the wider set, the slow scores, what is kept,
// the totals, and the practice variation.
const DURATION = { intro: 4.6, shipped: 4.2, wide: 4.4, slow: 4.4, kept: 4.4, totals: 4.6, practice: 4.4 };
export const SHOWN = 1;                // the query that the figure follows

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const row = trace.queries[SHOWN];
  const total = row.order.length;
  const [narrow, usual, all] = trace.widths;
  const answerScore = row.slow[row.fastPlace - 1];
  const lost = trace.queries.find((other) => other.keptPlace === null);
  push('intro', `${total} chunks in the order of the fast scorer, which counts shared words. The answer, ${row.answer}, shares ${row.fast[row.fastPlace - 1]} word with the query and stands in place ${row.fastPlace}.`);
  push('shipped', `As shipped the best ${trace.keep} go to the model. The answer is not among them.`);
  push('wide', `The slow scorer cannot read ${total} chunks for every query. It reads the best ${trace.wide} of the fast scorer, and the answer is one of them.`);
  push('slow', `The slow scorer rates ${row.answer} at ${answerScore.toFixed(2)}, the highest of the ${trace.wide}.`);
  push('kept', `Its best ${trace.keep} are kept: ${row.kept[0]} first, then ${row.kept.slice(1, -1).join(', ')}, and ${row.kept[row.kept.length - 1]}.`);
  push('totals', `Over the ${trace.queries.length} queries: ${narrow.hits} answers among the five as shipped, and ${usual.hits} after the rerank. The answer to "${lost.query}" stands in place ${lost.fastPlace} and is never read.`);
  push('practice', `Practice variation: the share of the answers that the first stage passes on. It is ${Math.round(100 * narrow.passed)}%, ${Math.round(100 * usual.passed)}%, and ${Math.round(100 * all.passed)}% at widths of ${narrow.wide}, ${usual.wide}, and ${all.wide}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption. The motion on the way
// there: how far each row, each slow score and each kept place has risen, each from the moment it starts to fade
// in; a red ring on the answer when the cut as shipped leaves it out, a white one as the wider cut takes it in (the
// timeline asks for an answer that the slow scorer reads), and a green one on the highest slow score once every
// score is in.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const row = trace.queries[SHOWN];
  const each = (kind, from, span, length) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, COME));
  const [rings, ring] = ringsFor(beat.kind, local);
  const band = [X_PLACE - 6, rowY(row.fastPlace - 1), X_END - X_PLACE + 6, ROW - 1];
  if (row.shippedPlace === null) ring({ box: band }, RED, 'shipped', 1.2);
  ring({ box: band }, INK, 'wide', 1.2);
  ring({ box: [X_SLOW - 4, rowY(row.order.indexOf(row.kept[0])) + 1, 34, ROW - 2] }, GREEN, 'slow', 2.6);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, keep: trace.keep, wide: trace.wide, texts: trace.texts, row, queries: trace.queries, widths: trace.widths,
    listed: state('intro', 0.4, 2.2) * row.order.length,
    shippedCut: state('shipped', 0.5, 0.7),
    wideCut: state('wide', 0.5, 0.7),
    slowRows: state('slow', 0.5, 1.8) * row.slow.length,
    keptRows: state('kept', 0.5, 1.8) * row.kept.length,
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    motion: { rings, listed: each('intro', 0.4, 2.2, row.order.length), slow: each('slow', 0.5, 1.8, row.slow.length), kept: each('kept', 0.5, 1.8, row.kept.length) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_PLACE = 28, X_ID = 62, X_TEXT = 100, X_FAST = 548, X_SLOW = 598, X_KEPT = 650, X_NOTE = 716, X_END = 706, ROW_TOP = 78, ROW = 17;
export const rowY = (place) => ROW_TOP + place * ROW;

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
  // In motion a text rises DROP px into its place as it comes (by how far it has risen, `rise`, which is how far it
  // has faded in unless it is given); without motion it stands in its place.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left', rise = alpha) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(rise) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const row = scene.row;
  label(ctx, 'one query, sixteen chunks: what the fast scorer orders, and what the slow scorer reads', X_PLACE, 30, INK, 13);
  label(ctx, `the query: ${row.query}`, X_PLACE, 50, INK);
  label(ctx, 'place', X_PLACE, 68, DIM, 9);
  label(ctx, 'chunk', X_ID, 68, DIM, 9);
  label(ctx, 'fast', X_FAST, 68, DIM, 9);
  if (scene.slowRows > 0) say(got(m?.slow, 0), 'slow', X_SLOW, 68, DIM, 9);
  if (scene.keptRows > 0) say(got(m?.kept, 0), 'kept', X_KEPT, 68, DIM, 9);

  row.order.forEach((chunk, position) => {
    const appear = clamp01(scene.listed - position);
    if (appear <= 0) return;
    const y = rowY(position) + (m ? away(got(m.listed, position)) : 0);
    const isAnswer = chunk === row.answer;
    ctx.globalAlpha = appear;
    // The chunk that answers the query stands on a band.
    if (isAnswer) {
      ctx.fillStyle = BAND;
      ctx.fillRect(X_PLACE - 6, y, X_END - X_PLACE + 6, ROW - 1);
    }
    label(ctx, `${position + 1}`, X_PLACE, y + 12, DIM);
    label(ctx, chunk, X_ID, y + 12, isAnswer ? INK : DIM);
    label(ctx, scene.texts[chunk], X_TEXT, y + 12, isAnswer ? INK : DIM, 9);
    label(ctx, `${row.fast[position]}`, X_FAST, y + 12, isAnswer ? INK : DIM);
    ctx.globalAlpha = 1;
    if (position < row.slow.length) say(clamp01(scene.slowRows - position), row.slow[position].toFixed(2), X_SLOW, y + 12, isAnswer ? INK : DIM, 10.5, 'left', got(m?.slow, position));
    const keptAt = row.kept.indexOf(chunk);
    if (keptAt >= 0) say(clamp01(scene.keptRows - keptAt), `place ${keptAt + 1}`, X_KEPT, y + 12, GREEN, 10.5, 'left', got(m?.kept, keptAt));
  });

  // A cut: the chunks above its line go on. In motion the line grows from the left and its name rises in.
  const cut = (alpha, y, color, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(X_PLACE - 6, y - 1, (X_END - X_PLACE + 6) * (m ? ease(alpha) : 1), 1);
    label(ctx, text, X_NOTE, y + 2 + (m ? away(alpha) : 0), color, 9);
    ctx.globalAlpha = 1;
  };
  // The cut as shipped: the chunks above this line went to the model. The cut for the slow scorer: it reads the
  // chunks above this line.
  cut(scene.shippedCut, rowY(scene.keep), RED, `as shipped: the best ${scene.keep}`);
  cut(scene.wideCut, rowY(scene.wide), INK, `the slow scorer reads ${scene.wide}`);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  const [narrow, usual, all] = scene.widths;
  const total = scene.queries.length;
  say(scene.shippedLine, `as shipped: the answers of ${narrow.hits} of ${total} queries are among the five`, X_PLACE, 372, RED);
  say(scene.ruleLine, `reranked from ${usual.wide}: ${usual.hits} of ${total}, with ${usual.reads} reads of the slow scorer; from all ${all.wide}: ${all.hits} of ${total}, with ${all.reads} reads`, X_PLACE, 390, GREEN);
  say(scene.practiceLine, `practice: the first stage passes on ${Math.round(narrow.passed * total)}, ${Math.round(usual.passed * total)}, and ${Math.round(all.passed * total)} of the ${total} answers at widths of ${narrow.wide}, ${usual.wide}, and ${all.wide}`, X_PLACE, 408, AMBER);

  // The key.
  let x = X_PLACE;
  ctx.fillStyle = BAND; ctx.fillRect(x, 440, 26, 14);
  label(ctx, 'the chunk that answers the query', x + 34, 451);
  x += 280;
  ctx.fillStyle = RED; ctx.fillRect(x, 447, 26, 1);
  label(ctx, 'the cut as shipped', x + 34, 451);
  x += 190;
  ctx.fillStyle = INK; ctx.fillRect(x, 447, 26, 1);
  label(ctx, 'the cut for the slow scorer', x + 34, 451);
  ctx.globalAlpha = 1;
}
