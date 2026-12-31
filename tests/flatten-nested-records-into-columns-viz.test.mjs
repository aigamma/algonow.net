// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, treeOf, put, collect, flatten, flattenCounting, columns, toCsv, W, H } from '../scenarios/flatten-nested-records-into-columns/visuals/flatRecordsModel.js';
import { DROP, LEFT, STEP, TABLE_X, RECORD_X, CHAR, JOINED, JOINED_Y, SHIPPED_Y, TOTALS_Y, PRACTICE_Y, COLOR, lineY, valueX, sumsAt } from '../scenarios/flatten-nested-records-into-columns/visuals/flatRecordsModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
// How far a text has come on the straight way from one place to another, or null when it is off that way.
function onWay(item, from, to) {
  const p = Math.abs(to[1] - from[1]) > Math.abs(to[0] - from[0]) ? (item.y - from[1]) / (to[1] - from[1]) : (item.x - from[0]) / (to[0] - from[0]);
  return p >= -1e-9 && p <= 1 + 1e-9 && near(item.x, from[0] + (to[0] - from[0]) * p, 1e-6) && near(item.y, from[1] + (to[1] - from[1]) * p, 1e-6) ? p : null;
}
const momentsOfAll = (kind, every) => timeline.beats.filter((beat) => beat.kind === kind).flatMap((beat) => {
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
});

