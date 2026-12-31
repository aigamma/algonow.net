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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): a hotel's nine messages with a limit
// of 160 bytes, whose second shard as shipped, h3 and h4, is 113 characters and 164 bytes, as h4 asks in Japanese
// whether there is parking, and whose channel log h6 is too big; then a game studio's nine reports with a limit of 140,
// whose second shard, p3 and p4, is 110 characters and 149 bytes, as p3 reports a login error in Japanese, and whose
// crash dump p6 is too big. Their traces (alternate-traces.json) are what the Python suite derives from the real
// functions. The tests below hold each to what the lesson's own tickets are held to, against what is worked out here
// apart from the model: every line written out as Python writes it, its characters counted one code point at a time and
// its bytes by Buffer.byteLength, the shards as shipped grouped by a walk over the characters, the shards measured in
// bytes by groupsBySize, their checksums by createHash, and the captions and the texts of the figure written from those.
import { createHash } from 'node:crypto';
import { PREFIX, LEFT, TEXT_X, MOST_BYTES, MOST_LIMIT, MOST_BIG, MOST_ID, PACE } from '../scenarios/pack-shards-under-a-byte-limit/visuals/shardPackingModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's tickets");
const FURTHER_LABELS = ["the hotel's messages", "the game studio's reports"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const COLOR = { ink: '#e9edf6', dim: '#9aa5bd', cell: '#1b2437', green: '#62d98a', amber: '#f0b94b', red: REDDISH, extra: VIOLET };
const STEP_OF_SHIPPED = ['intro', 'hidden', 'shippedRest', 'shippedRest', 'shippedRest'];
const STEP_OF_PACKED = ['bytes1', 'bytes1', 'bytes1', 'bytes2', 'bytes2'];

// A line as Python's json.dumps writes a record with its keys sorted and no character escaped that need not be: its id,
// then its text, each as JSON writes a string, and a newline; its characters counted one code point at a time, and its
// bytes in UTF-8.
const lineText = (record) => `{"id": ${JSON.stringify(record.id)}, "text": ${JSON.stringify(record.text)}}\n`;
const sized = (text) => ({ chars: Array.from(text).length, bytes: Buffer.byteLength(text, 'utf8') });
// As shipped a shard takes the next line while their characters fit, and a line that would not fit starts the next.
const shippedBySize = (sizes, limit) => sizes.reduce((groups, size, index) => {
  const last = groups.at(-1);
  if (last && last.reduce((sum, place) => sum + sizes[place], 0) + size <= limit) last.push(index); else groups.push([index]);
  return groups;
}, []);
// Both packings of an input, worked out here: each shard with its lines, its sizes and whether it is over the limit,
// the records too big for a shard, and the checksum of each shard measured in bytes.
const worked = (input) => {
  const lines = input.records.map(lineText);
  const sizes = lines.map(sized);
  const ids = input.records.map((record) => record.id);
  const shardOf = (group) => {
    const text = group.map((index) => lines[index]).join('');
    return { ids: group.map((index) => ids[index]), ...sized(text), over: sized(text).bytes > input.limit, text };
  };
  const { groups, apart } = groupsBySize(sizes.map((size) => size.bytes), input.limit);
  const packed = groups.map(shardOf);
  return { lines, sizes, ids, size: (id) => sizes[ids.indexOf(id)], text: (id) => input.records[ids.indexOf(id)].text,
    shipped: shippedBySize(sizes.map((size) => size.chars), input.limit).map(shardOf), packed, tooBig: apart.map((index) => ids[index]),
    digests: packed.map((shard) => createHash('sha256').update(shard.text, 'utf8').digest('hex')) };
};
const sizesOnly = ({ text, ...shard }) => shard;
// The trace of an input, held to what is worked out here: the size of every line, both packings, the record too big,
// how many shards are over the limit, and the manifest, whose checksums begin as the digests the input carries.
const traceHolds = (built, input, label) => {
  const w = worked(input);
  assert.equal(built.limit, input.limit, label);
  assert.deepEqual(built.lines, w.ids.map((id, index) => ({ id, ...w.sizes[index] })), `${label}: the size of every line`);
  assert.deepEqual(built.shipped, w.shipped.map(sizesOnly), `${label}: the shards as shipped`);
  assert.deepEqual(built.packed, w.packed.map(sizesOnly), `${label}: the shards measured in bytes`);
  assert.deepEqual(built.tooBig, w.tooBig, `${label}: the record too big`);
  const over = (shards) => shards.filter((shard) => shard.over).length;
  assert.deepEqual(built.over, { shipped: over(w.shipped), packed: over(w.packed) }, label);
  assert.deepEqual(built.manifest, w.packed.map((shard, number) => ({ name: `shard-${String(number).padStart(3, '0')}.jsonl`, records: shard.ids.length,
    bytes: shard.bytes, sha256: input.digests[number].slice(0, 12) })), `${label}: the manifest`);
};
// A text is Japanese when it holds kana. Its Japanese characters are its kanji, its kana and its Japanese punctuation,
// found here by their scripts, each of them 3 bytes.
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\u3099-\u309c\u30a0\u30fb\u30fc\uff01-\uff9f]/u;
const japaneseOf = (text) => (KANA.test(text) ? Array.from(text).filter((character) => JAPANESE.test(character) && Buffer.byteLength(character, 'utf8') === 3).length : 0);
// What the captions claim of an input, held to what is worked out here.
const claimsHold = (input, built, label) => {
  const w = worked(input);
  const { limit } = input;
  assert.deepEqual([w.shipped.length, w.packed.length, w.tooBig.length], [5, 5, 1], `${label}: five shards each way, and one record too big`);
  const [first, hidden, , alone, last] = w.shipped;
  const [, one, two, three, four] = w.packed;
  const next = (shard) => w.sizes[w.ids.indexOf(shard.ids.at(-1)) + 1];
  // "As shipped, lines are added while the characters fit: t1 and t2 make 118 characters, which are 121 bytes": two
  // lines or more, within the limit in characters while the next line would not fit, and within it in bytes, as the
  // next step says that of the second shard, not of the first.
  assert.ok(first.ids.length >= 2 && first.chars <= limit && first.chars + next(first).chars > limit && !first.over, `${label}: the first shard as shipped`);
  // "t3 and t4 make 114 characters, so both go in. But a Japanese character is 3 bytes: the shard has 152 bytes, and
  // that is over the limit": two lines within the limit in characters and over it in bytes, a Japanese text among them,
  // and without the 2 further bytes of each Japanese character the shard would be within the limit, the further bytes
  // of its other characters being fewer than those.
  const japanese = hidden.ids.map(w.text).reduce((sum, text) => sum + japaneseOf(text), 0);
  assert.ok(hidden.ids.length === 2 && hidden.chars <= limit && hidden.over, `${label}: both go in, and the shard is over the limit`);
  assert.ok(hidden.ids.some((id) => KANA.test(w.text(id))), `${label}: one of them is Japanese`);
  assert.ok(hidden.bytes - 2 * japanese <= limit, `${label}: without the further bytes of its Japanese characters the shard would be within the limit`);
  assert.ok(hidden.bytes - hidden.chars - 2 * japanese < 2 * japanese, `${label}: its other characters have fewer further bytes than its Japanese ones`);
  // "t6 has 158 characters by itself and gets a shard anyway. t7, t8 and t9 count as 147 characters": the record too
  // big ships as the fourth shard by itself, over the limit in characters too, and the last shard is two lines or more.
  assert.ok(alone.ids.length === 1 && alone.ids[0] === w.tooBig[0] && alone.chars > limit, `${label}: the record too big ships by itself`);
  assert.ok(last.ids.length >= 2, `${label}: the last shard as shipped`);
  // "Measured in bytes, t4 does not fit after t3: 69 and 83 bytes are 152. So t3 is a shard, and t4 starts the next one."
  assert.ok(one.ids.length === 1 && w.size(one.ids[0]).bytes + w.size(two.ids[0]).bytes > limit, `${label}: the second shard measured in bytes`);
  // "t6 has 158 bytes, more than a whole shard may have": and its step comes between the third shard and the fourth.
  const place = (id) => w.ids.indexOf(id);
  assert.ok(w.size(w.tooBig[0]).bytes > limit && place(two.ids.at(-1)) < place(w.tooBig[0]) && place(w.tooBig[0]) < place(three.ids[0]), `${label}: the record too big, between the third shard and the fourth`);
  // "t7 and t8 make 130 bytes. t9 would not fit after them, so it starts the last shard."
  assert.ok(three.ids.length >= 2 && three.bytes + w.size(four.ids[0]).bytes > limit, `${label}: the fourth shard, and the line that would not fit after it`);
  // "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported."
  assert.ok(w.packed.every((shard) => !shard.over), label);
  assert.deepEqual([...w.packed.flatMap((shard) => shard.ids), ...w.tooBig].sort(), [...w.ids].sort(), `${label}: every record is in a shard, or reported`);
};
const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const [first, hidden, , , last] = w.shipped;
  const [, one, two, three, four] = w.packed;
  const [big] = w.tooBig;
  const over = (shards) => shards.filter((shard) => shard.over).length;
  return [
    `A shard may have ${input.limit} bytes. As shipped, lines are added while the characters fit: ${and(first.ids)} make ${first.chars} characters, which are ${first.bytes} bytes.`,
    `${and(hidden.ids)} make ${hidden.chars} characters, so both go in. But a Japanese character is 3 bytes: the shard has ${hidden.bytes} bytes, and that is over the limit.`,
    `${big} has ${w.size(big).chars} characters by itself and gets a shard anyway. ${and(last.ids)} count as ${last.chars} characters, and are ${last.bytes} bytes. ${over(w.shipped)} of 5 shards are over the limit.`,
    `Measured in bytes, ${two.ids[0]} does not fit after ${one.ids[0]}: ${w.size(one.ids[0]).bytes} and ${w.size(two.ids[0]).bytes} bytes are ${w.size(one.ids[0]).bytes + w.size(two.ids[0]).bytes}. So ${one.ids[0]} is a shard, and ${two.ids[0]} starts the next one.`,
    `${big} has ${w.size(big).bytes} bytes, more than a whole shard may have. It goes into no shard, and it is reported.`,
    `${and(three.ids)} make ${three.bytes} bytes. ${four.ids[0]} would not fit after them, so it starts the last shard.`,
    `${over(w.packed)} of 5 shards are over the limit now, where ${over(w.shipped)} of 5 were. Every record is in a shard, or reported.`,
    'Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.',
  ];
};
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
// The practice line shows the start of the checksum the input carries for the third shard.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const out = [['a limit in bytes, shards measured in characters, and shards measured in bytes', LEFT, 30, COLOR.ink],
    ['as shipped: a shard is measured in characters', LEFT, 54, COLOR.amber], ['a shard is measured in bytes', LEFT, 210, COLOR.green]];
  const rows = (shards, top, color) => shards.forEach((shard, index) => {
    const y = top + index * ROW_STEP + 13;
    out.push([`shard ${index}`, LEFT, y, COLOR.dim]);
    let x = X0;
    for (const id of shard.ids) {
      out.push([id, x + w.size(id).chars * SCALE / 2, y, COLOR.ink]);
      x += w.size(id).bytes * SCALE;
    }
    out.push([`${shard.chars} characters, ${shard.bytes} bytes`, TEXT_X, y, shard.over ? COLOR.red : color]);
  });
  rows(w.shipped, SHIP_Y, COLOR.amber);
  rows(w.packed, PACK_Y, COLOR.green);
  const [big] = w.tooBig;
  const over = w.shipped.filter((shard) => shard.over);
  const third = w.packed[2];
  out.push(['too big', LEFT, BIG_Y + 13, COLOR.dim], [big, X0 + w.size(big).chars * SCALE / 2, BIG_Y + 13, COLOR.ink],
    [`${w.size(big).bytes} bytes by itself: reported`, TEXT_X, BIG_Y + 13, COLOR.green], [`the limit: ${input.limit} bytes`, X0 + input.limit * SCALE, 390, COLOR.ink],
    [`as shipped, ${over.length} of 5 shards are over the limit in bytes, and ${over.filter((shard) => shard.chars <= input.limit).length} of those are within it in characters`, LEFT, 412, COLOR.red],
    [`measured in bytes, ${w.packed.filter((shard) => shard.over).length} of 5 shards are over the limit, and ${big} is reported`, LEFT, 429, COLOR.green],
    [`practice: a manifest, with a line such as shard-002.jsonl  ${third.ids.length} records  ${third.bytes} bytes  ${input.digests[2].slice(0, 12)}...`, LEFT, 446, COLOR.amber],
    ['1 byte for each character', LEFT + 24, 469, COLOR.dim], ['the further bytes of a character', 262, 469, COLOR.dim], ['bytes beyond the limit', 524, 469, COLOR.dim]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 0.01) && within(y, want[index][2], 0.01), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text that is shown keeps on the canvas, and no two touch.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const still = drawnFor(replay, moment).texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, k) => Math.min(k / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const rowY = (side, index) => (side === 'shipped' ? SHIP_Y : PACK_Y) + index * ROW_STEP;
// Every frame of a step, every 0.02 s, drawn once for each input, with its moment.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsOf(replay.timeline, kind, 0.02).map((t) => [t, drawnFor(replay, t)]));
    return kept.get(key);
  };
})();

