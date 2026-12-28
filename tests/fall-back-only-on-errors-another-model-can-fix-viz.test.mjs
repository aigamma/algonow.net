// The lesson animation must replay the real walks down the chain: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, call, ask, askShipped, askWithin, outcomeText, W, H, TRAVEL, START_X, stopX, CALL_BAR, MODEL_X, MODEL_STEP, MODEL_W, ROW_Y, ROW_STEP } from '../scenarios/fall-back-only-on-errors-another-model-can-fix/visuals/modelFallbackModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/requests.json');
const expected = read('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const MODELS = ['large', 'medium', 'small'];
const script = (does) => ({ id: 'x', what: '', does });
// What a chain does with a request, read off what each model does with it: no error is raised or caught.
function walked(request, models, passesOn) {
  const called = [];
  for (const model of models) {
    called.push(model);
    const does = request.does[model] ?? 'answers';
    if (does === 'answers') return { outcome: 'answered', model, called };
    if (does === 'refuses' && passesOn) return { outcome: 'passed on', model: null, called };
  }
  return { outcome: 'no model answered', model: null, called };
}
function made(run) {
  const calls = [];
  try { const result = run(calls); return { outcome: 'answered', model: result.model, called: calls, result }; } catch (error) {
    return { outcome: error.name === 'ValueError' ? 'passed on' : (error.name === 'RuntimeError' ? 'no model answered' : error.name), model: null, called: calls, message: error.message };
  }
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const cases = [...data.requests, script({ large: 'times out', medium: 'refuses' }), script({ large: 'is busy', medium: 'is busy', small: 'refuses' }), script({ small: 'refuses' }),
    script({ large: 'times out', medium: 'is busy', small: 'times out' }), script({ large: 'refuses', medium: 'refuses', small: 'refuses' })];
  for (const request of cases) {
    for (const length of [1, 2, 3]) {
      const models = MODELS.slice(0, length);
      for (const [run, passesOn] of [[(calls) => ask(request, models, calls), true], [(calls) => askShipped(request, models, calls), false]]) {
        const got = made(run);
        const want = walked(request, models, passesOn);
        assert.deepEqual([got.outcome, got.model, got.called], [want.outcome, want.model, want.called], `${JSON.stringify(request.does)} on ${models}`);
      }
    }
  }
  const [, slow, wrong, down] = data.requests;
  assert.deepEqual(made((calls) => ask(down, MODELS, calls)).result, { model: 'small', answer: 'an answer from small', failed: ['large: ConnectionError', 'medium: TimeoutError'] });
  assert.equal(made((calls) => ask(wrong, MODELS, calls)).message, 'large refused the request: the field messages is missing');
  assert.equal(made((calls) => ask(script({ large: 'times out', medium: 'is busy', small: 'times out' }), MODELS, calls)).message, 'no model answered (large: TimeoutError, medium: ConnectionError, small: TimeoutError)');
  assert.equal(made((calls) => askShipped(script({ large: 'refuses', medium: 'refuses', small: 'refuses' }), MODELS, calls)).message, 'no model answered');
  assert.deepEqual(made((calls) => askWithin(down, MODELS, 'medium', calls)).called, ['large', 'medium']);
  assert.equal(made((calls) => askWithin(slow, MODELS, 'medium', calls)).model, 'medium');
  assert.equal(made((calls) => askWithin(down, MODELS, 'small', calls)).model, 'small');
  const log = [];
  assert.equal(call('small', wrong, log), 'an answer from small');
  assert.throws(() => call('large', slow, log), (error) => error.name === 'TimeoutError' && error.message === 'large did not answer in time');
  assert.deepEqual(log, ['small', 'large'], 'every call is written down, also one that fails');
  assert.equal(data.requests.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'healthy', 'slow', 'wrongShipped', 'wrongRule', 'down', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A chain of 3 models: large, then medium, then small', 'r1: the large model answers. One call, either way',
    'r2: the large model times out. Another model can help with that, so both versions go on, and the medium model answers',
    'r3 is wrong: a field is missing', '3 calls later the small model answers, and nothing is reported',
    'the refusal of the large model is not a reason to fall back. It is passed on after 1 call',
    'what failed before: large: ConnectionError; medium: TimeoutError',
    'The 4 requests take 9 calls as shipped and 7 with the rule',
    'r4 may go no further than the medium model. Then no model answers it']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['  r3  a field is missing       small answers           calls: 3', '  r3  a field is missing       passed on: ValueError   calls: 1',
    'calls for the four requests: 9 as shipped, 7 with the rule', 'r4, what failed before the answer: large: ConnectionError; medium: TimeoutError',
    'r3, the error that is passed on: large refused the request: the field messages is missing']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  assert.ok(practice.includes('r4       small answers             no model answers'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a walk is played call by call down the chain, and its outcome waits for its last call', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    at.rows.forEach((row, index) => {
      for (const walk of [row.shipped, row.rule]) {
        for (let call = 1; call < walk.shown.length; call += 1) assert.ok(walk.shown[call - 1] >= walk.shown[call], `one call after the other at ${t.toFixed(2)}`);
        if (walk.shown.length > 1 && walk.shown[1] > 0) assert.equal(walk.shown[0], 1, 'a call is finished before the next one starts');
        if (walk.done > 0) assert.ok(walk.shown.every((value) => value === 1), `an outcome waits for its calls at ${t.toFixed(2)}`);
        if (walk.shown[0] > 0) assert.equal(row.named, 1);
      }
      if (row.rule.shown[0] > 0) assert.equal(row.shipped.done, 1, `as shipped is played before the rule at ${t.toFixed(2)}`);
      if (index > 0 && row.shipped.shown[0] > 0) assert.equal(at.rows[index - 1].rule.done, 1, 'one request after the other');
    });
    if (at.unreported > 0) assert.equal(at.rows[2].shipped.done, 1);
    if (at.totals.alpha > 0) assert.ok(at.rows.every((row) => row.shipped.done === 1 && row.rule.done === 1), `the calls are added up when all walks are over at ${t.toFixed(2)}`);
    if (at.practice > 0 || at.rows[0].floor.shown > 0) assert.equal(at.totals.alpha, 1);
  }
  // The wrong request: as shipped three calls are on show before the rule's single call starts.
  const between = scene(beatOf('wrongRule').start + 0.1);
  assert.deepEqual([between.rows[2].shipped.shown, between.rows[2].shipped.done, between.rows[2].rule.shown], [[1, 1, 1], 1, [0]]);
});

