// The lesson animation must replay the real writes: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py on real files, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dumps, exportTickets, writeShipped, writeThenRename, writeThenRenameChecked, read, BOX_X, BOX_WIDTH, rowTop, ROW, W, H } from '../scenarios/write-to-a-temporary-file-then-rename/visuals/atomicWriteModel.js';

const at = (relative) => new URL(`../scenarios/write-to-a-temporary-file-then-rename/python/fixtures/${relative}`, import.meta.url);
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
const { yesterday: YESTERDAY, today: TODAY, failsAfter: FAILS_AFTER } = data;
const near = (one, other) => Math.abs(one - other) < 1e-9;
const bytesOf = (records) => records.map((record) => `${dumps(record)}\n`).join('');
const went = /the source went away/;
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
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
// The records that one box shows at full strength, read back from what was drawn.
const shown = (drawn, box, color) => drawn.rects.filter((rect) => rect.color === color && rect.alpha === 1 && near(rect.x, BOX_X[box] + 6) && rect.h === ROW - 4 && rect.y < 300)
  .map((rect) => Math.round((rect.y - rowTop(0)) / ROW));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(dumps(TODAY[0]), '{"id": "t01", "label": "billing"}', 'a line as json.dumps writes it');
  assert.deepEqual([bytesOf(YESTERDAY).length, bytesOf(TODAY).length, bytesOf(TODAY.slice(0, FAILS_AFTER)).length], [202, 270, 101]);
  assert.deepEqual([...exportTickets(TODAY, null)], TODAY);
  const handed = [];
  assert.throws(() => { for (const ticket of exportTickets(TODAY, 3)) handed.push(ticket); }, went);
  assert.deepEqual(handed, TODAY.slice(0, 3));
  const files = new Map();
  writeShipped(files, 'f', YESTERDAY);
  assert.equal(files.get('f'), bytesOf(YESTERDAY));
  assert.throws(() => writeShipped(files, 'f', exportTickets(TODAY, 3)), went);
  assert.deepEqual([files.get('f'), read(files, 'f')], [bytesOf(TODAY.slice(0, 3)), TODAY.slice(0, 3)], 'as shipped the start of the new file is left, and it reads cleanly');
  assert.throws(() => writeShipped(files, 'f', exportTickets(TODAY, 0)), went);
  assert.equal(files.get('f'), '', 'the file is emptied the moment it is opened');
  writeThenRename(files, 'g', YESTERDAY);
  assert.deepEqual([...files.keys()], ['f', 'g'], 'after a run that ends, no temporary file is left');
  for (let after = 0; after < TODAY.length; after += 1) {
    assert.throws(() => writeThenRename(files, 'g', exportTickets(TODAY, after)), went);
    assert.deepEqual([files.get('g'), files.get('g.tmp')], [bytesOf(YESTERDAY), bytesOf(TODAY.slice(0, after))], `with the rule the file is yesterday's when the source goes away after ${after}`);
  }
  writeThenRename(files, 'g', TODAY);
  assert.deepEqual([files.get('g'), files.has('g.tmp')], [bytesOf(TODAY), false]);
  assert.throws(() => read(files, 'none'), /no such file/);
  assert.throws(() => writeThenRenameChecked(files, 'g', []), /no records: the file is left as it was/);
  assert.deepEqual([files.get('g'), files.has('g.tmp')], [bytesOf(TODAY), false], 'the practice answer leaves the file and no temporary file');
  writeThenRenameChecked(files, 'g', YESTERDAY.slice(0, 1));
  assert.deepEqual(read(files, 'g'), YESTERDAY.slice(0, 1));
  assert.deepEqual([YESTERDAY.length, TODAY.length, TODAY[7]], [6, 8, { id: 't08', label: 'billing' }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'opened', 'failed', 'temporary', 'again', 'rename', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Yesterday's file holds 6 records. Tonight's run will write 8",
    "That empties it at once: yesterday's 6 records are gone before one new record is written",
    'The source goes away after 3 records. The file holds 3 records and reads cleanly, and nothing says that 5 are missing',
    "After the failure the file still holds yesterday's 6 records",
    'this time it writes all 8 records',
    'A reader finds 6 records before it and 8 after it, and never anything between',
    'refuses it with an error, leaves the file as it was, and leaves no temporary file']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ["yesterday's file holds 6 records; today's run writes 8, and the source goes away after 3",
    'as shipped:    the file holds 3 records and reads cleanly; yesterday it held 6',
    "with the rule: the file still holds yesterday's 6; the 3 new records are in a temporary file",
    "today's run again, to its end: the file holds 8 records, and no temporary file is left"]) assert.ok(output.includes(printed), printed);
  for (const printed of ['the write is refused: no records: the file is left as it was', 'the file still holds 6 records, and no temporary file is left']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('at the end of every step each file holds what the functions leave in it', () => {
  const ids = (places, records) => places.map((place) => records[place].id);
  const want = {
    intro: { shippedOld: 6, shippedNew: 0, fileOld: 6, moved: 0, temporary: 0, exists: false },
    opened: { shippedOld: 0, shippedNew: 0, fileOld: 6, moved: 0, temporary: 0, exists: false },
    failed: { shippedOld: 0, shippedNew: 3, fileOld: 6, moved: 0, temporary: 0, exists: false },
    temporary: { shippedOld: 0, shippedNew: 3, fileOld: 6, moved: 0, temporary: 3, exists: true },
    again: { shippedOld: 0, shippedNew: 3, fileOld: 6, moved: 0, temporary: 8, exists: true },
    rename: { shippedOld: 0, shippedNew: 3, fileOld: 0, moved: 8, temporary: 0, exists: false },
    practice: { shippedOld: 0, shippedNew: 3, fileOld: 0, moved: 8, temporary: 0, exists: false },
  };
  for (const kind of kinds) {
    const drawn = recorder();
    const now = scene(endOf(kind));
    drawScene(drawn.ctx, now);
    const got = { shippedOld: shown(drawn, 'shipped', '#38445f').length, shippedNew: shown(drawn, 'shipped', '#1f5f5b').length,
      fileOld: shown(drawn, 'file', '#38445f').length, moved: shown(drawn, 'file', '#1f5f5b').length,
      temporary: shown(drawn, 'temporary', '#1f5f5b').length, exists: now.temporary.exists === 1 };
    assert.deepEqual(got, want[kind], `at the end of ${kind}`);
    const counts = drawn.written.filter((entry) => / records?$|^no such file$/.test(entry.text) && entry.y < 310).sort((one, other) => one.x - other.x).map((entry) => entry.text);
    const temporaryCount = want[kind].exists ? `${want[kind].temporary} records` : 'no such file';
    assert.deepEqual(counts, [`${want[kind].shippedOld + want[kind].shippedNew} records`, `${want[kind].fileOld + want[kind].moved} records`, temporaryCount], `the counts under the boxes at the end of ${kind}`);
    const places = shown(drawn, 'shipped', '#1f5f5b');
    assert.deepEqual(ids(places, TODAY), TODAY.slice(0, places.length).map((ticket) => ticket.id), 'the records are written in their order');
  }
  assert.deepEqual([trace.shipped.file.length, trace.rule.file.length, trace.rule.temporary.length, trace.again.file.length, trace.again.temporary], [3, 6, 3, 8, false], 'and those are the counts of the trace');
});

test('the real file is never seen with part of a write, and the marks stand where the source went away', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(near(now.rule.old + now.rule.arrived, 1), `with the rule the file holds the old records or the new ones ${where}`);
    if (now.rule.arrived > 0) assert.ok(now.temporary.written === TODAY.length && !now.temporary.firstRun, `the rename comes when all ${TODAY.length} records are in the temporary file ${where}`);
    if (now.temporary.written > 0) assert.ok(now.temporary.exists === 1 || now.rule.arrived > 0, `records are written into a temporary file that is there ${where}`);
    if (now.shipped.written > 0) assert.equal(now.shipped.old, 0, `as shipped the old records are gone before a new one is written ${where}`);
    assert.ok(now.shipped.written <= FAILS_AFTER + 1e-9, `as shipped no more than ${FAILS_AFTER} records are ever written ${where}`);
    if (now.temporary.firstRun) assert.ok(now.temporary.written <= FAILS_AFTER + 1e-9, `the first run with the rule stops at ${FAILS_AFTER} too ${where}`);
    if (now.shipped.stopped > 0) assert.ok(near(now.shipped.written, FAILS_AFTER), where);
    if (now.temporary.stopped > 0) assert.ok(now.temporary.firstRun, where);
    if (now.shippedLine > 0) assert.equal(now.shipped.stopped, 1, where);
    if (now.ruleLine > 0) assert.ok(now.beatIndex > kinds.indexOf('temporary') || now.temporary.stopped === 1, where);
    if (now.againLine > 0) assert.equal(now.rule.arrived, 1, `the result of the run again is written after the rename ${where}`);
    if (now.momentsLine > 0) assert.equal(now.againLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.momentsLine, 1, where);
  }
  const drawn = recorder();
  drawScene(drawn.ctx, scene(endOf('temporary')));
  const marks = drawn.rects.filter((rect) => rect.color === '#e2606c' && rect.h === 2);
  assert.deepEqual(marks.map((rect) => [rect.x, rect.y, rect.w]), [[BOX_X.shipped + 6, rowTop(FAILS_AFTER), BOX_WIDTH - 12], [BOX_X.temporary + 6, rowTop(FAILS_AFTER), BOX_WIDTH - 12]], 'a red mark under the third record in both files that were being written');
  assert.equal(drawn.written.filter((entry) => entry.text === 'the source went away').length, 2);
  const moving = scene(beatOf('rename').start + 1.4);
  assert.ok(moving.temporary.leaving > 0 && moving.temporary.leaving < 1, 'half way through the rename step the records are on their way across');
});

