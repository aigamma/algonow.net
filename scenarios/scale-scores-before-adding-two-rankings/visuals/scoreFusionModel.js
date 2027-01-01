// The lesson's animation, without a DOM: the same weighted_sum, scaled, fused,
// and ranked as solution.py (and the practice answer's fused_all), run on the
// same scores (python/fixtures/scores.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// The arithmetic is written in the order the Python has it, so that every sum
// is the same number to the last digit. After each rest the figure replays two
// further searches, and buildTrace refuses any scores it cannot draw
// truthfully.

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

// ------------------------------------------------------------------ limits

// The figure draws any search whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further searches (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused
// here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these scores cannot be drawn truthfully: ';
export const FIELDS = ['question', 'weight', 'top', 'answers', 'keyword', 'vector', 'practice'];
export const CHUNKS = 7;                 // the title counts seven chunks, and for an eighth row the divider would grow down into the line at 336 px
export const FEWEST_IN_BOTH = 2;         // the caption says that they "are in both lists"
export const MOST_IN_BOTH = 4;           // their white rings close 0.2 s apart, and the fourth has closed when they fade, at 3.6 s
export const PLACES_CLEAR = 448;         // a sum as shipped ends 4 px before the places as shipped, written from 452 px
export const RIGHT = 872;                // the lines at the foot end within 872 px: 28 px from the right edge, as the figure starts 28 px from the left
export const LONGEST_LINE = 133;         // a line at the foot, written from 28 px: 133 characters end at 865.9, and 134 at 872.2
export const CHAR = 6.3;                 // a character of the 10.5 px text, 0.6 em, as the audits measure it
const NAME = /^[A-Za-z0-9]{1,7}$/;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// Where the sum as shipped of a chunk ends: written 6 px after its bar, which grows 26 px a point from 200 px, in
// characters of 6.3 px.
export const shippedEndOf = (chunk, weight) => {
  const parts = partsOf(chunk, weight);
  return SHIPPED_X + parts.keyword + parts.vector + 6 + chunk.shipped.toFixed(3).length * CHAR;
};

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { question, weight, top, answers, keyword, vector, practice } = data;
  if (!(typeof question === 'string' && question.length > 0)) cannotDraw(`the question is ${shown(question)}: a text of one character or more`);
  if (weight !== 0.5) cannotDraw(`the weight is ${shown(weight)}: 0.5, as the captions say that the two scores are added half and half`);
  if (top !== 3) cannotDraw(`the top is ${shown(top)}: 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side`);
  if (!isRecord(keyword)) cannotDraw(`the keyword scores are ${shown(keyword)}: a record of the names of chunks and their scores`);
  if (!isRecord(vector)) cannotDraw(`the vector scores are ${shown(vector)}: a record of the names of chunks and their scores`);
  const unnamed = [...Object.keys(keyword), ...Object.keys(vector)].find((name) => !NAME.test(name));
  if (unnamed !== undefined) {
    cannotDraw(`a chunk is named ${shown(unnamed)}: 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces`);
  }
  const inherited = [...Object.keys(keyword), ...Object.keys(vector)].find((name) => Object.hasOwn(Object.prototype, name));
  if (inherited !== undefined) {
    cannotDraw(`a chunk is named ${inherited}: not a name that every record answers to, as the figure looks each chunk up by its name in both lists, and in the list that lacks ${inherited} it would find the record's own ${inherited}`);
  }
  const unscored = Object.keys(keyword).find((name) => !(isNumber(keyword[name]) && keyword[name] >= 0));
  if (unscored !== undefined) cannotDraw(`the keyword score of ${unscored} is ${shown(keyword[unscored])}: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar`);
  const unlike = Object.keys(vector).find((name) => !(isNumber(vector[name]) && vector[name] >= 0 && vector[name] < 1 && scoreText(vector[name]) !== '1.00'));
  if (unlike !== undefined) {
    cannotDraw(`the similarity of ${unlike} is ${shown(vector[unlike])}: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar`);
  }
  const shipped = fusedShipped(keyword, vector, weight);
  const chunks = Object.keys(shipped).sort().map((name) => ({ name, keyword: keyword[name] ?? null, vector: vector[name] ?? null, shipped: shipped[name] }));
  if (chunks.length !== CHUNKS) {
    cannotDraw(`the two lists score ${counted(chunks.length, 'chunk', 'chunks')}: ${CHUNKS}, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px`);
  }
  const wide = chunks.find((chunk) => shippedEndOf(chunk, weight) > PLACES_CLEAR);
  if (wide) {
    cannotDraw(`the sum as shipped of ${wide.name}, ${wide.shipped.toFixed(3)}, ends at ${shippedEndOf(wide, weight).toFixed(1)} px: at most ${PLACES_CLEAR}, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px`);
  }
  const both = chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  if (!(both.length >= FEWEST_IN_BOTH && both.length <= MOST_IN_BOTH)) {
    cannotDraw(`${counted(both.length, 'chunk is', 'chunks are')} in both lists: ${FEWEST_IN_BOTH} to ${MOST_IN_BOTH}, as the caption says that they "are in both lists", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s`);
  }
  for (const [list, scores] of [['keyword', keyword], ['vector', vector]]) {
    const values = Object.values(scores);
    const [high, low] = [scoreText(Math.max(...values)), scoreText(Math.min(...values))];
    const highest = values.filter((value) => scoreText(value) === high).length;
    const lowest = values.filter((value) => scoreText(value) === low).length;
    if (highest !== 1 || lowest !== 1) {
      cannotDraw(`the ${list} list has ${counted(highest, 'score', 'scores')} written as its highest, ${high}, and ${counted(lowest, 'score', 'scores')} as its lowest, ${low}: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list`);
    }
  }
  const names = chunks.map((chunk) => chunk.name);
  if (!(Array.isArray(answers) && answers.length >= 2 && answers.every((name) => names.includes(name)) && new Set(answers).size === answers.length)) {
    cannotDraw(`the answers are ${shown(answers)}: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out`);
  }
  if (!keyed(practice, ['recent', 'weights'])) cannotDraw(`the practice is ${shown(practice)}: exactly a third list, recent, and the weights`);
  const { recent, weights } = practice;
  if (!(isRecord(recent) && Object.keys(recent).length > 0 && Object.keys(recent).every((name) => names.includes(name) && isNumber(recent[name]) && recent[name] >= 0 && recent[name] <= 1))) {
    cannotDraw(`the third list is ${shown(recent)}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows`);
  }
  if (!(Array.isArray(weights) && weights.length === 3 && weights.every((one) => isNumber(one) && one >= 0.01 && one <= 0.99))) {
    cannotDraw(`the weights are ${shown(weights)}: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list`);
  }
}

