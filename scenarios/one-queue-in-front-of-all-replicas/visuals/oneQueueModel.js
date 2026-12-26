// The lesson's animation, without a DOM: the same in_turn, first_free, and
// serve as solution.py (and the serve of the practice answer), run on the same
// requests (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// in_turn: what shipped, the replicas take turns whatever they are doing.
export const inTurn = (turn, freeAt) => turn % freeAt.length;

// first_free: the replica that is free first; of several, the lowest number.
export function firstFree(turn, freeAt) {
  let best = 0;
  for (let replica = 1; replica < freeAt.length; replica += 1) if (freeAt[replica] < freeAt[best]) best = replica;
  return best;
}

// serve: each request, in the order of arrival, goes to the replica that `choose` names. `readyAt` is the second at which
// each replica is ready (all zero in the worked example). Returns [replica, wait] for each request.
export function serve(requests, readyAt, choose) {
  const freeAt = [...readyAt];
  return requests.map(([arrives, needs], turn) => {
    const replica = choose(turn, freeAt);
    const start = Math.max(arrives, freeAt[replica]);
    freeAt[replica] = start + needs;
    return [replica, start - arrives];
  });
}

const rowsOf = (served, requests) => served.map(([replica, wait], number) => ({ replica, wait, start: requests[number][0] + wait, end: requests[number][0] + wait + requests[number][1] }));
const totalsOf = (served) => {
  const all = served.map(([, wait]) => wait);
  const sum = all.reduce((total, wait) => total + wait, 0);
  return { mean: Math.round(1e6 * sum / all.length) / 1e6, longest: Math.max(...all), sum };
};

