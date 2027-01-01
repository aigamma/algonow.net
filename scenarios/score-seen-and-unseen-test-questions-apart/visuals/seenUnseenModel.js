// The lesson's animation, without a DOM: the same key, keys_of, split, and
// count_right as solution.py (and the overlap of the practice answer), run on
// the same questions (python/fixtures/questions.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// key: a question in small letters, with only letters, digits, and single spaces left. For the questions of the lesson
// the small letters of JavaScript are the casefold of Python.
export function key(text) {
  let kept = '';
  for (const sign of text.toLowerCase()) if (/[\p{L}\p{N}\s]/u.test(sign)) kept += sign;
  return kept.trim().split(/\s+/).join(' ');
}

// keys_of: the keys of some questions, each one once.
export const keysOf = (questions) => new Set(questions.map(key));

// split: the test items whose question is in the training data, and the others, each in the order of the file.
export function split(test, training) {
  const known = keysOf(training);
  return [test.filter(([question]) => known.has(key(question))), test.filter(([question]) => !known.has(key(question)))];
}

// count_right: how many of some test items were answered right.
export const countRight = (items) => items.filter(([, right]) => right).length;

// overlap, from the practice answer: the share of the words of two questions that both have.
export function overlap(one, other) {
  const first = new Set(key(one).split(' '));
  const second = new Set(key(other).split(' '));
  const both = [...first].filter((word) => second.has(word)).length;
  return both / (first.size + second.size - both);
}

const scoreOf = (items) => ({ right: countRight(items), total: items.length });

export function buildTrace(data) {
  const { training, test, practice } = data;
  const [seen, unseen] = split(test, training);
  const known = keysOf(training);
  const alike = (question) => Math.max(...training.map((other) => overlap(question, other)));
  const again = practice.test.filter(([question]) => alike(question) >= practice.limit);
  const left = practice.test.filter(([question]) => alike(question) < practice.limit);
  return { training: training.length, test: test.map(([question, right]) => ({ question, right, wordForWord: training.includes(question), seen: known.has(key(question)) })),
    shipped: scoreOf(test), seen: scoreOf(seen), unseen: scoreOf(unseen),
    practice: { limit: practice.limit, seen: scoreOf(again), unseen: scoreOf(left), moved: again.filter(([question]) => !known.has(key(question))).map((item) => practice.test.indexOf(item) + 1) } };
}

// ------------------------------------------------------------- what is drawn

