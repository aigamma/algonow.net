// The lesson's animation, without a DOM: the same total_only, ended, and
// with_idle as solution.py (and the with_idle of the practice answer and of
// the practice file as shipped), run on the same streams
// (python/fixtures/streams.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// total_only: what shipped, the wait ends when the end marker comes, or when the total limit is over. The end
// marker comes with the last chunk. Gives how the stream ends, and after how long.
export function totalOnly(times, done, total) {
  const last = times.length > 0 ? times[times.length - 1] : 0;
  return done && last <= total ? ['finished', last] : ['timed out', total];
}

// ended: how and when the wait ends if no further chunk comes after the second `before`: at the idle limit, or at
// the total limit if that comes first.
export const ended = (before, idle, total) => (before + idle <= total ? ['stalled', before + idle] : ['timed out', total]);

// with_idle, as the practice answer has it: the first chunk may take `first` seconds, and after it no pause may be
// longer than `idle`. The worked example is the same with one limit for both.
export function withIdle(times, done, total, idle, first = idle) {
  let before = 0;
  let limit = first;
  for (const time of times) {
    const [how, stop] = ended(before, limit, total);
    if (time > stop) return [how, stop];
    before = time;
    limit = idle;
  }
  return done ? ['finished', before] : ended(before, limit, total);
}

const one = (value) => Math.round(value * 10) / 10;
// The second of the last chunk that the client still takes before its wait ends at `stop`.
export const lastTaken = (times, stop) => times.filter((time) => time <= stop).reduce((last, time) => Math.max(last, time), 0);
// The longest pause of a stream, the wait for its first chunk included; null for a stream with no chunk.
export const longestPause = (times) => (times.length === 0 ? null : one(Math.max(...times.map((time, place) => time - (place === 0 ? 0 : times[place - 1])))));

