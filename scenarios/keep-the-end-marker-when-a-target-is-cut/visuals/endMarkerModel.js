// The lesson's animation, without a DOM: the same target_shipped, target, and
// ends as solution.py (and the target of the practice answer), run on the same
// replies (python/fixtures/replies.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const SENTENCE_ENDS = '.!?';
// The words of a reply: split at white space, with no empty word.
export const wordsOf = (reply) => reply.split(/\s+/).filter((word) => word !== '');

// target_shipped: what shipped, the end marker is added and then the target is cut.
export const targetShipped = (reply, limit, end) => [...wordsOf(reply), end].slice(0, Math.max(0, limit));

// target: cut first, then end, at most limit - 1 tokens of the reply and the marker after them.
export function target(reply, limit, end) {
  if (limit < 1) throw new RangeError(`a target needs room for the end marker; got a limit of ${limit}`);
  return [...wordsOf(reply).slice(0, limit - 1), end];
}

// ends: whether a target ends with the end marker.
export const ends = (tokens, end) => tokens.length > 0 && tokens[tokens.length - 1] === end;
// endsSentence: whether a word ends a sentence.
export const endsSentence = (word) => SENTENCE_ENDS.includes(word[word.length - 1]);

// sentenceCut: the practice variation, a reply that has to be cut is cut at the end of the last sentence that fits.
export function sentenceCut(reply, limit, end) {
  const words = wordsOf(reply);
  const tokens = target(reply, limit, end);
  if (words.length <= tokens.length - 1) return tokens;
  let last = tokens.length - 1;
  while (last > 0 && !endsSentence(tokens[last - 1])) last -= 1;
  return last > 0 ? [...tokens.slice(0, last), end] : tokens;
}

