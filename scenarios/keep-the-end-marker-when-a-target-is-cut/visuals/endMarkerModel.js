// The lesson's animation, without a DOM: the same target_shipped, target, and
// ends as solution.py (and the target of the practice answer), run on the same
// replies (python/fixtures/replies.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rowsShipped: state('intro', 0.4, 2.4) * rows,
    // The cut as shipped: the line of the limit, and the tokens past it turning into outlines.
    cutShipped: state('shipped', 0.5, 1.2),
    notesShipped: state('shipped', 2.2, 0.5),
    countShipped: state('count', 0.5, 0.5),
    rowsFixed: state('rule', 0.4, 2.4) * rows,
    countFixed: state('ruleCount', 0.5, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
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
// sentence has a white edge on its right.
function box(ctx, x, y, kept, color, sentence) {
  if (kept) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, BOX_W, BOX_H);
    if (sentence) { ctx.fillStyle = INK; ctx.fillRect(x + BOX_W - 3, y, 3, BOX_H); }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
  }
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
  const { trace } = scene;
  const { end, limit, totals } = trace;
  const total = trace.replies.length;
  label(ctx, 'eight replies of the teacher as targets: the end marker, and room for twelve tokens', X_NAME, 30, INK, 13);
  label(ctx, 'a box is a token, in the order of the reply; an outline is a token that the cut has taken away', X_NAME, 50, DIM);

  // As shipped: the words and the marker, and then the cut at the limit.
  label(ctx, 'as shipped: the marker is added, and then the target is cut', X_NAME, PANEL_TOP[0] - 10, RED);
  say(scene.countShipped, `${totals.shipped} of ${total} end with the marker`, X_COUNT[0], PANEL_TOP[0] - 10, RED);
  trace.replies.forEach((row, index) => {
    const appear = clamp01(scene.rowsShipped - index);
    if (appear <= 0) return;
    const y = rowY(0, index);
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NAME, y + 10, DIM);
    label(ctx, `${row.words.length} words`, X_WORDS, y + 10, DIM, 9);
    [...row.words, end].forEach((token, place) => {
      const isEnd = place === row.words.length;
      const past = place >= limit;
      if (!past) { box(ctx, boxX(place), y, true, isEnd ? GREEN : SLATE, !isEnd && endsSentence(token)); return; }
      // A token past the limit is whole before the cut, and an outline after it.
      if (scene.cutShipped < 1) { ctx.globalAlpha = appear * (1 - scene.cutShipped); box(ctx, boxX(place), y, true, isEnd ? GREEN : SLATE, !isEnd && endsSentence(token)); }
      if (scene.cutShipped > 0) { ctx.globalAlpha = appear * scene.cutShipped; box(ctx, boxX(place), y, false, isEnd ? RED : DIM, false); }
      ctx.globalAlpha = appear;
    });
    ctx.globalAlpha = 1;
    if (!ends(row.shipped, end)) say(scene.notesShipped, 'no marker', X_NOTE, y + 10, RED);
  });

  // The rule: at most limit - 1 words, and the marker after them.
  if (scene.rowsFixed > 0) label(ctx, 'cut first, then end', X_NAME, PANEL_TOP[1] - 10, GREEN);
  say(scene.countFixed, `${totals.fixed} of ${total} end with the marker, and ${totals.cut} are cut in a sentence`, X_COUNT[1], PANEL_TOP[1] - 10, GREEN);
  trace.replies.forEach((row, index) => {
    const appear = clamp01(scene.rowsFixed - index);
    if (appear <= 0) return;
    const y = rowY(1, index);
    const kept = row.fixed.length - 1;
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NAME, y + 10, DIM);
    label(ctx, `${row.words.length} words`, X_WORDS, y + 10, DIM, 9);
    row.words.forEach((token, place) => {
      if (place < kept) box(ctx, boxX(place), y, true, SLATE, endsSentence(token));
      else box(ctx, boxX(place + 1), y, false, DIM, false);
    });
    box(ctx, boxX(kept), y, true, GREEN, false);
    if (row.cut) label(ctx, 'cut', X_NOTE, y + 10, DIM);
    ctx.globalAlpha = 1;
  });

  // The line of the limit, after the last token that has room.
  [[0, scene.cutShipped], [1, clamp01(scene.rowsFixed)]].forEach(([panel, alpha]) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.fillRect(boxX(limit) - 3, PANEL_TOP[panel] - 4, 1, total * ROW + 4);
    label(ctx, `room for ${limit}`, boxX(limit) + 2, PANEL_TOP[panel] + total * ROW + 9, INK, 9);
    ctx.globalAlpha = 1;
  });

  say(scene.shippedLine, `as shipped: ${totals.shipped} of ${total} targets end with the marker; a reply of more than ${limit - 1} words loses it`, X_NAME, 402, RED);
  say(scene.ruleLine, `cut first, then end: ${totals.fixed} of ${total} end with the marker, and no target is longer than ${limit} tokens`, X_NAME, 420, GREEN);
  say(scene.practiceLine, `practice: cut at the end of a sentence, and all ${totals.wholeSentence} targets end one, with ${totals.keptSentence} words kept and not ${totals.keptFixed}`, X_NAME, 438, AMBER);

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
}
