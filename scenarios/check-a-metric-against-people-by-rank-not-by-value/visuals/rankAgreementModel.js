// The lesson's animation, without a DOM: the same correlation, ranks, and
// by_rank as solution.py (and the lowest of the practice answer), run on the
// same scores (python/fixtures/scores.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

export const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

// correlation: how closely two lists rise and fall together; null when one of them does not vary.
export function correlation(xs, ys) {
  const middleX = mean(xs);
  const middleY = mean(ys);
  let together = 0;
  let spreadX = 0;
  let spreadY = 0;
  for (let place = 0; place < Math.min(xs.length, ys.length); place += 1) {
    together += (xs[place] - middleX) * (ys[place] - middleY);
    spreadX += (xs[place] - middleX) ** 2;
    spreadY += (ys[place] - middleY) ** 2;
  }
  if (spreadX === 0 || spreadY === 0) return null;
  return together / Math.sqrt(spreadX * spreadY);
}

// ranks: the rank of each value, 1 for the smallest; equal values share the mean of the ranks that they take up.
export function ranks(values) {
  const order = values.map((value, place) => [value, place]).sort((one, other) => (one[0] - other[0]) || (one[1] - other[1]));
  const out = new Array(values.length).fill(0);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (end < order.length && order[end][0] === order[start][0]) end += 1;
    const shared = (start + 1 + end) / 2;
    for (const [, place] of order.slice(start, end)) out[place] = shared;
    start = end;
  }
  return out;
}

// by_rank: the rule, the correlation of the ranks of two lists.
export const byRank = (xs, ys) => correlation(ranks(xs), ranks(ys));

// lowest, from the practice answer: the lowest result of `measure` when one summary is left out of both lists, and
// the place of that summary; a result of null is passed over.
export function lowest(xs, ys, measure) {
  let least = null;
  let where = null;
  for (let place = 0; place < xs.length; place += 1) {
    const result = measure([...xs.slice(0, place), ...xs.slice(place + 1)], [...ys.slice(0, place), ...ys.slice(place + 1)]);
    if (result !== null && (least === null || result < least)) { least = result; where = place; }
  }
  return [least, where];
}

export function buildTrace(data) {
  const names = data.scores.map(([name]) => name);
  const metric = data.scores.map(([, score]) => score);
  const people = data.scores.map(([, , points]) => points);
  const metricRanks = ranks(metric);
  const peopleRanks = ranks(people);
  const left = (measure) => { const [least, where] = lowest(metric, people, measure); return [measure(metric, people), least, names[where]]; };
  return { rows: names.map((name, place) => ({ name, metric: metric[place], people: people[place], metricRank: metricRanks[place], peopleRank: peopleRanks[place] })),
    shipped: correlation(metric, people), ruled: byRank(metric, people), practice: { values: left(correlation), ranks: left(byRank) } };
}

// The line that fits a cloud of points best, as its two ends between two values across.
export function fitLine(xs, ys, from, to) {
  const middleX = mean(xs);
  const middleY = mean(ys);
  let together = 0;
  let spread = 0;
  xs.forEach((x, place) => { together += (x - middleX) * (ys[place] - middleY); spread += (x - middleX) ** 2; });
  const slope = spread === 0 ? 0 : together / spread;
  return [[from, middleY + slope * (from - middleX)], [to, middleY + slope * (to - middleX)]];
}

