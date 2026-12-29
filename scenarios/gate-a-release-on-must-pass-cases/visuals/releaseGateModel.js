// The lesson's animation, without a DOM: the same passes, rate, gate_shipped,
// gate, and flips as solution.py (and the gate of the practice answer), run on
// the same cases and runs (python/fixtures/runs.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// passes: how many of `cases` a run passes. A run is the list of the cases that it fails.
export const passes = (failed, cases) => cases.filter((name) => !failed.includes(name)).length;

// gate_shipped: release when the average is not lower.
export const gateShipped = (baseline, candidate, cases) => passes(candidate, cases) / cases.length >= passes(baseline, cases) / cases.length;

// gate: the reasons to block a release; an empty list means release. With `ran`, a must-pass case that did not run is a reason (the practice answer).
export function gate(baseline, candidate, must, other, allowed, ran = null) {
  const reasons = [];
  for (const name of must) {
    if (ran !== null && !ran.includes(name)) reasons.push(`must-pass case ${name} did not run`);
    else if (candidate.includes(name)) reasons.push(`must-pass case ${name} fails`);
  }
  const lost = passes(baseline, other) - passes(candidate, other);
  if (lost > allowed) reasons.push(`the other cases pass ${lost} fewer, and ${allowed} is allowed`);
  return reasons;
}

// flips: the cases that went from pass to fail, and those that went from fail to pass.
export function flips(baseline, candidate, cases) {
  return [cases.filter((name) => candidate.includes(name) && !baseline.includes(name)), cases.filter((name) => baseline.includes(name) && !candidate.includes(name))];
}

const verdict = (release) => (release ? 'release' : 'block');
const average = (failed, cases) => `${(100 * passes(failed, cases) / cases.length).toFixed(1)}%`;

