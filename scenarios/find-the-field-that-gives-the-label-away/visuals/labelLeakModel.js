// The lesson's animation, without a DOM: the same majority, rule_from, right,
// leak_report, and suspects as solution.py (and the presence of the practice
// answer), run on the same tickets (python/fixtures/tickets.json), recorded as
// a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// majority: the label that occurs most often; of several, the first in the alphabet.
export function majority(labels) {
  const counts = new Map();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  let best = null;
  for (const label of [...counts.keys()].sort()) if (best === null || counts.get(label) > counts.get(best)) best = label;
  return best;
}

// rule_from: for every value of a field, the label that it most often goes with. A Map, so that a value may be anything.
export function ruleFrom(records, field, label) {
  const seen = new Map();
  for (const record of records) {
    if (!seen.has(record[field])) seen.set(record[field], []);
    seen.get(record[field]).push(record[label]);
  }
  return new Map([...seen].map(([value, labels]) => [value, majority(labels)]));
}

// right: how many records a rule gets right; a value that the rule has never seen gets the fallback.
export const right = (rule, records, field, label, fallback) => records.filter((record) => (rule.has(record[field]) ? rule.get(record[field]) : fallback) === record[label]).length;

// leak_report: each field with the number of held back records that it gets right on its own, the best first.
export function leakReport(fit, held, fields, label) {
  const fallback = majority(fit.map((record) => record[label]));
  return fields.map((field) => [field, right(ruleFrom(fit, field, label), held, field, label, fallback)])
    .sort((one, other) => other[1] - one[1] || (one[0] < other[0] ? -1 : 1));
}

// suspects: the fields that are right for more than `limit` of the records.
export const suspects = (report, total, limit) => (total === 0 ? [] : report.filter(([, count]) => count / total > limit).map(([field]) => field));

// presence: the practice variation, new records in which one field is true when a value is there and false for an empty text or null.
export const presence = (records, field) => records.map((record) => ({ ...record, [field]: record[field] !== null && record[field] !== '' }));

