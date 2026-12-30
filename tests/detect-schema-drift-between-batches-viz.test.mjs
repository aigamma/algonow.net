// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, typeName, kindName, profile, schemaDrift, shippedCheck, verdictsOf, W, H } from '../scenarios/detect-schema-drift-between-batches/visuals/driftModel.js';
import { DROP, LEFT, CELL_W, CELL_H, CELL_GAP, TABLE_X, TABLE_PITCH, COLUMNS, COLOR, cellX, rowTop, tableY, nameAt } from '../scenarios/detect-schema-drift-between-batches/visuals/driftModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const fieldsOf = { old: Object.keys(data.old[0]), new: Object.keys(data.new[0]) };
const momentsOfAll = (kind, every) => timeline.beats.filter((beat) => beat.kind === kind).flatMap((beat) => {
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
});

test('in the intro the records drop into their rows, the old batch first, one record after another', () => {
  const records = [...data.old.map((record, index) => ['old', index, String(record.id)]), ...data.new.map((record, index) => ['new', index, String(record.id)])];
  const heights = records.map(() => []);
  const firsts = records.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    records.forEach(([grid, index, id], order) => {
      const text = drawn.texts.find((item) => item.text === id && near(item.x, LEFT) && item.alpha > 0);
      if (!text) return;
      assert.ok(text.y <= rowTop(grid, index) + 15 + 1e-9 && text.y >= rowTop(grid, index) + 15 - DROP - 1e-9, `${id} drops from just above its row`);
      const cells = drawn.strokes.filter((item) => near(item.y, text.y - 15) && near(item.w, CELL_W));
      assert.equal(cells.length, fieldsOf[grid].length, `the cells of ${id} come with it`);
      heights[order].push(text.y);
      firsts[order] = Math.min(firsts[order], t);
    });
  }
  heights.forEach((seen, order) => {
    rising(seen, records[order][2]);
    assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], rowTop(records[order][0], records[order][1]) + 15), `${records[order][2]} is seen dropping, and rests in its row`);
    if (order) assert.ok(firsts[order] > firsts[order - 1], 'one record after another, the old batch first');
  });
});

test('while a batch is read the amber frame moves to each record in hand, dropping onto the first', () => {
  const paths = new Map();
  for (const t of momentsOfAll('profile', 0.02)) {
    const at = scene(t);
    const frames = drawnAt(t).strokes.filter((item) => item.color === COLOR.amber && near(item.h, CELL_H + 4));
    const current = [...at.oldGrid.map((record, index) => ['old', index, record]), ...at.newGrid.map((record, index) => ['new', index, record])].filter(([, , record]) => record.current);
    assert.equal(frames.length, current.length, `one frame while a record is in hand, at ${t.toFixed(2)}`);
    if (!current.length) continue;
    const [[grid, index]] = current;
    const [frame] = frames;
    assert.ok(near(frame.x, LEFT - 4) && near(frame.w, cellX(fieldsOf[grid].length) - CELL_GAP + 3 - (LEFT - 4)), 'around the whole record');
    const to = rowTop(grid, index) - 2;
    const from = index ? rowTop(grid, index - 1) - 2 : to - DROP;
    const p = (frame.y - from) / (to - from);
    assert.ok(p >= -1e-9 && p <= 1 + 1e-9, `between the record before and the record in hand, at ${t.toFixed(2)}`);
    const key = `${grid}:${index}`;
    if (!paths.has(key)) paths.set(key, []);
    paths.get(key).push(p);
  }
  assert.deepEqual([...paths.keys()], ['old:0', 'old:1', 'old:2', 'new:0', 'new:1', 'new:2', 'new:3']);
  for (const [key, seen] of paths) {
    rising(seen, `the frame on ${key}`);
    assert.ok(distinct(seen) >= 4 && near(seen[seen.length - 1], 1), `the frame is seen moving to ${key}, and rests on it`);
  }
});

test('each type name a record adds to a set travels from its cell to its field in the table, which changes as it arrives', () => {
  // Which names each record adds, worked out here from the batches: a name the set of its field does not hold yet.
  const expectedSends = [];
  for (const grid of ['old', 'new']) {
    const seen = {};
    data[grid].forEach((record, index) => {
      for (const [field, value] of Object.entries(record)) {
        const type = typeName(value);
        if (!(seen[field] || new Set()).has(type)) expectedSends.push(`${grid}:${index}:${field}:${type}`);
        seen[field] = (seen[field] || new Set()).add(type);
      }
    });
  }
  assert.deepEqual(expectedSends.filter((key) => !key.startsWith('old:0') && !key.startsWith('new:0')), ['new:1:score:str', 'new:1:ms:int', 'new:2:label:NoneType'],
    'after the first record of each batch, only the second name of score and ms and the second of label are new');
  const paths = new Map();
  for (const t of momentsOfAll('profile', 0.02)) {
    const at = scene(t);
    const drawn = drawnAt(t);
    // a type name on its way: not in a grid cell's middle and not at a column of the table
    const flying = drawn.texts.filter((item) => Object.values(COLOR.types).includes(item.color) && item.align === 'center'
      && !fieldsOf.new.concat(fieldsOf.old).some((field, column) => near(item.x, cellX(column % 6) + CELL_W / 2)));
    const sends = at.send ? at.send.cells.filter((cell) => cell.p > 0 && cell.p < 1) : [];
    assert.equal(flying.length, sends.length, `every name on its way is one the record adds, at ${t.toFixed(2)}`);
    for (const cell of sends) {
      const index = at.rows.findIndex((row) => row.field === cell.field);
      const row = at.rows[index];
      const types = at.send.grid === 'old' ? row.oldTypes : row.newTypes;
      const from = [cellX(cell.column) + CELL_W / 2, rowTop(at.send.grid, at.send.record) + 15];
      const to = [nameAt(types, cell.type, at.send.grid), tableY(index)];
      const item = flying.find((candidate) => candidate.text === cell.type && near((candidate.y - from[1]) * (to[0] - from[0]), (candidate.x - from[0]) * (to[1] - from[1]), 1e-6));
      assert.ok(item, `${cell.type} for ${cell.field} is on the straight way from its cell to its place in the table`);
      assert.equal(item.color, COLOR.types[cell.type]);
      // until it arrives, the table shows the list without it
      const shown = drawn.texts.find((candidate) => near(candidate.x, TABLE_X + COLUMNS[at.send.grid === 'old' ? 1 : 2]) && near(candidate.y, tableY(index)));
      const without = types.filter((name) => name !== cell.type);
      assert.equal(shown.text, without.length ? without.join(', ') : '-', `the list of ${cell.field} waits for ${cell.type}`);
      const key = `${at.send.grid}:${at.send.record}:${cell.field}:${cell.type}`;
      if (!paths.has(key)) paths.set(key, []);
      paths.get(key).push((item.y - from[1]) / (to[1] - from[1]));
    }
  }
  assert.deepEqual([...paths.keys()].sort(), expectedSends.slice().sort(), 'exactly the names that are new to their set travel');
  for (const [key, seen] of paths) {
    rising(seen, key);
    assert.ok(distinct(seen) >= 5, `${key} is seen on its way`);
  }
  const end = drawnAt(beatOf('profile', 'new').start + beatOf('profile', 'new').duration - 0.01);
  expected.fields.forEach((field, index) => {
    const shown = end.texts.find((candidate) => near(candidate.x, TABLE_X + COLUMNS[2]) && near(candidate.y, tableY(index)));
    assert.equal(shown.text, (expected.new.types[field] || []).join(', ') || '-', `after the batch the list of ${field} is complete`);
  });
});

