// The lesson's animation, without a DOM: the same run_cascade,
// thresholds_to_try, and choose_threshold as solution.py (and the practice
// answer's choose_within_budget), run on the same ten audited requests
// (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);

// run_cascade from solution.py: the teacher answers at or below the threshold.
export function runCascade(requests, threshold, studentCost = 1, teacherCost = 10) {
  if (!requests.length) throw new Error('no requests to run');
  let escalated = 0;
  let correct = 0;
  for (const request of requests) {
    let right;
    if (request.confidence <= threshold) {
      escalated += 1;
      right = request.teacher_right;
    } else {
      right = request.student_right;
    }
    if (right) correct += 1;
  }
  const total = requests.length;
  return { threshold, escalated, accuracy: correct / total, cost: studentCost + (teacherCost * escalated) / total };
}

// thresholds_to_try from solution.py: 0.0 and each confidence that occurs, ascending.
export const thresholdsToTry = (requests) => [0, ...[...new Set(requests.map((request) => request.confidence))].sort((a, b) => a - b)];

// choose_threshold from solution.py: the first candidate that reaches the target.
export function chooseThreshold(requests, target) {
  for (const threshold of thresholdsToTry(requests)) {
    const result = runCascade(requests, threshold);
    if (result.accuracy >= target) return result;
  }
  return null;
}

// choose_within_budget from practice_answer.py.
export function chooseWithinBudget(requests, budget) {
  let best = null;
  for (const threshold of thresholdsToTry(requests)) {
    const result = runCascade(requests, threshold);
    if (result.cost > budget) break;
    if (best === null || result.accuracy > best.accuracy) best = result;
  }
  return best;
}

