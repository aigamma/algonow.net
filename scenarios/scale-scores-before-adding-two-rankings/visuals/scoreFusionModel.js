// The lesson's animation, without a DOM: the same weighted_sum, scaled, fused,
// and ranked as solution.py (and the practice answer's fused_all), run on the
// same scores (python/fixtures/scores.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// The arithmetic is written in the order the Python has it, so that every sum
// is the same number to the last digit.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const names = (...lists) => [...new Set(lists.flatMap((scores) => Object.keys(scores)))].sort();

// weighted_sum: `weight` of the keyword score and the rest of the vector score; 0 from a list that lacks the chunk.
export function weightedSum(keyword, vector, weight) {
  const total = {};
  for (const name of names(keyword, vector)) total[name] = weight * (keyword[name] ?? 0.0) + (1 - weight) * (vector[name] ?? 0.0);
  return total;
}

// scaled: the lowest score of a list becomes 0 and the highest 1; equal scores are all 1.
export function scaled(scores) {
  const values = Object.values(scores);
  if (values.length === 0) return {};
  const low = Math.min(...values);
  const high = Math.max(...values);
  return Object.fromEntries(Object.entries(scores).map(([name, score]) => [name, high === low ? 1.0 : (score - low) / (high - low)]));
}

export const fusedShipped = (keyword, vector, weight) => weightedSum(keyword, vector, weight);
export const fused = (keyword, vector, weight) => weightedSum(scaled(keyword), scaled(vector), weight);

// fused_all from the practice answer: any number of lists, each scaled, each with a weight of its own.
export function fusedAll(lists, weights) {
  if (lists.length !== weights.length) throw new RangeError('zip() arguments are not equally long');
  const total = {};
  for (const scores of lists) for (const name of Object.keys(scores)) total[name] = 0.0;
  lists.forEach((scores, place) => { for (const [name, score] of Object.entries(scaled(scores))) total[name] += weights[place] * score; });
  return total;
}

// ranked: the chunks best first; of two equal scores the earlier name.
export const ranked = (scores) => Object.entries(scores).sort((one, other) => (other[1] - one[1]) || (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : 0))).map(([name]) => name);

export const found = (top, answers) => answers.filter((name) => top.includes(name)).length;