test('the lines of the record drop in one after another', () => {
  const heights = timeline.tree.map(() => []);
  const firsts = timeline.tree.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    timeline.tree.forEach((line, index) => {
      const item = visible(drawn).find((entry) => entry.text === line.text && near(entry.x, LEFT + line.depth * 14) && entry.y <= lineY(index) + 1e-9 && entry.y >= lineY(index) - DROP - 1e-9);
      if (!item) return;
      heights[index].push(item.y);
      firsts[index] = Math.min(firsts[index], t);
    });
  }
  heights.forEach((seen, index) => {
    rising(seen, `line ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], lineY(index)), `line ${index + 1} is seen dropping, and rests`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], 'one after another');
  });
});

test('what shipped: everything under usage, then everything under tools, comes down into the one cell that holds it, and then that cell appears', () => {
  const groups = { usage: [], tools: [] };
  let top = null;
  timeline.tree.forEach((line, index) => { if (line.depth === 0) top = line.name; else if (groups[top]) groups[top].push(index); });
  assert.deepEqual([groups.usage.length, groups.tools.length], [5, 6], 'five lines under usage, six under tools');
  const seen = new Map();
  const cellFirst = {};
  const lastLift = {};
  const firstLift = {};
  const cellHeights = { usage: [], tools: [] };
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const drawn = drawnAt(t);
    const amber = visible(drawn).filter((item) => item.color === COLOR.amber);
    ['usage', 'tools'].forEach((name, group) => {
      const to = [LEFT + 14 + `${name} = `.length * CHAR, SHIPPED_Y + (group + 1) * 16];
      for (const index of groups[name]) {
        const line = timeline.tree[index];
        const item = amber.find((entry) => entry.text === line.text && onWay(entry, [LEFT + line.depth * 14, lineY(index)], to) !== null);
        if (!item) continue;
        const p = onWay(item, [LEFT + line.depth * 14, lineY(index)], to);
        if (p <= 1e-9 || p >= 1 - 1e-9) continue;
        if (!seen.has(index)) seen.set(index, []);
        seen.get(index).push(p);
        lastLift[name] = t;
        firstLift[name] = Math.min(firstLift[name] ?? Infinity, t);
      }
      const cell = amber.find((entry) => entry.text.startsWith(`${name} = `) && near(entry.x, LEFT + 14));
      if (cell) {
        cellFirst[name] = Math.min(cellFirst[name] ?? Infinity, t);
        cellHeights[name].push(cell.y);
      }
    });
  }
  assert.deepEqual([...seen.keys()].sort((a, b) => a - b), [...groups.usage, ...groups.tools], 'every line under usage and tools comes down');
  for (const [index, values] of seen) {
    rising(values, `line ${index + 1}`);
    assert.ok(distinct(values) >= 5, `line ${index + 1} is seen coming down`);
  }
  assert.ok(firstLift.tools > lastLift.usage, 'everything under usage is in before anything under tools moves');
  assert.ok(cellFirst.usage > lastLift.usage && cellFirst.tools > lastLift.tools, 'a cell appears once everything under it is in');
  for (const [name, group] of [['usage', 0], ['tools', 1]]) {
    rising(cellHeights[name], `the ${name} cell`);
    assert.ok(distinct(cellHeights[name]) >= 5 && near(cellHeights[name][cellHeights[name].length - 1], SHIPPED_Y + (group + 1) * 16), `the ${name} cell drops into place`);
  }
});

test('the white bar goes from the value read before to the one being read, dropping onto the first', () => {
  const lineOfLeaf = (leaf) => timeline.tree.findIndex((line) => line.leaf === leaf);
  const paths = new Map();
  for (const t of momentsOfAll('walk', 0.02)) {
    const at = scene(t);
    const bars = drawnAt(t).rects.filter((item) => item.color === COLOR.ink && item.w === 3 && item.h === STEP);
    const current = at.tree.findIndex((line) => line.current);
    assert.equal(bars.length, current < 0 ? 0 : 1, `one bar while a value is read at ${t.toFixed(2)}`);
    if (current < 0) continue;
    const leaf = at.tree[current].leaf;
    const to = lineY(current) - 11;
    const from = leaf ? lineY(lineOfLeaf(leaf - 1)) - 11 : to - DROP;
    const p = (bars[0].y - from) / (to - from);
    assert.ok(p >= -1e-9 && p <= 1 + 1e-9, `between the value before and the value being read, at ${t.toFixed(2)}`);
    if (!paths.has(leaf)) paths.set(leaf, []);
    paths.get(leaf).push(p);
  }
  assert.deepEqual([...paths.keys()], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const [leaf, values] of paths) {
    rising(values, `the bar on value ${leaf + 1}`);
    assert.ok(distinct(values) >= 4 && near(values[values.length - 1], 1), `the bar is seen going to value ${leaf + 1}, and rests on it`);
  }
});

test('each value read travels to its cell for r3, while its column name comes up from the path joined by dots', () => {
  const paths = new Map();
  for (const t of momentsOfAll('walk', 0.02)) {
    const at = scene(t);
    const current = at.tree.findIndex((line) => line.current);
    if (current < 0) continue;
    const line = at.tree[current];
    const column = trace.columns.indexOf(line.name);
    const value = trace.rows[2].cells[column];
    const drawn = drawnAt(t);
    const cellTo = [RECORD_X[2], lineY(column)];
    const valueItem = visible(drawn).find((item) => item.text === value && item.color === COLOR.ink && onWay(item, [valueX(line), lineY(current)], cellTo) !== null && !near(item.x, valueX(line)) );
    const nameItem = visible(drawn).find((item) => item.text === line.name && item.color === COLOR.green && onWay(item, [LEFT + JOINED.length * CHAR, JOINED_Y], [TABLE_X, lineY(column)]) !== null);
    if (!valueItem) {
      assert.ok(at.walkFly.p === 0 || at.walkFly.p === 1, `the value of ${line.name} is in its line or in its cell at ${t.toFixed(2)}`);
      continue;
    }
    const p = onWay(valueItem, [valueX(line), lineY(current)], cellTo);
    assert.ok(nameItem, `the column name ${line.name} comes with it`);
    assert.ok(near(onWay(nameItem, [LEFT + JOINED.length * CHAR, JOINED_Y], [TABLE_X, lineY(column)]), p, 1e-6), 'the two move together');
    assert.equal(visible(drawn).filter((item) => item.text === value && near(item.x, RECORD_X[2]) && near(item.y, lineY(column))).length, p >= 1 - 1e-9 ? 1 : 0, 'the cell fills when the value arrives');
    if (!paths.has(line.name)) paths.set(line.name, []);
    paths.get(line.name).push(p);
  }
  assert.deepEqual([...paths.keys()], trace.walk.map((step) => step.path.join('.')));
  for (const [name, values] of paths) {
    rising(values, name);
    assert.ok(distinct(values) >= 8, `${name} is seen on its way`);
  }
});

test('the other records fill their cells from the top down, and the short marks drop in', () => {
  for (const index of [0, 1, 3]) {
    const firsts = [];
    trace.rows[index].cells.forEach((cell, position) => {
      if (cell === '') return;
      const heights = [];
      let first = Infinity;
      for (const t of momentsOf(timeline, 'others', 0.02)) {
        const item = visible(drawnAt(t)).find((entry) => entry.text === cell && near(entry.x, RECORD_X[index]) && entry.y <= lineY(position) + 1e-9 && entry.y >= lineY(position) - DROP - 1e-9);
        if (item) { heights.push(item.y); first = Math.min(first, t); }
      }
      rising(heights, `${trace.rows[index].id} ${trace.columns[position]}`);
      assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], lineY(position)), `${trace.rows[index].id} ${trace.columns[position]} is seen dropping into its cell`);
      firsts.push(first);
    });
    firsts.forEach((first, order) => order === 0 || assert.ok(first > firsts[order - 1], `${trace.rows[index].id} from the top down`));
  }
  const marks = [];
  for (const t of momentsOf(timeline, 'others', 0.02)) {
    const item = visible(drawnAt(t)).find((entry) => entry.text.startsWith('-  an empty cell'));
    if (item) marks.push(item.y);
  }
  rising(marks, 'the empty-cell line');
  assert.ok(distinct(marks) >= 5 && near(marks[marks.length - 1], 276), 'the empty-cell line drops in');
});

test('the values of usage.input, then of usage.cache.read, travel into the line that adds them up, which then drops in', () => {
  const sums = sumsAt(trace.totals);
  const seen = new Map();
  let lastAdd = -Infinity;
  const heights = [];
  let lineFirst = Infinity;
  for (const t of momentsOf(timeline, 'totals', 0.02)) {
    const drawn = drawnAt(t);
    ['usage.input', 'usage.cache.read'].forEach((column, which) => {
      const position = trace.columns.indexOf(column);
      trace.rows.forEach((row, index) => {
        if (row.cells[position] === '') return;
        const item = visible(drawn).find((entry) => entry.color === COLOR.green && entry.text === row.cells[position] && onWay(entry, [RECORD_X[index], lineY(position)], [sums[which], TOTALS_Y]) !== null);
        if (!item) return;
        const p = onWay(item, [RECORD_X[index], lineY(position)], [sums[which], TOTALS_Y]);
        if (p <= 1e-9 || p >= 1 - 1e-9) return;
        const key = `${column}:${row.id}`;
        if (!seen.has(key)) seen.set(key, []);
        seen.get(key).push(p);
        lastAdd = t;
      });
    });
    const line = visible(drawn).find((entry) => entry.text.startsWith('a column can now be added up'));
    if (line) { heights.push(line.y); lineFirst = Math.min(lineFirst, t); }
  }
  assert.deepEqual([...seen.keys()], ['usage.input:r1', 'usage.input:r2', 'usage.input:r3', 'usage.input:r4', 'usage.cache.read:r1', 'usage.cache.read:r2', 'usage.cache.read:r3'],
    'the four input counts, then the three cache reads (r4 has none)');
  for (const [key, values] of seen) {
    rising(values, key);
    assert.ok(distinct(values) >= 5, `${key} is seen on its way`);
  }
  assert.ok(lineFirst > lastAdd, 'the line appears once every value is in');
  rising(heights, 'the totals line');
  assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], TOTALS_Y), 'the totals line drops into place');
  const practice = [];
  for (const t of momentsOf(timeline, 'practice', 0.02)) {
    const item = visible(drawnAt(t)).find((entry) => entry.text.startsWith('practice: a list becomes one column'));
    if (item) practice.push(item.y);
  }
  rising(practice, 'the practice line');
  assert.ok(distinct(practice) >= 5 && near(practice[practice.length - 1], PRACTICE_Y), 'the practice line drops into place');
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of records (alternate-inputs.json): four calls of a support bot,
// the last cut off by a rate limit, and four calls that extract documents, the first without a cache, so that the
// columns of its tool call come before those of the cache. Their traces (alternate-traces.json) are what the Python
// suite derives from the real functions. The tests below hold each to what the lesson's own records are held to,
// against what is found here apart from the model: every flat row walked out of its record with a stack, never a
// function that calls itself, the columns in the order first seen, the cells of what shipped written as Python writes
// a dictionary and a list, the sums, and the lines of the record.
import { createHash } from 'node:crypto';
import { PATH_Y, TEXT_MAX, COUNT_MAX, TOOLS_MAX, CACHED_MAX } from '../scenarios/flatten-nested-records-into-columns/visuals/flatRecordsModel.js';

const alternateInputs = read('../scenarios/flatten-nested-records-into-columns/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/flatten-nested-records-into-columns/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built, input);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's records");
const FURTHER_LABELS = ['four calls of a support bot', 'four calls that extract documents'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatsOf = (replay, kind) => replay.timeline.beats.filter((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, replay.at(seconds)); return out; };
// Every `every` seconds of each step of a kind, and its very last moment.
const momentsIn = (replay, kind, every = 0.02) => beatsOf(replay, kind).flatMap((beat) => {
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
});

// Every value of a record with the dotted names of the way to it, in the order a walk into the record meets them,
// found with a stack: an item is put back in reverse so that the first comes off first.
const walkOut = (record) => {
  const out = [];
  const stack = [[record, []]];
  while (stack.length) {
    const [value, path] = stack.pop();
    if (typeof value === 'object' && value !== null) {
      const items = Array.isArray(value) ? value.map((inner, position) => [String(position), inner]) : Object.entries(value);
      for (let index = items.length - 1; index >= 0; index -= 1) stack.push([items[index][1], [...path, items[index][0]]]);
    } else out.push([path.join('.'), value]);
  }
  return out;
};
// The practice's record: every list replaced by its length, under the name count.
const counting = (value) => (Array.isArray(value) ? { count: value.length }
  : (typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, counting(inner)])) : value));
const firstSeen = (rows) => {
  const names = [];
  for (const row of rows) for (const [name] of row) if (!names.includes(name)) names.push(name);
  return names;
};
// What a set of records comes to, found here apart from the model.
const studyOf = (input) => {
  const rows = input.records.map(walkOut);
  const names = firstSeen(rows);
  const valueOf = (row, name) => row.find(([key]) => key === name)?.[1];
  const counted = input.records.map((record) => walkOut(counting(record)));
  return { rows, names, cells: rows.map((row) => names.map((name) => (row.some(([key]) => key === name) ? String(valueOf(row, name)) : ''))),
    input: rows.reduce((total, row) => total + valueOf(row, 'usage.input'), 0), cached: rows.reduce((total, row) => total + (valueOf(row, 'usage.cache.read') ?? 0), 0),
    failed: input.records.filter((record) => Object.hasOwn(record, 'error')).map((record) => record.id),
    countedNames: firstSeen(counted), counts: counted.map((row) => valueOf(row, 'tools.count')) };
};
// The text Python gives a value, written here for the values these records hold: a str in single quotes, an int in
// digits, a dict as 'key': value in braces, a list in brackets, the parts after a comma and a space.
const pythonRepr = (value) => {
  if (Array.isArray(value)) return `[${value.map(pythonRepr).join(', ')}]`;
  if (typeof value === 'object') return `{${Object.entries(value).map(([key, inner]) => `${pythonRepr(key)}: ${pythonRepr(inner)}`).join(', ')}}`;
  if (typeof value === 'string') {
    assert.match(value, /^[A-Za-z0-9_.-]*$/, 'a str that Python writes in single quotes with nothing escaped');
    return `'${value}'`;
  }
  assert.ok(Number.isInteger(value), `${value} is an int`);
  return String(value);
};
// What shipped_csv writes, read back as cells: the names of the first record as the columns, a str as it is, and the
// text Python gives any other value.
const shippedFor = (records) => {
  const names = Object.keys(records[0]);
  return { columns: names, rows: records.map((record) => names.map((name) => (typeof record[name] === 'string' ? record[name] : pythonRepr(record[name])))) };
};
// The CSV of the flat rows: within the limits no cell needs quotes.
const csvOf = (s) => {
  for (const row of s.cells) for (const cell of row) assert.ok(!/[",\n\r]/.test(cell), `${cell} needs no quotes`);
  return [s.names, ...s.cells].map((row) => `${row.join(',')}\n`).join('');
};
const listOf = (names) => (names.length > 2 ? `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}` : names.join(' and '));
const grouped = (count) => count.toLocaleString('en-US');
// The eight captions, written here from the records alone.
const captionsFor = (input) => {
  const s = studyOf(input);
  const walked = s.rows[2].map(([name]) => name);
  const own = s.names.filter((name, position) => s.cells.filter((row) => row[position] !== '').length === 1 && s.cells[3][position] !== '');
  return [
    'One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.',
    `What shipped wrote the record with the ${Object.keys(input.records[0]).length} columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.`,
    `The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: ${listOf(walked.slice(0, 4))}.`,
    `Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: ${walked[4].split('.').join(', ')}.`,
    `A list is entered item by item, and the position takes the place of a key: ${walked[6].split('.').join(', ')}, and later ${walked[8].split('.').join(', ')}.`,
    `The other ${input.records.length - 1} records fill the same table. A record without a value gets an empty cell, and the last one brings ${own.length} columns that only it has: ${listOf(own)}.`,
    `Now a column can be added up: ${grouped(s.input)} input tokens, and ${grouped(s.cached)} read from the cache. And the request with an error is in the table: ${s.failed.join(', ')}.`,
    `Practice variation: a list becomes one column with its length. Then the table has ${s.countedNames.length} columns, and a record with fifty tool calls adds one column, where it would add a hundred.`,
  ];
};
// The lines of the record on the left, written here: a name, and under it, a step further in, what is inside; a plain
// value after its name, a str in double quotes.
const treeLinesOf = (record) => {
  const lines = [];
  const visit = (value, depth) => {
    for (const [key, inner] of Array.isArray(value) ? value.map((item, position) => [String(position), item]) : Object.entries(value)) {
      if (typeof inner === 'object') {
        lines.push({ depth, text: `${key}:` });
        visit(inner, depth + 1);
      } else lines.push({ depth, text: `${key}: ${typeof inner === 'string' ? `"${inner}"` : inner}` });
    }
  };
  visit(record, 0);
  return lines;
};
const DIM = COLOR.dim;
const BG = '#0d1119', LINE = '#232c40';         // the background of the canvas, and the outline of the key's box
// Every text of the finished picture, written here from the records alone: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  return [
    ['every value inside a record gets a column that is named by the way to it', LEFT, 36, COLOR.ink],
    ['one record, as it is logged', LEFT, 58, DIM],
    ...treeLinesOf(input.records[2]).map((line, index) => [line.text, LEFT + line.depth * 14, lineY(index), COLOR.ink]),
    ['column', TABLE_X, 58, DIM],
    ...input.records.map((record, index) => [record.id, RECORD_X[index], 58, COLOR.ink]),
    ...s.names.map((name, position) => [name, TABLE_X, lineY(position), COLOR.green]),
    ...s.cells.flatMap((row, index) => row.map((cell, position) => (cell === '' ? ['-', RECORD_X[index], lineY(position), DIM] : [cell, RECORD_X[index], lineY(position), COLOR.ink]))),
    ['-  an empty cell: this record has no such value', TABLE_X, 276, DIM],
    [`what shipped, for the same record: ${Object.keys(input.records[0]).length} columns, and two of them hold the text of a Python value`, LEFT, SHIPPED_Y, COLOR.amber],
    [`usage = ${pythonRepr(input.records[2].usage)}`, LEFT + 14, SHIPPED_Y + 16, COLOR.amber],
    [`tools = ${pythonRepr(input.records[2].tools)}`, LEFT + 14, SHIPPED_Y + 32, COLOR.amber],
    [`a column can now be added up: usage.input = ${grouped(s.input)} tokens, usage.cache.read = ${grouped(s.cached)}; with an error: ${s.failed.join(', ')}`, LEFT, TOTALS_Y, COLOR.green],
    [`practice: a list becomes one column with its length: tools.count = ${s.counts.join(', ')}; ${s.countedNames.length} columns in place of ${s.names.length}`, LEFT, PRACTICE_Y, COLOR.amber],
    ['the names on the way to a value, and the column they make', LEFT + 30, 461, DIM],
    ['what shipped', 500, 461, DIM],
    ['the value that is being read', 640, 461, DIM],
  ];
};
// The filled and outlined boxes of the finished picture: the background, and the key.
const FINISHED_SHAPES = { rects: [[0, 0, W, H, BG], [LEFT, 452, 21, 9, COLOR.green], [470, 452, 21, 9, COLOR.amber], [610, 451, 3, 11, COLOR.ink]], strokes: [[610.5, 451.5, 20, 10, LINE]] };
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
const byPlace = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0);
const sameShapes = (drawn, wanted, what) => {
  for (const kind of ['rects', 'strokes']) {
    const got = drawn[kind].map((item) => [item.x, item.y, item.w, item.h, item.color]).sort(byPlace);
    const want = [...wanted[kind]].sort(byPlace);
    assert.equal(got.length, want.length, `${what}: ${want.length} ${kind}`);
    got.forEach((item, index) => assert.ok(item.slice(0, 4).every((value, at) => near(value, want[index][at], 1e-6)) && item[4] === want[index][4],
      `${what}: ${kind} ${JSON.stringify(item)} is ${JSON.stringify(want[index])}`));
  }
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, inside the margin at 872 px, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const still = drawnFor(replay, beat.start + beat.duration - 1e-6).texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box) && box.right <= 872 + 1e-9, `${what}, end of ${beat.kind}: "${box.text}" on the canvas, inside the margin`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (Object.hasOwn(state, key) ? state[key]
        : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.",
  "What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.",
  "The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: id, model, usage.input, and usage.output.",
  "Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: usage, cache, read.",
  "A list is entered item by item, and the position takes the place of a key: tools, 0, name, and later tools, 1, name.",
  "The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms.",
  "Now a column can be added up: 2,337 input tokens, and 812 read from the cache. And the request with an error is in the table: r4.",
  "Practice variation: a list becomes one column with its length. Then the table has 9 columns, and a record with fifty tool calls adds one column, where it would add a hundred.",
];
const PUBLISHED_TEXTS = [
  ["every value inside a record gets a column that is named by the way to it",28,36,"#e9edf6"],
  ["one record, as it is logged",28,58,"#9aa5bd"],
  ["id: \"r3\"",28,78,"#e9edf6"],
  ["model: \"large\"",28,93,"#e9edf6"],
  ["usage:",28,108,"#e9edf6"],
  ["input: 1490",42,123,"#e9edf6"],
  ["output: 310",42,138,"#e9edf6"],
  ["cache:",42,153,"#e9edf6"],
  ["read: 0",56,168,"#e9edf6"],
  ["write: 1490",56,183,"#e9edf6"],
  ["tools:",28,198,"#e9edf6"],
  ["0:",42,213,"#e9edf6"],
  ["name: \"find_orders\"",56,228,"#e9edf6"],
  ["ms: 38",56,243,"#e9edf6"],
  ["1:",42,258,"#e9edf6"],
  ["name: \"get_order\"",56,273,"#e9edf6"],
  ["ms: 12",56,288,"#e9edf6"],
  ["column",350,58,"#9aa5bd"],
  ["r1",480,58,"#e9edf6"],
  ["r2",580,58,"#e9edf6"],
  ["r3",680,58,"#e9edf6"],
  ["r4",780,58,"#e9edf6"],
  ["id",350,78,"#62d98a"],
  ["r1",480,78,"#e9edf6"],
  ["r2",580,78,"#e9edf6"],
  ["r3",680,78,"#e9edf6"],
  ["r4",780,78,"#e9edf6"],
  ["model",350,93,"#62d98a"],
  ["small",480,93,"#e9edf6"],
  ["small",580,93,"#e9edf6"],
  ["large",680,93,"#e9edf6"],
  ["small",780,93,"#e9edf6"],
  ["usage.input",350,108,"#62d98a"],
  ["812",480,108,"#e9edf6"],
  ["20",580,108,"#e9edf6"],
  ["1490",680,108,"#e9edf6"],
  ["15",780,108,"#e9edf6"],
  ["usage.output",350,123,"#62d98a"],
  ["96",480,123,"#e9edf6"],
  ["104",580,123,"#e9edf6"],
  ["310",680,123,"#e9edf6"],
  ["0",780,123,"#e9edf6"],
  ["usage.cache.read",350,138,"#62d98a"],
  ["0",480,138,"#e9edf6"],
  ["812",580,138,"#e9edf6"],
  ["0",680,138,"#e9edf6"],
  ["-",780,138,"#9aa5bd"],
  ["usage.cache.write",350,153,"#62d98a"],
  ["812",480,153,"#e9edf6"],
  ["0",580,153,"#e9edf6"],
  ["1490",680,153,"#e9edf6"],
  ["-",780,153,"#9aa5bd"],
  ["tools.0.name",350,168,"#62d98a"],
  ["find_orders",480,168,"#e9edf6"],
  ["-",580,168,"#9aa5bd"],
  ["find_orders",680,168,"#e9edf6"],
  ["-",780,168,"#9aa5bd"],
  ["tools.0.ms",350,183,"#62d98a"],
  ["41",480,183,"#e9edf6"],
  ["-",580,183,"#9aa5bd"],
  ["38",680,183,"#e9edf6"],
  ["-",780,183,"#9aa5bd"],
  ["tools.1.name",350,198,"#62d98a"],
  ["-",480,198,"#9aa5bd"],
  ["-",580,198,"#9aa5bd"],
  ["get_order",680,198,"#e9edf6"],
  ["-",780,198,"#9aa5bd"],
  ["tools.1.ms",350,213,"#62d98a"],
  ["-",480,213,"#9aa5bd"],
  ["-",580,213,"#9aa5bd"],
  ["12",680,213,"#e9edf6"],
  ["-",780,213,"#9aa5bd"],
  ["error.type",350,228,"#62d98a"],
  ["-",480,228,"#9aa5bd"],
  ["-",580,228,"#9aa5bd"],
  ["-",680,228,"#9aa5bd"],
  ["timeout",780,228,"#e9edf6"],
  ["error.after_ms",350,243,"#62d98a"],
  ["-",480,243,"#9aa5bd"],
  ["-",580,243,"#9aa5bd"],
  ["-",680,243,"#9aa5bd"],
  ["30000",780,243,"#e9edf6"],
  ["-  an empty cell: this record has no such value",350,276,"#9aa5bd"],
  ["what shipped, for the same record: 4 columns, and two of them hold the text of a Python value",28,352,"#f0b94b"],
  ["usage = {'input': 1490, 'output': 310, 'cache': {'read': 0, 'write': 1490}}",42,368,"#f0b94b"],
  ["tools = [{'name': 'find_orders', 'ms': 38}, {'name': 'get_order', 'ms': 12}]",42,384,"#f0b94b"],
  ["a column can now be added up: usage.input = 2,337 tokens, usage.cache.read = 812; with an error: r4",28,408,"#62d98a"],
  ["practice: a list becomes one column with its length: tools.count = 1, 0, 2, 0; 9 columns in place of 12",28,430,"#f0b94b"],
  ["the names on the way to a value, and the column they make",58,461,"#9aa5bd"],
  ["what shipped",500,461,"#9aa5bd"],
  ["the value that is being read",640,461,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'a710ec1e695f636937a4f4ae23320a51512e0500f9cbc6611f6077842784719a';
const FURTHER_CAPTIONS = [
  [
    "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.",
    "What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.",
    "The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: id, model, usage.input, and usage.output.",
    "Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: usage, cache, read.",
    "A list is entered item by item, and the position takes the place of a key: tools, 0, name, and later tools, 1, name.",
    "The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms.",
    "Now a column can be added up: 2,899 input tokens, and 1,280 read from the cache. And the request with an error is in the table: s4.",
    "Practice variation: a list becomes one column with its length. Then the table has 9 columns, and a record with fifty tool calls adds one column, where it would add a hundred.",
  ],
  [
    "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.",
    "What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.",
    "The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: id, model, usage.input, and usage.output.",
    "Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: usage, cache, read.",
    "A list is entered item by item, and the position takes the place of a key: tools, 0, name, and later tools, 1, name.",
    "The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms.",
    "Now a column can be added up: 10,227 input tokens, and 5,960 read from the cache. And the request with an error is in the table: e4.",
    "Practice variation: a list becomes one column with its length. Then the table has 9 columns, and a record with fifty tool calls adds one column, where it would add a hundred.",
  ],
];
const REFUSALS = {
  "null in place of the input":
    "the input is an object of exactly records and shipped",
  "the input without what shipped":
    "the input is an object of exactly records and shipped",
  "the input with a note beside the records and what shipped":
    "the input is an object of exactly records and shipped",
  "the input with a note in place of the records":
    "the input is an object of exactly records and shipped",
  "the input with a note in place of what shipped":
    "the input is an object of exactly records and shipped",
  "null in place of the records":
    "the records are a list of four dictionaries: the table has room for four across",
  "three records":
    "the records are a list of four dictionaries: the table has room for four across",
  "five records":
    "the records are a list of four dictionaries: the table has room for four across",
  "a record that is a list":
    "the records are a list of four dictionaries: the table has room for four across",
  "the first record without its tools":
    "each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error",
  "the second record with its model before its id":
    "each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error",
  "an error on the second record as well":
    "each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error",
  "the last record without an error":
    "each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error",
  "the last record with its error before its tools":
    "each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error",
  "two records with the id r1":
    "the ids are [\"r1\",\"r1\",\"r3\",\"r4\"]: four different texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit, one to head each record in the table",
  "an id of 15 characters":
    "the ids are [\"r1\",\"r2\",\"r3\",\"abcdefghij12345\"]: four different texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit, one to head each record in the table",
  "an empty id":
    "the ids are [\"\",\"r2\",\"r3\",\"r4\"]: four different texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit, one to head each record in the table",
  "an id that starts with -, as the mark of an empty cell does":
    "the ids are [\"-r1\",\"r2\",\"r3\",\"r4\"]: four different texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit, one to head each record in the table",
  "an id that is a number":
    "the ids are [1,\"r2\",\"r3\",\"r4\"]: four different texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit, one to head each record in the table",
  "a model of 15 characters":
    "the models are [\"small\",\"small\",\"large\",\"model-15-charss\"]: texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit",
  "a model with a comma, which CSV would put in quotes":
    "the models are [\"small,fast\",\"small\",\"large\",\"small\"]: texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit",
  "a model with a quote, which Python would write in double quotes":
    "the models are [\"small\",\"small\",\"large'\",\"small\"]: texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit",
  "null in place of a model":
    "the models are [\"small\",null,\"large\",\"small\"]: texts of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit",
  "a usage without its output":
    "a usage is {\"input\":812,\"cache\":{\"read\":0,\"write\":812}}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "a usage with its output before its input":
    "a usage is {\"output\":104,\"input\":20,\"cache\":{\"read\":812,\"write\":0}}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "an input of 1,000,000 tokens":
    "a usage is {\"input\":1000000,\"output\":310,\"cache\":{\"read\":0,\"write\":1490}}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "an output of -1 tokens":
    "a usage is {\"input\":812,\"output\":-1,\"cache\":{\"read\":0,\"write\":812}}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "an input of 812.5 tokens":
    "a usage is {\"input\":812.5,\"output\":96,\"cache\":{\"read\":0,\"write\":812}}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "an input of true, which Python counts as 1":
    "a usage is {\"input\":true,\"output\":0}: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999",
  "a cache without its write":
    "a cache is {\"read\":0}: read and write, in that order, whole numbers from 0 to 999,999",
  "a cache read of 1,000,000":
    "a cache is {\"read\":1000000,\"write\":0}: read and write, in that order, whole numbers from 0 to 999,999",
  "an empty cache":
    "a cache is {}: read and write, in that order, whole numbers from 0 to 999,999",
  "a cache read written as the text 812":
    "a cache is {\"read\":\"812\",\"write\":0}: read and write, in that order, whole numbers from 0 to 999,999",
  "a cache write of 1,000,000":
    "a cache is {\"read\":0,\"write\":1000000}: read and write, in that order, whole numbers from 0 to 999,999",
  "a cache with its write before its read":
    "a cache is {\"write\":812,\"read\":0}: read and write, in that order, whole numbers from 0 to 999,999",
  "three tool calls on the first record":
    "the tool calls are [{\"name\":\"find_orders\",\"ms\":41},{\"name\":\"get_order\",\"ms\":9},{\"name\":\"refund\",\"ms\":120}]: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "a tool call with its ms before its name":
    "the tool calls are [{\"ms\":41,\"name\":\"find_orders\"}]: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "a tool named with 15 characters":
    "the tool calls are [{\"name\":\"tool-name-15chs\",\"ms\":7}]: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "tools that are a dictionary":
    "the tool calls are {}: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "a tool call that took null ms":
    "the tool calls are [{\"name\":\"find_orders\",\"ms\":38},{\"name\":\"get_order\",\"ms\":null}]: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "a tool call of 1,000,000 ms":
    "the tool calls are [{\"name\":\"find_orders\",\"ms\":1000000}]: a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "tools written as the text ab":
    "the tool calls are \"ab\": a list of at most two, each a name and ms, in that order, the name a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells",
  "the third record without a cache":
    "the third record, whose walk is shown, has no cache and 2 tool calls: the captions follow its walk into a cache and through two tool calls",
  "the third record with one tool call":
    "the third record, whose walk is shown, has a cache and 1 tool call: the captions follow its walk into a cache and through two tool calls",
  "the third record with no tool call and no cache":
    "the third record, whose walk is shown, has no cache and 0 tool calls: the captions follow its walk into a cache and through two tool calls",
  "an error without its after_ms":
    "the error is {\"type\":\"timeout\"}: a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "an error type of 15 characters":
    "the error is {\"type\":\"error-type-15ch\",\"after_ms\":30000}: a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "an error after 1,000,000 ms":
    "the error is {\"type\":\"timeout\",\"after_ms\":1000000}: a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "an error that is a text":
    "the error is \"timeout\": a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "an error with its after_ms before its type":
    "the error is {\"after_ms\":30000,\"type\":\"timeout\"}: a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "null in place of the error":
    "the error is null: a type and after_ms, in that order, the type a text of letters, digits, _, . and -, from 1 to 14 of them, starting with a letter or a digit and after_ms a whole number from 0 to 999,999",
  "all four records with a cache":
    "all four records have a cache: the fourth value read from it would still be on its way when the line that adds them up appears",
  "what shipped with one cell written as JSON":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "what shipped with the columns of all the records":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "what shipped without its last row":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "the records changed while what shipped was left as it was":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "what shipped with a note beside its columns and rows":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "null in place of what shipped":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
  "what shipped with null in place of its columns":
    "what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value",
};

test('the further inputs replay what the Python solution traces, and every value of a flat row is the one its dotted name leads to', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input, label } = replay;
    assert.deepEqual(built, replay.stored, `${label}: the trace is the Python suite's`);
    const s = studyOf(input);
    assert.deepEqual(built.columns, s.names, `${label}: every column, in the order first seen`);
    assert.deepEqual(built.rows, input.records.map((record, index) => ({ id: record.id, cells: s.cells[index] })), `${label}: the cells`);
    built.rows.forEach((row, index) => row.cells.forEach((cell, position) => {
      if (cell !== '') assert.equal(cell, String(reach(input.records[index], built.columns[position])), `${label}: ${row.id}, ${built.columns[position]}`);
    }));
    assert.deepEqual(built.walk.map((step) => [step.path.join('.'), step.value]), s.rows[2].map(([name, value]) => [name, String(value)]), `${label}: the walk into the third record`);
    assert.equal(built.csv, csvOf(s), `${label}: the CSV`);
    assert.deepEqual(input.shipped, shippedFor(input.records), `${label}: what shipped, as Python writes a dictionary and a list`);
    assert.deepEqual(built.shipped, input.shipped);
    assert.deepEqual(built.totals, { input: s.input, cached: s.cached, failed: s.failed }, `${label}: the totals`);
    assert.deepEqual(built.practice, { columns: s.countedNames, counts: s.counts, total: s.counts.reduce((sum, count) => sum + count, 0) }, `${label}: the practice`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = drawnFor(lessonReplay, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of records than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = (replay) => {
    const { trace: built, data: input } = replay;
    return [input.records.map((record) => record.id).join(), JSON.stringify(input.records[2]), built.rows.map((row) => row.cells.map((cell) => (cell === '' ? '-' : 'x')).join('')).join('|'),
      built.totals.input, built.totals.cached, built.totals.failed.join(), built.practice.counts.join()];
  };
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  // The support bot's columns come in the lesson's order; in the extraction the first record has a tool call and no
  // cache, so its tool's columns come before the cache's.
  const [, support, extraction] = replays;
  assert.deepEqual(support.trace.columns, lessonReplay.trace.columns);
  assert.deepEqual(extraction.trace.columns, ['id', 'model', 'usage.input', 'usage.output', 'tools.0.name', 'tools.0.ms', 'usage.cache.read', 'usage.cache.write', 'tools.1.name', 'tools.1.ms', 'error.type', 'error.after_ms']);
  assert.deepEqual([support.trace.totals, extraction.trace.totals], [{ input: 2899, cached: 1280, failed: ['s4'] }, { input: 10227, cached: 5960, failed: ['e4'] }]);
  for (const replay of replays) {
    const { data: input, trace: built, label } = replay;
    const walked = input.records[2];
    // The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.
    assert.ok(Number.isInteger(walked.usage.input) && Number.isInteger(walked.usage.cache.read) && Array.isArray(walked.tools), label);
    // What shipped has the 4 columns of the first record; all of usage is one cell, the text of a Python dictionary,
    // and so is the list of tools: cells no spreadsheet can add up.
    assert.deepEqual(built.shipped.columns, ['id', 'model', 'usage', 'tools']);
    for (const cells of built.shipped.rows) {
      assert.ok(cells[2].startsWith("{'input': ") && cells[2].endsWith('}') && cells[3].startsWith('[') && cells[3].endsWith(']') && Number.isNaN(Number(cells[2])), `${label}: ${cells[2]}`);
    }
    // A record without a value gets an empty cell, and the last one alone brings the two columns of its error.
    assert.ok(built.rows.some((row) => row.cells.includes('')), label);
    built.columns.forEach((column, position) => assert.equal(built.rows.filter((row) => row.cells[position] !== '').length === 1 && built.rows[3].cells[position] !== '', column.startsWith('error.'), `${label}: ${column}`));
    assert.deepEqual(built.totals.failed, [input.records[3].id], `${label}: one request has an error, the last`);
  }
  // A record with fifty tool calls adds a hundred columns, and one when a list becomes its length.
  const busy = { id: 'x', tools: Array.from({ length: 50 }, (_, call) => ({ name: `t${call}`, ms: call })) };
  assert.deepEqual([walkOut(busy).length - 1, walkOut(counting(busy)).length - 1], [100, 1]);
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its records give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration, beat.from, beat.to]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration, beat.from, beat.to]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers, replay.timeline.readAt], [timeline.duration, timeline.markers, timeline.readAt]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its records give");
});