export function buildTrace(data) {
  const { allowed, must, other, failed, practice } = data;
  const cases = must.concat(other);
  const baseline = failed.baseline;
  const runs = [{ name: 'baseline', failed: baseline, average: average(baseline, cases), must: passes(baseline, must), other: passes(baseline, other) }];
  for (const name of ['A', 'B', 'C']) {
    const candidate = failed[name];
    const [broken, fixed] = flips(baseline, candidate, cases);
    const reasons = gate(baseline, candidate, must, other, allowed);
    runs.push({ name, failed: candidate, average: average(candidate, cases), must: passes(candidate, must), other: passes(candidate, other), broken, fixed,
      shipped: verdict(gateShipped(baseline, candidate, cases)), gate: verdict(reasons.length === 0), reasons, change: passes(candidate, other) - passes(baseline, other) });
  }
  return {
    allowed,
    must,
    other,
    runs,
    practice: { ran: practice.ran.length, failed: practice.failed.length, passed: passes(practice.failed, cases), reasons: gate(baseline, practice.failed, must, other, allowed, practice.ran) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The baseline, the three
// candidates, what shipped, the must-pass cases, the others, the totals, and
// the practice variation.
const DURATION = { intro: 4.2, candidates: 4.4, shipped: 4.6, must: 4.4, others: 4.6, totals: 4.2, practice: 4.4 };

const signed = (value) => (value > 0 ? `+${value}` : `${value}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [base, a, b, c] = trace.runs;
  const total = trace.must.length + trace.other.length;
  push('intro', `${total} cases: ${trace.must.length} that must pass, and ${trace.other.length} others. The baseline fails ${trace.other.length - base.other} of the others, and none that must pass.`);
  push('candidates', `Three candidates. A cell with a white edge passed in the baseline and fails now: ${a.broken.length} in A, ${b.broken.length} in B, and ${c.broken.length} in C.`);
  push('shipped', `As shipped, the average decides. A and B have ${a.average}, above the ${base.average} of the baseline, and are released. C has ${c.average} and is blocked.`);
  push('must', `The gate looks at the ${trace.must.length} must-pass cases one by one. A fails ${trace.must.length - a.must} of them, and is blocked whatever its average.`);
  push('others', `The others are counted together, and may pass ${trace.allowed} fewer. For B the count changes by ${signed(b.change)} and for C by ${signed(c.change)}, so both are released.`);
  push('totals', 'A and B have one average and two verdicts. C has the lowest average, and breaks nothing that must pass.');
  push('practice', `Practice variation: a run that stopped after ${trace.practice.ran} of ${total} cases. A must-pass case that did not run blocks the release, like one that fails.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a row, a verdict, or a reason drops into its place (or a line of text rises), and how far a ring
// or the frame closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring.
const RING_CLOSE = 0.3, RING_FADE = 0.4;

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
  const candidates = trace.runs.length - 1;
  const baseRow = state('intro', 0.4, 1.2);
  const candidateRows = state('candidates', 0.5, 1.8) * candidates;
  const averages = state('shipped', 0.4, 1.0) * trace.runs.length;
  const shippedRows = state('shipped', 1.6, 1.2) * candidates;
  const frame = state('must', 0.4, 0.6);
  const gateRows = state('must', 1.4, 0.6) + state('others', 0.8, 1.2) * (candidates - 1);
  const shippedLine = state('shipped', 3.4, 0.5), ruleLine = state('others', 3.2, 0.5), practiceLine = state('practice', 0.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: each row, average, verdict, and
  // line of reasons drops into its place as it fades in, the frame closes in on the must-pass columns as it fades in,
  // each line of the results rises in as it fades in, and rings close on what makes the point of a step, and fade once
  // they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text, `pad` px out, after the text before it; a box; a cell, 5 px out, clear of the white edge
  // of a case that broke; and a verdict, 2 px out.
  const part = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const box = (x, y, w, h) => ({ kind: 'box', x, y, w, h });
  const cases = trace.must.concat(trace.other), mustCount = trace.must.length;
  const cell = (index, place) => box(cellX(index, mustCount) - 5, rowY(place) - 5, CELL + 10, CELL + 10);
  const verdict = (x, place) => box(x - 2, rowY(place) - 3, CHIP + 4, 24);
  const [base, ...runs] = trace.runs;
  const [shippedText, ruleText, practiceText] = linesOf(trace);
  // The baseline: once its row stands, the cases that must pass, green when it passes them all; then each case that it
  // fails, in turn.
  ringOn(box(cellX(0, mustCount) - 4, rowY(0) - 4, (mustCount - 1) * PITCH + CELL + 8, CELL + 8), base.must === mustCount ? GREEN : RED, 'intro', 1.8, 2.2);
  const failing = cases.map((name, index) => [name, index]).filter(([name]) => base.failed.includes(name));
  const gap = Math.min(0.2, 0.6 / Math.max(1, failing.length - 1));
  failing.forEach(([, index], k) => ringOn(cell(index, 0), RED, 'intro', 2.5 + gap * k, 2.9 + gap * k));
  // The candidates: once every row stands, each case that passed in the baseline and fails now, in turn.
  const broken = runs.flatMap((run, k) => run.broken.map((name) => [cases.indexOf(name), k + 1]));
  const step = Math.min(0.2, 0.8 / Math.max(1, broken.length - 1));
  broken.forEach(([index, place], k) => ringOn(cell(index, place), INK, 'candidates', 2.6 + step * k, 3.0 + step * k));
  // What shipped: the average of the baseline once every average stands; then the average and the verdict of each
  // candidate as its verdict lands, green for a release and red for a block; then what the line says.
  ringOn(part(X_AVERAGE, rowY(0) + 13, '', base.average, 2), INK, 'shipped', 1.6, 1.95);
  runs.forEach((run, k) => {
    const from = 1.6 + 1.2 * (k + 1) / runs.length + 0.05, color = run.shipped === 'release' ? GREEN : RED;
    ringOn(part(X_AVERAGE, rowY(k + 1) + 13, '', run.average, 2), color, 'shipped', from, from + 0.4);
    ringOn(verdict(X_SHIPPED, k + 1), color, 'shipped', from, from + 0.4);
  });
  ringOn(part(X_NAME, 348, 'as shipped: ', shippedText.slice('as shipped: '.length, shippedText.indexOf(';')), 2), RED, 'shipped', 3.75, 4.1);
  // The gate: once the frame has closed, each must-pass case that the first candidate fails, in turn; then the verdict
  // of each candidate and its line of reasons, as they land: blocked in red, with its reasons, and released in green,
  // with the change in the count of the others. Then what the line of the rule says.
  runs[0].failed.filter((name) => trace.must.includes(name)).forEach((name, k) => ringOn(cell(cases.indexOf(name), 1), RED, 'must', 1.05 + 0.15 * k, 1.45 + 0.15 * k));
  runs.forEach((run, k) => {
    const [kind, from] = k === 0 ? ['must', 2.05] : ['others', 0.8 + 1.2 * k / (runs.length - 1) + 0.05];
    const y = REASON_TOP + k * 18;
    ringOn(verdict(X_GATE, k + 1), run.gate === 'release' ? GREEN : RED, kind, from, from + 0.4);
    if (run.reasons.length > 0) ringOn(part(X_NAME, y, `${run.name}  blocked: `, run.reasons.join('; '), 2), RED, kind, from, from + 0.4);
    else ringOn(part(X_NAME, y, `${run.name}  released: every must-pass case passes, and the count of the others `, `changes by ${signed(run.change)}`, 2), GREEN, kind, from, from + 0.4);
  });
  ringOn(part(X_NAME, 366, 'with the gate: ', ruleText.slice('with the gate: '.length), 2), GREEN, 'others', 3.75, 4.1);
  // The totals: the candidates that share the average of the first, and then their verdicts of the gate; then the
  // lowest average, and then its verdict and what it keeps or breaks.
  const same = runs.map((run, k) => [run, k + 1]).filter(([run]) => run.average === runs[0].average);
  same.forEach(([run, place]) => ringOn(part(X_AVERAGE, rowY(place) + 13, '', run.average, 2), INK, 'totals', 0.6, 1.0));
  same.forEach(([run, place]) => ringOn(verdict(X_GATE, place), run.gate === 'release' ? GREEN : RED, 'totals', 1.3, 1.7));
  const lowest = runs.reduce((best, run, k) => (passes(run.failed, cases) < passes(runs[best].failed, cases) ? k : best), 0), low = runs[lowest];
  ringOn(part(X_AVERAGE, rowY(lowest + 1) + 13, '', low.average, 2), RED, 'totals', 2.2, 2.6);
  ringOn(verdict(X_GATE, lowest + 1), low.gate === 'release' ? GREEN : RED, 'totals', 2.9, 3.3);
  if (low.reasons.length === 0) ringOn(part(X_NAME, REASON_TOP + lowest * 18, `${low.name}  released: `, 'every must-pass case passes', 2), GREEN, 'totals', 2.9, 3.3);
  else ringOn(part(X_NAME, REASON_TOP + lowest * 18, `${low.name}  blocked: `, low.reasons.join('; '), 2), RED, 'totals', 2.9, 3.3);
  // The practice: the run that stopped early, and then why it is blocked.
  const because = ' is blocked, because ', cut = practiceText.indexOf(because);
  ringOn(part(X_NAME, 384, 'practice: ', practiceText.slice('practice: '.length, cut), 2), AMBER, 'practice', 1.2, 1.6);
  ringOn(part(X_NAME, 384, practiceText.slice(0, cut + because.length), practiceText.slice(cut + because.length), 2), AMBER, 'practice', 2.1, 2.5);
  const motion = { rings, frame,
    rows: trace.runs.map((run, place) => (place === 0 ? baseRow : clamp01(candidateRows - (place - 1)))),
    averages: trace.runs.map((run, place) => clamp01(averages - place)),
    shipped: runs.map((run, k) => clamp01(shippedRows - k)),
    gated: runs.map((run, k) => clamp01(gateRows - k)),
    texts: { shippedLine, ruleLine, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, allowed: trace.allowed, must: trace.must, other: trace.other, runs: trace.runs, practice: trace.practice, motion,
    baseRow, candidateRows, averages, shippedRows, frame, gateRows, shippedLine, ruleLine, practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', PASS = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 112, PITCH = 22, CELL = 18, GAP = 10, ROW_TOP = 100, ROW = 38, X_AVERAGE = 654, X_SHIPPED = 716, X_GATE = 800, CHIP = 68, REASON_TOP = 270;
// The column of a case. The cases that must pass come first, and a gap sets them apart from the others.
export const cellX = (place, must = 6) => X0 + place * PITCH + (place >= must ? GAP : 0);
export const rowY = (place) => ROW_TOP + place * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A verdict in a box: green for a release, and red for a block.
function chip(ctx, x, y, word) {
  ctx.fillStyle = word === 'release' ? GREEN : RED;
  ctx.fillRect(x, y - 1, CHIP, 20);
  label(ctx, word, x + CHIP / 2, y + 13, BG, 10.5, 'center');
}

const names = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list.join(''));

// The three lines of the results, as shipped, with the gate, and of the practice.
export function linesOf(trace) {
  const [base, ...candidates] = trace.runs;
  const released = candidates.filter((run) => run.shipped === 'release').map((run) => run.name);
  const blocked = candidates.filter((run) => run.shipped === 'block').map((run) => run.name);
  const gateBlocked = candidates.filter((run) => run.gate === 'block');
  const gateReleased = candidates.filter((run) => run.gate === 'release').map((run) => run.name);
  return [`as shipped: the average releases ${names(released)} and blocks ${names(blocked)}; the baseline has ${base.average}`,
    `with the gate: ${names(gateBlocked.map((run) => run.name))} is blocked for ${gateBlocked.reduce((sum, run) => sum + run.reasons.length, 0)} must-pass cases, and ${names(gateReleased)} are released`,
    `practice: a run that stopped after ${trace.practice.ran} of ${trace.must.length + trace.other.length} cases is blocked, because ${trace.practice.reasons.join('; ')}`];
}
// The line of the reasons of a candidate.
export const reasonOf = (run) => `${run.name}  ${run.reasons.length > 0 ? `blocked: ${run.reasons.join('; ')}`
  : `released: every must-pass case passes, and the count of the others changes by ${signed(run.change)}`}`;

// The width of a text in the type of the figure: measured by the canvas where it can measure, and counted in signs
// where it cannot, a sign being 0.6 of the size of the type.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], averages: [], shipped: [], gated: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is given, or a part of a line of text, from the left of its first sign to the right of
// its last, `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion || REST;
  // How far a part still has to drop into its place, and a line of the results to rise.
  const fall = (progress) => away(progress);
  const rise = (key) => away(got(m.texts, key));
  // A text that drops into its place as it fades in: at 1 it is in its place, in full.
  const put = (progress, text, x, y, color) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    label(ctx, text, x, y - away(progress), color);
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const cases = scene.must.concat(scene.other);
  label(ctx, '24 cases and four runs: what each run fails, and what each gate decides', X_NAME, 30, INK, 13);
  label(ctx, 'must pass', X0, 62, INK);
  const column = (place) => cellX(place, scene.must.length);
  label(ctx, 'the others', column(scene.must.length), 62, DIM);
  cases.forEach((name, place) => label(ctx, name.slice(1), column(place) + CELL / 2, 88, DIM, 9, 'center'));
  if (scene.averages > 0) put(got(m.averages, 0), 'average', X_AVERAGE, 62, DIM);
  if (scene.shippedRows > 0) put(got(m.shipped, 0), 'as shipped', X_SHIPPED, 62, DIM);
  if (scene.gateRows > 0) put(got(m.gated, 0), 'with the gate', X_GATE, 62, DIM);

  scene.runs.forEach((run, place) => {
    const appear = place === 0 ? scene.baseRow : clamp01(scene.candidateRows - (place - 1));
    if (appear <= 0) return;
    const rest = rowY(place), y = rest - fall(got(m.rows, place));
    say(appear, run.name, X_NAME, y + 13, INK);
    ctx.globalAlpha = appear;
    cases.forEach((name, index) => {
      ctx.fillStyle = run.failed.includes(name) ? RED : PASS;
      ctx.fillRect(column(index), y, CELL, CELL);
      // A case that passed in the baseline and fails in this run.
      if (place > 0 && run.broken.includes(name)) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(column(index) - 2, y - 2, CELL + 4, CELL + 4);
        ctx.lineWidth = 1;
      }
    });
    ctx.globalAlpha = 1;
    say(clamp01(scene.averages - place), run.average, X_AVERAGE, rest + 13 - fall(got(m.averages, place)), INK);
    if (place === 0) return;
    const shipped = clamp01(scene.shippedRows - (place - 1));
    if (shipped > 0) {
      ctx.globalAlpha = shipped;
      chip(ctx, X_SHIPPED, rest - fall(got(m.shipped, place - 1)), run.shipped);
      ctx.globalAlpha = 1;
    }
    const gated = clamp01(scene.gateRows - (place - 1));
    if (gated > 0) {
      const drop = fall(got(m.gated, place - 1));
      ctx.globalAlpha = gated;
      chip(ctx, X_GATE, rest - drop, run.gate);
      ctx.globalAlpha = 1;
      say(gated, reasonOf(run), X_NAME, REASON_TOP + (place - 1) * 18 - drop, run.reasons.length > 0 ? RED : GREEN);
    }
  });

  // The cases that must pass: the gate looks at these columns one by one. The frame closes in on them as it fades in.
  if (scene.frame > 0) {
    const out = CLOSE_IN * (1 - ease(got(m, 'frame')));
    ctx.globalAlpha = scene.frame;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(column(0) - 5 - out, rowY(0) - 6 - out, (scene.must.length - 1) * PITCH + CELL + 10 + 2 * out, (scene.runs.length - 1) * ROW + CELL + 12 + 2 * out);
    ctx.globalAlpha = 1;
  }

  const [shippedText, ruleText, practiceText] = linesOf(scene);
  say(scene.shippedLine, shippedText, X_NAME, 348 + rise('shippedLine'), RED);
  say(scene.ruleLine, ruleText, X_NAME, 366 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, practiceText, X_NAME, 384 + rise('practiceLine'), AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = PASS; ctx.fillRect(x, 430, 14, 14);
  label(ctx, 'passes', x + 22, 441);
  x += 90;
  ctx.fillStyle = RED; ctx.fillRect(x, 430, 14, 14);
  label(ctx, 'fails', x + 22, 441);
  x += 84;
  ctx.fillStyle = RED; ctx.fillRect(x + 2, 430, 14, 14);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, 428, 18, 18); ctx.lineWidth = 1;
  label(ctx, 'passed in the baseline, and fails now', x + 28, 441);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