export function buildTrace(data) {
  const { question, weight, top, answers, keyword, vector, practice } = data;
  const old = fusedShipped(keyword, vector, weight);
  const now = fused(keyword, vector, weight);
  const scaledKeyword = scaled(keyword);
  const scaledVector = scaled(vector);
  const three = fusedAll([keyword, vector, practice.recent], practice.weights);
  return {
    question, weight, top, answers,
    chunks: Object.keys(old).sort().map((name) => ({ name, keyword: keyword[name] ?? null, vector: vector[name] ?? null, shipped: old[name],
      scaledKeyword: scaledKeyword[name] ?? null, scaledVector: scaledVector[name] ?? null, rule: now[name] })),
    keywordOrder: ranked(keyword), shippedOrder: ranked(old), ruleOrder: ranked(now),
    found: { shipped: found(ranked(old).slice(0, top), answers), rule: found(ranked(now).slice(0, top), answers) },
    practice: { weights: practice.weights, order: ranked(three), scores: Object.fromEntries(Object.keys(three).sort().map((name) => [name, three[name]])) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two lists, the sum that
// shipped, its first three, the lists on one scale, their sum, its first
// three, the totals, and the practice variation.
const DURATION = { intro: 4.2, raw: 4.4, shippedTop: 4.6, scale: 4.4, add: 4.2, ruleTop: 4.4, totals: 4.0, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { chunks, top, answers, weight, shippedOrder, ruleOrder, practice } = trace;
  const both = chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  const highest = Math.max(...chunks.map((chunk) => chunk.keyword ?? 0));
  const best = ruleOrder[0];
  push('intro', `${chunks.length} chunks for one question. A keyword search scored ${chunks.filter((chunk) => chunk.keyword !== null).length} of them and a vector search ${chunks.filter((chunk) => chunk.vector !== null).length}: ${and(both)} are in both lists.`);
  push('raw', `As shipped the two scores are added as they come, half and half. The keyword score runs up to ${highest}, and the similarity stays under 1.`);
  push('shippedTop', `So the sum is the keyword order, and its first ${top} are ${and(shippedOrder.slice(0, top))}. Of the chunks that answer the question, ${and(answers)}, ${trace.found.shipped} is among them.`);
  push('scale', `With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.`);
  push('add', `Then they are added with the same weight of ${weight}. ${best} is high in both lists, and ${chunks.find((chunk) => chunk.scaledVector === 1).name} is the best of the vector list.`);
  push('ruleTop', `Now the first ${top} are ${and(ruleOrder.slice(0, top))}, and ${trace.found.rule} of the ${answers.length} answering chunks are among them.`);
  push('totals', `As shipped the similarity can add ${Math.max(...chunks.map((chunk) => (1 - weight) * (chunk.vector ?? 0))).toFixed(3)} at most. On one scale each list can add ${weight}.`);
  push('practice', `Practice variation: a third list, how lately a chunk was updated, and weights of ${and(practice.weights.map(String))}. The first ${top} are then ${and(practice.order.slice(0, top))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the headings and each row drop into place, and white rings mark the chunks both searches
// scored. As shipped, rings mark the highest keyword score while the keyword parts grow and the highest similarity
// while its slivers grow, and the sums drop in; the amber places drop in one after another, the dots of the answering
// chunks grow, the red line rises in, and rings mark the answer among the three and the answer left out. With the
// rule, rings mark the two ends of each scale while its parts grow, the sums drop in under a ring on the best, the
// green places drop in and rings mark the two answering chunks among them; the totals ring the widest sliver and the
// same chunk's part on one scale, and the practice rings the names of its first three.
export const DROP = 8, CLOSE_IN = 6, SETTLE = 0.4, RING_CLOSE = 0.3, RING_FADE = 0.4;
export const PLACES_AT = 0.5, PLACES_EACH = 0.2;
export const BOTH_AT = 2.7, BOTH_EACH = 0.2, BOTH_GONE_AT = 3.6;
export const HIGH_KEYWORD_AT = 1.0, HIGH_KEYWORD_GONE_AT = 1.8, HIGH_VECTOR_AT = 2.4, HIGH_VECTOR_GONE_AT = 3.2;
export const FOUND_AT = 2.0, MISSED_AT = 2.7, SHIPPED_GONE_AT = 3.6;
export const ENDS_AT = 1.0, ENDS_GAP = 0.3, SCALE_GONE_AT = 2.6;
export const VECTOR_ENDS_AT = 0.8, VECTOR_ENDS_GONE_AT = 2.0, BEST_AT = 2.6, BEST_GONE_AT = 3.4;
export const RULE_FOUND_AT = 2.3, RULE_FOUND_GAP = 0.2, RULE_GONE_AT = 3.4;
export const SLIVER_AT = 1.2, SCALE_PART_AT = 1.6, TOTALS_GONE_AT = 2.8;
export const PRACTICE_AT = 1.2, PRACTICE_EACH = 0.2, PRACTICE_GONE_AT = 2.6;

// The drawable state at `elapsed` seconds: for every chunk how far its row,
// its bars, its sums, and its place are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const place = (order, name) => order.indexOf(name) + 1;

  // The places drop in one after another when their step comes.
  const placesIn = (kind) => Array.from({ length: trace.top }, (one, k) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, PLACES_AT + k * PLACES_EACH, SETTLE) : 0)));
  // The rings, each closing in and fading before its step ends.
  const rings = [];
  const rowOf = (name) => trace.chunks.findIndex((chunk) => chunk.name === name);
  const ring = (target, name, color, at, goneAt) => rings.push({ target, row: rowOf(name), color, close: ramp(local, at, RING_CLOSE), gone: ramp(local, goneAt, RING_FADE) });
  const scoredBy = (key) => trace.chunks.filter((chunk) => chunk[key] !== null);
  const highestOf = (key) => scoredBy(key).reduce((best, chunk) => (chunk[key] > best[key] ? chunk : best)).name;
  const lowestOf = (key) => scoredBy(key).reduce((low, chunk) => (chunk[key] < low[key] ? chunk : low)).name;
  const firstOf = (order) => order.slice(0, trace.top);
  if (beat.kind === 'intro') {
    trace.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).forEach((chunk, k) => ring('row', chunk.name, 'ink', BOTH_AT + k * BOTH_EACH, BOTH_GONE_AT));
  } else if (beat.kind === 'raw') {
    ring('keyword', highestOf('keyword'), 'keyword', HIGH_KEYWORD_AT, HIGH_KEYWORD_GONE_AT);
    ring('vector', highestOf('vector'), 'vector', HIGH_VECTOR_AT, HIGH_VECTOR_GONE_AT);
  } else if (beat.kind === 'shippedTop') {
    trace.answers.filter((name) => firstOf(trace.shippedOrder).includes(name)).forEach((name) => ring('shippedPlace', name, 'amber', FOUND_AT, SHIPPED_GONE_AT));
    trace.answers.filter((name) => !firstOf(trace.shippedOrder).includes(name)).forEach((name) => ring('shippedSum', name, 'red', MISSED_AT, SHIPPED_GONE_AT));
  } else if (beat.kind === 'scale') {
    ring('keyword', highestOf('keyword'), 'keyword', ENDS_AT, SCALE_GONE_AT);
    ring('keyword', lowestOf('keyword'), 'keyword', ENDS_AT + ENDS_GAP, SCALE_GONE_AT);
  } else if (beat.kind === 'add') {
    ring('vector', highestOf('vector'), 'vector', VECTOR_ENDS_AT, VECTOR_ENDS_GONE_AT);
    ring('vector', lowestOf('vector'), 'vector', VECTOR_ENDS_AT + ENDS_GAP, VECTOR_ENDS_GONE_AT);
    ring('ruleSum', trace.ruleOrder[0], 'green', BEST_AT, BEST_GONE_AT);
  } else if (beat.kind === 'ruleTop') {
    firstOf(trace.ruleOrder).filter((name) => trace.answers.includes(name)).forEach((name, k) => ring('rulePlace', name, 'green', RULE_FOUND_AT + k * RULE_FOUND_GAP, RULE_GONE_AT));
  } else if (beat.kind === 'totals') {
    const widest = highestOf('vector');
    ring('sliver', widest, 'vector', SLIVER_AT, TOTALS_GONE_AT);
    ring('ruleVector', widest, 'vector', SCALE_PART_AT, TOTALS_GONE_AT);
  } else if (beat.kind === 'practice') {
    firstOf(trace.practice.order).forEach((name, k) => ring('name', name, 'amber', PRACTICE_AT + k * PRACTICE_EACH, PRACTICE_GONE_AT));
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, weight: trace.weight, top: trace.top, answers: trace.answers,
    orders: { keyword: trace.keywordOrder, shipped: trace.shippedOrder, rule: trace.ruleOrder }, found: trace.found, practice: trace.practice,
    chunks: trace.chunks.map((chunk, row) => ({ ...chunk, answers: trace.answers.includes(chunk.name),
      shippedPlace: place(trace.shippedOrder, chunk.name), rulePlace: place(trace.ruleOrder, chunk.name),
      shown: state('intro', 0.4 + row * 0.3, 0.3),
      rawKeyword: state('raw', 0.4 + row * 0.12, 0.6),
      rawVector: state('raw', 2.0 + row * 0.12, 0.6),
      shippedSum: state('raw', 3.4, 0.4),
      scaledKeywordShown: state('scale', 0.6 + row * 0.12, 0.6),
      scaledVectorShown: state('add', 0.5 + row * 0.12, 0.6),
      ruleSum: state('add', 2.0, 0.4) })),
    answersShown: state('shippedTop', 1.8, 0.5),
    shippedPlaces: state('shippedTop', 0.5, 0.5),
    shippedLine: state('shippedTop', 2.6, 0.5),
    rulePlaces: state('ruleTop', 0.5, 0.5),
    ruleLine: state('ruleTop', 1.8, 0.5),
    totalsLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    shippedPlaceIn: placesIn('shippedTop'), rulePlaceIn: placesIn('ruleTop'), rings,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const KEYWORD = '#8696b8', VECTOR = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, TOP_Y = 96, ROW = 30, BAR_H = 14;
export const SHIPPED_X = 200, SHIPPED_PER_UNIT = 26, RULE_X = 566, RULE_PER_UNIT = 200, SHIPPED_PLACE_X = 452, RULE_PLACE_X = 822;

export const rowY = (row) => TOP_Y + row * ROW;
export const ordinal = (place) => `${place}${place === 1 ? 'st' : (place === 2 ? 'nd' : (place === 3 ? 'rd' : 'th'))}`;
export const COLOR = { ink: INK, dim: DIM, grid: GRID, green: GREEN, amber: AMBER, red: RED, keyword: KEYWORD, vector: VECTOR };
export { BAR_H as BAR_HEIGHT };
const COLORS = { ink: INK, keyword: KEYWORD, vector: VECTOR, amber: AMBER, red: RED, green: GREEN };
// How far a thing that comes in still is from its place.
const away = (value) => DROP * (1 - ease(value));
export const scoreText = (score) => (score === null ? '-' : score.toFixed(2));
// The widths of a chunk's four bar parts: as shipped on the scale of the scores, with the rule on the scale from 0 to 1.
export const partsOf = (chunk, weight) => ({
  keyword: weight * (chunk.keyword ?? 0) * SHIPPED_PER_UNIT, vector: (1 - weight) * (chunk.vector ?? 0) * SHIPPED_PER_UNIT,
  scaledKeyword: weight * (chunk.scaledKeyword ?? 0) * RULE_PER_UNIT, scaledVector: (1 - weight) * (chunk.scaledVector ?? 0) * RULE_PER_UNIT });
// The box a ring closes in on: a row's name and scores, one of its numbers or words, or one of its bar parts.
export function ringBox(ctx, scene, ring) {
  const chunk = scene.chunks[ring.row];
  const y = rowY(ring.row);
  const base = y + 11;
  const measure = (text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText?.(text)?.width ?? text.length * 10.5 * 0.6; };
  const around = (left, width) => [left - 4, base - 11, width + 8, 16];
  const parts = partsOf(chunk, scene.weight);
  if (ring.target === 'row') return [LEFT + 10, base - 11, 186 - LEFT - 10, 16];
  if (ring.target === 'keyword') { const width = measure(scoreText(chunk.keyword)); return around(126 - width, width); }
  if (ring.target === 'vector') { const width = measure(scoreText(chunk.vector)); return around(182 - width, width); }
  if (ring.target === 'name') return around(LEFT + 14, measure(chunk.name));
  if (ring.target === 'shippedSum') return around(SHIPPED_X + parts.keyword + parts.vector + 6, measure(chunk.shipped.toFixed(3)));
  if (ring.target === 'ruleSum') return around(RULE_X + parts.scaledKeyword + parts.scaledVector + 6, measure(chunk.rule.toFixed(2)));
  if (ring.target === 'shippedPlace') return around(SHIPPED_PLACE_X, measure(ordinal(chunk.shippedPlace)));
  if (ring.target === 'rulePlace') return around(RULE_PLACE_X, measure(ordinal(chunk.rulePlace)));
  if (ring.target === 'sliver') return [SHIPPED_X + parts.keyword - 3, y - 3, parts.vector + 6, BAR_H + 6];
  return [RULE_X + parts.scaledKeyword - 3, y - 3, parts.scaledVector + 6, BAR_H + 6];
}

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
  const bar = (alpha, x, y, width, color) => {
    if (alpha <= 0 || width <= 0) return;
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * alpha, BAR_H);
  };
  label(ctx, 'two scores for seven chunks, added as they come and added on one scale', LEFT, 30, INK, 13);

  const first = scene.chunks[0];
  say(first.shown, 'chunk', LEFT + 14, 72 - away(first.shown), DIM);
  say(first.shown, 'keyword', 126, 72 - away(first.shown), KEYWORD, 10.5, 'right');
  say(first.shown, 'vector', 182, 72 - away(first.shown), VECTOR, 10.5, 'right');
  say(first.rawKeyword, `as shipped: ${scene.weight} of each score as it comes`, SHIPPED_X, 72 - away(first.rawKeyword), AMBER);
  say(first.scaledKeywordShown, `with the rule: ${scene.weight} of each score from 0 to 1`, RULE_X, 72 - away(first.scaledKeywordShown), GREEN);
  if (first.scaledKeywordShown > 0) {
    ctx.globalAlpha = first.scaledKeywordShown;
    ctx.fillStyle = GRID;
    ctx.fillRect(526, 60, 1, (rowY(scene.chunks.length) - 60) * ease(first.scaledKeywordShown));     // the divider grows down
    ctx.globalAlpha = 1;
  }

  scene.chunks.forEach((chunk, row) => {
    const y = rowY(row);
    const text = y + 11;
    if (chunk.answers && scene.answersShown > 0) {
      ctx.globalAlpha = scene.answersShown;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(LEFT + 4, y + 7, 3.5 * ease(scene.answersShown), 0, Math.PI * 2);     // the dot grows in
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const enter = text - away(chunk.shown);     // the row drops into place
    say(chunk.shown, chunk.name, LEFT + 14, enter, INK);
    say(chunk.shown, scoreText(chunk.keyword), 126, enter, chunk.keyword === null ? DIM : INK, 10.5, 'right');
    say(chunk.shown, scoreText(chunk.vector), 182, enter, chunk.vector === null ? DIM : INK, 10.5, 'right');

    // As shipped: the two parts of the sum on the scale of the scores themselves.
    const parts = partsOf(chunk, scene.weight);
    const keywordPart = parts.keyword;
    const vectorPart = parts.vector;
    bar(chunk.rawKeyword, SHIPPED_X, y, keywordPart, KEYWORD);
    bar(chunk.rawVector, SHIPPED_X + keywordPart, y, vectorPart, VECTOR);
    say(chunk.shippedSum, chunk.shipped.toFixed(3), SHIPPED_X + keywordPart + vectorPart + 6, text - away(chunk.shippedSum), INK);
    if (chunk.shippedPlace <= scene.top) {
      const shown = scene.shippedPlaceIn[chunk.shippedPlace - 1];     // the places drop in one after another
      say(shown, ordinal(chunk.shippedPlace), SHIPPED_PLACE_X, text - away(shown), AMBER);
    }

    // With the rule: the two parts on the scale from 0 to 1.
    const scaledKeywordPart = parts.scaledKeyword;
    const scaledVectorPart = parts.scaledVector;
    bar(chunk.scaledKeywordShown, RULE_X, y, scaledKeywordPart, KEYWORD);
    bar(chunk.scaledVectorShown, RULE_X + scaledKeywordPart, y, scaledVectorPart, VECTOR);
    say(chunk.ruleSum, chunk.rule.toFixed(2), RULE_X + scaledKeywordPart + scaledVectorPart + 6, text - away(chunk.ruleSum), INK);
    if (chunk.rulePlace <= scene.top) {
      const shown = scene.rulePlaceIn[chunk.rulePlace - 1];
      say(shown, ordinal(chunk.rulePlace), RULE_PLACE_X, text - away(shown), GREEN);
    }
  });

  const { orders, top, answers, found: hits } = scene;
  const missed = answers.filter((name) => !orders.shipped.slice(0, top).includes(name));
  say(scene.shippedLine, `as shipped the first ${top} are ${orders.shipped.slice(0, top).join(' ')}, which is the keyword order: ${hits.shipped} of ${answers.length} answering chunks, and ${missed.map((name) => `${name} is ${ordinal(orders.shipped.indexOf(name) + 1)} of ${orders.shipped.length}`).join(', ')}`, LEFT, 336 + away(scene.shippedLine), RED);
  say(scene.ruleLine, `with the rule the first ${top} are ${orders.rule.slice(0, top).join(' ')}: ${hits.rule} of ${answers.length} answering chunks`, LEFT, 354 + away(scene.ruleLine), GREEN);
  say(scene.totalsLine, `as shipped the similarity adds ${Math.max(...scene.chunks.map((chunk) => (1 - scene.weight) * (chunk.vector ?? 0))).toFixed(3)} at most; on one scale each list adds up to ${scene.weight}`, LEFT, 372 + away(scene.totalsLine), INK);
  say(scene.practiceLine, `practice: with a third list and the weights ${scene.practice.weights.join(' ')}, the first ${top} are ${scene.practice.order.slice(0, top).join(' ')}`, LEFT, 390 + away(scene.practiceLine), AMBER);

  // The key.
  let x = LEFT;
  for (const [color, text, width] of [[KEYWORD, 'the part of the keyword score', 250], [VECTOR, 'the part of the vector score', 244]]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, 432, 22, 10);
    label(ctx, text, x + 30, 441);
    x += width;
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 6, 437, 3.5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'a chunk that answers the question', x + 18, 441);
  ctx.globalAlpha = 1;

  // The rings, drawn last so they sit over what they mark.
  for (const ring of scene.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [rx, ry, rw, rh] = ringBox(ctx, scene, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = COLORS[ring.color];
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}
