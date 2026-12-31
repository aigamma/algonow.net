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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further chains and their requests (alternate-inputs.json): pro, standard and
// lite, where the lite model is busy at the first request, pro is busy at the second, the wrong one times out at pro
// and is refused by standard, and the fourth times out at pro and finds standard busy; then primary, backup and local,
// where the other two would fail the first request, primary times out at the second, refuses the wrong one, and is busy
// at the fourth. Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The
// tests below hold each to what the lesson's own requests are held to, against what is found here apart from the
// model: every walk read off what each model does with the request, with no error raised or caught, and the captions,
// the texts and the boxes of the figure written from those.
import { createHash } from 'node:crypto';
import { PREFIX, LEFT, OUT_X, MODEL_COUNT, NAME_MAX, LABEL_MAX } from '../scenarios/fall-back-only-on-errors-another-model-can-fix/visuals/modelFallbackModel.js';

const ALTERNATES = read('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/alternate-inputs.json');
const ALTERNATE_TRACES = read('../scenarios/fall-back-only-on-errors-another-model-can-fix/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's requests");
const FURTHER_LABELS = ['the chain of pro, standard and lite', 'the chain of primary, backup and local'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const within = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
// Every frame of a step, every 0.02 s, drawn once for each input, with its scene.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t), replay.at(t)]));
    return kept.get(key);
  };
})();
const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';

// What a chain does with a request, read off what each model does with it, with no error raised or caught. A model the
// request does not name answers, and only the request's own names count. As shipped every failure sends the request
// on; with the rule only a timeout or a busy model does, and a refusal is passed on with its message. An answer with
// the rule says what failed before it; as shipped, nothing is kept of what failed.
const ERROR_OF = { 'times out': 'TimeoutError', 'is busy': 'ConnectionError' };
const doingOf = (request, model) => (Object.hasOwn(request.does, model) ? request.does[model] : 'answers');
const walkOf = (request, models, passesOn) => {
  const called = [];
  const failed = [];
  for (const model of models) {
    called.push(model);
    const does = doingOf(request, model);
    if (does === 'answers') return { outcome: 'answered', model, called, failed: passesOn ? failed : [], error: null };
    if (does === 'refuses' && passesOn) return { outcome: 'passed on', model: null, called, failed: [], error: `${model} refused the request: the field messages is missing` };
    if (Object.hasOwn(ERROR_OF, does)) failed.push(`${model}: ${ERROR_OF[does]}`);
  }
  return { outcome: 'no model answered', model: null, called, failed: [], error: null };
};
// The trace a chain and its requests give, written here from those walks: the chain of the practice ends at its floor.
const expectedOf = (input) => {
  const { models, floor } = input;
  const chain = models.slice(0, models.indexOf(floor) + 1);
  const requests = input.requests.map((request) => ({ id: request.id, what: request.what, does: models.map((model) => doingOf(request, model)),
    shipped: walkOf(request, models, false), rule: walkOf(request, models, true), floor: walkOf(request, chain, true) }));
  const sum = (key) => requests.reduce((total, entry) => total + entry[key].called.length, 0);
  return { models, requests, floor, calls: { shipped: sum('shipped'), rule: sum('rule') } };
};
// What the captions claim of a chain and its requests, held to what the walks come to: only the third request is
// refused by any model; the first model answers the first request, one call either way; at the second the first model
// times out or is busy and the second answers, two calls either way; as shipped the third model answers the third
// request after three calls, and with the rule its first refusal is passed on, past models that only timed out or were
// busy; at the fourth one of the first two models is busy and one times out, and the third answers after three calls
// either way; the chain that ends at the middle model changes the outcome of the fourth request alone, which no model
// then answers; and the calls in all differ by the wrong request alone.
const claimsHold = (input, label) => {
  const s = expectedOf(input);
  const [first, second, third] = s.models;
  const [healthy, slow, wrong, down] = s.requests;
  assert.deepEqual(s.requests.map((row) => row.does.includes('refuses')), [false, false, true, false], `${label}: only the third request is refused`);
  for (const walk of [healthy.shipped, healthy.rule]) assert.deepEqual([walk.outcome, walk.model, walk.called], ['answered', first, [first]], `${label}: the first request`);
  assert.ok(Object.hasOwn(ERROR_OF, slow.does[0]), `${label}: the first model fails the second request with an error another model can fix`);
  for (const walk of [slow.shipped, slow.rule]) assert.deepEqual([walk.outcome, walk.model, walk.called], ['answered', second, [first, second]], `${label}: the second request`);
  assert.deepEqual([wrong.shipped.outcome, wrong.shipped.model, wrong.shipped.called], ['answered', third, s.models], `${label}: as shipped the third model answers the wrong request`);
  const refusedAt = wrong.does.indexOf('refuses');
  assert.deepEqual([wrong.rule.outcome, wrong.rule.called], ['passed on', s.models.slice(0, refusedAt + 1)], `${label}: the first refusal is passed on`);
  assert.ok(refusedAt <= 1 && wrong.does.slice(0, refusedAt).every((does) => Object.hasOwn(ERROR_OF, does)), `${label}: the rule goes on only past a timeout or a busy model`);
  assert.deepEqual([...down.does.slice(0, 2)].sort(), ['is busy', 'times out'], `${label}: one model is busy and one times out at the fourth request`);
  for (const walk of [down.shipped, down.rule]) assert.deepEqual([walk.outcome, walk.model, walk.called], ['answered', third, s.models], `${label}: the fourth request`);
  assert.equal(input.floor, second, `${label}: the practice chain ends at the middle model`);
  assert.deepEqual(s.requests.map((row) => row.floor.outcome !== row.rule.outcome), [false, false, false, true], `${label}: the practice changes the fourth request alone`);
  assert.deepEqual([down.floor.outcome, down.floor.called], ['no model answered', [first, second]], `${label}: then no model answers it`);
  assert.equal(s.calls.shipped - s.calls.rule, wrong.shipped.called.length - wrong.rule.called.length, `${label}: the calls differ by the wrong request alone`);
};
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const toldAs = (walk) => (walk.outcome === 'answered' ? `${walk.model} answers, ${plural(walk.called.length, 'call')}`
  : `${walk.outcome === 'passed on' ? 'passed on: ValueError' : 'no model answers'}, ${plural(walk.called.length, 'call')}`);
