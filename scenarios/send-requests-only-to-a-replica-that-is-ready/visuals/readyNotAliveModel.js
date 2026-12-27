// The lesson's animation, without a DOM: the same alive, ready, serving,
// route, and failed as solution.py (and the verdict and start of the
// practice files), run on the same rollout (python/fixtures/rollout.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// The three seconds of a replica: its restart begins, its new process is up, its model is loaded.
export const alive = ([begins, up], second) => second < begins || second >= up;
export const ready = ([begins, , loaded], second) => second < begins || second >= loaded;
// serving: the replicas that pass `check` in this second, in their order. A rollout is a list of [name, times].
export const serving = (rollout, second, check) => rollout.filter(([, times]) => check(times, second)).map(([name]) => name);
// route: the replica that takes request number `turn`, each one in turn; null when there is none.
export const route = (turn, names) => (names.length === 0 ? null : names[turn % names.length]);
// failed: how many of the requests of the seconds `first` to `last` fail when requests go to the replicas that pass
// `check`: a request fails when no replica takes it, or when the one that takes it is not ready.
export function failed(rollout, first, last, check) {
  const timesOf = Object.fromEntries(rollout);
  let count = 0;
  for (let second = first; second <= last; second += 1) {
    const name = route(second, serving(rollout, second, check));
    if (name === null || !ready(timesOf[name], second)) count += 1;
  }
  return count;
}

// The practice variation. As shipped, the supervisor restarts every replica that is not ready; by the answer, one
// whose process does not run, or one that is not ready after more than `limit` seconds.
export const verdictShipped = (isAlive, isReady) => (isReady ? 'leave' : 'restart');
export const verdictOf = (limit) => (isAlive, isReady, waited) => (!isAlive || (!isReady && waited > limit) ? 'restart' : 'leave');
// start: a replica whose model takes `load` seconds, looked at every `every` seconds: the second at which it is
// ready and how often it was restarted; null for the second when it is not ready after `giveUp` seconds.
export function start(load, every, giveUp, verdict) {
  let restarts = 0;
  let since = 0;
  for (let second = every; second <= giveUp; second += every) {
    const waited = second - since;
    const isReady = waited >= load;
    if (isReady) return [since + load, restarts];
    if (verdict(true, isReady, waited) === 'restart') { restarts += 1; since = second; }
  }
  return [null, restarts];
}

