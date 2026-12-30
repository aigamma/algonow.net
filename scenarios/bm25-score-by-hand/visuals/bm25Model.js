// The lesson's animation, without a DOM: the same tokenize, word_weights,
// bm25, raw_count, and rank as solution.py (with the practice answer's parts),
// run on the same five chunks (python/fixtures/chunks.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays further chunks and queries (python/fixtures/alternate-inputs.json,
// traced in alternate-traces.json), and buildTimeline refuses any the captions
// or the canvas cannot state truthfully.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);
const f3 = (x) => x.toFixed(3);
const times = (count) => (count === 1 ? 'once' : `${count} times`);

// tokenize from solution.py: lowercase words, split on any whitespace.
export const tokenize = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);
const occurrences = (words, word) => words.filter((candidate) => candidate === word).length;

// word_weights from solution.py; `containing` is the count the weight is made from.
export function wordWeights(chunks, queryWords) {
  const names = Object.keys(chunks);
  const weights = {};
  const containing = {};
  for (const word of queryWords) {
    let count = 0;
    for (const name of names) if (tokenize(chunks[name]).includes(word)) count += 1;
    containing[word] = count;
    weights[word] = Math.log((names.length - count + 0.5) / (count + 0.5) + 1);
  }
  return { weights, containing };
}

// bm25 from solution.py, returning each query word's part as practice_answer.py does.
export function bm25(text, queryWords, weights, averageLength, k1 = 1.2, b = 0.75) {
  if (!(averageLength > 0)) throw new Error(`average_length must be above 0, got ${averageLength}`);
  const words = tokenize(text);
  const lengthFactor = 1 - b + (b * words.length) / averageLength;
  let score = 0;
  const parts = {};
  for (const word of queryWords) {
    if (!(word in weights)) throw new Error(`no weight for ${word}`);
    const frequency = occurrences(words, word);
    const saturated = (frequency * (k1 + 1)) / (frequency + k1 * lengthFactor);
    const part = weights[word] * saturated;
    parts[word] = (parts[word] || 0) + part;
    score += part;
  }
  return { score, parts, lengthFactor };
}

// raw_count from solution.py: what shipped.
export function rawCount(text, queryWords) {
  const words = tokenize(text);
  let total = 0;
  for (const word of queryWords) total += occurrences(words, word);
  return total;
}

// rank from solution.py: highest first; equal scores keep their order (the sort is stable).
export const rank = (scores) => Object.keys(scores).sort((a, b) => scores[b] - scores[a]);

