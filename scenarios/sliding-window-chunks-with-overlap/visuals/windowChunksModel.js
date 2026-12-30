// The lesson's animation, without a DOM: the same sliding-window chunker as
// solution.py (and the neighbour expansion of practice_answer.py), run on the
// same document (python/fixtures/document.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure plays two further documents
// (python/fixtures/alternate-inputs.json), so its sentences, the words a
// boundary cuts, and the home of the instruction all come from the input.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const round6 = (x) => Number(x.toFixed(6));

// chunk_words from solution.py.
export function chunkWords(text, window, overlap) {
  if (window < 1) throw new Error(`window must be at least 1, got ${window}`);
  if (overlap < 0 || overlap >= window) throw new Error(`overlap must be between 0 and window - 1: window ${window}, overlap ${overlap}`);
  const words = text.split(/\s+/).filter((word) => word.length > 0);
  const stride = window - overlap;
  const chunks = [];
  for (let start = 0; start < words.length; start += stride) {
    const end = Math.min(start + window, words.length);
    chunks.push({ id: `c${chunks.length + 1}`, start, end, text: words.slice(start, end).join(' ') });
    if (end === words.length) break;
  }
  return chunks;
}

// whole_in from solution.py.
export function wholeIn(chunks, spanStart, spanEnd) {
  return chunks.filter((chunk) => chunk.start <= spanStart && spanEnd <= chunk.end).map((chunk) => chunk.id);
}

// expand from practice_answer.py.
export function expand(chunks, words, hitId) {
  const ids = chunks.map((chunk) => chunk.id);
  const index = ids.indexOf(hitId);
  if (index < 0) throw new Error(`unknown chunk ${hitId}`);
  const first = Math.max(0, index - 1);
  const last = Math.min(chunks.length - 1, index + 1);
  const start = chunks[first].start;
  const end = chunks[last].end;
  return { ids: ids.slice(first, last + 1), start, end, text: words.slice(start, end).join(' ') };
}

export function buildTrace(data) {
  const words = data.document.split(/\s+/).filter((word) => word.length > 0);
  const chunks = chunkWords(data.document, data.window, data.overlap);
  const flat = chunkWords(data.document, data.window, 0);
  const stored = chunks.reduce((sum, chunk) => sum + (chunk.end - chunk.start), 0);
  const [spanStart, spanEnd] = data.span;
  const [sentenceStart, sentenceEnd] = data.sentence;
  const grown = expand(chunks, words, data.hit);
  const hit = chunks[Number(data.hit.slice(1)) - 1];
  const edges = {};
  for (const edge of ['c1', chunks[chunks.length - 1].id]) {
    const result = expand(chunks, words, edge);
    edges[edge] = { ids: result.ids, start: result.start, end: result.end };
  }
  return {
    words: words.length,
    window: data.window,
    overlap: data.overlap,
    stride: data.window - data.overlap,
    chunks,
    stored_words: stored,
    factor: round6(stored / words.length),
    span: { start: spanStart, end: spanEnd, text: words.slice(spanStart, spanEnd).join(' '), whole_in: wholeIn(chunks, spanStart, spanEnd) },
    no_overlap: { chunks: flat.map((chunk) => ({ id: chunk.id, start: chunk.start, end: chunk.end })),
      whole_in: wholeIn(flat, spanStart, spanEnd), boundary: data.window * (Math.floor(spanStart / data.window) + 1) },
    guarantee: data.overlap + 1,
    practice: {
      hit: data.hit,
      alone: { start: hit.start, end: hit.end },
      expanded: { ids: grown.ids, start: grown.start, end: grown.end },
      sentence: { start: sentenceStart, end: sentenceEnd, text: words.slice(sentenceStart, sentenceEnd).join(' '), whole_in: wholeIn(chunks, sentenceStart, sentenceEnd) },
      edges,
    },
  };
}

// The document's sentences: its words, recovered from the chunks that tile it, end a sentence at a full stop, a
// question mark, an exclamation mark, or the last word.
export function sentencesOf(trace) {
  const words = [];
  for (const chunk of trace.chunks) chunk.text.split(' ').forEach((word, k) => { words[chunk.start + k] = word; });
  const out = [];
  let start = 0;
  words.forEach((word, position) => {
    if (/[.!?]$/.test(word) || position === words.length - 1) { out.push([start, position + 1, `S${out.length + 1}`]); start = position + 1; }
  });
  return out;
}

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];

