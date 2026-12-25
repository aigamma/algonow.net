// The lesson's animation, without a DOM: the same pick, one_order,
// both_orders, and first_picks as solution.py (and the practice answer's
// half_points), run on the same twelve pairs of verdicts
// (python/fixtures/verdicts.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// pick from solution.py: the prompt whose answer was at the position the judge preferred.
export function pick(order, verdict) {
  if (verdict !== 'first' && verdict !== 'second') throw new RangeError(`a verdict is first or second, not ${JSON.stringify(verdict)}`);
  return verdict === 'first' ? order[0] : order[1];
}

const count = (keys) => { const tally = { A: 0, B: 0, tie: 0 }; for (const key of keys) tally[key] += 1; return tally; };

// one_order from solution.py: the wins from one pass alone. What shipped is the pass with "AB".
export const oneOrder = (verdicts, order) => count(verdicts.map(([, aFirst, bFirst]) => pick(order, order === 'AB' ? aFirst : bFirst)));

// both_orders from solution.py: a win only when the judge picks the same prompt in both orders.
export const bothOrders = (verdicts) => count(verdicts.map(([, aFirst, bFirst]) => {
  const once = pick('AB', aFirst);
  const again = pick('BA', bFirst);
  return once === again ? once : 'tie';
}));

// first_picks from solution.py: in how many judgments the judge chose the answer it read first.
export const firstPicks = (verdicts) => verdicts.reduce((sum, [, aFirst, bFirst]) => sum + (pick('AB', aFirst) === 'A' ? 1 : 0) + (pick('BA', bFirst) === 'B' ? 1 : 0), 0);

// half_points from practice_answer.py: half a point for each of the two judgments of a question.
export function halfPoints(verdicts) {
  const points = { A: 0, B: 0 };
  for (const [, aFirst, bFirst] of verdicts) {
    points[pick('AB', aFirst)] += 0.5;
    points[pick('BA', bFirst)] += 0.5;
  }
  return points;
}

