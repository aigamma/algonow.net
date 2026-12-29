// The lesson's animation, without a DOM: the same differing, right_as_shipped,
// wrong_at_least, wavering, told, wrong, and hidden as solution.py (and both
// versions of at_least_wrong of the practice variation), run on the same
// labels (python/fixtures/askings.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// Two lists of labels for the same tickets, walked together: lists of two lengths are refused, as zip with
// strict=True refuses them.
function together(lists) {
  if (lists.some((list) => list.length !== lists[0].length)) throw new Error('the lists are of different lengths');
  return lists.length ? lists[0].map((label, place) => lists.map((list) => list[place])) : [];
}
// differing: how many tickets got two different labels.
export const differing = (first, second) => together([first, second]).filter(([one, two]) => one !== two).length;
// A share of nothing: Python stops with an error where it would divide by zero, and so does this port.
function over(count, of) {
  if (of === 0) throw new Error('division by zero');
  return count / of;
}
// What shipped: the share of tickets with the same label twice, read as the share of labels that are right.
export const rightAsShipped = (first, second) => over(first.length - differing(first, second), first.length);
// The rule: the share of all labels of both askings that is wrong at the least.
export const wrongAtLeast = (first, second) => over(differing(first, second), first.length + second.length);
// wavering: the pairs of labels that one ticket got, each with its number of tickets, the most frequent pair
// first and pairs with as many tickets by name.
export function wavering(first, second) {
  const counts = new Map();
  for (const [one, two] of together([first, second])) {
    if (one !== two) {
      const pair = one < two ? [one, two] : [two, one];
      const key = JSON.stringify(pair);
      counts.set(key, [pair, (counts.has(key) ? counts.get(key)[1] : 0) + 1]);
    }
  }
  const byName = (one, two) => (one < two ? -1 : (one > two ? 1 : 0));
  return [...counts.values()].sort((one, two) => two[1] - one[1] || byName(one[0][0], two[0][0]) || byName(one[0][1], two[0][1]));
}
// told: pairs of labels and their counts as one line of text.
export const told = (pairs) => pairs.map(([[one, two], count]) => `${one} and ${two} (${count})`).join(', ');
// wrong: how many labels are not the one that was written by hand. hidden: how many tickets got the same label
// twice, and a wrong one.
export const wrong = (labels, byHand) => together([labels, byHand]).filter(([label, right]) => label !== right).length;
export const hidden = (first, second, byHand) => together([first, second, byHand]).filter(([one, two, right]) => one === two && one !== right).length;
// at_least_wrong of the practice variation: as the file ships the tickets for which the first two askings differ;
// in the answer all labels of a ticket but the most frequent one, for any number of askings.
export function atLeastWrong(askings, how) {
  if (how === 'shipped') return differing(askings[0], askings[1]);
  return together(askings).reduce((count, labels) => count + labels.length - Math.max(...labels.map((label) => labels.filter((other) => other === label).length)), 0);
}

