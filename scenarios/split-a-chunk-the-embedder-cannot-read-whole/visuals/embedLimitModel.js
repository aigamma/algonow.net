// The lesson's animation, without a DOM: the same words_of, embed, match,
// as_shipped, pieces, by_the_rule, search, and never_read as solution.py (and
// the pieces of the practice answer), run on the same seven chunks and five
// questions (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ramp, ease, got, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// words_of: the words of a text, in small letters, without periods and commas.
export const wordsOf = (text) => text.toLowerCase().replaceAll('.', ' ').replaceAll(',', ' ').split(' ').filter(Boolean);

// embed: a stand-in for the embedder. The set of the words it reads, without the stop words. It reads `limit`
// words; what comes after them is dropped, and no error is raised.
export const embed = (words, limit, stop) => new Set(words.slice(0, limit).filter((word) => !stop.has(word)));

// match: the words two vectors share, against the sizes of both.
export function match(asked, vector) {
  if (!asked.size || !vector.size) return 0;
  let shared = 0;
  for (const word of asked) if (vector.has(word)) shared += 1;
  return shared / Math.sqrt(asked.size * vector.size);
}

// as_shipped: one vector for each chunk, however long it is.
export const asShipped = (chunks, limit, stop) => chunks.map(([name, text]) => [name, embed(wordsOf(text), limit, stop)]);

// pieces: whole sentences, packed into pieces of at most `limit` words. A sentence that is longer is refused.
export function pieces(text, limit) {
  const parts = [];
  let piece = [];
  for (const sentence of text.split('. ')) {
    const words = wordsOf(sentence);
    if (words.length > limit) throw new RangeError(`a sentence of ${words.length} words does not fit into ${limit}`);
    if (piece.length + words.length > limit) { parts.push(piece); piece = []; }
    piece = [...piece, ...words];
  }
  if (piece.length) parts.push(piece);
  return parts;
}

// by_the_rule: every chunk is measured against the limit, and each piece that fits gets a vector under the name
// of its chunk.
export const byTheRule = (chunks, limit, stop) => chunks.flatMap(([name, text]) => pieces(text, limit).map((piece) => [name, embed(piece, limit, stop)]));

// search: the name of the chunk whose vector matches the question best; of equal matches the first.
export function search(question, index, limit, stop) {
  const asked = embed(wordsOf(question), limit, stop);
  let best = [0, null];
  for (const [name, vector] of index) { const score = match(asked, vector); if (score > best[0]) best = [score, name]; }
  return best[1];
}

// never_read: the words that are in no vector when every chunk gets one vector.
export const neverRead = (chunks, limit) => chunks.reduce((lost, [, text]) => lost + Math.max(0, wordsOf(text).length - limit), 0);

// The practice variation, for one sentence: a cut every `limit` words, and the parts of nearly equal length of
// the practice answer.
export const cutEvery = (words, limit) => Array.from({ length: Math.ceil(words.length / limit) }, (_, part) => words.slice(part * limit, (part + 1) * limit));
export function nearlyEqual(words, limit) {
  const parts = [];
  let start = 0;
  for (let left = Math.ceil(words.length / limit); left > 0; left -= 1) {
    const size = Math.ceil((words.length - start) / left);
    parts.push(words.slice(start, start + size));
    start += size;
  }
  return parts;
}

const six = (value) => Math.round(value * 1e6) / 1e6;
const sizes = (parts) => parts.map((piece) => piece.length);

