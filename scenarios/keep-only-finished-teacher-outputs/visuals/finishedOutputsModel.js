// The lesson's animation, without a DOM: the same problem, split, by_reason,
// and mean_words as solution.py (and the practice answer's to_send_again),
// run on the same outputs (python/fixtures/outputs.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// problem from solution.py: why an output cannot be a training target, or
// null when it can. The teacher has to have finished it, and the text has to
// be a complete JSON object.
export function problem(output) {
  if (output.finish !== 'stop') return output.finish;
  let answer;
  try { answer = JSON.parse(output.text); } catch { return 'broken'; }
  if (answer === null || typeof answer !== 'object' || Array.isArray(answer)) return 'broken';
  return null;
}

// split from solution.py: the outputs that are kept, and for every other one its id and what is wrong.
export function split(outputs) {
  const kept = [];
  const dropped = [];
  for (const output of outputs) {
    const why = problem(output);
    if (why === null) kept.push(output); else dropped.push([output.id, why]);
  }
  return [kept, dropped];
}

// by_reason from solution.py: how many outputs were dropped for each reason, in the order the reasons came up.
export function byReason(dropped) {
  const counts = new Map();
  for (const [, why] of dropped) counts.set(why, (counts.get(why) ?? 0) + 1);
  return [...counts];
}

// mean_words from solution.py.
export function meanWords(outputs) {
  if (!outputs.length) throw new RangeError('there are no outputs to take a mean of');
  return outputs.reduce((total, output) => total + output.words, 0) / outputs.length;
}

// to_send_again from practice_answer.py: the ids that are worth a second try.
export const toSendAgain = (outputs) => outputs.filter((output) => ['length', 'broken'].includes(problem(output))).map((output) => output.id);

