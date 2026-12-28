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