test('a comparison reads its rows from left to right, up to the verdict, which drops into place', () => {
  for (const beat of timeline.beats.filter((candidate) => candidate.kind === 'compare')) {
    const indexes = beat.fields.map((field) => expected.fields.indexOf(field));
    const widths = indexes.map(() => []);
    const verdicts = indexes.map(() => []);
    for (let local = 0; local <= beat.duration - 0.01; local += 0.02) {
      const drawn = drawnAt(beat.start + local);
      indexes.forEach((index, which) => {
        const y = tableY(index) - 17;
        const bar = drawn.rects.find((item) => item.color === COLOR.ink && near(item.y, y) && near(item.alpha, 0.07));
        const marker = drawn.rects.find((item) => item.color === COLOR.ink && near(item.y, y) && near(item.alpha, 0.45));
        if (bar) {
          widths[which].push(bar.w);
          if (marker) assert.ok(near(marker.x + marker.w, bar.x + bar.w), 'the marker leads the bar');
          else assert.ok(bar.w === 0 || near(bar.w, W - LEFT - TABLE_X + 8), 'no marker once the row is read');
        }
        const verdict = drawn.texts.find((item) => near(item.x, TABLE_X + COLUMNS[4]) && item.text === verdictsOf(trace, expected.fields[index]).join(', ') && item.alpha > 0
          && item.y >= tableY(index) - DROP - 1e-9 && item.y <= tableY(index) + 1e-9);
        if (verdict) {
          assert.ok(widths[which].length && near(widths[which][widths[which].length - 1], W - LEFT - TABLE_X + 8), 'the verdict comes once the row is read');
          verdicts[which].push(verdict.y);
        }
      });
    }
    indexes.forEach((index, which) => {
      rising(widths[which], `the bar of ${expected.fields[index]}`);
      assert.ok(distinct(widths[which]) >= 8 && near(widths[which][widths[which].length - 1], W - LEFT - TABLE_X + 8), `the row of ${expected.fields[index]} is seen read`);
      rising(verdicts[which], `the verdict of ${expected.fields[index]}`);
      assert.ok(distinct(verdicts[which]) >= 5 && near(verdicts[which][verdicts[which].length - 1], tableY(index)), `the verdict of ${expected.fields[index]} drops into place`);
    });
  }
});