// The eight captions, written here from what the walks come to.
const captionsFor = (input) => {
  const s = expectedOf(input);
  const [healthy, slow, wrong, down] = s.requests;
  return [
    `A chain of ${s.models.length} models: ${s.models.join(', then ')}. And ${s.requests.length} requests, with what each model does with each of them.`,
    `${healthy.id}: the ${healthy.rule.model} model answers. One call, either way.`,
    `${slow.id}: the ${s.models[0]} model ${slow.does[0]}. Another model can help with that, so both versions go on, and the ${slow.rule.model} model answers.`,
    `${wrong.id} is wrong: a field is missing. As shipped that is one more error to skip. ${wrong.shipped.called.length} calls later the ${wrong.shipped.model} model answers, and nothing is reported.`,
    `With the rule, the refusal of the ${s.models[wrong.does.indexOf('refuses')]} model is not a reason to fall back. It is passed on after ${plural(wrong.rule.called.length, 'call')}, and somebody hears of the missing field.`,
    `${down.id}: one model is busy and one times out. Both versions reach the ${down.rule.model} model, and the result of the new one says what failed before: ${down.rule.failed.join('; ')}.`,
    `The ${s.requests.length} requests take ${s.calls.shipped} calls as shipped and ${s.calls.rule} with the rule. The difference is the wrong request.`,
    `Practice variation: ${down.id} may go no further than the ${input.floor} model. Then ${down.floor.outcome === 'answered' ? `the ${down.floor.model} model answers` : 'no model answers it'}, where the ${down.rule.model} one did before.`,
  ];
};
// Where a request's row stands, and the left edge of a model's box.
const rowY = (index) => ROW_Y + index * ROW_STEP;
const boxX = (models, model) => MODEL_X + models.indexOf(model) * MODEL_STEP;
// Every text of the finished picture, written here from what the walks come to: what it says, where it stands, its
// colour, and how solid it is. Under each request a mark for every call of both walks: the next one after a call that
// failed, and in the call that ended the walk what it did, written dark on its box.
const finishedTextsFor = (input) => {
  const s = expectedOf(input);
  const out = [['a fallback is for what another model can fix', LEFT, 30, INK, 1]];
  s.models.forEach((model, index) => out.push([`${index + 1}. ${model}`, MODEL_X + index * MODEL_STEP + MODEL_W / 2, 70, INK, 1]));
  s.requests.forEach((row, index) => {
    const y = rowY(index);
    const wrong = row.does.includes('refuses');
    out.push([`${row.id}  ${row.what}`, LEFT, y + 16, INK, 1]);
    row.does.forEach((does, column) => out.push([does, MODEL_X + column * MODEL_STEP + MODEL_W / 2, y + 16, does === 'answers' ? INK : DIM, 1]));
    for (const [walk, name, color, base, outcomeColor] of [[row.shipped, 'as shipped', AMBER, 28, wrong ? RED : AMBER], [row.rule, 'with the rule', GREEN, 46, GREEN]]) {
      out.push([name, LEFT, y + base + 12, color, 1]);
      walk.called.forEach((model, place) => {
        const last = place === walk.called.length - 1 && walk.outcome !== 'no model answered';
        out.push([last ? (walk.outcome === 'answered' ? 'answers' : 'passed on') : 'the next one', boxX(s.models, model) + MODEL_W / 2, y + base + 12, last ? BG : color, 1]);
      });
      out.push([toldAs(walk), OUT_X, y + base + 12, outcomeColor, 1]);
    }
  });
  const last = s.requests.at(-1);
  out.push(['as shipped, the weakest model answers a request that is wrong, and no error is reported', LEFT, 384, RED, 1],
    [`calls for the four requests: ${s.calls.shipped} as shipped, ${s.calls.rule} with the rule`, LEFT, 404, INK, 1],
    [`practice: ${last.id} may go no further than ${input.floor}: ${toldAs(last.floor)}`, LEFT, 424, AMBER, 1],
    ['a call that failed', LEFT + 38, 459, DIM, 1], ['the call that ended it', 248, 459, DIM, 1], ['an answer to a wrong request', 458, 459, DIM, 1],
    ['the end of a chain (practice)', 682, 459, DIM, 1]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1]) && within(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
// The boxes of the finished picture, in the order they are drawn: the background; for each request the boxes of what
// the three models do, then the box of the call that ended each walk, red where a wrong request is answered as
// shipped, and on the row of the only request whose outcome the practice changes the end of its chain; the calls in
// all as two bars; and the three filled boxes of the key. Then the outlines: for each request its three boxes, then a
// mark for every call after which the next model was tried, as shipped and with the rule; and the outlined box of
// the key.
const sameShapes = (drawn, input, what) => {
  const s = expectedOf(input);
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = [];
  s.requests.forEach((row, index) => {
    const y = rowY(index);
    row.does.forEach((_, column) => {
      rects.push([MODEL_X + column * MODEL_STEP, y, MODEL_W, 24, CELL, 1]);
      strokes.push([MODEL_X + column * MODEL_STEP + 0.5, y + 0.5, MODEL_W - 1, 23, LINE, 1]);
    });
    for (const [walk, color, base, endColor] of [[row.shipped, AMBER, 28, row.does.includes('refuses') ? RED : AMBER], [row.rule, GREEN, 46, GREEN]]) {
      walk.called.forEach((model, place) => {
        if (place === walk.called.length - 1 && walk.outcome !== 'no model answered') rects.push([boxX(s.models, model), y + base, MODEL_W, 16, endColor, 1]);
        else strokes.push([boxX(s.models, model) + 0.5, y + base + 0.5, MODEL_W - 1, 15, color, 1]);
      });
    }
    if (row.floor.outcome !== row.rule.outcome) rects.push([boxX(s.models, input.floor) + MODEL_W + 4, y - 2, 2, 66, TINT, 1]);
  });
  rects.push([CALL_BAR.x, 393, s.calls.shipped * CALL_BAR.per, 6, AMBER, 1], [CALL_BAR.x, 401, s.calls.rule * CALL_BAR.per, 6, GREEN, 1],
    [210, 448, 30, 14, DIM, 1], [420, 448, 30, 14, RED, 1], [672, 447, 2, 16, TINT, 1]);
  strokes.push([LEFT + 0.5, 448.5, 29, 13, DIM, 1]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colours, how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => within(item[key], want[index][place])), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, `${what}: no token is left on the way`);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; the names of the models keep
// at least 10 px apart across the top; and each label ends at least 11.9 px before the boxes of the first model as they
// slide in from 210.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    const across = still.filter((box) => box.y === 70).sort((a, b) => a.left - b.left);
    across.slice(1).forEach((box, index) => assert.ok(box.left - across[index].right >= 10 - 1e-9, `${what}: ${across[index].text} and ${box.text} keep 10 px apart across the top`));
    for (const box of still.filter((each) => each.x === LEFT && replay.trace.requests.some((row, index) => each.y === rowY(index) + 16))) {
      assert.ok(box.right <= MODEL_X - 20 - 11.9 + 1e-9, `${what}: the label ${box.text} ends 11.9 px before the boxes slide in`);
    }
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
// A token: a filled dot 8 px across, where its centre is and its colour.
const tokensIn = (drawn) => drawn.paths.filter((path) => path.kind === 'fill' && close(path.box[2] - path.box[0], 8)).map((path) => [micro((path.box[0] + path.box[2]) / 2), micro((path.box[1] + path.box[3]) / 2), path.color]);
const momentsOf = (replay) => { const out = []; for (let t = 0; t <= replay.timeline.duration; t += 0.05) out.push(Number(t.toFixed(2))); return out; };
// Every frame of the whole figure, every 0.05 s, drawn once for each input, with its scene.
const everyFrame = (() => {
  const kept = new Map();
  return (replay) => {
    if (!kept.has(replay.label)) kept.set(replay.label, momentsOf(replay).map((t) => [t, drawnFor(replay, t), replay.at(t)]));
    return kept.get(replay.label);
  };
})();
// The step in which each request's walk is played, as shipped and with the rule.
const STEP_OF = { shipped: ['healthy', 'slow', 'wrongShipped', 'down'], rule: ['healthy', 'slow', 'wrongRule', 'down'] };

const PUBLISHED = [
  "A chain of 3 models: large, then medium, then small. And 4 requests, with what each model does with each of them.",
  "r1: the large model answers. One call, either way.",
  "r2: the large model times out. Another model can help with that, so both versions go on, and the medium model answers.",
  "r3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the small model answers, and nothing is reported.",
  "With the rule, the refusal of the large model is not a reason to fall back. It is passed on after 1 call, and somebody hears of the missing field.",
  "r4: one model is busy and one times out. Both versions reach the small model, and the result of the new one says what failed before: large: ConnectionError; medium: TimeoutError.",
  "The 4 requests take 9 calls as shipped and 7 with the rule. The difference is the wrong request.",
  "Practice variation: r4 may go no further than the medium model. Then no model answers it, where the small one did before.",
];
const PUBLISHED_TEXTS = [
  ["a fallback is for what another model can fix",28,30,"#e9edf6"],
  ["1. large",290,70,"#e9edf6"],
  ["2. medium",420,70,"#e9edf6"],
  ["3. small",550,70,"#e9edf6"],
  ["r1  all is well",28,100,"#e9edf6"],
  ["answers",290,100,"#e9edf6"],
  ["answers",420,100,"#e9edf6"],
  ["answers",550,100,"#e9edf6"],
  ["as shipped",28,124,"#f0b94b"],
  ["answers",290,124,"#0d1119"],
  ["large answers, 1 call",624,124,"#f0b94b"],
  ["with the rule",28,142,"#62d98a"],
  ["answers",290,142,"#0d1119"],
  ["large answers, 1 call",624,142,"#62d98a"],
  ["r2  the large model is slow",28,172,"#e9edf6"],
  ["times out",290,172,"#9aa5bd"],
  ["answers",420,172,"#e9edf6"],
  ["answers",550,172,"#e9edf6"],
  ["as shipped",28,196,"#f0b94b"],
  ["the next one",290,196,"#f0b94b"],
  ["answers",420,196,"#0d1119"],
  ["medium answers, 2 calls",624,196,"#f0b94b"],
  ["with the rule",28,214,"#62d98a"],
  ["the next one",290,214,"#62d98a"],
  ["answers",420,214,"#0d1119"],
  ["medium answers, 2 calls",624,214,"#62d98a"],
  ["r3  a field is missing",28,244,"#e9edf6"],
  ["refuses",290,244,"#9aa5bd"],
  ["refuses",420,244,"#9aa5bd"],
  ["answers",550,244,"#e9edf6"],
  ["as shipped",28,268,"#f0b94b"],
  ["the next one",290,268,"#f0b94b"],
  ["the next one",420,268,"#f0b94b"],
  ["answers",550,268,"#0d1119"],
  ["small answers, 3 calls",624,268,"#e2606c"],
  ["with the rule",28,286,"#62d98a"],
  ["passed on",290,286,"#0d1119"],
  ["passed on: ValueError, 1 call",624,286,"#62d98a"],
  ["r4  two models are down",28,316,"#e9edf6"],
  ["is busy",290,316,"#9aa5bd"],
  ["times out",420,316,"#9aa5bd"],
  ["answers",550,316,"#e9edf6"],
  ["as shipped",28,340,"#f0b94b"],
  ["the next one",290,340,"#f0b94b"],
  ["the next one",420,340,"#f0b94b"],
  ["answers",550,340,"#0d1119"],
  ["small answers, 3 calls",624,340,"#f0b94b"],
  ["with the rule",28,358,"#62d98a"],
  ["the next one",290,358,"#62d98a"],
  ["the next one",420,358,"#62d98a"],
  ["answers",550,358,"#0d1119"],
  ["small answers, 3 calls",624,358,"#62d98a"],
  ["as shipped, the weakest model answers a request that is wrong, and no error is reported",28,384,"#e2606c"],
  ["calls for the four requests: 9 as shipped, 7 with the rule",28,404,"#e9edf6"],
  ["practice: r4 may go no further than medium: no model answers, 2 calls",28,424,"#f0b94b"],
  ["a call that failed",66,459,"#9aa5bd"],
  ["the call that ended it",248,459,"#9aa5bd"],
  ["an answer to a wrong request",458,459,"#9aa5bd"],
  ["the end of a chain (practice)",682,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'a6987af48dc50d7decb1ec735e8e2e6f3cb4a354fa5381f806954dceee84288f';
const FURTHER_CAPTIONS = [
  [
    "A chain of 3 models: pro, then standard, then lite. And 4 requests, with what each model does with each of them.",
    "q1: the pro model answers. One call, either way.",
    "q2: the pro model is busy. Another model can help with that, so both versions go on, and the standard model answers.",
    "q3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the lite model answers, and nothing is reported.",
    "With the rule, the refusal of the standard model is not a reason to fall back. It is passed on after 2 calls, and somebody hears of the missing field.",
    "q4: one model is busy and one times out. Both versions reach the lite model, and the result of the new one says what failed before: pro: TimeoutError; standard: ConnectionError.",
    "The 4 requests take 9 calls as shipped and 8 with the rule. The difference is the wrong request.",
    "Practice variation: q4 may go no further than the standard model. Then no model answers it, where the lite one did before.",
  ],
  [
    "A chain of 3 models: primary, then backup, then local. And 4 requests, with what each model does with each of them.",
    "a1: the primary model answers. One call, either way.",
    "a2: the primary model times out. Another model can help with that, so both versions go on, and the backup model answers.",
    "a3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the local model answers, and nothing is reported.",
    "With the rule, the refusal of the primary model is not a reason to fall back. It is passed on after 1 call, and somebody hears of the missing field.",
    "a4: one model is busy and one times out. Both versions reach the local model, and the result of the new one says what failed before: primary: ConnectionError; backup: TimeoutError.",
    "The 4 requests take 9 calls as shipped and 7 with the rule. The difference is the wrong request.",
    "Practice variation: a4 may go no further than the backup model. Then no model answers it, where the local one did before.",
  ],
];
test('the further inputs replay what the Python solution traces, and every walk is what the models do with each request', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what the models do, found here another way`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another chain with other requests than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [built.models.join(' '), built.requests.map((row) => row.id).join(' '), built.requests.map((row) => row.what).join(' / '),
    built.requests[0].does.join(' '), built.requests[1].does.join(' '), built.requests[2].does.join(' '), input.floor];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // Pro, standard and lite: pro answers q1, though lite is busy; pro is busy at q2 and standard answers; q3 times out at
  // pro and is refused by standard, so the rule passes it on after 2 calls; q4 times out at pro and finds standard busy;
  // 9 calls as shipped and 8 with the rule. Primary, backup and local: primary answers a1, which the other two would
  // fail; primary times out at a2 and backup answers; primary refuses a3, so the rule passes it on after 1 call; primary
  // is busy at a4 and backup times out; 9 calls and 7.
  assert.deepEqual(further().map(({ trace: built }) => [built.requests.map((row) => [row.id, row.does, toldAs(row.shipped), toldAs(row.rule), toldAs(row.floor)]), built.calls]), [
    [[['q1', ['answers', 'answers', 'is busy'], 'pro answers, 1 call', 'pro answers, 1 call', 'pro answers, 1 call'],
      ['q2', ['is busy', 'answers', 'answers'], 'standard answers, 2 calls', 'standard answers, 2 calls', 'standard answers, 2 calls'],
      ['q3', ['times out', 'refuses', 'answers'], 'lite answers, 3 calls', 'passed on: ValueError, 2 calls', 'passed on: ValueError, 2 calls'],
      ['q4', ['times out', 'is busy', 'answers'], 'lite answers, 3 calls', 'lite answers, 3 calls', 'no model answers, 2 calls']], { shipped: 9, rule: 8 }],
    [[['a1', ['answers', 'times out', 'is busy'], 'primary answers, 1 call', 'primary answers, 1 call', 'primary answers, 1 call'],
      ['a2', ['times out', 'answers', 'is busy'], 'backup answers, 2 calls', 'backup answers, 2 calls', 'backup answers, 2 calls'],
      ['a3', ['refuses', 'is busy', 'answers'], 'local answers, 3 calls', 'passed on: ValueError, 1 call', 'passed on: ValueError, 1 call'],
      ['a4', ['is busy', 'times out', 'answers'], 'local answers, 3 calls', 'local answers, 3 calls', 'no model answers, 2 calls']], { shipped: 9, rule: 7 }],
  ]);
  assert.deepEqual(further().map(({ trace: built }) => [built.requests[3].rule.failed, built.requests[2].rule.error]), [
    [['pro: TimeoutError', 'standard: ConnectionError'], 'standard refused the request: the field messages is missing'],
    [['primary: ConnectionError', 'backup: TimeoutError'], 'primary refused the request: the field messages is missing']]);
  // The figure's own pieces agree with the walks: the outcomes it writes, and the calls the stand-in writes down.
  for (const { data: input, trace: built, label } of further()) {
    built.requests.forEach((row, index) => {
      for (const key of ['shipped', 'rule', 'floor']) assert.equal(outcomeText(row[key]), toldAs(row[key]), `${label}: ${row.id}, ${key}`);
      const log = [];
      try { askShipped(input.requests[index], input.models, log); } catch { /* every request is answered as shipped */ }
      assert.deepEqual(log, row.shipped.called, `${label}: the calls of ${row.id} as shipped`);
      const chainLog = [];
      try { askWithin(input.requests[index], input.models, input.floor, chainLog); } catch { /* passed on, or no model answered */ }
      assert.deepEqual(chainLog, row.floor.called, `${label}: the calls of ${row.id} in the practice chain`);
    });
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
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

test('each further input: a walk is played call by call down the chain, its outcome waits for its last call, and one request follows the other', () => {
  for (const replay of further()) {
    const { label, timeline: laid } = replay;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      at.rows.forEach((row, index) => {
        for (const walk of [row.shipped, row.rule]) {
          for (let place = 1; place < walk.shown.length; place += 1) {
            assert.ok(walk.shown[place - 1] >= walk.shown[place], `${label}: one call after the other at ${t.toFixed(2)}`);
            if (walk.shown[place] > 0) assert.equal(walk.shown[place - 1], 1, `${label}: a call is finished before the next one starts at ${t.toFixed(2)}`);
          }
          if (walk.done > 0) assert.ok(walk.shown.every((value) => value === 1), `${label}: an outcome waits for its calls at ${t.toFixed(2)}`);
          if (walk.shown[0] > 0) assert.equal(row.named, 1, label);
        }
        if (row.rule.shown[0] > 0) assert.equal(row.shipped.done, 1, `${label}: as shipped is played before the rule at ${t.toFixed(2)}`);
        if (index > 0 && row.shipped.shown[0] > 0) assert.equal(at.rows[index - 1].rule.done, 1, `${label}: one request after the other at ${t.toFixed(2)}`);
      });
      if (at.unreported > 0) assert.equal(at.rows[2].shipped.done, 1, label);
      if (at.totals.alpha > 0) assert.ok(at.rows.every((row) => row.shipped.done === 1 && row.rule.done === 1), `${label}: the calls are added up when all walks are over at ${t.toFixed(2)}`);
      if (at.practice > 0 || at.rows.some((row) => row.floor.shown > 0)) assert.equal(at.totals.alpha, 1, label);
    }
    // The wrong request: as shipped its three calls are on show before the first call with the rule starts.
    const between = replay.at(beatIn(replay, 'wrongRule').start + 0.1);
    assert.deepEqual([between.rows[2].shipped.shown, between.rows[2].shipped.done, between.rows[2].rule.shown.every((value) => value === 0)], [[1, 1, 1], 1, true], label);
    // Each walk plays its calls in the step the published figure plays them in, and is over before that step ends. Every
    // call is played on the published clock: the first call of each walk when the lesson's own first call is played,
    // and each further call as long after the one before as the lesson's own calls of that request are apart.
    const firstShown = (of, index, side, place, kind) => framesIn(of, kind).find(([, , now]) => now.rows[index][side].shown[place] > 0)?.[0];
    replay.at(laid.duration).rows.forEach((row, index) => {
      for (const side of ['shipped', 'rule']) {
        const kind = STEP_OF[side][index];
        const beat = beatIn(replay, kind);
        assert.deepEqual([replay.at(beat.start - 1e-6).rows[index][side].shown.every((value) => value === 0), replay.at(beat.start + beat.duration - 1e-6).rows[index][side].done],
          [true, 1], `${label}: ${row.id} ${side} in the step ${kind}`);
        const moments = row[side].called.map((_, place) => firstShown(replay, index, side, place, kind));
        assert.ok(moments[0] !== undefined && within(moments[0], firstShown(lessonReplay, index, side, 0, kind), 1e-9), `${label}: the first call of ${row.id} ${side} on the published clock`);
        const apart = firstShown(lessonReplay, index, 'shipped', 1, STEP_OF.shipped[index]) - firstShown(lessonReplay, index, 'shipped', 0, STEP_OF.shipped[index]);
        moments.slice(1).forEach((t, place) => assert.ok(within(t - moments[place], apart, 0.021), `${label}: call ${place + 2} of ${row.id} ${side} ${apart.toFixed(2)} s after the one before`));
      }
    });
  }
});

test('each further input: each walk is a token that travels down the chain, stopping at the model of each call in turn, and never goes back', () => {
  for (const replay of further()) {
    const { label } = replay;
    const models = replay.trace.models;
    const rows = replay.at(replay.timeline.duration).rows;
    const drawnAll = everyFrame(replay).map(([t, drawn]) => [t, tokensIn(drawn)]);
    rows.forEach((row, index) => {
      for (const [side, color, offset] of [['shipped', AMBER, 28], ['rule', GREEN, 46]]) {
        const walk = row[side];
        const y = micro(rowY(index) + offset + 8);
        const stops = walk.called.map((model) => micro(stopX(models.indexOf(model))));
        let last = -Infinity;
        const visited = new Set();
        let between = 0;
        for (const [t, found] of drawnAll) {
          for (const [x] of found.filter(([, ty, c]) => close(ty, y) && c === color)) {
            assert.ok(x >= last - 1e-6, `${label}: the ${side} token of ${row.id} only moves down the chain at ${t}`);
            assert.ok(x >= micro(START_X) - 1e-6 && x <= stops.at(-1) + 1e-6, `${label}: and keeps between the start and its last stop at ${t}`);
            last = x;
            stops.forEach((stop, place) => { if (close(x, stop)) visited.add(place); });
            if (!stops.some((stop) => close(x, stop)) && !close(x, micro(START_X))) between += 1;
          }
        }
        assert.deepEqual([...visited].sort(), stops.map((_, place) => place), `${label}: the ${side} token of ${row.id} stops at each of its ${stops.length} calls`);
        assert.ok(between >= 2 * stops.length, `${label}: the ${side} token of ${row.id} is seen on its way between stops`);
        assert.deepEqual(tokensIn(drawnFor(replay, replay.timeline.duration)).filter(([, ty, c]) => close(ty, y) && c === color), [], `${label}: and is gone once the outcome is told`);
      }
    });
  }
});

test('each further input: a mark appears as the token reaches its model, and not before', () => {
  for (const replay of further()) {
    for (const t of momentsOf(replay)) {
      for (const row of replay.at(t).rows) for (const side of ['shipped', 'rule']) {
        row[side].shown.forEach((shown, index) => { if (shown > 0) assert.equal(row[side].travel[index], 1, `${replay.label}: ${row.id} ${side} call ${index + 1} at ${t}`); });
      }
    }
    // Each mark under the model of its call, as solid as the call is shown: an outline for a call after which the next
    // model was tried, and the box of the call that ended the walk. No other mark is drawn, and they appear one by one.
    const counts = [];
    for (const [t, drawn, now] of everyFrame(replay)) {
      const outlines = drawn.strokes.filter((stroke) => stroke.h === 15);
      const ends = drawn.rects.filter((rect) => rect.h === 16 && rect.w === MODEL_W);
      let shown = 0;
      now.rows.forEach((row, index) => {
        for (const [side, base] of [['shipped', 28], ['rule', 46]]) {
          row[side].shown.forEach((alpha, place) => {
            if (alpha <= 0) return;
            shown += 1;
            const x = boxX(replay.trace.models, row[side].called[place]);
            const y = rowY(index) + base;
            const last = place === row[side].called.length - 1 && row[side].outcome !== 'no model answered';
            const found = last ? ends.filter((rect) => within(rect.x, x) && within(rect.y, y)) : outlines.filter((stroke) => within(stroke.x, x + 0.5) && within(stroke.y, y + 0.5));
            assert.ok(found.length === 1 && within(found[0].alpha, alpha), `${replay.label}: the mark of ${row.id} ${side} call ${place + 1} under its model, as solid as the call (${t})`);
          });
        }
      });
      assert.equal(outlines.length + ends.length, shown, `${replay.label}: no other mark (${t})`);
      counts.push(shown);
    }
    const calls = replay.trace.requests.reduce((sum, row) => sum + row.shipped.called.length + row.rule.called.length, 0);
    counts.forEach((value, index) => index === 0 || assert.ok(value >= counts[index - 1], `${replay.label}: the marks only come`));
    assert.deepEqual([counts[0], counts.at(-1), new Set(counts).size], [0, calls, calls + 1], `${replay.label}: ${calls} marks, appearing one by one`);
  }
});

test('each further input: every text is drawn as solid as its step has made it', () => {
  // The names of the chain with the chain; each label with its request's boxes; the words as shipped and with the rule
  // with the first call of their walk, and each outcome as it is told; and the lines under the requests with theirs.
  for (const replay of further()) {
    const { label } = replay;
    for (const [t, drawn, now] of everyFrame(replay)) {
      const alphaAt = (x, y) => drawn.texts.filter((item) => within(item.x, x) && item.y === y).map((item) => item.alpha);
      const solid = (x, y, alpha, what) => assert.deepEqual(alphaAt(x, y).map((value) => Number(value.toFixed(9))), alpha > 0 ? [Number(alpha.toFixed(9))] : [], `${label}: ${what} (${t})`);
      replay.trace.models.forEach((model, index) => solid(MODEL_X + index * MODEL_STEP + MODEL_W / 2, 70, now.chain, `the name of ${model}`));
      now.rows.forEach((row, index) => {
        const y = rowY(index);
        solid(LEFT, y + 16, row.named, `the label of ${row.id}`);
        solid(LEFT, y + 40, row.shipped.shown[0], `as shipped, under ${row.id}`);
        solid(LEFT, y + 58, row.rule.shown[0], `with the rule, under ${row.id}`);
        solid(OUT_X, y + 40, row.shipped.done, `the outcome of ${row.id} as shipped`);
        solid(OUT_X, y + 58, row.rule.done, `the outcome of ${row.id} with the rule`);
      });
      solid(LEFT, 384, now.unreported, 'the line of what is not reported');
      solid(LEFT, 404, now.totals.alpha, 'the line of the calls in all');
      solid(LEFT, 424, now.practice, 'the line of the practice');
    }
  }
});

test('each further input: the calls in all grow as bars on the line that counts them, 14 px a call', () => {
  for (const replay of further()) {
    const bars = (t) => drawnFor(replay, t).rects.filter((rect) => close(rect.x, CALL_BAR.x) && rect.h === 6).map((rect) => [micro(rect.y), micro(rect.w), rect.color]);
    const { shipped, rule } = replay.trace.calls;
    assert.deepEqual(bars(replay.timeline.duration), [[393, shipped * CALL_BAR.per, AMBER], [401, rule * CALL_BAR.per, GREEN]], `${replay.label}: ${shipped} calls as shipped, ${rule} with the rule`);
    const totals = beatIn(replay, 'totals');
    assert.deepEqual(bars(totals.start + 0.5), [], replay.label);
    const growing = framesIn(replay, 'totals').map(([, drawn]) => drawn.rects.filter((rect) => close(rect.x, CALL_BAR.x) && rect.h === 6).map((rect) => rect.w));
    growing.forEach((widths, index) => index === 0 || widths.forEach((width, side) => assert.ok(width >= (growing[index - 1][side] ?? 0) - 1e-9, `${replay.label}: the bars only grow`)));
    assert.ok(growing.filter((widths) => widths.length && widths[0] > 0 && widths[0] < shipped * CALL_BAR.per).length > 10, `${replay.label}: the bars are seen growing`);
  }
});

test('each further input: the end of the practice chain grows down the row of the only request whose outcome it changes', () => {
  for (const replay of further()) {
    const ends = (t) => drawnFor(replay, t).rects.filter((rect) => rect.color === TINT && rect.w === 2 && rect.y < 400).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.h)]);
    const x = micro(boxX(replay.trace.models, replay.data.floor) + MODEL_W + 4);
    assert.deepEqual(ends(replay.timeline.duration), [[x, rowY(3) - 2, 66]], `${replay.label}: ${replay.trace.requests[3].id}: no model answers when the chain ends at ${replay.data.floor}`);
    const heights = framesIn(replay, 'practice').map(([, drawn]) => drawn.rects.filter((rect) => rect.color === TINT && rect.w === 2 && rect.y < 400).map((rect) => rect.h)[0] ?? 0);
    heights.forEach((h, index) => index === 0 || assert.ok(h >= heights[index - 1] - 1e-9, `${replay.label}: it only grows`));
    assert.ok(heights.filter((h) => h > 0 && h < 66).length > 10 && heights.at(-1) === 66, `${replay.label}: it is seen growing`);
  }
});

test('each further input: the names of the chain fade in, then the requests come in one by one, their boxes sliding in from 20 px to the left', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const intro = framesIn(replay, 'intro');
    const headerAlpha = intro.map(([, drawn]) => drawn.texts.find((item) => item.y === 70)?.alpha ?? 0);
    headerAlpha.forEach((value, index) => index === 0 || assert.ok(value >= headerAlpha[index - 1] - 1e-9, `${label}: the chain only comes in`));
    assert.ok(headerAlpha.some((value) => value > 0 && value < 1) && headerAlpha.at(-1) === 1, `${label}: the names of the chain fade in`);
    const firstRow = intro.findIndex(([, drawn]) => drawn.rects.some((rect) => rect.color === CELL && rect.h === 24));
    assert.ok(headerAlpha.findIndex((value) => value > 0) < firstRow, `${label}: the chain comes before the requests`);
    let sliding = 0;
    const firsts = built.requests.map((_, index) => intro.find(([, drawn]) => drawn.rects.some((rect) => rect.color === CELL && rect.y === rowY(index))));
    firsts.forEach((first, index) => {
      const boxes = first[1].rects.filter((rect) => rect.color === CELL && rect.y === rowY(index));
      assert.equal(boxes.length, MODEL_COUNT, label);
      boxes.forEach((box, column) => assert.ok(within(box.x, MODEL_X + column * MODEL_STEP - 20, 1), `${label}: the box of ${built.requests[index].id} under model ${column + 1} is first seen 20 px left of its place, at ${box.x.toFixed(2)}`));
      if (index > 0) assert.ok(first[0] > firsts[index - 1][0], `${label}: ${built.requests[index].id} comes after ${built.requests[index - 1].id}`);
    });
    for (const [t, drawn, now] of intro) {
      built.requests.forEach((row, index) => {
        const boxes = drawn.rects.filter((rect) => rect.color === CELL && rect.y === rowY(index));
        const named = drawn.texts.find((item) => item.x === LEFT && item.y === rowY(index) + 16);
        assert.equal(boxes.length, now.rows[index].named > 0 ? MODEL_COUNT : 0, label);
        boxes.forEach((box, column) => {
          assert.ok(box.x >= MODEL_X + column * MODEL_STEP - 20 - 1e-9 && box.x <= MODEL_X + column * MODEL_STEP + 1e-9 && within(box.alpha, now.rows[index].named), `${label}: ${row.id} (${t.toFixed(2)})`);
          if (box.x < MODEL_X + column * MODEL_STEP - 1e-6) sliding += 1;
        });
        if (named) assert.ok(named.text === `${row.id}  ${row.what}` && within(named.alpha, now.rows[index].named), `${label}: the label of ${row.id} fades in with its boxes`);
      });
    }
    assert.ok(sliding > 30, `${label}: the boxes are seen sliding in`);
  }
});

test('each further input: nothing is taken back, and each step finishes what it starts', () => {
  for (const replay of further()) {
    const { label, timeline: laid } = replay;
    const valuesOf = (at) => [at.chain, at.unreported, at.totals.alpha, ...at.callBars, at.practice, ...at.rows.flatMap((row) => [row.named, ...row.shipped.shown, ...row.shipped.travel,
      row.shipped.done, ...row.rule.shown, ...row.rule.travel, row.rule.done, row.floor.shown])];
    let before = null;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      assert.ok(at.caption.length > 20, label);
      assert.equal(at.rows.length, 4, label);
      assert.equal(at.finished, t >= laid.duration, `${label}: finished only at the end (${t.toFixed(2)})`);
      const values = valuesOf(at);
      for (const value of values) assert.ok(value >= 0 && value <= 1, label);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    for (const beat of laid.beats) {
      const at = replay.at(beat.start + beat.duration - 1e-6);
      assert.ok(valuesOf(at).every((value) => value === 0 || value === 1), `${label}: everything is in place at the end of ${beat.kind}`);
    }
    assert.ok(valuesOf(replay.at(0)).every((value) => value === 0), `${label}: nothing is shown at the start`);
  }
});

test('each further input ends on the picture its requests give, text by text and box by box, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// input, the chain of pro, standard and lite or the chain of primary, backup and local with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first
// limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's requests", "base": "lesson", "changes": [], "key": null},
  {"name": "the requests of pro, standard and lite", "base": "pro", "changes": [], "key": null},
  {"name": "the requests of primary, backup and local", "base": "primary", "changes": [], "key": null},
  {"name": "an input without a floor", "base": "pro", "changes": [[["floor"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "pro", "changes": [[["note"], "checked"]], "key": "fields"},
  {"name": "an input with a note in place of its floor", "base": "pro", "changes": [[["floor"], "@gone@"], [["note"], "standard"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [["pro", "standard", "lite"]], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "pro, standard, lite", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3, "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "two models", "base": "pro", "changes": [[["models"], ["pro", "standard"]]], "key": "models"},
  {"name": "four models", "base": "pro", "changes": [[["models"], ["pro", "standard", "lite", "tiny"]]], "key": "models"},
  {"name": "models written as a text", "base": "pro", "changes": [[["models"], "pro, standard, lite"]], "key": "models"},
  {"name": "models written as a text of three letters", "base": "pro", "changes": [[["models"], "pro"]], "key": "models"},
  {"name": "models that are null", "base": "pro", "changes": [[["models"], null]], "key": "models"},
  {"name": "models written as an object", "base": "pro", "changes": [[["models"], {"first": "pro", "second": "standard", "third": "lite"}]], "key": "models"},
  {"name": "no models", "base": "pro", "changes": [[["models"], []]], "key": "models"},
  {"name": "a model named with 16 letters", "base": null, "input": {"models": ["professionalplan", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplan": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplan": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplan": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model named with 17 letters", "base": null, "input": {"models": ["professionalplans", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplans": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplans": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplans": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": "name"},
  {"name": "three models named with 16 letters", "base": null, "input": {"models": ["professionalplan", "standardplanfull", "liteplanforsmall"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"liteplanforsmall": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplan": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplan": "times out", "standardplanfull": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplan": "times out", "standardplanfull": "is busy"}}], "floor": "standardplanfull"}, "key": null},
  {"name": "a model named with one letter", "base": null, "input": {"models": ["pro", "standard", "l"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"l": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"pro": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model with an empty name", "base": "pro", "changes": [[["models", 2], ""]], "key": "name"},
  {"name": "a model named with a capital", "base": "pro", "changes": [[["models", 2], "Lite"]], "key": "name"},
  {"name": "a model named with a hyphen", "base": "pro", "changes": [[["models", 2], "lite-plan"]], "key": "name"},
  {"name": "a model named with a digit", "base": "pro", "changes": [[["models", 2], "lite2"]], "key": "name"},
  {"name": "a model named with a space", "base": "pro", "changes": [[["models", 2], "lite plan"]], "key": "name"},
  {"name": "a model named with a new line after it", "base": "pro", "changes": [[["models", 2], "lite\n"]], "key": "name"},
  {"name": "a model named with a letter outside ASCII", "base": "pro", "changes": [[["models", 2], "lîte"]], "key": "name"},
  {"name": "a model named with the Kelvin sign", "base": "pro", "changes": [[["models", 2], "Kelvin"]], "key": "name"},
  {"name": "a model named as a number", "base": "pro", "changes": [[["models", 2], 3]], "key": "name"},
  {"name": "a model named true", "base": "pro", "changes": [[["models", 2], true]], "key": "name"},
  {"name": "a model named null", "base": "pro", "changes": [[["models", 2], null]], "key": "name"},
  {"name": "a model named as a list", "base": "pro", "changes": [[["models", 2], ["lite"]]], "key": "name"},
  {"name": "a model named constructor", "base": null, "input": {"models": ["constructor", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"constructor": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"constructor": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"constructor": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model named constructor that no request names", "base": null, "input": {"models": ["large", "medium", "constructor"], "requests": [{"id": "r1", "what": "all is well", "does": {}}, {"id": "r2", "what": "the large model is slow", "does": {"large": "times out"}}, {"id": "r3", "what": "a field is missing", "does": {"large": "refuses", "medium": "refuses"}}, {"id": "r4", "what": "two models are down", "does": {"large": "is busy", "medium": "times out"}}], "floor": "medium"}, "key": null},
  {"name": "a request that names constructor, which is not a model", "base": "pro", "changes": [[["requests", 0, "does"], {"constructor": "is busy"}]], "key": "does"},
  {"name": "two models named pro", "base": "pro", "changes": [[["models"], ["pro", "pro", "lite"]]], "key": "names"},
  {"name": "two models named lite, the floor among them", "base": "pro", "changes": [[["models"], ["pro", "lite", "lite"]], [["floor"], "lite"]], "key": "names"},
  {"name": "a floor at the first model", "base": "pro", "changes": [[["floor"], "pro"]], "key": "floor"},
  {"name": "a floor at the last model", "base": "pro", "changes": [[["floor"], "lite"]], "key": "floor"},
  {"name": "a floor that is not a model", "base": "pro", "changes": [[["floor"], "medium"]], "key": "floor"},
  {"name": "a floor with a capital", "base": "pro", "changes": [[["floor"], "Standard"]], "key": "floor"},
  {"name": "a floor that is null", "base": "pro", "changes": [[["floor"], null]], "key": "floor"},
  {"name": "a floor written as a list", "base": "pro", "changes": [[["floor"], ["standard"]]], "key": "floor"},
  {"name": "a floor that is a number", "base": "pro", "changes": [[["floor"], 2]], "key": "floor"},
  {"name": "three requests", "base": "pro", "changes": [[["requests"], [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}]]], "key": "requests"},
  {"name": "five requests", "base": "pro", "changes": [[["requests"], [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"pro": "times out", "standard": "is busy"}}, {"id": "q5", "what": "another", "does": {}}]]], "key": "requests"},
  {"name": "no requests", "base": "pro", "changes": [[["requests"], []]], "key": "requests"},
  {"name": "requests written as a text", "base": "pro", "changes": [[["requests"], "q1 q2 q3 q4"]], "key": "requests"},
  {"name": "requests written as a text of four letters", "base": "pro", "changes": [[["requests"], "abcd"]], "key": "requests"},
  {"name": "requests that are null", "base": "pro", "changes": [[["requests"], null]], "key": "requests"},
  {"name": "requests written as an object", "base": "pro", "changes": [[["requests"], {"q1": {"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}}]], "key": "requests"},
  {"name": "a request without its does", "base": "pro", "changes": [[["requests", 1, "does"], "@gone@"]], "key": "request"},
  {"name": "a request with a note besides", "base": "pro", "changes": [[["requests", 1, "note"], "slow"]], "key": "request"},
  {"name": "a request with a note in place of its words", "base": "pro", "changes": [[["requests", 1, "what"], "@gone@"], [["requests", 1, "note"], "slow"]], "key": "request"},
  {"name": "a request written as a list", "base": "pro", "changes": [[["requests", 1], ["q2", "the pro model is busy", {"pro": "is busy"}]]], "key": "request"},
  {"name": "a request that is null", "base": "pro", "changes": [[["requests", 1], null]], "key": "request"},
  {"name": "a request that is a text", "base": "pro", "changes": [[["requests", 1], "q2"]], "key": "request"},
  {"name": "an id of one letter", "base": "pro", "changes": [[["requests", 0, "id"], "q"]], "key": null},
  {"name": "an id with a capital", "base": "pro", "changes": [[["requests", 0, "id"], "Q1"]], "key": "id"},
  {"name": "an id that starts with a digit", "base": "pro", "changes": [[["requests", 0, "id"], "1q"]], "key": "id"},
  {"name": "an empty id", "base": "pro", "changes": [[["requests", 0, "id"], ""]], "key": "id"},
  {"name": "an id with a hyphen", "base": "pro", "changes": [[["requests", 0, "id"], "q-1"]], "key": "id"},
  {"name": "an id with a space", "base": "pro", "changes": [[["requests", 0, "id"], "q 1"]], "key": "id"},
  {"name": "an id with a new line after it", "base": "pro", "changes": [[["requests", 0, "id"], "q1\n"]], "key": "id"},
  {"name": "an id with a letter outside ASCII", "base": "pro", "changes": [[["requests", 0, "id"], "ç1"]], "key": "id"},
  {"name": "an id that is a number", "base": "pro", "changes": [[["requests", 0, "id"], 1]], "key": "id"},
  {"name": "an id of true", "base": "pro", "changes": [[["requests", 0, "id"], true]], "key": "id"},
  {"name": "an id that is null", "base": "pro", "changes": [[["requests", 0, "id"], null]], "key": "id"},
  {"name": "two requests with the id q2", "base": "pro", "changes": [[["requests", 0, "id"], "q2"]], "key": "ids"},
  {"name": "the requests with ids of letters and digits", "base": "pro", "changes": [[["requests", 0, "id"], "a"], [["requests", 1, "id"], "b2"], [["requests", 2, "id"], "c33"], [["requests", 3, "id"], "dd4"]], "key": null},
  {"name": "words of one character", "base": "pro", "changes": [[["requests", 0, "what"], "?"]], "key": null},
  {"name": "words that are empty", "base": "pro", "changes": [[["requests", 0, "what"], ""]], "key": "words"},
  {"name": "words with a space before them", "base": "pro", "changes": [[["requests", 0, "what"], " the lite model is busy"]], "key": "words"},
  {"name": "words with a space after them", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy "]], "key": "words"},
  {"name": "words of one space", "base": "pro", "changes": [[["requests", 0, "what"], " "]], "key": "words"},
  {"name": "words with two spaces inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model  is busy"]], "key": null},
  {"name": "words with a new line after them", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy\n"]], "key": "words"},
  {"name": "words with a tab inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite\tmodel is busy"]], "key": "words"},
  {"name": "words with a new line inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite\nmodel is busy"]], "key": "words"},
  {"name": "words with a letter outside ASCII", "base": "pro", "changes": [[["requests", 0, "what"], "the lîte model is busy"]], "key": "words"},
  {"name": "words that are a number", "base": "pro", "changes": [[["requests", 0, "what"], 7]], "key": "words"},
  {"name": "words that are null", "base": "pro", "changes": [[["requests", 0, "what"], null]], "key": "words"},
  {"name": "words written as a list", "base": "pro", "changes": [[["requests", 0, "what"], ["the", "lite", "model"]]], "key": "words"},
  {"name": "a label of 27 characters", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy."]], "key": null},
  {"name": "a label of 28 characters", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model was busy."]], "key": "label"},
  {"name": "a label of 27 characters with an id of 24", "base": "pro", "changes": [[["requests", 3, "id"], "q44444444444444444444444"], [["requests", 3, "what"], "x"]], "key": null},
  {"name": "a label of 28 characters with an id of 25", "base": "pro", "changes": [[["requests", 3, "id"], "q444444444444444444444444"], [["requests", 3, "what"], "x"]], "key": "label"},
  {"name": "a request that names a model not in the chain", "base": "pro", "changes": [[["requests", 0, "does"], {"medium": "is busy"}]], "key": "does"},
  {"name": "a request in which a model answers by name", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "answers"}]], "key": "does"},
  {"name": "a request in which a model crashes", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "crashes"}]], "key": "does"},
  {"name": "a request in which a model Times out", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "Times out"}]], "key": "does"},
  {"name": "a request in which a model is busy as a number", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": 1}]], "key": "does"},
  {"name": "a request in which a model's doing is null", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": null}]], "key": "does"},
  {"name": "a request whose does is a list", "base": "pro", "changes": [[["requests", 0, "does"], ["is busy"]]], "key": "does"},
  {"name": "a request whose does is a text", "base": "pro", "changes": [[["requests", 0, "does"], "lite is busy"]], "key": "does"},
  {"name": "a request whose does is null", "base": "pro", "changes": [[["requests", 0, "does"], null]], "key": "does"},
  {"name": "a first request that names no model", "base": "pro", "changes": [[["requests", 0, "does"], {}]], "key": null},
  {"name": "a refusal in the first request, by a model it never reaches", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the second request, by the model it reaches first", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the second request, by a model it never reaches", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "lite": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the fourth request, by the model that answers", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "is busy", "lite": "refuses"}]], "key": "refusals"},
  {"name": "a first request at which the first model times out", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "times out"}]], "key": "healthy"},
  {"name": "a first request at which the first model is busy", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "is busy", "standard": "is busy"}]], "key": "healthy"},
  {"name": "a first request that every other model fails", "base": "pro", "changes": [[["requests", 0, "does"], {"standard": "times out", "lite": "is busy"}]], "key": null},
  {"name": "a second request that the first model answers", "base": "pro", "changes": [[["requests", 1, "does"], {}]], "key": "slow"},
  {"name": "a second request that the first two models fail", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "standard": "times out"}]], "key": "slow"},
  {"name": "a second request at which the first model times out", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "times out"}]], "key": null},
  {"name": "a second request that the last model would fail", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "lite": "times out"}]], "key": null},
  {"name": "a third request that the first model answers", "base": "pro", "changes": [[["requests", 2, "does"], {"standard": "refuses"}]], "key": "wrong"},
  {"name": "a third request that the second model answers", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses"}]], "key": "wrong"},
  {"name": "a third request that no model refuses", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "times out", "standard": "is busy"}]], "key": "wrong"},
  {"name": "a third request that the last model fails too", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses", "lite": "times out"}]], "key": "wrong"},
  {"name": "a third request that every model refuses", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses", "lite": "refuses"}]], "key": "wrong"},
  {"name": "a third request that both first models refuse", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses"}]], "key": null},
  {"name": "a third request refused at the first model, the second timing out", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "times out"}]], "key": null},
  {"name": "a third request refused at the second model, the first busy", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "is busy", "standard": "refuses"}]], "key": null},
  {"name": "a fourth request at which both first models time out", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "times out"}]], "key": "down"},
  {"name": "a fourth request at which both first models are busy", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy", "standard": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the first model answers", "base": "pro", "changes": [[["requests", 3, "does"], {"standard": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the second model answers", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the last model fails too", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "is busy", "lite": "times out"}]], "key": "down"},
  {"name": "a fourth request at which the first model is busy and the second times out", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy", "standard": "times out"}]], "key": null},
  {"name": "what a request names, in another order", "base": "pro", "changes": [[["requests", 3, "does"], {"standard": "is busy", "pro": "times out"}]], "key": null},
  {"name": "every name, id and label at its longest", "base": null, "input": {"models": ["professionalplan", "standardplanfull", "liteplanforsmall"], "requests": [{"id": "w99999999999999999999999", "what": "x", "does": {"liteplanforsmall": "is busy"}}, {"id": "x99999999999999999999999", "what": "x", "does": {"professionalplan": "times out"}}, {"id": "y99999999999999999999999", "what": "x", "does": {"professionalplan": "times out", "standardplanfull": "refuses"}}, {"id": "z99999999999999999999999", "what": "x", "does": {"professionalplan": "times out", "standardplanfull": "is busy"}}], "floor": "standardplanfull"}, "key": null},
];
const BASES = { lesson: data, pro: ALTERNATES[0], primary: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without a floor": "the input holds exactly models, requests and floor",
  "an input with a note besides": "the input holds exactly models, requests and floor",
  "an input with a note in place of its floor": "the input holds exactly models, requests and floor",
  "an input that is a list": "the input holds exactly models, requests and floor",
  "an input that is a text": "the input holds exactly models, requests and floor",
  "an input that is a number": "the input holds exactly models, requests and floor",
  "an input that is null": "the input holds exactly models, requests and floor",
  "two models": "the models are 2: exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "four models": "the models are 4: exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "models written as a text": "the models are \"pro, standard, lite\": exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "models written as a text of three letters": "the models are \"pro\": exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "models that are null": "the models are null: exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "models written as an object": "the models are {\"first\":\"pro\",\"second\":\"standard\",\"third\":\"lite\"}: exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "no models": "the models are 0: exactly 3, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624",
  "a model named with 17 letters": "a model is named \"professionalplans\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model with an empty name": "a model is named \"\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a capital": "a model is named \"Lite\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a hyphen": "a model is named \"lite-plan\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a digit": "a model is named \"lite2\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a space": "a model is named \"lite plan\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a new line after it": "a model is named \"lite\\n\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with a letter outside ASCII": "a model is named \"lîte\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named with the Kelvin sign": "a model is named \"Kelvin\": letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named as a number": "a model is named 3: letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named true": "a model is named true: letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named null": "a model is named null: letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a model named as a list": "a model is named [\"lite\"]: letters a to z, at most 16, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart",
  "a request that names constructor, which is not a model": "what the models do with q1 is {\"constructor\":\"is busy\"}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "two models named pro": "two models are named pro: each name once, as each call finds its model by its name",
  "two models named lite, the floor among them": "two models are named lite: each name once, as each call finds its model by its name",
  "a floor at the first model": "the chain of the practice ends at \"pro\": at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor at the last model": "the chain of the practice ends at \"lite\": at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor that is not a model": "the chain of the practice ends at \"medium\": at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor with a capital": "the chain of the practice ends at \"Standard\": at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor that is null": "the chain of the practice ends at null: at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor written as a list": "the chain of the practice ends at [\"standard\"]: at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "a floor that is a number": "the chain of the practice ends at 2: at the middle model, standard, so that only the request two models fail loses its answer, as the step says; ending at pro the slow request would lose its answer too, and at lite nothing would change",
  "three requests": "the requests are 3: exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "five requests": "the requests are 5: exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "no requests": "the requests are 0: exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "requests written as a text": "the requests are \"q1 q2 q3 q4\": exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "requests written as a text of four letters": "the requests are \"abcd\": exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "requests that are null": "the requests are null: exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "requests written as an object": "the requests are {\"q1\":{\"id\":\"q1\",\"what\":\"the lite model is busy\",\"does\":{\"lite\":\"is busy\"}}}: exactly 4, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four",
  "a request without its does": "a request is {\"id\":\"q2\",\"what\":\"the pro model is busy\"}: each holds exactly id, what and does",
  "a request with a note besides": "a request is {\"id\":\"q2\",\"what\":\"the pro model is busy\",\"does\":{\"pro\":\"is busy\"},\"note\":\"slow\"}: each holds exactly id, what and does",
  "a request with a note in place of its words": "a request is {\"id\":\"q2\",\"does\":{\"pro\":\"is busy\"},\"note\":\"slow\"}: each holds exactly id, what and does",
  "a request written as a list": "a request is [\"q2\",\"the pro model is busy\",{\"pro\":\"is busy\"}]: each holds exactly id, what and does",
  "a request that is null": "a request is null: each holds exactly id, what and does",
  "a request that is a text": "a request is \"q2\": each holds exactly id, what and does",
  "an id with a capital": "a request has the id \"Q1\": letters a to z and digits, a letter first, as the captions name it",
  "an id that starts with a digit": "a request has the id \"1q\": letters a to z and digits, a letter first, as the captions name it",
  "an empty id": "a request has the id \"\": letters a to z and digits, a letter first, as the captions name it",
  "an id with a hyphen": "a request has the id \"q-1\": letters a to z and digits, a letter first, as the captions name it",
  "an id with a space": "a request has the id \"q 1\": letters a to z and digits, a letter first, as the captions name it",
  "an id with a new line after it": "a request has the id \"q1\\n\": letters a to z and digits, a letter first, as the captions name it",
  "an id with a letter outside ASCII": "a request has the id \"ç1\": letters a to z and digits, a letter first, as the captions name it",
  "an id that is a number": "a request has the id 1: letters a to z and digits, a letter first, as the captions name it",
  "an id of true": "a request has the id true: letters a to z and digits, a letter first, as the captions name it",
  "an id that is null": "a request has the id null: letters a to z and digits, a letter first, as the captions name it",
  "two requests with the id q2": "two requests have the id q2: each id once, as the captions tell the requests apart by it",
  "words that are empty": "the words of q1 are \"\": printable ASCII characters, the first and the last not a space",
  "words with a space before them": "the words of q1 are \" the lite model is busy\": printable ASCII characters, the first and the last not a space",
  "words with a space after them": "the words of q1 are \"the lite model is busy \": printable ASCII characters, the first and the last not a space",
  "words of one space": "the words of q1 are \" \": printable ASCII characters, the first and the last not a space",
  "words with a new line after them": "the words of q1 are \"the lite model is busy\\n\": printable ASCII characters, the first and the last not a space",
  "words with a tab inside": "the words of q1 are \"the lite\\tmodel is busy\": printable ASCII characters, the first and the last not a space",
  "words with a new line inside": "the words of q1 are \"the lite\\nmodel is busy\": printable ASCII characters, the first and the last not a space",
  "words with a letter outside ASCII": "the words of q1 are \"the lîte model is busy\": printable ASCII characters, the first and the last not a space",
  "words that are a number": "the words of q1 are 7: printable ASCII characters, the first and the last not a space",
  "words that are null": "the words of q1 are null: printable ASCII characters, the first and the last not a space",
  "words written as a list": "the words of q1 are [\"the\",\"lite\",\"model\"]: printable ASCII characters, the first and the last not a space",
  "a label of 28 characters": "the label of q1 has 28 characters: at most 27, as a label of 27 ends 11.9 px before the boxes of the first model as they slide in",
  "a label of 28 characters with an id of 25": "the label of q444444444444444444444444 has 28 characters: at most 27, as a label of 27 ends 11.9 px before the boxes of the first model as they slide in",
  "a request that names a model not in the chain": "what the models do with q1 is {\"medium\":\"is busy\"}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request in which a model answers by name": "what the models do with q1 is {\"pro\":\"answers\"}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request in which a model crashes": "what the models do with q1 is {\"lite\":\"crashes\"}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request in which a model Times out": "what the models do with q1 is {\"lite\":\"Times out\"}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request in which a model is busy as a number": "what the models do with q1 is {\"lite\":1}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request in which a model's doing is null": "what the models do with q1 is {\"lite\":null}: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request whose does is a list": "what the models do with q1 is [\"is busy\"]: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request whose does is a text": "what the models do with q1 is \"lite is busy\": some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a request whose does is null": "what the models do with q1 is null: some of pro, standard and lite, each named with times out, is busy or refuses, and a model that is not named answers",
  "a refusal in the first request, by a model it never reaches": "the request q1 is refused by the lite model: only the third request is refused, as a request that is wrong is wrong for every model, and the steps tell of one wrong request",
  "a refusal in the second request, by the model it reaches first": "the request q2 is refused by the pro model: only the third request is refused, as a request that is wrong is wrong for every model, and the steps tell of one wrong request",
  "a refusal in the second request, by a model it never reaches": "the request q2 is refused by the lite model: only the third request is refused, as a request that is wrong is wrong for every model, and the steps tell of one wrong request",
  "a refusal in the fourth request, by the model that answers": "the request q4 is refused by the lite model: only the third request is refused, as a request that is wrong is wrong for every model, and the steps tell of one wrong request",
  "a first request at which the first model times out": "in the first request, q1, pro times out, standard answers and lite answers: the first model answers it, as the step says, one call either way",
  "a first request at which the first model is busy": "in the first request, q1, pro is busy, standard is busy and lite answers: the first model answers it, as the step says, one call either way",
  "a second request that the first model answers": "in the second request, q2, pro answers, standard answers and lite answers: the first model times out or is busy and the second answers, as the step says, two calls either way",
  "a second request that the first two models fail": "in the second request, q2, pro is busy, standard times out and lite answers: the first model times out or is busy and the second answers, as the step says, two calls either way",
  "a third request that the first model answers": "in the third request, q3, pro answers, standard refuses and lite answers: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on",
  "a third request that the second model answers": "in the third request, q3, pro refuses, standard answers and lite answers: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on",
  "a third request that no model refuses": "in the third request, q3, pro times out, standard is busy and lite answers: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on",
  "a third request that the last model fails too": "in the third request, q3, pro refuses, standard refuses and lite times out: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on",
  "a third request that every model refuses": "in the third request, q3, pro refuses, standard refuses and lite refuses: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on",
  "a fourth request at which both first models time out": "in the fourth request, q4, pro times out, standard times out and lite answers: of the first two models one is busy and one times out, and the third answers, as the step says",
  "a fourth request at which both first models are busy": "in the fourth request, q4, pro is busy, standard is busy and lite answers: of the first two models one is busy and one times out, and the third answers, as the step says",
  "a fourth request that the first model answers": "in the fourth request, q4, pro answers, standard is busy and lite answers: of the first two models one is busy and one times out, and the third answers, as the step says",
  "a fourth request that the second model answers": "in the fourth request, q4, pro is busy, standard answers and lite answers: of the first two models one is busy and one times out, and the third answers, as the step says",
  "a fourth request that the last model fails too": "in the fourth request, q4, pro times out, standard is busy and lite times out: of the first two models one is busy and one times out, and the third answers, as the step says",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['models', /^the models are /],
  ['name', /^a model is named /],
  ['names', /^two models are named /],
  ['floor', /^the chain of the practice ends at /],
  ['requests', /^the requests are /],
  ['request', /^a request is /],
  ['id', /^a request has the id /],
  ['ids', /^two requests have the id /],
  ['words', /^the words of /],
  ['label', /^the label of /],
  ['does', /^what the models do with /],
  ['refusals', /^the request \S+ is refused by /],
  ['healthy', /^in the first request, /],
  ['slow', /^in the second request, /],
  ['wrong', /^in the third request, /],
  ['down', /^in the fourth request, /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these requests cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [125, 125]);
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
    // Requests drawn at an edge are traced as they are found here, their captions say what they come to, they finish
    // on the texts and boxes that gives, and they keep every text on the canvas and apart at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the requests come to`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 24, 'Twenty-four inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // A header of 16 letters, its number and the name, is 119.7 px wide, so two side by side keep 10.3 px apart, and of
  // 17 only 4. A label of 27 characters ends at 198.1 px, 11.9 px before the boxes of the first model as they slide in
  // from 210, and of 28 only 5.6. A fourth model would stand from 620 to 740 px, over the outcomes at 624. The longest
  // outcome, a model of 16 letters that answers after 3 calls, ends at 831.9 px, and the longest practice line, with an
  // id of 24 and a floor of 16, at 664.3: both on the canvas, 900 px wide.
  assert.ok(within((3 + NAME_MAX) * 6.3, 119.7, 1e-9) && within(MODEL_STEP - (3 + NAME_MAX) * 6.3, 10.3, 1e-9) && within(MODEL_STEP - (4 + NAME_MAX) * 6.3, 4, 1e-9));
  assert.ok(within(LEFT + LABEL_MAX * 6.3, 198.1, 1e-9) && within(MODEL_X - 20 - (LEFT + LABEL_MAX * 6.3), 11.9, 1e-9) && within(MODEL_X - 20 - (LEFT + (LABEL_MAX + 1) * 6.3), 5.6, 1e-9));
  assert.ok(MODEL_X + MODEL_COUNT * MODEL_STEP === 620 && MODEL_X + MODEL_COUNT * MODEL_STEP + MODEL_W === 740 && 620 < OUT_X);
  assert.ok(within(OUT_X + (NAME_MAX + ' answers, 3 calls'.length) * 6.3, 831.9, 1e-9) && within(LEFT + 'practice: '.length * 6.3 + (24 + ' may go no further than '.length + NAME_MAX + 2 + 'no model answers, 2 calls'.length) * 6.3, 664.3, 1e-9) && W === 900);
  for (const name of ["the lesson's requests", 'the requests of pro, standard and lite', 'the requests of primary, backup and local', 'a model named with 16 letters',
    'three models named with 16 letters', 'a model named with one letter', 'a model named constructor', 'a model named constructor that no request names',
    'an id of one letter', 'the requests with ids of letters and digits', 'words of one character', 'words with two spaces inside', 'a label of 27 characters',
    'a label of 27 characters with an id of 24', 'a first request that names no model', 'a first request that every other model fails',
    'a second request at which the first model times out', 'a second request that the last model would fail', 'a third request that both first models refuse',
    'a third request refused at the first model, the second timing out', 'a third request refused at the second model, the first busy',
    'a fourth request at which the first model is busy and the second times out', 'what a request names, in another order', 'every name, id and label at its longest']) {
    assert.ok(drawn.includes(name), name);
  }
  // Where the first model is named constructor, a name every JavaScript object answers to, it answers each request
  // that does not name it, as the get of a Python dict finds.
  const named = replayOf(inputOf(LIMIT_CASES.find((entry) => entry.name === 'a model named constructor')), null, 'constructor');
  assert.deepEqual([named.trace.requests[0].does, named.trace.requests[0].rule.model], [['answers', 'answers', 'is busy'], 'constructor']);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is names of at most 16 letters, ids of at most 24 characters (a
  // label of 27 holds the id, two spaces and at least one character of words), times out or is busy for the first
  // model at the slow request, a refusal passed on after one call or two, and the two models that fail the fourth
  // request, each with its error. The edge input with each at its widest is drawn, and its captions are read at no more
  // than 52.73 characters a second, the caption of the fourth request the fastest, then the slow one's at 38.33: the
  // pace refuses nothing the other limits let through.
  const widestInput = inputOf(LIMIT_CASES.find((entry) => entry.name === 'every name, id and label at its longest'));
  const widest = buildTrace(widestInput);
  assert.deepEqual([widest.models.map((model) => model.length), widest.requests.map((row) => row.id.length), widest.requests[1].does[0], widest.requests[2].rule.called.length],
    [[16, 16, 16], [24, 24, 24, 24], 'times out', 2]);
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const order = Object.keys(paces).sort((a, b) => paces[a] - paces[b]);
  assert.deepEqual(order.slice(-2), ['slow', 'down']);
  assert.ok(within(paces.down, 52.73, 0.005) && within(paces.slow, 38.33, 0.005), `${paces.down.toFixed(2)} and ${paces.slow.toFixed(2)} characters a second`);
  assert.ok(paces.down < 60);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    assert.ok(built.models.every((model) => model.length <= 16) && built.requests.every((row) => row.id.length <= 24), replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