export function buildTrace(data) {
  const { end, limit, replies } = data;
  const rows = replies.map((reply) => {
    const words = wordsOf(reply);
    return { words, shipped: targetShipped(reply, limit, end), fixed: target(reply, limit, end), cut: words.length > limit - 1, sentence: sentenceCut(reply, limit, end) };
  });
  const whole = (tokens) => tokens.length > 1 && endsSentence(tokens[tokens.length - 2]);
  return { end, limit, replies: rows,
    totals: { shipped: rows.filter((row) => ends(row.shipped, end)).length, fixed: rows.filter((row) => ends(row.fixed, end)).length, cut: rows.filter((row) => row.cut).length,
      wholeFixed: rows.filter((row) => whole(row.fixed)).length, wholeSentence: rows.filter((row) => whole(row.sentence)).length,
      keptFixed: rows.reduce((sum, row) => sum + row.fixed.length - 1, 0), keptSentence: rows.reduce((sum, row) => sum + row.sentence.length - 1, 0) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The replies with their marker,
// the cut as shipped, its count, the rule, its count, the totals, and the
// practice variation.
const DURATION = { intro: 4.2, shipped: 4.4, count: 4.0, rule: 4.6, ruleCount: 4.2, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.replies.length;
  const { totals, limit } = trace;
  push('intro', `${total} replies of the teacher, each with the end marker after its last word. A target has room for ${limit} tokens, and ${totals.cut} replies have more than ${limit - 1} words.`);
  push('shipped', `As shipped, the target is cut after the marker is added. Everything past the ${limit}th token is gone, and for the ${totals.cut} long replies that is the marker.`);
  push('count', `${totals.shipped} of ${total} targets end with the marker. The other ${total - totals.shipped} end with a word, so the student never sees a long reply end.`);
  push('rule', `Cut first, then end: at most ${limit - 1} words of the reply, and the marker after them. The marker always has its place.`);
  push('ruleCount', `Now ${totals.fixed} of ${total} targets end with the marker. ${totals.cut} of them are cut in the middle of a sentence.`);
  push('totals', `The same replies and the same room: ${totals.shipped} of ${total} targets with a marker as shipped, and ${totals.fixed} of ${total} when the cut comes first.`);
  push('practice', `Practice variation: cut at the end of the last sentence that fits. All ${totals.wholeSentence} targets then end a sentence, and ${totals.keptSentence} words are kept, not ${totals.keptFixed}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place from above (a label, a marker) or rises into it from below (a line
// of text), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring; the half second over which the tokens of a row come in, one after
// another, and the time each token takes.
const RING_CLOSE = 0.3, RING_FADE = 0.4, SWEEP = 0.5, TOKEN = 0.2;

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
  const rows = trace.replies.length;
  const rowsShipped = state('intro', 0.4, 2.4) * rows, cutShipped = state('shipped', 0.5, 1.2), notesShipped = state('shipped', 2.2, 0.5);
  const countShipped = state('count', 0.5, 0.5), rowsFixed = state('rule', 0.4, 2.4) * rows, countFixed = state('ruleCount', 0.5, 0.5);
  const shippedLine = state('totals', 0.5, 0.5), ruleLine = state('totals', 1.4, 0.5), practiceLine = state('practice', 0.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: the tokens of each row come in one
  // after another as the row comes, each word growing from its left and the marker dropping in last; the line of the
  // limit grows down the chart as shipped, and the cut takes the tokens past it row by row as it passes; the labels
  // drop in and the lines of text rise in; and rings close on what makes the point of a step, and fade once they have
  // made it.
  const { end, limit, totals } = trace;
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (!spec || beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A box `pad` px out; a token of a chart, 3 px out; a part of a text after the text before it, in its size; and a part
  // found where it stands in its text (none when the text does not hold it).
  const outside = (x, y, w, h, pad) => ({ kind: 'box', x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad });
  const token = (panel, index, place) => outside(boxX(place), rowY(panel, index), BOX_W, BOX_H, 3);
  const piece = (x, y, before, text, pad, size = 10.5) => ({ kind: 'part', x, y, before, text, pad, size });
  const found = (x, y, text, part, pad) => { const at = text.indexOf(part); return at < 0 ? null : piece(x, y, text.slice(0, at), part, pad); };
  const said = linesOf(trace);
  const long = trace.replies.map((row, index) => (row.cut ? index : -1)).filter((index) => index >= 0);
  // The replies, once they all stand: the number of words of each long one, one after another.
  long.forEach((index, k) => {
    const at = 3.2 + 0.2 * k / Math.max(1, long.length - 1);
    ringOn(piece(X_WORDS, rowY(0, index) + 10, '', `${trace.replies[index].words.length} words`, 2, 9), INK, 'intro', at, at + 0.35);
  });
  // The cut as shipped: the room, once the line stands; and, once the notes stand, the marker of each long reply that
  // the cut took away, with its note.
  ringOn(piece(boxX(limit) + 2, PANEL_TOP[0] + rows * ROW + 9, '', `room for ${limit}`, 2, 9), INK, 'shipped', 1.9, 2.25);
  long.forEach((index, k) => {
    const at = 2.8 + 0.5 * k / Math.max(1, long.length - 1);
    ringOn(token(0, index, trace.replies[index].words.length), RED, 'shipped', at, at + 0.35);
    ringOn(piece(X_NOTE, rowY(0, index) + 10, '', 'no marker', 2), RED, 'shipped', at, at + 0.35);
  });
  // Its count: the count, the markers that are kept, and the word that each other target ends with.
  ringOn(piece(X_COUNT[0], PANEL_TOP[0] - 10, '', said.countShipped, 2), RED, 'count', 1.2, 1.55);
  trace.replies.forEach((row, index) => { if (ends(row.shipped, end)) ringOn(token(0, index, row.words.length), GREEN, 'count', 1.9, 2.25); });
  long.forEach((index) => ringOn(token(0, index, limit - 1), RED, 'count', 2.8, 3.15));
  // The rule, once its rows stand: the marker of each long reply in the last place that has room, and the room.
  long.forEach((index) => ringOn(token(1, index, limit - 1), GREEN, 'rule', 3.3, 3.65));
  if (rows) ringOn(piece(boxX(limit) + 2, PANEL_TOP[1] + rows * ROW + 9, '', `room for ${limit}`, 2, 9), INK, 'rule', 3.3, 3.65);
  // Its count: the count, every marker, the replies that are cut, and the last word kept of each long reply that does
  // not end a sentence.
  ringOn(found(X_COUNT[1], PANEL_TOP[1] - 10, said.countFixed, `${totals.fixed} of ${rows} end with the marker`, 2), GREEN, 'ruleCount', 1.2, 1.55);
  trace.replies.forEach((row, index) => ringOn(token(1, index, row.fixed.length - 1), GREEN, 'ruleCount', 1.9, 2.25));
  ringOn(found(X_COUNT[1], PANEL_TOP[1] - 10, said.countFixed, `${totals.cut} are cut in a sentence`, 2), GREEN, 'ruleCount', 2.6, 2.95);
  long.forEach((index) => {
    const { fixed } = trace.replies[index];
    if (fixed.length > 1 && !endsSentence(fixed[fixed.length - 2])) ringOn(token(1, index, fixed.length - 2), INK, 'ruleCount', 3.3, 3.65);
  });
  // The totals and the practice: what each line says.
  ringOn(found(X_NAME, 402, said.shipped, `${totals.shipped} of ${rows} targets end with the marker`, 2), RED, 'totals', 2.2, 2.55);
  ringOn(found(X_NAME, 420, said.rule, `${totals.fixed} of ${rows} end with the marker`, 2), GREEN, 'totals', 2.9, 3.25);
  ringOn(found(X_NAME, 420, said.rule, `no target is longer than ${limit} tokens`, 2), GREEN, 'totals', 3.4, 3.75);
  ringOn(found(X_NAME, 438, said.practice, `all ${totals.wholeSentence} targets end one`, 2), AMBER, 'practice', 1.4, 1.75);
  ringOn(found(X_NAME, 438, said.practice, `${totals.keptSentence} words kept`, 2), AMBER, 'practice', 2.1, 2.45);
  ringOn(found(X_NAME, 438, said.practice, `not ${totals.keptFixed}`, 2), AMBER, 'practice', 2.8, 3.15);
  const each = (by, length) => Array.from({ length }, (_, k) => clamp01(by - k));
  // The tokens of a row in a step: its words in order and the marker last, over SWEEP seconds from when the row comes.
  const sweep = (kind, index, count) => Array.from({ length: count + 1 }, (_, place) => state(kind, 0.4 + 2.4 * index / rows + SWEEP * place / Math.max(1, count), TOKEN));
  // As the line of the limit grows down the chart as shipped, the cut takes a row while the end of the line passes it.
  const tip = PANEL_TOP[0] - 4 + (rows * ROW + 4) * ease(cutShipped);
  const motion = { rings, rows0: each(rowsShipped, rows), rows1: each(rowsFixed, rows),
    tokens0: trace.replies.map((row, index) => sweep('intro', index, row.words.length)), tokens1: trace.replies.map((row, index) => sweep('rule', index, row.words.length)),
    cut: trace.replies.map((row, index) => clamp01((tip - rowY(0, index)) / ROW)), lines: [cutShipped],
    texts: { notes: notesShipped, room0: cutShipped, countShipped, head1: clamp01(rowsFixed), countFixed, shippedLine, ruleLine, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    rowsShipped,
    // The cut as shipped: the line of the limit, and the tokens past it turning into outlines.
    cutShipped,
    notesShipped,
    countShipped,
    rowsFixed,
    countFixed,
    shippedLine,
    ruleLine,
    practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_WORDS = 50, X0 = 130, PITCH = 24, BOX_W = 20, BOX_H = 11, PANEL_TOP = [86, 246], ROW = 16, X_NOTE = 716, X_COUNT = [520, 250];
export const rowY = (panel, index) => PANEL_TOP[panel] + index * ROW;
export const boxX = (place) => X0 + place * PITCH;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One token: a filled box when it is in the target, and an outline when the cut has taken it away. A word that ends a
// sentence has a white edge on its right. A word that is coming in is `wide` px wide, and its edge stays at its right.
function box(ctx, x, y, kept, color, sentence, wide = BOX_W) {
  if (kept) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, wide, BOX_H);
    if (sentence) { ctx.fillStyle = INK; ctx.fillRect(x + Math.max(0, wide - 3), y, Math.min(3, wide), BOX_H); }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, wide - 1, BOX_H - 1);
  }
}

// The texts over the charts and under them.
export function linesOf(trace) {
  const { limit, totals } = trace, total = trace.replies.length;
  return { countShipped: `${totals.shipped} of ${total} end with the marker`,
    countFixed: `${totals.fixed} of ${total} end with the marker, and ${totals.cut} are cut in a sentence`,
    shipped: `as shipped: ${totals.shipped} of ${total} targets end with the marker; a reply of more than ${limit - 1} words loses it`,
    rule: `cut first, then end: ${totals.fixed} of ${total} end with the marker, and no target is longer than ${limit} tokens`,
    practice: `practice: cut at the end of a sentence, and all ${totals.wholeSentence} targets end one, with ${totals.keptSentence} words kept and not ${totals.keptFixed}` };
}
export const CHAR = 6.3;
// The width of a text in a size: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text, size = 10.5) => ctx.measureText(text)?.width ?? [...text].length * CHAR * size / 10.5;
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows0: [], rows1: [], tokens0: [], tokens1: [], cut: [], lines: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const tokenOf = (list, index, place) => (list[index] === undefined ? 1 : list[index][place]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is given, or a part of a text, from the left of its first sign to the right of its
// last, from its top to its foot; each `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  ctx.font = `${ring.size}px ${MONO}`;
  return [ring.x + widthOf(ctx, ring.before, ring.size) - ring.pad, ring.y - ring.size * 6 / 7 - ring.pad, widthOf(ctx, ring.text, ring.size) + 2 * ring.pad, ring.size * 22 / 21 + 2 * ring.pad];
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
  const m = scene.motion || REST;
  const off = (key) => away(got(m.texts, key));
  // How far the cut as shipped has taken a row: in motion, as the line passes it; at rest, as the cut has come.
  const cutOf = (index) => (m.cut[index] === undefined ? scene.cutShipped : m.cut[index]);
  const { trace } = scene;
  const { end, limit } = trace;
  const total = trace.replies.length;
  const said = linesOf(trace);
  label(ctx, 'eight replies of the teacher as targets: the end marker, and room for twelve tokens', X_NAME, 30, INK, 13);
  label(ctx, 'a box is a token, in the order of the reply; an outline is a token that the cut has taken away', X_NAME, 50, DIM);

  // As shipped: the words and the marker, and then the cut at the limit.
  label(ctx, 'as shipped: the marker is added, and then the target is cut', X_NAME, PANEL_TOP[0] - 10, RED);
  // The count drops in.
  say(scene.countShipped, said.countShipped, X_COUNT[0], PANEL_TOP[0] - 10 - off('countShipped'), RED);
  trace.replies.forEach((row, index) => {
    const appear = clamp01(scene.rowsShipped - index);
    if (appear <= 0) return;
    const y = rowY(0, index), lift = away(got(m.rows0, index)), cut = cutOf(index);
    // The number and the count of words drop in with the row.
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NAME, y + 10 - lift, DIM);
    label(ctx, `${row.words.length} words`, X_WORDS, y + 10 - lift, DIM, 9);
    [...row.words, end].forEach((token, place) => {
      // A word grows from its left as it fades in, and the marker drops into its place after the last word.
      const come = tokenOf(m.tokens0, index, place);
      if (come <= 0) return;
      const isEnd = place === row.words.length, past = place >= limit;
      const top = isEnd ? y - away(come) : y, wide = isEnd ? BOX_W : BOX_W * ease(come);
      ctx.globalAlpha = appear * come;
      if (!past) { box(ctx, boxX(place), top, true, isEnd ? GREEN : SLATE, !isEnd && endsSentence(token), wide); ctx.globalAlpha = appear; return; }
      // A token past the limit is whole before the cut, and an outline after it.
      if (cut < 1) { ctx.globalAlpha = appear * come * (1 - cut); box(ctx, boxX(place), top, true, isEnd ? GREEN : SLATE, !isEnd && endsSentence(token), wide); }
      if (cut > 0) { ctx.globalAlpha = cut; box(ctx, boxX(place), y, false, isEnd ? RED : DIM, false); }
      ctx.globalAlpha = appear;
    });
    ctx.globalAlpha = 1;
    if (!ends(row.shipped, end)) say(scene.notesShipped, 'no marker', X_NOTE, y + 10 - off('notes'), RED);
  });

  // The rule: at most limit - 1 words, and the marker after them. The heading drops in with the first row.
  if (scene.rowsFixed > 0) say(got(m.texts, 'head1'), 'cut first, then end', X_NAME, PANEL_TOP[1] - 10 - off('head1'), GREEN);
  say(scene.countFixed, said.countFixed, X_COUNT[1], PANEL_TOP[1] - 10 - off('countFixed'), GREEN);
  trace.replies.forEach((row, index) => {
    const appear = clamp01(scene.rowsFixed - index);
    if (appear <= 0) return;
    const y = rowY(1, index), lift = away(got(m.rows1, index));
    const kept = row.fixed.length - 1;
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NAME, y + 10 - lift, DIM);
    label(ctx, `${row.words.length} words`, X_WORDS, y + 10 - lift, DIM, 9);
    // The words come in order, a kept word growing from its left and a word that is cut as an outline, and then the
    // marker drops into the place after the last word that is kept.
    row.words.forEach((token, place) => {
      const come = tokenOf(m.tokens1, index, place);
      if (come <= 0) return;
      ctx.globalAlpha = appear * come;
      if (place < kept) box(ctx, boxX(place), y, true, SLATE, endsSentence(token), BOX_W * ease(come));
      else box(ctx, boxX(place + 1), y, false, DIM, false);
    });
    const come = tokenOf(m.tokens1, index, row.words.length);
    if (come > 0) { ctx.globalAlpha = appear * come; box(ctx, boxX(kept), y - away(come), true, GREEN, false); }
    ctx.globalAlpha = appear;
    if (row.cut) label(ctx, 'cut', X_NOTE, y + 10 - lift, DIM);
    ctx.globalAlpha = 1;
  });

  // The line of the limit, after the last token that has room. As shipped it grows down the chart with the cut, and
  // its label drops in.
  [[0, scene.cutShipped], [1, clamp01(scene.rowsFixed)]].forEach(([panel, alpha]) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.fillRect(boxX(limit) - 3, PANEL_TOP[panel] - 4, 1, (total * ROW + 4) * ease(got(m.lines, panel)));
    label(ctx, `room for ${limit}`, boxX(limit) + 2, PANEL_TOP[panel] + total * ROW + 9 - off(panel === 0 ? 'room0' : 'head1'), INK, 9);
    ctx.globalAlpha = 1;
  });

  // The three results: each line rises in as it fades in.
  say(scene.shippedLine, said.shipped, X_NAME, 402 + off('shippedLine'), RED);
  say(scene.ruleLine, said.rule, X_NAME, 420 + off('ruleLine'), GREEN);
  say(scene.practiceLine, said.practice, X_NAME, 438 + off('practiceLine'), AMBER);

  // The key.
  let x = X_NAME;
  box(ctx, x, 456, true, SLATE, false);
  label(ctx, 'a word', x + 28, 466);
  x += 100;
  box(ctx, x, 456, true, SLATE, true);
  label(ctx, 'a word that ends a sentence', x + 28, 466);
  x += 240;
  box(ctx, x, 456, true, GREEN, false);
  label(ctx, 'the end marker', x + 28, 466);
  x += 160;
  box(ctx, x, 456, false, RED, false);
  label(ctx, 'the marker, cut away', x + 28, 466);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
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
