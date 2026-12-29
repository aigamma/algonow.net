// The lesson's animation, without a DOM: the same forward and count_right as
// solution.py, run on the same model and examples (python/fixtures/model.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. A browser cannot draw the random numbers of
// the Python generator, so the fixture names, for each of the three runs in
// training mode, the inputs that stay; a Python test pins those to the
// generator. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const round6 = (value) => Math.round(value * 1e6) / 1e6;

// forward: the score of one example. `kept` names the inputs that stay in training mode; null is evaluation mode, where
// every input is used as it is.
export function forward(model, inputs, kept) {
  let score = 0;
  inputs.forEach((input, place) => {
    const value = kept === null ? input : (kept[place] ? input / (1 - model.rate) : 0);
    score += model.weights[place] * value;
  });
  return score;
}

// answer: a score above zero is the answer 1, and any other score is the answer 0.
export const answerOf = (score) => (score > 0 ? 1 : 0);

// The practice variation: how many steps of a small loop run in training mode, when a validation after one of them
// leaves the model in evaluation mode, and when it puts the mode back.
export function loopSteps(steps, after, restore) {
  const model = { training: true };
  let withDropout = 0;
  for (let step = 1; step <= steps; step += 1) {
    if (model.training) withDropout += 1;
    if (step === after) {
      const before = model.training;
      model.training = false;
      if (restore) model.training = before;
    }
  }
  return withDropout;
}