// The values that several summaries share, as [the value, how many share it, the rank they share], most shared first.
export function tiesOf(values) {
  const shared = ranks(values);
  const groups = [];
  values.forEach((value, place) => { if (!groups.some((group) => group[0] === value)) groups.push([value, values.filter((other) => other === value).length, shared[place]]); });
  return groups.filter((group) => group[1] > 1).sort((one, other) => (other[1] - one[1]) || (one[2] - other[2]));
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The summaries by their
// values, the correlation that shipped, the same summaries by their ranks,
// the ranks that are shared, the correlation of the ranks, the two results,
// and the practice variation.
const DURATION = { values: 4.4, shipped: 4.4, ranks: 4.6, ties: 4.2, ruled: 4.4, totals: 4.2, practice: 4.4 };
export const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, practice } = trace;
  const count = rows.length;
  const far = practice.values[2];
  const ties = tiesOf(rows.map((row) => row.people));
  push('values', `${count} summaries. Across: the score of the metric, from 0 to 100. Up: the points of three raters, from 3 to 15. ${count - 1} lie in a cloud, and ${far}, an empty summary, lies far out at the bottom left.`);
  push('shipped', `As shipped: the correlation of the values is ${two(trace.shipped)}. The line that fits best runs from the empty summary up to the cloud: one summary decides it.`);
  push('ranks', `By the rule, each value is replaced by its rank: 1 for the smallest. The empty summary is rank ${rows.find((row) => row.name === far).metricRank} both ways, one step from its neighbors and no longer far out.`);
  push('ties', ties.length > 0 ? `Equal values share the mean of the ranks that they take up: ${ties[0][1]} summaries have ${ties[0][0]} points and take up the ranks ${ties[0][2] - (ties[0][1] - 1) / 2} to ${ties[0][2] + (ties[0][1] - 1) / 2}, so each gets ${ties[0][2]}.`
    : 'Equal values would share the mean of the ranks that they take up. Here no two summaries have the same points.');
  push('ruled', `The correlation of the ranks is ${two(trace.ruled)}: by rank the metric says next to nothing about what people think.`);
  push('totals', `The same ${count} summaries, compared two ways: ${two(trace.shipped)} by value and ${two(trace.ruled)} by rank. The difference is one empty summary.`);
  const same = practice.values[2] === practice.ranks[2];
  push('practice', `Practice variation: leave each summary out in turn. Without ${practice.values[2]} the correlation of the values falls from ${two(practice.values[0])} to ${two(practice.values[1])}${same ? ', and' : `; without ${practice.ranks[2]}`} that of the ranks goes from ${two(practice.ranks[0])} to ${two(practice.ranks[1])}.`);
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many summaries stand in the picture of the values.
    dots: state('values', 0.4, 3.0) * trace.rows.length,
    // As shipped: how much of the line through the values is drawn, and then its number.
    line: state('shipped', 0.5, 1.6),
    shippedNumber: state('shipped', 2.3, 0.5),
    // By the rule: how far every summary has moved from its values to its ranks.
    move: state('ranks', 0.5, 2.4),
    // The ranks that are shared.
    ties: state('ties', 0.5, 0.6),
    // How much of the line through the ranks is drawn, and then its number.
    rankLine: state('ruled', 0.5, 1.6),
    ruledNumber: state('ruled', 2.3, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two pictures side by side: the summaries by their values at the left, and by their ranks at the right.
export const LEFT = { x: 70, right: 400, top: 112, bottom: 340 };
export const RIGHT = { x: 520, right: 850, top: 112, bottom: 340 };
export const X_NOTE = 28, DOT = 4, METRIC_HIGH = 100, POINTS_LOW = 3, POINTS_HIGH = 15;
export const valueX = (score) => LEFT.x + score * (LEFT.right - LEFT.x) / METRIC_HIGH;
export const valueY = (points) => LEFT.bottom - (points - POINTS_LOW) * (LEFT.bottom - LEFT.top) / (POINTS_HIGH - POINTS_LOW);
export const rankX = (rank, count) => RIGHT.x + (rank - 1) * (RIGHT.right - RIGHT.x) / (count - 1);
export const rankY = (rank, count) => RIGHT.bottom - (rank - 1) * (RIGHT.bottom - RIGHT.top) / (count - 1);
// A summary on its way from its values to its ranks: slow at both ends.
export const eased = (amount) => amount * amount * (3 - 2 * amount);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, x, y, color, radius = DOT) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx, x, y, radius, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { rows, practice } = trace;
  const count = rows.length;
  const far = practice.values[2];
  label(ctx, 'does the metric agree with people? the same summaries by their values, and by their ranks', X_NOTE, 30, INK, 13);
  label(ctx, 'a dot is a summary; a line is the straight line that fits the dots of its picture best', X_NOTE, 50, DIM);

  // The two pictures: their names, their axes, and a few numbers along them.
  label(ctx, 'the values: metric across, points up', LEFT.x, 84, DIM);
  label(ctx, 'the ranks: by metric across, by people up', RIGHT.x, 84, DIM);
  for (const side of [LEFT, RIGHT]) {
    line(ctx, side.x - 12, side.bottom + 8, side.right + 8, side.bottom + 8, TRACK);
    line(ctx, side.x - 12, side.top - 8, side.x - 12, side.bottom + 8, TRACK);
  }
  for (const score of [0, 50, 100]) label(ctx, String(score), valueX(score), LEFT.bottom + 24, DIM, 10.5, 'center');
  for (const points of [POINTS_LOW, 9, POINTS_HIGH]) label(ctx, String(points), LEFT.x - 18, valueY(points) + 4, DIM, 10.5, 'right');
  for (const rank of [1, Math.round(count / 2), count]) {
    label(ctx, String(rank), rankX(rank, count), RIGHT.bottom + 24, DIM, 10.5, 'center');
    label(ctx, String(rank), RIGHT.x - 18, rankY(rank, count) + 4, DIM, 10.5, 'right');
  }

  // The summaries by their values, one after another.
  rows.forEach((row, place) => {
    const appear = clamp01(scene.dots - place);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    dot(ctx, valueX(row.metric), valueY(row.people), INK);
    if (row.name === far) label(ctx, `${row.name}: empty`, valueX(row.metric) + 10, valueY(row.people) - 8, DIM);
    ctx.globalAlpha = 1;
  });

  // As shipped: the line that fits the values best, and their correlation.
  if (scene.line > 0) {
    const [from, to] = fitLine(rows.map((row) => row.metric), rows.map((row) => row.people), 0, METRIC_HIGH);
    line(ctx, valueX(from[0]), valueY(from[1]), valueX(from[0] + (to[0] - from[0]) * scene.line), valueY(from[1] + (to[1] - from[1]) * scene.line), RED, 1.5);
  }
  say(scene.shippedNumber, `correlation ${two(trace.shipped)}`, LEFT.right, LEFT.bottom - 10, RED, 10.5, 'right');

  // By the rule: every summary moves from its values to its ranks, and rests there.
  if (scene.move > 0) {
    const amount = eased(scene.move);
    rows.forEach((row) => {
      const x = valueX(row.metric) + (rankX(row.metricRank, count) - valueX(row.metric)) * amount;
      const y = valueY(row.people) + (rankY(row.peopleRank, count) - valueY(row.people)) * amount;
      dot(ctx, x, y, INK);
      if (row.name === far && scene.move >= 1) label(ctx, row.name, x + 10, y - 8, DIM);
    });
  }
  // The ranks that are shared: a ring around each summary that shares its rank by people, and a note.
  if (scene.ties > 0) {
    const ties = tiesOf(rows.map((row) => row.people));
    ctx.globalAlpha = scene.ties;
    rows.forEach((row) => { if (ties.some((group) => group[0] === row.people)) ring(ctx, rankX(row.metricRank, count), rankY(row.peopleRank, count), DOT + 4, DIM); });
    label(ctx, ties.map((group) => `${group[1]} share rank ${group[2]}`).join(', '), RIGHT.x, 102, DIM);
    ctx.globalAlpha = 1;
  }
  if (scene.rankLine > 0) {
    const [from, to] = fitLine(rows.map((row) => row.metricRank), rows.map((row) => row.peopleRank), 1, count);
    line(ctx, rankX(from[0], count), rankY(from[1], count), rankX(from[0] + (to[0] - from[0]) * scene.rankLine, count), rankY(from[1] + (to[1] - from[1]) * scene.rankLine, count), GREEN, 1.5);
  }
  say(scene.ruledNumber, `correlation ${two(trace.ruled)}`, RIGHT.right, RIGHT.bottom - 10, GREEN, 10.5, 'right');

  say(scene.shippedLine, `as shipped: the correlation of the values is ${two(trace.shipped)}: the metric looks as if it agrees with people`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by the rule: the correlation of the ranks is ${two(trace.ruled)}: it says next to nothing about what people think`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: with ${practice.values[2]} left out, the correlation of the values is ${two(practice.values[1])}${practice.values[2] === practice.ranks[2] ? ', and' : `; with ${practice.ranks[2]} left out,`} that of the ranks ${two(practice.ranks[1])}`, X_NOTE, 422, AMBER);
  // The practice variation: an amber ring around the summary whose leaving out lowers each correlation most.
  if (scene.practiceLine > 0) {
    ctx.globalAlpha = scene.practiceLine;
    const byValue = rows.find((row) => row.name === practice.values[2]);
    const byRanks = rows.find((row) => row.name === practice.ranks[2]);
    ring(ctx, valueX(byValue.metric), valueY(byValue.people), DOT + 7, AMBER);
    ring(ctx, rankX(byRanks.metricRank, count), rankY(byRanks.peopleRank, count), DOT + 7, AMBER);
    ctx.globalAlpha = 1;
  }

  // The key.
  let x = X_NOTE;
  dot(ctx, x + 4, 447, INK);
  label(ctx, 'a summary', x + 14, 451);
  x += 100;
  line(ctx, x, 447, x + 18, 447, RED, 1.5);
  label(ctx, 'as shipped: fits the values', x + 26, 451);
  x += 222;
  line(ctx, x, 447, x + 18, 447, GREEN, 1.5);
  label(ctx, 'by the rule: fits the ranks', x + 26, 451);
  x += 222;
  ring(ctx, x + 7, 447, DOT + 2, DIM);
  label(ctx, 'shares its rank', x + 20, 451);
  x += 140;
  ring(ctx, x + 7, 447, DOT + 2, AMBER);
  label(ctx, 'practice: left out', x + 20, 451);
  ctx.globalAlpha = 1;
}
