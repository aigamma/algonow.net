// The lesson's animation, without a DOM: the same confusion_matrix, per_class,
// and summarize as solution.py (and the practice answer's weighted average),
// run on the same twenty tickets (python/fixtures/tickets.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const f2 = (x) => x.toFixed(2);

// confusion_matrix from solution.py: matrix[gold label][predicted label].
export function confusionMatrix(gold, predicted, labels) {
  if (gold.length !== predicted.length) throw new Error(`zip() argument 2 is ${predicted.length < gold.length ? 'shorter' : 'longer'} than argument 1`);
  const matrix = {};
  for (const row of labels) {
    matrix[row] = {};
    for (const column of labels) matrix[row][column] = 0;
  }
  gold.forEach((truth, index) => {
    const guess = predicted[index];
    if (!(truth in matrix) || !(guess in matrix)) throw new Error(`unknown label in pair ('${truth}', '${guess}')`);
    matrix[truth][guess] += 1;
  });
  return matrix;
}

export const ratio = (numerator, denominator) => (denominator === 0 ? 0 : numerator / denominator);
const rowTotal = (matrix, label) => Object.values(matrix[label]).reduce((sum, count) => sum + count, 0);

// per_class from solution.py.
export function perClass(matrix, labels) {
  const scores = {};
  for (const label of labels) {
    const correct = matrix[label][label];
    const support = rowTotal(matrix, label);
    let claimed = 0;
    for (const row of labels) claimed += matrix[row][label];
    const precision = ratio(correct, claimed);
    const recall = ratio(correct, support);
    scores[label] = { precision, recall, f1: ratio(2 * precision * recall, precision + recall), support, correct, claimed };
  }
  return scores;
}

// summarize from solution.py (macro) and from practice_answer.py (weighted).
export function summarize(matrix, labels) {
  let correct = 0;
  let total = 0;
  for (const label of labels) {
    correct += matrix[label][label];
    total += rowTotal(matrix, label);
  }
  const scores = perClass(matrix, labels);
  let plain = 0;
  let weighted = 0;
  for (const label of labels) {
    plain += scores[label].f1;
    weighted += scores[label].f1 * scores[label].support;
  }
  return { correct, total, accuracy: ratio(correct, total), macroF1: plain / labels.length, weightedF1: ratio(weighted, total) };
}

function report(gold, predicted, labels) {
  const matrix = confusionMatrix(gold, predicted, labels);
  const scores = perClass(matrix, labels);
  const summary = summarize(matrix, labels);
  const classes = {};
  for (const label of labels) {
    const s = scores[label];
    classes[label] = { correct: s.correct, claimed: s.claimed, support: s.support, precision: six(s.precision), recall: six(s.recall), f1: six(s.f1), weightedTerm: six(s.f1 * s.support) };
  }
  return { matrix, classes, correct: summary.correct, accuracy: six(summary.accuracy), macroF1: six(summary.macroF1), weightedF1: six(summary.weightedF1) };
}

