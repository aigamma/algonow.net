// The lesson's animation, without a DOM: the same piles and corrected as
// solution.py (and both versions of corrected of the practice variation),
// run on the same counts of answers (python/fixtures/checked.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The two letters of a kind of checked answer: what the judge said, and what people said. A kind is two letters, as
// it is where Python takes one apart into two names.
const lettersOf = (kind) => {
  const letters = [...kind];
  if (letters.length !== 2) throw named('ValueError', letters.length < 2 ? 'not enough values to unpack' : 'too many values to unpack');
  return letters;
};
// piles: for each verdict of the judge, how many checked answers it has and how many of them people call good.
export function piles(checked) {
  const seen = { p: 0, f: 0 };
  const good = { p: 0, f: 0 };
  for (const [kind, count] of Object.entries(checked)) {
    const [judge, people] = lettersOf(kind);
    if (!Object.hasOwn(seen, judge) || !'gb'.includes(people)) throw named('ValueError', `checked answers are pg, pb, fg or fb, and not ${judge + people}`);
    if (count < 0) throw named('ValueError', `${count} checked answers of the kind ${judge + people} is no count`);
    seen[judge] += count;
    good[judge] += people === 'g' ? count : 0;
  }
  return { seen, good };
}
// corrected: the pass rate of all answers as people would give it. Each pile of the judge counts for its share of
// the answers, times the share of its checked answers that people call good. A pile without answers needs no
// checked answer, and one with answers needs one.
export function corrected(passed, total, checked) {
  if (!(passed >= 0 && passed <= total) || total === 0) throw named('ValueError', `${passed} of ${total} answers passed is no count`);
  const { seen, good } = piles(checked);
  let rate = 0;
  for (const [verdict, count] of [['p', passed], ['f', total - passed]]) {
    if (count === 0) continue;
    if (seen[verdict] === 0) throw named('ValueError', `no checked answer has the verdict ${verdict}`);
    rate += count / total * good[verdict] / seen[verdict];
  }
  return rate;
}
// piles as the practice files have it: a pile for every letter that the judge wrote, in the order in which the
// letters first came.
export function everyVerdict(checked) {
  const seen = new Map();
  const good = new Map();
  for (const [kind, count] of Object.entries(checked)) {
    const [judge, people] = lettersOf(kind);
    if (!'gb'.includes(people)) throw named('ValueError', `people say g or b of an answer, and not ${people}`);
    if (count < 0) throw named('ValueError', `${count} checked answers of the kind ${judge + people} is no count`);
    seen.set(judge, (seen.get(judge) ?? 0) + count);
    good.set(judge, (good.get(judge) ?? 0) + (people === 'g' ? count : 0));
  }
  return { seen, good };
}
// One pile of the practice files: its share of all answers, times the share of its checked answers that are good.
const pile = (verdict, count, total, { seen, good }) => {
  if (count === 0) return 0;
  if ((seen.get(verdict) ?? 0) === 0) throw named('ValueError', `no checked answer has the verdict ${verdict}`);
  return count / total * good.get(verdict) / seen.get(verdict);
};
const totalOf = (counts) => {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  if (total === 0) throw named('ValueError', 'no answer was judged');
  return total;
};
// corrected as the practice variation ships it: two piles, passed and failed, and an answer with another verdict
// is taken for a failed one.
export function shippedRate(counts, checked) {
  const found = everyVerdict(checked);
  const total = totalOf(counts);
  if (!Object.hasOwn(counts, 'p')) throw named('KeyError', 'p');
  return pile('p', counts.p, total, found) + pile('f', total - counts.p, total, found);
}
// corrected as the answer of the practice variation has it: every verdict that has answers is a pile of its own.
// (A verdict whose name is a whole number would come first here, where Python keeps the order in which the counts
// were written.)
export function everyPile(counts, checked) {
  const found = everyVerdict(checked);
  const total = totalOf(counts);
  let rate = 0;
  for (const [verdict, count] of Object.entries(counts)) rate += pile(verdict, count, total, found);
  return rate;
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));
const lengthOf = (text) => [...text].length;

