// The lesson's animation, without a DOM: the same is_identifier, identifiers,
// by_similarity, and by_identifier as solution.py (and the is_identifier of
// the practice answer), run on the same chunks and similarities
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// is_identifier: a token with a digit and a letter in it, like E-4012 or v2.
export const isIdentifier = (token) => /\p{Nd}/u.test(token) && /\p{L}/u.test(token);
// The is_identifier of the practice answer: a digit and a letter, or five digits or more.
export const isIdentifierOrLongNumber = (token) => isIdentifier(token) || (token.match(/\p{Nd}/gu) ?? []).length >= 5;

// A token cut into the punctuation at its start, its core, and the punctuation at its end.
export function partsOf(token, ends) {
  let from = 0;
  let to = token.length;
  while (from < to && ends.includes(token[from])) from += 1;
  while (to > from && ends.includes(token[to - 1])) to -= 1;
  return [token.slice(0, from), token.slice(from, to), token.slice(to)];
}

// identifiers: the identifiers of a text, in capitals and without the punctuation at their ends, each one once.
export function identifiers(text, ends, test = isIdentifier) {
  const found = new Set();
  for (const token of text.trim().split(/\s+/)) {
    const core = partsOf(token, ends)[1].toUpperCase();
    if (test(core)) found.add(core);
  }
  return [...found].sort();
}

// by_similarity: what shipped, the numbers of the k most similar chunks, from 1, the most similar first.
export const bySimilarity = (scores, k) => scores.map((unused, index) => index + 1).sort((one, other) => scores[other - 1] - scores[one - 1]).slice(0, k);

// by_identifier: the k most similar chunks among those that hold every identifier of the query.
export function byIdentifier(query, chunks, scores, k, ends, test = isIdentifier) {
  const wanted = identifiers(query, ends, test);
  return bySimilarity(scores, scores.length).filter((number) => { const held = identifiers(chunks[number - 1], ends, test); return wanted.every((one) => held.includes(one)); }).slice(0, k);
}