test('the final scene holds what shipped left, the new file in place, and no temporary file', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.shippedLine, end.ruleLine, end.againLine, end.momentsLine, end.practiceLine], Array(5).fill(1));
  assert.deepEqual(end.shipped, { old: 0, written: 3, stopped: 1 });
  assert.deepEqual(end.rule, { old: 0, arrived: 1 });
  assert.deepEqual(end.temporary, { exists: 0, written: 8, firstRun: false, stopped: 0, leaving: 1 });
  assert.deepEqual(end.moments.map((moment) => [moment.written, moment.shipped, moment.rule]), [[0, 0, 6], [1, 1, 6], [2, 2, 6], [3, 3, 6], [4, 4, 6], [5, 5, 6], [6, 6, 6], [7, 7, 6], [8, 8, 8]]);
});

test('every sampled moment is consistent: values in range, and the lines at the bottom only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    const lines = [now.shippedLine, now.ruleLine, now.againLine, now.momentsLine, now.practiceLine];
    for (const value of [...lines, now.shipped.old, now.shipped.stopped, now.rule.old, now.rule.arrived, now.temporary.exists, now.temporary.stopped, now.temporary.leaving]) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.shipped.written >= 0 && now.shipped.written <= TODAY.length && now.temporary.written >= 0 && now.temporary.written <= TODAY.length);
    if (before) lines.forEach((value, index) => assert.ok(value >= before[index], `nothing that was written under the files is taken back at ${t}`));
    before = lines;
  }
  const start = scene(0);
  assert.deepEqual([start.shipped.old, start.rule.old, start.temporary.exists, start.shipped.written], [1, 1, 0, 0], 'the picture opens on yesterday\'s file, both ways');
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['as shipped', 'with the rule', 'tickets.jsonl.tmp', '3 records', '8 records', 'no such file', 'the source went away',
    't01  billing', 't08  billing',
    'as shipped: the file holds 3 records and reads cleanly; yesterday it held 6',
    "with the rule: the file still holds yesterday's 6 records; the 3 new ones are in the temporary file",
    'the run again, to its end: 8 records in the file, and no temporary file',
    'at any moment of the write a reader finds 6 records or 8 with the rule; as shipped, any number from 0 to 8',
    'practice: an export with no records is refused, and the file is left as it was',
    "a record that yesterday's run wrote", "a record that tonight's run wrote"]) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === 'tickets.jsonl').length, 2, 'the file has its name in both panels');
  assert.deepEqual(written.filter((entry) => ['as shipped', 'with the rule'].includes(entry.text)).map((entry) => entry.color), ['#e2606c', '#62d98a']);
  assert.equal(texts.filter((text) => text === 't03  billing').length, 2, 'ticket t03 is in the file that shipped left, and in the new file');
});