test('the filter drops onto the first score of today, goes down to the text it stops at and turns red; the lines below drop in after it', () => {
  const failure = beatOf('failure');
  const stuck = data.new.findIndex((record) => typeof record.score !== 'number');
  const column = fieldsOf.new.indexOf('score');
  assert.equal(stuck, 1, 'b2 holds the first score that is text');
  const tops = [];
  let redAt = Infinity;
  const lineHeights = { error: [], report: [] };
  for (let local = 0; local <= failure.duration - 0.01; local += 0.02) {
    const drawn = drawnAt(failure.start + local);
    const frames = drawn.strokes.filter((item) => near(item.w, CELL_W + 4) && near(item.h, CELL_H + 4));
    assert.ok(frames.length <= 1);
    if (frames.length) {
      const [frame] = frames;
      assert.ok(near(frame.x, cellX(column) - 2), 'on the score column');
      assert.ok(frame.y >= rowTop('new', 0) - 2 - DROP - 1e-9 && frame.y <= rowTop('new', stuck) - 2 + 1e-9);
      tops.push(frame.y);
      if (frame.color === COLOR.red) {
        assert.ok(near(frame.y, rowTop('new', stuck) - 2), 'red only on the value it stops at');
        redAt = Math.min(redAt, local);
      } else assert.equal(frame.color, COLOR.ink);
    }
    for (const [key, start] of [['error', 'the filter on score'], ['report', 'the report, before the job']]) {
      const item = drawn.texts.find((candidate) => candidate.text.startsWith(start) && candidate.alpha > 0);
      if (item) {
        assert.ok(local >= redAt, `the ${key} line comes once the filter has stopped`);
        lineHeights[key].push(item.y);
      }
    }
  }
  rising(tops, 'the filter');
  assert.ok(distinct(tops) >= 8 && near(tops[tops.length - 1], rowTop('new', stuck) - 2), 'the filter is seen going down to b2, and stays there');
  for (const [key, rest] of [['error', 362], ['report', 384]]) {
    rising(lineHeights[key], `the ${key} line`);
    assert.ok(distinct(lineHeights[key]) >= 5 && near(lineHeights[key][lineHeights[key].length - 1], rest), `the ${key} line drops into place`);
  }
  const practice = [];
  const alphas = [];
  for (const t of momentsOf(timeline, 'practice', 0.02)) {
    const drawn = drawnAt(t);
    const item = drawn.texts.find((candidate) => candidate.text.startsWith('practice, int and float') && candidate.alpha > 0);
    if (item) practice.push(item.y);
    const frame = drawn.strokes.find((candidate) => near(candidate.w, CELL_W + 4) && near(candidate.h, CELL_H + 4));
    alphas.push(frame ? frame.alpha : 0);
  }
  rising(practice, 'the practice line');
  assert.ok(distinct(practice) >= 5 && near(practice[practice.length - 1], 410), 'the practice line drops into place');
  rising(alphas.map((alpha) => -alpha), 'the filter frame');
  assert.equal(alphas[alphas.length - 1], 0, 'the filter frame is gone by the end');
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure compares two further pairs of batches, each traced by the Python solution in
// alternate-traces.json: three records yesterday and three today, where a lang field only two records carry is added
// and partial, a score is None, and ms turned from int to float; then two yesterday and four today, with no rename at
// all, labels that became numbers, a latency that became whole numbers, a source only partial with its type
// unchanged, and a word for the last score. Each must replay its stored trace; its captions must state its own
// fields, types and counts; its grids, frames, flights, comparisons and filter must move as the lesson's do, at its
// own places; and every text must stay on the canvas and apart from the others.
import { refuse } from '../scenarios/detect-schema-drift-between-batches/visuals/driftModel.js';

const alternateTraces = read('../scenarios/detect-schema-drift-between-batches/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own, input) };
  } catch (error) {
    return { label, data: input, stored, error, trace: { fields: [], report: { added: [], removed: [], retyped: [], partial: [] } }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/detect-schema-drift-between-batches/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const momentsIn = (run, kind, every) => run.timeline.beats.filter((beat) => beat.kind === kind).flatMap((beat) => {
  const out = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) out.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return out;
});
const columnsOf = (run) => ({ old: Object.keys(run.data.old[0]), new: Object.keys(run.data.new[0]) });
const stuckOf = (run) => run.data.new.findIndex((record) => typeof record.score !== 'number');
const joined = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const captionsOf = (input) => buildTimeline(buildTrace(input), input).beats.map((beat) => beat.caption);
// The captions the narration's rules give a pair of batches, written from the records alone, without the model's
// trace or timeline: the fields and their type names, the records that carry each, and the first score that is no
// number.
const captionsFrom = (input) => {
  const typesOf = (records, field) => [...new Set(records.filter((record) => field in record).map((record) => typeName(record[field])))].sort();
  const carrying = (records, field) => records.filter((record) => field in record).length;
  const carries = (count) => (count === 1 ? 'carries' : 'carry');
  const kinds = (types) => [...new Set(types.map((type) => (type === 'int' || type === 'float' ? 'number' : type)))].sort().join();
  const oldFields = [...new Set(input.old.flatMap((record) => Object.keys(record)))].sort();
  const newFields = [...new Set(input.new.flatMap((record) => Object.keys(record)))].sort();
  const total = input.new.length;
  const out = [`Yesterday's batch has ${input.old.length} records and today's has ${total}. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.`];
  const single = oldFields.every((field) => typesOf(input.old, field).length === 1);
  out.push(`Profile the old batch: for each field, the set of type names seen, and the records that carry it. ${oldFields.length} fields, each in all ${input.old.length} records${single ? ', one type each' : ''}.`);
  const mixed = newFields.filter((field) => typesOf(input.new, field).length > 1).map((field) => `${field} collects ${joined(typesOf(input.new, field))}`);
  const partly = newFields.filter((field) => carrying(input.new, field) < total).map((field) => `${field} is in ${carrying(input.new, field)} of ${total} records`);
  out.push(`Profile the new batch the same way. ${mixed.join('; ')}.${partly.length ? ` And ${partly.join('; ')}.` : ''}`);
  const added = newFields.filter((field) => !oldFields.includes(field));
  const removed = oldFields.filter((field) => !newFields.includes(field));
  if (added.length || removed.length) {
    let caption = added.length && removed.length
      ? `${removed[0]} is in the old profile only, and ${added[0]} is in the new one only. A rename shows up as one field removed and one field added.`
      : (added.length ? `${added[0]} is in the new profile only: added.` : `${removed[0]} is in the old profile only: removed.`);
    const count = added.length ? carrying(input.new, added[0]) : total;
    if (count < total) caption += ` And only ${count} of today's ${total} records ${carries(count)} ${added[0]}: partial.`;
    out.push(caption);
  }
  const retyped = oldFields.filter((field) => newFields.includes(field) && typesOf(input.old, field).join() !== typesOf(input.new, field).join());
  for (const field of [...retyped.filter((name) => name === 'score'), ...retyped.filter((name) => name !== 'score')]) {
    const was = typesOf(input.old, field);
    const now = typesOf(input.new, field);
    const texts = input.new.filter((record) => typeof record[field] === 'string').map((record) => `"${record[field]}"`);
    const nones = input.new.filter((record) => field in record && record[field] === null).length;
    const missing = total - carrying(input.new, field);
    let note = '';
    if (now.includes('str') && !was.includes('str')) note = texts.length === 1 ? ` One of today's values is text: ${texts[0]}.` : ` ${texts.length} of today's values are text: ${joined(texts)}.`;
    else if (!was.includes('NoneType') && now.join() === [...was, 'NoneType'].sort().join()) {
      note = ` ${nones === 1 ? 'One record holds' : `${nones} records hold`} None${missing ? `, and ${missing === 1 ? 'one has' : `${missing} have`} no ${field} at all: retyped and partial` : ''}.`;
    } else if (kinds(was) === kinds(now)) note = ' It is reported too, although both are numbers.';
    out.push(`${field}: ${joined(was)} became ${joined(now)}.${note}`);
  }
  for (const field of newFields.filter((name) => oldFields.includes(name) && !retyped.includes(name) && carrying(input.new, name) < total)) {
    out.push(`${field}: the same type in both batches, but only ${carrying(input.new, field)} of today's ${total} records ${carries(carrying(input.new, field))} it: partial.`);
  }
  const same = oldFields.filter((field) => newFields.includes(field) && !retyped.includes(field) && carrying(input.new, field) === total);
  if (same.length) out.push(`${joined(same)}: the same type in both batches, in every record.`);
  const stuck = input.new.find((record) => typeof record.score !== 'number');
  out.push(`The filter on score, run on today's batch, stops at record ${stuck.id}: '>=' not supported between instances of '${typeName(stuck.score)}' and 'float'. The report shows it before the job starts.`);
  const dropped = retyped.filter((field) => kinds(typesOf(input.old, field)) === kinds(typesOf(input.new, field)));
  const kept = retyped.filter((field) => !dropped.includes(field));
  out.push(`Practice variation: int and float count as one kind, number. ${joined(dropped)} ${dropped.length === 1 ? 'drops' : 'drop'} out of the report; ${joined(kept)} ${kept.length === 1 ? 'remains' : 'remain'}.`);
  return out;
};
const refusal = (input) => { try { captionsOf(input); return null; } catch (error) { return error.message; } };
const throws = (input, message, what) => assert.equal(refusal(input), message, what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "Yesterday's batch has 3 records and today's has 4. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.",
    "Profile the old batch: for each field, the set of type names seen, and the records that carry it. 6 fields, each in all 3 records, one type each.",
    "Profile the new batch the same way. label collects NoneType and str; ms collects float and int; score collects float and str. And label is in 3 of 4 records.",
    "source is in the old profile only, and channel is in the new one only. A rename shows up as one field removed and one field added.",
    "score: float became float and str. 2 of today's values are text: \"0.82\" and \"0.79\".",
    "label: str became NoneType and str. One record holds None, and one has no label at all: retyped and partial.",
    "ms: int became float and int. It is reported too, although both are numbers.",
    "id and text: the same type in both batches, in every record.",
    "The filter on score, run on today's batch, stops at record b2: '>=' not supported between instances of 'str' and 'float'. The report shows it before the job starts.",
    "Practice variation: int and float count as one kind, number. ms drops out of the report; label and score remain."],
  [
    "Yesterday's batch has 3 records and today's has 3. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.",
    "Profile the old batch: for each field, the set of type names seen, and the records that carry it. 5 fields, each in all 3 records, one type each.",
    "Profile the new batch the same way. score collects NoneType and float. And lang is in 2 of 3 records.",
    "lang is in the new profile only: added. And only 2 of today's 3 records carry lang: partial.",
    "score: float became NoneType and float. One record holds None.",
    "ms: int became float. It is reported too, although both are numbers.",
    "id, label and text: the same type in both batches, in every record.",
    "The filter on score, run on today's batch, stops at record d2: '>=' not supported between instances of 'NoneType' and 'float'. The report shows it before the job starts.",
    "Practice variation: int and float count as one kind, number. ms drops out of the report; score remains."],
  [
    "Yesterday's batch has 2 records and today's has 4. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.",
    "Profile the old batch: for each field, the set of type names seen, and the records that carry it. 6 fields, each in all 2 records, one type each.",
    "Profile the new batch the same way. score collects float and str. And source is in 3 of 4 records.",
    "score: float became float and str. One of today's values is text: \"high\".",
    "label: str became int.",
    "latency: float became int. It is reported too, although both are numbers.",
    "source: the same type in both batches, but only 3 of today's 4 records carry it: partial.",
    "id and text: the same type in both batches, in every record.",
    "The filter on score, run on today's batch, stops at record f4: '>=' not supported between instances of 'str' and 'float'. The report shows it before the job starts.",
    "Practice variation: int and float count as one kind, number. latency drops out of the report; label and score remain."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "Yesterday's batch has 3 records and today's has 4. Each cell shows the type of one value. What shipped checks only that every record has an id and a text, and both batches pass.",
    "Profile the old batch: for each field, the set of type names seen, and the records that carry it. 6 fields, each in all 3 records, one type each.",
    "Profile the new batch the same way. label collects NoneType and str; ms collects float and int; score collects float and str. And label is in 3 of 4 records.",
    "source is in the old profile only, and channel is in the new one only. A rename shows up as one field removed and one field added.",
    "score: float became float and str. 2 of today's values are text: \"0.82\" and \"0.79\".",
    "label: str became NoneType and str. One record holds None, and one has no label at all: retyped and partial.",
    "ms: int became float and int. It is reported too, although both are numbers.",
    "id and text: the same type in both batches, in every record.",
    "The filter on score, run on today's batch, stops at record b2: '>=' not supported between instances of 'str' and 'float'. The report shows it before the job starts.",
    "Practice variation: int and float count as one kind, number. ms drops out of the report; label and score remain."];

test('the further inputs replay what the Python solution does, and their captions state their own fields, types and counts', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'the rules the further captions are read by give the lesson its own');
  assert.doesNotThrow(() => refuse(trace, data), 'the lesson keeps every rule');
  alternates.forEach((run, index) => {
    assert.ok(!run.error, `${run.label}: ${run.error}`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is the one the Python solution derives`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), CAPTIONS[index + 1], `${run.label}: its captions`);
    assert.deepEqual(captionsFrom(run.data), CAPTIONS[index + 1], `${run.label}: its captions say what its records say`);
  });
  const [second, third] = alternates;
  // What the lesson's own batches cannot show: a field added that only some records carry, a None score where the
  // filter stops, a column turned whole from int to float, no field removed; then no rename at all, a field only
  // partial with its type unchanged, labels turned numbers, a column turned from float to int, a word for a score.
  assert.deepEqual(second.trace.fields.map((field) => verdictsOf(second.trace, field)), [['same'], ['same'], ['added', 'partial'], ['retyped'], ['retyped'], ['same']]);
  assert.deepEqual(third.trace.fields.map((field) => verdictsOf(third.trace, field)), [['same'], ['retyped'], ['retyped'], ['retyped'], ['partial'], ['same']]);
  assert.deepEqual([lessonRun, second, third].map((run) => run.trace.filterError), ["'>=' not supported between instances of 'str' and 'float'",
    "'>=' not supported between instances of 'NoneType' and 'float'", "'>=' not supported between instances of 'str' and 'float'"]);
  assert.deepEqual([lessonRun, second, third].map((run) => [run.data.old.length, run.data.new.length]), [[3, 4], [3, 3], [2, 4]]);
  assert.deepEqual([lessonRun, second, third].map(stuckOf), [1, 1, 3]);
  const said = (run) => run.timeline.beats.map((beat) => beat.caption);
  assert.ok(said(second).includes("lang is in the new profile only: added. And only 2 of today's 3 records carry lang: partial."));
  assert.ok(said(second).includes('score: float became NoneType and float. One record holds None.'));
  assert.ok(said(second).includes('ms: int became float. It is reported too, although both are numbers.'));
  assert.ok(said(second).includes('Practice variation: int and float count as one kind, number. ms drops out of the report; score remains.'));
  assert.ok(said(third).includes('score: float became float and str. One of today\'s values is text: "high".'));
  assert.ok(said(third).includes('label: str became int.'));
  assert.ok(said(third).includes("source: the same type in both batches, but only 3 of today's 4 records carry it: partial."));
  assert.ok(said(third).every((caption) => !caption.includes('rename')), 'no rename in the third');
});

test('each further input: its timeline is a reading pace, with one comparison for each finding', () => {
  const [second, third] = alternates;
  for (const run of alternates) {
    assert.ok(run.timeline.duration >= 25 && run.timeline.duration <= 45, `${run.label}: duration ${run.timeline.duration}`);
    for (let index = 1; index < run.timeline.markers.length; index += 1) assert.ok(run.timeline.markers[index] > run.timeline.markers[index - 1]);
    for (const beat of run.timeline.beats) assert.ok(beat.duration >= 2 && beat.duration <= 5, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    const compared = run.timeline.beats.filter((beat) => beat.kind === 'compare').flatMap((beat) => beat.fields);
    assert.deepEqual(compared.slice().sort(), run.trace.fields, `${run.label}: every field is compared exactly once`);
    const [before, after] = [beatIn(run, 'profile', 'old'), beatIn(run, 'profile', 'new')];
    assert.equal(Math.sign(after.duration - before.duration), Math.sign(run.data.new.length - run.data.old.length), `${run.label}: a batch with more records takes longer to read`);
  }
  assert.deepEqual(second.timeline.beats.map((beat) => beat.kind), ['intro', 'profile', 'profile', 'compare', 'compare', 'compare', 'compare', 'failure', 'practice']);
  assert.deepEqual(second.timeline.beats.filter((beat) => beat.kind === 'compare').map((beat) => beat.label), ['added', 'score', 'ms', 'same']);
  assert.deepEqual(third.timeline.beats.filter((beat) => beat.kind === 'compare').map((beat) => beat.label), ['score', 'label', 'latency', 'partial', 'same']);
  assert.ok(near(beatIn(second, 'profile', 'old').duration, beatIn(second, 'profile', 'new').duration), 'three records and three take as long');
});

test('each further input: the grids and the table refuse what the canvas has no room for, and draw what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(second, 'input 2: three records yesterday, a score of fifteen characters of types');
  fits(third, 'input 3: two records yesterday, six fields in each batch');
  assert.equal(alternates[0].trace.new.types.score.join(', ').length, 15, 'NoneType, float fits the new types');
  // The grids: two or three records yesterday (a fourth row would run into today's title), up to five today (a sixth
  // would run into the line of what shipped), six fields a batch (a seventh column would run into the table).
  throws(edit(third, (out) => { out.old.pop(); }), '1 record yesterday; the captions count records in the plural', 'one record yesterday');
  throws(edit(second, (out) => { out.old.push({ id: 'c4', text: 'late refund', label: 'billing', score: 0.8, ms: 101 }); }), '4 records yesterday; the grid has room for three', 'four records yesterday');
  const later = (id) => ({ id, text: 'export is slow', label: 1, score: 0.7, source: 'web', latency: 2 });
  fits(edit(third, (out) => { out.new.push(later('f5')); }), 'five records today');
  throws(edit(third, (out) => { out.new.push(later('f5'), later('f6')); }), '6 records today; the grid has room for five', 'six records today');
  throws(edit(third, (out) => { out.old.forEach((record) => { record.lang = 'en'; }); }), '7 fields yesterday; the grid has room for six', 'seven fields yesterday');
  throws(edit(third, (out) => { out.new.forEach((record) => { record.lang = 'en'; }); }), '7 fields today; the grid has room for six', 'seven fields today');
  // The table: eight rows above the lines below it. Seven fields in all fit; eight pass this rule and meet the next
  // (with six a batch, eight in all means two fields added); nine are turned away here.
  const yesterday = [{ id: 'g1', text: 'a', score: 0.9, a: 1, b: 2, c: 3 }, { id: 'g2', text: 'b', score: 0.8, a: 1, b: 2, c: 3 }];
  fits({ old: yesterday, new: [{ id: 'h1', text: 'c', score: 0.8, a: 1.5, b: 2, d: 4 }, { id: 'h2', text: 'd', score: 'x', a: 2.5, b: 2, d: 4 }] }, 'seven fields in all');
  throws({ old: yesterday, new: [{ id: 'h1', text: 'c', score: 0.8, a: 1, e: 2, f: 3 }, { id: 'h2', text: 'd', score: 'x', a: 1, e: 2, f: 3 }] }, '2 fields added; the caption names one', 'eight fields in all leave the table room');
  throws({ old: yesterday, new: [{ id: 'h1', text: 'c', score: 0.8, d: 1, e: 2, f: 3 }, { id: 'h2', text: 'd', score: 'x', d: 1, e: 2, f: 3 }] }, '9 fields in all; the table has room for eight', 'nine fields in all');
  // An id of five characters ends before the first cell; one of six would run into it. A field of eight characters
  // fits its column of the grid; one of nine would not. No list of type names has fourteen, sixteen or seventeen
  // characters: thirteen fit the old types, fifteen do not; fifteen fit the new types, eighteen do not.
  fits(edit(second, (out) => { out.new[0].id = 'd1234'; }), 'an id of five characters');
  throws(edit(second, (out) => { out.new[0].id = 'd12345'; }), 'the id d12345 would run into its cells', 'an id of six');
  const renamed = (name) => edit(second, (out) => { out.new.forEach((record) => { if ('lang' in record) { record[name] = record.lang; delete record.lang; } }); });
  fits(renamed('language'), 'a field of eight characters');
  throws(renamed('languages'), 'the field languages would not fit its column', 'a field of nine');
  fits(edit(second, (out) => { out.old[1].label = null; }), 'old types NoneType, str');
  throws(edit(second, (out) => { out.old[0].ms = 112.5; out.old[1].ms = null; out.old[2].ms = 143.5; }), "ms's old types NoneType, float would run into the next column", 'old types of fifteen');
  throws(edit(third, (out) => { out.new[1].label = null; out.new[2].label = 'account'; }), "label's new types NoneType, int, str would run into the next column", 'new types of eighteen');
});

test('each further input: the captions refuse what they cannot state truthfully, and state what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  // The records: every field in every record yesterday, every field of today in today's first record, an id and a
  // text everywhere, and only the values the key names.
  throws(edit(second, (out) => { delete out.old[1].ms; }), "yesterday's record c2 has no ms; the caption says every field is in every record", 'a field missing yesterday');
  throws(edit(second, (out) => { delete out.new[0].lang; }), "today's first record has no lang, so the grid would have no column for it", 'a field missing from the first record');
  throws(edit(second, (out) => { delete out.new[2].text; }), 'the check that shipped fails today; the intro says both batches pass', 'a text missing today');
  throws(edit(second, (out) => { out.old.forEach((record) => { delete record.text; }); }), 'the check that shipped fails yesterday; the intro says both batches pass', 'no text yesterday');
  throws(edit(second, (out) => { out.new[1].lang = true; }), "record d2's lang is a bool; the key names only str, float, int and None", 'a flag');
  throws(edit(second, (out) => { out.new[1].lang = ['de']; }), "record d2's lang is a list; the key names only str, float, int and None", 'a list');
  // The scores: a number in every record yesterday; one in every record today, a number first and not a number later.
  throws(edit(second, (out) => { out.old[1].score = '0.93'; }), "yesterday's score in c2 is not a number; the filter would have stopped yesterday too", 'text for a score yesterday');
  throws(edit(second, (out) => { out.old.forEach((record) => { delete record.score; }); }), "yesterday's score in c1 is missing; the filter would have stopped yesterday too", 'no score yesterday');
  throws(edit(second, (out) => { delete out.new[2].score; }), "today's record d3 has no score; the figure is drawn for a score in every record", 'a score missing today');
  throws(edit(second, (out) => { out.new[0].score = null; }), "today's first score is not a number, so the filter would not go down the column", 'None for the first score');
  throws(edit(second, (out) => { out.new[1].score = 0.88; }), 'every score today is a number; the filter would not stop', 'every score a number');
  // The findings: one field added or removed at most, a retype that is partial only through a None, one field only
  // partial at most, one type for a field compared as the same, and a practice that drops a field.
  throws(edit(third, (out) => { out.new.forEach((record) => { delete record.source; delete record.latency; }); }), '2 fields removed; the caption names one', 'two fields removed');
  fits(edit(third, (out) => { out.new.forEach((record) => { delete record.source; }); }), 'one field removed');
  throws(edit(second, (out) => { delete out.new[2].ms; }), 'ms is retyped and partial, which its caption can say only when the retype is a None', 'a partial int turned float');
  fits(edit(second, (out) => { out.new[1].label = null; delete out.new[2].label; }), 'a partial label turned None, as in the lesson');
  const twoPartial = edit(second, (out) => {
    out.new.forEach((record) => { delete record.lang; });
    [...out.old, out.new[0], out.new[1]].forEach((record) => { record.tier = 'gold'; });
    delete out.new[2].label;
  });
  throws(twoPartial, '2 fields are only partial; the caption names one', 'two fields only partial');
  fits(edit(twoPartial, (out) => { out.new[2].label = 'bug'; }), 'one field only partial');
  throws(edit(second, (out) => { out.old[1].label = null; out.new[1].label = null; }), 'label has 2 types; the caption says the same type', 'a field the same with two types');
  throws(edit(third, (out) => { out.old[1].source = null; out.new[1].source = null; }), 'source has 2 types; the caption says the same type', 'a field only partial with two types');
  throws(edit(second, (out) => { out.old.forEach((record, index) => { record.ms = [112.5, 98.5, 143.5][index]; }); }), 'the practice drops nothing from the report; its caption says what drops out', 'nothing for the practice to drop');
  // The report line: at most 133 characters fit between the left margin and the right edge with room for a monospace
  // wider than the layout's. Seven fields with the longest names the rules allow make 133, one character more is too
  // many.
  const longest = (gone) => ({
    old: [{ id: 1, text: 'a', score: 0.5, category: 'x', region: 'y', [gone]: 'z' }, { id: 2, text: 'b', score: 0.6, category: 'x', region: 'y', [gone]: 'z' }],
    new: [{ id: 1.5, text: 'b', score: 0.6, category: 'x', region: 'y', channels: 'w' },
      { id: 2.5, text: 7, score: 'n/a', category: null, region: 'y', channels: 'w' },
      { id: 3.5, text: 'c', score: 0.7, region: null, channels: 'w' },
      { id: 4.5, text: 'd', score: 0.8, category: 'x', channels: 'w' },
      { id: 5.5, text: 'e', score: 0.9, category: 'x', region: 'y' }],
  });
  fits(longest('xy'), 'a report line of 133 characters');
  assert.equal('the report, before the job: added channels; removed xy; retyped category, id, region, score, text; partial category, channels, region'.length, 133);
  throws(longest('xyz'), 'the report line, 134 characters, would run past the canvas', 'one of 134');
});

test('the findings neither further input shows are captioned by the same rules', () => {
  const [second, third] = alternates.map((run) => run.data);
  const cases = [
    [edit(second, (out) => { out.new[2].lang = 'en'; }), 'lang is in the new profile only: added.'],
    [edit(second, (out) => { delete out.new[1].lang; }), "lang is in the new profile only: added. And only 1 of today's 3 records carries lang: partial."],
    [edit(third, (out) => { out.new.forEach((record) => { delete record.source; }); }), 'source is in the old profile only: removed.'],
    [edit(second, (out) => { out.new[2].score = null; }), 'score: float became NoneType and float. 2 records hold None.'],
    [edit(third, (out) => { delete out.new[1].source; delete out.new[3].source; }), "source: the same type in both batches, but only 1 of today's 4 records carries it: partial."],
    [edit(second, (out) => { out.old[1].label = null; }), 'label: NoneType and str became str.'],
    [edit(second, (out) => { out.new[1].label = null; delete out.new[2].label; }), 'label: str became NoneType and str. One record holds None, and one has no label at all: retyped and partial.'],
    [edit(third, (out) => { out.old.forEach((record, index) => { record.label = index; }); out.new.forEach((record, index) => { record.label = index + 0.5; }); }),
      'Practice variation: int and float count as one kind, number. label and latency drop out of the report; score remains.'],
  ];
  for (const [input, caption] of cases) {
    const captions = captionsOf(input);
    assert.ok(captions.includes(caption), caption);
    assert.deepEqual(captions, captionsFrom(input), caption);
  }
  // With no field left the same, there is no beat for the same ones.
  const none = { old: [{ id: 1, text: 'a', score: 0.5, category: 'x', region: 'y', xy: 'z' }, { id: 2, text: 'b', score: 0.6, category: 'x', region: 'y', xy: 'z' }],
    new: [{ id: 1.5, text: 'b', score: 0.6, category: 'x', region: 'y', channels: 'w' }, { id: 2.5, text: 7, score: 'n/a', category: null, region: 'y', channels: 'w' },
      { id: 3.5, text: 'c', score: 0.7, region: null, channels: 'w' }, { id: 4.5, text: 'd', score: 0.8, category: 'x', channels: 'w' }, { id: 5.5, text: 'e', score: 0.9, category: 'x', region: 'y' }] };
  assert.deepEqual(captionsOf(none), captionsFrom(none));
  assert.ok(buildTimeline(buildTrace(none), none).beats.every((beat) => beat.label !== 'same'));
});

test('each further input: each batch is read one record at a time, and the table shows exactly what has been read', () => {
  for (const run of alternates) {
    const newBeat = beatIn(run, 'profile', 'new');
    const sizes = [run.data.old.length, run.data.new.length];
    let previous = [0, 0];
    for (let t = 0; t < newBeat.start + newBeat.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const done = [at.oldGrid.filter((record) => record.read).length, at.newGrid.filter((record) => record.read).length];
      assert.ok(done[0] >= previous[0] && done[0] - previous[0] <= 1 && done[1] >= previous[1] && done[1] - previous[1] <= 1, `${run.label}: one record at a time (${t})`);
      if (done[1] > 0) assert.equal(done[0], sizes[0], `${run.label}: the new batch waits for the old one`);
      previous = done;
      const before = profile(run.data.old.slice(0, done[0]));
      const after = profile(run.data.new.slice(0, done[1]));
      for (const row of at.rows) {
        assert.deepEqual(row.oldTypes, before.types[row.field] ? sorted(before.types[row.field]) : [], `${run.label}: ${row.field} old types at ${t}`);
        assert.deepEqual(row.newTypes, after.types[row.field] ? sorted(after.types[row.field]) : [], `${run.label}: ${row.field} new types at ${t}`);
        assert.equal(row.newCount, after.counts[row.field] || 0);
        assert.equal(row.verdict, 0, `${run.label}: no verdict before the profiles are complete`);
      }
      const current = [...at.oldGrid, ...at.newGrid].filter((record) => record.current);
      assert.ok(current.length <= 1);
      if (current.length) assert.equal(current[0].read, true, `${run.label}: the record in hand counts as read`);
    }
    assert.deepEqual(previous, sizes);
  }
});

test('each further input: each comparison writes the verdicts of its own fields, and they match the report', () => {
  for (const run of alternates) {
    for (const beat of run.timeline.beats.filter((candidate) => candidate.kind === 'compare')) {
      const early = sceneFor(run, beat.start + 0.3);
      for (const row of early.rows) {
        assert.equal(row.focus, beat.fields.includes(row.field), `${run.label}: ${row.field} in focus only in its own beat`);
        if (beat.fields.includes(row.field)) assert.equal(row.verdict, 0, `${run.label}: the verdict is not there at the start of its beat`);
      }
      const end = sceneFor(run, beat.start + beat.duration - 0.01);
      for (const field of beat.fields) {
        const row = end.rows.find((candidate) => candidate.field === field);
        assert.equal(row.verdict, 1);
        assert.deepEqual(row.verdicts, verdictsOf(run.trace, field));
      }
      assert.equal(end.failure, 0);
    }
  }
  const [second, third] = alternates;
  const lang = sceneFor(second, beatIn(second, 'compare', 'added').start + 2.9).rows.find((row) => row.field === 'lang');
  assert.deepEqual([lang.verdicts, lang.oldTypes, lang.newTypes, lang.newCount], [['added', 'partial'], [], ['str'], 2]);
  const source = sceneFor(third, beatIn(third, 'compare', 'partial').start + 2.7).rows.find((row) => row.field === 'source');
  assert.deepEqual([source.verdicts, source.oldTypes, source.newTypes, source.newCount], [['partial'], ['str'], ['str'], 3]);
});

test('each further input: the final scene holds every verdict, the failure, the report, and the practice line', () => {
  for (const run of alternates) {
    assert.equal(sceneFor(run, beatIn(run, 'failure').start).failure, 0);
    assert.equal(sceneFor(run, beatIn(run, 'practice').start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.failure, end.practice, end.fade, end.shippedAlpha], [1, 1, 1, 1]);
    assert.ok(end.rows.every((row) => row.verdict === 1 && !row.focus));
    assert.deepEqual(end.rows.map((row) => row.field), run.stored.fields);
    assert.deepEqual(end.rows.map((row) => row.newTypes), run.stored.fields.map((field) => run.stored.new.types[field] || []));
    assert.deepEqual(end.report, run.stored.report);
    assert.deepEqual(end.practiceReport, run.stored.practice.report);
    assert.equal(end.filterError, run.stored.filterError);
    assert.ok([...end.oldGrid, ...end.newGrid].every((record) => record.read && !record.current));
    run.data.new.forEach((record, index) => assert.deepEqual(end.newGrid[index].cells.map((cell) => cell.field), Object.keys(record),
      `${run.label}: a cell for each field ${record.id} has, and none for one it lacks`));
    const finalTexts = drawnFor(run, run.timeline.duration).texts;
    run.stored.fields.forEach((field, index) => {
      const count = finalTexts.find((item) => near(item.x, TABLE_X + COLUMNS[3]) && near(item.y, tableY(index)));
      assert.equal(count.text, `${run.stored.new.counts[field] || 0} of ${run.data.new.length}`, `${run.label}: the records of today that carry ${field}`);
    });
    const texts = finalTexts.map((item) => item.text);
    const { report } = run.stored;
    for (const line of [`the filter on score, on today's batch: ${run.stored.filterError}`,
      `the report, before the job: ${['added', 'removed', 'retyped', 'partial'].map((kind) => `${kind} ${report[kind].join(', ') || '-'}`).join('; ')}`,
      `practice, int and float as one kind: retyped ${run.stored.practice.report.retyped.join(', ')}`]) {
      assert.ok(texts.includes(line), `${run.label}: ${line}`);
    }
  }
});

test('each further input: every sampled moment is consistent: a row for every field, real cells, values in range', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.rows.length, run.trace.fields.length);
      assert.deepEqual([at.oldGrid.length, at.newGrid.length], [run.data.old.length, run.data.new.length]);
      for (const value of [at.fade, at.shippedAlpha, at.failure, at.practice, ...at.rows.map((row) => row.verdict)]) assert.ok(value >= 0 && value <= 1);
      at.oldGrid.forEach((record, index) => assert.deepEqual(record.cells.map((cell) => cell.type), Object.values(run.data.old[index]).map(typeName)));
      at.newGrid.forEach((record, index) => assert.deepEqual(record.cells.map((cell) => cell.type), Object.values(run.data.new[index]).map(typeName)));
      if (at.failure > 0) assert.ok(at.rows.every((row) => row.verdict === 1), `${run.label}: the failure is shown after every field is compared`);
      if (at.practice > 0 && !at.finished) assert.equal(at.failure, 1);
    }
  }
});