// ---------------------------------------------------------------- timeline

const INTRO = 2.5;
const INTRO_LATE_AT = 1.3;
const CHUNK_BEAT = 2.2;
const GROW_AT = 0.15;
const GROW = 0.7;
const SPAN_BEAT = 3.0;
const STORAGE = 2.5;
const SHIPPED = 3.5;
const OUTRO = 2.0;
const PRACTICE_INTRO = 1.0;
const PRACTICE = 3.5;

const last = (end) => end - 1;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const sentences = sentencesOf(trace);
  const spanWords = trace.span.text.split(' ');
  const cut = trace.no_overlap.boundary - trace.span.start;
  const before = spanWords.slice(0, cut).join(' ');
  const after = spanWords.slice(cut).join(' ');
  beats.push({ kind: 'intro', start: t, duration: INTRO,
    caption: `One runbook paragraph of ${trace.words} words and ${NUMBER[sentences.length]} sentences, no headings. The ruler counts word positions from 0; the instruction "${trace.span.text}" sits at words ${trace.span.start} to ${last(trace.span.end)}.`,
    captionLate: `What shipped: windows of ${trace.window} words with no overlap, boundaries at every ${trace.window}th word. The boundary at word ${trace.no_overlap.boundary} cuts the instruction in two: one chunk ends "${before}", the next begins "${after}".` });
  t += INTRO;
  trace.chunks.forEach((chunk, index) => {
    const previous = index ? trace.chunks[index - 1] : null;
    const shared = previous ? `; it starts ${trace.stride} words after ${previous.id} and shares words ${chunk.start} to ${last(previous.end)} with it` : '';
    const short = chunk.end - chunk.start < trace.window ? ` (the last window is short: ${chunk.end - chunk.start} words reach the end)` : '';
    beats.push({ kind: 'chunk', start: t, duration: CHUNK_BEAT, index,
      caption: `${chunk.id}: words ${chunk.start} to ${last(chunk.end)}${short}, "${chunk.text}"${shared}.` });
    t += CHUNK_BEAT;
  });
  const home = trace.chunks.find((chunk) => chunk.id === trace.span.whole_in[0]);
  const length = trace.span.end - trace.span.start;
  beats.push({ kind: 'span', start: t, duration: SPAN_BEAT,
    caption: `The instruction, words ${trace.span.start} to ${last(trace.span.end)}, lies whole in ${trace.span.whole_in.join(', ')} (words ${home.start} to ${last(home.end)}). An overlap of ${trace.overlap} guarantees every span of up to ${trace.guarantee} words a home; this ${NUMBER[length]}-word span ${length > trace.guarantee ? 'fits by its position' : 'is one of them'}.` });
  t += SPAN_BEAT;
  beats.push({ kind: 'storage', start: t, duration: STORAGE,
    caption: `The price: ${trace.chunks.length} chunks hold ${trace.stored_words} words for a document of ${trace.words}, ${trace.factor.toFixed(2)} times the text to embed and store. Each overlap re-stores ${trace.overlap} words.` });
  t += STORAGE;
  beats.push({ kind: 'shipped', start: t, duration: SHIPPED,
    caption: `What shipped, on the same document: overlap 0 gives ${trace.no_overlap.chunks.length} chunks with boundaries at ${trace.no_overlap.chunks.slice(1).map((chunk) => chunk.start).join(', ')}. The boundary at ${trace.no_overlap.boundary} falls inside the instruction, so no chunk holds it whole: a retriever can return "${before}" or "${after}" but never the sentence.` });
  t += SHIPPED;
  beats.push({ kind: 'outro', start: t, duration: OUTRO,
    caption: `Window ${trace.window}, overlap ${trace.overlap}, stride ${trace.stride}: ${trace.chunks.length} chunks, every span of up to ${trace.guarantee} words whole somewhere, ${trace.factor.toFixed(2)} times the storage. The window and the overlap are the two knobs of a flat chunker.` });
  t += OUTRO;
  beats.push({ kind: 'practice-intro', start: t, duration: PRACTICE_INTRO,
    caption: `Practice variation: the sentence "${trace.practice.sentence.text}" is ${trace.practice.sentence.end - trace.practice.sentence.start} words long, so no ${trace.window}-word window at stride ${trace.stride} holds it whole. A hit on ${trace.practice.hit} alone returns it cut.` });
  t += PRACTICE_INTRO;
  const grown = trace.practice.expanded;
  beats.push({ kind: 'practice', start: t, duration: PRACTICE,
    caption: `Expanding the hit to its neighbours returns ${grown.ids.join(', ')}: words ${grown.start} to ${last(grown.end)}, which contains the whole sentence (words ${trace.practice.sentence.start} to ${last(trace.practice.sentence.end)}). At the ends of the list, ${Object.keys(trace.practice.edges)[0]} expands to ${trace.practice.edges.c1.ids.join(' and ')} only.` });
  t += PRACTICE;
  return { beats, duration: t, markers: beats.map((beat) => beat.start), sentences };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the ruler draws out from word 0 at a steady pace, each number dropping in as the line
