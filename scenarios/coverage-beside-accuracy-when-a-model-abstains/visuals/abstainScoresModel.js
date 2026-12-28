// The lesson's animation, without a DOM: the same accuracy_shipped and scored
// as solution.py (and the practice answer's utility), run on the same answers
// (python/fixtures/answers.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const raise = (name, message) => { throw Object.assign(new Error(message), { name }); };

// accuracy_shipped from solution.py: correct answers divided by the questions that were answered.
export function accuracyShipped(answers, gold) {
  let answered = 0;
  let correct = 0;
  for (let place = 0; place < Math.min(answers.length, gold.length); place += 1) {
    if (answers[place] === null) continue;
    answered += 1;
    if (answers[place] === gold[place]) correct += 1;
  }
  if (answered === 0) raise('ZeroDivisionError', 'division by zero');
  return correct / answered;
}

// scored from solution.py: the counts and the rates of a model that may abstain.
export function scored(answers, gold) {
  if (answers.length !== gold.length || gold.length === 0) raise('ValueError', `${answers.length} answers for ${gold.length} questions`);
  let correct = 0;
  let wrong = 0;
  let abstained = 0;
  answers.forEach((answer, place) => {
    if (answer === null) abstained += 1;
    else if (answer === gold[place]) correct += 1;
    else wrong += 1;
  });
  const answered = correct + wrong;
  return { answered, correct, wrong, abstained, coverage: answered / gold.length,
    when_answering: answered ? correct / answered : null, of_all: correct / gold.length };
}

// utility from practice_answer.py: a point for a correct answer, minus the penalty for a wrong one.
export function utility(answers, gold, penalty) {
  const result = scored(answers, gold);
  return result.correct - penalty * result.wrong;
}

const percent = (rate) => `${Math.round(rate * 100)}%`;
const outcome = (answer, right) => (answer === null ? 'open' : (answer === right ? 'correct' : 'wrong'));

