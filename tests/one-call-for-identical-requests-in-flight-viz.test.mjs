// The lesson animation must replay the real serving: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, serveShipped, serve, waited, X_LABEL, PER_SECOND, xOf, rowY, W, H, PANELS, ROW, SECONDS } from '../scenarios/one-call-for-identical-requests-in-flight/visuals/singleFlightModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/one-call-for-identical-requests-in-flight/python/fixtures/${relative}`, import.meta.url);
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
const { duration: DURATION, requests: REQUESTS } = data;
const SHIPPED = [['call', 3.0], ['call', 3.2], ['call', 3.5], ['call', 3.9], ['call', 4.1], ['call', 4.4], ['call', 5.0], ['call', 5.6], ['cache', 3.4], ['call', 6.6], ['cache', 4.2], ['cache', 5.0]];
const RULE = [['call', 3.0], ['wait', 3.0], ['wait', 3.0], ['call', 3.9], ['wait', 3.0], ['wait', 3.0], ['wait', 3.9], ['wait', 3.0], ['cache', 3.4], ['wait', 3.9], ['cache', 4.2], ['cache', 5.0]];
const INK = '#e9edf6', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const rounded = (answers) => answers.map(([how, when]) => [how, Math.round(when * 1e6) / 1e6]);
// The calls and answers another way: one prompt at a time, as stretches of time during which a call is in flight.
function byPrompt(requests, duration, share) {
  const answers = new Array(requests.length).fill(null);
  let calls = 0;
  for (const prompt of new Set(requests.map(([, name]) => name))) {
    let firstDone = null;
    let done = null;
    requests.forEach(([arrival, name], place) => {
      if (name !== prompt) return;
      if (share) {
        if (done !== null && arrival < done) answers[place] = ['wait', done];
        else if (done !== null) answers[place] = ['cache', arrival];
        else { calls += 1; done = arrival + duration; answers[place] = ['call', done]; }
      } else if (firstDone !== null && firstDone <= arrival) answers[place] = ['cache', arrival];
      else { calls += 1; if (firstDone === null) firstDone = arrival + duration; answers[place] = ['call', arrival + duration]; }
    });
  }
  return [calls, answers];
}
// A context that writes down the text, the rectangles and the rings around boxes that are drawn, with their color and
// how solid they are, and the alignment and the font of each text.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// What is drawn for one request in one panel, read back from the rectangles: its kind, where it begins, and where it ends, in seconds.
function markOf(picture, panel, place) {
  const y = rowY(panel, place);
  const bar = picture.rects.find((rect) => rect.h === 7 && rect.w > 7.5 && near(rect.y, y + 3));
  if (bar) return ['call', (bar.x - xOf(0)) / PER_SECOND, (bar.x + bar.w - xOf(0)) / PER_SECOND, bar.color];
  const line = picture.rects.find((rect) => rect.h === 2 && near(rect.y, y + 6));
  if (line) return ['wait', (line.x - xOf(0)) / PER_SECOND, (line.x + line.w - xOf(0)) / PER_SECOND, line.color];
  const square = picture.rects.find((rect) => rect.h === 7 && rect.w === 7 && near(rect.y, y + 3));
  if (square) return ['cache', (square.x + 3 - xOf(0)) / PER_SECOND, (square.x + 3 - xOf(0)) / PER_SECOND, square.color];
  return null;
}
const roundedMark = (mark) => (mark === null ? null : [mark[0], Math.round(mark[1] * 1000) / 1000, Math.round(mark[2] * 1000) / 1000, mark[3]]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([serveShipped(REQUESTS, DURATION)[0], rounded(serveShipped(REQUESTS, DURATION)[1])], [9, SHIPPED]);
  assert.deepEqual([serve(REQUESTS, DURATION)[0], rounded(serve(REQUESTS, DURATION)[1])], [2, RULE]);
  const lists = [REQUESTS, [], [[0, 'p']], [[0, 'p'], [0, 'p']], [[0, 'p'], [3, 'p'], [3, 'q'], [6, 'q'], [6, 'p']], [[0, 'a'], [0.5, 'b'], [1, 'a'], [1.5, 'b'], [2, 'c'], [4, 'a'], [4.4, 'c'], [5.1, 'c']]];
  for (const requests of lists) for (const duration of [0.5, 3]) {
    assert.deepEqual(serveShipped(requests, duration), byPrompt(requests, duration, false), 'as shipped, one prompt at a time');
    assert.deepEqual(serve(requests, duration), byPrompt(requests, duration, true), 'the rule, one prompt at a time');
  }
  assert.deepEqual(rounded(serve([[0, 'p'], [2.9, 'p'], [3, 'p'], [5.8, 'p']], 3)[1]), [['call', 3], ['wait', 3], ['cache', 3], ['cache', 5.8]], 'a request at the moment the call is done finds the answer in the cache');
  assert.deepEqual([Math.round(waited(REQUESTS, serveShipped(REQUESTS, DURATION)[1]) * 10) / 10, Math.round(waited(REQUESTS, serve(REQUESTS, DURATION)[1]) * 10) / 10, waited([], [])], [27, 17.4, 0]);
  const more = [...REQUESTS, ...data.practice.later];
  const fresh = (done, arrival) => arrival - done <= data.practice.ttl;
  assert.deepEqual([serve(more, DURATION, fresh)[0], rounded(serve(more, DURATION, fresh)[1].slice(12)), serve(more, DURATION)[0]], [5, [['cache', 61], ['cache', 62.5], ['call', 67.3], ['wait', 67.3], ['call', 69], ['call', 133]], 2]);
  assert.deepEqual([REQUESTS.length, REQUESTS[11]], [12, [5.0, 'refund policy']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'count', 'rule', 'wait', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 requests for 2 prompts arrive within 5 seconds. A model call takes 3 seconds', '6 requests for the refund policy arrive before the first call is done',
    'That is 9 model calls for 2 answers', 'the time at which it will be done is written down: 3.0 and 3.9',
    '7 requests wait, and each is answered sooner than a call of its own would answer it',
    'there are 2 model calls where 9 were made, and the requests wait 17.4 seconds in all where they waited 27.0',
    'Then 18 requests need 5 model calls, where an answer that never grows old needs 2']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 requests for 2 different prompts; a model call takes 3.0 seconds', '2.6      refund policy   call, answered 5.6    wait, answered 3.0', '3.6      opening hours   call, answered 6.6    wait, answered 3.9',
    'as shipped:    9 model calls; the requests waited 27.0 seconds in all', 'with the rule: 2 model calls; the requests waited 17.4 seconds in all']) assert.ok(output.includes(printed), printed);
  for (const printed of ['18 requests over 130 seconds; an answer in the cache may be used for 60 seconds', '64.3   refund policy   call, answered 67.3', '64.8   refund policy   wait, answered 67.3', 'model calls: 5']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every request has its mark in each panel: a bar for a call, a line for a wait, a square for the cache, from its arrival to its answer', () => {
  const end = drawn(timeline.duration);
  REQUESTS.forEach(([arrival], place) => {
    const [howShipped, atShipped] = SHIPPED[place];
    assert.deepEqual(roundedMark(markOf(end, 'shipped', place)), [howShipped, howShipped === 'cache' ? atShipped : arrival, atShipped, howShipped === 'call' ? RED : INK], `as shipped, row ${place}`);
    const [how, when] = RULE[place];
    assert.deepEqual(roundedMark(markOf(end, 'rule', place)), [how, how === 'cache' ? when : arrival, when, how === 'call' ? GREEN : INK], `with the rule, row ${place}`);
  });
  const kindsOf = (panel) => REQUESTS.map((request, place) => markOf(end, panel, place)[0]);
  assert.deepEqual([kindsOf('shipped').filter((how) => how === 'call').length, kindsOf('rule').filter((how) => how === 'call').length, kindsOf('rule').filter((how) => how === 'wait').length], [9, 2, 7]);
  // Every line of waiting ends where the call that it waits for ends.
  for (const place of [1, 2, 4, 5, 7]) assert.equal(roundedMark(markOf(end, 'rule', place))[2], 3, 'the refund policy: done at 3.0');
  for (const place of [6, 9]) assert.equal(roundedMark(markOf(end, 'rule', place))[2], 3.9, 'the opening hours: done at 3.9');
  assert.ok(near(xOf(1) - xOf(0), PER_SECOND) && xOf(7) < W - 40 && xOf(0) > X_LABEL + 100, 'one clock for both panels');
});