export function buildTrace(data) {
  const { verdicts } = data;
  const shipped = oneOrder(verdicts, 'AB');
  const turned = oneOrder(verdicts, 'BA');
  const first = firstPicks(verdicts);
  const points = halfPoints(verdicts);
  return {
    questions: verdicts.map(([question, aFirst, bFirst]) => {
      const once = pick('AB', aFirst);
      const again = pick('BA', bFirst);
      return { question, aFirst: once, bFirst: again, outcome: once === again ? once : 'tie' };
    }),
    shipped: { A: shipped.A, B: shipped.B },
    turned: { A: turned.A, B: turned.B },
    both: bothOrders(verdicts),
    first: { picks: first, judgments: 2 * verdicts.length, percent: (100 * first / (2 * verdicts.length)).toFixed(1) },
    practice: { A: points.A.toFixed(1), B: points.B.toFixed(1) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first pass, the count
// that shipped, the second pass, the comparison of the two, how often the
// first answer was picked, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.2, swap: 4.8, compare: 5.0, bias: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { questions, shipped, turned, both, first, practice } = trace;
  const leader = shipped.A >= shipped.B ? 'A' : 'B';
  push('intro', `${questions.length} questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.`);
  push('shipped', `What shipped counted that one pass: A wins ${shipped.A}, B wins ${shipped.B}. It looks like a clear lead for ${leader}.`);
  push('swap', `Now ask every question again, with B's answer shown first. This time the judge picks A ${turned.A} times and B ${turned.B} times: the lead has changed sides.`);
  push('compare', `A prompt wins a question only when the judge picks it in both orders: A ${both.A}, B ${both.B}. On the other ${both.tie} the judge changed its mind with the order, and those are ties.`);
  push('bias', `Over all ${first.judgments} judgments the judge chose the answer it read first ${first.picks} times, ${first.percent}%. One pass measured that habit as much as it measured the prompts.`);
  push('practice', `Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets ${practice.A} points and B ${practice.B}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
const ROW_FROM = 0.3, ROW_EVERY = 0.28;           // one question after another

// The drawable state at `elapsed` seconds: which questions are on show, which
// passes and outcomes have been drawn, the tallies, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.questions.map((entry, index) => ({ ...entry,
    first: state('intro', ROW_FROM + index * ROW_EVERY, 0.25), second: state('swap', ROW_FROM + index * ROW_EVERY, 0.25), decided: state('compare', ROW_FROM + index * ROW_EVERY, 0.25) }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows,
    shipped: { ...trace.shipped, alpha: state('shipped', 0.5, 0.5) },
    turned: { ...trace.turned, alpha: state('swap', ROW_FROM + rows.length * ROW_EVERY, 0.5) },
    both: { ...trace.both, alpha: state('compare', ROW_FROM + rows.length * ROW_EVERY, 0.5) },
    first: { ...trace.first, alpha: state('bias', 0.5, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const TINT = { A: '#8696b8', B: '#b78cff' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, PASS_X = [110, 290], RESULT_X = 470, TALLY_X = 600;
const TOP = 92, ROW = 25, BOX_W = 34, BOX_H = 18;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The two answers of one judgment, in the order the judge read them. The one it picked is filled.
function drawPass(ctx, x, y, order, picked, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  [...order].forEach((prompt, place) => {
    const boxX = x + place * (BOX_W + 6);
    const chosen = prompt === picked;
    ctx.fillStyle = chosen ? TINT[prompt] : CELL;
    ctx.fillRect(boxX, y, BOX_W, BOX_H);
    ctx.strokeStyle = chosen ? INK : LINE;
    ctx.strokeRect(boxX + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
    label(ctx, prompt, boxX + BOX_W / 2, y + 13, chosen ? BG : DIM, 11, 'center');
  });
  label(ctx, picked === order[0] ? 'first' : 'second', x + 2 * BOX_W + 16, y + 13, DIM);
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'ask the judge in both orders before believing a win', LEFT, 36, INK, 13);
  label(ctx, 'question', LEFT, TOP - 14);
  label(ctx, 'A shown first', PASS_X[0], TOP - 14);
  if (scene.rows[0].second > 0) label(ctx, 'B shown first', PASS_X[1], TOP - 14);
  if (scene.rows[0].decided > 0) label(ctx, 'result', RESULT_X, TOP - 14);
  scene.rows.forEach((row, index) => {
    const y = TOP + index * ROW;
    if (row.first <= 0) return;
    ctx.globalAlpha = row.first;
    label(ctx, row.question, LEFT, y + 13, INK);
    ctx.globalAlpha = 1;
    drawPass(ctx, PASS_X[0], y, 'AB', row.aFirst, row.first);
    drawPass(ctx, PASS_X[1], y, 'BA', row.bFirst, row.second);
    if (row.decided > 0) {
      ctx.globalAlpha = row.decided;
      label(ctx, row.outcome === 'tie' ? 'tie' : `${row.outcome} wins`, RESULT_X, y + 13, row.outcome === 'tie' ? DIM : GREEN);
      ctx.globalAlpha = 1;
    }
  });

  const say = (alpha, text, y, color, size = 10.5) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, TALLY_X, y, color, size);
    ctx.globalAlpha = 1;
  };
  const { shipped, turned, both, first } = scene;
  say(shipped.alpha, 'what shipped: one pass', TOP + 4, AMBER);
  say(shipped.alpha, `A ${shipped.A}, B ${shipped.B}`, TOP + 24, AMBER, 13);
  say(turned.alpha, 'the other pass alone', TOP + 64, DIM);
  say(turned.alpha, `A ${turned.A}, B ${turned.B}`, TOP + 84, INK, 13);
  say(both.alpha, 'both passes agree', TOP + 124, GREEN);
  say(both.alpha, `A ${both.A}, B ${both.B}, ${both.tie} ties`, TOP + 144, GREEN, 13);
  say(first.alpha, 'the first answer was picked', TOP + 184, DIM);
  say(first.alpha, `${first.picks} of ${first.judgments} times (${first.percent}%)`, TOP + 204, INK, 13);
  say(scene.practice, 'practice: half a point a judgment', TOP + 244, AMBER);
  say(scene.practice, `A ${scene.practiceTrace.A}, B ${scene.practiceTrace.B}`, TOP + 264, AMBER, 13);

  // The key.
  ctx.fillStyle = TINT.A; ctx.fillRect(LEFT, 426, BOX_W, BOX_H);
  ctx.strokeStyle = INK; ctx.strokeRect(LEFT + 0.5, 426.5, BOX_W - 1, BOX_H - 1);
  label(ctx, 'A', LEFT + BOX_W / 2, 439, BG, 11, 'center');
  label(ctx, 'the answer the judge picked', LEFT + BOX_W + 10, 439);
  label(ctx, 'in each pair of boxes, the left one is the answer the judge read first', 300, 439);
  label(ctx, 'a pick that stays on the left in both passes follows the position, not the prompt', LEFT, 466);
  ctx.globalAlpha = 1;
}