test('the marks drawn under the models are the calls of the functions', () => {
  const end = scene(timeline.duration);
  end.rows.forEach((row, index) => {
    const request = data.requests[index];
    assert.deepEqual([row.shipped.called, row.shipped.outcome, row.shipped.model], [walked(request, MODELS, false).called, walked(request, MODELS, false).outcome, walked(request, MODELS, false).model]);
    assert.deepEqual([row.rule.called, row.rule.outcome, row.rule.model], [walked(request, MODELS, true).called, walked(request, MODELS, true).outcome, walked(request, MODELS, true).model]);
    assert.deepEqual(row.rule.called, row.shipped.called.slice(0, row.rule.called.length), 'the rule makes the same calls and stops sooner');
    assert.deepEqual(row.does, MODELS.map((model) => request.does[model] ?? 'answers'));
    for (const walk of [row.shipped, row.rule, row.floor]) assert.deepEqual(walk.called, MODELS.slice(0, walk.called.length), 'the calls go down the chain in order');
  });
  assert.equal(end.rows.reduce((sum, row) => sum + row.shipped.called.length, 0), end.totals.shipped);
  assert.equal(end.rows.reduce((sum, row) => sum + row.rule.called.length, 0), end.totals.rule);
  assert.deepEqual(end.rows.map((row) => [outcomeText(row.shipped), outcomeText(row.rule), outcomeText(row.floor)]), [
    ['large answers, 1 call', 'large answers, 1 call', 'large answers, 1 call'],
    ['medium answers, 2 calls', 'medium answers, 2 calls', 'medium answers, 2 calls'],
    ['small answers, 3 calls', 'passed on: ValueError, 1 call', 'passed on: ValueError, 1 call'],
    ['small answers, 3 calls', 'small answers, 3 calls', 'no model answers, 2 calls']]);
});

test('the final scene holds the four requests, both walks of each, the calls in all, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.models, end.floorModel, end.chain, end.unreported, end.practice], [MODELS, 'medium', 1, 1, 1]);
  assert.deepEqual(end.totals, { shipped: 9, rule: 7, alpha: 1 });
  assert.ok(end.rows.every((row) => row.named === 1 && row.shipped.done === 1 && row.rule.done === 1 && row.floor.shown === 1 && [...row.shipped.shown, ...row.rule.shown].every((value) => value === 1)));
  assert.deepEqual(end.rows[3].rule.failed, ['large: ConnectionError', 'medium: TimeoutError']);
  assert.equal(end.rows[2].rule.error, 'large refused the request: the field messages is missing');
  assert.deepEqual(end.rows.map((row) => row.id), ['r1', 'r2', 'r3', 'r4']);
});

test('every sampled moment is consistent: four rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 4);
    const values = [at.chain, at.unreported, at.totals.alpha, at.practice, ...at.rows.flatMap((row) => [row.named, ...row.shipped.shown, row.shipped.done, ...row.rule.shown, row.rule.done, row.floor.shown])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).rows.every((row) => row.named === 0 && row.shipped.shown.every((value) => value === 0)));
});

