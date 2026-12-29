// The lesson's animation, without a DOM: the same chance_of, picked, plain,
// weighted and share as solution.py (and the effective of both practice
// files), run on the same input (python/fixtures/prompts.json), recorded as
// a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ramp, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// chance_of: the chance that a prompt is sent to the teacher, by the margin of the student.
export const chanceOf = (margin) => (margin < 0.2 ? 1 : (margin < 0.5 ? 0.5 : 0.25));
// A generator that hands out the numbers that were given to it, in their order. The picture has no generator with
// a seed, so the numbers that the one of the lesson hands out first are in the fixture.
export const given = (numbers) => { let at = 0; return { random: () => { at += 1; return numbers[at - 1]; } }; };
// picked: each prompt is picked when its draw is below its chance, and comes with that chance.
export function picked(prompts, rng) {
  const labeled = [];
  for (const [number, margin, agrees] of prompts) {
    const chance = chanceOf(margin);
    if (rng.random() < chance) labeled.push([number, margin, chance, agrees]);
  }
  return labeled;
}
// plain, as shipped: on how many rows the student agrees, which the last part of a row says, and how many rows
// there are.
export const plain = (rows) => [rows.filter((row) => row[row.length - 1]).length, rows.length];
// A number with a point, as Python writes one that has nothing after it.
const pointed = (value) => (Number.isInteger(value) ? `${value}.0` : String(value));
// weighted, the rule: a label counts for one over the chance it was picked with. The weight of the labels on which
// the student agrees, and the weight of all of them. A chance that is no chance is refused; and what is no number
// cannot be compared with one, which in Python is a TypeError.
export function weighted(labeled) {
  let agreed = 0;
  let total = 0;
  for (const [number, margin, chance, agrees] of labeled) {
    if (typeof chance !== 'number') throw named('TypeError', 'a chance is a number');
    if (!(chance > 0 && chance <= 1)) throw named('ValueError', `prompt ${number} has a chance of ${pointed(chance)}`);
    total += 1 / chance;
    if (agrees) agreed += 1 / chance;
  }
  return [agreed, total];
}
// A number with one place, as an f-string of Python rounds it. Where the number ends exactly on a 5 after that
// place Python goes to the even digit and toFixed to the larger one; of the two such endings that a number can
// have, a quarter and three quarters, the quarter is the one that differs, so it is rounded down here.
export const onePlace = (value) => (value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value).toFixed(1);
// share: a part of a whole in percent. A share of nothing is a division by zero, as in Python.
export function share(part, whole) {
  if (whole === 0) throw named('ZeroDivisionError', 'division by zero');
  return `${onePlace(100 * part / whole)}%`;
}
// effective of the practice files: as shipped the number of labels, and with the answer the square of the sum of
// their weights over the sum of the squares, which is nothing for no label.
export function effective(labeled, answer = true) {
  if (!answer) return labeled.length;
  let total = 0;
  let squares = 0;
  for (const [number, margin, chance] of labeled) {
    if (chance === 0) throw named('ZeroDivisionError', 'division by zero');
    total += 1 / chance;
    squares += (1 / chance) * (1 / chance);
  }
  return squares === 0 ? 0 : total * total / squares;
}
// For each chance, in the order in which it first comes: how many prompts have it, how many of them were picked,
// and what the picked ones weigh together.
export function groupsOf(prompts, labeled) {
  const found = new Map();
  for (const [number, margin] of prompts) {
    const chance = chanceOf(margin);
    if (!found.has(chance)) found.set(chance, [0, 0, 0]);
    found.get(chance)[0] += 1;
  }
  for (const [number, margin, chance] of labeled) {
    found.get(chance)[1] += 1;
    found.get(chance)[2] += 1 / chance;
  }
  return [...found].map(([chance, counts]) => [chance, ...counts]);
}
// The weights of some labels, in the order in which they first come, each with how many labels have it.
export function countsOf(labeled) {
  const found = new Map();
  for (const [number, margin, chance] of labeled) found.set(1 / chance, (found.get(1 / chance) ?? 0) + 1);
  return [...found];
}

