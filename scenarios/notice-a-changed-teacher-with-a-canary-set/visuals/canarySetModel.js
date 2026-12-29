// The lesson's animation, without a DOM: the same same_name, same, and
// goes_on as solution.py (and the moved of the practice answer and of the
// practice file as shipped), run on the same labels
// (python/fixtures/canary.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// same_name: what shipped, the run goes on when the teacher still has the name that it had at the start.
export const sameName = (name, start) => name === start;

// same: how many canary tickets get the label that they got at the start. Two lists of different lengths are
// refused, as zip with strict=True refuses them in Python.
export function same(before, now) {
  if (before.length !== now.length) throw new RangeError('the two lists have different lengths');
  return before.filter((label, place) => label === now[place]).length;
}

// goes_on: whether the run goes on, which is when the share of same labels reaches the limit.
export function goesOn(before, now, limit) {
  if (before.length === 0) throw new RangeError('the canary set is empty');
  return same(before, now) / before.length >= limit;
}

// Counts in the order in which their keys first appear, as a Python dictionary keeps them.
function counted(keys) {
  const counts = new Map();
  for (const key of keys) counts.set(JSON.stringify(key), [key, (counts.get(JSON.stringify(key))?.[1] ?? 0) + 1]);
  return [...counts.values()];
}
// moved, from the practice answer: how many labels changed, by the pair of what the label was and what it became.
export function moved(before, now) {
  if (before.length !== now.length) throw new RangeError('the two lists have different lengths');
  return counted(before.map((old, place) => [old, now[place]]).filter(([old, label]) => old !== label)).map(([[old, label], count]) => [old, label, count]);
}
// moved as the practice file ships: how many labels changed, by what the label was at the start.
export function movedShipped(before, now) {
  if (before.length !== now.length) throw new RangeError('the two lists have different lengths');
  return counted(before.filter((old, place) => old !== now[place]));
}
// The most frequent first; entries with the same count keep their order, as Python's sorted keeps them.
const mostFirst = (entries) => [...entries].sort((one, other) => other[other.length - 1] - one[one.length - 1]);