export function buildTrace(data) {
  const { labels, gold, router } = data;
  return {
    labels: [...labels],
    n: gold.length,
    pairs: gold.map((truth, index) => [truth, router[index]]),
    router: report(gold, router, labels),
    baseline: report(gold, gold.map(() => labels[0]), labels),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets appear, every pair
// is counted into the matrix, the diagonal gives accuracy, each class reads
// its row and its column, the three F1 scores are averaged, and a router that
// never thinks is scored the same way; about half a minute.
const INTRO = 3.2;
const INTRO_LATE_AT = 1.7;      // when the "what shipped" caption appears
const TALLY_AT = 0.4;           // inside the tally beat: when the first ticket is counted
const TALLY_STEP = 0.2;         // one ticket
const TALLY_TAIL = 0.8;
const DIAGONAL = 2.6;
const CLASS = 3.2;
const ROW_AT = 0.2;             // inside a class beat: the row lights up (recall)
const COLUMN_AT = 1.2;          // then the column (precision)
const SCORE_AT = 2.0;           // then the class's line of scores
const MACRO = 2.8;
const BASELINE = 3.4;
const PRACTICE = 3.2;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { labels, n, router, baseline } = trace;
  const supports = labels.map((label) => `${router.classes[label].support} ${label}`);
  add({ kind: 'intro',
    caption: `${n} support tickets, each with its gold label above and the router's answer below: ${supports.slice(0, -1).join(', ')}, and ${supports[supports.length - 1]}.`,
    captionLate: `What shipped: one number, accuracy ${f2(router.accuracy)}. It does not say which tickets went to the wrong queue.` }, INTRO);
  add({ kind: 'tally',
    caption: `Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. ${n} tickets, ${n} counts.` },
  TALLY_AT + n * TALLY_STEP + TALLY_TAIL);
  add({ kind: 'diagonal',
    caption: `The diagonal holds the right answers: ${labels.map((label) => router.classes[label].correct).join(' + ')} = ${router.correct} of ${n}. That is accuracy, ${f2(router.accuracy)}.` }, DIAGONAL);
  for (const label of labels) {
    const c = router.classes[label];
    add({ kind: 'class', label,
      caption: `${label}: its row is the ${c.support} gold tickets, ${c.correct} right, so recall is ${f2(c.recall)}. Its column is the ${c.claimed} the router called ${label}, ${c.correct} right, so precision is ${f2(c.precision)}. F1 ${f2(c.f1)}.` }, CLASS);
  }
  const weakest = labels.reduce((a, b) => (router.classes[a].f1 <= router.classes[b].f1 ? a : b));
  const largest = labels.reduce((a, b) => (router.classes[a].support >= router.classes[b].support ? a : b));
  add({ kind: 'macro',
    caption: `Macro F1 is the plain average of the ${labels.length}: (${labels.map((label) => f2(router.classes[label].f1)).join(' + ')}) / ${labels.length} = ${f2(router.macroF1)}. The ${weakest} class, ${router.classes[weakest].support} tickets, weighs as much as ${largest} with ${router.classes[largest].support}.` }, MACRO);
  const neverPredicted = labels.filter((label) => baseline.classes[label].claimed === 0).length;
  add({ kind: 'baseline',
    caption: `A router that answers ${labels[0]} to everything: accuracy ${f2(baseline.accuracy)}, only ${f2(router.accuracy - baseline.accuracy)} below. Macro F1 ${f2(baseline.macroF1)}: ${neverPredicted} classes are never predicted, and a share of nothing counts as zero.` }, BASELINE);
  add({ kind: 'practice',
    caption: `Practice variation: weight each F1 by its support: (${labels.map((label) => `${f2(router.classes[label].f1)} × ${router.classes[label].support}`).join(' + ')}) / ${n} = ${f2(router.weightedF1)}. Beside accuracy ${f2(router.accuracy)}, the weak class is hidden again.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

function emptyMatrix(labels) {
  const matrix = {};
  for (const row of labels) {
    matrix[row] = {};
    for (const column of labels) matrix[row][column] = 0;
  }
  return matrix;
}

// The drawable state at `elapsed` seconds: how many tickets are counted, the
// matrix as it stands, the cell just incremented, the diagonal, the class in
// focus with its row and column, the score lines shown so far, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const at = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const after = (kind) => beatIndex > at(kind);
  const during = (kind) => beatIndex === at(kind);
  const { labels, n } = trace;

  // The tally.
  let tallied = after('tally') ? n : 0;
  if (during('tally') && local >= TALLY_AT) tallied = Math.min(n, Math.floor((local - TALLY_AT) / TALLY_STEP) + 1);
  const counted = emptyMatrix(labels);
  for (let index = 0; index < tallied; index += 1) counted[trace.pairs[index][0]][trace.pairs[index][1]] += 1;
  let current = -1;
  let flash = null;
  if (during('tally') && tallied > 0 && local < TALLY_AT + n * TALLY_STEP + 0.3) {
    current = tallied - 1;
    const since = local - TALLY_AT - current * TALLY_STEP;
    flash = { row: trace.pairs[current][0], column: trace.pairs[current][1], alpha: 1 - 0.6 * clamp01(since / TALLY_STEP) };
  }

  // The matrix on show: the router's, except while the baseline is scored.
  const toBaseline = during('baseline') ? ramp(local, 0.3, 0.9) : 0;
  const fromBaseline = during('practice') ? ramp(local, 0.2, 0.9) : (after('practice') ? 1 : 0);
  const showBaseline = (during('baseline') && toBaseline >= 0.5) || (during('practice') && fromBaseline < 0.5);
  const fade = during('baseline') ? Math.abs(2 * toBaseline - 1) : (during('practice') ? Math.abs(2 * fromBaseline - 1) : 1);
  const matrix = showBaseline ? trace.baseline.matrix : (after('tally') ? trace.router.matrix : counted);

  const diagonal = during('diagonal') ? easeInOut(ramp(local, 0.3, 0.8)) : (after('diagonal') ? 0.6 : 0);
  let focus = null;
  if (beat.kind === 'class') {
    focus = { label: beat.label, row: easeInOut(ramp(local, ROW_AT, 0.5)), column: easeInOut(ramp(local, COLUMN_AT, 0.5)) };
  }
  const firstClass = timeline.beats.findIndex((b) => b.kind === 'class');
  const lines = labels.map((label, order) => {
    const index = firstClass + order;
    const alpha = beatIndex > index ? 1 : (beatIndex === index ? ramp(local, SCORE_AT, 0.4) : 0);
    return { label, alpha, ...trace.router.classes[label] };
  });
  const summary = {
    accuracy: during('diagonal') ? ramp(local, 1.0, 0.5) : (after('diagonal') ? 1 : 0),
    macro: during('macro') ? ramp(local, 0.4, 0.6) : (after('macro') ? 1 : 0),
    baseline: during('baseline') ? ramp(local, 1.4, 0.5) : (after('baseline') ? 1 : 0),
    weighted: during('practice') ? ramp(local, 1.2, 0.5) : 0,
  };
  if (t >= timeline.duration) summary.weighted = 1;

  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  return { t, beatIndex, beat: beat.kind, caption, labels, n, pairs: trace.pairs, tallied, current, flash, matrix, matrixIs: showBaseline ? 'baseline' : 'router',
    fade, diagonal, focus, lines, summary, router: trace.router, baseline: trace.baseline,
    intro: beat.kind === 'intro' ? local : null, finished: t >= timeline.duration };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const CLASS_COLORS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2', '#c9c26a'];   // which class a ticket is, not a judgement
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const STRIP_X = 96, STRIP_PITCH = 21, STRIP_W = 17, GOLD_Y = 58, GUESS_Y = 80, STRIP_H = 14;
const MX = 150, MY = 186, CELL_W = 96, CELL_H = 58;      // the matrix grid
const TABLE_X = 500;
const COLUMNS = [0, 138, 208, 268, 344];                 // class, precision, recall, F1, support (right edges after the first)

function drawStrip(ctx, scene) {
  const colorOf = (label) => CLASS_COLORS[scene.labels.indexOf(label) % CLASS_COLORS.length];
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('gold', 28, GOLD_Y + 11);
  ctx.fillText('router', 28, GUESS_Y + 11);
  scene.pairs.forEach(([truth, guess], index) => {
    const appear = scene.intro === null ? 1 : ramp(scene.intro, 0.1 + index * 0.05, 0.3);
    if (appear <= 0) return;
    const x = STRIP_X + index * STRIP_PITCH;
    ctx.globalAlpha = appear * (scene.beat === 'tally' && index >= scene.tallied ? 0.45 : 1);
    ctx.fillStyle = colorOf(truth);
    ctx.fillRect(x, GOLD_Y, STRIP_W, STRIP_H);
    ctx.fillStyle = colorOf(guess);
    ctx.fillRect(x, GUESS_Y, STRIP_W, STRIP_H);
    if (truth !== guess) {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 2, GOLD_Y - 2, STRIP_W + 4, GUESS_Y + STRIP_H - GOLD_Y + 4);
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
  });
  if (scene.current >= 0) {
    const cx = STRIP_X + scene.current * STRIP_PITCH + STRIP_W / 2;
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.moveTo(cx, GUESS_Y + STRIP_H + 4); ctx.lineTo(cx - 5, GUESS_Y + STRIP_H + 12); ctx.lineTo(cx + 5, GUESS_Y + STRIP_H + 12); ctx.closePath(); ctx.fill();
  }
  // Which color is which class.
  scene.labels.forEach((label, index) => {
    const x = 560 + index * 104;
    ctx.fillStyle = colorOf(label);
    ctx.fillRect(x, GOLD_Y + 12, 10, 10);
    ctx.fillStyle = DIM;
    ctx.fillText(label, x + 16, GOLD_Y + 21);
  });
}

function drawMatrix(ctx, scene) {
  const { labels } = scene;
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText(scene.matrixIs === 'baseline' ? `a router that always answers ${labels[0]}` : 'the router’s answer', MX, MY - 30);
  ctx.textAlign = 'right';
  ctx.fillText('gold label', MX - 10, MY - 12);
  labels.forEach((label, index) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = scene.focus && scene.focus.label === label && scene.focus.column > 0 ? AMBER : INK;
    ctx.fillText(label, MX + index * CELL_W + CELL_W / 2, MY - 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = scene.focus && scene.focus.label === label && scene.focus.row > 0 ? BLUE : INK;
    ctx.fillText(label, MX - 10, MY + index * CELL_H + CELL_H / 2 + 4);
  });
  // The class in focus: its row (recall) and its column (precision).
  if (scene.focus) {
    const index = labels.indexOf(scene.focus.label);
    ctx.globalAlpha = 0.16 * scene.focus.row;
    ctx.fillStyle = BLUE;
    ctx.fillRect(MX, MY + index * CELL_H, CELL_W * labels.length, CELL_H);
    ctx.globalAlpha = 0.18 * scene.focus.column;
    ctx.fillStyle = AMBER;
    ctx.fillRect(MX + index * CELL_W, MY, CELL_W, CELL_H * labels.length);
    ctx.globalAlpha = 1;
  }
  labels.forEach((row, r) => {
    labels.forEach((column, c) => {
      const x = MX + c * CELL_W;
      const y = MY + r * CELL_H;
      if (r === c && scene.diagonal > 0) {
        ctx.globalAlpha = 0.22 * scene.diagonal;
        ctx.fillStyle = GREEN;
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x, y, CELL_W, CELL_H);
      if (scene.flash && scene.flash.row === row && scene.flash.column === column) {
        ctx.globalAlpha = scene.flash.alpha;
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1;
      }
      const count = scene.matrix[row][column];
      ctx.globalAlpha = scene.fade;
      ctx.font = `17px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = count === 0 ? DIM : (r === c ? (scene.diagonal > 0 ? GREEN : INK) : RED);
      ctx.fillText(String(count), x + CELL_W / 2, y + CELL_H / 2 + 6);
      ctx.font = `10.5px ${MONO}`;
      ctx.globalAlpha = 1;
    });
  });
}