test('drawScene writes the outcome of every walk, and runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push(String(args[0])); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  for (const text of ['1. large', '2. medium', '3. small', 'small answers, 3 calls', 'passed on: ValueError, 1 call', 'medium answers, 2 calls', 'large answers, 1 call',
    'calls for the four requests: 9 as shipped, 7 with the rule', 'practice: r4 may go no further than medium: no model answers, 2 calls']) assert.ok(written.includes(text), text);
  const end = scene(timeline.duration);
  const walks = end.rows.flatMap((row) => [row.shipped, row.rule]);
  const failedCalls = walks.reduce((sum, walk) => sum + walk.called.length - (walk.outcome === 'no model answered' ? 0 : 1), 0);
  assert.equal(written.filter((text) => text === 'the next one').length, failedCalls, 'one mark for every call after which the next model was tried');
  assert.equal(failedCalls, 5 + 3, 'five as shipped and three with the rule');
  assert.equal(written.filter((text) => text === 'passed on').length, 1);
  const boxes = end.rows.reduce((sum, row) => sum + row.does.filter((does) => does === 'answers').length, 0);
  assert.equal(written.filter((text) => text === 'answers').length, boxes + walks.filter((walk) => walk.outcome === 'answered').length);
  assert.deepEqual([boxes, walks.filter((walk) => walk.outcome === 'answered').length], [7, 7], 'seven boxes in which a model answers, and seven walks that end with an answer');
});

// ---------------------------------------------------------------- the motion
// A request travels down the chain as a token, from model to model along the calls of its walk; each mark appears
// as the token reaches it, the calls in all grow as bars, and the end of the practice chain grows down its row.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const tokens = (drawn) => drawn.paths.filter((path) => path.kind === 'fill' && close(path.box[2] - path.box[0], 8)).map((path) => [micro((path.box[0] + path.box[2]) / 2), micro((path.box[1] + path.box[3]) / 2), path.color]);
const ALL = []; for (let t = 0; t <= timeline.duration; t += 0.05) ALL.push(Number(t.toFixed(2)));

test('each walk is a token that travels down the chain, stopping at the model of each call in turn, and never goes back', () => {
  const rows = scene(timeline.duration).rows;
  rows.forEach((row, index) => {
    for (const [side, color, offset] of [['shipped', '#f0b94b', 28], ['rule', '#62d98a', 46]]) {
      const walk = row[side];
      const y = micro(ROW_Y + index * ROW_STEP + offset + 8);
      const stops = walk.called.map((model) => micro(stopX(MODELS.indexOf(model))));
      let last = -Infinity;
      const visited = new Set();
      for (const t of ALL) {
        for (const [x] of tokens(drawnAt(t)).filter(([, ty, c]) => close(ty, y) && c === color)) {
          assert.ok(x >= last - 1e-6, `the ${side} token of ${row.id} only moves down the chain at ${t}`);
          assert.ok(x >= micro(START_X) - 1e-6 && x <= stops[stops.length - 1] + 1e-6, `and keeps between the start and its last stop at ${t}`);
          last = x;
          stops.forEach((stop, place) => { if (close(x, stop)) visited.add(place); });
        }
      }
      assert.deepEqual([...visited].sort(), stops.map((_, place) => place), `the ${side} token of ${row.id} stops at each of its ${stops.length} calls`);
      assert.deepEqual(tokens(drawnAt(timeline.duration)).filter(([, ty, c]) => close(ty, y) && c === color), [], 'and is gone once the outcome is told');
    }
  });
});

test('a mark appears as the token reaches its model, and not before', () => {
  for (const t of ALL) {
    const now = scene(t);
    for (const row of now.rows) for (const side of ['shipped', 'rule']) {
      row[side].shown.forEach((shown, index) => { if (shown > 0) assert.equal(row[side].travel[index], 1, `${row.id} ${side} call ${index + 1} at ${t}`); });
    }
  }
  assert.equal(TRAVEL, 0.35);
});

test('the calls in all grow as bars on the line that counts them, 14 px a call', () => {
  const bars = (t) => drawnAt(t).rects.filter((rect) => close(rect.x, CALL_BAR.x) && rect.h === 6).map((rect) => [micro(rect.y), micro(rect.w), rect.color]);
  assert.deepEqual(bars(timeline.duration), [[393, 9 * CALL_BAR.per, '#f0b94b'], [401, 7 * CALL_BAR.per, '#62d98a']], '9 calls as shipped, 7 with the rule');
  assert.deepEqual(bars(beatOf('totals').start + 0.5), []);
  const half = bars(beatOf('totals').start + 1.2);
  assert.ok(half.length && half[0][1] > 0 && half[0][1] < 9 * CALL_BAR.per, 'half way, the bar is growing');
});

test('the end of the practice chain grows down the row of the only request whose outcome it changes', () => {
  const ends = (t) => drawnAt(t).rects.filter((rect) => rect.color === '#b78cff' && rect.w === 2 && rect.y < 400).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.h)]);
  const x = micro(MODEL_X + MODELS.indexOf('medium') * MODEL_STEP + MODEL_W + 4);
  assert.deepEqual(ends(timeline.duration), [[x, ROW_Y + 3 * ROW_STEP - 2, 66]], 'r4: no model answers when the chain ends at medium');
  const growing = ends(beatOf('practice').start + 0.7);
  assert.ok(growing.length === 1 && growing[0][2] > 0 && growing[0][2] < 66, 'it is seen growing');
});