export function buildTrace(data) {
  const { label, limit, records } = data;
  const fit = records.filter((record, index) => index % 2 === 0);
  const held = records.filter((record, index) => index % 2 === 1);
  const shipped = Object.keys(records[0]).filter((name) => name !== label);
  const fallback = majority(fit.map((record) => record[label]));
  const report = leakReport(fit, held, shipped, label);
  const flagged = suspects(report, held.length, limit);
  const fields = report.map(([field, count]) => {
    const rule = ruleFrom(fit, field, label);
    return { field, rule: Object.fromEntries(rule), values: held.map((record) => record[field]), answers: held.map((record) => (rule.has(record[field]) ? rule.get(record[field]) : fallback)), right: count, flagged: flagged.includes(field) };
  });
  const practiceField = 'incident_id';
  const marked = presence(fit, practiceField);
  return { label, limit, fallback, guess: held.filter((record) => record[label] === fallback).length, made: fit.length, ids: held.map((record) => record.id), labels: held.map((record) => record[label]), shipped, fields,
    practice: { field: practiceField, byValue: report.find(([field]) => field === practiceField)[1], asFilled: right(ruleFrom(marked, practiceField, label), presence(held, practiceField), practiceField, label, fallback) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets that are held
// back, the rule of one field, its score, the other fields, the limit, the
// totals, and the practice variation.
const DURATION = { intro: 4.2, rule: 4.4, score: 4.6, others: 4.8, flag: 4.4, totals: 4.2, practice: 4.4 };

const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.labels.length;
  const [first, ...rest] = trace.fields;
  const other = trace.labels.find((label) => label !== trace.fallback);
  const wrong = first.answers.map((answer, index) => (answer === trace.labels[index] ? null : index)).filter((index) => index !== null);
  const atFallback = rest.filter((row) => row.right === trace.guess).map((row) => row.field);
  const better = rest.filter((row) => row.right > trace.guess);
  push('intro', `${total} of the ${total + trace.made} tickets are held back. ${trace.labels.filter((label) => label === other).length} were escalated and ${trace.guess} were not, so the answer ${trace.fallback} alone is right for ${trace.guess} of them.`);
  push('rule', `From the other ${trace.made} tickets a rule is made for ${first.field}: ${list(Object.entries(first.rule).map(([value, label]) => `${value} gives ${label}`))}.`);
  push('score', `That rule is right for ${first.right} of the ${total} held back tickets. It is wrong for ${list(wrong.map((index) => trace.ids[index]))}, which was escalated, and closed by an ${first.values[wrong[0]]}.`);
  push('others', `${list(better.map((row) => `The ${row.field} is right for ${row.right}`))}. The fields ${list(atFallback)} are right for ${trace.guess}: no better than the fallback.`);
  push('flag', `${first.right} of ${total} is above the limit of ${trace.limit}. So ${first.field} is read before any training: it is filled in after the decision, and it is empty in use.`);
  push('totals', `As shipped, all ${trace.shipped.length} fields were features. The check names ${list(trace.fields.filter((row) => row.flagged).map((row) => row.field))}, and it cannot see what ${trace.practice.field} gives away.`);
  push('practice', `Practice variation: ${trace.practice.field} as filled or empty is right for ${trace.practice.asFilled} of ${total}, where its values were right for ${trace.practice.byValue}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  const rows = trace.labels.length;
  const others = trace.fields.length - 1;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    tickets: state('intro', 0.4, 2.0) * rows,
    // For each field, in the order of the report: the rows whose value is written, the rows whose answer is written, and its count.
    values: trace.fields.map((row, index) => (index === 0 ? state('rule', 0.4, 1.6) : state('others', 0.3 + (index - 1) * 1.0, 0.4)) * rows),
    answers: trace.fields.map((row, index) => (index === 0 ? state('score', 0.4, 2.0) : state('others', 0.5 + (index - 1) * 1.0, 0.4)) * rows),
    counts: trace.fields.map((row, index) => (index === 0 ? state('score', 2.8, 0.4) : state('others', 0.9 + (index - 1) * 1.0, 0.2))),
    ruleLine: state('rule', 2.2, 0.5),
    flag: state('flag', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    checkLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    others,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_TICKET = 28, X_LABEL = 84, COLUMNS = [160, 318, 458, 598, 728], X_ANSWER = 78, ROW_TOP = 100, ROW = 24;
export const rowY = (index) => ROW_TOP + index * ROW;
// A value as it is written: an empty text is written as the word empty, and a value that the rule has never seen gets a star.
export const shown = (value, rule) => `${value === '' ? 'empty' : value}${Object.hasOwn(rule, value) ? '' : '*'}`;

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
  const { trace } = scene;
  const total = trace.labels.length;
  const [first] = trace.fields;
  label(ctx, 'eight tickets held back: what each field says about the label, on its own', X_TICKET, 30, INK, 13);
  label(ctx, `for each field, a rule from ${trace.made} other tickets: every value gets the label it most often went with`, X_TICKET, 50, DIM);
  say(scene.ruleLine, `the rule of ${first.field}: ${Object.entries(first.rule).map(([value, answer]) => `${value} gives ${answer}`).join(', ')}`, X_TICKET, 68, INK);

  // The field above the limit stands on a band.
  if (scene.flag > 0) {
    ctx.globalAlpha = scene.flag;
    ctx.fillStyle = BAND;
    trace.fields.forEach((row, column) => { if (row.flagged) ctx.fillRect(COLUMNS[column] - 8, ROW_TOP - 30, 138, total * ROW + 68); });
    ctx.globalAlpha = 1;
  }
  if (scene.tickets > 0) {
    label(ctx, 'ticket', X_TICKET, ROW_TOP - 12, DIM, 9);
    label(ctx, trace.label, X_LABEL, ROW_TOP - 12, DIM, 9);
  }
  trace.ids.forEach((id, index) => {
    const appear = clamp01(scene.tickets - index);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    label(ctx, id, X_TICKET, rowY(index) + 10, DIM);
    label(ctx, trace.labels[index], X_LABEL, rowY(index) + 10, INK);
    ctx.globalAlpha = 1;
  });

  trace.fields.forEach((row, column) => {
    const x = COLUMNS[column];
    if (scene.values[column] > 0) label(ctx, row.field, x, ROW_TOP - 12, INK, 9);
    row.values.forEach((value, index) => {
      const y = rowY(index) + 10;
      say(clamp01(scene.values[column] - index), shown(value, row.rule), x, y, DIM);
      say(clamp01(scene.answers[column] - index), row.answers[index], x + X_ANSWER, y, row.answers[index] === trace.labels[index] ? INK : RED);
    });
    say(scene.counts[column], `${row.right} of ${total} right`, x, rowY(total) + 12, row.flagged && scene.flag > 0 ? GREEN : INK);
    if (row.flagged) say(scene.flag, `above ${trace.limit}: read first`, x, rowY(total) + 28, GREEN, 9.5);
  });

  say(scene.shippedLine, `as shipped, every field was a feature: ${trace.shipped.join(', ')}`, X_TICKET, 372, RED);
  say(scene.checkLine, `the check: ${first.field} alone is right for ${first.right} of ${total}, above the limit; read how this field is made before any training`, X_TICKET, 390, GREEN);
  say(scene.practiceLine, `practice: as filled or empty, ${trace.practice.field} is right for ${trace.practice.asFilled} of ${total}, where its values were right for ${trace.practice.byValue}`, X_TICKET, 408, AMBER);

  // The key.
  label(ctx, `* a value that no rule has seen: it gets the fallback, ${trace.fallback}`, X_TICKET, 450, DIM);
  label(ctx, 'an answer in red is wrong', X_TICKET + 420, 450, RED);
  ctx.globalAlpha = 1;
}
