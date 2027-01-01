// The lesson's animation, without a DOM: the same chance, chances, flagged,
// each_alone and all_together as solution.py (and the in_turn of the practice
// files), run on the same input (python/fixtures/slices.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ease, away, lerp, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The ways to choose some of so many things: a whole number at every step, as math.comb gives it.
export function comb(all, some) {
  if (some > all) return 0;
  let ways = 1;
  for (let step = 1; step <= some; step += 1) ways = (ways * (all - step + 1)) / step;
  return ways;
}
// chance: how likely at least so many losses are among the questions that changed, if a loss and a win were
// equally likely.
export function chance(lost, won) {
  if (lost < 0 || won < 0) throw named('ValueError', 'a count of questions cannot be negative');
  const changed = lost + won;
  let ways = 0;
  for (let losses = lost; losses <= changed; losses += 1) ways += comb(changed, losses);
  return ways / 2 ** changed;
}
// chances: the chance of each slice beside its name, in the order of the slices.
export const chances = (slices) => slices.map(([name, lost, won]) => [name, chance(lost, won)]);
// The pairs of a name and a chance from the smallest chance on. The sort of an array keeps equal chances in the
// order they came in, as sorted does in Python.
export const inOrder = (values) => [...values].sort((one, other) => one[1] - other[1]);
// flagged: the slices whose chance is at most the bar, the smallest first.
export const flagged = (values, bar) => inOrder(values).filter((pair) => pair[1] <= bar).map((pair) => pair[0]);
// each_alone, as shipped: every slice is held to alpha by itself.
export const eachAlone = (values, alpha) => flagged(values, alpha);
// all_together, the rule: every slice is held to alpha divided by the number of slices.
export const allTogether = (values, alpha) => flagged(values, alpha / values.length);
// in_turn of the practice files. As shipped it is the rule. With the answer the slices are taken from the smallest
// chance on, each held to alpha divided by the number of slices still open, and the first over its bar ends it.
export function inTurn(values, alpha, answer = true) {
  if (!answer) return allTogether(values, alpha);
  const names = [];
  for (const [name, value] of inOrder(values)) {
    if (value > alpha / (values.length - names.length)) break;
    names.push(name);
  }
  return names;
}

// The room of the picture: two to eight slices, each with a name of nine small letters at most, once, and two
// counts that are whole numbers from 0 on with 40 changed questions at most; and an alpha of 0.01, 0.05 or 0.1.
export const ROOM = { slices: [2, 8], name: 9, changed: 40 };
export const PERCENT = [[0.01, '1%'], [0.05, '5%'], [0.1, '10%']];
const isName = (name) => typeof name === 'string' && name.length >= 1 && name.length <= ROOM.name && [...name].every((sign) => sign >= 'a' && sign <= 'z');
const isCount = (count) => Number.isInteger(count) && count >= 0;

