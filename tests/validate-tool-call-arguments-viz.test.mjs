// The lesson animation must replay the real check: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, validate, runChecked, runUnchecked, validateWithOptional, nameAndTag, pyRepr, W, H } from '../scenarios/validate-tool-call-arguments/visuals/toolCallModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/validate-tool-call-arguments/python/fixtures/calls.json');
const expected = read('../scenarios/validate-tool-call-arguments/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { schema, calls } = data;
const good = { ticket_id: 'T-1', amount: 5, reason: 'late' };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(calls.map((call) => validate(call, schema)), [
    [],
    ['amount must be a number, got str'],
    ['amount must be at least 0.01, got -20'],
    ['missing argument: ticket_id', 'unknown argument: note', "reason must be one of duplicate, damaged, late; got 'changed my mind'"],
    ['amount must be a number, got bool'],
  ]);
  assert.deepEqual(validate({}, schema), ['missing argument: amount', 'missing argument: reason', 'missing argument: ticket_id']);
  assert.deepEqual(validate({ ...good, amount: 0 }, schema), ['amount must be at least 0.01, got 0']);
  assert.deepEqual(validate({ ...good, amount: 500.01 }, schema), ['amount must be at most 500, got 500.01']);
  assert.deepEqual(validate({ ...good, amount: NaN }, schema), ['amount must be at least 0.01, got nan'], 'nan is caught by the range');
  assert.deepEqual(validate({ ...good, amount: null }, schema), ['amount must be a number, got NoneType']);
  assert.deepEqual(validate({ ...good, amount: [50] }, schema), ['amount must be a number, got list']);
  assert.deepEqual(validate({ ...good, reason: 5 }, schema), ['reason must be text, got int']);
  assert.deepEqual([0.01, 500, 30, 49.5].map((amount) => validate({ ...good, amount }, schema).length), [0, 0, 0, 0], 'the range includes its ends');
  assert.deepEqual(calls.map((call) => runUnchecked(call)), [
    { outcome: 'done', detail: 'refunded 49.50 on T-1042 (duplicate)' }, { outcome: 'crashed', detail: 'ValueError' },
    { outcome: 'done', detail: 'refunded -20.00 on T-1044 (damaged)' }, { outcome: 'crashed', detail: 'TypeError' },
    { outcome: 'done', detail: 'refunded 1.00 on T-1046 (late)' },
  ]);
  assert.deepEqual(calls.map((call) => runChecked(call, schema).status), ['done', 'rejected', 'rejected', 'rejected', 'rejected']);
  assert.equal(runChecked(calls[0], schema).result, 'refunded 49.50 on T-1042 (duplicate)');
  const optional = { ...schema, note: { type: 'text', optional: true } };
  assert.deepEqual(validateWithOptional(calls[0], optional), []);
  assert.deepEqual(validateWithOptional(calls[3], optional), ['missing argument: ticket_id', "reason must be one of duplicate, damaged, late; got 'changed my mind'"]);
  assert.deepEqual(validateWithOptional({ ...good, note: 7 }, optional), ['note must be text, got int'], 'an optional argument that is present is still checked');
  assert.deepEqual(validateWithOptional(calls[3], schema), validate(calls[3], schema), 'with no optional rule it is the worked check');
  assert.deepEqual([pyRepr('a'), pyRepr(true), pyRepr(-20), pyRepr(49.5), pyRepr(null)], ["'a'", 'True', '-20', '49.5', 'None']);
  assert.deepEqual(calls[4], { ticket_id: 'T-1046', amount: true, reason: 'late' }, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'valid', 'single', 'several', 'totals', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['5 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason',
    '1 was right. 2 crashed. And 2 ran that never should have: refunds of -20.00 and 1.00',
    'Call 1 has every argument, of the right type and in range. No problems, so it runs',
    'Calls 2, 3 and 5 each have one problem', 'Call 2: amount must be a number, got str', 'Call 3: amount must be at least 0.01, got -20', 'Call 5: amount must be a number, got bool',
    'Call 4 has 3 problems, and all are named at once: missing argument: ticket_id; unknown argument: note; and a reason that is not allowed',
    'Checked first, 1 call runs and 4 are rejected, with 6 problems named in words the model can read and correct',
    'With an optional note, call 4 is down to 2 problems, and call 1 still has none']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every broken argument gets a few words, and a missing one gets a place in the row', () => {
  assert.deepEqual(nameAndTag('missing argument: ticket_id'), ['ticket_id', 'missing']);
  assert.deepEqual(nameAndTag('unknown argument: note'), ['note', 'unknown']);
  assert.deepEqual(nameAndTag('amount must be a number, got str'), ['amount', 'str, not a number']);
  assert.deepEqual(nameAndTag('amount must be at least 0.01, got -20'), ['amount', 'under 0.01']);
  assert.deepEqual(nameAndTag('amount must be at most 500, got 900'), ['amount', 'over 500']);
  assert.deepEqual(nameAndTag("reason must be one of duplicate, damaged, late; got 'x'"), ['reason', 'not allowed']);
  assert.deepEqual(nameAndTag('reason must be text, got int'), ['reason', 'int, not text']);
  const end = scene(timeline.duration);
  assert.deepEqual(end.calls.map((call) => call.chips.map((chip) => [chip.name, chip.shown, chip.tag])), [
    [['ticket_id', "'T-1042'", null], ['amount', '49.5', null], ['reason', "'duplicate'", null]],
    [['ticket_id', "'T-1043'", null], ['amount', "'50'", 'str, not a number'], ['reason', "'late'", null]],
    [['ticket_id', "'T-1044'", null], ['amount', '-20', 'under 0.01'], ['reason', "'damaged'", null]],
    [['ticket_id', null, 'missing'], ['amount', '30', null], ['reason', "'changed my mind'", 'not allowed'], ['note', "'customer is upset'", 'unknown']],
    [['ticket_id', "'T-1046'", null], ['amount', 'True', 'bool, not a number'], ['reason', "'late'", null]],
  ]);
  for (const call of end.calls) assert.equal(call.chips.filter((chip) => chip.tag).length, call.problems, `one marked argument for each problem of call ${call.number}`);
});

