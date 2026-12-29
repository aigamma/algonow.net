// The lesson's animation, without a DOM: the same least_of_all,
// two_at_random, less_busy, as_shipped, by_the_rule, and loads as
// solution.py (and both versions of less_busy of the practice variation),
// run on the same report and burst with the numbers that the seeded
// generator of the lesson gives (python/fixtures/burst.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// least_of_all: what shipped. The first replica with the fewest requests in the report.
export function leastOfAll(report) {
  let best = null;
  for (const name of Object.keys(report)) if (best === null || report[name] < report[best]) best = name;
  return best;
}
// two_at_random: two different replicas, from two numbers of the generator. A replica that is alone is picked twice.
export function twoAtRandom(names, next) {
  const first = names[Math.floor(next() * names.length)];
  const others = names.filter((name) => name !== first);
  if (others.length === 0) return [first, first];
  return [first, others[Math.floor(next() * others.length)]];
}
// less_busy: the rule. Of two replicas the one with fewer requests in the report; the first one wins a tie.
export const lessBusy = (report, first, second) => (report[second] < report[first] ? second : first);
// as_shipped: the replica that each request of a burst is sent to.
export const asShipped = (report, burst) => Array.from({ length: burst }, () => leastOfAll(report));
// by_the_rule: the two replicas drawn for each request, and the replica it is sent to.
export function byTheRule(report, burst, next) {
  const names = Object.keys(report).sort();
  const drawn = [], sends = [];
  for (let count = 0; count < burst; count += 1) {
    const [first, second] = twoAtRandom(names, next);
    drawn.push([first, second]);
    sends.push(lessBusy(report, first, second));
  }
  return { drawn, sends };
}
// loads: the requests that each replica holds once the sends are added to the report.
export function loads(report, sends) {
  const held = { ...report };
  for (const name of sends) held[name] += 1;
  return held;
}
// told: a report as one line of text.
export const told = (held) => Object.keys(held).sort().map((name) => `${name} ${held[name]}`).join(', ');
// by_the_rule of the practice variation: the balancer counts its sends; as the file ships less_busy does not look
// at them, and in the answer a replica counts for the report and for what was sent since.
export function practiceRule(report, burst, next, how) {
  const names = Object.keys(report).sort();
  const sent = Object.fromEntries(names.map((name) => [name, 0]));
  const sends = [];
  for (let count = 0; count < burst; count += 1) {
    const [first, second] = twoAtRandom(names, next);
    const more = (name) => report[name] + (how === 'answer' ? sent[name] : 0);
    const target = more(second) < more(first) ? second : first;
    sent[target] += 1;
    sends.push(target);
  }
  return sends;
}
// The numbers of the fixture, one after another, and from the first again when they run out.
export const generator = (draws) => { let at = 0; return () => { at += 1; return draws[(at - 1) % draws.length]; }; };
const busiestOf = (held) => Math.max(...Object.values(held));

