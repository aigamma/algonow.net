// The lesson's animation, without a DOM: the same alive, as_shipped,
// by_the_rule, until_done, and lost as solution.py (and both versions of the
// write of the practice variation), run on the same sixteen events
// (python/fixtures/stream.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// alive: one action of a job. False when the job is killed before it can act: its fuel is used up.
export function alive(state) {
  if (state.fuel === 0) return false;
  state.fuel -= 1;
  return true;
}

// as_shipped: the place is saved, and then the batch is written. Every action is written down in the log.
export function asShipped(events, state, size, log) {
  while (state.place < events.length) {
    const start = state.place;
    const batch = events.slice(start, start + size);
    if (!alive(state)) return false;
    state.place = start + batch.length;
    log.push(['place', state.place]);
    for (const [key, text] of batch) {
      if (!alive(state)) return false;
      state.store.set(key, text);
      state.writes += 1;
      log.push(['write', key]);
    }
  }
  return true;
}

// by_the_rule: the batch is written, and then the place is saved.
export function byTheRule(events, state, size, log) {
  while (state.place < events.length) {
    const start = state.place;
    const batch = events.slice(start, start + size);
    for (const [key, text] of batch) {
      if (!alive(state)) return false;
      state.store.set(key, text);
      state.writes += 1;
      log.push(['write', key]);
    }
    if (!alive(state)) return false;
    state.place = start + batch.length;
    log.push(['place', state.place]);
  }
  return true;
}

// until_done: start a job again and again until it is done; the run after the last kill is left alone. Returns
// what the runs leave behind, with every run and its actions.
export function untilDone(job, events, kills, size) {
  const state = { place: 0, store: new Map(), writes: 0, fuel: 0 };
  const runs = [];
  for (const fuel of [...kills, -1]) {
    state.fuel = fuel;
    const log = [], from = state.place;
    const done = job(events, state, size, log);
    runs.push({ from, killed: !done, actions: log });
    if (done) break;
  }
  return { runs, place: state.place, store: state.store, writes: state.writes };
}

// lost: the ids of the events that are not in the store.
export const lost = (events, store) => events.filter(([key]) => !store.has(key)).map(([key]) => key);

// The two versions of write of the practice variation: every event is appended, or only an id that is new.
export const writeAll = (sink, batch) => { for (const event of batch) sink.push(event); };
export function writeOnce(sink, batch) {
  const known = new Set(sink.map(([key]) => key));
  for (const [key, text] of batch) if (!known.has(key)) { sink.push([key, text]); known.add(key); }
}

// The job of the rule with a list as its sink.
export function intoAList(write, events, kills, size) {
  const sink = [];
  let place = 0;
  for (let fuel of [...kills, -1]) {
    while (place < events.length) {
      const batch = events.slice(place, place + size);
      let killed = false;
      for (const event of batch) {
        if (fuel === 0) { killed = true; break; }
        fuel -= 1;
        write(sink, [event]);
      }
      if (killed || fuel === 0) break;
      fuel -= 1;
      place += batch.length;
    }
    if (place >= events.length) break;
  }
  return sink;
}

