// The lesson animation must replay the real runs: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, layoutRun, outcomeText, runShipped, runWithDeadline, runWithFallback, inTime, lateWork, CLOCK, W, H } from '../scenarios/share-one-deadline-across-retries/visuals/sharedDeadlineModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/share-one-deadline-across-retries/python/fixtures/requests.json');
const expected = read('../scenarios/share-one-deadline-across-retries/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const settings = { timeout: data.timeout, firstWait: data.firstWait };
const OUT = 'timed out';

// A request walked through time in steps of 50 ms, where the lesson adds up durations.
function walked(attempts, deadline = Infinity) {
  const TICK = 50;
  let clock = 0;
  let wait = settings.firstWait;
  const log = [];
  for (let position = 0; position < attempts.length; position += 1) {
    if (clock >= deadline) break;
    const start = clock;
    let answered = false;
    for (;;) {
      if (clock - start >= attempts[position]) { answered = true; break; }
      if (clock - start >= settings.timeout || clock >= deadline) break;
      clock += TICK;
    }
    log.push([start, clock, answered ? 'answered' : OUT]);
    if (answered) return { outcome: 'answered', elapsed: clock, log };
    if (position < attempts.length - 1) {
      for (let waited = 0; waited < wait && clock < deadline; waited += TICK) clock += TICK;
      wait += wait;
    }
  }
  return { outcome: 'gave up', elapsed: clock, log };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const cases = [[600], [5000, 700], [5000, 5000, 500], [60000, 60000, 60000, 60000], [2000], [2050], [5000, 800], [5000, 850], [5000, 50], [], [60000, 60000, 60000, 60000, 60000, 60000]];
  for (const attempts of cases) {
    assert.deepEqual(runShipped(attempts, settings), walked(attempts), `as shipped: ${attempts}`);
    assert.deepEqual(runWithDeadline(attempts, 1e9, settings), runShipped(attempts, settings), 'with a deadline far away the two agree');
    for (const deadline of [-50, 0, 50, 600, 2000, 2100, 2200, 2250, 2900, 3000, 4200, 7400, 9400]) {
      const run = runWithDeadline(attempts, deadline, settings);
      assert.deepEqual(run, walked(attempts, deadline), `${attempts} with a deadline of ${deadline}`);
      assert.equal(lateWork(run, deadline), 0);
      assert.ok(run.elapsed <= Math.max(deadline, 0));
    }
  }
  assert.deepEqual(runWithDeadline([5000, 800], 3000, settings), { outcome: 'answered', elapsed: 3000, log: [[0, 2000, OUT], [2200, 3000, 'answered']] });
  assert.deepEqual(runWithDeadline([5000, 700], 2100, settings), { outcome: 'gave up', elapsed: 2100, log: [[0, 2000, OUT]] }, 'the wait is cut to what is left');
  assert.deepEqual(runShipped([60000, 60000, 60000, 60000], settings).log.map(([start]) => start), [0, 2200, 4600, 7400]);
  assert.deepEqual([inTime({ outcome: 'answered', elapsed: 3000 }, 3000), inTime({ outcome: 'answered', elapsed: 3050 }, 3000), inTime({ outcome: 'gave up', elapsed: 3000 }, 3000)], [true, false, false]);
  assert.deepEqual([0, 2000, 4600, 9400].map((deadline) => lateWork(runShipped([60000, 60000, 60000, 60000], settings), deadline)), [8000, 6000, 4000, 0]);
  assert.deepEqual(runWithFallback([60000, 60000, 60000, 60000], 3000, 300, settings), { outcome: 'fallback', elapsed: 3000, log: [[0, 2000, OUT], [2200, 2700, OUT]] });
  assert.equal(runWithFallback([60000, 60000, 60000, 60000], 12000, 300, settings).elapsed, 9700, 'when the attempts are used up early, the fallback follows at once');
  assert.deepEqual(runWithFallback([600], 3000, 300, settings), runWithDeadline([600], 3000, settings));
  assert.equal(data.requests.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'healthy', 'second', 'late', 'cut', 'down', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A request has 3,000 ms before its caller stops waiting. One attempt may take 2,000 ms',
    'the client waits 200 ms, then twice as long each time',
    'A healthy request is answered after 600 ms',
    'After a wait of 200 ms, 800 ms are left, so with the deadline the second attempt may take 800 ms where it had 2,000 as shipped. It needs 700, and the answer is the same',
    'the third request is answered at 5,100 ms, when its caller has been gone for 2,100 ms. Its attempts spent 1,700 ms working after the deadline',
    'the second attempt is cut at 3,000 ms, and no third attempt starts',
    'the request as shipped makes 4 attempts and gives up at 9,400 ms, with 5,200 ms of work after the deadline. With the deadline it stops at 3,000 ms',
    'For the 4 requests: 2 answers in time either way, and 6,900 ms of work after the deadline as shipped against 0 ms with the deadline',
    'keep 300 ms for a fallback answer. The attempts then share 2,700 ms, and 3 requests end with a fallback where 2 ended with nothing. 1 of them had a real answer without the reserve']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/share-one-deadline-across-retries/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['  as shipped:        answered  at 5,100 ms   attempts: 3   work after the deadline: 1,700 ms', '  with the deadline: gave up   at 3,000 ms   attempts: 2   work after the deadline:     0 ms',
    '  as shipped:        gave up   at 9,400 ms   attempts: 4   work after the deadline: 5,200 ms', 'answers in time: 2 of 4 as shipped, 2 of 4 with the deadline', 'work after the deadline: 6,900 ms as shipped, 0 ms with the deadline']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/share-one-deadline-across-retries/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  assert.ok(practice.includes('3 requests end with a fallback where 2 ended with nothing; 1 of them had a real answer without the reserve'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each run is played on its own clock, a result waits for its run, and the totals wait for all of them', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    at.groups.forEach((group, index) => {
      for (const row of [group.shipped, group.shared]) {
        assert.ok(row.shown >= 0 && row.shown <= row.elapsed);
        if (row.done > 0) assert.equal(row.shown, row.elapsed, `a result waits for the end of its run at ${t}`);
        if (row.shown > 0) assert.equal(row.label, 1, `a row is named before its clock starts at ${t}`);
        if (row.shown > 0) assert.equal(group.header, 1);
      }
      assert.ok(group.shipped.shown >= group.shared.shown, `the run as shipped is never behind the run with the deadline at ${t}`);
      if (index > 0 && group.shipped.shown > 0) assert.equal(at.groups[index - 1].shared.done, 1, `one request is finished before the next starts at ${t}`);
    });
    if (at.totals.head > 0) assert.ok(at.groups.every((group) => group.shipped.done === 1 && group.shared.done === 1), `the totals wait for the four requests at ${t}`);
    if (at.totals.rows[1] > 0) assert.equal(at.totals.rows[0], 1);
    if (at.band > 0) assert.ok(at.totals.rows.every((value) => value === 1));
    if (at.practice > 0) assert.equal(at.band, 1);
  }
  // The two runs of the last request share one clock: when the deadline run has stopped, the run as shipped goes on.
  const down = beatOf('down');
  const during = scene(down.start + 0.5 + 4000 / CLOCK);
  assert.deepEqual([Math.round(during.groups[3].shipped.shown), during.groups[3].shared.shown], [4000, 3000]);
  const halfway = scene(down.start + 0.5 + 1500 / CLOCK);
  assert.deepEqual([Math.round(halfway.groups[3].shipped.shown), Math.round(halfway.groups[3].shared.shown)], [1500, 1500]);
});

