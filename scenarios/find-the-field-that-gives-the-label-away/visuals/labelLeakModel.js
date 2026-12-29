// The lesson's animation, without a DOM: the same majority, rule_from, right,
// leak_report, and suspects as solution.py (and the presence of the practice
// answer), run on the same tickets (python/fixtures/tickets.json), recorded as
// a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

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

// When each column fills, as [step, from, span]: its values, its answers, and its count.
const VALUES = (index) => (index === 0 ? ['rule', 0.4, 1.6] : ['others', 0.3 + (index - 1) * 1.0, 0.4]);
const ANSWERS = (index) => (index === 0 ? ['score', 0.4, 2.0] : ['others', 0.5 + (index - 1) * 1.0, 0.4]);
const COUNTS = (index) => (index === 0 ? ['score', 2.8, 0.4] : ['others', 0.9 + (index - 1) * 1.0, 0.2]);
// The motion: how far a row or a note drops into its place (or a line of text rises), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the drop of a row, and the closing and the fading of a ring.
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;
// The three lines of the results, as shipped, of the check, and of the practice.
export function linesOf(trace) {
  const total = trace.labels.length, [first] = trace.fields;
  return [`as shipped, every field was a feature: ${trace.shipped.join(', ')}`,
    `the check: ${first.field} alone is right for ${first.right} of ${total}, above the limit; read how this field is made before any training`,
    `practice: as filled or empty, ${trace.practice.field} is right for ${trace.practice.asFilled} of ${total}, where its values were right for ${trace.practice.byValue}`];
}
// The rule of the first field, as its line gives it: each value with the label it gets.
export const ruleParts = (field) => Object.entries(field.rule).map(([value, answer]) => `${value} gives ${answer}`);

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

  // The motion, all of it on the way to the picture that the fields below describe: each ticket, value, and answer drops
  // into its row as it fades in, at the moment the scene writes it, and so does each count, the rule, and the note of the
  // limit; the band grows down from its top as it fades in; each line of the results rises in as it fades in; and rings
  // close on the words that make the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text, `pad` px out, after the text before it, in type of `size` px. Each ring is measured where it
  // is drawn.
  const part = (x, y, before, text, pad, size = 10.5) => ({ kind: 'part', x, y, before, text, pad, size });
  // A row of a column begins to come when the scene's count of rows passes it.
  const sequence = ([kind, from, span]) => Array.from({ length: rows }, (_, index) => state(kind, from + span * index / rows, LAND));
  const [first] = trace.fields, below = rowY(rows) + 12;
  // The tickets: once they stand, each label that the fallback alone gets right, in turn.
  const fallback = trace.labels.map((answer, index) => [answer, index]).filter(([answer]) => answer === trace.fallback);
  const gap = Math.min(0.15, 1.0 / Math.max(1, fallback.length));
  fallback.forEach(([answer, index], k) => ringOn(part(X_LABEL, rowY(index) + 10, '', answer, 2), INK, 'intro', 2.6 + gap * k, 3.0 + gap * k));
  // The rule: each value with the label it gets, in turn, once the line stands.
  const parts = ruleParts(first), step = Math.min(0.5, 0.7 / Math.max(1, parts.length - 1));
  parts.forEach((one, k) => ringOn(part(X_TICKET, 68, `the rule of ${first.field}: ${parts.slice(0, k).map((before) => `${before}, `).join('')}`, one, 2), INK, 'rule', 2.8 + step * k, 3.2 + step * k));
  // The score: each wrong answer, and the value that it came from, once its row is in place; then the count.
  first.answers.forEach((answer, index) => {
    if (answer === trace.labels[index]) return;
    const from = ANSWERS(0)[1] + ANSWERS(0)[2] * index / rows + LAND + 0.05;
    ringOn(part(COLUMNS[0] + X_ANSWER, rowY(index) + 10, '', answer, 2), RED, 'score', from, from + 0.4);
    ringOn(part(COLUMNS[0], rowY(index) + 10, '', shown(first.values[index], first.rule), 2), INK, 'score', from, from + 0.4);
  });
  ringOn(part(COLUMNS[0], below, '', `${first.right} of ${rows} right`, 2), INK, 'score', 3.3, 3.7);
  // The limit: the count of each field above it with its note, and then its name.
  trace.fields.forEach((row, column) => {
    if (!row.flagged) return;
    ringOn(part(COLUMNS[column], below, '', `${row.right} of ${rows} right`, 2), GREEN, 'flag', 1.2, 1.6);
    ringOn(part(COLUMNS[column], below + 16, '', `above ${trace.limit}: read first`, 2, 9.5), GREEN, 'flag', 1.2, 1.6);
    ringOn(part(COLUMNS[column], ROW_TOP - 12, '', row.field, 2, 9), GREEN, 'flag', 2.1, 2.5);
  });
  // The totals: every field as shipped; then what the check names; then the field whose giving away it cannot see.
  const [shippedText, checkText, practiceText] = linesOf(trace), named = 'as shipped, every field was a feature: '.length;
  ringOn(part(X_TICKET, 372, shippedText.slice(0, named), shippedText.slice(named), 2), RED, 'totals', 1.0, 1.4);
  ringOn(part(X_TICKET, 390, 'the check: ', checkText.slice('the check: '.length, checkText.indexOf(';')), 2), GREEN, 'totals', 2.0, 2.4);
  const hidden = trace.fields.findIndex((row) => row.field === trace.practice.field);
  if (hidden >= 0) {
    ringOn(part(COLUMNS[hidden], ROW_TOP - 12, '', trace.practice.field, 2, 9), AMBER, 'totals', 2.9, 3.3);
    ringOn(part(COLUMNS[hidden], below, '', `${trace.fields[hidden].right} of ${rows} right`, 2), AMBER, 'totals', 2.9, 3.3);
  }
  // The practice: what the field gives away as filled or empty, and then what its values gave.
  const comma = practiceText.indexOf(', where');
  ringOn(part(X_TICKET, 408, 'practice: ', practiceText.slice('practice: '.length, comma), 2), AMBER, 'practice', 1.2, 1.6);
  ringOn(part(X_TICKET, 408, practiceText.slice(0, comma + 2), practiceText.slice(comma + 2), 2), AMBER, 'practice', 2.1, 2.5);
  if (hidden >= 0) ringOn(part(COLUMNS[hidden], below, '', `${trace.fields[hidden].right} of ${rows} right`, 2), AMBER, 'practice', 2.1, 2.5);
  const motion = { rings,
    tickets: sequence(['intro', 0.4, 2.0]),
    values: trace.fields.map((row, index) => sequence(VALUES(index))),
    answers: trace.fields.map((row, index) => sequence(ANSWERS(index))),
    counts: trace.fields.map((row, index) => state(COUNTS(index)[0], COUNTS(index)[1], LAND)),
    band: state('flag', 0.5, 0.6),
    texts: { ruleLine: state('rule', 2.2, 0.5), note: state('flag', 0.5, 0.6), shippedLine: state('totals', 0.5, 0.5), checkLine: state('totals', 1.4, 0.5), practiceLine: state('practice', 0.6, 0.5) } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    tickets: state('intro', 0.4, 2.0) * rows,
    // For each field, in the order of the report: the rows whose value is written, the rows whose answer is written, and its count.
    values: trace.fields.map((row, index) => state(...VALUES(index)) * rows),
    answers: trace.fields.map((row, index) => state(...ANSWERS(index)) * rows),
    counts: trace.fields.map((row, index) => state(...COUNTS(index))),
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

// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot, a sign being
// 0.6 of the size of its type.
const SIGN = { 9: 5.4, 9.5: 5.7, 10.5: 6.3 };
export const widthOf = (ctx, text, size = 10.5) => { ctx.font = `${size}px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * SIGN[size]; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], tickets: [], values: [], answers: [], counts: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a part of a line of text, from the left of its first sign to the right of its last, `pad` px out,
// as high as its type.
function boxOf(ctx, ring) {
  const left = ring.x + widthOf(ctx, ring.before, ring.size), high = ring.size === 10.5 ? 15 : 13;
  return [left - ring.pad, ring.y - high + 4, widthOf(ctx, ring.text, ring.size) + 2 * ring.pad, high];
}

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
  const m = scene.motion || REST;
  // How far a part still has to drop into its place, and a line of the results to rise.
  const fall = (progress) => away(progress);
  const rise = (key) => away(got(m.texts, key));
  // A text that drops into its place as it fades in: at 1 it is in its place, in full.
  const put = (progress, text, x, y, color, size = 10.5) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    label(ctx, text, x, y - away(progress), color, size);
    ctx.globalAlpha = 1;
  };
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
  say(scene.ruleLine, `the rule of ${first.field}: ${ruleParts(first).join(', ')}`, X_TICKET, 68 - away(got(m.texts, 'ruleLine')), INK);

  // The field above the limit stands on a band, which grows down from its top.
  if (scene.flag > 0) {
    const grown = got(m, 'band');
    ctx.globalAlpha = scene.flag;
    ctx.fillStyle = BAND;
    trace.fields.forEach((row, column) => { if (row.flagged) ctx.fillRect(COLUMNS[column] - 8, ROW_TOP - 30, 138, (total * ROW + 68) * (grown === 1 ? 1 : ease(grown))); });
    ctx.globalAlpha = 1;
  }
  if (scene.tickets > 0) {
    put(got(m.tickets, 0), 'ticket', X_TICKET, ROW_TOP - 12, DIM, 9);
    put(got(m.tickets, 0), trace.label, X_LABEL, ROW_TOP - 12, DIM, 9);
  }
  trace.ids.forEach((id, index) => {
    const appear = clamp01(scene.tickets - index);
    if (appear <= 0) return;
    const y = rowY(index) + 10 - fall(got(m.tickets, index));
    ctx.globalAlpha = appear;
    label(ctx, id, X_TICKET, y, DIM);
    label(ctx, trace.labels[index], X_LABEL, y, INK);
    ctx.globalAlpha = 1;
  });

  trace.fields.forEach((row, column) => {
    const x = COLUMNS[column];
    if (scene.values[column] > 0) put(got(m.values[column], 0), row.field, x, ROW_TOP - 12, INK, 9);
    row.values.forEach((value, index) => {
      const y = rowY(index) + 10;
      say(clamp01(scene.values[column] - index), shown(value, row.rule), x, y - fall(got(m.values[column], index)), DIM);
      say(clamp01(scene.answers[column] - index), row.answers[index], x + X_ANSWER, y - fall(got(m.answers[column], index)), row.answers[index] === trace.labels[index] ? INK : RED);
    });
    say(scene.counts[column], `${row.right} of ${total} right`, x, rowY(total) + 12 - fall(got(m.counts, column)), row.flagged && scene.flag > 0 ? GREEN : INK);
    if (row.flagged) say(scene.flag, `above ${trace.limit}: read first`, x, rowY(total) + 28 - away(got(m.texts, 'note')), GREEN, 9.5);
  });

  const [shippedText, checkText, practiceText] = linesOf(trace);
  say(scene.shippedLine, shippedText, X_TICKET, 372 + rise('shippedLine'), RED);
  say(scene.checkLine, checkText, X_TICKET, 390 + rise('checkLine'), GREEN);
  say(scene.practiceLine, practiceText, X_TICKET, 408 + rise('practiceLine'), AMBER);

  // The key.
  label(ctx, `* a value that no rule has seen: it gets the fallback, ${trace.fallback}`, X_TICKET, 450, DIM);
  label(ctx, 'an answer in red is wrong', X_TICKET + 420, 450, RED);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const box = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(box[0] - out, box[1] - out, box[2] + 2 * out, box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