export function buildTrace(data) {
  const { limit } = data;
  const stop = new Set(data.stop);
  const shipped = asShipped(data.chunks, limit, stop), ruled = byTheRule(data.chunks, limit, stop);
  const names = data.chunks.map(([name]) => name), texts = new Map(data.chunks);
  const chunks = data.chunks.map(([name, text]) => ({ name, words: wordsOf(text).length, read: Math.min(wordsOf(text).length, limit), pieces: sizes(pieces(text, limit)) }));
  // The highest score of a question in an index, to six decimals, with the place of the first vector that has it.
  const best = (asked, index) => { const scores = index.map(([, vector]) => six(match(asked, vector))); const top = Math.max(...scores); return [top, scores.indexOf(top)]; };
  const questions = data.questions.map(([text, gold]) => {
    const asked = embed(wordsOf(text), limit, stop);
    const found = search(text, ruled, limit, stop);
    return { text, gold, asked: [...asked].sort(), shipped: search(text, shipped, limit, stop), ruled: found, shippedScore: best(asked, shipped)[0], ruledScore: best(asked, ruled)[0],
      piece: best(asked, ruled)[1] - ruled.findIndex(([name]) => name === found) };
  });
  const first = questions.find((row) => row.shipped !== row.gold) || questions[0];
  const asked = new Set(first.asked);
  return { limit, chunks, words: chunks.reduce((sum, chunk) => sum + chunk.words, 0), neverRead: neverRead(data.chunks, limit), vectors: { shipped: shipped.length, ruled: ruled.length }, questions,
    right: { shipped: questions.filter((row) => row.shipped === row.gold).length, ruled: questions.filter((row) => row.ruled === row.gold).length },
    featured: { question: questions.indexOf(first), sentences: texts.get(first.gold).split('. ').map(wordsOf), rival: wordsOf(texts.get(first.shipped)), ownScore: six(match(asked, shipped[names.indexOf(first.gold)][1])), rivalScore: first.shippedScore },
    practice: { long: wordsOf(data.long).length, every: sizes(cutEvery(wordsOf(data.long), limit)), parts: sizes(nearlyEqual(wordsOf(data.long), limit)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunk, what the embedder
// reads of it, a question that goes wrong, the split, the question again,
// all the questions, and the practice variation.
const DURATION = { start: 4.2, cut: 4.6, ask: 4.6, split: 4.2, found: 4.2, all: 4.4, practice: 4.4 };
export const two = (value) => value.toFixed(2);
export const listed = (names) => (names.length === 1 ? `${names[0]}` : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`));
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
// What the picture follows: the first question that finds another chunk as shipped, the words of its own chunk,
// the piece each sentence goes to, and the words that the question shares with each vector.
export function followed(trace) {
  const { limit, featured } = trace;
  const row = trace.questions[featured.question];
  const flat = featured.sentences.flat();
  const asked = new Set(row.asked);
  const chunk = trace.chunks.find((one) => one.name === row.gold);
  const pieceOf = [];
  let piece = 0, held = 0;
  featured.sentences.forEach((sentence) => {
    if (held + sentence.length > chunk.pieces[piece]) { piece += 1; held = 0; }
    pieceOf.push(piece);
    held += sentence.length;
  });
  const starts = chunk.pieces.map((_, place) => chunk.pieces.slice(0, place).reduce((sum, size) => sum + size, 0));
  const inPiece = (place) => flat.slice(starts[place], starts[place] + chunk.pieces[place]);
  const shared = (words) => [...new Set(words.filter((word) => asked.has(word)))];
  const ruledRight = row.ruled === row.gold;
  return { row, flat, asked, chunk, pieceOf, total: flat.length, wrong: row.shipped !== row.gold, ruledRight, own: shared(flat.slice(0, limit)), rival: shared(featured.rival.slice(0, limit)), found: ruledRight ? shared(inPiece(row.piece)) : [] };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { limit, featured, right, vectors, practice } = trace;
  const { row, flat, chunk, total, wrong, ruledRight, own, rival, found } = followed(trace);
  const last = practice.every[practice.every.length - 1];
  const ownWords = own.length ? `${own.length === 1 ? 'only ' : ''}${listed(own)} ${own.length === 1 ? 'is' : 'are'}` : 'none is';
  push('start', `Orbit's embedder reads ${limit} words of a chunk and no more. The chunk ${row.gold} has ${several(total, 'word', 'words')} in ${several(featured.sentences.length, 'sentence', 'sentences')}.`);
  push('cut', total > limit
    ? `As shipped, the chunk goes to the embedder whole. It reads the first ${limit} words and stops just before the word ${flat[limit]}. No error is raised, and ${several(total - limit, 'word is', 'words are')} in no vector.`
    : `As shipped, the chunk goes to the embedder whole. It has no more than ${limit} words, so every word of it is read.`);
  push('ask', wrong
    ? `A question asks: ${row.text}. Of its words, ${ownWords} in the vector of ${row.gold}, which matches with ${two(featured.ownScore)}. The chunk ${row.shipped} holds ${listed(rival)} and matches with ${two(featured.rivalScore)}, so ${row.shipped} is found.`
    : `A question asks: ${row.text}. The vector of ${row.gold} holds ${listed(own)} and matches with ${two(featured.ownScore)}, which is the best match, so ${row.gold} is found.`);
  push('split', chunk.pieces.length > 1
    ? `The rule measures the chunk against the limit first: ${total} words do not fit into ${limit}. So it is split into pieces of whole sentences that fit, of ${listed(chunk.pieces)} words, and each piece gets a vector under the name ${row.gold}.`
    : `The rule measures the chunk against the limit first: ${several(total, 'word fits', 'words fit')} into ${limit}, so the chunk stays whole and gets one vector.`);
  push('found', !ruledRight
    ? `With the rule the question still finds ${row.ruled}, which matches with ${two(row.ruledScore)}. Here the limit was not what stood in the way.`
    : `${chunk.pieces.length > 1 ? `Now the ${ORDER[row.piece]} piece` : 'Its one vector'} holds ${listed(found)}. It matches the question with ${two(row.ruledScore)}${wrong ? `, more than the ${two(featured.rivalScore)} of ${row.shipped},` : ''} and ${row.gold} is found.`);
  push('all', `Of ${several(trace.questions.length, 'question', 'questions')}, the right chunk is found for ${right.shipped} as shipped and for ${right.ruled} with the rule. ${vectors.ruled > vectors.shipped ? `The price is ${vectors.ruled} vectors where there were ${vectors.shipped}.` : `No chunk was split, so there are ${several(vectors.shipped, 'vector', 'vectors')} as before.`}`);
  push('practice', `Practice variation: a sentence of ${practice.long} words fits no piece. Cut every ${limit} words, it leaves a last part of ${several(last, 'word', 'words')}, and on the seeded chunks pieces that short drew many questions that were not theirs. Cut into parts of nearly equal length, it gives ${listed(practice.parts)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { chunk, total } = followed(trace);
  const count = trace.questions.length;
  // In motion the k-th of `many` parts that come one after another in `over` seconds from `from` comes in COME seconds.
  const each = (kind, many, from, over) => Array.from({ length: many }, (_, k) => state(kind, from + over * k / many, COME));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The chunk, sentence by sentence.
    chunk: state('start', 0.3, 0.5),
    // The words that the embedder has read so far, and then the mark where it stops and the words it drops.
    read: Math.ceil(state('cut', 0.3, 2.2) * Math.min(total, trace.limit)),
    dropped: state('cut', 2.9, 0.5),
    // The question, the chunk that is found as shipped, the words they share, and the two scores.
    question: state('ask', 0.3, 0.5),
    rival: state('ask', 1.2, 0.5),
    marks: state('ask', 2.0, 0.5),
    shippedScore: state('ask', 3.0, 0.5),
    // The rule: the pieces, one after another.
    split: Math.ceil(state('split', 0.5, 2.1) * chunk.pieces.length),
    // The question again: the words of the piece that matches, and its score.
    ruleMarks: state('found', 0.4, 0.5),
    ruleScore: state('found', 1.6, 0.5),
    // All the questions, as shipped and with the rule.
    shippedRow: Math.ceil(state('all', 0.3, 1.1) * count),
    shippedLine: state('all', 1.5, 0.3),
    ruleRow: Math.ceil(state('all', 1.9, 1.1) * count),
    ruleLine: state('all', 3.2, 0.5),
    // The practice variation: the parts of a long sentence.
    practiceBars: state('practice', 0.5, 1.2),
    practiceLine: state('practice', 2.4, 0.5),
    // In motion: how many words the embedder has read, not rounded up, how far each piece and each row has come, and the
    // sizes of the practice variation.
    motion: { read: state('cut', 0.3, 2.2) * Math.min(total, trace.limit), split: each('split', chunk.pieces.length, 0.5, 2.1), rows: each('all', count, 0.3, 1.1), ruled: each('all', count, 1.9, 1.1), notes: state('practice', 1.7, COME) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A line of words is set word by word, at a fixed step for a character. The chunk stands on the left, a line for
// a sentence; to its right a note for each line. Under it the question, the chunk that is found as shipped, and
// the two scores; then a table of all the questions; then the parts of the practice variation.
export const X_NOTE = 28, STEP = 6.6, CHUNK = { left: 36, head: 72, first: 92, line: 17, note: 580, bar: 28 };
export const ASK = { question: 166, rival: 183, shipped: 200, ruled: 216, count: 470 }, TABLE = { head: 240, first: 256, row: 15, shipped: 380, ruled: 500 }, PARTS = { every: 352, parts: 368, left: 300, word: 4, gap: 6, note: 520 };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  // In motion a text rises into its place as it fades in; one that the picture at rest draws whole (got gives 1 there)
  // comes in as its part does.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  // A line of words, each with its own color, and a thin bar under a word that is marked. In motion a bar grows
  // from its left under the word that the embedder is reading, and the bars under the words of the question grow
  // from their left as they come, and again in green.
  const words = (alpha, list, x, y, colorOf, markOf) => {
    let at = x;
    list.forEach((word, place) => {
      say(alpha, word, at, y, colorOf(place));
      const mark = markOf(place);
      if (mark && alpha > 0) bar(at, y + 3, (word.length * STEP - 1) * (m ? m.read % 1 || ease(mark === GREEN ? scene.ruleMarks : scene.marks) : 1), 2, mark);
      at += (word.length + 1) * STEP;
    });
  };
  const { trace } = scene;
  const { limit, featured, right, vectors, practice } = trace;
  const { row, asked, chunk, pieceOf, total, wrong, ruledRight } = followed(trace);
  const split = scene.split > 0;
  label_(ctx, `an embedder reads ${limit} words: what becomes of the rest of a chunk?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a bright word is in a vector; a red word is in none; a bar marks a word of the question', X_NOTE, 50, DIM);

  // The chunk: a line for a sentence. A word is dim until the embedder has read it, and red when it is dropped.
  if (scene.chunk > 0) {
    say(scene.chunk, `chunk ${row.gold}: ${several(total, 'word', 'words')} in ${several(featured.sentences.length, 'sentence', 'sentences')}`, CHUNK.left, CHUNK.head, DIM);
    let before = 0;
    featured.sentences.forEach((sentence, line) => {
      const y = CHUNK.first + line * CHUNK.line, from = before;
      const inVector = (place) => (pieceOf[line] < scene.split ? true : from + place < scene.read);
      words(scene.chunk, sentence, CHUNK.left, y,
        (place) => (inVector(place) ? INK : (scene.dropped > 0 && from + place >= limit ? RED : DIM)),
        (place) => {
          if (m && m.read % 1 && from + place === Math.floor(m.read)) return INK;
          if (scene.marks <= 0 || !asked.has(sentence[place])) return null;
          if (scene.ruleMarks > 0 && ruledRight && pieceOf[line] === row.piece) return GREEN;
          return pieceOf[line] < scene.split || from + place < limit ? INK : RED;
        });
      // To the right of the line: the piece it goes to, once the rule has split the chunk. In motion its bar grows
      // down from its top as its note rises in.
      if (pieceOf[line] < scene.split && (line === 0 || pieceOf[line - 1] !== pieceOf[line])) {
        const lines = pieceOf.filter((piece) => piece === pieceOf[line]).length, q = got(m?.split, pieceOf[line]);
        bar(CHUNK.bar, y - 10, 3, ((lines - 1) * CHUNK.line + 14) * (m ? ease(q) : 1), GREEN);
        say(q, chunk.pieces.length > 1 ? `piece ${pieceOf[line] + 1}: ${several(chunk.pieces[pieceOf[line]], 'word', 'words')}, a vector of its own` : `one piece: ${several(total, 'word', 'words')}, one vector`, CHUNK.note, y, GREEN);
      }
      before += sentence.length;
    });
    // Where the embedder stops, for as long as the chunk is whole.
    if (scene.dropped > 0 && !split && total > limit) {
      const line = featured.sentences.findIndex((sentence, place) => featured.sentences.slice(0, place + 1).flat().length > limit);
      say(scene.dropped, `${limit} words read, ${total - limit} never read: no error`, CHUNK.note, CHUNK.first + line * CHUNK.line, RED);
    }
  }

  // The question, the chunk that is found as shipped, and the scores.
  say(scene.question, `question: ${row.text}`, CHUNK.left, ASK.question, INK);
  say(scene.question, `its words that count: ${row.asked.join(', ')}`, ASK.count, ASK.question, DIM);
  if (scene.rival > 0 && wrong) {
    say(scene.rival, `chunk ${row.shipped}:`, CHUNK.left, ASK.rival, DIM);
    words(scene.rival, featured.rival, CHUNK.left + (row.shipped.length + 8) * STEP, ASK.rival, () => INK, (place) => (scene.marks > 0 && place < limit && asked.has(featured.rival[place]) ? INK : null));
  }
  say(scene.shippedScore, wrong ? `as shipped: ${row.shipped} matches with ${two(featured.rivalScore)} and ${row.gold} with ${two(featured.ownScore)}: ${row.shipped} is found` : `as shipped: ${row.gold} matches with ${two(featured.ownScore)}, the best match: ${row.gold} is found`, CHUNK.left, ASK.shipped, wrong ? RED : DIM);
  say(scene.ruleScore, ruledRight ? `with the rule: ${chunk.pieces.length > 1 ? `piece ${row.piece + 1} of ${row.gold}` : row.gold} matches with ${two(row.ruledScore)}: ${row.gold} is found` : `with the rule: ${row.ruled} still matches best, with ${two(row.ruledScore)}`, CHUNK.left, ASK.ruled, ruledRight ? GREEN : RED);

  // All the questions: the chunk that each index names. In motion each row rises in as it comes, and the count under
  // a column with its last row.
  const n = trace.questions.length;
  if (scene.shippedRow > 0) {
    say(got(m?.rows, 0), 'question', X_NOTE, TABLE.head, DIM);
    say(got(m?.rows, 0), 'as shipped', TABLE.shipped, TABLE.head, RED);
  }
  if (scene.ruleRow > 0) say(got(m?.ruled, 0), 'with the rule', TABLE.ruled, TABLE.head, GREEN);
  trace.questions.forEach((one, place) => {
    const y = TABLE.first + place * TABLE.row;
    if (place < scene.shippedRow) {
      say(got(m?.rows, place), one.text, X_NOTE, y, one === row ? INK : DIM);
      say(got(m?.rows, place), `${one.shipped}`, TABLE.shipped, y, one.shipped === one.gold ? DIM : RED);
    }
    if (place < scene.ruleRow) say(got(m?.ruled, place), `${one.ruled}`, TABLE.ruled, y, one.ruled === one.gold ? GREEN : RED);
  });
  // Under each column, once it is full: how many of its chunks are the right ones.
  const under = TABLE.first + n * TABLE.row + 2;
  say(scene.shippedRow >= n ? got(m?.rows, n - 1) : 0, `${right.shipped} of ${n} right`, TABLE.shipped, under, RED);
  say(scene.ruleRow >= n ? got(m?.ruled, n - 1) : 0, `${right.ruled} of ${n} right`, TABLE.ruled, under, GREEN);

  // The practice variation: a sentence that fits no piece, cut every `limit` words and cut into nearly equal parts.
  if (scene.practiceBars > 0) {
    say(scene.practiceBars, `practice: a sentence of ${practice.long} words`, X_NOTE, PARTS.every, AMBER);
    [[practice.every, PARTS.every, `a cut every ${limit} words: ${practice.every.join(', ')}`, false], [practice.parts, PARTS.parts, `parts of nearly equal length: ${practice.parts.join(', ')}`, true]].forEach(([parts, y, note, equal]) => {
      let x = PARTS.left;
      parts.forEach((size) => {
        bar(x, y - 7, size * PARTS.word * (m ? ease(scene.practiceBars) : scene.practiceBars), 7, equal ? AMBER : (size * 2 < limit ? RED : DIM));
        x += size * PARTS.word + PARTS.gap;
      });
      say(scene.practiceBars >= 1 ? m?.notes ?? 1 : 0, note, PARTS.note, y, equal ? AMBER : DIM);
    });
  }

  say(scene.shippedLine, `as shipped: ${several(vectors.shipped, 'vector', 'vectors')}, ${trace.neverRead} of ${trace.words} words in no vector, the right chunk for ${right.shipped} of ${trace.questions.length} questions`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${several(vectors.ruled, 'vector', 'vectors')}, every word in a vector, the right chunk for ${right.ruled} of ${trace.questions.length} questions`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a sentence of ${practice.long} words is cut into parts of ${listed(practice.parts)} words, and not into ${listed(practice.every)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 444, 18, 6, INK);
  label_(ctx, 'a word in a vector', 54, 451);
  bar(206, 444, 18, 6, RED);
  label_(ctx, 'as shipped: a word in no vector', 231, 451);
  bar(466, 444, 18, 6, GREEN);
  label_(ctx, 'the rule: a piece that fits', 491, 451);
  bar(700, 444, 18, 6, AMBER);
  label_(ctx, 'practice: a part', 725, 451);
}