test('the calls appear one at a time, then what shipped did with each, in order', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.calls.filter((call) => call.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `at ${t}`);
    assert.ok(at.calls.every((call) => call.shipped.alpha === 0 && call.checked === 0), 'nothing has run yet');
    previous = shown;
  }
  assert.equal(previous, 5);
  const shipped = beatOf('shipped');
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const alphas = scene(t).calls.map((call) => call.shipped.alpha);
    for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `in order at ${t}`);
    assert.ok(scene(t).calls.every((call) => call.checked === 0), 'the check waits for its own steps');
  }
  const done = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual(done.calls.map((call) => [call.shipped.outcome, call.shipped.wrong, call.shipped.alpha]), [['done', false, 1], ['crashed', false, 1], ['done', true, 1], ['crashed', false, 1], ['done', true, 1]]);
});

test('the check goes through the valid call, the calls with one problem, and the call with several', () => {
  const checkedAt = (seconds) => scene(seconds).calls.map((call) => call.checked);
  assert.deepEqual(checkedAt(beatOf('valid').start + 2), [1, 0, 0, 0, 0]);
  const single = beatOf('single');
  assert.deepEqual(checkedAt(single.start + 1.2), [1, 1, 0, 0, 0], 'one call at a time');
  assert.deepEqual(checkedAt(single.start + 2.3), [1, 1, 1, 0, 0]);
  assert.deepEqual(checkedAt(single.start + single.duration - 0.01), [1, 1, 1, 0, 1]);
  assert.deepEqual(checkedAt(beatOf('several').start + 2), [1, 1, 1, 1, 1]);
  const end = scene(beatOf('several').start + 2);
  assert.deepEqual(end.calls.map((call) => [call.status, call.problems]), [['done', 0], ['rejected', 1], ['rejected', 1], ['rejected', 3], ['rejected', 1]]);
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.totalsAlpha > 0) assert.ok(at.calls.every((call) => call.checked === 1), `the totals follow the last check at ${t}`);
    if (at.practice > 0) assert.equal(at.totalsAlpha, 1, `at ${t}`);
  }
});

test('the final scene holds every call with its two outcomes, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.calls.every((call) => call.shown && call.checked === 1 && call.shipped.alpha === 1));
  assert.deepEqual(end.totals, { right: 1, crashed: 2, ranWrongly: 2, rejected: 4, problems: 6 });
  assert.deepEqual([end.totalsAlpha, end.practice], [1, 1]);
  assert.deepEqual([end.practiceTrace.first.length, end.practiceTrace.fourth.length], [0, 2]);
});

test('every sampled moment is consistent: five calls, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.calls.length, 5);
    for (const call of at.calls) for (const value of [call.checked, call.shipped.alpha]) assert.ok(value >= 0 && value <= 1);
    for (const value of [at.totalsAlpha, at.practice]) assert.ok(value >= 0 && value <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), needed);
});
