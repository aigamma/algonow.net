// The lesson's animation, without a DOM: the same first_come, take_turns,
// serve, and waits_of as solution.py (and the admit of the practice answer),
// run on the same requests (python/fixtures/requests.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// first_come: what shipped, the request that has waited longest, whoever sent it.
export const firstCome = () => 0;

// take_turns: the place of the first waiting request of the tenant that was served longest ago; a tenant that has not
// been served at all goes before any that has, and of several such tenants the one whose request came first.
export function takeTurns(waiting, lastServed) {
  const last = (place) => lastServed.get(waiting[place][1]) ?? -1;
  let best = 0;
  for (let place = 1; place < waiting.length; place += 1) if (last(place) < last(best)) best = place;
  return best;
}

// admit, from the practice answer: a tenant can have at most `cap` requests waiting.
export const admitUpTo = (cap) => (waiting, tenant) => waiting.filter(([, other]) => other === tenant).length < cap;

// serve: one request is served in each tick, and `choose` names the place of the waiting request that is served next.
// Returns for each request the tick in which it is served (null for one that `admit` refused), and the refused numbers.
export function serve(requests, choose, admit = () => true) {
  const waiting = [];
  const lastServed = new Map();
  const servedAt = new Array(requests.length).fill(null);
  const refused = [];
  let arrived = 0;
  for (let tick = 0; arrived < requests.length || waiting.length > 0; tick += 1) {
    while (arrived < requests.length && requests[arrived][0] <= tick) {
      if (admit(waiting, requests[arrived][1])) waiting.push([requests[arrived][0], requests[arrived][1], arrived]);
      else refused.push(arrived);
      arrived += 1;
    }
    if (waiting.length > 0) {
      const [, tenant, number] = waiting.splice(choose(waiting, lastServed), 1)[0];
      servedAt[number] = tick;
      lastServed.set(tenant, tick);
    }
  }
  return { servedAt, refused };
}

// waits_of: the waits of each tenant, in ticks, in the order the tenants first came.
export function waitsOf(requests, servedAt) {
  const waits = {};
  requests.forEach(([arrives, tenant], number) => { (waits[tenant] ??= []).push(servedAt[number] - arrives); });
  return waits;
}

export function buildTrace(data) {
  const { requests, cap } = data;
  const result = (choose) => { const { servedAt } = serve(requests, choose); return { servedAt, waits: waitsOf(requests, servedAt) }; };
  const turns = result(takeTurns);
  const capped = serve(requests, takeTurns, admitUpTo(cap));
  return { requests, firstCome: result(firstCome), turns, tenants: Object.keys(turns.waits),
    practice: { cap, servedAt: capped.servedAt, refused: capped.refused, last: Math.max(...capped.servedAt.filter((tick) => tick !== null)) } };
}

// ------------------------------------------------------------- what is drawn