test('the bars drawn for every run add up to its numbers', () => {
  const end = scene(timeline.duration);
  end.groups.forEach((group, index) => {
    for (const [row, shares] of [[group.shipped, false], [group.shared, true]]) {
      assert.deepEqual(row.layout, layoutRun(row, trace, shares));
      assert.equal(row.layout.length, row.log.length);
      let late = 0;
      row.layout.forEach((attempt, position) => {
        assert.deepEqual([attempt.start, attempt.end, attempt.result], row.log[position]);
        assert.equal(attempt.parts.reduce((total, part) => total + part.to - part.from, 0), attempt.end - attempt.start, 'the parts of an attempt are the whole attempt');
        for (const part of attempt.parts) {
          assert.ok(part.to > part.from && (part.late ? part.from >= trace.deadline : part.to <= trace.deadline));
          if (part.late) late += part.to - part.from;
        }
        assert.equal(attempt.windowEnd - attempt.start, shares ? Math.min(trace.timeout, trace.deadline - attempt.start) : trace.timeout, 'the time an attempt was allowed');
        if (attempt.result === OUT) assert.equal(attempt.end, attempt.windowEnd, 'an attempt that timed out used all the time it was allowed');
        else assert.ok(attempt.end <= attempt.windowEnd, 'an answer comes inside the time allowed');
        if (shares) assert.ok(attempt.windowEnd <= trace.deadline, 'with the deadline no attempt is allowed past it');
      });
      assert.equal(late, row.late, `the red parts of request ${index + 1} are its work after the deadline`);
    }
    assert.equal(group.shared.late, 0);
    assert.deepEqual(group.attempts, data.requests[index].attempts);
  });
  assert.deepEqual(end.groups[2].shipped.layout.flatMap((attempt) => attempt.parts.map((part) => [part.to - part.from, part.late])), [[2000, false], [800, false], [1200, true], [500, true]]);
  assert.deepEqual(end.groups[3].shipped.layout.flatMap((attempt) => attempt.parts.filter((part) => part.late).map((part) => part.to - part.from)), [1200, 2000, 2000]);
  assert.deepEqual(end.groups[1].shipped.layout.map((attempt) => attempt.windowEnd), [2000, 4200], 'as shipped the second attempt was allowed until 4,200 ms');
  assert.deepEqual(end.groups[1].shared.layout.map((attempt) => attempt.windowEnd), [2000, 3000], 'with the deadline it is allowed until 3,000 ms');
});

