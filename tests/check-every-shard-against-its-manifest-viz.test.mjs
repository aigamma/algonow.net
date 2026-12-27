// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { buildTrace, buildTimeline, sceneAt, drawScene, sha256, write, manifestOf, copied, read, check, compared, verdict, slots, several, all, X_NOTE, GRID, STEPS, TEXT, W, H }
  from '../scenarios/check-every-shard-against-its-manifest/visuals/shardManifestModel.js';

const from = (relative) => new URL(`../scenarios/check-every-shard-against-its-manifest/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('shards.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const RECORDS = expected.records, MANIFEST = expected.manifest, ARRIVED = expected.arrived;
const NAMES = ['shard-000', 'shard-000-again', 'shard-001', 'shard-002', 'shard-003'];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The column of a name begins at 150 + 148 times its place among the five
// names. The shards of the source stand at 90 and the files that arrived at 170. A whole record is a box of 42 by
// 16 with its name in the middle, 46 apart; what stands after the last line break is a box of 21 with no name.
const xOf = (name) => 150 + NAMES.indexOf(name) * 148;
const TOP = { source: 90, arrived: 170 };
// The boxes of one shard as they must be drawn, with a color for each box.
function wantedBoxes(name, text, row, colorOf) {
  const lines = text.split('\n'), out = { boxes: [], names: [] };
  lines.forEach((line, place) => {
    const whole = place < lines.length - 1;
    if (!whole && line === '') return;
    out.boxes.push([xOf(name) + place * 46, TOP[row], whole ? 42 : 21, 16, colorOf(line, whole)]);
    if (whole) out.names.push([line.split(' ')[0], xOf(name) + place * 46 + 21, TOP[row] + 12, INK]);
  });
  return out;
}
const boxesOf = (picture, name, row) => ({ boxes: picture.rects.filter((rect) => rect.y === TOP[row] && rect.x >= xOf(name) && rect.x < xOf(name) + 148).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]),
  names: picture.written.filter((entry) => entry.y === TOP[row] + 12 && entry.align === 'center' && entry.x >= xOf(name) && entry.x < xOf(name) + 148).map((entry) => [entry.text, entry.x, entry.y, entry.color]) });
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const digest = (text) => crypto.createHash('sha256').update(text, 'latin1').digest('hex');
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([Object.keys(trace.manifest), Object.keys(trace.arrived).sort(), trace.shipped.records.length, [trace.shipped.twice, trace.shipped.changed, trace.shipped.missing], trace.rule.problems, trace.good, trace.practice.shipped.night.hashed, trace.practice.answer.night,
    trace.manifest['shard-002'].sha256.slice(0, 12), slots(trace)],
    [['shard-000', 'shard-001', 'shard-002', 'shard-003'], ['shard-000', 'shard-000-again', 'shard-001', 'shard-002'], 10, [3, 1, 5], ['shard-001: the right size, and another hash', 'shard-002: 15 bytes where the manifest has 30', 'shard-003: missing', 'shard-000-again: not in the manifest'],
      { problems: [], records: 12 }, ['shard-000', 'shard-001'], { problems: ['shard-002: 15 bytes where the manifest has 30', 'shard-003: missing', 'shard-000-again: not in the manifest'], hashed: [] }, 'df60db1d4d67', NAMES]);
  // The hash of the port against the hash of Node, on seeded texts of every length up to three blocks and on the
  // shards themselves.
  const next = seeded(1361);
  for (let length = 0; length <= 200; length += 1) {
    const text = Array.from({ length }, () => 'abcdefghij \n0123456789'[Math.floor(next() * 22)]).join('');
    assert.equal(sha256(text), digest(text), `a text of ${length} characters`);
  }
  for (const [name, entry] of Object.entries(MANIFEST)) assert.equal(entry.sha256, digest(write(RECORDS, 3)[name]), name);
  assert.deepEqual([sha256(''), sha256('abc')], ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad']);
  // The parts of the port, on seeded records: read gives back what write wrote, the manifest adds up, the check
  // refuses exactly the copies that are not the source, and the two orders of checking agree on whether a copy passes.
  for (let round = 0; round < 200; round += 1) {
    const records = Array.from({ length: Math.floor(next() * 30) }, (unused, place) => `k${String(place).padStart(2, '0')} ${'ab'[Math.floor(next() * 2)]}${'cd'[Math.floor(next() * 2)]}${next() < 0.5 ? ' and more' : ''}`);
    const perShard = 1 + Math.floor(next() * 7), shards = write(records, perShard), manifest = manifestOf(shards), names = Object.keys(shards);
    assert.deepEqual([read(shards), Object.values(manifest).reduce((sum, entry) => sum + entry.records, 0), names.length, check(manifest, shards), compared(read(shards), records)], [records, records.length, Math.ceil(records.length / perShard), [], [0, 0, 0]], `round ${round}`);
    if (!names.length) continue;
    const arrived = { ...shards }, name = names[Math.floor(next() * names.length)], kind = Math.floor(next() * 5);
    if (kind === 0) delete arrived[name];
    if (kind === 1) arrived[`${name}-again`] = shards[name];
    if (kind === 2) arrived[name] = shards[name].slice(0, Math.floor(next() * shards[name].length));
    if (kind === 3) arrived[name] = shards[name].replace('k', 'j');
    if (kind === 4) arrived[name] = `${shards[name]}k99 ab\n`;
    const hashed = [], cheap = check(manifest, arrived, hashed, true), plain = check(manifest, arrived);
    assert.deepEqual([plain.length > 0, cheap.length > 0, kind === 3 ? [plain, cheap, hashed] : hashed], [true, true, kind === 3 ? [[`${name}: the right size, and another hash`], [`${name}: the right size, and another hash`], names] : []], `round ${round}, kind ${kind}`);
    assert.deepEqual(slots({ manifest, arrived }).map((one) => verdict(manifest, arrived, one)).filter((state) => state !== 'ok').length, plain.length, `a verdict for every problem, round ${round}`);
  }
  assert.deepEqual([write([], 3), write(['a'], 3), write(['a', 'b', 'c', 'd'], 3), Object.keys(write(Array.from({ length: 12 }, (unused, place) => `r${place}`), 1)).slice(9, 12), read({ b: 'x\n', a: 'y\nz\n' }), read({ a: 'x\ny' }), compared(['t01 a', 't01 a', 't02 x'], ['t01 a', 't02 b', 't03 c']),
    verdict(MANIFEST, ARRIVED, 'shard-000'), NAMES.map((name) => verdict(MANIFEST, ARRIVED, name)), several(1, 'problem', 'problems'), several(0, 'hash', 'hashes'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), copied({}), Object.keys(copied({ 'shard-000': 'x\n' }))],
    [{}, { 'shard-000': 'a\n' }, { 'shard-000': 'a\nb\nc\n', 'shard-001': 'd\n' }, ['shard-009', 'shard-010', 'shard-011'], ['y', 'z', 'x'], ['x'], [1, 1, 1], 'ok', ['ok', 'extra', 'hash', 'size', 'missing'], '1 problem', '0 hashes', 'a', 'a and b', 'a, b, and c', {}, ['shard-000', 'shard-000-again']]);
  // Other inputs, on which the words fall another way.
  const six = other({ records: data.records.slice(0, 6) }), nobyte = other({ records: data.records.map((record) => record.replace('t05 billing', 't05 account')) }), three = other({ records: data.records.slice(0, 3) }), none = other({ records: [] });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([six.traced.rule.problems, six.words.includes('here 6 records in 2 shards'), six.words.includes('3 files arrive: shard-000, shard-000-again, and shard-001.'), six.words.includes('It reads 9 records. Of the 6 of the source, 3 are read twice, 1 is changed, and 0 are missing.'),
    six.words.includes('Here shard-000-again is not in the manifest.'), six.words.includes('Every shard that is there has the size that the manifest gives.'), six.words.includes('2 problems are named, and no record is read.'), results(end(six)).map((entry) => entry.text),
    onLine(end(six), 210)],
    [['shard-001: the right size, and another hash', 'shard-000-again: not in the manifest'], true, true, true, true, true, true, ['as shipped: 9 records are read, and of the 6 of the source 3 are read twice, 1 is changed, and 0 are missing', 'with the rule: 2 problems are named, and no record is read',
      'practice: 1 problem from the names and sizes, and 0 hashes computed where there were 2'], [['as written', 150, GREEN], ['not in the manifest', 298, RED], ['another hash', 446, RED]]],
    'with two shards nothing is missing and nothing is cut, and the words say so');
  assert.deepEqual([nobyte.traced.shipped.changed, nobyte.words.includes('3 are read twice, 0 are changed, and 5 are missing'), nobyte.words.includes('Then the hash, which reads every byte. No shard of the right size has another hash. 3 problems are named, and no record is read.'), onLine(end(nobyte), 210)[2],
    end(nobyte).rects.filter((rect) => rect.y === 170 && rect.color === RED).map((rect) => [rect.x, rect.w]), three.words.includes('2 files arrive: shard-000 and shard-000-again.'), three.words.includes('1 problem is named, and no record is read.'),
    three.words.includes('computed where the practice file as shipped computes 1.'), none.words.includes('Here no file arrives, because none was written.'), none.words.includes('Here there is no record to read.'),
    none.words.includes('Every name of the manifest is there, and no other.'), none.words.includes('Nothing is wrong, and the records are read.'), results(end(none))[1].text, end(none).written.filter((entry) => entry.x === 28 && entry.y < 200 && entry.y > 60)],
    [0, true, true, ['as written', 446, GREEN], [[594 + 46, 21]], true, true, true, true, true, true, true, 'with the rule: nothing is wrong, and the records are read', []],
    'without the changed byte no record box is red but the cut one; with one shard the only problem is its second copy; with no record nothing is drawn and nothing is said to go wrong');
  for (const some of [six, nobyte, three, none]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual(data, { per_shard: 3, records: RECORDS }, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'copy', 'shipped', 'names', 'sizes', 'hashes', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Every night a job writes Orbit's training set as shards: here 12 records in 4 shards. With the rule it also writes a manifest: the size and the SHA-256 of every shard.",
    'that night the copy goes wrong. 4 files arrive: shard-000, shard-000-again, shard-001, and shard-002.', 'It reads 10 records. Of the 12 of the source, 3 are read twice, 1 is changed, and 5 are missing. Nothing says so.',
    'Here shard-003 is missing, and shard-000-again is not in the manifest.', 'Here shard-002 has 15 bytes where the manifest has 30.', 'Here shard-001 has the right size and another hash: a byte has changed. 4 problems are named, and no record is read.',
    'That night, 0 hashes are computed where the practice file as shipped computes 2.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['the source wrote 4 shards with 12 records, and a manifest\n  shard-002: 30 bytes, 3 records, sha256 df60db1d4d67...\n4 files arrived: shard-000, shard-000-again, shard-001, shard-002',
    'as shipped: 10 records are read, and nothing is said\n  of the 12 records of the source, 3 are read twice, 1 is changed, and 5 are missing',
    'with the rule: no record is read\n  shard-001: the right size, and another hash\n  shard-002: 15 bytes where the manifest has 30\n  shard-003: missing\n  shard-000-again: not in the manifest\nafter a copy that went well: 12 records are read\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'the copy of that night: 3 problems, and no hash was computed\n  shard-002: 15 bytes where the manifest has 30\n  shard-003: missing\n  shard-000-again: not in the manifest\na copy with one changed byte: 1 problem, after 4 hashes\n  shard-001: the right size, and another hash\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the source has four shards of three records with a line of the manifest each, and four files arrive', () => {
  const half = beatOf('start').start + 0.3 + 0.6;
  assert.deepEqual([scene(half).source, boxesOf(drawn(half), 'shard-001', 'source'), boxesOf(drawn(half), 'shard-002', 'source'), onLine(drawn(half), 102), onLine(drawn(half), 82), onLine(drawn(half), 122), boxesOf(drawn(0.2), 'shard-000', 'source')],
    [2, wantedBoxes('shard-001', write(RECORDS, 3)['shard-001'], 'source', () => TRACK), { boxes: [], names: [] }, [['the source', 28, INK]], [['shard-000', 150, DIM], ['shard-001', 446, DIM]], [], { boxes: [], names: [] }], 'the shards of the source come one after another');
  const start = drawn(endOf('start'));
  for (const name of Object.keys(MANIFEST)) assert.deepEqual(boxesOf(start, name, 'source'), wantedBoxes(name, write(RECORDS, 3)[name], 'source', () => TRACK), name);
  assert.deepEqual([onLine(start, 82), onLine(start, 122), boxesOf(start, 'shard-000', 'source').names, boxesOf(start, 'shard-000-again', 'source'), onLine(start, 182), boxesOf(start, 'shard-000', 'arrived')],
    [[['shard-000', 150, DIM], ['shard-001', 446, DIM], ['shard-002', 594, DIM], ['shard-003', 742, DIM]], Object.entries(MANIFEST).map(([name, entry]) => [`${entry.bytes} bytes ${entry.sha256.slice(0, 6)}`, xOf(name), DIM]),
      [['t01', 171, 102, INK], ['t02', 217, 102, INK], ['t03', 263, 102, INK]], { boxes: [], names: [] }, [], { boxes: [], names: [] }], 'each shard has its name over it and its line of the manifest under it; the column between the first two is kept for a file that the source did not write');
  const some = beatOf('copy').start + 0.4 + 0.9;
  assert.deepEqual([scene(some).arrived, onLine(drawn(some), 162), onLine(drawn(some), 182)], [2, [['shard-000', 150, DIM], ['shard-000-again', 298, DIM]], [['what arrived', 28, INK]]]);
  const copy = drawn(endOf('copy'));
  for (const name of Object.keys(ARRIVED)) assert.deepEqual(boxesOf(copy, name, 'arrived'), wantedBoxes(name, ARRIVED[name], 'arrived', (line, whole) => (whole ? TRACK : DIM)), name);
  assert.deepEqual([onLine(copy, 162), boxesOf(copy, 'shard-002', 'arrived').boxes, boxesOf(copy, 'shard-002', 'arrived').names, boxesOf(copy, 'shard-003', 'arrived'), boxesOf(copy, 'shard-001', 'arrived').names[1], onLine(copy, 210), copy.rects.filter((rect) => rect.y === 189)],
    [[['shard-000', 150, DIM], ['shard-000-again', 298, DIM], ['shard-001', 446, DIM], ['shard-002', 594, DIM]], [[594, 170, 42, 16, TRACK], [640, 170, 21, 16, DIM]], [['t07', 615, 182, INK]], { boxes: [], names: [] }, ['t05', 513, 182, INK], [], []],
    'four files: the first shard, its second copy, the second shard, and the third with one whole record and a narrow box for the piece of the next; nothing has been checked yet, and no box is red');
  assert.deepEqual([GRID, xOf('shard-003') + 2 * 46 + 42 < W, 2 * 46 + 42 < 148, 19 * 6.3 * 1.1 < 148, 28 + 12 * 6.3 * 1.1 < 150, 90 + 32 + 20 < 170 - 8 - 10], [{ left: 150, pitch: 148, box: 42, gap: 4, high: 16, source: 90, arrived: 170 }, true, true, true, true, true]);
});

test('the loader that shipped reads ten records and says nothing', () => {
  const some = beatOf('shipped').start + 0.4 + 0.9;
  assert.deepEqual([scene(some).read, drawn(some).rects.filter((rect) => rect.y === 189).map((rect) => [rect.x, rect.w, rect.h, rect.color]), results(drawn(some)).length], [5, [[150, 3 * 46 - 4, 2, INK], [298, 2 * 46 - 4, 2, INK]], 0],
    'a line runs under the records as they are read, file after file in the order of the names');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([shipped.rects.filter((rect) => rect.y === 189).map((rect) => [rect.x, rect.w, rect.h, rect.color]), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.8)).length, onLine(shipped, 210),
    expected.shipped.records.length, boxesOf(shipped, 'shard-002', 'arrived').boxes[1]],
    [[[150, 134, 2, INK], [298, 134, 2, INK], [446, 134, 2, INK], [594, 42, 2, INK]], [['as shipped: 10 records are read, and of the 12 of the source 3 are read twice, 1 is changed, and 5 are missing', RED]], 0, [], 10, [640, 170, 21, 16, DIM]],
    'three, three, three, and one: ten records, the changed one among them, and the piece of a record is passed over');
});

test('the check takes three steps, the names, the sizes, and the hashes, and writes under every file what it finds', () => {
  const names = drawn(endOf('names'));
  assert.deepEqual([onLine(names, 210), onLine(names, 162).slice(-1), onLine(names, 262), onLine(names, 280), boxesOf(names, 'shard-002', 'arrived').boxes[1][4], boxesOf(names, 'shard-001', 'arrived').boxes.map((box) => box[4]), onLine(drawn(beatOf('names').start + 0.4), 210)],
    [[['not in the manifest', 298, RED], ['missing', 742, RED]], [['shard-003', 742, DIM]], [['1  the names: every shard of the manifest is there, and no other file', 28, INK]], [], DIM, [TRACK, TRACK, TRACK], []],
    'the names: the second copy is not in the manifest, and the fourth shard is missing; nothing inside a shard has been looked at');
  const sizes = drawn(endOf('sizes'));
  assert.deepEqual([onLine(sizes, 210), onLine(sizes, 280), boxesOf(sizes, 'shard-002', 'arrived').boxes, boxesOf(sizes, 'shard-001', 'arrived').boxes.map((box) => box[4]), onLine(sizes, 298)],
    [[['not in the manifest', 298, RED], ['15 of 30 bytes', 594, RED], ['missing', 742, RED]], [['2  the sizes: every shard has the bytes that the manifest gives', 28, INK]], [[594, 170, 42, 16, TRACK], [640, 170, 21, 16, RED]], [TRACK, TRACK, TRACK], []],
    'the sizes: the third shard has 15 of 30 bytes, and the piece of a record turns red; the shard with the changed byte has the right size and still looks whole');
  const hashes = drawn(endOf('hashes'));
  assert.deepEqual([onLine(hashes, 210), onLine(hashes, 298), boxesOf(hashes, 'shard-001', 'arrived').boxes, boxesOf(hashes, 'shard-000', 'arrived').boxes.map((box) => box[4]), boxesOf(hashes, 'shard-000-again', 'arrived').boxes.map((box) => box[4]),
    results(hashes).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('hashes').start + 2.8)).length, STEPS],
    [[['as written', 150, GREEN], ['not in the manifest', 298, RED], ['another hash', 446, RED], ['15 of 30 bytes', 594, RED], ['missing', 742, RED]], [['3  the hashes: every shard of the right size has the SHA-256 that the manifest gives', 28, INK]],
      [[446, 170, 42, 16, TRACK], [492, 170, 42, 16, RED], [538, 170, 42, 16, TRACK]], [TRACK, TRACK, TRACK], [TRACK, TRACK, TRACK], ['with the rule: 4 problems are named, and no record is read', GREEN], 1, { top: 262, row: 18 }],
    'the hashes: the second shard has another hash, and the box of the record that is not as the source wrote it turns red; the first shard is as written');
  assert.deepEqual([onLine(drawn(endOf('hashes')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, TEXT],
    [[], [['practice: every name and every size first, and no hash while one of those is wrong', 28, AMBER]], ['practice: 3 problems from the names and sizes, and 0 hashes computed where there were 2', AMBER], 2, { call: 364 }]);
});

test('the steps come in order: the source, the copy, what shipped, the names, the sizes, the hashes, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.source, now.arrived, now.read].every((count) => Number.isInteger(count) && count >= 0) && now.source <= 4 && now.arrived <= 4 && now.read <= 10, where);
    if (now.manifest > 0) assert.equal(now.source, 4, where);
    if (now.arrived > 0) assert.equal(now.manifest, 1, where);
    if (now.read > 0) assert.equal(now.arrived, 4, where);
    if (now.shippedLine > 0) assert.equal(now.read, 10, where);
    if (now.names > 0) assert.equal(now.shippedLine, 1, where);
    if (now.sizes > 0) assert.equal(now.names, 1, where);
    if (now.hashes > 0) assert.equal(now.sizes, 1, where);
    if (now.ruleLine > 0) assert.equal(now.hashes, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: the boxes of every shard that the scene has reached are those of
  // its text, a box is red only for what a step of the check has found, and each line of text stands with its step.
  const made = Object.keys(MANIFEST), came = Object.keys(ARRIVED).sort();
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    made.forEach((name, place) => assert.deepEqual(boxesOf(picture, name, 'source'), place < now.source ? wantedBoxes(name, write(RECORDS, 3)[name], 'source', () => TRACK) : { boxes: [], names: [] }, where));
    came.forEach((name, place) => assert.deepEqual(boxesOf(picture, name, 'arrived'), place < now.arrived
      ? wantedBoxes(name, ARRIVED[name], 'arrived', (line, whole) => (!whole ? (now.sizes > 0 ? RED : DIM) : (now.hashes > 0 && name === 'shard-001' && !RECORDS.includes(line) ? RED : TRACK))) : { boxes: [], names: [] }, where));
    const found = (now.names > 0 ? 2 : 0) + (now.sizes > 0 ? 1 : 0) + (now.hashes > 0 ? 2 : 0);
    assert.deepEqual([onLine(picture, 210).length, onLine(picture, 122).length, [262, 280, 298].map((y) => onLine(picture, y).length), onLine(picture, 364).length, results(picture).length, picture.rects.filter((rect) => rect.y === 189).reduce((sum, rect) => sum + (rect.w + 4) / 46, 0)],
      [found, now.manifest > 0 ? 4 : 0, [now.names > 0 ? 1 : 0, now.sizes > 0 ? 1 : 0, now.hashes > 0 ? 1 : 0], now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), now.read], where);
  }
});

test('the final scene holds both rows, the five verdicts, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.source, now.manifest, now.arrived, now.read, now.shippedLine, now.names, now.sizes, now.hashes, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [4, 1, 4, 10, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['4 shards at the source, and what arrived: can the loader tell?', 'a box for each record; under a shard of the source, its line of the manifest', 'as shipped: 10 records are read, and of the 12 of the source 3 are read twice, 1 is changed, and 5 are missing',
    'with the rule: 4 problems are named, and no record is read', 'practice: 3 problems from the names and sizes, and 0 hashes computed where there were 2', 'a record', 'read by the loader that shipped', 'what the check names', 'as the source wrote it', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [128, 448, 18, 2, INK], [384, 442, 10, 10, RED], [566, 442, 10, 10, GREEN], [778, 444, 18, 6, AMBER]],
      [['a record', 52, DIM], ['read by the loader that shipped', 153, DIM], ['what the check names', 401, DIM], ['as the source wrote it', 583, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 583 + 22 * 6.3 * 1.1 < 778, 401 + 20 * 6.3 * 1.1 < 566, 153 + 31 * 6.3 * 1.1 < 384, 52 + 8 * 6.3 * 1.1 < 128],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
