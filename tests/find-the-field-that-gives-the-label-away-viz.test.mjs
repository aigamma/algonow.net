// The lesson animation must replay the real check: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, majority, ruleFrom, right, leakReport, suspects, presence, shown,
  X_TICKET, X_LABEL, COLUMNS, X_ANSWER, ROW_TOP, ROW, rowY, W, H } from '../scenarios/find-the-field-that-gives-the-label-away/visuals/labelLeakModel.js';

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