export function buildTrace(data) {
  const { report, burst, draws } = data;
  const shipped = asShipped(report, burst);
  const rule = byTheRule(report, burst, generator(draws));
  const practice = (how) => { const sends = practiceRule(report, burst, generator(draws), how); return { sends, loads: loads(report, sends), busiest: busiestOf(loads(report, sends)) }; };
  return { report, burst, shipped: { sends: shipped, loads: loads(report, shipped), busiest: busiestOf(loads(report, shipped)) },
    rule: { drawn: rule.drawn, sends: rule.sends, loads: loads(report, rule.sends), busiest: busiestOf(loads(report, rule.sends)) },
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The report, the burst as shipped, what it leaves, the burst with
// the rule, what that leaves, what the rule does not mend, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.4, herd: 4.2, rule: 4.4, result: 4.4, old: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Names of which none did a thing: one, one or another, or a list with or before the last.
export const either = (names) => (names.length < 3 ? names.join(' or ') : `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`);
// The replicas that got no request of a burst.
export const idle = (trace, sends) => Object.keys(trace.report).sort().filter((name) => !sends.includes(name));

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { report, burst, shipped, rule, practice } = trace;
  const names = Object.keys(report).sort();
  const target = leastOfAll(report);
  const got = rule.sends.filter((name) => name === target).length;
  const none = idle(trace, rule.sends);
  const first = rule.drawn.slice(0, 2).map((pair, place) => `${pair[0]} or ${pair[1]} to ${rule.sends[place]}`);
  push('start', `Orbit's balancers share one report of the loads, written every few seconds. It says: ${told(report)}. Then ${several(burst, 'request comes', 'requests come')} in before the next report.`);
  push('shipped', burst
    ? `As shipped, a request goes to the replica that the report calls the least busy. The report does not change, so ${burst === 1 ? 'the request goes' : `all ${burst} go`} to ${target}.`
    : 'As shipped, a request goes to the replica that the report calls the least busy. Here no request comes in.');
  push('herd', `After the burst ${target} holds ${several(shipped.loads[target], 'request', 'requests')}${names.length > 2 ? ', and the others hold what the report said' : (names.length === 2 ? ', and the other holds what the report said' : '')}. The busiest replica holds ${shipped.busiest}.`);
  push('rule', names.length === 1
    ? `With the rule, two replicas are picked at random for each request. Here ${target} is alone, so there is nothing to pick.`
    : `With the rule, two replicas are picked at random for each request, and it goes to the one that the report calls the less busy${first.length ? `: ${first.join(', ')}${rule.drawn.length > 2 ? ', and so on' : ''}` : ''}.`);
  push('result', `${burst && got === burst ? `Here every request drew ${target}, so it gets all of them again` : `Now ${target} gets ${got} of the ${several(burst, 'request', 'requests')}`}. The busiest replica holds ${rule.busiest}.`);
  push('old', `The report is as old as it was, and the rule does not make it true.${none.length ? ` No request went to ${either(none)}.` : ''} ${burst && got === burst
    ? 'With these draws the rule did not spread the burst.' : 'What the rule does is to keep one replica from getting everything.'}`);
  push('practice', `Practice variation: a balancer knows what it has sent since the report. Count that on top of the report: then the busiest replica holds ${practice.answer.busiest}, where it held ${practice.shipped.busiest}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a column of the report comes in COME seconds, and a request of a burst falls into its place from ABOVE px
// higher in FALL seconds, each from the moment the picture at rest takes it in.
export const COME = 0.4, FALL = 0.3, ABOVE = 36;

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
  const columns = Math.min(Object.keys(trace.report).length, STACK.most);
  // The rings, each around a column from the top of its stack (or of its count) to its name, or around a box: red on
  // the replica that the report calls the least busy, as shipped, as the line of the herd comes; green on it with the
  // rule, as the line of the rule comes; white on each replica that the rule sends nothing to, with its count, in turn;
  // and amber on each request that the balancer of the practice sends to another replica, in turn.
  const [rings, ring] = ringsFor(beat.kind, local);
  const names = Object.keys(trace.report).sort().slice(0, STACK.most), target = leastOfAll(trace.report);
  const column = (half, name, count, counted) => { const top = yOfBox(Math.min(count, STACK.tall) - 1) - (counted ? 18 : 0); return { box: [xOfColumn(half, names.indexOf(name)) - 2, top - 2, STACK.wide + 4, STACK.base - top + 22] }; };
  if (names.includes(target)) {
    ring(column(HALF.shipped, target, trace.shipped.loads[target], false), RED, 'herd', 1.2);
    ring(column(HALF.rule, target, trace.rule.loads[target], false), GREEN, 'result', 1.2);
  }
  const none = idle(trace, trace.rule.sends).filter((name) => names.includes(name));
  none.forEach((name, k) => ring(column(HALF.rule, name, trace.rule.loads[name], true), INK, 'old', 1.4 + k / none.length));
  const { sends } = trace.rule, placeOf = (k) => trace.report[sends[k]] + sends.slice(0, k).filter((name) => name === sends[k]).length;
  const elsewhere = sends.map((to, k) => k).filter((k) => trace.practice.answer.sends[k] !== sends[k] && names.includes(sends[k]) && placeOf(k) < STACK.tall);
  elsewhere.forEach((k, j) => ring({ box: [xOfColumn(HALF.rule, names.indexOf(sends[k])) - 2, yOfBox(placeOf(k)) - 2, STACK.wide + 4, STACK.high + 4] }, AMBER, 'practice', 1 + 1.5 * j / elsewhere.length));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The columns of the report come in one after another, in both halves.
    report: Math.ceil(state('start', 0.4, 1.8) * columns),
    // The requests of the burst as shipped, one after another.
    shipped: Math.ceil(state('shipped', 0.4, 2.8) * trace.burst),
    shippedLine: state('herd', 0.5, 0.5),
    // The requests of the burst with the rule, one after another, each with the two replicas drawn for it.
    ruled: Math.ceil(state('rule', 0.4, 3.2) * trace.burst),
    ruleLine: state('result', 0.5, 0.5),
    // The number of requests over every column.
    counts: state('old', 0.5, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far each column of the report has come, and how far each request of a burst has fallen.
    motion: { rings, columns: names.map((name, k) => state('start', 0.4 + 1.8 * k / columns, COME)),
      shipped: trace.shipped.sends.map((name, k) => state('shipped', 0.4 + 2.8 * k / trace.burst, FALL)),
      ruled: trace.rule.sends.map((name, k) => state('rule', 0.4 + 3.2 * k / trace.burst, FALL)) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two halves with a column for each replica: as shipped on the left, with the rule on the right. A column is a
// stack of boxes on a line: gray for a request of the report, and with a number for a request of the burst. The
// name of a replica stands under its column, and a bar under the two that were drawn for the latest request.
export const X_NOTE = 28;
export const HALF = { shipped: 42, rule: 482, head: 76, line: 338 };
export const STACK = { pitch: 92, wide: 64, base: 300, high: 16, step: 18, most: 4, tall: 9, name: 316, mark: 321 };
export const xOfColumn = (half, column) => half + column * STACK.pitch;
export const yOfBox = (place) => STACK.base - (place + 1) * STACK.step;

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
  // In motion a text rises into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { report, burst, shipped, rule, practice } = trace;
  const every = Object.keys(report).sort();
  const names = every.slice(0, STACK.most);
  const target = leastOfAll(report);
  label_(ctx, `${several(burst, 'request', 'requests')} and a report that is old: the busiest replica holds ${shipped.busiest} as shipped, and ${rule.busiest} with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, `a column for each replica: a gray box is a request of the report, and a box with a number one of the burst${every.length > STACK.most ? ` (${STACK.most} of ${every.length} replicas)` : ''}`, X_NOTE, 50, DIM);

  // One half: the columns of the report that have come in, and on them the first requests of a burst. In motion a
  // column comes in as its line grows from its left and its boxes and its name rise in; a request falls into its place
  // as it fades in; and the counts rise in.
  const half = (x, sends, upTo, color, falls) => {
    names.slice(0, scene.report).forEach((name, column) => {
      const left = xOfColumn(x, column), come = got(m?.columns, column), lift = up(come);
      bar(left, STACK.base, m ? STACK.wide * ease(come) : STACK.wide, 1, DIM);
      ctx.globalAlpha = come;
      label_(ctx, name, left + STACK.wide / 2, STACK.name + lift, INK, 10.5, 'center');
      const boxes = [];
      for (let count = 0; count < report[name]; count += 1) boxes.push(0);
      sends.slice(0, upTo).forEach((to, place) => { if (to === name) boxes.push(place + 1); });
      boxes.slice(0, STACK.tall).forEach((number, place) => {
        const fall = number ? got(falls, number - 1) : 1, y = yOfBox(place) + lift - (m ? ABOVE * (1 - ease(fall)) : 0);
        ctx.globalAlpha = come * fall;
        bar(left, y, STACK.wide, STACK.high, number ? color : TRACK);
        if (number) label_(ctx, String(number), left + STACK.wide / 2, y + 12, BG, 10.5, 'center');
      });
      ctx.globalAlpha = come;
      if (boxes.length > STACK.tall) label_(ctx, `+${boxes.length - STACK.tall}`, left + STACK.wide + 3, yOfBox(STACK.tall - 1) + 12 + lift, DIM, 9);
      ctx.globalAlpha = 1;
      if (scene.counts > 0) say(m ? scene.counts : 1, String(boxes.length), left + STACK.wide / 2, yOfBox(Math.min(boxes.length, STACK.tall) - 1) - 6, INK, 10.5, 'center');
    });
  };
  if (scene.report > 0) {
    say(got(m?.columns, 0), 'as shipped', HALF.shipped, HALF.head, INK);
    say(got(m?.columns, 0), 'with the rule', HALF.rule, HALF.head, INK);
  }
  half(HALF.shipped, shipped.sends, scene.shipped, RED, m?.shipped);
  half(HALF.rule, rule.sends, scene.ruled, GREEN, m?.ruled);

  // As shipped: where every request goes. With the rule: the two replicas drawn for the latest request.
  if (scene.shipped > 0) label_(ctx, `request ${scene.shipped}: the least busy of the report, ${target}`, HALF.shipped, HALF.line, DIM);
  if (scene.ruled > 0) {
    const [first, second] = rule.drawn[scene.ruled - 1];
    label_(ctx, first === second ? `request ${scene.ruled}: ${first}, which is alone` : `request ${scene.ruled}: ${first} or ${second}, to ${rule.sends[scene.ruled - 1]}`, HALF.rule, HALF.line, DIM);
    // In motion the two marks glide from the two replicas drawn for the request before to the two drawn for this one;
    // for the first request they grow from their middle.
    const move = m ? ease(m.ruled[scene.ruled - 1]) : 1, before = scene.ruled > 1 ? rule.drawn[scene.ruled - 2] : [];
    [first, second].forEach((name, k) => {
      if (!names.includes(name)) return;
      const to = xOfColumn(HALF.rule, names.indexOf(name)), from = names.includes(before[k]) ? xOfColumn(HALF.rule, names.indexOf(before[k])) : null;
      if (from === null) bar(to + STACK.wide * (1 - move) / 2, STACK.mark, STACK.wide * move, 3, INK);
      else bar(from + (to - from) * move, STACK.mark, STACK.wide, 3, INK);
    });
  }

  // The practice variation.
  say(scene.practice, 'practice: count what the balancer has sent since the report on top of the report', X_NOTE, 364, AMBER);

  const gets = rule.sends.filter((name) => name === target).length;
  say(scene.shippedLine, `as shipped: ${several(burst, 'request goes', 'requests go')} to ${target}; the busiest replica holds ${shipped.busiest}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${target} gets ${gets} of the ${several(burst, 'request', 'requests')}; the busiest replica holds ${rule.busiest}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: with the sends of the balancer counted, the busiest replica holds ${practice.answer.busiest}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'held by the report', 52, 451);
  bar(200, 442, 16, 10, RED);
  label_(ctx, 'sent as shipped', 223, 451);
  bar(350, 442, 16, 10, GREEN);
  label_(ctx, 'sent by the rule', 373, 451);
  bar(508, 446, 24, 3, INK);
  label_(ctx, 'the two that were drawn', 540, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