// The room of the picture: two models with names of seven characters, fewer than a hundred thousand answers of
// each, twenty five checked answers of a pile, and three verdicts in the practice variation.
export const ROOM = { models: 2, name: 7, answers: 99999, cells: 25, verdicts: 3 };

export function buildTrace(data) {
  const { judged, checked, practice } = data;
  const names = Object.keys(judged);
  const known = (list) => list.length === ROOM.models && list.every((name) => lengthOf(name) > 0 && lengthOf(name) <= ROOM.name);
  if (!known(names) || !known(Object.keys(practice.judged))) throw named('ValueError', `two models, each with a name of ${ROOM.name} characters at most`);
  if (names.some((name) => !judged[name].every(Number.isInteger) || judged[name][1] > ROOM.answers)) throw named('ValueError', `whole numbers of answers, ${ROOM.answers} at most`);
  const models = names.map((model) => {
    const [passed, total] = judged[model];
    const rate = corrected(passed, total, checked[model]);
    const { seen, good } = piles(checked[model]);
    if (!Object.values(checked[model]).every(Number.isInteger) || seen.p > ROOM.cells || seen.f > ROOM.cells) throw named('ValueError', `whole numbers of checked answers, ${ROOM.cells} of a pile at most`);
    return { model, passed, total, seen, good, judged: nine(passed / total), corrected: nine(rate), plain: nine((good.p + good.f) / (seen.p + seen.f)) };
  });
  const practiced = Object.keys(practice.judged).map((model) => {
    const counts = practice.judged[model];
    const verdicts = Object.entries(counts);
    if (verdicts.length === 0 || verdicts.length > ROOM.verdicts || verdicts.some(([verdict, count]) => lengthOf(verdict) !== 1 || !Number.isInteger(count) || count < 0 || count > ROOM.answers)) {
      throw named('ValueError', `one to ${ROOM.verdicts} verdicts of one letter, each with a whole number of answers`);
    }
    const { seen, good } = everyVerdict(practice.checked[model]);
    return { model, counts, seen: Object.fromEntries(seen), good: Object.fromEntries(good), shipped: nine(shippedRate(counts, practice.checked[model])), answer: nine(everyPile(counts, practice.checked[model])) };
  });
  return { models, practice: practiced };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The judged rates, the model that is ahead as judged, the checked
// answers, each pile weighed by them, the corrected rates, why the checked answers alone will not do, and the
// practice variation.
const DURATION = { judged: 4.2, ahead: 4.2, checked: 4.4, weighed: 4.2, corrected: 4.4, plain: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A rate as the lesson prints it: 82.7%.
export const percent = (rate) => `${(rate * 100).toFixed(1)}%`;
// A count with a comma before its thousands: 1,000.
export const counted = (count) => (count < 1000 ? String(count) : `${Math.floor(count / 1000)},${String(count % 1000).padStart(3, '0')}`);
// The two models by one of their rates, the better first, with the lead of the better in points; and no first
// model when the two are level.
export function order(trace, rate) {
  const [one, other] = trace.models;
  const lead = Math.abs(one[rate] - other[rate]) * 100;
  if (one[rate] === other[rate]) return { level: true, first: one, second: other, lead };
  return one[rate] > other[rate] ? { level: false, first: one, second: other, lead } : { level: false, first: other, second: one, lead };
}
// Who is ahead by one of the rates, in words.
export const aheadSaid = (found, rate) => (found.level ? `the two models are level at ${percent(found.first[rate])}` : `${found.first.model} is ahead by ${found.lead.toFixed(1)} points`);
// What people found in the checked answers of a model, pile by pile, in words; a pile without a checked answer is
// not named.
export const foundSaid = (row) => [[row.seen.p, `${row.good.p} of ${row.seen.p} that passed`], [row.seen.f, `${row.good.f} of ${row.seen.f} that failed`]].filter(([seen]) => seen > 0).map(([seen, text]) => text).join(' and ');
// How the rule weighs the piles of a model, in words; a pile without answers is not named.
export const weighedSaid = (row) => [[row.passed, `${percent(row.judged)} of the answers passed, and ${row.good.p} in ${row.seen.p} of those are good`],
  [row.total - row.passed, `${percent(1 - row.judged)} failed, and ${row.good.f} in ${row.seen.f} of those are good`]].filter(([count]) => count > 0).map(([count, text]) => text).join('; ');
// The counts of the verdicts of a model, in words: p 760, f 150 and u 90.
export const countsSaid = (counts) => joined(Object.entries(counts).map(([verdict, count]) => `${verdict} ${count}`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [one, other] = trace.models;
  const judged = order(trace, 'judged');
  const fixed = order(trace, 'corrected');
  const shown = judged.first;
  push('judged', `A judge model passed ${counted(one.passed)} of ${counted(one.total)} answers of model ${one.model} and ${counted(other.passed)} of ${counted(other.total)} of model ${other.model}: ${percent(one.judged)} and ${percent(other.judged)}.`);
  push('ahead', `As judged, ${aheadSaid(judged, 'judged')}. But this is the rate of the judge, and a judge that passes bad answers of one model more easily than of the other has made the comparison for you.`);
  push('checked', `People checked some answers of each pile, and called these good: of model ${one.model}, ${foundSaid(one)}; of model ${other.model}, ${foundSaid(other)}.`);
  push('weighed', `The rule weighs each pile by what people found in it. For model ${shown.model}: ${weighedSaid(shown)}.`);
  push('corrected', `That makes ${percent(one.corrected)} for model ${one.model} and ${percent(other.corrected)} for model ${other.model}. Corrected, ${aheadSaid(fixed, 'corrected')}.`);
  push('plain', `The checked answers alone will not do: ${percent(one.plain)} of those of ${one.model} are good, and ${percent(other.plain)} of those of ${other.model}. They are not spread over the piles as all answers are, so each pile has to count for its own share.`);
  const [first, second] = trace.practice;
  push('practice', `Practice variation: the judge has ${several(Object.keys(first.counts).length, 'verdict', 'verdicts')}. As shipped, an answer that is neither passed nor failed counts as failed: ${first.model} is at ${percent(first.shipped)} and ${second.model} at ${
    percent(second.shipped)}. With a pile for every verdict they are at ${percent(first.answer)} and ${percent(second.answer)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

// A row for each model: its name, a bar for all its answers with a mark where the passed pile ends, its judged
// rate and its corrected rate; and under the bar the checked answers of each pile as small boxes, the good ones
// in green.
export const X_NOTE = 28;
export const ROWS = { head: 86, first: 104, pitch: 80, name: 28, bar: 80, wide: 600, high: 16, cells: 30, cell: 7, step: 9, failed: 480, said: [312, 712], judged: 700, fixed: 790, letter: 7, lines: [262, 280, 298] };
export const yOf = (row) => ROWS.first + ROWS.pitch * row;

// The drawable state at `elapsed` seconds: how many rows and boxes are there, how far the green parts have grown,
// how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  // Rings close on the judged rate of the model that is ahead as judged, once its word ahead has come; on the checked
  // answers that the judge passed and people call bad, as what people found comes; and on the corrected rate of the model
  // that is ahead corrected, once its word ahead has come.
  const [rings, ring] = ringsFor(beat.kind, local), judged = order(trace, 'judged'), fixed = order(trace, 'corrected'), count = trace.models.length;
  const beside = (rate, found, x) => ({ box: [x - 3, yOf(trace.models.indexOf(found.first)) + 1, ROWS.letter * (percent(found.first[rate]).length + 6) + 6, 15] });
  if (!judged.level) ring(beside('judged', judged, ROWS.judged), RED, 'ahead', 0.4 + COME);
  trace.models.forEach((row, place) => row.good.p < row.seen.p && ring({ box: [ROWS.bar + ROWS.step * row.good.p - 2, yOf(place) + ROWS.cells - 2, ROWS.step * (row.seen.p - row.good.p) + 2, ROWS.cell + 5] }, RED, 'checked', 2.8));
  if (!fixed.level) ring(beside('corrected', fixed, ROWS.fixed), GREEN, 'corrected', 1.0 + COME);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('judged', 0.4, 1.0) * trace.models.length),
    judgedRates: since('judged', 2.2),
    judgedAhead: since('ahead', 0.4),
    judgedWhy: state('ahead', 1.0, 0.5),
    shippedLine: state('ahead', 2.6, 0.5),
    cells: Math.ceil(state('checked', 0.4, 2.0) * ROOM.cells),
    cellsSaid: since('checked', 2.8),
    grown: state('weighed', 0.4, 1.6),
    fixedRates: since('corrected', 0.4),
    fixedAhead: since('corrected', 1.0),
    fixedWhy: state('corrected', 1.6, 0.5),
    ruleLine: state('corrected', 2.8, 0.5),
    plain: state('plain', 0.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far each row has come, the k-th of n in COME seconds from 0.4 + 1.0 k / n seconds into the first step,
    // the very moment at which the picture at rest takes it in; how far the k-th checked answer of every pile has come, from
    // 0.4 + 2.0 k / 25 seconds into its step; how far the texts that the picture at rest draws whole have come: the judged
    // rates, the red word ahead, what people found, the corrected rates with their head, and the green word ahead; and the rings.
    motion: { rows: Array.from({ length: count }, (_, k) => state('judged', 0.4 + 1.0 * k / count, COME)), cells: Array.from({ length: ROOM.cells }, (_, k) => state('checked', 0.4 + 2.0 * k / ROOM.cells, COME)),
      words: [state('judged', 2.2, COME), state('ahead', 0.4, COME), state('checked', 2.8, COME), state('corrected', 0.4, COME), state('corrected', 1.0, COME)], rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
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
  // What fades in: drawn with its share of the full strength, and the strength is set back after it. In motion it rises
  // into its place as it fades in; and a text that the picture at rest draws whole fades and rises in as its part comes.
  const m = scene.motion;
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color);
    ctx.globalAlpha = 1;
  };
  const whole = (part, text, x, y, color) => say(m ? part : 1, text, x, y, color);
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const [one, other] = trace.models;
  const judged = order(trace, 'judged');
  const fixed = order(trace, 'corrected');
  label_(ctx, `as judged ${aheadSaid(judged, 'judged')}; corrected, ${aheadSaid(fixed, 'corrected')}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a judged rate is the rate of the judge; people check some answers of each pile, and a pile counts for its share', X_NOTE, 50, DIM);

  // The models: a bar for all answers with a mark at the end of the passed pile, the two rates, and the checked answers.
  label_(ctx, 'model', ROWS.name, ROWS.head);
  label_(ctx, 'all answers: those that the judge passed, and those that it failed', ROWS.bar, ROWS.head);
  label_(ctx, 'judged', ROWS.judged, ROWS.head, RED);
  if (scene.fixedRates) whole(m?.words[3], 'corrected', ROWS.fixed, ROWS.head, GREEN);
  // In motion a row grows from the left as its name rises in, and its red mark grows from its middle; the green grows
  // eased; and each checked answer rises into its place as it fades in.
  trace.models.slice(0, scene.rows).forEach((row, place) => {
    const y = yOf(place), come = got(m?.rows, place), grow = m ? ease(come) : 1;
    const edge = ROWS.wide * row.judged;
    whole(come, row.model, ROWS.name, y + 12, INK);
    bar(ROWS.bar, y, ROWS.wide * grow, ROWS.high, TRACK);
    // The good answers of each pile, as far as the green has grown: a share of the pile, by its checked answers.
    if (scene.grown > 0) {
      const green = m ? ease(scene.grown) : scene.grown;
      if (row.good.p > 0) bar(ROWS.bar, y, edge * row.good.p / row.seen.p * green, ROWS.high, GREEN);
      if (row.good.f > 0) bar(ROWS.bar + edge, y, (ROWS.wide - edge) * row.good.f / row.seen.f * green, ROWS.high, GREEN);
    }
    bar(ROWS.bar + edge - 1, y - 3 + (ROWS.high + 6) * (1 - grow) / 2, 2, (ROWS.high + 6) * grow, RED);
    // The checked answers of the two piles, the good ones first.
    [['p', ROWS.bar], ['f', ROWS.failed]].forEach(([verdict, x], pile_) => {
      for (let box = 0; box < Math.min(scene.cells, row.seen[verdict]); box += 1) {
        const cell = got(m?.cells, box);
        ctx.globalAlpha = cell;
        bar(x + ROWS.step * box, y + ROWS.cells + (m ? away(cell) : 0), ROWS.cell, ROWS.cell + 1, box < row.good[verdict] ? GREEN : TRACK);
      }
      ctx.globalAlpha = 1;
      if (scene.cellsSaid && row.seen[verdict] > 0) whole(m?.words[2], `good: ${row.good[verdict]} of ${row.seen[verdict]} ${verdict === 'p' ? 'passed' : 'failed'}`, ROWS.said[pile_], y + ROWS.cells + 8);
    });
    if (scene.judgedRates) whole(m?.words[0], percent(row.judged), ROWS.judged, y + 12, RED);
    if (scene.judgedAhead && !judged.level && row === judged.first) whole(m?.words[1], 'ahead', ROWS.judged + ROWS.letter * (percent(row.judged).length + 1), y + 12, RED);
    if (scene.fixedRates) whole(m?.words[3], percent(row.corrected), ROWS.fixed, y + 12, GREEN);
    if (scene.fixedAhead && !fixed.level && row === fixed.first) whole(m?.words[4], 'ahead', ROWS.fixed + ROWS.letter * (percent(row.corrected).length + 1), y + 12, GREEN);
  });

  // Who is ahead each way, the checked answers alone, the practice variation, and the three results.
  const against = (found, rate) => (found.level ? '' : `: ${percent(found.first[rate])} against ${percent(found.second[rate])}`);
  say(scene.judgedWhy, `as judged ${aheadSaid(judged, 'judged')}${against(judged, 'judged')}`, X_NOTE, ROWS.lines[0], RED);
  say(scene.fixedWhy, `corrected ${aheadSaid(fixed, 'corrected')}${against(fixed, 'corrected')}`, X_NOTE, ROWS.lines[1], GREEN);
  say(scene.plain, `of the checked answers alone ${percent(one.plain)} are good for ${one.model} and ${percent(other.plain)} for ${other.model}: each pile has to count for its own share`, X_NOTE, ROWS.lines[2], DIM);
  const [first, second] = trace.practice;
  say(scene.practice, `practice: ${several(Object.keys(first.counts).length, 'verdict', 'verdicts')} of the judge; ${first.model}: ${countsSaid(first.counts)}; ${second.model}: ${countsSaid(second.counts)}`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: as shipped ${first.model} ${percent(first.shipped)} and ${second.model} ${percent(second.shipped)}; with a pile for every verdict ${first.model} ${percent(first.answer)} and ${second.model} ${percent(second.answer)}`, X_NOTE, 364, AMBER);
  say(scene.shippedLine, `as shipped: the judged rate, and ${aheadSaid(judged, 'judged')}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: each pile weighed by its checked answers, and ${aheadSaid(fixed, 'corrected')}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: every verdict that has answers is a pile of its own, with its own checked answers', X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the judged rate', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: good answers, by what people checked', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
