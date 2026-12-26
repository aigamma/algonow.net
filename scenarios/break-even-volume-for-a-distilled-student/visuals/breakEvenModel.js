// The lesson's animation, without a DOM: the same request_cost, blended_cost,
// one_time_cost, break_even, and months as solution.py (and the months of the
// practice answer, with its hosting), run on the same prices and features
// (python/fixtures/costs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// request_cost: the dollars that one request costs at a price for a million tokens.
export const requestCost = (price, data) => (data.tokensIn * price.in + data.tokensOut * price.out) / 1000000;

// blended_cost: the student answers every request, and the teacher answers the share that is escalated as well.
export const blendedCost = (escalated, data) => requestCost(data.student, data) + escalated * requestCost(data.teacher, data);

// one_time_cost: the teacher's labels, and the rest of the project.
export const oneTimeCost = (data) => Object.values(data.project).reduce((total, cost) => total + cost, data.examples * requestCost(data.teacher, data));

// break_even: the number of requests after which the project is repaid, or null when a request saves nothing.
export function breakEven(escalated, data) {
  const saving = requestCost(data.teacher, data) - blendedCost(escalated, data);
  return saving <= 0 ? null : oneTimeCost(data) / saving;
}

// months: the months until the project is repaid at a monthly volume. With hosting (the practice answer), a server costs the same every month.
export function months(volume, escalated, data, hosting = 0) {
  const saved = volume * (requestCost(data.teacher, data) - blendedCost(escalated, data)) - hosting;
  return saved <= 0 ? null : oneTimeCost(data) / saved;
}

const round4 = (value) => Math.round(value * 1e4) / 1e4;