export function buildTrace(data) {
  const { weights, rate, examples, kept } = data;
  const model = { weights, rate };
  const labels = examples.map(([, label]) => label);
  const count = (answers) => answers.filter((answer, index) => answer === labels[index]).length;
  const plain = examples.map(([inputs]) => round6(forward(model, inputs, null)));
  const evaluation = { scores: plain, answers: plain.map(answerOf), right: count(plain.map(answerOf)) };
  const runs = Object.keys(kept).map((seed) => {
    const scores = examples.map(([inputs], index) => round6(forward(model, inputs, kept[seed][index])));
    const answers = scores.map(answerOf);
    return { seed: Number(seed), kept: kept[seed], scores, answers, right: count(answers) };
  });
  return { rate, weights, labels, evaluation, runs, practice: { steps: 6, after: 3, shipped: loopSteps(6, 3, false), restored: loopSteps(6, 3, true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The three runs in training
// mode, one example across them, evaluation mode, the totals, and the
// practice variation.
const DURATION = { run1: 4.4, run2: 4.2, run3: 4.0, one: 4.8, evaluation: 4.6, totals: 4.2, practice: 4.4 };
export const FOLLOW = 5;               // the example that the figure follows: the sixth

const signed = (score) => `${score >= 0 ? '+' : '-'}${Math.abs(score).toFixed(2)}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [first, second, third] = trace.runs;
  const total = trace.labels.length;
  const inputs = trace.weights.length;
  const followed = trace.runs.map((run) => run.scores[FOLLOW]);
  const rightRuns = trace.runs.filter((run) => run.answers[FOLLOW] === trace.labels[FOLLOW]).length;
  push('run1', `As shipped, the model is still in training mode. For every example, dropout switches off about half of the ${inputs} inputs of the last layer, and doubles the rest. Run ${first.seed} gets ${first.right} of ${total} right.`);
  push('run2', `The same checkpoint and the same examples again. Other inputs are switched off, and ${second.right} of ${total} are right.`);
  push('run3', `A third run: ${third.right} of ${total}. One checkpoint, three results.`);
  push('one', `Example ${FOLLOW + 1} has the label ${trace.labels[FOLLOW]}. Its score is ${signed(followed[0])}, ${signed(followed[1])}, and ${signed(followed[2])} in the three runs: right in ${rightRuns} of them.`);
  push('evaluation', `In evaluation mode every input is used as it is. Example ${FOLLOW + 1} scores ${signed(trace.evaluation.scores[FOLLOW])} every time, and ${trace.evaluation.right} of ${total} are right, in every run.`);
  push('totals', `Three runs in training mode: ${first.right}, ${second.right}, and ${third.right} of ${total}. Evaluation mode: ${trace.evaluation.right} of ${total}, and the same again.`);
  push('practice', `Practice variation: put the mode back after a validation. As shipped only the first ${trace.practice.shipped} of ${trace.practice.steps} steps of a loop run in training mode; with the answer all ${trace.practice.restored} do.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a row or a count drops into its place (or a line of text rises), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the drop of a row, and the closing and the fading of a ring.
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;
// Each column: its step, how long it takes to fill row by row, and when its count is told.
const FILL = [['run1', 2.4, 3.2], ['run2', 2.2, 3.0], ['run3', 2.0, 2.8], ['evaluation', 2.4, 3.2]];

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
  const rows = trace.labels.length;

  // The motion, all of it on the way to the picture that the fields below describe: each row of a column drops into its
  // place as it fades in, at the moment the scene draws it, and so does each count; the band grows from its left as it
  // fades in; each line of the results rises in as it fades in; and rings close on the rows, the counts, and the words
  // that make the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // The squares of a row, 2 px out; the score of a row, with the word wrong when it is there, 2 px out; and a part of a
  // line of text, `pad` px out, after the text before it. Each ring is measured where it is drawn.
  const inputs = trace.weights.length;
  const squares = (which, index) => ({ kind: 'squares', x: COLUMNS[which], y: rowY(index), inputs });
  const score = (which, index, value, wrong) => ({ kind: 'score', x: COLUMNS[which], y: rowY(index), text: signed(value), wrong });
  const part = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  // A row of a column begins to come when the scene's count of rows passes it.
  const comes = (span, index) => 0.4 + span * index / rows;
  const columns = [...trace.runs, trace.evaluation];
  // Each column, as it fills: every wrong answer is ringed in red once its row is in place; in evaluation mode the
  // example that the figure follows is ringed, squares and score, once its row is in place.
  FILL.forEach(([kind, span], which) => columns[which].answers.forEach((answer, index) => {
    const from = comes(span, index) + LAND + 0.05, right = answer === trace.labels[index];
    if (which === 3 && index === FOLLOW) {
      ringOn(squares(which, index), right ? GREEN : RED, kind, from, from + 0.5);
      ringOn(score(which, index, columns[which].scores[index], !right), right ? GREEN : RED, kind, from, from + 0.5);
    } else if (!right) ringOn(score(which, index, columns[which].scores[index], true), RED, kind, from, from + 0.4);
  }));
  // The example that the figure follows, run by run: the inputs that stay, and its score, red where it is wrong.
  trace.runs.forEach((run, which) => {
    const from = 1.0 + 0.9 * which, right = run.answers[FOLLOW] === trace.labels[FOLLOW];
    ringOn(squares(which, FOLLOW), right ? INK : RED, 'one', from, from + 0.5);
    ringOn(score(which, FOLLOW, run.scores[FOLLOW], !right), right ? INK : RED, 'one', from, from + 0.5);
  });
  // The totals: the counts of the three runs with what the line as shipped says of them; then the count of evaluation
  // mode with what the line of the rule says of it.
  const [first, second, third] = trace.runs, below = rowY(rows) + 12;
  trace.runs.forEach((run, which) => ringOn(part(COLUMNS[which], below, '', `${run.right} of ${rows} right`, 2), RED, 'totals', 1.05, 1.45));
  ringOn(part(X_EXAMPLE, 372, 'as shipped, in training mode: ', `${first.right}, ${second.right}, and ${third.right} of ${rows} right`, 2), RED, 'totals', 1.05, 1.45);
  ringOn(part(COLUMNS[3], below, '', `${trace.evaluation.right} of ${rows} right`, 2), GREEN, 'totals', 2.0, 2.4);
  ringOn(part(X_EXAMPLE, 390, 'in evaluation mode: ', `${trace.evaluation.right} of ${rows} right, in every run`, 2), GREEN, 'totals', 2.0, 2.4);
  // The practice: what the answer changes, and what that comes to.
  ringOn(part(X_EXAMPLE, 408, 'practice: ', 'the mode is put back after a validation', 2), AMBER, 'practice', 1.2, 1.6);
  ringOn(part(X_EXAMPLE, 408, 'practice: the mode is put back after a validation, so ', `${trace.practice.restored} of ${trace.practice.steps} steps run in training mode`, 2), AMBER, 'practice', 2.1, 2.5);
  const motion = { rings,
    rows: FILL.map(([kind, span]) => Array.from({ length: rows }, (_, index) => state(kind, comes(span, index), LAND))),
    counts: FILL.map(([kind, , told]) => state(kind, told, 0.4)),
    band: state('one', 0.3, 0.5),
    texts: { shippedLine: state('totals', 0.5, 0.5), ruleLine: state('totals', 1.4, 0.5), practiceLine: state('practice', 0.6, 0.5) } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, examples: data.examples, motion,
    // The rows of each column that are drawn so far, and whether its count is told.
    rows: FILL.map(([kind, span]) => state(kind, 0.4, span) * rows),
    counts: FILL.map(([kind, , told]) => state(kind, told, 0.4)),
    band: state('one', 0.3, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_EXAMPLE = 28, X_LABEL = 96, COLUMNS = [150, 340, 530, 720], ROW_TOP = 86, ROW = 24, SQUARE = 11, PITCH = 14, X_SCORE = 94, X_WRONG = 134;
export const rowY = (index) => ROW_TOP + index * ROW;

// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot, a sign being
// 0.6 of the size of the type.
const SIGN = { 9: 5.4, 10.5: 6.3 };
export const widthOf = (ctx, text, size = 10.5) => { ctx.font = `${size}px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * SIGN[size]; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], counts: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: the squares of a row, or its score with the word wrong when it is there, 2 px out; or a part of a
// line of text, from the left of its first sign to the right of its last, `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'squares') return [ring.x - 2, ring.y - 2, (ring.inputs - 1) * PITCH + SQUARE + 4, SQUARE + 4];
  if (ring.kind === 'score') return [ring.x + X_SCORE - 2, ring.y - 1, (ring.wrong ? X_WRONG - X_SCORE + widthOf(ctx, 'wrong', 9) : widthOf(ctx, ring.text)) + 4, 15];
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
}

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One input of the last layer: a filled square when it is used, and an empty one when dropout has switched it off.
function square(ctx, x, y, used, color) {
  if (used) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, SQUARE, SQUARE);
  } else {
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, SQUARE - 1, SQUARE - 1);
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion || REST;
  // A text that drops into its place as it fades in: at 1 it is in its place, in full.
  const put = (progress, text, x, y, color, size = 10.5) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    label(ctx, text, x, y - away(progress), color, size);
    ctx.globalAlpha = 1;
  };
  // How far a line of the results still has to rise.
  const rise = (key) => away(got(m.texts, key));
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const total = trace.labels.length;
  label(ctx, 'one checkpoint, ten examples: three validations in training mode, and one in evaluation mode', X_EXAMPLE, 30, INK, 13);
  label(ctx, 'a square is one input of the last layer; beside the squares stands the score, in red when the answer is wrong', X_EXAMPLE, 50, DIM);
  label(ctx, 'example', X_EXAMPLE, 74, DIM, 9);
  label(ctx, 'label', X_LABEL, 74, DIM, 9);

  // The example that the figure follows stands on a band.
  if (scene.band > 0) {
    const grown = got(m, 'band');
    ctx.globalAlpha = scene.band;
    ctx.fillStyle = BAND;
    ctx.fillRect(X_EXAMPLE - 6, rowY(FOLLOW) - 4, (W - 2 * (X_EXAMPLE - 6)) * (grown === 1 ? 1 : ease(grown)), ROW - 2);
    ctx.globalAlpha = 1;
  }
  trace.labels.forEach((answer, index) => {
    const y = rowY(index);
    const followed = index === FOLLOW && scene.band > 0;
    label(ctx, `${index + 1}`, X_EXAMPLE, y + 10, followed ? INK : DIM);
    label(ctx, `${answer}`, X_LABEL, y + 10, followed ? INK : DIM);
  });

  const columns = [...trace.runs.map((run) => ({ name: `run ${run.seed}, training mode`, kept: run.kept, scores: run.scores, answers: run.answers, right: run.right, color: RED })),
    { name: 'evaluation mode', kept: null, scores: trace.evaluation.scores, answers: trace.evaluation.answers, right: trace.evaluation.right, color: GREEN }];
  columns.forEach((column, which) => {
    const x = COLUMNS[which];
    if (scene.rows[which] > 0) put(got(m.rows[which], 0), column.name, x, 74, column.color, 9);
    trace.labels.forEach((answer, index) => {
      const appear = clamp01(scene.rows[which] - index);
      if (appear <= 0) return;
      const y = rowY(index) - away(got(m.rows[which], index));
      ctx.globalAlpha = appear;
      scene.examples[index][0].forEach((input, place) => {
        const used = column.kept === null || column.kept[index][place];
        // In training mode an input that stays counts double, and is drawn in white; in evaluation mode it counts as it is.
        square(ctx, x + place * PITCH, y, used, column.kept === null ? SLATE : INK);
      });
      const right = column.answers[index] === answer;
      label(ctx, signed(column.scores[index]), x + X_SCORE, y + 10, right ? INK : RED);
      if (!right) label(ctx, 'wrong', x + X_WRONG, y + 10, RED, 9);
      ctx.globalAlpha = 1;
    });
    say(scene.counts[which], `${column.right} of ${total} right`, x, rowY(total) + 12 - away(got(m.counts, which)), column.color);
  });

  const [first, second, third] = trace.runs;
  say(scene.shippedLine, `as shipped, in training mode: ${first.right}, ${second.right}, and ${third.right} of ${total} right, for one and the same checkpoint`, X_EXAMPLE, 372 + rise('shippedLine'), RED);
  say(scene.ruleLine, `in evaluation mode: ${trace.evaluation.right} of ${total} right, in every run; no input is switched off, and no random number is drawn`, X_EXAMPLE, 390 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, `practice: the mode is put back after a validation, so ${trace.practice.restored} of ${trace.practice.steps} steps run in training mode, and not ${trace.practice.shipped}`, X_EXAMPLE, 408 + rise('practiceLine'), AMBER);

  // The key.
  let x = X_EXAMPLE;
  square(ctx, x, 440, true, INK);
  label(ctx, 'an input that stays, and counts double', x + 20, 450);
  x += 290;
  square(ctx, x, 440, false, INK);
  label(ctx, 'an input that is switched off', x + 20, 450);
  x += 230;
  square(ctx, x, 440, true, SLATE);
  label(ctx, 'an input as it is, in evaluation mode', x + 20, 450);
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
  ctx.lineWidth = 1;
}
