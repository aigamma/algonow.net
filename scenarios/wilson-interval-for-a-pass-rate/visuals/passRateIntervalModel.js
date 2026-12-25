// The lesson's animation, without a DOM: the same textbook_interval,
// wilson_interval, and overlap as solution.py (and the practice answer's
// cases_needed), run on the same eval (python/fixtures/evals.json), recorded
// as a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
//
// One honest shortcut: the ten thousand simulated evals come from Python's
// seeded random generator, which JavaScript cannot replay. Their histogram is
// carried in evals.json, pinned by a Python test that runs the simulation
// again, and this model counts from it how often each interval holds the true
// rate.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// textbook_interval from solution.py: what the dashboard showed, the rate plus or minus z standard errors.
export function textbookInterval(passed, total, z = 1.96) {
  const rate = passed / total;
  const half = z * Math.sqrt(rate * (1 - rate) / total);
  return [rate - half, rate + half];
}

// wilson_interval from solution.py: the range of true pass rates that fit `passed` of `total`.
export function wilsonInterval(passed, total, z = 1.96) {
  if (total <= 0) throw new RangeError('there are no cases to count');
  if (!(passed >= 0 && passed <= total)) throw new RangeError(`passed must be between 0 and ${total}, got ${passed}`);
  const extra = z * z;                  // about 4: as if 2 more passes and 2 more failures had been seen
  const center = (passed + extra / 2) / (total + extra);
  const half = z * Math.sqrt(passed * (total - passed) / total + extra / 4) / (total + extra);
  return [center - half, passed === total ? 1 : center + half];
}

// overlap from solution.py: the part that two intervals share, or null when they are apart.
export function overlap(first, second) {
  const low = Math.max(first[0], second[0]);
  const high = Math.min(first[1], second[1]);
  return low > high ? null : [low, high];
}

// cases_needed from practice_answer.py: the smallest eval whose Wilson interval is no wider than `width`.
export function casesNeeded(rate, width, limit = 100000) {
  for (let total = 1; total <= limit; total += 1) {
    const [low, high] = wilsonInterval(rate * total, total);
    if (high - low <= width) return total;
  }
  throw new RangeError(`no eval of up to ${limit} cases is that precise`);
}

// In how many of the simulated evals an interval holds the true rate.
export function holds(interval, histogram, total, rate) {
  let count = 0;
  for (const [passed, evals] of Object.entries(histogram)) {
    const [low, high] = interval(Number(passed), total);
    if (low <= rate && rate <= high) count += evals;
  }
  return count;
}

const four = (pair) => pair.map((value) => value.toFixed(4));

// The numbers the picture is drawn from, at full precision.
export function measure(data) {
  const { cases, passed, z, simulation } = data;
  const rows = passed.map((count) => ({ passed: count, rate: count / cases, textbook: textbookInterval(count, cases, z), wilson: wilsonInterval(count, cases, z) }));
  const old = rows[0].wilson;
  const fresh = wilsonInterval(cases, cases, z);
  const more = 10 * cases;
  const oldMore = wilsonInterval(10 * passed[0], more, z);
  const freshMore = wilsonInterval(more, more, z);
  return { cases, rows, shared: overlap(old, fresh), fresh, more: { cases: more, passed: 10 * passed[0], old: oldMore, new: freshMore, apart: overlap(oldMore, freshMore) === null },
    luck: simulation.trueRate ** cases,
    textbookHolds: holds((count, total) => textbookInterval(count, total, z), simulation.histogram, cases, simulation.trueRate),
    wilsonHolds: holds((count, total) => wilsonInterval(count, total, z), simulation.histogram, cases, simulation.trueRate),
    practice: { perfect: casesNeeded(1.0, 0.05), usual: casesNeeded(0.95, 0.10) } };
}

