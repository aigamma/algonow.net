// The lesson's animation, without a DOM: the same key_shipped, one_form,
// fold_case, squeeze, key, and group as solution.py (and the visible of the
// practice answer), run on the same twelve names (python/fixtures/names.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// What Python takes for white space in strip and split: more than a space and a tab, and a no-break space is one of them.
const SPACE = '\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const OUTER = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, 'g');
const RUNS = new RegExp(`[${SPACE}]+`);

// ascii, as Python prints a text: in quotes, with every character outside the plain ones as its number.
// (Python picks the other quote for a text that holds this one, and the names of the lesson hold neither.)
export function pyAscii(text) {
  let out = '';
  for (const char of text) {
    const point = char.codePointAt(0);
    if (char === '\\') out += '\\\\';
    else if (point >= 0x20 && point < 0x7f) out += char;
    else if (char === '\n') out += '\\n';
    else if (char === '\t') out += '\\t';
    else if (char === '\r') out += '\\r';
    else if (point < 0x100) out += `\\x${point.toString(16).padStart(2, '0')}`;
    else if (point < 0x10000) out += `\\u${point.toString(16).padStart(4, '0')}`;
    else out += `\\U${point.toString(16).padStart(8, '0')}`;
  }
  return `'${out}'`;
}

// key_shipped: outer spaces removed, and lower case.
export const keyShipped = (text) => text.replace(OUTER, '').toLowerCase();

// one_form: an accent joins its letter, and another shape of a plain character becomes the plain one.
export const oneForm = (text) => text.normalize('NFKC');

// fold_case. JavaScript has no casefold: capitals and then small letters turn a sharp s into ss as casefold does,
// which is right for the names of the lesson and not for every script. A test compares every key with the Python run.
export const foldCase = (text) => text.toUpperCase().toLowerCase().normalize('NFKC');

// squeeze: outer spaces removed, and one space wherever there were several.
export const squeeze = (text) => text.split(RUNS).filter((word) => word !== '').join(' ');

// key: one form, case folded, spaces squeezed.
export const key = (text) => squeeze(foldCase(oneForm(text)));

// visible, from the practice answer: the text without the characters that cannot be seen.
export const visible = (text, invisible) => invisible.reduce((kept, mark) => kept.split(mark).join(''), text);

// group: the ids of the records under each key, in the order in which the keys are first seen.
export function group(records, makeKey) {
  const groups = new Map();
  for (const [id, name] of records) {
    const made = makeKey(name);
    if (!groups.has(made)) groups.set(made, []);
    groups.get(made).push(id);
  }
  return groups;
}

export const STEPS = [['one form', oneForm], ['case folded', (text) => foldCase(oneForm(text))], ['spaces squeezed', key]];

