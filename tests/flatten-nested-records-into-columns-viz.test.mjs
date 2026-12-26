// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, treeOf, put, collect, flatten, flattenCounting, columns, toCsv, W, H } from '../scenarios/flatten-nested-records-into-columns/visuals/flatRecordsModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/flatten-nested-records-into-columns/python/fixtures/records.json');
const expected = read('../scenarios/flatten-nested-records-into-columns/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const flat = (record) => Object.fromEntries(flatten(record));
// The value a dotted column name points at, found by walking back into the record.
const reach = (record, name) => name.split('.').reduce((value, part) => (Array.isArray(value) ? value[Number(part)] : value[part]), record);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(flat({ a: { b: [{ c: { d: [10, { e: 'deep' }] } }, 'second'] }, z: null }), { 'a.b.0.c.d.0': 10, 'a.b.0.c.d.1.e': 'deep', 'a.b.1': 'second', z: null });
  assert.deepEqual(flat({ a: {}, b: [], c: 1, d: { e: [] } }), { c: 1 }, 'an empty dictionary or list leaves no column');
  for (const record of data.records) {
    for (const [name, value] of flatten(record)) assert.equal(reach(record, name), value, name);
  }
  assert.throws(() => flatten({ 'usage.input': 1, usage: { input: 2 } }), /two values want the column usage.input/);
  assert.throws(() => flatten([{ id: 'r1' }]), /a record has to be a dictionary/);
  assert.throws(() => flatten(null), /a record has to be a dictionary/);
  const row = new Map([['id', 'r1']]);
  assert.throws(() => put(row, 'id', 'r2'), /two values want the column id/);
  const path = ['usage'];
  collect(data.records[0].usage, path, new Map());
  assert.deepEqual(path, ['usage'], 'the path that was passed in is not changed');
  assert.deepEqual(columns([new Map([['b', 1], ['a', 2]]), new Map([['a', 3], ['c', 4]])]), ['b', 'a', 'c']);
  const tricky = [new Map([['id', 'a, b'], ['note', 'say "hi"']]), new Map([['id', 'two\nlines'], ['extra', null]]), new Map([['note', '']])];
  assert.equal(toCsv(tricky, columns(tricky)), 'id,note,extra\n"a, b","say ""hi""",\n"two\nlines",,\n,,\n');
  assert.equal(toCsv(data.records.map(flatten), trace.columns), trace.csv);
  assert.deepEqual(Object.fromEntries(flattenCounting({ id: 'x', calls: { retries: [3, 4, 5], first: { stops: [] } } })), { id: 'x', 'calls.retries.count': 3, 'calls.first.stops.count': 0 });
  assert.deepEqual(data.records.map((record) => flattenCounting(record).get('tools.count')), [1, 0, 2, 0]);
  assert.equal(data.records.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'walk', 'walk', 'walk', 'others', 'totals', 'practice']);
  const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
  assert.deepEqual(walks.map((beat) => [beat.from, beat.to]), [[0, 3], [4, 5], [6, 9]], 'the three stretches of the walk cover the ten values');
  timeline.readAt.forEach((at, leaf) => {
    const walk = walks.find((beat) => leaf >= beat.from && leaf <= beat.to);
    assert.ok(at >= walk.start + 0.4 && at + 0.3 <= walk.start + walk.duration - 0.5, `value ${leaf} is read inside its beat, with time left to look`);
    if (leaf) assert.ok(at - timeline.readAt[leaf - 1] >= 0.7, `value ${leaf} follows the one before at a pace that can be read`);
  });
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list',
    'What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary',
    'that is the column: id, model, usage.input, and usage.output',
    'the function calls itself, with a path that is one name longer: usage, cache, read',
    'the position takes the place of a key: tools, 0, name, and later tools, 1, name',
    'The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms',
    'Now a column can be added up: 2,337 input tokens, and 812 read from the cache. And the request with an error is in the table: r4',
    'Then the table has 9 columns']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tree is the record, with one line for each name and the ten values in the order of the walk', () => {
  const tree = treeOf(data.records[2]);
  assert.deepEqual(tree.map((line) => `${'  '.repeat(line.depth)}${line.text}`), ['id: "r3"', 'model: "large"', 'usage:', '  input: 1490', '  output: 310', '  cache:', '    read: 0', '    write: 1490',
    'tools:', '  0:', '    name: "find_orders"', '    ms: 38', '  1:', '    name: "get_order"', '    ms: 12']);
  const values = tree.filter((line) => line.leaf !== null);
  assert.deepEqual(values.map((line) => line.leaf), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(values.map((line) => line.name), trace.walk.map((step) => step.path.join('.')), 'the lines of the tree are the steps of the walk');
  assert.deepEqual(values.map((line) => line.name), [...flatten(data.records[2]).keys()]);
});