export const percent = (score) => `${Math.round(100 * score.right / score.total)}%`;
export const told = (score) => `${score.right} of ${score.total} right (${percent(score)})`;
// "7", "7 and 2", "7, 2, and 10".
export const listOf = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`);
// The numbers of the test questions that are in the training data word for word, and of the ones that only their key finds.
export const wordForWordOf = (trace) => trace.test.flatMap((item, index) => (item.wordForWord ? [index + 1] : []));
export const byKeyOf = (trace) => trace.test.flatMap((item, index) => (item.seen && !item.wordForWord ? [index + 1] : []));

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The questions with their
// answers, the one score that shipped, the questions that are in the training
// data word for word, the ones that their key finds, the two scores apart,
// what they mean, and the practice variation.
const DURATION = { questions: 4.4, shipped: 4.0, exact: 4.4, key: 4.6, apart: 4.8, totals: 4.4, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const exact = wordForWordOf(trace);
  const more = byKeyOf(trace);
  push('questions', `${trace.test.length} test questions, and the answer of the model to each: ${trace.shipped.right} right and ${trace.shipped.total - trace.shipped.right} wrong.`);
  push('shipped', `As shipped, one score for all of them: ${told(trace.shipped)}.`);
  push('exact', `${exact.length} of the test questions are in the training data word for word: the questions ${listOf(exact)}.`);
  push('key', `As keys, in small letters and with single spaces, ${more.length} more are the same question: the questions ${listOf(more)}. That makes ${trace.seen.total} of ${trace.test.length}.`);
  push('apart', `Scored apart: ${trace.seen.right} of ${trace.seen.total} right on the questions that the model has seen, and ${trace.unseen.right} of ${trace.unseen.total}, ${percent(trace.unseen)}, on the ones that it has not.`);
  push('totals', `The ${percent(trace.shipped)} that shipped is a mix of the two. On a question that is new to the model the score is ${percent(trace.unseen)}, and with ${trace.unseen.total} questions that is a rough number.`);
  push('practice', `Practice variation: a question with ${Math.round(100 * trace.practice.limit)}% of its words in common with a training question counts as seen too. Then the unseen side has ${trace.practice.unseen.right} of ${trace.practice.unseen.total} right.`);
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
  // Rings close where the captions point, in the colour of what they mark: on each wrong answer, in red, 0.2 seconds
  // after its row has come whole; on the score as shipped once it is written whole, in red; on the mark of each
  // question that is in the training data word for word, one after another, in violet; around each question that only
  // its key finds, one after another, in violet; on the score of the seen side in violet and on the score of the unseen
  // side in green, each once it is written whole; and, in the step of what the scores mean, on the score as shipped and
  // then on the score of the unseen side again. No more than six marks and five questions get a ring, so that every
  // ring is gone before its step ends. A ring stands 3 px around a text at 6.3 px a character, from 11 px over its foot
  // to 3 px under it.
  const [rings, ring] = ringsFor(beat.kind, local), around = (x, y, text) => ({ box: [x - 3, y - 11, 6.3 * text.length + 6, 14] });
  const scoreOf = (which, score) => around(X_BAR, BAR_TOP[which] + BAR_H + 16, told(score));
  trace.test.forEach((item, index) => { if (!item.right) ring(around(X_ANSWER, rowY(index), 'wrong'), RED, 'questions', 0.6 + (3.0 * (index + 1)) / trace.test.length); });
  ring(scoreOf(0, trace.shipped), RED, 'shipped', 2.0);
  wordForWordOf(trace).slice(0, 6).forEach((number, place) => ring(around(X_SEEN, rowY(number - 1), 'word for word'), VIOLET, 'exact', 1.3 + 0.3 * place));
  byKeyOf(trace).slice(0, 5).forEach((number, place) => ring(around(X_TEXT, rowY(number - 1), trace.test[number - 1].question), VIOLET, 'key', 1.3 + 0.4 * place));
  ring(scoreOf(1, trace.seen), VIOLET, 'apart', 1.9);
  ring(scoreOf(2, trace.unseen), GREEN, 'apart', 3.6);
  ring(scoreOf(0, trace.shipped), RED, 'totals', 2.2);
  ring(scoreOf(2, trace.unseen), GREEN, 'totals', 2.8);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The test questions that are shown so far, with their answers.
    rows: state('questions', 0.4, 3.0) * trace.test.length,
    shippedBar: state('shipped', 0.5, 1.2),
    exact: state('exact', 0.5, 0.6),
    byKey: state('key', 0.5, 0.6),
    seenBar: state('apart', 0.5, 1.2),
    unseenBar: state('apart', 2.2, 1.2),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion the parts above rise into their places as they fade in, the bars grow with an ease, and the rings close.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_NUM = 44, X_TEXT = 56, X_ANSWER = 380, X_SEEN = 446, ROW_TOP = 98, ROW = 21, X_BAR = 600, BAR_W = 260, BAR_H = 14, BAR_TOP = [120, 200, 280];
export const rowY = (index) => ROW_TOP + index * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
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
  // In motion a text that fades in rises DROP px into its place as it does, where at rest it fades in where it stands.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0);
  const rise = (alpha, text, x, y, color) => say(alpha, text, x, y + lift(alpha), color);
  const { trace } = scene;
  label(ctx, 'twelve test questions: one score for all of them, and two scores apart', X_NAME, 30, INK, 13);
  label(ctx, 'a row is a test question with the answer of the model; a mark says that the question is in the training data too', X_NAME, 50, DIM);
  label(ctx, 'test question', X_TEXT, 78, DIM, 9.5);
  label(ctx, 'answer', X_ANSWER, 78, DIM, 9.5);
  label(ctx, 'in the training data', X_SEEN, 78, scene.exact > 0 ? VIOLET : DIM, 9.5);

  trace.test.forEach((item, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const y = rowY(index), up = y + lift(appear);
    ctx.globalAlpha = appear;
    label(ctx, `${index + 1}`, X_NUM, up, DIM, 10.5, 'right');
    label(ctx, item.question, X_TEXT, up, INK);
    label(ctx, item.right ? 'right' : 'wrong', X_ANSWER, up, item.right ? GREEN : RED);
    ctx.globalAlpha = 1;
    // A question that is in the training data: word for word, or only by its key.
    if (item.wordForWord) rise(scene.exact, 'word for word', X_SEEN, y, VIOLET);
    else if (item.seen) rise(scene.byKey, 'the same key', X_SEEN, y, VIOLET);
  });

  // The scores: a bar as long as the share of right answers. In motion its name rises in as it fades in, the bar grows
  // with an ease, and the score under it rises in.
  [[trace.shipped, scene.shippedBar, 'one score, as shipped', RED], [trace.seen, scene.seenBar, 'seen in training', VIOLET], [trace.unseen, scene.unseenBar, 'not seen', GREEN]].forEach(([score, grown, name, color], which) => {
    if (grown <= 0) return;
    const top = BAR_TOP[which];
    ctx.globalAlpha = Math.min(1, grown * 4);
    label(ctx, name, X_BAR, top - 8 + lift(Math.min(1, grown * 4)), color);
    ctx.fillStyle = BAND;
    ctx.fillRect(X_BAR, top, BAR_W, BAR_H);
    ctx.fillStyle = color;
    ctx.fillRect(X_BAR, top, BAR_W * (score.right / score.total) * (m ? ease(grown) : grown), BAR_H);
    ctx.globalAlpha = 1;
    rise(clamp01(grown * 2 - 1), told(score), X_BAR, top + BAR_H + 16, INK);
  });

  rise(scene.shippedLine, `as shipped, one score: ${told(trace.shipped)}`, X_NAME, 372, RED);
  rise(scene.ruleLine, `apart: ${told(trace.seen)} on the questions that are in the training data, and ${told(trace.unseen)} on the others`, X_NAME, 390, GREEN);
  rise(scene.practiceLine, `practice: ${Math.round(100 * trace.practice.limit)}% of the words in common counts as seen too; then ${told(trace.practice.unseen)} on the unseen side`, X_NAME, 408, AMBER);

  // The key.
  let x = X_NAME;
  label(ctx, 'right', x, 449, GREEN);
  label(ctx, 'wrong', x + 44, 449, RED);
  label(ctx, 'the answer of the model', x + 92, 449);
  x += 300;
  label(ctx, 'word for word', x, 449, VIOLET);
  label(ctx, 'the test question is in the training data', x + 98, 449);
  ctx.globalAlpha = 1;
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
