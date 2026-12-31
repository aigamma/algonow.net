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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): a translation API, whose caller waits
// 3.6 seconds and whose attempts may take 2.5 seconds each, and a voice assistant, whose caller waits 4 seconds and whose
// attempts may take 2.2 seconds each. Their traces (alternate-traces.json) are what the Python suite derives from the
// real functions. The tests below hold each to what the lesson's own requests are held to, against what is found here
// apart from the model: every request walked through time one millisecond after another, as shipped, with the deadline
// and with the reserve, its work after the deadline counted as it is walked, and the captions, the texts and the boxes
// of the figure written from those.
import { createHash } from 'node:crypto';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';
import { PREFIX, REST } from '../scenarios/share-one-deadline-across-retries/visuals/sharedDeadlineModel.js';

const alternateInputs = read('../scenarios/share-one-deadline-across-retries/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/share-one-deadline-across-retries/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's requests");
const FURTHER_LABELS = ['a translation API', 'a voice assistant'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
// The colors and the places of the figure.
const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
const LEFT = 28, NEEDS_X = 200, AXIS_X = 156, AXIS_END = 700, RIGHT = 712, GROUP_Y = 76, GROUP_STEP = 64, BAR_H = 16;
// The step in which each run of a request is played, and the second of that step at which its clock starts.
const PLAYED = [
  { shipped: ['healthy', 0.5], shared: ['healthy', 1.6] },
  { shipped: ['second', 0.5], shared: ['second', 2.4] },
  { shipped: ['late', 0.5], shared: ['cut', 0.5] },
  { shipped: ['down', 0.5], shared: ['down', 0.5] },
];
// The two rows of a request: below its name, and below that.
const SIDES = [['shipped', 20, AMBER, 'as shipped'], ['shared', 40, GREEN, 'with the deadline']];

// What an input comes to, found here apart from the model: a request walked through time one millisecond after
// another. While an attempt runs, every millisecond asks whether the model has answered, whether the attempt has used
// up its timeout, and whether the deadline has come, and a millisecond it works once the caller has left is counted as
// late; between two attempts the clock runs through the wait unless the deadline comes first, and the next wait is the
// last one added to itself. Without a deadline this is what shipped.
function walkOf(attempts, { timeout, firstWait }, deadline, callerLeaves) {
  let clock = 0;
  let wait = firstWait;
  let late = 0;
  const log = [];
  for (let position = 0; position < attempts.length; position += 1) {
    if (clock >= deadline) break;
    const start = clock;
    let answered = false;
    for (;;) {
      if (clock - start >= attempts[position]) { answered = true; break; }
      if (clock - start >= timeout || clock >= deadline) break;
      if (clock >= callerLeaves) late += 1;
      clock += 1;
    }
    log.push([start, clock, answered ? 'answered' : OUT]);
    if (answered) return { outcome: 'answered', elapsed: clock, log, late };
    if (position < attempts.length - 1) {
      for (let waited = 0; waited < wait && clock < deadline; waited += 1) clock += 1;
      wait += wait;
    }
  }
  return { outcome: 'gave up', elapsed: clock, log, late };
}
// Each request as shipped, with the deadline, and with the reserve kept for a fallback that ends the request when its
// attempts have not answered; which requests are answered in time, the work after the deadline, the three counts of
// the practice, and the length of the axis, the longest run.
const studyOf = (input) => {
  const { deadline, reserve } = input;
  const requests = input.requests.map(({ name, attempts }) => {
    const kept = walkOf(attempts, input, deadline - reserve, Infinity);
    return { name, attempts, shipped: walkOf(attempts, input, Infinity, deadline), shared: walkOf(attempts, input, deadline, deadline),
      fallback: kept.outcome === 'answered' ? kept : { ...kept, outcome: 'fallback', elapsed: kept.elapsed + reserve } };
  });
  const inTimeOf = (run) => run.outcome === 'answered' && run.elapsed <= deadline;
  const count = (test) => requests.filter(test).length;
  const sum = (pick) => requests.reduce((total, request) => total + pick(request), 0);
  return { requests, inTimeOf,
    totals: { inTimeShipped: count((request) => inTimeOf(request.shipped)), inTimeShared: count((request) => inTimeOf(request.shared)),
      lateShipped: sum((request) => request.shipped.late), lateShared: sum((request) => request.shared.late) },
    practice: { fallbacks: count((request) => request.fallback.outcome === 'fallback'), nothing: count((request) => request.shared.outcome === 'gave up'),
      lost: count((request) => request.shared.outcome === 'answered' && request.fallback.outcome === 'fallback') },
    axisMs: Math.max(...requests.map((request) => Math.max(request.shipped.elapsed, request.shared.elapsed))) };
};
// The trace an input gives, written here from what it comes to.
const runOf = (run) => ({ outcome: run.outcome, elapsed: run.elapsed, log: run.log });
const expectedOf = (input) => {
  const s = studyOf(input);
  return { timeout: input.timeout, firstWait: input.firstWait, deadline: input.deadline, reserve: input.reserve,
    requests: s.requests.map((request) => ({ name: request.name,
      shipped: { ...runOf(request.shipped), inTime: s.inTimeOf(request.shipped), late: request.shipped.late },
      shared: { ...runOf(request.shared), inTime: s.inTimeOf(request.shared), late: request.shared.late },
      fallback: runOf(request.fallback) })),
    totals: s.totals, practice: s.practice };
};
// Thousands with commas, written here apart from the model.
const commas = (ms) => String(ms).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// The eight captions, written here from what the input holds and what it comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const { timeout, firstWait, deadline, reserve } = input;
  const [healthy, second, third, down] = s.requests;
  const left = deadline - timeout - firstWait;
  return [
    `A request has ${commas(deadline)} ms before its caller stops waiting. One attempt may take ${commas(timeout)} ms, and after an attempt that times out the client waits ${commas(firstWait)} ms, then twice as long each time.`,
    `A healthy request is answered after ${commas(healthy.attempts[0])} ms. One attempt, either way: the deadline changes nothing here.`,
    `The first attempt times out at ${commas(timeout)} ms. After a wait of ${commas(firstWait)} ms, ${commas(left)} ms are left, so with the deadline the second attempt may take ${commas(left)} ms where it had ${commas(timeout)} as shipped. It needs ${commas(second.attempts[1])}, and the answer is the same.`,
    `As shipped, the third request is answered at ${commas(third.shipped.elapsed)} ms, when its caller has been gone for ${commas(third.shipped.elapsed - deadline)} ms. Its attempts spent ${commas(third.shipped.late)} ms working after the deadline.`,
    `With the deadline, the second attempt is cut at ${commas(deadline)} ms, and no third attempt starts. The request gives up when its caller does.`,
    `With the model down, the request as shipped makes ${down.attempts.length} attempts and gives up at ${commas(down.shipped.elapsed)} ms, with ${commas(down.shipped.late)} ms of work after the deadline. With the deadline it stops at ${commas(deadline)} ms.`,
    `For the 4 requests: ${s.totals.inTimeShared} answers in time either way, and ${commas(s.totals.lateShipped)} ms of work after the deadline as shipped against ${commas(s.totals.lateShared)} ms with the deadline.`,
    `Practice variation: keep ${commas(reserve)} ms for a fallback answer. The attempts then share ${commas(deadline - reserve)} ms, and ${s.practice.fallbacks} requests end with a fallback where ${s.practice.nothing} ended with nothing. ${s.practice.lost} of them had a real answer without the reserve.`,
  ];
};
// What the captions claim of an input, held to what its requests come to: the healthy request is answered by its one
// attempt, the same either way; the second request's first attempt times out at the timeout, after the first wait less
// than an attempt may take is left, and its second attempt answers in that, the same as shipped; as shipped, the third
// request is answered after its caller has left, with work after the deadline, and with the deadline its second attempt
// is cut there and no third starts; every attempt of the model that is down times out, two or more as shipped, which
// gives up after the deadline with work after it, and with the deadline stops there; two answers in time either way,
// and no work after the deadline with it; with the reserve, two or more requests end with a fallback, among them the
// two that ended with nothing, each by the deadline and with its attempts over before the reserve; and the only late
// answer is the third request's.
const claimsHold = (input, label) => {
  const s = studyOf(input);
  const { timeout, firstWait, deadline, reserve } = input;
  const [healthy, second, third, down] = s.requests;
  assert.ok(healthy.shipped.outcome === 'answered' && healthy.shipped.log.length === 1, `${label}: the healthy request is answered by its one attempt`);
  assert.deepEqual(healthy.shared, healthy.shipped, `${label}: the same either way`);
  const left = deadline - timeout - firstWait;
  assert.ok(left > 0 && left < timeout, `${label}: after the first attempt and its wait ${left} ms are left, less than an attempt may take`);
  assert.deepEqual(second.shared.log, [[0, timeout, OUT], [timeout + firstWait, timeout + firstWait + second.attempts[1], 'answered']], `${label}: the second request's first attempt times out, and its second answers in what is left`);
  assert.deepEqual(second.shipped, second.shared, `${label}: and the answer is the same as shipped`);
  assert.ok(third.shipped.outcome === 'answered' && third.shipped.elapsed > deadline && third.shipped.late > 0, `${label}: as shipped the third request is answered after its caller has left, with work after the deadline`);
  assert.ok(third.shipped.log[1][1] > deadline, `${label}: as shipped its second attempt runs on past the deadline`);
  assert.deepEqual(third.shared, { outcome: 'gave up', elapsed: deadline, log: [[0, timeout, OUT], [timeout + firstWait, deadline, OUT]], late: 0 }, `${label}: with the deadline it is cut there, and no third attempt starts`);
  assert.ok(down.attempts.length >= 2 && down.shipped.log.length === down.attempts.length && down.shipped.log.every(([, , result]) => result === OUT), `${label}: as shipped every attempt of the model that is down times out`);
  assert.ok(down.shipped.outcome === 'gave up' && down.shipped.elapsed > deadline && down.shipped.late > 0, `${label}: and it gives up after the deadline, with work after it`);
  assert.deepEqual([down.shared.outcome, down.shared.elapsed], ['gave up', deadline], `${label}: with the deadline it stops there`);
  assert.deepEqual([s.totals.inTimeShipped, s.totals.inTimeShared, s.totals.lateShared], [2, 2, 0], `${label}: two answers in time either way, and no work after the deadline with it`);
  assert.ok(s.totals.lateShipped > 0, label);
  assert.ok(s.practice.fallbacks >= 2 && s.practice.nothing === 2 && s.requests.filter((request) => request.shared.outcome === 'gave up').every((request) => request.fallback.outcome === 'fallback'),
    `${label}: with the reserve, the two that ended with nothing end with a fallback`);
  for (const request of s.requests) {
    assert.ok(request.fallback.elapsed <= deadline && request.fallback.log.every(([, end]) => end <= deadline - reserve), `${label}: ${request.name}: its attempts are over by ${deadline - reserve} ms, and the request by the deadline`);
  }
  assert.deepEqual(s.requests.map((request) => request.shipped.outcome === 'answered' && request.shipped.elapsed > deadline), [false, false, true, false], `${label}: the only late answer is the third request's`);
};
// Where a moment of a request is drawn on the axis, which ends at the longest run.
const xOf = (axisMs) => (ms) => AXIS_X + ms * (AXIS_END - AXIS_X) / axisMs;
// How the figure lays out one run, found here: for each attempt the time it was allowed, as shipped the whole timeout
// and with the deadline no more than what is left of it, and its parts before and after the deadline.
const layoutOf = (run, input, shares) => run.log.map(([start, end, result]) => ({ start, end, result,
  windowEnd: shares ? Math.min(start + input.timeout, input.deadline) : start + input.timeout,
  parts: [[start, Math.min(end, input.deadline), false], [Math.max(start, input.deadline), end, true]].filter(([from, to]) => to > from) }));
const outcomeOf = (run, deadline) => {
  if (run.outcome !== 'answered') return `gave up at ${commas(run.elapsed)} ms`;
  return run.elapsed <= deadline ? `answered at ${commas(run.elapsed)} ms` : `late answer at ${commas(run.elapsed)} ms`;
};
// What the figure draws of one run when `clock` ms of it have been played: for each attempt that has started, an
// outline of the time it was allowed; its parts as far as it has worked, pale when it timed out and solid when it
// answered, red after the deadline; the number of each part once the attempt is over; and a line for each wait, as far
// as it has gone.
const rowAt = (layout, clock, top, color, x) => {
  const out = { outlines: [], fills: [], labels: [], waits: [] };
  layout.forEach((attempt, index) => {
    if (clock <= attempt.start) return;
    out.outlines.push([x(attempt.start) + 0.5, top + 0.5, x(attempt.windowEnd) - x(attempt.start) - 1, BAR_H - 1, color, 0.55]);
    for (const [from, to, late] of attempt.parts) {
      const reached = Math.min(to, attempt.end, clock);
      if (reached <= from) continue;
      const solid = late || attempt.result === 'answered';
      out.fills.push([x(from), top, x(reached) - x(from), BAR_H, late ? RED : color, solid ? 1 : 0.24]);
      if (clock >= attempt.end) out.labels.push([commas(to - from), (x(from) + x(to)) / 2, top + 12, solid ? BG : color]);
    }
    const next = layout[index + 1];
    if (next && clock > attempt.end) out.waits.push([x(attempt.end), top + 8.5, x(Math.min(next.start, clock)), top + 8.5]);
  });
  return out;
};
// What one row of a frame holds: its outlines, its parts, the numbers written in them, and its waits.
const rowIn = (drawn, top) => ({
  outlines: drawn.strokes.filter((item) => near(item.y, top + 0.5) && near(item.h, BAR_H - 1)).map((item) => [item.x, item.y, item.w, item.h, item.color, item.alpha]),
  fills: drawn.rects.filter((item) => near(item.y, top) && near(item.h, BAR_H)).map((item) => [item.x, item.y, item.w, item.h, item.color, item.alpha]),
  labels: drawn.texts.filter((item) => near(item.y, top + 12) && item.align === 'center').map((item) => [item.text, item.x, item.y, item.color]),
  waits: drawn.paths.filter((item) => near(item.box[1], top + 8.5)).map((item) => item.box),
});
const sameRow = (got, want, what) => {
  for (const key of ['outlines', 'fills', 'labels', 'waits']) {
    assert.equal(got[key].length, want[key].length, `${what}: the ${key}`);
    got[key].forEach((item, index) => item.forEach((value, place) => (typeof value === 'number'
      ? assert.ok(near(value, want[key][index][place], 1e-6), `${what}: ${key} ${index} has ${value} where ${want[key][index][place]} is due`)
      : assert.equal(value, want[key][index][place], `${what}: ${key} ${index}`))));
  }
};
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const x = xOf(s.axisMs);
  const { deadline, reserve } = input;
  const out = [['all the attempts of a request share one deadline', LEFT, 30, INK]];
  for (let second = 0; second * 1000 <= s.axisMs; second += 1) out.push([second === 0 ? '0' : `${second} s`, x(second * 1000), 64, DIM]);
  out.push([`the caller stops waiting at ${commas(deadline)} ms`, x(deadline), 48, INK], [`${commas(reserve)} ms kept for a fallback`, x(deadline - reserve / 2), 340, TINT]);
  s.requests.forEach((request, index) => {
    const y = GROUP_Y + index * GROUP_STEP;
    out.push([request.name, LEFT, y + 12, INK], [`the model would take ${request.attempts.map(commas).join(', ')} ms`, NEEDS_X, y + 12, DIM]);
    for (const [side, offset, color, name] of SIDES) {
      const run = request[side];
      out.push([name, LEFT, y + offset + 12, color], ...rowAt(layoutOf(run, input, side === 'shared'), run.elapsed, y + offset, color, x).labels,
        [outcomeOf(run, deadline), RIGHT, y + offset + 12, run.outcome === 'answered' && run.elapsed > deadline ? RED : color]);
    }
  });
  const { totals, practice } = s;
  out.push(['as shipped', 220, 362, AMBER], ['with the deadline', 340, 362, GREEN], ['answers in time', LEFT, 380, INK], [`${totals.inTimeShipped} of 4`, 220, 380, AMBER],
    [`${totals.inTimeShared} of 4`, 340, 380, GREEN], ['work after the deadline', LEFT, 398, INK], [`${commas(totals.lateShipped)} ms`, 220, 398, RED], [`${commas(totals.lateShared)} ms`, 340, 398, GREEN],
    [`practice: with that reserve, ${practice.fallbacks} requests end with a fallback where ${practice.nothing} ended with nothing`, LEFT, 422, AMBER],
    ['timed out', LEFT + 28, 458, DIM], ['answered', 168, 458, DIM], ['time it was allowed', 272, 458, DIM], ['work after the caller has left', 452, 458, DIM], ['a wait', 712, 458, DIM]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
// The boxes of the finished picture, in the order they are drawn: the background; for each request the marks behind its
// rows, a line for every second, the reserve and the dashed deadline, then the parts of its two rows; and the key. Then
// the outlines of the time each attempt was allowed and the key's, and the line of each wait and the key's.
const sameShapes = (drawn, input, what) => {
  const s = studyOf(input);
  const x = xOf(s.axisMs);
  const { deadline, reserve } = input;
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = [];
  const waits = [];
  s.requests.forEach((request, index) => {
    const y = GROUP_Y + index * GROUP_STEP;
    const [top, bottom] = [y + 17, y + 59];
    for (let second = 0; second * 1000 <= s.axisMs; second += 1) rects.push([Math.round(x(second * 1000)), top, 1, bottom - top, LINE, 1]);
    rects.push([x(deadline - reserve), top, x(deadline) - x(deadline - reserve), bottom - top, TINT, 0.3]);
    for (let dash = top; dash < bottom; dash += 6) rects.push([Math.round(x(deadline)), dash, 1, Math.min(3, bottom - dash), INK, 1]);
    for (const [side, offset, color] of SIDES) {
      const row = rowAt(layoutOf(request[side], input, side === 'shared'), request[side].elapsed, y + offset, color, x);
      rects.push(...row.fills);
      strokes.push(...row.outlines);
      waits.push(...row.waits);
    }
  });
  rects.push([LEFT, 449, 20, 10, DIM, 0.24], [140, 449, 20, 10, DIM, 1], [424, 449, 20, 10, RED, 1]);
  strokes.push([LEFT + 0.5, 449.5, 19, 9, DIM, 1], [244.5, 449.5, 19, 9, DIM, 1]);
  waits.push([684, 454.5, 704, 454.5]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colors and how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => near(item[key], want[index][place], 1e-6)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.deepEqual(drawn.paths.map((item) => [item.kind, item.color, item.alpha]), waits.map(() => ['stroke', DIM, 1]), `${what}: the waits`);
  drawn.paths.forEach((item, index) => assert.ok(item.box.every((value, place) => near(value, waits[index][place], 1e-6)), `${what}: wait ${index} runs from ${waits[index][0]} to ${waits[index][2]}`));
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
// At the end of each step every text that is shown keeps on the canvas, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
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
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The first moment of a step at which a text is drawn, the first at which it is solid, and how many alphas it is seen at.
const fadeOf = (replay, kind, find, every = 0.01) => {
  let first = null;
  let solid = null;
  const alphas = new Set();
  for (const t of momentsOf(replay.timeline, kind, every)) {
    const item = drawnFor(replay, t).texts.find(find);
    if (!item) continue;
    first ??= t;
    alphas.add(item.alpha.toFixed(2));
    if (item.alpha === 1) solid ??= t;
  }
  return { first, solid, alphas };
};

const PUBLISHED = [
  "A request has 3,000 ms before its caller stops waiting. One attempt may take 2,000 ms, and after an attempt that times out the client waits 200 ms, then twice as long each time.",
  "A healthy request is answered after 600 ms. One attempt, either way: the deadline changes nothing here.",
  "The first attempt times out at 2,000 ms. After a wait of 200 ms, 800 ms are left, so with the deadline the second attempt may take 800 ms where it had 2,000 as shipped. It needs 700, and the answer is the same.",
  "As shipped, the third request is answered at 5,100 ms, when its caller has been gone for 2,100 ms. Its attempts spent 1,700 ms working after the deadline.",
  "With the deadline, the second attempt is cut at 3,000 ms, and no third attempt starts. The request gives up when its caller does.",
  "With the model down, the request as shipped makes 4 attempts and gives up at 9,400 ms, with 5,200 ms of work after the deadline. With the deadline it stops at 3,000 ms.",
  "For the 4 requests: 2 answers in time either way, and 6,900 ms of work after the deadline as shipped against 0 ms with the deadline.",
  "Practice variation: keep 300 ms for a fallback answer. The attempts then share 2,700 ms, and 3 requests end with a fallback where 2 ended with nothing. 1 of them had a real answer without the reserve.",
];
const PUBLISHED_TEXTS = [
  ["all the attempts of a request share one deadline",28,30,"#e9edf6"],
  ["0",156,64,"#9aa5bd"],
  ["1 s",213.87,64,"#9aa5bd"],
  ["2 s",271.74,64,"#9aa5bd"],
  ["3 s",329.62,64,"#9aa5bd"],
  ["4 s",387.49,64,"#9aa5bd"],
  ["5 s",445.36,64,"#9aa5bd"],
  ["6 s",503.23,64,"#9aa5bd"],
  ["7 s",561.11,64,"#9aa5bd"],
  ["8 s",618.98,64,"#9aa5bd"],
  ["9 s",676.85,64,"#9aa5bd"],
  ["the caller stops waiting at 3,000 ms",329.62,48,"#e9edf6"],
  ["300 ms kept for a fallback",320.94,340,"#b78cff"],
  ["healthy",28,88,"#e9edf6"],
  ["the model would take 600 ms",200,88,"#9aa5bd"],
  ["as shipped",28,108,"#f0b94b"],
  ["600",173.36,108,"#0d1119"],
  ["answered at 600 ms",712,108,"#f0b94b"],
  ["with the deadline",28,128,"#62d98a"],
  ["600",173.36,128,"#0d1119"],
  ["answered at 600 ms",712,128,"#62d98a"],
  ["slow, then fast",28,152,"#e9edf6"],
  ["the model would take 5,000, 700 ms",200,152,"#9aa5bd"],
  ["as shipped",28,172,"#f0b94b"],
  ["2,000",213.87,172,"#f0b94b"],
  ["700",303.57,172,"#0d1119"],
  ["answered at 2,900 ms",712,172,"#f0b94b"],
  ["with the deadline",28,192,"#62d98a"],
  ["2,000",213.87,192,"#62d98a"],
  ["700",303.57,192,"#0d1119"],
  ["answered at 2,900 ms",712,192,"#62d98a"],
  ["slow twice, then fast",28,216,"#e9edf6"],
  ["the model would take 5,000, 5,000, 500 ms",200,216,"#9aa5bd"],
  ["as shipped",28,236,"#f0b94b"],
  ["2,000",213.87,236,"#f0b94b"],
  ["800",306.47,236,"#f0b94b"],
  ["1,200",364.34,236,"#0d1119"],
  ["500",436.68,236,"#0d1119"],
  ["late answer at 5,100 ms",712,236,"#e2606c"],
  ["with the deadline",28,256,"#62d98a"],
  ["2,000",213.87,256,"#62d98a"],
  ["800",306.47,256,"#62d98a"],
  ["gave up at 3,000 ms",712,256,"#62d98a"],
  ["down",28,280,"#e9edf6"],
  ["the model would take 60,000, 60,000, 60,000, 60,000 ms",200,280,"#9aa5bd"],
  ["as shipped",28,300,"#f0b94b"],
  ["2,000",213.87,300,"#f0b94b"],
  ["800",306.47,300,"#f0b94b"],
  ["1,200",364.34,300,"#0d1119"],
  ["2,000",480.09,300,"#0d1119"],
  ["2,000",642.13,300,"#0d1119"],
  ["gave up at 9,400 ms",712,300,"#f0b94b"],
  ["with the deadline",28,320,"#62d98a"],
  ["2,000",213.87,320,"#62d98a"],
  ["800",306.47,320,"#62d98a"],
  ["gave up at 3,000 ms",712,320,"#62d98a"],
  ["as shipped",220,362,"#f0b94b"],
  ["with the deadline",340,362,"#62d98a"],
  ["answers in time",28,380,"#e9edf6"],
  ["2 of 4",220,380,"#f0b94b"],
  ["2 of 4",340,380,"#62d98a"],
  ["work after the deadline",28,398,"#e9edf6"],
  ["6,900 ms",220,398,"#e2606c"],
  ["0 ms",340,398,"#62d98a"],
  ["practice: with that reserve, 3 requests end with a fallback where 2 ended with nothing",28,422,"#f0b94b"],
  ["timed out",56,458,"#9aa5bd"],
  ["answered",168,458,"#9aa5bd"],
  ["time it was allowed",272,458,"#9aa5bd"],
  ["work after the caller has left",452,458,"#9aa5bd"],
  ["a wait",712,458,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'cfe50122ac6137dcee091b6a75c456f6b38c407dacd9237979e581b4dd905de2';
const FURTHER_CAPTIONS = [
  [
    "A request has 3,600 ms before its caller stops waiting. One attempt may take 2,500 ms, and after an attempt that times out the client waits 100 ms, then twice as long each time.",
    "A healthy request is answered after 700 ms. One attempt, either way: the deadline changes nothing here.",
    "The first attempt times out at 2,500 ms. After a wait of 100 ms, 1,000 ms are left, so with the deadline the second attempt may take 1,000 ms where it had 2,500 as shipped. It needs 500, and the answer is the same.",
    "As shipped, the third request is answered at 6,500 ms, when its caller has been gone for 2,900 ms. Its attempts spent 2,700 ms working after the deadline.",
    "With the deadline, the second attempt is cut at 3,600 ms, and no third attempt starts. The request gives up when its caller does.",
    "With the model down, the request as shipped makes 3 attempts and gives up at 7,800 ms, with 4,000 ms of work after the deadline. With the deadline it stops at 3,600 ms.",
    "For the 4 requests: 2 answers in time either way, and 6,700 ms of work after the deadline as shipped against 0 ms with the deadline.",
    "Practice variation: keep 250 ms for a fallback answer. The attempts then share 3,350 ms, and 2 requests end with a fallback where 2 ended with nothing. 0 of them had a real answer without the reserve.",
  ],
  [
    "A request has 4,000 ms before its caller stops waiting. One attempt may take 2,200 ms, and after an attempt that times out the client waits 250 ms, then twice as long each time.",
    "A healthy request is answered after 800 ms. One attempt, either way: the deadline changes nothing here.",
    "The first attempt times out at 2,200 ms. After a wait of 250 ms, 1,550 ms are left, so with the deadline the second attempt may take 1,550 ms where it had 2,200 as shipped. It needs 700, and the answer is the same.",
    "As shipped, the third request is answered at 9,550 ms, when its caller has been gone for 5,550 ms. Its attempts spent 4,050 ms working after the deadline.",
    "With the deadline, the second attempt is cut at 4,000 ms, and no third attempt starts. The request gives up when its caller does.",
    "With the model down, the request as shipped makes 4 attempts and gives up at 10,550 ms, with 5,050 ms of work after the deadline. With the deadline it stops at 4,000 ms.",
    "For the 4 requests: 2 answers in time either way, and 9,100 ms of work after the deadline as shipped against 0 ms with the deadline.",
    "Practice variation: keep 1,000 ms for a fallback answer. The attempts then share 3,000 ms, and 3 requests end with a fallback where 2 ended with nothing. 1 of them had a real answer without the reserve.",
  ],
];
const REFUSALS = {
  "an input without a reserve":
    "the input holds exactly timeout, firstWait, deadline, reserve and requests",
  "an input with a further field":
    "the input holds exactly timeout, firstWait, deadline, reserve and requests",
  "an input with a further field in place of the reserve":
    "the input holds exactly timeout, firstWait, deadline, reserve and requests",
  "the requests alone, without the settings":
    "the input holds exactly timeout, firstWait, deadline, reserve and requests",
  "no input at all":
    "the input holds exactly timeout, firstWait, deadline, reserve and requests",
  "a timeout of 0 ms":
    "timeout is 0: a whole number of milliseconds from 1 to 99,999",
  "a first wait of 200.5 ms":
    "firstWait is 200.5: a whole number of milliseconds from 1 to 99,999",
  "a deadline of 100,000 ms":
    "deadline is 100000: a whole number of milliseconds from 1 to 99,999",
  "a deadline written as text":
    "deadline is \"3000\": a whole number of milliseconds from 1 to 99,999",
  "a reserve of true":
    "reserve is true: a whole number of milliseconds from 1 to 99,999",
  "a timeout of null":
    "timeout is null: a whole number of milliseconds from 1 to 99,999",
  "a reserve of -300 ms":
    "reserve is -300: a whole number of milliseconds from 1 to 99,999",
  "three requests":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "five requests":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "a request without its attempts":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "a request with a further field":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "the requests as a record of names":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "a request written as a list":
    "the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down",
  "an empty name":
    "a request is named \"\": words of printable ASCII one space apart, every character as wide as the others",
  "a name with two spaces in a row":
    "a request is named \"slow,  then fast\": words of printable ASCII one space apart, every character as wide as the others",
  "a name that ends in a space":
    "a request is named \"down \": words of printable ASCII one space apart, every character as wide as the others",
  "a name with a tab":
    "a request is named \"model\\tdown\": words of printable ASCII one space apart, every character as wide as the others",
  "a name with an accent":
    "a request is named \"réponse\": words of printable ASCII one space apart, every character as wide as the others",
  "a name that is a number":
    "a request is named 7: words of printable ASCII one space apart, every character as wide as the others",
  "a name of 27 characters":
    "the name \"slow twice, and then fast!!\" has 27 characters: at most 26, which end before what the model would take",
  "two requests of the same name":
    "two requests have the same name: the figure names each request once",
  "a request without attempts":
    "the attempts of \"healthy\" are []: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "a request of five attempts":
    "the attempts of \"down\" are [60000,60000,60000,60000,60000]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "an attempt of 0 ms":
    "the attempts of \"slow, then fast\" are [5000,0]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "an attempt of 100,000 ms":
    "the attempts of \"down\" are [100000,60000,60000,60000]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "an attempt of 600.5 ms":
    "the attempts of \"healthy\" are [600.5]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "an attempt written as text":
    "the attempts of \"healthy\" are [\"600\"]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "an attempt of true":
    "the attempts of \"healthy\" are [true]: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "attempts written as a number":
    "the attempts of \"healthy\" are 600: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "attempts written as text":
    "the attempts of \"healthy\" are \"600\": for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999",
  "a wait that ends at the deadline":
    "an attempt of 2,000 ms and a wait of 1,000 ms end at 3,000 ms, not before the deadline at 3,000: the captions say that a second attempt starts in time",
  "a wait that ends 1 ms before the deadline":
    "the second request, \"slow, then fast\", would take 5,000, 700 ms: the captions say its first attempt times out, and its second and last needs no more than the 1 ms left",
  "a deadline that leaves the second attempt all its timeout":
    "after an attempt and its wait 2,000 ms are left, as much as an attempt may take: the captions say that the deadline cuts the time of the second attempt",
  "a deadline that leaves the second attempt 1 ms less than its timeout":
    "a part of 1 ms of \"slow twice, then fast\" as shipped is drawn 0.06 px wide: its number needs 14.30, with 4 px at each end",
  "a reserve as long as the deadline":
    "a reserve of 3,000 ms leaves the attempts nothing of the deadline at 3,000: the practice says they share what is left",
  "a healthy request of two attempts":
    "the first request, \"healthy\", would take 600, 600 ms: the captions call it healthy, answered by its one attempt",
  "a healthy request whose attempt times out":
    "the first request, \"healthy\", would take 2,001 ms: the captions call it healthy, answered by its one attempt",
  "a second request answered at once":
    "the second request, \"slow, then fast\", would take 700 ms: the captions say its first attempt times out, and its second and last needs no more than the 800 ms left",
  "a second request whose first attempt answers":
    "the second request, \"slow, then fast\", would take 2,000, 700 ms: the captions say its first attempt times out, and its second and last needs no more than the 800 ms left",
  "a second request that needs 1 ms more than is left":
    "the second request, \"slow, then fast\", would take 5,000, 801 ms: the captions say its first attempt times out, and its second and last needs no more than the 800 ms left",
  "a second request with an attempt it never makes":
    "the second request, \"slow, then fast\", would take 5,000, 700, 700 ms: the captions say its first attempt times out, and its second and last needs no more than the 800 ms left",
  "a second request of three attempts":
    "the second request, \"slow, then fast\", would take 5,000, 5,000, 700 ms: the captions say its first attempt times out, and its second and last needs no more than the 800 ms left",
  "a third request answered on its second attempt":
    "the third request, \"slow twice, then fast\", would take 5,000, 500 ms: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped",
  "a third request whose second attempt answers":
    "the third request, \"slow twice, then fast\", would take 5,000, 500, 500 ms: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped",
  "a third request whose second attempt takes all its timeout":
    "the third request, \"slow twice, then fast\", would take 5,000, 2,000, 500 ms: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped",
  "a third request whose last attempt times out":
    "the third request, \"slow twice, then fast\", would take 5,000, 5,000, 2,001 ms: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped",
  "a model down for one attempt":
    "the last request, \"down\", would take 60,000 ms: the captions say the model is down, so that each of its attempts, two or more, times out",
  "a model that answers the last attempt":
    "the last request, \"down\", would take 60,000, 60,000, 60,000, 2,000 ms: the captions say the model is down, so that each of its attempts, two or more, times out",
  "a healthy request answered at 901 ms":
    "the run of \"healthy\" as shipped lasts 901 ms: played at 3,000 ms a second, a run has its result in before the run with the deadline starts only if it lasts at most 900 ms",
  "a second request answered at 3,301 ms":
    "the run of \"slow, then fast\" as shipped lasts 3,301 ms: played at 3,000 ms a second, a run has its result in before the run with the deadline starts only if it lasts at most 3,300 ms",
  "a third request answered at 10,807 ms":
    "the run of \"slow twice, then fast\" as shipped lasts 10,807 ms: played at 3,000 ms a second, a run has its result in before its step ends only if it lasts at most 10,800 ms",
  "a model given up at 11,407 ms":
    "the run of \"down\" as shipped lasts 11,407 ms: played at 3,000 ms a second, a run has its result in before its step ends only if it lasts at most 11,400 ms",
  "a model down for two attempts":
    "the time an attempt of \"slow twice, then fast\" is allowed as shipped ends at 6,600 ms, after the axis ends at 5,100: its outline would run into the results",
  "a third request answered on its fourth attempt and a model down for three":
    "the time an attempt of \"slow twice, then fast\" is allowed as shipped ends at 9,400 ms, after the axis ends at 7,900: its outline would run into the results",
  "an outline 1 ms past the axis":
    "the time an attempt of \"slow twice, then fast\" is allowed as shipped ends at 6,600 ms, after the axis ends at 6,599: its outline would run into the results",
  "a healthy request of 464 ms":
    "a part of 464 ms of \"healthy\" as shipped is drawn 26.85 px wide: its number needs 26.90, with 4 px at each end",
  "a second attempt of 50 ms":
    "a part of 50 ms of \"slow, then fast\" as shipped is drawn 2.89 px wide: its number needs 20.60, with 4 px at each end",
};
test('the further inputs replay what the Python solution traces, and every run, its work after the deadline and every count is what the input comes to', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its requests come to, walked here one millisecond after another`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other requests than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.timeout, built.firstWait, built.deadline, built.reserve, ...built.requests.map((request) => request.name),
    ...built.requests.map((request) => request.shipped.elapsed), built.totals.lateShipped];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // For each request: the attempts as shipped, when it ended, its work after the deadline, and how it ended with the
  // deadline and with the reserve. In the translation API the third request is answered on its third attempt and the
  // model down makes three, and the reserve costs no real answer; in the voice assistant the third request is answered
  // on its fourth attempt, the model down makes four, and the reserve costs the second request its answer.
  assert.deepEqual(further().map(({ trace: built }) => built.requests.map((request) => [request.shipped.log.length, request.shipped.elapsed, request.shipped.late,
    request.shared.outcome, request.shared.elapsed, request.fallback.outcome])), [
    [[1, 700, 0, 'answered', 700, 'answered'], [2, 3100, 0, 'answered', 3100, 'answered'], [3, 6500, 2700, 'gave up', 3600, 'fallback'], [3, 7800, 4000, 'gave up', 3600, 'fallback']],
    [[1, 800, 0, 'answered', 800, 'answered'], [2, 3150, 0, 'answered', 3150, 'fallback'], [4, 9550, 4050, 'gave up', 4000, 'fallback'], [4, 10550, 5050, 'gave up', 4000, 'fallback']],
  ]);
  assert.deepEqual(further().map(({ trace: built }) => [built.totals, built.practice]), [
    [{ inTimeShipped: 2, inTimeShared: 2, lateShipped: 6700, lateShared: 0 }, { fallbacks: 2, nothing: 2, lost: 0 }],
    [{ inTimeShipped: 2, inTimeShared: 2, lateShipped: 9100, lateShared: 0 }, { fallbacks: 3, nothing: 2, lost: 1 }],
  ]);
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its requests give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its requests give");
});

test('each further input: every bar grows with its clock, 3,000 ms of the request a second, with an outline for each attempt as it starts and its numbers once it is over', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const s = studyOf(replay.data);
    const x = xOf(s.axisMs);
    s.requests.forEach((request, index) => {
      for (const [side, offset, color] of SIDES) {
        const [kind, from] = PLAYED[index][side];
        const beat = beatIn(replay, kind);
        const top = GROUP_Y + index * GROUP_STEP + offset;
        const run = request[side];
        const layout = layoutOf(run, replay.data, side === 'shared');
        assert.ok(from + run.elapsed / CLOCK < beat.duration, `${label}: the run of ${request.name} ${side} is played inside its step`);
        for (const t of momentsOf(replay.timeline, kind, 0.02)) {
          const clock = Math.min(run.elapsed, Math.max(0, (t - beat.start - from) * CLOCK));
          sameRow(rowIn(drawnFor(replay, t), top), rowAt(layout, clock, top, color, x), `${label}, ${request.name} ${side} at ${t.toFixed(2)} s`);
        }
        if (beat.start > 0) assert.deepEqual(rowAt(layout, 0, top, color, x), rowIn(drawnFor(replay, beat.start - 0.01), top), `${label}: nothing of ${request.name} ${side} before its step`);
        sameRow(rowIn(drawnFor(replay, replay.timeline.duration), top), rowAt(layout, run.elapsed, top, color, x), `${label}, ${request.name} ${side} at the end`);
      }
    });
  }
});

test('each further input: a result is written once its run is over and is in a rest before what follows, the first two requests are over as shipped before the row with the deadline is named, and the model that is down plays both rows on one clock', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const s = studyOf(replay.data);
    const { deadline } = replay.data;
    s.requests.forEach((request, index) => {
      const y = GROUP_Y + index * GROUP_STEP;
      for (const [side, offset, color] of SIDES) {
        const [kind, from] = PLAYED[index][side];
        const beat = beatIn(replay, kind);
        const run = request[side];
        const [otherKind, otherFrom] = PLAYED[index].shared;
        const next = side === 'shipped' && otherKind === kind && otherFrom > from ? beat.start + otherFrom - 0.3 : beat.start + beat.duration;
        const over = beat.start + from + run.elapsed / CLOCK;
        const find = (item) => near(item.x, RIGHT) && near(item.y, y + offset + 12);
        const { first, solid, alphas } = fadeOf(replay, kind, find);
        const end = drawnFor(replay, beat.start + beat.duration - 1e-6).texts.find(find);
        assert.deepEqual([end.text, end.color], [outcomeOf(run, deadline), run.outcome === 'answered' && run.elapsed > deadline ? RED : color], `${label}: the result of ${request.name} ${side}`);
        assert.ok(first > over, `${label}: the result of ${request.name} ${side} waits for its run, over at ${over.toFixed(2)} s, and is first written at ${first.toFixed(2)}`);
        assert.ok(solid !== null && solid + REST <= next + 0.01 + 1e-9, `${label}: it is in by ${solid?.toFixed(2)} s, a rest before what follows at ${next.toFixed(2)}`);
        assert.ok(alphas.size >= 5, `${label}: it fades in, at ${alphas.size} alphas`);
      }
      if (index < 2) {
        const [kind] = PLAYED[index].shipped;
        const named = fadeOf(replay, kind, (item) => item.text === 'with the deadline' && near(item.x, LEFT) && near(item.y, y + 52)).first;
        const result = drawnFor(replay, named).texts.find((item) => near(item.x, RIGHT) && near(item.y, y + 32));
        assert.ok(result && result.alpha === 1, `${label}: ${request.name} is over as shipped when the row with the deadline is named, at ${named.toFixed(2)} s`);
      }
    });
    for (const t of momentsOf(replay.timeline, 'down', 0.02)) {
      const [shipped, shared] = [replay.at(t).groups[3].shipped.shown, replay.at(t).groups[3].shared.shown];
      assert.ok(near(shared, Math.min(shipped, deadline), 1e-6), `${label}: with the model down both rows run on one clock, and the one with the deadline stops there, at ${t.toFixed(2)} s`);
    }
  }
});

test('each further input: the axis and the deadline come in first, then the four requests are named one after another, each with what the model would take', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const watched = [
      ['the axis', (item) => item.text === '0' && near(item.y, 64)],
      ['the deadline', (item) => item.text === `the caller stops waiting at ${commas(replay.data.deadline)} ms` && near(item.y, 48)],
      ...replay.data.requests.map(({ name }, index) => [name, (item) => item.text === name && near(item.x, LEFT) && near(item.y, GROUP_Y + index * GROUP_STEP + 12)]),
    ];
    let before = null;
    for (const [what, find] of watched) {
      const fade = fadeOf(replay, 'intro', find);
      assert.ok(fade.alphas.size >= 5 && fade.solid !== null, `${label}: ${what} fades in, at ${fade.alphas.size} alphas`);
      if (before) assert.ok(fade.first > before.solid, `${label}: ${what} comes in once ${before.what} is in`);
      before = { what, solid: fade.solid };
    }
    for (const t of momentsOf(replay.timeline, 'intro', 0.05)) {
      const drawn = drawnFor(replay, t);
      replay.data.requests.forEach(({ name, attempts }, index) => {
        const y = GROUP_Y + index * GROUP_STEP + 12;
        const named = drawn.texts.find((item) => item.text === name && near(item.y, y));
        const needs = drawn.texts.find((item) => item.text === `the model would take ${attempts.map(commas).join(', ')} ms` && near(item.x, NEEDS_X) && near(item.y, y));
        assert.equal(needs?.alpha, named?.alpha, `${label}: what the model would take comes in with ${name}, at ${t.toFixed(2)} s`);
      });
    }
  }
});

test('each further input: the totals come in once the four requests are over, their heads and then each row, and then the reserve and the practice line, each fading in', () => {
  for (const replay of further()) {
    const { label } = replay;
    const s = studyOf(replay.data);
    const watched = [
      ['totals', 'the heads', (item) => item.text === 'as shipped' && near(item.x, 220) && near(item.y, 362)],
      ['totals', 'the answers in time', (item) => item.text === `${s.totals.inTimeShipped} of 4` && near(item.x, 220) && near(item.y, 380)],
      ['totals', 'the work after the deadline', (item) => item.text === `${commas(s.totals.lateShipped)} ms` && near(item.x, 220) && near(item.y, 398)],
      ['practice', 'the reserve', (item) => item.text === `${commas(replay.data.reserve)} ms kept for a fallback` && near(item.y, 340)],
      ['practice', 'the practice line', (item) => item.text === `practice: with that reserve, ${s.practice.fallbacks} requests end with a fallback where ${s.practice.nothing} ended with nothing` && near(item.y, 422)],
    ];
    let before = null;
    for (const [kind, what, find] of watched) {
      const fade = fadeOf(replay, kind, find);
      assert.ok(fade.alphas.size >= 5 && fade.alphas.has('1.00'), `${label}: ${what} fades in, at ${fade.alphas.size} alphas`);
      if (before) assert.ok(fade.first > before.solid, `${label}: ${what} comes in once ${before.what} is in`);
      before = { what, solid: fade.solid };
      const beats = replay.timeline.beats;
      const prior = beats[beats.indexOf(beatIn(replay, kind)) - 1];
      assert.ok(!drawnFor(replay, prior.start + prior.duration - 1e-6).texts.some(find), `${label}: ${what} waits for its step`);
    }
    // The reserve is laid behind every request's rows as it is named, as solid as its label is.
    for (const t of momentsOf(replay.timeline, 'practice', 0.05)) {
      const drawn = drawnFor(replay, t);
      const named = drawn.texts.find(watched[3][2]);
      const bands = drawn.rects.filter((item) => item.color === TINT);
      assert.equal(bands.length, 4, label);
      assert.ok(bands.every((item) => near(item.alpha, 0.3 * (named ? named.alpha : 0), 1e-9)), `${label}: the reserve fades in with its label at ${t.toFixed(2)} s`);
    }
  }
});

test('each further input: one request after another, a result only once its run is over, the totals once all four are, and nothing taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      at.groups.forEach((group, index) => {
        for (const row of [group.shipped, group.shared]) {
          assert.ok(row.shown >= 0 && row.shown <= row.elapsed, label);
          if (row.done > 0) assert.equal(row.shown, row.elapsed, `${label}: a result waits for the end of its run at ${t}`);
          if (row.shown > 0) assert.ok(row.label === 1 && group.header === 1, `${label}: a row is named before its clock starts at ${t}`);
        }
        assert.ok(group.shipped.shown >= group.shared.shown, `${label}: the run as shipped is never behind the run with the deadline at ${t}`);
        if (index > 0 && group.shipped.shown > 0) assert.equal(at.groups[index - 1].shared.done, 1, `${label}: one request is over before the next starts at ${t}`);
      });
      if (at.totals.head > 0) assert.ok(at.groups.every((group) => group.shipped.done === 1 && group.shared.done === 1), `${label}: the totals wait for the four requests at ${t}`);
      if (at.totals.rows[1] > 0) assert.equal(at.totals.rows[0], 1, label);
      if (at.band > 0) assert.ok(at.totals.rows.every((value) => value === 1), label);
      if (at.practice > 0) assert.equal(at.band, 1, label);
      const alphas = [at.axis, at.deadlineShown, at.band, at.practice, at.totals.head, ...at.totals.rows,
        ...at.groups.flatMap((group) => [group.header, group.shipped.label, group.shipped.done, group.shared.label, group.shared.done])];
      for (const value of alphas) assert.ok(value >= 0 && value <= 1, `${label}: a value in range at ${t}`);
      const values = [...alphas, ...at.groups.flatMap((group) => [group.shipped.shown, group.shared.shown])];
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t}`));
      before = values;
    }
  }
});

test('each further input: every step ends on its own picture, still for its last rest, with every text that is shown solid, on the canvas and apart from the others', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    for (const beat of replay.timeline.beats) {
      const end = drawnFor(replay, beat.start + beat.duration - 1e-6);
      const rest = drawnFor(replay, beat.start + beat.duration - REST + 1e-3);
      for (const key of ['rects', 'strokes', 'texts', 'paths']) assert.deepEqual(rest[key], end[key], `${label}: the end of ${beat.kind} holds still, ${key} and all, for its last ${REST} s`);
      for (const item of end.texts) assert.equal(item.alpha, 1, `${label}, end of ${beat.kind}: "${item.text}" is drawn solid`);
    }
    keepsApart(replay, label);
  }
});