test('the walk reads one value at a time, marks the names on the way, and fills the column of that value', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const reads = at.tree.filter((line) => line.leaf !== null).map((line) => line.read);
    for (let index = 1; index < reads.length; index += 1) assert.ok(reads[index - 1] >= reads[index], `in order at ${t}`);
    assert.ok(reads.filter((value) => value > 0 && value < 1).length <= 1, `one value at a time at ${t}`);
    assert.ok(at.tree.filter((line) => line.current).length <= 1);
    const current = at.tree.find((line) => line.current);
    if (current) {
      assert.equal(at.path.join('.'), current.name, `the path shown at ${t} is the way to the value being read`);
      const marked = at.tree.filter((line) => line.onPath).map((line) => line.name);
      const wanted = at.path.slice(0, -1).map((part, index) => at.path.slice(0, index + 1).join('.'));
      assert.deepEqual(marked, wanted, `the green names at ${t} are the names on the way`);
    }
    const shown = at.records[2];
    trace.columns.forEach((column, position) => {
      const line = at.tree.find((entry) => entry.name === column && entry.leaf !== null);
      assert.equal(shown.shown[position], line ? line.read : 0, `the cell for ${column} appears when its value is read`);
    });
    if (at.records.some((record, index) => index !== 2 && record.shown.some((value) => value > 0))) assert.ok(reads.every((value) => value === 1), `the other records wait for the walk at ${t}`);
    if (reads.some((value) => value > 0)) assert.equal(at.shipped.alpha, 1, `what shipped is shown before the walk at ${t}`);
  }
  const second = timeline.beats.filter((beat) => beat.kind === 'walk')[1];
  const deep = scene(second.start + 1.0);
  assert.deepEqual([deep.path, deep.tree.filter((line) => line.onPath).map((line) => line.text)], [['usage', 'cache', 'read'], ['usage:', 'cache:']]);
});

test('the final scene holds the tree, the whole table, what shipped, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.tree.every((line) => line.shown === 1 && !line.current && !line.onPath));
  assert.deepEqual(end.names.map((entry) => [entry.name, entry.shown]), trace.columns.map((name) => [name, 1]));
  assert.deepEqual(end.records.map((record) => [record.id, record.cells.filter((cell) => cell !== '').length]), [['r1', 8], ['r2', 6], ['r3', 10], ['r4', 6]]);
  assert.ok(end.records.every((record) => record.shown.every((value, position) => value === 1 || (record.id === 'r3' && record.cells[position] === ''))));
  assert.deepEqual([end.filled, end.shipped.alpha, end.shipped.columns], [1, 1, ['id', 'model', 'usage', 'tools']]);
  assert.equal(end.shipped.cells[2], "{'input': 1490, 'output': 310, 'cache': {'read': 0, 'write': 1490}}");
  assert.deepEqual(end.totals, { alpha: 1, input: 2337, cached: 812, failed: ['r4'] });
  assert.deepEqual([end.practice, end.practiceTrace.counts, end.practiceTrace.columns.length, end.columnsInAll], [1, [1, 0, 2, 0], 9, 12]);
});

test('every sampled moment is consistent: fifteen lines, twelve columns, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.tree.length, at.names.length, at.records.length], [15, 12, 4]);
    const values = [...at.tree.flatMap((line) => [line.shown, line.read]), ...at.names.map((entry) => entry.shown), ...at.records.flatMap((record) => record.shown),
      at.filled, at.shipped.alpha, at.totals.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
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