const sum = (values) => values.reduce((total, value) => total + value, 0);
export const meanOf = (waits) => (sum(waits) / waits.length).toFixed(1);
// The number of requests of one tenant.
export const countOf = (trace, tenant) => trace.requests.filter(([, other]) => other === tenant).length;
// The tenant of the batch job: the one with the most requests. The others are the small tenants.
export const batchOf = (trace) => trace.tenants.reduce((best, tenant) => (countOf(trace, tenant) > countOf(trace, best) ? tenant : best), trace.tenants[0]);
export const smallOf = (trace) => trace.tenants.filter((tenant) => tenant !== batchOf(trace));
// The number of ticks that the picture shows: up to the last tick in which a request is served.
export const ticksOf = (trace) => Math.max(...trace.firstCome.servedAt, ...trace.turns.servedAt) + 1;
// The arrivals as groups: requests of one tenant that arrive in one tick, one after another.
export function groupsOf(trace) {
  const groups = [];
  trace.requests.forEach(([tick, tenant]) => {
    const last = groups[groups.length - 1];
    if (last && last.tick === tick && last.tenant === tenant) last.count += 1;
    else groups.push({ tick, tenant, count: 1 });
  });
  return groups;
}
// The request that is served in a tick, or -1.
export const servedIn = (result, tick) => result.servedAt.indexOf(tick);
// The waits of the small tenants as lines: for each of their requests the tick it arrives, the tick it is served, and
// the row of its line, so that no two lines lie over each other.
export function waitLines(trace, result) {
  const ends = [];
  const small = smallOf(trace);
  const lines = [];
  trace.requests.forEach(([arrives, tenant], number) => {
    if (!small.includes(tenant)) return;
    const served = result.servedAt[number];
    let level = ends.findIndex((end) => end <= arrives);
    if (level < 0) level = ends.length;
    if (served > arrives) ends[level] = served;
    else level = 0;
    lines.push({ number, tenant, arrives, served, wait: served - arrives, level });
  });
  return lines;
}
// "bolt and core", "bolt, core, and dart".
export const listOf = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// The waits of every tenant in words: "acme 3.5 and 7, bolt 6.5 and 7, core 7.0 and 7".
export const toldOf = (trace, result) => trace.tenants.map((tenant) => `${tenant} ${meanOf(result.waits[tenant])} and ${Math.max(...result.waits[tenant])}`).join(', ');

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The arrivals, first come first
// served tick by tick, the waits that makes, the turns tick by tick, their
// waits, the two results side by side, and the practice variation.
const DURATION = { arrive: 4.2, first: 4.6, firstWaits: 4.4, turns: 5.0, turnWaits: 4.4, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const batch = batchOf(trace);
  const small = smallOf(trace);
  const shipped = trace.firstCome;
  const fair = trace.turns;
  const lastOf = (result) => Math.max(...trace.requests.map(([, tenant], number) => (tenant === batch ? result.servedAt[number] : -1)));
  const lines = waitLines(trace, shipped);
  const waitsOfSmall = small.map((tenant) => `${tenant} ${lines.filter((line) => line.tenant === tenant).map((line) => line.wait).join(' and ')}`);
  const early = waitLines(trace, fair).slice(0, 2);
  const all = (result) => sum(Object.values(result.waits).map(sum));
  push('arrive', `${trace.requests.length} requests arrive: ${countOf(trace, batch)} of ${batch} at once in the tick ${trace.requests[0][0]}, a batch job, and then ${small.map((tenant) => `${countOf(trace, tenant)} of ${tenant}`).join(' and ')}. One request is served in each tick.`);
  push('first', `First come, first served: the ${countOf(trace, batch)} requests of ${batch} are served in the ticks ${trace.requests[0][0]} to ${lastOf(shipped)}. Everybody else stands behind them.`);
  push('firstWaits', `The others wait, in ticks: ${waitsOfSmall.join(', and ')}. The tenant that filled the queue, ${batch}, waits a mean of ${meanOf(shipped.waits[batch])}.`);
  push('turns', `By turns, the tenant that was served longest ago goes first: ${early.map((line, index) => (index === 0 ? `${line.tenant} is served in the tick ${line.served}` : `${line.tenant} in the tick ${line.served}`)).join(' and ')}, the ticks in which they arrive.`);
  push('turnWaits', `The requests of ${listOf(small)} do not wait at all. The batch job pays for it: its last request is served in the tick ${lastOf(fair)}, and not in the tick ${lastOf(shipped)}.`);
  push('totals', `The same ${ticksOf(trace)} ticks both ways, and ${all(fair)} ticks of waiting in all both ways: the turns move the waiting to the tenant that filled the queue.`);
  push('practice', `Practice variation: a tenant may have ${trace.practice.cap} requests waiting. Then ${trace.practice.refused.length} of the ${countOf(trace, batch)} requests of ${batch} are refused, and the last request is served in the tick ${trace.practice.last}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a wait grows from the tick its request arrives to the tick it is served in GROW seconds.
export const GROW = 1;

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
  const ticks = ticksOf(trace);
  // In motion a ring closes on each cell of a small tenant as it comes in: red where first come serves it, green by turns.
  const [rings, ring] = ringsFor(beat.kind, local);
  [[trace.firstCome, 'first', 3.3, RED], [trace.turns, 'turns', 3.6, GREEN]].forEach(([result, kind, span, color], panel) => trace.requests.forEach(([, tenant], number) => {
    const tick = result.servedAt[number];
    if (tenant !== batchOf(trace)) ring({ box: [xOf(tick) - 2, PANEL_TOP[panel] - 2, TICK_W + 2, CELL_H + 4] }, color, kind, 0.5 + span * tick / ticks);
  }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The groups of arrivals that are shown so far.
    arrivals: state('arrive', 0.4, 2.4) * groupsOf(trace).length,
    // The clock of each picture: the ticks of the run that are drawn so far.
    clockFirst: state('first', 0.5, 3.3) * ticks,
    waitsFirst: state('firstWaits', 0.5, 0.6),
    clockTurns: state('turns', 0.5, 3.6) * ticks,
    waitsTurns: state('turnWaits', 0.5, 0.6),
    laterMark: state('turnWaits', 1.6, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished,
    // In motion: the waits of each picture and the mark of the batch job, from the moment they fade in.
    motion: { rings, grow: [state('firstWaits', 0.5, GROW), state('turnWaits', 0.5, GROW)], later: state('turnWaits', 1.6, GROW) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// One tint for each tenant, in the order the tenants first came. None of them is a color with a meaning.
export const TINTS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2'];
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 100, TICK_W = 64, CELL_H = 30, ARRIVE_Y = 84, PANEL_TOP = [128, 262], LEVEL_TOP = 56, LEVEL = 12;
export const xOf = (tick) => X0 + tick * TICK_W;
export const levelY = (panel, level) => PANEL_TOP[panel] + LEVEL_TOP + level * LEVEL;
export const tintOf = (trace, tenant) => TINTS[trace.tenants.indexOf(tenant) % TINTS.length];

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
  const m = scene.motion;
  // In motion a part that fades in rises into its place as it does.
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const ticks = ticksOf(trace);
  const batch = batchOf(trace);
  const small = smallOf(trace);
  label(ctx, 'eleven requests of three tenants, one served in each tick: first come, and by turns', X_NAME, 30, INK, 13);
  label(ctx, 'a cell is one tick, and the name in it is the tenant whose request is served in that tick', X_NAME, 50, DIM);

  // The arrivals: over the tick in which they arrive, the requests of a tenant.
  label(ctx, 'arrive', X_NAME, ARRIVE_Y, DIM);
  groupsOf(trace).forEach((group, index) => {
    const appear = clamp01(scene.arrivals - index);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    ctx.fillStyle = DIM;
    ctx.fillRect(xOf(group.tick), ARRIVE_Y + 4 + up(appear), 1, 6);
    label(ctx, group.count > 1 ? `${group.count} of ${group.tenant}` : group.tenant, xOf(group.tick) + 3, ARRIVE_Y + up(appear), tintOf(trace, group.tenant), 9.5);
    ctx.globalAlpha = 1;
  });

  [[trace.firstCome, scene.clockFirst, scene.waitsFirst, 'first come, as shipped', RED], [trace.turns, scene.clockTurns, scene.waitsTurns, 'by turns', GREEN]].forEach(([result, clock, waits, name, color], panel) => {
    const top = PANEL_TOP[panel];
    label(ctx, name, X_NAME, top - 10, color);
    say(waits, `mean wait and the longest, in ticks: ${toldOf(trace, result)}`, xOf(ticks), top - 10, color, 10.5, 'right');
    // The ticks under the picture.
    for (let tick = 0; tick < ticks; tick += 1) label(ctx, tick === 0 ? 'tick 0' : `${tick}`, xOf(tick) + TICK_W / 2, top + CELL_H + 13, DIM, 9, 'center');
    if (clock <= 0) return;
    // A cell for each tick that the clock has reached: the tenant whose request is served in it.
    for (let tick = 0; tick < ticks; tick += 1) {
      const appear = clamp01(clock - tick);
      const number = servedIn(result, tick);
      if (appear <= 0 || number < 0) continue;
      const tenant = trace.requests[number][1];
      ctx.globalAlpha = appear;
      ctx.fillStyle = tintOf(trace, tenant);
      ctx.fillRect(xOf(tick), top + up(appear), TICK_W - 2, CELL_H);
      label(ctx, tenant, xOf(tick) + (TICK_W - 2) / 2, top + 19 + up(appear), BG, 10.5, 'center');
      ctx.globalAlpha = 1;
    }
    if (waits <= 0) return;
    // The waits of the small tenants: a line from the tick a request arrives to the tick it is served.
    const lines = waitLines(trace, result);
    // In motion each wait grows from the tick its request arrives, and its link grows down from its cell to meet it.
    const grow = ease(got(m?.grow, panel));
    ctx.globalAlpha = waits;
    lines.forEach((line) => {
      const y = levelY(panel, line.level);
      ctx.fillStyle = INK;
      ctx.fillRect(xOf(line.arrives), y - 3, 1, 8);
      if (line.wait === 0) return;
      ctx.fillRect(xOf(line.arrives), y, line.wait * TICK_W * grow, 2);
      ctx.fillRect(xOf(line.served), top + CELL_H, 1, (y + 2 - top - CELL_H) * grow);
      label(ctx, `${line.tenant} waits ${line.wait} ticks`, xOf(line.arrives) - 6, y + 4 + up(waits), INK, 10.5, 'right');
    });
    const none = small.filter((tenant) => result.waits[tenant].every((wait) => wait === 0));
    if (none.length > 0) label(ctx, `${listOf(none)} do not wait: each request is served in the tick it arrives`, xOf(Math.max(...lines.map((line) => line.arrives))) + 8, levelY(panel, 0) + 4 + up(waits), INK);
    ctx.globalAlpha = 1;
  });

  // What the turns cost the batch job: the ticks after the one in which it would have ended.
  const lastOf = (result) => Math.max(...trace.requests.map(([, tenant], number) => (tenant === batch ? result.servedAt[number] : -1)));
  const later = lastOf(trace.turns) - lastOf(trace.firstCome);
  if (scene.laterMark > 0 && later > 0) {
    const y = levelY(1, 1);
    ctx.globalAlpha = scene.laterMark;
    ctx.fillStyle = tintOf(trace, batch);
    // In motion the mark grows over the ticks that the turns add.
    ctx.fillRect(xOf(lastOf(trace.firstCome) + 1), y, (later * TICK_W - 2) * ease(got(m, 'later')), 2);
    label(ctx, `the batch job of ${batch} is done ${later} ticks later`, xOf(lastOf(trace.firstCome) + 1) - 8, y + 4 + up(scene.laterMark), DIM, 10.5, 'right');
    ctx.globalAlpha = 1;
  }

  const shipped = trace.firstCome.waits;
  const fair = trace.turns.waits;
  say(scene.shippedLine, `as shipped, first come: ${small.map((tenant, index) => (index === 0 ? `${tenant} waits a mean of ${meanOf(shipped[tenant])} ticks` : `${tenant} ${meanOf(shipped[tenant])}`)).join(' and ')}, behind the batch job of ${batch}, which waits ${meanOf(shipped[batch])}`, X_NAME, 372, RED);
  say(scene.ruleLine, `by turns: ${small.map((tenant) => `${tenant} waits ${meanOf(fair[tenant])}`).join(' and ')}; ${batch} waits a mean of ${meanOf(fair[batch])}, and its last request is served in the tick ${lastOf(trace.turns)}`, X_NAME, 390, GREEN);
  say(scene.practiceLine, `practice: at most ${trace.practice.cap} waiting requests for a tenant; ${trace.practice.refused.length} of the ${countOf(trace, batch)} of ${batch} are refused, and the last one is served in the tick ${trace.practice.last}`, X_NAME, 408, AMBER);

  // The key.
  let x = X_NAME;
  trace.tenants.forEach((tenant) => {
    ctx.fillStyle = tintOf(trace, tenant);
    ctx.fillRect(x, 438, 26, 14);
    const text = tenant === batch ? `${tenant}, a batch job` : tenant;
    label(ctx, text, x + 34, 449);
    x += tenant === batch ? 170 : 80;
  });
  ctx.fillStyle = INK; ctx.fillRect(x, 445, 26, 2); ctx.fillRect(x, 442, 1, 8);
  label(ctx, 'a wait: from the tick a request arrives to the tick it is served', x + 34, 449);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
  ctx.globalAlpha = 1;
}