export function buildTrace(data) {
  const { name, canary, parts, limit, practice } = data;
  const rows = parts.map(([day, teacher, labels]) => ({ day, name: teacher, labels, differs: canary.map((label, place) => (label === labels[place] ? -1 : place)).filter((place) => place >= 0),
    same: same(canary, labels), shipped: sameName(teacher, name), goes: goesOn(canary, labels, limit) }));
  const ran = rows.findIndex((row) => !row.goes);
  const pairs = moved(canary, practice.today);
  return { canary, limit, name, rows, stopped: rows[ran].day, ran, late: rows.filter((row) => row.shipped && !row.goes).length,
    practice: { changed: pairs.reduce((sum, pair) => sum + pair[2], 0), moved: mostFirst(pairs), shipped: mostFirst(movedShipped(canary, practice.today)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The labels of the start, the
// check that shipped, the labels of each day, the counts, the decision of the
// rule, the two results, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.4, labels: 4.6, counts: 4.2, decide: 4.4, totals: 4.2, practice: 4.4 };
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join(''));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, canary, practice } = trace;
  const size = canary.length;
  const stop = rows[trace.ran];
  const changed = rows.filter((row) => row.differs.length > 0);
  push('start', `${size} canary tickets, with the labels that the teacher gave them at the start. The labels are kept.`);
  push('shipped', `As shipped, the script checks the name of the teacher before each part. It is ${trace.name} on all ${rows.length} days, so every part runs.`);
  push('labels', `By the rule, the canary tickets are labeled again before each part. ${listOf(changed.map((row) => `on ${row.day} ${row.differs.length}`)).replace(/^o/, 'O')} of the labels differ from the start.`);
  push('counts', `Count the labels that are the same as at the start: ${listOf(rows.map((row) => String(row.same)))} of ${size}.`);
  push('decide', `The run goes on when at least ${trace.limit} of the labels are the same. It stops before ${stop.day}: ${stop.same} of ${size} is under the limit.`);
  push('totals', `The same four days, two checks: as shipped ${rows.length} of ${rows.length} parts run, ${trace.late} of them after the canary fell under the limit. By the rule the run stops after ${trace.ran} of ${rows.length} parts.`);
  push('practice', `Practice variation: what changed? Counted by the pair of what a label was and what it became: ${listOf(practice.moved.map(([old, label, count]) => `${old} became ${label} for ${count}`))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place, and how far a ring closes in, the shared values of every lesson
// figure; and in seconds how long a part takes to come into its place.
export { DROP, CLOSE_IN } from '../../../src/viz/lessonMotion.js';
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
  const size = trace.canary.length, days = trace.rows.length;
  // The motion, all of it on the way to the picture that the fields below describe. A part comes at its turn: the k-th
  // of `length` parts comes `span` seconds times k / length after the first, and takes COME seconds. A box drops into
  // its place with its label, and a word of a row rises into its place; a red ring closes on each label of a day that
  // is another one than at the start as it lands, and amber rings on the labels that the practice variation counts.
  const each = (kind, from, span, length) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, COME));
  const [rings, ringOn] = ringsFor(beat.kind, local);
  trace.rows.forEach((row, index) => row.differs.forEach((place) => ringOn({ index, place }, RED, 'labels', 0.5 + 3.4 * (index * size + place) / (size * days))));
  // The practice variation counts what changed from the start to the labels of one day.
  const today = trace.rows.findIndex((row) => String(row.labels) === String(data.practice.today));
  if (today >= 0) trace.rows[today].differs.forEach((place, k) => ringOn({ index: today, place }, AMBER, 'practice', 1.2 + 0.3 * k));
  const motion = { rings, kept: each('start', 0.4, 2.6, size), days: each('shipped', 0.4, 1.6, days), go: each('shipped', 2.2, 1.2, days),
    labels: each('labels', 0.4, 3.4, size * days), counts: each('counts', 0.4, 2.4, days), decided: each('decide', 0.4, 2, days) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // How many labels of the start are shown so far, from the left.
    kept: state('start', 0.4, 2.6) * size,
    // The names of the days, and the decision that shipped made for each of them.
    days: state('shipped', 0.4, 1.6) * trace.rows.length,
    shippedGo: state('shipped', 2.2, 1.2) * trace.rows.length,
    // How many labels of the four days are shown so far, in reading order.
    labels: state('labels', 0.4, 3.4) * size * trace.rows.length,
    counts: state('counts', 0.4, 2.4) * trace.rows.length,
    decided: state('decide', 0.4, 2.0) * trace.rows.length,
    stopLine: state('decide', 2.6, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_DAY = 28, X_CELL = 124, CELL_W = 56, CELL_H = 22, CELL_STEP = 58, X_SAME = 712, X_SHIPPED = 778, X_RULED = 846;
// The row of the labels of the start, and under it, after a gap, a row for each part of the run.
export const START_Y = 116, PART_TOP = 172, ROW = 46;
export const rowY = (index) => PART_TOP + index * ROW;
// The line of the stop lies in the middle of the gap between the boxes of two rows.
export const stopY = (index) => rowY(index) - ROW / 2 - 5.5;
export const cellX = (place) => X_CELL + place * CELL_STEP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function cell(ctx, text, place, y, color, frame) {
  ctx.strokeStyle = frame;
  ctx.strokeRect(cellX(place) + 0.5, y - 15.5, CELL_W, CELL_H);
  label(ctx, text, cellX(place) + CELL_W / 2, y, color, 10.5, 'center');
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion;
  // A text that fades in, and in motion rises into its place as it does.
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  // How far a part has come: in motion its own run, and at rest its share of the count that the scene gives.
  const come = (list, count, k) => (m ? list[k] : clamp01(count - k));
  const { trace } = scene;
  const { rows, canary } = trace;
  const size = canary.length;
  label(ctx, `${size === 10 ? 'ten' : size} canary tickets, labeled again before each part of the run: is it still the same teacher?`, X_DAY, 30, INK, 13);
  label(ctx, 'a box is the label that the teacher gives one canary ticket; a red box is another label than at the start', X_DAY, 50, DIM);
  label(ctx, 'ticket', X_DAY, 88, DIM, 9.5);
  canary.forEach((unused, place) => label(ctx, String(place + 1), cellX(place) + CELL_W / 2, 88, DIM, 9.5, 'center'));
  label(ctx, 'same', X_SAME, 88, DIM);
  label(ctx, 'shipped', X_SHIPPED, 88, RED);
  label(ctx, 'rule', X_RULED, 88, GREEN);

  // The labels of the start: the row that every later row is compared with.
  label(ctx, 'at the start', X_DAY, START_Y, INK);
  // In motion a box drops into its place with its label as it fades in.
  canary.forEach((text, place) => {
    const appear = come(m?.kept, scene.kept, place);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    cell(ctx, text, place, START_Y - (m ? away(appear) : 0), INK, DIM);
    ctx.globalAlpha = 1;
  });

  rows.forEach((row, index) => {
    const y = rowY(index);
    say(come(m?.days, scene.days, index), row.day, X_DAY, y, INK);
    // As shipped: the name is the same, so the part runs. Red where the canary says otherwise.
    say(come(m?.go, scene.shippedGo, index), row.shipped ? 'go' : 'stop', X_SHIPPED, y, row.shipped === row.goes ? DIM : RED);
    // The labels of this day for the canary tickets: red where a label is another one than at the start.
    row.labels.forEach((text, place) => {
      const appear = come(m?.labels, scene.labels, index * size + place);
      if (appear <= 0) return;
      const differs = text !== canary[place];
      ctx.globalAlpha = appear;
      cell(ctx, text, place, y - (m ? away(appear) : 0), differs ? RED : DIM, differs ? RED : DIM);
      ctx.globalAlpha = 1;
    });
    say(come(m?.counts, scene.counts, index), `${row.same} of ${size}`, X_SAME, y, row.goes ? DIM : INK);
    say(come(m?.decided, scene.decided, index), row.goes ? 'go' : 'stop', X_RULED, y, GREEN);
  });

  // By the rule the run stops here: a line above the first part that is under the limit. In motion it is drawn in
  // full and grows from the left across the picture.
  if (scene.stopLine > 0) {
    ctx.globalAlpha = m ? 1 : scene.stopLine;
    ctx.fillStyle = GREEN;
    ctx.fillRect(X_DAY, stopY(trace.ran), (W - 2 * X_DAY) * (m ? ease(scene.stopLine) : 1), 2);
    ctx.globalAlpha = 1;
  }

  const { practice } = trace;
  const pairs = practice.moved.map(([old, text, count]) => `${old} became ${text} for ${count}`).join(', and ');
  say(scene.shippedLine, `as shipped: the name is ${trace.name} on all ${rows.length} days, so ${rows.length} of ${rows.length} parts run, ${trace.late} of them after the canary fell under the limit`, X_DAY, 386, RED);
  say(scene.ruleLine, `by the rule: the run goes on when at least ${trace.limit} of the labels are the same; it stops before ${trace.stopped}, after ${trace.ran} of ${rows.length} parts`, X_DAY, 404, GREEN);
  say(scene.practiceLine, `practice: what changed, by pairs: ${pairs}`, X_DAY, 422, AMBER);

  // The key.
  let x = X_DAY;
  ctx.strokeStyle = DIM; ctx.strokeRect(x + 0.5, 441.5, 18, 12);
  label(ctx, 'the same label as at the start', x + 26, 451);
  x += 270;
  ctx.strokeStyle = RED; ctx.strokeRect(x + 0.5, 441.5, 18, 12);
  label(ctx, 'another label than at the start', x + 26, 451, RED);
  x += 280;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 447, 18, 2);
  label(ctx, 'where the run stops by the rule', x + 26, 451, GREEN);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on the box of a label and fades once it has made its point.
  drawRings(ctx, m ? m.rings : [], (ring) => [cellX(ring.place) + 0.5, rowY(ring.index) - 15.5, CELL_W, CELL_H]);
}
