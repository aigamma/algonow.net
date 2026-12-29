// The lesson's animation, without a DOM: the same as_shipped, stage,
// by_the_rule, table, and ceilings as solution.py (and the stage of the
// practice answer), run on the same log of twelve questions
// (python/fixtures/log.json), recorded as a trace, laid out on a reading-pace
// timeline, and turned into a drawable scene for any moment. Tests compare the
// trace with python/fixtures/expected-trace.json, which the Python suite
// derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings, CLOSE_IN, RING_CLOSE } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// as_shipped: one number for the whole pipeline. How many answers were right, and how many there were.
export const asShipped = (log) => [log.filter(([, , , graded]) => graded).length, log.length];

// stage: the stage that failed for one question. None when the answer was right, the retriever when the passage
// was not among the chunks, and the generator when it was there and the answer was still wrong.
export function stage(gold, retrieved, graded) {
  if (graded) return null;
  if (!retrieved.includes(gold)) return 'retriever';
  return 'generator';
}

// by_the_rule: the wrong answers, counted by the stage that failed.
export function byTheRule(log) {
  const failed = { retriever: 0, generator: 0 };
  for (const [, gold, retrieved, graded] of log) { const where = stage(gold, retrieved, graded); if (where) failed[where] += 1; }
  return failed;
}

// table: four counts. Was the passage retrieved, and was the answer right.
export function table(log) {
  const counts = { foundRight: 0, foundWrong: 0, missedRight: 0, missedWrong: 0 };
  for (const [, gold, retrieved, graded] of log) counts[`${retrieved.includes(gold) ? 'found' : 'missed'}${graded ? 'Right' : 'Wrong'}`] += 1;
  return counts;
}

// ceilings: what a perfect version of each stage could reach, as a share of all questions. For the retriever it is
// an estimate, and there is none when no passage was retrieved.
export function ceilings(counts) {
  const withPassage = counts.foundRight + counts.foundWrong;
  const total = withPassage + counts.missedRight + counts.missedWrong;
  if (withPassage === 0) return [null, counts.missedRight / total];
  return [counts.foundRight / withPassage, (withPassage + counts.missedRight) / total];
}