test('each further input: in the intro the records drop into their rows, the old batch first, one record after another', () => {
  for (const run of alternates) {
    const columns = columnsOf(run);
    const records = [...run.data.old.map((record, index) => ['old', index, String(record.id)]), ...run.data.new.map((record, index) => ['new', index, String(record.id)])];
    assert.equal(new Set(records.map(([, , id]) => id)).size, records.length, `${run.label}: every id is its own`);
    const heights = records.map(() => []);
    const firsts = records.map(() => Infinity);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(run, t);
      records.forEach(([grid, index, id], order) => {
        const text = drawn.texts.find((item) => item.text === id && near(item.x, LEFT) && item.alpha > 0);
        if (!text) return;
        assert.ok(text.y <= rowTop(grid, index) + 15 + 1e-9 && text.y >= rowTop(grid, index) + 15 - DROP - 1e-9, `${run.label}: ${id} drops from just above its row`);
        const cells = drawn.strokes.filter((item) => near(item.y, text.y - 15) && near(item.w, CELL_W));
        assert.equal(cells.length, columns[grid].length, `${run.label}: the cells of ${id} come with it`);
        heights[order].push(text.y);
        firsts[order] = Math.min(firsts[order], t);
      });
    }
    heights.forEach((seen, order) => {
      rising(seen, `${run.label}: ${records[order][2]}`);
      assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], rowTop(records[order][0], records[order][1]) + 15), `${run.label}: ${records[order][2]} is seen dropping, and rests in its row`);
      if (order) assert.ok(firsts[order] > firsts[order - 1], `${run.label}: one record after another, the old batch first`);
    });
  }
});

