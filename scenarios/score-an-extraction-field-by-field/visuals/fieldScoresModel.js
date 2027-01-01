// The lesson's animation, without a DOM: the same exact_shipped, by_field, and
// totals as solution.py (and the practice answer's same, which reads a total
// as a number), run on the same six records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further batches of invoices, and buildTrace refuses any input
// it cannot draw truthfully.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// Two records are equal when they have the same fields with the same values, as two dictionaries are.
const equal = (one, other) => Object.keys(one).length === Object.keys(other).length && Object.keys(one).every((key) => key in other && one[key] === other[key]);

// exact_shipped: the records in which every field matches.
export function exactShipped(expected, extracted) {
  let right = 0;
  for (let place = 0; place < expected.length; place += 1) if (equal(extracted[place], expected[place])) right += 1;
  return right;
}

// same, as the worked example compares: as text. And same from the practice answer: a total as a number.
export const sameText = (field, want, got) => want === got;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;
export function sameNumber(field, want, got) {
  if (field !== 'total') return want === got;
  const [one, other] = [got.replaceAll(',', ''), want.replaceAll(',', '')];
  if (!NUMBER.test(one) || !NUMBER.test(other)) return false;
  return Number(one) === Number(other);
}

// by_field: for each field how often it is right, wrong, and missing; and the fields that no record expects.
export function byField(expected, extracted, fields, same = sameText) {
  const counts = {};
  for (const field of fields) counts[field] = { right: 0, wrong: 0, missing: 0 };
  let madeUp = 0;
  for (let place = 0; place < expected.length; place += 1) {
    const [want, got] = [expected[place], extracted[place]];
    for (const field of fields) {
      if (!(field in got)) counts[field].missing += 1;
      else if (same(field, want[field], got[field])) counts[field].right += 1;
      else counts[field].wrong += 1;
    }
    madeUp += Object.keys(got).filter((key) => !fields.includes(key)).length;
  }
  return [counts, madeUp];
}

// totals: of the fields extracted, the share that is right; and of the fields expected.
export function totals(counts, madeUp) {
  let right = 0;
  let wrong = 0;
  let missing = 0;
  for (const field of Object.keys(counts)) {
    right += counts[field].right;
    wrong += counts[field].wrong;
    missing += counts[field].missing;
  }
  const extracted = right + wrong + madeUp;
  const expected = right + wrong + missing;
  return [extracted > 0 ? right / extracted : 0, expected > 0 ? right / expected : 0];
}

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

