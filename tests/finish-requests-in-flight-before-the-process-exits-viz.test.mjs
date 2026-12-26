// The lesson animation must replay the real outcomes: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, atOnce, drained, exitSecond, cutOff, secondX, barY,
  X_NAME, X0, PX, AXIS_END, PANEL_TOP, ROW, BAR, LETTER, W, H } from '../scenarios/finish-requests-in-flight-before-the-process-exits/visuals/drainFirstModel.js';

const at = (relative) => new URL(`../scenarios/finish-requests-in-flight-before-the-process-exits/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const REQUESTS = data.requests;
const STOP = data.stop;
const GRACE = data.grace;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
const SHIPPED = ['finished', 'finished', 'cut off at 20', 'finished', 'cut off at 20', 'cut off at 20', 'sent elsewhere', 'sent elsewhere'];
const DRAINED = ['finished', 'finished', 'finished', 'finished', 'finished', 'cut off at 50', 'sent elsewhere', 'sent elsewhere'];
const WITH_NOTICE = ['finished', 'finished', 'finished', 'finished', 'finished', 'cut off at 50', 'finished', 'sent elsewhere'];
// A process played second by second: it takes a request that arrives before the signal (and until `notice` seconds
// after it), works one second at a time on every request it has, and exits when nothing is in flight and the
// balancer has stopped sending, or when the grace is over.
function played(requests, stop, grace, notice = 0, refuse = false) {
  const outcomes = requests.map(() => null);
  const left = new Map();
  const horizon = stop + grace;
  for (let second = 0; ; second += 1) {
    requests.forEach(([arrives, takes], number) => {
      if (arrives !== second) return;
      if (second < stop || (second < stop + notice && !refuse && second < horizon)) left.set(number, takes);
      else outcomes[number] = second < stop + notice ? 'refused' : 'sent elsewhere';
    });
    for (const [number, seconds] of [...left]) if (seconds === 0) { outcomes[number] = 'finished'; left.delete(number); }
    if (second >= horizon) { for (const number of left.keys()) outcomes[number] = `cut off at ${horizon}`; return [outcomes.map((outcome) => outcome ?? 'sent elsewhere'), horizon]; }
    if (second >= stop + notice && left.size === 0) return [outcomes.map((outcome) => outcome ?? 'sent elsewhere'), second];
    for (const number of left.keys()) left.set(number, left.get(number) - 1);
  }
}
// Seeded requests: a few seconds for most, and a long answer now and then.
function requestsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => { let second = 0; return Array.from({ length: 3 + next(12) }, () => { second += next(6); return [second, next(6) === 0 ? 20 + next(60) : 1 + next(12)]; }); });
}
// A context that writes down the text, the rectangles, and the frames that are drawn, with their color.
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
// The parts of one of the two pictures, by the row of the request and in seconds.
const rowOf = (panel, y) => (y - PANEL_TOP[panel] - 6) / ROW;
const inPanel = (panel, y) => rowOf(panel, y) > -0.1 && rowOf(panel, y) < 7.1;
const toSecond = (x) => (x - X0) / PX;
const fillsOf = (picture, panel) => picture.rects.filter((rect) => rect.h === BAR && inPanel(panel, rect.y) && near(rowOf(panel, rect.y), Math.round(rowOf(panel, rect.y)))).map((rect) => [Math.round(rowOf(panel, rect.y)), tidy(toSecond(rect.x)), tidy(toSecond(rect.x + rect.w)), rect.color]).sort((one, other) => one[0] - other[0] || one[1] - other[1]);
const framesOf = (picture, panel, color) => picture.frames.filter((frame) => frame.h === BAR - 1 && inPanel(panel, frame.y - 0.5) && frame.color === color).map((frame) => [Math.round(rowOf(panel, frame.y - 0.5)), tidy(toSecond(frame.x - 0.5)), tidy(toSecond(frame.x + frame.w + 0.5))]).sort((one, other) => one[0] - other[0]);
const wordsOf = (picture, panel) => picture.written.filter((entry) => ['cut off', 'finished', 'sent elsewhere'].includes(entry.text) && inPanel(panel, entry.y - 8)).map((entry) => [Math.round(rowOf(panel, entry.y - 8)), entry.text, entry.color, entry.x]).sort((one, other) => one[0] - other[0]);
const exitsOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 3 && rect.y === PANEL_TOP[panel]).map((rect) => [toSecond(rect.x + 1), rect.color]);
const signalsOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 1 && rect.y === PANEL_TOP[panel] && rect.h === 8 * ROW + 6).map((rect) => [toSecond(rect.x), rect.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([REQUESTS.map((request) => atOnce(request, STOP)), REQUESTS.map((request) => drained(request, STOP, GRACE)), REQUESTS.map((request) => drained(request, STOP, GRACE, data.notice)), REQUESTS.map((request) => drained(request, STOP, GRACE, data.notice, true))],
    [SHIPPED, DRAINED, WITH_NOTICE, [...DRAINED.slice(0, 6), 'refused', 'sent elsewhere']]);
  assert.deepEqual([[0, 5, 9, 10, 26, 30, 57, 58, 1000].map((grace) => exitSecond(REQUESTS, STOP, grace)), exitSecond([], 20, 30), exitSecond([[25, 100]], 20, 30), exitSecond([[19, 2]], 20, 30), cutOff(SHIPPED), cutOff(DRAINED), cutOff(['refused', 'finished'])],
    [[20, 25, 29, 30, 46, 50, 77, 78, 78], 20, 20, 21, 3, 1, 0]);
  assert.deepEqual([atOnce([20, 5], 20), atOnce([19, 1], 20), atOnce([19, 2], 20), drained([0, 50], 20, 30), drained([0, 51], 20, 30), drained([22, 6], 20, 30, 5), drained([25, 6], 20, 30, 5), drained([24, 40], 20, 30, 5)],
    ['sent elsewhere', 'finished', 'cut off at 20', 'finished', 'cut off at 50', 'finished', 'sent elsewhere', 'cut off at 50']);
  for (const requests of [REQUESTS, ...requestsOf(17, 150)]) {
    for (const stop of [0, 7, 20, 33]) {
      for (const grace of [0, 5, 30, 90]) {
        assert.deepEqual([requests.map((request) => drained(request, stop, grace)), exitSecond(requests, stop, grace)], played(requests, stop, grace), `a signal at ${stop} and ${grace} seconds of grace`);
        // The practice answer takes it that the grace is longer than the notice.
        if (grace > 4) assert.deepEqual(requests.map((request) => drained(request, stop, grace, 4)), played(requests, stop, grace, 4)[0]);
      }
      assert.deepEqual(requests.map((request) => atOnce(request, stop)), played(requests, stop, 0)[0]);
    }
  }
  assert.deepEqual([REQUESTS, STOP, GRACE, data.notice], [[[0, 12], [5, 8], [9, 20], [14, 4], [16, 30], [18, 60], [22, 6], [26, 10]], 20, 30, 5], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['requests', 'before', 'signal', 'shipped', 'drain', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 requests on one replica', 'Up to second 20 the process answers them as they come. 3 answers have ended, and 3 requests are in flight', 'The 3 requests in flight have 9, 26 and 58 seconds of work left',
    'As shipped, the process exits at once. The 3 requests in flight are cut off', '2 requests finish within the 30 seconds of grace. The last one would need until second 78, and is cut off at second 50',
    'Requests cut off: 3 as shipped, and 1 with a drain, for a deploy that waits 30 seconds', 'With those requests taken, requests refused: 0, and not 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 requests, a signal to stop at second 20, and 30 seconds of grace', '9        20     29    cut off at 20   finished', '18       60     78    cut off at 20   cut off at 50', '22       6      28    sent elsewhere  sent elsewhere',
    'as shipped: the process exits at second 20; requests cut off: 3', 'with a drain: the process exits at second 50; requests cut off: 1']) assert.ok(output.includes(printed), printed);
  for (const printed of ['and a balancer that goes on sending for 5 seconds', '22       6      28    finished', '26       10     36    sent elsewhere', 'requests refused: 0; requests cut off: 1']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every request is a frame from the second it arrives to the second its answer ends, in both pictures', () => {
  const start = drawn(endOf('requests'));
  for (const panel of [0, 1]) {
    assert.deepEqual(framesOf(start, panel, DIM), REQUESTS.map(([arrives, takes], index) => [index, arrives, arrives + takes]), `the plans of picture ${panel}`);
    assert.deepEqual(start.written.filter((entry) => entry.x === X_NAME && entry.text.startsWith('from ') && inPanel(panel, entry.y - 8)).map((entry) => [Math.round(rowOf(panel, entry.y - 8)), entry.text]), REQUESTS.map(([arrives, takes], index) => [index, `from ${arrives} to ${arrives + takes}`]));
    assert.deepEqual([fillsOf(start, panel).length, framesOf(start, panel, RED).length, exitsOf(start, panel).length, signalsOf(start, panel).length, wordsOf(start, panel).length], [0, 0, 0, 0, 0], 'no work is done yet');
  }
  assert.ok(start.written.some((entry) => entry.text === 'as shipped' && entry.x === X_NAME && entry.y === PANEL_TOP[0] - 6 && entry.color === RED) && start.written.some((entry) => entry.text === 'with a drain' && entry.x === X_NAME && entry.y === PANEL_TOP[1] - 6 && entry.color === GREEN));
  assert.ok(secondX(0) === X0 && secondX(1) - secondX(0) === PX && secondX(AXIS_END) + 60 < W && barY(0, 1) - barY(0, 0) === ROW && ROW > BAR && barY(0, 7) + BAR < PANEL_TOP[1] - 20 && barY(1, 7) + BAR < 340 && X_NAME + 13 * LETTER < X0
    && Math.max(...REQUESTS.map(([arrives, takes]) => arrives + takes)) <= AXIS_END, 'every bar fits on the line of seconds, and the two pictures do not touch');
  const axis = start.written.filter((entry) => entry.align === 'center' && /^[0-9]+$/.test(entry.text)).map((entry) => [Number(entry.text), entry.x, entry.color]);
  assert.deepEqual(axis, [0, 10, 20, 30, 40, 50, 60, 70, 80].map((second) => [second, secondX(second), second === 20 || second === 50 ? INK : DIM]), 'the seconds under the pictures, with the signal and the end of the grace marked');
});

test('as shipped the work stops at the signal: three requests have a red frame for the rest, and the process exits at second 20', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(fillsOf(end, 0), [[0, 0, 12, INK], [1, 5, 13, INK], [2, 9, 20, INK], [3, 14, 18, INK], [4, 16, 20, INK], [5, 18, 20, INK]], 'the answers that ended are whole, and the three in flight stop at second 20');
  assert.deepEqual(framesOf(end, 0, RED), [[2, 20, 29], [4, 20, 46], [5, 20, 78]], 'the work that is never done: from the signal to the end of each answer');
  assert.deepEqual(wordsOf(end, 0).map(([row, text, color]) => [row, text, color]), [[2, 'cut off', RED], [4, 'cut off', RED], [5, 'cut off', RED], [6, 'sent elsewhere', DIM], [7, 'sent elsewhere', DIM]]);
  assert.deepEqual([exitsOf(end, 0), signalsOf(end, 0), framesOf(end, 0, RED).length, trace.cutShipped, trace.exitShipped], [[[20, RED]], [[20, INK]], 3, 3, 20]);
  assert.ok(end.written.some((entry) => entry.text === 'the process exits' && entry.x === secondX(20) && entry.y === PANEL_TOP[0] - 6 && entry.color === RED && entry.align === 'center'));
  assert.deepEqual(fillsOf(end, 0).filter(([, , , color]) => color === GREEN), [], 'no work is done after the signal');
});

test('with a drain the requests in flight go on in green, two of them to their end and one to the end of the grace', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(fillsOf(end, 1), [[0, 0, 12, INK], [1, 5, 13, INK], [2, 9, 20, INK], [2, 20, 29, GREEN], [3, 14, 18, INK], [4, 16, 20, INK], [4, 20, 46, GREEN], [5, 18, 20, INK], [5, 20, 50, GREEN]]);
  assert.deepEqual(framesOf(end, 1, RED), [[5, 50, 78]], 'only the answer that does not fit in the grace has work that is never done');
  assert.deepEqual(wordsOf(end, 1).map(([row, text, color]) => [row, text, color]), [[2, 'finished', GREEN], [4, 'finished', GREEN], [5, 'cut off', RED], [6, 'sent elsewhere', DIM], [7, 'sent elsewhere', DIM]]);
  assert.deepEqual([exitsOf(end, 1), signalsOf(end, 1), framesOf(end, 1, RED).length, trace.cutDrained, trace.exitDrained], [[[50, GREEN]], [[20, INK]], 1, 1, 50]);
  assert.ok(fillsOf(end, 1).filter(([, , , color]) => color === GREEN).every(([, from, to]) => from === STOP && to <= STOP + GRACE), 'green work begins at the signal and ends within the grace');
  assert.ok(end.written.some((entry) => entry.text === 'second 20: the signal to stop' && entry.x === secondX(20) && entry.color === INK) && end.written.some((entry) => entry.text === 'second 50: the grace is over' && entry.x === secondX(50) && entry.color === GREEN));
  // No word of an outcome is run through by the line of the exit or of the signal.
  for (const panel of [0, 1]) {
    for (const [row, text, , x] of wordsOf(end, panel)) {
      for (const second of [STOP, exitsOf(end, panel)[0][0]]) assert.ok(x > secondX(second) + 3 || x + text.length * LETTER < secondX(second) - 3, `${text} of row ${row} in picture ${panel}`);
      assert.ok(x >= secondX(REQUESTS[row][0] + REQUESTS[row][1]) + 6 && x + text.length * LETTER < W - 10, 'and it stands behind its bar');
    }
  }
});

test('a clock fills the bars, and the steps come in order: the plans, the work to the signal, the exit as shipped, and the drain', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.clock[1] >= now.clock[0] - 1e-9 && now.clock[0] <= STOP + 1e-9 && now.clock[1] <= STOP + GRACE + 1e-9, where);
    if (now.clock[0] > 0) assert.ok(near(now.plan, 8), where);
    if (now.signal > 0) assert.ok(near(now.clock[0], STOP), where);
    if (now.exit[0] > 0) assert.equal(now.signal, 1, where);
    if (now.clock[1] > STOP + 1e-9) assert.equal(now.exit[0], 1, where);
    if (now.exit[1] > 0) assert.ok(near(now.clock[1], STOP + GRACE), where);
    if (now.shippedLine > 0) assert.equal(now.exit[1], 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const early = drawn(beatOf('before').start + 0.4 + 1.5);
  assert.ok(near(scene(beatOf('before').start + 0.4 + 1.5).clock[0], 10));
  for (const panel of [0, 1]) assert.deepEqual(fillsOf(early, panel), [[0, 0, 10, INK], [1, 5, 10, INK], [2, 9, 10, INK]], 'at second 10 the first three requests are being answered, and nothing is done beyond the clock');
  const signal = drawn(endOf('signal'));
  assert.deepEqual([fillsOf(signal, 0), fillsOf(signal, 1), signalsOf(signal, 0).length, exitsOf(signal, 0).length, framesOf(signal, 0, RED).length], [fillsOf(drawn(timeline.duration), 0), fillsOf(drawn(timeline.duration), 0), 1, 0, 0], 'at the signal both pictures are the same');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([exitsOf(shipped, 0).length, framesOf(shipped, 0, RED).length, exitsOf(shipped, 1).length, fillsOf(shipped, 1).filter(([, , , color]) => color === GREEN).length], [1, 3, 0, 0]);
  const draining = drawn(beatOf('drain').start + 0.6 + 1.5);
  assert.deepEqual([fillsOf(draining, 1).filter(([, , , color]) => color === GREEN), exitsOf(draining, 1).length, framesOf(draining, 1, RED).length, wordsOf(draining, 1).length], [[[2, 20, 29, GREEN], [4, 20, 35, GREEN], [5, 20, 35, GREEN]], 0, 0, 0],
    'at second 35 one request has finished and two go on, and the process has not exited');
});

test('the final scene holds both pictures and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.plan, end.clock, end.signal, end.exit, end.shippedLine, end.ruleLine, end.practiceLine], [8, [20, 50], 1, [1, 1], 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.plan, ...now.clock, now.signal, ...now.exit, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const text of ['eight requests and a signal to stop at second 20: what happens to the requests in flight', 'a bar is a request, from the second it arrives to the second its answer ends',
    'as shipped: the process exits at second 20; requests in flight that are cut off: 3', 'with a drain: the process exits at second 50; requests in flight that finish: 2; cut off: 1',
    'practice: the balancer sends for 5 more seconds; those requests are taken: refused 0, and not 1', 'work before the signal', 'work in the grace', 'work that is never done', 'the plan of a request', 'seconds']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 443).map((rect) => rect.color), key.frames.filter((frame) => frame.y === 443.5).map((frame) => frame.color)], [[INK, GREEN], [RED, DIM]], 'the key has the two kinds of work, the work that is never done, and the plan');
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects, drawn(timeline.duration).frames]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects, drawn(timeline.duration + 60).frames]), 'the still picture is the frame the animation rests on');
});