function drawScores(ctx, scene) {
  ctx.font = `10.5px ${MONO}`;
  const y0 = MY - 12;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('the router, class by class', TABLE_X, MY - 30);    // these lines stay the router's while the matrix shows the baseline
  ctx.fillText('class', TABLE_X, y0);
  ['precision', 'recall', 'F1', 'support'].forEach((name, index) => {
    ctx.textAlign = 'right';
    ctx.fillText(name, TABLE_X + COLUMNS[index + 1], y0);
  });
  scene.lines.forEach((line, index) => {
    if (line.alpha <= 0) return;
    const y = MY + 20 + index * 28;
    ctx.globalAlpha = line.alpha;
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = `12px ${MONO}`;
    ctx.fillText(line.label, TABLE_X, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = AMBER; ctx.fillText(f2(line.precision), TABLE_X + COLUMNS[1], y);
    ctx.fillStyle = BLUE; ctx.fillText(f2(line.recall), TABLE_X + COLUMNS[2], y);
    ctx.fillStyle = INK; ctx.fillText(f2(line.f1), TABLE_X + COLUMNS[3], y);
    ctx.fillStyle = DIM; ctx.fillText(String(line.support), TABLE_X + COLUMNS[4], y);
    ctx.globalAlpha = 1;
  });
  const { router, baseline, labels, n } = scene;
  const say = (alpha, y, color, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(text, TABLE_X, y);
    ctx.globalAlpha = 1;
  };
  const top = MY + 20 + labels.length * 28 + 12;
  say(scene.summary.accuracy, top, GREEN, `accuracy     ${router.correct} / ${n} = ${f2(router.accuracy)}`);
  say(scene.summary.macro, top + 24, INK, `macro F1     (${labels.map((label) => f2(router.classes[label].f1)).join(' + ')}) / ${labels.length} = ${f2(router.macroF1)}`);
  say(scene.summary.baseline, top + 54, DIM, `always ${labels[0]}: accuracy ${f2(baseline.accuracy)}, macro F1 ${f2(baseline.macroF1)}`);
  say(scene.summary.weighted, top + 78, AMBER, `weighted F1  ${f2(router.weightedF1)} (practice): close to accuracy again`);
}

export function drawScene(ctx, scene) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('confusion matrix: one count per (gold, predicted) pair; recall along a row, precision down a column', 28, 36);
  drawStrip(ctx, scene);
  drawMatrix(ctx, scene);
  drawScores(ctx, scene);
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = GREEN; ctx.fillRect(28, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('right answers (the diagonal)', 44, 467);
  ctx.fillStyle = RED; ctx.fillRect(250, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('wrong queue', 266, 467);
  ctx.fillStyle = BLUE; ctx.fillRect(366, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the row: recall', 382, 467);
  ctx.fillStyle = AMBER; ctx.fillRect(506, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the column: precision', 522, 467);
  ctx.globalAlpha = 1;
}