export function buildTrace(data) {
  const { size, killedAfter, events } = data;
  const ids = events.map(([key]) => key);
  const told = (job) => { const out = untilDone(job, events, [killedAfter], size); return { runs: out.runs, place: out.place, stored: ids.filter((key) => out.store.has(key)), writes: out.writes, lost: lost(events, out.store) }; };
  const moments = [];
  for (let moment = 1; moment < events.length + Math.ceil(events.length / size); moment += 1) moments.push(moment);
  const doubled = intoAList(writeAll, events, [killedAfter], size).map(([key]) => key);
  return { size, killedAfter, events, shipped: told(asShipped), ruled: told(byTheRule),
    moments: { shipped: moments.map((moment) => lost(events, untilDone(asShipped, events, [moment], size).store).length), ruled: moments.map((moment) => lost(events, untilDone(byTheRule, events, [moment], size).store).length) },
    practice: { shipped: doubled.length, answer: intoAList(writeOnce, events, [killedAfter], size).length, twice: [...new Set(doubled.filter((key, place) => doubled.indexOf(key) !== place))], list: doubled } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The stream, the first run as
// shipped, its second run, the first run with the rule, its second run, a
// kill at every moment, and the practice variation.
const DURATION = { start: 4.0, shipped: 4.4, again: 4.6, rule: 4.4, repeat: 4.6, moments: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const listed = (names) => (names.length === 0 ? 'none' : (names.length === 1 ? names[0] : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`)));
// What a job has done after so many actions of its first run and so many of its second: how often every event was
// written, and the place that is saved.
export function after(result, first, second) {
  const times = new Map();
  let place = 0;
  const acts = [...result.runs[0].actions.slice(0, first), ...(result.runs[1] ? result.runs[1].actions.slice(0, second) : [])];
  for (const [kind, value] of acts) {
    if (kind === 'place') place = value;
    else times.set(value, (times.get(value) || 0) + 1);
  }
  return { times, place };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { size, killedAfter, events, shipped, ruled, moments, practice } = trace;
  const firstShipped = after(shipped, killedAfter, 0), firstRuled = after(ruled, killedAfter, 0);
  const twice = [...after(ruled, 9999, 9999).times].filter(([, times]) => times > 1).map(([key]) => key);
  const losing = moments.shipped.filter((count) => count > 0).length;
  push('start', `The stream: ${several(events.length, 'event', 'events')}, read in batches of ${size}. A job writes every event to the store and saves its place in the stream, so that the next run goes on from there. A job can be killed after any action.`);
  push('shipped', `As shipped, the place is saved first, and the batch is written after it. The first run is killed after ${several(killedAfter, 'action', 'actions')}: the place says ${firstShipped.place}, and ${several(firstShipped.times.size, 'event is', 'events are')} in the store.`);
  push('again', shipped.lost.length === 0
    ? `The next run starts at ${shipped.runs[shipped.runs.length - 1].from} and writes the rest. Nothing is lost this time: the kill came between two batches.`
    : `The next run starts at ${shipped.runs[shipped.runs.length - 1].from} and writes the rest. ${listed(shipped.lost)} ${shipped.lost.length === 1 ? 'is' : 'are'} never written. The place says ${shipped.place}, and nothing failed.`);
  push('rule', `With the rule, the batch is written first, and the place is saved after it. Killed after ${several(killedAfter, 'action', 'actions')}: ${several(firstRuled.times.size, 'event is', 'events are')} in the store, and the place says ${firstRuled.place}.`);
  push('repeat', `The next run starts at ${ruled.runs[ruled.runs.length - 1].from}${twice.length === 0 ? ', and nothing is written twice' : `, so ${listed(twice)} ${twice.length === 1 ? 'is' : 'are'} written a second time, under ${twice.length === 1 ? 'its' : 'their'} own ${twice.length === 1 ? 'key' : 'keys'}`}. The store holds ${ruled.lost.length === 0 ? `all ${events.length}` : `${ruled.stored.length} of ${events.length}`} events, after ${ruled.writes} writes.`);
  push('moments', `Killed once, at each of ${moments.shipped.length} moments in turn: as shipped the job loses events at ${losing} of them, and with the rule at ${moments.ruled.filter((count) => count > 0).length === 0 ? 'none' : moments.ruled.filter((count) => count > 0).length}. As shipped only a kill between two batches is harmless.`);
  push('practice', `Practice variation: a list as the sink, which can only be appended to. There a repeat is a second copy: ${practice.shipped} events in the list for ${events.length} in the stream. An append that skips an id it already has keeps ${practice.answer}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion each action of a run moves in ACT seconds from the moment the picture at rest takes it in: a write glides
// from the stream down into the store, and a save glides the place to where it now stands. A moment of a kill and a
// cell of the list come in ACT seconds each.
export const ACT = 0.3;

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
  const count = (result, run) => (result.runs[run] ? result.runs[run].actions.length : 0);
  // The rings, each around a box or a run of boxes, 2 px out: red on the events that the place as shipped is past but
  // that its killed run never wrote, as the kill comes; white on the events that the killed run of the rule wrote past
  // its place, which its next run writes again, as the kill comes; white on each moment at which a kill as shipped
  // loses nothing, as it comes; and amber on each second copy in the list of the practice, as it comes.
  const [rings, ring] = ringsFor(beat.kind, local);
  const ids = trace.events.map(([key]) => key);
  const span = (from, to, y) => ({ box: [cellX(from, trace.size) - 2, y - 2, cellX(to - 1, trace.size) + CELL.wide - cellX(from, trace.size) + 4, CELL.high + 4] });
  const cut = (result) => {
    const done = after(result, result.runs[0].actions.length, 0), written = ids.filter((key) => done.times.has(key));
    return { next: written.length === 0 ? 0 : ids.indexOf(written[written.length - 1]) + 1, place: done.place };
  };
  if (trace.shipped.runs[0].killed) { const { next, place } = cut(trace.shipped); if (next < place) ring(span(next, place, ROWS.shipped), RED, 'shipped', 3.5); }
  if (trace.ruled.runs[0].killed) { const { next, place } = cut(trace.ruled); if (place < next) ring(span(place, next, ROWS.ruled), INK, 'rule', 3.5); }
  trace.moments.shipped.forEach((lost_, i, all) => { if (lost_ === 0) ring({ box: [MOMENTS.left + i * MOMENTS.step - 2, MOMENTS.top - 2, MOMENTS.side + 4, MOMENTS.side + 4] }, INK, 'moments', 0.4 + 2.4 * i / all.length); });
  trace.practice.list.forEach((key, p, all) => { if (all.indexOf(key) !== p) ring({ box: [LIST.left + p * LIST.step - 2, LIST.top - 2, LIST.wide + 4, LIST.high + 4] }, AMBER, 'practice', 0.4 + 2.2 * p / all.length); });
  // How far the motion of each action of a job has come: those of its first run, and then those of its second.
  const acts = (result, kind, from, over, again, from2, over2) => [...result.runs[0].actions.map((act, k, all) => state(kind, from + over * k / all.length, ACT)),
    ...(result.runs[1] ? result.runs[1].actions.map((act, k, all) => state(again, from2 + over2 * k / all.length, ACT)) : [])];
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The stream, and both lanes with their empty stores.
    stream: state('start', 0.3, 0.6),
    // What shipped: the actions of its first run that are done, the kill, the actions of its second run, and then
    // the events that were lost.
    shippedFirst: Math.ceil(state('shipped', 0.4, 2.8) * count(trace.shipped, 0)),
    shippedKill: state('shipped', 3.4, 0.5),
    shippedSecond: Math.ceil(state('again', 0.6, 2.6) * count(trace.shipped, 1)),
    shippedLost: state('again', 3.4, 0.5),
    shippedLine: state('again', 3.9, 0.5),
    // The rule: the same four.
    ruleFirst: Math.ceil(state('rule', 0.4, 2.8) * count(trace.ruled, 0)),
    ruleKill: state('rule', 3.4, 0.5),
    ruleSecond: Math.ceil(state('repeat', 0.6, 2.8) * count(trace.ruled, 1)),
    ruleLine: state('repeat', 3.8, 0.5),
    // A kill at every moment: the moments that are drawn, and then the count.
    moments: Math.ceil(state('moments', 0.4, 2.4) * trace.moments.shipped.length),
    momentsNote: state('moments', 3.0, 0.5),
    // The practice variation: the events of the list that are drawn, and then its result.
    practiceCells: Math.ceil(state('practice', 0.4, 2.2) * trace.practice.list.length),
    practiceLine: state('practice', 3.0, 0.5),
    motion: { rings, shipped: acts(trace.shipped, 'shipped', 0.4, 2.8, 'again', 0.6, 2.6), ruled: acts(trace.ruled, 'rule', 0.4, 2.8, 'repeat', 0.6, 2.8),
      moments: trace.moments.shipped.map((lost_, i, all) => state('moments', 0.4 + 2.4 * i / all.length, ACT)),
      cells: trace.practice.list.map((key, p, all) => state('practice', 0.4 + 2.2 * p / all.length, ACT)) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Three rows of boxes, one box for every event and a wider gap between two batches: the stream, the store as
// shipped, and the store with the rule. Under them a row of small squares for the moments of a kill, and the list
// of the practice variation.
export const X_NOTE = 28, CELL = { left: 132, wide: 38, step: 42, between: 12, high: 22 };
export const ROWS = { stream: 76, shipped: 132, ruled: 214 }, MOMENTS = { left: 132, top: 292, side: 12, step: 16 }, LIST = { left: 132, top: 340, wide: 26, step: 28, high: 18 };
export const cellX = (place, size) => CELL.left + place * CELL.step + Math.floor(place / size) * CELL.between;
// The place between two events: in the middle of the gap before the event at that place, or after the last one.
export const placeX = (place, size, count) => (place >= count ? cellX(count - 1, size) + CELL.wide + 6 : cellX(place, size) - (place > 0 && place % size === 0 ? (CELL.between + CELL.step - CELL.wide) / 2 : (CELL.step - CELL.wide) / 2));

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, fromX, fromY, toX, toY, color, width) {
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function box(ctx, x, y, wide, high, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, wide - 1, high - 1);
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
  const { trace } = scene;
  const { size, killedAfter, events, shipped, ruled, moments, practice } = trace;
  const ids = events.map(([key]) => key);
  label_(ctx, 'a job reads a stream, writes to a store, and saves its place: which comes first?', X_NOTE, 30, INK, 13);
  label_(ctx, 'a box is an event; a filled box is in the store; the short line under a row is the place that is saved', X_NOTE, 50, DIM);

  // The stream: every event with its id.
  if (scene.stream > 0) {
    say(scene.stream, 'the stream', X_NOTE, ROWS.stream + 15, DIM);
    say(scene.stream, 'as shipped', X_NOTE, ROWS.shipped + 15, RED);
    say(scene.stream, 'the rule', X_NOTE, ROWS.ruled + 15, GREEN);
    // In motion the rows rise into place as they fade in.
    const rise = up(scene.stream);
    ctx.globalAlpha = scene.stream;
    ids.forEach((key, place) => {
      box(ctx, cellX(place, size), ROWS.stream + rise, CELL.wide, CELL.high, DIM);
      box(ctx, cellX(place, size), ROWS.shipped + rise, CELL.wide, CELL.high, TRACK);
      box(ctx, cellX(place, size), ROWS.ruled + rise, CELL.wide, CELL.high, TRACK);
    });
    ctx.globalAlpha = 1;
    ids.forEach((key, place) => say(scene.stream, key, cellX(place, size) + CELL.wide / 2, ROWS.stream + 15, DIM, 10.5, 'center'));
  }

  // One lane: the store after the actions that are done, the place that is saved, where the first run was killed,
  // and at the end the events that were never written. In motion an event that is written glides down from the stream
  // into the store as it fades in (written again, a copy of it glides down onto it, and its count rises in); the place
  // glides from where the save before it stood, and comes in with the first action; the kill grows down; and an event
  // that was lost rises in.
  const lane = (result, y, first, second, kill, lostOn, color, moving) => {
    if (scene.stream <= 0) return;
    const now = after(result, first, second);
    const done = [...result.runs[0].actions.slice(0, first).map((act, k) => [act, got(moving, k)]),
      ...(result.runs[1] ? result.runs[1].actions.slice(0, second).map((act, k) => [act, got(moving, result.runs[0].actions.length + k)]) : [])];
    const stored = (x, top, alpha, key) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = TRACK;
      ctx.fillRect(x, top, CELL.wide, CELL.high);
      label_(ctx, key, x + CELL.wide / 2, top + 15, INK, 10.5, 'center');
      ctx.globalAlpha = 1;
    };
    ids.forEach((key, place) => {
      const times = now.times.get(key) || 0;
      const x = cellX(place, size);
      if (times > 0) {
        const p = done.filter(([[kind, value]]) => kind === 'write' && value === key).at(-1)[1], dropY = ROWS.stream + (y - ROWS.stream) * ease(p);
        if (times > 1 || p >= 1) stored(x, y, 1, key);
        if (times > 1) say(m ? p : 1, `${times} times`, x + CELL.wide / 2, y - 5, INK, 9, 'center');
        if (p < 1) stored(x, dropY, p, key);
      } else if (lostOn > 0 && result.lost.includes(key)) {
        ctx.globalAlpha = lostOn;
        box(ctx, x, y + up(lostOn), CELL.wide, CELL.high, RED);
        ctx.globalAlpha = 1;
        say(lostOn, key, x + CELL.wide / 2, y + 15, RED, 10.5, 'center');
      }
    });
    if (first > 0 || second > 0) {
      const saves = done.filter(([[kind]]) => kind === 'place'), last = saves[saves.length - 1], shown = got(moving, 0);
      const to = placeX(now.place, size, ids.length), fromX = placeX(saves.length > 1 ? saves[saves.length - 2][0][1] : 0, size, ids.length);
      const x = m && last && last[1] < 1 ? fromX + (to - fromX) * ease(last[1]) : to;
      ctx.globalAlpha = m ? shown : 1;
      line(ctx, x, y + CELL.high + 3, x, y + CELL.high + 13, color, 2);
      ctx.globalAlpha = 1;
      say(m ? shown : 1, `place ${now.place}`, x, y + CELL.high + 26, color, 10.5, 'center');
    }
    if (kill > 0 && result.runs[0].killed) {
      const done = after(result, result.runs[0].actions.length, 0);
      const written = ids.filter((key) => done.times.has(key));
      const next = written.length === 0 ? 0 : ids.indexOf(written[written.length - 1]) + 1;
      const x = placeX(next, size, ids.length);
      ctx.globalAlpha = kill;
      line(ctx, x, y - 6, x, m ? y - 6 + (CELL.high + 8) * ease(kill) : y + CELL.high + 2, RED, 2);
      ctx.globalAlpha = 1;
      say(kill, `killed after ${several(killedAfter, 'action', 'actions')}`, x, y - 22, RED, 10.5, 'center');
    }
  };
  lane(shipped, ROWS.shipped, scene.shippedFirst, scene.shippedSecond, scene.shippedKill, scene.shippedLost, RED, m?.shipped);
  lane(ruled, ROWS.ruled, scene.ruleFirst, scene.ruleSecond, scene.ruleKill, 0, GREEN, m?.ruled);

  // A kill at every moment: a small square for each, red where the job as shipped loses events, and green where
  // the job of the rule loses none. In motion the squares of a moment grow from their middle, and the words rise in
  // with the first.
  if (scene.moments > 0) {
    const first = got(m?.moments, 0);
    say(first, 'killed once, after each number of actions:', X_NOTE, MOMENTS.top - 8, DIM);
    moments.shipped.slice(0, scene.moments).forEach((count, moment) => {
      const side = MOMENTS.side * (m ? ease(m.moments[moment]) : 1), inset = (MOMENTS.side - side) / 2, x = MOMENTS.left + moment * MOMENTS.step;
      ctx.fillStyle = count > 0 ? RED : TRACK;
      ctx.fillRect(x + inset, MOMENTS.top + inset, side, side);
      ctx.fillStyle = moments.ruled[moment] > 0 ? RED : GREEN;
      ctx.fillRect(x + inset, MOMENTS.top + MOMENTS.step + inset, side, side);
    });
    say(first, 'as shipped', X_NOTE, MOMENTS.top + 10, RED);
    say(first, 'the rule', X_NOTE, MOMENTS.top + MOMENTS.step + 10, GREEN);
  }
  const noteX = MOMENTS.left + moments.shipped.length * MOMENTS.step + 12;
  say(scene.momentsNote, `events are lost at ${moments.shipped.filter((count) => count > 0).length} of ${moments.shipped.length} moments`, noteX, MOMENTS.top + 10, RED);
  say(scene.momentsNote, `events are lost at ${moments.ruled.filter((count) => count > 0).length === 0 ? 'none' : moments.ruled.filter((count) => count > 0).length}`, noteX, MOMENTS.top + MOMENTS.step + 10, GREEN);

  // The practice variation: the list as the job of the rule fills it, with a second copy in amber. In motion each
  // cell rises into place as it fades in, and the words with the first.
  if (scene.practiceCells > 0) {
    say(got(m?.cells, 0), 'a list', X_NOTE, LIST.top + 13, AMBER);
    practice.list.slice(0, scene.practiceCells).forEach((key, place) => {
      const second = practice.list.indexOf(key) !== place, come = got(m?.cells, place), lift = up(come);
      ctx.globalAlpha = come;
      box(ctx, LIST.left + place * LIST.step, LIST.top + lift, LIST.wide, LIST.high, second ? AMBER : TRACK);
      label_(ctx, key, LIST.left + place * LIST.step + LIST.wide / 2, LIST.top + 13 + lift, second ? AMBER : DIM, 9, 'center');
      ctx.globalAlpha = 1;
    });
  }

  const twice = [...after(ruled, 9999, 9999).times].filter(([, times]) => times > 1).map(([key]) => key);
  say(scene.shippedLine, `as shipped: ${shipped.stored.length} of ${events.length} events are in the store, ${shipped.lost.length === 0 ? 'and none is lost' : `${listed(shipped.lost)} ${shipped.lost.length === 1 ? 'is' : 'are'} lost`}, and the place says ${shipped.place}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${ruled.stored.length} of ${events.length} events are in the store, after ${ruled.writes} writes${twice.length === 0 ? '' : `: ${listed(twice)} ${twice.length === 1 ? 'was' : 'were'} written twice, under ${twice.length === 1 ? 'its' : 'their'} own ${twice.length === 1 ? 'key' : 'keys'}`}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: in a list a repeat is a second copy, ${practice.shipped} events for ${events.length}; an append that skips a known id keeps ${practice.answer}`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = TRACK;
  ctx.fillRect(29, 441, 16, 11);
  label_(ctx, 'an event in the store', 52, 451);
  box(ctx, 210, 441, 16, 11, RED);
  label_(ctx, 'an event that was lost', 233, 451);
  line(ctx, 404, 441, 404, 452, INK, 2);
  label_(ctx, 'the place that is saved', 413, 451);
  line(ctx, 590, 441, 590, 452, RED, 2);
  label_(ctx, 'a kill', 599, 451);
  box(ctx, 662, 441, 16, 11, AMBER);
  label_(ctx, 'practice: a second copy', 685, 451);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
