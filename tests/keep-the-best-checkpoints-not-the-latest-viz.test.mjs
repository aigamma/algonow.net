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
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further runs (alternate-inputs.json): a small adapter evaluated every 250
// steps, whose loss hardly moves, falling from 1.48 to 1.18 and climbing back to 1.49, and whose practice fails at its
// latest evaluation; then a longer run evaluated every 2000 steps, whose loss falls steeply from 1.97 to 1.19 and blows
// up to 1.86, and whose practice fails in the middle. Their traces (alternate-traces.json) are what the Python suite
// derives from the real functions. The tests below hold each to what the lesson's own run is held to, against what is
// worked out here apart from the model: the steps kept after every save found by taking the lowest loss again and again
// with every checkpoint at hand, the latest counted from the end as shipped, and the captions and the texts of the
// figure written from those.
import { createHash } from 'node:crypto';
import { ease, lerp } from '../src/viz/lessonMotion.js';
import { momentsOf } from './helpers/lesson-motion.mjs';
import { PREFIX, LEFT, X0, STEP, TOP, BOTTOM, FLOOR, CEILING, FEWEST, MOST, MOST_STEP, TURN, PART, LONGEST_LINE, practiceLineOf }
  from '../scenarios/keep-the-best-checkpoints-not-the-latest/visuals/bestCheckpointsModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's run");
