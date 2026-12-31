// The lesson's animation, without a DOM: the same pack, numbered_context,
// cited, unknown_citations, and shipped_link as solution.py (and the practice
// answer's cited_lists), run on the same hits (python/fixtures/hits.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further inputs (alternate-inputs.json), traced the same way
// (alternate-traces.json); buildTrace refuses any input it cannot draw
// truthfully, with the reason.
//
// One honest shortcut: the random result lists come from Python's seeded
// random generator, which JavaScript cannot replay. Their counts are carried
// in the input (hits.json for the lesson's thousand), pinned by a Python test
// that draws the lists again.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const wordsOf = (text) => text.split(/\s+/).filter(Boolean).length;

// pack from solution.py: a hit that does not fit is skipped, and a shorter one after it may still fit.
export function pack(hits, budget) {
  const kept = [];
  let used = 0;
  for (const [doc, text] of hits) {
    const words = wordsOf(text);
    if (used + words > budget) continue;
    kept.push([doc, text]);
    used += words;
  }
  if (hits.length && !kept.length) throw new RangeError(`no passage fits into a budget of ${budget} words`);
  return kept;
}

// numbered_context from solution.py: the text for the prompt and the source behind each number, from one loop.
export function numberedContext(kept) {
  const lines = [];
  const sources = new Map();
  kept.forEach(([doc, text], index) => {
    lines.push(`[${index + 1}] ${text}`);
    sources.set(index + 1, doc);
  });
  return [lines.join('\n'), sources];
}

// cited from solution.py: the numbers in square brackets, in the order they come. (The Python also reads
// digits of other scripts; the answers of this lesson have none.)
export function cited(answer) {
  const numbers = [];
  for (const part of answer.split('[').slice(1)) {
    const inside = part.split(']')[0];
    if (part.includes(']') && /^[0-9]+$/.test(inside)) numbers.push(Number(inside));
  }
  return numbers;
}

// cited_lists from practice_answer.py: a pair of brackets may hold several numbers with commas between them.
export function citedLists(answer) {
  const numbers = [];
  for (const part of answer.split('[').slice(1)) {
    if (!part.includes(']')) continue;
    const pieces = part.split(']')[0].split(',').map((piece) => piece.trim());
    if (pieces.every((piece) => /^[0-9]+$/.test(piece))) numbers.push(...pieces.map(Number));
  }
  return numbers;
}

// unknown_citations from solution.py: the numbers an answer cites that are not in the list of sources.
export function unknownCitations(answer, sources) {
  return [...new Set(cited(answer))].filter((number) => !sources.has(number)).sort((a, b) => a - b);
}

// shipped_link from solution.py: a citation is looked up in the retriever's hits.
export const shippedLink = (number, hits) => hits[number - 1][0];

// ------------------------------------------------------------------ limits