export function buildTrace(data) {
  const { chunks, queries, k, ends, practice } = data;
  return { k, chunks: chunks.map((text) => ({ text, identifiers: identifiers(text, ends) })),
    queries: queries.map(([text, scores]) => ({ text, wanted: identifiers(text, ends), scores, shipped: bySimilarity(scores, k), holding: byIdentifier(text, chunks, scores, chunks.length, ends), rule: byIdentifier(text, chunks, scores, k, ends) })),
    practice: { query: practice.query, wanted: identifiers(practice.query, ends, isIdentifierOrLongNumber), shipped: bySimilarity(practice.scores, k), rule: byIdentifier(practice.query, practice.chunks, practice.scores, k, ends, isIdentifierOrLongNumber) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks with their
// similarity, what shipped hands over, the identifiers, what the rule hands
// over, a code that no chunk holds, the two results, and the practice
// variation.
const DURATION = { chunks: 4.2, shipped: 4.4, ids: 4.8, rule: 4.4, unknown: 4.8, totals: 4.2, practice: 4.4 };

// "2", "2 and 6", "2, 3, and 6".
export const listOf = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [asked, other] = trace.queries;
  const code = asked.wanted[0];
  const holding = [...asked.holding].sort((one, another) => one - another);
  const small = holding.filter((number) => !trace.chunks[number - 1].text.includes(code));
  const first = trace.chunks[asked.shipped[0] - 1].identifiers[0];
  push('chunks', `${trace.chunks.length} help chunks, each with its similarity to the query: ${asked.text}`);
  push('shipped', `As shipped, the ${trace.k} most similar chunks are handed to the model: chunks ${listOf(asked.shipped)}. The first is about ${first}, another error.`);
  push('ids', `A token with a digit and a letter is an identifier. The query holds ${code}, and so do the chunks ${listOf(holding)}${small.length ? `, chunk ${listOf(small)} in small letters` : ''}.`);
  push('rule', `Only those ${holding.length} chunks are candidates, and the ${trace.k} most similar of them are handed over: chunks ${listOf(asked.rule)}.`);
  push('unknown', `Asked about ${other.wanted[0]}, what shipped hands over the chunks ${listOf(other.shipped)} again. No chunk holds ${other.wanted[0]}, so the rule hands over none, and the assistant can say so.`);
  push('totals', `The similarities are nearly the same both times. What shipped cannot tell ${code} from ${first}, or a code that has a page from one that has none.`);
  push('practice', `Practice variation: an order number has no letter. With five digits or more as an identifier too, order ${trace.practice.wanted[0]} gets the chunks ${listOf(trace.practice.rule)} in place of ${listOf(trace.practice.shipped)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Each part comes into its place: a row or a text rises DROP px into it as it fades in, a bar grows from its left,
// and a ring closes on what a step points at from CLOSE_IN px out, then fades. Every part is in its place, and every
// ring gone, before its step ends, so that each step ends on the picture at rest.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GROW = 0.5;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8', VIOLET = '#b78cff';
export const X_NAME = 28, X_NUM = 44, X_BAR = 54, BAR_SCALE = 56, BAR_H = 8, X_SCORE = 116, X_TEXT = 156, X_SHIPPED = 690, X_RULE = 790, QUERY_Y = 76, ROW_TOP = 122, ROW = 27, CHAR = 6.3, OTHER_Y = 296, FADED = 0.4;
export const rowY = (index) => ROW_TOP + index * ROW;

// The lines under the chunks, each in the pieces that a ring points into, which make up the line when they are
// joined: what each way hands over for the second query, the two results, and the result of the practice variation.
export function linesOf(trace) {
  const [asked, other] = trace.queries;
  const first = trace.chunks[asked.shipped[0] - 1].identifiers[0];
  return {
    otherShipped: ['as shipped: ', `chunks ${listOf(other.shipped)}`, ' are handed over again'],
    otherRule: other.rule.length ? ['by the rule: ', `chunks ${listOf(other.rule)}`] : ['by the rule: ', `no chunk holds ${other.wanted[0]}`, ', and ', 'none is handed over'],
    shipped: [`as shipped, the ${trace.k} most similar: `, `chunks ${listOf(asked.shipped)} for both queries`, ', ', `the first of them about ${first}`],
    rule: ['by the rule: ', `chunks ${listOf(asked.rule)} for ${asked.wanted[0]}`, ', and ', `no chunk for ${other.wanted[0]}`],
    practice: ['practice: five digits or more are an identifier too; ', `order ${trace.practice.wanted[0]}`, ' gets ', `chunks ${listOf(trace.practice.rule)}`, ' in place of ', listOf(trace.practice.shipped)],
  };
}

// Where an identifier stands in a line, for a ring on it: the text before it (the tokens before it, and the
// punctuation at its start) and the identifier as it is written there; null when the line does not hold it, or when
// there is no identifier to look for.
export function spotOf(text, code, ends) {
  const words = text.split(' ');
  const place = words.findIndex((token) => partsOf(token, ends)[1].toUpperCase() === code);
  if (place < 0) return null;
  const [lead, core] = partsOf(words[place], ends);
  return [`${words.slice(0, place).map((token) => `${token} `).join('')}${lead}`, core];
}

// The drawable state at `elapsed` seconds: how much of each part is drawn, the caption, and the motion: how far
// each part has come into its place, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = trace.chunks.length;
  const { ends } = data;
  const [asked, other] = trace.queries;
  // The moment that the place-th of `total` parts is counted in, when they come one after another over `span`
  // seconds from `from`.
  const at = (from, span, place, total) => from + span * place / Math.max(1, total);
  const motion = {
    // Each chunk rises into its row as it fades in, one after another, and its bar grows from its left a tenth of a
    // second later.
    rows: trace.chunks.map((chunk, index) => state('chunks', at(0.4, 2.6, index, count), 2.6 / Math.max(1, count))),
    bars: trace.chunks.map((chunk, index) => state('chunks', at(0.4, 2.6, index, count) + 0.1, GROW)),
    // What each way hands over rises in, the most similar chunk first.
    shipped: asked.shipped.map((number, rank) => state('shipped', 0.5 + 0.4 * rank, COME)),
    ruled: asked.rule.map((number, rank) => state('rule', 1.5 + 0.4 * rank, COME)),
    texts: { otherQuery: state('unknown', 0.4, 0.5), otherShipped: state('unknown', 1.5, 0.5), otherRule: state('unknown', 2.8, 0.5), shippedLine: state('totals', 0.5, 0.5), ruleLine: state('totals', 1.4, 0.5), practiceLine: state('practice', 0.6, 0.5) },
  };

  // The rings: what each step points at, each closing in 0.3 seconds and fading in 0.4 more, gone before its step
  // ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, ahead, text) => ({ x, y, before: ahead, text });
  const lines = linesOf(trace);
  // The chunks: the similarity of each as its row lands, and then the query that they are similar to.
  trace.chunks.forEach((chunk, index) => ringOn(part(X_SCORE, rowY(index), '', asked.scores[index].toFixed(2)), INK, 'chunks', at(0.4, 2.6, index + 1, count)));
  ringOn(part(X_NAME + 50, QUERY_Y, '', asked.text), INK, 'chunks', 3.3);
  // As shipped: each chunk handed over as it lands, and then the code of the first of them, another error.
  asked.shipped.forEach((number, rank) => ringOn(part(X_SHIPPED, rowY(number - 1), '', 'handed over'), RED, 'shipped', 0.5 + 0.4 * rank + COME));
  const top = trace.chunks[asked.shipped[0] - 1];
  const topSpot = spotOf(top.text, top.identifiers[0], ends);
  if (topSpot) ringOn(part(X_TEXT, rowY(asked.shipped[0] - 1), ...topSpot), INK, 'shipped', 0.5 + 0.4 * asked.shipped.length + 0.2 + COME);
  // The identifiers: the code of the query as it turns green, then those of each chunk as it is marked, green for
  // the code of the query and violet for another.
  const querySpot = spotOf(asked.text, asked.wanted[0], ends);
  if (querySpot) ringOn(part(X_NAME + 50, QUERY_Y, ...querySpot), GREEN, 'ids', 0.5);
  trace.chunks.forEach((chunk, index) => chunk.identifiers.forEach((found) => {
    const spot = spotOf(chunk.text, found, ends);
    if (spot) ringOn(part(X_TEXT, rowY(index), ...spot), asked.wanted.includes(found) ? GREEN : VIOLET, 'ids', at(1.2, 2.8, index, count));
  }));
  // By the rule: the similarity of each candidate, the most similar first, then each chunk handed over as it lands.
  asked.holding.forEach((number, rank) => ringOn(part(X_SCORE, rowY(number - 1), '', asked.scores[number - 1].toFixed(2)), INK, 'rule', at(1.1, 0.4, rank, asked.holding.length - 1)));
  asked.rule.forEach((number, rank) => ringOn(part(X_RULE, rowY(number - 1), '', 'handed over'), GREEN, 'rule', 1.5 + 0.4 * rank + COME));
  // A code that no chunk holds: the code of the second query, what shipped hands over for it again, and what the
  // rule hands over.
  const otherSpot = spotOf(other.text, other.wanted[0], ends);
  if (otherSpot) ringOn(part(X_NAME + 50, OTHER_Y, ...otherSpot), GREEN, 'unknown', 1.0);
  ringOn(part(X_NAME + 50, OTHER_Y + 18, lines.otherShipped[0], lines.otherShipped[1]), RED, 'unknown', 2.1);
  ringOn(part(X_NAME + 50, OTHER_Y + 36, lines.otherRule[0], lines.otherRule[1]), GREEN, 'unknown', 3.4);
  if (lines.otherRule.length > 2) ringOn(part(X_NAME + 50, OTHER_Y + 36, lines.otherRule.slice(0, 3).join(''), lines.otherRule[3]), GREEN, 'unknown', 3.8);
  // The two results, and the result of the practice variation.
  ringOn(part(X_NAME, 368, lines.shipped[0], lines.shipped[1]), RED, 'totals', 1.1);
  ringOn(part(X_NAME, 368, lines.shipped.slice(0, 3).join(''), lines.shipped[3]), RED, 'totals', 1.4);
  ringOn(part(X_NAME, 386, lines.rule[0], lines.rule[1]), GREEN, 'totals', 2.0);
  ringOn(part(X_NAME, 386, lines.rule.slice(0, 3).join(''), lines.rule[3]), GREEN, 'totals', 2.4);
  ringOn(part(X_NAME, 404, lines.practice[0], lines.practice[1]), AMBER, 'practice', 1.2);
  ringOn(part(X_NAME, 404, lines.practice.slice(0, 3).join(''), lines.practice[3]), AMBER, 'practice', 1.6);
  ringOn(part(X_NAME, 404, lines.practice.slice(0, 5).join(''), lines.practice[5]), AMBER, 'practice', 2.0);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, ends: data.ends,
    // The chunks that are shown so far, and the chunks whose identifiers are marked.
    rows: state('chunks', 0.4, 2.6) * count,
    shipped: state('shipped', 0.5, 0.6),
    wanted: state('ids', 0.4, 0.5),
    marked: state('ids', 1.2, 2.8) * count,
    dim: state('rule', 0.5, 0.6),
    ruled: state('rule', 1.5, 0.6),
    otherQuery: state('unknown', 0.4, 0.5),
    otherShipped: state('unknown', 1.5, 0.5),
    otherRule: state('unknown', 2.8, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The motion of a scene that has none: every part in its place, and no ring.
const REST = { rings: [] };
// How far a part has come: all the way when the scene has no motion for it.
const got = (list, key) => (list === undefined ? 1 : list[key]);
// How far a part still is from its place, at a progress.
const away = (progress) => DROP * (1 - ease(progress));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The width of a text at the size of the rows: what the canvas measures, or six tenths of the size for each letter.
export function widthOf(ctx, text) {
  ctx.font = `10.5px ${MONO}`;
  return ctx.measureText(text)?.width ?? text.length * CHAR;
}
// The box of a ring: around a part of a text, 2 px out, from its top to a little under its foot.
function boxOf(ctx, ring) {
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - 2, ring.y - 9 - 2, widthOf(ctx, ring.text) + 4, 11 + 4];
}

// A line of text, token by token: an identifier is drawn in the color that `colorOf` gives for it, and all the rest in ink.
function tokens(ctx, text, x, y, ends, colorOf) {
  let at = x;
  for (const token of text.split(' ')) {
    const [lead, core, tail] = partsOf(token, ends);
    const color = isIdentifier(core) ? colorOf(core.toUpperCase()) : INK;
    // Neighbors of one color are drawn as one text, so a word keeps its punctuation.
    const pieces = [];
    for (const [piece, tint] of [[lead, INK], [core, color], [tail, INK]]) {
      if (!piece) continue;
      if (pieces.length > 0 && pieces[pieces.length - 1][1] === tint) pieces[pieces.length - 1][0] += piece;
      else pieces.push([piece, tint]);
    }
    for (const [piece, tint] of pieces) {
      label(ctx, piece, at, y, tint);
      at += widthOf(ctx, piece);
    }
    at += widthOf(ctx, ' ');
  }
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
  const m = scene.motion ?? REST;
  // How far a line still is from its place: it rises into it as it fades in.
  const off = (key) => away(got(m.texts, key));
  const { trace, ends } = scene;
  const [asked, other] = trace.queries;
  const lines = linesOf(trace);
  label(ctx, 'six help chunks and a query with an error code: the most similar, and the ones that hold the code', X_NAME, 30, INK, 13);
  label(ctx, 'a row is a chunk with its similarity to the query; green is the code of the query, and violet is another code', X_NAME, 50, DIM);

  // The query: its identifier turns green when the rule starts to look for it.
  label(ctx, 'query:', X_NAME, QUERY_Y, DIM);
  tokens(ctx, asked.text, X_NAME + 50, QUERY_Y, ends, () => (scene.wanted > 0 ? GREEN : INK));
  label(ctx, 'similarity', X_BAR, 98, DIM, 9.5);
  label(ctx, 'chunk', X_TEXT, 98, DIM, 9.5);
  label(ctx, 'as shipped', X_SHIPPED, 98, scene.shipped > 0 ? RED : DIM, 9.5);
  label(ctx, 'by the rule', X_RULE, 98, scene.ruled > 0 ? GREEN : DIM, 9.5);

  trace.chunks.forEach((chunk, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const number = index + 1;
    // A row rises into its place as it fades in.
    const y = rowY(index) + away(got(m.rows, index));
    const holds = asked.holding.includes(number);
    const marked = clamp01(scene.marked - index) > 0;
    // A chunk that does not hold the code of the query fades when the rule has made its candidates.
    const alpha = appear * (holds ? 1 : 1 - (1 - FADED) * scene.dim);
    ctx.globalAlpha = alpha;
    label(ctx, `${number}`, X_NUM, y, DIM, 10.5, 'right');
    // Its bar grows from its left.
    const grown = got(m.bars, index);
    if (grown > 0) {
      ctx.fillStyle = SLATE;
      ctx.fillRect(X_BAR, y - BAR_H, asked.scores[index] * BAR_SCALE * ease(grown), BAR_H);
    }
    label(ctx, asked.scores[index].toFixed(2), X_SCORE, y, DIM);
    tokens(ctx, chunk.text, X_TEXT, y, ends, (code) => (marked ? (asked.wanted.includes(code) ? GREEN : VIOLET) : INK));
    ctx.globalAlpha = 1;
    // What each way hands over rises in, the most similar chunk first; at rest it fades in with its step.
    const shippedRank = asked.shipped.indexOf(number), ruleRank = asked.rule.indexOf(number);
    if (shippedRank >= 0) { const come = m.shipped?.[shippedRank]; say(Math.min(appear, come ?? scene.shipped), 'handed over', X_SHIPPED, y + away(come ?? 1), RED); }
    if (ruleRank >= 0) { const come = m.ruled?.[ruleRank]; say(come ?? scene.ruled, 'handed over', X_RULE, y + away(come ?? 1), GREEN); }
  });

  // The second query: a code that no chunk holds.
  if (scene.otherQuery > 0) {
    ctx.globalAlpha = scene.otherQuery;
    label(ctx, 'query:', X_NAME, OTHER_Y + off('otherQuery'), DIM);
    tokens(ctx, other.text, X_NAME + 50, OTHER_Y + off('otherQuery'), ends, () => GREEN);
    ctx.globalAlpha = 1;
  }
  say(scene.otherShipped, lines.otherShipped.join(''), X_NAME + 50, OTHER_Y + 18 + off('otherShipped'), RED);
  say(scene.otherRule, lines.otherRule.join(''), X_NAME + 50, OTHER_Y + 36 + off('otherRule'), GREEN);

  say(scene.shippedLine, lines.shipped.join(''), X_NAME, 368 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_NAME, 386 + off('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practice.join(''), X_NAME, 404 + off('practiceLine'), AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 441, 26, BAR_H);
  label(ctx, 'similarity to the query', x + 34, 449);
  x += 230;
  label(ctx, 'E-4012', x, 449, GREEN);
  label(ctx, 'the code of the query', x + 48, 449);
  x += 230;
  label(ctx, 'E-4021', x, 449, VIOLET);
  label(ctx, 'another code', x + 48, 449);
  ctx.globalAlpha = 1;

  // The rings, over everything else: each closes in on its part of a text, and then fades.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
