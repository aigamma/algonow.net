// The lesson's animation, without a DOM: the same exact_shipped, by_field, and
// totals as solution.py (and the practice answer's same, which reads a total
// as a number), run on the same six records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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

export function buildTrace(data) {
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

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { fields, records, counts, shipped, practice } = trace;
  const sum = (name) => fields.reduce((total, field) => total + counts[field][name], 0);
  const all = records.length * fields.length;
  const where = records.map((record, place) => (record.madeUp.length > 0 ? place + 1 : 0)).filter((place) => place > 0);
  push('intro', `${records.length} invoices, and what the extractor made of them: ${fields.length} fields each, ${all} fields in all.`);
  push('shipped', `As shipped, a record counts only when every field matches. ${shipped.whole === 0 ? 'None' : shipped.whole} of the ${shipped.of} does: ${Math.round(100 * shipped.whole / shipped.of)} percent.`);
  push('fields', `Field by field: ${sum('right')} of the ${all} expected fields are right, ${sum('wrong')} are wrong, and ${sum('missing')} are missing.`);
  push('table', `The table says where. The date is wrong in ${counts.date.wrong} records, the order number is missing in ${counts.order.missing}, and the total is wrong in ${counts.total.wrong}.`);
  push('pattern', `The ${counts.date.wrong} wrong dates have day and month the other way round. They are the records whose day could be read as a month.`);
  push('shares', `Record ${where.join(' and ')} has a field that nobody expects. Of the fields that were extracted ${trace.precision.toFixed(1)} percent are right; of the fields that were expected, ${trace.recall.toFixed(1)}.`);
  push('practice', `Practice variation: totals written as 1,200.00 and 86.4. Compared as text the total is right in ${practice.asText} of ${practice.of} records; compared as numbers, in ${practice.asNumbers}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const FILL = { plain: '#232d45', right: '#1f4a36', wrong: '#5a2630', missing: '#0d1119' };
export const LEFT = 28, GRID_X = 70, CELL = 124, ROW_TOP = 96, ROW = 30, EXTRA_X = 700, WHOLE_X = 792;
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
  const outline = (alpha, x, y, w, h, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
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
    const y = rowY(place);
    ctx.globalAlpha = shown;
    label(ctx, String(place + 1), GRID_X - 14, y + 19, DIM, 10.5, 'right');
    ctx.globalAlpha = 1;
    fields.forEach((field, column) => {
      const verdict = record.verdicts[field];
      const judged = clamp01(scene.colored - column) > 0.5;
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
        if (field === 'date' && verdict === 'wrong') outline(scene.emphasis, x + 2, y + 2, CELL - 4, ROW - 4, RED);
      }
    });
    if (record.madeUp.length > 0) {
      ctx.globalAlpha = scene.extra;
      ctx.fillStyle = FILL.wrong;
      if (scene.extra > 0) ctx.fillRect(EXTRA_X + 2, y + 2, 76, ROW - 4);
      ctx.globalAlpha = 1;
      say(scene.extra, record.madeUp.join(' '), EXTRA_X + 10, y + 19, INK);
    }
    say(clamp01(scene.judged - place), record.whole ? 'yes' : 'no', WHOLE_X + 8, y + 19, record.whole ? GREEN : RED);
  });

  // Under each column: how often the field is right, and how often it is wrong or missing.
  const under = ROW_TOP + records.length * ROW;
  fields.forEach((field, column) => {
    const one = counts[field];
    say(scene.footers, `${one.right} right`, columnX(column) + 10, under + 18, GREEN);
    if (one.wrong > 0) say(scene.footers, `${one.wrong} wrong`, columnX(column) + 10, under + 34, RED);
    if (one.missing > 0) say(scene.footers, `${one.missing} missing`, columnX(column) + 10, under + 34, AMBER);
  });
  say(scene.extra, `${scene.madeUp} in all`, EXTRA_X + 10, under + 18, RED);
  say(scene.shippedLine, `${scene.shipped.whole} of ${scene.shipped.of}`, WHOLE_X + 8, under + 18, RED);

  const sum = (name) => fields.reduce((total, field) => total + counts[field][name], 0);
  say(scene.shippedLine, `as shipped: ${scene.shipped.whole} of ${scene.shipped.of} records match in every field`, LEFT, 352, RED);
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