test('what shipped is drawn first, then the one call for each prompt, and then the requests that wait', () => {
  const early = drawn(endOf('intro'));
  assert.ok(REQUESTS.every((request, place) => markOf(early, 'shipped', place) === null && markOf(early, 'rule', place) === null), 'at first there are only the arrivals');
  const shippedDone = drawn(endOf('count'));
  assert.ok(REQUESTS.every((request, place) => markOf(shippedDone, 'shipped', place) !== null && markOf(shippedDone, 'rule', place) === null), 'the lower panel is empty while what shipped is told');
  const leaders = drawn(endOf('rule'));
  assert.deepEqual(REQUESTS.map((request, place) => (markOf(leaders, 'rule', place) ? place : -1)).filter((place) => place >= 0), [0, 3], 'then the two calls of the rule, and nothing else');
  const growing = drawn(beatOf('rule').start + 1.3);
  const bar = markOf(growing, 'rule', 0);
  assert.ok(bar[2] > 0.5 && bar[2] < 3, 'the call grows from its start to its end');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    if (now.shippedRows > 0) assert.ok(near(now.listed, 12), `at ${t}`);
    if (now.shippedLine > 0) assert.ok(near(now.shippedRows, 12));
    if (now.leaders > 0) assert.equal(now.shippedLine, 1, `what shipped is counted before the rule begins, at ${t}`);
    if (now.others > 0) assert.equal(now.leaders, 1, `the calls are drawn in full before anything waits for them, at ${t}`);
    if (now.ruleLine > 0) assert.ok(near(now.others, 12));
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1);
  }
});

