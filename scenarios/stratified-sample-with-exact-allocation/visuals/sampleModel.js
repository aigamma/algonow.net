// The lesson's animation, without a DOM: the same group_by_label, allocate,
// and mix as solution.py (and the practice answer's allocate_at_least_one),
// run on the same twenty tickets (python/fixtures/tickets.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. The three random draws come from Python's generator, so the
// fixture carries them and this model checks each against its own allocation.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the page replays two further inputs on the same model
// (python/fixtures/alternate-inputs.json), each traced by the Python solution;
// refuse() turns away an input the captions cannot state truthfully or the
// canvas has no room for.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const EM = 0.62;                // a character of the monospace, in em, with room for Apple's (about 0.617)
export const PACE = 60;                // the most characters a second a caption asks of a reader

// group_by_label from solution.py: the ids of each label, in order of appearance.
export function groupByLabel(tickets) {
  const groups = {};
  for (const [id, label] of tickets) {
    if (!groups[label]) groups[label] = [];
    groups[label].push(id);
  }
  return groups;
}

// allocate from solution.py: whole shares by divmod, left-over units to the
// largest remainders, ties to the earlier name.
export function allocate(sizes, total) {
  const labels = Object.keys(sizes);
  const population = labels.reduce((sum, label) => sum + sizes[label], 0);
  if (population === 0 || total < 0 || total > population) throw new Error(`cannot draw ${total} from ${population}`);
  const counts = {};
  const remainders = {};
  for (const label of labels) {
    counts[label] = Math.floor((sizes[label] * total) / population);
    remainders[label] = (sizes[label] * total) % population;
  }
  const left = total - labels.reduce((sum, label) => sum + counts[label], 0);
  const order = [...labels].sort((a, b) => (remainders[b] - remainders[a]) || (a < b ? -1 : a > b ? 1 : 0));
  for (const label of order.slice(0, left)) counts[label] += 1;
  return { counts, remainders, order, left };
}

// allocate_at_least_one from practice_answer.py.
export function allocateAtLeastOne(sizes, total) {
  const labels = Object.keys(sizes);
  if (total < labels.length) throw new Error(`cannot give each of ${labels.length} classes one from a sample of ${total}`);
  const counts = {};
  const spare = {};
  for (const label of labels) { counts[label] = 1; spare[label] = sizes[label] - 1; }
  const rest = total - labels.length;
  if (rest === 0) return counts;
  const extra = allocate(spare, rest).counts;
  for (const label of labels) counts[label] += extra[label];
  return counts;
}

// mix from solution.py: how many of the ids carry each label, as printed.
export function mix(ids, tickets) {
  const labelOf = Object.fromEntries(tickets);
  const counts = {};
  for (const label of [...new Set(tickets.map(([, label]) => label))].sort()) counts[label] = 0;
  for (const id of ids) counts[labelOf[id]] += 1;
  return Object.entries(counts).map(([label, count]) => `${label} ${count}`).join(', ');
}

const comb = (n, k) => { let result = 1; for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i; return Math.round(result); };

// A draw recorded from Python must have exactly the mix this model allocates.
function checked(ids, tickets, counts, name) {
  const labelOf = Object.fromEntries(tickets);
  const got = {};
  for (const id of ids) {
    if (!(id in labelOf)) throw new Error(`the ${name} draw holds an unknown ticket ${id}`);
    got[labelOf[id]] = (got[labelOf[id]] || 0) + 1;
  }
  for (const label of Object.keys(counts)) {
    if ((got[label] || 0) !== counts[label]) throw new Error(`the ${name} draw holds ${got[label] || 0} ${label} tickets, the allocation says ${counts[label]}`);
  }
  return ids;
}

export function buildTrace(data) {
  const { tickets, sampleSize, seed, draws } = data;
  const groups = groupByLabel(tickets);
  const sizes = {};
  for (const label of Object.keys(groups).sort()) sizes[label] = groups[label].length;
  const population = tickets.length;
  const { counts, remainders, order, left } = allocate(sizes, sampleSize);
  const practiceCounts = allocateAtLeastOne(sizes, sampleSize);
  if (draws.plain.length !== sampleSize) throw new Error('the plain draw has the wrong size');
  const trace = {
    population, sampleSize, seed,
    classes: Object.keys(sizes).map((label) => ({ label, size: sizes[label], whole: Math.floor((sizes[label] * sampleSize) / population), remainder: remainders[label], drawn: counts[label] })),
    left, order,
    sample: checked(draws.stratified, tickets, counts, 'stratified'), sampleMix: mix(draws.stratified, tickets),
    plain: draws.plain, plainMix: mix(draws.plain, tickets),
    chance: Number((comb(population - sizes.outage, sampleSize) / comb(population, sampleSize)).toFixed(6)),
    practice: { counts: practiceCounts, sample: checked(draws.practice, tickets, practiceCounts, 'practice'), mix: mix(draws.practice, tickets) },
  };
  refuse(trace, data);
  return trace;
}