export function buildTrace(data) {
  const { outputs, limit, why } = data;
  const [kept, dropped] = split(outputs);
  const reasons = new Map(dropped);
  const again = toSendAgain(outputs);
  const sentence = (code) => why[code] ?? code;
  return {
    limit,
    outputs: outputs.map((output) => ({ id: output.id, finish: output.finish, tokens: output.tokens, words: output.words, tail: output.text.slice(-18),
      problem: reasons.get(output.id) ?? null, why: reasons.has(output.id) ? sentence(reasons.get(output.id)) : null, again: again.includes(output.id) })),
    kept: kept.map((output) => output.id),
    reasons: byReason(dropped).map(([code, count]) => ({ problem: code, why: sentence(code), count })),
    meanKept: meanWords(kept).toFixed(0),
    meanCut: meanWords(outputs.filter((output) => output.finish === 'length')).toFixed(0),
    again,
    forGood: dropped.map(([id]) => id).filter((id) => !again.includes(id)),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The outputs with their reasons
// and tokens, what shipped, the check of the reason, the check of the text,
// what is kept, whose tickets were dropped, and the practice variation.
const DURATION = { intro: 4.4, shipped: 4.2, reason: 4.4, text: 4.6, kept: 4.0, bias: 4.4, practice: 4.4 };

const list = (items) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}` : items.join(' and '));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { outputs, limit, kept, again, forGood } = trace;
  const cut = outputs.filter((output) => output.problem === 'length');
  const filtered = outputs.filter((output) => output.problem !== null && !['length', 'broken'].includes(output.problem));
  const broken = outputs.filter((output) => output.problem === 'broken');
  const dropped = outputs.length - kept.length;
  push('intro', `${outputs.length} outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was ${limit} tokens, and ${cut.length} outputs ran into it.`);
  push('shipped', `As shipped, every output became a training target. Look at how the texts end: ${dropped} of the ${outputs.length} are not finished answers.`);
  push('reason', `First, the reason for ending. Only stop means that the teacher was done. ${cut.length} outputs ran into the limit, and ${filtered.length} ${filtered.length === 1 ? 'was' : 'were'} stopped by a filter.`);
  push('text', `Then the text itself. ${list(broken.map((output) => output.id))} says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.`);
  push('kept', `${kept.length} of ${outputs.length} outputs are kept, and the other ${dropped} are counted by what was wrong with them.`);
  push('bias', `Dropping is not neutral. The tickets of the outputs that were cut off have ${trace.meanCut} words on average, and those of the kept outputs ${trace.meanKept}. The student would never see a long ticket.`);
  push('practice', `Practice variation: list what is worth a second try. ${list(again)} go to the teacher again, the ones that were cut off with a higher limit. ${list(forGood)} would be stopped by the filter again, and is dropped for good.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the rows drop in and their bars grow toward the limit, which draws down the table; the end
// of each text slides into view and its amber label drops in; the first check is a box that walks down the reasons,
// a verdict landing on each output that did not end with stop as the box reaches it; the second check reads along
// each text that did, a line growing under it, and its verdict lands as the line reaches the end, a red ring
// closing on the one that breaks off; rings tally the verdicts in the order the counts name them; the labels of the
// two bars of words ride their ends while rings mark the rows each bar averages; and the marks of the outputs sent
// to the teacher again grow beside them, while a ring marks the one dropped for good. Texts drop into place.
export const DROP = 8, CLOSE_IN = 6, SLIDE = 24;
// The first check: a box on the reasons, on the first row from REASON_AT - 0.4, moving one row down every
// REASON_EACH seconds in REASON_MOVE; each verdict of the check lands as the box reaches its row.
export const REASON_AT = 0.6, REASON_EACH = 0.45, REASON_MOVE = 0.25;
export const reasonArrival = (index) => (index === 0 ? REASON_AT - 0.2 : REASON_AT + (index - 1) * REASON_EACH + REASON_MOVE);
// The second check: a line grows under each finished text in READ seconds, and its verdict lands as it ends.
export const TEXT_AT = 0.8, TEXT_EACH = 0.7, READ = 0.6;

// The drawable state at `elapsed` seconds: which rows, bars, endings, and
// verdicts are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const during = (kind, from, duration) => (beat.kind === kind ? ramp(local, from, duration) : 0);
  let byTextOrder = 0;
  let againOrder = 0;
  const rows = trace.outputs.map((output, index) => {
    const stopped = output.finish === 'stop';
    // An output that did not end with stop gets its verdict as the box of the first check reaches it, every other
    // one as the line of the second check comes to the end of its text.
    const checkAt = stopped ? TEXT_AT + (byTextOrder++) * TEXT_EACH : reasonArrival(index);
    const verdict = stopped ? state('text', checkAt, 0.4) : state('reason', checkAt, 0.4);
    return { ...output, stopped, checkAt,
      shown: state('intro', 0.3 + index * 0.15, 0.3),
      bar: state('intro', 1.5 + index * 0.15, 0.6),
      tailShown: state('shipped', 0.4 + index * 0.2, 0.5),
      target: state('shipped', 0.6 + index * 0.2, 0.4),
      verdict,
      read: stopped ? during('text', checkAt - READ, READ) : 0,
      again: output.again ? state('practice', 0.5 + (againOrder++) * 0.5, 0.4) : 0 };
  });
  const indexOfId = (id) => trace.outputs.findIndex((output) => output.id === id);
  // The tally: the kept outputs first, then the dropped ones by what was wrong with them, in the order of the counts.
  const groups = [trace.kept, ...trace.reasons.map((entry) => trace.outputs.filter((output) => output.problem === entry.problem).map((output) => output.id))];
  const cut = trace.outputs.filter((output) => output.finish === 'length').map((output) => output.id);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limit: trace.limit, rows,
    limitShown: state('intro', 1.3, 0.7),
    shippedLine: state('shipped', 2.4, 0.4),
    counts: { kept: trace.kept.length, total: trace.outputs.length, reasons: trace.reasons, alpha: state('kept', 0.4, 0.4) },
    bias: { kept: Number(trace.meanKept), cut: Number(trace.meanCut), alpha: state('bias', 0.3, 0.4), grown: [state('bias', 0.7, 0.8), state('bias', 1.5, 1.2)] },
    practice: { again: trace.again, forGood: trace.forGood, alpha: state('practice', 2.2, 0.5) },
    finished,
    // What comes and goes within a step.
    reasonBox: beat.kind === 'reason' ? { appear: during('reason', 0.2, 0.2), gone: during('reason', 3.5, 0.4),
      at: rows.reduce((sum, row, index) => sum + (index === 0 ? 0 : ease(ramp(local, REASON_AT + (index - 1) * REASON_EACH, REASON_MOVE))), 0) } : null,
    rings: [
      ...(beat.kind === 'text' ? rows.filter((row) => row.stopped && row.problem !== null)
        .map((row) => ({ index: indexOfId(row.id), on: 'tail', color: 'red', close: during('text', row.checkAt, 0.4), gone: during('text', 4.0, 0.4) })) : []),
      ...(beat.kind === 'kept' ? groups.flatMap((ids, group) => ids.map((id, k) => ({ index: indexOfId(id), on: 'verdict', color: group === 0 ? 'green' : 'red',
        close: during('kept', 0.9 + group * 0.5 + k * 0.18, 0.4), gone: during('kept', 3.3, 0.4) }))) : []),
      ...(beat.kind === 'bias' ? [...trace.kept.map((id, k) => ({ index: indexOfId(id), on: 'id', color: 'green', close: during('bias', 0.4 + k * 0.15, 0.4), gone: during('bias', 1.3, 0.3) })),
        ...cut.map((id, k) => ({ index: indexOfId(id), on: 'id', color: 'red', close: during('bias', 1.4 + k * 0.15, 0.4), gone: during('bias', 3.0, 0.4) }))] : []),
      ...(beat.kind === 'practice' ? trace.forGood.map((id) => ({ index: indexOfId(id), on: 'verdict', color: 'red', close: during('practice', 2.6, 0.4), gone: during('practice', 3.8, 0.4) })) : []),
    ] };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TINT = '#8696b8';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, tint: TINT, green: GREEN, amber: AMBER, red: RED };
