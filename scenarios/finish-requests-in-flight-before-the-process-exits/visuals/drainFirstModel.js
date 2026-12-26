// The lesson's animation, without a DOM: the same at_once, drained,
// exit_second, and cut_off as solution.py (and the drained of the practice
// answer and of the practice file as shipped), run on the same requests
// (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// at_once: what shipped, what happens to a request when the process exits at the signal.
export function atOnce([arrives, takes], stop) {
  if (arrives >= stop) return 'sent elsewhere';
  if (arrives + takes <= stop) return 'finished';
  return `cut off at ${stop}`;
}

// drained: what happens to a request when the process drains first. With `notice`, as in the practice answer,
// a request that arrives while the balancer still sends is taken; with `refuse`, as the practice file ships, it is refused.
export function drained([arrives, takes], stop, grace, notice = 0, refuse = false) {
  if (arrives >= stop + notice) return 'sent elsewhere';
  if (arrives >= stop && refuse) return 'refused';
  if (arrives + takes <= stop + grace) return 'finished';
  return `cut off at ${stop + grace}`;
}

// exit_second: when the last request in flight has ended, and at the end of the grace at the latest.
export function exitSecond(requests, stop, grace) {
  let last = stop;
  for (const [arrives, takes] of requests) if (arrives < stop) last = Math.max(last, Math.min(arrives + takes, stop + grace));
  return last;
}

// cut_off: how many of these outcomes are a request that was cut off.
export const cutOff = (outcomes) => outcomes.filter((outcome) => outcome.startsWith('cut off')).length;

