// The lesson's animation, without a DOM: the same forward and count_right as
// solution.py, run on the same model and examples (python/fixtures/model.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. A browser cannot draw the random numbers of
// the Python generator, so the fixture names, for each of the three runs in
// training mode, the inputs that stay; a Python test pins those to the
// generator. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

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
  const rows = trace.labels.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, examples: data.examples,
    // The rows of each column that are drawn so far, and whether its count is told.
    rows: [state('run1', 0.4, 2.4) * rows, state('run2', 0.4, 2.2) * rows, state('run3', 0.4, 2.0) * rows, state('evaluation', 0.4, 2.4) * rows],
    counts: [state('run1', 3.2, 0.4), state('run2', 3.0, 0.4), state('run3', 2.8, 0.4), state('evaluation', 3.2, 0.4)],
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
    ctx.globalAlpha = scene.band;
    ctx.fillStyle = BAND;
    ctx.fillRect(X_EXAMPLE - 6, rowY(FOLLOW) - 4, W - 2 * (X_EXAMPLE - 6), ROW - 2);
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
    if (scene.rows[which] > 0) label(ctx, column.name, x, 74, column.color, 9);
    trace.labels.forEach((answer, index) => {
      const appear = clamp01(scene.rows[which] - index);
      if (appear <= 0) return;
      const y = rowY(index);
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
    say(scene.counts[which], `${column.right} of ${total} right`, x, rowY(total) + 12, column.color);
  });

  const [first, second, third] = trace.runs;
  say(scene.shippedLine, `as shipped, in training mode: ${first.right}, ${second.right}, and ${third.right} of ${total} right, for one and the same checkpoint`, X_EXAMPLE, 372, RED);
  say(scene.ruleLine, `in evaluation mode: ${trace.evaluation.right} of ${total} right, in every run; no input is switched off, and no random number is drawn`, X_EXAMPLE, 390, GREEN);
  say(scene.practiceLine, `practice: the mode is put back after a validation, so ${trace.practice.restored} of ${trace.practice.steps} steps run in training mode, and not ${trace.practice.shipped}`, X_EXAMPLE, 408, AMBER);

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
}
