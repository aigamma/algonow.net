// The lesson animation must replay the real check: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, majority, ruleFrom, right, leakReport, suspects, presence, shown,
  X_TICKET, X_LABEL, COLUMNS, X_ANSWER, ROW_TOP, ROW, rowY, W, H, DROP, CLOSE_IN } from '../scenarios/find-the-field-that-gives-the-label-away/visuals/labelLeakModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/find-the-field-that-gives-the-label-away/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { records: RECORDS, label: LABEL, limit: LIMIT } = data;
const FIT = RECORDS.filter((record, index) => index % 2 === 0);
const HELD = RECORDS.filter((record, index) => index % 2 === 1);
const FIELDS = ['id', 'channel', 'plan', 'resolved_by', 'incident_id'];
const REPORT = [['resolved_by', 7], ['plan', 6], ['channel', 5], ['id', 5], ['incident_id', 5]];
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The answer of one field for one record another way: the labels that went with its value are counted in an object, and
// the most frequent wins, the first in the alphabet of several.
function answerAnotherWay(fit, record, field) {
  const mostFrequent = (records) => {
    const counts = {};
    for (const one of records) counts[one[LABEL]] = (counts[one[LABEL]] ?? 0) + 1;
    return Object.keys(counts).sort((one, other) => counts[other] - counts[one] || (one < other ? -1 : 1))[0];
  };
  const same = fit.filter((one) => one[field] === record[field]);
  return same.length > 0 ? mostFrequent(same) : mostFrequent(fit);
}
const rightAnotherWay = (fit, held, field) => held.filter((record) => answerAnotherWay(fit, record, field) === record[LABEL]).length;
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const cell = (picture, x, index) => picture.written.filter((entry) => near(entry.x, x) && near(entry.y, rowY(index) + 10)).map((entry) => [entry.text, entry.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(leakReport(FIT, HELD, FIELDS, LABEL), REPORT);
  assert.deepEqual(leakReport(FIT, HELD, [...FIELDS].reverse(), LABEL), REPORT, 'the best first, and equal fields in the order of the alphabet, whatever order they came in');
  for (const [fit, held] of [[FIT, HELD], [HELD, FIT], [RECORDS.slice(0, 5), RECORDS.slice(5)], [FIT, FIT]]) {
    for (const field of FIELDS) {
      const rule = ruleFrom(fit, field, LABEL);
      const fallback = majority(fit.map((record) => record[LABEL]));
      assert.equal(right(rule, held, field, LABEL, fallback), rightAnotherWay(fit, held, field), `${field}: what its rule gets right`);
      for (const record of held) assert.equal(rule.has(record[field]) ? rule.get(record[field]) : fallback, answerAnotherWay(fit, record, field), `${field} for ${record.id}`);
    }
  }
  assert.deepEqual([majority(['no', 'yes', 'no']), majority(['yes', 'no']), majority(['no', 'yes']), majority(['b', 'c', 'a', 'c', 'a']), majority([])], ['no', 'no', 'no', 'a', null]);
  assert.deepEqual([Object.fromEntries(ruleFrom(FIT, 'resolved_by', LABEL)), Object.fromEntries(ruleFrom(FIT, 'plan', LABEL)), Object.fromEntries(ruleFrom(FIT, 'channel', LABEL))],
    [{ agent: 'no', engineer: 'yes' }, { free: 'no', team: 'yes', pro: 'no' }, { email: 'no', web: 'no', chat: 'no' }]);
  assert.deepEqual([suspects(REPORT, 8, 0.8), suspects(REPORT, 8, 0.7), suspects(REPORT, 8, 0.875), suspects(REPORT, 0, 0.8), Object.fromEntries(leakReport(FIT, FIT, FIELDS, LABEL)).id], [['resolved_by'], ['resolved_by', 'plan'], [], [], 8]);
  const before = JSON.stringify(RECORDS);
  const marked = presence(RECORDS, 'incident_id');
  assert.deepEqual([marked.map((record) => record.incident_id), JSON.stringify(RECORDS) === before, marked[0] !== RECORDS[0], presence([{ x: 0 }, { x: '' }, { x: null }, { x: '0' }, { x: false }], 'x').map((record) => record.x)],
    [RECORDS.map((record) => record[LABEL] === 'yes'), true, true, [true, false, false, true, true]], 'as filled or empty: new records, and only an empty text and null are empty');
  assert.equal(right(ruleFrom(presence(FIT, 'incident_id'), 'incident_id', LABEL), presence(HELD, 'incident_id'), 'incident_id', LABEL, 'no'), 8);
  assert.deepEqual([RECORDS.length, LABEL, LIMIT, Object.keys(RECORDS[0])], [16, 'escalated', 0.8, ['id', 'channel', 'plan', 'resolved_by', 'incident_id', 'escalated']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'rule', 'score', 'others', 'flag', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 of the 16 tickets are held back. 3 were escalated and 5 were not, so the answer no alone is right for 5 of them', 'a rule is made for resolved_by: agent gives no, and engineer gives yes',
    'That rule is right for 7 of the 8 held back tickets. It is wrong for t08, which was escalated, and closed by an agent', 'The plan is right for 6. The fields channel, id, and incident_id are right for 5: no better than the fallback',
    '7 of 8 is above the limit of 0.8. So resolved_by is read before any training', 'As shipped, all 5 fields were features. The check names resolved_by', 'incident_id as filled or empty is right for 8 of 8, where its values were right for 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['16 tickets: 8 to make each rule, and 8 held back to score it', 'the label is escalated; the most frequent label is no, which is right for 5 of the 8 held back', 'resolved_by  2       7 of 8, above the limit: read how this field is made',
    'plan         3       6 of 8', 'channel      3       5 of 8', 'id           8       5 of 8', 'incident_id  4       5 of 8', 'as shipped, every field was a feature: id, channel, plan, resolved_by, incident_id', 'read before training: resolved_by']) assert.ok(output.includes(printed), printed);
  for (const printed of ['by its value     4       5 of 8', 'filled or empty  2       8 of 8, above the limit: read how this field is made']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each column gives, for every ticket that is held back, the value of its field and the answer of its rule, in red when the answer is wrong', () => {
  const end = drawn(timeline.duration);
  REPORT.forEach(([field], column) => {
    const rule = Object.fromEntries(ruleFrom(FIT, field, LABEL));
    HELD.forEach((record, index) => {
      const value = record[field];
      const answer = answerAnotherWay(FIT, record, field);
      const seen = FIT.some((one) => one[field] === value);
      assert.deepEqual(cell(end, COLUMNS[column], index), [[`${value === '' ? 'empty' : value}${seen ? '' : '*'}`, DIM]], `${field} of ${record.id}`);
      assert.deepEqual(cell(end, COLUMNS[column] + X_ANSWER, index), [[answer, answer === record[LABEL] ? INK : RED]], `what the rule of ${field} says about ${record.id}`);
      assert.equal(shown(value, rule), `${value === '' ? 'empty' : value}${seen ? '' : '*'}`);
    });
    assert.ok(end.written.some((entry) => entry.text === field && entry.x === COLUMNS[column] && near(entry.y, ROW_TOP - 12)), `the name of ${field} over its column`);
  });
  HELD.forEach((record, index) => {
    assert.deepEqual([cell(end, X_TICKET, index), cell(end, X_LABEL, index)], [[[record.id, DIM]], [[record[LABEL], INK]]], `the ticket ${record.id} and its label`);
  });
  const stars = end.written.filter((entry) => entry.text.endsWith('*') && entry.y < rowY(8));
  assert.deepEqual([stars.filter((entry) => entry.x === COLUMNS[3]).length, stars.filter((entry) => entry.x === COLUMNS[4]).map((entry) => entry.text), stars.length, end.written.filter((entry) => entry.text === 'empty').length], [8, ['i-312*', 'i-320*', 'i-327*'], 11, 5],
    'every id that is held back is new, and so are the three incident ids');
  assert.deepEqual([rowY(0), rowY(1) - rowY(0), COLUMNS.every((x, index) => index === 0 || x - COLUMNS[index - 1] >= X_ANSWER + 40), COLUMNS[4] + X_ANSWER + 30 <= W], [ROW_TOP, ROW, true, true]);
});

test('under each column stands its count, in the order of the report, and the field above the limit stands on a band', () => {
  const end = drawn(timeline.duration);
  REPORT.forEach(([field, count], column) => {
    const flagged = count / 8 > LIMIT;
    assert.ok(end.written.some((entry) => entry.text === `${count} of 8 right` && entry.x === COLUMNS[column] && near(entry.y, rowY(8) + 12) && entry.color === (flagged ? GREEN : INK)), `the count of ${field}`);
    const red = end.written.filter((entry) => near(entry.x, COLUMNS[column] + X_ANSWER) && entry.color === RED && entry.y < rowY(8)).length;
    assert.equal(red, 8 - count, `${field}: one red answer for each wrong one`);
    assert.equal(count, rightAnotherWay(FIT, HELD, field));
  });
  assert.deepEqual(end.written.filter((entry) => / of 8 right$/.test(entry.text)).map((entry) => entry.text), ['7 of 8 right', '6 of 8 right', '5 of 8 right', '5 of 8 right', '5 of 8 right'], 'the best field first');
  const bands = end.rects.filter((rect) => rect.color === BAND);
  assert.deepEqual(bands.map((rect) => [rect.x <= COLUMNS[0], rect.x + rect.w >= COLUMNS[0] + X_ANSWER + 20, rect.x + rect.w < COLUMNS[1], rect.y <= ROW_TOP - 20, rect.y + rect.h >= rowY(8) + 30]), [[true, true, true, true, true]], 'one band, around the first column and its count');
  assert.deepEqual(end.written.filter((entry) => entry.text.startsWith('above ')).map((entry) => [entry.text, entry.x, entry.color]), [['above 0.8: read first', COLUMNS[0], GREEN]]);
  assert.deepEqual(trace.fields.map((row) => [row.field, row.flagged]), [['resolved_by', true], ['plan', false], ['channel', false], ['id', false], ['incident_id', false]]);
});

test('the steps come in order: the tickets, the rule of one field, its answers and its count, the other fields, and then the limit', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.values[0] > 0) assert.ok(near(now.tickets, 8), where);
    if (now.answers[0] > 0) assert.ok(near(now.values[0], 8) && now.ruleLine === 1, `the rule is told before it is scored ${where}`);
    if (now.counts[0] > 0) assert.ok(near(now.answers[0], 8), where);
    for (let column = 1; column < 5; column += 1) {
      if (now.values[column] > 0) assert.equal(now.counts[column - 1], 1, `the fields come one after another ${where}`);
      if (now.counts[column] > 0) assert.ok(near(now.answers[column], 8) && near(now.values[column], 8), where);
    }
    if (now.flag > 0) assert.equal(now.counts[4], 1, where);
    if (now.shippedLine > 0) assert.equal(now.flag, 1, where);
    if (now.checkLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.checkLine, 1, where);
  }
  const ruled = drawn(endOf('rule'));
  assert.deepEqual([ruled.written.filter((entry) => entry.x === COLUMNS[0] && entry.y > ROW_TOP && entry.y < rowY(8)).length, ruled.written.filter((entry) => near(entry.x, COLUMNS[0] + X_ANSWER)).length, ruled.written.filter((entry) => entry.x === COLUMNS[1]).length,
    ruled.written.some((entry) => entry.text === 'the rule of resolved_by: agent gives no, engineer gives yes')], [8, 0, 0, true], 'the values of the first field and its rule, before any answer');
  const scored = drawn(endOf('score'));
  assert.deepEqual([scored.written.filter((entry) => near(entry.x, COLUMNS[0] + X_ANSWER)).length, scored.written.filter((entry) => / of 8 right$/.test(entry.text)).length, scored.written.filter((entry) => COLUMNS.slice(1).includes(entry.x)).length, scored.rects.filter((rect) => rect.color === BAND).length], [8, 1, 0, 0]);
  const others = drawn(endOf('others'));
  assert.deepEqual([others.written.filter((entry) => / of 8 right$/.test(entry.text)).map((entry) => entry.color), others.rects.filter((rect) => rect.color === BAND).length, others.written.some((entry) => entry.text.startsWith('above '))], [[INK, INK, INK, INK, INK], 0, false], 'no field is marked before the limit is told');
});

