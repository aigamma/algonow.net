// The lesson's animation, without a DOM: the same ranking_pairs as
// solution.py (and the practice answer's hardest_pairs), run on the same
// eight scored passages (python/fixtures/scores.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further sets of scores (python/fixtures/alternate-inputs.json),
// each checked the same way against alternate-traces.json; refuse() turns
// away any set the captions cannot state truthfully or the canvas has no room
// for.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const EM = 0.62;                // the widest a character of the monospace font is drawn, in ems
export const PACE = 60;                // the most characters a second a caption may ask a reader to take in
export const wide = (text, size = 10.5) => text.length * size * EM;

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
  const trace = {
    minMargin,
    wobble,
    queries: Object.entries(scores).map(([query, passages]) => ({ query, ranked: byScore(passages), pairs: countOf(everyPair, query), kept: countOf(kept, query), hardest: countOf(hardest, query) })),
    pairs: everyPair.map((pair) => ({ query: pair[0], better: pair[1], worse: pair[2], margin: pair[3], kept: kept.some(sameAs(pair)), shaky: pair[3] < 2 * wobble, hardest: hardest.some(sameAs(pair)) })),
    practice: { perQuery, pairs: hardest },
  };
  refuse(trace);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The ranked passages, every
// pair, what shipped, the pairs inside the wobble, the margin, who supplies
// the pairs, and the practice variation.
const DURATION = { intro: 3.4, pairs: 4.6, shipped: 3.2, noise: 3.8, margin: 3.8, balance: 3.2, practice: 3.6 };
const CELL_AT = 0.4;            // inside the pairs beat: the first pair
const CELL_STEP = 0.28;
const GROW = 0.45;              // a pair's bar grows to its margin as the pair is written down
const SORT_AT = 1.1, SORT_FOR = 1.2;                    // intro: from the order the scores came in to the order of the scores
const COLUMNS_AT = 2.4, COLUMN_STEP = 0.12, COLUMN_FOR = 0.45;   // then the worse passages head the columns, in the same order
const SHIP_AT = 0.3, SHIP_STEP = 0.07, SHIP_FOR = 0.4;  // the amber outlines, pair by pair
const SHAKY_AT = 0.6, SHAKY_STEP = 0.3, SHAKY_FOR = 0.5;
const DECIDE_AT = 0.5, DECIDE_STEP = 0.05, DECIDE_FOR = 0.35;
const PICK_AT = 0.6, PICK_STEP = 0.22, PICK_FOR = 0.4;  // the practice dots, in the order the variation picks them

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
  const most = trace.practice.perQuery === 1 ? 'keep at most 1 pair for each query, the one with the smallest margin that passes'
    : `keep at most ${trace.practice.perQuery} pairs for each query, the ones with the smallest margins that pass`;
  push('practice', `Practice variation: ${most}. That leaves ${each('hardest')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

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
  const practice = finished ? 1 : state('practice', 0.6, 0.5);
  const shakyPairs = trace.pairs.filter((pair) => pair.shaky);
  const picked = trace.practice.pairs;                     // in the order the practice variation picks them
  const cells = trace.pairs.map((pair, index) => {
    const ranked = trace.queries.find((entry) => entry.query === pair.query).ranked.map(([name]) => name);
    const decided = state('margin', DECIDE_AT + index * DECIDE_STEP, DECIDE_FOR);
    const shipping = state('shipped', SHIP_AT + index * SHIP_STEP, SHIP_FOR);
    const pick = picked.findIndex(([query, better, worse]) => query === pair.query && better === pair.better && worse === pair.worse);
    return { ...pair, row: ranked.indexOf(pair.better), column: ranked.indexOf(pair.worse) - 1, shown: index < written,
      grow: state('pairs', CELL_AT + index * CELL_STEP, GROW), shipping, shippedMark: shipping * (1 - decided),
      shakyMark: pair.shaky ? state('noise', SHAKY_AT + shakyPairs.indexOf(pair) * SHAKY_STEP, SHAKY_FOR) : 0, decided,
      practiceMark: pick < 0 ? 0 : (finished ? 1 : state('practice', PICK_AT + pick * PICK_STEP, PICK_FOR)) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, minMargin: trace.minMargin, wobble: trace.wobble,
    queries: trace.queries.map((entry) => {
      const arrived = data.scores[entry.query].map(([name]) => name);          // the order the teacher's scores came in
      const names = entry.ranked.map(([name]) => name);
      const before = (axis) => axis.map((name) => arrived.filter((other) => axis.includes(other)).indexOf(name));
      return { ...entry, shown: state('intro', 0.4, 0.5), sorted: state('intro', SORT_AT, SORT_FOR), rowFrom: before(names.slice(0, -1)),
        columnsIn: names.slice(1).map((name, column) => state('intro', COLUMNS_AT + column * COLUMN_STEP, COLUMN_FOR)) };
    }), cells, written,
    lines: { pairs: state('pairs', DURATION.pairs - 0.6, 0.4), shipped: state('shipped', 1.2, 0.4), noise: state('noise', 1.4, 0.4),
      margin: state('margin', 1.4, 0.4), balance: state('balance', 0.5, 0.5), practice },
    perQuery: trace.practice.perQuery, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const GRID_Y = 118, CELL_W = 62, CELL_H = 34, PITCH_X = 68, PITCH_Y = 40;
export const GRID_X = [118, 590];              // the left edge of each query's grid
export const BAR = { left: 6, y: CELL_H - 8, per: CELL_W - 12, high: 2, tick: 6 };   // a bar as long as the margin: per pixels for a margin of 1
export const ARC = 14;          // in the sort, a passage going down passes on the right, one going up on the left
export const DROP_IN = 10;      // a passage drops into the head of its column from this far above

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
  const sorted = ease(entry.sorted);           // from the order the scores came in to the order of the scores
  const aside = ARC * Math.sin(Math.PI * entry.sorted);
  entry.ranked.slice(0, -1).forEach(([name, score], row) => {
    const y = GRID_Y + lerp(entry.rowFrom[row], row, sorted) * PITCH_Y + 21;
    const dx = aside * Math.sign(row - entry.rowFrom[row]);
    label(ctx, name, x - 90 + dx, y, INK, 12);
    label(ctx, f2(score), x - 10 + dx, y, DIM, 10.5, 'right');
  });
  entry.ranked.slice(1).forEach(([name, score], column) => {      // the worse passages, in the same order across the top
    const arrived = entry.columnsIn[column];
    if (arrived <= 0) return;
    const middle = x + column * PITCH_X + CELL_W / 2;
    const dy = -DROP_IN * (1 - ease(arrived));
    ctx.globalAlpha = entry.shown * Math.min(1, 2 * arrived);
    label(ctx, name, middle, GRID_Y - 26 + dy, INK, 12, 'center');
    label(ctx, f2(score), middle, GRID_Y - 10 + dy, DIM, 10.5, 'center');
    ctx.globalAlpha = entry.shown;
  });
  ctx.globalAlpha = 1;
}

function drawCell(ctx, cell, x0, minMargin) {
  if (!cell.shown) return;
  const x = x0 + cell.column * PITCH_X;
  const y = GRID_Y + cell.row * PITCH_Y;
  const out = !cell.kept ? cell.decided : 0;              // left out by the margin
  const solid = 1 - 0.3 * out;
  ctx.globalAlpha = solid;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, CELL_W, CELL_H);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
  label(ctx, f2(cell.margin), x + CELL_W / 2, y + 22, cell.shakyMark > 0.5 ? RED : INK, 12, 'center');
  ctx.fillStyle = DIM;                                    // a bar as long as the margin, grown as the pair is written down
  ctx.fillRect(x + BAR.left, y + BAR.y, BAR.per * cell.margin * ease(cell.grow), BAR.high);
  ctx.globalAlpha = 1;
  if (cell.decided > 0) {                                 // the margin a pair needs, marked on its bar
    const tall = BAR.tick * ease(cell.decided);
    ctx.globalAlpha = cell.decided * solid;
    ctx.fillStyle = GREEN;
    ctx.fillRect(x + BAR.left + BAR.per * minMargin - 0.5, y + BAR.y + BAR.high / 2 - tall / 2, 1, tall);
    ctx.globalAlpha = 1;
  }
  const outline = (alpha, size, color, inset) => {        // grows out of the middle of the cell
    if (alpha <= 0 || size <= 0) return;
    const [w, h] = [(CELL_W - 2 * inset - 1) * size, (CELL_H - 2 * inset - 1) * size];
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + CELL_W / 2 - w / 2, y + CELL_H / 2 - h / 2, w, h);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  };
  outline(cell.shippedMark, ease(cell.shipping), AMBER, 0);
  outline(cell.shakyMark * (1 - cell.decided), ease(cell.shakyMark), RED, 3);
  outline(cell.kept ? cell.decided : 0, ease(cell.decided), GREEN, 0);
  if (out > 0) {                                          // struck out, from one corner to the other
    const reach = ease(out);
    ctx.globalAlpha = out;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 8, y + CELL_H - 8); ctx.lineTo(x + 8 + (CELL_W - 16) * reach, y + CELL_H - 8 - (CELL_H - 16) * reach); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  if (cell.practiceMark > 0) {                            // one of the hardest pairs of its query
    ctx.globalAlpha = cell.practiceMark;
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(x + CELL_W - 9, y + 9, 3.5 * ease(cell.practiceMark), 0, Math.PI * 2); ctx.fill();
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
  for (const cell of scene.cells) drawCell(ctx, cell, GRID_X[order.indexOf(cell.query)], scene.minMargin);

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
  const smallest = scene.perQuery === 1 ? 'the smallest margin that passes' : 'the smallest margins that pass';
  say(lines.practice, `practice: at most ${scene.perQuery} for each query, ${smallest}: ${each('hardest')}`, 408, AMBER);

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
  ctx.fillStyle = DIM; ctx.fillRect(564, 438, 22, BAR.high);
  ctx.fillStyle = GREEN; ctx.fillRect(564 + BAR.per * scene.minMargin - 0.5, 439 - BAR.tick / 2, 1, BAR.tick);
  label(ctx, `a bar as long as the margin, a tick at ${f2(scene.minMargin)}`, 594, 443);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// The captions are written for one shape of scores: two queries, the first with more passages and more kept pairs,
// a margin above two wobbles that leaves out exactly the pairs that could swap, at least two of them, and a practice
// that keeps fewer pairs than the first query has. refuse() turns away, with the reason, any set of scores that does
// not have it, and any the canvas has no room for.
const hundredths = (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
const cents = (value) => Math.round(value * 100);
function refuse(trace) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { queries, pairs, minMargin, wobble } = trace;
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  // First, since a name all of digits would put itself first among the keys of the scores in JavaScript, which
  // otherwise keep the order of the file.
  const names = [...queries.map((entry) => entry.query), ...queries.flatMap((entry) => entry.ranked.map(([name]) => name))];
  const odd = names.find((name) => !/^[A-Za-z][A-Za-z0-9]{0,5}$/.test(name));
  if (odd !== undefined) fail(`the name ${JSON.stringify(odd)} is not a letter and up to five more letters or digits: a longer one runs into its score`);
  if (queries.length !== 2) fail(`${many(queries.length, 'query', 'queries')}: the figure has a grid for each of 2`);
  const crowded = queries.find((entry) => entry.ranked.length < 2 || entry.ranked.length > 5);
  if (crowded) fail(`${crowded.query} has ${many(crowded.ranked.length, 'passage', 'passages')}: a grid has room for 2 to 5, above the lines`);
  const [first, second] = queries;
  if (first.ranked.length <= second.ranked.length) fail(`${first.query} has no more passages than ${second.query}: the captions say it supplies more pairs because it has more passages`);
  if (pairs.length > 14) fail(`${pairs.length} pairs: the pairs step writes one every ${CELL_STEP} s and has room for 14`);
  const twice = queries.find((entry) => new Set(entry.ranked.map(([name]) => name)).size < entry.ranked.length);
  if (twice) fail(`${twice.query} names a passage twice`);
  const score = queries.flatMap((entry) => entry.ranked).find(([, value]) => !(value >= 0 && value <= 1 && hundredths(value)));
  if (score) fail(`the score ${score[1]} of ${score[0]} is not a whole hundredth from 0 to 1: the figure writes two decimals and draws a margin of 1 as a full bar`);
  const tie = pairs.find((pair) => pair.margin === 0);
  if (tie) fail(`${tie.better} and ${tie.worse} have the same score: neither is the better one`);
  if (!(wobble > 0 && hundredths(wobble))) fail(`a wobble of ${wobble} is not a whole hundredth above 0`);
  if (!hundredths(minMargin)) fail(`a margin of ${minMargin} is not a whole hundredth: the figure writes two decimals`);
  if (cents(minMargin) <= 2 * cents(wobble)) fail(`a margin of ${f2(minMargin)} is not above two wobbles, ${f2(2 * wobble)}: the lesson sets it above them, because each of the two scores can move`);
  // Above two wobbles, a kept pair cannot swap: only a pair left out that cannot swap is astray.
  const astray = pairs.find((pair) => pair.kept === pair.shaky);
  if (astray) fail(`the pair ${astray.better} and ${astray.worse}, ${f2(astray.margin)} apart, is left out though it could not swap: the captions say the margin leaves out exactly the pairs that could swap`);
  const shaky = pairs.filter((pair) => pair.shaky).length;
  if (shaky < 2) fail(`${many(shaky, 'pair', 'pairs')} could swap: the captions speak of pairs that are that close`);
  if (second.kept < 1) fail(`${second.query} keeps no pair: the balance step compares what the two queries supply`);
  if (first.kept <= second.kept) fail(`${first.query} keeps no more pairs than ${second.query}: the captions say it still supplies more`);
  const { perQuery } = trace.practice;
  if (!Number.isInteger(perQuery)) fail(`at most ${perQuery} pairs for each query is not a whole number`);
  if (perQuery >= first.kept) fail(`at most ${perQuery} pairs for each query keeps all ${first.kept} of ${first.query}: the practice is there to keep fewer`);
  // The smallest margins that pass, unambiguous: no two margins equal at the cut.
  let margin = 0;
  const cut = queries.find((entry) => {
    const margins = pairs.filter((pair) => pair.query === entry.query && pair.kept).map((pair) => pair.margin).sort((a, b) => a - b);
    margin = margins[perQuery];
    return margins.length > perQuery && margins[perQuery] === margins[perQuery - 1];
  });
  if (cut) fail(`two pairs of ${cut.query} are ${f2(margin)} apart at the practice's cut: the captions do not say which one the variation keeps`);
  // Nothing else needs a check of its own. The limits above leave four shapes, 4 and 2 passages, 4 and 3, 5 and 2, and
  // 5 and 3 (3 and 2 leave at most one pair that could swap, since the first query keeps two of its three and the
  // second its only one), so at most 13 pairs and at most 10 that could swap, 13 less the 3 or more kept: the red
  // outlines of the noise step finish inside it, and the practice dots, at most 9 of the first query and 3 of the
  // second, inside theirs. Names of at most 6 characters keep every text on the canvas
  // and apart, and no caption reads faster than the noise step's 51.8 characters a second, with ten pairs that could swap; the tests build the widest and the fastest sets of
  // scores the limits allow to show it.
}