test('each further input finishes on its four requests, both runs of each, its totals and its practice, every text and box in its place', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    const at = replay.at(replay.timeline.duration);
    assert.deepEqual([at.finished, at.axisMs, at.band, at.practice], [true, studyOf(replay.data).axisMs, 1, 1], replay.label);
  }
});

// The inputs at the edges of the limits. edited() is the lesson's input with changes made: a change sets the value at a
// path of names and places, or with gone takes the name away. tried() sets the attempts of requests, each by the place
// of its request; setTo() gives the lesson's input other settings as well.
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
const tried = (...changes) => edited(...changes.map(([place, attempts]) => [['requests', place, 'attempts'], attempts]));
const setTo = (timeout, firstWait, deadline, ...changes) => changed(tried(...changes), [[['timeout'], timeout], [['firstWait'], firstWait], [['deadline'], deadline]]);
const DOWN = [60000, 60000, 60000, 60000];
const LONGEST = ['a cached answer, very fast', 'one cold start, then warm!', 'two cold starts, then warm', 'the provider is down again'];
const LIMIT_CASES = [
  ["the lesson's requests", lesson()],
  ["the lesson's requests with every number written with a decimal point", JSON.parse(JSON.stringify(data).replace(/([0-9])([,\]}])/g, '$1.0$2'))],
  // The input and its settings.
  ['an input without a reserve', edited([['reserve'], gone])],
  ['an input with a further field', edited([['gateway'], 'chat'])],
  ['an input with a further field in place of the reserve', edited([['reserve'], gone], [['fallback'], 300])],
  ['the requests alone, without the settings', lesson().requests],
  ['no input at all', null],
  ['a timeout of 0 ms', edited([['timeout'], 0])],
  ['a first wait of 200.5 ms', edited([['firstWait'], 200.5])],
  ['a deadline of 100,000 ms', edited([['deadline'], 100000])],
  ['a deadline written as text', edited([['deadline'], '3000'])],
  ['a reserve of true', edited([['reserve'], true])],
  ['a timeout of null', edited([['timeout'], null])],
  ['a reserve of -300 ms', edited([['reserve'], -300])],
  // The requests and their names.
  ['three requests', edited([['requests'], lesson().requests.slice(0, 3)])],
  ['five requests', edited([['requests'], [...lesson().requests, { name: 'slow once more', attempts: [5000, 700] }]])],
  ['a request without its attempts', edited([['requests', 0, 'attempts'], gone])],
  ['a request with a further field', edited([['requests', 1, 'region'], 'eu'])],
  ['the requests as a record of names', edited([['requests'], Object.fromEntries(lesson().requests.map(({ name, attempts }) => [name, attempts]))])],
  ['a request written as a list', edited([['requests', 2], ['slow twice, then fast', [5000, 5000, 500]]])],
  ['an empty name', edited([['requests', 0, 'name'], ''])],
  ['a name with two spaces in a row', edited([['requests', 1, 'name'], 'slow,  then fast'])],
  ['a name that ends in a space', edited([['requests', 3, 'name'], 'down '])],
  ['a name with a tab', edited([['requests', 3, 'name'], 'model\tdown'])],
  ['a name with an accent', edited([['requests', 0, 'name'], 'r\u00e9ponse'])],
  ['a name that is a number', edited([['requests', 0, 'name'], 7])],
  ['a name of 26 characters', edited([['requests', 2, 'name'], 'slow twice, and then fast!'])],
  ['a name of 27 characters', edited([['requests', 2, 'name'], 'slow twice, and then fast!!'])],
  ['every name of 26 characters', changed(lesson(), LONGEST.map((name, place) => [['requests', place, 'name'], name]))],
  ['two requests of the same name', edited([['requests', 3, 'name'], 'healthy'])],
  ['names that differ only in case', edited([['requests', 3, 'name'], 'Healthy'])],
  // The attempts.
  ['a request without attempts', tried([0, []])],
  ['a request of five attempts', tried([3, [...DOWN, 60000]])],
  ['an attempt of 0 ms', tried([1, [5000, 0]])],
  ['an attempt of 100,000 ms', tried([3, [100000, 60000, 60000, 60000]])],
  ['an attempt of 99,999 ms', tried([3, [99999, 60000, 60000, 60000]])],
  ['an attempt of 600.5 ms', tried([0, [600.5]])],
  ['an attempt written as text', tried([0, ['600']])],
  ['an attempt of true', tried([0, [true]])],
  ['attempts written as a number', tried([0, 600])],
  ['attempts written as text', tried([0, '600'])],
  // The settings, as the captions tell them.
  ['a wait that ends at the deadline', edited([['firstWait'], 1000])],
  ['a wait that ends 1 ms before the deadline', edited([['firstWait'], 999])],
  ['a deadline that leaves the second attempt all its timeout', edited([['deadline'], 4200])],
  ['a deadline that leaves the second attempt 1 ms less than its timeout', edited([['deadline'], 4199])],
  ['a reserve as long as the deadline', edited([['reserve'], 3000])],
  ['a reserve 1 ms short of the deadline', edited([['reserve'], 2999])],
  ['a reserve of 1 ms', edited([['reserve'], 1])],
  // The four requests, as the captions tell them.
  ['a healthy request of two attempts', tried([0, [600, 600]])],
  ['a healthy request whose attempt times out', tried([0, [2001]])],
  ['a second request answered at once', tried([1, [700]])],
  ['a second request whose first attempt answers', tried([1, [2000, 700]])],
  ['a second request that needs 1 ms more than is left', tried([1, [5000, 801]])],
  ['a second request that needs all that is left', tried([1, [5000, 800]])],
  ['a second request with an attempt it never makes', tried([1, [5000, 700, 700]])],
  ['a second request of three attempts', tried([1, [5000, 5000, 700]])],
  ['a third request answered on its second attempt', tried([2, [5000, 500]])],
  ['a third request whose second attempt answers', tried([2, [5000, 500, 500]])],
  ['a third request whose second attempt takes all its timeout', tried([2, [5000, 2000, 500]])],
  ['a third request whose last attempt times out', tried([2, [5000, 5000, 2001]])],
  ['a third request whose last attempt takes all its timeout', tried([2, [5000, 5000, 2000]])],
  ['a third request answered on its fourth attempt', tried([2, [5000, 5000, 5000, 500]])],
  ['a model down for one attempt', tried([3, [60000]])],
  ['a model that answers the last attempt', tried([3, [60000, 60000, 60000, 2000]])],
  ['a model down for three attempts', tried([3, [60000, 60000, 60000]])],
  // The runs, as the steps play them.
  ['a healthy request answered at its timeout', setTo(900, 200, 1500, [0, [900]], [1, [5000, 300]], [2, [5000, 5000, 500]])],
  ['a healthy request answered at 900 ms', tried([0, [900]])],
  ['a healthy request answered at 901 ms', tried([0, [901]])],
  ['a second request answered at 3,300 ms', setTo(2400, 200, 3500, [2, [5000, 5000, 600]])],
  ['a second request answered at 3,301 ms', setTo(2400, 200, 3500, [1, [5000, 701]], [2, [5000, 5000, 600]])],
  ['a third request answered at 10,800 ms', setTo(2000, 400, 3000, [1, [5000, 600]], [2, [5000, 5000, 5000, 2000]])],
  ['a third request answered at 10,807 ms', setTo(2000, 401, 3001, [1, [5000, 600]], [2, [5000, 5000, 5000, 2000]])],
  ['a model given up at 11,400 ms', setTo(2500, 200, 3300, [1, [5000, 600]], [2, [5000, 5000, 600]])],
  ['a model given up at 11,407 ms', setTo(2500, 201, 3300, [1, [5000, 599]], [2, [5000, 5000, 600]])],
  // The figure.
  ['a model down for two attempts', tried([3, [60000, 60000]])],
  ['a third request answered on its fourth attempt and a model down for three', tried([2, [5000, 5000, 5000, 500]], [3, [60000, 60000, 60000]])],
  ['an outline that ends where the axis does', tried([2, [5000, 5000, 2000]], [3, [60000, 60000]])],
  ['an outline 1 ms past the axis', tried([2, [5000, 5000, 1999]], [3, [60000, 60000]])],
  ['a healthy request of 465 ms', tried([0, [465]])],
  ['a healthy request of 464 ms', tried([0, [464]])],
  ['a second attempt of 50 ms', tried([1, [5000, 50]])],
];
const KEYS = [
  ['fields', /^the input holds exactly timeout, firstWait, deadline, reserve and requests$/],
  ['settings', /^(timeout|firstWait|deadline|reserve) is .*: a whole number of milliseconds from 1 to 99,999$/s],
  ['requests', /^the requests are 4 records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down$/],
  ['names', /^a request is named .*: words of printable ASCII one space apart, every character as wide as the others$/s],
  ['name length', /^the name ".*" has \d+ characters: at most 26, which end before what the model would take$/],
  ['distinct names', /^two requests have the same name: the figure names each request once$/],
  ['attempts', /^the attempts of ".*" are .*: for each attempt the client makes, one to 4, what the model would take, a whole number of milliseconds from 1 to 99,999$/s],
  ['second starts', /^an attempt of [\d,]+ ms and a wait of [\d,]+ ms end at [\d,]+ ms, not before the deadline at [\d,]+: the captions say that a second attempt starts in time$/],
  ['deadline cuts', /^after an attempt and its wait [\d,]+ ms are left, as much as an attempt may take: the captions say that the deadline cuts the time of the second attempt$/],
  ['reserve', /^a reserve of [\d,]+ ms leaves the attempts nothing of the deadline at [\d,]+: the practice says they share what is left$/],
  ['healthy', /^the first request, ".*", would take [\d, ]+ ms: the captions call it healthy, answered by its one attempt$/],
  ['second', /^the second request, ".*", would take [\d, ]+ ms: the captions say its first attempt times out, and its second and last needs no more than the [\d,]+ ms left$/],
  ['third', /^the third request, ".*", would take [\d, ]+ ms: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped$/],
  ['down', /^the last request, ".*", would take [\d, ]+ ms: the captions say the model is down, so that each of its attempts, two or more, times out$/],
  ['clock', /^the run of ".*" (as shipped|with the deadline) lasts [\d,]+ ms: played at 3,000 ms a second, a run has its result in (before the run with the deadline starts|before its step ends) only if it lasts at most [\d,]+ ms$/],
  ['outline', /^the time an attempt of ".*" is allowed (as shipped|with the deadline) ends at [\d,]+ ms, after the axis ends at [\d,]+: its outline would run into the results$/],
  ['numbers', /^a part of [\d,]+ ms of ".*" (as shipped|with the deadline) is drawn [\d.]+ px wide: its number needs [\d.]+, with 4 px at each end$/],
  ['captions pace', /^the caption of the step [a-z]+ is read at [\d.]+ characters a second: at most 60$/],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these requests cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [81, 81]);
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
    // An input drawn at an edge is traced as it is found here, its captions say what its requests hold, it finishes on
    // the texts and boxes they give, and it keeps every text on the canvas and apart, at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the requests hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 19, 'nineteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 2000.0 is the number 2000: the same requests as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's requests with every number written with a decimal point"]), trace);
  // A name of 26 characters ends at 191.8 px, 8.2 px before what the model would take, at 200.
  assert.ok(near(LEFT + 26 * 6.3, 191.8, 1e-9) && NEEDS_X - (LEFT + 26 * 6.3) > 8);
  // The clocks the steps play: a run has its result in, a rest before what comes after it, if it lasts at most this.
  const most = PLAYED.flatMap((plan) => ['shipped', 'shared'].map((side) => {
    const [kind, from] = plan[side];
    const [otherKind, otherFrom] = plan.shared;
    const due = side === 'shipped' && otherKind === kind && otherFrom > from ? otherFrom - 0.3 - REST : beatOf(kind).duration - REST;
    return Math.round((due - from - 0.4) * CLOCK);
  }));
  assert.deepEqual(most, [900, 3900, 3300, 5700, 10800, 9600, 11400, 11400]);
  for (const name of ['a healthy request answered at 900 ms', 'a second request answered at 3,300 ms', 'a third request answered at 10,800 ms', 'a model given up at 11,400 ms']) {
    assert.ok(drawn.includes(name), `${name}: a run as long as its step can play is drawn`);
  }
  // An attempt that takes all its timeout answers, and an outline that ends where the axis does is drawn.
  for (const name of ['a healthy request answered at its timeout', 'a third request whose last attempt takes all its timeout', 'an outline that ends where the axis does']) assert.ok(drawn.includes(name), name);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every name at its longest the texts keep apart', () => {
  // Every number a caption writes is a count of at most four requests or attempts, or a number of milliseconds of at
  // most 22,800: no run lasts more than 11,400 ms by the clocks the steps play, and the work after the deadline of all
  // four requests is at most twice that. So no number has more than six characters. With every number written in six
  // characters, the captions would be read at no more than 47.61 characters a second, the practice's the fastest, then
  // the second step's at 46.67: the pace refuses nothing the other limits let through.
  const NUMBER = /\d{1,3}(?:,\d{3})*/g;
  const paces = timeline.beats.map((beat) => [beat.kind, beat.caption.replace(NUMBER, 'nnnnnn').length / beat.duration]);
  const [fastest, pace] = paces.reduce((best, item) => (item[1] > best[1] ? item : best));
  assert.equal(fastest, 'practice');
  assert.ok(near(pace, 47.61, 0.005) && near(paces.find(([kind]) => kind === 'second')[1], 46.67, 0.005), `${pace.toFixed(2)} characters a second at most`);
  assert.ok(pace < 60);
  const replays = [...further(), ...LIMIT_CASES.filter(([name]) => !Object.hasOwn(REFUSALS, name)).map(([name, input]) => replayOf(input, null, name))];
  for (const replay of replays) {
    for (const beat of replay.timeline.beats) {
      assert.ok((beat.caption.match(NUMBER) ?? []).every((number) => number.length <= 6), `${replay.label}, ${beat.kind}: every number of six characters at most`);
      assert.ok(beat.caption.replace(NUMBER, 'nnnnnn') === timeline.beats.find((own) => own.kind === beat.kind).caption.replace(NUMBER, 'nnnnnn'), `${replay.label}, ${beat.kind}: the words are the lesson's`);
      assert.ok(beat.caption.length / beat.duration <= pace + 1e-9, `${replay.label}, ${beat.kind}`);
    }
  }
  // Every name at its longest: each ends before what the model would take, and the texts keep apart.
  const longest = replayOf(Object.fromEntries(LIMIT_CASES)['every name of 26 characters'], null, 'every name at its longest');
  const end = drawnFor(longest, longest.timeline.duration);
  for (const { name } of longest.data.requests) assert.ok(boxOf(end.texts.find((item) => item.text === name)).right <= NEEDS_X - 8 + 1e-9, name);
  keepsApart(longest, 'every name at its longest');
});
