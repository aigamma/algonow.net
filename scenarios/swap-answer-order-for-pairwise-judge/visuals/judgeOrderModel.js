// The lesson's animation, without a DOM: the same pick, one_order,
// both_orders, and first_picks as solution.py (and the practice answer's
// half_points), run on the same twelve pairs of verdicts
// (python/fixtures/verdicts.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
//
// After each rest the figure replays further sets of verdicts
// (python/fixtures/alternate-inputs.json), each traced the same way by the
// Python suite in alternate-traces.json. refuseInput() and refuse() turn away
// verdicts the captions cannot state truthfully or the canvas has no room for;
// the lesson's own verdicts pass every check.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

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
  refuseInput(data);
  const { verdicts } = data;
  const shipped = oneOrder(verdicts, 'AB');
  const turned = oneOrder(verdicts, 'BA');
  const first = firstPicks(verdicts);
  const points = halfPoints(verdicts);
  const trace = {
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
  refuse(trace);
  return trace;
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

const ROW_FROM = 0.3, ROW_EVERY = 0.28;           // one question after another
// Motion. The judge's pick fills its box after the pair is on show. As shipped, a token leaves the pick of every
// question and goes to the count of its prompt; the other pass does the same at the end of its step. Then the two
// picks of a question meet at its result.
const PICK_AFTER = 0.1, PICK_FOR = 0.3;
const COUNT_AT = 0.3, COUNT_STEP = 0.04, COUNT_FOR = 0.7, SHIPPED_AT = 1.5;
const TURN_AT = 3.7, TURN_STEP = 0.01, TURN_FOR = 0.5, TURNED_AT = 4.32;
const MEET_FOR = 0.5;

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
  const rows = trace.questions.map((entry, index) => {
    const at = ROW_FROM + index * ROW_EVERY;
    return { ...entry,
      first: state('intro', at, 0.25), second: state('swap', at, 0.25), decided: state('compare', at + MEET_FOR - 0.05, 0.25),
      picked: [state('intro', at + PICK_AFTER, PICK_FOR), state('swap', at + PICK_AFTER, PICK_FOR)],
      counted: [state('shipped', COUNT_AT + index * COUNT_STEP, COUNT_FOR), state('swap', TURN_AT + index * TURN_STEP, TURN_FOR)],
      meet: state('compare', at, MEET_FOR) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows,
    shipped: { ...trace.shipped, alpha: state('shipped', SHIPPED_AT, 0.45) },
    turned: { ...trace.turned, alpha: state('swap', TURNED_AT, 0.45) },
    both: { ...trace.both, alpha: state('compare', ROW_FROM + rows.length * ROW_EVERY + MEET_FOR - 0.05, 0.5) },
    first: { ...trace.first, alpha: state('bias', 0.5, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const TINT = { A: '#8696b8', B: '#b78cff' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const PASS_X = [110, 290], RESULT_X = 470, TALLY_X = 600;
export const TOP = 92, ROW = 25, BOX_W = 34, BOX_H = 18, TOKEN = 8;
export const ORDERS = ['AB', 'BA'];               // the order the judge read the two answers in, pass by pass
export const COUNT_Y = [TOP + 24, TOP + 84];      // the counts of the pass that shipped and of the other pass

// The middle of the box the judge picked in a pass, in the row at `y`.
export const pickedAt = (pass, picked, y) => [PASS_X[pass] + ORDERS[pass].indexOf(picked) * (BOX_W + 6) + BOX_W / 2, y + BOX_H / 2];
// Where a token goes in a count line: to the letter of its prompt, in "A 9, B 3".
export const countAt = (prompt, pass) => [TALLY_X + (prompt === 'A' ? 4 : 43), COUNT_Y[pass] - 5];
export const resultAt = (y) => [RESULT_X - 12, y + BOX_H / 2];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The two answers of one judgment, in the order the judge read them. The one it picked is filled, out of its middle
// as `fill` goes from 0 to 1, and then the position it picked is written beside the pair.
function drawPass(ctx, x, y, order, picked, alpha, fill = 1) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  [...order].forEach((prompt, place) => {
    const boxX = x + place * (BOX_W + 6);
    const chosen = prompt === picked && fill > 0;
    if (chosen && fill >= 1) {
      ctx.fillStyle = TINT[prompt];
      ctx.fillRect(boxX, y, BOX_W, BOX_H);
    } else {
      ctx.fillStyle = CELL;
      ctx.fillRect(boxX, y, BOX_W, BOX_H);
      if (chosen) {
        const size = ease(fill);
        ctx.fillStyle = TINT[prompt];
        ctx.fillRect(boxX + (BOX_W * (1 - size)) / 2, y + (BOX_H * (1 - size)) / 2, BOX_W * size, BOX_H * size);
      }
    }
    ctx.strokeStyle = chosen && fill >= 1 ? INK : LINE;
    ctx.strokeRect(boxX + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
    label(ctx, prompt, boxX + BOX_W / 2, y + 13, chosen && fill >= 0.5 ? BG : DIM, 11, 'center');
  });
  if (fill > 0) {
    ctx.globalAlpha = alpha * clamp01(2 * fill);
    label(ctx, picked === order[0] ? 'first' : 'second', x + 2 * BOX_W + 16, y + 13, DIM);
  }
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
  // The tokens of the picks, drawn first so that they leave from under the box of the pick: to the count of their
  // prompt, and in the comparison to the result of their question.
  const token = (prompt, from, to, progress) => {
    if (!(progress > 0 && progress < 1)) return;
    const p = ease(progress);
    ctx.fillStyle = TINT[prompt];
    ctx.fillRect(lerp(from[0], to[0], p) - TOKEN / 2, lerp(from[1], to[1], p) - TOKEN / 2, TOKEN, TOKEN);
  };
  scene.rows.forEach((row, index) => {
    const y = TOP + index * ROW;
    const from = [pickedAt(0, row.aFirst, y), pickedAt(1, row.bFirst, y)];
    token(row.aFirst, from[0], countAt(row.aFirst, 0), row.counted[0]);
    token(row.bFirst, from[1], countAt(row.bFirst, 1), row.counted[1]);
    token(row.aFirst, from[0], resultAt(y), row.meet);
    token(row.bFirst, from[1], resultAt(y), row.meet);
  });
  scene.rows.forEach((row, index) => {
    const y = TOP + index * ROW;
    if (row.first <= 0) return;
    ctx.globalAlpha = row.first;
    label(ctx, row.question, LEFT, y + 13, INK);
    ctx.globalAlpha = 1;
    drawPass(ctx, PASS_X[0], y, 'AB', row.aFirst, row.first, row.picked[0]);
    drawPass(ctx, PASS_X[1], y, 'BA', row.bFirst, row.second, row.picked[1]);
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

// ------------------------------------------------------------------ limits

// refuseInput() and refuse() turn away verdicts the figure cannot draw truthfully: the captions would say what is not
// so, or the canvas has no room for them. refuseInput() looks at the input before the lesson's functions run on it,
// and refuse() at what they give. The lesson's own verdicts pass every check, and so do the further inputs.
export const MAX_QUESTIONS = 12;   // in the second pass the twelfth pick is filled at 3.78 s, before its token leaves at 3.81 s
export const MAX_NAME = 10;        // a name is written from 28 px at 6.3 px a letter: ten end at 91 px, before the boxes at 110 px
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const why = (text) => { throw new Error(`these verdicts cannot be drawn truthfully: ${text}`); };
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isVerdict = (verdict) => verdict === 'first' || verdict === 'second';

export function refuseInput(data) {
  const verdicts = data && typeof data === 'object' ? data.verdicts : undefined;
  // One row a question, 0.28 s after the one before: in the second pass the pick of a thirteenth would still be filling
  // when its token leaves for the count at 3.82 s. And the intro speaks of the questions in the plural.
  const count = Array.isArray(verdicts) ? verdicts.length : 0;
  if (count < 2 || count > MAX_QUESTIONS) why(`it has ${plural(count, 'question')}: the figure draws two to twelve, one to a row, as the captions count them in the plural, and in the second pass the pick of a thirteenth would still be filling at 3.82 s, when its token leaves for the count`);
  const shapeless = verdicts.find((row) => !Array.isArray(row) || row.length !== 3);
  if (shapeless !== undefined) why(`the row ${JSON.stringify(shapeless)} is not a question and its two verdicts`);
  const nameless = verdicts.find(([name]) => typeof name !== 'string' || name.length > MAX_NAME || !NAME.test(name));
  if (nameless !== undefined) why(`the question ${JSON.stringify(nameless[0])} is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px`);
  const unread = verdicts.find(([, aFirst, bFirst]) => !isVerdict(aFirst) || !isVerdict(bFirst));
  if (unread !== undefined) why(`the question ${unread[0]} has the verdicts ${JSON.stringify(unread.slice(1))}: a verdict is first or second`);
  const names = verdicts.map(([name]) => name);
  const twice = names.find((name, index) => names.indexOf(name) !== index);
  if (twice !== undefined) why(`the question ${twice} is in the verdicts twice: each row is one question, known by its name`);
}

export function refuse(trace) {
  const { questions, shipped, turned, first } = trace;
  // What the captions say: what shipped looks like a clear lead for A, the prompt shown first, and in the other pass
  // the lead changes sides.
  if (shipped.A < 2 * shipped.B) why(`as shipped, A wins ${shipped.A} and B ${shipped.B}: the captions tell of a clear lead for A, the prompt shown first, which takes twice as many wins as B or more`);
  // A token of B goes to where the letter B is in a count line such as "A 9, B 3": an A of two digits moves it on.
  if (shipped.A > 9) why(`as shipped, A wins ${shipped.A}: the tokens of B go to where the letter B is in a count line such as "A 9, B 3", and a count of A of two digits moves that letter on`);
  if (turned.B <= turned.A) why(`in the other pass the judge picks A ${turned.A} times and B ${turned.B}: the caption says the lead has changed sides`);
  if (turned.A === 1) why('in the other pass the judge picks A once: the caption counts its picks of A in the plural');
  // The share of first picks is written to one place: halfway between two tenths, toFixed rounds up and Python's
  // format to even.
  if ((1000 * first.picks) % questions.length === 0 && ((1000 * first.picks) / questions.length) % 2 === 1) why(`the judge chose the answer it read first ${first.picks} times in ${first.judgments}, ${(100 * first.picks / first.judgments).toFixed(2)}%, halfway between two tenths, where JavaScript's toFixed and Python's format can round it apart`);
  // Under these limits the other claims hold for every set of verdicts: two ties or more, a habit of picking the first
  // answer more than half the time, and no caption read faster than sixty characters a second. A test goes through
  // every count of up to twelve questions.
}
