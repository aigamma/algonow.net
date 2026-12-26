// The lesson's animation, without a DOM: the same passes, rate, gate_shipped,
// gate, and flips as solution.py (and the gate of the practice answer), run on
// the same cases and runs (python/fixtures/runs.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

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
  const candidates = trace.runs.length - 1;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, allowed: trace.allowed, must: trace.must, other: trace.other, runs: trace.runs, practice: trace.practice,
    baseRow: state('intro', 0.4, 1.2),
    candidateRows: state('candidates', 0.5, 1.8) * candidates,
    averages: state('shipped', 0.4, 1.0) * trace.runs.length,
    shippedRows: state('shipped', 1.6, 1.2) * candidates,
    frame: state('must', 0.4, 0.6),
    gateRows: state('must', 1.4, 0.6) + state('others', 0.8, 1.2) * (candidates - 1),
    shippedLine: state('shipped', 3.4, 0.5),
    ruleLine: state('others', 3.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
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
  const cases = scene.must.concat(scene.other);
  const [base, ...candidates] = scene.runs;
  label(ctx, '24 cases and four runs: what each run fails, and what each gate decides', X_NAME, 30, INK, 13);
  label(ctx, 'must pass', X0, 62, INK);
  const column = (place) => cellX(place, scene.must.length);
  label(ctx, 'the others', column(scene.must.length), 62, DIM);
  cases.forEach((name, place) => label(ctx, name.slice(1), column(place) + CELL / 2, 88, DIM, 9, 'center'));
  if (scene.averages > 0) label(ctx, 'average', X_AVERAGE, 62, DIM);
  if (scene.shippedRows > 0) label(ctx, 'as shipped', X_SHIPPED, 62, DIM);
  if (scene.gateRows > 0) label(ctx, 'with the gate', X_GATE, 62, DIM);

  scene.runs.forEach((run, place) => {
    const appear = place === 0 ? scene.baseRow : clamp01(scene.candidateRows - (place - 1));
    if (appear <= 0) return;
    const y = rowY(place);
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
    say(clamp01(scene.averages - place), run.average, X_AVERAGE, y + 13, INK);
    if (place === 0) return;
    const shipped = clamp01(scene.shippedRows - (place - 1));
    if (shipped > 0) {
      ctx.globalAlpha = shipped;
      chip(ctx, X_SHIPPED, y, run.shipped);
      ctx.globalAlpha = 1;
    }
    const gated = clamp01(scene.gateRows - (place - 1));
    if (gated > 0) {
      ctx.globalAlpha = gated;
      chip(ctx, X_GATE, y, run.gate);
      ctx.globalAlpha = 1;
      const text = run.reasons.length > 0 ? `blocked: ${run.reasons.join('; ')}`
        : `released: every must-pass case passes, and the count of the others changes by ${signed(run.change)}`;
      say(gated, `${run.name}  ${text}`, X_NAME, REASON_TOP + (place - 1) * 18, run.reasons.length > 0 ? RED : GREEN);
    }
  });

  // The cases that must pass: the gate looks at these columns one by one.
  if (scene.frame > 0) {
    ctx.globalAlpha = scene.frame;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(column(0) - 5, rowY(0) - 6, (scene.must.length - 1) * PITCH + CELL + 10, (scene.runs.length - 1) * ROW + CELL + 12);
    ctx.globalAlpha = 1;
  }

  const released = candidates.filter((run) => run.shipped === 'release').map((run) => run.name);
  const blocked = candidates.filter((run) => run.shipped === 'block').map((run) => run.name);
  const gateBlocked = candidates.filter((run) => run.gate === 'block');
  const gateReleased = candidates.filter((run) => run.gate === 'release').map((run) => run.name);
  say(scene.shippedLine, `as shipped: the average releases ${names(released)} and blocks ${names(blocked)}; the baseline has ${base.average}`, X_NAME, 348, RED);
  say(scene.ruleLine, `with the gate: ${names(gateBlocked.map((run) => run.name))} is blocked for ${gateBlocked.reduce((sum, run) => sum + run.reasons.length, 0)} must-pass cases, and ${names(gateReleased)} are released`, X_NAME, 366, GREEN);
  say(scene.practiceLine, `practice: a run that stopped after ${scene.practice.ran} of ${cases.length} cases is blocked, because ${scene.practice.reasons.join('; ')}`, X_NAME, 384, AMBER);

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
}
