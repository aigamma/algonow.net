// The lesson animation must replay the real run: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, kept, keptShipped, keptUsable, run, lowest, practiceRun, columnX, lossY, W, H, TILE, SHIPPED_Y, RULE_Y, PICK_Y } from '../scenarios/keep-the-best-checkpoints-not-the-latest/visuals/bestCheckpointsModel.js';

const at = (relative) => new URL(`../scenarios/keep-the-best-checkpoints-not-the-latest/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('checkpoints.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { keep: KEEP, checkpoints: CHECKPOINTS } = data;
const EVERY = CHECKPOINTS.map((checkpoint) => checkpoint.step);
const stepsOf = (checkpoints) => checkpoints.map((checkpoint) => checkpoint.step);
// The steps to keep, found another way: take the lowest usable loss that is left, again and again; then the latest.
function bestAndLatest(checkpoints, keep) {
  let left = checkpoints.filter((checkpoint) => !Number.isNaN(checkpoint.loss));
  const steps = new Set();
  while (left.length > 0 && steps.size < keep) {
    const low = Math.min(...left.map((checkpoint) => checkpoint.loss));
    const first = Math.min(...left.filter((checkpoint) => checkpoint.loss === low).map((checkpoint) => checkpoint.step));
    steps.add(first);
    left = left.filter((checkpoint) => checkpoint.step !== first);
  }
  if (checkpoints.length > 0) steps.add(checkpoints[checkpoints.length - 1].step);
  return [...steps].sort((one, other) => one - other);
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const outlined = [];
  const filled = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      if (name === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, outlined, filled };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (let count = 0; count <= CHECKPOINTS.length; count += 1) {
    for (const keep of [1, 2, 3, 5, 12]) {
      assert.deepEqual(kept(CHECKPOINTS.slice(0, count), keep), bestAndLatest(CHECKPOINTS.slice(0, count), keep), `kept of ${count} with room for ${keep}`);
      assert.deepEqual(keptShipped(CHECKPOINTS.slice(0, count), keep), EVERY.slice(0, count).slice(-keep));
    }
  }
  const tied = [[100, 1.0], [200, 0.9], [300, 0.9], [400, 1.0], [500, 1.2]].map(([step, loss]) => ({ step, loss }));
  assert.deepEqual([kept(tied, 1), kept(tied, 3)], [[200, 500], [100, 200, 300, 500]], 'of two equal losses, the earlier step');
  const failed = practiceRun(data);
  assert.deepEqual([stepsOf(failed), failed.filter((checkpoint) => Number.isNaN(checkpoint.loss)).length], [[1000, 2000, 3000, 4000, 5000], 1]);
  for (let count = 0; count <= failed.length; count += 1) {
    for (const keep of [1, 2, 3, 6]) assert.deepEqual(keptUsable(failed.slice(0, count), keep), bestAndLatest(failed.slice(0, count), keep), `kept_usable of ${count} with room for ${keep}`);
  }
  assert.deepEqual(run(CHECKPOINTS, KEEP, kept).map((steps, place) => steps.join(' ') === kept(CHECKPOINTS.slice(0, place + 1), KEEP).join(' ')), Array(10).fill(true), 'saved and deleted one by one, the same steps as with every checkpoint at hand');
  assert.deepEqual([lowest(CHECKPOINTS, EVERY), lowest(CHECKPOINTS, [8000, 9000, 10000]), lowest(CHECKPOINTS, [])], [{ step: 4000, loss: 1.07 }, { step: 8000, loss: 1.31 }, null]);
  assert.throws(() => kept(CHECKPOINTS, 0), /keep is 0/);
  assert.throws(() => keptUsable(failed, -1), /keep is -1/);
  assert.deepEqual([CHECKPOINTS.length, failed.length, run([], KEEP, kept)], [10, 5, []], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-two seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'falling', 'turning', 'parting', 'rising', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['saves a checkpoint after each of its 10 evaluations',
    'The loss falls from 1.92 to 1.07. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 2000, 3000 and 4000',
    'From step 4000 on the loss rises. After step 6000 both rules still keep the same checkpoints: 4000, 5000 and 6000',
    'After step 7000 they part. As shipped, step 4000 is deleted: the lowest loss of the run. The rule keeps 4000, 5000 and 6000, and 7000 as the latest',
    'As shipped the disk follows it: 8000, 9000 and 10000',
    'At the end the lowest loss on disk is 1.31 as shipped, and 1.07 with the rule. The rule has 4 checkpoints on disk, where 3 were',
    'With only the usable losses ranked and room for 2, steps 2000, 3000 and 5000 stay']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['      4000   1.07   2000 3000 4000        2000 3000 4000', '      6000   1.16   4000 5000 6000        4000 5000 6000',
    '      7000   1.24   5000 6000 7000        4000 5000 6000 7000', '     10000   1.55   8000 9000 10000       4000 5000 6000 10000',
    'the lowest loss of the run: 1.07, at step 4000', 'the lowest loss left on disk: 1.31 as shipped (step 8000), 1.07 with the rule (step 4000)',
    'checkpoints on disk at the end: 3 as shipped, 4 with the rule']) assert.ok(output.includes(printed), printed);
  for (const printed of ['  4000    nan', 'on disk with room for two:   2000 3000 5000', 'on disk with room for five:  1000 2000 3000 5000']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the saves come one after another, and a mark or a line comes after what it speaks of', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (let place = 1; place < now.points.length; place += 1) {
      assert.ok(now.points[place - 1].shown >= now.points[place].shown, `a save after the one before it ${where}`);
      if (now.points[place].shown > 0) assert.equal(now.points[place - 1].shown, 1, `one save at a time ${where}`);
    }
    if (now.points[0].shown > 0) assert.deepEqual([now.axes, now.rows], [1, 1], `the chart and the rows are there before the first save ${where}`);
    if (now.ring > 0) assert.equal(now.points[3].shown, 1, `the lowest loss is on the chart before it is marked ${where}`);
    if (now.deleted > 0) assert.deepEqual([now.points[6].shown, now.ring], [1, 1], `the save at step 7000 is complete before the mark ${where}`);
    if (now.shippedLine > 0) assert.equal(now.deleted, 1, where);
    if (now.points[7].shown > 0) assert.equal(now.shippedLine, 1, `the run goes on after the line ${where}`);
    if (now.leftLine > 0) assert.equal(now.points[9].shown, 1, `the run is over before what is left is named ${where}`);
    if (now.ruleLine > 0) assert.equal(now.leftLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const parting = scene(beatOf('parting').start + 2.5);
  assert.deepEqual([parting.count, parting.deleted, parting.points[7].shown], [7, 1, 0], 'the save at which the rules part has a step to itself');
  const turning = scene(beatOf('turning').start + 4.4);
  assert.deepEqual(turning.shipped.map((entry) => entry.on), turning.rule.map((entry) => entry.on), 'until then the two rows are the same');
});

test('after every save the tiles of the two rows are the steps the functions keep, and the outlines are the deleted ones', () => {
  const old = run(CHECKPOINTS, KEEP, keptShipped);
  const now = run(CHECKPOINTS, KEEP, kept);
  let checked = 0;
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const moment = scene(t);
    if (moment.count === 0 || moment.points.some((point) => point.shown > 0 && point.shown < 1)) continue;
    checked += 1;
    const on = (row) => row.filter((entry) => entry.on === 1).map((entry) => entry.step);
    const gone = (row) => row.filter((entry) => entry.gone === 1).map((entry) => entry.step);
    assert.deepEqual(on(moment.shipped), old[moment.count - 1], `as shipped after ${moment.count} saves`);
    assert.deepEqual(on(moment.rule), now[moment.count - 1], `with the rule after ${moment.count} saves`);
    assert.deepEqual(gone(moment.shipped), EVERY.slice(0, moment.count).filter((step) => !old[moment.count - 1].includes(step)));
    assert.deepEqual(gone(moment.rule), EVERY.slice(0, moment.count).filter((step) => !now[moment.count - 1].includes(step)));
    for (const entry of [...moment.shipped, ...moment.rule]) assert.ok(entry.on + entry.gone <= 1 && (entry.on === 0 || entry.on === 1));
  }
  assert.ok(checked > 300, `${checked} moments between saves were compared`);
  const { ctx, written, outlined } = recorder();
  const end = scene(timeline.duration);
  drawScene(ctx, end);
  const row = (y) => written.filter((entry) => entry.y === y + 19 && entry.x >= columnX(0) - 1).map((entry) => Number(entry.text));
  assert.deepEqual(row(262), [8000, 9000, 10000]);
  assert.deepEqual(row(300), [4000, 5000, 6000, 10000]);
  const red = outlined.filter((rect) => rect.color === '#e2606c' && rect.y < 400);
  assert.deepEqual(red.map((rect) => [Math.round(rect.x + 30 - 0.5), rect.y]), [[columnX(3), 262.5]], 'one red outline: in the row as shipped, under step 4000');
  assert.deepEqual(written.filter((entry) => entry.text === 'deleted' && entry.y < 400).map((entry) => [entry.x, entry.color]), [[columnX(3), '#e2606c']]);
  assert.equal(outlined.filter((rect) => rect.color === '#9aa5bd' && rect.y < 400).length, 6 + 6, 'the other deleted checkpoints are outlined: six in each row');
});

test('the points of the chart are the losses of the checkpoints, each above its step', () => {
  const { ctx, written } = recorder();
  const end = scene(timeline.duration);
  drawScene(ctx, end);
  assert.deepEqual(end.points.map((point) => [point.step, point.loss]), CHECKPOINTS.map((checkpoint) => [checkpoint.step, checkpoint.loss]));
  const labels = written.filter((entry) => /^\d\.\d\d$/.test(entry.text) && entry.y < 220);
  assert.deepEqual(labels.map((entry) => entry.text), CHECKPOINTS.map((checkpoint) => checkpoint.loss.toFixed(2)));
  labels.forEach((entry, place) => {
    assert.equal(entry.x, columnX(place));
    assert.ok(Math.abs(entry.y + 12 - lossY(CHECKPOINTS[place].loss)) < 1e-9, 'a label stands just above its point');
    assert.equal(entry.color, CHECKPOINTS[place].step === 4000 ? '#62d98a' : '#e9edf6', 'green for the lowest loss of the run only');
  });
  const heights = CHECKPOINTS.map((checkpoint) => lossY(checkpoint.loss));
  assert.equal(heights.indexOf(Math.max(...heights)), 3, 'the lowest loss is the lowest point');
  assert.ok(heights.every((y) => y > 62 && y < 204), 'every point is inside the chart');
  assert.deepEqual(written.filter((entry) => entry.y === 230 && entry.x >= columnX(0)).map((entry) => Number(entry.text)), EVERY, 'the steps along the bottom');
});

test('the final scene holds the chart, the two rows, the lines, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.count, end.axes, end.rows, end.ring, end.deleted, end.shippedLine, end.leftLine, end.ruleLine, end.practiceLine], [10, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.ok(end.points.every((point) => point.shown === 1));
  assert.deepEqual([end.best, end.leftShipped, end.leftRule, end.partedAt], [{ step: 4000, loss: 1.07 }, { step: 8000, loss: 1.31 }, { step: 4000, loss: 1.07 }, 7000]);
  assert.deepEqual(end.practice, { keep: 2, failed: [4000], kept: [2000, 3000, 5000], roomy: [1000, 2000, 3000, 5000] });
  const start = scene(0);
  assert.ok(start.points.every((point) => point.shown === 0) && [...start.shipped, ...start.rule].every((entry) => entry.on === 0 && entry.gone === 0));
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([now.points.length, now.shipped.length, now.rule.length], [10, 10, 10]);
    const rising = [now.axes, now.rows, now.ring, now.deleted, now.shippedLine, now.leftLine, now.ruleLine, now.practiceLine, ...now.points.map((point) => point.shown)];
    for (const value of [...rising, ...now.shipped.flatMap((entry) => [entry.on, entry.gone]), ...now.rule.flatMap((entry) => [entry.on, entry.gone])]) assert.ok(value >= 0 && value <= 1);
    if (before) rising.forEach((value, index) => assert.ok(value >= before[index], `nothing but a deleted checkpoint is taken back at ${t}`));
    before = rising;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'arc', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['loss', 'step', 'on disk', 'as shipped', 'with the rule', '1.0', '1.5', '2.0',
    'as shipped, step 4000 is deleted after the save at step 7000: it had the lowest loss of the run, 1.07',
    'at the end the lowest loss on disk as shipped is 1.31, at step 8000',
    'with the rule it is 1.07, at step 4000: the 3 lowest losses and the latest checkpoint are on disk',
    'practice: step 4000 has a loss that is not a number. With room for 2, steps 2000 3000 5000 stay',
    'the best checkpoint, deleted', 'the lowest loss of the run']) assert.ok(texts.includes(text), text);
  assert.deepEqual(['as shipped', 'with the rule', 'deleted'].map((text) => texts.filter((one) => one === text).length), [2, 2, 2], 'once in the picture and once in the key');
  assert.deepEqual([8000, 9000, 6000, 4000, 10000].map((step) => texts.filter((text) => text === String(step)).length), [2, 2, 2, 2, 3], 'a step along the bottom, and on a tile in every row that has it');
});

// ---------------------------------------------------------------- the motion
// The loss line grows from point to point with each save, a checkpoint that is written drops from its point on the
// chart into its row, one that is deleted collapses where it stands, and in the totals a mark slides under each row
// to the best checkpoint left on disk.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const ALL = []; for (let t = 0; t <= timeline.duration; t += 0.05) ALL.push(Number(t.toFixed(2)));
const STEPS = CHECKPOINTS.map((checkpoint) => checkpoint.step);

test('each point rides at the end of the line that grows to it from the point before', () => {
  let seen = 0;
  for (const t of ALL) {
    const now = scene(t);
    const drawn = drawnAt(t);
    now.points.forEach((point, place) => {
      if (place === 0 || point.shown <= 0 || point.shown >= 1) return;
      const before = now.points[place - 1];
      const dot = drawn.paths.find((path) => path.kind === 'fill' && close(path.box[2] - path.box[0], 7) && (path.box[0] + path.box[2]) / 2 > columnX(place - 1) + 1 && (path.box[0] + path.box[2]) / 2 < columnX(place) - 1 && path.box[3] < 220);
      if (!dot) return;
      const [x, y] = [(dot.box[0] + dot.box[2]) / 2, (dot.box[1] + dot.box[3]) / 2];
      const share = (x - columnX(place - 1)) / (columnX(place) - columnX(place - 1));
      assert.ok(share > 0 && share < 1 && close(y, lossY(before.loss) + (lossY(point.loss) - lossY(before.loss)) * share, 1e-6), `the point of step ${point.step} is on the line from the point before at ${t}`);
      seen += 1;
    });
  }
  assert.ok(seen > 10, `${seen} points seen on their way`);
});

test('a checkpoint that is written drops from its point on the chart into each row, and one that is deleted collapses in place', () => {
  const tilesAt = (t, y0) => drawnAt(t).rects.filter((rect) => rect.w === TILE && rect.color === '#151c2b').map((rect) => [Math.round(rect.x + TILE / 2), micro(rect.y), micro(rect.h)]);
  for (const [y0, kind] of [[SHIPPED_Y, 'shipped'], [RULE_Y, 'rule']]) {
    let dropping = 0;
    let collapsing = 0;
    for (const t of ALL) {
      for (const [x, y, h] of tilesAt(t, y0)) {
        const place = STEPS.findIndex((step, index) => close(x, Math.round(columnX(index))));
        if (place < 0) continue;
        if (h === 26 && !close(y, y0) && y < y0 && y > lossY(CHECKPOINTS[place].loss) - 13 - 1e-6) { if (y0 === SHIPPED_Y || y > SHIPPED_Y) dropping += 1; }
        if (h < 26 && h > 0) { assert.ok(close(y + h / 2, y0 + 13, 1e-6) || close(y + h / 2, SHIPPED_Y + 13, 1e-6) || close(y + h / 2, RULE_Y + 13, 1e-6), `a tile collapses about the middle of its row at ${t}`); collapsing += 1; }
      }
    }
    assert.ok(dropping > 5, `${kind}: tiles are seen dropping into the row`);
    assert.ok(collapsing > 2, `${kind}: deleted tiles are seen collapsing`);
  }
});

test('in the totals a mark slides under each row to the best checkpoint left on disk: step 8000 as shipped, 4000 with the rule', () => {
  const marks = (t) => drawnAt(t).rects.filter((rect) => rect.w === 20 && rect.h === 3).map((rect) => [micro(rect.x + 10), rect.y, rect.color]);
  assert.deepEqual(marks(timeline.duration), [[micro(columnX(STEPS.indexOf(8000))), SHIPPED_Y + PICK_Y, '#f0b94b'], [micro(columnX(STEPS.indexOf(4000))), RULE_Y + PICK_Y, '#62d98a']]);
  assert.deepEqual(marks(beatOf('totals').start + 0.3), []);
  const half = marks(beatOf('totals').start + 1.0);
  assert.ok(half.length === 2 && half[0][0] > columnX(0) && half[0][0] < columnX(STEPS.indexOf(8000)), 'half way, the marks are on their way');
});
