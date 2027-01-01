// The lesson animation must replay the real writes: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py on real files, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dumps, exportTickets, writeShipped, writeThenRename, writeThenRenameChecked, read, BOX_X, BOX_WIDTH, rowTop, ROW, W, H } from '../scenarios/write-to-a-temporary-file-then-rename/visuals/atomicWriteModel.js';
import { DROP, COLOR } from '../scenarios/write-to-a-temporary-file-then-rename/visuals/atomicWriteModel.js';
import { near as within, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visibleTexts = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
// The record drawn in a box at a row, in a color, wherever it is on its way down into that row.
const recordAt = (drawn, box, place, color) => drawn.rects.find((item) => item.color === color && item.h === ROW - 4 && within(item.x, BOX_X[box] + 6)
  && item.y <= rowTop(place) + 1e-9 && item.y >= rowTop(place) - DROP - 1e-9);

test("yesterday's records drop into both files at the start, one row after another", () => {
  for (const box of ['shipped', 'file']) {
    const heights = YESTERDAY.map(() => []);
    const firsts = YESTERDAY.map(() => Infinity);
    for (const t of momentsOf(timeline, 'intro', 0.02)) {
      const drawn = drawnAt(t);
      YESTERDAY.forEach((ticket, place) => {
        const found = recordAt(drawn, box, place, COLOR.old);
        if (found) { heights[place].push(found.y); firsts[place] = Math.min(firsts[place], t); }
      });
    }
    heights.forEach((seen, place) => {
      rising(seen, `${box}, row ${place + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], rowTop(place)), `${box}, row ${place + 1} is seen dropping into place`);
      if (place) assert.ok(firsts[place] > firsts[place - 1], `${box}: row ${place + 1} comes after row ${place}`);
    });
  }
});

test('opening the file as shipped empties it at once: its six records shrink away together, while the file of the rule keeps its six', () => {
  const widths = [];
  for (const t of momentsOf(timeline, 'opened', 0.02)) {
    const drawn = drawnAt(t);
    const old = YESTERDAY.map((ticket, place) => recordAt(drawn, 'shipped', place, COLOR.old));
    if (old.some(Boolean)) {
      assert.ok(old.every(Boolean), `all six are there until they are all gone, at ${t}`);
      assert.ok(old.every((item) => within(item.w, old[0].w)), `they shrink together, at ${t}`);
      widths.push(-old[0].w);
    }
    const kept = YESTERDAY.map((ticket, place) => recordAt(drawn, 'file', place, COLOR.old));
    assert.ok(kept.every((item) => item && item.alpha === 1 && within(item.w, BOX_WIDTH - 12)), `the file of the rule keeps its six, at ${t}`);
  }
  rising(widths, 'the shrinking');
  assert.ok(distinct(widths) >= 5 && -widths[0] > (BOX_WIDTH - 12) * 0.9 && -widths[widths.length - 1] < (BOX_WIDTH - 12) * 0.1, 'they are seen shrinking from full width to nothing');
});

test('every record that is written drops into its row, in order: three as shipped, three in the first run with the rule, eight in the run again', () => {
  for (const [kind, box, count] of [['failed', 'shipped', FAILS_AFTER], ['temporary', 'temporary', FAILS_AFTER], ['again', 'temporary', TODAY.length]]) {
    const heights = TODAY.map(() => []);
    const firsts = TODAY.map(() => Infinity);
    for (const t of momentsOf(timeline, kind, 0.02)) {
      if (kind === 'again' && scene(t).temporary.firstRun) continue;      // the emptying has its own test
      const drawn = drawnAt(t);
      TODAY.forEach((ticket, place) => {
        const found = recordAt(drawn, box, place, COLOR.new);
        if (found) { heights[place].push(found.y); firsts[place] = Math.min(firsts[place], t); }
      });
    }
    TODAY.forEach((ticket, place) => {
      const what = `${kind}: ${ticket.id}`;
      if (place >= count) return assert.equal(heights[place].length, 0, `${what} is never written`);
      rising(heights[place], what);
      assert.ok(distinct(heights[place]) >= 4 && within(heights[place].at(-1), rowTop(place)), `${what} is seen dropping into its row`);
      if (place) assert.ok(firsts[place] > firsts[place - 1], `${what} comes after the record before it`);
    });
  }
});

test('a red mark grows across the row where the source went away, in both files that were being written, and its words drop in under it', () => {
  for (const [kind, box] of [['failed', 'shipped'], ['temporary', 'temporary']]) {
    const widths = [];
    const words = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const mark = drawn.rects.find((item) => item.color === COLOR.red && item.h === 2 && within(item.x, BOX_X[box] + 6) && within(item.y, rowTop(FAILS_AFTER)));
      if (mark) widths.push(mark.w);
      const said = visibleTexts(drawn).find((item) => item.text === 'the source went away' && within(item.x, BOX_X[box] + 14));
      if (said) words.push(said.y);
    }
    rising(widths, `${box}: the mark`);
    assert.ok(distinct(widths) >= 5 && within(widths.at(-1), BOX_WIDTH - 12), `${box}: the mark is seen growing across the row`);
    rising(words, `${box}: the words`);
    assert.ok(distinct(words) >= 5 && within(words.at(-1), rowTop(FAILS_AFTER) + 16), `${box}: the words drop into place`);
  }
});

test('the run again first empties the temporary file: its three records shrink away in their rows before the first record of the new run comes down', () => {
  const widths = [[], [], []];
  let emptying = -Infinity;
  let firstNew = Infinity;
  for (const t of momentsOf(timeline, 'again', 0.02)) {
    const drawn = drawnAt(t);
    const now = scene(t);
    for (let place = 0; place < FAILS_AFTER; place += 1) {
      const found = recordAt(drawn, 'temporary', place, COLOR.new);
      if (!found) continue;
      if (!now.temporary.firstRun) { firstNew = Math.min(firstNew, t); continue; }
      assert.ok(within(found.y, rowTop(place)), 'a record that is emptied stays in its row');
      widths[place].push(-found.w);
      emptying = Math.max(emptying, t);
    }
  }
  widths.forEach((seen, place) => {
    rising(seen, `row ${place + 1}`);
    assert.ok(distinct(seen) >= 3 && -seen[seen.length - 1] < (BOX_WIDTH - 12) * 0.2, `row ${place + 1} is seen shrinking away`);
  });
  assert.ok(firstNew > emptying, 'the new run begins once the file is empty');
});

test("the rename carries all eight records across in one move, and they take the place of yesterday's six", () => {
  const xs = [];
  for (const t of momentsOf(timeline, 'rename', 0.02)) {
    const drawn = drawnAt(t);
    const moving = drawn.rects.filter((item) => item.color === COLOR.new && item.h === ROW - 4 && item.x > BOX_X.file + 6 + 1e-6 && item.x < BOX_X.temporary + 6 - 1e-6);
    if (!moving.length) continue;
    assert.equal(moving.length, TODAY.length, `all eight move at once, at ${t}`);
    assert.ok(moving.every((item, place) => within(item.x, moving[0].x) && within(item.y, rowTop(place))), `in one move, each in its row, at ${t}`);
    xs.push(-moving[0].x);
  }
  rising(xs, 'the records');
  assert.ok(distinct(xs) >= 8, 'the records are seen on their way across');
  const after = drawnAt(endOf('rename'));
  assert.equal(YESTERDAY.filter((ticket, place) => recordAt(after, 'file', place, COLOR.old)).length, 0, "yesterday's six are gone from the file");
});

test('the lines under the files drop into place', () => {
  for (const [kind, start, rest] of [['failed', 'as shipped: the file holds', 330], ['temporary', 'with the rule: the file still holds', 348],
    ['rename', 'the run again, to its end', 366], ['rename', 'at any moment of the write', 384], ['practice', 'practice: an export', 402]]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const item = visibleTexts(drawnAt(t)).find((candidate) => candidate.text.startsWith(start));
      if (item) heights.push(item.y);
    }
    rising(heights, start);
    assert.ok(distinct(heights) >= 5 && within(heights[heights.length - 1], rest), `${start}: the line drops into place`);
  }
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further nights of the same ticket export (alternate-inputs.json): the returns
// queue, where yesterday's file holds five tickets, tonight's export eight, and the source goes away after six, so that
// as shipped the file holds one record more than yesterday's and nothing says that two are missing; then the sign-in
// queue, where yesterday's file holds four, tonight's export seven, and the source goes away after four, so that as
// shipped the file holds the same four records that yesterday's did. Their traces (alternate-traces.json) are what the
// Python suite derives from the real functions on real files. The tests below hold each to what the lesson's own night
// is held to, against what is worked out here apart from the model: what each write leaves in each file, the captions,
// and the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, SEVERAL, ROWS, LONGEST, CHAR } from '../scenarios/write-to-a-temporary-file-then-rename/visuals/atomicWriteModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's night");
const FURTHER_LABELS = ['the returns queue', 'the sign-in queue'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'opened', 'failed', 'temporary', 'again', 'rename', 'practice'];
const SECONDS = { intro: 4.2, opened: 4.2, failed: 4.6, temporary: 4.6, again: 4.2, rename: 4.6, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#2a3550';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c', OLD_COLOR = '#38445f', NEW_COLOR = '#1f5f5b';
const TITLE = 'one nightly write, and what a reader finds in the file';
const KEY_TEXTS = [["a record that yesterday's run wrote", 54], ["a record that tonight's run wrote", 344]];
// The boxes, written here again: each 180 px wide from 60, 470 and 690 px, its top at 96, a row of 22 px from 100 for
// each of tonight's records and 8 px more under them; a record's bar 6 px in, 168 px wide and 18 high, its id and label
// 14 px in and 13 px down; the count of records 18 px under the box.
const BOXES = { shipped: 60, file: 470, temporary: 690 };
const rowAt = (place) => 100 + 22 * place;
const heightOf = (rows) => 22 * rows + 8;
const countAt = (rows) => 96 + heightOf(rows) + 18;
// What the bar of a record writes: its id and its label, two spaces apart.
const rowText = (record) => `${record.id}  ${record.label}`;
// The five lines under the boxes rest at 330, 348, 366, 384 and 402 px, in red, green, ink, ink and amber.
const LINE_PLACES = [[330, RED_COLOR], [348, GREEN_COLOR], [366, INK_COLOR], [384, INK_COLOR], [402, AMBER_COLOR]];

// ------------------------------------------------ worked out apart from the model: what each write leaves

// What each write leaves, worked out from what the functions promise rather than run: a run whose source goes away
// after F records leaves the file as shipped with the first F of tonight's records, and with the rule leaves yesterday's
// file and the first F in the temporary file; the run again leaves all of tonight's records in the file and no temporary
// file; at any moment of a write a reader finds, as shipped, the records written so far, and with the rule yesterday's
// file until the last record is written; the practice refuses an empty export and leaves yesterday's file.
const idsOf = (records) => records.map((record) => record.id);
const workedOut = (input) => ({
  old: input.yesterday.length, all: input.today.length, some: input.failsAfter,
  yesterday: idsOf(input.yesterday), today: idsOf(input.today), written: idsOf(input.today.slice(0, input.failsAfter)),
});
const traceOfWorked = (w) => ({
  yesterday: w.yesterday,
  today: w.today,
  failsAfter: w.some,
  shipped: { file: w.written },
  rule: { file: w.yesterday, temporary: w.written },
  again: { file: w.today, temporary: false },
  moments: Array.from({ length: w.all + 1 }, (_, after) => ({ written: after, shipped: after, rule: after < w.all ? w.old : w.all })),
  practice: { refused: 'no records: the file is left as it was', file: w.old, temporary: false },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(workedOut(input)), `${label}: the trace is what the writes leave`);
// A line of the file as json.dumps writes a record: each name and its text in JSON, in the record's own order, a colon
// and a comma each followed by a space; and the bytes of a file of such records.
const lineOf = (record) => `{${Object.keys(record).map((name) => `${JSON.stringify(name)}: ${JSON.stringify(record[name])}`).join(', ')}}\n`;
const fileOf = (records) => records.map(lineOf).join('');

// The captions' claims, checked on files held in memory by the model's functions, called as the lesson calls them.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const files = new Map();
  writeShipped(files, 'shipped', input.yesterday);
  writeThenRename(files, 'rule', input.yesterday);
  assert.deepEqual([files.get('shipped'), files.get('rule'), files.size], [fileOf(input.yesterday), fileOf(input.yesterday), 2], `${label}: yesterday's file holds ${w.old} records`);
  // Opening the file as shipped empties it before a record is written: a source that goes away at once leaves nothing.
  files.set('opened', fileOf(input.yesterday));
  assert.throws(() => writeShipped(files, 'opened', exportTickets(input.today, 0)), went);
  assert.equal(files.get('opened'), '', `${label}: yesterday's ${w.old} records are gone before one new record is written`);
  assert.throws(() => writeShipped(files, 'shipped', exportTickets(input.today, w.some)), went);
  assert.throws(() => writeThenRename(files, 'rule', exportTickets(input.today, w.some)), went);
  assert.equal(files.get('shipped'), fileOf(input.today.slice(0, w.some)), `${label}: as shipped the file holds ${w.some} records`);
  assert.deepEqual(read(files, 'shipped'), input.today.slice(0, w.some), `${label}: and reads cleanly`);
  assert.ok(files.get('shipped').endsWith('\n') && w.all - w.some >= 2, `${label}: every line is whole, so nothing says that ${w.all - w.some} are missing`);
  assert.deepEqual([files.get('rule'), files.get('rule.tmp')], [fileOf(input.yesterday), fileOf(input.today.slice(0, w.some))], `${label}: with the rule the file still holds yesterday's ${w.old}`);
  writeThenRename(files, 'rule', input.today);
  assert.deepEqual([files.get('rule'), files.has('rule.tmp')], [fileOf(input.today), false], `${label}: the run again writes all ${w.all} records and leaves no temporary file`);
  // At any moment of the write a reader finds yesterday's file or tonight's with the rule, and as shipped the records so far.
  for (let after = 0; after <= w.all; after += 1) {
    const each = new Map([['s', fileOf(input.yesterday)], ['r', fileOf(input.yesterday)]]);
    for (const write of [writeShipped, writeThenRename]) {
      try { write(each, write === writeShipped ? 's' : 'r', exportTickets(input.today, after)); } catch (error) { if (!went.test(error.message)) throw error; }
    }
    assert.equal(each.get('s'), fileOf(input.today.slice(0, after)), `${label}: as shipped, after ${after}`);
    assert.equal(each.get('r'), after < w.all ? fileOf(input.yesterday) : fileOf(input.today), `${label}: with the rule, after ${after}`);
  }
  // The practice: an export with no records is refused, and the file and the folder are left as they were.
  writeThenRenameChecked(files, 'practice', input.yesterday);
  assert.throws(() => writeThenRenameChecked(files, 'practice', [][Symbol.iterator]()), (error) => error instanceof RangeError && error.message === 'no records: the file is left as it was');
  assert.deepEqual([files.get('practice'), files.has('practice.tmp')], [fileOf(input.yesterday), false], `${label}: the practice leaves the file as it was`);
};

const recordsOf = (count) => `${count} record${count === 1 ? '' : 's'}`;
// The captions and the lines under the boxes, written from what the writes leave.
const captionsFor = (input) => {
  const w = workedOut(input);
  return [
    `Yesterday's file holds ${w.old} records. Tonight's run will write ${w.all}, and the trainer reads the file in the morning.`,
    `As shipped, the job opens the file itself for writing. That empties it at once: yesterday's ${w.old} records are gone before one new record is written.`,
    `The source goes away after ${w.some} records. The file holds ${w.some} records and reads cleanly, and nothing says that ${w.all - w.some} are missing.`,
    `With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's ${w.old} records.`,
    `The run again starts the temporary file from nothing, and this time it writes all ${w.all} records.`,
    `One rename puts the new file in place of the old one. A reader finds ${w.old} records before it and ${w.all} after it, and never anything between.`,
    'Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.',
  ];
};
const linesUnder = (w) => [
  `as shipped: the file holds ${w.some} records and reads cleanly; yesterday it held ${w.old}`,
  `with the rule: the file still holds yesterday's ${w.old} records; the ${w.some} new ones are in the temporary file`,
  `the run again, to its end: ${w.all} records in the file, and no temporary file`,
  `at any moment of the write a reader finds ${w.old} records or ${w.all} with the rule; as shipped, any number from 0 to ${w.all}`,
  'practice: an export with no records is refused, and the file is left as it was',
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// Text the figure can write and measure: one or more characters, each from the space to the tilde.
const printable = (value) => typeof value === 'string' && value.length > 0 && [...value].every((character) => character >= ' ' && character <= '~');
// The geometry that sets the limits: a count under a box reaches 0.22 of 10.5 px under its baseline, and the first line
// under the boxes reaches 0.78 of 10.5 px above its own, at 330; a record's text starts 14 px into its box, 0.6 em a
// character, and its bar ends 174 px in. Each keeps at least 1 px from the other.
const countClear = (rows) => countAt(rows) + 0.22 * 10.5 + 1 <= 330 - 0.78 * 10.5;
const rowFits = (record) => 14 + rowText(record).length * 0.6 * 10.5 + 1 <= 174;
const conditionsOf = (input) => {
  const records = () => [...input.yesterday, ...input.today];
  return [
    ['the input is a night: the record the source goes away after, yesterday\'s records and tonight\'s', () => holdsJust(input, ['failsAfter', 'yesterday', 'today'])],
    ["yesterday's file holds several records, fewer than a box of the most rows", () => Array.isArray(input.yesterday) && input.yesterday.length >= 2 && input.yesterday.length <= 7],
    ["tonight's export holds more records than yesterday's file, and the count under its box keeps clear of the lines", () => Array.isArray(input.today) && input.today.length > input.yesterday.length && countClear(input.today.length)],
    ['every record is an id and a label, printable, written inside its bar', () => records().every((record) => holdsJust(record, ['id', 'label']) && printable(record.id) && printable(record.label) && rowFits(record))],
    ['the source goes away after several records, and several are missing after it', () => Number.isInteger(input.failsAfter) && input.failsAfter >= 2 && input.today.length - input.failsAfter >= 2],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const fallOf = (progress) => 8 * (1 - easeOf(progress));
// Where everything stands at a moment, from the published steps alone: yesterday's records drop into both files one row
// after another in the first step; opening the file as shipped empties it; its records come down one after another up
// to the failure, and a red mark grows across the next row; the temporary file appears and fills to the same mark; the
// run again empties it and writes every record; the rename carries them across and the temporary file goes; each line
// under the boxes drops in at its moment.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of KINDS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[KINDS[place]]);
  if (index < 0) index = KINDS.length - 1;
  const local = t - starts[index];
  const of = (kind, from, duration) => {
    const at = KINDS.indexOf(kind);
    return index > at ? 1 : (index === at ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const renamed = of('rename', 0.8, 1.2);
  const emptied = of('again', 0.3, 0.4);
  const firstRun = of('temporary', 0.6, 1.8) * w.some;
  const secondRun = of('again', 0.9, 2.4) * w.all;
  return {
    t, index, kind: KINDS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w,
    enter: replay.data.yesterday.map((record, place) => of('intro', 0.4 + place * 0.3, 0.4)),
    shippedOld: 1 - of('opened', 0.6, 0.8), shippedWritten: of('failed', 0.5, 1.8) * w.some, shippedStopped: of('failed', 2.5, 0.5),
    ruleOld: 1 - renamed, arrived: renamed,
    exists: of('temporary', 0.3, 0.3) * (1 - of('rename', 1.9, 0.3)),
    temporaryWritten: emptied < 1 ? firstRun * (1 - emptied) : secondRun, firstRun: emptied < 1,
    temporaryStopped: of('temporary', 2.6, 0.5) * (1 - emptied), leaving: renamed, emptied,
    lines: [of('failed', 3.2, 0.5), of('temporary', 3.3, 0.5), of('rename', 2.4, 0.5), of('rename', 3.1, 0.5), of('practice', 0.6, 0.5)],
  };
};
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished], [paced.index, paced.kind, paced.caption, paced.finished], where);
  assert.deepEqual([now.yesterday, now.today, now.failsAfter], [replay.data.yesterday, replay.data.today, paced.w.some], where);
  assert.deepEqual(now.enter.map(micro), paced.enter.map(micro), `${where}: yesterday's records dropping in`);
  assert.deepEqual([now.shipped.old, now.shipped.written, now.shipped.stopped].map(micro), [paced.shippedOld, paced.shippedWritten, paced.shippedStopped].map(micro), `${where}: the file as shipped`);
  assert.deepEqual([now.rule.old, now.rule.arrived].map(micro), [paced.ruleOld, paced.arrived].map(micro), `${where}: the file with the rule`);
  assert.deepEqual([now.temporary.exists, now.temporary.written, now.temporary.stopped, now.temporary.leaving, now.emptied].map(micro),
    [paced.exists, paced.temporaryWritten, paced.temporaryStopped, paced.leaving, paced.emptied].map(micro), `${where}: the temporary file`);
  assert.equal(now.temporary.firstRun, paced.firstRun, where);
  assert.deepEqual([now.shippedLine, now.ruleLine, now.againLine, now.momentsLine, now.practiceLine].map(micro), paced.lines.map(micro), `${where}: the lines under the boxes`);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const out = [[TITLE, 28, 30, INK_COLOR, 1, 'left', 13], ['as shipped', 60, 62, RED_COLOR, 1, 'left', 12], ['with the rule', 470, 62, GREEN_COLOR, 1, 'left', 12]];
  const say = (alpha, text, x, y, color) => { if (alpha > 0) out.push([text, x, y, color, alpha, 'left', 10.5]); };
  const rows = replay.data.today.length;
  say(1, 'tickets.jsonl', BOXES.shipped, 86, INK_COLOR);
  say(1, paced.shippedOld >= 1 ? recordsOf(w.old) : recordsOf(Math.floor(paced.shippedWritten + 1e-9)), BOXES.shipped, countAt(rows), DIM_COLOR);
  replay.data.yesterday.forEach((record, place) => say(paced.shippedOld * easeOf(paced.enter[place]), rowText(record), BOXES.shipped + 14, rowAt(place) + 13 - fallOf(paced.enter[place]), INK_COLOR));
  replay.data.today.forEach((record, place) => {
    const written = clampOf(paced.shippedWritten - place);
    say(written, rowText(record), BOXES.shipped + 14, rowAt(place) + 13 - fallOf(written), INK_COLOR);
  });
  say(paced.shippedStopped, 'the source went away', BOXES.shipped + 14, rowAt(w.some) + 16 - fallOf(paced.shippedStopped), RED_COLOR);
  say(1, 'tickets.jsonl', BOXES.file, 86, INK_COLOR);
  say(1, recordsOf(paced.arrived >= 1 ? w.all : w.old), BOXES.file, countAt(rows), DIM_COLOR);
  replay.data.yesterday.forEach((record, place) => say(paced.ruleOld * easeOf(paced.enter[place]), rowText(record), BOXES.file + 14, rowAt(place) + 13 - fallOf(paced.enter[place]), INK_COLOR));
  say(Math.max(paced.exists, 0.25), 'tickets.jsonl.tmp', BOXES.temporary, 86, paced.exists > 0.5 ? INK_COLOR : DIM_COLOR);
  say(1, paced.exists > 0 ? recordsOf(Math.floor(paced.temporaryWritten + 1e-9)) : 'no such file', BOXES.temporary, countAt(rows), DIM_COLOR);
  const shift = (BOXES.file - BOXES.temporary) * easeOf(paced.leaving);
  const emptying = paced.firstRun && paced.emptied > 0;
  replay.data.today.forEach((record, place) => {
    const written = clampOf(paced.temporaryWritten - place);
    say(written, rowText(record), BOXES.temporary + 14 + shift, rowAt(place) + 13 - fallOf(emptying ? 1 : written), INK_COLOR);
  });
  say(paced.temporaryStopped, 'the source went away', BOXES.temporary + 14, rowAt(w.some) + 16 - fallOf(paced.temporaryStopped), RED_COLOR);
  linesUnder(w).forEach((text, place) => say(paced.lines[place], text, 28, LINE_PLACES[place][0] - fallOf(paced.lines[place]), LINE_PLACES[place][1]));
  for (const [text, x] of KEY_TEXTS) say(1, text, x, 464, DIM_COLOR);
  return out;
};
// Every rectangle after the background, in the order the figure draws them: [x, y, width, height, colour, alpha].
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const rows = replay.data.today.length;
  const outline = (x, alpha) => {
    const high = heightOf(rows);
    out.push([x, 96, 180, 1, GRID_COLOR, alpha], [x, 96 + high, 180, 1, GRID_COLOR, alpha], [x, 96, 1, high, GRID_COLOR, alpha], [x + 179, 96, 1, high + 1, GRID_COLOR, alpha]);
  };
  const bar = (alpha, x, place, color, drop = 1, share = 1) => { if (alpha > 0) out.push([x + 6, rowAt(place) - fallOf(drop), 168 * easeOf(share), 18, color, alpha]); };
  const mark = (alpha, x) => { if (alpha > 0) out.push([x + 6, rowAt(w.some), 168 * easeOf(alpha), 2, RED_COLOR, alpha]); };
  outline(BOXES.shipped, 1);
  replay.data.yesterday.forEach((record, place) => bar(paced.shippedOld * easeOf(paced.enter[place]), BOXES.shipped, place, OLD_COLOR, paced.enter[place], paced.shippedOld));
  replay.data.today.forEach((record, place) => { const written = clampOf(paced.shippedWritten - place); bar(written, BOXES.shipped, place, NEW_COLOR, written); });
  mark(paced.shippedStopped, BOXES.shipped);
  outline(BOXES.file, 1);
  replay.data.yesterday.forEach((record, place) => bar(paced.ruleOld * easeOf(paced.enter[place]), BOXES.file, place, OLD_COLOR, paced.enter[place]));
  outline(BOXES.temporary, Math.max(paced.exists, 0.25));
  const shift = (BOXES.file - BOXES.temporary) * easeOf(paced.leaving);
  const emptying = paced.firstRun && paced.emptied > 0;
  replay.data.today.forEach((record, place) => {
    const written = clampOf(paced.temporaryWritten - place);
    bar(written, BOXES.temporary + shift, place, NEW_COLOR, emptying ? 1 : written, emptying ? written : 1);
  });
  mark(paced.temporaryStopped, BOXES.temporary);
  out.push([28, 453, 18, 12, OLD_COLOR, 1], [318, 453, 18, 12, NEW_COLOR, 1]);
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  return { text: item.text, left: item.x, right: item.x + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas and within 872 px, 28 px from the right edge, as the figure
// starts 28 px from the left; no two texts touch; a record's id and label stand inside its bar, and every other text
// keeps clear of every bar and of the red marks. That holds where the figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const bars = drawn.rects.filter((rect) => rect.alpha > 0 && (rect.color === OLD_COLOR || rect.color === NEW_COLOR) && rect.h === 18).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    const marks = drawn.rects.filter((rect) => rect.alpha > 0 && rect.color === RED_COLOR && rect.h === 2).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box) || box.right > 872 + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas and within 872 px`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      const own = bars.filter((bar) => inside(box, bar));
      for (const bar of bars) if (!own.includes(bar) && !clear(box, bar)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the bar at ${micro(bar.left)}, ${micro(bar.top)}`);
      for (const mark of marks) if (!clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of a red mark`);
    }
  }
};
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const rectsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  assert.deepEqual(drawn.rects.slice(0, 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), [[0, 0, W, H, BG_COLOR]], `${replay.label} at ${moment.toFixed(2)}: the background`);
  const got = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
};

const PUBLISHED = [
  "Yesterday's file holds 6 records. Tonight's run will write 8, and the trainer reads the file in the morning.",
  "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 6 records are gone before one new record is written.",
  "The source goes away after 3 records. The file holds 3 records and reads cleanly, and nothing says that 5 are missing.",
  "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 6 records.",
  "The run again starts the temporary file from nothing, and this time it writes all 8 records.",
  "One rename puts the new file in place of the old one. A reader finds 6 records before it and 8 after it, and never anything between.",
  "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
];
const PUBLISHED_TEXTS = [
  ["one nightly write, and what a reader finds in the file",28,30,"#e9edf6"],
  ["as shipped",60,62,"#e2606c"],
  ["with the rule",470,62,"#62d98a"],
  ["tickets.jsonl",60,86,"#e9edf6"],
  ["3 records",60,298,"#9aa5bd"],
  ["t01  billing",74,113,"#e9edf6"],
  ["t02  outage",74,135,"#e9edf6"],
  ["t03  billing",74,157,"#e9edf6"],
  ["the source went away",74,182,"#e2606c"],
  ["tickets.jsonl",470,86,"#e9edf6"],
  ["8 records",470,298,"#9aa5bd"],
  ["tickets.jsonl.tmp",690,86,"#9aa5bd"],
  ["no such file",690,298,"#9aa5bd"],
  ["t01  billing",484,113,"#e9edf6"],
  ["t02  outage",484,135,"#e9edf6"],
  ["t03  billing",484,157,"#e9edf6"],
  ["t04  account",484,179,"#e9edf6"],
  ["t05  outage",484,201,"#e9edf6"],
  ["t06  billing",484,223,"#e9edf6"],
  ["t07  account",484,245,"#e9edf6"],
  ["t08  billing",484,267,"#e9edf6"],
  ["as shipped: the file holds 3 records and reads cleanly; yesterday it held 6",28,330,"#e2606c"],
  ["with the rule: the file still holds yesterday's 6 records; the 3 new ones are in the temporary file",28,348,"#62d98a"],
  ["the run again, to its end: 8 records in the file, and no temporary file",28,366,"#e9edf6"],
  ["at any moment of the write a reader finds 6 records or 8 with the rule; as shipped, any number from 0 to 8",28,384,"#e9edf6"],
  ["practice: an export with no records is refused, and the file is left as it was",28,402,"#f0b94b"],
  ["a record that yesterday's run wrote",54,464,"#9aa5bd"],
  ["a record that tonight's run wrote",344,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '0b9c1c311bbe8b59b30758521109d872be9c1173ac9299000e0cd98c21a21b87';
const FURTHER_CAPTIONS = [
  [
    "Yesterday's file holds 5 records. Tonight's run will write 8, and the trainer reads the file in the morning.",
    "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 5 records are gone before one new record is written.",
    "The source goes away after 6 records. The file holds 6 records and reads cleanly, and nothing says that 2 are missing.",
    "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 5 records.",
    "The run again starts the temporary file from nothing, and this time it writes all 8 records.",
    "One rename puts the new file in place of the old one. A reader finds 5 records before it and 8 after it, and never anything between.",
    "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
  ],
  [
    "Yesterday's file holds 4 records. Tonight's run will write 7, and the trainer reads the file in the morning.",
    "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 4 records are gone before one new record is written.",
    "The source goes away after 4 records. The file holds 4 records and reads cleanly, and nothing says that 3 are missing.",
    "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 4 records.",
    "The run again starts the temporary file from nothing, and this time it writes all 7 records.",
    "One rename puts the new file in place of the old one. A reader finds 4 records before it and 7 after it, and never anything between.",
    "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's night");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), FIELDS, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
    // The lines of each file are the records as json.dumps writes them: the model's dumps writes them so.
    for (const record of [...replay.data.yesterday, ...replay.data.today]) assert.equal(`${dumps(record)}\n`, lineOf(record), replay.label);
  }
  // The lesson's night, then the returns queue, where the file as shipped holds one record more than yesterday's, and
  // the sign-in queue, where it holds as many as yesterday's, the same four.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.yesterday.length, built.today.length, built.failsAfter, built.shipped.file, built.rule.file.length,
    built.rule.temporary.length, built.again.file.length, built.moments.map((moment) => moment.rule), built.practice.file]), [
    [6, 8, 3, ['t01', 't02', 't03'], 6, 3, 8, [6, 6, 6, 6, 6, 6, 6, 6, 8], 6],
    [5, 8, 6, ['r01', 'r02', 'r03', 'r04', 'r05', 'r06'], 5, 6, 8, [5, 5, 5, 5, 5, 5, 5, 5, 8], 5],
    [4, 7, 4, ['s01', 's02', 's03', 's04'], 4, 4, 7, [4, 4, 4, 4, 4, 4, 4, 7], 4],
  ]);
  // The records of each further night as their bars write them: yesterday's file holds the first of tonight's.
  assert.deepEqual(ALTERNATES.map((input) => [input.today.map(rowText), input.yesterday.length, input.failsAfter]), [
    [['r01  refund', 'r02  exchange', 'r03  damaged', 'r04  refund', 'r05  lost parcel', 'r06  exchange', 'r07  refund', 'r08  damaged'], 5, 6],
    [['s01  password', 's02  two-factor', 's03  locked out', 's04  new device', 's05  password', 's06  locked out', 's07  two-factor'], 4, 4],
  ]);
  for (const input of ALTERNATES) assert.deepEqual(input.yesterday, input.today.slice(0, input.yesterday.length));
  const [returns, signIn] = ALTERNATES;
  assert.deepEqual([fileOf(returns.today.slice(0, 6)).length > fileOf(returns.yesterday).length, fileOf(signIn.today.slice(0, 4)) === fileOf(signIn.yesterday)], [true, true],
    'as shipped the returns file is longer than yesterday\'s, and the sign-in file is yesterday\'s, byte for byte');
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another night than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  const features = all.map(({ data: input, trace: built }) => [built.yesterday.length, built.failsAfter, built.yesterday[0], built.today.at(-1), input.today[0].label, built.today.length - built.failsAfter]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another night than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from what the writes leave`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every record, mark, file and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes on over half a second is at 0.04 of its full alpha.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every outline, bar, mark and key is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) rectsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) rectsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its night gives, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.shippedLine, end.ruleLine, end.againLine, end.momentsLine, end.practiceLine], [1, 1, 1, 1, 1], replay.label);
    assert.deepEqual([end.shipped, end.rule, end.temporary], [{ old: 0, written: w.some, stopped: 1 }, { old: 0, arrived: 1 }, { exists: 0, written: w.all, firstRun: false, stopped: 0, leaving: 1 }], replay.label);
    const texts = drawnFor(replay, replay.timeline.duration).texts.map((item) => item.text);
    for (const text of [...linesUnder(w), recordsOf(w.some), recordsOf(w.all), 'no such file', 'the source went away', ...replay.data.today.map(rowText)]) assert.ok(texts.includes(text), `${replay.label}: "${text}" in the finished picture`);
    assert.equal(texts.filter((text) => text === 'the source went away').length, 1, `${replay.label}: the mark as shipped stays, and the temporary file's is gone`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// night, the returns queue or the sign-in queue with changes, a path and a value each (GONE takes the name away), or a
// whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without failsAfter", "base": "lesson", "changes": [[["failsAfter"], "@gone@"]], "key": "fields"},
  {"name": "an input without yesterday's records", "base": "lesson", "changes": [[["yesterday"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fourth field, the name of the file", "base": "lesson", "changes": [[["file"], "tickets.jsonl"]], "key": "fields"},
  {"name": "an input with fails_after for failsAfter", "base": "lesson", "changes": [[["failsAfter"], "@gone@"], [["fails_after"], 3]], "key": "fields"},
  {"name": "an input that is a list of the three values", "base": null, "input": [3, [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3, "key": "fields"},
  {"name": "an input with a fourth field named __proto__", "base": null, "input": {"failsAfter": 3, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}], ["__proto__"]: {"failsAfter": 4}}, "key": "fields"},
  {"name": "yesterday's file of 1 record", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}]]], "key": "yesterday"},
  {"name": "yesterday's file of 2 records, the fewest", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}]]], "key": null},
  {"name": "yesterday's file of no records", "base": "lesson", "changes": [[["yesterday"], []]], "key": "yesterday"},
  {"name": "yesterday's file of 7 records, the most", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}]]], "key": null},
  {"name": "yesterday's file of 8 records, as many as tonight's", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]]], "key": "yesterday"},
  {"name": "yesterday's records that are an object", "base": "lesson", "changes": [[["yesterday"], {"t01": "billing"}]], "key": "yesterday"},
  {"name": "yesterday's records that are a text", "base": "lesson", "changes": [[["yesterday"], "t01 t02 t03"]], "key": "yesterday"},
  {"name": "yesterday's records that are a text of 7 characters, as long as a list the limits allow", "base": "lesson", "changes": [[["yesterday"], "tickets"]], "key": "yesterday"},
  {"name": "yesterday's records that are null", "base": "lesson", "changes": [[["yesterday"], null]], "key": "yesterday"},
  {"name": "yesterday's records that are a count, 6", "base": "lesson", "changes": [[["yesterday"], 6]], "key": "yesterday"},
  {"name": "tonight's export of 6 records, as many as yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}]]], "key": "today"},
  {"name": "tonight's export of 7 records, one more than yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}]]], "key": null},
  {"name": "tonight's export of 5 records, fewer than yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}]]], "key": "today"},
  {"name": "tonight's export of 9 records, a box 9 rows high", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}, {"id": "t09", "label": "outage"}]]], "key": "today"},
  {"name": "the sign-in queue with tonight's export of 8 records, the most", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}, {"id": "s06", "label": "locked out"}, {"id": "s07", "label": "two-factor"}, {"id": "s08", "label": "password"}]]], "key": null},
  {"name": "the sign-in queue with tonight's export of 5 records, one more than yesterday's", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}]], [["failsAfter"], 3]], "key": null},
  {"name": "tonight's records that are an object", "base": "lesson", "changes": [[["today"], {"t01": "billing"}]], "key": "today"},
  {"name": "tonight's records that are a text of 7 characters, as long as a list the limits allow", "base": "lesson", "changes": [[["today"], "tonight"]], "key": "today"},
  {"name": "tonight's records that are null", "base": "lesson", "changes": [[["today"], null]], "key": "today"},
  {"name": "tonight's records that are a count, 8", "base": "lesson", "changes": [[["today"], 8]], "key": "today"},
  {"name": "a label of 20 characters, its record 25 with its id", "base": "lesson", "changes": [[["today", 7, "label"], "xxxxxxxxxxxxxxxxxxxx"]], "key": null},
  {"name": "a label of 21 characters, its record 26 with its id", "base": "lesson", "changes": [[["today", 7, "label"], "xxxxxxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "an id of 16 characters before billing, its record 25", "base": "lesson", "changes": [[["yesterday", 0, "id"], "xxxxxxxxxxxxxxxx"], [["today", 0, "id"], "xxxxxxxxxxxxxxxx"]], "key": null},
  {"name": "an id of 17 characters before billing, its record 26", "base": "lesson", "changes": [[["yesterday", 0, "id"], "xxxxxxxxxxxxxxxxx"], [["today", 0, "id"], "xxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "a label and an id of one character each", "base": "lesson", "changes": [[["today", 3, "label"], "a"], [["today", 3, "id"], "b"]], "key": null},
  {"name": "a label of the space and the tilde, the ends of printable ASCII", "base": "lesson", "changes": [[["today", 1, "label"], " ~"]], "key": null},
  {"name": "a label with a character under the space, 31", "base": "lesson", "changes": [[["today", 1, "label"], "out\u001fage"]], "key": "record"},
  {"name": "a label with the character after the tilde, 127", "base": "lesson", "changes": [[["today", 1, "label"], "outage"]], "key": "record"},
  {"name": "a label with a tab", "base": "lesson", "changes": [[["today", 1, "label"], "out\tage"]], "key": "record"},
  {"name": "a label with a line break", "base": "lesson", "changes": [[["today", 1, "label"], "out\nage"]], "key": "record"},
  {"name": "a label with a letter outside ASCII, e with an accent", "base": "lesson", "changes": [[["today", 1, "label"], "café"]], "key": "record"},
  {"name": "a label with a character beyond the basic plane, a face", "base": "lesson", "changes": [[["today", 1, "label"], "ok😀"]], "key": "record"},
  {"name": "a label that is a lone surrogate", "base": "lesson", "changes": [[["today", 1, "label"], "\ud800"]], "key": "record"},
  {"name": "an empty label", "base": "lesson", "changes": [[["today", 2, "label"], ""]], "key": "record"},
  {"name": "an empty id", "base": "lesson", "changes": [[["today", 2, "id"], ""]], "key": "record"},
  {"name": "an id that is a number, 3", "base": "lesson", "changes": [[["today", 2, "id"], 3]], "key": "record"},
  {"name": "an id that is true", "base": "lesson", "changes": [[["today", 2, "id"], true]], "key": "record"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["today", 2, "label"], null]], "key": "record"},
  {"name": "a record with a third field, its queue", "base": "lesson", "changes": [[["today", 4], {"id": "t05", "label": "outage", "queue": "support"}]], "key": "record"},
  {"name": "a record without its label", "base": "lesson", "changes": [[["today", 4], {"id": "t05"}]], "key": "record"},
  {"name": "a record that is a list of its id and label", "base": "lesson", "changes": [[["today", 4], ["t05", "outage"]]], "key": "record"},
  {"name": "a record that is null", "base": "lesson", "changes": [[["today", 4], null]], "key": "record"},
  {"name": "a record that is its id alone, a text", "base": "lesson", "changes": [[["today", 4], "t05"]], "key": "record"},
  {"name": "yesterday's first record with a label of 21 characters", "base": "lesson", "changes": [[["yesterday", 0, "label"], "xxxxxxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "an odd record in each list, refused at yesterday's first", "base": "lesson", "changes": [[["yesterday", 5, "label"], ""], [["today", 0, "label"], ""]], "key": "record"},
  {"name": "the returns queue with a label of 20 characters on its last record", "base": "returns", "changes": [[["today", 7, "label"], "damaged, then resent"]], "key": null},
  {"name": "a label with a double quote and a backslash, which json.dumps escapes in the file", "base": "lesson", "changes": [[["today", 6, "label"], "a \"b\" \\c"]], "key": null},
  {"name": "records with the label before the id, which json.dumps writes in that order", "base": "lesson", "changes": [[["yesterday", 4], {"label": "outage", "id": "t05"}], [["today", 4], {"label": "outage", "id": "t05"}]], "key": null},
  {"name": "a record with a third field named __proto__", "base": "lesson", "changes": [[["today", 4], {"id": "t05", "label": "outage", ["__proto__"]: "x"}]], "key": "record"},
  {"name": "a record of yesterday's different from tonight's, with the same id", "base": "lesson", "changes": [[["yesterday", 1, "label"], "outage, fixed"]], "key": null},
  {"name": "two records of tonight's with the same id", "base": "lesson", "changes": [[["today", 7, "id"], "t07"]], "key": null},
  {"name": "a source that goes away after 1 record", "base": "lesson", "changes": [[["failsAfter"], 1]], "key": "fails"},
  {"name": "a source that goes away after 2 records, the fewest", "base": "lesson", "changes": [[["failsAfter"], 2]], "key": null},
  {"name": "a source that goes away after 6 of 8 records, the most", "base": "lesson", "changes": [[["failsAfter"], 6]], "key": null},
  {"name": "a source that goes away after 7 of 8 records", "base": "lesson", "changes": [[["failsAfter"], 7]], "key": "fails"},
  {"name": "a source that goes away after all 8 records, a night that goes well", "base": "lesson", "changes": [[["failsAfter"], 8]], "key": "fails"},
  {"name": "a source that goes away at once, after 0", "base": "lesson", "changes": [[["failsAfter"], 0]], "key": "fails"},
  {"name": "a source that goes away after -1", "base": "lesson", "changes": [[["failsAfter"], -1]], "key": "fails"},
  {"name": "a source that goes away after 3.5", "base": "lesson", "changes": [[["failsAfter"], 3.5]], "key": "fails"},
  {"name": "a source that goes away after 3.0, a whole number written with a decimal", "base": "lesson", "changes": [[["failsAfter"], 3.0]], "key": null},
  {"name": "a source that goes away after the text 3", "base": "lesson", "changes": [[["failsAfter"], "3"]], "key": "fails"},
  {"name": "a source that goes away after true", "base": "lesson", "changes": [[["failsAfter"], true]], "key": "fails"},
  {"name": "a source that goes away after null", "base": "lesson", "changes": [[["failsAfter"], null]], "key": "fails"},
  {"name": "a source that goes away after a whole number too large for a double", "base": "lesson", "changes": [[["failsAfter"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "fails"},
  {"name": "a source that goes away after 1e300", "base": "lesson", "changes": [[["failsAfter"], 1e+300]], "key": "fails"},
  {"name": "the returns queue with the source gone after 7 of 8", "base": "returns", "changes": [[["failsAfter"], 7]], "key": "fails"},
  {"name": "the returns queue with the source gone after 2", "base": "returns", "changes": [[["failsAfter"], 2]], "key": null},
  {"name": "the sign-in queue with the source gone after 5 of 7, the most", "base": "signin", "changes": [[["failsAfter"], 5]], "key": null},
  {"name": "the sign-in queue with the source gone after 6 of 7", "base": "signin", "changes": [[["failsAfter"], 6]], "key": "fails"},
  {"name": "the sign-in queue with 5 tonight and the source gone after 4 of 5", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}]]], "key": "fails"},
  {"name": "yesterday's file of 8 records and a source gone after 1, refused at yesterday's first", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]], [["failsAfter"], 1]], "key": "yesterday"},
  {"name": "tonight's export of 9 and an empty label, refused at tonight's first", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}, {"id": "t09", "label": ""}]]], "key": "today"},
  {"name": "an empty label and a source gone after 0, refused at the record first", "base": "lesson", "changes": [[["today", 1, "label"], ""], [["failsAfter"], 0]], "key": "record"},
  {"name": "a fourth field and yesterday's of 1, refused at the fields first", "base": "lesson", "changes": [[["file"], "x"], [["yesterday"], [{"id": "t01", "label": "billing"}]]], "key": "fields"},
  {"name": "a night of 2 records yesterday, 4 tonight, and the source gone after 2, the smallest drawn", "base": null, "input": {"failsAfter": 2, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}]}, "key": null},
  {"name": "a night of 7 records yesterday, 8 tonight, and the source gone after 6, the largest drawn", "base": null, "input": {"failsAfter": 6, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "account"}, {"id": "t07", "label": "billing"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "account"}, {"id": "t07", "label": "billing"}, {"id": "t08", "label": "outage"}]}, "key": null},
  {"name": "a night of 2 records yesterday, 3 tonight, and the source gone after 2", "base": null, "input": {"failsAfter": 2, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}]}, "key": "fails"},
];
const BASES = { lesson: data, returns: ALTERNATES[0], signin: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without failsAfter": "the input holds exactly failsAfter, yesterday and today",
  "an input without yesterday's records": "the input holds exactly failsAfter, yesterday and today",
  "an input with a fourth field, the name of the file": "the input holds exactly failsAfter, yesterday and today",
  "an input with fails_after for failsAfter": "the input holds exactly failsAfter, yesterday and today",
  "an input that is a list of the three values": "the input holds exactly failsAfter, yesterday and today",
  "an input that is null": "the input holds exactly failsAfter, yesterday and today",
  "an input that is a number": "the input holds exactly failsAfter, yesterday and today",
  "an input with a fourth field named __proto__": "the input holds exactly failsAfter, yesterday and today",
  "yesterday's file of 1 record": "yesterday's records are a list of 1: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's file of no records": "yesterday's records are a list of 0: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's file of 8 records, as many as tonight's": "yesterday's records are a list of 8: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's records that are an object": "yesterday's records are {\"t01\":\"billing\"}: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's records that are a text": "yesterday's records are \"t01 t02 t03\": a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's records that are a text of 7 characters, as long as a list the limits allow": "yesterday's records are \"tickets\": a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's records that are null": "yesterday's records are null: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "yesterday's records that are a count, 6": "yesterday's records are 6: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "tonight's export of 6 records, as many as yesterday's": "tonight's records are a list of 6: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's export of 5 records, fewer than yesterday's": "tonight's records are a list of 5: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's export of 9 records, a box 9 rows high": "tonight's records are a list of 9: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's records that are an object": "tonight's records are {\"t01\":\"billing\"}: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's records that are a text of 7 characters, as long as a list the limits allow": "tonight's records are \"tonight\": a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's records that are null": "tonight's records are null: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "tonight's records that are a count, 8": "tonight's records are 8: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "a label of 21 characters, its record 26 with its id": "record 8 of tonight's is {\"id\":\"t08\",\"label\":\"xxxxxxxxxxxxxxxxxxxxx\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an id of 17 characters before billing, its record 26": "record 1 of yesterday's is {\"id\":\"xxxxxxxxxxxxxxxxx\",\"label\":\"billing\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with a character under the space, 31": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"out\\u001fage\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with the character after the tilde, 127": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"outage\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with a tab": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"out\\tage\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with a line break": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"out\\nage\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with a letter outside ASCII, e with an accent": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"café\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label with a character beyond the basic plane, a face": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"ok😀\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label that is a lone surrogate": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"\\ud800\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an empty label": "record 3 of tonight's is {\"id\":\"t03\",\"label\":\"\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an empty id": "record 3 of tonight's is {\"id\":\"\",\"label\":\"billing\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an id that is a number, 3": "record 3 of tonight's is {\"id\":3,\"label\":\"billing\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an id that is true": "record 3 of tonight's is {\"id\":true,\"label\":\"billing\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a label that is null": "record 3 of tonight's is {\"id\":\"t03\",\"label\":null}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record with a third field, its queue": "record 5 of tonight's is {\"id\":\"t05\",\"label\":\"outage\",\"queue\":\"support\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record without its label": "record 5 of tonight's is {\"id\":\"t05\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record that is a list of its id and label": "record 5 of tonight's is [\"t05\",\"outage\"]: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record that is null": "record 5 of tonight's is null: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record that is its id alone, a text": "record 5 of tonight's is \"t05\": exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "yesterday's first record with a label of 21 characters": "record 1 of yesterday's is {\"id\":\"t01\",\"label\":\"xxxxxxxxxxxxxxxxxxxxx\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "an odd record in each list, refused at yesterday's first": "record 6 of yesterday's is {\"id\":\"t06\",\"label\":\"\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a record with a third field named __proto__": "record 5 of tonight's is {\"id\":\"t05\",\"label\":\"outage\",\"__proto__\":\"x\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a source that goes away after 1 record": "the source goes away after 1: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after 7 of 8 records": "the source goes away after 7: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after all 8 records, a night that goes well": "the source goes away after 8: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away at once, after 0": "the source goes away after 0: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after -1": "the source goes away after -1: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after 3.5": "the source goes away after 3.5: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after the text 3": "the source goes away after \"3\": a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after true": "the source goes away after true: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after null": "the source goes away after null: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after a whole number too large for a double": "the source goes away after Infinity: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "a source that goes away after 1e300": "the source goes away after 1e+300: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "the returns queue with the source gone after 7 of 8": "the source goes away after 7: a whole number from 2 to 6, as the captions count the records written before it, and those missing after it, as several",
  "the sign-in queue with the source gone after 6 of 7": "the source goes away after 6: a whole number from 2 to 5, as the captions count the records written before it, and those missing after it, as several",
  "the sign-in queue with 5 tonight and the source gone after 4 of 5": "the source goes away after 4: a whole number from 2 to 3, as the captions count the records written before it, and those missing after it, as several",
  "yesterday's file of 8 records and a source gone after 1, refused at yesterday's first": "yesterday's records are a list of 8: a list of 2 to 7, as the captions count them as several, and tonight's export holds more, in at most 8 rows",
  "tonight's export of 9 and an empty label, refused at tonight's first": "tonight's records are a list of 9: a list of 7 to 8, more than yesterday's 6, as the captions say that a reader finds 6 records before the rename and more after it, and at most 8, as each box is as high as tonight's records, and with 9 the count under a box would reach 322.3 px, into the first line under the boxes, which starts at 321.8",
  "an empty label and a source gone after 0, refused at the record first": "record 2 of tonight's is {\"id\":\"t02\",\"label\":\"\"}: exactly an id and a label, each a text of printable ASCII characters, from the space to the tilde, and the two written two spaces apart in at most 25 characters, as the bar of a record writes them in one line from 14 px into its box, and 25 characters end at 171.5 px, 2.5 px short of the end of the bar",
  "a fourth field and yesterday's of 1, refused at the fields first": "the input holds exactly failsAfter, yesterday and today",
  "a night of 2 records yesterday, 3 tonight, and the source gone after 2": "the source goes away after 2: a whole number from 2 to 1, as the captions count the records written before it, and those missing after it, as several",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['yesterday', /^yesterday's records are /],
  ['today', /^tonight's records are /],
  ['record', /^record \d+ of (yesterday's|tonight's) is /],
  ['fails', /^the source goes away after /],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['fields', 'yesterday', 'today', 'record', 'fails']);
  assert.equal(PREFIX, 'this nightly write cannot be drawn truthfully: ');
  assert.deepEqual(FIELDS, ['failsAfter', 'yesterday', 'today']);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [85, 85]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refused[entry.name] = reason;
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 21, 'Twenty-one inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      rectsHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits refuse the input in both, or both draw it alike: JSON's 3.0 is the whole
  // number 3 in JavaScript, true is no number in it, and a whole number too large for a double is Infinity.
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  assert.deepEqual(buildTrace(byName['a source that goes away after 3.0, a whole number written with a decimal']), expected, "a failure after 3.0 records is the lesson's own");
  // A box is as high as tonight's records, 22 px a row and 8 more, from 96 px; the count of its records stands 18 px under
  // it and reaches 0.22 of 10.5 px lower: with 8 rows to 300.31 px, and with 9 to 322.31, into the first line under the
  // boxes, which reaches 0.78 of 10.5 px above its baseline at 330, to 321.81. A record's id and label start 14 px into
  // its box, 6.3 px a character: 25 end at 171.5, 2.5 px short of the end of its bar at 174, and 26 at 177.8, past it.
  assert.deepEqual([SEVERAL, ROWS, LONGEST, CHAR], [2, 8, 25, 6.3]);
  assert.deepEqual([micro(countAt(8) + 0.22 * 10.5), micro(countAt(9) + 0.22 * 10.5), micro(330 - 0.78 * 10.5)], [300.31, 322.31, 321.81]);
  assert.deepEqual([micro(14 + 25 * CHAR), micro(14 + 26 * CHAR)], [171.5, 177.8]);
  assert.deepEqual([countClear(8), countClear(9), rowFits({ id: 'x'.repeat(5), label: 'y'.repeat(18) }), rowFits({ id: 'x'.repeat(5), label: 'y'.repeat(19) })], [true, false, true, false]);
});

// The sweep of the count tests, the same in both suites: the lesson's night with the source going away after -1 to 9
// records; nights of 0 to 8 records yesterday and 0 to 9 tonight, the source going away after 2; the lesson's night with
// the label of tonight's last record of 1 to 24 characters, and with the id of yesterday's first of 1 to 24; with the
// label of tonight's second record an a and then each character from 30 to 128; the returns queue with the source going
// away after 0 to 8 records; and the sign-in queue with yesterday's file holding the first 0 to 7 of tonight's records.
const SWEEP_LABELS = ['billing', 'outage', 'account', 'refund', 'lost parcel', 'password', 'two-factor', 'new device', 'exchange'];
const sweepTickets = (count) => Array.from({ length: count }, (_, place) => ({ id: `n${String(place + 1).padStart(2, '0')}`, label: SWEEP_LABELS[place % SWEEP_LABELS.length] }));
const sweepLetters = (count, from) => Array.from({ length: count }, (_, place) => String.fromCharCode(from + (place % 26))).join('');
const sweepNight = (base, change) => { const night = structuredClone(base); change(night); return night; };
const SWEEP = [];
for (let after = -1; after <= 9; after += 1) {
  SWEEP.push(['fails', `the lesson's night, the source gone after ${after}`, sweepNight(data, (night) => { night.failsAfter = after; })]);
}
for (let old = 0; old <= 8; old += 1) {
  for (let all = 0; all <= 9; all += 1) {
    SWEEP.push(['nights', `${old} records yesterday and ${all} tonight, the source gone after 2`, { failsAfter: 2, yesterday: sweepTickets(old), today: sweepTickets(all) }]);
  }
}
for (let length = 1; length <= 24; length += 1) {
  SWEEP.push(['labels', `tonight's last label of ${length} characters`, sweepNight(data, (night) => { night.today[7].label = sweepLetters(length, 97); })]);
}
for (let length = 1; length <= 24; length += 1) {
  SWEEP.push(['ids', `yesterday's first id of ${length} characters`, sweepNight(data, (night) => { night.yesterday[0].id = sweepLetters(length, 65); })]);
}
for (let code = 30; code <= 128; code += 1) {
  SWEEP.push(['characters', `tonight's second label an a and the character ${code}`, sweepNight(data, (night) => { night.today[1].label = `a${String.fromCharCode(code)}`; })]);
}
for (let after = 0; after <= 8; after += 1) {
  SWEEP.push(['returns', `the returns queue, the source gone after ${after}`, sweepNight(ALTERNATES[0], (night) => { night.failsAfter = after; })]);
}
for (let old = 0; old <= 7; old += 1) {
  SWEEP.push(['signins', `the sign-in queue with yesterday's file the first ${old} of tonight's records`, sweepNight(ALTERNATES[1], (night) => { night.yesterday = night.today.slice(0, old).map((ticket) => ({ ...ticket })); })]);
}
// The lesson's night with the source going away after -1 to 9 records; nights of 0 to 8 records yesterday and 0 to 9
// tonight; the label of tonight's last record of 1 to 24 characters, and the id of yesterday's first of 1 to 24; the
// label of tonight's second record with each character from 30 to 128 after an a; the returns queue with the source
// going away after 0 to 8 records; and the sign-in queue with yesterday's file holding the first 0 to 7 of tonight's
// records: the model draws exactly those every condition holds of, worked out here, and refuses every other. Every
// caption is read at 60 characters a second at most, and the picture keeps every text on the canvas and apart where it
// rests.
test('the further inputs: every night the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['fails', 'nights', 'labels', 'ids', 'characters', 'returns', 'signins'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, { fails: 11, nights: 90, labels: 24, ids: 24, characters: 99, returns: 9, signins: 8 });
  assert.deepEqual(allowed, { fails: 5, nights: 20, labels: 20, ids: 16, characters: 95, returns: 5, signins: 5 }, 'the counts allowed');
  assert.equal(longest, 106, 'the longest line under the boxes in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