export function buildTrace(data) {
  const { gold, models, penalties } = data;
  const rates = (answers) => {
    const result = scored(answers, gold);
    return { answered: result.answered, correct: result.correct, wrong: result.wrong, abstained: result.abstained,
      shipped: percent(accuracyShipped(answers, gold)), coverage: percent(result.coverage),
      whenAnswering: percent(result.when_answering), ofAll: percent(result.of_all) };
  };
  return {
    questions: gold.length,
    outcomes: { A: models.A.map((answer, place) => outcome(answer, gold[place])), B: models.B.map((answer, place) => outcome(answer, gold[place])) },
    models: { A: rates(models.A), B: rates(models.B) },
    practice: penalties.map((penalty) => ({ penalty, A: utility(models.A, gold, penalty), B: utility(models.B, gold, penalty) })),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The model that answers
// everything, the model that may be silent, the number that shipped, what it
// does not see, the three rates, the correct answers of all, wrong against
// open, and the practice variation.
const DURATION = { intro: 4.0, silent: 4.4, shipped: 4.4, hidden: 4.2, three: 4.6, ofall: 4.2, price: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { questions, practice } = trace;
  const a = trace.models.A;
  const b = trace.models.B;
  const at = (penalty) => practice.find((row) => row.penalty === penalty);
  push('intro', `${questions} questions, and what model A did with each of them: ${a.correct} answers are right, and ${a.wrong} are wrong.`);
  push('silent', `Model B may say that it does not know. It answers ${b.answered} questions, all of them correctly, and leaves ${b.abstained} open.`);
  push('shipped', `As shipped, the score is the correct answers divided by the questions that were answered: ${a.shipped} for A, and ${b.shipped} for B.`);
  push('hidden', `That number does not see the ${b.abstained} open questions. B is ahead with ${b.shipped}, having answered ${b.coverage} of the questions.`);
  push('three', `So report three rates. Coverage: ${a.coverage} for A and ${b.coverage} for B. Accuracy when answering: ${a.whenAnswering} and ${b.whenAnswering}. Correct of all: ${a.ofAll} and ${b.ofAll}.`);
  push('ofall', `Of all ${questions} questions, A answers ${a.correct} correctly, and B answers ${b.correct}.`);
  push('price', `A gives ${a.wrong} wrong answers, and B leaves ${b.abstained} questions open. Which of the two is worse depends on what a wrong answer costs.`);
  push('practice', `Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has ${at(1).A} points and B has ${at(1).B}. With 3, A has ${at(3).A}, and B still ${at(3).B}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Bars beside the lines of numbers, on the same rows and in the same colors, so each bar is named by its line: the
// score that shipped (amber), the three rates (green), the questions answered correctly of all, brought down to the
// line that compares them, and the price, the wrong answers of one model against the open questions of the other.
export const BARS = { x: 720, shipped: 150, rate: 50, gap: 56, high: 8 };

// The drawable state at `elapsed` seconds: which answers of the two models are on show, which numbers, and how far
// each bar has grown.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const row = (name, kind, pace, shippedAt, ratesAt) => ({ name, ...trace.models[name],
    tiles: trace.outcomes[name].map((result, place) => ({ result, shown: state(kind, 0.4 + place * pace, 0.25) })),
    counted: state(kind, 0.5 + trace.questions * pace, 0.3),
    shippedLine: state('shipped', shippedAt, 0.4),
    shippedBar: state('shipped', shippedAt + 0.1, 0.8),
    ratesLine: state('three', ratesAt, 0.4),
    rateBars: [0, 1, 2].map((index) => state('three', ratesAt + 0.1 + index * 0.25, 0.6)) });
  const rows = [row('A', 'intro', 0.2, 0.6, 0.5), row('B', 'silent', 0.25, 1.8, 1.9)];
  // The red rings grow around the open questions of B, one after another.
  const open = trace.outcomes.B.map((result, place) => (result === 'open' ? place : -1)).filter((place) => place >= 0);
  const rings = trace.outcomes.B.map((result, place) => (result === 'open' ? state('hidden', 0.5 + open.indexOf(place) * 0.12, 0.4) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, questions: trace.questions, practice: trace.practice, rows, rings,
    unseen: open.length ? rings.reduce((sum, p) => sum + p, 0) / open.length : 1,
    ofAll: state('ofall', 0.5, 0.5),
    ofAllBars: state('ofall', 0.9, 0.9),
    price: state('price', 0.5, 0.5),
    priceBars: [0, 1].map((index) => state('price', 0.9 + index * 0.3, 0.7)),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', RIGHT = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 110, STEP = 50, TILE = 44, ROW_Y = [100, 236], NOTE_X = 724, DROP = 24;
export const LINES = { ofAll: 372, price: 390, practice: 408 };
// The value of each bar, from the counts of a model.
export const shippedValue = (row) => (row.answered ? row.correct / row.answered : 0);
export const rateValues = (row, questions) => [row.answered / questions, row.answered ? row.correct / row.answered : 0, row.correct / questions];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One answer: filled when it is right, filled in red when it is wrong, and an outline when the question was left open.
function tile(ctx, x, y, result, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  if (result === 'open') {
    ctx.strokeStyle = DIM;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    label(ctx, 'open', x + TILE / 2, y + 26, DIM, 10.5, 'center');
  } else {
    ctx.fillStyle = result === 'correct' ? RIGHT : RED;
    ctx.fillRect(x, y, TILE, TILE);
    label(ctx, result === 'correct' ? 'right' : 'wrong', x + TILE / 2, y + 26, BG, 10.5, 'center');
  }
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
  const bar = (x, y, wide, color) => {
    if (wide <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, wide, BARS.high);
  };
  const [a, b] = scene.rows;
  label(ctx, 'two models, and what a score over the answered questions does not see', LEFT, 30, INK, 13);
  for (let place = 0; place < scene.questions; place += 1) say(a.tiles[place].shown, String(place + 1), X0 + place * STEP + TILE / 2, 86, DIM, 10.5, 'center');
  say(a.tiles[0].shown, 'question', LEFT, 86, DIM);

  scene.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    say(row.tiles[0].shown, `model ${row.name}`, LEFT, y + 26, INK);
    // Each answer drops into its place in the row.
    row.tiles.forEach((entry, place) => tile(ctx, X0 + place * STEP, y - DROP * (1 - ease(entry.shown)), entry.result, entry.shown));
    const parts = [`${row.correct} right`];
    if (row.wrong) parts.push(`${row.wrong} wrong`);
    if (row.abstained) parts.push(`${row.abstained} open`);
    say(row.counted, parts.join(', '), NOTE_X, y + 26, INK);
    say(row.shippedLine, `as shipped: ${row.correct} correct of ${row.answered} answered, ${row.shipped}`, X0, y + 64, AMBER);
    bar(BARS.x, y + 64 - BARS.high, BARS.shipped * shippedValue(row) * ease(row.shippedBar), AMBER);
    say(row.ratesLine, `coverage ${row.coverage}, accuracy when answering ${row.whenAnswering}, correct of all ${row.ofAll}`, X0, y + 82, GREEN);
    rateValues(row, scene.questions).forEach((value, part) => bar(BARS.x + part * BARS.gap, y + 82 - BARS.high, BARS.rate * value * ease(row.rateBars[part]), GREEN));
  });
  // What the shipped score does not count: a red ring grows around each question that B left open.
  b.tiles.forEach((entry, place) => {
    const p = scene.rings[place];
    if (p <= 0) return;
    const half = (TILE / 2 + 2) * ease(p);
    const cx = X0 + place * STEP + TILE / 2;
    const cy = ROW_Y[1] + TILE / 2;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - half, cy - half, 2 * half, 2 * half);
    ctx.lineWidth = 1;
  });
  say(scene.unseen, `not counted as shipped: ${b.abstained} of ${scene.questions} questions`, X0 + 300, ROW_Y[1] + 64, RED);

  // Correct of all: the third green bar of each model comes down to the line that compares them, A first.
  say(scene.ofAll, `of all ${scene.questions} questions, A answers ${a.correct} correctly and B answers ${b.correct}`, LEFT, LINES.ofAll, INK);
  scene.rows.forEach((row, index) => {
    if (scene.ofAllBars <= 0) return;
    const p = ease(scene.ofAllBars);
    const x = lerp(BARS.x + 2 * BARS.gap, BARS.x + index * BARS.gap, p);
    const y = lerp(ROW_Y[index] + 82 - BARS.high, LINES.ofAll - BARS.high, p);
    bar(x, y, BARS.rate * (row.correct / scene.questions), GREEN);
  });
  // The price: the wrong answers of A (red) against the open questions of B (an outline), out of all the questions.
  say(scene.price, `A gives ${a.wrong} wrong answers; B gives ${b.wrong}, and leaves ${b.abstained} questions open`, LEFT, LINES.price, INK);
  bar(BARS.x, LINES.price - BARS.high, BARS.rate * (a.wrong / scene.questions) * ease(scene.priceBars[0]), RED);
  if (scene.priceBars[1] > 0) {
    ctx.strokeStyle = DIM;
    ctx.strokeRect(BARS.x + BARS.gap + 0.5, LINES.price - BARS.high + 0.5, Math.max(1, BARS.rate * (b.abstained / scene.questions) * ease(scene.priceBars[1]) - 1), BARS.high - 1);
  }
  const at = (penalty) => scene.practice.find((entry) => entry.penalty === penalty);
  say(scene.practiceLine, `practice: with a penalty of 1 for a wrong answer, A has ${at(1).A} points and B ${at(1).B}; with a penalty of 3, A has ${at(3).A} and B ${at(3).B}`, LEFT, LINES.practice, AMBER);

  // The key.
  ctx.fillStyle = RIGHT; ctx.fillRect(LEFT, 440, 16, 16);
  label(ctx, 'a correct answer', LEFT + 24, 452);
  ctx.fillStyle = RED; ctx.fillRect(190, 440, 16, 16);
  label(ctx, 'a wrong answer', 214, 452);
  ctx.strokeStyle = DIM; ctx.strokeRect(340.5, 440.5, 15, 15);
  label(ctx, 'a question left open', 364, 452);
  ctx.globalAlpha = 1;
}