export function buildTrace(data) {
  const found = measure(data);
  const { simulation } = data;
  return {
    cases: found.cases,
    rows: found.rows.map((row) => ({ passed: row.passed, rate: row.rate.toFixed(4), textbook: four(row.textbook), wilson: four(row.wilson) })),
    shared: four(found.shared),
    failureIn: Math.round(1 / (1 - found.fresh[0])),
    luck: found.luck.toFixed(4),
    more: { cases: found.more.cases, old: four(found.more.old), new: four(found.more.new), apart: found.more.apart },
    simulation: { runs: simulation.runs, trueRate: simulation.trueRate.toFixed(4), histogram: { ...simulation.histogram }, allPass: simulation.histogram[String(found.cases)],
      textbookHolds: found.textbookHolds, wilsonHolds: found.wilsonHolds },
    practice: { perfect: found.practice.perfect, usual: found.practice.usual, points: (100 * (found.fresh[1] - found.fresh[0])).toFixed(1) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The three counts, what the
// dashboard showed, how often a prompt with a true rate of 95% passes every
// case, the Wilson intervals, the range two of them share, how often each
// interval holds the true rate, ten times the cases, and the practice.
const DURATION = { intro: 4.0, shipped: 4.4, luck: 4.6, wilson: 4.6, shared: 4.2, coverage: 4.6, more: 4.2, practice: 4.0 };

export const percent = (value) => `${(100 * value).toFixed(1)}%`;
const range = (pair) => `${percent(pair[0])} to ${percent(pair[1])}`;
const thousands = (count) => count.toLocaleString('en-US');

export function buildTimeline(trace, data) {
  const values = measure(data);
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { cases, rows, more } = values;
  const { simulation } = trace;
  const [old, , fresh] = rows;
  const counts = Object.entries(simulation.histogram).sort((a, b) => b[1] - a[1]).map(([passed]) => Number(passed));
  const place = ['most', 'second most', 'third most'][counts.indexOf(cases)];
  push('intro', `An eval of ${cases} cases. The old prompt passed ${old.passed} of them, and the new one passes all ${cases}. How much does ${cases} of ${cases} say about the true pass rate?`);
  push('shipped', `What shipped is the rate plus or minus 1.96 standard errors. For ${rows[0].passed} and ${rows[1].passed} of ${cases} it runs past 100%, and for ${cases} of ${cases} it has no width at all: ${range(fresh.textbook)}.`);
  push('luck', `Is a perfect score proof? Suppose the true rate is ${(100 * data.simulation.trueRate).toFixed(0)}%. Of ${thousands(simulation.runs)} simulated evals of ${cases} cases, ${thousands(simulation.allPass)} pass every case. That is the ${place} likely result.`);
  push('wilson', `The Wilson interval is the range of true rates that fit a count. For ${cases} of ${cases} it runs from ${percent(fresh.wilson[0])} to ${percent(fresh.wilson[1])}: there may be as much as 1 failure in ${trace.failureIn}.`);
  push('shared', `The intervals for ${old.passed} of ${cases} and ${cases} of ${cases} share the range from ${percent(values.shared[0])} to ${percent(values.shared[1])}. Twenty cases cannot tell the old prompt from the new one.`);
  push('coverage', `How often does each interval hold the true rate? In the same ${thousands(simulation.runs)} evals, what the dashboard showed holds it ${thousands(simulation.textbookHolds)} times, and the Wilson interval ${thousands(simulation.wilsonHolds)} times.`);
  push('more', `Ten times the cases narrow the intervals. ${more.passed} of ${more.cases} gives ${range(more.old)}, and ${more.cases} of ${more.cases} gives ${range(more.new)}. Now the two are apart.`);
  push('practice', `Practice variation: turn the question around. How many cases does a perfect score need before it shows a true rate above 95%? The answer is ${trace.practice.perfect}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start), values };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: which intervals are on show, how
// far the histogram and the two counts have grown, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { values } = timeline;
  const rows = values.rows.map((row, index) => ({ ...row, shown: state('intro', 0.4 + index * 0.5, 0.4),
    dashboard: state('shipped', 0.5 + index * 0.9, 0.5), wilsonAlpha: state('wilson', 0.5 + index * 0.9, 0.5),
    more: index === 1 ? null : { ...(index === 0 ? { passed: values.more.passed, interval: values.more.old } : { passed: values.more.cases, interval: values.more.new }),
      cases: values.more.cases, alpha: state('more', index === 0 ? 0.5 : 1.5, 0.5) } }));
  const entries = Object.entries(trace.simulation.histogram).map(([passed, evals]) => ({ passed: Number(passed), evals }));
  const histogram = entries.map((entry, index) => ({ ...entry, grown: state('luck', 0.5 + index * 0.3, 0.5), all: entry.passed === trace.cases }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, cases: trace.cases, rows, histogram,
    simulation: { runs: trace.simulation.runs, trueRate: data.simulation.trueRate, alpha: state('luck', 0.2, 0.4) },
    shared: { alpha: state('shared', 0.5, 0.6), range: values.shared },
    coverage: { alpha: state('coverage', 0.3, 0.4), dashboard: state('coverage', 0.7, 0.9), wilson: state('coverage', 2.0, 0.9),
      textbookHolds: trace.simulation.textbookHolds, wilsonHolds: trace.simulation.wilsonHolds },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, AXIS_X = 250, AXIS_END = 860, AXIS_FROM = 0.6, AXIS_TO = 1.05, AXIS_Y = 246;
const ROW_Y = [80, 142, 204];
const xOf = (rate) => AXIS_X + (rate - AXIS_FROM) / (AXIS_TO - AXIS_FROM) * (AXIS_END - AXIS_X);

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
  const bar = (alpha, from, to, y, height, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(xOf(from), y, Math.max(2, xOf(to) - xOf(from)), height);
    ctx.globalAlpha = 1;
  };
  label(ctx, `what does a pass rate from ${scene.cases} cases say about the true pass rate?`, LEFT, 36, INK, 13);

  // The scale: true pass rates from 60% to 105%, and the part past 100% that no rate can reach.
  ctx.fillStyle = CELL;
  ctx.fillRect(xOf(1), 56, AXIS_END - xOf(1), AXIS_Y - 56);
  label(ctx, 'past 100%', AXIS_END, 52, DIM, 10.5, 'right');
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(AXIS_X, AXIS_Y + 0.5); ctx.lineTo(AXIS_END, AXIS_Y + 0.5);
  for (const tick of [0.6, 0.7, 0.8, 0.9, 1.0]) { ctx.moveTo(Math.round(xOf(tick)) + 0.5, 56); ctx.lineTo(Math.round(xOf(tick)) + 0.5, AXIS_Y + 5); }
  ctx.stroke();
  for (const tick of [0.6, 0.7, 0.8, 0.9, 1.0]) label(ctx, `${(100 * tick).toFixed(0)}%`, xOf(tick), AXIS_Y + 18, DIM, 10.5, 'center');

  // The range that the old prompt's interval and the new prompt's interval share.
  if (scene.shared.alpha > 0) {
    const [from, to] = scene.shared.range;
    ctx.globalAlpha = 0.16 * scene.shared.alpha;
    ctx.fillStyle = GREEN;
    ctx.fillRect(xOf(from), 56, xOf(to) - xOf(from), AXIS_Y - 56);
    ctx.globalAlpha = 1;
    say(scene.shared.alpha, `both prompts fit a true rate from ${percent(from)} to ${percent(to)}`, (xOf(from) + xOf(to)) / 2, AXIS_Y + 34, GREEN, 10.5, 'center');
  }

  // One row for each count: the rate, what the dashboard showed, the Wilson interval, and ten times the cases.
  scene.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    say(row.shown, `${row.passed} of ${scene.cases} pass: ${percent(row.rate)}`, LEFT, y - 14, INK);
    if (row.shown > 0) {
      ctx.globalAlpha = row.shown;
      ctx.fillStyle = INK;
      ctx.fillRect(Math.round(xOf(row.rate)) - 1, y - 24, 2, 9);
      ctx.globalAlpha = 1;
    }
    say(row.dashboard, `dashboard ${range(row.textbook)}`, LEFT, y, AMBER);
    bar(row.dashboard, row.textbook[0], Math.min(1, row.textbook[1]), y - 8, 8, AMBER);
    if (row.textbook[1] > 1) bar(row.dashboard, 1, row.textbook[1], y - 8, 8, RED);
    if (row.textbook[0] === row.textbook[1]) say(row.dashboard, 'no width', xOf(1) + 9, y, AMBER);
    say(row.wilsonAlpha, `Wilson    ${range(row.wilson)}`, LEFT, y + 14, GREEN);
    bar(row.wilsonAlpha, row.wilson[0], row.wilson[1], y + 6, 8, GREEN);
    if (row.more) {
      say(row.more.alpha, `${row.more.passed} of ${row.more.cases}: ${range(row.more.interval)}`, LEFT, y + 28, INK);
      bar(row.more.alpha, row.more.interval[0], row.more.interval[1], y + 20, 8, INK);
    }
  });

  // Ten thousand simulated evals: how many come out with each number of passes.
  const { simulation, histogram, coverage } = scene;
  say(simulation.alpha, `${thousands(simulation.runs)} evals of ${scene.cases} cases, when the true rate is ${(100 * simulation.trueRate).toFixed(0)}%:`, LEFT, 306, INK);
  const most = Math.max(...histogram.map((entry) => entry.evals));
  histogram.forEach((entry, index) => {
    if (entry.grown <= 0) return;
    const x = 40 + index * 58;
    const height = Math.max(1, 62 * entry.evals / most * entry.grown);
    ctx.fillStyle = entry.all ? AMBER : TINT;
    ctx.fillRect(x, 396 - height, 42, height);
    say(entry.grown, thousands(entry.evals), x + 21, 396 - height - 5, entry.all ? AMBER : DIM, 10.5, 'center');
    label(ctx, String(entry.passed), x + 21, 410, entry.all ? AMBER : DIM, 10.5, 'center');
  });
  if (simulation.alpha > 0) say(simulation.alpha, `cases passed, of ${scene.cases}`, 40, 424, DIM);

  // In how many of those evals each interval holds the true rate.
  say(coverage.alpha, 'evals whose interval holds the true rate:', 470, 306, INK);
  const count = (grown, total, y, color, name) => {
    if (coverage.alpha <= 0) return;
    ctx.globalAlpha = coverage.alpha;
    ctx.strokeStyle = LINE;
    ctx.strokeRect(470.5, y + 0.5, 300, 12);
    ctx.fillStyle = color;
    ctx.fillRect(470, y, 300 * grown * total / simulation.runs, 13);
    ctx.globalAlpha = 1;
    say(grown, `${name}: ${thousands(total)} of ${thousands(simulation.runs)}`, 470, y + 28, color);
  };
  count(coverage.dashboard, coverage.textbookHolds, 318, AMBER, 'what the dashboard showed');
  count(coverage.wilson, coverage.wilsonHolds, 364, GREEN, 'the Wilson interval');

  const { practiceTrace } = scene;
  say(scene.practice, `practice: a perfect score shows a true rate above 95% only from ${practiceTrace.perfect} cases on; ${scene.cases} cases leave ${practiceTrace.points} points of doubt`, LEFT, 446, AMBER);

  // The key.
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 458, 21, 9);
  label(ctx, 'the rate plus or minus 1.96 standard errors', LEFT + 30, 467);
  ctx.fillStyle = RED; ctx.fillRect(360, 458, 21, 9);
  label(ctx, 'rates that cannot be', 390, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(548, 458, 21, 9);
  label(ctx, 'the true rates that fit the count', 578, 467);
  ctx.globalAlpha = 1;
}
