// The lesson's animation, without a DOM: the same by_score, top_shipped,
// top_capped, count, and answering as solution.py (and the practice answer's
// top_capped, which fills free places), run on the same twelve chunks
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further sets of chunks, and
// buildTrace refuses any input it cannot draw truthfully.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// by_score: the chunks from the best score down; of two equal scores, by id.
export function byScore(scored) {
  return [...scored].sort((one, other) => (other.score - one.score) || (one.id < other.id ? -1 : (one.id > other.id ? 1 : 0)));
}

// top_shipped: the k best scores, whatever they come from.
export const topShipped = (scored, k) => byScore(scored).slice(0, k);

// top_capped: the k best scores among which no document has more than `cap`.
export function topCapped(scored, k, cap) {
  const chosen = [];
  const taken = {};
  for (const chunk of byScore(scored)) {
    if (chosen.length === k) break;
    const { document } = chunk;
    if ((taken[document] || 0) >= cap) continue;
    taken[document] = (taken[document] || 0) + 1;
    chosen.push(chunk);
  }
  return chosen;
}

// top_capped from the practice answer: places that the cap leaves free are filled with the best chunks that were passed over.
export function topCappedFilled(scored, k, cap) {
  const chosen = [];
  const passed = [];
  const taken = {};
  for (const chunk of byScore(scored)) {
    const { document } = chunk;
    if (chosen.length < k && (taken[document] || 0) < cap) {
      taken[document] = (taken[document] || 0) + 1;
      chosen.push(chunk);
    } else passed.push(chunk);
  }
  const free = k - chosen.length;
  return byScore([...chosen, ...passed.slice(0, Math.max(free, 0))]);
}

export const count = (chunks, document) => chunks.filter((chunk) => chunk.document === document).length;
export const answering = (chunks, answers) => chunks.filter((chunk) => answers.includes(chunk.id)).length;
const idsOf = (chunks) => chunks.map((chunk) => chunk.id);