export function buildTrace(data) {
  const { seconds, rollout, practice } = data;
  const cuts = [...new Set([0, seconds, ...rollout.flatMap(([, times]) => times)])].sort((one, other) => one - other);
  const stretches = cuts.slice(0, -1).map((first, place) => ({ first, last: cuts[place + 1] - 1, alive: serving(rollout, first, alive), ready: serving(rollout, first, ready),
    shipped: failed(rollout, first, cuts[place + 1] - 1, alive), ruled: failed(rollout, first, cuts[place + 1] - 1, ready) }));
  const lost = [];
  for (let second = 0; second < seconds; second += 1) if (failed(rollout, second, second, alive) > 0) lost.push([second, route(second, serving(rollout, second, alive))]);
  return { seconds, replicas: rollout, stretches, lost, shipped: failed(rollout, 0, seconds - 1, alive), ruled: failed(rollout, 0, seconds - 1, ready),
    practice: { limit: practice.limit, every: practice.every, rows: practice.loads.map((load) => [load, start(load, practice.every, practice.giveUp, verdictShipped), start(load, practice.every, practice.giveUp, verdictOf(practice.limit))]) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The rollout, the requests
// that fail as shipped, their count, the requests by the rule, their count,
// the two results, and the practice variation.
const DURATION = { rollout: 4.4, shipped: 4.6, count: 4.2, ruled: 4.6, none: 4.2, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { replicas, practice } = trace;
  const [, [begins, up, loaded]] = replicas[0];
  const short = trace.stretches.filter((stretch) => stretch.ready.length < replicas.length).reduce((sum, stretch) => sum + stretch.last - stretch.first + 1, 0);
  const row = practice.rows.find(([, shipped, answered]) => shipped[0] === null && answered[0] !== null);
  push('rollout', `${replicas.length} replicas are restarted one after another. Each is between two processes for ${up - begins} seconds, and then loads its model for ${loaded - up}: alive, and not ready.`);
  push('shipped', `As shipped, requests go to every replica that is alive. One request arrives in every second and the replicas take turns, so every ${replicas.length === 3 ? 'third' : `${replicas.length}th`} one goes to the replica that is still loading, and fails.`);
  push('count', `${trace.shipped} of ${trace.seconds} requests failed: ${trace.lost.filter(([, name]) => name === replicas[0][0]).length} for each restart, all in the seconds in which a process was up and its model was not loaded.`);
  push('ruled', 'By the rule, requests go only to replicas that are ready. While a model loads, the other replicas take every request, and the loading one is left alone.');
  push('none', `${trace.ruled} of ${trace.seconds} requests failed. The rule adds no capacity: for ${short} of the ${trace.seconds} seconds, ${replicas.length - 1} replicas carry what ${replicas.length} carried.`);
  push('totals', `The same rollout and the same requests: ${trace.shipped} failed when the balancer asked whether a replica is alive, and ${trace.ruled} when it asked whether it is ready.`);
  push('practice', row ? `Practice variation: the supervisor. Restarted whenever it is not ready, a model that loads in ${row[0]} seconds is restarted ${row[1][1]} times and never ready. Restarted only when it is not alive, or stuck for more than ${practice.limit} seconds, it is ready at second ${row[2][0]}.`
    : 'Practice variation: the supervisor restarts a replica only when it is not alive, or stuck past the limit.');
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
    // For how many replicas the bars of both bands are drawn.
    bars: state('rollout', 0.4, 2.6) * trace.replicas.length,
    // As shipped: how far the time has run across the upper band, in seconds of the rollout.
    shippedTime: state('shipped', 0.5, 3.4) * trace.seconds,
    shippedCount: state('count', 0.5, 0.6),
    // By the rule: how far the time has run across the lower band.
    ruledTime: state('ruled', 0.5, 3.4) * trace.seconds,
    ruledCount: state('none', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', READY = '#3d4b6b', LOADING = '#1f2a40';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two bands, one over the other: as shipped and by the rule. A band has a row for each replica; across runs the time.
export const X_NOTE = 28, X_NAME = 76, X_TIME = 100, PER_SECOND = 3.8, X_COUNT = 796, SHIPPED_TOP = 122, RULED_TOP = 252, ROW = 26, BAR = 16, AXIS_Y = 350;
export const timeX = (second) => X_TIME + second * PER_SECOND;
export const barY = (top, index) => top + index * ROW;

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { replicas, practice } = trace;
  label(ctx, 'a replica that is alive is not yet ready: where do the requests of a rolling restart go?', X_NOTE, 30, INK, 13);
  label(ctx, `a row is a replica over ${trace.seconds} seconds, one request arrives in every second, and a red tick is a request that failed`, X_NOTE, 50, DIM);
  label(ctx, 'as shipped: sent to every replica that is alive', X_NOTE, SHIPPED_TOP - 14, RED);
  label(ctx, 'by the rule: sent only to replicas that are ready', X_NOTE, RULED_TOP - 14, GREEN);
  for (let second = 0; second <= trace.seconds; second += 30) label(ctx, String(second), timeX(second), AXIS_Y, DIM, 10.5, 'center');
  label(ctx, 'seconds', timeX(trace.seconds) + 18, AXIS_Y, DIM);

  // The replicas of both bands: ready before the restart and after the model is loaded, loading between the
  // process coming up and the model being loaded, and nothing while there is no process.
  replicas.forEach(([name, [begins, up, loaded]], index) => {
    const appear = clamp01(scene.bars - index);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    for (const top of [SHIPPED_TOP, RULED_TOP]) {
      const y = barY(top, index);
      label(ctx, name, X_NAME, y + 12, INK);
      ctx.fillStyle = READY;
      if (begins > 0) ctx.fillRect(timeX(0), y, timeX(begins) - timeX(0), BAR);
      ctx.fillRect(timeX(loaded), y, timeX(trace.seconds) - timeX(loaded), BAR);
      ctx.fillStyle = LOADING;
      ctx.fillRect(timeX(up), y, timeX(loaded) - timeX(up), BAR);
    }
    ctx.globalAlpha = 1;
  });

  // As shipped: the requests that failed so far, each a tick in the row of the replica that it went to.
  if (scene.shippedTime > 0) {
    ctx.fillStyle = RED;
    for (const [second, name] of trace.lost) {
      if (second >= scene.shippedTime) break;
      ctx.fillRect(timeX(second) + PER_SECOND / 2 - 0.5, barY(SHIPPED_TOP, replicas.findIndex((replica) => replica[0] === name)), 1, BAR);
    }
    if (scene.shippedTime < trace.seconds) { ctx.fillStyle = INK; ctx.fillRect(timeX(scene.shippedTime), SHIPPED_TOP - 4, 1, replicas.length * ROW); }
  }
  // By the rule: a loading replica is sent nothing; a green frame closes it off as the time reaches it.
  if (scene.ruledTime > 0) {
    replicas.forEach(([, [, up, loaded]], index) => {
      if (scene.ruledTime <= up) return;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(timeX(up), barY(RULED_TOP, index), timeX(Math.min(loaded, scene.ruledTime)) - timeX(up), BAR);
    });
    if (scene.ruledTime < trace.seconds) { ctx.fillStyle = INK; ctx.fillRect(timeX(scene.ruledTime), RULED_TOP - 4, 1, replicas.length * ROW); }
  }
  // The counts: the failed requests that went to each replica, as shipped and by the rule.
  replicas.forEach(([name], index) => {
    say(scene.shippedCount, `${trace.lost.filter(([, other]) => other === name).length} failed`, X_COUNT, barY(SHIPPED_TOP, index) + 12, RED);
    say(scene.ruledCount, `${trace.ruled} failed`, X_COUNT, barY(RULED_TOP, index) + 12, GREEN);
  });

  const row = practice.rows.find(([, shipped, answered]) => shipped[0] === null && answered[0] !== null);
  say(scene.shippedLine, `as shipped: ${trace.shipped} of ${trace.seconds} requests failed: each went to a replica that was alive and not ready`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by the rule: ${trace.ruled} of ${trace.seconds} requests failed; a loading replica is sent nothing, and is not restarted`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, row ? `practice: a supervisor that restarts only what is not alive or stuck: a model of ${row[0]} seconds is ready at second ${row[2][0]}`
    : 'practice: a supervisor that restarts only what is not alive or stuck', X_NOTE, 422, AMBER);

  // The key.
  let x = X_NOTE;
  ctx.fillStyle = READY; ctx.fillRect(x, 441, 22, 12);
  label(ctx, 'ready', x + 30, 451);
  x += 86;
  ctx.fillStyle = LOADING; ctx.fillRect(x, 441, 22, 12);
  label(ctx, 'alive, and loading its model', x + 30, 451);
  x += 232;
  ctx.strokeStyle = DIM; ctx.lineWidth = 1; ctx.strokeRect(x, 441, 22, 12);
  label(ctx, 'no process', x + 30, 451);
  x += 122;
  ctx.fillStyle = RED; ctx.fillRect(x + 4, 441, 1, 12);
  label(ctx, 'a request that failed', x + 14, 451);
  x += 172;
  ctx.strokeStyle = GREEN; ctx.lineWidth = 1.5; ctx.strokeRect(x, 441, 22, 12);
  label(ctx, 'sent no requests', x + 30, 451);
  ctx.globalAlpha = 1;
}