export function buildTrace(data) {
  const { replicas, requests, readyAt } = data;
  const fromStart = new Array(replicas).fill(0);
  const shipped = serve(requests, fromStart, inTurn);
  const queued = serve(requests, fromStart, firstFree);
  const late = serve(requests, readyAt, firstFree);
  return { replicas, requests,
    inTurn: { rows: rowsOf(shipped, requests), totals: totalsOf(shipped) },
    oneQueue: { rows: rowsOf(queued, requests), totals: totalsOf(queued) },
    practice: { readyAt, rows: rowsOf(late, requests), totals: totalsOf(late) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, the replicas in
// turn, the waits that makes, one queue, its waits, the totals, and the
// practice variation.
const DURATION = { intro: 4.0, turn: 5.0, turnWaits: 4.2, queue: 5.0, queueWaits: 4.4, totals: 4.2, practice: 4.4 };
export const SPAN = 48;                // the seconds that the picture shows

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const needs = trace.requests.map(([, seconds]) => seconds);
  const long = Math.max(...needs);
  const short = Math.min(...needs);
  const gap = trace.requests[1][0] - trace.requests[0][0];
  const shipped = trace.inTurn;
  const queued = trace.oneQueue;
  const first = shipped.rows.findIndex((row) => row.wait > 0);
  const holder = shipped.rows.find((row) => row.replica === shipped.rows[first].replica);
  const waiting = shipped.rows.filter((row) => row.wait > 0);
  const queueWaits = queued.rows.filter((row) => row.wait > 0).map((row) => row.wait);
  push('intro', `${trace.requests.length} requests arrive, one every ${gap} seconds. ${needs.filter((one) => one === short).length} need ${short} seconds of work, and ${needs.filter((one) => one === long).length} are long generations of ${long} seconds.`);
  push('turn', `In turn: request ${first + 1} goes to replica ${shipped.rows[first].replica}, which is ${trace.requests[first][0] - holder.start} seconds into a long one. It waits ${shipped.rows[first].wait} seconds, while replica ${queued.rows[first].replica} stands idle.`);
  push('turnWaits', `In turn ${waiting.length} requests wait ${Math.min(...waiting.map((row) => row.wait))} seconds or more: ${shipped.totals.sum} seconds in all, a mean of ${shipped.totals.mean.toFixed(2)}.`);
  push('queue', `From one queue, each request goes to the replica that is free first. Request ${first + 1} goes to replica ${queued.rows[first].replica}, and does not wait.`);
  push('queueWaits', `Two replicas hold the long requests, so the third takes all the rest: waits of ${Math.min(...queueWaits)} to ${Math.max(...queueWaits)} seconds, ${queued.totals.sum} seconds in all, a mean of ${queued.totals.mean.toFixed(2)}.`);
  push('totals', `The same requests and the same replicas: the longest wait falls from ${shipped.totals.longest} seconds to ${queued.totals.longest}, and no request waits while a replica stands idle.`);
  push('practice', `Practice variation: the third replica is ready only at the second ${Math.max(...trace.practice.readyAt)}. Then the mean wait is ${trace.practice.totals.mean.toFixed(2)} seconds, and the longest ${trace.practice.totals.longest}.`);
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
    arrivals: state('intro', 0.4, 2.4) * trace.requests.length,
    // The clock of each picture: the seconds of the run that are drawn so far.
    clockTurn: state('turn', 0.5, 3.6) * SPAN,
    totalsTurn: state('turnWaits', 0.5, 0.5),
    clockQueue: state('queue', 0.5, 3.6) * SPAN,
    totalsQueue: state('queueWaits', 0.5, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 100, PX = 16, ARRIVE_Y = 58, PANEL_TOP = [94, 248], LANE = 36, BAR = 14, LEVEL_TOP = 18, LEVEL = 4, LONG = 20;
export const xOf = (second) => X0 + second * PX;
export const laneY = (panel, replica) => PANEL_TOP[panel] + replica * LANE;

// waitLevels: for each request the row of its wait line under the bars of its replica, so that no two lines of one replica
// lie over each other; -1 for a request that does not wait.
export function waitLevels(rows, requests) {
  const ends = new Map();
  return rows.map((row, number) => {
    if (row.wait === 0) return -1;
    const taken = ends.get(row.replica) ?? [];
    let level = taken.findIndex((end) => end <= requests[number][0]);
    if (level < 0) level = taken.length;
    taken[level] = row.start;
    ends.set(row.replica, taken);
    return level;
  });
}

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
  const { trace } = scene;
  label(ctx, 'twelve requests, three replicas: in turn, and from one queue', X_NAME, 30, INK, 13);

  // The arrivals: a mark at the second each request arrives, with its number.
  label(ctx, 'arrive', X_NAME, ARRIVE_Y, DIM);
  trace.requests.forEach(([arrives], number) => {
    const appear = clamp01(scene.arrivals - number);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    ctx.fillStyle = DIM;
    ctx.fillRect(xOf(arrives), ARRIVE_Y + 4, 1, 6);
    label(ctx, `${number + 1}`, xOf(arrives), ARRIVE_Y, INK, 9.5, 'center');
    ctx.globalAlpha = 1;
  });

  [[trace.inTurn, scene.clockTurn, scene.totalsTurn, 'in turn, as shipped', RED], [trace.oneQueue, scene.clockQueue, scene.totalsQueue, 'one queue', GREEN]].forEach(([result, clock, totals, name, color], panel) => {
    const top = PANEL_TOP[panel];
    label(ctx, name, X_NAME, top - 10, color);
    say(totals, `mean wait ${result.totals.mean.toFixed(2)} s, longest ${result.totals.longest} s, ${result.totals.sum} s in all`, xOf(SPAN), top - 10, color, 10.5, 'right');
    for (let replica = 0; replica < trace.replicas; replica += 1) label(ctx, `replica ${replica}`, X_NAME, laneY(panel, replica) + 11, DIM);
    // The axis of the seconds under the picture.
    const axis = laneY(panel, trace.replicas) - 2;
    ctx.fillStyle = DIM;
    ctx.fillRect(X0, axis, SPAN * PX, 1);
    for (let second = 0; second <= SPAN; second += 10) {
      ctx.fillStyle = DIM;
      ctx.fillRect(xOf(second), axis, 1, 4);
      label(ctx, second === 0 ? '0 s' : `${second}`, xOf(second), axis + 14, DIM, 9, 'center');
    }
    if (clock <= 0) return;
    // While a picture plays, a thin line stands at the second that the clock has reached.
    if (clock < SPAN) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = DIM;
      ctx.fillRect(xOf(clock), top - 2, 1, trace.replicas * LANE - 4);
      ctx.globalAlpha = 1;
    }
    const levels = waitLevels(result.rows, trace.requests);
    result.rows.forEach((row, number) => {
      const [arrives, needs] = trace.requests[number];
      const y = laneY(panel, row.replica);
      // The wait: a line from the second the request arrives to the second its work starts.
      if (row.wait > 0 && clock > arrives) {
        const lineY = y + LEVEL_TOP + levels[number] * LEVEL;
        const until = Math.min(row.start, clock);
        ctx.fillStyle = INK;
        ctx.fillRect(xOf(arrives), lineY, (until - arrives) * PX, 2);
        ctx.fillRect(xOf(arrives), lineY - 2, 1, 6);
        if (clock >= row.start) ctx.fillRect(xOf(row.start), y + BAR, 1, lineY + 2 - y - BAR);
      }
      // The work: a bar from its start to its end.
      if (clock > row.start) {
        const until = Math.min(row.end, clock);
        ctx.fillStyle = needs >= LONG ? VIOLET : SLATE;
        ctx.fillRect(xOf(row.start), y, (until - row.start) * PX - 1, BAR);
        if (clock >= row.end) label(ctx, `${number + 1}`, xOf(row.start) + (row.end - row.start) * PX / 2, y + 11, BG, 10, 'center');
      }
    });
  });

  const shipped = trace.inTurn.totals;
  const queued = trace.oneQueue.totals;
  const late = trace.practice;
  say(scene.shippedLine, `as shipped, in turn: a mean wait of ${shipped.mean.toFixed(2)} seconds, and the longest ${shipped.longest}, beside an idle replica`, X_NAME, 390, RED);
  say(scene.ruleLine, `one queue: a mean wait of ${queued.mean.toFixed(2)} seconds, and the longest ${queued.longest}; a request waits only when every replica is at work`, X_NAME, 408, GREEN);
  say(scene.practiceLine, `practice: with the third replica ready only at the second ${Math.max(...late.readyAt)}, the mean wait is ${late.totals.mean.toFixed(2)} seconds and the longest ${late.totals.longest}`, X_NAME, 426, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 450, 26, BAR);
  label(ctx, 'the work on a short request', x + 34, 461);
  x += 240;
  ctx.fillStyle = VIOLET; ctx.fillRect(x, 450, 26, BAR);
  label(ctx, 'a long generation', x + 34, 461);
  x += 180;
  ctx.fillStyle = INK; ctx.fillRect(x, 457, 26, 2); ctx.fillRect(x, 455, 1, 6);
  label(ctx, 'a wait, from the arrival to the start of the work', x + 34, 461);
  ctx.globalAlpha = 1;
}
