// The lesson's animation, without a DOM: the same cut_right and fit as
// solution.py (and the fit of the practice answer), run on the same examples
// (python/fixtures/examples.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// cut_right: what shipped, prompt and answer are joined and the first `limit` tokens are kept.
export const cutRight = (prompt, answer, limit) => [...prompt, ...answer].slice(0, Math.max(0, limit));

// fit: the answer whole, and before it as much of the end of the prompt as there is room for. null when the answer
// leaves no room for any prompt. With `least`, as the practice answer has it: null too when the prompt would be cut
// to fewer than `least` tokens.
export function fit(prompt, answer, limit, least = 0) {
  const room = limit - answer.length;
  if (room < 1) return null;
  const kept = prompt.slice(-room);
  if (kept.length < least && kept.length < prompt.length) return null;
  return [...kept, ...answer];
}

export function buildTrace(data) {
  const { examples, limit, practice } = data;
  const rows = examples.map(([name, prompt, answer]) => {
    const ruled = fit(prompt, answer, limit);
    return { name, prompt, answer, answerKept: Math.max(0, cutRight(prompt, answer, limit).length - prompt.length), promptKept: ruled === null ? null : ruled.length - answer.length };
  });
  const practiceRows = examples.map(([name, prompt, answer]) => { const tokens = fit(prompt, answer, limit, practice.least); return [name, tokens === null ? null : tokens.length - answer.length]; });
  return { limit, rows, wholeShipped: rows.filter((row) => row.answerKept === row.answer.length).length, wholeRuled: rows.filter((row) => row.promptKept !== null).length, dropped: rows.filter((row) => row.promptKept === null).length,
    practice: { least: practice.least, rows: practiceRows, kept: practiceRows.filter(([, kept]) => kept !== null).length } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The examples, the limit, the
// cut that shipped, the same examples again for the rule, the cut of the
// rule, the two results, and the practice variation.
const DURATION = { examples: 4.4, limit: 4.2, shipped: 4.6, again: 4.2, ruled: 4.6, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, limit, practice } = trace;
  const gone = rows.find((row) => row.answerKept === 0);
  const cut = rows.filter((row) => row.answerKept > 0 && row.answerKept < row.answer.length);
  const out = rows.find((row) => row.promptKept === null);
  const short = practice.rows.find(([name, kept], place) => kept === null && rows[place].promptKept !== null);
  push('examples', `${rows.length} examples. Each is a prompt, the conversation so far, and after it the answer that the model should learn to give.`);
  push('limit', `The model takes ${limit} tokens for one example. As shipped, prompt and answer are joined, and the first ${limit} tokens are kept.`);
  push('shipped', `Whatever comes last is cut: the answer of ${gone.name} is gone, with ${gone.answerKept} of ${gone.answer.length} tokens left, and ${cut.length} more answers stop in the middle.`);
  push('again', `By the rule, the answer stays whole, and the room that it leaves goes to the end of the prompt: the last ${limit} tokens are kept, and not the first.`);
  push('ruled', `The oldest tokens of a prompt are cut: ${gone.name} keeps ${gone.promptKept} of ${gone.prompt.length}. The answer of ${out.name} has ${out.answer.length} tokens and leaves no room, so that example is dropped.`);
  push('totals', `Examples with their whole answer: ${trace.wholeShipped} of ${rows.length} as shipped, and ${trace.wholeRuled} of ${rows.length} by the rule. Dropped by the rule: ${trace.dropped}.`);
  push('practice', `Practice variation: an answer needs enough of its question. With at least ${practice.least} tokens of a prompt that is cut, ${short[0]} is dropped as well: examples kept: ${practice.kept} of ${rows.length}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a text drops (or rises) into place; px a ring closes in from
const LAND = 0.35, STAGGER = 0.025, STRIKE = 0.25, GLIDE = 1.2, BACK = 0.5, RING_CLOSE = 0.3, RING_FADE = 0.4;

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
  const count = trace.rows.length;
  const into = (kind, at, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, at, duration) : 0));
  // When example i begins to come, when it is whole (and when each cut reaches it), and when its second line comes.
  const comesAt = (i) => 0.4 + 2.8 * i / count;
  const cutAt = (i) => 0.4 + 2.8 * (i + 1) / count;
  const againAt = (i) => 0.4 + 2.4 * (i + 1) / count;
  const tokensOf = (row) => [...row.prompt, ...row.answer];
  // A ring closes on a count, or on a run of tokens, `at` seconds into the step and fades from `goneAt`. Where it
  // stands is measured when it is drawn, as the tokens are.
  const rings = [];
  const ringOn = (spec, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const whole = (row) => `${row.answer.length} of ${row.answer.length}`;
  const numbered = trace.rows.map((row, i) => [row, i]);
  // As shipped: the counts of the answers that are cut, as each cut is made.
  if (beat.kind === 'shipped') numbered.filter(([row]) => row.answerKept < row.answer.length).forEach(([row, i]) => ringOn({ row: i, line: 0, text: `${row.answerKept} of ${row.answer.length}` }, RED, cutAt(i), cutAt(i) + 0.8));
  // By the rule: the answer that shipped lost whole, now whole, and the example that is dropped.
  if (beat.kind === 'ruled') numbered.filter(([row]) => row.answerKept === 0 || row.promptKept === null).forEach(([row, i]) => ringOn({ row: i, line: 1, text: row.promptKept === null ? 'dropped' : whole(row) }, GREEN, cutAt(i), cutAt(i) + 0.6));
  // The results: the whole answers of each way, as its line comes.
  if (beat.kind === 'totals') {
    numbered.filter(([row]) => row.answerKept === row.answer.length).forEach(([row, i], k) => ringOn({ row: i, line: 0, text: whole(row) }, RED, 0.8 + 0.2 * k, 1.6 + 0.2 * k));
    numbered.filter(([row]) => row.promptKept !== null).forEach(([row, i], k) => ringOn({ row: i, line: 1, text: whole(row) }, GREEN, 1.7 + 0.2 * k, 2.5 + 0.2 * k));
  }
  // The practice: the few tokens of the prompt that the rule keeps where the practice wants more.
  if (beat.kind === 'practice') {
    trace.practice.rows.map(([name, kept], i) => [kept, i]).filter(([kept, i]) => kept === null && trace.rows[i].promptKept !== null)
      .forEach(([, i], k) => ringOn({ row: i, line: 1, first: trace.rows[i].prompt.length - trace.rows[i].promptKept, last: trace.rows[i].prompt.length - 1 }, AMBER, 1.3 + 0.2 * k, 2.1 + 0.2 * k));
  }
  const motion = { rings,
    // Each example drops in by its name; once it is whole its tokens drop in one after another.
    names: trace.rows.map((row, i) => into('examples', comesAt(i), LAND)),
    tokens: trace.rows.map((row, i) => tokensOf(row).map((token, place) => into('examples', cutAt(i) + place * STAGGER, LAND))),
    // The mark of the limit glides from the start of the line to its place.
    glide: into('limit', 0.5, GLIDE),
    // As shipped, the strikes run from the mark to the end of the line, and the count drops in.
    shippedStrikes: trace.rows.map((row, i) => tokensOf(row).map((token, place) => (place >= trace.limit ? into('shipped', cutAt(i) + (place - trace.limit) * STAGGER, STRIKE) : 1))),
    shippedCounts: trace.rows.map((row, i) => into('shipped', cutAt(i), LAND)),
    // The second line drops in; by the rule the mark glides back from the end of the line, then the strikes run over
    // the oldest tokens, and the count drops in.
    again: trace.rows.map((row, i) => into('again', againAt(i), LAND)),
    ruleGlide: trace.rows.map((row, i) => into('ruled', cutAt(i), BACK)),
    ruleStrikes: trace.rows.map((row, i) => tokensOf(row).map((token, place) => into('ruled', cutAt(i) + BACK + place * STAGGER, STRIKE))),
    ruleCounts: trace.rows.map((row, i) => into('ruled', cutAt(i), LAND)),
    lines: { shippedLine: into('totals', 0.5, 0.5), ruleLine: into('totals', 1.4, 0.5), practiceLine: into('practice', 0.6, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // How many examples are shown so far, from the top.
    rows: state('examples', 0.4, 2.8) * count,
    // The mark after the last token that fits, as shipped.
    mark: state('limit', 0.5, 0.6),
    // For how many examples the cut that shipped is made so far.
    cutShipped: state('shipped', 0.4, 2.8) * count,
    // How many examples are shown a second time, for the rule, and for how many the cut of the rule is made.
    again: state('again', 0.4, 2.4) * count,
    cutRuled: state('ruled', 0.4, 2.8) * count,
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', FAINT = '#6f7b98';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, faint: FAINT, green: GREEN, red: RED, amber: AMBER };
const away = (value) => DROP * (1 - ease(value));
// How far each part has come into its place: a scene without motion is at rest, which is how every step ends.
const REST = { rings: [], names: [], tokens: [], shippedStrikes: [], shippedCounts: [], again: [], ruleGlide: [], ruleStrikes: [], ruleCounts: [], lines: {} };
const got = (list, key) => (list[key] === undefined ? 1 : list[key]);
const STILL = {};
// An example is two lines of tokens: as shipped above, and by the rule under it. The name stands at the left, and
// how much of the answer is kept at the right.
export const X_NAME = 28, X_TOKENS = 136, X_COUNT = 818, ROW_TOP = 114, ROW = 58, SECOND = 20, SIZE = 9.5, CHAR = 5.7;
export const rowY = (index, line = 0) => ROW_TOP + index * ROW + line * SECOND;
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? text.length * CHAR;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One line of tokens. `from` and `to` bound the tokens that are kept; the others are struck out. A cut token of
// the answer has the color `lost`, and a kept one the color `held`. A mark stands before the token at the place
// `edge`, where what fits ends or begins. In motion (`move`) the whole line may drop in (`lift`), each token may drop
// in once its time comes (`drops`), each strike may run from the left of its token (`strikes`), and the mark may glide
// to its place from the start of the line, or with `fromEnd` from its end (`glide`).
function line(ctx, row, y, from, to, held, lost, edge, mark, move = STILL) {
  const tokens = [...row.prompt, ...row.answer];
  ctx.font = `${SIZE}px ${MONO}`;
  const glide = move.glide === undefined ? 1 : move.glide;
  const raised = move.lift || 0;
  const markFrom = glide < 1 && move.fromEnd ? tokens.reduce((sum, token) => sum + widthOf(ctx, token) + widthOf(ctx, ' '), X_TOKENS) : X_TOKENS;
  let x = X_TOKENS;
  tokens.forEach((token, place) => {
    const width = widthOf(ctx, token);
    const kept = place >= from && place < to;
    const ofAnswer = place >= row.prompt.length;
    const color = kept ? (ofAnswer ? held : DIM) : (ofAnswer ? lost : FAINT);
    if (mark > 0 && place === edge) {
      ctx.globalAlpha = mark;
      ctx.fillStyle = INK;
      ctx.fillRect((glide === 1 ? x : markFrom + (x - markFrom) * ease(glide)) - 4, y - 11 - raised, 1, 15);
      ctx.globalAlpha = 1;
    }
    const drop = move.drops ? got(move.drops, place) : 1;
    if (drop > 0) {
      // A token and its strike stand on one line, which drops in with the token.
      const at = y - (raised + away(drop));
      label(ctx, token, x, at, color, SIZE);
      const struck = move.strikes ? got(move.strikes, place) : 1;
      if (!kept) { ctx.fillStyle = color; ctx.fillRect(x, at - 3, struck === 1 ? width : width * ease(struck), 1); }
    }
    x += width + widthOf(ctx, ' ');
  });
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
  const { rows, limit } = trace;
  const m = scene.motion || REST;
  label(ctx, `an example is too long for ${limit} tokens: which end is cut, the answer or the oldest part of the prompt?`, X_NAME, 30, INK, 13);
  label(ctx, 'grey words are the prompt and white words the answer; a word that is struck out does not reach the model', X_NAME, 50, DIM);
  label(ctx, 'upper line: as shipped; lower line: by the rule', X_TOKENS, 84, DIM);
  label(ctx, 'answer', X_COUNT, 84, DIM);

  rows.forEach((row, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const total = row.prompt.length + row.answer.length;
    // The name and the mark of the line drop in as the example comes.
    const lift = away(got(m.names, index));
    ctx.globalAlpha = appear;
    label(ctx, row.name, X_NAME, rowY(index) - lift, INK);
    ctx.fillStyle = RED;
    ctx.fillRect(X_TOKENS - 12, rowY(index) - 9 - lift, 3, 11);
    ctx.globalAlpha = 1;
    // As shipped: the first tokens that fit are kept. Before the cut is made, every token is shown.
    const cut = scene.cutShipped >= index + 1 - 1e-9;
    if (appear >= 1) line(ctx, row, rowY(index), 0, cut ? limit : total, INK, RED, limit, scene.mark, { drops: m.tokens[index], strikes: m.shippedStrikes[index], glide: got(m, 'glide') });
    if (cut) label(ctx, `${row.answerKept} of ${row.answer.length}`, X_COUNT, rowY(index) - away(got(m.shippedCounts, index)), row.answerKept === row.answer.length ? DIM : RED);

    // By the rule: the same tokens again, and then the last ones that fit are kept, or the example is dropped.
    if (scene.again < index + 1 - 1e-9) return;
    const done = scene.cutRuled >= index + 1 - 1e-9;
    const from = row.promptKept === null ? total : row.prompt.length - row.promptKept;
    const drop = away(got(m.again, index));
    ctx.fillStyle = GREEN;
    ctx.fillRect(X_TOKENS - 12, rowY(index, 1) - 9 - drop, 3, 11);
    line(ctx, row, rowY(index, 1), done ? from : 0, total, done ? GREEN : INK, FAINT, from > 0 && from < total ? from : -1, done ? 1 : 0, { lift: drop, strikes: m.ruleStrikes[index], glide: got(m.ruleGlide, index), fromEnd: true });
    if (done) label(ctx, row.promptKept === null ? 'dropped' : `${row.answer.length} of ${row.answer.length}`, X_COUNT, rowY(index, 1) - away(got(m.ruleCounts, index)), GREEN);
  });

  const { practice } = trace;
  const short = practice.rows.find(([name, kept], place) => kept === null && rows[place].promptKept !== null);
  // The three results, each rising into place.
  say(scene.shippedLine, `as shipped: the first ${limit} tokens are kept; examples with their whole answer: ${trace.wholeShipped} of ${rows.length}`, X_NAME, 386 + away(got(m.lines, 'shippedLine')), RED);
  say(scene.ruleLine, `by the rule: the last ${limit} tokens are kept, if the answer leaves room; examples with their whole answer: ${trace.wholeRuled} of ${rows.length}; dropped: ${trace.dropped}`, X_NAME, 404 + away(got(m.lines, 'ruleLine')), GREEN);
  say(scene.practiceLine, `practice: at least ${practice.least} tokens of a prompt that is cut, so ${short[0]} is dropped too; examples kept: ${practice.kept} of ${rows.length}`, X_NAME, 422 + away(got(m.lines, 'practiceLine')), AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = RED; ctx.fillRect(x, 442, 3, 11);
  label(ctx, 'as shipped', x + 10, 451);
  x += 110;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 442, 3, 11);
  label(ctx, 'by the rule', x + 10, 451);
  x += 120;
  label(ctx, 'answer', x, 451, RED, SIZE);
  ctx.fillStyle = RED; ctx.fillRect(x, 448, widthOf(ctx, 'answer'), 1);
  label(ctx, 'a word of the answer that is cut', x + 46, 451);
  x += 290;
  label(ctx, 'answer', x, 451, GREEN, SIZE);
  label(ctx, 'an answer that is kept whole', x + 46, 451);
  ctx.globalAlpha = 1;

  // The rings, last: each closes in on its count or its run of tokens from CLOSE_IN px out, then fades once it has
  // made its point. A count is measured at its own size; a run of tokens from the left of its first token to the
  // right of its last, 2 px out, clear of the mark before it and of the token after it.
  const boxOf = (ring) => {
    const y = rowY(ring.row, ring.line);
    if (ring.text !== undefined) {
      ctx.font = `10.5px ${MONO}`;
      return [X_COUNT - 4, y - 11, widthOf(ctx, ring.text) + 8, 15];
    }
    ctx.font = `${SIZE}px ${MONO}`;
    let left = X_TOKENS;
    let right = X_TOKENS;
    let at = X_TOKENS;
    [...rows[ring.row].prompt, ...rows[ring.row].answer].forEach((token, place) => {
      const width = widthOf(ctx, token);
      if (place === ring.first) left = at;
      if (place === ring.last) right = at + width;
      at += width + widthOf(ctx, ' ');
    });
    return [left - 2, y - 11, right - left + 4, 15];
  };
  ctx.lineWidth = 1.5;
  for (const ring of m.rings) {
    const out = CLOSE_IN * (1 - ease(ring.close));
    const [rx, ry, rw, rh] = boxOf(ring);
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