export function buildTrace(data) {
  const { streams, total, idle, practice } = data;
  const rows = streams.map(([name, times, done]) => ({ name, times, done, shipped: totalOnly(times, done, total), ruled: withIdle(times, done, total, idle) }));
  return { total, idle, rows, waitedShipped: one(rows.reduce((sum, row) => sum + row.shipped[1], 0)), waitedRuled: one(rows.reduce((sum, row) => sum + row.ruled[1], 0)),
    practice: { idle: practice.idle, first: practice.first,
      rows: practice.streams.map(([name, times, done]) => [name, ...withIdle(times, done, practice.total, practice.idle, practice.first)]),
      shipped: practice.streams.map(([name, times, done]) => [name, ...withIdle(times, done, practice.total, practice.idle)]) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The streams and their chunks,
// the wait as shipped, the idle limit, the wait by the rule, the pauses of
// the healthy streams, the two results, and the practice variation.
const DURATION = { streams: 4.2, shipped: 4.6, idle: 4.4, ruled: 4.4, pauses: 4.2, totals: 4.2, practice: 4.4 };
const secs = (value) => value.toFixed(1);
const whole = (value) => value.toFixed(0);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, practice } = trace;
  const broken = rows.filter((row) => row.shipped[0] !== 'finished');
  const healthy = rows.filter((row) => row.shipped[0] === 'finished');
  const slowest = healthy.reduce((most, row) => (longestPause(row.times) > longestPause(most.times) ? row : most));
  const cut = broken.map((row) => secs(row.ruled[1]));
  const thinker = practice.rows.find((row, place) => row[1] === 'finished' && practice.shipped[place][1] !== 'finished');
  push('streams', `${rows.length} streams of chunks on a line of ${whole(trace.total)} seconds. ${healthy.length} of them end with their end marker; ${broken.length} are broken: one stops after ${broken[0].times.length} chunks, and one never starts.`);
  push('shipped', `As shipped, the client waits for the end marker, for up to ${whole(trace.total)} seconds. The ${broken.length} broken streams are waited for to the last second: ${secs(broken[0].shipped[1])} seconds each.`);
  push('idle', `By the rule there is a second limit: the stream may be silent for ${whole(trace.idle)} seconds, counted from the start or from the last chunk. Whichever limit comes first ends the wait.`);
  push('ruled', `The broken streams are cut after ${whole(trace.idle)} seconds of silence: at second ${cut.join(' and at second ')}. The ${healthy.length} healthy streams end as before.`);
  push('pauses', `No healthy stream is cut, because none is silent for longer than the limit: the longest pause of the ${healthy.length} is ${secs(longestPause(slowest.times))} seconds, in the ${slowest.name}.`);
  push('totals', `Seconds of waiting in all: ${secs(trace.waitedShipped)} as shipped, and ${secs(trace.waitedRuled)} by the rule. The long answer still gets its ${secs(healthy.reduce((most, row) => Math.max(most, row.ruled[1]), 0))} seconds.`);
  push('practice', `Practice variation: a model that thinks before it writes. With ${whole(practice.first)} seconds for the first chunk and ${whole(practice.idle)} after it, the stream called ${thinker[0]} finishes at ${secs(thinker[2])}, where one limit cut it at ${secs(practice.shipped.find((row) => row[0] === thinker[0])[2])}.`);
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
    // How many streams are shown so far, from the top.
    rows: state('streams', 0.4, 2.6) * trace.rows.length,
    // The clock of the client as shipped, in seconds of the stream: its wait is drawn up to here.
    clockShipped: state('shipped', 0.4, 3.0) * trace.total,
    // The idle limit is shown as a length, and then the clock of the client by the rule runs.
    limit: state('idle', 0.5, 0.6),
    clockRuled: state('ruled', 0.4, 3.0) * trace.total,
    pauses: state('pauses', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A stream is a row: its name, a line of seconds with a tick for each chunk, the wait as shipped as a bar above the
// line and the wait by the rule as a bar under it, and how each wait ends at the right.
export const X_NAME = 28, X0 = 140, PX = 3.5, X_SHIPPED = 580, X_RULED = 724, ROW_TOP = 116, ROW = 46, BAR = 4, UP = 13, DOWN = 8, NOTE = 26;
export const rowY = (index) => ROW_TOP + index * ROW;
export const secondX = (second) => X0 + second * PX;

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
  const { rows, total, idle } = trace;
  label(ctx, 'how long does the client wait for a stream: for the whole answer, and for the next chunk?', X_NAME, 30, INK, 13);
  label(ctx, 'a tick is a chunk; the bar above a line is the wait as shipped, and the bar under it the wait by the rule', X_NAME, 50, DIM);
  label(ctx, 'as shipped', X_SHIPPED, 84, RED);
  label(ctx, 'by the rule', X_RULED, 84, GREEN);
  label(ctx, 'seconds', X_NAME, rowY(rows.length - 1) + 40, DIM, 9.5);
  for (let second = 0; second <= total; second += 30) label(ctx, String(second), secondX(second), rowY(rows.length - 1) + 40, DIM, 9.5, 'center');

  // The idle limit as a length on the line of seconds.
  if (scene.limit > 0) {
    ctx.globalAlpha = scene.limit;
    ctx.fillStyle = GREEN;
    ctx.fillRect(secondX(0), 80, idle * PX, 2);
    ctx.fillRect(secondX(0), 77, 1, 8);
    ctx.fillRect(secondX(idle) - 1, 77, 1, 8);
    ctx.globalAlpha = 1;
    say(scene.limit, `the idle limit: ${whole(idle)} seconds`, secondX(idle) + 8, 84, GREEN);
  }

  rows.forEach((row, index) => {
    const appear = clamp01(scene.rows - index);
    if (appear <= 0) return;
    const y = rowY(index);
    ctx.globalAlpha = appear;
    label(ctx, row.name, X_NAME, y, INK);
    ctx.fillStyle = TRACK;
    ctx.fillRect(secondX(0), y - 4, total * PX, 1);
    ctx.fillStyle = INK;
    row.times.forEach((time) => { if (time <= total) ctx.fillRect(secondX(time) - 0.5, y - 8, 1, 9); });
    ctx.globalAlpha = 1;

    // A wait as a bar: grey while chunks still come, and in color for the silence after the last chunk that was taken.
    [[row.shipped, scene.clockShipped, y - UP, RED, X_SHIPPED], [row.ruled, scene.clockRuled, y + DOWN, GREEN, X_RULED]].forEach(([[how, stop], clock, top, color, column], way) => {
      if (clock <= 0) return;
      const taken = lastTaken(row.times, stop);
      const upTo = Math.min(clock, stop);
      ctx.fillStyle = DIM;
      ctx.fillRect(secondX(0), top, Math.min(upTo, taken) * PX, BAR);
      if (upTo > taken) { ctx.fillStyle = color; ctx.fillRect(secondX(taken), top, (upTo - taken) * PX, BAR); }
      if (clock >= stop - 1e-9) {
        // The wait is over: a mark at its last second, and how it ended.
        ctx.fillStyle = how === 'finished' ? DIM : color;
        ctx.fillRect(secondX(stop) - 1, top - 3, 2, BAR + 6);
        const same = row.shipped[0] === row.ruled[0];
        label(ctx, `${how} at ${secs(stop)}`, column, y, way === 0 ? (same ? DIM : RED) : GREEN);
      }
    });
    // The longest pause of a healthy stream, which the idle limit has to let through.
    if (row.shipped[0] === 'finished') say(scene.pauses, `longest pause: ${secs(longestPause(row.times))} seconds`, secondX(0), y + NOTE, DIM, 9.5);
  });

  const { practice } = trace;
  const thinker = practice.rows.find((row, place) => row[1] === 'finished' && practice.shipped[place][1] !== 'finished');
  const before = practice.shipped.find((row) => row[0] === thinker[0]);
  say(scene.shippedLine, `as shipped: ${secs(trace.waitedShipped)} seconds of waiting in all; a broken stream is waited for to the total limit of ${whole(total)} seconds`, X_NAME, 386, RED);
  say(scene.ruleLine, `by the rule: ${secs(trace.waitedRuled)} seconds of waiting in all; a broken stream is cut after ${whole(idle)} seconds of silence`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: ${whole(practice.first)} seconds for the first chunk and ${whole(practice.idle)} after it: ${thinker[0]} ${thinker[1]} at ${secs(thinker[2])}, and not ${before[1]} at ${secs(before[2])}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = DIM; ctx.fillRect(x, 445, 18, BAR);
  label(ctx, 'the wait up to the last chunk', x + 26, 451);
  x += 250;
  ctx.fillStyle = RED; ctx.fillRect(x, 445, 18, BAR);
  label(ctx, 'silence after it, as shipped', x + 26, 451);
  x += 250;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 445, 18, BAR);
  label(ctx, 'silence after it, by the rule', x + 26, 451);
  ctx.globalAlpha = 1;
}