test('the final scene holds every request, both counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.shippedRows, end.shippedLine, end.leaders, end.others, end.ruleLine, end.practiceLine], [12, 12, 1, 1, 12, 1, 1]);
  assert.deepEqual([end.shipped, end.rule, end.practice], [{ calls: 9, waited: 27 }, { calls: 2, waited: 17.4, waits: 7, hits: 3 }, { requests: 18, ttl: 60, calls: 5, callsBefore: 2 }]);
  assert.deepEqual(end.requests.map((request) => [request.shipped.how, request.shipped.at]), SHIPPED);
  assert.deepEqual(end.requests.map((request) => [request.rule.how, request.rule.at]), RULE);
  assert.deepEqual(end.prompts, ['refund policy', 'opening hours']);
});

test('every sampled moment is consistent: twelve requests, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.requests.length, 12);
    const values = [now.listed, now.shippedRows, now.others, now.shippedLine, now.leaders, now.ruleLine, now.practiceLine];
    for (const value of values.slice(0, 3)) assert.ok(value >= 0 && value <= 12);
    for (const value of values.slice(3)) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).shippedRows, scene(0).leaders], [0, 0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve requests on one clock: from the arrival of each to its answer', 'as shipped', 'with the rule', '0.0 refund', '0.9 opening', '5.0 refund', '0 s', '7 s',
    '9 model calls, and 27.0 seconds of waiting in all', '2 model calls, and 17.4 seconds of waiting in all',
    'practice: when an answer may be used for 60 seconds, 18 requests need 5 model calls, and not 2',
    'a model call', 'waiting for a call that another request started', 'answered from the cache']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === '2.6 refund').length, 2, 'every request is named in both panels');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within a
// billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at
// t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at t: it closes
// from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const boxes = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const inStep = (kind, seconds) => beatOf(kind).start + seconds;
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightOf = (entry) => (entry.align === 'right' ? entry.x : entry.x + entry.text.length * 0.6 * sizeOf(entry));
// The parts of the picture: the texts with a name, the moments of arrival at one place, the bar of a call in one row,
// the line of a wait in one row, the square of an answer from the cache in one row, and a text.
const named = (picture, text) => picture.written.filter((each) => each.text === text && each.x === X_LABEL).map((each) => [each.y, each.alpha]);
const ticksAt = (picture, x) => picture.rects.filter((each) => each.w === 1 && each.h === 9 && Math.abs(each.x - x) < 1e-6).map((each) => [each.y, each.alpha]);
const barIn = (picture, panel, place) => picture.rects.filter((each) => each.h === 7 && each.y === rowY(panel, place) + 3 && each.color !== INK).map((each) => [each.x, each.w, each.color]);
const waitIn = (picture, place) => picture.rects.filter((each) => each.h === 2 && each.y === rowY('rule', place) + 6).map((each) => [each.x, each.w, each.color]);
const squareIn = (picture, panel, place) => picture.rects.filter((each) => each.w === 7 && each.h === 7 && each.color === INK && each.x === xOf(REQUESTS[place][0]) - 3 && each.y > rowY(panel, place) && each.y < rowY(panel, place) + ROW)
  .map((each) => [each.y, each.alpha]);