test('each further input: while a batch is read the amber frame moves to each record in hand, dropping onto the first', () => {
  for (const run of alternates) {
    const columns = columnsOf(run);
    const paths = new Map();
    for (const t of momentsIn(run, 'profile', 0.02)) {
      const at = sceneFor(run, t);
      const frames = drawnFor(run, t).strokes.filter((item) => item.color === COLOR.amber && near(item.h, CELL_H + 4));
      const current = [...at.oldGrid.map((record, index) => ['old', index, record]), ...at.newGrid.map((record, index) => ['new', index, record])].filter(([, , record]) => record.current);
      assert.equal(frames.length, current.length, `${run.label}: one frame while a record is in hand, at ${t.toFixed(2)}`);
      if (!current.length) continue;
      const [[grid, index]] = current;
      const [frame] = frames;
      assert.ok(near(frame.x, LEFT - 4) && near(frame.w, cellX(columns[grid].length) - CELL_GAP + 3 - (LEFT - 4)), `${run.label}: around the whole record`);
      const to = rowTop(grid, index) - 2;
      const from = index ? rowTop(grid, index - 1) - 2 : to - DROP;
      const p = (frame.y - from) / (to - from);
      assert.ok(p >= -1e-9 && p <= 1 + 1e-9, `${run.label}: between the record before and the record in hand, at ${t.toFixed(2)}`);
      const key = `${grid}:${index}`;
      if (!paths.has(key)) paths.set(key, []);
      paths.get(key).push(p);
    }
    assert.deepEqual([...paths.keys()], [...run.data.old.map((record, index) => `old:${index}`), ...run.data.new.map((record, index) => `new:${index}`)]);
    for (const [key, seen] of paths) {
      rising(seen, `${run.label}: the frame on ${key}`);
      assert.ok(distinct(seen) >= 4 && near(seen[seen.length - 1], 1), `${run.label}: the frame is seen moving to ${key}, and rests on it`);
    }
  }
});