// The two lines at the foot that grow with the names, written by one function each for the drawing and for the limits.
export const shippedLineOf = (order, top, answers, hits) => `as shipped the first ${top} are ${order.slice(0, top).join(' ')}, which is the keyword order: ${hits} of ${answers.length} answering chunks, and ${answers.filter((name) => !order.slice(0, top).includes(name)).map((name) => `${name} is ${ordinal(order.indexOf(name) + 1)} of ${order.length}`).join(', ')}`;
export const practiceLineOf = (weights, top, order) => `practice: with a third list and the weights ${weights.join(' ')}, the first ${top} are ${order.slice(0, top).join(' ')}`;

// What the captions say of the sums holds, and the lines at the foot end within the right edge.
function refuseTrace(trace) {
  const { top, answers, chunks, keywordOrder, shippedOrder, ruleOrder, found: hits, practice } = trace;
  if (!(keywordOrder.length >= top && keywordOrder.every((name, place) => shippedOrder[place] === name))) {
    cannotDraw(`as shipped the order is ${shippedOrder.join(' ')}, and that of the keyword scores ${keywordOrder.join(' ')}: the chunks of the keyword list first, in its order, and ${top} or more of them, as the captions say that the sum as shipped is the keyword order, and that its first ${top} are that order's`);
  }
  if (hits.shipped !== 1) cannotDraw(`as shipped ${hits.shipped} of the answering chunks ${hits.shipped === 1 ? 'is' : 'are'} among the first ${top}: 1, as the caption says "1 is among them"`);
  const best = chunks.find((chunk) => chunk.name === ruleOrder[0]);
  const vectorBest = chunks.find((chunk) => chunk.scaledVector === 1).name;
  if (!(best.scaledKeyword !== null && best.scaledVector !== null && best.scaledKeyword >= 0.5 && best.scaledVector >= 0.5 && best.name !== vectorBest)) {
    cannotDraw(`the best with the rule is ${best.name}, at ${shown(best.scaledKeyword)} on the keyword scale and ${shown(best.scaledVector)} on the vector scale, and the best of the vector list is ${vectorBest}: a chunk of both lists, at 0.5 or more on each scale, and not ${vectorBest}, as the caption says that it is high in both lists, and names the best of the vector list beside it`);
  }
  if (hits.rule < 2) cannotDraw(`with the rule ${hits.rule} of the answering chunks ${hits.rule === 1 ? 'is' : 'are'} among the first ${top}: 2 or more, as the caption counts them in the plural, and green rings close on them`);
  for (const [what, line] of [['as shipped', shippedLineOf(shippedOrder, top, answers, hits.shipped)], ['of the practice', practiceLineOf(practice.weights, top, practice.order)]]) {
    if (line.length > LONGEST_LINE) {
      cannotDraw(`the line ${what} has ${line.length} characters: at most ${LONGEST_LINE}, which written from 28 px end at 865.9, within ${RIGHT}, 28 px from the right edge as the figure starts 28 px from the left`);
    }
  }
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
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
  say(scene.shippedLine, shippedLineOf(orders.shipped, top, answers, hits.shipped), LEFT, 336 + away(scene.shippedLine), RED);
  say(scene.ruleLine, `with the rule the first ${top} are ${orders.rule.slice(0, top).join(' ')}: ${hits.rule} of ${answers.length} answering chunks`, LEFT, 354 + away(scene.ruleLine), GREEN);
  say(scene.totalsLine, `as shipped the similarity adds ${Math.max(...scene.chunks.map((chunk) => (1 - scene.weight) * (chunk.vector ?? 0))).toFixed(3)} at most; on one scale each list adds up to ${scene.weight}`, LEFT, 372 + away(scene.totalsLine), INK);
  say(scene.practiceLine, practiceLineOf(scene.practice.weights, top, scene.practice.order), LEFT, 390 + away(scene.practiceLine), AMBER);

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
