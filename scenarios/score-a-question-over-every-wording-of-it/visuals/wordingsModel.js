// The lesson's animation, without a DOM: the same first_wording,
// every_wording, by_wording and ahead as solution.py (and the depends of both
// practice files), run on the same input (python/fixtures/marks.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ramp, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
const count = (marks) => marks.reduce((total, mark) => total + mark, 0);
// first_wording, as shipped: the share of questions whose first wording is answered. No question is no share.
export function firstWording(marks) {
  if (marks.length === 0) throw named('ZeroDivisionError', 'division by zero');
  return count(marks.map((row) => row[0])) / marks.length;
}
// every_wording, the rule: the share of right answers over all the wordings, and the share of questions that are
// answered in every wording. A question with another number of wordings than the first is refused.
export function everyWording(marks) {
  let right = 0;
  let held = 0;
  marks.forEach((row, place) => {
    if (row.length !== marks[0].length) throw named('ValueError', `question ${place + 1} has a row of ${row.length}, and the first a row of ${marks[0].length}`);
    right += count(row);
    if (row.every((mark) => mark)) held += 1;
  });
  if (marks.length === 0) throw named('IndexError', 'list index out of range');
  return [right / (marks.length * marks[0].length), held / marks.length];
}
// by_wording: the share of right answers for the first wordings, for the second ones, and so on. Python walks the
// rows together and stops when one of them is shorter.
export function byWording(marks) {
  if (marks.some((row) => row.length !== marks[0].length)) throw named('ValueError', 'rows of one length');
  return marks.length === 0 ? [] : marks[0].map((mark, place) => count(marks.map((row) => row[place])) / marks.length);
}
// ahead: the name with the highest score, the first of them. The scores are pairs of a name and a score, in the
// order of the dictionary of the lesson.
export function ahead(scores) {
  if (scores.length === 0) throw named('ValueError', 'no score');
  return scores.reduce((best, pair) => (pair[1] > best[1] ? pair : best))[0];
}
// depends of the practice files: as shipped no question, and with the answer the numbers of the questions that
// are answered in some wordings and not in others, counted from 1.
export function depends(marks, answer = true) {
  if (!answer) return [];
  return marks.map((row, place) => [place + 1, row]).filter(([number, row]) => row.some((mark) => mark) && !row.every((mark) => mark)).map(([number]) => number);
}
// A number with one place, as an f-string of Python rounds it. Where the number ends exactly on a 5 after that
// place Python goes to the even digit and toFixed to the larger one; of the two such endings that a number can
// have, a quarter and three quarters, the quarter is the one that differs, so it is rounded down here.
export const onePlace = (value) => (value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value).toFixed(1);
// A share in percent with one place, as the file prints it.
export const percent = (share) => `${onePlace(share * 100)}%`;

// The room of the picture: two models, and two for the practice variation, each with a name of 1 to 8 signs, the
// two names different, and with 2 to 9 questions of 2 to 5 wordings; every row of a model has as many marks as
// its first, both models of a pair have the same numbers of questions and wordings, and a mark is a 0 or a 1.
export const ROOM = { models: 2, name: 8, questions: [2, 9], wordings: [2, 5] };
const isRow = (row, size) => Array.isArray(row) && row.length === size && row.every((mark) => mark === 0 || mark === 1);
const isTable = (marks) => Array.isArray(marks) && marks.length >= ROOM.questions[0] && marks.length <= ROOM.questions[1] && Array.isArray(marks[0]) && marks[0].length >= ROOM.wordings[0] && marks[0].length <= ROOM.wordings[1]
  && marks.every((row) => isRow(row, marks[0].length));
const isPair = (models) => Array.isArray(models) && models.length === ROOM.models && models.every((model) => Array.isArray(model) && model.length === 2 && typeof model[0] === 'string' && model[0].length >= 1 && model[0].length <= ROOM.name && isTable(model[1]))
  && models[0][0] !== models[1][0] && models[0][1].length === models[1][1].length && models[0][1][0].length === models[1][1][0].length;

