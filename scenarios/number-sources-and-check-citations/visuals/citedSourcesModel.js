// The lesson's animation, without a DOM: the same pack, numbered_context,
// cited, unknown_citations, and shipped_link as solution.py (and the practice
// answer's cited_lists), run on the same hits (python/fixtures/hits.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
//
// One honest shortcut: the thousand random result lists come from Python's
// seeded random generator, which JavaScript cannot replay. Their counts are
// carried in hits.json, pinned by a Python test that draws the lists again.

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

export function buildTrace(data) {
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
  return {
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
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The hits, the packing, the
// numbering, the answer, the lookup that shipped, the lookup in the list,
// the counts, and the practice variation.
const DURATION = { intro: 4.0, pack: 4.8, number: 4.4, answer: 4.0, shipped: 4.6, list: 4.4, count: 4.4, practice: 4.0 };

const thousands = (count) => count.toLocaleString('en-US');
const list = (parts) => (parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : parts.join(' and '));
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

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
  push('pack', `Take each hit if it still fits. The ${ORDINAL[skipped[0].index]} one has ${skipped[0].hit.words} words and does not fit beside the first, so it is skipped. The ${ORDINAL[skipped[0].index + 1]} fits, the ${ORDINAL[skipped[1].index]} does not, and the ${ORDINAL[skipped[1].index + 1]} fits: ${trace.used} words in all.`);
  push('number', `One loop numbers the passages that were kept, and writes down the source behind each number. ${list(moved.map(({ hit, index }) => `the ${ORDINAL[index]} hit is passage ${hit.number} of the prompt`)).replace(/^t/, 'T')}.`);
  push('answer', `The model answers, and cites by number: ${list(numbers.slice(0, -1).map(String))}, and also ${trace.unknown.join(', ')}, which no passage in the prompt has.`);
  push('shipped', `What shipped looked each number up among the retriever's ${hits.length} hits. Number ${firstWrong.number} is the ${ORDINAL[firstWrong.number - 1]} hit there: the long passage that was skipped, which the model never saw.`);
  push('list', `Looked up in the list that was built with the prompt, ${list(trace.sources.slice(1).map((entry) => `${entry.number} is ${entry.doc}`))}. And ${trace.unknown.join(', ')} is in no list: it is reported, and gets no link.`);
  push('count', `In this answer, ${trace.wrong} of ${citations.length} links were wrong as shipped. On ${thousands(random.lists)} random result lists, ${random.wrong} of ${thousands(random.numbers)} numbers point at the wrong passage: ${random.percent}%.`);
  push('practice', `Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites ${list(practice.cited.map(String))}, and the worked example finds only ${list(practice.worked.map(String))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
    numbered: hit.fits ? state('number', 0.5 + (hit.number - 1) * 0.9, 0.4) : 0 }));
  const used = hits.filter((hit) => hit.fits && hit.tried >= 1).reduce((sum, hit) => sum + hit.words, 0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, budget: trace.budget, used, hits,
    context: trace.context.map((line, index) => ({ line, source: trace.sources[index], alpha: state('number', 0.5 + index * 0.9, 0.4) })),
    answer: { text: trace.answer, alpha: state('answer', 0.5, 0.5) },
    citations: trace.citations.map((entry, index) => ({ ...entry, asShipped: state('shipped', 0.5 + index * 0.7, 0.4), withList: state('list', 0.5 + index * 0.7, 0.4) })),
    count: { alpha: state('count', 0.5, 0.5), wrong: trace.wrong, random: trace.random, measured: state('count', 1.8, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, HIT_Y = 80, HIT_STEP = 19, METER_X = 660, METER_W = 200;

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

  // The retriever's hits, and whether each one fits into what is left of the budget.
  label(ctx, 'the retriever\'s hits, best first', LEFT, 60);
  scene.hits.forEach((hit, index) => {
    const y = HIT_Y + index * HIT_STEP;
    say(hit.shown, `hit ${index + 1}`, LEFT, y, DIM);
    say(hit.shown, hit.doc, 80, y, INK);
    say(hit.shown, `${hit.words} words`, 222, y, DIM);
    if (hit.fits) say(hit.tried, `${hit.before} + ${hit.words} = ${hit.before + hit.words}: fits`, 300, y, GREEN);
    else say(hit.tried, `${hit.before} + ${hit.words} = ${hit.before + hit.words}, over ${scene.budget}: skipped`, 300, y, RED);
    if (hit.fits) say(hit.numbered, `passage [${hit.number}]`, 520, y, GREEN);
  });
  label(ctx, `words of context: ${scene.used} of ${scene.budget}`, METER_X, 60);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(METER_X + 0.5, 68.5, METER_W, 12);
  ctx.fillStyle = GREEN;
  ctx.fillRect(METER_X, 68, METER_W * scene.used / scene.budget, 13);

  // The context of the prompt, and the source behind each number.
  if (scene.context.some((entry) => entry.alpha > 0)) {
    label(ctx, 'the context in the prompt', LEFT, 190);
    label(ctx, 'the source behind each number', 520, 190);
  }
  scene.context.forEach((entry, index) => {
    const y = 208 + index * 17;
    say(entry.alpha, entry.line, LEFT, y, INK);
    say(entry.alpha, `[${entry.source.number}]  ${entry.source.doc}`, 520, y, GREEN);
  });

  // The answer, and what each of its citations points at.
  if (scene.answer.alpha > 0) {
    say(scene.answer.alpha, 'the answer of the model', LEFT, 274, DIM);
    answerLines(scene.answer.text).forEach((line, index) => say(scene.answer.alpha, line, LEFT, 291 + index * 16, INK));
  }
  scene.citations.forEach((entry, index) => {
    const y = 344 + index * 17;
    say(Math.max(entry.asShipped, entry.withList), `[${entry.number}]`, LEFT, y, INK);
    say(entry.asShipped, `as shipped: ${entry.shipped}`, 70, y, AMBER);
    say(entry.withList, `with the list: ${entry.right}`, 320, y, GREEN);
    if (entry.withList > 0) say(entry.withList, entry.same ? 'the same' : (entry.right === 'no such source' ? 'a link to a passage that is not in the prompt' : 'a link to the wrong passage'), 580, y, entry.same ? DIM : RED);
  });
  const { count } = scene;
  say(count.alpha, `as shipped, ${count.wrong} of ${scene.citations.length} links in this answer open something the citation does not stand for`, LEFT, 422, AMBER);
  say(count.measured, `${thousands(count.random.lists)} random result lists: as shipped, ${count.random.wrong} of ${thousands(count.random.numbers)} numbers point at the wrong passage (${count.random.percent}%)`, LEFT, 440, INK);
  const { practiceTrace } = scene;
  say(scene.practice, `practice: read [1, 2] as two citations. Then an answer cites ${practiceTrace.cited.join(', ')}, where the worked example finds ${practiceTrace.worked.join(', ')}`, LEFT, 462, AMBER);
  ctx.globalAlpha = 1;
}