// ------------------------------------------------------------------ limits
// The figure draws any six invoices whose story its captions tell truthfully and whose picture fits: the lesson's own
// and two further batches (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is
// refused here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these records cannot be drawn truthfully: ';
export const INPUT = ['fields', 'expected', 'extracted', 'practice'];
// The five fields of an invoice: the title counts them, the heads of the columns name them, and the captions name the
// date, the order number and the total.
export const FIELDS = ['vendor', 'date', 'total', 'currency', 'order'];
// The title counts six invoices.
export const COUNT = 6;
// A value is written 8 px into its cell, which is 120 px wide, in characters of 6.3 px, 0.6 em: 17 end 4.9 px short of
// its end, and 18 would pass it by 1.4.
export const LONGEST = 17;
// The name of the field that nobody expects is written 8 px into its cell, which is 76 px wide: 10 characters end 5 px
// short of its end, and 11 would pass it by 1.3.
export const NAME = 10;
const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const asText = (value) => JSON.stringify(value) ?? String(value);
const asList = (value) => (Array.isArray(value) ? `a list of ${value.length}` : asText(value));
// What a record has under a name: 'the date "2026-03-02"', or 'no date' when it has none.
const valueOf = (record, name, label = name) => (Object.hasOwn(record, name) ? `the ${label} ${asText(record[name])}` : `no ${label}`);
// A value the figure writes in a cell: printable ASCII, which its font writes 0.6 em a character, with no space at
// either end, in 1 to 17 characters.
const isValue = (value) => typeof value === 'string' && /^[!-~]([ -~]{0,15}[!-~])?$/.test(value);
// A date of the calendar, written year, month and day, as the extractor's pattern turns on its day and its month.
const DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const partsOf = (date) => DATE.exec(date).slice(1).map(Number);
const daysIn = (year, month) => (month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : ([4, 6, 9, 11].includes(month) ? 30 : 31));
const isDate = (date) => {
  if (!DATE.test(date)) return false;
  const [year, month, day] = partsOf(date);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month);
};
// A day of 12 or less could be read as a month, and the extractor reads such a date the other way round.
const readAsMonth = (date) => partsOf(date)[2] <= 12;
const swapped = (date) => `${date.slice(0, 4)}-${date.slice(8)}-${date.slice(5, 7)}`;
// A total as the invoices write it: at most seven digits, a point and two digits, which the practice reads to the cent.
const TOTAL = /^(0|[1-9][0-9]{0,6})[.][0-9]{2}$/;
// A total of the practice: an amount written as it is, with commas between the thousands, or with a zero after the
// point left off.
const WRITTEN = /^(0|[1-9][0-9]{0,2}(,[0-9]{3})*|[1-9][0-9]*)([.][0-9]{1,2})?$/;
const centsOf = (total) => {
  const [whole, part = ''] = total.replaceAll(',', '').split('.');
  return Number(whole) * 100 + Number(`${part}00`.slice(0, 2));
};
const madeUpOf = (record) => Object.keys(record).filter((key) => !FIELDS.includes(key));
const sameKeys = (one, other) => Object.keys(one).length === Object.keys(other).length && Object.keys(one).every((key) => Object.hasOwn(other, key));
// The totals that the practice writes another way than the expected ones and reads as the same number, in the order
// of the records: its caption names the first two.
export const writtenAnotherWay = (data) => data.expected.flatMap((want, place) => {
  const got = data.practice.extracted[place].total;
  return got !== want.total && sameNumber('total', want.total, got) ? [got] : [];
});
function refuseInput(data) {
  if (!keyed(data, INPUT)) cannotDraw('the input holds exactly fields, expected, extracted and practice');
  const { fields, expected, extracted, practice } = data;
  if (!(Array.isArray(fields) && fields.length === FIELDS.length && FIELDS.every((name, column) => fields[column] === name))) {
    cannotDraw(`the fields are ${asText(fields)}: ${FIELDS.join(', ')}, in this order, as the heads of the columns name them and the captions name the date, the order number and the total`);
  }
  for (const [name, records] of [['expected', expected], ['extracted', extracted]]) {
    if (!(Array.isArray(records) && records.length === COUNT)) cannotDraw(`the ${name} records are ${asList(records)}: a list of ${COUNT}, as the title counts six invoices`);
  }
  const odd = (records, holds) => records.findIndex((record, place) => !holds(record, place));
  let place = odd(expected, (record) => keyed(record, FIELDS) && FIELDS.every((name) => isValue(record[name])));
  if (place >= 0) {
    cannotDraw(`expected record ${place + 1} is ${asText(expected[place])}: the five fields and no other, each printable ASCII in 1 to ${LONGEST} characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character`);
  }
  place = odd(expected, (record) => isDate(record.date) && partsOf(record.date)[1] !== partsOf(record.date)[2]);
  if (place >= 0) cannotDraw(`the date of expected record ${place + 1} is ${asText(expected[place].date)}: a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month`);
  place = odd(expected, (record) => TOTAL.test(record.total));
  if (place >= 0) cannotDraw(`the total of expected record ${place + 1} is ${asText(expected[place].total)}: at most seven digits, a point and two digits, as the practice reads a total to the cent`);
  place = odd(extracted, (record) => isRecord(record) && Object.values(record).every((value) => typeof value === 'string'));
  if (place >= 0) cannotDraw(`extracted record ${place + 1} is ${asText(extracted[place])}: fields whose values are texts, as the figure writes what was extracted`);
  if (!(keyed(practice, ['extracted']) && Array.isArray(practice.extracted) && practice.extracted.length === COUNT)) {
    cannotDraw(`the practice is ${asText(practice)}: its extracted records, a list of ${COUNT}, as its caption counts the totals of six records`);
  }
  place = odd(practice.extracted, (record, at) => isRecord(record) && sameKeys(record, extracted[at])
    && Object.keys(record).every((key) => (key === 'total' ? typeof record[key] === 'string' : record[key] === extracted[at][key])));
  if (place >= 0) cannotDraw(`practice record ${place + 1} is ${asText(practice.extracted[place])}: extracted record ${place + 1} with its total written another way, as the practice changes how a total is compared and nothing else`);
  place = odd(extracted, (record, at) => record.vendor === expected[at].vendor && record.currency === expected[at].currency);
  if (place >= 0) cannotDraw(`extracted record ${place + 1} has ${valueOf(extracted[place], 'vendor')} and ${valueOf(extracted[place], 'currency')}: the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone`);
  place = odd(extracted, (record, at) => record.date === (readAsMonth(expected[at].date) ? swapped(expected[at].date) : expected[at].date));
  if (place >= 0) {
    cannotDraw(`extracted record ${place + 1} has ${valueOf(extracted[place], 'date')} where ${asText(expected[place].date)} was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month`);
  }
  place = odd(extracted, (record) => TOTAL.test(record.total));
  if (place >= 0) cannotDraw(`extracted record ${place + 1} has ${valueOf(extracted[place], 'total')}: a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing`);
  place = odd(extracted, (record, at) => !Object.hasOwn(record, 'order') || record.order === expected[at].order);
  if (place >= 0) cannotDraw(`extracted record ${place + 1} has ${valueOf(extracted[place], 'order', 'order number')} where ${asText(expected[place].order)} was expected: as expected or missing, as the table counts an order number as missing and never wrong`);
  const madeUp = extracted.flatMap(madeUpOf);
  if (!(madeUp.length === 1 && /^[a-z]{1,10}$/.test(madeUp[0]))) {
    cannotDraw(`the fields that no record expects are ${asText(madeUp)}: one, named in 1 to ${NAME} small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide`);
  }
  place = odd(practice.extracted, (record, at) => WRITTEN.test(record.total) && centsOf(record.total) === centsOf(extracted[at].total));
  if (place >= 0) {
    cannotDraw(`practice record ${place + 1} writes the total ${asText(practice.extracted[place].total)} where ${asText(extracted[place].total)} was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number`);
  }
  const [counts] = byField(expected, extracted, FIELDS);
  if (!(counts.date.wrong >= 2 && counts.order.missing >= 2 && counts.total.wrong >= 1)) {
    cannotDraw(`the wrong dates, the missing order numbers and the wrong totals number ${counts.date.wrong}, ${counts.order.missing} and ${counts.total.wrong}: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total`);
  }
  const written = writtenAnotherWay(data);
  if (written.length < 2) cannotDraw(`the practice writes ${written.length} of the totals that are right another way: at least 2, as its caption names two`);
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
  const { fields, expected, extracted, practice } = data;
  const [counts, madeUp] = byField(expected, extracted, fields);
  const [precision, recall] = totals(counts, madeUp);
  const [practiceCounts] = byField(expected, practice.extracted, fields, sameNumber);
  return {
    fields,
    records: expected.map((want, place) => {
      const got = extracted[place];
      const verdicts = {};
      for (const field of fields) verdicts[field] = !(field in got) ? 'missing' : (got[field] === want[field] ? 'right' : 'wrong');
      return { verdicts, madeUp: Object.keys(got).filter((key) => !fields.includes(key)).sort(), whole: equal(got, want) };
    }),
    counts,
    madeUp,
    shipped: { whole: exactShipped(expected, extracted), of: expected.length },
    precision: rounded(100 * precision, 1),
    recall: rounded(100 * recall, 1),
    practice: { asText: expected.filter((want, place) => practice.extracted[place].total === want.total).length, asNumbers: practiceCounts.total.right, of: expected.length },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The records, what shipped,
// the verdict for every field, the table, the pattern in the dates, the two
// shares, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.4, fields: 5.0, table: 4.4, pattern: 4.4, shares: 4.4, practice: 4.4 };

// Called with the input, the practice caption names the first two totals that the practice writes another way than
// the expected ones; called with the trace alone, as the lesson's first tests call it, the lesson's own two, as the
// published figure named them.
const OWN_WRITTEN = ['1,200.00', '86.4'];

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { fields, records, counts, shipped, practice } = trace;
  const sum = (name) => fields.reduce((total, field) => total + counts[field][name], 0);
  const all = records.length * fields.length;
  const where = records.map((record, place) => (record.madeUp.length > 0 ? place + 1 : 0)).filter((place) => place > 0);
  push('intro', `${records.length} invoices, and what the extractor made of them: ${fields.length} fields each, ${all} fields in all.`);
  push('shipped', `As shipped, a record counts only when every field matches. ${shipped.whole === 0 ? 'None' : shipped.whole} of the ${shipped.of} ${shipped.whole > 1 ? 'do' : 'does'}: ${Math.round(100 * shipped.whole / shipped.of)} percent.`);
  push('fields', `Field by field: ${sum('right')} of the ${all} expected fields are right, ${sum('wrong')} are wrong, and ${sum('missing')} are missing.`);
  push('table', `The table says where. The date is wrong in ${counts.date.wrong} records, the order number is missing in ${counts.order.missing}, and the total is wrong in ${counts.total.wrong}.`);
  push('pattern', `The ${counts.date.wrong} wrong dates have day and month the other way round. They are the records whose day could be read as a month.`);
  push('shares', `Record ${where.join(' and ')} has a field that nobody expects. Of the fields that were extracted ${trace.precision.toFixed(1)} percent are right; of the fields that were expected, ${trace.recall.toFixed(1)}.`);
  const [one, other] = data === undefined ? OWN_WRITTEN : writtenAnotherWay(data);
  push('practice', `Practice variation: totals written as ${one} and ${other}. Compared as text the total is right in ${practice.asText} of ${practice.of} records; compared as numbers, in ${practice.asNumbers}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many rows are listed and judged whole, how many columns are colored, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, fields: trace.fields, records: trace.records, counts: trace.counts, madeUp: trace.madeUp,
    shipped: trace.shipped, precision: trace.precision, recall: trace.recall, practice: trace.practice, extracted: data.extracted,
    listed: state('intro', 0.4, 1.6) * trace.records.length,
    judged: state('shipped', 0.5, 1.6) * trace.records.length,
    colored: state('fields', 0.5, 3.2) * trace.fields.length,
    footers: state('table', 0.5, 0.6),
    emphasis: state('pattern', 0.5, 0.5),
    extra: state('shares', 0.5, 0.5),
    shippedLine: state('shipped', 2.6, 0.5),
    fieldLine: state('fields', 4.0, 0.5),
    sharesLine: state('shares', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // Each record drops into its row; the counts drop out of their columns; the wrong dates are outlined one after
    // another, from the middle of the cell; and the field that nobody expects slides in from the right.
    rowsIn: trace.records.map((record, place) => state('intro', 0.4 + (place * 1.6) / trace.records.length, 0.5)),
    footersIn: trace.fields.map((field, column) => state('table', 0.5 + column * 0.15, 0.5)),
    dates: (() => { let wrong = 0; return trace.records.map((record) => (record.verdicts.date === 'wrong' ? state('pattern', 0.5 + (wrong++) * 0.25, 0.45) : 0)); })(),
    extraIn: state('shares', 0.5, 0.6),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const FILL = { plain: '#232d45', right: '#1f4a36', wrong: '#5a2630', missing: '#0d1119' };
export const LEFT = 28, GRID_X = 70, CELL = 124, ROW_TOP = 96, ROW = 30, EXTRA_X = 700, WHOLE_X = 792;
export const DROP = 8, SLIDE_IN = 16;   // a record or a count drops in from this far above; the made-up field slides in from the right, short of the answers
export const rowY = (place) => ROW_TOP + place * ROW;
export const columnX = (place) => GRID_X + place * CELL;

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const outline = (alpha, x, y, w, h, color, size = 1) => {    // grown to `size` of the box, out of its middle
    if (alpha <= 0 || size <= 0) return;
    const [gw, gh] = [w * size, h * size];
    if (gw < 2 || gh < 2) return;                                // under two pixels an outline has no inside yet
    const [gx, gy] = [x + (w - gw) / 2, y + (h - gh) / 2];
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(gx, gy, gw, 1);
    ctx.fillRect(gx, gy + gh - 1, gw, 1);
    ctx.fillRect(gx, gy, 1, gh);
    ctx.fillRect(gx + gw - 1, gy, 1, gh);
    ctx.globalAlpha = 1;
  };
  const { fields, records, counts } = scene;
  label(ctx, 'six invoices, five fields each: what was extracted, and whether it is right', LEFT, 30, INK, 13);
  fields.forEach((field, column) => label(ctx, field, columnX(column) + 8, ROW_TOP - 10, INK));
  label(ctx, 'made up', EXTRA_X + 8, ROW_TOP - 10, DIM);
  label(ctx, 'every field?', WHOLE_X, ROW_TOP - 10, DIM);

  records.forEach((record, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown <= 0) return;
    const y = rowY(place) - DROP * (1 - ease(scene.rowsIn[place]));      // the record drops into its row
    ctx.globalAlpha = shown;
    label(ctx, String(place + 1), GRID_X - 14, y + 19, DIM, 10.5, 'right');
    ctx.globalAlpha = 1;
    fields.forEach((field, column) => {
      const verdict = record.verdicts[field];
      const judged = clamp01(scene.colored - column) >= (place + 0.5) / records.length;   // a column takes its colors from the top down
      const x = columnX(column);
      ctx.globalAlpha = shown;
      ctx.fillStyle = judged ? FILL[verdict] : FILL.plain;
      ctx.fillRect(x + 2, y + 2, CELL - 4, ROW - 4);
      ctx.globalAlpha = 1;
      if (verdict === 'missing') {
        if (judged) outline(shown, x + 2, y + 2, CELL - 4, ROW - 4, AMBER);
        say(judged ? shown : 0, 'missing', x + 10, y + 19, AMBER);
      } else {
        say(shown, scene.extracted[place][field], x + 10, y + 19, INK);
        if (field === 'date' && verdict === 'wrong') outline(scene.emphasis, x + 2, y + 2, CELL - 4, ROW - 4, RED, ease(scene.dates[place]));
      }
    });
    if (record.madeUp.length > 0) {
      const dx = SLIDE_IN * (1 - ease(scene.extraIn));                   // the field nobody expects slides in from the right
      ctx.globalAlpha = scene.extra;
      ctx.fillStyle = FILL.wrong;
      if (scene.extra > 0) ctx.fillRect(EXTRA_X + 2 + dx, y + 2, 76, ROW - 4);
      ctx.globalAlpha = 1;
      say(scene.extra, record.madeUp.join(' '), EXTRA_X + 10 + dx, y + 19, INK);
    }
    say(clamp01(scene.judged - place), record.whole ? 'yes' : 'no', WHOLE_X + 8, y + 19, record.whole ? GREEN : RED);
  });

  // As shipped, a record is compared whole: a box runs down the records, and each answer is written as it passes.
  if (scene.judged > 0 && scene.judged < records.length) {
    const top = ROW_TOP + Math.min(Math.max(scene.judged - 0.5, 0), records.length - 1) * ROW;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(GRID_X + 1, top + 1, WHOLE_X + 48 - GRID_X, ROW - 2);
    ctx.lineWidth = 1;
  }
  // Field by field: a box runs across the fields, and the cells under it take their colors.
  if (scene.colored > 0 && scene.colored < fields.length) {
    const left = GRID_X + Math.min(Math.max(scene.colored - 0.5, 0), fields.length - 1) * CELL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(left + 1, ROW_TOP + 1, CELL - 2, records.length * ROW - 2);
    ctx.lineWidth = 1;
  }

  // Under each column: how often the field is right, and how often it is wrong or missing, dropping out of the column.
  const under = ROW_TOP + records.length * ROW;
  fields.forEach((field, column) => {
    const one = counts[field];
    const dy = -DROP * (1 - ease(scene.footersIn[column]));
    say(scene.footers, `${one.right} right`, columnX(column) + 10, under + 18 + dy, GREEN);
    if (one.wrong > 0) say(scene.footers, `${one.wrong} wrong`, columnX(column) + 10, under + 34 + dy, RED);
    if (one.missing > 0) say(scene.footers, `${one.missing} missing`, columnX(column) + 10, under + 34 + dy, AMBER);
  });
  say(scene.extra, `${scene.madeUp} in all`, EXTRA_X + 10, under + 18 - DROP * (1 - ease(scene.extraIn)), RED);
  say(scene.shippedLine, `${scene.shipped.whole} of ${scene.shipped.of}`, WHOLE_X + 8, under + 18 - DROP * (1 - ease(scene.shippedLine)), RED);

  const sum = (name) => fields.reduce((total, field) => total + counts[field][name], 0);
  say(scene.shippedLine, `as shipped: ${scene.shipped.whole} of ${scene.shipped.of} records ${scene.shipped.whole === 1 ? 'matches' : 'match'} in every field`, LEFT, 352, RED);
  say(scene.fieldLine, `field by field: ${sum('right')} fields are right, ${sum('wrong')} are wrong, and ${sum('missing')} are missing`, LEFT, 370, GREEN);
  say(scene.sharesLine, `of the fields that were extracted ${scene.precision.toFixed(1)} percent are right; of the fields that were expected, ${scene.recall.toFixed(1)} percent`, LEFT, 388, INK);
  say(scene.practiceLine, `practice: the total is right in ${scene.practice.asText} of ${scene.practice.of} records as text, and in ${scene.practice.asNumbers} as a number`, LEFT, 406, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = FILL.right; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'right', x + 26, 464);
  x += 86;
  ctx.fillStyle = FILL.wrong; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'wrong, or made up', x + 26, 464);
  x += 166;
  outline(1, x, 453, 18, 12, AMBER);
  label(ctx, 'missing', x + 26, 464);
  ctx.globalAlpha = 1;
}