test('each further input: each type name a record adds to a set travels from its cell to its field in the table, which changes as it arrives', () => {
  const later = [];
  for (const run of alternates) {
    // Which names each record adds, worked out here from the batches: a name the set of its field does not hold yet.
    const expectedSends = [];
    for (const grid of ['old', 'new']) {
      const seen = {};
      run.data[grid].forEach((record, index) => {
        for (const [field, value] of Object.entries(record)) {
          const type = typeName(value);
          if (!(seen[field] || new Set()).has(type)) expectedSends.push(`${grid}:${index}:${field}:${type}`);
          seen[field] = (seen[field] || new Set()).add(type);
        }
      });
    }
    later.push(expectedSends.filter((key) => !key.startsWith('old:0') && !key.startsWith('new:0')));
    const columns = columnsOf(run);
    const paths = new Map();
    for (const t of momentsIn(run, 'profile', 0.02)) {
      const at = sceneFor(run, t);
      const drawn = drawnFor(run, t);
      // a type name on its way: not in a grid cell's middle and not at a column of the table
      const flying = drawn.texts.filter((item) => Object.values(COLOR.types).includes(item.color) && item.align === 'center'
        && ![0, 1, 2, 3, 4, 5].some((column) => near(item.x, cellX(column) + CELL_W / 2)));
      const sends = at.send ? at.send.cells.filter((cell) => cell.p > 0 && cell.p < 1) : [];
      assert.equal(flying.length, sends.length, `${run.label}: every name on its way is one the record adds, at ${t.toFixed(2)}`);
      for (const cell of sends) {
        assert.equal(cell.column, columns[at.send.grid].indexOf(cell.field), `${run.label}: ${cell.field} leaves from its own column of the ${at.send.grid} grid`);
        const index = at.rows.findIndex((row) => row.field === cell.field);
        const row = at.rows[index];
        const types = at.send.grid === 'old' ? row.oldTypes : row.newTypes;
        const from = [cellX(cell.column) + CELL_W / 2, rowTop(at.send.grid, at.send.record) + 15];
        const to = [nameAt(types, cell.type, at.send.grid), tableY(index)];
        const item = flying.find((candidate) => candidate.text === cell.type && near((candidate.y - from[1]) * (to[0] - from[0]), (candidate.x - from[0]) * (to[1] - from[1]), 1e-6));
        assert.ok(item, `${run.label}: ${cell.type} for ${cell.field} is on the straight way from its cell to its place in the table`);
        assert.equal(item.color, COLOR.types[cell.type]);
        const shown = drawn.texts.find((candidate) => near(candidate.x, TABLE_X + COLUMNS[at.send.grid === 'old' ? 1 : 2]) && near(candidate.y, tableY(index)));
        const without = types.filter((name) => name !== cell.type);
        assert.equal(shown.text, without.length ? without.join(', ') : '-', `${run.label}: the list of ${cell.field} waits for ${cell.type}`);
        const key = `${at.send.grid}:${at.send.record}:${cell.field}:${cell.type}`;
        if (!paths.has(key)) paths.set(key, []);
        // how far along, on the axis it moves most on: from the first row yesterday to the first row of the table the
        // way is level
        paths.get(key).push(Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]) ? (item.x - from[0]) / (to[0] - from[0]) : (item.y - from[1]) / (to[1] - from[1]));
      }
    }
    assert.deepEqual([...paths.keys()].sort(), expectedSends.slice().sort(), `${run.label}: exactly the names that are new to their set travel`);
    for (const [key, seen] of paths) {
      rising(seen, `${run.label}: ${key}`);
      assert.ok(distinct(seen) >= 5, `${run.label}: ${key} is seen on its way`);
    }
    const end = drawnFor(run, beatIn(run, 'profile', 'new').start + beatIn(run, 'profile', 'new').duration - 0.01);
    run.stored.fields.forEach((field, index) => {
      const shown = end.texts.find((candidate) => near(candidate.x, TABLE_X + COLUMNS[2]) && near(candidate.y, tableY(index)));
      assert.equal(shown.text, (run.stored.new.types[field] || []).join(', ') || '-', `${run.label}: after the batch the list of ${field} is complete`);
    });
  }
  assert.deepEqual(later, [['new:1:score:NoneType'], ['new:3:score:str']], "after each batch's first record only d2's None and f4's word are new to their sets");
});

