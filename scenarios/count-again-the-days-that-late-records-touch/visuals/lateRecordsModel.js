// The lesson's animation, without a DOM: the same arrived_by, count,
// night_as_shipped, night_by_adding, night_by_the_rule, and run as
// solution.py (and the night_job and run of the practice answer), run on the
// same tickets (python/fixtures/tickets.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// arrived_by: the store at the end of a night, the tickets that have arrived.
export const arrivedBy = (tickets, night) => tickets.filter((ticket) => ticket[2] <= night);

// count: how many tickets of a day are in the store.
export const count = (store, day) => store.filter((ticket) => ticket[1] === day).length;

// night_as_shipped: the day that has just ended is counted, once.
export function nightAsShipped(totals, store, last, night) {
  totals.set(night, count(store, night));
  return [night];
}

// night_by_adding: every ticket that arrived since the last run adds one to the total of its day.
export function nightByAdding(totals, store, last, night) {
  const days = new Set();
  for (const [, written, arrived] of store) {
    if (last < arrived && arrived <= night) {
      totals.set(written, (totals.get(written) ?? 0) + 1);
      days.add(written);
    }
  }
  return [...days].sort((one, other) => one - other);
}

// night_by_the_rule: every day that is touched by a ticket that arrived since the last run is counted again, and
// its total is written over.
export function nightByTheRule(totals, store, last, night) {
  const touched = new Set();
  for (const [, written, arrived] of store) if (last < arrived && arrived <= night) touched.add(written);
  const days = [...touched].sort((one, other) => one - other);
  for (const day of days) totals.set(day, count(store, day));
  return days;
}

// night_job of the practice answer: the day that has just ended and the days before it are counted again.
export const lookingBack = (back) => (totals, store, last, night) => {
  const counted = [];
  for (let day = Math.max(1, night - back); day <= night; day += 1) {
    totals.set(day, count(store, day));
    counted.push(day);
  }
  return counted;
};

// run: the job on each of the given nights, on the store of that night; it remembers the last night it ran.
export function run(tickets, nights, job) {
  const totals = new Map();
  const work = [];
  let last = 0;
  for (const night of nights) {
    work.push(job(totals, arrivedBy(tickets, night), last, night));
    last = night;
  }
  return { totals, work };
}

const sum = (totals) => [...totals.values()].reduce((total, value) => total + value, 0);