// passes it, and the sentence boxes and the instruction grow from their first words; the red no-overlap boundaries
// are drawn down through the rows; each window's bar grows with its positions riding its end, counting the last
// word it has reached; the words it shares with the chunk before slide, hatched, straight down out of that chunk
// into its row; the instruction, ringed in green, drops from the ruler into the chunk that holds it whole; the
// shared blocks fly to the storage line before it drops in; a cursor steps from each window's start to the
// next, stride words on; the practice closes its outlines in on the sentence and the hit, and the green frame grows
// from the hit out to its neighbours.
export const DROP = 8, CLOSE_IN = 6;
export const COPY_AT = GROW_AT + GROW + 0.1, COPY = 0.5;
export const TOKEN_AT = 0.15, TOKEN_EACH = 0.2, TOKEN_FLY = 0.55;
export const LINE_EACH = 0.15, LINE_FOR = 0.6;
export const STRIDE_AT = 0.2, STRIDE_EACH = 0.3;
export { GROW_AT, GROW, INTRO_LATE_AT };
const STAGES = ['intro', 'chunk', 'span', 'storage', 'shipped', 'outro', 'practice-intro', 'practice'];

export function sceneAt(timeline, trace, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const stage = STAGES.indexOf(beat.kind);
  const intro = beat.kind === 'intro';

  const bars = trace.chunks.map((chunk, index) => {
    let progress = 0;
    let copy = 0;            // 0..1: the shared words sliding down out of the chunk before
    let labelIn = 0;         // 0..1: the positions of a window too near the edge to ride its end, dropping in
    if (beat.kind === 'chunk') {
      if (index < beat.index) { progress = 1; copy = 1; labelIn = 1; } else if (index === beat.index) {
        progress = ease(ramp(local, GROW_AT, GROW));
        copy = ramp(local, COPY_AT, COPY);
        labelIn = ramp(local, GROW_AT + GROW, 0.35);
      }
    } else if (stage > 1) { progress = 1; copy = 1; labelIn = 1; }
    const previous = index ? trace.chunks[index - 1] : null;
    const overlap = previous && progress >= 1 ? { start: chunk.start, end: previous.end } : null;
    return { id: chunk.id, start: chunk.start, end: chunk.end, progress, overlap, copy: overlap ? copy : 0, labelIn, current: beat.kind === 'chunk' && beat.index === index };
  });
  const placed = bars.filter((bar) => bar.progress >= 1).length;
  const stored = trace.chunks.slice(0, placed).reduce((sum, chunk) => sum + (chunk.end - chunk.start), 0);
  // The ruler: drawn out at a steady pace; a position is passed when the line reaches it.
  const passed = (position) => (intro ? ramp(local, 0.1 + 0.9 * (position / trace.words), 0.35) : 1);
  const ruler = { reach: intro ? ramp(local, 0.1, 0.9) : 1, passed: Array.from({ length: trace.words + 1 }, (_, position) => passed(position)),
    sentences: timeline.sentences.map(([start]) => passed(start)), span: passed(trace.span.start), label: intro ? ramp(local, 0.5, 0.4) : 1, heading: intro ? ramp(local, 0.1, 0.4) : 1 };
  const rulerAlpha = intro ? ease(ramp(local, 0.05, 0.2)) : 1;
  const spanState = stage >= 2 ? 'whole' : 'plain';
  const spanPulse = beat.kind === 'span' ? ease(ramp(local, 0.1, 0.6)) : (stage > 2 ? 1 : 0);
  const spanDrop = beat.kind === 'span' ? { close: ramp(local, 0.1, 0.4), fall: ramp(local, 0.6, 0.8), gone: ramp(local, 2.3, 0.4) } : null;
  // The storage line drops in as the last of the shared blocks lands on it.
  const landed = TOKEN_AT + (trace.chunks.length - 2) * TOKEN_EACH + TOKEN_FLY;
  const storageAlpha = beat.kind === 'storage' ? ease(ramp(local, landed, 0.5)) : (stage > 3 ? 1 : 0);
  const tokens = beat.kind === 'storage'
    ? bars.map((bar, row) => ({ id: bar.id, row, overlap: bar.overlap })).filter((token) => token.overlap)
      .map((token, i) => ({ ...token, p: ramp(local, TOKEN_AT + i * TOKEN_EACH, TOKEN_FLY) })).filter((token) => token.p > 0 && token.p < 1)
    : [];
  const shippedAlpha = beat.kind === 'shipped' ? ease(ramp(local, 0.1, 0.7)) : (intro && local >= INTRO_LATE_AT ? ease(ramp(local, INTRO_LATE_AT, 0.6)) : 0);
  let shippedDraw = null;  // the boundaries drawn down through the rows one after another, then the label
  if (beat.kind === 'shipped' || (intro && local >= INTRO_LATE_AT)) {
    const base = beat.kind === 'shipped' ? 0.1 : INTRO_LATE_AT;
    shippedDraw = { lines: trace.no_overlap.chunks.slice(1).map((_, k) => ramp(local, base + k * LINE_EACH, LINE_FOR)), label: ramp(local, base + 0.5, 0.5) };
  }
  const shippedRing = beat.kind === 'shipped' ? { close: ramp(local, 0.9, 0.5), gone: ramp(local, 2.8, 0.4) } : null;
  const stride = beat.kind === 'outro'
    ? { q: [0, 1, 2, 3].reduce((sum, k) => sum + ease(ramp(local, STRIDE_AT + k * STRIDE_EACH, STRIDE_EACH)), 0), appear: ramp(local, 0.05, 0.15), gone: ramp(local, 1.5, 0.3) }
    : null;
  let practice = null;
  if (stage >= 6) {
    const phase = beat.kind === 'practice-intro' ? 1 : 2;
    const expandAlpha = beat.kind === 'practice' ? ease(ramp(local, 0.2, 0.9)) : (stage > 7 ? 1 : 0);
    practice = { alpha: beat.kind === 'practice-intro' ? ease(ramp(local, 0.1, 0.6)) : 1, phase, expandAlpha, close: beat.kind === 'practice-intro' ? ramp(local, 0.1, 0.6) : 1,
      hit: trace.practice.hit, alone: trace.practice.alone, expanded: trace.practice.expanded, sentence: trace.practice.sentence };
  }
  const caption = intro && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  return { t, beatIndex, beat: beat.kind, caption, bars, placed, stored, rulerAlpha, ruler, sentences: timeline.sentences, spanState, spanPulse, spanDrop, storageAlpha, tokens,
    shippedAlpha, shippedDraw, shippedRing, stride, practice, finished: t >= timeline.duration };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', PANEL = '#1e2740', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e06767';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, panel: PANEL, line: LINE, bg: BG, blue: BLUE, green: GREEN, amber: AMBER, red: RED };
export const RX0 = 70, RX1 = 870, RY = 112;          // the word ruler
export const ROW0 = 176, ROW_H = 44, BAR_H = 22;     // the chunk rows
export const SENTENCES = [[0, 13, 'S1'], [13, 20, 'S2'], [20, 32, 'S3'], [32, 39, 'S4']];   // the lesson's own, as sentencesOf finds them
export const STORAGE_X = RX0 + 300, FOOT_Y = H - 22;
export const xAt = (trace, position) => RX0 + (position / trace.words) * (RX1 - RX0);
export const rowY = (index) => ROW0 + index * ROW_H;
export const labelInside = (trace, bar) => xAt(trace, bar.end) + 70 > W;

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, Math.max(0, w), h, r);
  else ctx.rect(x, y, Math.max(0, w), h);
}