// The stage of the practice answer: the step that lost the passage.
export function step(gold, candidates, retrieved, graded) {
  if (graded) return null;
  if (!candidates.includes(gold)) return 'candidates';
  if (!retrieved.includes(gold)) return 'cut';
  return 'generator';
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const log = data.log.map(([name, gold, , retrieved, graded]) => [name, gold, retrieved, graded]);
  const [right, total] = asShipped(log);
  const counts = table(log);
  const [retriever, generator] = ceilings(counts);
  const steps = data.log.map(([, gold, candidates, retrieved, graded]) => step(gold, candidates, retrieved, graded));
  return { rows: log.map(([name, gold, retrieved, graded]) => ({ name, gold, retrieved: [...retrieved], graded, found: retrieved.includes(gold), stage: stage(gold, retrieved, graded) })),
    right, total, failed: byTheRule(log), counts, ceilings: { now: six(right / total), retriever: retriever === null ? null : six(retriever), generator: six(generator) },
    practice: { steps, candidates: steps.filter((one) => one === 'candidates').length, cut: steps.filter((one) => one === 'cut').length, generator: steps.filter((one) => one === 'generator').length } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The questions and their
// grades, the one number that shipped, what was retrieved, the stage of each
// wrong answer, the four counts, what each stage could gain, and the practice
// variation.
const DURATION = { start: 4.2, shipped: 4.2, look: 4.6, split: 4.4, table: 4.0, ceilings: 4.6, practice: 4.4 };
export const percent = (share) => `${Math.round(share * 100)}%`;
export const points = (share) => `${Math.round(share * 100)}`;
// A perfect retriever is an estimate, and it can come out under today, when the generator does worse with the passage than
// without it: then its gain is written as the points under today, in dim ink, and no ring marks its bar.
export const under = (share, now) => share !== null && Math.round((now - share) * 100) > 0;
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { right, total, failed, counts, practice } = trace;
  const { now, retriever, generator } = trace.ceilings;
  const wrong = total - right, withPassage = counts.foundRight + counts.foundWrong;
  push('start', `Orbit's assistant answers in two stages: a retriever picks three chunks, and a generator writes the answer from them. The evaluation asked ${several(total, 'question', 'questions')}, and ${several(right, 'answer was', 'answers were')} graded right.`);
  push('shipped', `As shipped, the report had that one number: ${right} of ${total}, ${percent(now)}. ${several(wrong, 'answer is', 'answers are')} wrong, and nothing says which stage to work on. The team worked on the generator.`);
  push('look', `The log has more. For every question it names the chunk that holds the answer and the three chunks that were retrieved. For ${withPassage} of ${several(total, 'question', 'questions')} the passage is among them.`);
  push('split', `The rule asks of every wrong answer: was the passage there? For ${failed.retriever} of ${wrong} it was not, so the generator had nothing to answer from. For ${failed.generator} it was there, and the answer is still wrong.`);
  push('table', `Four counts say how each stage does. With the passage, the answer is right for ${counts.foundRight} of ${several(withPassage, 'question', 'questions')}. Without it, for ${counts.missedRight} of ${total - withPassage}.`);
  push('ceilings', `So a perfect generator could reach ${percent(generator)} at most, ${points(generator - now)} points more. ${retriever === null
    ? 'For a perfect retriever there is no estimate, since no passage was retrieved.'
    : `A perfect retriever could reach about ${percent(retriever)}, ${under(retriever, now) ? `${points(now - retriever)} points less` : `${points(retriever - now)} points more`}, if the generator does as well with the passages that it does not get today.`}`);
  push('practice', `Practice variation: the retriever is two steps, six candidates and then a cut to three. Of its ${several(failed.retriever, 'failure', 'failures')}, the passage was a candidate for ${practice.cut} and was lost at the cut; for ${practice.candidates} it was never a candidate.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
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
  const wrong = trace.total - trace.right;
  // In motion the k-th of `many` parts that come one after another in `over` seconds from `from` comes in COME seconds.
  const each = (kind, many, from, over) => Array.from({ length: many }, (_, k) => state(kind, from + over * k / many, COME));
  // Rings close on each wrong grade as the grades turn red; around the three chunks retrieved for each wrong answer once
  // its stage has come; and on the bar of a perfect generator as the points come, and on the bar of a perfect retriever
  // as the result of the rule comes.
  const [rings, ring] = ringsFor(beat.kind, local), { now, retriever, generator } = trace.ceilings;
  let seen = 0;
  trace.rows.forEach((row, place) => {
    if (!row.stage) return;
    const y = ROWS.first + place * ROWS.row;
    ring({ box: [ROWS.grade - 3, y - 11, 38, 15] }, RED, 'shipped', 0.4);
    ring({ box: [ROWS.chunk - 3, y - 13, 2 * ROWS.step + ROWS.wide + 6, 19] }, GREEN, 'split', 0.4 + 2.0 * seen / wrong + COME);
    seen += 1;
  });
  const barBox = (which, share) => ({ box: [PANEL.left - 2, PANEL.bars[which] + 4, Math.max(share, now) * PANEL.full + 4, 12] });
  ring(barBox(1, generator), GREEN, 'ceilings', 2.2);
  if (retriever !== null && !under(retriever, now)) ring(barBox(2, retriever), GREEN, 'ceilings', 3.0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The questions with their grades, one after another.
    rows: Math.ceil(state('start', 0.3, 1.8) * trace.total),
    // What shipped: the wrong answers in red, and the one number.
    wrongMarks: state('shipped', 0.4, 0.5),
    shippedLine: state('shipped', 1.6, 0.5),
    // The log: for each question the chunk with the answer and the three retrieved chunks; then the passage is
    // marked where it is among them.
    looked: Math.ceil(state('look', 0.3, 2.2) * trace.total),
    found: state('look', 2.9, 0.5),
    // The stage that failed, for one wrong answer after another.
    stages: Math.ceil(state('split', 0.4, 2.0) * wrong),
    // The four counts.
    counts: state('table', 0.4, 0.6),
    // What each stage could reach: the bars, then the gains, then the result of the rule.
    bars: state('ceilings', 0.4, 1.4),
    gains: state('ceilings', 2.2, 0.5),
    ruleLine: state('ceilings', 3.0, 0.5),
    // The practice variation: the step that lost the passage, for one failure of the retriever after another.
    steps: Math.ceil(state('practice', 0.4, 1.4) * trace.failed.retriever),
    practiceLine: state('practice', 2.4, 0.5),
    // In motion: how far each question, each row of the log, each stage, and each step has come, and how far the frames
    // around the passage have closed in.
    motion: { rows: each('start', trace.total, 0.3, 1.8), looked: each('look', trace.total, 0.3, 2.2), closing: state('look', 2.9, RING_CLOSE), stages: each('split', wrong, 0.4, 2.0), steps: each('practice', trace.failed.retriever, 0.4, 1.4), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// On the left a row for every question: its name, the chunk with its answer, the three retrieved chunks, the
// grade, the stage that failed, and the step of the practice variation. On the right the four counts and three
// bars: the score of today and what a perfect version of each stage could reach.
export const X_NOTE = 28, ROWS = { head: 74, first: 96, row: 22, gold: 96, chunk: 176, wide: 40, step: 46, grade: 326, stage: 386, practice: 466 };
export const PANEL = { left: 600, first: 96, bars: [184, 232, 280], full: 240 }, STEP_NAME = { candidates: 'never a candidate', cut: 'lost at the cut' };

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
  // In motion a text rises into its place as it fades in; one that the picture at rest draws whole (got gives 1 there)
  // comes in as its part does.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { rows, right, total, failed, counts, practice } = trace;
  const { now, retriever, generator } = trace.ceilings;
  const wrong = total - right, withPassage = counts.foundRight + counts.foundWrong;
  label_(ctx, `${several(wrong, 'wrong answer', 'wrong answers')}: which stage of the pipeline failed?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a row is a question: the chunk with its answer, the three chunks that were retrieved, and the grade', X_NOTE, 50, DIM);

  // The heads of the columns, each with its step.
  if (scene.rows > 0) {
    say(got(m?.rows, 0), 'question', X_NOTE, ROWS.head, DIM);
    say(got(m?.rows, 0), 'graded', ROWS.grade, ROWS.head, DIM);
  }
  if (scene.looked > 0) {
    say(got(m?.looked, 0), 'answer in', ROWS.gold, ROWS.head, DIM);
    say(got(m?.looked, 0), 'retrieved', ROWS.chunk, ROWS.head, DIM);
  }
  if (scene.stages > 0) say(got(m?.stages, 0), 'stage', ROWS.stage, ROWS.head, GREEN);
  if (scene.steps > 0) say(got(m?.steps, 0), 'practice: the step', ROWS.practice, ROWS.head, AMBER);

  // The rows.
  let wrongSeen = 0, missSeen = 0;
  rows.forEach((row, place) => {
    const y = ROWS.first + place * ROWS.row;
    if (place < scene.rows) {
      say(got(m?.rows, place), row.name, X_NOTE, y, DIM);
      say(got(m?.rows, place), row.graded ? 'right' : 'wrong', ROWS.grade, y, !row.graded && scene.wrongMarks > 0 ? RED : DIM);
    }
    // In motion the three chunks of a row are laid from the left as far as `laid`, one after another, as its words rise
    // in, and the frame around the passage closes in from CLOSE_IN px out.
    if (place < scene.looked) {
      const q = got(m?.looked, place), laid = ROWS.chunk + (2 * ROWS.step + ROWS.wide) * (m ? ease(q) : 1);
      say(q, row.gold, ROWS.gold, y, DIM);
      row.retrieved.forEach((chunk, which) => {
        const x = ROWS.chunk + which * ROWS.step, here = scene.found > 0 && chunk === row.gold, wide = Math.min(ROWS.wide, laid - x), out = m ? CLOSE_IN * (1 - ease(m.closing)) : 0;
        if (wide > 0) bar(x, y - 10, wide, 13, TRACK);
        if (here) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x - out, y - 10 - out, ROWS.wide + 2 * out, 13 + 2 * out); }
        say(clamp01((laid - x) / ROWS.wide), chunk, x + 4, y, here ? INK : DIM);
      });
    }
    if (row.stage) {
      wrongSeen += 1;
      if (wrongSeen <= scene.stages) say(got(m?.stages, wrongSeen - 1), row.stage, ROWS.stage, y, GREEN);
      if (row.stage === 'retriever') {
        missSeen += 1;
        if (missSeen <= scene.steps) say(got(m?.steps, missSeen - 1), STEP_NAME[practice.steps[place]], ROWS.practice, y, AMBER);
      }
    }
  });

  // The panel on the right: how often the passage was retrieved, how the generator does with it and without it,
  // and three bars.
  say(scene.found, `the passage was retrieved for ${withPassage} of ${total}`, PANEL.left, PANEL.first, INK);
  say(scene.counts, `with the passage: ${counts.foundRight} of ${withPassage} right`, PANEL.left, PANEL.first + 22, DIM);
  say(scene.counts, `without it: ${counts.missedRight} of ${total - withPassage} right`, PANEL.left, PANEL.first + 44, DIM);
  if (scene.bars > 0) {
    [[`today: ${percent(now)}`, now, null], [`a perfect generator: at most ${percent(generator)}`, generator, generator - now],
      [retriever === null ? 'a perfect retriever: no estimate' : `a perfect retriever: about ${percent(retriever)}`, retriever, retriever === null ? null : retriever - now]].forEach(([note, share, gain], which) => {
      const y = PANEL.bars[which];
      // In motion the bars grow eased.
      const grown = m ? ease(scene.bars) : scene.bars;
      say(scene.bars, note, PANEL.left, y, which === 0 || under(share, now) ? DIM : GREEN);
      bar(PANEL.left, y + 6, now * PANEL.full * grown, 8, DIM);
      if (gain !== null && gain > 0) bar(PANEL.left + now * PANEL.full, y + 6, gain * PANEL.full * grown, 8, GREEN);
      if (gain !== null) say(scene.gains, under(share, now) ? `-${points(-gain)} points` : `+${points(gain)} points`, PANEL.left + Math.max(share, now) * PANEL.full + 6, y + 14, under(share, now) ? DIM : GREEN);
    });
  }

  say(scene.shippedLine, `as shipped: ${right} of ${total} right, ${several(wrong, 'wrong answer', 'wrong answers')}, and nothing says which stage to work on`, X_NOTE, 386, RED);
  say(scene.ruleLine, `the rule: ${failed.retriever} of ${several(wrong, 'wrong answer', 'wrong answers')} had no passage; ${retriever === null ? 'no estimate for a perfect retriever' : (under(retriever, now) ? `a perfect retriever about ${points(now - retriever)} points lower` : `a perfect retriever gains about ${points(retriever - now)} points`)}, a perfect generator at most ${points(generator - now)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: of ${several(failed.retriever, 'failure', 'failures')} of the retriever, ${practice.cut} lost the passage at the cut to three, and ${practice.candidates} never had it as a candidate`, X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  bar(29, 444, 18, 6, RED);
  label_(ctx, 'as shipped: a wrong answer', 54, 451);
  bar(262, 444, 18, 6, GREEN);
  label_(ctx, 'the rule: the stage that failed', 287, 451);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(530, 442, 18, 9);
  label_(ctx, 'the passage', 555, 451);
  bar(672, 444, 18, 6, AMBER);
  label_(ctx, 'practice: the step', 697, 451);
}