export function buildTrace(data) {
  const { requests } = data;
  const total = requests.length;
  const ordered = [...requests].sort((a, b) => a.confidence - b.confidence);
  return {
    requests: ordered.map((r) => ({ id: r.id, confidence: r.confidence, studentRight: r.student_right, teacherRight: r.teacher_right })),
    student: { accuracy: requests.filter((r) => r.student_right).length / total, cost: data.studentCost },
    teacher: { accuracy: requests.filter((r) => r.teacher_right).length / total, cost: data.teacherCost },
    rows: thresholdsToTry(requests).map((threshold) => runCascade(requests, threshold)),
    shipped: runCascade(requests, data.shipped),
    chosen: data.targets.map((target) => ({ target, result: chooseThreshold(requests, target) })),
    practice: data.budgets.map((budget) => ({ budget, result: chooseWithinBudget(requests, budget) })),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests appear, the
// threshold that shipped is shown, the threshold is swept over every candidate
// in four stretches that each have something to say, and the choice is made.
const INTRO = 3.4;
const SHIPPED = 3.6;
const SWEEP_AT = 0.3;           // inside a sweep beat: the first candidate of the stretch
const SWEEP_STEP = 1.0;         // one candidate
const SWEEP_TAIL = 0.7;
const CHOOSE = 3.6;
const PRACTICE = 3.4;

const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// The sweep in stretches: up to the first row that reaches the target, the
// rows at that accuracy, the rows that beat it, and the rows after the peak.
export function sweepStretches(trace) {
  const { rows } = trace;
  const target = trace.chosen[0].target;
  const first = rows.findIndex((row) => row.accuracy >= target);
  const best = Math.max(...rows.map((row) => row.accuracy));
  const peakStart = rows.findIndex((row) => row.accuracy === best);
  let peakEnd = peakStart;
  while (peakEnd + 1 < rows.length && rows[peakEnd + 1].accuracy === best) peakEnd += 1;
  const cuts = [0, first, peakStart, peakEnd + 1, rows.length].filter((cut, index, all) => index === 0 || cut > all[index - 1]);
  const stretches = [];
  for (let index = 0; index + 1 < cuts.length; index += 1) stretches.push({ from: cuts[index], to: cuts[index + 1] });
  return stretches;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { rows, requests, student, teacher, shipped } = trace;
  const total = requests.length;
  const target = trace.chosen[0];
  add({ kind: 'intro',
    caption: `${total} audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on ${Math.round(student.accuracy * total)}, the teacher alone on ${Math.round(teacher.accuracy * total)}, at ${teacher.cost / student.cost} times the cost.` }, INTRO);
  const keptWrong = requests.filter((r) => r.confidence > shipped.threshold && !r.studentRight).map((r) => f2(r.confidence));
  add({ kind: 'shipped',
    caption: `What shipped escalates at or below ${f2(shipped.threshold)}: ${shipped.escalated} request goes to the teacher. Accuracy ${f2(shipped.accuracy)}, cost ${f2(shipped.cost)}. The student's wrong answers at ${list(keptWrong)} were confident enough to go out.` }, SHIPPED);

  const stretches = sweepStretches(trace);
  const best = Math.max(...rows.map((row) => row.accuracy));
  const peakStart = rows.findIndex((row) => row.accuracy === best);
  stretches.forEach((stretch, index) => {
    const part = rows.slice(stretch.from, stretch.to);
    const thresholds = list(part.map((row) => f2(row.threshold)));
    let caption;
    if (index === 0) {
      caption = `Sweep the threshold over every value the audit can tell apart, starting with ${thresholds}. Each step hands one more request to the teacher: accuracy ${part.map((row) => f2(row.accuracy)).join(', ')}; cost ${f2(part[0].cost)} to ${f2(part[part.length - 1].cost)}.`;
    } else if (stretch.from < peakStart) {
      const more = part.slice(1).map((row) => `${f2(row.threshold)} costs ${f2(row.cost)} for the same accuracy`);
      caption = `At ${f2(part[0].threshold)} the accuracy reaches ${f2(part[0].accuracy)}, the target, with ${part[0].escalated} escalated and a cost of ${f2(part[0].cost)}.${more.length ? ` ${more.join('; ')}.` : ''}`;
    } else if (part[0].accuracy === best) {
      caption = `From ${f2(part[0].threshold)} to ${f2(part[part.length - 1].threshold)} the accuracy is ${f2(best)}, better than the teacher alone at ${f2(teacher.accuracy)}: the student is right on a request the teacher gets wrong.`;
    } else {
      const last = part[part.length - 1];
      caption = `At ${f2(part[0].threshold)} that request is escalated too, and the accuracy falls back to ${f2(part[0].accuracy)}. Escalating everything costs ${f2(last.cost)}, more than the teacher alone at ${f2(teacher.cost)}.`;
    }
    add({ kind: 'sweep', label: String(index), from: stretch.from, to: stretch.to, caption }, SWEEP_AT + part.length * SWEEP_STEP + SWEEP_TAIL);
  });

  const second = trace.chosen[1];
  add({ kind: 'choose',
    caption: `Target ${f2(target.target)}: the first threshold that reaches it is the cheapest, ${f2(target.result.threshold)}. That is the teacher's accuracy at ${f2(target.result.cost)} against ${f2(teacher.cost)}. A target of ${f2(second.target)} gives ${f2(second.result.threshold)} at a cost of ${f2(second.result.cost)}.` }, CHOOSE);
  add({ kind: 'practice',
    caption: `Practice variation: a budget in place of a target. ${trace.practice.map((entry) => `A budget of ${f2(entry.budget)} a request gives ${f2(entry.result.threshold)}, with accuracy ${f2(entry.result.accuracy)} at a cost of ${f2(entry.result.cost)}`).join('. ')}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves. Each request drops into place, the least confident first. The line glides in from the left
// to where it shipped; in the sweep it glides back to the start, and then to each candidate before that candidate's
// row is plotted, so the requests the teacher answers are always the ones the line has reached (every confidence is
// a candidate, so no request lies between two of them). The outline of a request moves down from the student's
// square to the teacher's when the line reaches it, and back up when the line leaves it. Each new dot travels from
// the dot before it to its place, drawing its piece of the curve, and its cost drops in under it. The readout and
// the lines below drop in, and the ring of the choice closes in.
export const DROP = 8, CLOSE_IN = 10;
const GLIDE_IN = 0.6, GLIDE = 0.45, SLIDE_FOR = 0.3, PLOT_FOR = 0.4, LABEL_FOR = 0.3, SETTLE_AT = 0.3, SETTLE_FOR = 0.8;

// The progress at which an eased motion has covered the share e of its way: the inverse of ease.
const unease = (e) => (e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2);

// The glides of the line in one step, in x: from where, to where, and when, in seconds from the start of the step.
export function glidesIn(beat, trace) {
  const { rows } = trace;
  if (beat.kind === 'shipped') return [{ from: xOf(0), to: xOf(trace.shipped.threshold), at: 0, duration: GLIDE_IN }];
  if (beat.kind === 'choose') return [{ from: xOf(rows[rows.length - 1].threshold), to: xOf(trace.chosen[0].result.threshold), at: SETTLE_AT, duration: SETTLE_FOR }];
  if (beat.kind !== 'sweep') return [];
  const glides = [];
  for (let k = beat.from; k < beat.to; k += 1) {
    const step = k - beat.from;
    const duration = step === 0 ? SWEEP_AT : GLIDE;     // the first glide of a stretch fits before its first row
    glides.push({ from: xOf(k === 0 ? trace.shipped.threshold : rows[k - 1].threshold), to: xOf(rows[k].threshold), at: SWEEP_AT + step * SWEEP_STEP - duration, duration });
  }
  return glides;
}

// Where the line stands, in x, after the glides of a step that have started by `local`.
function glided(glides, local) {
  let x = null;
  for (const glide of glides) if (local >= glide.at) x = lerp(glide.from, glide.to, ease(ramp(local, glide.at, glide.duration)));
  return x;
}

// When, in this step, the line last crossed the request at x into the side the request is on now: rightward when
// the request went to the teacher, leftward when it came back to the student. Null when it has not crossed it.
function crossedAt(glides, local, x, escalated) {
  let last = null;
  for (const glide of glides) {
    const rightward = glide.to > glide.from;
    if (local < glide.at || rightward !== escalated) continue;
    const crosses = rightward ? x > glide.from + 1e-9 && x <= glide.to + 1e-9 : x <= glide.from + 1e-9 && x > glide.to + 1e-9;
    if (!crosses) continue;
    const when = glide.at + glide.duration * unease(clamp01((x - glide.from) / (glide.to - glide.from)));
    if (when <= local + 1e-6) last = when;
  }
  return last;
}

// The drawable state at `elapsed` seconds: where the threshold stands, what
// the cascade gives there, how many rows of the sweep have been plotted, the
// choice, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));
  const { rows } = trace;
  const target = trace.chosen[0];

  // How many rows of the sweep are plotted, and the row the line stands on.
  let plotted = 0;
  let standing = null;        // a row index, or null when the line is not on a candidate
  for (const sweep of timeline.beats.filter((b) => b.kind === 'sweep')) {
    const at = timeline.beats.indexOf(sweep);
    if (beatIndex > at) { plotted = sweep.to; standing = sweep.to - 1; }
    else if (beatIndex === at && local >= SWEEP_AT) {
      const reached = Math.min(sweep.to - sweep.from, Math.floor((local - SWEEP_AT) / SWEEP_STEP) + 1);
      plotted = sweep.from + reached;
      standing = plotted - 1;
    }
  }

  // The threshold the line stands for.
  let threshold = null;
  let result = null;
  if (beat.kind === 'shipped') {
    threshold = trace.shipped.threshold;
    result = local >= 0.6 ? trace.shipped : null;
  } else if (beat.kind === 'sweep') {
    if (standing !== null) { threshold = rows[standing].threshold; result = rows[standing]; }
  } else if (beatIndex >= indexOf('choose')) {
    const chosenRow = rows.findIndex((row) => row.threshold === target.result.threshold);
    const settle = beat.kind === 'choose' ? ease(ramp(local, SETTLE_AT, SETTLE_FOR)) : 1;
    const from = rows[rows.length - 1].threshold;
    threshold = from + (rows[chosenRow].threshold - from) * settle;
    result = settle >= 1 ? rows[chosenRow] : null;
  }

  // Where the line is drawn: gliding in the steps that move it, on the threshold in the others.
  const glides = glidesIn(beat, trace);
  let lineX = null;
  if (beat.kind === 'shipped' || beat.kind === 'sweep') lineX = glided(glides, local);
  else if (threshold !== null) lineX = xOf(threshold);
  // The requests the teacher answers: the ones the line has reached while it glides in or back to the start, and
  // the ones at or below the threshold otherwise (the line then stands on it, or glides toward the next candidate).
  const byLine = beat.kind === 'shipped' || (beat.kind === 'sweep' && threshold === null);
  const requests = trace.requests.map((request, index) => {
    const x = xOf(request.confidence);
    const escalated = byLine ? lineX !== null && x <= lineX + 1e-6 : threshold !== null && request.confidence <= threshold;
    const crossed = crossedAt(glides, local, x, escalated);
    const moved = crossed === null ? 1 : ramp(local, crossed, SLIDE_FOR);
    return { ...request, appear: beat.kind === 'intro' ? ramp(local, 0.2 + index * 0.18, 0.4) : 1, escalated,
      outline: escalated ? moved : 1 - moved };     // where the outline is: 0 on the student's square, 1 on the teacher's
  });

  // The newest row of the curve: how far its dot has travelled, and how far its cost and the readout have dropped in.
  let plotting = 1, costIn = 1, readoutIn = 1;
  if (beat.kind === 'sweep' && standing !== null && standing >= beat.from) {
    const since = SWEEP_AT + (standing - beat.from) * SWEEP_STEP;
    plotting = ramp(local, since, PLOT_FOR);
    costIn = ramp(local, since + 0.1, LABEL_FOR);
    readoutIn = ramp(local, since, LABEL_FOR);
  } else if (beat.kind === 'shipped') readoutIn = ramp(local, 0.6, LABEL_FOR);
  else if (beat.kind === 'choose') readoutIn = ramp(local, SETTLE_AT + SETTLE_FOR, LABEL_FOR);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, requests, threshold, result, rows, plotted, lineX, plotting, costIn, readoutIn,
    student: trace.student, teacher: trace.teacher, target: target.target,
    shippedNote: beat.kind === 'shipped' ? ramp(local, 0.6, 0.4) : 0, shipped: trace.shipped,
    chosen: state(indexOf('choose'), 1.2, 0.5), chosenResults: trace.chosen,
    practice: finished ? 1 : state(indexOf('practice'), 0.6, 0.5), practiceResults: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, amber: AMBER, red: RED };
const LEFT = 28;
export const ZERO_X = 96;                            // where threshold 0.00 sits: left of every request
const X0 = 150, X1 = 846, C0 = 0.35, C1 = 1.0;       // the confidence axis
export const xOf = (confidence) => (confidence <= 0 ? ZERO_X : X0 + ((confidence - C0) / (C1 - C0)) * (X1 - X0));
export const STUDENT_Y = 96, TEACHER_Y = 132, MARK = 18;
export const LINE_OFFSET = MARK / 2 + 5;             // the line is drawn just right of the request at its threshold
export const CHART_TOP = 262, CHART_BOTTOM = 372;    // accuracy 1.00 at the top, 0.50 at the bottom
export const yOf = (accuracy) => CHART_BOTTOM - ((accuracy - 0.5) / 0.5) * (CHART_BOTTOM - CHART_TOP);

function drawRequests(ctx, scene) {
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('student', LEFT, STUDENT_Y + 13);
  ctx.fillText('teacher', LEFT, TEACHER_Y + 13);
  if (scene.lineX !== null) {
    const x = scene.lineX + LINE_OFFSET;
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = AMBER;
    ctx.fillRect(ZERO_X - 14, STUDENT_Y - 22, x - (ZERO_X - 14), TEACHER_Y + MARK + 30 - (STUDENT_Y - 22));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, STUDENT_Y - 28); ctx.lineTo(x, CHART_BOTTOM + 8); ctx.stroke();
    ctx.lineWidth = 1;
    if (scene.threshold !== null) {
      ctx.fillStyle = AMBER;
      // The label goes to the right of the line while it fits there, counting a
      // wide monospace face (0.63 em a character), and to the left otherwise.
      const label = `at or below ${f2(scene.threshold)}: the teacher answers`;
      const fits = x + 6 + label.length * 10.5 * 0.63 <= W - 8;
      ctx.textAlign = fits ? 'left' : 'right';
      ctx.fillText(label, x + (fits ? 6 : -6), STUDENT_Y - 18);
    }
  }
  scene.requests.forEach((request) => {
    if (request.appear <= 0) return;
    const x = xOf(request.confidence) - MARK / 2;
    const fall = DROP * (1 - ease(request.appear));
    const toTeacher = ease(request.outline);
    const square = (y, right, solid) => {
      ctx.globalAlpha = request.appear * solid;
      ctx.fillStyle = right ? GREEN : RED;
      ctx.fillRect(x, y - fall, MARK, MARK);
    };
    square(STUDENT_Y, request.studentRight, 1 - 0.7 * toTeacher);
    square(TEACHER_Y, request.teacherRight, 0.3 + 0.7 * toTeacher);
    // The outline marks the answer returned, and moves between the two squares.
    ctx.globalAlpha = request.appear;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 2, lerp(STUDENT_Y, TEACHER_Y, toTeacher) - 2 - fall, MARK + 4, MARK + 4);
    ctx.lineWidth = 1;
    ctx.fillStyle = DIM;
    ctx.textAlign = 'center';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillText(f2(request.confidence).slice(1), x + MARK / 2, TEACHER_Y + MARK + 16 - fall);
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('confidence', LEFT, TEACHER_Y + MARK + 16);
}

function drawReadout(ctx, scene) {
  ctx.textAlign = 'left';
  const y = 204;
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText(`student alone: accuracy ${f2(scene.student.accuracy)}, cost ${f2(scene.student.cost)}    teacher alone: accuracy ${f2(scene.teacher.accuracy)}, cost ${f2(scene.teacher.cost)}`, LEFT, y);
  if (scene.result && scene.readoutIn > 0) {
    ctx.globalAlpha = scene.readoutIn;
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(`the cascade here: ${scene.result.escalated} escalated, accuracy ${f2(scene.result.accuracy)}, cost ${f2(scene.result.cost)}`, LEFT, y + 24 - DROP * (1 - ease(scene.readoutIn)));
    ctx.globalAlpha = 1;
  }
}

function drawChart(ctx, scene) {
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'right';
  for (const accuracy of [0.6, 0.8, 1.0]) {
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(ZERO_X - 14, yOf(accuracy)); ctx.lineTo(X1 + 20, yOf(accuracy)); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(f2(accuracy), ZERO_X - 20, yOf(accuracy) + 4);
  }
  ctx.strokeStyle = DIM;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(ZERO_X - 14, yOf(scene.target)); ctx.lineTo(X1 + 20, yOf(scene.target)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('accuracy of the cascade at each threshold; the dashed line is the target', LEFT, CHART_TOP - 16);
  ctx.fillText('cost', LEFT, CHART_BOTTOM + 30);
  const shown = scene.rows.slice(0, scene.plotted);
  const placeOf = (row) => ({ x: xOf(row.threshold), y: yOf(row.accuracy) });
  const newest = shown.length - 1;
  // Every dot stands at its place but the newest: it travels from the dot before it (the first one rises from the
  // bottom of the chart), drawing its piece of the curve behind it.
  const at = (index) => {
    const place = placeOf(shown[index]);
    if (index !== newest || scene.plotting >= 1) return place;
    const from = index === 0 ? { x: place.x, y: CHART_BOTTOM } : placeOf(shown[index - 1]);
    const p = ease(scene.plotting);
    return { x: lerp(from.x, place.x, p), y: lerp(from.y, place.y, p) };
  };
  ctx.strokeStyle = GREEN;
  ctx.beginPath();
  shown.forEach((row, index) => {
    const { x, y } = at(index);
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  shown.forEach((row, index) => {
    const { x, y } = at(index);
    const reaches = row.accuracy >= scene.target;
    ctx.fillStyle = reaches ? GREEN : DIM;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    const cost = index === newest ? scene.costIn : 1;
    if (cost <= 0) return;
    ctx.globalAlpha = cost;
    ctx.textAlign = 'center';
    ctx.fillStyle = DIM;
    ctx.fillText(String(Math.round(row.cost * 100) / 100), placeOf(row).x, CHART_BOTTOM + 30 - DROP * (1 - ease(cost)));
    ctx.globalAlpha = 1;
  });
  if (scene.chosen > 0) {
    const chosen = scene.chosenResults[0].result;
    ctx.globalAlpha = scene.chosen;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(xOf(chosen.threshold), yOf(chosen.accuracy), 9 + CLOSE_IN * (1 - ease(scene.chosen)), 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('student first, teacher on doubt: one threshold on the student\'s confidence', LEFT, 36);
  drawRequests(ctx, scene);
  drawReadout(ctx, scene);
  drawChart(ctx, scene);
  const line = (alpha, y, color, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(text, LEFT, y - DROP * (1 - ease(alpha)));
    ctx.globalAlpha = 1;
  };
  const say = (entry) => `${f2(entry.result.threshold)} (accuracy ${f2(entry.result.accuracy)}, cost ${f2(entry.result.cost)})`;
  line(scene.chosen, 424, GREEN, `cheapest threshold for a target of ${scene.chosenResults.map((entry) => `${f2(entry.target)}: ${say(entry)}`).join('; of ')}`);
  line(scene.practice, 442, AMBER, `practice, most accurate within a budget of ${scene.practiceResults.map((entry) => `${f2(entry.budget)}: ${say(entry)}`).join('; of ')}`);
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = GREEN; ctx.fillRect(LEFT, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('right', LEFT + 16, 467);
  ctx.fillStyle = RED; ctx.fillRect(100, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('wrong', 116, 467);
  ctx.strokeStyle = INK; ctx.strokeRect(176.5, 458.5, 9, 9);
  ctx.fillStyle = DIM; ctx.fillText('the answer returned', 192, 467);
  ctx.fillStyle = AMBER; ctx.fillRect(340, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the threshold, and the requests it sends to the teacher', 356, 467);
  ctx.globalAlpha = 1;
}