export function buildTrace(data) {
  const { first, second, byHand, third } = data;
  const practice = (how) => ({ count: atLeastWrong([first, second, third], how), two: atLeastWrong([first, second], how) });
  return { tickets: first.length, first, second, byHand, differing: differing(first, second), shipped: rightAsShipped(first, second), floor: wrongAtLeast(first, second), pairs: wavering(first, second),
    wrong: { first: wrong(first, byHand), second: wrong(second, byHand), hidden: hidden(first, second, byHand) }, practice: { third, shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The two askings, what shipped makes of them, the floor of the rule,
// the pairs, the labels by hand, where the wrong labels are, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.4, rule: 4.4, pairs: 4.2, hand: 4.4, hidden: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Is or are, after a count.
export const are = (count) => (count === 1 ? 'is' : 'are');
// A count of a whole as a percentage with one decimal.
export const percent = (count, of) => `${(100 * count / of).toFixed(1)}%`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, practice } = trace;
  const same = tickets - trace.differing, labels = 2 * tickets, bad = trace.wrong.first + trace.wrong.second;
  push('start', `Orbit distills a ticket classifier from a teacher that does not always give the same answer. Before the labels of a whole run are bought, the teacher is asked twice about ${several(tickets, 'ticket', 'tickets')}.`);
  push('shipped', `As shipped, a label that comes twice is taken for right. ${several(same, 'ticket has', 'tickets have')} the same label twice, of ${tickets}, so the plan says that ${percent(same, tickets)} of the labels are right.`);
  push('rule', trace.differing
    ? `With the rule the tickets that differ are counted: ${trace.differing}. Two labels that differ hold at least one wrong label, so at least ${trace.differing} of the ${labels} labels ${are(trace.differing)} wrong: ${percent(trace.differing, labels)} or more.`
    : 'With the rule the tickets that differ are counted. Here no ticket differs, so the floor is nothing: two askings say that no label has to be wrong, and no more.');
  push('pairs', trace.differing
    ? `The pairs say where the teacher wavers: ${told(trace.pairs)}. ${same ? `About the ${several(same, 'ticket', 'tickets')} with the same label twice, two askings say nothing.` : 'Here no ticket got the same label twice.'}`
    : `No pair of labels is there to name. About the ${several(same, 'ticket', 'tickets')} with the same label twice, two askings say nothing.`);
  push('hand', `Then a support lead labels the tickets by hand: ${bad} of the ${labels} labels ${are(bad)} wrong, ${percent(bad, labels)}. ${bad > trace.differing ? 'The floor held, and the truth is above it.' : 'The floor held, and here it is the truth.'}`);
  push('hidden', trace.wrong.hidden
    ? `${2 * trace.wrong.hidden} of the ${bad} wrong labels are in ${several(trace.wrong.hidden, 'ticket', 'tickets')} that got the same label twice. There the teacher is wrong in the same way each time, which no second asking shows.`
    : (bad
      ? 'Here no ticket got the same wrong label twice: every wrong label is in a ticket that differs. Only the labels by hand could show that.'
      : 'Here no label is wrong by hand. Two askings could not show that: they would look the same if a label were wrong twice.'));
  push('practice', `Practice variation: a third asking. For any number of askings, all labels of a ticket but the most frequent one are wrong: at least ${practice.answer.count} of ${3 * tickets}, where the first two askings alone give ${practice.shipped.count}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a cell or a label drops into place (at full strength); px a ring closes in from
const LAND = 0.35, GROW = 0.3, RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption. No more tickets are
// drawn than the picture has columns for. `motion` holds how far each part has come into its place and the rings;
// a scene without it is drawn at rest, which is how every step ends.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const columns = Math.min(trace.tickets, GRID.most);
  // A column, a mark, or a label by hand comes in when its count first reaches it, and then comes into place.
  const cameAt = (from, duration, place) => from + duration * place / columns;
  const into = (kind, from, duration, place, length) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, cameAt(from, duration, place), length) : 0));
  const places = Array.from({ length: columns }, (_, place) => place);
  const twice = (place) => trace.first[place] === trace.second[place];
  // A ring closes on a box `at` seconds into the step and fades from `goneAt`. As shipped: the share the plan has. The
  // rule: each ticket that differs, as its mark grows. The pairs: the tickets of each pair, in the order of the line.
  // By hand: the share by hand. Where the wrong labels are: each ticket with the same wrong label twice.
  const rings = [];
  const ring = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  if (beat.kind === 'shipped') ring(shareBox(0, trace.differing, trace.tickets), COLOR.red, 3.2, 3.7);
  if (beat.kind === 'rule') places.filter((place) => !twice(place)).forEach((place) => ring(columnBox(place), COLOR.green, cameAt(0.4, 1.4, place) + GROW, cameAt(0.4, 1.4, place) + GROW + 0.6));
  if (beat.kind === 'pairs') trace.pairs.slice(0, PAIRS).forEach(([pair], k) => places.filter((place) => !twice(place) && pair.includes(trace.first[place]) && pair.includes(trace.second[place]))
    .forEach((place) => ring(cellsBox(place), COLOR.green, 1.2 + k * 0.8, 1.9 + k * 0.8)));
  if (beat.kind === 'hand') ring(shareBox(2, trace.wrong.first + trace.wrong.second, 2 * trace.tickets), COLOR.ink, 3.4, 3.9);
  if (beat.kind === 'hidden') places.filter((place) => twice(place) && trace.first[place] !== trace.byHand[place])
    .forEach((place, k) => ring(wholeBox(place), COLOR.red, 1.2 + k * 0.3, 2.0 + k * 0.3));
  const bars = [state('shipped', 2.6, 0.5), state('rule', 2.2, 0.5), state('hand', 2.8, 0.5)];
  const lines = [state('shipped', 3.2, 0.5), state('rule', 3.0, 0.5), state('practice', 2.6, 0.5)];
  const motion = { rings, bars, lines,
    columns: places.map((place) => into('start', 0.4, 2.6, place, LAND)),
    marks: places.map((place) => (twice(place) ? into('shipped', 0.4, 2.0, place, GROW) : into('rule', 0.4, 1.4, place, GROW))),
    byHand: places.map((place) => into('hand', 0.4, 2.2, place, LAND)),
    pairs: state('pairs', 0.5, 0.5), hidden: state('hidden', 0.5, 0.5), practice: state('practice', 0.4, 0.5) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // The two askings, column by column.
    asked: Math.ceil(state('start', 0.4, 2.6) * columns),
    // As shipped: a mark under every column with the same label twice, from the left, and then the bar.
    same: Math.ceil(state('shipped', 0.4, 2.0) * columns),
    shippedBar: state('shipped', 2.6, 0.5),
    shippedLine: state('shipped', 3.2, 0.5),
    // The rule: a mark under every column that differs, and then the bar.
    differ: Math.ceil(state('rule', 0.4, 1.4) * columns),
    ruleBar: state('rule', 2.2, 0.5),
    ruleLine: state('rule', 3.0, 0.5),
    // The pairs between which the teacher wavers.
    pairs: state('pairs', 0.5, 0.5),
    // The labels by hand, column by column, and then the bar.
    byHand: Math.ceil(state('hand', 0.4, 2.2) * columns),
    handBar: state('hand', 2.8, 0.5),
    // Where the wrong labels are.
    hidden: state('hidden', 0.5, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', READ = '#1b2334';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const COLOR = { ink: INK, green: GREEN, red: RED };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A column for each ticket, with its number at the top: the label of the first asking, the label of the second,
// a mark under the two, and the label by hand. Under the columns stand the pairs, where the wrong labels are, and
// three bars on one scale: the share of the labels that is wrong as the plan has it, at the least, and by hand.
export const X_NOTE = 28;
export const GRID = { left: 132, pitch: 37, wide: 33, high: 18, up: 13, most: 20 };
export const Y = { number: 80, first: 100, second: 124, mark: 136, byHand: 164, pairs: 196, hidden: 216, share: 248, bars: 270 };
export const BARS = { value: 250, left: 300, pitch: 22, high: 10, up: 9, full: 560 };
// The line of the pairs names no more pairs than this.
export const PAIRS = 3;
export const xOfTicket = (place) => GRID.left + place * GRID.pitch;
// What a cell says of a label: its first three letters.
export const short = (label) => label.slice(0, 3);
// The boxes the rings close on, with a margin that stays in the gap to the next column: a ticket's number, its two
// cells and its mark; its two cells; all of it down to the label by hand; a share with its name, value and bar.
export const columnBox = (place) => [xOfTicket(place) - 2, Y.number - 11, GRID.wide + 4, Y.mark + 7 - (Y.number - 11)];
export const cellsBox = (place) => [xOfTicket(place) - 2, Y.first - GRID.up - 2, GRID.wide + 4, Y.second - Y.first + GRID.high + 4];
export const wholeBox = (place) => [xOfTicket(place) - 2, Y.number - 11, GRID.wide + 4, Y.byHand + 4 - (Y.number - 11)];
export const shareBox = (place, count, of) => [X_NOTE - 4, Y.bars + place * BARS.pitch - BARS.up - 4, BARS.left + Math.round(BARS.full * count / of) + 4 - (X_NOTE - 4), BARS.high + 8];
const away = (value) => DROP * (1 - ease(value));
// How far a part has come into its place: a scene without motion is at rest.
const REST = { columns: [], marks: [], byHand: [], bars: [], lines: [], pairs: 1, hidden: 1, practice: 1, rings: [] };
const got = (list, place) => (list[place] === undefined ? 1 : list[place]);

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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const m = scene.motion || REST;
  const { tickets, first, second, byHand, practice } = trace;
  const same = tickets - trace.differing, labels = 2 * tickets, bad = trace.wrong.first + trace.wrong.second;
  const more = tickets > GRID.most ? ` (the first ${GRID.most} of ${tickets} tickets)` : '';
  label_(ctx, `${several(tickets, 'ticket', 'tickets')} asked twice: ${same} called right as shipped, at least ${trace.differing} of ${labels} labels wrong, ${bad} wrong by hand`, X_NOTE, 30, INK, 13);
  label_(ctx, `a column for each ticket: the label of the first asking, of the second, and the label by hand${more}`, X_NOTE, 50, DIM);

  // A row of labels: a cell for each ticket, dark where the label by hand is there and says that it is wrong. A column
  // drops into place as it comes in.
  const row = (list, upTo, y, checked) => list.slice(0, upTo).forEach((label, place) => {
    const off = place < checked && label !== byHand[place];
    const lift = away(got(m.columns, place));
    bar(xOfTicket(place), y - GRID.up - lift, GRID.wide, GRID.high, off ? READ : TRACK);
    label_(ctx, short(label), xOfTicket(place) + GRID.wide / 2, y - lift, off ? DIM : INK, 10.5, 'center');
  });
  if (scene.asked > 0) {
    label_(ctx, 'first asking', X_NOTE, Y.first, DIM);
    label_(ctx, 'second asking', X_NOTE, Y.second, DIM);
  }
  first.slice(0, scene.asked).forEach((label, place) => label_(ctx, String(place + 1), xOfTicket(place) + GRID.wide / 2, Y.number - away(got(m.columns, place)), DIM, 10.5, 'center'));
  row(first, scene.asked, Y.first, scene.byHand);
  row(second, scene.asked, Y.second, scene.byHand);
  // The marks under the two askings: red where the same label came twice, which shipped as right, and green where
  // two labels differ, of which the rule says that one is wrong at the least. The rule comes to a column after
  // what shipped has. A mark grows out from its middle.
  for (let place = 0; place < scene.same; place += 1) {
    const grow = ease(got(m.marks, place));
    if (first[place] === second[place] ? place < scene.same : place < scene.differ) bar(xOfTicket(place) + GRID.wide * (1 - grow) / 2, Y.mark, GRID.wide * grow, 4, first[place] === second[place] ? RED : GREEN);
  }
  if (scene.byHand > 0) label_(ctx, 'by hand', X_NOTE, Y.byHand, DIM);
  byHand.slice(0, scene.byHand).forEach((label, place) => label_(ctx, short(label), xOfTicket(place) + GRID.wide / 2, Y.byHand - away(got(m.byHand, place)), INK, 10.5, 'center'));
  // The pairs, and where the wrong labels are.
  if (scene.pairs > 0) {
    const rest = trace.pairs.length > PAIRS ? `, and ${several(trace.pairs.length - PAIRS, 'pair', 'pairs')} more` : '';
    label_(ctx, trace.differing ? `the teacher wavers between ${told(trace.pairs.slice(0, PAIRS))}${rest}` : 'no ticket got two labels, so there is no pair to name', X_NOTE, Y.pairs - away(m.pairs), GREEN);
  }
  if (scene.hidden > 0) label_(ctx, `by hand: ${several(bad, 'wrong label', 'wrong labels')}, ${2 * trace.wrong.hidden} of them in tickets with the same label twice`, X_NOTE, Y.hidden - away(m.hidden), INK);

  // Three bars on one scale: the dark track is every label, and the bar the share of them that is wrong. A bar grows
  // from the left as its name and value drop in.
  const share = (there, place, name, count, of, color) => {
    if (there <= 0) return;
    const grow = got(m.bars, place);
    const y = Y.bars + place * BARS.pitch;
    label_(ctx, name, X_NOTE, y - away(grow), color);
    label_(ctx, percent(count, of), BARS.value, y - away(grow), color);
    bar(BARS.left, y - BARS.up, BARS.full, BARS.high, READ);
    bar(BARS.left, y - BARS.up, Math.round(BARS.full * count / of) * (grow === 1 ? 1 : ease(grow)), BARS.high, color);
  };
  if (scene.shippedBar > 0) label_(ctx, 'the share of the labels that are wrong', X_NOTE, Y.share - away(got(m.bars, 0)), DIM);
  share(scene.shippedBar, 0, 'as the plan has it', trace.differing, tickets, RED);
  share(scene.ruleBar, 1, 'at the least, by the rule', trace.differing, labels, GREEN);
  share(scene.handBar, 2, 'by hand', bad, labels, INK);

  // The practice variation.
  say(scene.practice, 'practice: a third asking, and a floor for any number of askings', X_NOTE, 364 - away(m.practice), AMBER);

  say(scene.shippedLine, `as shipped: the same label twice for ${same} of ${several(tickets, 'ticket', 'tickets')}, read as ${percent(same, tickets)} of the labels right`, X_NOTE, 386 + away(got(m.lines, 0)), RED);   // each result rises in
  say(scene.ruleLine, `with the rule: ${several(trace.differing, 'ticket differs', 'tickets differ')}, so at least ${trace.differing} of the ${labels} labels ${are(trace.differing)} wrong: ${percent(trace.differing, labels)} or more`, X_NOTE, 404 + away(got(m.lines, 1)), GREEN);
  say(scene.practiceLine, `practice: with three askings at least ${practice.answer.count} of the ${3 * tickets} labels ${are(practice.answer.count)} wrong; the first two alone give ${practice.shipped.count}`, X_NOTE, 422 + away(got(m.lines, 2)), AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'a label', 52, 451);
  bar(118, 442, 16, 10, READ);
  label_(ctx, 'wrong by hand', 141, 451);
  bar(252, 445, 18, 4, RED);
  label_(ctx, 'taken for right as shipped', 277, 451);
  bar(478, 445, 18, 4, GREEN);
  label_(ctx, 'one of the two is wrong at least', 503, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last: each closes in on its box from CLOSE_IN px out, then fades once it has made its point.
  ctx.lineWidth = 1.5;
  for (const item of m.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
