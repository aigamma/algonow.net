// The lesson's animation, without a DOM: the same loss, average, as_shipped,
// settled, and since_settled as solution.py (and the update, by_halves, and
// kept_up_to_date of the practice answer), run on the same checkpoints and
// rows (python/fixtures/run.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ramp, ease, got, away, along } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// loss: the mean of minus the logarithm of the chance that a checkpoint gives to each right answer.
export function loss(weights, rows) {
  let total = 0;
  for (const [first, second, answer] of rows) {
    let score = weights[0] * first + weights[1] * second;
    if (answer === 0) score = -score;
    total += Math.log(1 + Math.exp(-score));
  }
  return total / rows.length;
}

// average: one checkpoint that is the mean of the given ones, number by number. Different lengths are refused.
export function average(checkpoints) {
  if (checkpoints.some((checkpoint) => checkpoint.length !== checkpoints[0].length)) throw new RangeError('checkpoints of different lengths');
  return checkpoints[0].map((_, place) => checkpoints.reduce((total, checkpoint) => total + checkpoint[place], 0) / checkpoints.length);
}

// as_shipped: the average of every checkpoint in the folder.
export const asShipped = (checkpoints) => average(checkpoints);

// settled: the place of the first checkpoint whose loss is within the given share of the lowest loss of the run.
export function settled(losses, within) {
  const limit = Math.min(...losses) * (1 + within);
  let place = 0;
  while (losses[place] > limit) place += 1;
  return place;
}

// since_settled: the average of the checkpoints since the loss settled, and the place of the first of them.
export function sinceSettled(checkpoints, losses, within) {
  const first = settled(losses, within);
  return { mean: average(checkpoints.slice(first)), first };
}