export function buildTrace(data) {
  const queryWords = tokenize(data.query);
  const names = Object.keys(data.chunks);
  const { weights, containing } = wordWeights(data.chunks, queryWords);
  let totalWords = 0;
  for (const name of names) totalWords += tokenize(data.chunks[name]).length;
  const averageLength = totalWords / names.length;
  const counts = {};
  const scores = {};
  const chunks = names.map((name) => {
    const words = tokenize(data.chunks[name]);
    const result = bm25(data.chunks[name], queryWords, weights, averageLength, data.k1, data.b);
    counts[name] = rawCount(data.chunks[name], queryWords);
    scores[name] = result.score;
    const perWord = {};
    const parts = {};
    for (const word of queryWords) {
      perWord[word] = occurrences(words, word);
      parts[word] = six(result.parts[word]);
    }
    return { name, length: words.length, counts: perWord, rawCount: counts[name], lengthFactor: six(result.lengthFactor), parts, bm25: six(result.score) };
  });
  const weightRecords = {};
  for (const word of queryWords) weightRecords[word] = { containing: containing[word], weight: six(weights[word]) };
  return { query: data.query, queryWords, n: names.length, averageLength: six(averageLength), k1: data.k1, b: data.b,
    weights: weightRecords, chunks, rankings: { rawCount: rank(counts), bm25: rank(scores) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks appear, the raw
// counts that shipped are read off, each query word gets its weight, the two
// chunks that matter are scored one word at a time, the others follow, and the
// two rankings are set side by side; about half a minute.
const INTRO = 3.4;
const ROW_STEP = 0.3;           // one chunk row appears
const COUNT = 4.2;
const COUNT_AT = 0.4;           // inside the count beat: the first raw count
const COUNT_STEP = 0.45;        // one chunk
const COUNT_FIRST_AT = 2.9;     // the box around the largest count
const WEIGHT = 2.4;
const WEIGHT_MARK_AT = 0.2;     // inside a weight beat: the chunks that hold the word light up
const WEIGHT_VALUE_AT = 1.0;    // then the weight is written
const SCORE = 4.2;
const SEGMENT_AT = 0.5;         // inside a score beat: the first word's segment grows
const SEGMENT_STEP = 0.9;       // one query word
const SEGMENT_GROW = 0.6;
const COMPARE = 3.0;            // the same word in the two chunks, side by side
const REST_STEP = 0.9;          // one remaining chunk
const REST_AT = 0.4;
const REST_TAIL = 0.9;
const RANK = 3.4;
const PRACTICE = 3.4;

// The two chunks worth scoring slowly: the one BM25 ranks first and the one the
// raw count ranks first, in the order of their rows.
export function detailedChunks(trace) {
  const picked = [trace.rankings.bm25[0], trace.rankings.rawCount[0]];
  return trace.chunks.filter((chunk) => picked.includes(chunk.name)).map((chunk) => chunk.name);
}

// The query word the raw-count winner repeats most, when the BM25 winner also
// holds it: the pair of segments that shows saturation side by side.
export function repeatedWord(trace) {
  const byName = (name) => trace.chunks.find((chunk) => chunk.name === name);
  const shipped = byName(trace.rankings.rawCount[0]);
  const best = byName(trace.rankings.bm25[0]);
  if (shipped.name === best.name) return null;
  const word = trace.queryWords.reduce((a, b) => (shipped.counts[a] > shipped.counts[b] ? a : b));
  return shipped.counts[word] > 1 && best.parts[word] > 0 ? word : null;
}

// What the captions can state truthfully and the canvas has room for.
function refuse(trace) {
  const { queryWords, n, chunks, weights, rankings } = trace;
  if (n < 3 || n > 5) throw new Error(`${n} chunks; the rows and the ranking lines have room for three to five`);
  if (queryWords.length < 2 || queryWords.length > 3) throw new Error(`${queryWords.length} query words; the query has room for two or three chips`);
  if (new Set(queryWords).size !== queryWords.length) throw new Error('the query repeats a word; each word has one chip and one weight');
  queryWords.forEach((word, index) => {
    const note = `in ${weights[word].containing} of ${n} chunks: weight ${f3(weights[word].weight)}`;
    const end = CHIP_X + index * CHIP_PITCH + 7.2 * word.length + 24 + 6.3 * note.length;
    const limit = index === queryWords.length - 1 ? W - 4 : CHIP_X + (index + 1) * CHIP_PITCH - 4;
    if (end > limit) throw new Error(`the chip for "${word}" and its weight run past ${limit} px`);
  });
  for (const chunk of chunks) {
    if (chunk.length > 24) throw new Error(`${chunk.name} is ${chunk.length} words; its strip has room for 24 cells before the raw count`);
    if (chunk.name.length > 16) throw new Error(`the name ${chunk.name} runs into its strip`);
  }
  const byName = (name) => chunks.find((chunk) => chunk.name === name);
  const shipped = byName(rankings.rawCount[0]);
  const best = byName(rankings.bm25[0]);
  const unique = (chunk, key) => chunks.filter((other) => other[key] === chunk[key]).length === 1;
  if (!unique(shipped, 'rawCount')) throw new Error(`${shipped.name} ties on raw count; the caption says it wins`);
  if (!unique(best, 'bm25')) throw new Error(`${best.name} ties on bm25; the caption calls it first`);
  if (shipped.name === best.name) throw new Error(`${best.name} wins both rankings; the captions set the two winners against each other`);
  if (queryWords.every((word) => shipped.counts[word] === 0) || queryWords.every((word) => shipped.counts[word] > 0)) {
    throw new Error(`${shipped.name} must say some of the query's words and never say another; the intro and the practice name them`);
  }
  const lowest = Math.min(...queryWords.map((word) => weights[word].weight));
  if (queryWords.filter((word) => weights[word].weight === lowest).length !== 1) throw new Error('two query words share the lightest weight; the caption names one');
  for (const chunk of [shipped, best]) {
    if (chunk.length === trace.averageLength) throw new Error(`${chunk.name} is exactly the average length; its caption says shorter or longer`);
  }
  if (!unique(best, 'rawCount')) throw new Error(`${best.name} ties on raw count; the caption gives its place`);
  const top = rankings.bm25.slice(0, 3).map((name) => f3(byName(name).bm25));
  if (new Set(top).size !== top.length) throw new Error(`the first three by bm25 print alike (${top.join(', ')}); the caption ranks them`);
  // The green box starts 3 px after the bar, is 50 px wide, and closes in from CLOSE_IN px out.
  if (BAR_X + best.bm25 * BAR_SCALE + 3 + 50 + CLOSE_IN > W - 2) throw new Error(`${best.name}'s bar and its green box run past the canvas`);
  const parts = queryWords.map((word) => `${word}: ${f3(best.parts[word])}`).join(', ');
  for (const text of [`${f3(best.bm25)} and {${parts}} for ${best.name}`, rankings.rawCount.slice(0, 3).join(', '), rankings.bm25.slice(0, 3).join(', ')]) {
    if (LINE_TEXT_X + 7.2 * text.length > W - 4) throw new Error(`"${text}" runs past the canvas`);
  }
  const word = repeatedWord(trace);
  if (word) {
    if (best.counts[word] !== 1) throw new Error(`${best.name} says ${word} ${times(best.counts[word])}; the comparison says one mention`);
    if (shipped.length <= trace.averageLength) throw new Error(`${shipped.name} is not longer than the average; the comparison says the long chunk is discounted`);
    const ratio = shipped.parts[word] / best.parts[word];
    if (ratio >= shipped.counts[word]) throw new Error(`${shipped.counts[word]} mentions of ${word} earn ${f2(ratio)} times one; the comparison says repeats saturate`);
  }
}

export function buildTimeline(trace) {
  refuse(trace);
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { queryWords, n, chunks, weights, rankings } = trace;
  const byName = (name) => chunks.find((chunk) => chunk.name === name);
  const shipped = byName(rankings.rawCount[0]);
  const best = byName(rankings.bm25[0]);
  const average = f1(trace.averageLength);
  const said = queryWords.filter((word) => shipped.counts[word] > 0).map((word) => `${word} ${times(shipped.counts[word])}`);
  const unsaid = queryWords.filter((word) => shipped.counts[word] === 0);

  add({ kind: 'intro',
    caption: `${n} runbook chunks and the query "${trace.query}". Each cell is a word, and the colored cells are the query's words. ${shipped.name} is ${shipped.length} words long and says ${said.join(' and ')}.` }, INTRO);
  add({ kind: 'count',
    caption: `What shipped ranks by how many times the query's words appear: ${chunks.map((chunk) => chunk.rawCount).join(', ')}. ${shipped.name} wins with ${shipped.rawCount}${unsaid.length ? `, and it never says ${unsaid.join(' or ')}` : ''}.` }, COUNT);

  const lightest = queryWords.reduce((a, b) => (weights[a].weight <= weights[b].weight ? a : b));
  for (const word of queryWords) {
    const { containing, weight } = weights[word];
    add({ kind: 'weight', label: word,
      caption: `${word} is in ${containing} of ${n} chunks, so its weight is ${f3(weight)}.${word === lightest ? ' The more chunks hold a word, the less it tells them apart.' : ''}` }, WEIGHT);
  }

  const detailed = detailedChunks(trace);
  for (const name of detailed) {
    const chunk = byName(name);
    const lengthNote = chunk.length < trace.averageLength ? `shorter than the ${average} average` : `longer than the ${average} average`;
    const terms = queryWords.map((word) => (chunk.counts[word] === 0 ? `${word} never, 0` : `${word} ${times(chunk.counts[word])}, ${f3(chunk.parts[word])}`));
    add({ kind: 'score', label: name, caption: `${chunk.name}, ${chunk.length} words, ${lengthNote}: ${terms.join('; ')}. Total ${f3(chunk.bm25)}.` }, SCORE);
  }
  const repeated = repeatedWord(trace);
  if (repeated) {
    add({ kind: 'compare', label: repeated,
      caption: `${shipped.counts[repeated]} mentions of ${repeated} in ${shipped.name} earn ${f3(shipped.parts[repeated])}, only ${f2(shipped.parts[repeated] / best.parts[repeated])} times the ${f3(best.parts[repeated])} that one mention earned in ${best.name}: repeats saturate, and the long chunk is discounted.` }, COMPARE);
  }

  const rest = chunks.filter((chunk) => !detailed.includes(chunk.name));
  let restCaption = `${rest.map((chunk) => `${chunk.name} ${f3(chunk.bm25)}`).join(', ')}.`;
  const single = rest.filter((chunk) => chunk.rawCount === 1);
  if (single.length >= 2 && single[0].length === single[1].length && single[0].bm25 !== single[1].bm25) {
    const [high, low] = single[0].bm25 > single[1].bm25 ? [single[0], single[1]] : [single[1], single[0]];
    const wordOf = (chunk) => queryWords.find((word) => chunk.counts[word] === 1);
    restCaption += ` ${high.name} and ${low.name} each hold one query word in ${high.length} words. ${wordOf(high)} is rarer than ${wordOf(low)}, so it earns more.`;
  }
  add({ kind: 'rest', caption: restCaption }, REST_AT + rest.length * REST_STEP + REST_TAIL);

  const place = rankings.rawCount.indexOf(best.name);
  const ordinal = ['first', 'second', 'third', 'fourth', 'fifth'][place] || `number ${place + 1}`;
  const ahead = rankings.rawCount.slice(0, place);
  const behind = ahead.length === 1 ? ahead[0] : `${ahead.slice(0, -1).join(', ')} and ${ahead[ahead.length - 1]}`;
  add({ kind: 'rank',
    caption: `Ranked by bm25: ${rankings.bm25.slice(0, 3).join(', ')}. The chunk that answers the question is first. By raw count it came ${ordinal}, behind ${behind}.` }, RANK);
  add({ kind: 'practice',
    caption: `Practice variation: return each word's part with the total, the colored segments of a bar. They explain a ranking: ${shipped.name} earned nothing for ${unsaid.length ? unsaid.join(' or ') : 'a missing word'}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = ease;

// How the figure moves: each row drops in and its cells drop into the strip one after another; the raw counts drop
// in row by row and the red box closes in on the winner. In a weight beat the box closes in on the word's chip, the
// markers slide in beside the rows that hold it, and the weight drops in. The segments grow as before, each value
// fades in once its segment is whole, and each total drops in; the outline closes in on the repeated word in both
// bars, the green box closes in on the BM25 winner, the ranking lines rise in, and in the practice rings close on
// the winner's segments, the parts the practice function returns.
export const DROP = 8, CLOSE_IN = 6, RING_CLOSE = 0.3, RING_FADE = 0.4;
export const CELL_FALL = 0.3, VALUE_IN = 0.3;
export const PRACTICE_RING_AT = 1.4, PRACTICE_RING_EACH = 0.3, PRACTICE_RING_GONE_AT = 2.8;

// The drawable state at `elapsed` seconds: which rows and cells are on show,
// which raw counts are written, each query word's weight, how far each
// segment of each bar has grown, the two first places, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind, label) => timeline.beats.findIndex((b) => b.kind === kind && (label === undefined || b.label === label));
  // 0 before a beat, a ramp inside it, 1 after it.
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));
  const { queryWords } = trace;
  const countIndex = indexOf('count');
  const restIndex = indexOf('rest');
  const rankIndex = indexOf('rank');
  const practiceIndex = indexOf('practice');
  const detailed = detailedChunks(trace);
  const restNames = trace.chunks.filter((chunk) => !detailed.includes(chunk.name)).map((chunk) => chunk.name);

  let scoring = beat.kind === 'score' ? beat.label : null;
  const rows = trace.chunks.map((chunk, index) => {
    const words = tokenize(data.chunks[chunk.name]);
    const appear = beat.kind === 'intro' ? ramp(local, 0.15 + index * ROW_STEP, 0.4) : 1;
    const cells = beat.kind === 'intro' ? Math.round(words.length * ramp(local, 0.2 + index * ROW_STEP, 0.9)) : words.length;
    // Each cell drops into the strip from the moment it appears (the moment `cells` passes it).
    const cellsIn = words.map((word, position) => (beat.kind === 'intro' ? ramp(local, 0.2 + index * ROW_STEP + (0.9 * (position + 0.5)) / words.length, CELL_FALL) : 1));
    const count = state(countIndex, COUNT_AT + index * COUNT_STEP, 0.3);
    const segments = {};
    const valuesIn = {};      // each value fades in once its segment is whole
    let total;
    if (detailed.includes(chunk.name)) {
      const scoreIndex = indexOf('score', chunk.name);
      queryWords.forEach((word, order) => {
        segments[word] = easeInOut(state(scoreIndex, SEGMENT_AT + order * SEGMENT_STEP, SEGMENT_GROW));
        valuesIn[word] = state(scoreIndex, SEGMENT_AT + order * SEGMENT_STEP + SEGMENT_GROW, VALUE_IN);
      });
      total = state(scoreIndex, SEGMENT_AT + (queryWords.length - 1) * SEGMENT_STEP + SEGMENT_GROW, 0.4);
    } else {
      const order = restNames.indexOf(chunk.name);
      const from = REST_AT + order * REST_STEP;
      for (const word of queryWords) {
        segments[word] = easeInOut(state(restIndex, from, SEGMENT_GROW));
        valuesIn[word] = state(restIndex, from + SEGMENT_GROW, VALUE_IN);
      }
      total = state(restIndex, from + SEGMENT_GROW, 0.3);
      if (beatIndex === restIndex && local >= from && local < from + REST_STEP) scoring = chunk.name;
    }
    return { ...chunk, words, appear, cells, cellsIn, count, segments, valuesIn, total };
  });

  const weights = queryWords.map((word) => {
    const index = indexOf('weight', word);
    return { word, ...trace.weights[word], alpha: state(index, WEIGHT_VALUE_AT, 0.4) };
  });
  const focus = beat.kind === 'weight' ? { word: beat.label, mark: ramp(local, WEIGHT_MARK_AT, 0.4) } : null;
  const compare = beat.kind === 'compare' ? { word: beat.label, names: detailed, mark: ramp(local, 0.2, 0.5) } : null;
  // In the practice, rings close on the winner's segments one after another: the parts its function returns. A word
  // the winner never says has no segment, so it gets no ring (the practice line still lists its 0.000).
  const winner = trace.chunks.findIndex((chunk) => chunk.name === trace.rankings.bm25[0]);
  const ringed = queryWords.filter((word) => trace.chunks[winner].parts[word] > 0);
  const rings = beat.kind === 'practice' ? ringed.map((word, k) => ({ row: winner, word,
    close: ramp(local, PRACTICE_RING_AT + k * PRACTICE_RING_EACH, RING_CLOSE), gone: ramp(local, PRACTICE_RING_GONE_AT, RING_FADE) })) : [];

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, query: trace.query, queryWords, n: trace.n, averageLength: trace.averageLength,
    rows, weights, focus, compare, scoring, rings,
    countFirst: state(countIndex, COUNT_FIRST_AT, 0.4), bm25First: state(rankIndex, 0.4, 0.5), rankLines: state(rankIndex, 1.0, 0.5),
    practice: finished ? 1 : state(practiceIndex, 0.6, 0.5), rankings: trace.rankings, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const WORD_COLORS = ['#b78cff', '#5fd4d0', '#d98ec2', '#8696b8', '#c9c26a'];   // which query word a cell or a segment is, not a judgement
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const CHIP_X = 96, CHIP_PITCH = 262, CHIP_Y = 56, CHIP_H = 22;
const HEAD_Y = 118, ROW_Y = 132, ROW_PITCH = 52, ROW_H = 40;
const CELL_X = 150, CELL_PITCH = 15, CELL_W = 13, CELL_H = 18;
const COUNT_X = 556;            // right edge of the raw count
const BAR_X = 596, BAR_H = 22;
export const BAR_SCALE = 95;    // pixels per unit of score
// Where the ranking lines' text starts. Their labels ("first by raw count (what shipped)", 33 characters at 10.5 px)
// run about 208 px in a 0.6 em monospace such as SF Mono or Menlo, so from x 44 they end near x 252; the text starts
// at 262 to clear them on every device (at 246 it ran into the labels' last character on Apple's fonts).
export const LINE_TEXT_X = CELL_X + 112;
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER, red: RED, words: WORD_COLORS };
export { LEFT, CHIP_X, CHIP_PITCH, CHIP_Y, CHIP_H, HEAD_Y, ROW_Y, ROW_PITCH, ROW_H, CELL_X, CELL_PITCH, CELL_W, CELL_H, COUNT_X, BAR_X, BAR_H };
// How far a thing that comes in still is from its place.
const away = (value) => DROP * (1 - ease(value));
// How far a box that closes in still stands outside its place.
const outside = (value) => CLOSE_IN * (1 - ease(value));
// The box a practice ring closes in on: one segment of a row's bar, three pixels outside it.
export function ringBox(scene, ring) {
  const row = scene.rows[ring.row];
  const top = ROW_Y + ring.row * ROW_PITCH;
  let x = BAR_X;
  for (const word of scene.queryWords) {
    const width = row.parts[word] * BAR_SCALE * row.segments[word];
    if (word === ring.word) return [x - 3, top + 6, width + 6, BAR_H + 6];
    if (width > 0) x += width;
  }
  return null;
}

const colorOf = (scene, word) => WORD_COLORS[scene.queryWords.indexOf(word) % WORD_COLORS.length];
const widthOf = (ctx, text, perChar) => {
  const measured = ctx.measureText(text);
  return measured && measured.width ? measured.width : text.length * perChar;
};

function drawQuery(ctx, scene) {
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('query', LEFT, CHIP_Y + 15);
  scene.weights.forEach((entry, index) => {
    const x = CHIP_X + index * CHIP_PITCH;
    const color = colorOf(scene, entry.word);
    ctx.font = `12px ${MONO}`;
    const chipW = widthOf(ctx, entry.word, 7.2) + 16;
    const focused = scene.focus && scene.focus.word === entry.word;
    ctx.globalAlpha = scene.focus && !focused ? 0.55 : 1;
    ctx.fillStyle = color;
    ctx.fillRect(x, CHIP_Y, chipW, CHIP_H);
    ctx.fillStyle = BG;
    ctx.fillText(entry.word, x + 8, CHIP_Y + 15);
    if (focused) {
      const out = outside(scene.focus.mark);     // the box closes in on the chip as the rows are marked
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 2 - out, CHIP_Y - 2 - out, chipW + 4 + 2 * out, CHIP_H + 4 + 2 * out);
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
    if (entry.alpha > 0) {
      ctx.globalAlpha = entry.alpha;
      ctx.font = `10.5px ${MONO}`;
      ctx.fillStyle = INK;
      ctx.fillText(`in ${entry.containing} of ${scene.n} chunks: weight ${f3(entry.weight)}`, x + chipW + 8, CHIP_Y + 15 - away(entry.alpha));
      ctx.globalAlpha = 1;
    }
  });
}

function drawRow(ctx, scene, row, index) {
  const top = ROW_Y + index * ROW_PITCH;
  if (row.appear <= 0) return;
  if (scene.scoring === row.name) {
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = INK;
    ctx.fillRect(LEFT - 8, top, W - 2 * (LEFT - 8), ROW_H);
  }
  ctx.globalAlpha = row.appear;
  ctx.textAlign = 'left';
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(row.name, LEFT, top + 17 - away(row.appear));     // the row drops into place
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText(`${row.length} words`, LEFT, top + 32 - away(row.appear));

  // The chunk's words, one cell each; the query's words carry their color.
  const holdsFocus = scene.focus && row.words.includes(scene.focus.word);
  row.words.slice(0, row.cells).forEach((word, position) => {
    const x = CELL_X + position * CELL_PITCH;
    const isQueryWord = scene.queryWords.includes(word);
    let alpha = row.appear;
    if (scene.focus && isQueryWord && word !== scene.focus.word) alpha *= 1 - 0.65 * scene.focus.mark;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = isQueryWord ? colorOf(scene, word) : LINE;
    ctx.fillRect(x, top + 11 - away(row.cellsIn[position]), CELL_W, CELL_H);     // each cell drops into the strip
  });
  if (holdsFocus && scene.focus.mark > 0) {
    ctx.globalAlpha = scene.focus.mark;
    ctx.fillStyle = colorOf(scene, scene.focus.word);
    ctx.beginPath();
    const slide = away(scene.focus.mark);     // the marker slides in beside the row
    ctx.moveTo(CELL_X - 6 - slide, top + 20); ctx.lineTo(CELL_X - 14 - slide, top + 15); ctx.lineTo(CELL_X - 14 - slide, top + 25);
    ctx.closePath();
    ctx.fill();
  }

  // The raw count that shipped.
  if (row.count > 0) {
    ctx.globalAlpha = row.count;
    ctx.font = `15px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = row.rawCount === 0 ? DIM : INK;
    ctx.fillText(String(row.rawCount), COUNT_X, top + 25 - away(row.count));
    if (scene.countFirst > 0 && row.name === scene.rankings.rawCount[0]) {
      const out = outside(scene.countFirst);     // the red box closes in on the winner by raw count
      ctx.globalAlpha = scene.countFirst;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(COUNT_X - 28 - out, top + 6 - out, 38 + 2 * out, 28 + 2 * out);
      ctx.lineWidth = 1;
    }
  }

  // The BM25 score: one segment per query word, as wide as the word's part.
  let x = BAR_X;
  for (const word of scene.queryWords) {
    const width = row.parts[word] * BAR_SCALE * row.segments[word];
    if (width <= 0) continue;
    const compared = scene.compare && scene.compare.names.includes(row.name);
    const segmentAlpha = compared && scene.compare.word !== word ? 1 - 0.6 * scene.compare.mark : 1;
    ctx.globalAlpha = segmentAlpha;
    ctx.fillStyle = colorOf(scene, word);
    ctx.fillRect(x, top + 9, width, BAR_H);
    if (compared && scene.compare.word === word && scene.compare.mark > 0) {
      const out = outside(scene.compare.mark);     // the outline closes in on the same word in both bars
      ctx.globalAlpha = scene.compare.mark;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 1.5 - out, top + 7.5 - out, width + 3 + 2 * out, BAR_H + 3 + 2 * out);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
    if (row.segments[word] >= 1 && width >= 40) {
      ctx.globalAlpha = segmentAlpha * row.valuesIn[word];
      ctx.font = `10.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = BG;
      ctx.fillText(f3(row.parts[word]), x + width / 2, top + 24);
    }
    x += width;
  }
  if (row.total > 0) {
    ctx.globalAlpha = row.total;
    ctx.font = `13px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.bm25 === 0 ? DIM : INK;
    ctx.fillText(f3(row.bm25), x + 8, top + 25 - away(row.total));     // the total drops in at the end of the bar
    if (scene.bm25First > 0 && row.name === scene.rankings.bm25[0]) {
      const out = outside(scene.bm25First);     // the green box closes in on the winner by bm25
      ctx.globalAlpha = scene.bm25First;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3 - out, top + 6 - out, 50 + 2 * out, 28 + 2 * out);
      ctx.lineWidth = 1;
    }
  }
  ctx.globalAlpha = 1;
}

function drawRankings(ctx, scene) {
  const y = ROW_Y + scene.rows.length * ROW_PITCH + 16;
  const line = (alpha, offset, color, label, text) => {
    if (alpha <= 0) return;
    const at = y + offset + away(alpha);     // the line rises into place
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(LEFT, at - 9, 10, 10);
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(label, LEFT + 16, at);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(text, LINE_TEXT_X, at);
    ctx.globalAlpha = 1;
  };
  line(scene.rankLines, 0, RED, 'first by raw count (what shipped)', scene.rankings.rawCount.slice(0, 3).join(', '));
  line(scene.rankLines, 22, GREEN, 'first by bm25', scene.rankings.bm25.slice(0, 3).join(', '));
  if (scene.practice > 0) {
    const best = scene.rows.find((row) => row.name === scene.rankings.bm25[0]);
    const parts = scene.queryWords.map((word) => `${word}: ${f3(best.parts[word])}`).join(', ');
    line(scene.practice, 46, AMBER, 'practice: bm25 returns two values', `${f3(best.bm25)} and {${parts}} for ${best.name}`);
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('bm25: a rare word weighs more, repeats saturate, and a long chunk is discounted', LEFT, 36);
  drawQuery(ctx, scene);
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('chunk', LEFT, HEAD_Y);
  ctx.fillText('its words (the query\'s words are colored)', CELL_X, HEAD_Y);
  ctx.fillText('bm25: one segment per query word', BAR_X, HEAD_Y);
  ctx.textAlign = 'right';
  ctx.fillText('raw count', COUNT_X + 10, HEAD_Y);
  scene.rows.forEach((row, index) => drawRow(ctx, scene, row, index));
  drawRankings(ctx, scene);
  ctx.globalAlpha = 1;

  // The practice rings, each in the color of its word, drawn last so they sit over the bar.
  for (const ring of scene.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [rx, ry, rw, rh] = ringBox(scene, ring);
    const out = outside(ring.close);
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = colorOf(scene, ring.word);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}