export function buildTrace(data) {
  const { tickets, nights } = data;
  const days = [...new Set(tickets.map((ticket) => ticket[1]))].sort((one, other) => one - other);
  const way = (job) => {
    const totals = new Map();
    const seen = [];
    let last = 0;
    for (const night of nights) {
      const counted = job(totals, arrivedBy(tickets, night), last, night);
      seen.push({ night, counted, totals: days.map((day) => totals.get(day) ?? null) });
      last = night;
    }
    return { nights: seen, inTotal: days.reduce((total, day) => total + (totals.get(day) ?? 0), 0), counts: seen.reduce((total, one) => total + one.counted.length, 0) };
  };
  const again = nights[Math.max(0, nights.length - 2)];
  const againRuled = new Map(run(tickets, nights, nightByTheRule).totals), againAdded = new Map(run(tickets, nights, nightByAdding).totals);
  nightByTheRule(againRuled, tickets, again - 1, again);
  nightByAdding(againAdded, tickets, again - 1, again);
  const without = nights.filter((night) => night !== again);
  const back = data.practice.back;
  const looked = run(tickets, nights, lookingBack(back));
  const late = tickets.filter((ticket) => ticket[2] > ticket[1]);
  return { days, nights, tickets, truth: days.map((day) => count(tickets, day)),
    shipped: way(nightAsShipped), adding: way(nightByAdding), rule: way(nightByTheRule),
    late: late.map((ticket) => ticket[0]), lateSources: [...new Set(late.map((ticket) => ticket[3]))].sort(),
    again: { night: again, adding: sum(againAdded), rule: sum(againRuled) },
    skipped: { night: again, shippedHasDay: run(tickets, without, nightAsShipped).totals.has(again), rule: sum(run(tickets, without, nightByTheRule).totals) },
    practice: { back, totals: days.map((day) => looked.totals.get(day) ?? null), inTotal: days.reduce((total, day) => total + (looked.totals.get(day) ?? 0), 0), counts: looked.work.reduce((total, counted) => total + counted.length, 0),
      missed: tickets.filter((ticket) => ticket[2] - ticket[1] > back).map((ticket) => ticket[0]) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the nights of the
// job as shipped, the tickets that are in no total, what a night of the rule
// asks, the other nights of the rule, a night that runs twice or not at all,
// and the practice variation.
const DURATION = { start: 4.2, shipped: 4.6, why: 4.2, asks: 4.4, rule: 4.6, again: 4.4, practice: 4.2 };
// Some days in words: day 3, or days 1, 4.
export const named = (days) => (days.length === 1 ? `day ${days[0]}` : `days ${days.join(', ')}`);
export const daysLong = (days) => (days === 1 ? '1 day' : `${days} days`);
export const several = (count_, one, many) => (count_ === 1 ? `1 ${one}` : `${count_} ${many}`);
// Where the late tickets come from, when they all come from one place.
export const fromOne = (trace) => (trace.lateSources.length === 1 ? `the ${trace.lateSources[0]} app` : null);
// The first night of the rule that goes back to an earlier day: its place among the nights, how many tickets
// arrived for it, the earliest day it went back to, and the total of that day before and after.
export function example(trace) {
  const place = trace.rule.nights.findIndex((one) => one.counted.some((day) => day < one.night));
  if (place < 0) return null;
  const one = trace.rule.nights[place];
  const since = place > 0 ? trace.rule.nights[place - 1].night : 0;
  const day = one.counted[0];
  const at = trace.days.indexOf(day);
  return { place, night: one.night, counted: one.counted, arrivals: trace.tickets.filter((ticket) => since < ticket[2] && ticket[2] <= one.night).length, day,
    before: place > 0 ? trace.rule.nights[place - 1].totals[at] : null, after: one.totals[at] };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, practice, again, skipped } = trace;
  const all = trace.tickets.length;
  const late = trace.late.length;
  const latest = trace.tickets.reduce((most, ticket) => Math.max(most, ticket[2] - ticket[1]), 0);
  const source = fromOne(trace);
  const shown = example(trace);
  const missing = all - shipped.inTotal;
  push('start', `A square is a ticket. Its row is the day it was written, and its column is the night it arrived. ${all - late} of the ${all} tickets arrived on the day they were written. ${late === 0 ? 'None came later.' : `${late} came later, the latest ${daysLong(latest)} later.`}`);
  push('shipped', 'As shipped, each night counts the day that has just ended, once, and never looks at it again. So a ticket that arrives after the night of its day is never counted.');
  push('why', missing === 0 ? `After ${trace.nights.length} nights all ${all} tickets are in a total: here no ticket came late.` : `After ${trace.nights.length} nights, ${shipped.inTotal} of ${all} tickets are in a total. The ${missing} that are not are the late ones${source ? `, and they are all from ${source}: the totals are short of exactly those tickets` : ''}.`);
  push('asks', shown ? `With the rule, a night asks what arrived since the last run. On night ${shown.night} that is ${several(shown.arrivals, 'ticket', 'tickets')}, of ${named(shown.counted)}. So ${shown.counted.length === 1 ? 'that day is' : 'those days are'} counted again, and the total of day ${shown.day} is written over: ${shown.after} where it was ${shown.before}.`
    : 'With the rule, a night asks what arrived since the last run. Here every ticket arrives on its own day, so every night counts that day alone.');
  push('rule', `So every night counts the days that its arrivals touch, however far back they lie. After ${trace.nights.length} nights ${rule.inTotal === all ? `all ${all}` : `${rule.inTotal} of ${all}`} tickets are in a total, with ${rule.counts} counts of a day where the job as shipped made ${shipped.counts}.`);
  push('again', `Night ${again.night} run a second time, after a failure: by adding, its arrivals are counted twice, and the totals hold ${again.adding} tickets. Counted again and written over, they still hold ${again.rule}. And when night ${again.night} does not run at all, the next night asks what arrived since the last run: ${skipped.rule} of ${all}.`);
  push('practice', `Practice variation: a store that does not keep the day of arrival. Every night counts the last ${daysLong(practice.back)} again. That takes ${practice.counts} counts of a day, and it misses ${practice.missed.length === 0 ? 'nothing here' : `${practice.missed.join(', ')}, which came more than ${daysLong(practice.back)} late`}: ${practice.inTotal} of ${all} tickets are in a total.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion what a night writes comes in COME seconds, from the moment the picture at rest takes it in.
export const COME = 0.4;

// Where each ticket stands in a grid: its row, the place of its day; its column, the first night on which the job
// can see it (-1 when it arrives after the last night); and its place among the tickets of that day in that column.
export function placesOf(trace) {
  const places = new Map(), cells = new Map();
  for (const [name, written, arrived] of trace.tickets) {
    const column = trace.nights.findIndex((night) => night >= arrived), key = `${written}/${column}`;
    places.set(name, { row: trace.days.indexOf(written), column, within: cells.get(key) ?? 0 });
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  return places;
}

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
  const nights = trace.nights.length;
  const shown = example(trace);
  // The nights of the rule that the step "asks" shows: up to the first night that goes back to an earlier day.
  const first = Math.min(nights, shown ? shown.place + 1 : 2);
  // In motion: the moment each night runs, as the picture at rest takes it in (the nights as shipped one after another
  // in their step; the nights of the rule up to that night, then the rest), and from it how far what the night writes
  // has come.
  const shippedAt = (place) => ['shipped', 0.5 + 3.2 * place / nights];
  const ruleAt = (place) => (place < first ? ['asks', 0.6 + 1.6 * place / first] : ['rule', 0.4 + 2.6 * (place - first) / (nights - first)]);
  const come = (at) => trace.nights.map((night, place) => state(...at(place), COME));
  // The rings, each around the square of a ticket or around a total: white on each late ticket in both grids, in
  // turn, as the tickets come; red on each ticket in the column of a night that is not its own day, as that night as
  // shipped runs and passes over it, and green on the same ticket as the same night of the rule counts it; and red on
  // each total as shipped that is short, as it turns red.
  const [rings, ring] = ringsFor(beat.kind, local);
  const places = placesOf(trace);
  const around = (left, name) => { const { row, column, within } = places.get(name), { x, y } = squareAt(left, row, column, within); return { box: [x - 3, y - 3, SQUARE + 6, SQUARE + 6] }; };
  const late = trace.tickets.filter(([name, written, arrived]) => arrived > written && places.get(name).column >= 0);
  late.forEach(([name], k) => { for (const left of [X_SHIPPED, X_RULE]) ring(around(left, name), INK, 'start', 1.4 + 2 * k / late.length); });
  for (const [name, written] of trace.tickets) {
    const { column } = places.get(name);
    if (column < 0 || trace.nights[column] === written) continue;
    ring(around(X_SHIPPED, name), RED, ...shippedAt(column));
    ring(around(X_RULE, name), GREEN, ...ruleAt(column));
  }
  (trace.shipped.nights.at(-1)?.totals ?? []).forEach((total, place) => {
    if (total !== null && total < trace.truth[place]) ring({ box: [X_SHIPPED + X_TOTAL - 4, rowY(place) - 8, `${total} of ${trace.truth[place]}`.length * 6.3 + 8, 16] }, RED, 'why', 0.5);
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The two grids with their tickets, not yet counted.
    grid: state('start', 0.4, 0.6),
    // How many nights of the job as shipped have run, and then the marks on the tickets that are in no total.
    shippedNights: Math.ceil(state('shipped', 0.5, 3.2) * nights),
    lost: state('why', 0.5, 0.6),
    shippedLine: state('why', 2.2, 0.5),
    // How many nights of the rule have run: first up to the night that the caption explains, then the rest.
    ruleNights: Math.ceil(state('asks', 0.6, 1.6) * first) + Math.ceil(state('rule', 0.4, 2.6) * (nights - first)),
    ruleLine: state('rule', 3.4, 0.5),
    // The notes about a night that runs twice, and about a night that does not run.
    againNote: state('again', 0.5, 0.5),
    skippedNote: state('again', 2.2, 0.5),
    // The practice variation: a mark on the tickets that a look back misses, and its result line.
    practiceMark: state('practice', 0.5, 0.6),
    practiceLine: state('practice', 1.4, 0.5),
    motion: { rings, shipped: come(shippedAt), rule: come(ruleAt) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two grids side by side: a row for each day, a column for each night, and a square for each ticket.
export const X_NOTE = 28, X_SHIPPED = 28, X_RULE = 462, HEAD = 72, NIGHTS_Y = 94, ROW_TOP = 114, ROW_GAP = 24, COL_LEFT = 62, COL_WIDE = 44, SQUARE = 10, SQUARE_STEP = 14, X_TOTAL = 300;
export const LIST_TOP = 222, LIST_STEP = 14, NOTE_AGAIN = 306, NOTE_SKIPPED = 322, NOTE_PRACTICE = 342;
export const rowY = (place) => ROW_TOP + place * ROW_GAP;
export const colX = (place) => COL_LEFT + place * COL_WIDE;
// Where the square of a ticket stands in a grid, by the places of its day and of its night and by its place among
// the tickets of that cell.
export const squareAt = (left, dayPlace, nightPlace, within) => ({ x: left + colX(nightPlace) + 6 + within * SQUARE_STEP, y: rowY(dayPlace) - SQUARE / 2 });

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
  // In motion a part rises into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { days, nights, tickets, truth, shipped, rule, practice, again, skipped } = trace;
  const all = tickets.length;
  label_(ctx, 'a job that runs every night: count again the days that late tickets touch', X_NOTE, 30, INK, 13);
  label_(ctx, 'a square is a ticket: its row is the day it was written, its column the night it arrived', X_NOTE, 50, DIM);

  const places = placesOf(trace);

  // One grid: its head, the nights over the columns, a row for each day with its tickets, the total of each day
  // after the nights that have run, and under it what each of those nights counted. In motion the grid rises in as
  // it fades in, and what a night writes comes as it runs (`come`, a progress for each night): a ticket that it
  // counts fills from its middle, and the line of the night, and each total that it changes, rise in.
  const grid = (left, head, color, way, ran, counted, come) => {
    if (scene.grid <= 0) return;
    const lift = up(scene.grid);
    ctx.globalAlpha = scene.grid;
    label_(ctx, head, left, HEAD + lift, color);
    label_(ctx, 'night', left, NIGHTS_Y + lift, DIM);
    label_(ctx, 'total', left + X_TOTAL, NIGHTS_Y + lift, DIM);
    nights.forEach((night, place) => label_(ctx, String(night), left + colX(place) + COL_WIDE / 2, NIGHTS_Y + lift, place < ran ? INK : DIM, 10.5, 'center'));
    ctx.strokeStyle = TRACK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + COL_LEFT, NIGHTS_Y + 6.5 + lift);
    ctx.lineTo(left + colX(nights.length), NIGHTS_Y + 6.5 + lift);
    ctx.stroke();
    days.forEach((day, place) => label_(ctx, `day ${day}`, left, rowY(place) + 4 + lift, DIM));
    for (const ticket of tickets) {
      const { row, column, within } = places.get(ticket[0]);
      if (column < 0) continue;
      const square = squareAt(left, row, column, within), x = square.x, y = square.y + lift;
      const filled = counted(ticket) ? ease(got(come, column)) : 0;
      if (filled >= 1) {
        ctx.fillStyle = color === RED ? INK : color;
        ctx.fillRect(x, y, SQUARE, SQUARE);
      } else {
        // Once every night as shipped has run, a ticket that is still not counted is in no total.
        const lost = color === RED && scene.lost > 0;
        ctx.strokeStyle = lost ? RED : DIM;
        ctx.lineWidth = lost ? 1.5 : 1;
        ctx.strokeRect(x + 0.5, y + 0.5, SQUARE - 1, SQUARE - 1);
        if (filled > 0) {
          const side = SQUARE * filled;
          ctx.fillStyle = color === RED ? INK : color;
          ctx.fillRect(x + (SQUARE - side) / 2, y + (SQUARE - side) / 2, side, side);
        }
      }
    }
    ctx.globalAlpha = 1;
    if (ran === 0) return;
    const now = way.nights[ran - 1].totals;
    // Text that comes with the night at `place`: drawn at its strength and lifted by what is left.
    const written = (place, draw) => {
      const alpha = got(come, place);
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      draw(up(alpha));
      ctx.globalAlpha = 1;
    };
    days.forEach((day, place) => {
      if (now[place] === null) return;
      const short = now[place] < truth[place];
      // The night that wrote the total that stands: the first of the nights since which it has not changed.
      let since = ran - 1;
      while (since > 0 && way.nights[since - 1].totals[place] === now[place]) since -= 1;
      written(since, (rise) => label_(ctx, `${now[place]} of ${truth[place]}`, left + X_TOTAL, rowY(place) + 4 + rise, short ? (color === RED && scene.lost > 0 ? RED : INK) : (color === RED ? DIM : GREEN)));
    });
    way.nights.slice(0, ran).forEach((one, place) => written(place, (rise) => label_(ctx, `night ${one.night} counts ${named(one.counted)}`, left + COL_LEFT, LIST_TOP + place * LIST_STEP + rise, DIM)));
  };
  const ranShipped = new Set(nights.slice(0, scene.shippedNights));
  const lastRule = scene.ruleNights > 0 ? nights[scene.ruleNights - 1] : 0;
  grid(X_SHIPPED, 'as shipped: each day is counted once, on its own night', RED, shipped, scene.shippedNights, (ticket) => ticket[2] === ticket[1] && ranShipped.has(ticket[1]), m?.shipped);
  grid(X_RULE, 'with the rule: a day that arrivals touch is counted again', GREEN, rule, scene.ruleNights, (ticket) => ticket[2] <= lastRule, m?.rule);

  // The practice variation: a frame around every ticket that a look back of so many days misses. In motion it closes
  // in on its ticket from CLOSE_IN px out as it fades in.
  if (scene.practiceMark > 0) {
    ctx.globalAlpha = scene.practiceMark;
    const out = m ? CLOSE_IN * (1 - ease(scene.practiceMark)) : 0;
    for (const [name] of tickets) {
      const { row, column, within } = places.get(name);
      if (!practice.missed.includes(name) || column < 0) continue;
      const { x, y } = squareAt(X_RULE, row, column, within);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 3 - out, y - 3 - out, SQUARE + 6 + 2 * out, SQUARE + 6 + 2 * out);
    }
    ctx.globalAlpha = 1;
  }

  say(scene.againNote, `night ${again.night} run a second time: by adding, ${again.adding} tickets are in the totals; counted again and written over, still ${again.rule}`, X_NOTE, NOTE_AGAIN, INK);
  say(scene.skippedNote, `night ${skipped.night} not run at all: as shipped day ${skipped.night} ${skipped.shippedHasDay ? 'still has a total' : 'has no total'}; with the rule the next night makes up for it: ${skipped.rule} of ${all}`, X_NOTE, NOTE_SKIPPED, INK);
  say(scene.practiceMark, practice.missed.length === 0 ? `a look back of ${daysLong(practice.back)} misses no ticket here` : `a look back of ${daysLong(practice.back)} misses ${practice.missed.join(', ')}: more than ${daysLong(practice.back)} late`, X_NOTE, NOTE_PRACTICE, AMBER);

  const missing = all - shipped.inTotal;
  const source = fromOne(trace);
  say(scene.shippedLine, missing === 0 ? `as shipped: all ${all} tickets are in a total, since none came late` : `as shipped: ${shipped.inTotal} of ${all} tickets are in a total; the ${missing} that are not ${source ? `are all from ${source}` : 'are the late ones'}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${rule.inTotal} of ${all} tickets are in a total, with ${rule.counts} counts of a day where the job as shipped made ${shipped.counts}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: counting the last ${daysLong(practice.back)} again every night, ${practice.inTotal} of ${all} are in a total, with ${practice.counts} counts of a day`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = INK;
  ctx.fillRect(28, 442, SQUARE, SQUARE);
  label_(ctx, 'counted as shipped', 46, 451);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(190.5, 442.5, SQUARE - 1, SQUARE - 1);
  label_(ctx, 'in no total', 208, 451);
  ctx.fillStyle = GREEN;
  ctx.fillRect(310, 442, SQUARE, SQUARE);
  label_(ctx, 'counted with the rule', 328, 451);
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(496.5, 442.5, SQUARE - 1, SQUARE - 1);
  label_(ctx, 'not yet counted', 514, 451);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(640.5, 442.5, SQUARE - 1, SQUARE - 1);
  label_(ctx, 'practice: missed by a look back', 658, 451);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
