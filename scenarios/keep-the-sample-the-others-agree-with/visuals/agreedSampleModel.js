// The lesson's animation, without a DOM: the same words, overlap, agreement,
// first, and agreed as solution.py (and the overlap of the practice answer,
// for which texts with different numbers do not agree), run on the same
// samples (python/fixtures/samples.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// words: the words of a text as a set, in small letters, without the signs at the end of a sentence.
export function words(text) {
  const out = new Set();
  for (const part of text.toLowerCase().split(/\s+/)) {
    const word = part.replace(/^[.,?!]+|[.,?!]+$/g, '');
    if (word) out.add(word);
  }
  return out;
}

// How many words both texts have, and how many words either has.
export function counts(one, other) {
  const mine = words(one);
  const theirs = words(other);
  let both = 0;
  for (const word of mine) if (theirs.has(word)) both += 1;
  return { both, either: mine.size + theirs.size - both };
}

// overlap: the words that both texts have, as a share of all words that either has.
export function overlap(one, other) {
  const { both, either } = counts(one, other);
  return either ? both / either : 0;
}

// numbers, from the practice file: the words of a text that are digits.
export const numbers = (text) => [...words(text)].filter((word) => /^[0-9]+$/.test(word)).sort();
// overlap, from the practice answer: two texts that state different numbers do not agree at all.
export const overlapWithNumbers = (one, other) => (numbers(one).join(' ') !== numbers(other).join(' ') ? 0 : overlap(one, other));

// agreement: for each sample, its mean overlap with the other samples.
export function agreement(samples, share = overlap) {
  return samples.map((sample, place) => {
    let total = 0;
    samples.forEach((other, there) => { if (there !== place) total += share(sample, other); });
    return samples.length > 1 ? total / (samples.length - 1) : 0;
  });
}

// first: what shipped, the first sample.
export const first = (samples) => samples[0];