test('the final scene holds every column, the band, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.tickets, end.values, end.answers, end.counts, end.ruleLine, end.flag, end.shippedLine, end.checkLine, end.practiceLine], [8, [8, 8, 8, 8, 8], [8, 8, 8, 8, 8], [1, 1, 1, 1, 1], 1, 1, 1, 1, 1]);
  assert.deepEqual([end.trace.fallback, end.trace.guess, end.trace.made, end.trace.ids, end.trace.labels, end.trace.shipped, end.trace.practice], ['no', 5, 8, ['t02', 't04', 't06', 't08', 't10', 't12', 't14', 't16'], ['no', 'yes', 'no', 'yes', 'no', 'yes', 'no', 'no'], FIELDS, { field: 'incident_id', byValue: 5, asFilled: 8 }]);
  assert.deepEqual(end.trace.fields.map((row) => [row.field, row.right]), REPORT);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.tickets, ...now.values, ...now.answers, ...now.counts, now.ruleLine, now.flag, now.shippedLine, now.checkLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['eight tickets held back: what each field says about the label, on its own', 'for each field, a rule from 8 other tickets: every value gets the label it most often went with',
    'the rule of resolved_by: agent gives no, engineer gives yes', 'ticket', 'escalated', 'resolved_by', 'plan', 'channel', 'id', 'incident_id',
    'as shipped, every field was a feature: id, channel, plan, resolved_by, incident_id',
    'the check: resolved_by alone is right for 7 of 8, above the limit; read how this field is made before any training',
    'practice: as filled or empty, incident_id is right for 8 of 8, where its values were right for 5',
    '* a value that no rule has seen: it gets the fallback, no', 'an answer in red is wrong']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
  assert.equal(texts.filter((text) => text === 'yes' || text === 'no').length, 8 + 5 * 8, 'eight labels, and forty answers');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, picture]) => [t, picture.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A text that fades in from little (below `start`) to full, never back.
const fades = (frames, find, what, start = 0.2) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < start && alphas.at(-1) === 1, `${what} fades in as it comes`);
};
// A rectangle that grows down from its top to its full height, smoothly; gives when it was first drawn.
const growing = (frames, find, full, what) => {
  const items = frames.map(([t, picture]) => [t, picture.rects.find((rect) => rect.alpha > 0 && find(rect))]).filter(([, rect]) => rect);
  const heights = items.map(([, rect]) => rect.h);
  assert.ok(heights.length > 0, `${what} is drawn`);
  oneWay(heights, `${what}, growing`);
  assert.ok(howMany(heights) >= 5 && heights[0] < full / 4 && within(heights.at(-1), full), `${what} grows to its full height`);
  smooth(heights, what);
  return items[0][0];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 0.6 of the size of its type: the box of a part of a
// line of text, `pad` px out.
const SIGNS = { 9: 5.4, 9.5: 5.7, 10.5: 6.3 };
const partBox = (x, y, before, text, pad, size = 10.5) => { const high = size === 10.5 ? 15 : 13; return [x + before.length * SIGNS[size] - pad, y - high + 4, text.length * SIGNS[size] + 2 * pad, high]; };
// A text found by its text and where it rests, anywhere from DROP px above it.
const dropping = (text, x, y) => (item) => item.text === text && within(item.x, x, 1e-6) && item.y <= y && item.y >= y - DROP;
// In every frame, the texts at `x` among the rows of the table, their names included, are where they rest.
const RESTS = [ROW_TOP - 12, ...trace.ids.map((id, index) => rowY(index) + 10)];
const standsAt = (frames, x) => frames.every(([, picture]) => picture.texts.filter((item) => within(item.x, x) && item.y > ROW_TOP - 30 && item.y < rowY(trace.ids.length)).every((item) => RESTS.some((y) => within(item.y, y))));

test('in motion each ticket drops into its row as it fades in, its label with it, one after another from the top, the names of the columns with the first; then a white ring closes on each label that the fallback alone gets right, in turn', () => {
  const frames = framesOf(beatOf('intro'));
  const came = trace.ids.map((id, index) => {
    const rest = rowY(index) + 10;
    const own = settles(frames, dropping(id, X_TICKET, rest), rest, `the ticket ${id}`);
    assert.ok(within(settles(frames, dropping(trace.labels[index], X_LABEL, rest), rest, `the label of ${id}`), own), `the label of ${id} drops with it`);
    fades(frames, dropping(id, X_TICKET, rest), `the ticket ${id}`);
    return own;
  });
  oneWay(came, 'the tickets, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('intro', 0.4), 0.03), 'one after another, the first as the step begins to fill');
  for (const [text, x] of [['ticket', X_TICKET], [LABEL, X_LABEL]]) {
    assert.ok(within(settles(frames, dropping(text, x, ROW_TOP - 12), ROW_TOP - 12, `the name ${text}`), came[0]), `the name ${text} drops with the first ticket`);
    fades(frames, dropping(text, x, ROW_TOP - 12), `the name ${text}`);
  }
  const fallback = trace.labels.map((answer, index) => [answer, index]).filter(([answer]) => answer === trace.fallback);
  const rings = fallback.map(([answer, index]) => closesOn(frames, INK, partBox(X_LABEL, rowY(index) + 10, '', answer, 2), `the label of ${trace.ids[index]}`));
  oneWay(rings, 'the labels, from the top');
  assert.ok(fallback.length === 5 && howMany(rings) === 5 && rings[0] > came[7] + 0.35, 'five labels, one after another, once every ticket stands');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion the values of the first field drop into their rows as they fade in, one after another, its name with the first; then its rule drops in, and a white ring closes on each value and the label it gets, in turn, while the tickets stand still', () => {
  const frames = framesOf(beatOf('rule'));
  const [first] = trace.fields;
  const came = first.values.map((value, index) => {
    const rest = rowY(index) + 10, text = shown(value, first.rule);
    const own = settles(frames, dropping(text, COLUMNS[0], rest), rest, `the ${first.field} of ${trace.ids[index]}`);
    fades(frames, dropping(text, COLUMNS[0], rest), `the ${first.field} of ${trace.ids[index]}`);
    return own;
  });
  oneWay(came, 'the values, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('rule', 0.4), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping(first.field, COLUMNS[0], ROW_TOP - 12), ROW_TOP - 12, 'the name of the field'), came[0]), 'the name drops with the first value');
  fades(frames, dropping(first.field, COLUMNS[0], ROW_TOP - 12), 'the name of the field');
  const text = 'the rule of resolved_by: agent gives no, engineer gives yes';
  const line = settles(frames, dropping(text, X_TICKET, 68), 68, 'the rule', false, 0.6);
  fades(frames, dropping(text, X_TICKET, 68), 'the rule');
  const rings = [['the rule of resolved_by: ', 'agent gives no'], ['the rule of resolved_by: agent gives no, ', 'engineer gives yes']].map(([before, part]) => closesOn(frames, INK, partBox(X_TICKET, 68, before, part, 2), part));
  assert.ok(line > came[7] && rings[0] > line + 0.5 && within(rings[1] - rings[0], 0.5, 0.03), 'the values, the rule, and then each of its parts, half a second apart');
  assert.ok(standsAt(frames, X_TICKET) && standsAt(frames, X_LABEL), 'the tickets stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the answers of the first rule drop into their rows as they fade in, one after another; a red ring closes on each wrong answer once its row is in place, and a white ring on the value it came from; then the count drops in, and a white ring closes on it', () => {
  const frames = framesOf(beatOf('score'));
  const [first] = trace.fields;
  const x = COLUMNS[0] + X_ANSWER;
  const came = first.answers.map((answer, index) => {
    const rest = rowY(index) + 10;
    const own = settles(frames, dropping(answer, x, rest), rest, `the answer for ${trace.ids[index]}`);
    fades(frames, dropping(answer, x, rest), `the answer for ${trace.ids[index]}`);
    return own;
  });
  oneWay(came, 'the answers, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('score', 0.4), 0.03), 'one after another');
  const wrong = first.answers.map((answer, index) => [answer, index]).filter(([answer, index]) => answer !== trace.labels[index]);
  for (const [answer, index] of wrong) {
    const ring = closesOn(frames, RED, partBox(x, rowY(index) + 10, '', answer, 2), `the wrong answer for ${trace.ids[index]}`);
    assert.ok(within(closesOn(frames, INK, partBox(COLUMNS[0], rowY(index) + 10, '', shown(first.values[index], first.rule), 2), `the value of ${trace.ids[index]}`), ring), 'its value with it');
    assert.ok(ring > came[index] + 0.35 && ring - came[index] < 0.45, `${trace.ids[index]} is ringed once its row is in place`);
  }
  const count = settles(frames, dropping('7 of 8 right', COLUMNS[0], rowY(8) + 12), rowY(8) + 12, 'the count');
  fades(frames, dropping('7 of 8 right', COLUMNS[0], rowY(8) + 12), 'the count');
  const ring = closesOn(frames, INK, partBox(COLUMNS[0], rowY(8) + 12, '', '7 of 8 right', 2), 'the count');
  assert.ok(wrong.length === 1 && count > came[7] + 0.35 && ring > count + 0.4, 'one wrong answer; then the count, and then its ring');
  assert.ok(standsAt(frames, COLUMNS[0]) && standsAt(frames, X_LABEL), 'the values and the labels stand still');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('in motion each other field comes in turn: its values and then its answers drop into their rows as they fade in, its name with its first value, and then its count; nothing is ringed, and the first field stands still', () => {
  const frames = framesOf(beatOf('others'));
  const starts = trace.fields.slice(1).map((row, k) => {
    const x = COLUMNS[k + 1];
    const values = row.values.map((value, index) => settles(frames, dropping(shown(value, row.rule), x, rowY(index) + 10), rowY(index) + 10, `the ${row.field} of ${trace.ids[index]}`));
    const answers = row.answers.map((answer, index) => settles(frames, dropping(answer, x + X_ANSWER, rowY(index) + 10), rowY(index) + 10, `the answer of ${row.field} for ${trace.ids[index]}`));
    row.values.forEach((value, index) => fades(frames, dropping(shown(value, row.rule), x, rowY(index) + 10), `the ${row.field} of ${trace.ids[index]}`, 0.5));
    row.answers.forEach((answer, index) => fades(frames, dropping(answer, x + X_ANSWER, rowY(index) + 10), `the answer of ${row.field} for ${trace.ids[index]}`, 0.5));
    oneWay(values, `the values of ${row.field}`);
    oneWay(answers, `the answers of ${row.field}`);
    assert.ok(howMany(values) === 8 && howMany(answers) === 8 && answers[0] > values[0], `the values of ${row.field} and then its answers, one after another`);
    assert.ok(within(settles(frames, dropping(row.field, x, ROW_TOP - 12), ROW_TOP - 12, `the name ${row.field}`), values[0]), `the name ${row.field} drops with its first value`);
    fades(frames, dropping(row.field, x, ROW_TOP - 12), `the name ${row.field}`, 0.5);
    const count = `${row.right} of 8 right`;
    assert.ok(settles(frames, dropping(count, x, rowY(8) + 12), rowY(8) + 12, `the count of ${row.field}`) > answers[7], `the count of ${row.field} after its answers`);
    fades(frames, dropping(count, x, rowY(8) + 12), `the count of ${row.field}`);
    return values[0];
  });
  assert.ok(starts.every((start, k) => within(start, when('others', 0.3 + k), 0.03)), 'one field a second after another');
  assert.ok(standsAt(frames, COLUMNS[0]) && standsAt(frames, COLUMNS[0] + X_ANSWER), 'the first field stands still');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion the band grows down from its top as it fades in behind the field above the limit, and its note drops in; then green rings close on its count and its note, and then on its name', () => {
  const frames = framesOf(beatOf('flag'));
  const band = growing(frames, (rect) => rect.color === BAND && within(rect.x, COLUMNS[0] - 8) && within(rect.y, ROW_TOP - 30), 8 * ROW + 68, 'the band');
  const alphas = frames.map(([, picture]) => picture.rects.find((rect) => rect.color === BAND && rect.alpha > 0)).filter(Boolean).map((rect) => rect.alpha);
  oneWay(alphas, 'the band, fading in');
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, 'the band fades in as it grows');
  const bands = frames.map(([t, picture]) => [t, picture.rects.find((rect) => rect.color === BAND && rect.alpha > 0)]).filter(([, rect]) => rect);
  assert.ok(bands[0][1].h > 0 && bands.find(([, rect]) => within(rect.h, 8 * ROW + 68))[0] === bands.find(([, rect]) => rect.alpha === 1)[0], 'it grows from its first frame, and is whole as it is opaque');
  const note = settles(frames, dropping('above 0.8: read first', COLUMNS[0], rowY(8) + 28), rowY(8) + 28, 'the note', false, 0.7);
  fades(frames, dropping('above 0.8: read first', COLUMNS[0], rowY(8) + 28), 'the note');
  const count = closesOn(frames, GREEN, partBox(COLUMNS[0], rowY(8) + 12, '', '7 of 8 right', 2), 'the count');
  assert.ok(within(closesOn(frames, GREEN, partBox(COLUMNS[0], rowY(8) + 28, '', 'above 0.8: read first', 2, 9.5), 'the note'), count), 'the note with the count');
  const name = closesOn(frames, GREEN, partBox(COLUMNS[0], ROW_TOP - 12, '', 'resolved_by', 2, 9), 'the name of the field');
  assert.ok(within(band, note) && within(band, when('flag', 0.5), 0.03) && count > band + 0.6 && name > count + 0.8, 'the band and the note, then the count and the note, then the name');
  assert.ok(standsAt(frames, COLUMNS[0]) && standsAt(frames, COLUMNS[1]), 'the columns stand still');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('in motion the line as shipped rises in, and a red ring closes on every field it fed to training; then the line of the check rises in, and a green ring closes on what it finds; then amber rings close on the name and the count of the field whose giving away it cannot see', () => {
  const frames = framesOf(beatOf('totals'));
  const shippedText = `as shipped, every field was a feature: ${FIELDS.join(', ')}`;
  const checkText = 'the check: resolved_by alone is right for 7 of 8, above the limit; read how this field is made before any training';
  const shipped = settles(frames, (item) => item.text === shippedText && item.x === X_TICKET, 372, 'the line as shipped', true, 0.6);
  const red = closesOn(frames, RED, partBox(X_TICKET, 372, 'as shipped, every field was a feature: ', FIELDS.join(', '), 2), 'every field as shipped');
  const check = settles(frames, (item) => item.text === checkText && item.x === X_TICKET, 390, 'the line of the check', true, 0.6);
  const green = closesOn(frames, GREEN, partBox(X_TICKET, 390, 'the check: ', 'resolved_by alone is right for 7 of 8, above the limit', 2), 'what the check finds');
  const name = closesOn(frames, AMBER, partBox(COLUMNS[4], ROW_TOP - 12, '', 'incident_id', 2, 9), 'the name incident_id');
  assert.ok(within(closesOn(frames, AMBER, partBox(COLUMNS[4], rowY(8) + 12, '', '5 of 8 right', 2), 'the count of incident_id'), name), 'its count with it');
  assert.ok(red > shipped + 0.45 && check > red && green > check + 0.5 && name > green + 0.8, 'the line, its ring, the check, its ring, and then the field it cannot see');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion the line of the practice rises in; then an amber ring closes on what the field gives away as filled or empty, and then on what its values gave, with its count', () => {
  const frames = framesOf(beatOf('practice'));
  const text = 'practice: as filled or empty, incident_id is right for 8 of 8, where its values were right for 5';
  const line = settles(frames, (item) => item.text === text && item.x === X_TICKET, 408, 'the line of the practice', true, 0.6);
  const filled = closesOn(frames, AMBER, partBox(X_TICKET, 408, 'practice: ', 'as filled or empty, incident_id is right for 8 of 8', 2), 'what it gives away as filled or empty');
  const values = closesOn(frames, AMBER, partBox(X_TICKET, 408, 'practice: as filled or empty, incident_id is right for 8 of 8, ', 'where its values were right for 5', 2), 'what its values gave');
  assert.ok(within(closesOn(frames, AMBER, partBox(COLUMNS[4], rowY(8) + 12, '', '5 of 8 right', 2), 'the count of incident_id'), values), 'with its count');
  assert.ok(filled > line + 0.5 && values > filled + 0.8, 'the line, what it gives away, and then what its values gave');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.tickets, ...motion.values.flat(), ...motion.answers.flat(), ...motion.counts, motion.band, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 + 40 + 40 + 5 + 1 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other tickets too every step ends on the picture at rest; two wrong answers are each ringed with their values, two fields above the limit each get a band and rings, and with none above it there is no band and no green ring', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variant = (given) => { const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const two = variant({ ...data, limit: 0.7, records: RECORDS.map((record) => (record.id === 't14' ? { ...record, resolved_by: 'engineer' } : record)) });
  const none = variant({ ...data, limit: 0.9 });
  for (const given of [two, none]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (given, kind) => framesOf(given.line.beats.find((beat) => beat.kind === kind), given.of);
  assert.deepEqual(two.traced.fields.map((row) => [row.field, row.right, row.flagged]), [['plan', 6, true], ['resolved_by', 6, true], ['channel', 5, false], ['id', 5, false], ['incident_id', 5, false]]);
  const score = framesIn(two, 'score');
  for (const [index, answer, value] of [[3, 'no', 'pro'], [6, 'yes', 'team']]) {
    closesOn(score, RED, partBox(COLUMNS[0] + X_ANSWER, rowY(index) + 10, '', answer, 2), `the wrong answer for ${two.traced.ids[index]}`);
    closesOn(score, INK, partBox(COLUMNS[0], rowY(index) + 10, '', value, 2), `the value of ${two.traced.ids[index]}`);
  }
  assert.equal(ringsOf(score).length, 5, 'two wrong answers, their values, and the count');
  const flag = framesIn(two, 'flag');
  for (const [column, field] of [[0, 'plan'], [1, 'resolved_by']]) {
    growing(flag, (rect) => rect.color === BAND && within(rect.x, COLUMNS[column] - 8), 8 * ROW + 68, `the band of ${field}`);
    closesOn(flag, GREEN, partBox(COLUMNS[column], rowY(8) + 12, '', '6 of 8 right', 2), `the count of ${field}`);
    closesOn(flag, GREEN, partBox(COLUMNS[column], rowY(8) + 28, '', 'above 0.7: read first', 2, 9.5), `the note of ${field}`);
    closesOn(flag, GREEN, partBox(COLUMNS[column], ROW_TOP - 12, '', field, 2, 9), `the name ${field}`);
  }
  assert.equal(ringsOf(flag).length, 6, 'the count, the note, and the name of each');
  const bare = framesIn(none, 'flag');
  assert.ok(bare.every(([, shot]) => !shot.rects.some((rect) => rect.color === BAND)) && ringsOf(bare).length === 0, 'none above the limit: no band and no ring');
});