// update, from the practice answer: the mean of count checkpoints, brought up to date with one more.
export const update = (mean, count, checkpoint) => (count === 0 ? [...checkpoint] : mean.map((old, place) => old + (checkpoint[place] - old) / (count + 1)));
// by_halves, what shipped in the practice variation: the point halfway between the mean and the new checkpoint.
export const byHalves = (mean, count, checkpoint) => (count === 0 ? [...checkpoint] : mean.map((old, place) => (old + checkpoint[place]) / 2));
// kept_up_to_date: the checkpoints taken one at a time; a mean and a count are all that is kept.
export function keptUpToDate(checkpoints, step) {
  let mean = [];
  checkpoints.forEach((checkpoint, count) => { mean = step(mean, count, checkpoint); });
  return mean;
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { checkpoints, rows, within } = data;
  const point = (weights) => ({ weights: weights.map(six), loss: six(loss(weights, rows)) });
  const losses = checkpoints.map((weights) => loss(weights, rows));
  const { mean, first } = sinceSettled(checkpoints, losses, within);
  const lowest = Math.min(...losses);
  const tail = checkpoints.slice(data.practice.first);
  return { within, count: checkpoints.length, rows: rows.length, checkpoints: checkpoints.map(point), last: point(checkpoints[checkpoints.length - 1]), shipped: point(asShipped(checkpoints)),
    lowest: six(lowest), limit: six(lowest * (1 + within)), first, rule: point(mean), best: losses.indexOf(lowest),
    practice: { first: data.practice.first, running: point(keptUpToDate(tail, update)), halves: point(keptUpToDate(tail, byHalves)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The plane of the two weights,
// the checkpoints of the run, the last one, the average of all, the place at
// which the loss settled, the average since then, and the practice variation.
const DURATION = { start: 4.2, path: 4.6, last: 4.0, shipped: 4.4, settled: 4.2, rule: 4.4, practice: 4.4 };
export const three = (value) => value.toFixed(3);
export const many = (count) => (count === 1 ? '1 checkpoint' : `${count} checkpoints`);
// One loss against another, in words: so many percent higher or lower, or about the same.
export function versus(one, other) {
  const percent = 100 * Math.abs(one - other) / other;
  if (percent < 0.5) return 'about the same as';
  return `${percent.toFixed(0)} percent ${one > other ? 'higher' : 'lower'} than`;
}
// The average since the loss settled against the best single checkpoint, in words.
export function againstBest(trace) {
  if (trace.rule.loss < trace.lowest && three(trace.rule.loss) !== three(trace.lowest)) return 'lower than every single checkpoint';
  if (three(trace.rule.loss) === three(trace.lowest)) return `as good as the best single one, checkpoint ${trace.best + 1}`;
  return `checkpoint ${trace.best + 1} alone has ${three(trace.lowest)}`;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { checkpoints, count, first, last, shipped, rule, practice } = trace;
  const since = checkpoints.slice(first).map((checkpoint) => checkpoint.loss);
  const wanders = `it wanders between ${three(Math.min(...since))} and ${three(Math.max(...since))}: the steps are noisy, so the checkpoints circle the lowest point without coming to rest on it.`;
  // The checkpoints before the place at which the loss settled, in words; asked for only when there are any.
  const falls = () => (first === 1 ? `The first one was saved while the loss was still falling: ${three(checkpoints[0].loss)}. Then ${wanders}` : `The loss falls over the first ${first}, from ${three(checkpoints[0].loss)} to ${three(checkpoints[first - 1].loss)}. Then ${wanders}`);
  const pulls = first === 1 ? 'The first one was saved while the loss was still falling, far from the rest, and it pulls the average away from the others' : `The first ${first} were saved while the loss was still falling, far from the rest, and they pull the average away from the others`;
  const best = `checkpoint ${trace.best + 1}`;
  const against = againstBest(trace);
  push('start', `A checkpoint of this classifier is two weights, so it is a point. The rings are lines of equal loss on the ${trace.rows} rows, and the loss is lowest inside the smallest ring. The right picture is a close-up of the small frame in the left one.`);
  push('path', `${many(count)} of one run. ${first > 0 ? falls() : `From the first one on, the loss does not fall: ${wanders}`}`);
  push('last', `The last checkpoint is the one that would ship: ${three(last.loss)}. It is one of the points that wander around the lowest loss, and which of them comes last is luck.`);
  push('shipped', `As shipped, every checkpoint in the folder went into the average. ${first > 0 ? pulls : 'Here no checkpoint was saved while the loss was still falling, so nothing pulls the average away'}: ${three(shipped.loss)}, ${versus(shipped.loss, last.loss)} the last checkpoint.`);
  push('settled', `The loss has settled at the first checkpoint whose loss is within ${(100 * trace.within).toFixed(0)} percent of the lowest loss of the run, ${three(trace.lowest)}: checkpoint ${first + 1}, with ${three(checkpoints[first].loss)}.${first > 0 ? ` Checkpoint ${first} has ${three(checkpoints[first - 1].loss)}, which is too high.` : ''}`);
  push('rule', `With the rule, only the checkpoints since the loss settled are averaged, number by number: ${count - first} of ${count}. The average lies in the middle of them: ${three(rule.loss)}, ${against.startsWith('lower') ? `${against}. The best single one, ${best}, has ${three(trace.lowest)}.` : (against.startsWith('as good') ? `${against}.` : `and ${best} alone has ${three(trace.lowest)}, which is lower.`)}`);
  push('practice', `Practice variation: the average is kept up to date one checkpoint at a time, with a mean and a count. It is the same point: ${three(practice.running.loss)}. By halves, the newest checkpoint counts for a half, so the point stays near the last checkpoint: ${three(practice.halves.loss)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- geometry

// Two pictures of the plane of the two weights: the whole run on the left, and a close-up of the checkpoints since
// the loss settled on the right. Both keep the same scale along both axes.
export const WIDE_BOX = { left: 28, top: 82, width: 402, height: 210 };
export const CLOSE_BOX = { left: 470, top: 82, width: 260, height: 210 };
export const WIDE_MARGIN = 0.1, CLOSE_MARGIN = 0.35, RAYS = 72;
// The rings: lines of equal loss, as multiples of the lowest loss on the rows.
export const CLOSE_RINGS = [1.01, 1.025, 1.055], WIDE_RINGS = [1.5, 3, 6, 12];

// A view of some points in a box: the same scale along both axes, the points in the middle, and a margin around them.
export function view(points, box, margin) {
  const xs = points.map((point) => point[0]), ys = points.map((point) => point[1]);
  // How far the points reach along one axis; points that all stand at one place still get a span of a half.
  const span = (values) => Math.max(Math.max(...values) - Math.min(...values), 0.5);
  const scale = Math.min(box.width / (span(xs) * (1 + 2 * margin)), box.height / (span(ys) * (1 + 2 * margin)));
  const middleX = (Math.max(...xs) + Math.min(...xs)) / 2, middleY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x = (value) => box.left + box.width / 2 + (value - middleX) * scale;
  const y = (value) => box.top + box.height / 2 - (value - middleY) * scale;
  const holds = (px, py) => px >= box.left && px <= box.left + box.width && py >= box.top && py <= box.top + box.height;
  return { box, scale, middle: [middleX, middleY], x, y, holds };
}

// The point of the lowest loss on the rows, by Newton steps from a start.
export function lowestPoint(rows, start) {
  let w = [...start];
  for (let round = 0; round < 40; round += 1) {
    let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
    for (const [first, second, answer] of rows) {
      const chance = 1 / (1 + Math.exp(-(w[0] * first + w[1] * second)));
      g0 += (chance - answer) * first;
      g1 += (chance - answer) * second;
      const spread = chance * (1 - chance);
      h00 += spread * first * first;
      h01 += spread * first * second;
      h11 += spread * second * second;
    }
    const det = h00 * h11 - h01 * h01;
    if (!(Math.abs(det) > 1e-12)) break;
    w = [w[0] - (h11 * g0 - h01 * g1) / det, w[1] - (h00 * g1 - h01 * g0) / det];
  }
  return w.every(Number.isFinite) ? w : [...start];
}

// A ring: on each of RAYS rays from the lowest point, the place at which the loss reaches the level (null on a ray
// that never reaches it within reach).
export function ring(rows, center, level, reach = 40) {
  const points = [];
  for (let ray = 0; ray < RAYS; ray += 1) {
    const angle = 2 * Math.PI * ray / RAYS;
    const at = (far) => [center[0] + far * Math.cos(angle), center[1] + far * Math.sin(angle)];
    if (loss(at(reach), rows) < level) { points.push(null); continue; }
    let near = 0, far = reach;
    for (let round = 0; round < 44; round += 1) {
      const middle = (near + far) / 2;
      if (loss(at(middle), rows) < level) near = middle; else far = middle;
    }
    points.push(at(near));
  }
  return points;
}

const known = new WeakMap();
// Everything about the two pictures that does not change with the moment: the two views, the lowest point, and the rings.
export function geometry(data, trace) {
  if (known.has(data)) return known.get(data);
  const all = trace.checkpoints.map((checkpoint) => checkpoint.weights);
  const since = [...all.slice(trace.first), trace.rule.weights, trace.practice.halves.weights];
  const low = lowestPoint(data.rows, trace.rule.weights);
  const base = loss(low, data.rows);
  // The way of an average in motion: the mean of its first checkpoint, of its first two, and so on, and at the end the
  // average itself.
  const means = (list, step, end) => { let mean = []; return list.map((point, count) => { mean = step(mean, count, point); const [x, y] = count < list.length - 1 ? mean : end; return { x, y }; }); };
  const out = { wide: view(all, WIDE_BOX, WIDE_MARGIN), close: view(since, CLOSE_BOX, CLOSE_MARGIN), low, base,
    ways: [means(all, update, trace.shipped.weights), means(all.slice(trace.first), update, trace.rule.weights), means(all.slice(trace.practice.first), byHalves, trace.practice.halves.weights)],
    closeRings: CLOSE_RINGS.map((times) => ({ level: base * times, points: ring(data.rows, low, base * times) })),
    wideRings: WIDE_RINGS.map((times) => ({ level: base * times, points: ring(data.rows, low, base * times) })) };
  known.set(data, out);
  return out;
}

// ----------------------------------------------------------------- scene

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, geo: geometry(data, trace),
    // The two frames and the rings.
    rings: state('start', 0.4, 0.8),
    // How many checkpoints stand in the pictures and in the row of losses.
    points: Math.ceil(state('path', 0.4, 3.4) * trace.count),
    // A circle around the last checkpoint, and its loss.
    lastMark: state('last', 0.4, 0.6),
    // The average of all, and then its result line.
    shippedDot: state('shipped', 0.5, 0.6),
    shippedLine: state('shipped', 2.4, 0.5),
    // The mark at the place where the loss settled: the checkpoints of the fall turn hollow.
    settledMark: state('settled', 0.5, 0.6),
    // The average since the loss settled, and then its result line.
    ruleDot: state('rule', 0.5, 0.6),
    ruleLine: state('rule', 2.4, 0.5),
    // The practice variation: the point by halves, and a circle around the average for the mean that is kept up to date.
    practiceDot: state('practice', 0.5, 0.6),
    practiceLine: state('practice', 1.6, 0.5),
    // In motion the rings of each picture grow out of the lowest point, the smallest first; each checkpoint glides
    // from the one before it to its place in the time until the next comes; the mark of the place where the loss
    // settled is drawn as a line; and each average glides along its way.
    motion: { rings: [0, 1, 2, 3].map((k) => state('start', 0.4 + 0.3 * k, 0.8)), points: trace.checkpoints.map((_, k, all) => state('path', 0.4 + 3.4 * k / all.length, 3.4 / all.length)),
      mark: state('settled', 0.5, 1.2), shipped: state('shipped', 0.5, 1.8), rule: state('rule', 0.5, 1.8), halves: state('practice', 0.5, 1.0) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NOTE = 28, HEAD = 72, X_LEGEND = 746, LEGEND_TOP = 110, LEGEND_ROW = 18, RINGS_NOTE = 308;
// The row of losses under the pictures: a column for each checkpoint.
export const STRIP_X = 150, STRIP_STEP = 58, STRIP_NUMBERS = 326, STRIP_LOSSES = 342, STRIP_NOTE = 362;
export const stripX = (place) => STRIP_X + place * STRIP_STEP;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(ctx, x, y, radius, color, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // In motion a text rises into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace, geo } = scene;
  const { checkpoints, count, first, last, shipped, rule, practice } = trace;
  const { wide, close } = geo;
  label_(ctx, 'an average of checkpoints: only of those since the loss settled', X_NOTE, 30, INK, 13);
  label_(ctx, 'a checkpoint is a point, its two weights; the rings are lines of equal loss on the rows', X_NOTE, 50, DIM);

  // The two frames with their rings, and in the left one the small frame that the right one shows.
  if (scene.rings > 0) {
    say(scene.rings, `the whole run: ${many(count)}`, WIDE_BOX.left, HEAD, DIM);
    say(scene.rings, 'close-up of the small frame', CLOSE_BOX.left, HEAD, DIM);
    ctx.globalAlpha = scene.rings;
    ctx.strokeStyle = TRACK;
    ctx.lineWidth = 1;
    for (const box of [WIDE_BOX, CLOSE_BOX]) ctx.strokeRect(box.left + 0.5, box.top + 0.5, box.width - 1, box.height - 1);
    for (const [look, rings] of [[wide, geo.wideRings], [close, geo.closeRings]]) {
      rings.forEach((one, k) => {
        // In motion a ring grows out of the lowest point.
        const grown = ease(got(m?.rings, k)), [lowX, lowY] = geo.low, scaled = (point) => (grown < 1 ? [lowX + (point[0] - lowX) * grown, lowY + (point[1] - lowY) * grown] : point);
        if (!grown) return;
        ctx.beginPath();
        one.points.forEach((point, ray) => {
          const next = one.points[(ray + 1) % one.points.length];
          if (!point || !next) return;
          const [fromX, fromY, toX, toY] = [...scaled(point), ...scaled(next)].map((value, place) => (place % 2 ? look.y(value) : look.x(value)));
          if (!look.holds(fromX, fromY) || !look.holds(toX, toY)) return;
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(toX, toY);
        });
        ctx.strokeStyle = TRACK;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }
    const small = { left: wide.x(close.middle[0]) - CLOSE_BOX.width / 2 / close.scale * wide.scale, top: wide.y(close.middle[1]) - CLOSE_BOX.height / 2 / close.scale * wide.scale,
      width: CLOSE_BOX.width / close.scale * wide.scale, height: CLOSE_BOX.height / close.scale * wide.scale };
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    ctx.strokeRect(small.left, small.top, small.width, small.height);
    say(scene.rings, `rings: loss ${geo.closeRings.map((one) => three(one.level)).join(', ')}`, CLOSE_BOX.left, RINGS_NOTE, DIM);
  }

  // The checkpoints: a thin line from each to the next, a dot for each, and in the row below its number and its loss.
  // Once the place at which the loss settled is marked, the checkpoints of the fall are hollow, and their losses dim.
  const shown = checkpoints.slice(0, scene.points);
  const fall = (place) => scene.settledMark > 0 && place < first;
  // In motion a checkpoint glides from the one before it to its place, its line growing behind it, and the first
  // grows from its middle; once the place where the loss settled is marked, a checkpoint of the fall empties.
  const come = (place) => got(m?.points, place);
  const at = (place) => {
    const to = checkpoints[place].weights, from = checkpoints[place && place - 1].weights, e = ease(come(place));
    return e < 1 ? [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e] : to;
  };
  for (const look of [wide, close]) {
    ctx.strokeStyle = TRACK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    shown.forEach((checkpoint, place) => {
      if (place === 0) return;
      const before = checkpoints[place - 1].weights, now = at(place);
      const fromX = look.x(before[0]), fromY = look.y(before[1]), toX = look.x(now[0]), toY = look.y(now[1]);
      if (!look.holds(fromX, fromY) || !look.holds(toX, toY)) return;
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
    });
    ctx.stroke();
    shown.forEach((checkpoint, place) => {
      const [px, py] = at(place), x = look.x(px), y = look.y(py), r = (look === close ? 3.5 : 2.5) * (place ? 1 : ease(come(0)));
      if (!look.holds(x, y)) return;
      if (!fall(place)) dot(ctx, x, y, r, INK);
      else {
        circle(ctx, x, y, r, DIM, 1);
        if (m && scene.settledMark < 1) dot(ctx, x, y, r * (1 - ease(scene.settledMark)), INK);
      }
    });
  }
  shown.forEach((checkpoint, place) => {
    // In the left picture the checkpoints of the fall carry their numbers; in the close-up every checkpoint does,
    // on the side that looks away from the average.
    const q = come(place);
    if (place < first) say(q, String(place + 1), wide.x(checkpoint.weights[0]), wide.y(checkpoint.weights[1]) - 7, DIM, 10.5, 'center');
    const x = close.x(checkpoint.weights[0]), y = close.y(checkpoint.weights[1]);
    if (place >= first && close.holds(x, y)) {
      const awayX = checkpoint.weights[0] - rule.weights[0], awayY = -(checkpoint.weights[1] - rule.weights[1]);
      const length = Math.hypot(awayX, awayY) || 1;
      say(q, String(place + 1), x + 12 * awayX / length, y + 12 * awayY / length + 4, DIM, 10.5, 'center');
    }
    say(q, String(place + 1), stripX(place), STRIP_NUMBERS, DIM, 10.5, 'center');
    say(q, three(checkpoint.loss), stripX(place), STRIP_LOSSES, fall(place) ? DIM : INK, 10.5, 'center');
  });
  if (scene.points > 0) {
    say(come(0), 'checkpoint', X_NOTE, STRIP_NUMBERS, DIM);
    say(come(0), 'loss', X_NOTE, STRIP_LOSSES, DIM);
  }

  // The last checkpoint, with a circle around it in both pictures.
  if (scene.lastMark > 0) {
    ctx.globalAlpha = scene.lastMark;
    for (const look of [wide, close]) {
      const x = look.x(last.weights[0]), y = look.y(last.weights[1]);
      if (look.holds(x, y)) circle(ctx, x, y, (look === close ? 7 : 5.5) + up(scene.lastMark), INK);
    }
    ctx.globalAlpha = 1;
    say(scene.lastMark, `last: ${three(last.loss)}`, X_LEGEND, LEGEND_TOP, INK);
  }

  // In motion an average glides along its way, eased along the whole of it, and its words come as it arrives.
  const glide = (way, p) => (m && p < 1 ? along(way, p) : way[way.length - 1]);
  // What shipped: the average of all, pulled away from the others by the checkpoints of the fall.
  if (scene.shippedDot > 0) {
    const p = m ? m.shipped : scene.shippedDot, { x: gx, y: gy } = glide(geo.ways[0], p);
    ctx.globalAlpha = scene.shippedDot;
    for (const look of [wide, close]) {
      const x = look.x(gx), y = look.y(gy);
      if (look.holds(x, y)) dot(ctx, x, y, 4.5, RED);
    }
    ctx.globalAlpha = 1;
    say(p, `average of all ${count}: ${three(shipped.loss)}`, wide.x(shipped.weights[0]) - 9, wide.y(shipped.weights[1]) + 4, RED, 10.5, 'right');
    say(p, `of all: ${three(shipped.loss)}`, X_LEGEND, LEGEND_TOP + LEGEND_ROW, RED);
  }

  // The place at which the loss settled: a mark in the row of losses, and a line under the checkpoints since then.
  if (scene.settledMark > 0) {
    ctx.globalAlpha = scene.settledMark;
    const markX = stripX(first) - STRIP_STEP / 2;
    // In motion the mark is drawn as a line: down before the first checkpoint since then, and along their losses.
    const way = [{ x: markX, y: STRIP_NUMBERS - 12 }, { x: markX, y: STRIP_LOSSES + 8 }, { x: stripX(count - 1) + STRIP_STEP / 2, y: STRIP_LOSSES + 8 }], tip = m ? along(way, m.mark) : way[2];
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(markX, STRIP_NUMBERS - 12);
    ctx.lineTo(markX, tip.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    say(scene.settledMark, `settled: within ${(100 * trace.within).toFixed(0)} percent of the lowest, ${three(trace.lowest)}`, markX, STRIP_NOTE, GREEN);
    if (first > 0) say(scene.settledMark, 'the fall', markX - 10, STRIP_NOTE, DIM, 10.5, 'right');
  }

  // The rule: the average of the checkpoints since the loss settled, in the middle of them.
  if (scene.ruleDot > 0) {
    const p = m ? m.rule : scene.ruleDot, { x: gx, y: gy } = glide(geo.ways[1], p);
    ctx.globalAlpha = scene.ruleDot;
    for (const look of [wide, close]) {
      const x = look.x(gx), y = look.y(gy);
      if (look.holds(x, y)) dot(ctx, x, y, look === close ? 5 : 4, GREEN);
    }
    ctx.globalAlpha = 1;
    say(p, `since settled: ${three(rule.loss)}`, X_LEGEND, LEGEND_TOP + 2 * LEGEND_ROW, GREEN);
    say(p, `best single: ${three(trace.lowest)}`, X_LEGEND, LEGEND_TOP + 3 * LEGEND_ROW, DIM);
  }

  // The practice variation: by halves the point stays near the last checkpoint; kept up to date, it is the average.
  if (scene.practiceDot > 0) {
    const p = m ? m.halves : scene.practiceDot, { x: gx, y: gy } = glide(geo.ways[2], p);
    ctx.globalAlpha = scene.practiceDot;
    const halfX = close.x(gx), halfY = close.y(gy);
    if (close.holds(halfX, halfY)) dot(ctx, halfX, halfY, 4, AMBER);
    const meanX = close.x(practice.running.weights[0]), meanY = close.y(practice.running.weights[1]);
    if (close.holds(meanX, meanY)) circle(ctx, meanX, meanY, 9 + up(scene.practiceDot), AMBER);
    ctx.globalAlpha = 1;
    say(p, `by halves: ${three(practice.halves.loss)}`, X_LEGEND, LEGEND_TOP + 4 * LEGEND_ROW, AMBER);
  }

  say(scene.shippedLine, `as shipped: the average of all ${many(count)}, loss ${three(shipped.loss)}: ${versus(shipped.loss, last.loss)} the last checkpoint`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: the average of checkpoints ${first + 1} to ${count}, loss ${three(rule.loss)}: ${againstBest(trace)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a mean and a count give the same average, ${three(practice.running.loss)}; by halves the newest counts for a half: ${three(practice.halves.loss)}`, X_NOTE, 422, AMBER);

  // The key.
  dot(ctx, 34, 447, 3, INK);
  label_(ctx, 'a checkpoint', 46, 451);
  dot(ctx, 164, 447, 4.5, RED);
  label_(ctx, 'the average of all', 176, 451);
  dot(ctx, 334, 447, 4.5, GREEN);
  label_(ctx, 'the average since the loss settled', 346, 451);
  dot(ctx, 604, 447, 4, AMBER);
  label_(ctx, 'practice: by halves', 616, 451);
}
