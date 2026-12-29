// The lesson's animation, without a DOM: the same score, differing, and
// checked as solution.py (and both versions of to_check of the practice
// variation), run on the same twelve test cases
// (python/fixtures/cases.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// score: how many answers are the gold label of their case. Labels are kept by case, in the order of the cases.
export const score = (answers, gold) => Object.keys(gold).filter((name) => answers[name] === gold[name]).length;
// differing: the cases where the two models give different answers, in the order of the cases.
export const differing = (old, fresh) => Object.keys(old).filter((name) => old[name] !== fresh[name]);
// checked: the gold labels after a person has looked at `cases`: a copy with the wrong labels corrected, and the
// cases that changed.
export function checked(gold, cases, person) {
  const fixed = { ...gold }, changed = [];
  for (const name of cases) {
    if (person[name] !== fixed[name]) { fixed[name] = person[name]; changed.push(name); }
  }
  return [fixed, changed];
}
// to_check of the practice answer: the cases where the models differ, and every third case on which they agree,
// beginning with the first of those.
export function toCheck(old, fresh) {
  const cases = [];
  let agreed = 0;
  for (const name of Object.keys(old)) {
    if (old[name] !== fresh[name]) cases.push(name);
    else { if (agreed % 3 === 0) cases.push(name); agreed += 1; }
  }
  return cases;
}