// The room of the picture: 2 to 20 prompts and 1 to 20 labels of the practice variation, each with a whole id from
// 1 to 99, once, a margin from 0 to 1 with two places at most, and true or false for whether the student agrees;
// a whole seed that is not below zero; for each prompt a draw, a number that is at least 0 and below 1; and for
// each label of the practice variation one of the three chances of the lesson. A margin that is a text is refused
// by not being equal to itself rounded, and has no check of its own.
export const ROOM = { prompts: [2, 20], practice: [1, 20], id: 99, places: 2, chances: [1, 0.5, 0.25] };
const isRow = (row, size) => Array.isArray(row) && row.length === size && Number.isInteger(row[0]) && row[0] >= 1 && row[0] <= ROOM.id && row[1] >= 0 && row[1] <= 1 && Math.round(row[1] * 10 ** ROOM.places) / 10 ** ROOM.places === row[1]
  && typeof row[size - 1] === 'boolean';
const fits = (rows, [least, most], size) => Array.isArray(rows) && rows.length >= least && rows.length <= most && rows.every((row) => isRow(row, size)) && new Set(rows.map((row) => row[0])).size === rows.length;

export function buildTrace(data) {
  if (!fits(data.prompts, ROOM.prompts, 3) || !fits(data.practice, ROOM.practice, 4) || !data.practice.every((row) => ROOM.chances.includes(row[2]))) {
    throw named('ValueError', `${ROOM.prompts[0]} to ${ROOM.prompts[1]} prompts and ${ROOM.practice[0]} to ${ROOM.practice[1]} labels of the practice variation, each with an id from 1 to ${ROOM.id}, once, a margin from 0 to 1 with ${ROOM.places
    } places at most, and true or false for whether the student agrees; a label of the practice variation has a chance of ${ROOM.chances.join(', ')}`);
  }
  if (!Number.isInteger(data.seed) || data.seed < 0 || !Array.isArray(data.draws) || data.draws.length !== data.prompts.length || !data.draws.every((draw) => typeof draw === 'number' && draw >= 0 && draw < 1)) {
    throw named('ValueError', 'a whole seed that is not below zero, and for each prompt a draw: a number that is at least 0 and below 1');
  }
  const { seed, prompts, draws, practice } = data;
  const labeled = picked(prompts, given(draws));
  const sent = new Map(labeled.map(([number, margin, chance]) => [number, chance]));
  const rows = prompts.map(([number, margin, agrees], place) => ({ id: number, margin, agrees, chance: chanceOf(margin), draw: draws[place], picked: sent.has(number), weight: sent.has(number) ? 1 / sent.get(number) : null }));
  const [agreed, size] = plain(labeled);
  const [heavy, total] = weighted(labeled);
  const [truth, traffic] = plain(prompts);
  const worth = effective(practice, true);
  return { seed, prompts: rows, groups: groupsOf(prompts, labeled), shipped: { agreed, size, share: share(agreed, size) }, rule: { agreed: heavy, total, share: share(heavy, total) }, truth: { agreed: truth, size: traffic, share: share(truth, traffic) },
    practice: { labeled: practice, shipped: effective(practice, false), answer: worth, text: onePlace(worth), counts: countsOf(practice) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The prompts, the chance of each, the draws that pick them, the plain
// count that shipped, the weights of the rule, the two results, and the practice variation.
const DURATION = { prompts: 4.2, chances: 4.2, draws: 4.4, shipped: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A number of things with its word, the word in the plural unless there is one.
export const some = (count, one, many) => `${count} ${count === 1 ? one : many}`;
// A chance and a draw as the picture writes them: a chance with two places, and of a draw its first three, cut
// off and not rounded, so that a draw just below its chance is never written as that chance.
export const twoPlaces = (value) => value.toFixed(2);
export const shownDraw = (draw) => (Math.floor(draw * 1000) / 1000).toFixed(3);
// How many prompts of each chance were sent, and what the labels weigh, in words.
export const sentWords = (groups) => joined(groups.map(([chance, size, sent], place) => (place === 0 ? `${sent} of ${some(size, 'prompt', 'prompts')} with a chance of ${twoPlaces(chance)}` : `${sent} of ${size} with ${twoPlaces(chance)}`)));
export const weightWords = (groups) => joined(groups.map(([chance, size, sent]) => `${sent} x ${onePlace(1 / chance)}`));
// The sum of the weights of the practice labels, and the sum of their squares.
export const sums = (counts) => [counts.reduce((total, [weight, count]) => total + weight * count, 0), counts.reduce((total, [weight, count]) => total + weight * weight * count, 0)];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.prompts.length;
  const margins = trace.prompts.map((row) => row.margin);
  const { shipped, rule, truth, practice } = trace;
  const last = trace.groups[trace.groups.length - 1];
  const [total, squares] = sums(practice.counts);
  push('prompts', `${size} prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from ${twoPlaces(Math.min(...margins))} to ${twoPlaces(Math.max(...margins))}.`);
  push('chances', 'A label of the teacher costs a call, so not every prompt is sent. The chance of a prompt depends on its margin: 1.00 below a margin of 0.2, 0.50 below 0.5, and 0.25 from there on. No chance is zero.');
  push('draws', `Each prompt draws a number from 0 to 1, here with the seed ${trace.seed}, and is sent when the number is below its chance. ${shipped.size} of ${size} prompts are sent: ${sentWords(trace.groups)}.`);
  push('shipped', `The teacher labels the ${some(shipped.size, 'prompt', 'prompts')} that ${shipped.size === 1 ? 'was' : 'were'} sent, and the student agrees on ${shipped.agreed}. As shipped every label counts for 1: ${shipped.agreed} of ${shipped.size}, ${shipped.share
  }. But the labels are not the traffic: the unsure prompts are all there.`);
  push('rule', `The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of ${twoPlaces(last[0])} stands for ${some(1 / last[0], 'prompt', 'prompts')} like it. The weights, ${weightWords(trace.groups)}, make ${
    onePlace(rule.total)}, for the ${size} prompts.`);
  push('both', `By weight the student agrees on ${onePlace(rule.agreed)} of ${onePlace(rule.total)}, ${rule.share}. On all ${size} prompts, which only a table that is made up knows, it is ${truth.agreed} of ${truth.size}, ${truth.share}. As shipped it was ${
    shipped.share}.`);
  push('practice', `Practice variation: weights have a price. ${some(practice.labeled.length, 'label counts', 'labels count')} as ${practice.text} of equal weight: the square of the sum of the weights, ${onePlace(total)}, over the sum of their squares, ${
    onePlace(squares)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a cell rises into its place in COME seconds as it fades in.
export const COME = 0.4;

// A line for each prompt, ten to a half of the picture: its id, its margin, its chance, its draw, whether the
// student agrees, what the label counts for as shipped, and its weight by the rule. Under the lines stand the
// prompts that were sent, by chance, and what their weights make.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 92, pitch: 21, half: 10, right: 468, margin: 28, chance: 82, draw: 136, agrees: 190, shipped: 262, rule: 342, box: 6, boxLeft: 12, boxUp: 7 };
export const LINES = { sent: 304, weights: 320 };
export const rowY = (place) => ROWS.top + ROWS.pitch * (place % ROWS.half);
export const rowX = (place) => (place < ROWS.half ? X_NOTE : ROWS.right);

// The drawable state at `elapsed` seconds: how many prompts are there, how many have their chance, their draw,
// their plain count and their weight, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.prompts.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('prompts', 0.47, 2.71) * size),
    chances: Math.ceil(state('chances', 0.47, 2.71) * size),
    drawn: Math.ceil(state('draws', 0.47, 2.71) * size),
    sentLine: state('draws', 3.4, 0.5),
    counted: Math.ceil(state('shipped', 0.47, 2.71) * size),
    oldResult: state('shipped', 3.4, 0.5),
    ruled: Math.ceil(state('rule', 0.47, 2.71) * size),
    weightsLine: state('rule', 3.4, 0.5),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    finished,
    // In motion: how far each cell of the column that the step tells has come, from the moment it is there.
    motion: { come: trace.prompts.map((row, k) => ramp(local, 0.47 + 2.71 * k / size, COME)) } };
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
  // In motion a line that fades in rises into its place as it does.
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y + (m ? away(alpha) : 0), color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const size = trace.prompts.length;
  const { shipped, rule, truth, practice } = trace;
  const [total, squares] = sums(practice.counts);
  label_(ctx, `the student agrees on ${shipped.share} of the labeled prompts, and on ${rule.share} by weight; on all ${size} it is ${truth.share}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'every unsure prompt is sent to the teacher and a part of the sure ones, so the labels are not the traffic', X_NOTE, 50, DIM);

  // The heads of the columns, over each half that has prompts.
  [X_NOTE, ROWS.right].slice(0, size > ROWS.half ? 2 : 1).forEach((x) => {
    label_(ctx, 'id', x, ROWS.head);
    label_(ctx, 'margin', x + ROWS.margin, ROWS.head);
    if (scene.chances > 0) label_(ctx, 'chance', x + ROWS.chance, ROWS.head);
    if (scene.drawn > 0) {
      label_(ctx, 'draw', x + ROWS.draw, ROWS.head);
      label_(ctx, 'agrees', x + ROWS.agrees, ROWS.head);
    }
    if (scene.counted > 0) label_(ctx, 'as shipped', x + ROWS.shipped - ROWS.boxLeft, ROWS.head);
    if (scene.ruled > 0) label_(ctx, 'the rule', x + ROWS.rule - ROWS.boxLeft, ROWS.head);
  });
  // The prompts, as far as they have come. A prompt that was not sent says so and has no count. A label counts
  // for 1 as shipped, in red with a box where the rule gives it another weight; its weight by the rule is green,
  // with a green box.
  trace.prompts.slice(0, scene.rows).forEach((row, place) => {
    const x = rowX(place);
    // In motion a cell of the column that the step tells rises into its place as it fades in.
    const cell = (kind, draw) => { const p = m && scene.beat === kind ? m.come[place] : 1; faded(p, () => draw(rowY(place) + (m ? away(p) : 0))); };
    cell('prompts', (y) => {
      label_(ctx, String(row.id), x, y, INK);
      label_(ctx, twoPlaces(row.margin), x + ROWS.margin, y, INK);
    });
    if (place < scene.chances) cell('chances', (y) => label_(ctx, twoPlaces(row.chance), x + ROWS.chance, y));
    if (place < scene.drawn) {
      cell('draws', (y) => {
        label_(ctx, shownDraw(row.draw), x + ROWS.draw, y, row.picked ? INK : DIM);
        if (!row.picked) label_(ctx, 'not sent', x + ROWS.agrees, y);
      });
    }
    if (row.picked && place < scene.counted) {
      const same = row.weight === 1;
      cell('shipped', (y) => {
        label_(ctx, row.agrees ? 'yes' : 'no', x + ROWS.agrees, y, INK);
        label_(ctx, '1', x + ROWS.shipped, y, same ? INK : RED);
        if (!same) bar(x + ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);
      });
    }
    if (row.picked && place < scene.ruled) {
      cell('rule', (y) => {
        label_(ctx, onePlace(row.weight), x + ROWS.rule, y, GREEN);
        bar(x + ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);
      });
    }
  });
  // The prompts that were sent, by chance, and what their weights make.
  say(scene.sentLine, `sent to the teacher: ${sentWords(trace.groups)}`, X_NOTE, LINES.sent, INK);
  say(scene.weightsLine, `a label counts for 1 over its chance: ${weightWords(trace.groups)} make ${onePlace(rule.total)}, for the ${size} prompts`, X_NOTE, LINES.weights, GREEN);

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: as shipped ${some(practice.labeled.length, 'label counts', 'labels count')} as ${onePlace(practice.shipped)}, as if every label had the same weight`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: with the answer ${some(practice.labeled.length, 'label counts', 'labels count')} as ${practice.text} of equal weight: the square of ${onePlace(total)} over ${onePlace(squares)}`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: the student agrees on ${shipped.agreed} of ${some(shipped.size, 'labeled prompt', 'labeled prompts')}, ${shipped.share}`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: on ${onePlace(rule.agreed)} of ${onePlace(rule.total)} by weight, ${rule.share}; on all ${size} prompts it is ${truth.agreed} of ${truth.size}, ${truth.share}`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: labels of unequal weight are worth fewer labels', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: every label counts for 1', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: 1 over the chance it was picked with', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