export const LEFT = 28, REASON_X = 64, BAR_X = 150, BAR_W = 150, TAIL_X = 350, SHIPPED_X = 520, VERDICT_X = 610, WHY_X = 682;
export const ROW_Y = 78, ROW_STEP = 28, CHIP_H = 18, WORDS_X = 190, WORD_PX = 2;
export const rowY = (index) => ROW_Y + index * ROW_STEP;
// Where a ring stands: on the id, on the end of the text, or on the verdict.
export function ringBox(ctx, scene, ring) {
  const y = rowY(ring.index);
  if (ring.on === 'id') return [LEFT - 4, y, 22, CHIP_H];
  if (ring.on === 'tail') return [TAIL_X - 4, y, textWidth(ctx, scene.rows[ring.index].tail || '(nothing)') + 8, CHIP_H];
  return [VERDICT_X - 3, y - 3, 68, CHIP_H + 6];
}
// The width of a text of the picture: measured where the canvas can, else 0.6 em a character.
export function textWidth(ctx, text, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  const measured = ctx.measureText?.(text);
  return measured && Number.isFinite(measured.width) ? measured.width : text.length * size * 0.6;
}
// The sentences of the picture, shorter than those the Python file prints.
const SHORT = { length: 'cut off at the limit', broken: 'not a complete object', filtered: 'stopped by a filter' };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function chip(ctx, x, y, width, text, color, filled, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  if (filled) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, CHIP_H);
  } else {
    ctx.strokeStyle = color;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, CHIP_H - 1);
  }
  label(ctx, text, x + width / 2, y + 13, filled ? BG : color, 10.5, 'center');
  ctx.globalAlpha = 1;
}