const FURTHER_LABELS = ['the shallow run', 'the steep run'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', CELL_COLOR = '#151c2b', GRID_COLOR = '#1d2638';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const TITLE = 'the evaluation loss of a run, and the checkpoints that are left on disk';
const LEVELS = [1.0, 1.5, 2.0];
const joined = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const two = (loss) => loss.toFixed(2);
const within = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;

// Everything the figure shows of a run, worked out here apart from the model: after every save, as shipped the latest
// steps counted from the end, and with the rule the steps kept of every checkpoint saved so far, by taking the lowest
// loss again and again (bestAndLatest, above), which is what the rule leaves when it never misses one it deleted; the
// best checkpoint of the run and the best left either way, the earlier of two equal losses; the save at which the two
// rules first keep different steps; and the practice, where a loss that is not a number is never taken.
const latest = (steps, keep) => steps.slice(Math.max(0, steps.length - keep));
const lowestOf = (checkpoints, steps) => {
  const among = checkpoints.filter((checkpoint) => steps.includes(checkpoint.step));
  const low = Math.min(...among.map((checkpoint) => checkpoint.loss));
  return among.find((checkpoint) => checkpoint.loss === low);
};
const worked = (input) => {
  const { keep, checkpoints, practice } = input;
  const steps = checkpoints.map((checkpoint) => checkpoint.step);
  const shipped = steps.map((step, place) => latest(steps.slice(0, place + 1), keep));
  const rule = steps.map((step, place) => bestAndLatest(checkpoints.slice(0, place + 1), keep));
  const failed = practice.run.map((checkpoint) => ({ step: checkpoint.step, loss: checkpoint.loss === null ? NaN : checkpoint.loss }));
  return {
    keep,
    checkpoints: checkpoints.map(({ step, loss }) => ({ step, loss })),
    shipped,
    rule,
    best: lowestOf(checkpoints, steps),
    leftShipped: lowestOf(checkpoints, shipped.at(-1)),
    leftRule: lowestOf(checkpoints, rule.at(-1)),
    partedAt: steps.find((step, place) => shipped[place].join(' ') !== rule[place].join(' ')),
    practice: { keep: practice.keep, failed: failed.filter((checkpoint) => Number.isNaN(checkpoint.loss)).map((checkpoint) => checkpoint.step),
      kept: bestAndLatest(failed, practice.keep), roomy: bestAndLatest(failed, failed.length) },
  };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is the steps kept, worked out with every checkpoint at hand`);
// What the captions and the lines claim of a run, held to what is worked out here.
const claimsHold = (input, label) => {
  const w = worked(input);
  const steps = w.checkpoints.map((checkpoint) => checkpoint.step);
  const losses = w.checkpoints.map((checkpoint) => checkpoint.loss);
  const turn = steps.indexOf(w.best.step);
  const parted = steps.indexOf(w.partedAt);
  const last = steps.length - 1;
  const same = (one, other) => one.join(' ') === other.join(' ');
  // "The loss falls from 1.92 to 1.07", over the four saves of the first step, to the lowest loss of the run.
  assert.ok(turn === TURN && losses.slice(0, TURN + 1).every((loss, place) => place === 0 || loss < losses[place - 1]), `${label}: the loss falls at every save to the lowest, the fourth`);
  // "From step 4000 on the loss rises", "The loss keeps rising": at every save after the lowest.
  assert.ok(losses.slice(TURN + 1).every((loss, place) => loss > losses[TURN + place]), `${label}: the loss rises at every save after the lowest`);
  // "So far those are the same", "After step 6000 both rules still keep the same checkpoints": up to the seventh save.
  assert.ok(parted === PART && w.shipped.slice(0, PART).every((kept, place) => same(kept, w.rule[place])) && !same(w.shipped[PART], w.rule[PART]), `${label}: the rules part after the seventh save`);
  // "As shipped, step 4000 is deleted: the lowest loss of the run": on disk before that save, and gone after it.
  assert.ok(w.shipped[PART - 1].includes(w.best.step) && !w.shipped[PART].includes(w.best.step), `${label}: as shipped the best is deleted where they part`);
  // "The rule keeps 4000, 5000 and 6000, and 7000 as the latest": the lowest losses so far, and the latest.
  assert.deepEqual(w.rule[PART], [...latest(steps.slice(0, PART), w.keep), w.partedAt], `${label}: the rule keeps the best and the latest where they part`);
  // "As shipped the disk follows it", "With the rule only the latest checkpoint changes".
  for (let place = PART + 1; place <= last; place += 1) {
    assert.deepEqual(w.shipped[place], latest(steps.slice(0, place + 1), w.keep), label);
    assert.deepEqual(w.rule[place], [...w.rule[PART].slice(0, -1), steps[place]], `${label}: with the rule only the latest changes after the parting`);
  }
  // "The rule has 4 checkpoints on disk, where 3 were"; the lowest losses left on disk.
  assert.deepEqual([w.rule[last].length, w.shipped[last].length], [w.keep + 1, w.keep], label);
  assert.ok(w.leftShipped.loss > w.best.loss && w.leftRule.step === w.best.step, `${label}: as shipped the best is gone, and with the rule it is on disk`);
  // "an evaluation fails, and its loss is not a number", "steps 2000, 3000 and 5000 stay": one fails, two or more stay.
  assert.ok(w.practice.failed.length === 1 && w.practice.kept.length >= 2 && w.practice.kept.includes(input.practice.run.at(-1).step), `${label}: one evaluation fails in the practice, and the latest stays with the best`);
};
// The seven captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const steps = w.checkpoints.map((checkpoint) => checkpoint.step);
  const turn = steps.indexOf(w.best.step);
  const parted = steps.indexOf(w.partedAt);
  const last = steps.length - 1;
  return [
    `A fine-tuning run saves a checkpoint after each of its ${steps.length} evaluations, and deletes old ones to save disk.`,
    `The loss falls from ${two(w.checkpoints[0].loss)} to ${two(w.best.loss)}. As shipped the ${w.keep} latest checkpoints stay. The rule keeps the ${w.keep} lowest losses and the latest. So far those are the same: ${joined(w.rule[turn])}.`,
    `From step ${w.best.step} on the loss rises. After step ${steps[parted - 1]} both rules still keep the same checkpoints: ${joined(w.rule[parted - 1])}.`,
    `After step ${w.partedAt} they part. As shipped, step ${w.best.step} is deleted: the lowest loss of the run. The rule keeps ${joined(w.rule[parted].slice(0, -1))}, and ${w.partedAt} as the latest.`,
    `The loss keeps rising. As shipped the disk follows it: ${joined(w.shipped[last])}. With the rule only the latest checkpoint changes.`,
    `At the end the lowest loss on disk is ${two(w.leftShipped.loss)} as shipped, and ${two(w.leftRule.loss)} with the rule. The rule has ${w.rule[last].length} checkpoints on disk, where ${w.shipped[last].length} were.`,
    `Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for ${w.practice.keep}, steps ${joined(w.practice.kept)} stay.`,
  ];
};
const shippedLineOf = (w) => `as shipped, step ${w.best.step} is deleted after the save at step ${w.partedAt}: it had the lowest loss of the run, ${two(w.best.loss)}`;
const leftLineOf = (w) => `at the end the lowest loss on disk as shipped is ${two(w.leftShipped.loss)}, at step ${w.leftShipped.step}`;
const ruleLineOf = (w) => `with the rule it is ${two(w.leftRule.loss)}, at step ${w.leftRule.step}: the ${w.keep} lowest losses and the latest checkpoint are on disk`;
const practiceTextOf = (w) => `practice: step ${w.practice.failed.join(' ')} has a loss that is not a number. With room for ${w.practice.keep}, steps ${w.practice.kept.join(' ')} stay`;
const KEY_TEXTS = [['as shipped', LEFT + 30, 446, DIM_COLOR], ['with the rule', LEFT + 166, 446, DIM_COLOR], ['deleted', LEFT + 302, 446, DIM_COLOR],
  ['the best checkpoint, deleted', LEFT + 408, 446, DIM_COLOR], ['the lowest loss of the run', LEFT + 638, 446, DIM_COLOR]];
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const steps = w.checkpoints.map((checkpoint) => checkpoint.step);
  const out = [[TITLE, LEFT, 30, INK_COLOR], ...LEVELS.map((level) => [level.toFixed(1), X0 - 42, lossY(level) + 4, DIM_COLOR]), ['loss', LEFT, lossY(2.0) + 4, INK_COLOR], ['step', LEFT, BOTTOM + 26, INK_COLOR]];
  steps.forEach((step, place) => out.push([String(step), columnX(place), BOTTOM + 26, DIM_COLOR]));
  w.checkpoints.forEach((checkpoint, place) => out.push([two(checkpoint.loss), columnX(place), lossY(checkpoint.loss) - 12, checkpoint.step === w.best.step ? GREEN_COLOR : INK_COLOR]));
  out.push(['on disk', LEFT, SHIPPED_Y - 10, INK_COLOR], ['as shipped', LEFT, SHIPPED_Y + 17, AMBER_COLOR], ['with the rule', LEFT, RULE_Y + 17, GREEN_COLOR]);
  steps.forEach((step, place) => {
    if (step === w.best.step && !w.shipped.at(-1).includes(step)) out.push(['deleted', columnX(place), SHIPPED_Y + 17, RED_COLOR]);
    if (w.shipped.at(-1).includes(step)) out.push([String(step), columnX(place), SHIPPED_Y + 19, INK_COLOR]);
  });
  steps.forEach((step, place) => { if (w.rule.at(-1).includes(step)) out.push([String(step), columnX(place), RULE_Y + 19, INK_COLOR]); });
  out.push([shippedLineOf(w), LEFT, 352, RED_COLOR], [leftLineOf(w), LEFT, 370, RED_COLOR], [ruleLineOf(w), LEFT, 388, GREEN_COLOR], [practiceTextOf(w), LEFT, 406, AMBER_COLOR], ...KEY_TEXTS);
  return out;
};
// Where the point of a save stands as far as the save has come: at the end of the line that grows from the point before.
const tipOf = (now, place) => {
  const point = now.points[place];
  if (place === 0 || point.shown >= 1) return [columnX(place), lossY(point.loss)];
  const before = now.points[place - 1];
  const q = ease(point.shown);
  return [lerp(columnX(place - 1), columnX(place), q), lerp(lossY(before.loss), lossY(point.loss), q)];
};
// Where the tile of a checkpoint stands in a row: one being written drops from its point on the chart, one being deleted
// collapses about the middle of its row, and it is as solid as it is on disk.
const tileOf = (now, entry, place, y) => {
  const entering = entry.gone <= 0 && entry.on < 1;
  const leaving = entry.gone > 0;
  const top = entering ? lerp(lossY(now.points[place].loss) - 13, y, ease(entry.on)) : y;
  const high = leaving ? 26 * ease(entry.on) : 26;
  return { leaving, top, high, lift: leaving ? (26 - high) / 2 : 0, alpha: entering ? 1 : entry.on };
};
const ROWS = (now) => [[now.shipped, SHIPPED_Y, AMBER_COLOR, true], [now.rule, RULE_Y, GREEN_COLOR, false]];
const lowestShown = (now, point) => point.step === now.best.step && now.ring > 0;
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it
// is aligned and its size.
const textsAt = (now, input) => {
  const w = worked(input);
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  if (now.axes > 0) {
    for (const level of LEVELS) say(now.axes, level.toFixed(1), X0 - 42, lossY(level) + 4, DIM_COLOR, 'right');
    say(now.axes, 'loss', LEFT, lossY(2.0) + 4, INK_COLOR);
    say(now.axes, 'step', LEFT, BOTTOM + 26, INK_COLOR);
    now.points.forEach((point, place) => say(now.axes, String(point.step), columnX(place), BOTTOM + 26, DIM_COLOR, 'center'));
  }
  now.points.forEach((point, place) => {
    if (point.shown <= 0) return;
    const [x, y] = tipOf(now, place);
    say(point.shown, two(point.loss), x, y - 12, lowestShown(now, point) ? GREEN_COLOR : INK_COLOR, 'center');
  });
  say(now.rows, 'on disk', LEFT, SHIPPED_Y - 10, INK_COLOR);
  say(now.rows, 'as shipped', LEFT, SHIPPED_Y + 17, AMBER_COLOR);
  say(now.rows, 'with the rule', LEFT, RULE_Y + 17, GREEN_COLOR);
  for (const [row, y, , marked] of ROWS(now)) {
    row.forEach((entry, place) => {
      if (entry.gone > 0 && marked && entry.step === now.best.step && now.deleted > 0) say(now.deleted * entry.gone, 'deleted', columnX(place), y + 17, RED_COLOR, 'center');
      if (entry.on > 0) {
        const tile = tileOf(now, entry, place, y);
        if (!tile.leaving || entry.on > 0.5) say(tile.alpha, String(entry.step), columnX(place), tile.top + 19, INK_COLOR, 'center');
      }
    });
  }
  say(now.shippedLine, shippedLineOf(w), LEFT, 352, RED_COLOR);
  say(now.leftLine, leftLineOf(w), LEFT, 370, RED_COLOR);
  say(now.ruleLine, ruleLineOf(w), LEFT, 388, GREEN_COLOR);
  say(now.practiceLine, practiceTextOf(w), LEFT, 406, AMBER_COLOR);
  for (const [text, x, y, color] of KEY_TEXTS) say(1, text, x, y, color);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: the grid drawn across as far
// as the chart has come, a patch of background behind the label of every point, each checkpoint as a tile with a band
// in the colour of its row where it stands on its way, the mark under each row that slides to the best left on disk,
// and the key.
const rectsAt = (now) => {
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  if (now.axes > 0) for (const level of LEVELS) rect(now.axes, X0 - 34, lossY(level), (columnX(now.points.length - 1) + 34 - (X0 - 34)) * ease(now.axes), 1, GRID_COLOR);
  now.points.forEach((point, place) => {
    if (point.shown <= 0) return;
    const [x, y] = tipOf(now, place);
    rect(point.shown, x - 16, y - 22, 32, 13, BG_COLOR);
  });
  for (const [row, y, color] of ROWS(now)) {
    row.forEach((entry, place) => {
      if (entry.on <= 0) return;
      const tile = tileOf(now, entry, place, y);
      rect(tile.alpha, columnX(place) - TILE / 2, tile.top + tile.lift, TILE, tile.high, CELL_COLOR);
      rect(tile.alpha, columnX(place) - TILE / 2, tile.top + tile.lift, TILE, Math.min(4, tile.high), color);
    });
  }
  if (now.pick > 0) {
    const steps = now.points.map((point) => point.step);
    for (const [step, y, color] of [[now.leftShipped.step, SHIPPED_Y, AMBER_COLOR], [now.leftRule.step, RULE_Y, GREEN_COLOR]]) {
      rect(1, lerp(columnX(0), columnX(steps.indexOf(step)), ease(now.pick)) - 10, y + PICK_Y, 20, 3, color);
    }
  }
  rect(1, LEFT, 440, 22, 4, AMBER_COLOR);
  rect(1, LEFT + 136, 440, 22, 4, GREEN_COLOR);
  return out;
};
// Every outline of a moment: one where each deleted checkpoint stood, red and solid for the best as shipped once its
// deletion is marked and dim for every other, as solid as it is gone; and the two of the key.
const strokesAt = (now) => {
  const out = [];
  for (const [row, y, , marked] of ROWS(now)) {
    row.forEach((entry, place) => {
      if (entry.gone <= 0) return;
      const best = marked && entry.step === now.best.step && now.deleted > 0;
      out.push([micro(columnX(place) - TILE / 2 + 0.5), micro(y + 0.5), TILE - 1, 25, best ? RED_COLOR : DIM_COLOR, micro(entry.gone * (best ? 1 : 0.55))]);
    });
  }
  out.push([LEFT + 272.5, 435.5, 21, 13, DIM_COLOR, 0.55], [LEFT + 377, 435, 21, 14, RED_COLOR, 1]);
  return out;
};
// Every path of a moment, as the box of what is filled or stroked: the line from each point to the next as far as it
// has grown, each point as a dot, green for the lowest loss once it is marked, the green ring growing around it, and the
// ring of the key.
const pathsAt = (now) => {
  const out = [];
  const path = (kind, box, color, alpha) => out.push([kind, ...box.map(micro), color, micro(alpha)]);
  now.points.forEach((point, place) => {
    if (place === 0 || point.shown <= 0) return;
    const [x0, y0] = [columnX(place - 1), lossY(now.points[place - 1].loss)];
    const [x, y] = tipOf(now, place);
    path('stroke', [Math.min(x0, x), Math.min(y0, y), Math.max(x0, x), Math.max(y0, y)], DIM_COLOR, 1);
  });
  now.points.forEach((point, place) => {
    if (point.shown <= 0) return;
    const [x, y] = tipOf(now, place);
    path('fill', [x - 3.5, y - 3.5, x + 3.5, y + 3.5], lowestShown(now, point) ? GREEN_COLOR : INK_COLOR, point.shown);
    if (lowestShown(now, point)) {
      const r = 8 * ease(now.ring);
      path('stroke', [x - r, y - r, x + r, y + r], GREEN_COLOR, now.ring);
    }
  });
  path('stroke', [LEFT + 613, 435, LEFT + 627, 449], GREEN_COLOR, 1);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1]) && within(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, align: item.align, color: item.color, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every tile, band, mark and grid line, every outline with the width of its line (2 px),
// and every dot, ring and line of the chart, a ring with its line; but the background, and the patches of background
// that the labels of the points are written on.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, grid: rect.color === GRID_COLOR, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.filter((stroke) => stroke.alpha > 0 && stroke.w > 0).map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`,
    left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
  ...drawn.paths.filter((path) => path.alpha > 0).map((path) => {
    const line = path.kind === 'stroke' && path.color === DIM_COLOR;
    const pad = path.kind === 'stroke' && !line ? 1 : 0;
    return { what: `a ${line ? 'line' : (path.kind === 'fill' ? 'dot' : 'ring')} at ${path.box[0]}, ${path.box[1]}`, line, left: path.box[0] - pad, right: path.box[2] + pad, top: path.box[1] - pad, bottom: path.box[3] + pad };
  }),
];
// A text written on a tile of its own, or inside the outline around it: centred on it, from its top to its foot within
// it, and 4 px clear of its sides.
const ownMark = (box, mark) => box.align === 'center' && within(box.x, (mark.left + mark.right) / 2, 1e-6) && mark.top <= box.top && box.bottom <= mark.bottom
  && box.left >= mark.left + 4 - 1e-9 && box.right <= mark.right - 4 + 1e-9;
// The label of a point is written on a patch of background drawn after the grid and the line of the loss, which covers
// them where they pass under it (the patch reaches 16 px each side of the point, from 22 px above it to 9 px above, and
// the label from 12.6 px each side, at most, from 20.19 px above it to 9.69 px above).
const LOSS_LABEL = /^\d\.\d\d$/;
const coveredUnder = (box, mark) => LOSS_LABEL.test(box.text) && (mark.grid || mark.line);
// At the moments given, every text and every mark keeps on the canvas, every text within the canvas less its margin,
// and no two texts touch, nor a text a mark but one it is written on. That holds where the figure rests, at the end of
// each step. In motion a tile being written drops from its point across the chart and the steps under it, carrying its
// step; so at every moment only the texts that stand where the finished picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay.data).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > W - LEFT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${W - LEFT}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) {
      for (const mark of marks) if (!ownMark(box, mark) && !coveredUnder(box, mark) && !clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
    }
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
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
// The order of the steps at every sampled moment, as the lesson's own run is held to it above: the chart and the rows
// before the first save; the saves one after another, four while the loss falls, two after it turns, the one where the
// rules part in a step of its own and the rest after it; the lowest loss marked once it is on the chart; the deletion of
// the best marked once the save where they part is complete; and each line after what it speaks of.
const orderHolds = (replay) => {
  const { label, timeline: laid } = replay;
  const count = replay.data.checkpoints.length;
  let apart = false;
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (let place = 1; place < count; place += 1) {
      assert.ok(now.points[place - 1].shown >= now.points[place].shown, `a save after the one before it, ${where}`);
      if (now.points[place].shown > 0) assert.equal(now.points[place - 1].shown, 1, `one save at a time, ${where}`);
    }
    if (now.points[0].shown === 1 && now.points[count - 1].shown === 0) apart = true;
    if (now.points[0].shown > 0) assert.deepEqual([now.axes, now.rows], [1, 1], `the chart and the rows before the first save, ${where}`);
    if (now.ring > 0) assert.equal(now.points[TURN].shown, 1, `the lowest loss is on the chart before it is marked, ${where}`);
    if (now.deleted > 0) assert.deepEqual([now.points[PART].shown, now.ring], [1, 1], `the save where the rules part is complete before the mark, ${where}`);
    if (now.shippedLine > 0) assert.equal(now.deleted, 1, where);
    if (now.points[PART + 1].shown > 0) assert.equal(now.shippedLine, 1, `the run goes on after the line, ${where}`);
    if (now.leftLine > 0 || now.pick > 0) assert.equal(now.points[count - 1].shown, 1, `the run is over before what is left is named, ${where}`);
    if (now.ruleLine > 0) assert.equal(now.leftLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  assert.ok(apart, `${label}: the saves come one after another`);
  assert.deepEqual(laid.beats.map((beat) => replay.at(beat.start + beat.duration - 1e-6).count), [0, TURN + 1, PART, PART + 1, count, count, count], `${label}: the saves of each step`);
  const parting = replay.at(beatIn(replay, 'parting').start + 2.5);
  assert.deepEqual([parting.count, parting.deleted, parting.points[PART + 1].shown], [PART + 1, 1, 0], `${label}: the save at which the rules part has a step to itself`);
  const turning = replay.at(beatIn(replay, 'turning').start + 4.4);
  assert.deepEqual(turning.shipped.map((entry) => entry.on), turning.rule.map((entry) => entry.on), `${label}: until then the two rows are the same`);
};
// The motion, as the lesson's own figure is held to it above: each point rides at the end of the line that grows to it
// from the point before; a checkpoint that is written drops straight down from its point on the chart into each row, and
// one that is deleted collapses about the middle of its row; the grid is drawn across; the green ring grows around the
// lowest loss; and in the totals a mark slides under each row to the best checkpoint left on disk.
const motionHolds = (replay) => {
  const { label, timeline: laid, data: input } = replay;
  const w = worked(input);
  const steps = input.checkpoints.map((checkpoint) => checkpoint.step);
  const columnOf = (x) => steps.findIndex((step, place) => within(x, columnX(place)));
  let riding = 0;
  const dropping = [0, 0];
  const collapsing = [0, 0];
  const lastY = new Map();
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const drawn = drawnFor(replay, t);
    const where = `${label} at ${t.toFixed(2)}`;
    // A dot that stands between two columns rides on the line that grows from the point before to the next point.
    const dots = drawn.paths.filter((path) => path.kind === 'fill' && within(path.box[2] - path.box[0], 7) && path.box[3] < 220);
    const between = dots.filter((dot) => columnOf((dot.box[0] + dot.box[2]) / 2) < 0);
    assert.ok(between.length <= 1, `${where}: one point on its way at a time`);
    for (const dot of between) {
      const [x, y] = [(dot.box[0] + dot.box[2]) / 2, (dot.box[1] + dot.box[3]) / 2];
      const place = Math.ceil((x - X0) / STEP);
      const share = (x - columnX(place - 1)) / STEP;
      const [from, to] = [lossY(input.checkpoints[place - 1].loss), lossY(input.checkpoints[place].loss)];
      assert.ok(place >= 1 && place < steps.length && share > 0 && share < 1 && within(y, from + (to - from) * share), `${where}: the point of step ${steps[place]} is on the line from the point before`);
      assert.ok(dots.filter((other) => other !== dot).every((other) => (other.box[0] + other.box[2]) / 2 < x), `${where}: the point on its way is the latest`);
      riding += 1;
    }
    // A tile stands under its step: in its row, on its way down from its point on the chart, or collapsing about the
    // middle of its row. The two tiles of a save drop together, the one into the row as shipped above the other.
    const falling = new Map();
    for (const rect of drawn.rects.filter((item) => item.color === CELL_COLOR && within(item.w, TILE))) {
      const place = columnOf(rect.x + TILE / 2);
      assert.ok(place >= 0, `${where}: a tile stands under a step`);
      if (within(rect.h, 26) && (within(rect.y, SHIPPED_Y) || within(rect.y, RULE_Y))) continue;
      if (within(rect.h, 26)) {
        const fromY = lossY(input.checkpoints[place].loss) - 13;
        assert.ok(rect.y >= fromY - 1e-6 && rect.y < RULE_Y, `${where}: the tile of step ${steps[place]} drops from its point`);
        falling.set(place, [...(falling.get(place) ?? []), rect.y]);
      } else {
        const middle = rect.y + rect.h / 2;
        const row = [SHIPPED_Y, RULE_Y].findIndex((y0) => within(middle, y0 + 13));
        assert.ok(rect.h > 0 && rect.h < 26 && row >= 0, `${where}: a deleted tile collapses about the middle of its row`);
        collapsing[row] += 1;
      }
    }
    for (const [place, tops] of falling) {
      assert.equal(tops.length, 2, `${where}: the tile of step ${steps[place]} drops into both rows at once`);
      tops.sort((one, other) => one - other).forEach((top, row) => {
        const key = `${place}|${row}`;
        assert.ok(top >= (lastY.get(key) ?? -Infinity) - 1e-9 && top <= [SHIPPED_Y, RULE_Y][row], `${where}: the tile of step ${steps[place]} only drops, into its row`);
        lastY.set(key, top);
        dropping[row] += 1;
      });
    }
  }
  assert.ok(riding > 3 * (steps.length - 1), `${label}: ${riding} points seen riding on their lines`);
  assert.ok(dropping.every((seen) => seen > 3 * steps.length) && collapsing.every((seen) => seen > 2 * (steps.length - w.keep - 1)), `${label}: tiles are seen dropping into each row (${dropping}) and collapsing (${collapsing})`);
  let drawing = 0;
  let before = 0;
  for (const t of momentsOf(laid, 'intro')) {
    const grid = drawnFor(replay, t).rects.filter((rect) => rect.color === GRID_COLOR);
    const across = columnX(steps.length - 1) + 34 - (X0 - 34);
    if (grid.length === 0) continue;
    assert.ok(grid.length === 3 && grid.every((rect) => within(rect.x, X0 - 34) && within(rect.w, grid[0].w)) && grid[0].w >= before - 1e-9 && grid[0].w <= across + 1e-9, `${label}: the grid is drawn across (${t})`);
    if (grid[0].w < across - 1) drawing += 1;
    before = grid[0].w;
  }
  assert.ok(drawing > 3 && within(before, columnX(steps.length - 1) + 34 - (X0 - 34)), `${label}: the grid is seen being drawn across`);
  let growing = 0;
  let radius = 0;
  const [bx, by] = [columnX(TURN), lossY(w.best.loss)];
  for (const t of momentsOf(laid, 'turning')) {
    const rings = drawnFor(replay, t).paths.filter((path) => path.kind === 'stroke' && path.color === GREEN_COLOR && path.box[3] < 220);
    if (rings.length === 0) continue;
    const [ring] = rings;
    assert.ok(rings.length === 1 && within((ring.box[0] + ring.box[2]) / 2, bx) && within((ring.box[1] + ring.box[3]) / 2, by), `${label}: the ring is around the lowest loss (${t})`);
    const r = (ring.box[2] - ring.box[0]) / 2;
    assert.ok(r >= radius - 1e-9 && r <= 8 + 1e-9, `${label}: the ring only grows (${t})`);
    if (r < 8 - 1e-6) growing += 1;
    radius = r;
  }
  assert.ok(growing > 3 && within(radius, 8), `${label}: the ring is seen growing to its full size`);
  const marks = (t) => drawnFor(replay, t).rects.filter((rect) => rect.w === 20 && rect.h === 3).map((rect) => [micro(rect.x + 10), rect.y, rect.color]);
  assert.deepEqual(marks(laid.duration), [[micro(columnX(steps.indexOf(w.leftShipped.step))), SHIPPED_Y + PICK_Y, AMBER_COLOR], [micro(columnX(steps.indexOf(w.leftRule.step))), RULE_Y + PICK_Y, GREEN_COLOR]], `${label}: the marks at the end`);
  assert.deepEqual(marks(beatIn(replay, 'totals').start + 0.3), [], label);
  const half = marks(beatIn(replay, 'totals').start + 1.0);
  assert.ok(half.length === 2 && half[0][0] > columnX(0) && half[0][0] < columnX(steps.indexOf(w.leftShipped.step)) && half[1][0] > columnX(0) && half[1][0] < columnX(steps.indexOf(w.leftRule.step)), `${label}: half way, the marks are on their way`);
};

const PUBLISHED = [
  "A fine-tuning run saves a checkpoint after each of its 10 evaluations, and deletes old ones to save disk.",
  "The loss falls from 1.92 to 1.07. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 2000, 3000 and 4000.",
  "From step 4000 on the loss rises. After step 6000 both rules still keep the same checkpoints: 4000, 5000 and 6000.",
  "After step 7000 they part. As shipped, step 4000 is deleted: the lowest loss of the run. The rule keeps 4000, 5000 and 6000, and 7000 as the latest.",
  "The loss keeps rising. As shipped the disk follows it: 8000, 9000 and 10000. With the rule only the latest checkpoint changes.",
  "At the end the lowest loss on disk is 1.31 as shipped, and 1.07 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
  "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 2, steps 2000, 3000 and 5000 stay.",
];
const PUBLISHED_TEXTS = [
  ["the evaluation loss of a run, and the checkpoints that are left on disk",28,30,"#e9edf6"],
  ["1.0",134,208,"#9aa5bd"],
  ["1.5",134,137,"#9aa5bd"],
  ["2.0",134,66,"#9aa5bd"],
  ["loss",28,66,"#e9edf6"],
  ["step",28,230,"#e9edf6"],
  ["1000",176,230,"#9aa5bd"],
  ["2000",249,230,"#9aa5bd"],
  ["3000",322,230,"#9aa5bd"],
  ["4000",395,230,"#9aa5bd"],
  ["5000",468,230,"#9aa5bd"],
  ["6000",541,230,"#9aa5bd"],
  ["7000",614,230,"#9aa5bd"],
  ["8000",687,230,"#9aa5bd"],
  ["9000",760,230,"#9aa5bd"],
  ["10000",833,230,"#9aa5bd"],
  ["1.92",176,61.360000000000014,"#e9edf6"],
  ["1.41",249,133.78,"#e9edf6"],
  ["1.18",322,166.44,"#e9edf6"],
  ["1.07",395,182.06,"#62d98a"],
  ["1.11",468,176.38,"#e9edf6"],
  ["1.16",541,169.28,"#e9edf6"],
  ["1.24",614,157.92000000000002,"#e9edf6"],
  ["1.31",687,147.98,"#e9edf6"],
  ["1.42",760,132.36,"#e9edf6"],
  ["1.55",833,113.89999999999999,"#e9edf6"],
  ["on disk",28,252,"#e9edf6"],
  ["as shipped",28,279,"#f0b94b"],
  ["with the rule",28,317,"#62d98a"],
  ["deleted",395,279,"#e2606c"],
  ["8000",687,281,"#e9edf6"],
  ["9000",760,281,"#e9edf6"],
  ["10000",833,281,"#e9edf6"],
  ["4000",395,319,"#e9edf6"],
  ["5000",468,319,"#e9edf6"],
  ["6000",541,319,"#e9edf6"],
  ["10000",833,319,"#e9edf6"],
  ["as shipped, step 4000 is deleted after the save at step 7000: it had the lowest loss of the run, 1.07",28,352,"#e2606c"],
  ["at the end the lowest loss on disk as shipped is 1.31, at step 8000",28,370,"#e2606c"],
  ["with the rule it is 1.07, at step 4000: the 3 lowest losses and the latest checkpoint are on disk",28,388,"#62d98a"],
  ["practice: step 4000 has a loss that is not a number. With room for 2, steps 2000 3000 5000 stay",28,406,"#f0b94b"],
  ["as shipped",58,446,"#9aa5bd"],
  ["with the rule",194,446,"#9aa5bd"],
  ["deleted",330,446,"#9aa5bd"],
  ["the best checkpoint, deleted",436,446,"#9aa5bd"],
  ["the lowest loss of the run",666,446,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'd52ff146c173b815afc5c9b8231feafa3a135e1d1c2e022caf8d6bc41914ddfb';
const FURTHER_CAPTIONS = [
  [
    "A fine-tuning run saves a checkpoint after each of its 9 evaluations, and deletes old ones to save disk.",
    "The loss falls from 1.48 to 1.18. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 500, 750 and 1000.",
    "From step 1000 on the loss rises. After step 1500 both rules still keep the same checkpoints: 1000, 1250 and 1500.",
    "After step 1750 they part. As shipped, step 1000 is deleted: the lowest loss of the run. The rule keeps 1000, 1250 and 1500, and 1750 as the latest.",
    "The loss keeps rising. As shipped the disk follows it: 1750, 2000 and 2250. With the rule only the latest checkpoint changes.",
    "At the end the lowest loss on disk is 1.27 as shipped, and 1.18 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
    "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 2, steps 500, 750 and 1250 stay.",
  ],
  [
    "A fine-tuning run saves a checkpoint after each of its 8 evaluations, and deletes old ones to save disk.",
    "The loss falls from 1.97 to 1.19. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 4000, 6000 and 8000.",
    "From step 8000 on the loss rises. After step 12000 both rules still keep the same checkpoints: 8000, 10000 and 12000.",
    "After step 14000 they part. As shipped, step 8000 is deleted: the lowest loss of the run. The rule keeps 8000, 10000 and 12000, and 14000 as the latest.",
    "The loss keeps rising. As shipped the disk follows it: 12000, 14000 and 16000. With the rule only the latest checkpoint changes.",
    "At the end the lowest loss on disk is 1.30 as shipped, and 1.19 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
    "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 3, steps 4000, 8000, 10000 and 12000 stay.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    assert.deepEqual(replay.trace, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(replay.trace, input, label);
    assert.deepEqual(Object.keys(input), ['keep', 'checkpoints', 'practice'], label);
    const { keep, checkpoints } = input;
    const steps = stepsOf(checkpoints);
    for (let count = 0; count <= checkpoints.length; count += 1) {
      for (const room of [1, 2, 3, 5, 12]) {
        assert.deepEqual(kept(checkpoints.slice(0, count), room), bestAndLatest(checkpoints.slice(0, count), room), `${label}: kept of ${count} with room for ${room}`);
        assert.deepEqual(keptShipped(checkpoints.slice(0, count), room), latest(steps.slice(0, count), room), label);
      }
    }
    assert.deepEqual(run(checkpoints, keep, kept).map((kept_, place) => kept_.join(' ') === kept(checkpoints.slice(0, place + 1), keep).join(' ')), checkpoints.map(() => true),
      `${label}: saved and deleted one by one, the same steps as with every checkpoint at hand`);
    const failed = practiceRun(input);
    for (let count = 0; count <= failed.length; count += 1) {
      for (const room of [1, 2, 3, 6]) assert.deepEqual(keptUsable(failed.slice(0, count), room), bestAndLatest(failed.slice(0, count), room), `${label}: kept_usable of ${count} with room for ${room}`);
    }
    assert.deepEqual([lowest(checkpoints, steps), lowest(checkpoints, [])], [lowestOf(checkpoints, steps), null], label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another run than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.checkpoints.length, input.checkpoints[1].step - input.checkpoints[0].step, input.checkpoints.map((checkpoint) => checkpoint.loss).join(' '),
    built.best.step, built.best.loss, built.partedAt, built.shipped.at(-1).join(' '), built.rule.at(-1).join(' '), built.leftShipped.loss, built.practice.failed.join(' '), built.practice.kept.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's ten checkpoints; the shallow nine, every 250 steps, whose best, 1.18 at step 1000, is deleted as shipped
  // after the save at step 1750, and whose practice keeps its failed latest checkpoint; the steep eight, every 2000
  // steps, whose best, 1.19 at step 8000, is deleted after the save at step 14000.
  assert.deepEqual(replays.map(({ trace: built }) => [built.checkpoints.length, `${built.checkpoints[0].step}..${built.checkpoints.at(-1).step}`, `${built.best.step} ${two(built.best.loss)}`, built.partedAt,
    built.shipped.at(-1).join(' '), `${built.leftShipped.step} ${two(built.leftShipped.loss)}`, built.rule.at(-1).join(' '), `${built.practice.keep}: ${built.practice.failed.join(' ')} | ${built.practice.kept.join(' ')}`]), [
    [10, '1000..10000', '4000 1.07', 7000, '8000 9000 10000', '8000 1.31', '4000 5000 6000 10000', '2: 4000 | 2000 3000 5000'],
    [9, '250..2250', '1000 1.18', 1750, '1750 2000 2250', '1750 1.27', '1000 1250 1500 2250', '2: 1250 | 500 750 1250'],
    [8, '2000..16000', '8000 1.19', 14000, '12000 14000 16000', '12000 1.30', '8000 10000 12000 16000', '3: 6000 | 4000 8000 10000 12000'],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: the saves come one after another, each step has its saves, and a mark or a line comes after what it speaks of', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: after every save the tiles of the two rows are the steps kept, and the outlines are the deleted ones', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const steps = stepsOf(input.checkpoints);
    let checked = 0;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const moment = replay.at(t);
      if (moment.count === 0 || moment.points.some((point) => point.shown > 0 && point.shown < 1)) continue;
      checked += 1;
      const on = (row) => row.filter((entry) => entry.on === 1).map((entry) => entry.step);
      const gone = (row) => row.filter((entry) => entry.gone === 1).map((entry) => entry.step);
      assert.deepEqual(on(moment.shipped), w.shipped[moment.count - 1], `${label}: as shipped after ${moment.count} saves`);
      assert.deepEqual(on(moment.rule), w.rule[moment.count - 1], `${label}: with the rule after ${moment.count} saves`);
      assert.deepEqual(gone(moment.shipped), steps.slice(0, moment.count).filter((step) => !w.shipped[moment.count - 1].includes(step)), label);
      assert.deepEqual(gone(moment.rule), steps.slice(0, moment.count).filter((step) => !w.rule[moment.count - 1].includes(step)), label);
      for (const entry of [...moment.shipped, ...moment.rule]) assert.ok(entry.on + entry.gone <= 1 && (entry.on === 0 || entry.on === 1), label);
    }
    assert.ok(checked > 300, `${label}: ${checked} moments between saves were compared`);
    const drawn = drawnFor(replay, replay.timeline.duration);
    const row = (y) => drawn.texts.filter((entry) => entry.y === y + 19 && entry.x >= columnX(0) - 1).map((entry) => Number(entry.text));
    assert.deepEqual([row(SHIPPED_Y), row(RULE_Y)], [w.shipped.at(-1), w.rule.at(-1)], label);
    const red = drawn.strokes.filter((rect) => rect.color === RED_COLOR && rect.y < 400);
    assert.deepEqual(red.map((rect) => [micro(rect.x + TILE / 2 - 0.5), rect.y]), [[columnX(steps.indexOf(w.best.step)), SHIPPED_Y + 0.5]], `${label}: one red outline, in the row as shipped, under the best step`);
    assert.deepEqual(drawn.texts.filter((entry) => entry.text === 'deleted' && entry.y < 400).map((entry) => [entry.x, entry.color]), [[columnX(steps.indexOf(w.best.step)), RED_COLOR]], label);
    assert.equal(drawn.strokes.filter((rect) => rect.color === DIM_COLOR && rect.y < 400).length, (steps.length - w.keep - 1) + (steps.length - w.keep - 1), `${label}: every other deleted checkpoint is outlined, in each row`);
  }
});

test('each further input: the points of the chart are the losses, each above its step, and only the lowest is green', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const end = replay.at(replay.timeline.duration);
    const drawn = drawnFor(replay, replay.timeline.duration);
    assert.deepEqual(end.points.map((point) => [point.step, point.loss]), input.checkpoints.map((checkpoint) => [checkpoint.step, checkpoint.loss]), label);
    const labels = drawn.texts.filter((entry) => LOSS_LABEL.test(entry.text) && entry.y < 220);
    assert.deepEqual(labels.map((entry) => entry.text), input.checkpoints.map((checkpoint) => two(checkpoint.loss)), label);
    labels.forEach((entry, place) => {
      assert.equal(entry.x, columnX(place), label);
      assert.ok(within(entry.y + 12, lossY(input.checkpoints[place].loss), 1e-9), `${label}: a label stands just above its point`);
      assert.equal(entry.color, input.checkpoints[place].step === w.best.step ? GREEN_COLOR : INK_COLOR, `${label}: green for the lowest loss of the run only`);
    });
    const heights = input.checkpoints.map((checkpoint) => lossY(checkpoint.loss));
    assert.equal(heights.indexOf(Math.max(...heights)), TURN, `${label}: the lowest loss is the lowest point`);
    assert.ok(heights.every((y) => y >= TOP && y <= BOTTOM), `${label}: every point is on the chart`);
    assert.deepEqual(drawn.texts.filter((entry) => entry.y === BOTTOM + 26 && entry.x >= columnX(0)).map((entry) => Number(entry.text)), stepsOf(input.checkpoints), `${label}: the steps along the bottom`);
    assert.deepEqual(drawn.texts.filter((entry) => entry.y === 406).map((entry) => entry.text), [practiceLineOf(end.practice)], `${label}: the practice line, written by the function the limit measures`);
  }
});

test('each further input: each point rides on the line growing to it, a checkpoint drops into each row and collapses when deleted, the grid is drawn across, the ring grows around the lowest loss, and a mark slides to the best left', () => {
  for (const replay of further()) motionHolds(replay);
});

test('each further input: every sampled moment has a point and two tiles for each checkpoint, values in range, and only deletions taken back', () => {
  for (const replay of further()) {
    const count = replay.data.checkpoints.length;
    let before = null;
    const peaked = new Set();
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.deepEqual([now.points.length, now.shipped.length, now.rule.length], [count, count, count], replay.label);
      assert.ok(now.caption.length > 20, replay.label);
      const rising = [now.axes, now.rows, now.ring, now.deleted, now.pick, now.shippedLine, now.leftLine, now.ruleLine, now.practiceLine, ...now.points.map((point) => point.shown),
        ...now.shipped.map((entry) => entry.gone), ...now.rule.map((entry) => entry.gone)];
      const ons = [...now.shipped, ...now.rule].map((entry) => entry.on);
      for (const value of [...rising, ...ons]) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) {
        rising.forEach((value, index) => assert.ok(value >= before.rising[index], `${replay.label}: nothing but a deleted checkpoint is taken back at ${t.toFixed(2)}`));
        ons.forEach((value, index) => {
          if (value < before.ons[index]) peaked.add(index);
          if (peaked.has(index)) assert.ok(value <= before.ons[index], `${replay.label}: a deleted checkpoint never comes back at ${t.toFixed(2)}`);
        });
      }
      before = { rising, ons };
    }
    const start = replay.at(0);
    assert.ok(start.points.every((point) => point.shown === 0) && [...start.shipped, ...start.rule].every((entry) => entry.on === 0 && entry.gone === 0), replay.label);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.count, end.axes, end.rows, end.ring, end.deleted, end.pick, end.shippedLine, end.leftLine, end.ruleLine, end.practiceLine], [count, 1, 1, 1, 1, 1, 1, 1, 1, 1], replay.label);
    const w = worked(replay.data);
    assert.deepEqual([end.best, end.leftShipped, end.leftRule, end.partedAt, end.practice, end.keep], [w.best, w.leftShipped, w.leftRule, w.partedAt, w.practice, w.keep], replay.label);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay.data).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every rectangle, outline, dot, ring and line stands where its part of the picture is, as far grown and as solid', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now), `${where}: the rectangles`);
      assert.deepEqual(drawn.strokes.map((stroke) => [micro(stroke.x), micro(stroke.y), micro(stroke.w), micro(stroke.h), stroke.color, micro(stroke.alpha)]), strokesAt(now), `${where}: the outlines`);
      assert.deepEqual(drawn.paths.map((path) => [path.kind, ...path.box.map(micro), path.color, micro(path.alpha)]), pathsAt(now), `${where}: the dots, rings and lines`);
    }
  }
});