export function buildTrace(data) {
  const teacher = requestCost(data.teacher, data);
  const rest = Object.values(data.project).reduce((total, cost) => total + cost, 0);
  return {
    perMillion: { teacher: round4(1000000 * teacher), student: round4(1000000 * requestCost(data.student, data)) },
    project: { labels: round4(data.examples * teacher), rest: round4(rest), total: round4(oneTimeCost(data)) },
    shipped: requestCost(data.student, data) < teacher,
    features: data.features.map(([name, volume, escalated]) => {
      const requests = breakEven(escalated, data);
      const time = months(volume, escalated, data);
      const withServer = months(volume, escalated, data, data.hosting);
      return { name, volume, escalated, teacherMonth: round4(volume * teacher), studentMonth: round4(volume * blendedCost(escalated, data)),
        requests: requests === null ? null : Math.ceil(requests), months: time === null ? null : round4(time), withServer: withServer === null ? null : round4(withServer) };
    }),
    hosting: data.hosting,
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two prices, the project,
// the three features one by one, the totals, and the practice variation.
const DURATION = { intro: 4.4, project: 4.2, routing: 4.6, spam: 4.4, legal: 4.4, totals: 4.4, practice: 4.4 };

// An amount in dollars: a minus sign in front, commas between the thousands, and two decimals.
export function dollars(amount) {
  const text = Math.abs(amount).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return amount < 0 ? `-$${text}` : `$${text}`;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [routing, spam, legal] = trace.features;
  const times = Math.round(trace.perMillion.teacher / trace.perMillion.student);
  push('intro', `A million requests cost ${dollars(trace.perMillion.teacher)} with the teacher and ${dollars(trace.perMillion.student)} with the student alone: ${times} times less.`);
  push('project', `The project costs ${dollars(trace.project.total)} once: ${dollars(trace.project.labels)} for the teacher's labels, and ${dollars(trace.project.rest)} for training, an evaluation set, and engineering.`);
  push('routing', `Ticket routing: ${dollars(routing.teacherMonth)} a month with the teacher, ${dollars(routing.studentMonth)} with the student. The two bills meet after ${routing.months.toFixed(1)} months.`);
  push('spam', `The spam filter: ${dollars(spam.teacherMonth)} a month against ${dollars(spam.studentMonth)}. The two bills meet after ${spam.months.toFixed(1)} months.`);
  push('legal', `Legal review hands ${Math.round(100 * legal.escalated)}% of its requests to the teacher. A month with the student costs ${dollars(legal.studentMonth - legal.teacherMonth)} more, and the bills never meet.`);
  push('totals', `One price comparison, three answers: ${routing.months.toFixed(1)} months, ${spam.months.toFixed(1)} months, and never. The volume and the escalated share decide.`);
  push('practice', `Practice variation: a server for the student costs ${dollars(trace.hosting)} a month. Ticket routing then takes ${routing.withServer.toFixed(1)} months.`);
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, perMillion: trace.perMillion, project: trace.project, features: trace.features, hosting: trace.hosting,
    prices: state('intro', 0.5, 0.8),
    start: state('project', 0.5, 0.8),
    progress: [state('routing', 0.5, 2.6), state('spam', 0.5, 2.6)],
    legalLine: state('legal', 0.6, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', AXIS = '#2a3347', TEACHER = '#8696b8';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LABEL = 28, Y_TOP = 92, Y_BOTTOM = 286;
// The two charts: where each stands, how many months it shows, and how many dollars.
export const PANELS = [{ x0: 86, x1: 430, months: 72, dollars: 7000, marks: [0, 24, 48, 72] }, { x0: 536, x1: 860, months: 3, dollars: 14000, marks: [0, 1, 2, 3] }];
export const xOf = (panel, month) => panel.x0 + month * (panel.x1 - panel.x0) / panel.months;
export const yOf = (panel, amount) => Y_BOTTOM - amount * (Y_BOTTOM - Y_TOP) / panel.dollars;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, fromX, fromY, toX, toY, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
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
  label(ctx, 'two bills over time: the teacher alone, and the student with its project', X_LABEL, 30, INK, 13);
  say(scene.prices, `a million requests: ${dollars(scene.perMillion.teacher)} with the teacher, ${dollars(scene.perMillion.student)} with the student alone`, X_LABEL, 52, DIM);

  PANELS.forEach((panel, index) => {
    const feature = scene.features[index];
    // The frame of the chart: months to the right, dollars upward.
    ctx.fillStyle = AXIS;
    ctx.fillRect(panel.x0, Y_BOTTOM, panel.x1 - panel.x0, 1);
    ctx.fillRect(panel.x0, Y_TOP, 1, Y_BOTTOM - Y_TOP);
    label(ctx, `${feature.name}: ${feature.volume.toLocaleString('en-US')} requests a month`, panel.x0, Y_TOP - 14, INK);
    for (const mark of panel.marks) label(ctx, `${mark}`, xOf(panel, mark), Y_BOTTOM + 14, DIM, 9, 'center');
    label(ctx, 'months', panel.x1, Y_BOTTOM + 28, DIM, 9, 'right');
    label(ctx, dollars(panel.dollars).slice(0, -3), panel.x0 - 6, Y_TOP + 4, DIM, 9, 'right');
    label(ctx, '$0', panel.x0 - 6, Y_BOTTOM + 3, DIM, 9, 'right');

    // The bill with the student starts at the cost of the project.
    if (scene.start > 0) {
      ctx.globalAlpha = scene.start;
      dot(ctx, xOf(panel, 0), yOf(panel, scene.project.total), 4, INK);
      if (index === 0) label(ctx, `the project: ${dollars(scene.project.total)}`, xOf(panel, 0) + 10, yOf(panel, scene.project.total) + 18, INK, 9);
      ctx.globalAlpha = 1;
    }
    // The two bills, month after month.
    const progress = scene.progress[index];
    if (progress <= 0) return;
    const month = progress * panel.months;
    line(ctx, xOf(panel, 0), yOf(panel, 0), xOf(panel, month), yOf(panel, feature.teacherMonth * month), TEACHER);
    line(ctx, xOf(panel, 0), yOf(panel, scene.project.total), xOf(panel, month), yOf(panel, scene.project.total + feature.studentMonth * month), INK);
    // The month in which the two bills meet: from here on the student is ahead.
    if (feature.months !== null && month >= feature.months) {
      const x = xOf(panel, feature.months);
      const y = yOf(panel, feature.teacherMonth * feature.months);
      dot(ctx, x, y, 5, GREEN);
      if (index === 0) label(ctx, `repaid after ${feature.months.toFixed(1)} months`, x - 8, y - 12, GREEN, 10.5, 'right');
      else label(ctx, `repaid after ${feature.months.toFixed(1)} months`, x + 12, y + 22, GREEN);
    }
  });

  const [routing, spam, legal] = scene.features;
  say(scene.legalLine, `${legal.name}, ${Math.round(100 * legal.escalated)}% escalated: ${dollars(legal.teacherMonth)} a month with the teacher, ${dollars(legal.studentMonth)} with the student. Never repaid.`, X_LABEL, 330, RED);
  say(scene.shippedLine, `as shipped: the student is cheaper for each request, so it pays for itself, whatever the feature`, X_LABEL, 358, RED);
  say(scene.ruleLine, `with the break-even: ${routing.name} after ${routing.months.toFixed(1)} months, the ${spam.name} after ${spam.months.toFixed(1)}, and ${legal.name} never`, X_LABEL, 376, GREEN);
  say(scene.practiceLine, `practice: with ${dollars(scene.hosting)} a month for a server, ${routing.name} takes ${routing.withServer.toFixed(1)} months, and the ${spam.name} ${spam.withServer.toFixed(1)}`, X_LABEL, 394, AMBER);

  // The key.
  let x = X_LABEL;
  line(ctx, x, 440, x + 26, 440, TEACHER);
  label(ctx, 'the bill with the teacher alone', x + 34, 444);
  x += 270;
  line(ctx, x, 440, x + 26, 440, INK);
  label(ctx, 'the bill with the student', x + 34, 444);
  x += 230;
  dot(ctx, x + 6, 440, 5, GREEN);
  label(ctx, 'the month in which the project is repaid', x + 20, 444);
  ctx.globalAlpha = 1;
}