// A ring that closes in on a box from CLOSE_IN outside it, and leaves as `gone` goes to 1.
function ring(ctx, x, y, w, h, color, close, gone) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  rounded(ctx, x - out, y - out, w + 2 * out, h + 2 * out, 4 + out); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

// The amber hatch over the words a chunk shares with the one before, with its top at y.
function hatch(ctx, x0, x1, y) {
  ctx.save();
  ctx.beginPath();
  rounded(ctx, x0 + 1, y, x1 - x0 - 2, BAR_H, 4);
  ctx.clip();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  for (let x = x0 - BAR_H; x < x1 + BAR_H; x += 7) {
    ctx.beginPath(); ctx.moveTo(x, y + BAR_H); ctx.lineTo(x + BAR_H, y); ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 1;
}

export function drawScene(ctx, scene, trace) {
  const xOf = (position) => xAt(trace, position);
  const { ruler } = scene;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `13px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.fillText(`sliding windows: ${trace.window} words, overlap ${trace.overlap}, stride ${trace.stride}, one document of ${trace.words} words`, 28, 36);

  // The ruler of word positions, drawn out from word 0: each tick shows as the line passes it, and each number drops
  // in; the document's sentences grow above it from their first words.
  ctx.globalAlpha = scene.rulerAlpha;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(RX0, RY); ctx.lineTo(lerp(RX0, RX1, ruler.reach), RY); ctx.stroke();
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'center';
  for (let position = 0; position <= trace.words; position += 1) {
    if (position / trace.words > ruler.reach + 1e-9) break;
    const x = xOf(position);
    ctx.beginPath(); ctx.moveTo(x, RY); ctx.lineTo(x, RY + (position % 4 === 0 ? 7 : 3)); ctx.stroke();
    const d = ease(ruler.passed[position]);
    if ((position % 4 === 0 || position === trace.words) && d > 0) {
      ctx.globalAlpha = scene.rulerAlpha * d;
      ctx.fillText(String(position), x, RY + 20 - DROP * (1 - d));
      ctx.globalAlpha = scene.rulerAlpha;
    }
  }
  const label = ease(ruler.label);
  ctx.globalAlpha = scene.rulerAlpha * label;
  ctx.fillText('word position', (RX0 + RX1) / 2, RY + 36 - DROP * (1 - label));
  scene.sentences.forEach(([start, end, name], k) => {
    const g = ease(ruler.sentences[k]);
    if (g <= 0) return;
    const x0 = xOf(start) + 1;
    const x1 = xOf(end) - 1;
    ctx.globalAlpha = scene.rulerAlpha;
    ctx.fillStyle = PANEL;
    rounded(ctx, x0, RY - 30, (x1 - x0) * g, 16, 3); ctx.fill();
    ctx.globalAlpha = scene.rulerAlpha * g;
    ctx.fillStyle = DIM;
    ctx.fillText(name, (x0 + x1) / 2, RY - 18 - DROP * (1 - g));
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  const heading = ease(ruler.heading);
  ctx.globalAlpha = scene.rulerAlpha * heading;
  ctx.fillText('sentences', RX0 - 42, RY - 18 - DROP * (1 - heading));
  // The instruction span under the ruler, growing from its first word: green once a chunk is shown to hold it whole.
  const span = trace.span;
  const grown = ease(ruler.span);
  if (grown > 0) {
    ctx.fillStyle = scene.spanState === 'whole' ? GREEN : AMBER;
    ctx.globalAlpha = scene.rulerAlpha * (0.55 + 0.45 * scene.spanPulse);
    rounded(ctx, xOf(span.start) + 1, RY - 7, (xOf(span.end) - xOf(span.start) - 2) * grown, 6, 2); ctx.fill();
    ctx.globalAlpha = scene.rulerAlpha * grown;
    ctx.font = `10px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = scene.spanState === 'whole' ? GREEN : AMBER;
    ctx.fillText(`instruction ${span.start} to ${span.end - 1}`, (xOf(span.start) + xOf(span.end)) / 2, RY + 50 - DROP * (1 - grown));
  }
  ctx.globalAlpha = 1;

  // The chunk rows: one bar per window, the overlap with the previous chunk hatched in amber.
  scene.bars.forEach((bar, index) => {
    const y = rowY(index);
    ctx.font = `11px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = bar.progress > 0 ? (bar.current ? INK : DIM) : LINE;
    ctx.fillText(bar.id, RX0 - 12, y + BAR_H / 2 + 4);
    if (bar.progress <= 0) return;
    const x0 = xOf(bar.start);
    const x1 = lerp(x0, xOf(bar.end), bar.progress);
    ctx.fillStyle = BLUE;
    ctx.globalAlpha = bar.current ? 0.95 : 0.7;
    rounded(ctx, x0 + 1, y, x1 - x0 - 2, BAR_H, 4); ctx.fill();
    ctx.globalAlpha = 1;
    if (bar.overlap && bar.copy > 0) {
      // The shared words slide, hatched, straight down out of the chunk before and rest in this row.
      const ox0 = xOf(bar.overlap.start);
      const ox1 = xOf(bar.overlap.end);
      const hy = lerp(rowY(index - 1), y, ease(bar.copy));
      hatch(ctx, ox0, ox1, hy);
      if (bar.copy < 1) {
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 1.5;
        rounded(ctx, ox0 + 1, hy, ox1 - ox0 - 2, BAR_H, 4); ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    ctx.font = `10px ${MONO}`;
    if (labelInside(trace, bar)) {
      // The last window ends at the canvas edge: its label sits inside the bar, dropping in once the bar is complete.
      const d = ease(bar.labelIn);
      if (d > 0) {
        ctx.globalAlpha = d;
        ctx.fillStyle = BG;
        ctx.textAlign = 'right';
        ctx.fillText(`${bar.start} to ${bar.end - 1}`, xOf(bar.end) - 8, y + BAR_H / 2 + 4 - DROP * (1 - d));
        ctx.globalAlpha = 1;
      }
    } else {
      // The positions ride the growing end, counting the last word the window has reached.
      const reached = Math.max(bar.start, Math.ceil(bar.start + bar.progress * (bar.end - bar.start) - 1e-9) - 1);
      ctx.globalAlpha = clamp01(bar.progress * 4);
      ctx.fillStyle = DIM;
      ctx.textAlign = 'left';
      ctx.fillText(`${bar.start} to ${reached}`, x1 + 8, y + BAR_H / 2 + 4);
      ctx.globalAlpha = 1;
    }
  });
  // The instruction, ringed in green on the ruler, drops into the chunk that holds it whole, and leaves.
  if (scene.spanDrop && scene.spanDrop.close > 0 && scene.spanDrop.gone < 1) {
    const { close, fall, gone } = scene.spanDrop;
    const out = CLOSE_IN * (1 - ease(close));
    const q = ease(fall);
    const row = Number(span.whole_in[0].slice(1)) - 1;
    const top = lerp(RY - 10, rowY(row) - 3, q);
    const h = lerp(12, BAR_H + 6, q);
    ctx.globalAlpha = 1 - gone;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5;
    rounded(ctx, xOf(span.start) - 2 - out, top - out, xOf(span.end) - xOf(span.start) + 4 + 2 * out, h + 2 * out, 4 + out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  // The outro's cursor, stepping from each window's start to the next, stride words on.
  if (scene.stride && scene.stride.gone < 1) {
    const { q, appear, gone } = scene.stride;
    const k = Math.min(Math.floor(q), trace.chunks.length - 2);
    const f = q - k;
    const x = lerp(xOf(trace.chunks[k].start), xOf(trace.chunks[k + 1].start), f);
    const y = lerp(rowY(k), rowY(k + 1), f);
    ctx.globalAlpha = appear * (1 - gone);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + BAR_H + 4); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  // The practice: the hit, the sentence, and the expansion across three rows; the outlines close in, and the green
  // frame grows from the hit out to its neighbours.
  if (scene.practice) {
    const p = scene.practice;
    const out = CLOSE_IN * (1 - ease(p.close));
    const fall = DROP * (1 - ease(p.close));
    ctx.globalAlpha = p.alpha;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    const sy = RY - 7;
    ctx.strokeRect(xOf(p.sentence.start) + 1 - out, sy - 3 - out, xOf(p.sentence.end) - xOf(p.sentence.start) - 2 + 2 * out, 12 + 2 * out);
    ctx.setLineDash([]);
    ctx.font = `10px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.fillText(`sentence ${p.sentence.start} to ${p.sentence.end - 1}`, (xOf(p.sentence.start) + xOf(p.sentence.end)) / 2, RY + 62 - fall);
    const hitIndex = Number(p.hit.slice(1)) - 1;
    const hy = rowY(hitIndex);
    ctx.strokeStyle = INK;
    ctx.strokeRect(xOf(p.alone.start) - out, hy - 2 - out, xOf(p.alone.end) - xOf(p.alone.start) + 2 * out, BAR_H + 4 + 2 * out);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.fillText(`hit ${p.hit}`, xOf(p.alone.end) + 64, hy + BAR_H / 2 + 4 - fall);   // a space clear of the hit's positions
    if (p.expandAlpha > 0) {
      const g = p.expandAlpha;
      const firstRow = Number(p.expanded.ids[0].slice(1)) - 1;
      const lastRow = Number(p.expanded.ids[p.expanded.ids.length - 1].slice(1)) - 1;
      const x0 = lerp(xOf(p.alone.start), xOf(p.expanded.start), g) - 2;
      const x1 = lerp(xOf(p.alone.end), xOf(p.expanded.end), g) + 2;
      const top = lerp(rowY(hitIndex), rowY(firstRow), g) - 6;
      const bottom = lerp(rowY(hitIndex), rowY(lastRow), g) + BAR_H + 6;
      ctx.fillStyle = GREEN;
      ctx.globalAlpha = p.alpha * g * 0.16;
      rounded(ctx, x0, top, x1 - x0, bottom - top, 6); ctx.fill();
      ctx.globalAlpha = p.alpha * g;
      ctx.strokeStyle = GREEN;
      rounded(ctx, x0, top, x1 - x0, bottom - top, 6); ctx.stroke();
      ctx.fillStyle = GREEN;
      ctx.textAlign = 'left';
      ctx.fillText(`expanded ${p.expanded.ids.join(', ')}: words ${p.expanded.start} to ${p.expanded.end - 1}`, x0 + 8, bottom + 14);
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }
  // What shipped: the no-overlap boundaries as red dashed lines drawn down through the rows.
  if (scene.shippedAlpha > 0 && scene.shippedDraw) {
    const top = RY - 36;
    const bottom = ROW0 + trace.chunks.length * ROW_H;
    ctx.globalAlpha = scene.shippedAlpha;
    ctx.strokeStyle = RED;
    ctx.setLineDash([5, 4]);
    trace.no_overlap.chunks.slice(1).forEach((chunk, k) => {
      const d = ease(scene.shippedDraw.lines[k]);
      if (d <= 0) return;
      const x = xOf(chunk.start);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, lerp(top, bottom, d)); ctx.stroke();
    });
    ctx.setLineDash([]);
    const d = ease(scene.shippedDraw.label);
    if (d > 0) {
      ctx.globalAlpha = scene.shippedAlpha * d;
      ctx.fillStyle = RED;
      ctx.font = `10px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(`no-overlap boundary at ${trace.no_overlap.boundary} cuts the instruction`, xOf(trace.no_overlap.boundary), bottom + 14 - DROP * (1 - d));
    }
    ctx.globalAlpha = 1;
  }
  if (scene.shippedRing) ring(ctx, xOf(span.start) - 2, RY - 10, xOf(span.end) - xOf(span.start) + 4, 12, RED, scene.shippedRing.close, scene.shippedRing.gone);
  // The storage beat: each overlap's re-stored words fly to the storage line, one block after another.
  for (const token of scene.tokens) {
    const q = ease(token.p);
    const ox0 = xOf(token.overlap.start);
    const ox1 = xOf(token.overlap.end);
    ctx.fillStyle = AMBER;
    ctx.fillRect(lerp(ox0 + 1, STORAGE_X - 14, q), lerp(rowY(token.row) + BAR_H / 2 - 3, FOOT_Y - 7, q), lerp(ox1 - ox0 - 2, 8, q), 6);
  }
  // The storage line.
  ctx.font = `11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText(`stored ${scene.stored} words so far in ${scene.placed} chunks`, RX0, FOOT_Y);
  if (scene.storageAlpha > 0) {
    ctx.globalAlpha = scene.storageAlpha;
    ctx.fillStyle = AMBER;
    ctx.fillText(`${trace.stored_words} stored for ${trace.words}: ${trace.factor.toFixed(2)}x the text to embed`, STORAGE_X, FOOT_Y - DROP * (1 - scene.storageAlpha));
    ctx.globalAlpha = 1;
  }
}