test('each further input: the tree is its third record, and the walk reads one value at a time, marks the names on the way, and fills the column of that value', () => {
  for (const replay of further()) {
    const { trace: built, timeline: laid, label } = replay;
    assert.deepEqual(laid.tree.map((line) => [line.depth, line.text]), treeLinesOf(replay.data.records[2]).map((line) => [line.depth, line.text]), `${label}: the lines of the record`);
    const values = laid.tree.filter((line) => line.leaf !== null);
    assert.deepEqual(values.map((line) => line.name), built.walk.map((step) => step.path.join('.')), `${label}: the lines of the tree are the steps of the walk`);
    assert.deepEqual(values.map((line) => line.leaf), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      const what = `${label} at ${t.toFixed(2)} s`;
      const reads = at.tree.filter((line) => line.leaf !== null).map((line) => line.read);
      for (let index = 1; index < reads.length; index += 1) assert.ok(reads[index - 1] >= reads[index], `${what}: in order`);
      assert.ok(reads.filter((value) => value > 0 && value < 1).length <= 1, `${what}: one value at a time`);
      assert.ok(at.tree.filter((line) => line.current).length <= 1);
      const current = at.tree.find((line) => line.current);
      if (current) {
        assert.equal(at.path.join('.'), current.name, `${what}: the path shown is the way to the value being read`);
        const marked = at.tree.filter((line) => line.onPath).map((line) => line.name);
        assert.deepEqual(marked, at.path.slice(0, -1).map((part, index) => at.path.slice(0, index + 1).join('.')), `${what}: the green names are the names on the way`);
      }
      built.columns.forEach((column, position) => {
        const line = at.tree.find((entry) => entry.name === column && entry.leaf !== null);
        assert.equal(at.records[2].shown[position], line ? line.read : 0, `${what}: the cell for ${column} appears when its value is read`);
      });
      if (at.records.some((record, index) => index !== 2 && record.shown.some((value) => value > 0))) assert.ok(reads.every((value) => value === 1), `${what}: the other records wait for the walk`);
      if (reads.some((value) => value > 0)) assert.equal(at.shipped.alpha, 1, `${what}: what shipped is shown before the walk`);
      // While a value is read, the path to it is written under the record, and the column it makes, joined by dots.
      const lines = drawnFor(replay, t).texts.filter((item) => item.alpha > 0 && near(item.x, LEFT) && (near(item.y, PATH_Y) || near(item.y, JOINED_Y)));
      assert.deepEqual(lines.map((item) => [item.text, item.y, item.color]), at.walking
        ? [[`path = [${at.path.map((part) => `"${part}"`).join(', ')}]`, PATH_Y, COLOR.green], [`joined by dots: ${at.path.join('.')}`, JOINED_Y, COLOR.ink]] : [], `${what}: the path and the column`);
    }
    const deep = replay.at(beatsOf(replay, 'walk')[1].start + 1.0);
    assert.deepEqual([deep.path, deep.tree.filter((line) => line.onPath).map((line) => line.text)], [['usage', 'cache', 'read'], ['usage:', 'cache:']], label);
  }
});