// ------------------------------------------------------------------ limits
// The figure draws any twelve chunks whose two contexts it can tell truthfully and whose picture fits: the lesson's own
// and two further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is
// refused here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these chunks cannot be drawn truthfully: ';
export const FIELDS = ['k', 'cap', 'answers', 'scored'];
export const CHUNK_FIELDS = ['id', 'document', 'score'];
// The title counts twelve chunks, and five places in the context.
export const COUNT = 12;
export const PLACES = 5;
// The cap of the lesson: with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3
// or more at most one chunk of the handbook as shipped would stay outside, where the price names two.
export const CAP = 2;
// The four documents that the key names and colors, in its order.
export const DOCUMENTS = ['handbook', 'refund-policy', 'billing-faq', 'release-notes'];
// An id is written from 56 px: 22 characters of 6.3 px, 0.6 em, end at 194.6 px, short of the bar at 196, and 23 would
// reach 200.9.
export const LONGEST = 22;
// A score is written with two decimals, 8 px past the end of its bar, which is 200 px a point long: from 0.01, a bar of
// 2 px, to 0.93, whose score ends at 415.2 px, short of the mark of a chunk that answers at 416; 0.94 would reach 417.2.
export const SCORES = [0.01, 0.93];
const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const asText = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const asList = (value) => (Array.isArray(value) ? `a list of ${value.length}` : asText(value));
// An id is its document's name, a # and a number, as the figure writes the id and colors the bar by the document.
const isId = (id, document) => typeof id === 'string' && id.length <= LONGEST && id.startsWith(`${document}#`) && /^[0-9]+$/.test(id.slice(document.length + 1));
// A score that the figure writes as it is: a number of two decimals, in its range.
const isScore = (score) => typeof score === 'number' && score >= SCORES[0] && score <= SCORES[1] && Math.round(score * 100) / 100 === score;
function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw('the input holds exactly k, cap, answers and scored');
  const { k, cap, answers, scored } = data;
  if (k !== PLACES) cannotDraw(`k is ${asText(k)}: ${PLACES}, as the title counts five places in the context`);
  if (cap !== CAP) {
    cannotDraw(`the cap is ${asText(cap)}: ${CAP}, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two`);
  }
  if (!(Array.isArray(scored) && scored.length === COUNT)) cannotDraw(`scored is ${asList(scored)}: a list of ${COUNT}, as the title counts twelve chunks`);
  const odd = (holds) => scored.findIndex((chunk) => !holds(chunk));
  let place = odd((chunk) => keyed(chunk, CHUNK_FIELDS));
  if (place >= 0) cannotDraw(`chunk ${place + 1} is ${asText(scored[place])}: exactly an id, a document and a score`);
  place = odd((chunk) => DOCUMENTS.includes(chunk.document));
  if (place >= 0) cannotDraw(`the document of chunk ${place + 1} is ${asText(scored[place].document)}: one of ${DOCUMENTS.join(', ')}, as the key names four documents and gives each its color`);
  place = odd((chunk) => isId(chunk.id, chunk.document));
  if (place >= 0) {
    cannotDraw(`the id of chunk ${place + 1} is ${asText(scored[place].id)}: its document's name, a # and a number, in at most ${LONGEST} characters, as the figure writes the id from 56 px and colors its bar by the document, and ${LONGEST} characters end at 194.6 px, short of the bar at 196`);
  }
  place = odd((chunk) => isScore(chunk.score));
  if (place >= 0) {
    cannotDraw(`the score of chunk ${place + 1} is ${asText(scored[place].score)}: a number of two decimals from ${SCORES[0]} to ${SCORES[1]}, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that ${SCORES[1]} ends at 415.2 px, short of the mark of a chunk that answers, at 416`);
  }
  const ids = scored.map((chunk) => chunk.id);
  const twice = ids.findIndex((id, at) => ids.indexOf(id) !== at);
  if (twice >= 0) cannotDraw(`chunk ${twice + 1} is chunk ${ids.indexOf(ids[twice]) + 1} again: ${COUNT} different ids, as the figure tells the chunks apart by their ids`);
  const held = DOCUMENTS.map((document) => count(scored, document));
  if (held.includes(0)) cannotDraw(`the documents hold ${held.join(', ')} chunks: at least one each, as the practice variation says that a cap of 1 fills four of the five places`);
  if (!held.slice(1).every((chunks) => chunks < held[0])) cannotDraw(`the documents hold ${held.join(', ')} chunks: the handbook more than any other, as the caption calls it one long handbook`);
  const homes = Array.isArray(answers) ? answers.map((id) => scored.find((chunk) => chunk.id === id)?.document) : [];
  if (!(Array.isArray(answers) && answers.length === 2 && homes.every((home) => home !== undefined && home !== 'handbook') && homes[0] !== homes[1])) {
    cannotDraw(`the answers are ${asText(answers)}: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents`);
  }
  const best = topShipped(scored, PLACES);
  if (!(count(best, 'handbook') === 4 && answering(best, answers) === 1)) {
    cannotDraw(`the five best hold ${count(best, 'handbook')} chunks of the handbook and ${answering(best, answers)} of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside`);
  }
  const capped = topCapped(scored, PLACES, CAP);
  if (answering(capped, answers) !== 2) cannotDraw(`with the rule the context holds ${answering(capped, answers)} of the two chunks that answer: both, as the line of the rule says that they are in the context`);
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
  const { k, cap, answers, scored } = data;
  const old = topShipped(scored, k);
  const now = topCapped(scored, k, cap);
  const ordered = byScore(scored);
  const last = idsOf(ordered).indexOf(now[now.length - 1].id);
  const strict = topCapped(scored, k, 1);
  const filled = topCappedFilled(scored, k, 1);
  return {
    k,
    cap,
    chunks: ordered.map((chunk, place) => ({ id: chunk.id, document: chunk.document, score: chunk.score, answers: answers.includes(chunk.id),
      shipped: old.includes(chunk), rule: now.includes(chunk), passed: !now.includes(chunk) && place < last })),
    shipped: { ids: idsOf(old), handbook: count(old, 'handbook'), answering: answering(old, answers) },
    rule: { ids: idsOf(now), handbook: count(now, 'handbook'), answering: answering(now, answers) },
    answers: answers.length,
    practice: { strict: strict.length, filled: idsOf(filled).filter((name) => !idsOf(strict).includes(name)), ids: idsOf(filled) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks in order of score,
// the two that answer, what shipped, the walk of the rule, its result, what
// it costs, and the practice variation.
const DURATION = { intro: 4.2, answers: 4.0, shipped: 4.4, walk: 5.0, result: 4.4, cost: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { chunks, k, cap, shipped, rule, practice } = trace;
  const two = (value) => value.toFixed(2);
  const handbook = chunks.filter((chunk) => chunk.document === 'handbook').length;
  const places = chunks.map((chunk, place) => (chunk.answers ? place + 1 : 0)).filter((place) => place > 0);
  const passed = chunks.filter((chunk) => chunk.passed).map((chunk) => chunk.id);
  const out = chunks.filter((chunk) => chunk.shipped && !chunk.rule);
  const brought = chunks.filter((chunk) => chunk.rule && !chunk.shipped);
  const documents = new Set(chunks.filter((chunk) => chunk.rule).map((chunk) => chunk.document)).size;
  push('intro', `${chunks.length} chunks in order of score. ${handbook} of them are from one long handbook, which uses the words of nearly every question.`);
  push('answers', `${trace.answers} chunks answer the question. They stand at places ${places.join(' and ')}, in two other documents.`);
  push('shipped', `As shipped the ${k} best scores go into the context: ${shipped.handbook} of them from the handbook, and ${shipped.answering} of the ${trace.answers} chunks that answer.`);
  push('walk', `The rule walks down the list and passes over a chunk when its document already has ${cap} in the context: ${and(passed)}.`);
  push('result', `The ${k} places now go to ${documents} documents: ${rule.handbook} chunks from the handbook, and ${rule.answering} of the ${trace.answers} that answer.`);
  push('cost', `The price: ${out.map((chunk) => `${chunk.id} at ${two(chunk.score)}`).join(' and ')} stay outside, for chunks at ${brought.map((chunk) => two(chunk.score)).join(' and ')}.`);
  push('practice', `Practice variation: with a cap of 1 the documents fill ${practice.strict} of the ${k} places. The change fills the last one with ${practice.filled.join(' and ')}, the best chunk that was passed over.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const TINT = { handbook: '#8696b8', 'refund-policy': '#b78cff', 'billing-faq': '#5fd4d0', 'release-notes': '#d98ec2' };
export const LEFT = 28, ROW_TOP = 92, ROW = 20, BAR_X = 196, PER_SCORE = 200, CELL_WIDTH = 118;
export const COLUMN = { tag: 416, shipped: 484, rule: 680 };
export const rowY = (place) => ROW_TOP + place * ROW;
// The tally at the bottom right: for each document, a red segment for each of its chunks in the context as shipped,
// and a green one for each with the rule. The green bar of the handbook stops at the cap while its chunks are passed over.
export const TALLY = { x: 740, bars: 756, top: 356, row: 18, segment: 12, gap: 2 };
export const PRICE_X = COLUMN.rule - 18;      // the way a place goes, from a chunk that leaves to the one that comes in
export const priceX = (index) => PRICE_X - 10 * index;      // one way beside the other, so that each pair can be told apart
export const PRACTICE_X = { from: 884, to: 806 };

// The drawable state at `elapsed` seconds.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const each = (kind, from, index, gap, duration) => state(kind, from + index * gap, duration);
  const { chunks } = trace;
  const reached = chunks.filter((chunk) => chunk.rule || chunk.passed).length;
  // The score bars grow, one row after another.
  const grown = chunks.map((chunk, place) => each('intro', 0.4, place, 0.15, 0.6));
  // As shipped, the k best go into the context one after another; a cell grows into its column.
  const shippedPlaces = chunks.map((chunk, place) => (chunk.shipped ? place : -1)).filter((place) => place >= 0);
  const takenRows = chunks.map((chunk, place) => (chunk.shipped ? each('shipped', 0.5, shippedPlaces.indexOf(place), 0.3, 0.6) : 0));
  // The rule walks down the list: row by row it takes a chunk or passes over it.
  const walked = state('walk', 0.5, 3.2) * reached;
  const decided = chunks.map((chunk, place) => (place < reached ? clamp01(walked - place) : 0));
  // The price: a place goes from each chunk that leaves the context to the chunk that comes in for it.
  const out = chunks.map((chunk, place) => (chunk.shipped && !chunk.rule ? place : -1)).filter((place) => place >= 0);
  const brought = chunks.map((chunk, place) => (chunk.rule && !chunk.shipped ? place : -1)).filter((place) => place >= 0);
  const price = out.map((from, index) => ({ from, to: brought[index], p: each('cost', 0.9, index, 0.9, 1.0) }));
  // The practice variation with a cap of 1: the chunks chosen in turn, and then the free place filled.
  const byId = new Map(chunks.map((chunk, place) => [chunk.id, place]));
  const strict = topCapped(data.scored, trace.k, 1).map((chunk) => byId.get(chunk.id));
  const fills = trace.practice.filled.map((id) => byId.get(id));
  const practice = [...strict, ...fills].map((place, index) => ({ place, filled: index >= strict.length, p: each('practice', 0.9, index, 0.35, 0.6) }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, chunks, k: trace.k, cap: trace.cap, answers: trace.answers,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice, reached,
    grown, takenRows, decided, price, practiceMarks: practice,
    listed: grown.reduce((sum, p) => sum + p, 0),
    tagged: state('answers', 0.5, 0.6),
    taken: takenRows.reduce((sum, p) => sum + p, 0),
    walked,
    cursor: walked > 0 && walked < reached ? walked : null,
    capLine: state('result', 0.9, 0.8),
    shippedLine: state('shipped', 2.8, 0.5),
    ruleLine: state('result', 0.6, 0.5),
    costLine: state('cost', 0.6, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', CELL = '#3a2d2f', FRESH = '#1f4a36';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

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
  const two = (value) => value.toFixed(2);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // A cell that grows from its left edge into its column; its words come when it is wide enough to hold them.
  const cell = (p, x, place, text, fill) => {
    if (p <= 0) return;
    ctx.fillStyle = fill;
    ctx.fillRect(x, rowY(place) + 2, CELL_WIDTH * ease(p), ROW - 4);
    say(clamp01((p - 0.5) * 2), text, x + 8, rowY(place) + 14, INK);
  };
  label(ctx, 'twelve chunks in order of score, and which five go into the context', LEFT, 30, INK, 13);
  label(ctx, 'chunk', LEFT + 28, 80, DIM);
  label(ctx, 'score', BAR_X, 80, DIM);
  label(ctx, `as shipped: the ${scene.k} best`, COLUMN.shipped, 62, RED, 12);
  label(ctx, `with the rule:`, COLUMN.rule, 62, GREEN, 12);
  label(ctx, `at most ${scene.cap} from a document`, COLUMN.rule, 78, GREEN);

  scene.chunks.forEach((chunk, place) => {
    const shown = scene.grown[place];
    if (shown > 0) {
      const wide = chunk.score * PER_SCORE * ease(shown);
      ctx.globalAlpha = Math.min(1, shown * 2);
      label(ctx, String(place + 1), LEFT + 16, rowY(place) + 14, DIM, 10.5, 'right');
      label(ctx, chunk.id, LEFT + 28 - 24 * (1 - ease(shown)), rowY(place) + 14, INK);
      ctx.fillStyle = TINT[chunk.document];
      ctx.fillRect(BAR_X, rowY(place) + 5, wide, ROW - 10);
      label(ctx, two(chunk.score), BAR_X + wide + 8, rowY(place) + 14, DIM);
      ctx.globalAlpha = 1;
    }
    if (chunk.answers) say(scene.tagged, 'answers', COLUMN.tag + 30 * (1 - ease(scene.tagged)), rowY(place) + 14, GREEN);
    if (chunk.shipped) cell(scene.takenRows[place], COLUMN.shipped, place, 'in the context', CELL);
    const decided = scene.decided[place];
    if (chunk.rule) cell(decided, COLUMN.rule, place, 'in the context', FRESH);
    else if (chunk.passed) say(decided, 'passed over', COLUMN.rule + 8 + 16 * (1 - ease(decided)), rowY(place) + 14, RED);
  });
  // The rule's cursor, at the row it is deciding.
  if (scene.cursor !== null) {
    ctx.fillStyle = INK;
    ctx.fillRect(COLUMN.rule - 8, rowY(scene.cursor) + 2, 3, ROW - 4);
  }
  // The price: a mark goes down from each chunk that leaves the context to the chunk that takes its place.
  scene.price.forEach(({ from, to, p }, index) => {
    if (p <= 0) return;
    const x = priceX(index);
    const y = lerp(rowY(from) + 10, rowY(to) + 10, ease(p));
    ctx.fillStyle = AMBER;
    ctx.fillRect(x, rowY(from) + 10, 1, y - rowY(from) - 10);
    ctx.fillRect(x - 3, y - 3, 7, 7);
  });
  // The practice variation: with a cap of 1, each chosen chunk gets a mark that slides in from the right; the place
  // that the cap leaves free is filled last, with a hollow mark.
  if (scene.practiceMarks.some((mark) => mark.p > 0)) say(scene.practiceLine, 'cap 1', PRACTICE_X.to, 62, AMBER);
  for (const { place, filled, p } of scene.practiceMarks) {
    if (p <= 0) continue;
    const x = lerp(PRACTICE_X.from, PRACTICE_X.to, ease(p));
    ctx.fillStyle = AMBER;
    if (filled) {
      ctx.fillRect(x, rowY(place) + 5, 10, 2); ctx.fillRect(x, rowY(place) + 13, 10, 2);
      ctx.fillRect(x, rowY(place) + 5, 2, 10); ctx.fillRect(x + 8, rowY(place) + 5, 2, 10);
    } else ctx.fillRect(x, rowY(place) + 5, 10, 10);
  }

  // The tally: one segment for each chunk in the context, red as shipped and green with the rule, by document.
  const documents = Object.keys(TINT);
  if (scene.takenRows.some((p) => p > 0)) label(ctx, 'by document', TALLY.x, TALLY.top - 8, DIM);
  documents.forEach((document, row) => {
    const y = TALLY.top + row * TALLY.row;
    if (!scene.takenRows.some((p) => p > 0)) return;
    ctx.fillStyle = TINT[document];
    ctx.fillRect(TALLY.x, y, 10, 10);
    const segments = (progress, side) => {
      let n = 0;
      scene.chunks.forEach((chunk, place) => {
        if (chunk.document !== document || progress[place] <= 0) return;
        ctx.fillStyle = side === 0 ? RED : GREEN;
        ctx.fillRect(TALLY.bars + n * (TALLY.segment + TALLY.gap), y + side * 6, TALLY.segment * ease(progress[place]), 4);
        n += 1;
      });
    };
    segments(scene.takenRows, 0);
    segments(scene.chunks.map((chunk, place) => (chunk.rule ? scene.decided[place] : 0)), 1);
  });
  // The cap, drawn down over the tally: no green bar goes past it.
  if (scene.capLine > 0) {
    ctx.fillStyle = GREEN;
    ctx.fillRect(TALLY.bars + scene.cap * (TALLY.segment + TALLY.gap) - 1, TALLY.top - 2, 1, (documents.length * TALLY.row) * ease(scene.capLine));
  }

  const { shipped, rule, practice } = scene;
  const out = scene.chunks.filter((chunk) => chunk.shipped && !chunk.rule);
  const brought = scene.chunks.filter((chunk) => chunk.rule && !chunk.shipped);
  say(scene.shippedLine, `as shipped: ${shipped.handbook} of ${scene.k} chunks are from the handbook, and ${shipped.answering} of the ${scene.answers} answering chunks is in the context`, LEFT, 356, RED);
  say(scene.ruleLine, `with the rule: ${rule.handbook} of ${scene.k} chunks are from the handbook, and ${rule.answering} of the ${scene.answers} answering chunks are in the context`, LEFT, 374, GREEN);
  say(scene.costLine, `the price: chunks at ${out.map((chunk) => two(chunk.score)).join(' and ')} stay outside, for chunks at ${brought.map((chunk) => two(chunk.score)).join(' and ')}`, LEFT, 392, INK);
  say(scene.practiceLine, `practice: with a cap of 1, ${practice.strict} of ${scene.k} places are filled; the change gives the last one to ${practice.filled.join(' and ')}`, LEFT, 410, AMBER);

  // The key: the color of each document.
  let x = LEFT;
  for (const [document, tint] of Object.entries(TINT)) {
    ctx.fillStyle = tint;
    ctx.fillRect(x, 453, 18, 12);
    label(ctx, document, x + 26, 464);
    x += 46 + document.length * 7;
  }
  ctx.globalAlpha = 1;
}