// What the figure can draw truthfully. The canvas has room above the key for five rows of tickets, for eleven tickets
// in a row before the table, for a label of nine characters before its first ticket, and for a ticket id of a t and
// two digits in its box. The plain draw's outlines and its line have time for twelve tickets in their step, and the
// left-over step for two units before its counts slide in past its end; every class's tickets turn green inside the
// draw step. The captions say each class has something left over, hand out at least one unit, and name the classes
// that get nothing; the line under the plain draw names outage; and no share or chance it prints sits on a rounding tie.
export function refuse(trace, data) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { classes, population, sampleSize, left } = trace;
  if (classes.length > 5) fail(`${classes.length} classes; the figure has room for 5 rows of tickets above the key`);
  for (const entry of classes) {
    if (entry.size > 11) fail(`${entry.label} has ${entry.size} tickets; a row has room for 11 before the table`);
    if (entry.label.length * EM * 12 > GRID_X - LEFT - 4) fail(`the label "${entry.label}", ${entry.label.length} characters, would run into its first ticket`);
  }
  for (const [id] of data.tickets) if (!/^t\d\d$/.test(id)) fail(`the ticket id "${id}" is not a t and two digits, as its box shows`);
  if (new Set(data.tickets.map(([id]) => id)).size !== data.tickets.length) fail('two tickets share an id');
  if (PICK_AT + sampleSize * PICK_STEP + 0.7 > PLAIN) fail(`a sample of ${sampleSize}; the plain draw's outlines and its line have time for 12 in their step`);
  if (!classes.some((entry) => entry.label === 'outage')) fail('no outage class; the line under the plain draw names outage');
  for (const entry of classes) if (entry.remainder === 0) fail(`${entry.label}'s share is a whole number; the caption says each class has something left over`);
  if (left < 1) fail('no unit is left over; the step hands out the units left over');
  if (UNIT_AT + left * UNIT_STEP - 0.2 + 0.4 > LEFTOVER) fail(`${left} units left over; the counts would still be sliding in when the step ends`);
  if (!classes.some((entry) => entry.drawn === 0)) fail('every class gets a share; the practice caption names the classes that get nothing');
  for (const entry of classes) {
    if ((200 * entry.size * sampleSize) % (2 * population) === population) fail(`${entry.label}'s share, ${(entry.size * sampleSize) / population}, sits on a rounding tie at two decimals`);
  }
  if (Math.abs(((trace.chance * 1000) % 1) - 0.5) < 0.002) fail(`the chance ${trace.chance} sits on a rounding tie at one decimal of a percent`);
  const drawFor = drawDuration(classes.length);
  classes.forEach((entry, index) => {
    if (entry.drawn > 0 && DRAW_AT + index * DRAW_STEP + (entry.drawn - 1) * TAKE_STEP + TAKE_FOR > drawFor) fail(`${entry.drawn} ${entry.label} tickets would still be turning green when the draw step ends`);
  });
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the plain draw
// that shipped, the shares, the left-over units, the draw inside each class,
// what a seed guarantees, and the practice variation.
const INTRO = 3.4;
const PLAIN = 4.2;
const SHARES = 4.0;
const SHARE_AT = 0.4;           // inside the shares beat: the first class's row
const SHARE_STEP = 0.6;
const LEFTOVER = 4.0;
const UNIT_AT = 0.8;            // inside the left-over beat: the first unit is handed out
const UNIT_STEP = 1.1;
const DRAW = 4.4;
const DRAW_AT = 0.5;            // inside the draw beat: the first class is drawn
const DRAW_STEP = 0.8;
const COMPARE = 3.4;
const PRACTICE = 3.6;
// Motion inside the beats. The tickets drop into their rows, the leftmost first; the plain draw outlines its tickets
// one after another; a row of the table is written in from the share to what is left over; each left-over unit drops
// down to its class; and inside a class, the tickets drawn take their green one after another.
const ARRIVE_AT = 0.2, ARRIVE_STEP = 0.12, ARRIVE_FOR = 0.5;
const PICK_AT = 0.4, PICK_STEP = 0.25, PICK_FOR = 0.45;
const FILL_FOR = 0.55;
const HAND_FOR = 0.7;
const TAKE_STEP = 0.2, TAKE_FOR = 0.38;
// The draw step lasts long enough for every class's turn, the sample's line and a moment's rest: 4.4 seconds for four
// classes, as in the lesson, and longer for five.
export const drawDuration = (classCount) => Math.max(DRAW, Number((DRAW_AT + classCount * DRAW_STEP + 0.7).toFixed(2)));

