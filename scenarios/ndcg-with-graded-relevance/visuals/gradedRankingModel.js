// The lesson's animation, without a DOM: the same gain, dcg, ndcg, and
// reciprocal_rank as solution.py (and the practice answer's
// ndcg_judged_only), run on the same queries (python/fixtures/queries.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// gain from solution.py: what a result is worth, 0, 1, or 3 for a grade of 0, 1, or 2.
export const gain = (grade) => 2 ** grade - 1;

// dcg from solution.py: the gains, each divided by a discount that grows with its rank, added up.
export function dcg(grades) {
  let total = 0;
  grades.forEach((grade, index) => { total += gain(grade) / Math.log2(index + 2); });
  return total;
}

// ndcg from solution.py: how close the first k results come to the best possible first k.
export function ndcg(ranking, judged, k) {
  if (k < 1) throw new RangeError('k must be at least 1');
  const best = dcg(Object.values(judged).sort((a, b) => b - a).slice(0, k));
  if (best === 0) throw new RangeError('no judged page is relevant, so there is no best ranking to compare with');
  return dcg(ranking.slice(0, k).map((page) => judged[page] ?? 0)) / best;
}

// reciprocal_rank from solution.py: what shipped, 1 over the rank of the first result with any grade.
export function reciprocalRank(ranking, judged) {
  const first = ranking.findIndex((page) => (judged[page] ?? 0) >= 1);
  return first < 0 ? 0 : 1 / (first + 1);
}

// ndcg_judged_only from practice_answer.py: the pages nobody judged are taken out first.
export const ndcgJudgedOnly = (ranking, judged, k) => ndcg(ranking.filter((page) => page in judged), judged, k);