test('each further input: a comparison reads its rows from left to right, up to the verdict, which drops into place', () => {
  for (const run of alternates) {
    for (const beat of run.timeline.beats.filter((candidate) => candidate.kind === 'compare')) {
      const indexes = beat.fields.map((field) => run.stored.fields.indexOf(field));
      const widths = indexes.map(() => []);
      const verdicts = indexes.map(() => []);
      for (let local = 0; local <= beat.duration - 0.01; local += 0.02) {
        const drawn = drawnFor(run, beat.start + local);
        indexes.forEach((index, which) => {
          const y = tableY(index) - 17;
          const bar = drawn.rects.find((item) => item.color === COLOR.ink && near(item.y, y) && near(item.alpha, 0.07));
          const marker = drawn.rects.find((item) => item.color === COLOR.ink && near(item.y, y) && near(item.alpha, 0.45));
          if (bar) {
            widths[which].push(bar.w);
            if (marker) assert.ok(near(marker.x + marker.w, bar.x + bar.w), `${run.label}: the marker leads the bar`);
            else assert.ok(bar.w === 0 || near(bar.w, W - LEFT - TABLE_X + 8), `${run.label}: no marker once the row is read`);
          }
          const verdict = drawn.texts.find((item) => near(item.x, TABLE_X + COLUMNS[4]) && item.text === verdictsOf(run.trace, run.stored.fields[index]).join(', ') && item.alpha > 0
            && item.y >= tableY(index) - DROP - 1e-9 && item.y <= tableY(index) + 1e-9);
          if (verdict) {
            assert.ok(widths[which].length && near(widths[which][widths[which].length - 1], W - LEFT - TABLE_X + 8), `${run.label}: the verdict comes once the row is read`);
            verdicts[which].push(verdict.y);
          }
        });
      }
      indexes.forEach((index, which) => {
        const field = run.stored.fields[index];
        rising(widths[which], `${run.label}: the bar of ${field}`);
        assert.ok(distinct(widths[which]) >= 8 && near(widths[which][widths[which].length - 1], W - LEFT - TABLE_X + 8), `${run.label}: the row of ${field} is seen read`);
        rising(verdicts[which], `${run.label}: the verdict of ${field}`);
        assert.ok(distinct(verdicts[which]) >= 5 && near(verdicts[which][verdicts[which].length - 1], tableY(index)), `${run.label}: the verdict of ${field} drops into place`);
      });
    }
  }
});