test('the final scene holds the four requests, both runs of each, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.deadline, end.timeout, end.reserve, end.axisMs], [3000, 2000, 300, 9400]);
  assert.deepEqual(end.groups.map((group) => [group.name, outcomeText(group.shipped, end.deadline), outcomeText(group.shared, end.deadline)]), [
    ['healthy', 'answered at 600 ms', 'answered at 600 ms'],
    ['slow, then fast', 'answered at 2,900 ms', 'answered at 2,900 ms'],
    ['slow twice, then fast', 'late answer at 5,100 ms', 'gave up at 3,000 ms'],
    ['down', 'gave up at 9,400 ms', 'gave up at 3,000 ms']]);
  assert.ok(end.groups.every((group) => group.header === 1 && [group.shipped, group.shared].every((row) => row.shown === row.elapsed && row.label === 1 && row.done === 1)));
  assert.deepEqual(end.totals, { inTimeShipped: 2, inTimeShared: 2, lateShipped: 6900, lateShared: 0, requests: 4, head: 1, rows: [1, 1] });
  assert.deepEqual([end.axis, end.deadlineShown, end.band, end.practice, end.practiceTrace], [1, 1, 1, 1, { fallbacks: 3, nothing: 2, lost: 1 }]);
});

test('every sampled moment is consistent: four requests, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.groups.length, 4);
    const alphas = [at.axis, at.deadlineShown, at.band, at.practice, at.totals.head, ...at.totals.rows, ...at.groups.flatMap((group) => [group.header, group.shipped.label, group.shipped.done, group.shared.label, group.shared.done])];
    for (const value of alphas) assert.ok(value >= 0 && value <= 1);
    const values = [...alphas, ...at.groups.flatMap((group) => [group.shipped.shown, group.shared.shown])];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  const start = scene(0);
  assert.ok(start.groups.every((group) => group.shipped.shown === 0 && group.shared.shown === 0 && group.header === 0));
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'stroke']) assert.ok(calls.has(needed), needed);
});