const four = (value) => value.toFixed(4);
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function buildTrace(data) {
  const { k } = data;
  const side = (ranking, judged) => {
    const pages = ranking.slice(0, k);
    const grades = pages.map((page) => judged[page] ?? 0);
    return { pages, grades, judged: pages.map((page) => page in judged), parts: grades.map((grade, index) => four(gain(grade) / Math.log2(index + 2))),
      dcg: four(dcg(grades)), ndcg: four(ndcg(ranking, judged, k)), rr: four(reciprocalRank(ranking, judged)) };
  };
  const queries = data.queries.map(({ text, judged, old, new: fresh }) => {
    const ideal = Object.values(judged).sort((a, b) => b - a).slice(0, k);
    return { text, ideal: { grades: ideal, dcg: four(dcg(ideal)) }, old: side(old, judged), new: side(fresh, judged) };
  });
  const judgedOnly = data.queries.map(({ judged, new: fresh }) => ndcgJudgedOnly(fresh, judged, k));
  const missing = (key) => data.queries.reduce((count, query) => count + query[key].filter((page) => !(page in query.judged)).length, 0);
  return {
    k,
    discounts: Array.from({ length: k }, (_, index) => four(1 / Math.log2(index + 2))),
    queries,
    means: { rrOld: four(mean(data.queries.map((query) => reciprocalRank(query.old, query.judged)))), rrNew: four(mean(data.queries.map((query) => reciprocalRank(query.new, query.judged)))),
      ndcgOld: four(mean(data.queries.map((query) => ndcg(query.old, query.judged, k)))), ndcgNew: four(mean(data.queries.map((query) => ndcg(query.new, query.judged, k)))) },
    unjudged: { old: missing('old'), new: missing('new'), results: k * data.queries.length },
    practice: { scores: judgedOnly.map(four), mean: four(mean(judgedOnly)) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. One query with two rankings,
// what shipped made of them, the discounted gains of the old ranker and of
// the new one, the best possible ranking, all four queries, the pages nobody
// judged, and the practice variation.
const DURATION = { intro: 4.0, shipped: 4.4, old: 4.6, fresh: 4.4, best: 4.4, table: 4.6, unjudged: 4.2, practice: 4.0 };

const two = (text) => Number(text).toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { queries, means, unjudged, practice, k } = trace;
  const [first] = queries;
  const answerAt = first.new.grades.indexOf(2) + 1;
  const diff = (a, b) => Math.abs(Number(a) - Number(b)).toFixed(2);
  push('intro', `One query, and the top ${k} of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.`);
  push('shipped', `What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of ${two(first.old.rr)}. It does not see that one of them answers and the other only relates.`);
  push('old', `nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is ${two(first.old.parts[0])} and ${two(first.old.parts[1])}, a sum of ${two(first.old.dcg)}.`);
  push('fresh', `The new ranker has the page that answers at rank ${answerAt}, where its 3 points are divided by ${Math.log2(answerAt + 1).toFixed(2)} and count ${two(first.new.parts[answerAt - 1])}. Its sum is ${two(first.new.dcg)}.`);
  push('best', `Divide by the best that any order of the judged pages could reach, ${two(first.ideal.dcg)}. The old ranker scores ${two(first.old.ndcg)}, and the new one ${two(first.new.ndcg)}.`);
  push('table', `Over the ${queries.length} queries, MRR goes from ${two(means.rrOld)} up to ${two(means.rrNew)}, and nDCG at ${k} goes from ${two(means.ndcgOld)} down to ${two(means.ndcgNew)}. The two metrics point in opposite directions.`);
  push('unjudged', `A caution about the grades: ${unjudged.new} of the new ranker's ${unjudged.results} results were never judged, and count as grade 0 here. Every result of the old ranker was judged.`);
  push('practice', `Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores ${two(practice.mean)}, still ${diff(means.ndcgOld, practice.mean)} below the old ranker.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which cells, gains, and sums of
// the first query are on show, which rows of the table, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const [first] = trace.queries;
  const row = (side, name, shownFrom, partsBeat) => ({ ...side, name,
    cells: side.grades.map((grade, index) => state('intro', shownFrom + index * 0.2, 0.3)),
    firstGraded: side.grades.findIndex((grade) => grade >= 1),
    partsShown: side.parts.map((part, index) => state(partsBeat, 0.6 + index * 0.55, 0.3)),
    sum: state(partsBeat, 3.5, 0.4), score: state('best', 2.2, 0.5) });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, text: first.text, k: trace.k, discounts: trace.discounts,
    old: row(first.old, 'the old ranker', 0.5, 'old'), fresh: row(first.new, 'the new ranker', 1.8, 'fresh'),
    marked: state('shipped', 0.5, 0.5), discount: state('old', 0.3, 0.4),
    ideal: { ...first.ideal, alpha: state('best', 0.5, 0.5) },
    table: trace.queries.map((query, index) => ({ text: query.text, rrOld: query.old.rr, rrNew: query.new.rr, ndcgOld: query.old.ndcg, ndcgNew: query.new.ndcg, alpha: state('table', 0.4 + index * 0.5, 0.4) })),
    means: { ...trace.means, alpha: state('table', 2.6, 0.5) },
    unjudged: { ...trace.unjudged, alpha: state('unjudged', 0.5, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished,
    // What shipped closes in on the page it looks at; each part grows onto the end of its row's sum as it is written;
    // the best order's sum grows, and then its length falls onto each ranker's sum: the share filled is the score.
    focus: state('shipped', 0.5, 0.8),
    bars: { old: first.old.parts.map((part, index) => state('old', 0.6 + index * 0.55, 0.45)),
      fresh: first.new.parts.map((part, index) => state('fresh', 0.6 + index * 0.55, 0.45)),
      idealParts: first.ideal.grades.map((grade, index) => gain(grade) / Math.log2(index + 2)),
      ideal: state('best', 1.0, 0.6), fall: [state('best', 1.4, 0.6), state('best', 1.7, 0.6)] } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', TINT = '#8696b8', MID = '#3a4560';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, CELL_X = 232, CELL_STEP = 104, CELL_W = 60, CELL_H = 22, RIGHT = 740;
export const ROW_Y = { ideal: 96, old: 146, fresh: 204 };
export const SCALE = CELL_STEP;                 // a sum as a bar: one unit of gain is as wide as one rank
export const SUM_H = 7;
export const SUM_Y = { ideal: ROW_Y.ideal + CELL_H + 5, old: ROW_Y.old + 44, fresh: ROW_Y.fresh + 44 };
export const DROP = 16;                         // a cell drops this far into its place in the ranking
export const RISE = 10;                         // a row of the table rises this far into its place

// A sum as a row of green pieces, one for each result's part, from the left edge of the ranks: `reach` units of it.
function sumBar(ctx, parts, reach, y) {
  let at = 0;
  for (const part of parts) {
    const width = Math.max(0, Math.min(part, reach - at)) * SCALE;
    if (width > 1) { ctx.fillStyle = GREEN; ctx.fillRect(CELL_X + at * SCALE, y, width - 1, SUM_H); }
    at += part;
  }
}

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function cell(ctx, x, y0, grade, alpha) {
  if (alpha <= 0) return;
  const y = y0 - DROP * (1 - ease(alpha));                 // it drops into its place in the ranking as it comes in
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grade === 2 ? TINT : (grade === 1 ? MID : CELL);
  ctx.fillRect(x, y, CELL_W, CELL_H);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
  label(ctx, `grade ${grade}`, x + CELL_W / 2, y + 15, grade === 2 ? BG : (grade === 1 ? INK : DIM), 10.5, 'center');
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
  label(ctx, 'a result counts for what it is worth, and for where it stands', LEFT, 36, INK, 13);
  label(ctx, `query: ${scene.text}`, LEFT, 58);
  for (let rank = 1; rank <= scene.k; rank += 1) {
    const x = CELL_X + (rank - 1) * CELL_STEP + CELL_W / 2;
    label(ctx, `rank ${rank}`, x, 58, DIM, 10.5, 'center');
    say(scene.discount, `/ ${Math.log2(rank + 1).toFixed(2)}`, x, 74, DIM, 10.5, 'center');
  }
  say(scene.discount, 'the discount', LEFT, 74, DIM);

  // The best possible order of the judged pages.
  const { ideal } = scene;
  say(ideal.alpha, 'the best possible order', LEFT, ROW_Y.ideal + 15, INK);
  ideal.grades.forEach((grade, index) => cell(ctx, CELL_X + index * CELL_STEP, ROW_Y.ideal, grade, ideal.alpha));
  say(ideal.alpha, `sum ${two(ideal.dcg)}`, RIGHT, ROW_Y.ideal + 15, INK);

  // The two rankers: the grade of each result, what it adds, the sum, and the score.
  [[scene.old, ROW_Y.old], [scene.fresh, ROW_Y.fresh]].forEach(([row, y]) => {
    say(row.cells[0], row.name, LEFT, y + 15, INK);
    row.grades.forEach((grade, index) => {
      const x = CELL_X + index * CELL_STEP;
      cell(ctx, x, y, grade, row.cells[index]);
      if (index === row.firstGraded && scene.marked > 0) {
        const wide = 1 + 0.8 * (1 - ease(scene.focus));    // it closes in on the one page that shipped looks at
        const [w, h] = [(CELL_W + 6) * wide, (CELL_H + 6) * wide];
        ctx.globalAlpha = scene.marked;
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + CELL_W / 2 - w / 2, y + CELL_H / 2 - h / 2, w, h);
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1;
      }
      say(row.partsShown[index], `${gain(grade)} / ${Math.log2(index + 2).toFixed(2)} = ${two(row.parts[index])}`, x + CELL_W / 2, y + 38, GREEN, 10.5, 'center');
    });
    const parts = row.parts.map(Number);
    const progress = row === scene.old ? scene.bars.old : scene.bars.fresh;
    const reach = parts.reduce((sum, part, index) => sum + part * ease(progress[index]), 0);
    sumBar(ctx, parts, reach, row === scene.old ? SUM_Y.old : SUM_Y.fresh);
    say(scene.marked, `MRR ${two(row.rr)}`, RIGHT, y + 1, AMBER);
    say(row.sum, `sum ${two(row.dcg)}`, RIGHT, y + 17, INK);
    say(row.score, `${two(row.dcg)} / ${two(ideal.dcg)} = ${two(row.ndcg)}`, RIGHT, y + 33, GREEN);
  });

  // The best order's sum, and its length laid over each ranker's sum.
  const idealSum = scene.bars.idealParts.reduce((sum, part) => sum + part, 0);
  sumBar(ctx, scene.bars.idealParts, idealSum * ease(scene.bars.ideal), SUM_Y.ideal);
  [SUM_Y.old, SUM_Y.fresh].forEach((y, index) => {
    const fall = scene.bars.fall[index];
    if (fall <= 0) return;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = INK;
    ctx.strokeRect(CELL_X + 0.5, lerp(SUM_Y.ideal, y, ease(fall)) - 2 + 0.5, idealSum * SCALE - 1, SUM_H + 3);
    ctx.setLineDash([]);
  });

  // The four queries, and the means.
  const { table, means } = scene;
  if (table.some((entry) => entry.alpha > 0)) {
    label(ctx, 'query', LEFT, 286);
    label(ctx, 'MRR old', 300, 286, AMBER);
    label(ctx, 'new', 380, 286, AMBER);
    label(ctx, 'nDCG old', 450, 286, GREEN);
    label(ctx, 'new', 540, 286, GREEN);
  }
  table.forEach((entry, index) => {
    const y = 304 + index * 16 + RISE * (1 - ease(entry.alpha));   // each query's row rises into the table as it is added
    say(entry.alpha, entry.text, LEFT, y, INK);
    say(entry.alpha, two(entry.rrOld), 300, y, AMBER);
    say(entry.alpha, two(entry.rrNew), 380, y, AMBER);
    say(entry.alpha, two(entry.ndcgOld), 450, y, GREEN);
    say(entry.alpha, two(entry.ndcgNew), 540, y, GREEN);
  });
  const meanY = 374 + RISE * (1 - ease(means.alpha));
  say(means.alpha, 'mean', LEFT, meanY, INK);
  say(means.alpha, two(means.rrOld), 300, meanY, AMBER);
  say(means.alpha, two(means.rrNew), 380, meanY, AMBER);
  say(means.alpha, two(means.ndcgOld), 450, meanY, GREEN);
  say(means.alpha, two(means.ndcgNew), 540, meanY, GREEN);
  say(means.alpha, `MRR says: better, by ${(Number(means.rrNew) - Number(means.rrOld)).toFixed(2)}`, 620, 320, AMBER);
  say(means.alpha, `nDCG says: worse, by ${(Number(means.ndcgOld) - Number(means.ndcgNew)).toFixed(2)}`, 620, 338, GREEN);

  const { unjudged } = scene;
  say(unjudged.alpha, `${unjudged.new} of the new ranker's ${unjudged.results} results were never judged, and count as grade 0`, LEFT, 402, INK);
  say(scene.practice, `practice: leave those pages out of the ranking. The new ranker then scores ${two(scene.practiceTrace.mean)}, still below ${two(means.ndcgOld)}`, LEFT, 424, AMBER);

  // The key.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.strokeRect(LEFT + 1, 448, 20, 12); ctx.lineWidth = 1;
  label(ctx, 'what shipped looks at: the first page with any grade', LEFT + 30, 459);
  ctx.fillStyle = GREEN; ctx.fillRect(420, 449, 21, 9);
  label(ctx, 'what a result adds to the sum, and the score', 450, 459);
  ctx.globalAlpha = 1;
}