// The inputs the figure can draw truthfully. Any other is refused with the first limit it breaks, in words that say
// what would go wrong.
export const PREFIX = 'these hits cannot be drawn truthfully: ';
export const FIELDS = ['hits', 'budget', 'answer', 'practice', 'random'];
export const RANDOM_FIELDS = ['lists', 'prompts', 'withWrong', 'numbers', 'wrong', 'empty'];
export const HITS = 5;               // the packing tries a hit every 0.8 s, and its cursor leaves at 4.4 s, after the fifth
export const DOC_MAX = 21;           // a document of 21 characters at 80 px ends at 212 px, 10 px before its word count at 222
export const WORDS_MAX = 99;         // a skipped hit's sum, "99 + 99 = 198, over 99: skipped" at 300 px, ends at 495 px, inside the frame of the cursor at 512 px
export const LINE_MAX = 75;          // a line of the context of 75 characters ends at 501 px, 19 px before the sources at 520
export const ANSWER_MAX = 180;       // typed at 55 characters a second from 0.6 s, the answer is written out by 3.9 s of its 4-second step
export const ANSWER_LINE = 130;      // a line of the answer of 130 characters ends at 847 px, inside the margin at 872
export const ANSWER_LINES = 3;       // a fourth line would run into the row of the first citation
export const CITATIONS = [2, 4];     // the captions name the last citation apart from one or more before it; a fifth row would run into the counts
export const NUMBER_MAX = Number.MAX_SAFE_INTEGER;   // a number of the practice that JavaScript holds exactly
export const WIDE = 130;             // a line across the figure of 130 characters ends at 847 px, inside the margin at 872
export const COUNT_MAX = 999999;     // the counts of the random lists: six digits at most
export const PACE = 60;              // characters a second that a caption can be read at
const DOC = /^[a-z0-9][a-z0-9._-]*$/;
const TEXT = /^[!-~]+(?: [!-~]+)*$/;  // words of printable ASCII one space apart: both languages split, count and read them alike
const why = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const isText = (value) => typeof value === 'string' && TEXT.test(value);
const shown = (value) => JSON.stringify(value) ?? String(value);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) why(`the input holds exactly ${FIELDS.join(', ')}`);
  const { hits, budget, answer, practice, random } = data;
  if (!(Array.isArray(hits) && hits.length === HITS && hits.every((hit) => Array.isArray(hit) && hit.length === 2 && hit.every((part) => typeof part === 'string')))) {
    why(`the hits are ${HITS} pairs of a document and its text: the packing tries a hit every 0.8 s, and its cursor leaves after the fifth`);
  }
  // The documents and the texts of the hits.
  const docs = hits.map(([doc]) => doc);
  const name = docs.find((doc) => !(doc.length <= DOC_MAX && DOC.test(doc)));
  if (name !== undefined) why(`a hit comes from ${shown(name)}: a document is named with small letters, digits and . _ -, from a letter or a digit, in at most ${DOC_MAX} characters, so that it ends before its word count`);
  if (new Set(docs).size !== HITS) why('two hits come from one document: the figure finds the number of a hit by its document');
  const odd = hits.find(([, text]) => !TEXT.test(text));
  if (odd) why(`the text of ${odd[0]} is ${shown(odd[1])}: words of printable ASCII one space apart, which both languages count alike`);
  const long = hits.find(([, text]) => wordsOf(text) > WORDS_MAX);
  if (long) why(`${long[0]} has ${wordsOf(long[1])} words: at most ${WORDS_MAX}, so that the sum of a skipped hit ends inside the frame of the cursor`);
  if (!(Number.isInteger(budget) && budget >= 1 && budget <= WORDS_MAX)) why(`the budget is ${shown(budget)}: a whole number of words from 1 to ${WORDS_MAX}, so that the sum of a skipped hit ends inside the frame of the cursor`);
  // The packing, as the captions tell it: the first hit fits, then one is skipped, and a later one fits.
  if (wordsOf(hits[0][1]) > budget) why(`the first hit has ${wordsOf(hits[0][1])} words, over the budget of ${budget}: the captions say a later hit does not fit beside the first`);
  const kept = pack(hits, budget);
  const fits = docs.map((doc) => kept.some(([held]) => held === doc));
  const skip = fits.indexOf(false);
  if (skip < 0) why(`every hit fits into ${budget} words: the captions name the first that does not`);
  if (!fits.slice(skip + 1).some(Boolean)) why(`no hit after the ${ORDINAL[skip]}, the first one skipped, fits: the captions name a hit that becomes a passage of another number`);
  const line = kept.map(([, text], index) => `[${index + 1}] ${text}`).find((entry) => entry.length > LINE_MAX);
  if (line) why(`a line of the context has ${line.length} characters: at most ${LINE_MAX}, so that it ends before the sources at 520 px`);
  // The answer, typed out on at most three lines.
  if (!isText(answer)) why(`the answer is ${shown(answer)}: words of printable ASCII one space apart, which both languages read alike`);
  if (answer.length > ANSWER_MAX) why(`the answer has ${answer.length} characters: at most ${ANSWER_MAX}, so that it is typed out by 3.9 s of its step`);
  const lines = answerLines(answer);
  const wide = lines.find((entry) => entry.length > ANSWER_LINE);
  if (wide) why(`a line of the answer has ${wide.length} characters: at most ${ANSWER_LINE}, so that it ends inside the margin`);
  if (lines.length > ANSWER_LINES) why(`the answer takes ${lines.length} lines: at most ${ANSWER_LINES}, as a fourth would run into the first citation`);
  // The citations, as the captions tell them: the last has no passage, and what shipped opens a skipped hit for it;
  // the first that shipped wrong opens the long passage that was skipped.
  const numbers = cited(answer);
  if (numbers.length < CITATIONS[0] || numbers.length > CITATIONS[1]) why(`the answer cites ${numbers.length} numbers: from ${CITATIONS[0]} to ${CITATIONS[1]}, as the captions name the last apart from one or more before it, and a fifth row would run into the counts`);
  const outside = numbers.find((number) => number < 1 || number > HITS);
  if (outside !== undefined) why(`the answer cites ${outside}: what shipped looks a number up among the ${HITS} hits`);
  const last = numbers.at(-1);
  if (last <= kept.length) why(`the last citation, ${last}, has a passage: the captions call it the one that no passage has`);
  if (fits[last - 1]) why(`the last citation, ${last}, opens as shipped a hit that is in the prompt: the figure calls it a link to a passage that is not`);
  const early = numbers.slice(0, -1).find((number) => number > kept.length);
  if (early !== undefined) why(`the answer cites ${early} before its last citation: the captions say that only the last has no passage`);
  const wrong = numbers.find((number) => hits[number - 1][0] !== kept[number - 1]?.[0]);
  if (wrong - 1 !== skip) why(`the first citation that shipped wrong, ${wrong}, opens the ${ORDINAL[wrong - 1]} hit: the captions call it the long passage that was skipped, the ${ORDINAL[skip]}`);
  const longest = wordsOf(hits[skip][1]);
  if (hits.some(([, text], index) => index !== skip && wordsOf(text) >= longest)) why(`the ${ORDINAL[skip]} hit, the first one skipped, has ${longest} words, and another hit as many or more: the captions call it the long passage`);
  // The practice: the same list, and an answer where the worked example finds only part of what it cites.
  if (!keyed(practice, ['answer', 'sources'])) why('the practice holds exactly an answer and its sources');
  if (!isText(practice.answer)) why(`the answer of the practice is ${shown(practice.answer)}: words of printable ASCII one space apart, which both languages read alike`);
  const listed = kept.map(([doc], index) => [String(index + 1), doc]);
  if (!(keyed(practice.sources, listed.map(([number]) => number)) && listed.every(([number, doc]) => practice.sources[number] === doc))) {
    why(`the sources of the practice are ${shown(practice.sources)}: the list that the prompt was numbered with`);
  }
  const found = citedLists(practice.answer);
  const worked = cited(practice.answer);
  const big = found.find((number) => number > NUMBER_MAX);
  if (big !== undefined) why(`the practice cites ${big}: at most ${NUMBER_MAX}, a number that JavaScript holds exactly`);
  if (!worked.length) why('the worked example finds no citation in the answer of the practice: the captions name what it finds');
  if (found.length === worked.length) why('the practice finds no more than the worked example: the captions say that the worked example finds only part');
  const drawn = practiceText({ cited: found, worked });
  if (drawn.length > WIDE) why(`the line of the practice has ${drawn.length} characters: at most ${WIDE}, inside the margin`);
  // The counts of the random result lists: one measurement whose parts agree.
  if (!(keyed(random, RANDOM_FIELDS) && RANDOM_FIELDS.every((key) => Number.isInteger(random[key]) && random[key] >= 0 && random[key] <= COUNT_MAX))) {
    why(`the counts of the random lists are ${shown(random)}: ${RANDOM_FIELDS.join(', ')}, each a whole number from 0 to ${COUNT_MAX}`);
  }
  if (random.lists !== random.prompts + random.empty) why(`${random.lists} random lists are not the ${random.prompts} that made a prompt and the ${random.empty} that did not`);
  if (random.prompts < 1) why('no random list made a prompt: the counts need one');
  if (random.prompts > random.numbers) why(`${random.prompts} prompts hold ${random.numbers} numbers: every prompt numbers a passage`);
  if (random.withWrong > random.prompts) why(`${random.withWrong} prompts with a wrong link, of ${random.prompts}`);
  if (random.withWrong > random.wrong) why(`${random.withWrong} prompts with a wrong link hold ${random.wrong} wrong numbers`);
  if (random.wrong > random.numbers) why(`${random.wrong} of ${random.numbers} numbers point at the wrong passage: more than there are`);
  // The percent, which the two languages would round apart exactly halfway.
  const percent = 100 * random.wrong / random.numbers;
  if (Number.isInteger(4 * percent) && (4 * percent) % 2 === 1) {
    why(`${random.wrong} of ${random.numbers} numbers is ${percent}%, exactly halfway at one decimal, which JavaScript rounds up and Python to the even digit`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) why(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const kept = pack(data.hits, data.budget);
  const [context, sources] = numberedContext(kept);
  let used = 0;
  const hits = data.hits.map(([doc, text]) => {
    const words = wordsOf(text);
    const position = kept.findIndex(([name]) => name === doc);
    const entry = { doc, text, words, before: used, fits: position >= 0, number: position >= 0 ? position + 1 : null };
    if (position >= 0) used += words;
    return entry;
  });
  const citations = cited(data.answer).map((number) => {
    const right = sources.get(number) ?? 'no such source';
    const shipped = shippedLink(number, data.hits);
    return { number, shipped, right, same: shipped === right };
  });
  const practiceSources = new Map(Object.entries(data.practice.sources).map(([number, doc]) => [Number(number), doc]));
  const found = citedLists(data.practice.answer);
  const trace = {
    budget: data.budget,
    used,
    hits,
    context: context.split('\n'),
    sources: [...sources].map(([number, doc]) => ({ number, doc })),
    answer: data.answer,
    citations,
    wrong: citations.filter((entry) => !entry.same).length,
    unknown: unknownCitations(data.answer, sources),
    random: { ...data.random, percent: (100 * data.random.wrong / data.random.numbers).toFixed(1) },
    practice: { cited: found, worked: cited(data.practice.answer), unknown: [...new Set(found)].filter((number) => !practiceSources.has(number)).sort((a, b) => a - b) },
  };
  refusePace(buildTimeline(trace));
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The hits, the packing, the
// numbering, the answer, the lookup that shipped, the lookup in the list,
// the counts, and the practice variation.
const DURATION = { intro: 4.0, pack: 4.8, number: 4.4, answer: 4.0, shipped: 4.6, list: 4.4, count: 4.4, practice: 4.0 };

const thousands = (count) => count.toLocaleString('en-US');
const list = (parts) => (parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : parts.join(' and '));
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const BESIDE = ['', 'the first', 'the first two', 'the first three', 'the first four'];
const capital = (text) => text[0].toUpperCase() + text.slice(1);
// The two lines across the figure: the counts on the random lists, and the practice.
export const randomText = (random) => `${thousands(random.lists)} random result lists: as shipped, ${thousands(random.wrong)} of ${thousands(random.numbers)} numbers point at the wrong passage (${random.percent}%)`;
export const practiceText = (practice) => `practice: read [1, 2] as two citations. Then an answer cites ${practice.cited.join(', ')}, where the worked example finds ${practice.worked.join(', ')}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { hits, budget, citations, random, practice } = trace;
  const skipped = hits.map((hit, index) => ({ hit, index })).filter(({ hit }) => !hit.fits);
  const moved = hits.map((hit, index) => ({ hit, index })).filter(({ hit, index }) => hit.fits && hit.number !== index + 1);
  const firstWrong = citations.find((entry) => !entry.same);
  const numbers = citations.map((entry) => entry.number);
  push('intro', `The retriever returns ${hits.length} hits, best first. The prompt has room for ${budget} words of context.`);
  // Every hit before the first one skipped fits; each after it fits or does not.
  const first = skipped[0].index;
  const fates = hits.slice(first + 1).map((hit, k) => `the ${ORDINAL[first + 1 + k]} ${hit.fits ? 'fits' : 'does not'}`);
  push('pack', `Take each hit if it still fits. The ${ORDINAL[first]} one has ${skipped[0].hit.words} words and does not fit beside ${BESIDE[first]}, so it is skipped. ${capital(list(fates))}: ${trace.used} words in all.`);
  push('number', `One loop numbers the passages that were kept, and writes down the source behind each number. ${list(moved.map(({ hit, index }) => `the ${ORDINAL[index]} hit is passage ${hit.number} of the prompt`)).replace(/^t/, 'T')}.`);
  push('answer', `The model answers, and cites by number: ${list(numbers.slice(0, -1).map(String))}, and also ${trace.unknown.join(', ')}, which no passage in the prompt has.`);
  push('shipped', `What shipped looked each number up among the retriever's ${hits.length} hits. Number ${firstWrong.number} is the ${ORDINAL[firstWrong.number - 1]} hit there: the long passage that was skipped, which the model never saw.`);
  push('list', `Looked up in the list that was built with the prompt, ${list(trace.sources.slice(1).map((entry) => `${entry.number} is ${entry.doc}`))}. And ${trace.unknown.join(', ')} is in no list: it is reported, and gets no link.`);
  push('count', `In this answer, ${trace.wrong} of ${citations.length} links were wrong as shipped. On ${thousands(random.lists)} random result lists, ${thousands(random.wrong)} of ${thousands(random.numbers)} numbers point at the wrong passage: ${random.percent}%.`);
  push('practice', `Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites ${list(practice.cited.map(String))}, and the worked example finds only ${list(practice.worked.map(String))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Motion, in seconds from the start of a step. The hits drop into the list and the meter's frame grows to the
// budget. A cursor tries the hits in turn, and the meter fills by the words of each hit that is kept. Each kept
// hit gets its number, and its source travels from the list of hits to the list beside the context. The model
// writes its answer out. For each citation a box travels from its row to the entry it opens: as shipped, a hit of
// the retriever (amber); with the list, a source of the prompt (green), or an empty place (red) for a number that
// no passage has. The counts and the practice line drop into place.
const CURSOR_AT = 0.25, CURSOR_FOR = 0.25, CURSOR_UNTIL = 4.4;
const CARRY_AT = 0.9, CARRY_FOR = 0.45, ANSWER_AT = 0.6, ANSWER_SPEED = 55;   // characters a second
const LOOK_AT = 0.45, LOOK_STEP = 0.85, LOOK_FOR = 0.45, SAY_FOR = 0.4;          // one lookup ends as the next begins
export const DROP = 8;

// The drawable state at `elapsed` seconds: which hits have been tried, which
// passages have their number, which citations have been looked up, and the
// caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const hits = trace.hits.map((hit, index) => ({ ...hit, shown: state('intro', 0.4 + index * 0.4, 0.3), tried: state('pack', 0.5 + index * 0.8, 0.3),
    numbered: hit.fits ? state('number', 0.5 + (hit.number - 1) * 0.9, 0.4) : 0,
    carried: hit.fits ? state('number', CARRY_AT + (hit.number - 1) * 0.9, CARRY_FOR) : 0 }));
  const used = hits.filter((hit) => hit.fits && hit.tried >= 1).reduce((sum, hit) => sum + hit.words, 0);
  // The cursor of the packing: the row of the hit being tried, moving down from one to the next.
  let row = 0;
  for (let index = 1; index < hits.length; index += 1) row += ease(ramp(local, CURSOR_AT + index * 0.8, CURSOR_FOR));
  const packing = beatIndex === indexOf('pack') && local < CURSOR_UNTIL;
  const chars = answerLines(trace.answer).join('').length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, budget: trace.budget, used, hits,
    frame: state('intro', 0.3, 1.5),
    fill: hits.filter((hit) => hit.fits).reduce((sum, hit) => sum + hit.words * ease(hit.tried), 0),
    cursor: packing ? { row, alpha: ramp(local, CURSOR_AT, 0.2) } : null,
    context: trace.context.map((line, index) => ({ line, source: trace.sources[index], alpha: state('number', 0.5 + index * 0.9, 0.4) })),
    answer: { text: trace.answer, alpha: state('answer', 0.5, 0.5), typed: state('answer', ANSWER_AT, chars / ANSWER_SPEED) * chars },
    citations: trace.citations.map((entry, index) => ({ ...entry,
      lookShipped: state('shipped', LOOK_AT + index * LOOK_STEP, LOOK_FOR), asShipped: state('shipped', LOOK_AT + LOOK_FOR + index * LOOK_STEP, SAY_FOR),
      lookList: state('list', LOOK_AT + index * LOOK_STEP, LOOK_FOR), withList: state('list', LOOK_AT + LOOK_FOR + index * LOOK_STEP, SAY_FOR) })),
    count: { alpha: state('count', 0.5, 0.7), wrong: trace.wrong, random: trace.random, measured: state('count', 1.8, 0.7) },
    practice: finished ? 1 : state('practice', 0.6, 0.7), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, HIT_Y = 80, HIT_STEP = 19, METER_X = 660, METER_W = 200;
export const DOC_X = 80, SOURCE_X = 520, CONTEXT_Y = 208, CONTEXT_STEP = 17, ANSWER_Y = 291, ANSWER_STEP = 16, CITE_Y = 344, CITE_STEP = 17;
export const CHAR = 6.3;              // a character of the 10.5 px monospace font, where the context cannot measure one
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? text.length * CHAR; };
// The box around a text of `chars` characters written at (x, y), and the boxes a lookup travels between: from the
// row of a citation to the hit it opens as shipped, or to its place in the list of the prompt.
export const boxAround = (x, y, chars) => ({ x: x - 4, y: y - 12, w: chars * CHAR + 8, h: 17 });
export const citationBox = (index) => boxAround(LEFT, CITE_Y + index * CITE_STEP, 3);
export const shippedBox = (entry, hits) => boxAround(DOC_X, HIT_Y + (entry.number - 1) * HIT_STEP, hits[entry.number - 1].doc.length);
export const listBox = (entry) => boxAround(SOURCE_X, CONTEXT_Y + (entry.number - 1) * CONTEXT_STEP, entry.right === 'no such source' ? 3 : `[${entry.number}]  ${entry.right}`.length);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The answer on two lines, broken after a sentence.
export function answerLines(text) {
  const sentences = text.split('. ').map((sentence, index, all) => (index < all.length - 1 ? `${sentence}.` : sentence));
  const lines = [''];
  for (const sentence of sentences) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${sentence}` : sentence;
    if (joined.length > 76 && lines.at(-1)) lines.push(sentence);
    else lines[lines.length - 1] = joined;
  }
  return lines;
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
  label(ctx, 'one list gives the prompt its numbers and the page its links', LEFT, 36, INK, 13);

  // The retriever's hits, dropping into the list, and whether each one fits into what is left of the budget.
  label(ctx, 'the retriever\'s hits, best first', LEFT, 60);
  scene.hits.forEach((hit, index) => {
    const y = HIT_Y + index * HIT_STEP - DROP * (1 - ease(hit.shown));
    say(hit.shown, `hit ${index + 1}`, LEFT, y, DIM);
    say(hit.shown, hit.doc, 80, y, INK);
    say(hit.shown, `${hit.words} words`, 222, y, DIM);
    if (hit.fits) say(hit.tried, `${hit.before} + ${hit.words} = ${hit.before + hit.words}: fits`, 300, y, GREEN);
    else say(hit.tried, `${hit.before} + ${hit.words} = ${hit.before + hit.words}, over ${scene.budget}: skipped`, 300, y, RED);
    if (hit.fits) say(hit.numbered, `passage [${hit.number}]`, 520, y, GREEN);
  });
  // The cursor on the hit being tried.
  if (scene.cursor) {
    ctx.globalAlpha = scene.cursor.alpha;
    ctx.strokeStyle = INK;
    ctx.strokeRect(LEFT - 5.5, HIT_Y + scene.cursor.row * HIT_STEP - 13.5, 490, 18);
    ctx.globalAlpha = 1;
  }
  // The meter: a frame as wide as the budget, filling by the words of each hit that is kept.
  label(ctx, `words of context: ${scene.used} of ${scene.budget}`, METER_X, 60);
  const frame = METER_W * ease(scene.frame);
  if (frame >= 2) {
    ctx.strokeStyle = LINE;
    ctx.strokeRect(METER_X + 0.5, 68.5, frame, 12);
  }
  ctx.fillStyle = GREEN;
  ctx.fillRect(METER_X, 68, METER_W * scene.fill / scene.budget, 13);

  // The context of the prompt, and the source behind each number.
  if (scene.context.some((entry) => entry.alpha > 0)) {
    label(ctx, 'the context in the prompt', LEFT, 190);
    label(ctx, 'the source behind each number', 520, 190);
  }
  scene.context.forEach((entry, index) => {
    const y = CONTEXT_Y + index * CONTEXT_STEP;
    say(entry.alpha, entry.line, LEFT, y, INK);
    // The source behind the number travels from its hit in the list to its place beside the line.
    const place = scene.hits.findIndex((hit) => hit.number === entry.source.number);
    const { carried } = scene.hits[place];
    const head = `[${entry.source.number}]  `;
    if (carried >= 1) say(1, `${head}${entry.source.doc}`, SOURCE_X, y, GREEN);
    else if (carried > 0) {
      const p = ease(carried);
      say(clamp01(4 * carried), entry.source.doc, lerp(DOC_X, SOURCE_X + widthOf(ctx, head), p), lerp(HIT_Y + place * HIT_STEP, y, p), GREEN);
    }
  });

  // The answer, written out by the model, and what each of its citations points at.
  if (scene.answer.alpha > 0) {
    say(scene.answer.alpha, 'the answer of the model', LEFT, 274, DIM);
    let left = scene.answer.typed;
    answerLines(scene.answer.text).forEach((line, index) => {
      const count = Math.max(0, Math.min(line.length, Math.floor(left)));
      const y = ANSWER_Y + index * ANSWER_STEP;
      if (count > 0) say(1, line.slice(0, count), LEFT, y, INK);
      if (left > 0 && left < line.length) { ctx.fillStyle = INK; ctx.fillRect(LEFT + widthOf(ctx, line.slice(0, count)) + 1, y - 10, 2, 12); }
      left -= line.length;
    });
  }
  // A lookup travels from the row of its citation to the entry it opens, and stays on it while the answer is written.
  const box = (from, to, p, color, dashed = false) => {
    const e = ease(p);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.strokeRect(lerp(from.x, to.x, e), lerp(from.y, to.y, e), lerp(from.w, to.w, e), lerp(from.h, to.h, e));
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  };
  scene.citations.forEach((entry, index) => {
    if (entry.lookShipped > 0 && entry.asShipped < 1) box(citationBox(index), shippedBox(entry, scene.hits), entry.lookShipped, AMBER);
    if (entry.lookList > 0 && entry.withList < 1) {
      const nowhere = entry.right === 'no such source' && entry.lookList >= 1;
      box(citationBox(index), listBox(entry), entry.lookList, nowhere ? RED : GREEN, nowhere);
    }
  });
  scene.citations.forEach((entry, index) => {
    const y = CITE_Y + index * CITE_STEP;
    say(Math.max(clamp01(4 * entry.lookShipped), entry.asShipped, entry.withList), `[${entry.number}]`, LEFT, y, INK);
    say(entry.asShipped, `as shipped: ${entry.shipped}`, 70, y, AMBER);
    say(entry.withList, `with the list: ${entry.right}`, 320, y, GREEN);
    if (entry.withList > 0) say(entry.withList, entry.same ? 'the same' : (entry.right === 'no such source' ? 'a link to a passage that is not in the prompt' : 'a link to the wrong passage'), 580, y, entry.same ? DIM : RED);
  });
  const { count } = scene;
  const drop = (alpha) => DROP * (1 - ease(alpha));
  say(count.alpha, `as shipped, ${count.wrong} of ${scene.citations.length} links in this answer open something the citation does not stand for`, LEFT, 422 - drop(count.alpha), AMBER);
  say(count.measured, randomText(count.random), LEFT, 440 - drop(count.measured), INK);
  const { practiceTrace } = scene;
  say(scene.practice, practiceText(practiceTrace), LEFT, 462 - drop(scene.practice), AMBER);
  ctx.globalAlpha = 1;
}