const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  // A step lasts at least as long as its caption takes to read at PACE characters a second.
  const add = (beat, duration) => {
    const held = Math.max(duration, Math.ceil((beat.caption.length / PACE) * 100) / 100);
    beats.push({ ...beat, start: t, duration: held });
    t += held;
  };
  const { classes, population, sampleSize, seed } = trace;
  const bySize = [...classes].sort((a, b) => b.size - a.size);
  add({ kind: 'intro',
    caption: `${population} tickets in ${classes.length} classes: ${bySize.map((c) => `${c.label} ${c.size}`).join(', ')}. The regression set has room for ${sampleSize}.` }, INTRO);
  add({ kind: 'plain',
    caption: `What shipped drew ${sampleSize} at random, seed ${seed}: ${trace.plain.join(' ')}. That is ${trace.plainMix}. A plain draw holds no outage ticket in ${(trace.chance * 100).toFixed(1)}% of all possible draws.` }, PLAIN);
  const wholes = classes.reduce((sum, c) => sum + c.whole, 0);
  add({ kind: 'shares',
    caption: `Share the ${sampleSize} in proportion to size. Each class gets a whole part and something left over: ${classes.map((c) => `${c.label} ${c.whole} and ${c.remainder} of ${population}`).join('; ')}. The whole parts add to ${wholes}.` }, SHARES);
  const remainderOf = (label) => classes.find((c) => c.label === label).remainder;
  const winners = trace.order.slice(0, trace.left).map((label) => `${label} with ${remainderOf(label)}`);
  const handed = trace.left === 1 ? '1 unit is left over. It goes to the largest remainder' : `${trace.left} units are left over. They go to the largest remainders`;
  // Classes with the same remainder as the last unit's are passed over by name.
  const cut = remainderOf(trace.order[trace.left - 1]);
  const tied = trace.order.slice(trace.left).filter((label) => remainderOf(label) === cut);
  const tie = tied.length === 0 ? '' : `; ${list(tied)} also ${tied.length === 1 ? 'has' : 'have'} ${cut} and ${tied.length === 1 ? 'loses' : 'lose'} the tie by name`;
  add({ kind: 'leftover',
    caption: `${handed}: ${list(winners)}${tie}. The counts are ${classes.map((c) => `${c.label} ${c.drawn}`).join(', ')}: ${sampleSize} in all.` }, LEFTOVER);
  const drawn = classes.filter((c) => c.drawn > 0).map((c) => `${c.drawn} from ${c.label}`);
  add({ kind: 'draw',
    caption: `Now draw inside each class with one seeded generator: ${list(drawn)}. The sample is ${trace.sample.join(' ')}: ${trace.sampleMix}.` }, drawDuration(classes.length));
  add({ kind: 'compare',
    caption: `The same seed draws the same ${sampleSize} tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.` }, COMPARE);
  const nothing = classes.filter((c) => c.drawn === 0).map((c) => c.label);
  add({ kind: 'practice',
    caption: `Practice variation: ${list(nothing)} ${nothing.length === 1 ? 'gets nothing from its share' : 'get nothing from their shares'}. Give every class one first and share the rest: ${Object.entries(trace.practice.counts).map(([label, count]) => `${label} ${count}`).join(', ')}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which tickets are marked as drawn
// and by which draw, how far the table has been filled in, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const after = (kind) => beatIndex > indexOf(kind);
  const state = (kind, from, duration) => (after(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { classes } = trace;
  const groups = groupByLabel(data.tickets);

  const shareRows = after('shares') ? classes.length : (beat.kind === 'shares' && local >= SHARE_AT ? Math.min(classes.length, Math.floor((local - SHARE_AT) / SHARE_STEP) + 1) : 0);
  const units = after('leftover') ? trace.left : (beat.kind === 'leftover' && local >= UNIT_AT ? Math.min(trace.left, Math.floor((local - UNIT_AT) / UNIT_STEP) + 1) : 0);
  const classesDrawn = after('draw') ? classes.length : (beat.kind === 'draw' && local >= DRAW_AT ? Math.min(classes.length, Math.floor((local - DRAW_AT) / DRAW_STEP) + 1) : 0);
  const plain = beat.kind === 'plain' ? ramp(local, 0.4, 0.5) : 0;      // the plain draw is shown in its own beat only
  const practice = finished ? 1 : state('practice', 0.6, 0.5);
  const countAt = UNIT_AT + trace.left * UNIT_STEP - 0.2;

  const rows = classes.map((entry, index) => {
    const bonus = trace.order.slice(0, units).includes(entry.label) ? 1 : 0;
    const unitAt = trace.order.slice(0, trace.left).indexOf(entry.label);
    const taken = trace.sample.filter((id) => groups[entry.label].includes(id));
    return { ...entry, shown: index < shareRows, count: entry.whole + bonus, unit: bonus === 1,
      counted: after('leftover') || (beat.kind === 'leftover' && local >= countAt),
      fill: state('shares', SHARE_AT + index * SHARE_STEP, FILL_FOR),
      hand: unitAt < 0 ? 0 : state('leftover', UNIT_AT + unitAt * UNIT_STEP, HAND_FOR),
      countIn: state('leftover', countAt, 0.4),
      tickets: groups[entry.label].map((id, position) => ({ id, plain: trace.plain.includes(id), sample: index < classesDrawn && trace.sample.includes(id),
        practice: trace.practice.sample.includes(id),
        arrive: state('intro', ARRIVE_AT + position * ARRIVE_STEP, ARRIVE_FOR),
        pick: beat.kind === 'plain' && trace.plain.includes(id) ? ramp(local, PICK_AT + trace.plain.indexOf(id) * PICK_STEP, PICK_FOR) : 0,
        take: taken.includes(id) ? state('draw', DRAW_AT + index * DRAW_STEP + taken.indexOf(id) * TAKE_STEP, TAKE_FOR) : 0 })) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, population: trace.population, sampleSize: trace.sampleSize, seed: trace.seed,
    fade: beat.kind === 'intro' ? ramp(local, 0.2, 0.8) : 1, plain, units, left: trace.left, classesDrawn,
    plainMix: trace.plainMix, sampleMix: trace.sampleMix, chance: trace.chance,
    plainLine: state('plain', PICK_AT + trace.plain.length * PICK_STEP + 0.2, 0.5), sampleLine: state('draw', DRAW_AT + classes.length * DRAW_STEP, 0.4),
    compare: state('compare', 0.5, 0.5), practice, practiceMix: trace.practice.mix, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', PANEL = '#141b2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const GRID_X = 104, GRID_Y = 84, ROW_PITCH = 40, BOX_W = 26, BOX_H = 22, BOX_GAP = 4;
export const TABLE_X = 470, TABLE_Y = 84;
export const COLUMNS = [0, 96, 150, 210, 292, 362];       // class, size, share, whole, left over, drawn (right edges after the first)
export const DROP = 10, SLIDE = 14;                         // a ticket drops into its row from this far above; table entries slide in from the left
export const UNIT_X = TABLE_X + COLUMNS[4] + 8;            // the lane of the left-over units, between what is left over and the count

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
  label(ctx, 'a stratified sample: decide the mix first, then draw inside each class', LEFT, 36, INK, 13);

  // The tickets, one row per class.
  label(ctx, `the ${scene.population} tickets, by class`, LEFT, GRID_Y - 14);
  scene.rows.forEach((row, index) => {
    const y = GRID_Y + index * ROW_PITCH;
    ctx.globalAlpha = scene.fade;
    label(ctx, row.label, LEFT, y + 15, INK, 12);
    row.tickets.forEach((ticket, position) => {
      const x = GRID_X + position * (BOX_W + BOX_GAP);
      const by = y - DROP * (1 - ease(ticket.arrive));                 // the ticket drops into its row
      const alpha = scene.fade * clamp01(2 * ticket.arrive);
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PANEL;
      ctx.fillRect(x, by, BOX_W, BOX_H);
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x + 0.5, by + 0.5, BOX_W - 1, BOX_H - 1);
      const taken = ticket.sample && ticket.take > 0;
      if (taken) {                                                     // the green grows out of the middle of the box
        const size = ease(ticket.take);
        const [w, h] = [BOX_W * size, BOX_H * size];
        const [gx, gy] = [x + (BOX_W - w) / 2, by + (BOX_H - h) / 2];
        ctx.fillStyle = GREEN;
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillRect(gx, gy, w, h);
        ctx.globalAlpha = alpha;
        if (w > 2 && h > 2) {
          ctx.strokeStyle = GREEN;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(gx + 0.5, gy + 0.5, w - 1, h - 1);
          ctx.lineWidth = 1;
        }
      }
      if (scene.plain > 0 && ticket.plain && ticket.pick > 0) {        // so does the amber outline of the plain draw
        const size = ease(ticket.pick);
        const [w, h] = [(BOX_W + 3) * size, (BOX_H + 3) * size];
        if (w >= 3 && h >= 3) {
          ctx.globalAlpha = scene.plain;
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + BOX_W / 2 - w / 2, by + BOX_H / 2 - h / 2, w, h);
          ctx.lineWidth = 1;
        }
      }
      ctx.globalAlpha = alpha;
      label(ctx, ticket.id.slice(1), x + BOX_W / 2, by + 15, taken ? INK : DIM, 10.5, 'center');
    });
  });
  ctx.globalAlpha = 1;

  // The allocation table.
  ['class', 'size', 'share', 'whole', 'left over', 'drawn'].forEach((name, index) => {
    label(ctx, name, TABLE_X + COLUMNS[index], TABLE_Y - 14, DIM, 10.5, index === 0 ? 'left' : 'right');
  });
  scene.rows.forEach((row, index) => {
    const y = TABLE_Y + 15 + index * ROW_PITCH;
    label(ctx, row.label, TABLE_X, y, INK, 12);
    label(ctx, String(row.size), TABLE_X + COLUMNS[1], y, INK, 12, 'right');
    if (!row.shown) return;
    // Written in from the left: the share, then its whole part, then what is left over.
    const part = (order, text, column, color) => {
      const p = clamp01((row.fill - order * 0.25) / 0.5);
      if (p <= 0) return;
      ctx.globalAlpha = clamp01(2 * p);
      label(ctx, text, TABLE_X + COLUMNS[column] - SLIDE * (1 - ease(p)), y, color, 12, 'right');
      ctx.globalAlpha = 1;
    };
    const landed = row.unit && row.hand >= 1;
    part(0, ((row.size * scene.sampleSize) / scene.population).toFixed(2), 2, DIM);
    part(1, String(row.whole), 3, INK);
    part(2, `${row.remainder} of ${scene.population}`, 4, landed ? AMBER : DIM);
    if (row.unit && row.hand > 0) label(ctx, '+1', UNIT_X, lerp(TABLE_Y - 14, y, ease(row.hand)), AMBER, 12);   // handed down to the class
    if (row.counted) {
      ctx.globalAlpha = clamp01(2 * row.countIn);
      label(ctx, String(row.count), TABLE_X + COLUMNS[5] - SLIDE * (1 - ease(row.countIn)), y, row.count === 0 ? RED : GREEN, 12, 'right');
      ctx.globalAlpha = 1;
    }
  });

  // What each draw holds.
  const line = (alpha, y, color, title, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, title, LEFT, y);
    label(ctx, text, LEFT + 220, y, color, 12);
    ctx.globalAlpha = 1;
  };
  const base = GRID_Y + scene.rows.length * ROW_PITCH + 26;
  line(scene.plainLine, base, AMBER, `plain draw, seed ${scene.seed}`, scene.plainMix);
  line(scene.plainLine, base + 22, DIM, 'it holds no outage ticket in', `${(scene.chance * 100).toFixed(1)}% of all possible draws`);
  line(scene.sampleLine, base + 50, GREEN, `stratified, seed ${scene.seed}`, scene.sampleMix);
  line(scene.compare, base + 72, DIM, 'another seed', 'other tickets, the same mix');
  line(scene.practice, base + 100, AMBER, 'practice: one from every class', scene.practiceMix);
  // The key.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.5; ctx.strokeRect(LEFT + 0.5, 458.5, 9, 9); ctx.lineWidth = 1;
  label(ctx, 'drawn by the plain draw', LEFT + 16, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(210, 458, 10, 10);
  label(ctx, 'drawn by the stratified sample', 226, 467);
  ctx.fillStyle = AMBER; ctx.fillRect(450, 458, 10, 10);
  label(ctx, 'a left-over unit', 466, 467);
  ctx.fillStyle = RED; ctx.fillRect(590, 458, 10, 10);
  label(ctx, 'a class with no example', 606, 467);
  ctx.globalAlpha = 1;
}