const textAt = (picture, text) => picture.written.filter((each) => each.text === text).map((each) => [each.x, each.y, each.alpha]);
const SHIPPED_COUNT = '9 model calls, and 27.0 seconds of waiting in all', RULE_COUNT = '2 model calls, and 17.4 seconds of waiting in all';
// A run: other requests, with the duration and the practice of the lesson unless they change.
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// Where the captions point in a run, worked out here from the answers found one prompt at a time. A ring stands 3 px
// around a call or a wait over the height of its row, 3 px around the square of an answer from the cache, and 3 px
// around a count at 6.3 px a character, from 11 px over its foot to 3 px under it. In red around each call as shipped
// for the first prompt that starts before its first call is done, the first included, which is done a call's length
// after the first request arrives, from 3.1 seconds into the step of what shipped, the last 0.6 seconds after the
// first; in red on the count as shipped 1.2 seconds into the step of the count, and in white around each answer from
// the cache as shipped from 2.2 seconds, the last 0.6 seconds after the first; in green around the call of each prompt
// with the rule from 2.3 seconds into its step, the last 0.4 seconds after the first; in white around the wait answered
// the most sooner than its call as shipped, the first of them, 3.1 seconds into the step of the waits, and in red
// around that call 3.5 seconds in; and on the two counts, in red and in green, 2.2 and 2.8 seconds into the step of the
// totals.
const markBox = (panel, place, [arrival], [how, when]) => (how === 'cache' ? [xOf(arrival) - 6, rowY(panel, place), 13, ROW] : [xOf(arrival) - 3, rowY(panel, place), xOf(when) - xOf(arrival) + 6, ROW]);
const countBox = (panel, text) => [xOf(SECONDS) - 6.3 * text.length - 3, PANELS[panel] - 19, 6.3 * text.length + 6, 14];
const countText = (requests, [calls, answers]) => `${calls} model calls, and ${waited(requests, answers).toFixed(1)} seconds of waiting in all`;
function scheduleOf(c) {
  const { requests, duration } = c.given, asShipped = byPrompt(requests, duration, false), withRule = byPrompt(requests, duration, true), out = [];
  const inTurn = (places, kind, from_, spread, color, panel, answers) => places.forEach((place, order) => out.push([kind, from_ + (spread * order) / Math.max(1, places.length - 1), markBox(panel, place, requests[place], answers[place]), color]));
  const places = requests.map((request, place) => place);
  inTurn(places.filter((place) => requests[place][1] === requests[0][1] && requests[place][0] < requests[0][0] + duration), 'shipped', 3.1, 0.6, RED, 'shipped', asShipped[1]);
  out.push(['count', 1.2, countBox('shipped', countText(requests, asShipped)), RED]);
  inTurn(places.filter((place) => asShipped[1][place][0] === 'cache'), 'count', 2.2, 0.6, INK, 'shipped', asShipped[1]);
  inTurn(places.filter((place) => withRule[1][place][0] === 'call'), 'rule', 2.3, 0.4, GREEN, 'rule', withRule[1]);
  let most = -1;
  for (const place of places.filter((one) => withRule[1][one][0] === 'wait')) {
    if (most < 0 || asShipped[1][place][1] - withRule[1][place][1] > asShipped[1][most][1] - withRule[1][most][1] + 1e-9) most = place;
  }
  if (most >= 0) out.push(['wait', 3.1, markBox('rule', most, requests[most], withRule[1][most]), INK], ['wait', 3.5, markBox('shipped', most, requests[most], asShipped[1][most]), RED]);
  out.push(['totals', 2.2, countBox('shipped', countText(requests, asShipped)), RED], ['totals', 2.8, countBox('rule', countText(requests, withRule)), GREEN]);
  return out;
}
// The runs the motion is checked on: the lesson, and three others. Nothing waits, and two answers come from the cache
// as shipped, the first of them at the moment the first call is done, so that it does not count as coming before. Two
// waits are answered equally sooner, 1.5 seconds each, so that the first of them gets the ring, with two calls as
// shipped for the first prompt before its first call is done, and the count with the rule a character shorter than
// the count as shipped, 9.0 seconds where 12.0 were waited. And the first request comes at 3 seconds, so that what
// comes before the first call is done is counted from its arrival: two calls, where a count from 0 would find none.
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'nothing waits', ...other({ requests: [[0, 'refund policy'], [3.0, 'refund policy'], [3.4, 'opening hours'], [4.0, 'refund policy']] }) },
  { name: 'a tie for the most sooner', ...other({ requests: [[0, 'refund policy'], [0.5, 'opening hours'], [1.5, 'refund policy'], [2.0, 'opening hours']] }) },
  { name: 'the first request at 3 seconds', ...other({ requests: [[3.0, 'refund policy'], [3.2, 'refund policy'], [4.0, 'opening hours']] }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the runs: each text and each moment of
// arrival lowered by the eased rest of its strength; each call and each wait with the eased share of its length, at
// the pace of its row; each answer from the cache at the strength its row has come, lowered by the eased rest of it;
// and the rings where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), line = c.line, { requests, duration } = c.given, rows = requests.length;
  const asShipped = byPrompt(requests, duration, false)[1], withRule = byPrompt(requests, duration, true)[1];
  const shippedRows = comeAt(line, t, 'shipped', 0.6, 2.4) * rows, leaders = comeAt(line, t, 'rule', 0.6, 1.4), others = comeAt(line, t, 'wait', 0.6, 2.2) * rows;
  const rowOf = (y, below) => { const panel = y < PANELS.rule - 2 ? 'shipped' : 'rule'; return [panel, Math.round((y - below - PANELS[panel]) / ROW)]; };
  const grownOf = (panel, place) => (panel === 'shipped' ? Math.max(0, Math.min(1, shippedRows - place)) : (withRule[place][0] === 'call' ? leaders : Math.max(0, Math.min(1, others - place))));
  const rects = rest.rects.map((each) => {
    if (each.y === 458 || each.y === 461) return each;
    if (each.w === 1 && each.h === 9) return { ...each, y: each.y + awayOf(each.alpha) };
    if (each.h === 7 && each.color !== INK) { const [panel, place] = rowOf(each.y, 3), answer = panel === 'shipped' ? asShipped[place] : withRule[place]; return { ...each, w: (xOf(answer[1]) - xOf(requests[place][0])) * ease(grownOf(panel, place)) }; }
    if (each.h === 2) { const [, place] = rowOf(each.y, 6); return { ...each, w: (xOf(withRule[place][1]) - xOf(requests[place][0])) * ease(grownOf('rule', place)) }; }
    if (each.w === 7 && each.h === 7) { const [panel, place] = rowOf(each.y, 3), grown = grownOf(panel, place); return { ...each, y: each.y + awayOf(grown), alpha: grown }; }
    return each;
  });
  return [rest.written.map((each) => [each.text, each.x, each.y + awayOf(each.alpha), each.color, each.alpha, each.align]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    scheduleOf(c).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion the requests rise into their rows one after another, each with its moment of arrival, in both panels', () => {
  // 1.06 seconds in, the first four rows whole and the fifth, 1.1 refund, at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952
  // px low with its moment of arrival, where at rest it stands in its place.
  const early = inStep('intro', 1.06);
  assert.ok(same([named(moving(early), '1.1 refund'), ticksAt(moving(early), 260), named(moving(early), '0.9 opening'), named(moving(early), '1.4 refund'), named(drawn(early), '1.1 refund'), ticksAt(drawn(early), 260)],
    [[[137.952, 0.4], [319.952, 0.4]], [[129.952, 0.4], [311.952, 0.4]], [[119, 1], [301, 1]], [], [[132, 0.4], [314, 0.4]], [[124, 0.4], [306, 0.4]]]), 'the fifth request rising in');
  // 0.445 seconds in, the first at 0.3 strength 7.136 px low.
  assert.ok(same(named(moving(inStep('intro', 0.445)), '0.0 refund'), [[87.136, 0.3], [269.136, 0.3]]), 'the first request rising in');
  assert.deepEqual(boxes(moving(early)), [], 'no ring in the first step');
});

test('in motion the calls as shipped grow with an ease, the answers from the cache rise in, and red rings close around the six calls that start before the first is done', () => {
  // 1.48 seconds in, the call of the fifth row 0.4 of the way: 300 * 0.256 = 76.8 px long, where at rest 120; and 2.28
  // seconds in, the answer from the cache of the ninth row at 0.4 strength 5.952 px low, where at rest it stands whole.
  const growing = inStep('shipped', 1.48), cached = inStep('shipped', 2.28);
  assert.ok(same([barIn(moving(growing), 'shipped', 4), barIn(moving(growing), 'shipped', 3), barIn(drawn(growing), 'shipped', 4), squareIn(moving(cached), 'shipped', 8), squareIn(drawn(cached), 'shipped', 8)],
    [[[260, 76.8, RED]], [[240, 300, RED]], [[260, 120, RED]], [[182.952, 0.4]], [[177, 1]]]), 'the calls growing and the answer from the cache rising in');
  // From 3.1 seconds, 0.12 seconds apart, a ring closes around each call of the rows 1, 2, 3, 5, 6 and 8, 306 by 13 px:
  // 3.19 seconds in the first 0.3 closed, 6 * (1 - 4 * 0.3^3) = 5.352 px out; 3.55 seconds in the first 0.25 gone, the
  // second closed, the third 0.7 closed, 6 * (1 - 0.892) = 0.648 px out, and the fourth 0.3 closed.
  assert.ok(same([boxes(moving(inStep('shipped', 3.19))), boxes(moving(inStep('shipped', 3.55)))], [[[141.648, 64.648, 316.704, 23.704, RED, 1, 1.5]],
    [[147, 70, 306, 13, RED, 0.75, 1.5], [167, 83, 306, 13, RED, 1, 1.5], [196.352, 95.352, 307.296, 14.296, RED, 1, 1.5], [251.648, 116.648, 316.704, 23.704, RED, 1, 1.5]]]), 'the rings around the calls that start too soon');
  assert.deepEqual([boxes(moving(inStep('shipped', 3.09))), boxes(moving(inStep('shipped', 4.46))), drawn(inStep('shipped', 3.19)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the count as shipped rises in, a red ring closes on it, and white rings close around the three answers from the cache', () => {
  assert.ok(same([textAt(moving(inStep('count', 0.65)), SHIPPED_COUNT), textAt(drawn(inStep('count', 0.65)), SHIPPED_COUNT)], [[[850, 69.136, 0.3]], [[850, 62, 0.3]]]), 'the count rising in');
  // From 1.2 seconds a red ring closes on the count, 49 characters; from 2.2, 0.3 seconds apart, a white ring around
  // the answers from the cache of the rows 9, 11 and 12: 2.59 seconds in the first 0.1 gone and the second 0.3 closed.
  assert.ok(same([boxes(moving(inStep('count', 1.29))), boxes(moving(inStep('count', 1.71))), boxes(moving(inStep('count', 2.59)))], [[[532.948, 45.648, 325.404, 24.704, RED, 1, 1.5]], [[538.3, 51, 314.7, 14, RED, 0.6, 1.5]],
    [[484, 174, 13, 13, INK, 0.9, 1.5], [558.648, 194.648, 23.704, 23.704, INK, 1, 1.5]]]), 'the rings on the count and around the answers from the cache');
  assert.deepEqual([boxes(moving(inStep('count', 1.19))), boxes(moving(inStep('count', 2.19))), boxes(moving(inStep('count', 3.56))), drawn(inStep('count', 1.29)).strokes], [[], [], [], []], 'none before each comes, between them, once they are gone, or at rest');
});

test('in motion the call of each prompt with the rule grows with an ease, and green rings close around both', () => {
  // 1.16 seconds in, 0.4 of the way: both calls 76.8 px long, where at rest 120.
  const growing = inStep('rule', 1.16);
  assert.ok(same([barIn(moving(growing), 'rule', 0), barIn(moving(growing), 'rule', 3), barIn(drawn(growing), 'rule', 0)], [[[150, 76.8, GREEN]], [[240, 76.8, GREEN]], [[150, 120, GREEN]]]), 'the two calls growing');
  // From 2.3 seconds a green ring closes around the call of the refund policy, and from 2.7 around the call of the
  // opening hours: 2.79 seconds in the first 0.35 gone and the second 0.3 closed.
  assert.ok(same([boxes(moving(inStep('rule', 2.39))), boxes(moving(inStep('rule', 2.79)))], [[[141.648, 246.648, 316.704, 23.704, GREEN, 1, 1.5]],
    [[147, 252, 306, 13, GREEN, 0.65, 1.5], [231.648, 285.648, 316.704, 23.704, GREEN, 1, 1.5]]]), 'the rings around the two calls');
  assert.deepEqual([boxes(moving(inStep('rule', 2.29))), boxes(moving(inStep('rule', 3.46))), drawn(inStep('rule', 2.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the waits grow with an ease, the answers from the cache rise in, and a white ring closes around the wait answered the most sooner and then a red ring around its call as shipped', () => {
  // 1.59 seconds in, the wait of the sixth row 0.4 of the way: 160 * 0.256 = 40.96 px long, where at rest 64; and 2.14
  // seconds in, the answer from the cache of the ninth row at 0.4 strength 5.952 px low, where at rest it stands whole.
  const growing = inStep('wait', 1.59), cached = inStep('wait', 2.14);
  assert.ok(same([waitIn(moving(growing), 5), waitIn(moving(growing), 4), waitIn(drawn(growing), 5), squareIn(moving(cached), 'rule', 8), squareIn(drawn(cached), 'rule', 8)],
    [[[290, 40.96, INK]], [[260, 190, INK]], [[290, 64, INK]], [[364.952, 0.4]], [[359, 1]]]), 'the waits growing and the answer from the cache rising in');
  // The row 10, 3.6 opening, waits 0.3 seconds where its call as shipped takes 3, the most sooner of the seven: from
  // 3.1 seconds a white ring closes around its wait, 36 by 13 px, and from 3.5 a red ring around its call as shipped.
  assert.ok(same([boxes(moving(inStep('wait', 3.19))), boxes(moving(inStep('wait', 3.59)))], [[[501.648, 363.648, 46.704, 23.704, INK, 1, 1.5]],
    [[507, 369, 36, 13, INK, 0.65, 1.5], [501.648, 181.648, 316.704, 23.704, RED, 1, 1.5]]]), 'the rings around the wait and around its call as shipped');
  assert.deepEqual([boxes(moving(inStep('wait', 3.09))), boxes(moving(inStep('wait', 4.26))), drawn(inStep('wait', 3.19)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the count with the rule rises in, and rings close on the count as shipped in red and on the count with the rule in green', () => {
  assert.ok(same(textAt(moving(inStep('totals', 0.65)), RULE_COUNT), [[850, 251.136, 0.3]]), 'the count with the rule rising in');
  assert.ok(same([boxes(moving(inStep('totals', 2.29))), boxes(moving(inStep('totals', 2.89)))], [[[532.948, 45.648, 325.404, 24.704, RED, 1, 1.5]],
    [[538.3, 51, 314.7, 14, RED, 0.15, 1.5], [532.948, 227.648, 325.404, 24.704, GREEN, 1, 1.5]]]), 'the rings on the two counts');
  assert.deepEqual([boxes(moving(inStep('totals', 2.19))), boxes(moving(inStep('totals', 3.56))), drawn(inStep('totals', 2.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the practice line rises in, with both counts standing', () => {
  const practice = 'practice: when an answer may be used for 60 seconds, 18 requests need 5 model calls, and not 2', now = moving(inStep('practice', 0.75));
  assert.ok(same([textAt(now, practice), textAt(now, SHIPPED_COUNT), textAt(now, RULE_COUNT)], [[[28, 451.136, 0.3]], [[850, 62, 1]], [[850, 244, 1]]]), 'the practice line rising in');
});

test('in the other runs the rings close only where the captions point', () => {
  const at_ = (name, kind, seconds) => { const c = runNamed(name); return boxes(moving(inStepOf(c, kind, seconds), c.of)); };
  const never = (name, kind) => { const c = runNamed(name), step = c.line.beats.find((beat) => beat.kind === kind); for (let t = step.start; t < step.start + step.duration; t += 0.05) assert.equal(boxes(moving(t, c.of)).length, 0, `${name}: no ring in the ${kind} step at ${t.toFixed(2)}`); };
  // The caption of what shipped counts the requests that the red rings of its step close around.
  assert.deepEqual(RUNS.map((c) => c.line.beats[1].caption.includes(`${{ 'the lesson': 6, 'nothing waits': 1, 'a tie for the most sooner': 2, 'the first request at 3 seconds': 2 }[c.name]} requests for the refund policy arrive before the first call is done`)),
    [true, true, true, true], 'the count in each caption of what shipped');
  // Nothing waits: no ring in the step of the waits; the ring around the one call that starts too soon, and at 3.79
  // seconds it fades alone, where a ring around the answer that comes at the moment that call is done would be 0.3
  // closed; and the white rings around the two answers from the cache as shipped, 0.6 seconds apart.
  never('nothing waits', 'wait');
  assert.ok(same([at_('nothing waits', 'shipped', 3.19), at_('nothing waits', 'shipped', 3.79), at_('nothing waits', 'count', 2.29), at_('nothing waits', 'count', 2.89)], [[[141.648, 64.648, 316.704, 23.704, RED, 1, 1.5]], [[147, 70, 306, 13, RED, 0.15, 1.5]],
    [[438.648, 77.648, 23.704, 23.704, INK, 1, 1.5]], [[444, 83, 13, 13, INK, 0.15, 1.5], [538.648, 103.648, 23.704, 23.704, INK, 1, 1.5]]]), 'the rings of nothing waits');
  // A tie: the two calls that start too soon 0.6 seconds apart; the ring around the first of the two waits answered
  // 1.5 seconds sooner; and the rings on the two counts, the count with the rule 48 characters where the count as
  // shipped is 49.
  assert.ok(same([at_('a tie for the most sooner', 'shipped', 3.79), at_('a tie for the most sooner', 'wait', 3.19), at_('a tie for the most sooner', 'totals', 2.89)],
    [[[147, 70, 306, 13, RED, 0.15, 1.5], [291.648, 90.648, 316.704, 23.704, RED, 1, 1.5]], [[291.648, 272.648, 166.704, 23.704, INK, 1, 1.5]],
      [[538.3, 51, 314.7, 14, RED, 0.15, 1.5], [539.248, 227.648, 319.104, 24.704, GREEN, 1, 1.5]]]), 'the rings of the tie');
  // The first request at 3 seconds: the rings around its call and the call of 3.2 seconds, 0.6 seconds apart, and the
  // rings around the one wait and its call as shipped.
  assert.ok(same([at_('the first request at 3 seconds', 'shipped', 3.79), at_('the first request at 3 seconds', 'wait', 3.59)], [[[447, 70, 306, 13, RED, 0.15, 1.5], [461.648, 77.648, 316.704, 23.704, RED, 1, 1.5]],
    [[467, 265, 286, 13, INK, 0.65, 1.5], [461.648, 77.648, 316.704, 23.704, RED, 1, 1.5]]]), 'the rings of the first request at 3 seconds');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the calls as shipped that start too soon, the answers from the cache as
  // shipped, the calls with the rule, the waits, the wait answered the most sooner, the calls as shipped and with the
  // rule, and the number of rings.
  const facts = (c) => { const schedule = scheduleOf(c), asShipped = byPrompt(c.given.requests, c.given.duration, false), withRule = byPrompt(c.given.requests, c.given.duration, true);
    const waitRing = schedule.find(([kind, start]) => kind === 'wait' && start === 3.1);
    return [c.name, schedule.filter(([kind]) => kind === 'shipped').length, asShipped[1].filter(([how]) => how === 'cache').length, withRule[1].filter(([how]) => how === 'call').length, withRule[1].filter(([how]) => how === 'wait').length,
      waitRing ? Math.round((waitRing[2][1] - PANELS.rule) / ROW) : -1, asShipped[0], withRule[0], schedule.length]; };
  assert.deepEqual(RUNS.map(facts), [['the lesson', 6, 3, 2, 7, 9, 9, 2, 16], ['nothing waits', 1, 2, 2, 0, -1, 2, 2, 8], ['a tie for the most sooner', 2, 0, 2, 2, 2, 4, 2, 9], ['the first request at 3 seconds', 2, 0, 2, 1, 1, 3, 2, 9]], 'what each run is');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1541 + 3 * 617, 'every moment counted');
  assert.ok(held > 640 && moved > 1455, `${held} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: the fifth request in its place at 0.4 strength, the call of its row at its even share, the answer
  // from the cache of the ninth row whole at once, the count in its place at 0.3 strength, the calls with the rule and
  // the wait of the sixth row at their even share, and the answer from the cache with the rule whole at once.
  assert.ok(same([named(drawn(inStep('intro', 1.06)), '1.1 refund'), barIn(drawn(inStep('shipped', 1.48)), 'shipped', 4), squareIn(drawn(inStep('shipped', 2.28)), 'shipped', 8), textAt(drawn(inStep('count', 0.65)), SHIPPED_COUNT),
    barIn(drawn(inStep('rule', 1.16)), 'rule', 3), waitIn(drawn(inStep('wait', 1.59)), 5), squareIn(drawn(inStep('wait', 2.14)), 'rule', 8)],
    [[[132, 0.4], [314, 0.4]], [[260, 120, RED]], [[177, 1]], [[850, 62, 0.3]], [[240, 120, GREEN]], [[290, 64, INK]], [[359, 1]]]), 'each part in its place at its strength');
});
