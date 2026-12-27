// The lesson's animation, without a DOM: the same handle, as_shipped,
// by_the_rule, and supervise as solution.py (and the answer of the practice
// variation), run on the same ten tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An amount of the lesson is a number when it is digits with at most one point.
const isNumber = (text) => /^\d+(\.\d+)?$/.test(text.trim());

// handle: the work on one ticket, its amount as a number. Three faults are played: a write that times out, a
// ticket that kills the process, and an amount that is no number. An error is thrown with the name that the
// Python error has.
export function handle(ticket, blips, kills) {
  const [name, amount] = ticket;
  if ((blips[name] || 0) > 0) { blips[name] -= 1; throw new Error('TimeoutError'); }
  if (kills.includes(name)) throw new Error('MemoryError');
  if (!isNumber(amount)) throw new Error('ValueError');
  return Number(amount);
}
// The work of the practice variation: while the store of rows is down, it fails for every ticket.
export function handleDown(ticket, world) {
  if (world.down > 0) { world.down -= 1; throw new Error('ConnectionError'); }
  if (!isNumber(ticket[1])) throw new Error('ValueError');
  return Number(ticket[1]);
}

// as_shipped: one run, from the saved place on. A fault ends the run, and the place stays where it is.
export function asShipped(tickets, store, work) {
  let place = store.place;
  while (place < tickets.length) {
    store.rows[tickets[place][0]] = work(tickets[place]);
    place += 1;
    store.place = place;
  }
}
// by_the_rule: one run. A try is counted in the store before the work; a ticket that has its tries is set aside.
export function byTheRule(tickets, store, work, limit) {
  let place = store.place;
  while (place < tickets.length) {
    const name = tickets[place][0], tries = store.tries[name] || 0;
    if (tries >= limit) store.aside[name] = tries;
    else { store.tries[name] = tries + 1; store.rows[name] = work(tickets[place]); }
    place += 1;
    store.place = place;
  }
}
// The answer of the practice variation: a try that ends because the store cannot be reached is not counted.
export function byTheAnswer(tickets, store, work, limit) {
  let place = store.place;
  while (place < tickets.length) {
    const name = tickets[place][0], tries = store.tries[name] || 0;
    if (tries >= limit) store.aside[name] = tries;
    else {
      store.tries[name] = tries + 1;
      try { store.rows[name] = work(tickets[place]); } catch (problem) {
        if (problem.message === 'ConnectionError') store.tries[name] = tries;
        throw problem;
      }
    }
    place += 1;
    store.place = place;
  }
}
// supervise: start a run again after every crash, at most `most` times. The store, and for every run where it
// began, where it ended, and how.
export function supervise(run, tickets, work, most, limit) {
  const store = { place: 0, rows: {}, tries: {}, aside: {} }, log = [];
  while (store.place < tickets.length && log.length < most) {
    const began = store.place;
    let how = 'no crash';
    try { run(tickets, store, work, limit); } catch (problem) { how = `crashed: ${problem.message}`; }
    log.push([began, store.place, how]);
  }
  return [store, log];
}