test('each further input: every sampled moment is consistent, fifteen lines, twelve columns, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      const what = `${replay.label} at ${t.toFixed(2)} s`;
      assert.ok(at.caption.length > 20, what);
      assert.deepEqual([at.tree.length, at.names.length, at.records.length], [15, 12, 4], what);
      const values = [...at.tree.flatMap((line) => [line.shown, line.read]), ...at.names.map((entry) => entry.shown), ...at.records.flatMap((record) => record.shown),
        at.filled, at.shipped.alpha, ...at.cellIn, at.totals.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, what);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${what}: nothing is taken back`));
      before = values;
    }
  }
});

test('each further input: the lines of the record drop in one after another', () => {
  for (const replay of further()) {
    const lines = treeLinesOf(replay.data.records[2]);
    const heights = lines.map(() => []);
    const firsts = lines.map(() => Infinity);
    for (const t of momentsIn(replay, 'intro')) {
      const drawn = drawnFor(replay, t);
      lines.forEach((line, index) => {
        const item = visible(drawn).find((entry) => entry.text === line.text && near(entry.x, LEFT + line.depth * 14) && entry.y <= lineY(index) + 1e-9 && entry.y >= lineY(index) - DROP - 1e-9);
        if (!item) return;
        heights[index].push(item.y);
        firsts[index] = Math.min(firsts[index], t);
      });
    }
    heights.forEach((seen, index) => {
      rising(seen, `${replay.label}: line ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && near(seen.at(-1), lineY(index)), `${replay.label}: line ${index + 1} is seen dropping, and rests`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${replay.label}: one after another`);
    });
  }
});

test('each further input: what shipped, everything under usage, then everything under tools, comes down into the one cell that holds it, and then that cell drops in', () => {
  for (const replay of further()) {
    const lines = treeLinesOf(replay.data.records[2]);
    const groups = { usage: [], tools: [] };
    let top = null;
    lines.forEach((line, index) => { if (line.depth === 0) top = line.text.split(':')[0]; else if (groups[top]) groups[top].push(index); });
    assert.deepEqual([groups.usage.length, groups.tools.length], [5, 6], `${replay.label}: five lines under usage, six under tools`);
    const seen = new Map();
    const cellFirst = {};
    const lastLift = {};
    const firstLift = {};
    const cellHeights = { usage: [], tools: [] };
    const heads = [];
    for (const t of momentsIn(replay, 'shipped')) {
      const amber = visible(drawnFor(replay, t)).filter((item) => item.color === COLOR.amber);
      const head = amber.find((entry) => entry.text.startsWith('what shipped, for the same record: ') && near(entry.x, LEFT));
      if (head) heads.push(head.y);
      ['usage', 'tools'].forEach((name, group) => {
        const to = [LEFT + 14 + `${name} = `.length * CHAR, SHIPPED_Y + (group + 1) * 16];
        for (const index of groups[name]) {
          const line = lines[index];
          const item = amber.find((entry) => entry.text === line.text && onWay(entry, [LEFT + line.depth * 14, lineY(index)], to) !== null);
          if (!item) continue;
          const p = onWay(item, [LEFT + line.depth * 14, lineY(index)], to);
          if (p <= 1e-9 || p >= 1 - 1e-9) continue;
          if (!seen.has(index)) seen.set(index, []);
          seen.get(index).push(p);
          lastLift[name] = t;
          firstLift[name] = Math.min(firstLift[name] ?? Infinity, t);
        }
        const cell = amber.find((entry) => entry.text === `${name} = ${pythonRepr(replay.data.records[2][name])}` && near(entry.x, LEFT + 14));
        if (cell) {
          cellFirst[name] = Math.min(cellFirst[name] ?? Infinity, t);
          cellHeights[name].push(cell.y);
        }
      });
    }
    assert.deepEqual([...seen.keys()].sort((a, b) => a - b), [...groups.usage, ...groups.tools], `${replay.label}: every line under usage and tools comes down`);
    for (const [index, values] of seen) {
      rising(values, `${replay.label}: line ${index + 1}`);
      assert.ok(distinct(values) >= 5, `${replay.label}: line ${index + 1} is seen coming down`);
    }
    rising(heads, `${replay.label}: the line of what shipped`);
    assert.ok(distinct(heads) >= 5 && near(heads.at(-1), SHIPPED_Y), `${replay.label}: the line of what shipped drops into place`);
    assert.ok(firstLift.tools > lastLift.usage, `${replay.label}: everything under usage is in before anything under tools moves`);
    assert.ok(cellFirst.usage > lastLift.usage && cellFirst.tools > lastLift.tools, `${replay.label}: a cell appears once everything under it is in`);
    for (const [name, group] of [['usage', 0], ['tools', 1]]) {
      rising(cellHeights[name], `${replay.label}: the ${name} cell`);
      assert.ok(distinct(cellHeights[name]) >= 5 && near(cellHeights[name].at(-1), SHIPPED_Y + (group + 1) * 16), `${replay.label}: the ${name} cell drops into place`);
    }
  }
});

test('each further input: the white bar goes from the value read before to the one being read, dropping onto the first', () => {
  for (const replay of further()) {
    const lineOfLeaf = (leaf) => replay.timeline.tree.findIndex((line) => line.leaf === leaf);
    const paths = new Map();
    for (const t of momentsIn(replay, 'walk')) {
      const at = replay.at(t);
      const bars = drawnFor(replay, t).rects.filter((item) => item.color === COLOR.ink && item.w === 3 && item.h === STEP);
      const current = at.tree.findIndex((line) => line.current);
      assert.equal(bars.length, current < 0 ? 0 : 1, `${replay.label}: one bar while a value is read at ${t.toFixed(2)}`);
      if (current < 0) continue;
      const leaf = at.tree[current].leaf;
      const to = lineY(current) - 11;
      const from = leaf ? lineY(lineOfLeaf(leaf - 1)) - 11 : to - DROP;
      const p = (bars[0].y - from) / (to - from);
      assert.ok(p >= -1e-9 && p <= 1 + 1e-9, `${replay.label}: between the value before and the value being read, at ${t.toFixed(2)}`);
      if (!paths.has(leaf)) paths.set(leaf, []);
      paths.get(leaf).push(p);
    }
    assert.deepEqual([...paths.keys()], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const [leaf, values] of paths) {
      rising(values, `${replay.label}: the bar on value ${leaf + 1}`);
      assert.ok(distinct(values) >= 4 && near(values.at(-1), 1), `${replay.label}: the bar is seen going to value ${leaf + 1}, and rests on it`);
      assert.ok(values[0] < 0.1, `${replay.label}: the bar sets off from ${leaf ? 'the value before' : 'just above the first value'}, at ${values[0].toFixed(3)} of the way`);
    }
  }
});

test('each further input: each value read travels to its cell for the third record, while its column name comes up from the path joined by dots', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const paths = new Map();
    for (const t of momentsIn(replay, 'walk')) {
      const at = replay.at(t);
      const current = at.tree.findIndex((line) => line.current);
      if (current < 0) continue;
      const line = at.tree[current];
      const column = built.columns.indexOf(line.name);
      const value = built.rows[2].cells[column];
      const drawn = drawnFor(replay, t);
      const cellTo = [RECORD_X[2], lineY(column)];
      const valueItem = visible(drawn).find((item) => item.text === value && item.color === COLOR.ink && onWay(item, [valueX(line), lineY(current)], cellTo) !== null && !near(item.x, valueX(line)));
      const nameItem = visible(drawn).find((item) => item.text === line.name && item.color === COLOR.green && onWay(item, [LEFT + JOINED.length * CHAR, JOINED_Y], [TABLE_X, lineY(column)]) !== null);
      if (!valueItem) {
        assert.ok(at.walkFly.p === 0 || at.walkFly.p === 1, `${label}: the value of ${line.name} is in its line or in its cell at ${t.toFixed(2)}`);
        continue;
      }
      const p = onWay(valueItem, [valueX(line), lineY(current)], cellTo);
      assert.ok(nameItem, `${label}: the column name ${line.name} comes with it`);
      assert.ok(near(onWay(nameItem, [LEFT + JOINED.length * CHAR, JOINED_Y], [TABLE_X, lineY(column)]), p, 1e-6), `${label}: the two move together`);
      assert.equal(visible(drawn).filter((item) => item.text === value && near(item.x, RECORD_X[2]) && near(item.y, lineY(column))).length, p >= 1 - 1e-9 ? 1 : 0, `${label}: the cell fills when the value arrives`);
      if (!paths.has(line.name)) paths.set(line.name, []);
      paths.get(line.name).push(p);
    }
    assert.deepEqual([...paths.keys()], built.walk.map((step) => step.path.join('.')), label);
    for (const [name, values] of paths) {
      rising(values, `${label}: ${name}`);
      assert.ok(distinct(values) >= 8, `${label}: ${name} is seen on its way`);
    }
  }
});

test('each further input: the other records fill their cells from the top down, the ids at the head of the table and the names of the error drop in, and so do the short marks', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const others = momentsIn(replay, 'others');
    const dropsTo = (moments, find, y, what) => {
      const heights = [];
      let first = Infinity;
      for (const t of moments) {
        const item = visible(drawnFor(replay, t)).find((entry) => find(entry) && entry.y <= y + 1e-9 && entry.y >= y - DROP - 1e-9);
        if (item) { heights.push(item.y); first = Math.min(first, t); }
      }
      rising(heights, what);
      assert.ok(distinct(heights) >= 5 && near(heights.at(-1), y), `${what} is seen dropping into place`);
      return first;
    };
    for (const index of [0, 1, 3]) {
      const firsts = [];
      built.rows[index].cells.forEach((cell, position) => {
        if (cell !== '') firsts.push(dropsTo(others, (entry) => entry.text === cell && near(entry.x, RECORD_X[index]), lineY(position), `${label}: ${built.rows[index].id}, ${built.columns[position]}`));
      });
      firsts.forEach((first, order) => order === 0 || assert.ok(first > firsts[order - 1], `${label}: ${built.rows[index].id} from the top down`));
      dropsTo(others, (entry) => entry.text === built.rows[index].id && near(entry.x, RECORD_X[index]), 58, `${label}: the id ${built.rows[index].id} at the head of the table`);
    }
    dropsTo(momentsIn(replay, 'walk'), (entry) => entry.text === built.rows[2].id && near(entry.x, RECORD_X[2]), 58, `${label}: the id ${built.rows[2].id} at the head of the table`);
    for (const name of ['error.type', 'error.after_ms']) dropsTo(others, (entry) => entry.text === name && near(entry.x, TABLE_X), lineY(built.columns.indexOf(name)), `${label}: the column ${name}`);
    built.rows.forEach((row, index) => row.cells.forEach((cell, position) => {
      if (cell === '') dropsTo(others, (entry) => entry.text === '-' && near(entry.x, RECORD_X[index]), lineY(position), `${label}: the empty cell of ${row.id}, ${built.columns[position]}`);
    }));
    dropsTo(others, (entry) => entry.text.startsWith('-  an empty cell'), 276, `${label}: the empty-cell line`);
  }
});

test('each further input: the values of usage.input, then of usage.cache.read, travel into the line that adds them up, which then drops in, and the practice line drops in', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const sums = sumsAt(built.totals);
    const seen = new Map();
    let lastAdd = -Infinity;
    const heights = [];
    let lineFirst = Infinity;
    for (const t of momentsIn(replay, 'totals')) {
      const drawn = drawnFor(replay, t);
      ['usage.input', 'usage.cache.read'].forEach((column, which) => {
        const position = built.columns.indexOf(column);
        built.rows.forEach((row, index) => {
          if (row.cells[position] === '') return;
          const item = visible(drawn).find((entry) => entry.color === COLOR.green && entry.text === row.cells[position] && onWay(entry, [RECORD_X[index], lineY(position)], [sums[which], TOTALS_Y]) !== null);
          if (!item) return;
          const p = onWay(item, [RECORD_X[index], lineY(position)], [sums[which], TOTALS_Y]);
          if (p <= 1e-9 || p >= 1 - 1e-9) return;
          const key = `${column}:${row.id}`;
          if (!seen.has(key)) seen.set(key, []);
          seen.get(key).push(p);
          lastAdd = t;
        });
      });
      const line = visible(drawn).find((entry) => entry.text.startsWith('a column can now be added up'));
      if (line) { heights.push(line.y); lineFirst = Math.min(lineFirst, t); }
    }
    const records = replay.data.records;
    assert.deepEqual([...seen.keys()], [...records.map((record) => `usage.input:${record.id}`), ...records.filter((record) => record.usage.cache).map((record) => `usage.cache.read:${record.id}`)],
      `${label}: the four input counts, then the cache reads of the records with a cache`);
    for (const [key, values] of seen) {
      rising(values, `${label}: ${key}`);
      assert.ok(distinct(values) >= 5, `${label}: ${key} is seen on its way`);
    }
    // The left end of each sum in the line is where its values go: after the words before it, in characters.
    const words = `a column can now be added up: usage.input = ${grouped(built.totals.input)} tokens, usage.cache.read = `;
    assert.ok(near(sums[0], LEFT + 'a column can now be added up: usage.input = '.length * CHAR) && near(sums[1], LEFT + words.length * CHAR), label);
    assert.ok(lineFirst > lastAdd, `${label}: the line appears once every value is in`);
    rising(heights, `${label}: the totals line`);
    assert.ok(distinct(heights) >= 5 && near(heights.at(-1), TOTALS_Y), `${label}: the totals line drops into place`);
    const practice = [];
    for (const t of momentsIn(replay, 'practice')) {
      const item = visible(drawnFor(replay, t)).find((entry) => entry.text.startsWith('practice: a list becomes one column'));
      if (item) practice.push(item.y);
    }
    rising(practice, `${label}: the practice line`);
    assert.ok(distinct(practice) >= 5 && near(practice.at(-1), PRACTICE_Y), `${label}: the practice line drops into place`);
  }
});

test('each further input: every step ends on its own picture, with nothing on its way, and every text that is shown on the canvas and apart from the others', () => {
  for (const replay of further()) {
    for (const beat of replay.timeline.beats) {
      const at = replay.at(beat.start + beat.duration - 1e-6);
      const what = `${replay.label}, end of ${beat.kind}`;
      assert.ok(at.lifts.every((lift) => !lift || lift.p === 0 || lift.p === 1), `${what}: no line is on its way to what shipped`);
      assert.ok(at.adds.every((add) => add.p === 0 || add.p === 1), `${what}: no value is on its way to the totals`);
      assert.ok((!at.walkFly || at.walkFly.p === 1) && (!at.bar || at.bar.p === 1), `${what}: the value read is in its cell, and the bar rests on it`);
      assert.ok([...at.tree.flatMap((line) => [line.shown, line.read]), ...at.names.map((entry) => entry.shown), ...at.records.flatMap((record) => record.shown), ...at.cellIn,
        at.shipped.alpha, at.filled, at.totals.alpha, at.practice].every((value) => value === 0 || value === 1), `${what}: everything shown has come to rest`);
    }
    keepsApart(replay, replay.label);
  }
});

test('each further input finishes on its tree, its whole table, what shipped, its totals and its practice line, every text in its place', () => {
  for (const replay of further()) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, FINISHED_SHAPES, replay.label);
    const at = replay.at(replay.timeline.duration);
    assert.deepEqual([at.finished, at.filled, at.shipped.alpha, at.totals.alpha, at.practice], [true, 1, 1, 1, 1], replay.label);
    assert.ok(at.tree.every((line) => line.shown === 1 && !line.current && !line.onPath), replay.label);
  }
  sameTexts(drawnFor(lessonReplay, timeline.duration).texts, finishedTextsFor(data), "the lesson's records");
});

// The inputs at the edges of the limits. edited() is the lesson's input with changes made, what shipped left as it
// was; rewritten() also writes what shipped again for the changed records, as Python writes it. A change sets the
// value at a path of names and places, or with gone takes the name away.
const gone = Symbol('gone');
const lesson = () => structuredClone(data);
const changed = (input, changes) => {
  for (const [path, value] of changes) {
    const holder = path.slice(0, -1).reduce((inner, part) => inner[part], input);
    if (value === gone) delete holder[path.at(-1)];
    else holder[path.at(-1)] = value;
  }
  return input;
};
const edited = (...changes) => changed(lesson(), changes);
const rewritten = (...changes) => {
  const input = edited(...changes);
  input.shipped = shippedFor(input.records);
  return input;
};
const ownRecords = () => lesson().records;
const reordered = (record, keys) => Object.fromEntries(keys.map((key) => [key, record[key]]));
const R = (...path) => ['records', ...path];
const everyCount = (value, count) => (Array.isArray(value) ? value.map((inner) => everyCount(inner, count))
  : (typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, everyCount(inner, count)]))
    : (typeof value === 'number' ? count : value)));
const ofRecords = (records) => ({ records, shipped: shippedFor(records) });
const callsOf = (name) => [{ name, ms: 999999 }, { name, ms: 999999 }];
const WIDEST = [
  { id: 'firstrequest14', model: 'model-14-chars', usage: { input: 999999, output: 999999, cache: { read: 999999, write: 999999 } }, tools: callsOf('tool-name-14ch') },
  { id: 'secondrequest1', model: 'model-14-chars', usage: { input: 999999, output: 999999, cache: { read: 999999, write: 999999 } }, tools: callsOf('tool-name-14ch') },
  { id: 'third-request1', model: 'model-14-chars', usage: { input: 999999, output: 999999, cache: { read: 999999, write: 999999 } }, tools: callsOf('tool-name-14ch') },
  { id: 'lastrequest14c', model: 'model-14-chars', usage: { input: 999999, output: 999999 }, tools: callsOf('tool-name-14ch'), error: { type: 'error-type-14c', after_ms: 999999 } },
];
const LIMIT_CASES = [
  ["the lesson's records", lesson()],
  ["the lesson's records with every count written 812.0 and so on", edited([R(0, 'usage', 'input'), 812.0], [R(2, 'usage', 'output'), 310.0], [R(3, 'error', 'after_ms'), 30000.0])],
  ['an id of 14 characters in the last record', rewritten([R(3, 'id'), 'abcdefghij1234'])],
  ['an id of one digit', rewritten([R(0, 'id'), '7'])],
  ['a model of 14 characters in the last record', rewritten([R(3, 'model'), 'model-14-chars'])],
  ['a model of large-4.1 and a tool named kb.search', rewritten([R(1, 'model'), 'large-4.1'], [R(2, 'tools', 0, 'name'), 'kb.search'])],
  ['an input of 999,999 tokens in the third record', rewritten([R(2, 'usage', 'input'), 999999])],
  ['every count at 0', ofRecords(everyCount(ownRecords(), 0))],
  ['every text at 14 characters and every count at 999,999', ofRecords(structuredClone(WIDEST))],
  ['only the third record with a cache, so nothing is read from one', rewritten([R(0, 'usage', 'cache'), gone], [R(1, 'usage', 'cache'), gone])],
  ['three records with a cache, the last among them, and none on the first', rewritten([R(0, 'usage', 'cache'), gone], [R(3, 'usage', 'cache'), { read: 812, write: 0 }])],
  ['two tool calls on every record', rewritten([R(0, 'tools'), [{ name: 'find_orders', ms: 41 }, { name: 'get_order', ms: 9 }]], [R(1, 'tools'), [{ name: 'find_orders', ms: 30 }, { name: 'refund', ms: 210 }]],
    [R(3, 'tools'), [{ name: 'find_orders', ms: 44 }, { name: 'get_order', ms: 15 }]])],
  ['an error type of 14 characters, after 999,999 ms', rewritten([R(3, 'error'), { type: 'error-type-14c', after_ms: 999999 }])],
  ['a tool named with 14 characters in the last record', rewritten([R(3, 'tools'), [{ name: 'tool-name-14ch', ms: 7 }]])],
  ['two tool calls with the same name in the third record', rewritten([R(2, 'tools', 1, 'name'), 'find_orders'])],
  ['what shipped with its two parts in the other order', edited([['shipped'], { rows: lesson().shipped.rows, columns: lesson().shipped.columns }])],
  ['null in place of the input', null],
  ['the input without what shipped', { records: ownRecords() }],
  ['the input with a note beside the records and what shipped', { ...lesson(), note: 'x' }],
  ['the input with a note in place of the records', { note: 'x', shipped: lesson().shipped }],
  ['the input with a note in place of what shipped', { records: ownRecords(), note: 'x' }],
  ['null in place of the records', edited([['records'], null])],
  ['three records', edited([['records'], ownRecords().slice(0, 3)])],
  ['five records', edited([['records'], [...ownRecords(), { ...ownRecords()[0], id: 'r5' }]])],
  ['a record that is a list', edited([R(1), []])],
  ['the first record without its tools', edited([R(0, 'tools'), gone])],
  ['the second record with its model before its id', edited([R(1), reordered(ownRecords()[1], ['model', 'id', 'usage', 'tools'])])],
  ['an error on the second record as well', edited([R(1, 'error'), { type: 'timeout', after_ms: 100 }])],
  ['the last record without an error', edited([R(3, 'error'), gone])],
  ['the last record with its error before its tools', edited([R(3), reordered(ownRecords()[3], ['id', 'model', 'usage', 'error', 'tools'])])],
  ['two records with the id r1', edited([R(1, 'id'), 'r1'])],
  ['an id of 15 characters', edited([R(3, 'id'), 'abcdefghij12345'])],
  ['an empty id', edited([R(0, 'id'), ''])],
  ['an id that starts with -, as the mark of an empty cell does', edited([R(0, 'id'), '-r1'])],
  ['an id that is a number', edited([R(0, 'id'), 1])],
  ['a model of 15 characters', edited([R(3, 'model'), 'model-15-charss'])],
  ['a model with a comma, which CSV would put in quotes', edited([R(0, 'model'), 'small,fast'])],
  ['a model with a quote, which Python would write in double quotes', edited([R(2, 'model'), "large'"])],
  ['null in place of a model', edited([R(1, 'model'), null])],
  ['a usage without its output', edited([R(0, 'usage', 'output'), gone])],
  ['a usage with its output before its input', edited([R(1, 'usage'), reordered(ownRecords()[1].usage, ['output', 'input', 'cache'])])],
  ['an input of 1,000,000 tokens', edited([R(2, 'usage', 'input'), 1000000])],
  ['an output of -1 tokens', edited([R(0, 'usage', 'output'), -1])],
  ['an input of 812.5 tokens', edited([R(0, 'usage', 'input'), 812.5])],
  ['an input of true, which Python counts as 1', edited([R(3, 'usage', 'input'), true])],
  ['a cache without its write', edited([R(0, 'usage', 'cache', 'write'), gone])],
  ['a cache read of 1,000,000', edited([R(1, 'usage', 'cache', 'read'), 1000000])],
  ['an empty cache', edited([R(2, 'usage', 'cache'), {}])],
  ['a cache read written as the text 812', edited([R(1, 'usage', 'cache', 'read'), '812'])],
  ['a cache write of 1,000,000', edited([R(0, 'usage', 'cache', 'write'), 1000000])],
  ['a cache with its write before its read', edited([R(0, 'usage', 'cache'), { write: 812, read: 0 }])],
  ['three tool calls on the first record', edited([R(0, 'tools'), [{ name: 'find_orders', ms: 41 }, { name: 'get_order', ms: 9 }, { name: 'refund', ms: 120 }]])],
  ['a tool call with its ms before its name', edited([R(0, 'tools', 0), { ms: 41, name: 'find_orders' }])],
  ['a tool named with 15 characters', edited([R(3, 'tools'), [{ name: 'tool-name-15chs', ms: 7 }]])],
  ['tools that are a dictionary', edited([R(1, 'tools'), {}])],
  ['a tool call that took null ms', edited([R(2, 'tools', 1, 'ms'), null])],
  ['a tool call of 1,000,000 ms', edited([R(0, 'tools', 0, 'ms'), 1000000])],
  ['tools written as the text ab', edited([R(1, 'tools'), 'ab'])],
  ['the third record without a cache', edited([R(2, 'usage', 'cache'), gone])],
  ['the third record with one tool call', edited([R(2, 'tools'), [ownRecords()[2].tools[0]]])],
  ['the third record with no tool call and no cache', edited([R(2, 'tools'), []], [R(2, 'usage', 'cache'), gone])],
  ['an error without its after_ms', edited([R(3, 'error', 'after_ms'), gone])],
  ['an error type of 15 characters', edited([R(3, 'error', 'type'), 'error-type-15ch'])],
  ['an error after 1,000,000 ms', edited([R(3, 'error', 'after_ms'), 1000000])],
  ['an error that is a text', edited([R(3, 'error'), 'timeout'])],
  ['an error with its after_ms before its type', edited([R(3, 'error'), { after_ms: 30000, type: 'timeout' }])],
  ['null in place of the error', edited([R(3, 'error'), null])],
  ['all four records with a cache', rewritten([R(3, 'usage', 'cache'), { read: 812, write: 0 }])],
  ['what shipped with one cell written as JSON', edited([['shipped', 'rows', 2, 2], '{"input": 1490, "output": 310, "cache": {"read": 0, "write": 1490}}'])],
  ['what shipped with the columns of all the records', edited([['shipped', 'columns'], ['id', 'model', 'usage', 'tools', 'error']])],
  ['what shipped without its last row', edited([['shipped', 'rows'], lesson().shipped.rows.slice(0, 3)])],
  ['the records changed while what shipped was left as it was', edited([R(2, 'usage', 'input'), 1491])],
  ['what shipped with a note beside its columns and rows', edited([['shipped', 'note'], 'x'])],
  ['null in place of what shipped', edited([['shipped'], null])],
  ['what shipped with null in place of its columns', edited([['shipped', 'columns'], null])],
];
const KEYS = (() => {
  const texts = 'letters, digits, _, \\. and -, from 1 to 14 of them, starting with a letter or a digit';
  return [
    ['fields', /^the input is an object of exactly records and shipped$/],
    ['records', /^the records are a list of four dictionaries: the table has room for four across$/],
    ['keys', /^each record has the names id, model, usage and tools, in that order, and the last one also error: what shipped takes its four columns from the first record, and the captions say that the last record alone brings the columns of an error$/],
    ['id', new RegExp(`^the ids are .+: four different texts of ${texts}, one to head each record in the table$`, 's')],
    ['model', new RegExp(`^the models are .+: texts of ${texts}$`, 's')],
    ['usage', /^a usage is .+: input and output, then perhaps cache, in that order, the counts whole numbers from 0 to 999,999$/s],
    ['cache', /^a cache is .+: read and write, in that order, whole numbers from 0 to 999,999$/s],
    ['tools', new RegExp(`^the tool calls are .+: a list of at most two, each a name and ms, in that order, the name a text of ${texts} and ms a whole number from 0 to 999,999, as a third call would run the table into the line about empty cells$`, 's')],
    ['walked', /^the third record, whose walk is shown, has (a|no) cache and \d tool calls?: the captions follow its walk into a cache and through two tool calls$/],
    ['error', new RegExp(`^the error is .+: a type and after_ms, in that order, the type a text of ${texts} and after_ms a whole number from 0 to 999,999$`, 's')],
    ['cached', /^all four records have a cache: the fourth value read from it would still be on its way when the line that adds them up appears$/],
    ['shipped', /^what shipped is not what shipped_csv writes for these records: the columns of the first record, and in each cell a text as it is, or the text Python gives a value$/],
    ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
  ];
})();
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
const PREFIX = 'these records cannot be drawn truthfully: ';

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [75, 75]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, says what it holds, finishes on the texts and boxes its
    // records give, and keeps every text on the canvas, inside the margin, and apart, at the end of each step.
    const s = studyOf(input);
    assert.deepEqual([built.columns, built.rows.map((row) => row.cells), built.totals], [s.names, s.cells, { input: s.input, cached: s.cached, failed: s.failed }], name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the records hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, FINISHED_SHAPES, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 16, 'sixteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 812.0 is the number 812: the same records as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's records with every count written 812.0 and so on"]), trace);
  // A text of 14 characters ends at 868.2 px in the last record's cells, inside the margin at 872.
  assert.ok(near(RECORD_X[3] + TEXT_MAX * CHAR, 868.2, 1e-9) && RECORD_X[3] + (TEXT_MAX + 1) * CHAR > 872);
  // Two tool calls make the twelve lines of the table, the last at 243 px; a third call would put two more lines at 258
  // and 273, into the line about empty cells at 276.
  assert.deepEqual([lineY(11), lineY(13)], [243, 273]);
  assert.ok(lineY(13) + 0.22 * 10.5 > 276 - 0.78 * 10.5, 'the line at 273 would touch the line at 276');
  // With three records that read from a cache, the third value read from it arrives 1.54 s into the step of the
  // totals and the line that adds them up comes in after 1.55 s. The values read from a cache leave 0.12 s apart and
  // travel 0.6 s, so a fourth would leave at 1.06 s and still be on its way, until 1.66 s.
  const at = (local) => lessonReplay.at(beatsOf(lessonReplay, 'totals')[0].start + local);
  assert.equal(at(1).adds.length, 7, 'four input counts and three cache reads');
  assert.ok(at(0.815).adds[5].p === 0 && at(0.825).adds[5].p > 0 && near(at(1.12).adds[5].p, 0.5, 1e-6) && at(0.935).adds[6].p === 0 && at(0.945).adds[6].p > 0,
    'the second value read from a cache leaves at 0.82 s and is halfway at 1.12 s, and the third leaves at 0.94 s');
  assert.ok(at(1.535).adds[6].p < 1 && at(1.545).adds.every((add) => add.p === 1), 'the third value read from a cache arrives at 1.54 s');
  assert.ok(at(1.545).totals.alpha === 0 && at(1.56).totals.alpha > 0, 'the line comes in after 1.55 s');
  assert.ok(0.94 + 0.12 + 0.6 > 1.55 && CACHED_MAX === 3);
  assert.deepEqual([TOOLS_MAX, COUNT_MAX, TEXT_MAX], [2, 999999, 14]);
  // A text may hold a dot, and may be all digits: Python still writes it in single quotes, and it is drawn as it is.
  const dotted = named['a model of large-4.1 and a tool named kb.search'];
  assert.equal(shippedFor(dotted.records).rows[2][3], "[{'name': 'kb.search', 'ms': 38}, {'name': 'get_order', 'ms': 12}]");
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every text and number at its widest the texts keep apart', () => {
  // Every text at 14 characters and every count at 999,999, with three records that read from a cache: the widest
  // numbers the captions and lines state, 3,999,996 input tokens and 2,999,997 read from the cache, and the longest
  // id of the request with an error. Only the caption of the totals says a number or a name of the records; every
  // other caption is the same for every set of records the limits let through.
  const widest = LIMIT_CASES.find(([name]) => name === 'every text at 14 characters and every count at 999,999')[1];
  const replay = replayOf(widest, null, 'the widest');
  assert.deepEqual(replay.trace.totals, { input: 3999996, cached: 2999997, failed: ['lastrequest14c'] });
  const pace = Math.max(...replay.timeline.beats.map((beat) => beat.caption.length / beat.duration));
  assert.ok(pace < 50, `${pace.toFixed(2)} characters a second at most`);
  replay.timeline.beats.forEach((beat, index) => {
    if (beat.kind !== 'totals') assert.equal(beat.caption, timeline.beats[index].caption, `the ${beat.kind} caption is the lesson's`);
  });
  keepsApart(replay, 'the widest');
  const end = drawnFor(replay, replay.timeline.duration);
  const right = Math.max(...end.texts.map((item) => boxOf(item).right));
  assert.ok(right <= 872, `the texts end by ${right.toFixed(1)} px`);
  sameTexts(end.texts, finishedTextsFor(widest), 'the widest');
});