export function buildTrace(data) {
  const { requests, stop, grace, notice } = data;
  const rows = requests.map(([arrives, takes]) => ({ arrives, takes, ends: arrives + takes, shipped: atOnce([arrives, takes], stop), drained: drained([arrives, takes], stop, grace) }));
  const answered = requests.map((request) => drained(request, stop, grace, notice));
  const asShipped = requests.map((request) => drained(request, stop, grace, notice, true));
  const refused = (outcomes) => outcomes.filter((outcome) => outcome === 'refused').length;
  return { stop, grace, rows, exitShipped: exitSecond(requests, stop, 0), exitDrained: exitSecond(requests, stop, grace),
    cutShipped: cutOff(rows.map((row) => row.shipped)), cutDrained: cutOff(rows.map((row) => row.drained)),
    practice: { notice, outcomes: answered, refused: refused(answered), cut: cutOff(answered), shipped: { refused: refused(asShipped), cut: cutOff(asShipped) } } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, the seconds up
// to the signal, the signal, what shipped, the drain, the two results, and
// the practice variation.
const DURATION = { requests: 4.4, before: 4.2, signal: 4.2, shipped: 4.4, drain: 5.0, totals: 4.2, practice: 4.4 };
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join(''));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { stop, grace, rows } = trace;
  const flight = rows.filter((row) => row.arrives < stop && row.ends > stop);
  const done = rows.filter((row) => row.ends <= stop).length;
  const saved = flight.filter((row) => row.drained === 'finished').length;
  const lost = flight.filter((row) => row.drained !== 'finished');
  push('requests', `${rows.length} requests on one replica: each bar runs from the second a request arrives to the second its answer ends.`);
  push('before', `Up to second ${stop} the process answers them as they come. ${done} answers have ended, and ${flight.length} requests are in flight.`);
  push('signal', `At second ${stop} the signal to stop arrives. The ${flight.length} requests in flight have ${listOf(flight.map((row) => String(row.ends - stop)))} seconds of work left.`);
  push('shipped', `As shipped, the process exits at once. The ${trace.cutShipped} requests in flight are cut off, and the requests that arrive later are sent to another replica.`);
  push('drain', `With a drain, the process takes no new request and works on: ${saved} requests finish within the ${grace} seconds of grace. The last one would need until second ${lost[0].ends}, and is cut off at second ${stop + grace}.`);
  push('totals', `The same signal, two ways to stop. Requests cut off: ${trace.cutShipped} as shipped, and ${trace.cutDrained} with a drain, for a deploy that waits ${trace.exitDrained - stop} seconds.`);
  push('practice', `Practice variation: the balancer goes on sending for ${trace.practice.notice} seconds after the signal. With those requests taken, requests refused: ${trace.practice.refused}, and not ${trace.practice.shipped.refused}.`);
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
  const before = trace.stop * state('before', 0.4, 3.0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many requests are drawn as a plan so far.
    plan: state('requests', 0.4, 2.8) * trace.rows.length,
    // The second that the clock of each picture has reached: both run to the signal, and the second one on to its exit.
    clock: [before, before + (trace.exitDrained - trace.stop) * state('drain', 0.6, 3.0)],
    signal: state('signal', 0.4, 0.5),
    // Whether each picture shows its exit, with what is cut off.
    exit: [state('shipped', 0.5, 0.5), state('drain', 3.9, 0.5)],
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 150, PX = 8, AXIS_END = 80, PANEL_TOP = [84, 222], ROW = 13, BAR = 8, LETTER = 6.3;
export const secondX = (second) => X0 + second * PX;
export const barY = (panel, index) => PANEL_TOP[panel] + 6 + index * ROW;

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
  const { stop, grace, rows } = trace;
  label(ctx, 'eight requests and a signal to stop at second 20: what happens to the requests in flight', X_NAME, 30, INK, 13);
  label(ctx, 'a bar is a request, from the second it arrives to the second its answer ends', X_NAME, 50, DIM);

  [['as shipped', RED, 'shipped', trace.exitShipped], ['with a drain', GREEN, 'drained', trace.exitDrained]].forEach(([name, color, way, exit], panel) => {
    const top = PANEL_TOP[panel];
    const clock = scene.clock[panel];
    const done = scene.exit[panel];
    label(ctx, name, X_NAME, top - 6, color);
    rows.forEach((row, index) => {
      const appear = clamp01(scene.plan - index);
      if (appear <= 0) return;
      const y = barY(panel, index);
      const outcome = row[way];
      const taken = row.arrives < stop;
      // The second at which work on this request stops in this picture: its end, or the exit of the process.
      const until = taken ? Math.min(row.ends, exit) : row.arrives;
      ctx.globalAlpha = appear;
      label(ctx, `from ${row.arrives} to ${row.ends}`, X_NAME, y + 8, DIM, 9.5);
      // The plan of the request: a frame from its arrival to its end.
      ctx.strokeStyle = DIM;
      ctx.strokeRect(secondX(row.arrives) + 0.5, y + 0.5, row.takes * PX - 1, BAR - 1);
      ctx.globalAlpha = 1;
      // The work that is done: white up to the signal, and green in the grace.
      const worked = Math.min(clock, until);
      if (taken && worked > row.arrives) {
        ctx.fillStyle = INK;
        ctx.fillRect(secondX(row.arrives), y, (Math.min(worked, stop) - row.arrives) * PX, BAR);
        if (worked > stop) {
          ctx.fillStyle = GREEN;
          ctx.fillRect(secondX(stop), y, (worked - stop) * PX, BAR);
        }
      }
      if (done <= 0) return;
      // After the exit: the work that is never done has a red frame, and each request says what became of it.
      ctx.globalAlpha = done;
      if (outcome.startsWith('cut off')) {
        ctx.strokeStyle = RED;
        ctx.strokeRect(secondX(until) + 0.5, y + 0.5, (row.ends - until) * PX - 1, BAR - 1);
      }
      ctx.globalAlpha = 1;
      const words = outcome.startsWith('cut off') ? 'cut off' : (outcome === 'finished' && row.ends > stop ? 'finished' : (taken ? '' : 'sent elsewhere'));
      // The word stands behind the bar; where the line of the exit would run through it, it stands behind that line.
      const behind = secondX(row.ends) + 6;
      const crossed = behind < secondX(exit) + 4 && behind + words.length * LETTER > secondX(exit) - 4;
      if (words) say(done, words, crossed ? secondX(exit) + 8 : behind, y + 8, outcome.startsWith('cut off') ? RED : (taken ? GREEN : DIM), 9.5);
    });
    // The signal, and the exit of the process.
    if (scene.signal > 0) {
      ctx.globalAlpha = scene.signal;
      ctx.fillStyle = INK;
      ctx.fillRect(secondX(stop), top, 1, rows.length * ROW + 6);
      ctx.globalAlpha = 1;
    }
    if (done > 0) {
      ctx.globalAlpha = done;
      ctx.fillStyle = color;
      ctx.fillRect(secondX(exit) - 1, top, 3, rows.length * ROW + 6);
      ctx.globalAlpha = 1;
      say(done, 'the process exits', secondX(exit), top - 6, color, 9.5, 'center');
    }
  });

  // The seconds, under the second picture.
  const axis = PANEL_TOP[1] + rows.length * ROW + 10;
  ctx.fillStyle = DIM;
  ctx.fillRect(X0, axis, AXIS_END * PX, 1);
  for (let second = 0; second <= AXIS_END; second += 10) {
    ctx.fillStyle = DIM;
    ctx.fillRect(secondX(second), axis, 1, 4);
    label(ctx, String(second), secondX(second), axis + 16, second === stop || second === stop + grace ? INK : DIM, 9.5, 'center');
  }
  label(ctx, 'seconds', secondX(AXIS_END) + 14, axis + 16, DIM, 9.5);
  say(scene.signal, `second ${stop}: the signal to stop`, secondX(stop), axis + 32, INK, 9.5, 'center');
  say(scene.exit[1], `second ${stop + grace}: the grace is over`, secondX(stop + grace), axis + 32, GREEN, 9.5, 'center');

  const saved = rows.filter((row) => row.arrives < stop && row.ends > stop && row.drained === 'finished').length;
  say(scene.shippedLine, `as shipped: the process exits at second ${trace.exitShipped}; requests in flight that are cut off: ${trace.cutShipped}`, X_NAME, 386, RED);
  say(scene.ruleLine, `with a drain: the process exits at second ${trace.exitDrained}; requests in flight that finish: ${saved}; cut off: ${trace.cutDrained}`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: the balancer sends for ${trace.practice.notice} more seconds; those requests are taken: refused ${trace.practice.refused}, and not ${trace.practice.shipped.refused}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = INK; ctx.fillRect(x, 443, 14, BAR);
  label(ctx, 'work before the signal', x + 22, 451);
  x += 190;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 443, 14, BAR);
  label(ctx, 'work in the grace', x + 22, 451);
  x += 158;
  ctx.strokeStyle = RED; ctx.strokeRect(x + 0.5, 443.5, 13, BAR - 1);
  label(ctx, 'work that is never done', x + 22, 451);
  x += 196;
  ctx.strokeStyle = DIM; ctx.strokeRect(x + 0.5, 443.5, 13, BAR - 1);
  label(ctx, 'the plan of a request', x + 22, 451);
  ctx.globalAlpha = 1;
}
