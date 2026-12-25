// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, typeName, kindName, profile, schemaDrift, shippedCheck, verdictsOf, W, H } from '../scenarios/detect-schema-drift-between-batches/visuals/driftModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/detect-schema-drift-between-batches/python/fixtures/batches.json');
const expected = read('../scenarios/detect-schema-drift-between-batches/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const sorted = (set) => [...set].sort();

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(['a', 3, 3.5, null, true, [1], { k: 1 }, '0.82'].map(typeName), ['str', 'int', 'float', 'NoneType', 'bool', 'list', 'dict', 'str']);
  assert.deepEqual([3, 3.5, true, '7', null].map(kindName), ['number', 'number', 'bool', 'str', 'NoneType']);
  const fresh = profile(data.new);
  assert.deepEqual(sorted(fresh.types.score), ['float', 'str']);
  assert.deepEqual(sorted(fresh.types.label), ['NoneType', 'str']);
  assert.deepEqual(fresh.counts, { id: 4, text: 4, label: 3, score: 4, channel: 4, ms: 4 });
  assert.deepEqual(schemaDrift(data.old, data.new), { added: ['channel'], removed: ['source'], retyped: ['label', 'ms', 'score'], partial: ['label'] });
  assert.deepEqual(schemaDrift(data.old, data.old), { added: [], removed: [], retyped: [], partial: [] });
  assert.deepEqual(schemaDrift(data.old, data.new, kindName).retyped, ['label', 'score']);
  assert.equal(shippedCheck(data.new), true);
  assert.equal(shippedCheck([{ id: 'x' }]), false);
  assert.throws(() => schemaDrift([], data.new), /both batches need at least one record/);
  assert.deepEqual(trace.fields.map((field) => verdictsOf(trace, field)),
    [['added'], ['same'], ['retyped', 'partial'], ['retyped'], ['retyped'], ['removed'], ['same']]);
  assert.equal(data.new.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under two seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 2 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'profile', 'profile', 'compare', 'compare', 'compare', 'compare', 'compare', 'failure', 'practice']);
  assert.deepEqual(timeline.beats.filter((beat) => beat.kind === 'compare').map((beat) => beat.label), ['rename', 'score', 'label', 'ms', 'same']);
  const compared = timeline.beats.filter((beat) => beat.kind === 'compare').flatMap((beat) => beat.fields);
  assert.deepEqual(compared.slice().sort(), trace.fields, 'every field is compared exactly once');
  assert.ok(beatOf('profile', 'new').duration > beatOf('profile', 'old').duration, 'four records take longer to read than three');
});

test('captions state the measured type names, counts, and findings', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Yesterday\'s batch has 3 records and today\'s has 4',
    'What shipped checks only that every record has an id and a text, and both batches pass',
    'Profile the old batch: for each field, the set of type names seen, and the records that carry it. 6 fields, each in all 3 records, one type each',
    'label collects NoneType and str; ms collects float and int; score collects float and str. And label is in 3 of 4 records',
    'source is in the old profile only, and channel is in the new one only. A rename shows up as one field removed and one field added',
    'score: float became float and str. 2 of today\'s values are text: "0.82" and "0.79"',
    'label: str became NoneType and str. One record holds None, and one has no label at all: retyped and partial',
    'ms: int became float and int. It is reported too, although both are numbers',
    'id and text: the same type in both batches, in every record',
    'The filter on score, run on today\'s batch, stops at record b2: \'>=\' not supported between instances of \'str\' and \'float\'',
    'Practice variation: int and float count as one kind, number. ms drops out of the report; label and score remain']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each batch is read one record at a time, and the table shows exactly what has been read', () => {
  const oldBeat = beatOf('profile', 'old');
  const newBeat = beatOf('profile', 'new');
  let previous = [0, 0];
  for (let t = 0; t < newBeat.start + newBeat.duration; t += 0.05) {
    const at = scene(t);
    const read = [at.oldGrid.filter((record) => record.read).length, at.newGrid.filter((record) => record.read).length];
    assert.ok(read[0] >= previous[0] && read[0] - previous[0] <= 1 && read[1] >= previous[1] && read[1] - previous[1] <= 1, `one record at a time (${t})`);
    if (read[1] > 0) assert.equal(read[0], 3, 'the new batch waits for the old one');
    previous = read;
    const before = profile(data.old.slice(0, read[0]));
    const after = profile(data.new.slice(0, read[1]));
    for (const row of at.rows) {
      assert.deepEqual(row.oldTypes, before.types[row.field] ? sorted(before.types[row.field]) : [], `${row.field} old types at ${t}`);
      assert.deepEqual(row.newTypes, after.types[row.field] ? sorted(after.types[row.field]) : [], `${row.field} new types at ${t}`);
      assert.equal(row.newCount, after.counts[row.field] || 0);
      assert.equal(row.verdict, 0, 'no verdict before the profiles are complete');
    }
    const current = [...at.oldGrid, ...at.newGrid].filter((record) => record.current);
    assert.ok(current.length <= 1);
    if (current.length) assert.equal(current[0].read, true, 'the record in hand counts as read');
  }
  assert.deepEqual(previous, [3, 4]);
  assert.deepEqual(scene(oldBeat.start + oldBeat.duration - 0.01).rows.map((row) => row.oldTypes.join(' ')), ['', 'str', 'str', 'int', 'float', 'str', 'str']);
  const second = scene(newBeat.start + 0.4 + 0.8 + 0.1);
  assert.deepEqual(second.rows.find((row) => row.field === 'score').newTypes, ['float', 'str'], 'after b2 the score has two types');
  assert.deepEqual(second.rows.find((row) => row.field === 'label').newTypes, ['str']);
  assert.equal(second.newGrid[1].current, true);
});