export function buildTrace(data) {
  const { records, practice } = data;
  const names = records.map(([, name]) => name);
  // The number of the group of each record, from one, in the order in which the groups are first seen.
  const numbers = (makeKey) => {
    const order = [...group(records, makeKey).keys()];
    return names.map((name) => order.indexOf(makeKey(name)) + 1);
  };
  // For each record, whether its group holds the records of its customer and no others.
  const whole = (groups, customers) => groups.map((number, place) => {
    const here = groups.map((other, index) => (other === number ? index : -1)).filter((index) => index >= 0);
    const there = customers.map((other, index) => (other === customers[place] ? index : -1)).filter((index) => index >= 0);
    return here.length === there.length && here.every((index, at) => index === there[at]);
  });
  const customers = numbers(key);
  const shipped = numbers(keyShipped);
  const shippedWhole = whole(shipped, customers);
  const stepped = STEPS.map(([, make]) => { const groups = numbers(make); return [groups, whole(groups, customers)]; });
  const more = [...records, ...practice.more];
  return {
    records: records.map(([id, name], place) => ({
      id, shown: pyAscii(name), length: [...name].length, customer: customers[place],
      shipped: { group: shipped[place], whole: shippedWhole[place] },
      steps: STEPS.map(([, make], index) => ({ text: pyAscii(make(name)), group: stepped[index][0][place], whole: stepped[index][1][place] })),
    })),
    labels: STEPS.map(([label]) => label),
    counts: { exported: group(records, (text) => text).size, shipped: group(records, keyShipped).size, steps: STEPS.map(([, make]) => group(records, make).size) },
    keys: [...group(records, key).keys()].map(pyAscii),
    practice: { conversations: more.length, before: group(more, key).size, after: group(more, (text) => key(visible(text, practice.invisible))).size },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The names, the key that
// shipped, the three steps of the key, the totals, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.6, form: 4.6, fold: 4.4, squeeze: 4.4, totals: 4.2, practice: 4.4 };
export const STEP_BEATS = ['form', 'fold', 'squeeze'];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { counts, practice } = trace;
  const customers = trace.keys.length;
  push('intro', `${trace.records.length} conversations of ${customers} customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.`);
  push('shipped', `As shipped, the key was the name without outer spaces and in lower case. It puts the ${trace.records.length} names in ${counts.shipped} groups, where there are ${customers} customers.`);
  push('form', `Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. ${counts.steps[0]} groups are left of ${counts.exported}.`);
  push('fold', `Step two, the case is folded: capitals become small letters, and a sharp s becomes ss. ${counts.steps[1]} groups are left.`);
  push('squeeze', `Step three, spaces are squeezed: none at the ends, and one between words. ${counts.steps[2]} groups are left, one for each customer.`);
  push('totals', `With the rule there are ${counts.steps[2]} customers, where what shipped counted ${counts.shipped}. A customer who is counted twice can land on both sides of a split.`);
  push('practice', `Practice variation: three more names hold characters that cannot be seen. The ${practice.conversations} conversations are ${practice.before} customers before the change, and ${practice.after} after it.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many names are listed, how
// many groups of each column are written, which step the texts are at, and
// the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.records.length;
  // The step whose texts are shown: none before the first step, and each step from the start of its own.
  let textStep = -1;
  STEP_BEATS.forEach((kind, index) => { if (beatIndex >= indexOf(kind)) textStep = index; });
  const stepNow = STEP_BEATS.indexOf(beat.kind);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, records: trace.records, labels: trace.labels, counts: trace.counts, practice: trace.practice,
    customers: trace.keys.length,
    listed: state('intro', 0.4, 1.8) * rows,
    textStep,
    stepNow,                                   // the step that is being taken in this beat, or -1
    shippedRows: state('shipped', 0.6, 2.0) * rows,
    stepRows: STEP_BEATS.map((kind) => state(kind, 1.2, 1.8) * rows),
    shippedLine: state('shipped', 3.0, 0.5),
    ruleLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // The same sweeps carried on for a few rows more, so that every row, the last ones too, slides all the way in.
    slides: { listed: state('intro', 0.4, 1.8 * (rows + SLIDE) / rows) * (rows + SLIDE), shipped: state('shipped', 0.6, 2.0 * (rows + SLIDE) / rows) * (rows + SLIDE),
      steps: STEP_BEATS.map((kind) => state(kind, 1.2, 1.8 * (rows + SLIDE) / rows) * (rows + SLIDE)) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_NAME = 62, X_TEXT = 236, COLUMNS = [420, 540, 660, 780], CHIP = 40, ROW_TOP = 78, ROW = 21;
export const rowY = (place) => ROW_TOP + place * ROW;
export const SLIDE = 3;                          // a row slides in while the sweep goes down this many rows
export const SHIFT = 24;                         // from this far to the left
export const JOIN = 8;                           // the line that joins the names sharing a key, right of a column
export const groupsOf = (records) => [records.map((record) => record.shipped.group), ...records[0].steps.map((step, index) => records.map((record) => record.steps[index].group))];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The text of a record before the step `index`: its name as exported before the first, and the step before otherwise.
const before = (record, index) => (index === 0 ? record.shown : record.steps[index - 1].text);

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
  const chip = (alpha, x0, y, number, whole, slide) => {
    if (alpha <= 0) return;
    const x = x0 - SHIFT * (1 - ease(slide));             // a group number is written in from the left
    ctx.globalAlpha = alpha;
    ctx.fillStyle = whole ? GREEN : RED;
    ctx.fillRect(x, y + 3, CHIP, 15);
    label(ctx, String(number), x + CHIP / 2, y + 14.5, BG, 10.5, 'center');
    ctx.globalAlpha = 1;
  };
  const rows = scene.records.length;
  const { textStep, stepNow } = scene;
  label(ctx, 'twelve names, and the group that each key puts them in', X_ID, 30, INK, 13);
  label(ctx, 'id', X_ID, 62, DIM);
  label(ctx, 'name as exported', X_NAME, 62, DIM);
  if (textStep >= 0) label(ctx, ['after step one', 'after step two', 'after step three: the key'][textStep], X_TEXT, 62, DIM);
  const shippedShown = scene.shippedRows > 0;
  if (shippedShown) label(ctx, 'as shipped', COLUMNS[0], 62, DIM);
  scene.labels.forEach((text, index) => { if (scene.stepRows[index] > 0 || textStep >= index) label(ctx, text, COLUMNS[index + 1], 62, DIM); });
  if (textStep >= 0) label(ctx, 'the key of the lesson, from the names as exported', COLUMNS[1], 46, DIM);

  scene.records.forEach((record, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown <= 0) return;
    const y = rowY(place);
    const enter = SHIFT * (1 - ease(clamp01((scene.slides.listed - place) / SLIDE)));   // a name slides into the list
    say(shown, record.id, X_ID - enter, y + 14, DIM);
    say(shown, record.shown, X_NAME - enter, y + 14, INK);
    if (textStep >= 0) {
      // While a step is taken, the texts that it changes stand out. Afterwards every text is a finished key.
      const changed = record.steps[textStep].text !== before(record, textStep);
      const color = stepNow === textStep ? (changed ? INK : DIM) : GREEN;
      label(ctx, record.steps[textStep].text, X_TEXT, y + 14, color);
    }
    chip(clamp01(scene.shippedRows - place), COLUMNS[0], y, record.shipped.group, record.shipped.whole, clamp01((scene.slides.shipped - place) / SLIDE));
    record.steps.forEach((step, index) => chip(clamp01(scene.stepRows[index] - place), COLUMNS[index + 1], y, step.group, step.whole, clamp01((scene.slides.steps[index] - place) / SLIDE)));
  });

  // In each column, a line joins the names that share a key: it is drawn down as the column is written, and a short
  // arm reaches out to each name it joins. As the steps are taken, more names are joined, and the lines grow.
  const sweeps = [scene.shippedRows, ...scene.stepRows];
  groupsOf(scene.records).forEach((groups, column) => {
    const x = COLUMNS[column] + CHIP + JOIN + 0.5;
    [...new Set(groups)].forEach((number) => {
      const members = groups.map((value, place) => (value === number ? place : -1)).filter((place) => place >= 0);
      if (members.length < 2) return;
      const reach = Math.min(members[members.length - 1], sweeps[column] - 1);
      if (reach <= members[0]) return;
      ctx.strokeStyle = DIM;
      ctx.beginPath(); ctx.moveTo(x, rowY(members[0]) + 10.5); ctx.lineTo(x, rowY(reach) + 10.5); ctx.stroke();
      for (const place of members) {
        if (place > reach + 1e-9) continue;
        ctx.beginPath(); ctx.moveTo(COLUMNS[column] + CHIP + 2, rowY(place) + 10.5); ctx.lineTo(x, rowY(place) + 10.5); ctx.stroke();
      }
    });
  });

  // Under each column, the number of groups it makes.
  const under = rowY(rows) + 16;
  if (scene.shippedRows >= rows) label(ctx, `${scene.counts.shipped} groups`, COLUMNS[0], under, RED);
  scene.counts.steps.forEach((count, index) => {
    if (scene.stepRows[index] >= rows) label(ctx, `${count} groups`, COLUMNS[index + 1], under, count === scene.customers ? GREEN : DIM);
  });

  const { counts, practice } = scene;
  say(scene.shippedLine, `as shipped, outer spaces removed and lower case: ${counts.shipped} customers are counted, where there are ${scene.customers}`, X_ID, 376, RED);
  say(scene.ruleLine, `with the rule, one form, case folded, spaces squeezed: ${counts.steps[2]} customers, each with one key`, X_ID, 394, GREEN);
  say(scene.practiceLine, `practice: with three names that hold characters that cannot be seen, ${practice.before} customers before the change and ${practice.after} after`, X_ID, 412, AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 452, 18, 10);
  label(ctx, 'the group holds the whole customer', x + 26, 461);
  x += 280;
  ctx.fillStyle = RED; ctx.fillRect(x, 452, 18, 10);
  label(ctx, 'the customer is in more than one group', x + 26, 461);
  x += 316;
  ctx.strokeStyle = DIM;
  ctx.beginPath(); ctx.moveTo(x + 12.5, 450); ctx.lineTo(x + 12.5, 464); ctx.moveTo(x + 4, 450.5); ctx.lineTo(x + 12.5, 450.5); ctx.moveTo(x + 4, 463.5); ctx.lineTo(x + 12.5, 463.5); ctx.stroke();
  label(ctx, 'names that share a key', x + 26, 461);
  ctx.globalAlpha = 1;
}
