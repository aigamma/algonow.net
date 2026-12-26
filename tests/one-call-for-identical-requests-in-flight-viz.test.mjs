// The lesson animation must replay the real serving: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, serveShipped, serve, waited, X_LABEL, PER_SECOND, xOf, rowY, W, H } from '../scenarios/one-call-for-identical-requests-in-flight/visuals/singleFlightModel.js';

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
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