test('each further input: the filter drops onto the first score of today, goes down to the value it stops at and turns red; the lines below drop in after it', () => {
  assert.deepEqual(alternates.map(stuckOf), [1, 3], 'd2 holds a None, and f4, the last record, the word high');
  for (const run of alternates) {
    const failure = beatIn(run, 'failure');
    const stuck = stuckOf(run);
    const column = columnsOf(run).new.indexOf('score');
    const tops = [];
    let redAt = Infinity;
    const lineHeights = { error: [], report: [] };
    for (let local = 0; local <= failure.duration - 0.01; local += 0.02) {
      const drawn = drawnFor(run, failure.start + local);
      const frames = drawn.strokes.filter((item) => near(item.w, CELL_W + 4) && near(item.h, CELL_H + 4));
      assert.ok(frames.length <= 1);
      if (frames.length) {
        const [frame] = frames;
        assert.ok(near(frame.x, cellX(column) - 2), `${run.label}: on the score column`);
        assert.ok(frame.y >= rowTop('new', 0) - 2 - DROP - 1e-9 && frame.y <= rowTop('new', stuck) - 2 + 1e-9);
        tops.push(frame.y);
        if (frame.color === COLOR.red) {
          assert.ok(near(frame.y, rowTop('new', stuck) - 2), `${run.label}: red only on the value it stops at`);
          redAt = Math.min(redAt, local);
        } else assert.equal(frame.color, COLOR.ink);
      }
      for (const [key, start] of [['error', 'the filter on score'], ['report', 'the report, before the job']]) {
        const item = drawn.texts.find((candidate) => candidate.text.startsWith(start) && candidate.alpha > 0);
        if (item) {
          assert.ok(local >= redAt, `${run.label}: the ${key} line comes once the filter has stopped`);
          lineHeights[key].push(item.y);
        }
      }
    }
    rising(tops, `${run.label}: the filter`);
    assert.ok(distinct(tops) >= 8 && near(tops[tops.length - 1], rowTop('new', stuck) - 2), `${run.label}: the filter is seen going down to the value it stops at, and stays there`);
    assert.ok(tops.some((y) => near(y, rowTop('new', 0) - 2)), `${run.label}: the filter lands on the first score of today before it moves on`);
    const between = tops.filter((y) => y > rowTop('new', 0) - 2 + 1e-6 && y < rowTop('new', stuck) - 2 - 1e-6);
    assert.ok(distinct(between) >= 5, `${run.label}: the filter is seen sliding down the column, past the scores it accepts`);
    for (const [key, rest] of [['error', 362], ['report', 384]]) {
      rising(lineHeights[key], `${run.label}: the ${key} line`);
      assert.ok(distinct(lineHeights[key]) >= 5 && near(lineHeights[key][lineHeights[key].length - 1], rest), `${run.label}: the ${key} line drops into place`);
    }
    const practice = [];
    const alphas = [];
    for (const t of momentsOf(run.timeline, 'practice', 0.02)) {
      const drawn = drawnFor(run, t);
      const item = drawn.texts.find((candidate) => candidate.text.startsWith('practice, int and float') && candidate.alpha > 0);
      if (item) practice.push(item.y);
      const frame = drawn.strokes.find((candidate) => near(candidate.w, CELL_W + 4) && near(candidate.h, CELL_H + 4));
      alphas.push(frame ? frame.alpha : 0);
    }
    rising(practice, `${run.label}: the practice line`);
    assert.ok(distinct(practice) >= 5 && near(practice[practice.length - 1], 410), `${run.label}: the practice line drops into place`);
    rising(alphas.map((alpha) => -alpha), `${run.label}: the filter frame`);
    assert.equal(alphas[alphas.length - 1], 0, `${run.label}: the filter frame is gone by the end`);
  }
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(strictIn(finished), []);
  assert.deepEqual(crowdedIn(finished), []);
  // Old types of fifteen characters, as "NoneType, float" would be, run into the new types beside them; thirteen, as
  // "NoneType, str", stay clear. New types of eighteen characters run into the count beside them; fifteen stay clear.
  // The model turns away the lists that would touch before they are drawn.
  const at = (column, field) => finished.texts.find((item) => near(item.x, TABLE_X + COLUMNS[column]) && near(item.y, tableY(trace.fields.indexOf(field))));
  const swapped = (item, text) => ({ texts: finished.texts.map((candidate) => (candidate === item ? { ...item, text } : candidate)) });
  const [scoreOld, labelNew] = [at(1, 'score'), at(2, 'label')];
  assert.deepEqual([scoreOld.text, labelNew.text], ['float', 'NoneType, str']);
  assert.deepEqual(strictIn(swapped(scoreOld, 'NoneType, float')), ['"NoneType, float" meets "float, str"']);
  assert.deepEqual(strictIn(swapped(scoreOld, 'NoneType, str')), []);
  assert.deepEqual(strictIn(swapped(labelNew, 'NoneType, int, str')), ['"NoneType, int, str" meets "3 of 4"']);
  assert.deepEqual(strictIn(swapped(labelNew, 'float, int, str')), []);
  // And by the site's rule: a copy of a text drawn 2 px to the right overlaps it, and one drawn at the right edge
  // leaves the canvas.
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...labelNew, x: labelNew.x + 2 }] }), ['"NoneType, str" overlaps "NoneType, str"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...labelNew, x: W - 5 }] }), ['"NoneType, str" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