// A ring that closes in on a box from CLOSE_IN outside it, and leaves as `gone` goes to 1.
function ring(ctx, [x, y, w, h], color, close, gone) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(x - out, y - out, w + 2 * out, h + 2 * out);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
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
  const fall = (value) => DROP * (1 - ease(value));
  const { rows, limit } = scene;
  label(ctx, 'a training target has to be an answer the teacher finished', LEFT, 30, INK, 13);
  label(ctx, 'id', LEFT, 64);
  label(ctx, 'reason', REASON_X, 64);
  label(ctx, 'tokens', BAR_X, 64);
  say(rows[0].tailShown, 'the text ends with', TAIL_X, 64 - fall(rows[0].tailShown), DIM);
  say(rows[0].target, 'as shipped', SHIPPED_X, 64 - fall(rows[0].target), AMBER);
  const judged = Math.max(...rows.map((row) => row.verdict));
  say(judged, 'this lesson', VERDICT_X, 64 - fall(judged), GREEN);

  // The limit of the teacher, as a dashed line that the bars of two outputs reach, drawn down the table.
  if (scene.limitShown > 0) {
    const bottom = ROW_Y + rows.length * ROW_STEP - 6;
    const reach = 70 + (bottom - 70) * ease(scene.limitShown);
    ctx.globalAlpha = scene.limitShown;
    ctx.fillStyle = INK;
    for (let y = 70; y < bottom && y < reach; y += 6) ctx.fillRect(BAR_X + BAR_W, y, 1, 3);
    ctx.globalAlpha = 1;
    say(scene.limitShown, `limit ${limit}`, BAR_X + BAR_W, 64 - fall(scene.limitShown), INK, 10.5, 'center');
  }

  rows.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP;
    // The mark of an output sent to the teacher again grows down beside its row.
    if (row.again > 0) {
      ctx.globalAlpha = row.again;
      ctx.fillStyle = AMBER;
      ctx.fillRect(LEFT - 12, y, 4, CHIP_H * ease(row.again));
      ctx.globalAlpha = 1;
    }
    say(row.shown, row.id, LEFT, y + 13 - fall(row.shown), INK);
    say(row.shown, row.finish, REASON_X, y + 13 - fall(row.shown), row.stopped ? DIM : INK);
    if (row.bar > 0 && row.tokens > 0) {
      ctx.fillStyle = TINT;
      ctx.fillRect(BAR_X, y + 4, BAR_W * (row.tokens / limit) * row.bar, 10);
    }
    say(row.bar, String(row.tokens), BAR_X + BAR_W + 10, y + 13, DIM);
    // The second check reads along the text: a line grows under it to its end.
    const tail = row.tail || '(nothing)';
    if (row.read > 0 && row.read < 1) {
      ctx.fillStyle = INK;
      ctx.fillRect(TAIL_X, y + 17, textWidth(ctx, tail) * ease(row.read), 2);
    }
    // The end of the text slides into view: green once it has parsed as an object, red once it has not.
    const checked = row.stopped && row.verdict > 0;
    say(row.tailShown, tail, TAIL_X + SLIDE * (1 - ease(row.tailShown)), y + 13, checked ? (row.problem === null ? GREEN : RED) : INK);
    chip(ctx, SHIPPED_X, y - fall(row.target), 60, 'target', AMBER, false, row.target);
    chip(ctx, VERDICT_X, y - fall(row.verdict), 62, row.problem === null ? 'kept' : 'dropped', row.problem === null ? GREEN : RED, true, row.verdict);
    if (row.problem !== null) say(row.verdict, SHORT[row.problem] ?? row.problem, WHY_X, y + 13 - fall(row.verdict), RED);
  });

  // The first check: the box on the reasons.
  const box = scene.reasonBox;
  if (box && box.appear > 0 && box.gone < 1) {
    ctx.globalAlpha = box.appear * (1 - box.gone);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(REASON_X - 5, ROW_Y + box.at * ROW_STEP - 1, 66, CHIP_H + 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  const RING = { green: GREEN, red: RED };
  for (const each of scene.rings) ring(ctx, ringBox(ctx, scene, each), RING[each.color], each.close, each.gone);

  // What shipped, what is kept, and whose tickets were dropped.
  const { counts, bias, practice } = scene;
  say(scene.shippedLine, `as shipped: all ${counts.total} were training targets, and ${counts.total - counts.kept} of them were not finished answers`, LEFT, 296 - fall(scene.shippedLine), AMBER);
  say(counts.alpha, `kept: ${counts.kept} of ${counts.total}`, LEFT, 316 - fall(counts.alpha), GREEN);
  say(counts.alpha, `dropped: ${counts.reasons.map((entry) => `${entry.count} ${SHORT[entry.problem] ?? entry.problem}`).join(', ')}`, BAR_X, 316 - fall(counts.alpha), RED);
  if (bias.alpha > 0) {
    say(bias.alpha, 'words of the ticket,', LEFT, 356 - fall(bias.alpha), DIM);
    say(bias.alpha, 'on average', LEFT, 374 - fall(bias.alpha), DIM);
    // Each label rides the end of its bar as it grows.
    const keptWidth = bias.kept * WORD_PX * bias.grown[0];
    ctx.fillStyle = GREEN;
    ctx.fillRect(WORDS_X, 346, keptWidth, 12);
    say(bias.alpha * Math.min(1, 3 * bias.grown[0]), `${bias.kept}: the kept outputs`, WORDS_X + keptWidth + 8, 356, GREEN);
    const cutWidth = bias.cut * WORD_PX * bias.grown[1];
    ctx.fillStyle = RED;
    ctx.fillRect(WORDS_X, 366, cutWidth, 12);
    say(bias.alpha * Math.min(1, 3 * bias.grown[1]), `${bias.cut}: the outputs that were cut off`, WORDS_X + cutWidth + 8, 376, RED);
  }
  say(practice.alpha, `practice: ${practice.again.join(', ')} go to the teacher again; ${practice.forGood.join(', ')} is dropped for good`, LEFT, 418 - fall(practice.alpha), AMBER);

  // The key.
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 448, 4, 14);
  label(ctx, 'sent again (practice)', LEFT + 12, 459);
  ctx.fillStyle = TINT; ctx.fillRect(220, 451, 30, 10);
  label(ctx, 'tokens written', 258, 459);
  ctx.fillStyle = INK;
  for (let y = 447; y < 463; y += 6) ctx.fillRect(400, y, 1, 3);
  label(ctx, 'the limit of the teacher', 410, 459);
  ctx.globalAlpha = 1;
}
