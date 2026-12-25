// The lesson's animation, without a DOM: the same group_by_label, allocate,
// and mix as solution.py (and the practice answer's allocate_at_least_one),
// run on the same twenty tickets (python/fixtures/tickets.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. The three random draws come from Python's generator, so the
// fixture carries them and this model checks each against its own allocation.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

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
  return {
    population, sampleSize, seed,
    classes: Object.keys(sizes).map((label) => ({ label, size: sizes[label], whole: Math.floor((sizes[label] * sampleSize) / population), remainder: remainders[label], drawn: counts[label] })),
    left, order,
    sample: checked(draws.stratified, tickets, counts, 'stratified'), sampleMix: mix(draws.stratified, tickets),
    plain: draws.plain, plainMix: mix(draws.plain, tickets),
    chance: Number((comb(population - sizes.outage, sampleSize) / comb(population, sampleSize)).toFixed(6)),
    practice: { counts: practiceCounts, sample: checked(draws.practice, tickets, practiceCounts, 'practice'), mix: mix(draws.practice, tickets) },
  };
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

const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { classes, population, sampleSize, seed } = trace;
  const bySize = [...classes].sort((a, b) => b.size - a.size);
  add({ kind: 'intro',
    caption: `${population} tickets in ${classes.length} classes: ${bySize.map((c) => `${c.label} ${c.size}`).join(', ')}. The regression set has room for ${sampleSize}.` }, INTRO);
  add({ kind: 'plain',
    caption: `What shipped drew ${sampleSize} at random, seed ${seed}: ${trace.plain.join(' ')}. That is ${trace.plainMix}. A plain draw holds no outage ticket in ${(trace.chance * 100).toFixed(1)}% of all possible draws.` }, PLAIN);
  const wholes = classes.reduce((sum, c) => sum + c.whole, 0);
  add({ kind: 'shares',
    caption: `Share the ${sampleSize} in proportion to size. Each class gets a whole part and something left over: ${classes.map((c) => `${c.label} ${c.whole} and ${c.remainder} of ${population}`).join('; ')}. The whole parts add to ${wholes}.` }, SHARES);
  const winners = trace.order.slice(0, trace.left).map((label) => `${label} with ${classes.find((c) => c.label === label).remainder}`);
  add({ kind: 'leftover',
    caption: `${trace.left} units are left over. They go to the largest remainders: ${list(winners)}. The counts are ${classes.map((c) => `${c.label} ${c.drawn}`).join(', ')}: ${sampleSize} in all.` }, LEFTOVER);
  const drawn = classes.filter((c) => c.drawn > 0).map((c) => `${c.drawn} from ${c.label}`);
  add({ kind: 'draw',
    caption: `Now draw inside each class with one seeded generator: ${list(drawn)}. The sample is ${trace.sample.join(' ')}: ${trace.sampleMix}.` }, DRAW);
  add({ kind: 'compare',
    caption: `The same seed draws the same ${sampleSize} tickets again. Another seed draws other tickets with the same mix, where the plain draw's mix changes with the seed.` }, COMPARE);
  const nothing = classes.filter((c) => c.drawn === 0).map((c) => c.label);
  add({ kind: 'practice',
    caption: `Practice variation: ${list(nothing)} gets nothing from its share. Give every class one first and share the rest: ${Object.entries(trace.practice.counts).map(([label, count]) => `${label} ${count}`).join(', ')}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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

  const rows = classes.map((entry, index) => {
    const bonus = trace.order.slice(0, units).includes(entry.label) ? 1 : 0;
    return { ...entry, shown: index < shareRows, count: entry.whole + bonus, unit: bonus === 1,
      counted: after('leftover') || (beat.kind === 'leftover' && local >= UNIT_AT + trace.left * UNIT_STEP - 0.2),
      tickets: groups[entry.label].map((id) => ({ id, plain: trace.plain.includes(id), sample: index < classesDrawn && trace.sample.includes(id),
        practice: trace.practice.sample.includes(id) })) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, population: trace.population, sampleSize: trace.sampleSize, seed: trace.seed,
    fade: beat.kind === 'intro' ? ramp(local, 0.2, 0.8) : 1, plain, units, left: trace.left, classesDrawn,
    plainMix: trace.plainMix, sampleMix: trace.sampleMix, chance: trace.chance,
    plainLine: state('plain', 1.4, 0.5), sampleLine: state('draw', DRAW_AT + classes.length * DRAW_STEP, 0.4),
    compare: state('compare', 0.5, 0.5), practice, practiceMix: trace.practice.mix, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', PANEL = '#141b2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const GRID_X = 104, GRID_Y = 84, ROW_PITCH = 40, BOX_W = 26, BOX_H = 22, BOX_GAP = 4;
const TABLE_X = 470, TABLE_Y = 84;
const COLUMNS = [0, 96, 150, 210, 292, 362];       // class, size, share, whole, left over, drawn (right edges after the first)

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
      ctx.globalAlpha = scene.fade;
      ctx.fillStyle = PANEL;
      ctx.fillRect(x, y, BOX_W, BOX_H);
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
      if (ticket.sample) {
        ctx.fillStyle = GREEN;
        ctx.globalAlpha = scene.fade * 0.3;
        ctx.fillRect(x, y, BOX_W, BOX_H);
        ctx.globalAlpha = scene.fade;
        ctx.strokeStyle = GREEN;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
        ctx.lineWidth = 1;
      }
      if (scene.plain > 0 && ticket.plain) {
        ctx.globalAlpha = scene.plain;
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 1.5, y - 1.5, BOX_W + 3, BOX_H + 3);
        ctx.lineWidth = 1;
      }
      ctx.globalAlpha = scene.fade;
      label(ctx, ticket.id.slice(1), x + BOX_W / 2, y + 15, ticket.sample ? INK : DIM, 10.5, 'center');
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
    label(ctx, ((row.size * scene.sampleSize) / scene.population).toFixed(2), TABLE_X + COLUMNS[2], y, DIM, 12, 'right');
    label(ctx, String(row.whole), TABLE_X + COLUMNS[3], y, INK, 12, 'right');
    label(ctx, `${row.remainder} of ${scene.population}`, TABLE_X + COLUMNS[4], y, row.unit ? AMBER : DIM, 12, 'right');
    if (row.unit) label(ctx, '+1', TABLE_X + COLUMNS[4] + 8, y, AMBER, 12);
    if (row.counted) label(ctx, String(row.count), TABLE_X + COLUMNS[5], y, row.count === 0 ? RED : GREEN, 12, 'right');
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
