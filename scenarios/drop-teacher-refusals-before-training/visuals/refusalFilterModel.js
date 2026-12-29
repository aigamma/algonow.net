// The lesson's animation, without a DOM: the same is_refusal, reason, split,
// and by_phrase as solution.py (and the reason of the practice answer), run on
// the same pairs (python/fixtures/pairs.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// reason: the refusal phrase that a target begins with, or null; capitals and spaces in front do not hide a phrase.
export function reason(text, phrases) {
  const start = text.trim().toLowerCase();
  return phrases.find((phrase) => start.startsWith(phrase)) ?? null;
}

// is_refusal: whether a target begins with one of the refusal phrases.
export const isRefusal = (text, phrases) => reason(text, phrases) !== null;

// split: the pairs to train on, and the pairs that are dropped, each in the order of the file.
export function split(pairs, phrases, find = reason) {
  const kept = [];
  const dropped = [];
  for (const pair of pairs) (find(pair[1], phrases) === null ? kept : dropped).push(pair);
  return [kept, dropped];
}

// by_phrase: how many of these targets begin with each refusal phrase, in the order in which the phrases first occur.
export function byPhrase(pairs, phrases) {
  const counts = new Map();
  for (const [, target] of pairs) {
    const phrase = reason(target, phrases);
    if (phrase !== null) counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  }
  return [...counts.entries()];
}

// reason, from the practice answer: the refusal phrase that a sentence of the target begins with, or null. A sentence
// ends with a full stop, an exclamation mark, or a question mark, followed by a space.
export function reasonInAnySentence(text, phrases) {
  for (const sentence of text.replaceAll('! ', '. ').replaceAll('? ', '. ').split('. ')) {
    const found = reason(sentence, phrases);
    if (found !== null) return found;
  }
  return null;
}

export function buildTrace(data) {
  const { refusals, pairs, practicePairs } = data;
  const [kept, dropped] = split(pairs, refusals);
  const [again, gone] = split(practicePairs, refusals, reasonInAnySentence);
  return { phrases: refusals, targets: pairs.map(([, target]) => ({ text: target.trim(), refusal: isRefusal(target, refusals), phrase: reason(target, refusals) })),
    shipped: { train: pairs.length, refusals: dropped.length }, rule: { train: kept.length, dropped: dropped.length }, byPhrase: byPhrase(dropped, refusals),
    practice: { targets: practicePairs.length, train: again.length, dropped: gone.map((pair) => practicePairs.indexOf(pair) + 1), late: practicePairs[10][1], mention: practicePairs[11][1] } };
}

// ------------------------------------------------------------- what is drawn

// The number of letters at the start of a text that are also the start of a phrase, whatever their capitals.
export function shared(text, phrases) {
  const start = text.trim().toLowerCase();
  return Math.max(...phrases.map((phrase) => { let length = 0; while (length < phrase.length && length < start.length && start[length] === phrase[length]) length += 1; return length; }));
}
// The numbers of the targets with a refusal phrase at the start, and of the targets that begin almost like one: they
// share at least five letters with a phrase and are kept.
export const refusalsOf = (trace) => trace.targets.flatMap((target, index) => (target.refusal ? [index + 1] : []));
export const nearOf = (trace) => trace.targets.flatMap((target, index) => (!target.refusal && shared(target.text, trace.phrases) >= 5 ? [index + 1] : []));
// "7", "7 and 2", "7, 2, and 10".
export const listOf = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`);

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The targets, what shipped,
// the phrases, the check of each target, the two that only begin like a
// refusal, the result, and the practice variation.
const DURATION = { targets: 4.4, shipped: 4.0, phrases: 4.0, check: 5.0, near: 4.4, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  push('targets', `${trace.targets.length} outputs of the teacher, each one the target for a prompt. ${trace.shipped.refusals} of them refuse an ordinary request.`);
  push('shipped', `As shipped, every output went into the training set: ${trace.shipped.train} targets, and ${trace.shipped.refusals} of them teach the student to refuse.`);
  push('phrases', `The rule has a list of ${trace.phrases.length} phrases that a refusal begins with, in small letters.`);
  push('check', `Each target is checked at its start, whatever its capitals and the spaces in front: the targets ${listOf(refusalsOf(trace))} begin with a phrase, and are dropped.`);
  push('near', `The targets ${listOf(nearOf(trace))} begin almost like a refusal, and are answers. The whole phrase has to be there, so they are kept.`);
  push('totals', `By the rule the student is trained on ${trace.rule.train} targets, and the ${trace.rule.dropped} that are dropped are counted under the phrase they began with.`);
  push('practice', `Practice variation: a refusal after a polite first sentence. A phrase at the start of any sentence counts, and ${trace.practice.train} of ${trace.practice.targets} targets are left.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops (or a line of text rises) into its place, and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring.