export function buildTrace(data) {
  const gold = {}, old = {}, fresh = {}, person = {};
  for (const [name, label, first, second, said] of data.cases) { gold[name] = label; old[name] = first; fresh[name] = second; person[name] = said; }
  const cases = differing(old, fresh);
  const [fixed, changed] = checked(gold, cases, person);
  const practiceOf = (list) => { const [after, moved] = checked(gold, list, person); return { cases: list, changed: moved, old: score(old, after), new: score(fresh, after) }; };
  return { cases: data.cases,
    shipped: { old: score(old, gold), new: score(fresh, gold) },
    rule: { cases, changed, fixed: data.cases.map((row) => fixed[row[0]]), old: score(old, fixed), new: score(fresh, fixed) },
    truth: { old: score(old, person), new: score(fresh, person), left: Object.keys(gold).filter((name) => fixed[name] !== person[name]) },
    practice: { sample: data.sample, shipped: practiceOf(differing(old, fresh)), answer: practiceOf(toCheck(old, fresh)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The cases, the scores as shipped, the cases where the models
// differ, what the person says, the scores after the correction, what is left, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.2, differ: 4.4, person: 4.4, fixed: 4.4, left: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// By how much each score is over the true one after the rule: the same number for both models.
export const offBy = (trace) => trace.rule.old - trace.truth.old;
// Which model is ahead, in words.
const ahead = (old, fresh) => (fresh > old ? `the new model is ${fresh - old} ahead` : (old > fresh ? `the old model is ${old - fresh} ahead` : 'the two models are level'));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { cases, shipped, rule, truth, practice } = trace;
  const count = cases.length, looked = rule.cases.length;
  const copies = rule.changed.length > 0 && rule.changed.every((name) => { const row = cases.find((one) => one[0] === name); return row[1] === row[2]; });
  push('start', `Orbit compares a new ticket model with the old one on ${several(count, 'test case', 'test cases')}. Each case has a gold label, which the old model proposed and a person kept or changed in a hurry.`);
  push('shipped', `As shipped, both models are scored on the gold labels as they are: the old model has ${shipped.old} of ${count} and the new one ${shipped.new}, so ${ahead(shipped.old, shipped.new)}.`);
  push('differ', looked
    ? `With the rule, list the cases where the two models give different answers: ${all(rule.cases)}. Only ${looked === 1 ? 'that case' : 'those cases'} can change which model wins: on every other case both models get the same point, or none.`
    : 'With the rule, list the cases where the two models give different answers. Here there is none: the two models get the same score, whatever the gold labels are.');
  let said = `Here there is no case to check.`;
  if (looked) said = rule.changed.length
    ? `A person checks the gold label of ${looked === 1 ? 'that case' : `each of those ${looked} cases`}. The gold ${rule.changed.length === 1 ? 'label' : 'labels'} of ${all(rule.changed)} ${rule.changed.length === 1 ? 'is' : 'are'} wrong${copies ? `: ${rule.changed.length === 1 ? "a copy of the old model's mistake" : "copies of the old model's mistakes"}` : ''}.`
    : `A person checks the gold label of ${looked === 1 ? 'that case' : `each of those ${looked} cases`}, and finds ${looked === 1 ? 'it' : 'every one'} right.`;
  push('person', said);
  push('fixed', `${rule.changed.length ? `${several(rule.changed.length, 'label is', 'labels are')} corrected, and both` : 'Both'} models are scored again: the old model has ${rule.old} of ${count} and the new one ${rule.new}, so ${ahead(rule.old, rule.new)}. That difference is the true one.`);
  push('left', truth.left.length
    ? `${several(truth.left.length, 'wrong label is', 'wrong labels are')} left: ${all(truth.left)}, where both models give the same answer. Nobody looked at ${truth.left.length === 1 ? 'it' : 'them'}. ${offBy(trace) === 0 ? 'In each score they cancel out' : `Each score is ${Math.abs(offBy(trace))} too ${offBy(trace) > 0 ? 'high' : 'low'}`}, and the difference is off by nothing.`
    : 'No wrong label is left here: both scores are the true ones.');
  const more = practice.answer.cases.length - practice.shipped.cases.length, found = practice.answer.changed.filter((name) => !practice.shipped.changed.includes(name));
  push('practice', `Practice variation: the person also looks at every third case on which the two models agree: ${several(more, 'case', 'cases')} more. ${found.length ? `That sample finds ${all(found)}, and` : 'That sample finds no wrong label, and'} the old model has ${practice.answer.old} of ${count} and the new one ${practice.answer.new}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part comes into its place in COME seconds, from the moment the picture at rest takes it in.
export const COME = 0.4;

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
  const sample = trace.practice.answer.cases.filter((name) => !trace.rule.cases.includes(name));
  const { cases, rule } = trace, n = rule.cases.length;
  // In motion: how far each column, each mark, each answer of the person and each mark of the sample has come, the k-th
  // of `size` from the moment the picture at rest takes it in.
  const come = (kind, from, span, list) => list.map((item, k) => state(kind, from + span * k / list.length, COME));
  // And a ring on what a step tells, around the rows `from` to `to` of the column of a case: red on each answer that is
  // not the gold label as the answers are judged; white on the two answers of each case where the models differ as its
  // mark comes; red on each gold label that the person finds wrong, with the answer of the old model when it is the
  // same, once the answer of the person has come; green on each column that is corrected; red on each column whose wrong
  // label is left; and amber on each gold label that the sample of the practice finds, as its mark comes.
  const [rings, ring] = ringsFor(beat.kind, local);
  const box = (name, from, to) => ({ box: [GRID.left + cases.findIndex((row) => row[0] === name) * GRID.pitch - 2, from - 2, GRID.wide + 4, to + GRID.high - from + 4] });
  cases.forEach(([name, label, first, second]) => {
    if (first !== label) ring(box(name, GRID.old, GRID.old), RED, 'shipped', 0.5);
    if (second !== label) ring(box(name, GRID.fresh, GRID.fresh), RED, 'shipped', 0.5);
  });
  rule.cases.forEach((name, k) => {
    const [, label, first] = cases.find((row) => row[0] === name);
    ring(box(name, GRID.old, GRID.fresh), INK, 'differ', 0.8 + 2 * k / n);
    if (rule.changed.includes(name)) ring(box(name, GRID.gold, first === label ? GRID.old : GRID.gold), RED, 'person', 0.8 + 2.2 * k / n + COME);
  });
  rule.changed.forEach((name) => ring(box(name, GRID.gold, GRID.fresh), GREEN, 'fixed', 0.9));
  trace.truth.left.forEach((name) => ring(box(name, GRID.gold, GRID.fresh), RED, 'left', 0.5));
  sample.forEach((name, k) => { if (trace.practice.answer.changed.includes(name)) ring(box(name, GRID.gold, GRID.gold), AMBER, 'practice', 0.9 + 1.5 * k / sample.length); });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The cases come in from the left, with their gold label and the two answers.
    cases: Math.ceil(state('start', 0.3, 2.4) * trace.cases.length),
    // An answer that is not the gold label turns red, and the scores as shipped follow.
    judged: state('shipped', 0.5, 0.5),
    shippedLine: state('shipped', 2.4, 0.5),
    // The cases where the two models differ are marked one after another, and then the person speaks about each.
    notes: [state('differ', 0.3, 0.5), state('person', 0.3, 0.5), state('fixed', 0.3, 0.5)],
    differ: Math.ceil(state('differ', 0.8, 2.0) * trace.rule.cases.length),
    asked: Math.ceil(state('person', 0.8, 2.2) * trace.rule.cases.length),
    // The wrong labels are corrected, the answers are judged again, and the scores of the rule follow.
    fixed: state('fixed', 0.9, 0.5),
    ruleLine: state('fixed', 2.6, 0.5),
    left: state('left', 0.5, 0.6),
    practice: state('practice', 0.4, 0.5),
    sample: Math.ceil(state('practice', 0.9, 1.5) * sample.length),
    practiceLine: state('practice', 2.8, 0.5),
    finished,
    motion: { rings, come: come('start', 0.3, 2.4, cases), marks: come('differ', 0.8, 2.0, rule.cases), asked: come('person', 0.8, 2.2, rule.cases), sample: come('practice', 0.9, 1.5, sample) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A column for every case and a row for the gold labels, one for each model, and one for what the person says.
// A thin bar under a column marks a case where the two models differ.
export const X_NOTE = 28, GRID = { left: 150, pitch: 60, wide: 56, high: 18, names: 84, gold: 92, old: 120, fresh: 148, mark: 172, person: 186 }, NOTES = { top: 240, row: 18 }, TEXT = { call: 364 };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const m = scene.motion;
  // In motion a part rises into its place as it fades in: a line with its own fade, and a part that comes with its
  // share `come`, drawn at that strength and lifted by what is left.
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const rising = (come, draw) => {
    if (come <= 0) return;
    ctx.globalAlpha = come;
    draw(up(come));
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { cases, shipped, rule, truth, practice } = trace;
  const count = cases.length;
  const xOf = (place) => GRID.left + place * GRID.pitch;
  // A label in a box, with light letters on a dark box and dark letters on a colored one.
  const cell = (place, y, text, color) => {
    bar(xOf(place), y, GRID.wide, GRID.high, color);
    label_(ctx, text, xOf(place) + GRID.wide / 2, y + 13, color === TRACK ? INK : BG, 10.5, 'center');
  };
  label_(ctx, `${several(count, 'test case', 'test cases')}, two models, and gold labels that one of them helped to make: which model is better?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a column for each case: its gold label, the answer of the old model, and the answer of the new one', X_NOTE, 50, DIM);

  if (scene.cases > 0) {
    rising(got(m?.come, 0), (lift) => {
      label_(ctx, 'gold label', X_NOTE, GRID.gold + 13 + lift, INK);
      label_(ctx, 'old model', X_NOTE, GRID.old + 13 + lift, INK);
      label_(ctx, 'new model', X_NOTE, GRID.fresh + 13 + lift, INK);
    });
  }
  const corrected = scene.fixed > 0;
  cases.slice(0, scene.cases).forEach(([name, label, first, second], place) => {
    const gold = corrected ? rule.fixed[place] : label;
    const judging = corrected || scene.judged > 0;
    rising(got(m?.come, place), (lift) => {
      label_(ctx, name, xOf(place) + GRID.wide / 2, GRID.names + lift, DIM, 10.5, 'center');
      cell(place, GRID.gold + lift, gold, corrected && rule.changed.includes(name) ? GREEN : TRACK);
      cell(place, GRID.old + lift, first, judging && first !== gold ? RED : TRACK);
      cell(place, GRID.fresh + lift, second, judging && second !== gold ? RED : TRACK);
    });
  });

  // The cases where the two models differ, and what the person says about each.
  // In motion a mark grows from the left as it comes.
  rule.cases.slice(0, scene.differ).forEach((name, k) => bar(xOf(cases.findIndex((row) => row[0] === name)), GRID.mark, GRID.wide * ease(got(m?.marks, k)), 3, INK));
  if (scene.asked > 0) rising(got(m?.asked, 0), (lift) => label_(ctx, 'a person says', X_NOTE, GRID.person + 13 + lift, INK));
  rule.cases.slice(0, scene.asked).forEach((name, k) => { const place = cases.findIndex((row) => row[0] === name); rising(got(m?.asked, k), (lift) => cell(place, GRID.person + lift, cases[place][4], DIM)); });

  // What the rule does.
  const note = (alpha, row, text, color) => say(alpha, text, X_NOTE, NOTES.top + row * NOTES.row, color);
  note(scene.notes[0], 0, '1  list the cases where the two models give different answers: only those can change which one wins', INK);
  note(scene.notes[1], 1, '2  a person checks the gold label of each of those cases, and corrects it when it is wrong', DIM);
  note(scene.notes[2], 2, '3  score both models again on the corrected labels', DIM);
  const off = offBy(trace);
  if (truth.left.length) say(scene.left, `left: ${several(truth.left.length, 'wrong label', 'wrong labels')} where both models give the same answer (${all(truth.left)}): ${off === 0 ? 'they cancel out in each score' : `each score is ${Math.abs(off)} too ${off > 0 ? 'high' : 'low'}`}`, X_NOTE, NOTES.top + 3 * NOTES.row + 6, RED);

  // The practice variation: the sample of the cases on which the models agree.
  const sample = practice.answer.cases.filter((name) => !rule.cases.includes(name));
  sample.slice(0, scene.sample).forEach((name, k) => bar(xOf(cases.findIndex((row) => row[0] === name)), GRID.mark, GRID.wide * ease(got(m?.sample, k)), 3, AMBER));
  say(scene.practice, 'practice: the person also looks at every third case on which the two models agree', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: old model ${shipped.old} of ${count}, new model ${shipped.new} of ${count}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: old model ${rule.old} of ${count}, new model ${rule.new} of ${count}, after a person looked at ${several(rule.cases.length, 'case', 'cases')}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: old model ${practice.answer.old} of ${count}, new model ${practice.answer.new} of ${count}, after ${several(sample.length, 'case', 'cases')} more`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'an answer that is the gold label', 52, 451);
  bar(290, 442, 16, 10, RED);
  label_(ctx, 'one that is not', 313, 451);
  bar(434, 442, 16, 10, GREEN);
  label_(ctx, 'a corrected gold label', 457, 451);
  bar(626, 446, 18, 3, INK);
  label_(ctx, 'the models differ', 651, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
