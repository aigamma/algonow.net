// The lesson's animation, without a DOM: the same ranking_pairs as
// solution.py (and the practice answer's hardest_pairs), run on the same
// eight scored passages (python/fixtures/scores.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);
const byScore = (passages) => [...passages].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0)));

// ranking_pairs from solution.py: every pair once, the better passage first, kept when the margin is large enough.
export function rankingPairs(scores, minMargin) {
  if (minMargin < 0) throw new Error('min_margin must not be negative');
  const pairs = [];
  for (const [query, passages] of Object.entries(scores)) {
    const ranked = byScore(passages);
    for (let first = 0; first < ranked.length; first += 1) {
      for (let second = first + 1; second < ranked.length; second += 1) {
        const margin = Number((ranked[first][1] - ranked[second][1]).toFixed(6));      // 0.5 - 0.4 is 0.09999999999999998 without this
        if (margin >= minMargin) pairs.push([query, ranked[first][0], ranked[second][0], margin]);
      }
    }
  }
  return pairs;
}

// hardest_pairs from practice_answer.py: at most perQuery pairs for each query, the smallest margins first.
export function hardestPairs(scores, minMargin, perQuery) {
  if (perQuery < 1) throw new Error('per_query must be at least 1');
  const chosen = [];
  for (const [query, passages] of Object.entries(scores)) {
    const pairs = rankingPairs({ [query]: passages }, minMargin);
    pairs.sort((a, b) => a[3] - b[3]);              // stable: equal margins keep their order
    chosen.push(...pairs.slice(0, perQuery));
  }
  return chosen;
}

const sameAs = (pair) => (other) => other[0] === pair[0] && other[1] === pair[1] && other[2] === pair[2];

