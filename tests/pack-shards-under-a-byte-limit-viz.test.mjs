// The lesson animation must replay the real packing: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, lineOf, pack, packShipped, idsIn, bytesOf, charsOf, W, H, X0, SCALE, ROW_H, ROW_STEP, SHIP_Y, PACK_Y, BIG_Y, SLIDE } from '../scenarios/pack-shards-under-a-byte-limit/visuals/shardPackingModel.js';

const at = (relative) => new URL(`../scenarios/pack-shards-under-a-byte-limit/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('records.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const IDS = data.records.map((record) => record.id);
// Pack by sizes alone: walk forward from the start of a group for as long as the sum allows.
function groupsBySize(sizes, limit) {
  const fitting = sizes.map((size, index) => index).filter((index) => sizes[index] <= limit);
  const groups = [];
  let start = 0;
  while (start < fitting.length) {
    let end = start + 1;
    while (end < fitting.length && fitting.slice(start, end + 1).reduce((sum, index) => sum + sizes[index], 0) <= limit) end += 1;
    groups.push(fitting.slice(start, end));
    start = end;
  }
  return { groups, apart: sizes.map((size, index) => index).filter((index) => sizes[index] > limit) };
}
// A context that writes down the text and the filled rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const filled = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(key));
      if (key === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (key === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, calls, written, filled };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(lineOf(data.records[0]), '{"id": "t1", "text": "Refund for order 1182, please."}\n');
  assert.equal(lineOf({ text: 'two\nlines and a "quote"', id: 'k' }), '{"id": "k", "text": "two\\nlines and a \\"quote\\""}\n', 'keys in a fixed order, and a newline inside a text escaped');
  assert.deepEqual([charsOf('a'), bytesOf('a'), charsOf('\u00e9'), bytesOf('\u00e9'), charsOf('\u8fd4'), bytesOf('\u8fd4'), charsOf('\u{1f64f}'), bytesOf('\u{1f64f}')], [1, 1, 1, 2, 1, 3, 1, 4]);
  assert.equal('\u{1f64f}'.length, 2, 'which is why the port counts characters, not the length of a JavaScript string');
  const sizes = data.records.map((record) => bytesOf(lineOf(record)));
  for (const limit of [10, 60, 100, 150, 157, 158, 200, 1000]) {
    const { shards, tooBig } = pack(data.records, limit);
    const { groups, apart } = groupsBySize(sizes, limit);
    assert.deepEqual(shards.map(idsIn), groups.map((group) => group.map((index) => IDS[index])), `the groups with a limit of ${limit}`);
    assert.deepEqual(tooBig, apart.map((index) => IDS[index]));
    for (const shard of shards) assert.ok(bytesOf(shard) <= limit && shard.endsWith('\n'));
    assert.equal(shards.join(''), data.records.filter((record, index) => sizes[index] <= limit).map(lineOf).join(''), 'nothing is lost, and nothing changes its place');
  }
  assert.deepEqual(packShipped(data.records, 150).map((shard) => [charsOf(shard), bytesOf(shard)]), [[118, 121], [114, 152], [53, 53], [158, 158], [147, 182]]);
  assert.equal(packShipped(data.records, 150).join(''), data.records.map(lineOf).join(''));
  assert.deepEqual([pack([], 150), packShipped([], 150)], [{ shards: [], tooBig: [] }, []]);
  assert.equal(data.records.length, 9, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'hidden', 'shippedRest', 'bytes1', 'toobig', 'bytes2', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A shard may have 150 bytes', 't1 and t2 make 118 characters, which are 121 bytes',
    't3 and t4 make 114 characters, so both go in. But a Japanese character is 3 bytes: the shard has 152 bytes, and that is over the limit',
    't6 has 158 characters by itself and gets a shard anyway. t7, t8 and t9 count as 147 characters, and are 182 bytes. 3 of 5 shards are over the limit',
    'Measured in bytes, t4 does not fit after t3: 69 and 83 bytes are 152. So t3 is a shard, and t4 starts the next one',
    't6 has 158 bytes, more than a whole shard may have. It goes into no shard, and it is reported',
    't7 and t8 make 130 bytes. t9 would not fit after them, so it starts the last shard',
    '0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported',
    'a manifest names every shard with its records, its bytes, and a checksum']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['  shard 1   t3 t4     114 characters  152 bytes   over the limit', '  shard 3   t6        158 characters  158 bytes   over the limit',
    '  shard 4   t7 t8 t9  147 characters  182 bytes   over the limit', '  shard 1   t3         67 characters   69 bytes', '  shard 2   t4 t5     100 characters  136 bytes',
    '  too big for any shard: t6', 'shards over the limit: 3 of 5 as shipped, 0 of 5 measured in bytes', 'the line of t4: 47 characters, 83 bytes']) assert.ok(output.includes(printed), printed);
  for (const printed of ['shard-000.jsonl        2    121  d3b76028451d...', 'shard-002.jsonl        2    136  24f056260cc0...',
    'one digit of shard-002.jsonl changed: still 2 records and 136 bytes, and the checksum starts 174362d4a970, not 24f056260cc0']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('lines arrive in the order of the records, and a shard is measured when its last line is in', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const side of [now.shipped, now.packed]) {
      side.forEach((shard, index) => {
        for (let place = 1; place < shard.blocks.length; place += 1) assert.ok(shard.blocks[place - 1].alpha >= shard.blocks[place].alpha, `one line after the other ${where}`);
        if (shard.blocks.length > 1 && shard.blocks[1].alpha > 0) assert.equal(shard.blocks[0].alpha, 1, where);
        if (shard.done > 0) assert.ok(shard.blocks.every((block) => block.alpha === 1), `a shard is measured when it is complete ${where}`);
        if (index > 0 && shard.blocks[0].alpha > 0) assert.equal(side[index - 1].done, 1, `one shard after the other ${where}`);
      });
    }
    // On the side that measures bytes, the record that is too big has its turn between t5 and t7.
    const [t6] = now.tooBig;
    if (t6.alpha > 0) assert.equal(now.packed[2].done, 1, where);
    if (now.packed[3].blocks[0].alpha > 0) assert.equal(t6.alpha, 1, `t6 is dealt with before t7 ${where}`);
    if (now.packed[0].blocks[0].alpha > 0) assert.ok(now.shipped.every((shard) => shard.done === 1) && now.shippedTotal === 1, `the new packing starts when the old one is on show ${where}`);
    if (now.shippedTotal > 0) assert.ok(now.shipped.every((shard) => shard.done === 1), where);
    if (now.packedTotal > 0) assert.ok(now.packed.every((shard) => shard.done === 1) && t6.alpha === 1, where);
    if (now.practice > 0) assert.equal(now.packedTotal, 1, where);
    if (now.shipped[0].blocks[0].alpha > 0) assert.equal(now.limitLine, 1, `the limit is drawn before anything is packed ${where}`);
  }
  const hidden = scene(beatOf('hidden').start + 3.1);
  assert.deepEqual([hidden.shipped[1].done, hidden.shipped[2].blocks[0].alpha, hidden.packed[0].blocks[0].alpha], [1, 0, 0], 'the shard whose bytes are hidden has a step to itself');
});

test('the blocks are as wide as the bytes of their lines, and red marks exactly the bytes beyond the limit', () => {
  const end = scene(timeline.duration);
  const sizes = Object.fromEntries(data.records.map((record) => [record.id, { chars: charsOf(lineOf(record)), bytes: bytesOf(lineOf(record)) }]));
  for (const side of [end.shipped, end.packed]) {
    for (const shard of side) {
      assert.deepEqual(shard.blocks.map((block) => block.id), shard.ids);
      for (const block of shard.blocks) assert.deepEqual([block.chars, block.bytes], [sizes[block.id].chars, sizes[block.id].bytes]);
      assert.equal(shard.blocks.reduce((sum, block) => sum + block.bytes, 0), shard.bytes);
      assert.equal(shard.blocks.reduce((sum, block) => sum + block.chars, 0), shard.chars);
    }
  }
  assert.deepEqual(end.shipped.flatMap((shard) => shard.ids), IDS, 'as shipped every record is in a shard, in order');
  assert.deepEqual([...end.packed.flatMap((shard) => shard.ids), ...end.tooBig.map((line) => line.id)].sort(), [...IDS].sort(), 'measured in bytes every record is in a shard or reported');
  assert.ok(end.packed.every((shard) => shard.bytes <= end.limit && !shard.over));
  const { ctx, filled } = recorder();
  drawScene(ctx, end);
  const limitX = 96 + 150 * 3;
  const red = filled.filter((rect) => rect.color === '#e2606c' && rect.y < 400);
  assert.deepEqual(red.map((rect) => [rect.x, rect.width]), [[limitX, (152 - 150) * 3], [limitX, (158 - 150) * 3], [limitX, (182 - 150) * 3]], 'three shards as shipped reach past the limit, by 2, 8, and 32 bytes');
  // The violet parts are the bytes beyond one for each character: 3 px for a byte.
  const violet = filled.filter((rect) => rect.color === '#b78cff' && rect.y < 400).map((rect) => rect.width / 3);
  const extra = (ids) => ids.map((id) => sizes[id].bytes - sizes[id].chars).filter((bytes) => bytes > 0);
  assert.deepEqual(violet, [...extra(end.shipped.flatMap((shard) => shard.ids)), ...extra(end.packed.flatMap((shard) => shard.ids))]);
  assert.deepEqual(extra(IDS), [3, 2, 36, 4, 28, 3]);
});

test('the final scene holds both packings, the record that is too big, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.limit, end.limitLine, end.shippedTotal, end.packedHeader, end.packedTotal, end.practice], [150, 1, 1, 1, 1, 1]);
  assert.deepEqual(end.over, { shipped: 3, packed: 0 });
  assert.deepEqual(end.shipped.map((shard) => [shard.ids.join(' '), shard.chars, shard.bytes, shard.over, shard.done]),
    [['t1 t2', 118, 121, false, 1], ['t3 t4', 114, 152, true, 1], ['t5', 53, 53, false, 1], ['t6', 158, 158, true, 1], ['t7 t8 t9', 147, 182, true, 1]]);
  assert.deepEqual(end.packed.map((shard) => [shard.ids.join(' '), shard.chars, shard.bytes, shard.over, shard.done]),
    [['t1 t2', 118, 121, false, 1], ['t3', 67, 69, false, 1], ['t4 t5', 100, 136, false, 1], ['t7 t8', 98, 130, false, 1], ['t9', 49, 52, false, 1]]);
  assert.deepEqual(end.tooBig, [{ id: 't6', chars: 158, bytes: 158, alpha: 1 }]);
  assert.deepEqual(end.manifest.map((entry) => [entry.name, entry.records, entry.bytes, entry.sha256]), [['shard-000.jsonl', 2, 121, 'd3b76028451d'], ['shard-001.jsonl', 1, 69, 'bcca635f9dab'],
    ['shard-002.jsonl', 2, 136, '24f056260cc0'], ['shard-003.jsonl', 2, 130, '5d16a0024847'], ['shard-004.jsonl', 1, 52, '43b4efeb1e92']]);
});

test('every sampled moment is consistent: five shards on each side, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([now.shipped.length, now.packed.length, now.tooBig.length], [5, 5, 1]);
    const values = [now.limitLine, now.shippedTotal, now.packedHeader, now.packedTotal, now.practice, now.tooBig[0].alpha,
      ...[...now.shipped, ...now.packed].flatMap((shard) => [...shard.blocks.map((block) => block.alpha), shard.done])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok([...scene(0).shipped, ...scene(0).packed].every((shard) => shard.done === 0 && shard.blocks.every((block) => block.alpha === 0)));
});

test('drawScene writes the sizes of every shard into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['118 characters, 121 bytes', '114 characters, 152 bytes', '53 characters, 53 bytes', '158 characters, 158 bytes', '147 characters, 182 bytes',
    '67 characters, 69 bytes', '100 characters, 136 bytes', '98 characters, 130 bytes', '49 characters, 52 bytes', '158 bytes by itself: reported', 'the limit: 150 bytes',
    'as shipped, 3 of 5 shards are over the limit in bytes, and 2 of those are within it in characters', 'measured in bytes, 0 of 5 shards are over the limit, and t6 is reported',
    'practice: a manifest, with a line such as shard-002.jsonl  2 records  136 bytes  24f056260cc0...',
    '1 byte for each character', 'the further bytes of a character', 'bytes beyond the limit']) assert.ok(texts.includes(text), text);
  // The sizes of the shards that are over the limit are written in red, and the others are not.
  const sizesIn = (color) => written.filter((entry) => entry.x === 660 && entry.color === color).map((entry) => entry.text);
  assert.deepEqual(sizesIn('#e2606c'), ['114 characters, 152 bytes', '158 characters, 158 bytes', '147 characters, 182 bytes']);
  assert.equal(sizesIn('#62d98a').length, 6, 'the five shards measured in bytes, and the record that is reported');
  // Every ticket is named on its block: nine as shipped, eight in shards measured in bytes, and the one that is too big.
  assert.deepEqual(texts.filter((text) => /^t\d$/.test(text)).sort(), [...IDS, ...IDS].sort());
  assert.ok(texts.every((text) => /^[\x20-\x7e]*$/.test(text)), 'the figure writes plain letters and digits only, so it does not depend on a font for other scripts');
});

// ---------------------------------------------------------------- the motion
// Every line slides in from the right to the end of its shard. As shipped a line takes the room of its characters,
// all that the packer counted; once the shard is measured its further bytes grow out of its lines and push the
// shard along, and only then does what lies beyond the limit turn red.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const VIOLET = '#b78cff', REDDISH = '#e2606c';

test('as shipped, a shard\'s lines take the room of their characters until it is measured, then their bytes grow out and push it past the limit', () => {
  const y = SHIP_Y + 1 * ROW_STEP;                     // shard 1: t3 and t4, whose bytes are hidden
  const violet = (drawn) => drawn.rects.filter((rect) => rect.color === VIOLET && rect.y === y).map((rect) => rect.w);
  const red = (drawn) => drawn.rects.filter((rect) => rect.color === REDDISH && rect.y === y).map((rect) => rect.w);
  let growing = 0;
  for (const t of momentsOf(timeline, 'hidden')) {
    const now = scene(t);
    const drawn = drawnAt(t);
    if (now.shipped[1].done === 0) assert.deepEqual(violet(drawn), [], `no further bytes before the shard is measured (${t})`);
    const widths = violet(drawn);
    if (widths.some((w) => w > 0 && w < (69 - 67) * SCALE - 1e-9) || widths.some((w) => w > (69 - 67) * SCALE + 1e-9 && w < (83 - 47) * SCALE - 1e-9)) growing += 1;
    if (red(drawn).length) assert.deepEqual(widths.map(micro), [(69 - 67) * SCALE, (83 - 47) * SCALE], `the limit is judged on the bytes in full (${t})`);
  }
  assert.ok(growing > 3, 'the further bytes are seen growing');
  const end = drawnAt(beatOf('hidden').start + beatOf('hidden').duration - 0.01);
  assert.deepEqual([violet(end).map(micro), red(end).map(micro)], [[2 * SCALE, 36 * SCALE], [2 * SCALE]], 't3 has 2 further bytes and t4 36, and 152 bytes are 2 over the limit');
  assert.ok(momentsOf(timeline, 'hidden').some((t) => { const drawn = drawnAt(t); return red(drawn).some((w) => w > 0 && w < 2 * SCALE - 1e-9); }), 'the red is seen growing');
});

test('every line slides in from the right into its place at the end of its shard, and so does the record that is too big', () => {
  const finalOf = (drawn, y) => Object.fromEntries(drawn.texts.filter((text) => text.y === y + 13 && /^t\d$/.test(text.text)).map((text) => [text.text, text.x]));
  const ends = END.packed.map((shard, row) => finalOf(drawnAt(timeline.duration), PACK_Y + row * ROW_STEP));
  let sliding = 0;
  for (const kind of ['bytes1', 'bytes2']) for (const t of momentsOf(timeline, kind)) {
    const drawn = drawnAt(t);
    END.packed.forEach((shard, row) => {
      const now = finalOf(drawn, PACK_Y + row * ROW_STEP);
      for (const [id, x] of Object.entries(now)) {
        assert.ok(x >= ends[row][id] - 1e-9 && x <= ends[row][id] + SLIDE + 1e-9, `${id} comes from the right of its place, never past it (${t})`);
        if (x > ends[row][id] + 1) sliding += 1;
      }
    });
  }
  assert.ok(sliding > 10, 'the lines are seen sliding in');
  const big = (t) => drawnAt(t).texts.filter((text) => text.y === BIG_Y + 13 && text.text === 't6').map((text) => text.x);
  const home = X0 + 158 * SCALE / 2;
  assert.deepEqual(big(timeline.duration), [home]);
  assert.ok(momentsOf(timeline, 'toobig').some((t) => big(t).some((x) => x > home + 1 && x <= home + SLIDE + 1e-9)), 't6 is seen sliding in');
});
