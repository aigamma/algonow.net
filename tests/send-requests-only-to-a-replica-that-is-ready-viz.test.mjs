// The lesson animation must replay the real rollout: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, alive, ready, serving, route, failed, verdictShipped, verdictOf, start, timeX, barY,
  X_NOTE, X_NAME, X_TIME, PER_SECOND, X_COUNT, SHIPPED_TOP, RULED_TOP, ROW, BAR, AXIS_Y, W, H } from '../scenarios/send-requests-only-to-a-replica-that-is-ready/visuals/readyNotAliveModel.js';

const at = (relative) => new URL(`../scenarios/send-requests-only-to-a-replica-that-is-ready/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('rollout.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const ROLLOUT = data.rollout;
const SECONDS = data.seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', READY = '#3d4b6b', LOADING = '#1f2a40', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second) => Math.abs(first - second) < 1e-6;
const fine = (value) => Math.round(value * 1000) / 1000;
// The state of a replica in a second, in one word, and the failed requests counted from the states.
const stateOf = ([begins, up, loaded], second) => (second >= begins && second < up ? 'down' : (second >= up && second < loaded ? 'loading' : 'ready'));
function failedAnother(rollout, first, last, sentTo) {
  let count = 0;
  for (let second = first; second <= last; second += 1) {
    const chosen = rollout.map(([name, times]) => [name, stateOf(times, second)]).filter(([, word]) => sentTo.includes(word));
    if (chosen.length === 0 || chosen[second % chosen.length][1] !== 'ready') count += 1;
  }
  return count;
}
// Seeded rollouts: one to five replicas with any three seconds in order.
function rolloutsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => Array.from({ length: 1 + next(5) }, (unused, place) => { const begins = next(61); const up = begins + [0, 1, 5, 9][next(4)]; return [`r${place}`, [begins, up, up + [0, 1, 20, 45][next(4)]]]; }));
}
// A start of a replica another way: second by second, with the process coming up again after every restart.
function startAnother(load, every, giveUp, restartWhen) {
  let since = 0;
  let restarts = 0;
  for (let second = 1; second <= giveUp; second += 1) {
    if (second % every !== 0) continue;
    if (second - since >= load) return [since + load, restarts];
    if (restartWhen(second - since)) { restarts += 1; since = second; }
  }
  return [null, restarts];
}
// A context that writes down what is drawn: texts, filled rectangles, and frames, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// Where a second stands across, and where the bar of a replica stands in a band, worked out here from the scale.
const X = (second) => 100 + 3.8 * second;
const Y = (top, index) => top + 26 * index;
const barsOf = (picture, color) => picture.rects.filter((rect) => rect.color === color && rect.h === BAR && rect.y < 376).map((rect) => [fine(rect.x), rect.y, fine(rect.w)]);
const ticksOf = (picture) => picture.rects.filter((rect) => rect.color === RED && rect.w === 1 && rect.y < 376).map((rect) => [fine(rect.x), rect.y, rect.h]);
const playheads = (picture) => picture.rects.filter((rect) => rect.color === INK && rect.w === 1 && rect.y < 376).map((rect) => [fine(rect.x), rect.y, rect.h]);
const framesOf = (picture) => picture.frames.filter((frame) => frame.y < 376).map((frame) => [fine(frame.x), frame.y, fine(frame.w), frame.h, frame.color]);
const countsOf = (picture) => picture.written.filter((entry) => entry.x === X_COUNT).map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The requests that fail as shipped, worked out here: while a replica loads and all three are alive, the request
// of a second goes to the replica whose place is what the second leaves when it is divided by three.
const LOST = ROLLOUT.flatMap(([, [, up, loaded]], index) => Array.from({ length: loaded - up }, (unused, place) => up + place).filter((second) => second % 3 === index).map((second) => [second, index]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.stretches.map((stretch) => stretch.shipped), trace.stretches.map((stretch) => stretch.ruled), trace.lost.length, trace.shipped, trace.ruled, trace.practice.rows], [[0, 15, 0, 0, 15, 0, 0, 15, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], 45, 45, 0,
    [[20, [20, 0], [20, 0]], [45, [null, 20], [45, 0]], [90, [null, 20], [90, 0]], [200, [null, 20], [null, 4]]]]);
  assert.deepEqual(trace.lost.map(([second, name]) => [second, ROLLOUT.findIndex((replica) => replica[0] === name)]), [...LOST].sort((first, second) => first[0] - second[0]), 'every third request of each loading stretch, and each went to the loading replica');
  for (const rollout of [ROLLOUT, ...rolloutsOf(110, 400)]) {
    for (let second = 0; second <= 130; second += 7) {
      for (const [name, times] of rollout) assert.deepEqual([alive(times, second), ready(times, second)], [stateOf(times, second) !== 'down', stateOf(times, second) === 'ready'], `${name} in second ${second}`);
      assert.deepEqual([serving(rollout, second, alive), serving(rollout, second, ready)], [rollout.filter(([, times]) => stateOf(times, second) !== 'down').map(([name]) => name), rollout.filter(([, times]) => stateOf(times, second) === 'ready').map(([name]) => name)]);
    }
    assert.deepEqual([failed(rollout, 0, 130, alive), failed(rollout, 0, 130, ready)], [failedAnother(rollout, 0, 130, ['ready', 'loading']), failedAnother(rollout, 0, 130, ['ready'])], JSON.stringify(rollout));
    assert.ok(failed(rollout, 0, 130, ready) <= failed(rollout, 0, 130, alive), 'requests sent only to ready replicas never fail more often');
  }
  const together = [['a', [0, 5, 50]], ['b', [10, 15, 60]], ['c', [20, 25, 70]]];
  assert.deepEqual([failed(together, 0, 79, ready), failed(together, 0, 79, alive), route(21, ['b', 'c']), route(21, []), route(7, ['a', 'b', 'c']), failed(ROLLOUT, 10, 9, alive)], [30, 49, 'c', null, 'b', 0], 'when all three load at once, no way of routing helps for 30 seconds');
  for (const load of [1, 20, 30, 31, 45, 90, 120, 121, 150, 151, 200, 700]) {
    for (const every of [10, 30, 45]) {
      assert.deepEqual(start(load, every, 600, verdictShipped), startAnother(load, every, 600, () => true), `as shipped, a load of ${load} looked at every ${every}`);
      for (const limit of [60, 120, 240]) assert.deepEqual(start(load, every, 600, verdictOf(limit)), startAnother(load, every, 600, (waited) => waited > limit), `a load of ${load}, every ${every}, a limit of ${limit}`);
    }
  }
  const verdict = verdictOf(120);
  assert.deepEqual([[true, false, 20], [false, false, 20], [true, false, 130], [true, true, 500], [true, false, 120], [false, true, 5]].map((given) => verdict(...given)), ['leave', 'restart', 'restart', 'leave', 'leave', 'restart']);
  assert.deepEqual([ROLLOUT, SECONDS, data.practice], [[['a', [0, 5, 50]], ['b', [60, 65, 110]], ['c', [120, 125, 170]]], 180, { limit: 120, every: 30, giveUp: 600, loads: [20, 45, 90, 200] }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['rollout', 'shipped', 'count', 'ruled', 'none', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['3 replicas are restarted one after another. Each is between two processes for 5 seconds, and then loads its model for 45: alive, and not ready', 'the replicas take turns, so every third one goes to the replica that is still loading, and fails',
    '45 of 180 requests failed: 15 for each restart', 'By the rule, requests go only to replicas that are ready', '0 of 180 requests failed. The rule adds no capacity: for 150 of the 180 seconds, 2 replicas carry what 3 carried',
    '45 failed when the balancer asked whether a replica is alive, and 0 when it asked whether it is ready', 'a model that loads in 45 seconds is restarted 20 times and never ready. Restarted only when it is not alive, or stuck for more than 120 seconds, it is ready at second 45']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['a rolling restart of 3 replicas, and one request in every second for 180 seconds', 'a        0               5              50', '5 to 49     a b c   b c     15                 0', '120 to 124  a b     a b     0                  0',
    'as shipped: 45 of 180 requests failed: each went to a replica that was alive and not ready', 'by the rule: 0 of 180 requests failed']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the supervisor looks every 30 seconds; the limit is 120 seconds', 'a model that loads in 45 seconds: ready at second 45, 0 restarts', 'a model that loads in 200 seconds: not ready after 600 seconds, 4 restarts']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each replica is a bar in both bands: light where it is ready, dark where it loads, and empty between two processes', () => {
  const start110 = drawn(endOf('rollout'));
  const light = [];
  const dark = [];
  ROLLOUT.forEach(([, [begins, up, loaded]], index) => {
    for (const top of [SHIPPED_TOP, RULED_TOP]) {
      if (begins > 0) light.push([fine(X(0)), Y(top, index), fine(3.8 * begins)]);
      light.push([fine(X(loaded)), Y(top, index), fine(3.8 * (180 - loaded))]);
      dark.push([fine(X(up)), Y(top, index), fine(3.8 * (loaded - up))]);
    }
  });
  assert.deepEqual([barsOf(start110, READY), barsOf(start110, LOADING)], [light, dark], 'ready before the restart and after the model is loaded, loading in between, and no bar for the seconds without a process');
  assert.deepEqual(start110.written.filter((entry) => entry.x === X_NAME).map((entry) => [entry.text, entry.y, entry.color]), ROLLOUT.flatMap(([name], index) => [[name, Y(SHIPPED_TOP, index) + 12, INK], [name, Y(RULED_TOP, index) + 12, INK]]));
  assert.deepEqual([start110.written.filter((entry) => entry.y === AXIS_Y).map((entry) => [entry.text, fine(entry.x)]), start110.written.filter((entry) => entry.x === X_NOTE && entry.y > 60 && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color])],
    [[['0', 100], ['30', 214], ['60', 328], ['90', 442], ['120', 556], ['150', 670], ['180', 784], ['seconds', 802]], [['as shipped: sent to every replica that is alive', SHIPPED_TOP - 14, RED], ['by the rule: sent only to replicas that are ready', RULED_TOP - 14, GREEN]]]);
  assert.deepEqual([ticksOf(start110).length, framesOf(start110).length, countsOf(start110).length, playheads(start110).length], [0, 0, 0, 0], 'no request is sent yet');
  const some = drawn(beatOf('rollout').start + 0.4 + 1.17);
  assert.deepEqual([[...new Set(some.written.filter((entry) => entry.x === X_NAME).map((entry) => entry.text))], fine(some.written.filter((entry) => entry.x === X_NAME).at(-1).alpha)], [['a', 'b'], 0.35], 'the replicas come in one after another');
  assert.deepEqual([timeX(0), timeX(180), barY(SHIPPED_TOP, 2), barY(RULED_TOP, 0), X_TIME, PER_SECOND, ROW], [X(0), X(180), SHIPPED_TOP + 52, RULED_TOP, 100, 3.8, 26]);
  assert.ok(BAR < ROW && barY(SHIPPED_TOP, 2) + BAR + 20 < RULED_TOP - 14 && barY(RULED_TOP, 2) + BAR + 8 < AXIS_Y - 10 && AXIS_Y + 10 < 376 && X_NAME + 12 < X_TIME && timeX(180) + 8 < X_COUNT && X_COUNT + 9 * 6.3 * 1.1 + 12 < W && PER_SECOND * 5 > 12,
    'the bands and the counts stand clear of each other, and the five seconds without a process are wide enough to see');
});

test('as shipped a red tick stands for every request that failed, in the row of the loading replica that it went to', () => {
  const tickAt = ([second, index]) => [fine(X(second) + 3.8 / 2 - 0.5), Y(SHIPPED_TOP, index), BAR];
  const half = drawn(beatOf('shipped').start + 0.5 + 1.7);
  assert.deepEqual([ticksOf(half), playheads(half)], [LOST.filter(([second]) => second < 90).map(tickAt), [[fine(X(90)), SHIPPED_TOP - 4, 3 * ROW]]], 'halfway, the time stands at second 90: the 15 requests of the first restart and 8 of the second have failed');
  const end = drawn(endOf('shipped'));
  assert.deepEqual([ticksOf(end), ticksOf(end).length, playheads(end).length], [LOST.map(tickAt), 45, 0], 'when the time has run to the end, every failed request has its tick and the line of the time is gone');
  const counted = drawn(endOf('count'));
  assert.deepEqual([countsOf(counted), playheads(counted).length, ticksOf(counted).length], [[['15 failed', Y(SHIPPED_TOP, 0) + 12, RED], ['15 failed', Y(SHIPPED_TOP, 1) + 12, RED], ['15 failed', Y(SHIPPED_TOP, 2) + 12, RED]], 0, 45], 'each replica failed 15 requests while it was loading');
  for (const [x, y] of ticksOf(counted)) {
    const index = (y - SHIPPED_TOP) / ROW;
    const [, [, up, loaded]] = ROLLOUT[index];
    assert.ok(x > X(up) && x < X(loaded), 'every tick stands in the dark part of its row');
  }
  assert.deepEqual([LOST.length, LOST.filter(([, index]) => index === 0).map(([second]) => second).slice(0, 3), framesOf(counted).length], [45, [6, 9, 12], 0]);
});

test('by the rule a loading replica is sent nothing: a green frame closes it off, and no request fails', () => {
  const half = drawn(beatOf('ruled').start + 0.5 + 1.7);
  assert.deepEqual([framesOf(half), playheads(half)], [[[fine(X(5)), Y(RULED_TOP, 0), fine(3.8 * 45), BAR, GREEN], [fine(X(65)), Y(RULED_TOP, 1), fine(3.8 * 25), BAR, GREEN]], [[fine(X(90)), RULED_TOP - 4, 3 * ROW]]],
    'halfway, the first loading stretch is closed off, the second as far as the time has run, and the third not yet');
  const end = drawn(endOf('ruled'));
  assert.deepEqual(framesOf(end), ROLLOUT.map(([, [, up, loaded]], index) => [fine(X(up)), Y(RULED_TOP, index), fine(3.8 * (loaded - up)), BAR, GREEN]), 'a frame around the whole dark part of each row');
  const none = drawn(endOf('none'));
  assert.deepEqual([countsOf(none).filter(([, , color]) => color === GREEN), ticksOf(none).filter(([, y]) => y >= RULED_TOP).length, ticksOf(none).length, playheads(none).length],
    [[['0 failed', Y(RULED_TOP, 0) + 12, GREEN], ['0 failed', Y(RULED_TOP, 1) + 12, GREEN], ['0 failed', Y(RULED_TOP, 2) + 12, GREEN]], 0, 45, 0], 'no tick stands in the lower band');
  assert.deepEqual([failedAnother(ROLLOUT, 0, 179, ['ready']), Array.from({ length: 180 }, (unused, second) => ROLLOUT.filter(([, times]) => stateOf(times, second) === 'ready').length).filter((count) => count === 2).length], [0, 150], 'for 150 of the 180 seconds two replicas are ready, and they take every request');
});

test('the steps come in order: the rollout, the requests as shipped, their count, the requests by the rule, their count, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.bars >= 0 && now.bars <= 3 + 1e-9 && now.shippedTime <= 180 + 1e-9 && now.ruledTime <= 180 + 1e-9, where);
    if (now.shippedTime > 0) assert.ok(near(now.bars, 3), where);
    if (now.shippedCount > 0) assert.ok(near(now.shippedTime, 180), where);
    if (now.ruledTime > 0) assert.equal(now.shippedCount, 1, where);
    if (now.ruledCount > 0) assert.ok(near(now.ruledTime, 180), where);
    if (now.shippedLine > 0) assert.equal(now.ruledCount, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A tick never stands ahead of the time, and a frame never reaches past it.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const where = `at ${t.toFixed(1)}`;
    const now = scene(t);
    assert.equal(ticksOf(picture).length, LOST.filter(([second]) => second < now.shippedTime).length, where);
    for (const [x, , w] of framesOf(picture)) assert.ok(x + w <= X(now.ruledTime) + 0.01, where);
    assert.equal(playheads(picture).length, (now.shippedTime > 0 && now.shippedTime < 180 ? 1 : 0) + (now.ruledTime > 0 && now.ruledTime < 180 ? 1 : 0), where);
    if (countsOf(picture).some(([, , color]) => color === RED)) assert.equal(ticksOf(picture).length, 45, where);
    if (countsOf(picture).some(([, , color]) => color === GREEN)) assert.equal(framesOf(picture).length, 3, where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('none'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before both counts are written, and the practice variation waits for its own step');
});

test('the final scene holds both bands with their counts and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.bars, end.shippedTime, end.shippedCount, end.ruledTime, end.ruledCount, end.shippedLine, end.ruleLine, end.practiceLine], [3, 180, 1, 180, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.bars, now.shippedTime, now.shippedCount, now.ruledTime, now.ruledCount, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a replica that is alive is not yet ready: where do the requests of a rolling restart go?', 'a row is a replica over 180 seconds, one request arrives in every second, and a red tick is a request that failed',
    'as shipped: 45 of 180 requests failed: each went to a replica that was alive and not ready', 'by the rule: 0 of 180 requests failed; a loading replica is sent nothing, and is not restarted',
    'practice: a supervisor that restarts only what is not alive or stuck: a model of 45 seconds is ready at second 45', 'ready', 'alive, and loading its model', 'no process', 'a request that failed', 'sent no requests']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.color, rect.w, rect.h]), last.frames.filter((frame) => frame.y > 400).map((frame) => [frame.color, frame.w, frame.h]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[READY, 22, 12], [LOADING, 22, 12], [RED, 1, 12]], [[DIM, 22, 12], [GREEN, 22, 12]], [['ready', DIM], ['alive, and loading its model', DIM], ['no process', DIM], ['a request that failed', DIM], ['sent no requests', DIM]]], 'the key names the three states of a replica, a failed request, and a replica that is sent nothing');
  assert.deepEqual([ticksOf(last).length, framesOf(last).length, countsOf(last).length, barsOf(last, READY).length, barsOf(last, LOADING).length, playheads(last).length, written.filter((entry) => entry.color === AMBER).length], [45, 3, 6, 10, 6, 0, 1]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.frames]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