export function buildTrace(data) {
  const { scores, minMargin, wobble, perQuery } = data;
  const everyPair = rankingPairs(scores, 0);
  const kept = rankingPairs(scores, minMargin);
  const hardest = hardestPairs(scores, minMargin, perQuery);
  const countOf = (pairs, query) => pairs.filter((pair) => pair[0] === query).length;
  return {
    minMargin,
    wobble,
    queries: Object.entries(scores).map(([query, passages]) => ({ query, ranked: byScore(passages), pairs: countOf(everyPair, query), kept: countOf(kept, query), hardest: countOf(hardest, query) })),
    pairs: everyPair.map((pair) => ({ query: pair[0], better: pair[1], worse: pair[2], margin: pair[3], kept: kept.some(sameAs(pair)), shaky: pair[3] < 2 * wobble, hardest: hardest.some(sameAs(pair)) })),
    practice: { perQuery, pairs: hardest },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The ranked passages, every
// pair, what shipped, the pairs inside the wobble, the margin, who supplies
// the pairs, and the practice variation.
const DURATION = { intro: 3.4, pairs: 4.6, shipped: 3.2, noise: 3.8, margin: 3.8, balance: 3.2, practice: 3.6 };
const CELL_AT = 0.4;            // inside the pairs beat: the first pair
const CELL_STEP = 0.28;

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { queries, pairs } = trace;
  const [first] = queries;
  const shaky = pairs.filter((pair) => pair.shaky);
  const kept = pairs.filter((pair) => pair.kept);
  const each = (key) => listed(queries.map((entry) => `${entry[key]} for ${entry.query}`));
  push('intro', `${queries.length} queries. For each one the teacher scored some passages: ${listed(queries.map((entry) => `${entry.ranked.length} for ${entry.query}`))}. Sorted by score, the best passage of ${first.query} is ${first.ranked[0][0]} with ${f2(first.ranked[0][1])}.`);
  push('pairs', `Take every pair of passages of a query once, the better one first, and write down how far apart their scores are. That is ${each('pairs')}.`);
  push('shipped', `What shipped trained the student on all ${pairs.length} pairs.`);
  push('noise', `But the teacher's scores move by up to ${f2(trace.wobble)} between two runs. Two scores closer than ${f2(2 * trace.wobble)} can swap, and ${shaky.length} pairs are that close: ${listed(shaky.map((pair) => f2(pair.margin)))} apart.`);
  push('margin', `Keep a pair only when its scores differ by at least ${f2(trace.minMargin)}. ${kept.length} pairs are kept, and the ${pairs.length - kept.length} that could swap are left out.`);
  push('balance', `${first.query} still supplies ${first.kept} of the ${kept.length} pairs, because it has more passages. The margin does not change that.`);
  push('practice', `Practice variation: keep at most ${trace.practice.perQuery} pairs for each query, the ones with the smallest margins that pass. That leaves ${each('hardest')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: which pairs are written down, how
// each is marked, which summary lines are written, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const written = beatIndex > indexOf('pairs') ? trace.pairs.length
    : (beatIndex === indexOf('pairs') && local >= CELL_AT ? Math.min(trace.pairs.length, Math.floor((local - CELL_AT) / CELL_STEP) + 1) : 0);
  const decided = state('margin', 0.5, 0.5);
  const shipped = state('shipped', 0.5, 0.5) * (1 - decided);
  const shaky = state('noise', 0.6, 0.5);
  const practice = finished ? 1 : state('practice', 0.6, 0.5);
  const cells = trace.pairs.map((pair, index) => {
    const ranked = trace.queries.find((entry) => entry.query === pair.query).ranked.map(([name]) => name);
    return { ...pair, row: ranked.indexOf(pair.better), column: ranked.indexOf(pair.worse) - 1, shown: index < written,
      shippedMark: shipped, shakyMark: pair.shaky ? shaky : 0, decided, practiceMark: pair.hardest ? practice : 0 };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, minMargin: trace.minMargin, wobble: trace.wobble,
    queries: trace.queries.map((entry) => ({ ...entry, shown: state('intro', 0.4, 0.5) })), cells, written,
    lines: { pairs: state('pairs', DURATION.pairs - 0.6, 0.4), shipped: state('shipped', 1.2, 0.4), noise: state('noise', 1.4, 0.4),
      margin: state('margin', 1.4, 0.4), balance: state('balance', 0.5, 0.5), practice },
    perQuery: trace.practice.perQuery, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const GRID_Y = 118, CELL_W = 62, CELL_H = 34, PITCH_X = 68, PITCH_Y = 40;
const GRID_X = [118, 590];              // the left edge of each query's grid

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawQuery(ctx, entry, x) {
  if (entry.shown <= 0) return;
  ctx.globalAlpha = entry.shown;
  label(ctx, `${entry.query}: ${entry.ranked.length} passages, best first`, x - 90, GRID_Y - 48, INK, 12);
  label(ctx, 'better', x - 90, GRID_Y - 12);
  label(ctx, 'worse', x - 44, GRID_Y - 26);
  entry.ranked.slice(0, -1).forEach(([name, score], row) => {
    label(ctx, name, x - 90, GRID_Y + row * PITCH_Y + 21, INK, 12);
    label(ctx, f2(score), x - 10, GRID_Y + row * PITCH_Y + 21, DIM, 10.5, 'right');
  });
  entry.ranked.slice(1).forEach(([name, score], column) => {
    label(ctx, name, x + column * PITCH_X + CELL_W / 2, GRID_Y - 26, INK, 12, 'center');
    label(ctx, f2(score), x + column * PITCH_X + CELL_W / 2, GRID_Y - 10, DIM, 10.5, 'center');
  });
  ctx.globalAlpha = 1;
}

function drawCell(ctx, cell, x0) {
  if (!cell.shown) return;
  const x = x0 + cell.column * PITCH_X;
  const y = GRID_Y + cell.row * PITCH_Y;
  const out = !cell.kept ? cell.decided : 0;              // left out by the margin
  ctx.globalAlpha = 1 - 0.3 * out;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, CELL_W, CELL_H);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
  label(ctx, f2(cell.margin), x + CELL_W / 2, y + 22, cell.shakyMark > 0.5 ? RED : INK, 12, 'center');
  ctx.globalAlpha = 1;
  const outline = (alpha, color, inset) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + inset + 0.5, y + inset + 0.5, CELL_W - 2 * inset - 1, CELL_H - 2 * inset - 1);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  };
  outline(cell.shippedMark, AMBER, 0);
  outline(cell.shakyMark * (1 - cell.decided), RED, 3);
  outline(cell.kept ? cell.decided : 0, GREEN, 0);
  if (out > 0) {                                          // struck out
    ctx.globalAlpha = out;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 8, y + CELL_H - 8); ctx.lineTo(x + CELL_W - 8, y + 8); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  if (cell.practiceMark > 0) {                            // one of the hardest pairs of its query
    ctx.globalAlpha = cell.practiceMark;
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(x + CELL_W - 9, y + 9, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'every pair once, the better passage first, and only where the teacher is sure', LEFT, 36, INK, 13);
  scene.queries.forEach((entry, index) => drawQuery(ctx, entry, GRID_X[index]));
  const order = scene.queries.map((entry) => entry.query);
  for (const cell of scene.cells) drawCell(ctx, cell, GRID_X[order.indexOf(cell.query)]);

  const say = (alpha, text, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, LEFT, y, color);
    ctx.globalAlpha = 1;
  };
  const { lines, queries, cells } = scene;
  const each = (key) => queries.map((entry) => `${entry[key]} for ${entry.query}`).join(', ');
  const kept = cells.filter((cell) => cell.kept).length;
  const shaky = cells.filter((cell) => cell.shaky).length;
  say(lines.pairs, `every pair once, with the gap between the two scores: ${each('pairs')}`, 308, INK);
  say(lines.shipped, `what shipped trained on all ${cells.length}`, 328, AMBER);
  say(lines.noise, `a score moves by up to ${f2(scene.wobble)} between runs, so ${shaky} pairs under ${f2(2 * scene.wobble)} can come out the other way round`, 348, RED);
  say(lines.margin, `with a margin of at least ${f2(scene.minMargin)}: ${kept} kept, ${cells.length - kept} left out`, 368, GREEN);
  say(lines.balance, `kept pairs: ${each('kept')}`, 388, GREEN);
  say(lines.practice, `practice: at most ${scene.perQuery} for each query, the smallest margins that pass: ${each('hardest')}`, 408, AMBER);

  // The key.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = AMBER; ctx.strokeRect(LEFT + 0.5, 432.5, 17, 12);
  ctx.strokeStyle = GREEN; ctx.strokeRect(300.5, 432.5, 17, 12);
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 456.5, 17, 12);
  ctx.lineWidth = 1;
  ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(309, 462, 3.5, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'used by what shipped', LEFT + 26, 443);
  label(ctx, 'kept: at least the margin apart', 326, 443);
  label(ctx, 'close enough to swap on another run', LEFT + 26, 467);
  label(ctx, 'practice: one of the hardest pairs of its query', 326, 467);
  ctx.globalAlpha = 1;
}