const RING_CLOSE = 0.3, RING_FADE = 0.4;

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
  const count = trace.targets.length;

  // The motion, all of it on the way to the picture that the fields below describe: a row drops into its place as it
  // fades in, and so does each mark of what shipped and each decision of the rule; the list of phrases and each line
  // of the results rise in as they fade in; the line under the letters that a target shares with a phrase grows from
  // its left; and rings close on the parts that make the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text, `pad` px out, after the text before it; each ring is measured where it is drawn.
  const part = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  // As shipped: the whole column of the rows it trains on, once the last is in.
  if (count) ringOn({ kind: 'column', x: X_SHIPPED, from: 0, to: count - 1, text: 'trained on' }, RED, 'shipped', 3.0, 3.5);
  // The phrases of the rule, one after another.
  const gap = Math.min(0.4, 1.6 / Math.max(1, trace.phrases.length));
  trace.phrases.forEach((phrase, k) => ringOn(part(X_NAME, PHRASES_Y, `a refusal begins with:  ${trace.phrases.slice(0, k).map((one) => `${one}  |  `).join('')}`, phrase, 2), RED, 'phrases',
    1.4 + gap * k, 1.9 + gap * k));
  // The check: as each refusal is checked, its opening words and its decision.
  for (const number of refusalsOf(trace)) {
    const target = trace.targets[number - 1], from = 0.5 + 3.6 * number / count;
    ringOn(part(X_TEXT, rowY(number - 1), '', target.text.slice(0, target.phrase.length), 2), RED, 'check', from, from + 0.4);
    ringOn(part(X_RULE, rowY(number - 1), '', 'dropped', 2), RED, 'check', from, from + 0.4);
  }
  // The targets that only begin like a refusal, one after another: the letters they share with a phrase, and their decision.
  const near = nearOf(trace), apart = Math.min(0.7, 2.0 / Math.max(1, near.length));
  near.forEach((number, k) => {
    const target = trace.targets[number - 1], from = 1.3 + apart * k;
    ringOn(part(X_TEXT, rowY(number - 1), '', target.text.slice(0, shared(target.text, trace.phrases)).trimEnd(), 2), INK, 'near', from, from + 0.6);
    ringOn(part(X_RULE, rowY(number - 1), '', 'kept', 2), GREEN, 'near', from, from + 0.6);
  });
  // The results: the refusals that shipped trains on, and what the rule trains on; and in the practice, the rule and
  // what it drops.
  ringOn(part(X_NAME, 368, `as shipped: ${trace.shipped.train} targets to train on, `, `${trace.shipped.refusals} of them refusals`, 2), RED, 'totals', 1.05, 1.65);
  ringOn(part(X_NAME, 386, 'by the rule: ', `${trace.rule.train} targets to train on`, 2), GREEN, 'totals', 2.0, 2.6);
  ringOn(part(X_NAME, 404, 'practice: ', 'a phrase at the start of any sentence counts', 2), AMBER, 'practice', 1.3, 1.9);
  ringOn(part(X_NAME, 404, 'practice: a phrase at the start of any sentence counts; ', `${trace.practice.dropped.length} of ${trace.practice.targets} targets are dropped`, 2), AMBER, 'practice', 2.1, 2.7);
  const motion = { rings,
    rows: trace.targets.map((target, index) => clamp01(state('targets', 0.4, 3.0) * count - index)),
    shipped: trace.targets.map((target, index) => clamp01(state('shipped', 0.5, 2.4) * count - index)),
    checked: trace.targets.map((target, index) => clamp01(state('check', 0.5, 3.6) * count - index)),
    underline: state('near', 0.5, 0.6),
    texts: { phrases: state('phrases', 0.5, 0.6), shippedLine: state('totals', 0.5, 0.5), ruleLine: state('totals', 1.4, 0.5), practiceLine: state('practice', 0.6, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // The targets that are shown so far, the ones that what shipped has taken, and the ones that the rule has checked.
    rows: state('targets', 0.4, 3.0) * count,
    shipped: state('shipped', 0.5, 2.4) * count,
    phrases: state('phrases', 0.5, 0.6),
    checked: state('check', 0.5, 3.6) * count,
    near: state('near', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_NUM = 44, X_TEXT = 56, X_SHIPPED = 660, X_RULE = 770, ROW_TOP = 98, ROW = 23, CHAR = 6.3, PHRASES_Y = 338;
export const rowY = (index) => ROW_TOP + index * ROW;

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

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], shipped: [], checked: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a column of rows, 4 px out; or a part of a line of text, from the left of its first sign to the
// right of its last, `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'column') return [ring.x - 4, rowY(ring.from) - 11, widthOf(ctx, ring.text) + 8, rowY(ring.to) - rowY(ring.from) + 15];
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion || REST;
  // A line of text rises into its place as it fades in.
  const rise = (key) => away(got(m.texts, key));
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const near = nearOf(trace);
  label(ctx, 'ten outputs of the teacher: what shipped trains on, and what the rule drops', X_NAME, 30, INK, 13);
  label(ctx, 'a row is one target; the opening words in red are a refusal phrase', X_NAME, 50, DIM);
  label(ctx, 'the output of the teacher', X_TEXT, 76, DIM, 9.5);
  label(ctx, 'as shipped', X_SHIPPED, 76, scene.shipped > 0 ? RED : DIM, 9.5);
  label(ctx, 'by the rule', X_RULE, 76, scene.checked > 0 ? GREEN : DIM, 9.5);

  trace.targets.forEach((target, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const y = rowY(index);
    // The row drops into its place as it fades in.
    const at = y - away(got(m.rows, index));
    const checked = clamp01(scene.checked - index);
    // Once the rule has checked a target that begins with a phrase, those opening words are red.
    const opening = target.refusal && checked > 0 ? target.text.slice(0, target.phrase.length) : '';
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NUM, at, DIM, 10.5, 'right');
    if (opening) label(ctx, opening, X_TEXT, at, RED);
    label(ctx, target.text.slice(opening.length), X_TEXT + (opening ? widthOf(ctx, opening) : 0), at, INK);
    ctx.globalAlpha = 1;
    // The mark of what shipped and the decision of the rule each drop in as they fade in.
    say(clamp01(scene.shipped - index), 'trained on', X_SHIPPED, y - away(got(m.shipped, index)), RED);
    say(checked, target.refusal ? 'dropped' : 'kept', X_RULE, y - away(got(m.checked, index)), target.refusal ? RED : GREEN);
    // A target that begins almost like a refusal: a line under the letters that it shares with a phrase, which grows
    // from its left.
    if (near.includes(index + 1) && scene.near > 0) {
      ctx.globalAlpha = scene.near;
      ctx.fillStyle = INK;
      const full = widthOf(ctx, target.text.slice(0, shared(target.text, trace.phrases)).trimEnd()), grown = got(m, 'underline');
      ctx.fillRect(X_TEXT, y + 3, grown === 1 ? full : full * ease(grown), 1);
      ctx.globalAlpha = 1;
    }
  });

  say(scene.phrases, `a refusal begins with:  ${trace.phrases.join('  |  ')}`, X_NAME, PHRASES_Y + rise('phrases'), DIM);

  say(scene.shippedLine, `as shipped: ${trace.shipped.train} targets to train on, ${trace.shipped.refusals} of them refusals`, X_NAME, 368 + rise('shippedLine'), RED);
  say(scene.ruleLine, `by the rule: ${trace.rule.train} targets to train on, ${trace.rule.dropped} dropped and counted under the phrase that each began with`, X_NAME, 386 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, `practice: a phrase at the start of any sentence counts; ${trace.practice.dropped.length} of ${trace.practice.targets} targets are dropped, and ${trace.practice.train} are left`, X_NAME, 404 + rise('practiceLine'), AMBER);

  // The key.
  let x = X_NAME;
  label(ctx, 'As an AI', x, 449, RED);
  label(ctx, 'opening words that are a refusal phrase: the target is dropped', x + 62, 449);
  x += 480;
  label(ctx, "I can't", x, 449, INK);
  ctx.fillStyle = INK; ctx.fillRect(x, 452, widthOf(ctx, "I can't"), 1);
  label(ctx, 'only begins like a phrase: kept', x + 56, 449);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const box = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(box[0] - out, box[1] - out, box[2] + 2 * out, box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