test('each comparison writes the verdicts of its own fields, and they match the report', () => {
  for (const beat of timeline.beats.filter((candidate) => candidate.kind === 'compare')) {
    const early = scene(beat.start + 0.3);
    for (const row of early.rows) {
      assert.equal(row.focus, beat.fields.includes(row.field));
      if (beat.fields.includes(row.field)) assert.equal(row.verdict, 0, 'the verdict is not there at the start of its beat');
    }
    const end = scene(beat.start + beat.duration - 0.01);
    for (const field of beat.fields) {
      const row = end.rows.find((candidate) => candidate.field === field);
      assert.equal(row.verdict, 1);
      assert.deepEqual(row.verdicts, verdictsOf(trace, field));
    }
    assert.equal(end.failure, 0);
  }
  const label = scene(beatOf('compare', 'label').start + 2.5).rows.find((row) => row.field === 'label');
  assert.deepEqual([label.verdicts, label.oldTypes, label.newTypes, label.newCount], [['retyped', 'partial'], ['str'], ['NoneType', 'str'], 3]);
});

test('the final scene holds every verdict, the failure, the report, and the practice line', () => {
  assert.equal(scene(beatOf('failure').start).failure, 0);
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.failure, end.practice, end.fade, end.shippedAlpha], [1, 1, 1, 1]);
  assert.ok(end.rows.every((row) => row.verdict === 1 && !row.focus));
  assert.deepEqual(end.rows.map((row) => row.field), expected.fields);
  assert.deepEqual(end.rows.map((row) => row.newTypes), expected.fields.map((field) => expected.new.types[field] || []));
  assert.deepEqual(end.report, expected.report);
  assert.deepEqual(end.practiceReport, expected.practice.report);
  assert.equal(end.filterError, expected.filterError);
  assert.ok([...end.oldGrid, ...end.newGrid].every((record) => record.read && !record.current));
  assert.deepEqual(end.newGrid[3].cells.map((cell) => cell.field), ['id', 'text', 'score', 'channel', 'ms'], 'the last record has no label cell');
});

test('every sampled moment is consistent: seven rows, real cells, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 7);
    assert.deepEqual([at.oldGrid.length, at.newGrid.length], [3, 4]);
    for (const value of [at.fade, at.shippedAlpha, at.failure, at.practice, ...at.rows.map((row) => row.verdict)]) assert.ok(value >= 0 && value <= 1);
    at.newGrid.forEach((record, index) => {
      assert.deepEqual(record.cells.map((cell) => cell.type), Object.values(data.new[index]).map(typeName));
    });
    if (at.failure > 0) assert.ok(at.rows.every((row) => row.verdict === 1), 'the failure is shown after every field is compared');
    if (at.practice > 0 && !at.finished) assert.equal(at.failure, 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});