test('each further input ends on the picture its run gives, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// run, the shallow run or the steep one with changes, a path and a value each (GONE takes the name away), or
// a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "nightly"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input whose checkpoints are named saves", "base": "lesson", "changes": [[["saves"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}]], [["checkpoints"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [3, [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], {"keep": 2, "run": [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 4000, "loss": null}, {"step": 5000, "loss": 1.15}]}], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "checkpoints.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "a keep of 0, which the functions refuse", "base": "lesson", "changes": [[["keep"], 0]], "key": "keep"},
  {"name": "a keep of -3", "base": "lesson", "changes": [[["keep"], -3]], "key": "keep"},
  {"name": "a keep of 2.5", "base": "lesson", "changes": [[["keep"], 2.5]], "key": "keep"},
  {"name": "a keep of true, which Python counts as 1", "base": "lesson", "changes": [[["keep"], true]], "key": "keep"},
  {"name": "a keep given as text", "base": "lesson", "changes": [[["keep"], "3"]], "key": "keep"},
  {"name": "a keep of null", "base": "lesson", "changes": [[["keep"], null]], "key": "keep"},
  {"name": "a keep of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["keep"], 3.0]], "key": null},
  {"name": "a keep of 1, where the rules part after the fifth save", "base": "lesson", "changes": [[["keep"], 1]], "key": "parted"},
  {"name": "a keep of 2, where the rules part after the sixth save", "base": "lesson", "changes": [[["keep"], 2]], "key": "parted"},
  {"name": "a keep of 4, where as shipped the best is still on disk where the rules part", "base": "lesson", "changes": [[["keep"], 4]], "key": "deleted"},
  {"name": "a keep of 5, where the rules part after the eighth save", "base": "lesson", "changes": [[["keep"], 5]], "key": "parted"},
  {"name": "a keep of 10, where the rules never part", "base": "lesson", "changes": [[["keep"], 10]], "key": "parted"},
  {"name": "a keep of 1e300, where the rules never part", "base": "lesson", "changes": [[["keep"], 1e+300]], "key": "parted"},
  {"name": "seven checkpoints, one too few", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}]]], "key": "checkpoints"},
  {"name": "eight checkpoints, the fewest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}]]], "key": null},
  {"name": "the lesson's ten checkpoints, the most there can be", "base": "lesson", "changes": [], "key": null},
  {"name": "eleven checkpoints, one too many", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}, {"step": 11000, "loss": 1.68}]]], "key": "checkpoints"},
  {"name": "no checkpoints", "base": "lesson", "changes": [[["checkpoints"], []]], "key": "checkpoints"},
  {"name": "checkpoints as an object", "base": "lesson", "changes": [[["checkpoints"], {"1000": 1.92}]], "key": "checkpoints"},
  {"name": "checkpoints as null", "base": "lesson", "changes": [[["checkpoints"], null]], "key": "checkpoints"},
  {"name": "one checkpoint", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}]]], "key": "checkpoints"},
  {"name": "checkpoints as a text of nine characters", "base": "lesson", "changes": [[["checkpoints"], "1.92 1.41"]], "key": "checkpoints"},
  {"name": "checkpoints as an object with a length of 8", "base": "lesson", "changes": [[["checkpoints"], {"length": 8}]], "key": "checkpoints"},
  {"name": "a checkpoint without its loss", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], "@gone@"]], "key": "checkpoint"},
  {"name": "a checkpoint with a further field", "base": "lesson", "changes": [[["checkpoints", 4, "accuracy"], 0.71]], "key": "checkpoint"},
  {"name": "a checkpoint that is a list", "base": "lesson", "changes": [[["checkpoints", 4], [5000, 1.11]]], "key": "checkpoint"},
  {"name": "a checkpoint that is null", "base": "lesson", "changes": [[["checkpoints", 9], null]], "key": "checkpoint"},
  {"name": "a step of 0", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 0]], "key": "step"},
  {"name": "a step of 1000.5", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 1000.5]], "key": "step"},
  {"name": "a step given as text", "base": "lesson", "changes": [[["checkpoints", 2, "step"], "3000"]], "key": "step"},
  {"name": "a step of true", "base": "lesson", "changes": [[["checkpoints", 0, "step"], true]], "key": "step"},
  {"name": "a step of 100000000, nine digits", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 100000000]], "key": "step"},
  {"name": "a step of 1000.0, which JSON reads as 1000", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 1000.0]], "key": null},
  {"name": "steps of eight digits, the largest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 99999990, "loss": 1.92}, {"step": 99999991, "loss": 1.41}, {"step": 99999992, "loss": 1.18}, {"step": 99999993, "loss": 1.07}, {"step": 99999994, "loss": 1.11}, {"step": 99999995, "loss": 1.16}, {"step": 99999996, "loss": 1.24}, {"step": 99999997, "loss": 1.31}, {"step": 99999998, "loss": 1.42}, {"step": 99999999, "loss": 1.55}]]], "key": null},
  {"name": "steps from 1 that rise by 1, the smallest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1, "loss": 1.92}, {"step": 2, "loss": 1.41}, {"step": 3, "loss": 1.18}, {"step": 4, "loss": 1.07}, {"step": 5, "loss": 1.11}, {"step": 6, "loss": 1.16}, {"step": 7, "loss": 1.24}, {"step": 8, "loss": 1.31}, {"step": 9, "loss": 1.42}, {"step": 10, "loss": 1.55}]]], "key": null},
  {"name": "steps that do not rise evenly", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 12000]], "key": "steps"},
  {"name": "steps that fall", "base": "lesson", "changes": [[["checkpoints"], [{"step": 10000, "loss": 1.92}, {"step": 9000, "loss": 1.41}, {"step": 8000, "loss": 1.18}, {"step": 7000, "loss": 1.07}, {"step": 6000, "loss": 1.11}, {"step": 5000, "loss": 1.16}, {"step": 4000, "loss": 1.24}, {"step": 3000, "loss": 1.31}, {"step": 2000, "loss": 1.42}, {"step": 1000, "loss": 1.55}]]], "key": "steps"},
  {"name": "two checkpoints at the same step", "base": "lesson", "changes": [[["checkpoints", 1, "step"], 1000]], "key": "steps"},
  {"name": "steps that rise by the same amount but for the last", "base": "steep", "changes": [[["checkpoints", 7, "step"], 16001]], "key": "steps"},
  {"name": "a loss of 0.98, below the chart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 0.98]], "key": "loss"},
  {"name": "a loss of 2.01, above the chart", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2.01]], "key": "loss"},
  {"name": "a loss of 1.075, with three decimals", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.075]], "key": "loss"},
  {"name": "a loss of 1.125, which Python and JavaScript would round apart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.125]], "key": "loss"},
  {"name": "a loss of 1.0000000000000002", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.0000000000000002]], "key": "loss"},
  {"name": "a loss given as text", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], "1.16"]], "key": "loss"},
  {"name": "a loss of null", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], null]], "key": "loss"},
  {"name": "a loss of true", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], true]], "key": "loss"},
  {"name": "a loss of 2, the top of the chart", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2]], "key": null},
  {"name": "a lowest loss of 1, the foot of the chart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1]], "key": null},
  {"name": "a loss of 1.1, written with one decimal", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.1]], "key": null},
  {"name": "a practice without its keep", "base": "lesson", "changes": [[["practice", "keep"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "note"], "failed"]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [2, [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 4000, "loss": null}, {"step": 5000, "loss": 1.15}]]]], "key": "practice"},
  {"name": "a practice run that is an object", "base": "lesson", "changes": [[["practice", "run"], {"1000": 1.2}]], "key": "practice run"},
  {"name": "a practice run that is null", "base": "lesson", "changes": [[["practice", "run"], null]], "key": "practice run"},
  {"name": "a practice checkpoint without its step", "base": "lesson", "changes": [[["practice", "run", 1, "step"], "@gone@"]], "key": "practice run"},
  {"name": "a practice checkpoint that is a number", "base": "lesson", "changes": [[["practice", "run", 1], 2000]], "key": "practice run"},
  {"name": "practice steps that fall", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": null}, {"step": 1000, "loss": 1.15}]]], "key": "practice steps"},
  {"name": "two practice checkpoints at the same step", "base": "lesson", "changes": [[["practice", "run", 2, "step"], 2000]], "key": "practice steps"},
  {"name": "a practice step of 2.5", "base": "lesson", "changes": [[["practice", "run", 0, "step"], 2.5]], "key": "practice steps"},
  {"name": "a practice step of nine digits", "base": "lesson", "changes": [[["practice", "run", 4, "step"], 100000000]], "key": "practice steps"},
  {"name": "a practice step given as text", "base": "lesson", "changes": [[["practice", "run", 0, "step"], "1000"]], "key": "practice steps"},
  {"name": "practice steps that rise unevenly, as a run may save", "base": "lesson", "changes": [[["practice", "run", 2, "step"], 3500]], "key": null},
  {"name": "a practice with no failed evaluation", "base": "lesson", "changes": [[["practice", "run", 3, "loss"], 1.3]], "key": "practice losses"},
  {"name": "a practice with two failed evaluations", "base": "lesson", "changes": [[["practice", "run", 1, "loss"], null]], "key": "practice losses"},
  {"name": "a practice loss given as text", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], "1.2"]], "key": "practice losses"},
  {"name": "a practice loss of true", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], true]], "key": "practice losses"},
  {"name": "an empty practice run", "base": "lesson", "changes": [[["practice", "run"], []]], "key": "practice losses"},
  {"name": "a practice loss of 0.5, below any loss of the chart, which the practice does not draw", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], 0.5]], "key": null},
  {"name": "a practice keep of 0", "base": "lesson", "changes": [[["practice", "keep"], 0]], "key": "practice keep"},
  {"name": "a practice keep of 6, more than the five checkpoints of its run", "base": "lesson", "changes": [[["practice", "keep"], 6]], "key": "practice keep"},
  {"name": "a practice keep of 2.5", "base": "lesson", "changes": [[["practice", "keep"], 2.5]], "key": "practice keep"},
  {"name": "a practice keep of true", "base": "lesson", "changes": [[["practice", "keep"], true]], "key": "practice keep"},
  {"name": "a practice keep given as text", "base": "lesson", "changes": [[["practice", "keep"], "2"]], "key": "practice keep"},
  {"name": "a practice keep of 5, every checkpoint of its run", "base": "lesson", "changes": [[["practice", "keep"], 5]], "key": null},
  {"name": "a practice keep of 2.0, which JSON reads as 2", "base": "lesson", "changes": [[["practice", "keep"], 2.0]], "key": null},
  {"name": "the lowest loss at the third checkpoint", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.2]], "key": "turn"},
  {"name": "the lowest loss at the fifth checkpoint", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.05]], "key": "turn"},
  {"name": "a lowest loss given twice, at the third and the fourth checkpoint", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.07]], "key": "turn"},
  {"name": "a lowest loss given twice, at the fourth and the fifth checkpoint", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.07]], "key": "rise"},
  {"name": "a loss that rises at the second save", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95]], "key": "fall"},
  {"name": "a loss that holds at the third save", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.41]], "key": "fall"},
  {"name": "a loss that rises at the third save and falls to the lowest at the fourth", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.5]], "key": "fall"},
  {"name": "a loss that falls again at the ninth save", "base": "lesson", "changes": [[["checkpoints", 8, "loss"], 1.28]], "key": "rise"},
  {"name": "a loss that holds at the tenth save", "base": "lesson", "changes": [[["checkpoints", 9, "loss"], 1.42]], "key": "rise"},
  {"name": "a fifth loss above the second, where the rules part after the fifth save", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 1.92], [["checkpoints", 1, "loss"], 1.41], [["checkpoints", 2, "loss"], 1.18], [["checkpoints", 3, "loss"], 1.07], [["checkpoints", 4, "loss"], 1.45], [["checkpoints", 5, "loss"], 1.5], [["checkpoints", 6, "loss"], 1.55], [["checkpoints", 7, "loss"], 1.6], [["checkpoints", 8, "loss"], 1.65], [["checkpoints", 9, "loss"], 1.7]], "key": "parted"},
  {"name": "a sixth loss above the third, where the rules part after the sixth save", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.2]], "key": "parted"},
  {"name": "a sixth loss equal to the third, which the earlier step wins", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.18]], "key": "parted"},
  {"name": "a sixth loss just under the third", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.17]], "key": null},
  {"name": "a fifth loss just under the second", "base": "shallow", "changes": [[["checkpoints", 4, "loss"], 1.2], [["checkpoints", 5, "loss"], 1.21]], "key": null},
  {"name": "a keep of 5 with a seventh loss above the second", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 1.92], [["checkpoints", 1, "loss"], 1.41], [["checkpoints", 2, "loss"], 1.18], [["checkpoints", 3, "loss"], 1.07], [["checkpoints", 4, "loss"], 1.11], [["checkpoints", 5, "loss"], 1.16], [["checkpoints", 6, "loss"], 1.45], [["checkpoints", 7, "loss"], 1.5], [["checkpoints", 8, "loss"], 1.55], [["checkpoints", 9, "loss"], 1.6], [["keep"], 5]], "key": "deleted"},
  {"name": "a practice run of one failed checkpoint", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": null}]}]], "key": "practice kept"},
  {"name": "room for 1 in a practice whose latest checkpoint is its best", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": null}, {"step": 3000, "loss": 1.0}]}]], "key": "practice kept"},
  {"name": "room for 1 in the lesson's practice", "base": "lesson", "changes": [[["practice", "keep"], 1]], "key": null},
  {"name": "a practice run of two, the failed one and one that worked", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": 1.3}, {"step": 2000, "loss": null}]}]], "key": null},
  {"name": "a line of the practice of 133 characters, the longest there can be", "base": null, "input": {"keep": 3, "checkpoints": [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], "practice": {"keep": 8, "run": [{"step": 9998, "loss": 1.0}, {"step": 9999, "loss": 1.01}, {"step": 10000, "loss": 1.02}, {"step": 10001, "loss": 1.03}, {"step": 10002, "loss": 1.04}, {"step": 10003, "loss": 1.05}, {"step": 10004, "loss": 1.06}, {"step": 10005, "loss": 1.07}, {"step": 10006, "loss": null}]}}, "key": null},
  {"name": "a line of the practice of 134 characters, past the margin", "base": null, "input": {"keep": 3, "checkpoints": [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], "practice": {"keep": 8, "run": [{"step": 9999, "loss": 1.0}, {"step": 10000, "loss": 1.01}, {"step": 10001, "loss": 1.02}, {"step": 10002, "loss": 1.03}, {"step": 10003, "loss": 1.04}, {"step": 10004, "loss": 1.05}, {"step": 10005, "loss": 1.06}, {"step": 10006, "loss": 1.07}, {"step": 10007, "loss": null}]}}, "key": "line"},
  {"name": "a further field and a keep of 0, refused at the fields first", "base": "lesson", "changes": [[["note"], "nightly"], [["keep"], 0]], "key": "fields"},
  {"name": "a keep of 0 and seven checkpoints, refused at the keep first", "base": "lesson", "changes": [[["keep"], 0], [["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}]]], "key": "keep"},
  {"name": "eleven checkpoints, one without its loss, refused at their count first", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}, {"step": 11000}]]], "key": "checkpoints"},
  {"name": "a checkpoint without its loss and a step of 0, refused at the checkpoint first", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], "@gone@"], [["checkpoints", 0, "step"], 0]], "key": "checkpoint"},
  {"name": "a step of 2.5 among steps that do not rise evenly, refused at the step first", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 2.5]], "key": "step"},
  {"name": "steps that fall and a loss of 0.5, refused at the steps first", "base": "lesson", "changes": [[["checkpoints"], [{"step": 10000, "loss": 0.5}, {"step": 9000, "loss": 1.41}, {"step": 8000, "loss": 1.18}, {"step": 7000, "loss": 1.07}, {"step": 6000, "loss": 1.11}, {"step": 5000, "loss": 1.16}, {"step": 4000, "loss": 1.24}, {"step": 3000, "loss": 1.31}, {"step": 2000, "loss": 1.42}, {"step": 1000, "loss": 1.55}]]], "key": "steps"},
  {"name": "a loss of 2.5 and a practice without its keep, refused at the loss first", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2.5], [["practice", "keep"], "@gone@"]], "key": "loss"},
  {"name": "a practice with a further field and its run null, refused at the practice first", "base": "lesson", "changes": [[["practice", "note"], "failed"], [["practice", "run"], null]], "key": "practice"},
  {"name": "a practice checkpoint without its loss in steps that fall, refused at the run first", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": null}, {"step": 1}]]], "key": "practice run"},
  {"name": "practice steps that fall and no failed evaluation, refused at the steps first", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": 1.3}, {"step": 1000, "loss": 1.15}]]], "key": "practice steps"},
  {"name": "two failed evaluations and a practice keep of 0, refused at the losses first", "base": "lesson", "changes": [[["practice", "run", 1, "loss"], null], [["practice", "keep"], 0]], "key": "practice losses"},
  {"name": "a practice keep of 0 and the lowest loss at the fifth checkpoint, refused at the keep first", "base": "lesson", "changes": [[["practice", "keep"], 0], [["checkpoints", 4, "loss"], 1.05]], "key": "practice keep"},
  {"name": "the lowest loss at the third checkpoint and a rise at the second save, refused at the turn first", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95], [["checkpoints", 3, "loss"], 1.2]], "key": "turn"},
  {"name": "a rise at the second save and a fall at the ninth, refused at the fall first", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95], [["checkpoints", 8, "loss"], 1.28]], "key": "fall"},
  {"name": "a fall at the ninth save with a keep of 2, refused at the rise first", "base": "lesson", "changes": [[["checkpoints", 8, "loss"], 1.28], [["keep"], 2]], "key": "rise"},
  {"name": "a keep of 5 that leaves the best on disk past the seventh save, refused at the parting first", "base": "lesson", "changes": [[["keep"], 5]], "key": "parted"},
  {"name": "a keep of 4 and a practice where one step stays, refused at the best first", "base": "lesson", "changes": [[["keep"], 4], [["practice", "keep"], 1], [["practice", "run"], [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": null}, {"step": 3000, "loss": 1.0}]]], "key": "deleted"},
  {"name": "the shallow run with a keep of 2", "base": "shallow", "changes": [[["keep"], 2]], "key": "parted"},
  {"name": "the steep run with its failed evaluation last", "base": "steep", "changes": [[["practice", "run", 2, "loss"], 1.4], [["practice", "run", 5, "loss"], null]], "key": null},
  {"name": "the steep run with ten checkpoints", "base": "steep", "changes": [[["checkpoints"], [{"step": 2000, "loss": 1.97}, {"step": 4000, "loss": 1.58}, {"step": 6000, "loss": 1.36}, {"step": 8000, "loss": 1.19}, {"step": 10000, "loss": 1.21}, {"step": 12000, "loss": 1.3}, {"step": 14000, "loss": 1.52}, {"step": 16000, "loss": 1.86}, {"step": 18000, "loss": 1.9}, {"step": 20000, "loss": 1.95}]]], "key": null},
  {"name": "the steep run falling again at its last save", "base": "steep", "changes": [[["checkpoints", 7, "loss"], 1.5]], "key": "rise"},
];
const BASES = { lesson: data, shallow: ALTERNATES[0], steep: ALTERNATES[1] };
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
  "an input with a further field": "the input holds exactly keep, checkpoints and practice",
  "an input without its practice": "the input holds exactly keep, checkpoints and practice",
  "an input whose checkpoints are named saves": "the input holds exactly keep, checkpoints and practice",
  "a list for an input": "the input holds exactly keep, checkpoints and practice",
  "null for an input": "the input holds exactly keep, checkpoints and practice",
  "a text for an input": "the input holds exactly keep, checkpoints and practice",
  "an empty object for an input": "the input holds exactly keep, checkpoints and practice",
  "a keep of 0, which the functions refuse": "the keep is 0: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep of -3": "the keep is -3: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep of 2.5": "the keep is 2.5: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep of true, which Python counts as 1": "the keep is true: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep given as text": "the keep is \"3\": a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep of null": "the keep is null: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "a keep of 1, where the rules part after the fifth save": "the two rules part after the save at step 5000, checkpoint 5: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 2, where the rules part after the sixth save": "the two rules part after the save at step 6000, checkpoint 6: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 4, where as shipped the best is still on disk where the rules part": "as shipped the best checkpoint, step 4000, is still on disk after the save at step 7000, where the rules part: it is deleted there, as the third step says",
  "a keep of 5, where the rules part after the eighth save": "the two rules part after the save at step 8000, checkpoint 8: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 10, where the rules never part": "the two rules never part: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 1e300, where the rules never part": "the two rules never part: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "seven checkpoints, one too few": "there are 7 checkpoints: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "eleven checkpoints, one too many": "there are 11 checkpoints: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "no checkpoints": "there are 0 checkpoints: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "checkpoints as an object": "the checkpoints are {\"1000\":1.92}: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "checkpoints as null": "the checkpoints are null: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "one checkpoint": "there is 1 checkpoint: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "checkpoints as a text of nine characters": "the checkpoints are \"1.92 1.41\": a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "checkpoints as an object with a length of 8": "the checkpoints are {\"length\":8}: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "a checkpoint without its loss": "checkpoint 5 is {\"step\":5000}: exactly a step and a loss",
  "a checkpoint with a further field": "checkpoint 5 is {\"step\":5000,\"loss\":1.11,\"accuracy\":0.71}: exactly a step and a loss",
  "a checkpoint that is a list": "checkpoint 5 is [5000,1.11]: exactly a step and a loss",
  "a checkpoint that is null": "checkpoint 10 is null: exactly a step and a loss",
  "a step of 0": "the step of checkpoint 1 is 0: a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "a step of 1000.5": "the step of checkpoint 1 is 1000.5: a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "a step given as text": "the step of checkpoint 3 is \"3000\": a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "a step of true": "the step of checkpoint 1 is true: a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "a step of 100000000, nine digits": "the step of checkpoint 10 is 100000000: a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "steps that do not rise evenly": "the steps are 1000 2000 3000 4000 5000 6000 7000 8000 9000 12000: they rise by the same amount at every save, as the chart sets the saves the same distance apart",
  "steps that fall": "the steps are 10000 9000 8000 7000 6000 5000 4000 3000 2000 1000: they rise by the same amount at every save, as the chart sets the saves the same distance apart",
  "two checkpoints at the same step": "the steps are 1000 1000 3000 4000 5000 6000 7000 8000 9000 10000: they rise by the same amount at every save, as the chart sets the saves the same distance apart",
  "steps that rise by the same amount but for the last": "the steps are 2000 4000 6000 8000 10000 12000 14000 16001: they rise by the same amount at every save, as the chart sets the saves the same distance apart",
  "a loss of 0.98, below the chart": "the loss of checkpoint 4 is 0.98: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of 2.01, above the chart": "the loss of checkpoint 1 is 2.01: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of 1.075, with three decimals": "the loss of checkpoint 4 is 1.075: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of 1.125, which Python and JavaScript would round apart": "the loss of checkpoint 4 is 1.125: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of 1.0000000000000002": "the loss of checkpoint 4 is 1.0000000000000002: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss given as text": "the loss of checkpoint 6 is \"1.16\": a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of null": "the loss of checkpoint 6 is null: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a loss of true": "the loss of checkpoint 6 is true: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a practice without its keep": "the practice is {\"run\":[{\"step\":1000,\"loss\":1.2},{\"step\":2000,\"loss\":1},{\"step\":3000,\"loss\":1.1},{\"step\":4000,\"loss\":null},{\"step\":5000,\"loss\":1.15}]}: exactly a keep and a run",
  "a practice with a further field": "the practice is {\"keep\":2,\"run\":[{\"step\":1000,\"loss\":1.2},{\"step\":2000,\"loss\":1},{\"step\":3000,\"loss\":1.1},{\"step\":4000,\"loss\":null},{\"step\":5000,\"loss\":1.15}],\"note\":\"failed\"}: exactly a keep and a run",
  "a practice that is null": "the practice is null: exactly a keep and a run",
  "a practice that is a list": "the practice is [2,[{\"step\":1000,\"loss\":1.2},{\"step\":2000,\"loss\":1},{\"step\":3000,\"loss\":1.1},{\"step\":4000,\"loss\":null},{\"step\":5000,\"loss\":1.15}]]: exactly a keep and a run",
  "a practice run that is an object": "the run of the practice is {\"1000\":1.2}: a list of checkpoints, each exactly a step and a loss",
  "a practice run that is null": "the run of the practice is null: a list of checkpoints, each exactly a step and a loss",
  "a practice checkpoint without its step": "the run of the practice is [{\"step\":1000,\"loss\":1.2},{\"loss\":1},{\"step\":3000,\"loss\":1.1},{\"step\":4000,\"loss\":null},{\"step\":5000,\"loss\":1.15}]: a list of checkpoints, each exactly a step and a loss",
  "a practice checkpoint that is a number": "the run of the practice is [{\"step\":1000,\"loss\":1.2},2000,{\"step\":3000,\"loss\":1.1},{\"step\":4000,\"loss\":null},{\"step\":5000,\"loss\":1.15}]: a list of checkpoints, each exactly a step and a loss",
  "practice steps that fall": "the steps of the practice are [5000,4000,3000,2000,1000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "two practice checkpoints at the same step": "the steps of the practice are [1000,2000,2000,4000,5000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "a practice step of 2.5": "the steps of the practice are [2.5,2000,3000,4000,5000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "a practice step of nine digits": "the steps of the practice are [1000,2000,3000,4000,100000000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "a practice step given as text": "the steps of the practice are [\"1000\",2000,3000,4000,5000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "a practice with no failed evaluation": "the losses of the practice are [1.2,1,1.1,1.3,1.15]: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "a practice with two failed evaluations": "the losses of the practice are [1.2,null,1.1,null,1.15]: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "a practice loss given as text": "the losses of the practice are [\"1.2\",1,1.1,null,1.15]: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "a practice loss of true": "the losses of the practice are [true,1,1.1,null,1.15]: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "an empty practice run": "the losses of the practice are []: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "a practice keep of 0": "the keep of the practice is 0: a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "a practice keep of 6, more than the five checkpoints of its run": "the keep of the practice is 6: a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "a practice keep of 2.5": "the keep of the practice is 2.5: a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "a practice keep of true": "the keep of the practice is true: a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "a practice keep given as text": "the keep of the practice is \"2\": a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "the lowest loss at the third checkpoint": "the lowest loss of the run, 1.11, is that of checkpoint 5, at step 5000: of checkpoint 4, as the first step shows the loss falling over four saves to it",
  "the lowest loss at the fifth checkpoint": "the lowest loss of the run, 1.05, is that of checkpoint 5, at step 5000: of checkpoint 4, as the first step shows the loss falling over four saves to it",
  "a lowest loss given twice, at the third and the fourth checkpoint": "the lowest loss of the run, 1.07, is that of checkpoint 3, at step 3000: of checkpoint 4, as the first step shows the loss falling over four saves to it",
  "a lowest loss given twice, at the fourth and the fifth checkpoint": "the loss goes from 1.07 to 1.07 at the save at step 5000: it rises at every save after the lowest, as the steps after it say",
  "a loss that rises at the second save": "the loss goes from 1.92 to 1.95 at the save at step 2000: it falls at every save to the lowest, as the first step says",
  "a loss that holds at the third save": "the loss goes from 1.41 to 1.41 at the save at step 3000: it falls at every save to the lowest, as the first step says",
  "a loss that rises at the third save and falls to the lowest at the fourth": "the loss goes from 1.41 to 1.50 at the save at step 3000: it falls at every save to the lowest, as the first step says",
  "a loss that falls again at the ninth save": "the loss goes from 1.31 to 1.28 at the save at step 9000: it rises at every save after the lowest, as the steps after it say",
  "a loss that holds at the tenth save": "the loss goes from 1.42 to 1.42 at the save at step 10000: it rises at every save after the lowest, as the steps after it say",
  "a fifth loss above the second, where the rules part after the fifth save": "the two rules part after the save at step 5000, checkpoint 5: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a sixth loss above the third, where the rules part after the sixth save": "the two rules part after the save at step 6000, checkpoint 6: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a sixth loss equal to the third, which the earlier step wins": "the two rules part after the save at step 6000, checkpoint 6: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 5 with a seventh loss above the second": "as shipped the best checkpoint, step 4000, is still on disk after the save at step 7000, where the rules part: it is deleted there, as the third step says",
  "a practice run of one failed checkpoint": "with room for 1, only step 1000 of the practice stays: two or more, as the practice names the steps that stay",
  "room for 1 in a practice whose latest checkpoint is its best": "with room for 1, only step 3000 of the practice stays: two or more, as the practice names the steps that stay",
  "a line of the practice of 134 characters, past the margin": "the line of the practice has 134 characters: at most 133, which written from 28 px end at 865.9, within the canvas less its margin, 872",
  "a further field and a keep of 0, refused at the fields first": "the input holds exactly keep, checkpoints and practice",
  "a keep of 0 and seven checkpoints, refused at the keep first": "the keep is 0: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer",
  "eleven checkpoints, one without its loss, refused at their count first": "there are 11 checkpoints: a list of 8 to 10, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900",
  "a checkpoint without its loss and a step of 0, refused at the checkpoint first": "checkpoint 5 is {\"step\":5000}: exactly a step and a loss",
  "a step of 2.5 among steps that do not rise evenly, refused at the step first": "the step of checkpoint 10 is 2.5: a whole number from 1 to 99999999, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7",
  "steps that fall and a loss of 0.5, refused at the steps first": "the steps are 10000 9000 8000 7000 6000 5000 4000 3000 2000 1000: they rise by the same amount at every save, as the chart sets the saves the same distance apart",
  "a loss of 2.5 and a practice without its keep, refused at the loss first": "the loss of checkpoint 1 is 2.5: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals",
  "a practice with a further field and its run null, refused at the practice first": "the practice is {\"keep\":2,\"run\":null,\"note\":\"failed\"}: exactly a keep and a run",
  "a practice checkpoint without its loss in steps that fall, refused at the run first": "the run of the practice is [{\"step\":5000,\"loss\":1.2},{\"step\":4000,\"loss\":1},{\"step\":3000,\"loss\":1.1},{\"step\":2000,\"loss\":null},{\"step\":1}]: a list of checkpoints, each exactly a step and a loss",
  "practice steps that fall and no failed evaluation, refused at the steps first": "the steps of the practice are [5000,4000,3000,2000,1000]: whole numbers from 1 to 99999999 that rise at every save, as each names one checkpoint and the latest is the last",
  "two failed evaluations and a practice keep of 0, refused at the losses first": "the losses of the practice are [1.2,null,1.1,null,1.15]: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number",
  "a practice keep of 0 and the lowest loss at the fifth checkpoint, refused at the keep first": "the keep of the practice is 0: a whole number from 1 to 5, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them",
  "the lowest loss at the third checkpoint and a rise at the second save, refused at the turn first": "the lowest loss of the run, 1.11, is that of checkpoint 5, at step 5000: of checkpoint 4, as the first step shows the loss falling over four saves to it",
  "a rise at the second save and a fall at the ninth, refused at the fall first": "the loss goes from 1.92 to 1.95 at the save at step 2000: it falls at every save to the lowest, as the first step says",
  "a fall at the ninth save with a keep of 2, refused at the rise first": "the loss goes from 1.31 to 1.28 at the save at step 9000: it rises at every save after the lowest, as the steps after it say",
  "a keep of 5 that leaves the best on disk past the seventh save, refused at the parting first": "the two rules part after the save at step 8000, checkpoint 8: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "a keep of 4 and a practice where one step stays, refused at the best first": "as shipped the best checkpoint, step 4000, is still on disk after the save at step 7000, where the rules part: it is deleted there, as the third step says",
  "the shallow run with a keep of 2": "the two rules part after the save at step 1500, checkpoint 6: after checkpoint 7, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself",
  "the steep run falling again at its last save": "the loss goes from 1.52 to 1.50 at the save at step 16000: it rises at every save after the lowest, as the steps after it say",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['keep', /^the keep is /],
  ['checkpoints', /^(there (is 1 checkpoint|are \d+ checkpoints)|the checkpoints are .*): a list of 8 to 10, /],
  ['checkpoint', /^checkpoint \d+ is /],
  ['step', /^the step of checkpoint \d+ is /],
  ['steps', /^the steps are .*: they rise by the same amount at every save, /],
  ['loss', /^the loss of checkpoint \d+ is /],
  ['practice', /^the practice is /],
  ['practice run', /^the run of the practice is /],
  ['practice steps', /^the steps of the practice are /],
  ['practice losses', /^the losses of the practice are /],
  ['practice keep', /^the keep of the practice is /],
  ['turn', /^the lowest loss of the run, \d\.\d\d, is that of checkpoint \d+, at step \d+: /],
  ['fall', /^the loss goes from \d\.\d\d to \d\.\d\d at the save at step \d+: it falls at every save to the lowest, /],
  ['rise', /^the loss goes from \d\.\d\d to \d\.\d\d at the save at step \d+: it rises at every save after the lowest, /],
  ['parted', /^(the two rules never part|the two rules part after the save at step \d+, checkpoint \d+): after checkpoint 7, /],
  ['deleted', /^as shipped the best checkpoint, step \d+, is still on disk after the save at step \d+, where the rules part: /],
  ['practice kept', /^with room for \d+, only step \d+ of the practice stays: /],
  ['line', /^the line of the practice has \d+ characters: /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these checkpoints cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [126, 126]);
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
    // A run drawn at an edge is traced as it is worked out here, its captions' claims hold and say what those come to,
    // it finishes on the texts that gives, and it keeps every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the run comes to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 20, 'Twenty inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The chart has room for 10 columns: the tenth stands at 833 px, its tiles from 803 to 863, and an eleventh would stand
  // at 906, past the canvas at 900. A step written on its tile keeps 4 px clear of each side: 8 digits take 50.4 px at
  // 0.6 em of 10.5 px, and 9 would take 56.7. The chart draws the loss from 1.0 at its foot, 204 px, to 2.0 at its top,
  // 62 px, and the label of a loss of 2.0, 12 px above its point, keeps clear of the title. A line of 133 characters
  // written from 28 px ends at 865.9, within 872, and one of 134 at 872.2.
  assert.ok(columnX(MOST - 1) === 833 && columnX(MOST - 1) + TILE / 2 === 863 && columnX(MOST) === 906 && columnX(MOST) > W);
  assert.ok(8 * 0.6 * 10.5 + 2 * 4 <= TILE && 9 * 0.6 * 10.5 + 2 * 4 > TILE && String(MOST_STEP).length === 8);
  assert.ok(lossY(FLOOR) === BOTTOM && lossY(CEILING) === TOP && lossY(CEILING) - 12 - 0.78 * 10.5 > 30 + 0.22 * 13);
  assert.ok(28 + LONGEST_LINE * 0.6 * 10.5 <= W - LEFT && 28 + (LONGEST_LINE + 1) * 0.6 * 10.5 > W - LEFT);
  assert.deepEqual([FEWEST, MOST, TURN, PART, LONGEST_LINE], [8, 10, 3, 6, 133]);
  for (const name of ['a keep of 3.0, which JSON reads as 3', 'eight checkpoints, the fewest there can be', "the lesson's ten checkpoints, the most there can be",
    'a step of 1000.0, which JSON reads as 1000', 'steps of eight digits, the largest there can be', 'steps from 1 that rise by 1, the smallest there can be',
    'a loss of 2, the top of the chart', 'a lowest loss of 1, the foot of the chart', 'a loss of 1.1, written with one decimal', 'practice steps that rise unevenly, as a run may save',
    'a practice loss of 0.5, below any loss of the chart, which the practice does not draw', 'a practice keep of 5, every checkpoint of its run', 'a practice keep of 2.0, which JSON reads as 2',
    'a sixth loss just under the third', 'a fifth loss just under the second', "room for 1 in the lesson's practice", 'a practice run of two, the failed one and one that worked',
    'a line of the practice of 133 characters, the longest there can be', 'the steep run with its failed evaluation last', 'the steep run with ten checkpoints']) {
    assert.ok(drawn.includes(name), name);
  }
});

// Every run of six to eleven checkpoints with a keep from 1 to 6 and steps of one digit to nine, and every practice run
// of up to eleven checkpoints with its failed evaluation at every place, or none, every keep from none to one more than
// it has checkpoints, and steps of one digit to nine: the model draws exactly those the limits allow, worked out here
// from the steps kept and the lines they give, and refuses every other. The loss of a run falls to the fourth checkpoint
// and rises after it, as the lesson's does; the usable losses of a practice rise, so that the best are the earliest.
// Every caption is read at most at 60 characters a second, and the picture keeps every text and mark on the canvas,
// every text within its margin, and all of them apart.
test('the further inputs: every count the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const V = [1.92, 1.41, 1.18, 1.07, 1.11, 1.16, 1.24, 1.31, 1.42, 1.55, 1.68];
  let allowed = 0;
  let fastest = 0;
  let longest = 0;
  const allowedOf = (input, what, shaped) => {
    const w = shaped ? worked(input) : null;
    const steps = shaped ? w.checkpoints.map((checkpoint) => checkpoint.step) : [];
    const allow = shaped && steps.indexOf(w.best.step) === TURN && steps.indexOf(w.partedAt) === PART && !w.shipped[PART].includes(w.best.step)
      && w.practice.kept.length >= 2 && practiceTextOf(w).length <= LONGEST_LINE;
    if (!allow) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      return null;
    }
    allowed += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    longest = Math.max(longest, practiceTextOf(w).length);
    return replay;
  };
  for (let count = 6; count <= 11; count += 1) {
    for (let keep = 1; keep <= 6; keep += 1) {
      for (let digits = 1; digits <= 9; digits += 1) {
        const first = 10 ** (digits - 1);
        const input = { keep, checkpoints: V.slice(0, count).map((loss, place) => ({ step: first + place, loss })), practice: structuredClone(data.practice) };
        const what = `${count} checkpoints from step ${first}, room for ${keep}`;
        const replay = allowedOf(input, what, count >= 8 && count <= 10 && first + count - 1 <= 99999999);
        if (replay) keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
      }
    }
  }
  const runs = allowed;
  for (let count = 0; count <= 11; count += 1) {
    for (let digits = 1; digits <= 9; digits += 1) {
      for (let failedAt = -1; failedAt < count; failedAt += 1) {
        for (let room = 0; room <= count + 1; room += 1) {
          const first = 10 ** (digits - 1);
          const practice = { keep: room, run: Array.from({ length: count }, (_, place) => ({ step: first + place, loss: place === failedAt ? null : 1 + place / 100 })) };
          const input = { keep: data.keep, checkpoints: structuredClone(data.checkpoints), practice };
          const what = `a practice of ${count} from step ${first}, failed at ${failedAt}, room for ${room}`;
          const replay = allowedOf(input, what, first + count - 1 <= 99999999 && failedAt >= 0 && room >= 1 && room <= count);
          if (replay) keepsApart(replay, what, [replay.timeline.duration]);
        }
      }
    }
  }
  assert.deepEqual([runs, allowed - runs], [24, 3407], 'the counts allowed: of the runs, and of the practices');
  assert.deepEqual([longest, LONGEST_LINE], [131, 133], 'the longest line of the practice in the sweep, and the limit the edge inputs reach');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