export function buildTrace(data) {
  const { limit, most, tickets, practice } = data;
  const side = ([store, log]) => ({ runs: log, place: store.place, rows: Object.keys(store.rows), tries: store.tries, aside: store.aside });
  const played = (run) => { const blips = { ...data.blips }; return side(supervise(run, tickets, (ticket) => handle(ticket, blips, data.kills), most, limit)); };
  const down = (run) => { const world = { down: practice.down }; return side(supervise(run, practice.tickets, (ticket) => handleDown(ticket, world), practice.most, limit)); };
  return { limit, most, tickets, shipped: played(asShipped), ruled: played(byTheRule), practice: { tickets: practice.tickets, down: practice.down, shipped: down(byTheRule), answer: down(byTheAnswer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The stream, the first runs as shipped, the runs that all die at one
// ticket, the count of the rule, the ticket that is set aside, the rest of the stream, and the practice variation.
const DURATION = { start: 4.0, shipped: 4.4, stuck: 4.2, count: 4.6, aside: 4.2, rest: 4.4, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const listed = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
export const at = (tickets, place) => (place === tickets.length ? 'the end' : tickets[place][0]);
export const kindOf = (how) => (how === 'no crash' ? null : how.slice('crashed: '.length));
// One run in words.
export const told = (tickets, number, [began, ended, how]) => `run ${number} begins at ${at(tickets, began)} and ${how === 'no crash' ? `gets to ${at(tickets, ended)}` : `dies at ${at(tickets, ended)}: ${kindOf(how)}`}`;
// The parts of the two logs that the picture shows step by step. As shipped: the runs before the place stops
// moving. With the rule: the runs before the first one that sets a ticket aside, and that run itself.
export function parts(trace) {
  const { tickets, shipped, ruled } = trace;
  const stuck = shipped.place < tickets.length ? shipped.runs.findIndex(([began, ended]) => began === shipped.place && ended === shipped.place) : -1;
  const first = ruled.runs.findIndex(([began, ended]) => tickets.slice(began, ended).some(([name]) => name in ruled.aside));
  const names = Object.keys(ruled.aside);
  return { stuck, moving: stuck < 0 ? shipped.runs.length : stuck, first, counted: first < 0 ? ruled.runs.length : first, names,
    full: tickets.map(([name]) => name).filter((name) => (ruled.tries[name] || 0) >= trace.limit && !ruled.rows.includes(name)),
    again: tickets.map(([name]) => name).filter((name) => ruled.rows.includes(name) && ruled.tries[name] > 1),
    killed: ruled.runs.filter(([, , how]) => kindOf(how) === 'MemoryError').map(([, ended]) => at(tickets, ended)).filter((name, place, all) => all.indexOf(name) === place),
    good: (part) => Object.keys(part.aside).filter((name) => isNumber(trace.practice.tickets.find(([other]) => other === name)[1])) };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { limit, tickets, shipped, ruled, practice } = trace;
  const { stuck, moving, first, names, full, again, killed, good } = parts(trace);
  const count = tickets.length;
  push('start', `Orbit's stream: ${several(count, 'refund ticket', 'refund tickets')}. A worker writes a row for each and saves its place. When the work fails, the run ends, and a supervisor starts a new run at the saved place.`);
  push('shipped', shipped.runs.length ? `As shipped, ${shipped.runs.slice(0, Math.max(1, Math.min(moving, 2))).map((run, place) => told(tickets, place + 1, run)).join('. Then ')}.` : 'As shipped no run is started: the stream is empty.');
  push('stuck', stuck < 0
    ? `As shipped the stream gets to its end after ${several(shipped.runs.length, 'run', 'runs')}: here no ticket fails every time.`
    : `${stuck + 1 === shipped.runs.length ? `Run ${stuck + 1} begins and dies` : (stuck + 2 === shipped.runs.length ? `Runs ${stuck + 1} and ${stuck + 2} both begin and die` : `Runs ${stuck + 1} to ${shipped.runs.length} all begin and die`)} at ${at(tickets, shipped.place)}. The place never moves, and ${count - shipped.place - 1 === 0 ? 'no ticket waits' : several(count - shipped.place - 1, 'ticket waits', 'tickets wait')} behind it: ${shipped.rows.length} of ${count} written.`);
  push('count', `The rule counts a try in the store before the work begins. ${again.length === 1 ? `${again[0]} fails ${ruled.tries[again[0]] === 2 ? 'once' : `${ruled.tries[again[0]] - 1} times`} and is written on try ${ruled.tries[again[0]]}. ` : (again.length ? `${listed(again)} fail and are written on a later try. ` : '')}${full.length ? `${full[0]} fails on ${ruled.tries[full[0]] === 1 ? 'its first try' : `each of ${ruled.tries[full[0]]} tries`}, and the store holds that count.` : `No ticket fails ${several(limit, 'time', 'times')}.`}`);
  push('aside', first < 0
    ? (full.length ? `No run is left to set ${full[0]} aside: the supervisor has started ${several(ruled.runs.length, 'run', 'runs')}, as many as it may.` : `So nothing is set aside${ruled.place === count ? ', and the stream gets to its end' : ''}.`)
    : `Run ${first + 1} finds ${several(ruled.aside[names[0]], 'try', 'tries')} for ${names[0]} in the store. It sets ${names[0]} aside with its count, without another try, and goes on to the tickets behind it.`);
  push('rest', `${killed.length ? `${listed(killed)} ${killed.length === 1 ? 'kills' : 'kill'} the process. A killed run writes nothing afterwards, but its try was counted before the work. ` : ''}In the end ${names.length ? several(names.length, 'ticket is', 'tickets are') : 'no ticket is'} set aside and ${ruled.rows.length} of ${count} are written, after ${several(ruled.runs.length, 'run', 'runs')}${ruled.place === count ? ', and the place is at the end' : `, and the place is at ${at(tickets, ruled.place)}`}.`);
  const lost = good(practice.shipped), kept = good(practice.answer);
  push('practice', `Practice variation: for ${several(practice.down, 'try', 'tries')} the store of rows cannot be reached. Counted against the tickets, those tries set aside ${lost.length ? `${listed(lost)}, which ${lost.length === 1 ? 'is a good ticket' : 'are good tickets'}` : 'no good ticket'}. Not counted, they set aside ${kept.length ? listed(kept) : 'none'}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many runs of each way are shown, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { moving, first, counted } = parts(trace);
  const shippedAll = trace.shipped.runs.length, ruledAll = trace.ruled.runs.length;
  const one = first < 0 ? 0 : 1;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The tickets, one after another.
    tickets: Math.ceil(state('start', 0.3, 1.6) * trace.tickets.length),
    // The runs as shipped: first those that move the place, then those that all die at one ticket.
    shippedRuns: Math.ceil(state('shipped', 0.4, 2.6) * moving) + Math.ceil(state('stuck', 0.3, 2.2) * (shippedAll - moving)),
    shippedLine: state('stuck', 3.0, 0.5),
    // The runs of the rule: up to the first ticket that has its tries, the run that sets it aside, and the rest.
    ruledRows: state('count', 0.2, 0.4),
    ruledRuns: Math.ceil(state('count', 0.6, 3.0) * counted) + Math.ceil(state('aside', 0.6, 0.6) * one) + Math.ceil(state('rest', 0.4, 2.2) * (ruledAll - counted - one)),
    ruleLine: state('rest', 3.2, 0.5),
    // The practice variation: its tickets with the tries of the outage, and its result.
    practiceRuns: Math.ceil(state('practice', 0.4, 2.2) * trace.practice.shipped.runs.length),
    practiceLine: state('practice', 3.0, 0.5),
    finished };
}

// What a log says after its first `count` runs: the place, the tickets that were written and set aside, and for
// every ticket the kinds of the tries that failed on it.
export function after(part, tickets, count) {
  const runs = part.runs.slice(0, count), fails = {}, written = [], aside = [];
  for (const [began, ended, how] of runs) {
    for (const [name] of tickets.slice(began, ended)) (name in part.aside ? aside : written).push(name);
    if (how !== 'no crash') (fails[at(tickets, ended)] ||= []).push(kindOf(how));
  }
  return { place: runs.length ? runs[runs.length - 1][1] : 0, written, aside, fails, last: runs.length ? runs[runs.length - 1] : null };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two rows of ticket boxes, as shipped above and the rule below, each with the marks of its tries under the boxes
// and one line for the run that is shown; then one smaller row for the practice variation.
export const X_NOTE = 28, BOX = { left: 124, wide: 66, step: 76, high: 24, mark: 6, pitch: 8, across: 8 }, ROWS = { shipped: 80, ruled: 178, practice: 300 }, LINES = { shipped: 146, ruled: 244, tray: 262 };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { limit, tickets, shipped, ruled, practice } = trace;
  const count = tickets.length;
  const { good } = parts(trace);
  label_(ctx, 'one ticket fails every time: does the stream stop behind it?', X_NOTE, 30, INK, 13);
  label_(ctx, `${several(count, 'ticket', 'tickets')} in a stream, the saved place, and one run after another`, X_NOTE, 50, DIM);

  // A row of ticket boxes with the state after some runs: a bar over the ticket at the saved place, a frame for a
  // ticket that was written or set aside, and under each box a mark for every try that failed on it.
  const row = (list, y, now, shown, color, failColor) => {
    list.slice(0, shown).forEach(([name, amount], place) => {
      const x = BOX.left + place * BOX.step;
      const written = now.written.includes(name), aside = now.aside.includes(name);
      bar(x, y, BOX.wide, BOX.high, written ? color : TRACK);
      bar(x + 1, y + 1, BOX.wide - 2, BOX.high - 2, BG);
      label_(ctx, aside ? `${name} aside` : `${name} ${amount}`, x + 5, y + 16, written ? INK : DIM);
      (now.fails[name] || []).forEach((kind, which) => bar(x + (which % BOX.across) * BOX.pitch, y + BOX.high + 6 + Math.floor(which / BOX.across) * BOX.pitch, BOX.mark, BOX.mark, failColor(kind)));
    });
    if (now.place < list.length) bar(BOX.left + now.place * BOX.step, y - 4, BOX.wide, 2, INK);
  };

  // As shipped.
  if (scene.tickets > 0) {
    const now = after(shipped, tickets, scene.shippedRuns);
    label_(ctx, 'as shipped', X_NOTE, ROWS.shipped + 16, RED);
    row(tickets, ROWS.shipped, now, scene.tickets, DIM, () => RED);
    if (now.last) label_(ctx, told(tickets, scene.shippedRuns, now.last), X_NOTE, LINES.shipped, now.last[2] === 'no crash' ? DIM : RED);
  }

  // The rule.
  if (scene.ruledRows > 0) {
    const now = after(ruled, tickets, scene.ruledRuns);
    label_(ctx, 'the rule', X_NOTE, ROWS.ruled + 16, GREEN);
    row(tickets, ROWS.ruled, now, count, GREEN, () => RED);
    if (now.last) label_(ctx, told(tickets, scene.ruledRuns, now.last), X_NOTE, LINES.ruled, now.last[2] === 'no crash' ? GREEN : DIM);
    if (now.aside.length) label_(ctx, `set aside, with the count of tries: ${now.aside.map((name) => `${name} after ${ruled.aside[name]}`).join(', ')}`, X_NOTE, LINES.tray, INK);
  }

  // The practice variation: the file as shipped, which counts the tries of an outage against the tickets.
  if (scene.practiceRuns > 0) {
    const now = after(practice.shipped, practice.tickets, scene.practiceRuns);
    label_(ctx, 'practice', X_NOTE, ROWS.practice + 16, AMBER);
    row(practice.tickets, ROWS.practice, now, practice.tickets.length, DIM, (kind) => (kind === 'ConnectionError' ? AMBER : RED));
    label_(ctx, `the store of rows is down for ${several(practice.down, 'try', 'tries')}, and every try is counted`, BOX.left, ROWS.practice - 10, AMBER);
  }

  const stuck = shipped.place < count;
  say(scene.shippedLine, `as shipped: ${shipped.rows.length} of ${count} tickets written after ${several(shipped.runs.length, 'run', 'runs')}, and the place ${stuck ? `is still at ${at(tickets, shipped.place)}` : 'is at the end'}`, X_NOTE, 386, RED);
  const names = Object.keys(ruled.aside);
  say(scene.ruleLine, `with the rule: ${ruled.rows.length} of ${count} written after ${several(ruled.runs.length, 'run', 'runs')}, ${names.length ? `${names.length} set aside after ${several(limit, 'try', 'tries')}` : 'none set aside'}, and the place is at ${at(tickets, ruled.place)}`, X_NOTE, 404, GREEN);
  const lost = good(practice.shipped), kept = good(practice.answer);
  say(scene.practiceLine, `practice: the tries of an outage, counted: ${lost.length ? `${listed(lost)} set aside, though good` : 'no good ticket set aside'}; not counted: ${kept.length ? `${listed(kept)} set aside` : 'none'}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 448, 18, 2, INK);
  label_(ctx, 'the saved place', 54, 451);
  bar(190, 445, 6, 6, RED);
  label_(ctx, 'a try that failed', 203, 451);
  bar(350, 444, 18, 6, GREEN);
  label_(ctx, 'written with the rule', 375, 451);
  bar(560, 445, 6, 6, AMBER);
  label_(ctx, 'practice: a try in an outage', 573, 451);
}