export function buildTrace(data) {
  const { alpha, slices } = data;
  if (!PERCENT.some((pair) => pair[0] === alpha)) throw named('ValueError', 'an alpha of 0.01, 0.05 or 0.1');
  if (slices.length < ROOM.slices[0] || slices.length > ROOM.slices[1] || !slices.every(([name, lost, won]) => isName(name) && isCount(lost) && isCount(won) && lost + won <= ROOM.changed) || new Set(slices.map((slice) => slice[0])).size !== slices.length) {
    throw named('ValueError', `${ROOM.slices[0]} to ${ROOM.slices[1]} slices, each with a name of ${ROOM.name} small letters at most, once, and two counts from 0 on with ${ROOM.changed} changed questions at most`);
  }
  const values = chances(slices);
  const names = inOrder(values).map((pair) => pair[0]);
  const alone = eachAlone(values, alpha);
  const together = allTogether(values, alpha);
  const turn = inTurn(values, alpha);
  const counts = new Map(slices.map(([name, lost, won]) => [name, [lost, won]]));
  const value = new Map(values);
  return { alpha,
    slices: names.map((name) => ({ name, lost: counts.get(name)[0], won: counts.get(name)[1], chance: value.get(name), alone: alone.includes(name), together: together.includes(name) })),
    bars: { alone: alpha, together: alpha / slices.length }, flagged: { alone, together },
    practice: { shipped: inTurn(values, alpha, false), turn, bars: names.slice(0, turn.length + 1).map((name, place) => alpha / (names.length - place)), ends: turn.length < names.length ? names[turn.length] : null } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The slices, their chances, every slice by itself, why that flags
// too often, the rule, the two results, and the practice variation.
const DURATION = { slices: 4.2, chances: 4.2, each: 4.4, many: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The slices that are flagged, in words.
export const flagsSaid = (names) => (names.length === 0 ? 'no slice' : joined(names));
// The percent of an alpha.
export const percent = (alpha) => PERCENT.find((pair) => pair[0] === alpha)[1];
// A chance with four places, as Python prints it: a chance that lies just between two such numbers goes to the
// even one, so that 0.03125 is told as 0.0312.
export function four(value) {
  const scaled = value * 1e4;
  const low = Math.floor(scaled);
  return ((scaled - low === 0.5 && low % 2 === 0 ? low : Math.round(scaled)) / 1e4).toFixed(4);
}
// A bar with five places at most, and no noughts at its end.
export const five = (value) => String(Number(value.toFixed(5)));
// Of 100 releases that change nothing, how many get a flag if every check is wrong alpha of the time and the slices
// have nothing to do with each other.
export const byChance = (alpha, count) => Math.round((1 - (1 - alpha) ** count) * 100);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.slices.length;
  const { alpha } = trace;
  const first = trace.slices[0];
  const last = trace.slices[size - 1];
  const pct = percent(alpha);
  const bar = five(trace.bars.together);
  push('slices', `${size} slices of a test set. For each, the questions on which the old model and the new one differ: ${first.name} has ${first.lost} that the new model lost and ${first.won} that it won.`);
  push('chances', `If nothing had changed, a loss and a win would be equally likely. The chance of so many losses is then ${four(first.chance)} for ${first.name} and ${four(last.chance)} for ${last.name}. A longer bar is a smaller chance.`);
  push('each', `As shipped every slice is held to ${alpha} by itself: a bar that reaches the red line is flagged. That flags ${flagsSaid(trace.flagged.alone)}.`);
  push('many', `But ${size} checks at ${pct} each are ${size} chances to be wrong. If each is wrong ${pct} of the time and the slices have nothing to do with each other, at least one is wrong in ${byChance(alpha, size)} of 100 releases that change nothing.`);
  push('rule', `The rule: the ${pct} is for all ${size} checks together, so each slice is held to ${alpha} / ${size} = ${bar}, the green line. That flags ${flagsSaid(trace.flagged.together)}.`);
  push('both', `At ${alpha} each: ${trace.flagged.alone.length} of ${size} slices flagged. At ${bar} each: ${trace.flagged.together.length} of ${size}. Together the ${size} bars of ${bar} add up to ${alpha}, so at most ${pct} of the releases that change nothing get a flag.`);
  push('practice', `Practice variation: the slices are taken in turn, each held to ${alpha} over the number still open: ${alpha} / ${size}, then ${alpha} / ${size - 1}, and so on. That flags ${flagsSaid(trace.practice.turn)}${trace.practice.ends === null ? '' : `, and ${trace.practice.ends} ends it`}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A line for each slice, from the smallest chance on: its name, its counts, its chance, whether it is flagged by
// itself and with the rule, and a bar that is longer the smaller the chance is: every 135 pixels the chance is ten
// times smaller. A bar that reaches the red line is under alpha, and one that reaches the green line is under alpha
// divided by the number of slices.
export const X_NOTE = 28;
export const ROWS = { head: 74, top: 96, pitch: 24, counts: 110, chance: 222, each: 280, all: 345 };
export const SCALE = { left: 430, decade: 135, most: 432, high: 8, up: 8, marks: [1, 0.1, 0.01, 0.001], lineTop: 84, lineUnder: 6, label: 14, tickUp: 11, tickHigh: 14 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;
// How far a chance reaches: nothing for a chance of 1, 135 pixels for each time it is ten times smaller, and the
// end of the scale at most; kept to a hundredth of a pixel.
export const reach = (value) => Math.min(SCALE.most, Math.round(SCALE.decade * Math.log10(1 / value) * 100) / 100);

// The drawable state at `elapsed` seconds: how many slices are there, how far the bars have grown, how much of
// each line is drawn, how many verdicts and practice ticks are there, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.slices.length;
  const { bars, practice } = trace;
  // Rings close as a verdict comes, where the bar of a flagged slice crosses its line, 3 px around the bar and 4 px to
  // each side of the line: red as shipped and green with the rule; and amber around the tick of the slice that ends the
  // practice variation, as that tick comes.
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.slices.forEach((slice, place) => {
    const y = rowY(place) - SCALE.up - 3, at = 1.15 + (2.4 * place) / size;
    if (slice.alone) ring({ box: [SCALE.left + reach(bars.alone) - 4, y, 9, 14] }, RED, 'each', at);
    if (slice.together) ring({ box: [SCALE.left + reach(bars.together) - 4, y, 9, 14] }, GREEN, 'rule', at);
  });
  const ends = practice.turn.length;
  if (practice.ends !== null) ring({ box: [SCALE.left + reach(practice.bars[ends]) - 3, rowY(ends) - SCALE.tickUp - 3, 8, SCALE.tickHigh + 6] }, AMBER, 'practice', 0.45 + (1.5 * ends) / practice.bars.length);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('slices', 0.45, 2.4) * size),
    grown: state('chances', 0.45, 2.0),
    redLine: state('each', 0.4, 0.5),
    redMarks: Math.ceil(state('each', 1.15, 2.4) * size),
    oldResult: state('many', 0.4, 0.5),
    greenLine: state('rule', 0.4, 0.5),
    greenMarks: Math.ceil(state('rule', 1.15, 2.4) * size),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    ticks: Math.ceil(state('practice', 0.45, 1.5) * trace.practice.bars.length),
    practiceResult: state('practice', 2.6, 0.5),
    // In motion: how far the rows, the verdicts and the ticks have come, one after another, at the pace at which they
    // come at rest; how far the green line has slid out from the red one; and the rings.
    motion: { rows: state('slices', 0.45, 2.4) * size, redMarks: state('each', 1.15, 2.4) * size, slide: state('rule', 0.4, 0.7),
      greenMarks: state('rule', 1.15, 2.4) * size, ticks: state('practice', 0.45, 1.5) * practice.bars.length, rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const size = trace.slices.length;
  const { alpha } = trace;
  const pct = percent(alpha);
  const { alone, together } = trace.flagged;
  const { turn, ends, bars } = trace.practice;
  // In motion a text that comes rises DROP px into its place as it fades in, where at rest it stands whole as it comes;
  // and a text that fades in rises as it does.
  const m = scene.motion;
  const come = (p, text, x, y, color) => (m ? say(p, text, x, y + away(p), color) : label_(ctx, text, x, y, color));
  const rise = (p, text, x, y, color) => say(p, text, x, y + (m ? away(p) : 0), color);
  label_(ctx, `flagged at ${pct} each: ${alone.length} of ${size} slices; at ${pct} for all of them together: ${together.length} of ${size}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'each bar shows how unlikely so many losses are if nothing changed; a bar that reaches a line is flagged', X_NOTE, 50, DIM);

  // The headings, and the marks of the scale: at each the chance is ten times smaller than at the one before.
  label_(ctx, 'slice', X_NOTE, ROWS.head);
  label_(ctx, 'lost, won', ROWS.counts, ROWS.head);
  // In motion the chances and the marks of the scale rise in as the bars grow, and each heading of a verdict with the
  // first verdict under it.
  if (scene.grown > 0) {
    come(scene.grown, 'chance', ROWS.chance, ROWS.head, DIM);
    SCALE.marks.forEach((mark) => {
      bar(SCALE.left + reach(mark), ROWS.head + 4, 1, 4, DIM);
      come(scene.grown, String(mark), SCALE.left + reach(mark) + 4, ROWS.head, DIM);
    });
  }
  if (scene.redMarks > 0) come(m ? clamp01(m.redMarks) : 1, `${pct} each`, ROWS.each, ROWS.head, DIM);
  if (scene.greenMarks > 0) come(m ? clamp01(m.greenMarks) : 1, `${pct} in all`, ROWS.all, ROWS.head, DIM);

  // The slices, as far as they have come: the name, the counts, the chance, the two verdicts, and the bar, which
  // is green once the rule has flagged the slice, red once it is flagged by itself, and the color of the track else.
  // In motion each line rises in as it comes, each verdict as it comes, and the bars grow eased.
  trace.slices.slice(0, scene.rows).forEach((slice, place) => {
    const y = rowY(place), p = m ? clamp01(m.rows - place) : 1;
    come(p, slice.name, X_NOTE, y, INK);
    come(p, `${slice.lost} lost, ${slice.won} won`, ROWS.counts, y, DIM);
    if (scene.grown > 0) {
      come(scene.grown, four(slice.chance), ROWS.chance, y, INK);
      const green = slice.together && place < scene.greenMarks;
      const red = slice.alone && place < scene.redMarks;
      bar(SCALE.left, y - SCALE.up, reach(slice.chance) * (m ? ease(scene.grown) : scene.grown), SCALE.high, green ? GREEN : (red ? RED : TRACK));
    }
    if (place < scene.redMarks) come(m ? clamp01(m.redMarks - place) : 1, slice.alone ? 'flagged' : '-', ROWS.each, y, slice.alone ? RED : DIM);
    if (place < scene.greenMarks) come(m ? clamp01(m.greenMarks - place) : 1, slice.together ? 'flagged' : '-', ROWS.all, y, slice.together ? GREEN : DIM);
  });

  // The two lines: a bar that reaches the red one is under alpha, and one that reaches the green one is under alpha
  // divided by the number of slices. Under each stands its bar. In motion the red line grows down from its top as it
  // fades in, the green line slides out from the red one to its place, and the bar under each rises in.
  const lineEnd = rowY(size - 1) + SCALE.lineUnder;
  const redX = SCALE.left + reach(trace.bars.alone), greenX = SCALE.left + reach(trace.bars.together);
  faded(scene.redLine, () => {
    bar(redX, SCALE.lineTop, 1, (lineEnd - SCALE.lineTop) * (m ? ease(scene.redLine) : 1), RED);
    label_(ctx, String(alpha), redX + 4, lineEnd + SCALE.label + (m ? away(scene.redLine) : 0), RED);
  });
  faded(scene.greenLine, () => {
    bar(m ? lerp(redX, greenX, ease(m.slide)) : greenX, SCALE.lineTop, 1, lineEnd - SCALE.lineTop, GREEN);
    label_(ctx, `${alpha} / ${size}`, greenX + 4, lineEnd + SCALE.label + (m ? away(scene.greenLine) : 0), GREEN);
  });

  // The practice variation: a tick on the line of each slice whose turn came, at the bar that it is held to. In motion
  // each tick drops into its place as it fades in, and the lines of text rise in as they fade in.
  bars.slice(0, scene.ticks).forEach((held, place) => {
    const p = m ? clamp01(m.ticks - place) : 1;
    faded(p, () => bar(SCALE.left + reach(held), rowY(place) - SCALE.tickUp - (m ? away(p) : 0), 2, SCALE.tickHigh, AMBER));
  });
  rise(scene.practiceLine, `practice: flagged in turn: ${flagsSaid(turn)}`, X_NOTE, 342, AMBER);
  rise(scene.practiceLine, ends === null ? `practice: every slice is flagged, and the last is held to ${alpha} / 1` : `practice: ${ends} ends it, with ${four(trace.slices[turn.length].chance)} over ${alpha} / ${size - turn.length} = ${five(bars[turn.length])}`, X_NOTE, 364, AMBER);
  rise(scene.oldResult, `flagged at ${alpha} each: ${alone.length} of ${size} slices`, X_NOTE, 386, RED);
  rise(scene.newResult, `flagged at ${alpha} / ${size} = ${five(trace.bars.together)} each: ${together.length} of ${size} slices`, X_NOTE, 404, GREEN);
  rise(scene.practiceResult, `practice: in turn, each slice is held to ${alpha} over the number of slices still open`, X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, `as shipped: ${pct} for each slice`, 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, `the rule: ${pct} for all slices together`, 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