// agreed: the sample that the others agree with most; of equal ones the earliest, so a later one has to be
// higher by more than a rounding error.
export function agreed(samples, share = overlap) {
  const scores = agreement(samples, share);
  let best = 0;
  scores.forEach((score, place) => { if (score > scores[best] + 1e-9) best = place; });
  return samples[best];
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const off = new Set(data.off);
  const rows = data.samples.map(([prompt, samples]) => {
    const scores = agreement(samples);
    const pairs = [];
    samples.forEach((sample, one) => samples.forEach((later, other) => { if (other > one) pairs.push({ one, other, ...counts(sample, later), overlap: six(overlap(sample, later)) }); }));
    return { prompt, samples: samples.map((text, place) => ({ text, agreement: six(scores[place]), off: off.has(text) })), pairs, first: samples.indexOf(first(samples)), agreed: samples.indexOf(agreed(samples)) };
  });
  const practiceOff = new Set(data.practice.off);
  const practice = data.practice.samples.map(([prompt, samples]) => ({ prompt, kept: samples.indexOf(agreed(samples, overlapWithNumbers)), shipped: samples.indexOf(agreed(samples)), off: samples.map((text) => practiceOff.has(text)) }));
  return { rows, prompts: rows.length, shipped: rows.filter((row) => row.samples[row.first].off).length, ruled: rows.filter((row) => row.samples[row.agreed].off).length,
    practice: { rows: practice, off: practice.filter((row) => row.off[row.kept]).length, shippedOff: practice.filter((row) => row.off[row.shipped]).length } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The samples, the first sample
// of each prompt, the overlaps of one prompt, the agreement of every sample,
// the sample that is kept, the two results, and the practice variation.
const DURATION = { samples: 4.6, first: 4.0, overlap: 4.8, agreement: 4.6, agreed: 4.4, totals: 4.2, practice: 4.4 };
const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const count = trace.prompts;
  const each = trace.rows[0].samples.length;
  const marked = trace.rows.reduce((total, row) => total + row.samples.filter((sample) => sample.off).length, 0);
  const shared = trace.rows[0].pairs.find((pair) => pair.both > 0);
  push('samples', `${count} prompts, and ${each} samples of the teacher for each. A person who read them marked ${marked} of the ${count * each} samples as off: they answer another question, or they refuse.`);
  push('first', `As shipped, the first sample of each prompt is kept as the target. For ${trace.shipped} of the ${count} prompts that is a sample that was marked as off.`);
  push('overlap', `The overlap of two samples is the share of their words that both have. The first sample of the first prompt shares no word with the other two, and those two share ${shared.both} of ${shared.either} words.`);
  push('agreement', `The agreement of a sample is the mean of its overlaps with the others. A sample that went off agrees with nobody here: ${two(0)}.`);
  push('agreed', `The sample with the highest agreement is kept, and of equal ones the earliest. Of the ${count} kept samples, ${trace.ruled} were marked as off.`);
  push('totals', `The same samples, two ways to choose: ${trace.shipped} of ${count} kept samples were marked as off as shipped, and ${trace.ruled} of ${count} by agreement.`);
  push('practice', `Practice variation: a sample with a wrong number shares nearly all its words with the others. When texts with different numbers do not agree, ${trace.practice.off} of ${trace.practice.rows.length} kept samples were marked as off, and not ${trace.practice.shippedOff}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
// The texts of the panel and of the results, which the rings measure too.
export const pairText = (pair) => `samples ${pair.one + 1} and ${pair.other + 1}: ${pair.both} of ${pair.either} words, ${two(pair.overlap)}`;
export function meanText(top) {
  const mine = top.pairs.filter((pair) => pair.one === top.agreed || pair.other === top.agreed);
  return `sample ${top.agreed + 1}: (${mine.map((pair) => two(pair.overlap)).join(' + ')}) / ${mine.length} = ${two(top.samples[top.agreed].agreement)}`;
}
export const results = (trace) => [`as shipped, the first sample: ${trace.shipped} of ${trace.prompts} kept samples were marked as off`, `by agreement: ${trace.ruled} of ${trace.prompts} kept samples were marked as off`,
  `practice: texts with different numbers do not agree: ${trace.practice.off} of ${trace.practice.rows.length} kept samples were marked as off, and not ${trace.practice.shippedOff}`];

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
  const total = trace.rows.reduce((sum, row) => sum + row.samples.length, 0);
  // Rings close, at 0.6 em a character: violet on each sample that a person marked as off once every line has come; red on
  // the first sample of a prompt that was marked as off, and green on the sample that is kept, as the square of the prompt
  // has come; white on the pair of the first prompt that shares words once every overlap has come; violet on the agreement
  // of each marked sample once the bars have grown, and white on the mean; and on each result once it has come.
  const [rings, ring] = ringsFor(beat.kind, local), count = trace.prompts, top = trace.rows[0];
  const around = (x, y, text, size = 10.5) => ({ box: [x - 3, y - size - 0.5, 0.6 * size * text.length + 6, size + 3.5] });
  trace.rows.forEach((row, block) => {
    const came = 0.5 + 2.0 * (block + 1) / count, text = (place) => row.samples[place].text;
    row.samples.forEach((sample, place) => sample.off && (ring(around(X_TEXT, lineY(block, place), sample.text), VIOLET, 'samples', 3.7), ring(around(X_SCORE, lineY(block, place), two(sample.agreement), 9.5), VIOLET, 'agreement', 2.6)));
    if (row.samples[row.first].off) ring(around(X_TEXT, lineY(block, row.first), text(row.first)), RED, 'first', came);
    ring(around(X_TEXT, lineY(block, row.agreed), text(row.agreed)), GREEN, 'agreed', came);
  });
  const shared = top.pairs.findIndex((pair) => pair.both > 0);
  if (shared >= 0) ring(around(X_PANEL, lineY(0, shared), pairText(top.pairs[shared]), 9.5), INK, 'overlap', 3.2);
  ring(around(X_PANEL, promptY(1), meanText(top), 9.5), INK, 'agreement', 3.4);
  results(trace).forEach((text, index) => ring(around(X_NAME, 386 + 18 * index, text), [RED, GREEN, AMBER][index], index < 2 ? 'totals' : 'practice', [1.0, 1.9, 1.1][index]));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many samples are shown so far, counted through the prompts in order.
    lines: state('samples', 0.4, 3.2) * total,
    // How many prompts have the mark of the sample that shipped, and of the sample that is kept by agreement.
    firstMarks: state('first', 0.5, 2.0) * trace.prompts,
    pairs: state('overlap', 0.5, 2.4) * trace.rows[0].pairs.length,
    // How far the bars have grown, from nothing to the agreement of each sample.
    bars: state('agreement', 0.4, 2.0),
    mean: state('agreement', 2.8, 0.5),
    agreedMarks: state('agreed', 0.5, 2.0) * trace.prompts,
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: the rings. Every other motion follows the parts of the picture at rest.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_FIRST = 28, X_AGREED = 42, X_BAR = 62, BAR_W = 100, BAR_H = 6, X_SCORE = 170, X_TEXT = 210, X_PANEL = 610, DOT = 8;
export const BLOCK_TOP = 72, BLOCK = 70, LINE = 16;
export const promptY = (block) => BLOCK_TOP + block * BLOCK + 10;
export const lineY = (block, place) => BLOCK_TOP + block * BLOCK + 26 + place * LINE;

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
  // In motion a text, a line, or a square that fades in rises into its place as it does.
  const m = scene.motion, rise = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + rise(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const square = (alpha, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y - DOT + rise(alpha), DOT, DOT);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  label(ctx, 'four prompts, three samples of the teacher for each: which sample becomes the target', X_NAME, 30, INK, 13);
  label(ctx, 'the bar of a sample is its agreement: the mean share of words that it has in common with the other two', X_NAME, 50, DIM);

  let shown = 0;
  trace.rows.forEach((row, block) => {
    row.samples.forEach((sample, place) => {
      const appear = clamp01(scene.lines - shown);
      shown += 1;
      if (appear <= 0) return;
      const y = lineY(block, place), dy = rise(appear);
      ctx.globalAlpha = appear;
      if (place === 0) label(ctx, row.prompt, X_NAME, promptY(block) + dy, DIM);
      // The text of the sample; violet when a person marked it as off.
      label(ctx, sample.text, X_TEXT, y + dy, sample.off ? VIOLET : INK);
      // The bar: a track from no agreement to full agreement, and the agreement of this sample on it. In motion the bars grow
      // with the ease of their step.
      ctx.fillStyle = BAND;
      ctx.fillRect(X_BAR, y - 7 + dy, BAR_W, BAR_H);
      ctx.globalAlpha = 1;
      if (scene.bars > 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(X_BAR, y - 7, BAR_W * sample.agreement * (m ? ease(scene.bars) : scene.bars), BAR_H);
        say(scene.bars, two(sample.agreement), X_SCORE, y, DIM, 9.5);
      }
    });
    // The sample that shipped, and the sample that is kept by agreement.
    square(clamp01(scene.firstMarks - block), X_FIRST, lineY(block, row.first), RED);
    square(clamp01(scene.agreedMarks - block), X_AGREED, lineY(block, row.agreed), GREEN);
  });

  // The overlaps of the first prompt, pair by pair, and the mean that makes the agreement of the kept sample.
  const top = trace.rows[0];
  say(clamp01(scene.pairs), 'the overlaps of the first prompt', X_PANEL, promptY(0), DIM, 9.5);
  top.pairs.forEach((pair, index) => {
    say(clamp01(scene.pairs - index), pairText(pair), X_PANEL, lineY(0, index), INK, 9.5);
  });
  say(scene.mean, meanText(top), X_PANEL, promptY(1), INK, 9.5);

  const [shipped, rule, practice] = results(trace);
  say(scene.shippedLine, shipped, X_NAME, 386, RED);
  say(scene.ruleLine, rule, X_NAME, 404, GREEN);
  say(scene.practiceLine, practice, X_NAME, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (each) => each.box);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = RED; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'kept as shipped, the first sample', x + 16, 451);
  x += 272;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'kept by agreement', x + 16, 451);
  x += 170;
  label(ctx, 'a sample that a person marked as off', x, 451, VIOLET);
  ctx.globalAlpha = 1;
}