export function buildTrace(data) {
  if (!isPair(data.models) || !isPair(data.practice)) {
    throw named('ValueError', `${ROOM.models} models, and ${ROOM.models} for the practice variation, with different names of 1 to ${ROOM.name} signs, each with ${ROOM.questions[0]} to ${ROOM.questions[1]} questions of ${ROOM.wordings[0]} to ${ROOM.wordings[1]
    } wordings; both have the same numbers of questions and wordings, and a mark is a 0 or a 1`);
  }
  const models = data.models.map(([name, marks]) => {
    const first = firstWording(marks);
    const [over, held] = everyWording(marks);
    const by = byWording(marks);
    return { name, marks, first, all: over, held, by, text: { first: percent(first), all: percent(over), held: percent(held), by: by.map(percent) },
      counts: { first: count(marks.map((row) => row[0])), right: count(marks.map(count)), asked: count(marks.map((row) => row.length)), held: marks.filter((row) => row.every((mark) => mark)).length } };
  });
  const old = models.find((model) => model.name === ahead(models.map((model_) => [model_.name, model_.first])));
  const fresh = models.find((model) => model.name === ahead(models.map((model_) => [model_.name, model_.all])));
  return { questions: data.models[0][1].length, wordings: data.models[0][1][0].length, models, shipped: { ahead: old.name, text: old.text.first }, rule: { ahead: fresh.name, text: fresh.text.all, held: fresh.text.held },
    practice: { shipped: data.practice.map(([name, marks]) => [name, depends(marks, false)]), answer: data.practice.map(([name, marks]) => [name, depends(marks, true)]) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first wording of every question, the score as shipped, the
// other wordings, the questions that are held, the score of the rule, the two results, and the practice variation.
const DURATION = { first: 4.2, shipped: 4.2, wordings: 4.4, held: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A number of things with its word, the word in the plural unless there is one.
export const some = (number, one, many) => `${number} ${number === 1 ? one : many}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [one, other] = trace.models;
  const size = trace.questions;
  const [[, found], [, more]] = trace.practice.answer;
  push('first', `${size} test questions, each written once, by the team. A 1 is a right answer and a 0 a wrong one. Model ${one.name} answers ${one.counts.first} of them and model ${other.name} ${other.counts.first}.`);
  push('shipped', `As shipped a model is scored on that one wording: ${one.name} has ${one.text.first} and ${other.name} ${other.text.first}. ${trace.shipped.ahead} is ahead, and ships.`);
  push('wordings', `Users ask the same things in their own words. So each question is asked in ${some(trace.wordings - 1, 'more wording', 'more wordings')} with the same right answer. By wording, ${one.name} is right on ${joined(one.text.by)} of the questions, and ${
    other.name} on ${joined(other.text.by)}.`);
  push('held', `A question counts as held only when every wording of it is answered. ${one.name} holds ${one.counts.held} of ${size} questions and ${other.name} ${other.counts.held}. A red box marks a first wording that is right while another wording of its question is wrong.`);
  push('rule', `The rule scores a model over all the wordings. ${one.name} has ${one.counts.right} of ${one.counts.asked} answers right, ${one.text.all}, and ${other.name} ${other.counts.right}, ${other.text.all}.`);
  push('both', `With the rule ${trace.rule.ahead} is ahead, with ${trace.rule.text} over all wordings, and holds ${trace.rule.held} of the questions in every wording. As shipped ${trace.shipped.ahead} was ahead, with ${trace.shipped.text} on the first wording.`);
  push('practice', `Practice variation: which questions depend on the wording? ${some(found.length, 'question', 'questions')} of ${one.name} and ${more.length} of ${other.name} are answered in some wordings and not in others.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part rises into its place in COME seconds as it fades in.
export const COME = 0.4;

// Two tables side by side, one for each model, with a line for each question: its number, its mark in every
// wording, and the word held when every wording is answered. Under the tables stand the counts of the first
// wording and those of the rule.
export const X_NOTE = 28;
export const ROWS = { name: 72, head: 90, top: 110, pitch: 21, right: 468, mark: 48, wide: 40, held: 264, box: 6, boxLeft: 12, boxUp: 7 };
export const LINES = { first: 304, rule: 320 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;
export const baseX = (model) => (model === 0 ? X_NOTE : ROWS.right);
export const markX = (model, wording) => baseX(model) + ROWS.mark + ROWS.wide * wording;

// The drawable state at `elapsed` seconds: how many questions are there, how many of the other wordings, how many
// questions are told as held or not, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.questions;
  // In motion: the part of each question or column, from the moment at which the picture at rest takes it in.
  const each = (kind, span, length) => Array.from({ length }, (_, k) => state(kind, 0.47 + span * k / length, COME));
  // As the red box of a question comes, a red ring closes on each of its wordings that is answered wrongly: what
  // keeps a question whose first wording is right from being held.
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.models.forEach((model, at) => model.marks.forEach((row, place) => {
    if (row[0] === 1) row.forEach((mark, wording) => { if (mark === 0) ring({ box: [markX(at, wording) - 4, rowY(place) - 10, 14, 13] }, RED, 'held', 0.47 + 2.71 * place / size); });
  }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('first', 0.47, 2.71) * trace.questions),
    firstLine: state('shipped', 0.4, 0.5),
    oldResult: state('shipped', 1.6, 0.5),
    columns: Math.ceil(state('wordings', 0.47, 2.7) * (trace.wordings - 1)),
    told: Math.ceil(state('held', 0.47, 2.71) * trace.questions),
    ruleLine: state('rule', 0.4, 0.5),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    finished,
    motion: { rings, rows: each('first', 2.71, size), columns: each('wordings', 2.7, trace.wordings - 1), told: each('held', 2.71, size) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const m = scene.motion;
  // In motion a part that fades in rises into its place as it does.
  const say = (alpha, text, x, y, color = DIM) => faded(alpha, () => label_(ctx, text, x, y + (m ? away(alpha) : 0), color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const [one, other] = trace.models;
  const size = trace.questions;
  const [[, found], [, more]] = trace.practice.answer;
  label_(ctx, `${trace.shipped.ahead} is ahead on the first wording, with ${trace.shipped.text}; over all wordings ${trace.rule.ahead} is ahead, with ${trace.rule.text}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'the first wording of every question was written by the team, and the others by users', X_NOTE, 50, DIM);

  // The two tables. The first wording of a question comes in its turn, then the other wordings, one column after
  // the other. A 1 is bright and a 0 dim. A question that is answered in every wording is told as held, in green
  // with a green box; a first wording that is right while its question is not held has a red box before it.
  trace.models.forEach((model, at) => {
    const x = baseX(at);
    label_(ctx, `model ${model.name}`, x, ROWS.name, INK);
    label_(ctx, 'no.', x, ROWS.head);
    label_(ctx, 'first', markX(at, 0), ROWS.head);
    for (let wording = 1; wording <= scene.columns; wording += 1) say(got(m?.columns, wording - 1), String(wording + 1), markX(at, wording), ROWS.head);
    if (scene.told > 0) say(got(m?.told, 0), 'every', x + ROWS.held, ROWS.head);
    model.marks.slice(0, scene.rows).forEach((row, place) => {
      const y = rowY(place);
      const held = row.every((mark) => mark === 1);
      const come = got(m?.rows, place), told = got(m?.told, place);
      say(come, String(place + 1), x, y);
      row.slice(0, scene.columns + 1).forEach((mark, wording) => say(wording ? got(m?.columns, wording - 1) : come, String(mark), markX(at, wording), y, mark === 1 ? INK : DIM));
      if (place >= scene.told) return;
      // In motion the word held and the box of the question rise in together.
      const top = y - ROWS.boxUp + (m ? away(told) : 0);
      if (held) {
        say(told, 'held', x + ROWS.held, y, GREEN);
        faded(told, () => bar(x + ROWS.held - ROWS.boxLeft, top, ROWS.box, ROWS.box, GREEN));
      } else if (row[0] === 1) faded(told, () => bar(markX(at, 0) - ROWS.boxLeft, top, ROWS.box, ROWS.box, RED));
    });
  });
  if (m) drawRings(ctx, m.rings, (one) => one.box);
  // The counts of the first wording, and those of the rule.
  say(scene.firstLine, `on the first wording ${one.name} answers ${one.counts.first} of ${size} questions and ${other.name} ${other.counts.first}`, X_NOTE, LINES.first, INK);
  say(scene.ruleLine, `over all wordings ${one.name} has ${one.counts.right} of ${one.counts.asked} answers right and ${other.name} ${other.counts.right}; ${one.name} holds ${one.counts.held} of ${size} questions and ${other.name} ${other.counts.held}`, X_NOTE, LINES.rule, GREEN);

  // The practice variation, and the three results.
  say(scene.practiceLine, 'practice: as shipped no question is named', X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: with the answer ${some(found.length, 'question', 'questions')} of ${one.name} and ${more.length} of ${other.name} depend on the wording`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: ${trace.shipped.ahead} is ahead, with ${trace.shipped.text} on the first wording`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: ${trace.rule.ahead} is ahead, with ${trace.rule.text} over all wordings, and holds ${trace.rule.held} of the questions in every wording`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: the questions that depend on the wording are the ones to look at', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the first wording', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: every wording', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