const PUBLISHED = [
  "A shard may have 150 bytes. As shipped, lines are added while the characters fit: t1 and t2 make 118 characters, which are 121 bytes.",
  "t3 and t4 make 114 characters, so both go in. But a Japanese character is 3 bytes: the shard has 152 bytes, and that is over the limit.",
  "t6 has 158 characters by itself and gets a shard anyway. t7, t8 and t9 count as 147 characters, and are 182 bytes. 3 of 5 shards are over the limit.",
  "Measured in bytes, t4 does not fit after t3: 69 and 83 bytes are 152. So t3 is a shard, and t4 starts the next one.",
  "t6 has 158 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
  "t7 and t8 make 130 bytes. t9 would not fit after them, so it starts the last shard.",
  "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
  "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
];
const PUBLISHED_TEXTS = [
  ["a limit in bytes, shards measured in characters, and shards measured in bytes",28,30,"#e9edf6"],
  ["as shipped: a shard is measured in characters",28,54,"#f0b94b"],
  ["shard 0",28,77,"#9aa5bd"],
  ["t1",178.5,77,"#e9edf6"],
  ["t2",355.5,77,"#e9edf6"],
  ["118 characters, 121 bytes",660,77,"#f0b94b"],
  ["shard 1",28,103,"#9aa5bd"],
  ["t3",196.5,103,"#e9edf6"],
  ["t4",373.5,103,"#e9edf6"],
  ["114 characters, 152 bytes",660,103,"#e2606c"],
  ["shard 2",28,129,"#9aa5bd"],
  ["t5",175.5,129,"#e9edf6"],
  ["53 characters, 53 bytes",660,129,"#f0b94b"],
  ["shard 3",28,155,"#9aa5bd"],
  ["t6",333,155,"#e9edf6"],
  ["158 characters, 158 bytes",660,155,"#e2606c"],
  ["shard 4",28,181,"#9aa5bd"],
  ["t7",184.5,181,"#e9edf6"],
  ["t8",343.5,181,"#e9edf6"],
  ["t9",559.5,181,"#e9edf6"],
  ["147 characters, 182 bytes",660,181,"#e2606c"],
  ["a shard is measured in bytes",28,210,"#62d98a"],
  ["shard 0",28,233,"#9aa5bd"],
  ["t1",178.5,233,"#e9edf6"],
  ["t2",355.5,233,"#e9edf6"],
  ["118 characters, 121 bytes",660,233,"#62d98a"],
  ["shard 1",28,259,"#9aa5bd"],
  ["t3",196.5,259,"#e9edf6"],
  ["67 characters, 69 bytes",660,259,"#62d98a"],
  ["shard 2",28,285,"#9aa5bd"],
  ["t4",166.5,285,"#e9edf6"],
  ["t5",424.5,285,"#e9edf6"],
  ["100 characters, 136 bytes",660,285,"#62d98a"],
  ["shard 3",28,311,"#9aa5bd"],
  ["t7",184.5,311,"#e9edf6"],
  ["t8",343.5,311,"#e9edf6"],
  ["98 characters, 130 bytes",660,311,"#62d98a"],
  ["shard 4",28,337,"#9aa5bd"],
  ["t9",169.5,337,"#e9edf6"],
  ["49 characters, 52 bytes",660,337,"#62d98a"],
  ["too big",28,365,"#9aa5bd"],
  ["t6",333,365,"#e9edf6"],
  ["158 bytes by itself: reported",660,365,"#62d98a"],
  ["the limit: 150 bytes",546,390,"#e9edf6"],
  ["as shipped, 3 of 5 shards are over the limit in bytes, and 2 of those are within it in characters",28,412,"#e2606c"],
  ["measured in bytes, 0 of 5 shards are over the limit, and t6 is reported",28,429,"#62d98a"],
  ["practice: a manifest, with a line such as shard-002.jsonl  2 records  136 bytes  24f056260cc0...",28,446,"#f0b94b"],
  ["1 byte for each character",52,469,"#9aa5bd"],
  ["the further bytes of a character",262,469,"#9aa5bd"],
  ["bytes beyond the limit",524,469,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'ce3d12d908c0f5964db5b3c1caea8e254407b1b94f5f658ca1ec89e04fa97e2d';
const FURTHER_CAPTIONS = [
  [
    "A shard may have 160 bytes. As shipped, lines are added while the characters fit: h1 and h2 make 125 characters, which are 126 bytes.",
    "h3 and h4 make 113 characters, so both go in. But a Japanese character is 3 bytes: the shard has 164 bytes, and that is over the limit.",
    "h6 has 165 characters by itself and gets a shard anyway. h7, h8 and h9 count as 129 characters, and are 168 bytes. 3 of 5 shards are over the limit.",
    "Measured in bytes, h4 does not fit after h3: 66 and 98 bytes are 164. So h3 is a shard, and h4 starts the next one.",
    "h6 has 165 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
    "h7 and h8 make 119 bytes. h9 would not fit after them, so it starts the last shard.",
    "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
    "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
  ],
  [
    "A shard may have 140 bytes. As shipped, lines are added while the characters fit: p1 and p2 make 123 characters, which are 124 bytes.",
    "p3 and p4 make 110 characters, so both go in. But a Japanese character is 3 bytes: the shard has 149 bytes, and that is over the limit.",
    "p6 has 159 characters by itself and gets a shard anyway. p7, p8 and p9 count as 131 characters, and are 178 bytes. 3 of 5 shards are over the limit.",
    "Measured in bytes, p4 does not fit after p3: 85 and 64 bytes are 149. So p3 is a shard, and p4 starts the next one.",
    "p6 has 159 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
    "p7 and p8 make 107 bytes. p9 would not fit after them, so it starts the last shard.",
    "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
    "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model, with the checksums of their own shards', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
    assert.deepEqual(replay.data.digests, worked(replay.data).digests, `${replay.label}: the digests it carries are the SHA-256 of its shards`);
    assert.deepEqual(Object.keys(replay.data).sort(), ['digests', 'limit', 'records'], replay.label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other records than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.limit, input.records.map((record) => record.id).join(' '), input.records.map((record) => record.text).join(' '),
    built.shipped[1].bytes, built.tooBig[0], built.shipped[4].bytes, built.packed[3].bytes, built.manifest[2].sha256];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.trace, replay.label);
  // The hotel's second shard as shipped holds Polish and Japanese, 23 Japanese characters among 113 characters, and
  // has 164 bytes where the limit is 160; its channel log h6 is 165 bytes. The game studio's holds Japanese and French,
  // 19 Japanese characters among 110, and has 149 bytes where the limit is 140; its crash dump p6 is 159 bytes. The
  // lesson's holds German and Japanese, 18 Japanese characters among 114, in 152 bytes over 150.
  assert.deepEqual(replays.map(({ data: input, trace: built }) => [input.limit, built.shipped[1].ids.map((id) => japaneseOf(worked(input).text(id))).reduce((a, b) => a + b, 0),
    built.shipped.map((shard) => [shard.ids.join(' '), shard.chars, shard.bytes]), built.packed.map((shard) => [shard.ids.join(' '), shard.chars, shard.bytes]), built.tooBig,
    built.manifest.map((entry) => entry.sha256)]), [
    [150, 18, [['t1 t2', 118, 121], ['t3 t4', 114, 152], ['t5', 53, 53], ['t6', 158, 158], ['t7 t8 t9', 147, 182]],
      [['t1 t2', 118, 121], ['t3', 67, 69], ['t4 t5', 100, 136], ['t7 t8', 98, 130], ['t9', 49, 52]], ['t6'],
      ['d3b76028451d', 'bcca635f9dab', '24f056260cc0', '5d16a0024847', '43b4efeb1e92']],
    [160, 23, [['h1 h2', 125, 126], ['h3 h4', 113, 164], ['h5', 52, 54], ['h6', 165, 165], ['h7 h8 h9', 129, 168]],
      [['h1 h2', 125, 126], ['h3', 61, 66], ['h4 h5', 104, 152], ['h7 h8', 83, 119], ['h9', 46, 49]], ['h6'],
      ['f7d33fc97440', 'c83f4beac512', 'af54721d5139', '1e7c873a470b', 'a65b9b9d07d5']],
    [140, 19, [['p1 p2', 123, 124], ['p3 p4', 110, 149], ['p5', 49, 49], ['p6', 159, 159], ['p7 p8 p9', 131, 178]],
      [['p1 p2', 123, 124], ['p3', 47, 85], ['p4 p5', 112, 113], ['p7 p8', 88, 107], ['p9', 43, 71]], ['p6'],
      ['7a80e7fb606e', '6ba4f055cd4b', '6a176924bc5a', '4533a8382029', '58b1dfb153ef']],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its records give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its records give");
});

test('each further input: lines arrive in the order of the records, a shard is measured when its last line is in, and nothing is taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    const partial = new Map();
    const note = (name, value) => partial.set(name, partial.get(name) || (value > 0 && value < 1));
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      const where = `${label} at ${t.toFixed(2)}`;
      for (const [side, shards] of [['as shipped', now.shipped], ['measured in bytes', now.packed]]) {
        shards.forEach((shard, index) => {
          for (const block of shard.blocks) note(`${block.id} ${side}`, block.alpha);
          note(`the sizes of shard ${index} ${side}`, shard.done);
          if (shard.over) note(`the red of shard ${index} ${side}`, shard.red);
        });
      }
      note('the record too big', now.tooBig[0].alpha);
      note('the heading as shipped, and the limit', now.limitLine);
      note('the count of the shards over the limit as shipped', now.shippedTotal);
      note('the heading measured in bytes', now.packedHeader);
      note('the count measured in bytes', now.packedTotal);
      note('the practice', now.practice);
      assert.deepEqual([now.shipped.length, now.packed.length, now.tooBig.length], [5, 5, 1], where);
      for (const [side, plans] of [[now.shipped, STEP_OF_SHIPPED], [now.packed, STEP_OF_PACKED]]) {
        side.forEach((shard, index) => {
          for (let place = 1; place < shard.blocks.length; place += 1) assert.ok(shard.blocks[place - 1].alpha >= shard.blocks[place].alpha, `one line after the other, ${where}`);
          if (shard.blocks.length > 1 && shard.blocks[1].alpha > 0) assert.equal(shard.blocks[0].alpha, 1, where);
          if (shard.done > 0) assert.ok(shard.blocks.every((block) => block.alpha === 1), `a shard is measured when its lines are in, ${where}`);
          if (shard.blocks.some((block) => block.grown > 0 && block.grown < 1) || shard.red > 0) assert.ok(shard.done > 0, `its bytes grow once it is measured, ${where}`);
          if (shard.red > 0) assert.ok(shard.blocks.every((block) => block.grown === 1), `red only once its bytes have grown, ${where}`);
          if (index > 0 && shard.blocks[0].alpha > 0) assert.equal(side[index - 1].done, 1, `one shard after the other, ${where}`);
          if (now.beatIndex > replay.timeline.beats.findIndex((beat) => beat.kind === plans[index])) {
            assert.ok(shard.done === 1 && shard.blocks.every((block) => block.alpha === 1 && block.enter === 1 && block.grown === 1) && (!shard.over || shard.red === 1),
              `a shard is complete when its step ends, ${where}`);
          }
        });
      }
      const [big] = now.tooBig;
      if (big.alpha > 0) assert.equal(now.packed[2].done, 1, `the record too big has its turn after the third shard measured in bytes, ${where}`);
      if (now.packed[3].blocks[0].alpha > 0) assert.equal(big.alpha, 1, `and before the fourth, ${where}`);
      if (now.packed[0].blocks[0].alpha > 0) assert.ok(now.shipped.every((shard) => shard.done === 1) && now.shippedTotal === 1, `the new packing starts when the old one is on show, ${where}`);
      if (now.packed[0].blocks[0].alpha > 0) assert.equal(now.packedHeader, 1, `the shards measured in bytes are named before their first line comes in, ${where}`);
      if (now.shippedTotal > 0) assert.ok(now.shipped.every((shard) => shard.done === 1 && shard.blocks.every((block) => block.grown === 1)), `the shards as shipped are counted once they are measured, ${where}`);
      if (now.packedTotal > 0) assert.ok(now.packed.every((shard) => shard.done === 1) && big.alpha === 1, where);
      if (now.practice > 0) assert.equal(now.packedTotal, 1, where);
      if (now.shipped[0].blocks[0].alpha > 0) assert.equal(now.limitLine, 1, `the limit is drawn before anything is packed, ${where}`);
      const values = [now.limitLine, now.shippedTotal, now.packedHeader, now.packedTotal, now.practice, big.alpha, now.tooBigEnter,
        ...[...now.shipped, ...now.packed].flatMap((shard) => [...shard.blocks.flatMap((block) => [block.alpha, block.enter, block.grown]), shard.done, shard.red])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, where);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back, ${where}`));
      before = values;
    }
    assert.ok([...replay.at(0).shipped, ...replay.at(0).packed].every((shard) => shard.done === 0 && shard.blocks.every((block) => block.alpha === 0)), label);
    for (const [side, plans] of [['shipped', STEP_OF_SHIPPED], ['packed', STEP_OF_PACKED]]) {
      replay.trace[side].forEach((_, index) => {
        const beat = beatIn(replay, plans[index]);
        const shard = replay.at(beat.start + beat.duration - 0.01)[side][index];
        assert.ok(shard.done === 1 && shard.blocks.every((block) => block.alpha === 1 && block.enter === 1 && block.grown === 1) && (!shard.over || shard.red === 1),
          `${label}: shard ${index} ${side} is complete before its step ends`);
      });
    }
    assert.ok(partial.size >= 30, label);
    for (const [name, seen] of partial) assert.ok(seen, `${label}: ${name} fades in, and is seen part of the way in`);
    const hidden = replay.at(beatIn(replay, 'hidden').start + 3.1);
    assert.deepEqual([hidden.shipped[1].done, hidden.shipped[1].red, hidden.shipped[2].blocks[0].alpha, hidden.packed[0].blocks[0].alpha], [1, 1, 0, 0],
      `${label}: the shard whose bytes are hidden has a step to itself`);
  }
});

test('each further input: the blocks are as wide as the bytes of their lines, the violet is the further bytes, and red marks exactly the bytes beyond the limit', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const drawn = drawnFor(replay, replay.timeline.duration);
    const limitX = X0 + input.limit * SCALE;
    const widths = (y, color) => drawn.rects.filter((rect) => rect.y === y && rect.color === color).map((rect) => [micro(rect.x), micro(rect.w)]);
    const row = (ids, y, over, bytes) => {
      const cells = [];
      const violet = [];
      let x = X0;
      for (const id of ids) {
        const { chars, bytes: size } = w.size(id);
        cells.push([micro(x), micro(chars * SCALE)]);
        if (size > chars) violet.push([micro(x + chars * SCALE), micro((size - chars) * SCALE)]);
        x += size * SCALE;
      }
      assert.deepEqual(widths(y, COLOR.cell), cells, `${label}: a block for each line, one byte a character, at ${y}`);
      assert.deepEqual(widths(y, COLOR.extra), violet, `${label}: and the further bytes of its characters, at ${y}`);
      assert.deepEqual(widths(y, COLOR.red), over ? [[micro(limitX), micro((bytes - input.limit) * SCALE)]] : [], `${label}: red marks exactly the bytes beyond the limit, at ${y}`);
      assert.ok(drawn.rects.filter((rect) => rect.y === y && rect.color === COLOR.red).every((rect) => rect.alpha === 0.45), label);
    };
    w.shipped.forEach((shard, index) => row(shard.ids, rowY('shipped', index), shard.over, shard.bytes));
    w.packed.forEach((shard, index) => row(shard.ids, rowY('packed', index), false, shard.bytes));
    row(w.tooBig, BIG_Y, false, w.size(w.tooBig[0]).bytes);
    // Every block has an edge as wide as its bytes, the record too big a red one; and the key's first box has one.
    const edges = (y, ids) => { let x = X0; return ids.map((id) => { const edge = [micro(x + 0.5), y + 0.5, micro(w.size(id).bytes * SCALE - 1), ROW_H - 1]; x += w.size(id).bytes * SCALE; return edge; }); };
    const wanted = [...w.shipped.flatMap((shard, index) => edges(rowY('shipped', index), shard.ids).map((edge) => [...edge, '#3a4660'])),
      ...w.packed.flatMap((shard, index) => edges(rowY('packed', index), shard.ids).map((edge) => [...edge, '#3a4660'])),
      ...edges(BIG_Y, w.tooBig).map((edge) => [...edge, REDDISH]), [LEFT + 0.5, 459.5, 15, 11, '#3a4660']];
    const byPlace = (a, b) => a[1] - b[1] || a[0] - b[0];
    assert.deepEqual(drawn.strokes.map((edge) => [micro(edge.x), edge.y, micro(edge.w), edge.h, edge.color]).sort(byPlace), wanted.sort(byPlace), `${label}: the edges of the blocks`);
    // The limit is a dashed line at its bytes across every row, from 60 px to 375 px.
    const dashes = drawn.rects.filter((rect) => rect.w === 1 && rect.h === 4);
    assert.deepEqual(dashes.map((rect) => [rect.x, rect.y, rect.color, rect.alpha]), Array.from({ length: 40 }, (_, k) => [limitX, 60 + 8 * k, COLOR.ink, 1]), `${label}: the limit, at ${limitX} px`);
    // Three shards as shipped reach past the limit: the hotel's by 4, 5 and 8 bytes, the game studio's by 9, 19 and 38.
    assert.deepEqual(w.shipped.filter((shard) => shard.over).map((shard) => shard.bytes - input.limit), { 160: [4, 5, 8], 140: [9, 19, 38] }[input.limit], label);
  }
});

test("each further input: as shipped, a shard's lines take the room of their characters until it is measured, then their bytes grow out, and only then does red mark what lies past the limit", () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    w.shipped.forEach((shard, index) => {
      const y = rowY('shipped', index);
      const full = shard.ids.map(w.size).filter(({ chars, bytes }) => bytes > chars).map(({ chars, bytes }) => micro((bytes - chars) * SCALE));
      const reach = micro((shard.bytes - input.limit) * SCALE);
      let growing = 0;
      let reddening = 0;
      for (const [t, drawn] of framesIn(replay, STEP_OF_SHIPPED[index])) {
        const now = replay.at(t);
        const violet = drawn.rects.filter((rect) => rect.y === y && rect.color === COLOR.extra).map((rect) => micro(rect.w));
        const red = drawn.rects.filter((rect) => rect.y === y && rect.color === COLOR.red).map((rect) => micro(rect.w));
        const where = `${label}, shard ${index} as shipped at ${t.toFixed(2)}`;
        if (now.shipped[index].done === 0) assert.deepEqual(violet, [], `no further bytes before the shard is measured, ${where}`);
        if (violet.length) {
          assert.equal(violet.length, full.length, where);
          if (violet.some((width, k) => width < full[k] - 1e-6)) growing += 1;
        }
        if (red.length) {
          assert.ok(shard.over, where);
          assert.deepEqual(violet, full, `the limit is judged on the bytes in full, ${where}`);
          assert.ok(red[0] > 0 && red[0] <= reach + 1e-6, where);
          if (red[0] < reach - 1e-6) reddening += 1;
        }
      }
      if (full.length) assert.ok(growing >= 5, `${label}: the further bytes of shard ${index} as shipped are seen growing`);
      if (shard.over) assert.ok(reddening >= 5, `${label}: the red of shard ${index} as shipped is seen growing`);
      const beat = beatIn(replay, STEP_OF_SHIPPED[index]);
      const end = drawnFor(replay, beat.start + beat.duration - 0.01);
      assert.deepEqual(end.rects.filter((rect) => rect.y === y && rect.color === COLOR.extra).map((rect) => micro(rect.w)), full, `${label}: the further bytes of shard ${index} in full before its step ends`);
      assert.deepEqual(end.rects.filter((rect) => rect.y === y && rect.color === COLOR.red).map((rect) => micro(rect.w)), shard.over ? [reach] : [], `${label}: and its red`);
    });
  }
});

test('each further input: every line slides in from the right into its place, never past it, and so does the record that is too big', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    // Where the label of a line stands at each moment of a step while the line is in.
    const trackOf = (id, y, kind) => framesIn(replay, kind).map(([t, drawn]) => [t, drawn.texts.find((text) => text.text === id && text.y === y + 13 && text.alpha > 0)])
      .filter(([, text]) => text).map(([t, text]) => [t, text.x]);
    const seenMoving = (track, what) => assert.ok(new Set(track.map(([, x]) => Math.round(x))).size >= 6, `${what} is seen moving`);
    const towards = (track, what) => track.forEach(([t, x], k) => k === 0 || assert.ok(x <= track[k - 1][1] + 1e-9, `${what} only moves toward its place (${t.toFixed(2)})`));
    // Measured in bytes, and for the record too big, a line comes in from the right and stops at its place: after the
    // bytes of the lines before it.
    const slides = (track, home, what) => {
      for (const [t, x] of track) assert.ok(x >= home - 1e-9 && x <= home + SLIDE + 1e-9, `${what} comes from the right of its place, never past it (${t.toFixed(2)})`);
      assert.ok(track.length >= 10 && track[0][1] > home + SLIDE / 2 && within(track.at(-1)[1], home, 1e-6), `${what} is seen sliding in from the right to its place`);
      towards(track, what);
      seenMoving(track, what);
    };
    w.packed.forEach((shard, index) => {
      let x = X0;
      for (const id of shard.ids) {
        slides(trackOf(id, rowY('packed', index), STEP_OF_PACKED[index]), x + w.size(id).chars * SCALE / 2, `${label}: ${id} measured in bytes`);
        x += w.size(id).bytes * SCALE;
      }
    });
    const [big] = w.tooBig;
    slides(trackOf(big, BIG_Y, 'toobig'), X0 + w.size(big).chars * SCALE / 2, `${label}: ${big}, too big`);
    // As shipped, a line comes in from the right to rest after the characters of the lines before it, all that the
    // packer counted, and stays there until the shard is measured; then the further bytes of those lines push it
    // along to its place, after their bytes.
    let pushed = 0;
    w.shipped.forEach((shard, index) => {
      let chars = X0;
      let bytes = X0;
      shard.ids.forEach((id, place) => {
        const what = `${label}: ${id} as shipped`;
        const rest = chars + w.size(id).chars * SCALE / 2;
        const home = bytes + w.size(id).chars * SCALE / 2;
        const track = trackOf(id, rowY('shipped', index), STEP_OF_SHIPPED[index]).map(([t, x]) => [t, x, replay.at(t).shipped[index]]);
        for (const [t, x] of track) assert.ok(x >= rest - 1e-9 && x <= home + SLIDE + 1e-9, `${what} never stands left of where it comes to rest (${t.toFixed(2)})`);
        const before = track.filter(([, , now]) => now.done === 0);
        for (const [t, x] of before) assert.ok(x <= rest + SLIDE + 1e-9, `${what}: before the shard is measured, only the characters before it take room (${t.toFixed(2)})`);
        assert.ok(before.length >= 5 && before[0][1] > rest + SLIDE / 2, `${what} comes in from the right`);
        towards(before, what);
        const settled = before.filter(([, , now]) => now.blocks[place].enter === 1);
        for (const [t, x] of settled) assert.ok(within(x, rest, 1e-6), `${what} rests after the characters of the lines before it until the shard is measured (${t.toFixed(2)})`);
        if (settled.length && !within(rest, home, 1e-6)) pushed += 1;
        const after = track.filter(([, , now]) => now.done > 0 && now.blocks[place].enter === 1);
        after.forEach(([t, x], k) => k === 0 || assert.ok(x >= after[k - 1][1] - 1e-9, `${what} is only pushed along once it is in (${t.toFixed(2)})`));
        seenMoving(track, what);
        assert.ok(within(track.at(-1)[1], home, 1e-6), `${what} ends after the bytes of the lines before it`);
        chars += w.size(id).chars * SCALE;
        bytes += w.size(id).bytes * SCALE;
      });
    });
    assert.ok(pushed >= 2, `${label}: lines are seen resting after the characters before them, and then pushed along by their bytes`);
  }
});

test('each further input: each text is written as solid as the part of the picture it tells of, and not before it is there', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const texts = finishedTextsFor(input);
    const rowOf = (y) => {
      for (const side of ['shipped', 'packed']) for (let index = 0; index < 5; index += 1) if (y === rowY(side, index) + 13) return [side, index];
      return null;
    };
    // How solid each text is to be: the name of a shard as its first line, a line's id as the line, the sizes of a
    // shard as the shard is measured, the record too big and its sizes as it, the limit as its line, the totals and the
    // practice as they come in; the title and the key are always there.
    const solid = (now, [text, x, y]) => {
      const found = rowOf(y);
      if (found) {
        const shard = now[found[0]][found[1]];
        if (x === LEFT) return shard.blocks[0].alpha;
        if (x === TEXT_X) return shard.done;
        return shard.blocks.find((block) => block.id === text).alpha;
      }
      return { 30: 1, 54: now.limitLine, 210: now.packedHeader, [BIG_Y + 13]: now.tooBig[0].alpha, 390: now.limitLine, 412: now.shippedTotal, 429: now.packedTotal,
        446: now.practice, 469: 1 }[y];
    };
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      const want = texts.map((item) => [item[0], item[2], micro(solid(now, item))]).filter(([, , alpha]) => alpha > 0).sort(byText);
      const got = drawnFor(replay, t).texts.map((item) => [item.text, item.y, micro(item.alpha)]).sort(byText);
      assert.deepEqual(got, want, `${label} at ${t.toFixed(2)}: every text whose part of the picture is there, as solid as it`);
    }
  }
});

test('each further input ends on the picture its records give, text by text, and every text keeps on the canvas and apart in every frame', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay));
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

const digestsOf = (input) => worked(input).digests;
// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// tickets, the hotel's messages or the game studio's reports with changes, a path and a value each (GONE takes the name
// away), or a whole input. Each carries the checksums of its own shards, unless it is about the digests: where its
// records or its limit change them, OWN stands for them, and they are worked out here. Each is drawn (key null), or
// refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const OWN = '@own@';
const LIMIT_CASES = [
  {"name": "the lesson's tickets", "base": "lesson", "changes": [], "key": null},
  {"name": "the hotel's messages", "base": "hotel", "changes": [], "key": null},
  {"name": "the game studio's reports", "base": "game", "changes": [], "key": null},
  {"name": "an input without its digests", "base": "lesson", "changes": [[["digests"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "tickets"]], "key": "fields"},
  {"name": "an input whose digests are named checksums", "base": "lesson", "changes": [[["checksums"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b", "43b4efeb1e920e7cb17154efacaed6bff50c1c9fbdea4627f607a4372b4240a2"]], [["digests"], "@gone@"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [150, [], []], "key": "fields"},
  {"name": "an input of null", "base": null, "input": null, "key": "fields"},
  {"name": "a limit of 0", "base": "lesson", "changes": [[["limit"], 0], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 184", "base": "lesson", "changes": [[["limit"], 184], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 174, one more than the figure takes", "base": "lesson", "changes": [[["limit"], 174], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 150.5", "base": "lesson", "changes": [[["limit"], 150.5]], "key": "limit"},
  {"name": "a limit written as a text", "base": "lesson", "changes": [[["limit"], "150"]], "key": "limit"},
  {"name": "a limit of true", "base": "lesson", "changes": [[["limit"], true], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of null", "base": "lesson", "changes": [[["limit"], null]], "key": "limit"},
  {"name": "a limit of minus 150", "base": "lesson", "changes": [[["limit"], -150], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit written with 400 digits", "base": "lesson", "changes": [[["limit"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit written as 150.0, which JSON gives JavaScript as 150", "base": "lesson", "changes": [[["limit"], 150.0]], "key": null},
  {"name": "the lesson's limit lowered to 147, the characters of its last shard as shipped", "base": "lesson", "changes": [[["limit"], 147]], "key": null},
  {"name": "the lesson's limit lowered to 146, where its tickets ship in 6 shards", "base": "lesson", "changes": [[["limit"], 146]], "key": "shards"},
  {"name": "the lesson's limit raised to 151", "base": "lesson", "changes": [[["limit"], 151]], "key": null},
  {"name": "the lesson's limit raised to 152, where its second shard fits and its tickets pack in 4 shards", "base": "lesson", "changes": [[["limit"], 152], [["digests"], "@own@"]], "key": "shards"},
  {"name": "the hotel's limit lowered to 152", "base": "hotel", "changes": [[["limit"], 152]], "key": null},
  {"name": "the hotel's limit lowered to 151, where h5 is packed with h7, after h6", "base": "hotel", "changes": [[["limit"], 151], [["digests"], "@own@"]], "key": "between"},
  {"name": "the hotel's limit raised to 163", "base": "hotel", "changes": [[["limit"], 163]], "key": null},
  {"name": "the hotel's limit raised to 164, where its second shard fits and its messages pack in 4 shards", "base": "hotel", "changes": [[["limit"], 164], [["digests"], "@own@"]], "key": "shards"},
  {"name": "the game studio's limit lowered to 131, the characters of its last shard as shipped", "base": "game", "changes": [[["limit"], 131]], "key": null},
  {"name": "the game studio's limit lowered to 130, where its reports ship in 6 shards", "base": "game", "changes": [[["limit"], 130]], "key": "shards"},
  {"name": "the game studio's limit raised to 148", "base": "game", "changes": [[["limit"], 148]], "key": null},
  {"name": "the game studio's limit raised to 149, where its second shard fits and its reports pack in 4 shards", "base": "game", "changes": [[["limit"], 149], [["digests"], "@own@"]], "key": "shards"},
  {"name": "records that are not a list", "base": "lesson", "changes": [[["records"], {"t1": "Refund"}]], "key": "records"},
  {"name": "no records at all", "base": "lesson", "changes": [[["records"], []], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "a record that is a list", "base": "lesson", "changes": [[["records", 0], ["t1", "Refund for order 1182, please."]]], "key": "record"},
  {"name": "a record of null", "base": "lesson", "changes": [[["records", 4], null]], "key": "record"},
  {"name": "a record with a further field", "base": "lesson", "changes": [[["records", 0, "lang"], "en"]], "key": "record"},
  {"name": "a record whose text is named body", "base": "lesson", "changes": [[["records", 4, "body"], "Password reset link expired."], [["records", 4, "text"], "@gone@"]], "key": "record"},
  {"name": "a record without its text", "base": "lesson", "changes": [[["records", 0, "text"], "@gone@"]], "key": "record"},
  {"name": "a record without its id", "base": "lesson", "changes": [[["records", 8, "id"], "@gone@"]], "key": "record"},
  {"name": "an id of 20 letters and digits", "base": "lesson", "changes": [[["records", 0, "id"], "ticket0000000000001a"], [["digests"], "@own@"]], "key": null},
  {"name": "an id of 21 letters and digits", "base": "lesson", "changes": [[["records", 0, "id"], "ticket0000000000001ab"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id written in capitals", "base": "lesson", "changes": [[["records", 0, "id"], "T1"], [["digests"], "@own@"]], "key": null},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["records", 0, "id"], "a"], [["digests"], "@own@"]], "key": null},
  {"name": "an id with a space", "base": "lesson", "changes": [[["records", 0, "id"], "t 1"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["records", 0, "id"], "t-1"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["records", 0, "id"], 1], [["digests"], "@own@"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["records", 0, "id"], ""], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id with a letter beyond ASCII", "base": "lesson", "changes": [[["records", 0, "id"], "tü"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id that ends in a new line", "base": "lesson", "changes": [[["records", 0, "id"], "t1\n"], [["digests"], "@own@"]], "key": "id"},
  {"name": "the ids t1 and T1, which differ in case", "base": "lesson", "changes": [[["records", 1, "id"], "T1"], [["digests"], "@own@"]], "key": null},
  {"name": "two records with the id t1", "base": "lesson", "changes": [[["records", 1, "id"], "t1"], [["digests"], "@own@"]], "key": "id twice"},
  {"name": "the id of the last record taken by the first", "base": "game", "changes": [[["records", 8, "id"], "p1"], [["digests"], "@own@"]], "key": "id twice"},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["records", 4, "text"], 5]], "key": "text"},
  {"name": "a text of null", "base": "lesson", "changes": [[["records", 4, "text"], null]], "key": "text"},
  {"name": "a text with a lone surrogate", "base": "lesson", "changes": [[["records", 4, "text"], "Password reset \ud800link expired."]], "key": "text"},
  {"name": "a text with a low surrogate before a high one", "base": "lesson", "changes": [[["records", 8, "text"], "Thanks, all sorted now \udc4f\ud83d"]], "key": "text"},
  {"name": "a text with a new line, which the line writes as an escape", "base": "lesson", "changes": [[["records", 4, "text"], "Password reset\nlink expired."], [["digests"], "@own@"]], "key": null},
  {"name": "a text with a quote, a backslash and a tab", "base": "lesson", "changes": [[["records", 0, "text"], "Refund \"1182\"\\\tplease."], [["digests"], "@own@"]], "key": null},
  {"name": "a text with a character below the space", "base": "lesson", "changes": [[["records", 0, "text"], "Refund for order 1182\u0001 please."], [["digests"], "@own@"]], "key": null},
  {"name": "an empty text", "base": "lesson", "changes": [[["records", 0, "text"], ""], [["digests"], "@own@"]], "key": null},
  {"name": "digests that are not a list", "base": "lesson", "changes": [[["digests"], "d3b76028451d"]], "key": "digests"},
  {"name": "a digest in capitals", "base": "lesson", "changes": [[["digests", 2], "24F056260CC0F8D48DB23012A9FA621C48098218398B5E9B6893AAE62FF7C3B6"]], "key": "digests"},
  {"name": "a digest of 63 digits", "base": "lesson", "changes": [[["digests", 2], "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b"]], "key": "digests"},
  {"name": "a digest that is a number", "base": "lesson", "changes": [[["digests", 0], 7]], "key": "digests"},
  {"name": "a digest of the right form that is not the shard's, which the figure draws as it is carried", "base": "lesson", "changes": [[["digests", 2], "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b"]], "key": null},
  {"name": "four digests for five shards", "base": "lesson", "changes": [[["digests"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b"]]], "key": "checksums"},
  {"name": "six digests for five shards", "base": "lesson", "changes": [[["digests"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b", "43b4efeb1e920e7cb17154efacaed6bff50c1c9fbdea4627f607a4372b4240a2", "d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196"]]], "key": "checksums"},
  {"name": "no digests for five shards", "base": "game", "changes": [[["digests"], []]], "key": "checksums"},
  {"name": "no record too big, t6 cut down to fit", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; gave up."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "two records too big, t9 as long as t6", "base": "lesson", "changes": [[["records", 8, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "a tenth record, which makes a sixth shard as shipped", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}, {"id": "t10", "text": "Can I change my delivery address?"}]], [["digests"], "@own@"]], "key": "shards"},
  {"name": "eight records, the lesson's without t9", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}]], [["digests"], "@own@"]], "key": "shards"},
  {"name": "t5 cut down to fit after t3 and t4, so that the tickets ship in 4 shards", "base": "lesson", "changes": [[["records", 4, "text"], "Ok."], [["digests"], "@own@"]], "key": "shards"},
  {"name": "t5 written in Russian, so that t4 and t5 do not fit together and the tickets pack in 6 shards", "base": "lesson", "changes": [[["records", 4, "text"], "Ссылка для сброса пароля устарела."], [["digests"], "@own@"]], "key": "shards"},
  {"name": "a first shard as shipped of one line", "base": "lesson", "changes": [[["records", 0, "text"], "Refund for order 1182, please. I paid twice for it, see the attached receipt."], [["digests"], "@own@"]], "key": "first"},
  {"name": "a first shard as shipped of exactly the limit in bytes", "base": "lesson", "changes": [[["records", 1, "text"], "Où €€€ €€ €€€€€€€€ ? Dé€été deux fois "], [["digests"], "@own@"]], "key": null},
  {"name": "a first shard as shipped one byte over the limit, the lesson's without t9", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}]], [["records", 1, "text"], "Où €€€ €€ €€€€€€€€ ? Dé€€té deux fois "], [["digests"], "@own@"]], "key": "first"},
  {"name": "a second shard as shipped within the limit in bytes, t4 written in English and t5 in Russian", "base": "lesson", "changes": [[["records", 3, "text"], "Please refund order 3310, thanks."], [["records", 4, "text"], "Ссылка для сброса пароля устарела."], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a second shard as shipped one byte over the limit", "base": "lesson", "changes": [[["records", 2, "text"], "Ruckerstattung für Bestellung 2291, bitte."], [["digests"], "@own@"]], "key": null},
  {"name": "a third shard as shipped of two lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Link expired"}, {"id": "t5b", "text": "Ok."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a second shard over the limit by Chinese, with no kana", "base": "lesson", "changes": [[["records", 3, "text"], "请退款，谢谢。订单号是3310，已经付了两次。"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard over the limit by Korean, with no kana", "base": "hotel", "changes": [[["records", 3, "text"], "주차장이 있나요? 예약 번호는 5521이고 밤에 도착합니다."], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose Russian letters take 2 bytes each beside the Japanese, which still put it over", "base": "lesson", "changes": [[["records", 2, "text"], "Возврат денег за заказ 2291, пожалуйста."], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard with a Chinese ticket beside a Japanese one of 4 characters, whose hanzi are not counted as Japanese", "base": "lesson", "changes": [[["records", 2, "text"], "订单号2291被扣了两次钱，请尽快退款，并告诉我处理进度。Order 2291, charged twice."], [["records", 3, "text"], "返金して"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard with a Chinese ticket whose 44 further bytes outnumber the 36 of the Japanese one", "base": "lesson", "changes": [[["records", 2, "text"], "请退款，订单2291被扣了两次钱，请尽快处理，谢谢！"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose Russian letters have 33 further bytes, fewer than the 34 of its 17 Japanese characters", "base": "lesson", "changes": [[["records", 2, "text"], "Верните мне деньги за заказ, пожалуйста"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard whose Russian letters have 34 further bytes, as many as its 17 Japanese characters", "base": "lesson", "changes": [[["records", 2, "text"], "Верните мне деньги за заказы, пожалуйста"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose kana are halfwidth katakana", "base": "lesson", "changes": [[["records", 3, "text"], "ﾍﾝｷﾝｦｵﾈｶﾞｲｼﾏｽ｡ 3310ﾃﾞｽ｡"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard whose only Japanese is a prolonged sound mark, which is no kana", "base": "lesson", "changes": [[["records", 3, "text"], "返金ー一八二三四五。注文番号六3310七五。"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "the record too big in the third shard as shipped", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]]], "key": "big"},
  {"name": "a record too big whose 150 characters fit the limit, in 151 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Téace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at"]], "key": "big"},
  {"name": "a fourth shard as shipped of one line, t5, that is not the record too big", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t7", "text": "Où €€€ €€ €€€mande ? Débité deux fois pour la même chose, merci de vérifi"}, {"id": "t8", "text": "A"}, {"id": "t9", "text": "B"}]], [["digests"], "@own@"]], "key": "big"},
  {"name": "a record too big of kanji, whose 98 characters share the fourth shard as shipped with t7", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検"}, {"id": "t7", "text": "Wo ist meine Bestellung?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "big"},
  {"name": "the record too big with 151 characters, one more than the limit", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at "]], "key": null},
  {"name": "a last shard as shipped of one line, t5 written in Russian", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Ссылка для сброса пароля устарела."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}]], [["digests"], "@own@"]], "key": "last"},
  {"name": "the record too big within the third shard measured in bytes", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Link expired"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "?"}, {"id": "t8", "text": "カードが二回請求されました。返金して"}, {"id": "t9", "text": "注文をキャンセルしたいです。番号は5"}]], [["digests"], "@own@"]], "key": "between"},
  {"name": "a fourth shard measured in bytes of one line, t7 written in Russian", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "Где мой заказ номер 4412? Жду неделю."}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Ok."}]], [["digests"], "@own@"]], "key": "after"},
  {"name": "a first shard as shipped of three lines", "base": "lesson", "changes": [[["records"], [{"id": "t0", "text": "Hi."}, {"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a first shard as shipped of five lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Hi."}, {"id": "t2", "text": "Hey."}, {"id": "ta", "text": "Yo."}, {"id": "tb", "text": "Ok."}, {"id": "tc", "text": "Hm."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of four lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks 🙏"}, {"id": "t10", "text": "Done."}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of five lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde?"}, {"id": "t8", "text": "カード"}, {"id": "t9", "text": "Bye 🙏"}, {"id": "t10", "text": "Ok."}, {"id": "t11", "text": "Hi."}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of 184 bytes", "base": "lesson", "changes": [[["records", 8, "text"], "Téénks, all sorted now 🙏"], [["digests"], "@own@"]], "key": null},
  {"name": "a last shard as shipped of 185 bytes", "base": "lesson", "changes": [[["records", 8, "text"], "Téééks, all sorted now 🙏"], [["digests"], "@own@"]], "key": "layout"},
  {"name": "the record too big with 174 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect "]], "key": null},
  {"name": "the record too big with 175 bytes, whose block would slide in over its sizes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect t"]], "key": "slide"},
  {"name": "the record too big with 173 characters in 175 bytes, whose block would slide in over its sizes", "base": "lesson", "changes": [[["records", 5, "text"], "T€ace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect"]], "key": "slide"},
  {"name": "the record too big with 185 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect timed out a"]], "key": "layout"},
  {"name": "a second shard as shipped of 184 bytes", "base": "lesson", "changes": [[["records", 2, "text"], "Rü€€€€stattung für Bestellung 2291 und 2292, bitte prüfen Sie bei"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard as shipped of 185 bytes", "base": "lesson", "changes": [[["records", 2, "text"], "Rü€€€€étattung für Bestellung 2291 und 2292, bitte prüfen Sie bei"], [["digests"], "@own@"]], "key": "layout"},
  {"name": "a second shard that its 17 Japanese characters put over, at the limit without them", "base": "lesson", "changes": [[["records", 2, "text"], "Rückerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträg"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard one byte over the limit even without its Japanese", "base": "lesson", "changes": [[["records", 2, "text"], "Rüékerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträg"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard as shipped of one line, t3 long enough that t4 does not fit after it", "base": "lesson", "changes": [[["records", 2, "text"], "Rückerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträge no"], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a second shard as shipped of three lines, t5 cut down to fit after t3 and t4", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Ok."}, {"id": "t5b", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a limit of 173, the most there is, with the shards as shipped and the record too big at the edges of the figure", "base": "lesson", "changes": [[["limit"], 173], [["records", 0, "text"], "Please check the refund for order 1182 and tell me when it wil"], [["records", 1, "text"], "Please check the refund for order 1182 and tell me when it wi"], [["records", 2, "text"], "Péease check the refund for order 1182 and tell me when it will arrive in m"], [["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect "], [["records", 6, "text"], "Please check the refund for or"], [["records", 7, "text"], "Please check the refund for order 1182 a"], [["records", 8, "text"], "Péease check the refund for "], [["digests"], "@own@"]], "key": null},
  {"name": "a second record too big by its bytes alone, h9 written in Greek within the limit in characters", "base": "hotel", "changes": [[["records", 8, "text"], "Ευχαριστούμε πολύ για τη διαμονή, θα έρθουμε ξανά το επόμενο καλοκαίρι με τα παιδιά μας."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "the hotel's channel log with a euro sign, 165 characters in 167 bytes", "base": "hotel", "changes": [[["records", 5, "text"], "Channel sync: r€te plan BAR-FLEX failed to update for 14 nights; retried at 02:00, 02:15 and 02:30; inventory left unchanged; see job 77310."]], "key": null},
];
const BASES = { lesson: data, hotel: ALTERNATES[0], game: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else if (value === OWN) holder[path.at(-1)] = digestsOf(built);
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without its digests": "the input holds exactly limit, records and digests",
  "an input with a further field": "the input holds exactly limit, records and digests",
  "an input whose digests are named checksums": "the input holds exactly limit, records and digests",
  "an input that is a list": "the input holds exactly limit, records and digests",
  "an input of null": "the input holds exactly limit, records and digests",
  "a limit of 0": "the limit is 0: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of 184": "the limit is 184: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of 174, one more than the figure takes": "the limit is 174: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of 150.5": "the limit is 150.5: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit written as a text": "the limit is \"150\": a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of true": "the limit is true: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of null": "the limit is null: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit of minus 150": "the limit is -150: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "a limit written with 400 digits": "the limit is null: a whole number of bytes from 1 to 173, as the record too big has more characters than the limit and at most 174 bytes, so that its block stays clear of its sizes as it slides in",
  "the lesson's limit lowered to 146, where its tickets ship in 6 shards": "there are 6 shards as shipped and 5 measured in bytes: 5 of each, as the steps play five of each",
  "the lesson's limit raised to 152, where its second shard fits and its tickets pack in 4 shards": "there are 5 shards as shipped and 4 measured in bytes: 5 of each, as the steps play five of each",
  "the hotel's limit lowered to 151, where h5 is packed with h7, after h6": "the record too big, h6, is record 6, where the third shard measured in bytes ends at record 4 and the fourth starts at record 5: between them, as its step comes between theirs",
  "the hotel's limit raised to 164, where its second shard fits and its messages pack in 4 shards": "there are 5 shards as shipped and 4 measured in bytes: 5 of each, as the steps play five of each",
  "the game studio's limit lowered to 130, where its reports ship in 6 shards": "there are 6 shards as shipped and 5 measured in bytes: 5 of each, as the steps play five of each",
  "the game studio's limit raised to 149, where its second shard fits and its reports pack in 4 shards": "there are 5 shards as shipped and 4 measured in bytes: 5 of each, as the steps play five of each",
  "records that are not a list": "the records are {\"t1\":\"Refund\"}: a list",
  "no records at all": "no record is too big for a shard: exactly one, as the figure has one row for a record that goes into no shard, and the steps tell of one",
  "a record that is a list": "record 1 is [\"t1\",\"Refund for order 1182, please.\"]: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "a record of null": "record 5 is null: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "a record with a further field": "record 1 is {\"id\":\"t1\",\"text\":\"Refund for order 1182, please.\",\"lang\":\"en\"}: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "a record whose text is named body": "record 5 is {\"id\":\"t5\",\"body\":\"Password reset link expired.\"}: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "a record without its text": "record 1 is {\"id\":\"t1\"}: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "a record without its id": "record 9 is {\"text\":\"Thanks, all sorted now 🙏\"}: a record of exactly an id and a text, as the lesson's tickets are, so that every line is written as Python writes it",
  "an id of 21 letters and digits": "the id of record 1 is \"ticket0000000000001ab\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an id with a space": "the id of record 1 is \"t 1\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an id with a hyphen": "the id of record 1 is \"t-1\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an id that is a number": "the id of record 1 is 1: 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an empty id": "the id of record 1 is \"\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an id with a letter beyond ASCII": "the id of record 1 is \"tü\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "an id that ends in a new line": "the id of record 1 is \"t1\\n\": 1 to 20 letters and digits, as each id is written on its block, and a label of 21 characters, 132.3 px, would be wider than the block of a line with an empty text, 132 px",
  "two records with the id t1": "record 2 has the id t1 of record 1: no id twice, as every line is found by its id",
  "the id of the last record taken by the first": "record 9 has the id p1 of record 1: no id twice, as every line is found by its id",
  "a text that is a number": "the text of record 5 is 5: a text",
  "a text of null": "the text of record 5 is null: a text",
  "a text with a lone surrogate": "the text of record 5 holds a lone surrogate at character 16: none, as Python cannot encode one in UTF-8",
  "a text with a low surrogate before a high one": "the text of record 9 holds a lone surrogate at character 24: none, as Python cannot encode one in UTF-8",
  "digests that are not a list": "the digests are \"d3b76028451d\": a list",
  "a digest in capitals": "digest 3 is \"24F056260CC0F8D48DB23012A9FA621C48098218398B5E9B6893AAE62FF7C3B6\": a SHA-256 checksum, 64 lowercase hexadecimal digits as hexdigest writes it",
  "a digest of 63 digits": "digest 3 is \"24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b\": a SHA-256 checksum, 64 lowercase hexadecimal digits as hexdigest writes it",
  "a digest that is a number": "digest 1 is 7: a SHA-256 checksum, 64 lowercase hexadecimal digits as hexdigest writes it",
  "four digests for five shards": "there are 4 digests for 5 shards measured in bytes: one for each, as the practice's manifest gives every shard its checksum",
  "six digests for five shards": "there are 6 digests for 5 shards measured in bytes: one for each, as the practice's manifest gives every shard its checksum",
  "no digests for five shards": "there are 0 digests for 5 shards measured in bytes: one for each, as the practice's manifest gives every shard its checksum",
  "no record too big, t6 cut down to fit": "no record is too big for a shard: exactly one, as the figure has one row for a record that goes into no shard, and the steps tell of one",
  "two records too big, t9 as long as t6": "the records t6 and t9 are too big for a shard: exactly one, as the figure has one row for a record that goes into no shard, and the steps tell of one",
  "a tenth record, which makes a sixth shard as shipped": "there are 6 shards as shipped and 5 measured in bytes: 5 of each, as the steps play five of each",
  "eight records, the lesson's without t9": "there are 5 shards as shipped and 4 measured in bytes: 5 of each, as the steps play five of each",
  "t5 cut down to fit after t3 and t4, so that the tickets ship in 4 shards": "there are 4 shards as shipped and 5 measured in bytes: 5 of each, as the steps play five of each",
  "t5 written in Russian, so that t4 and t5 do not fit together and the tickets pack in 6 shards": "there are 5 shards as shipped and 6 measured in bytes: 5 of each, as the steps play five of each",
  "a first shard as shipped of one line": "the first shard as shipped is one line, t1: two or more, as the step names the lines that are added while the characters fit",
  "a first shard as shipped one byte over the limit, the lesson's without t9": "the first shard as shipped has 151 bytes, over the limit of 150: within it, as the next step says of the second shard, and not of the first, that it is over the limit",
  "a second shard as shipped within the limit in bytes, t4 written in English and t5 in Russian": "the second shard as shipped has 127 bytes, within the limit of 150: over it, as the step says",
  "a third shard as shipped of two lines": "the third shard as shipped has 2 lines: it would not be measured when the next shard comes in, 1.1 s into the step",
  "a second shard over the limit by Chinese, with no kana": "the second shard as shipped holds no kana: Japanese, as the step says a Japanese character is 3 bytes",
  "a second shard over the limit by Korean, with no kana": "the second shard as shipped holds no kana: Japanese, as the step says a Japanese character is 3 bytes",
  "a second shard with a Chinese ticket beside a Japanese one of 4 characters, whose hanzi are not counted as Japanese": "without the 2 further bytes of each of its 4 Japanese characters the second shard as shipped would have 159 bytes, still over the limit of 150: within it, as the step says the Japanese characters are what put it over",
  "a second shard with a Chinese ticket whose 44 further bytes outnumber the 36 of the Japanese one": "the other characters of the second shard as shipped have 44 further bytes, and its 18 Japanese characters 36: fewer, as the step says the Japanese characters are what put it over",
  "a second shard whose Russian letters have 34 further bytes, as many as its 17 Japanese characters": "the other characters of the second shard as shipped have 34 further bytes, and its 17 Japanese characters 34: fewer, as the step says the Japanese characters are what put it over",
  "a second shard whose only Japanese is a prolonged sound mark, which is no kana": "the second shard as shipped holds no kana: Japanese, as the step says a Japanese character is 3 bytes",
  "the record too big in the third shard as shipped": "the fourth shard as shipped is t5 and t7: the record too big, t6, by itself, as the step says it gets a shard of its own",
  "a record too big whose 150 characters fit the limit, in 151 bytes": "the record too big, t6, has 150 characters, within the limit of 150: more, as the step says it gets a shard as shipped although its characters do not fit",
  "a fourth shard as shipped of one line, t5, that is not the record too big": "the fourth shard as shipped is t5: the record too big, t6, by itself, as the step says it gets a shard of its own",
  "a record too big of kanji, whose 98 characters share the fourth shard as shipped with t7": "the fourth shard as shipped is t6 and t7: the record too big, t6, by itself, as the step says it gets a shard of its own",
  "a last shard as shipped of one line, t5 written in Russian": "the last shard as shipped is one line, t7: two or more, as the step says what its lines count as",
  "the record too big within the third shard measured in bytes": "the record too big, t6, is record 6, where the third shard measured in bytes ends at record 7 and the fourth starts at record 8: between them, as its step comes between theirs",
  "a fourth shard measured in bytes of one line, t7 written in Russian": "the fourth shard measured in bytes is one line, t7: two or more, as the step says the next line would not fit after them",
  "a first shard as shipped of three lines": "the first shard measured in bytes has 3 lines: it would not be measured when the next shard comes in, 1.6 s into the step",
  "a first shard as shipped of five lines": "the first shard as shipped has 5 lines: it would still be coming in when its step ends, 4.4 s in",
  "a last shard as shipped of four lines": "the last shard as shipped has 4 lines: it would not be measured when the shards over the limit are counted, 3.8 s into its step",
  "a last shard as shipped of five lines": "the fifth shard as shipped has 5 lines: it would still be coming in when its step ends, 4.6 s in",
  "a last shard as shipped of 185 bytes": "the fifth shard as shipped has 185 bytes: at most 184, as its row would end at 651 px, within 12 px of its sizes, written at 660",
  "the record too big with 175 bytes, whose block would slide in over its sizes": "the record too big, t6, has 175 bytes: at most 174, as its block slides in from 40 px to the right of its place while its sizes are written at 660 px, and would reach them at 661 px",
  "the record too big with 173 characters in 175 bytes, whose block would slide in over its sizes": "the record too big, t6, has 175 bytes: at most 174, as its block slides in from 40 px to the right of its place while its sizes are written at 660 px, and would reach them at 661 px",
  "the record too big with 185 bytes": "the fourth shard as shipped has 185 bytes: at most 184, as its row would end at 651 px, within 12 px of its sizes, written at 660",
  "a second shard as shipped of 185 bytes": "the second shard as shipped has 185 bytes: at most 184, as its row would end at 651 px, within 12 px of its sizes, written at 660",
  "a second shard one byte over the limit even without its Japanese": "without the 2 further bytes of each of its 17 Japanese characters the second shard as shipped would have 151 bytes, still over the limit of 150: within it, as the step says the Japanese characters are what put it over",
  "a second shard as shipped of one line, t3 long enough that t4 does not fit after it": "the second shard as shipped has one line: two, as the step says both go in",
  "a second shard as shipped of three lines, t5 cut down to fit after t3 and t4": "the second shard as shipped has 3 lines: two, as the step says both go in",
  "a second record too big by its bytes alone, h9 written in Greek within the limit in characters": "the records h6 and h9 are too big for a shard: exactly one, as the figure has one row for a record that goes into no shard, and the steps tell of one",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['limit', /^the limit is /],
  ['records', /^the records are /],
  ['record', /^record \d+ is /],
  ['id', /^the id of record \d+ is /],
  ['id twice', /^record \d+ has the id /],
  ['text', /^the text of record \d+ (is |holds a lone surrogate )/],
  ['digests', /^(the digests are |digest \d+ is )/],
  ['toobig', /^(the records .+ are|no record is) too big for a shard: exactly one/],
  ['shards', /^there are \d+ shards as shipped and \d+ measured in bytes: /],
  ['first', /^the first shard as shipped (is one line, |has \d+ bytes, over the limit )/],
  ['hidden', /^the second shard as shipped has (.+: two, as the step says both go in|\d+ bytes, within the limit )/],
  ['japanese', /^(the second shard as shipped holds no kana|without the 2 further bytes of each of its \d+ Japanese characters|the other characters of the second shard as shipped have )/],
  ['big', /^(the fourth shard as shipped is .+: the record too big|the record too big, \S+, has \d+ characters, within)/],
  ['last', /^the last shard as shipped is one line, /],
  ['between', /^the record too big, \S+, is record \d+, where /],
  ['after', /^the fourth shard measured in bytes is one line, /],
  ['checksums', /^there are \d+ digests for \d+ shards /],
  ['timing', /^the \S+ shard (as shipped|measured in bytes) has (one line|\d+ lines): it would (still be coming in|not be measured) /],
  ['layout', /^the \S+ shard as shipped has \d+ bytes: at most /],
  ['slide', /^the record too big, \S+, has \d+ bytes: at most /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these records cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [115, 115]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Records drawn at an edge are traced as they are worked out here, their captions' claims hold and say what those
    // come to, they finish on the texts that gives, and they keep every text on the canvas and apart.
    traceHolds(built, input, name);
    if (!name.startsWith('a digest of the right form')) assert.deepEqual(input.digests, worked(input).digests, `${name}: the checksums of its shards`);
    claimsHold(input, built, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the records come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, stepEnds(replay));
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 31, 'Thirty-one inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // A row of 184 bytes ends at 648 px, 12 px before the sizes at 660. The record too big slides in from 40 px to the
  // right of its place while its sizes are written: with 174 bytes its block reaches 658 px, and with 175 it would reach
  // 661 px, over them; and as it has more characters than the limit, the limit is at most 173. A label of 20
  // characters, 126 px, fits in the block of a line with an empty text and that id, 129 px; one of 21 characters,
  // 132.3 px, would not fit in its 132 px.
  assert.ok(X0 + MOST_BYTES * SCALE === 648 && TEXT_X - 648 === 12);
  assert.ok(X0 + SLIDE + MOST_BIG * SCALE === 658 && X0 + SLIDE + (MOST_BIG + 1) * SCALE === 661 && TEXT_X === 660 && MOST_LIMIT === MOST_BIG - 1);
  assert.ok(within(MOST_ID * 0.6 * 10.5, 126) && (23 + MOST_ID) * SCALE === 129 && within((MOST_ID + 1) * 0.6 * 10.5, 132.3) && (23 + MOST_ID + 1) * SCALE === 132);
  assert.equal(lineText({ id: 'x'.repeat(MOST_ID), text: '' }).length, 23 + MOST_ID, 'a line of an empty text is 23 characters besides its id, its newline among them');
  for (const name of ["the lesson's tickets", "the hotel's messages", "the game studio's reports", 'a limit written as 150.0, which JSON gives JavaScript as 150',
    "the lesson's limit lowered to 147, the characters of its last shard as shipped", "the lesson's limit raised to 151", "the hotel's limit lowered to 152",
    "the hotel's limit raised to 163", "the game studio's limit lowered to 131, the characters of its last shard as shipped", "the game studio's limit raised to 148",
    'an id of 20 letters and digits', 'the ids t1 and T1, which differ in case', 'a text with a new line, which the line writes as an escape', 'an empty text',
    "a digest of the right form that is not the shard's, which the figure draws as it is carried", 'a first shard as shipped of exactly the limit in bytes',
    'a second shard as shipped one byte over the limit', 'the record too big with 151 characters, one more than the limit',
    'a second shard whose Russian letters take 2 bytes each beside the Japanese, which still put it over', 'a second shard whose kana are halfwidth katakana',
    'a second shard whose Russian letters have 33 further bytes, fewer than the 34 of its 17 Japanese characters',
    'a second shard that its 17 Japanese characters put over, at the limit without them', 'a last shard as shipped of 184 bytes', 'the record too big with 174 bytes',
    'a second shard as shipped of 184 bytes', 'a limit of 173, the most there is, with the shards as shipped and the record too big at the edges of the figure',
    "the hotel's channel log with a euro sign, 165 characters in 167 bytes"]) {
    assert.ok(drawn.includes(name), name);
  }
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is ids, of 20 characters at the most, and numbers: the limit of
  // at most 173, sizes of at most 184, and in the step measured in bytes a sum of two lines of at most 173 bytes each.
  // The steps name at most three lines of a shard, as the last shard as shipped has three at the most, and the second
  // and the fourth measured in bytes two. A trace with every id of 20 characters and every number of three digits has
  // its captions read at no more than 47.83 characters a second, the third step's the fastest, and no input drawn has a
  // caption longer than it: the pace refuses nothing the other limits let through.
  const widest = structuredClone(lessonReplay.trace);
  const long = (id) => id.padEnd(MOST_ID, 'x');
  widest.limit = MOST_LIMIT;
  for (const line of widest.lines) Object.assign(line, { id: long(line.id), chars: MOST_BYTES, bytes: MOST_BYTES });
  for (const shard of [...widest.shipped, ...widest.packed]) Object.assign(shard, { ids: shard.ids.map(long), chars: MOST_BYTES, bytes: MOST_BYTES });
  widest.tooBig = widest.tooBig.map(long);
  const wide = buildTimeline(widest).beats;
  const paces = Object.fromEntries(wide.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  assert.equal(Object.keys(paces).sort((a, b) => paces[a] - paces[b]).at(-1), 'shippedRest');
  assert.ok(within(paces.shippedRest, 47.83, 0.005) && paces.shippedRest < PACE, `${paces.shippedRest.toFixed(2)} characters a second`);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    assert.ok(replay.trace.shipped[4].ids.length <= 3 && replay.trace.packed[3].ids.length === 2, `${replay.label}: the steps name at most three lines of a shard`);
    replay.timeline.beats.forEach((beat, index) => assert.ok(beat.caption.length <= wide[index].caption.length, `${replay.label}, ${beat.kind}`));
  }
});
