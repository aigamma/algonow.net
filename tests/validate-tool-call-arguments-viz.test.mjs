// The lesson animation must replay the real check: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, validate, runChecked, runUnchecked, validateWithOptional, nameAndTag, pyRepr, W, H } from '../scenarios/validate-tool-call-arguments/visuals/toolCallModel.js';
import { boxesOf, sweepOf, endOf, ROW_Y, ROW_H, CHIP_X, CHIP_H, CHAR, SHIPPED_X, CHECKED_X, TAG_FOR, DROP, TOKEN } from '../scenarios/validate-tool-call-arguments/visuals/toolCallModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const rowOf = (index) => ROW_Y + index * ROW_H;
const COLOR = { cell: '#151c2b', line: '#232c40', ink: '#e9edf6', green: '#62d98a', red: '#e2606c' };
const sweepLines = (drawn, index) => drawn.rects.filter((rect) => rect.w === 2 && rect.h === CHIP_H + 8 && near(rect.y, rowOf(index) - 4));
const tokensIn = (drawn) => drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN);
const CHECKS = ['valid', 'single', 'several'];

test('the model writes each call out, argument after argument, and each box grows with the text written into it', () => {
  const widths = trace.calls.map(() => new Set());
  const began = trace.calls.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const now = scene(t);
    const drawn = drawnAt(t);
    now.calls.forEach((call, index) => {
      const y = rowOf(index);
      const fills = drawn.rects.filter((rect) => rect.color === COLOR.cell && near(rect.y, y) && rect.h === CHIP_H);
      const boxes = boxesOf(call, 0).filter((box) => !box.missing);
      fills.forEach((rect, place) => {
        const box = boxes[place];
        const written = drawn.texts.find((entry) => near(entry.x, box.x + 7) && near(entry.y, y + 15));
        assert.ok(near(rect.x, box.x) && written && box.text.startsWith(written.text), `call ${index + 1}: the box of ${box.chip.name} holds the start of its text, at ${t.toFixed(2)}`);
        assert.ok(rect.w >= written.text.length * CHAR + 14 - 1e-9 && rect.w <= Math.min(box.width, (written.text.length + 1) * CHAR + 14) + 1e-9, `call ${index + 1}: the box is as wide as what is written`);
        if (place < fills.length - 1) assert.ok(near(rect.w, box.width), `call ${index + 1}: an argument is finished before the next is begun`);
        widths[index].add(rect.w.toFixed(1));
      });
      if (fills.length) began[index] = Math.min(began[index], t);
    });
  }
  for (let index = 1; index < trace.calls.length; index += 1) assert.ok(began[index] > began[index - 1], `call ${index + 1} is written after call ${index}`);
  widths.forEach((seen, index) => assert.ok(seen.size >= 8, `call ${index + 1}: seen being written, at ${seen.size} widths`));
});

test('as shipped, each call is sent straight to the tool: a token travels from its arguments to the column of what shipped, and the outcome is written where it lands', () => {
  const places = trace.calls.map(() => new Set());
  const left = trace.calls.map(() => Infinity);
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const now = scene(t);
    const drawn = drawnAt(t);
    now.calls.forEach((call, index) => {
      const y = rowOf(index);
      const token = tokensIn(drawn).filter((rect) => near(rect.y, y + 6));
      const outcome = drawn.texts.find((entry) => near(entry.x, SHIPPED_X) && near(entry.y, y + 15));
      if (token.length) {
        assert.equal(token.length, 1);
        assert.ok(token[0].x >= endOf(boxesOf(call, 0)) + 8 - 1e-9 && token[0].x <= SHIPPED_X - 4 - TOKEN + 1e-9, `call ${index + 1}: on its way from the call to the tool`);
        assert.equal(outcome, undefined, `call ${index + 1}: the outcome waits for the token, at ${t.toFixed(2)}`);
        places[index].add(token[0].x.toFixed(1));
        left[index] = Math.min(left[index], t);
      }
      if (outcome) assert.equal(outcome.text, call.shipped.outcome === 'crashed' ? `crashed: ${call.shipped.detail}` : call.shipped.detail.split(' on ')[0]);
    });
  }
  places.forEach((seen, index) => assert.ok(seen.size >= 8, `call ${index + 1}: the token is seen on its way, at ${seen.size} places`));
  for (let index = 1; index < trace.calls.length; index += 1) assert.ok(left[index] > left[index - 1], 'one call after another');
});

test('the check sweeps along the arguments of a call, and outlines a box in green, or in red with a few words underneath, only once it has passed it', () => {
  const seen = trace.calls.map(() => []);
  for (const kind of CHECKS) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const now = scene(t);
      const drawn = drawnAt(t);
      assert.ok(trace.calls.reduce((sum, call, index) => sum + sweepLines(drawn, index).length, 0) <= 1, 'one call is checked at a time');
      now.calls.forEach((call, index) => {
        const y = rowOf(index);
        const boxes = boxesOf(call, call.room);
        const [start, stop] = sweepOf(boxes);
        const line = sweepLines(drawn, index);
        let reach = -Infinity;
        if (line.length) {
          reach = line[0].x + 1;
          assert.ok(reach >= start - 1e-9 && reach <= stop + 1e-9, `call ${index + 1}: the sweep keeps to the arguments`);
          if (seen[index].length) assert.ok(reach >= seen[index][seen[index].length - 1] - 1e-9, `call ${index + 1}: the sweep only goes on`);
          seen[index].push(reach);
        } else if (seen[index].length) reach = Infinity;            // the sweep has passed every box
        for (const box of boxes) {
          const right = box.x + box.width;
          if (Math.abs(reach - right) < 1e-6) continue;
          const passed = reach > right;
          // Before the room is made, the first box given stands where a missing one will: a missing box is the red one there.
          const outline = drawn.strokes.find((rect) => near(rect.x, box.x + 0.5) && near(rect.y, y + 0.5) && (!box.missing || rect.color === COLOR.red));
          const words = drawn.texts.find((entry) => entry.text === box.chip.tag && near(entry.x, box.x + 2));
          if (box.missing) assert.equal(Boolean(outline), passed, `call ${index + 1}: the missing ${box.chip.name} appears as the sweep passes its place, at ${t.toFixed(2)}`);
          if (outline) assert.equal(outline.color, passed ? (box.chip.tag ? COLOR.red : COLOR.green) : COLOR.line, `call ${index + 1}: ${box.chip.name} at ${t.toFixed(2)}`);
          if (words) assert.ok(passed && words.y > y + 36 - DROP - 1e-9 && words.y <= y + 36 + 1e-9, `call ${index + 1}: the words for ${box.chip.name} drop out under it once it is passed`);
          if (passed && box.chip.tag && call.checked === 1) assert.ok(words && near(words.y, y + 36) && words.alpha === 1, `call ${index + 1}: once the verdict is written, the words under ${box.chip.name} rest in place`);
        }
        const verdict = drawn.texts.find((entry) => near(entry.x, CHECKED_X) && near(entry.y, y + 15));
        if (verdict) assert.ok(reach === Infinity && verdict.text === (call.status === 'done' ? 'runs' : `rejected: ${call.problems}`), `call ${index + 1}: the verdict follows the sweep`);
      });
    }
  }
  seen.forEach((reaches, index) => assert.ok(new Set(reaches.map((x) => x.toFixed(1))).size >= 8, `call ${index + 1}: the sweep is seen on its way`));
  const end = drawnAt(timeline.duration);
  assert.deepEqual(trace.calls.map((call, index) => end.strokes.filter((rect) => rect.color === COLOR.red && near(rect.y, rowOf(index) + 0.5)).length), trace.calls.map((call) => call.broken.length), 'a red box for every argument with a problem');
});

test('where an argument is missing, the boxes first move apart to make room for it, before the check reaches its place', () => {
  const index = trace.calls.findIndex((call) => call.checked.problems.some((problem) => problem.startsWith('missing')));
  assert.equal(index, 3);
  const call = scene(timeline.duration).calls[index];
  const [before, after] = [boxesOf(call, 0), boxesOf(call, 1)].map((boxes) => boxes.filter((box) => !box.missing).map((box) => box.x));
  assert.ok(near(before[0], CHIP_X) && after[0] > before[0] + 40, 'room for the box of the missing argument');
  const xs = [];
  for (const t of [...momentsOf(timeline, 'single', 0.1), ...momentsOf(timeline, 'several', 0.02)]) {
    const drawn = drawnAt(t);
    const fills = drawn.rects.filter((rect) => rect.color === COLOR.cell && near(rect.y, rowOf(index)) && rect.h === CHIP_H).map((rect) => rect.x);
    assert.equal(fills.length, before.length);
    fills.forEach((x, place) => assert.ok(x >= before[place] - 1e-9 && x <= after[place] + 1e-9, `the boxes move only toward their places, at ${t.toFixed(2)}`));
    if (xs.length) assert.ok(fills[0] >= xs[xs.length - 1] - 1e-9, 'only to the right');
    if (sweepLines(drawn, index).length) assert.ok(near(fills[0], after[0]), 'the room is made before the sweep starts');
    xs.push(fills[0]);
  }
  assert.ok(new Set(xs.map((x) => x.toFixed(1))).size >= 6, 'the boxes are seen moving apart');
});

test('checked first, only the call without problems travels on to the tool, and "runs" is written where it lands', () => {
  const places = new Set();
  for (const kind of CHECKS) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      for (const token of tokensIn(drawn)) {
        const index = trace.calls.findIndex((call) => call.checked.status === 'done');
        assert.ok(near(token.y, rowOf(index) + 19), 'only the call that passes the check is sent on');
        assert.equal(sweepLines(drawn, index).length, 0, 'once its check is done');
        assert.ok(token.x >= endOf(boxesOf(scene(t).calls[index])) + 8 - 1e-9 && token.x <= CHECKED_X - 4 - TOKEN + 1e-9, 'on its way to the tool');
        assert.ok(!drawn.texts.some((entry) => entry.text === 'runs'), '"runs" waits for it');
        places.add(token.x.toFixed(1));
      }
    }
  }
  assert.ok(places.size >= 8, `the call is seen on its way, at ${places.size} places`);
});

test('the lines at the bottom drop into place, each in its own step', () => {
  const baseY = ROW_Y + 5 * ROW_H + 8;
  for (const [kind, start, y] of [['totals', 'what shipped:', baseY], ['totals', 'checked first:', baseY + 18], ['practice', 'practice:', baseY + 36]]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const line = drawnAt(t).texts.find((entry) => entry.text.startsWith(start));
      if (line) { assert.ok(line.y <= y + 1e-9 && line.y >= y - DROP - 1e-9, `${start} drops from just above its place`); heights.push(line.y); }
    }
    heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${start} only goes down`));
    assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights[heights.length - 1], y), `${start} is seen dropping, and rests in its place`);
  }
});

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further sets of calls, each traced by the Python solution in
// alternate-traces.json: four calls, where a refund of 30.00 for a reason the policy does not know runs that never
// should have, a call with a note and an amount of 650 and a call without an amount crash, and only the third call
// runs; then five calls, where refunds of 18.00 on a ticket given as a number, of 1200.00, and of 40.00 for a reason of
// None run that never should have, a call with a note, a numbered ticket, an amount of -5 and no reason crashes, and
// only the second call runs. Each must replay its stored trace; its captions must say what its calls give; its calls
// must be written, sent, swept and run as the lesson's are, in its own rows; and every text must stay on the canvas
// and apart from the others.
import { EM } from '../scenarios/validate-tool-call-arguments/visuals/toolCallModel.js';

const alternateTraces = read('../scenarios/validate-tool-call-arguments/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/validate-tool-call-arguments/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const finalOf = (run) => sceneFor(run, run.timeline.duration);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const TONE = { ...COLOR, amber: '#f0b94b' };

// The captions a set of calls gives, written again from the calls and the trace of the Python solution alone, without
// the model's trace, timeline or scene: Python's problems and outcomes, counted and listed here.
const listed = (items) => (items.length === 1 ? `${items[0]}` : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const inWords = (problem) => {
  const [, name, rule, bound] = /^(\w+) must be (at most|at least|one of|a number|text)(?: ([\d.]+))?/.exec(problem);
  const an = /^[aeiou]/.test(name) ? 'an' : 'a';
  return { 'at most': `${an} ${name} over ${bound}`, 'at least': `${an} ${name} under ${bound}`, 'one of': `${an} ${name} that is not allowed`,
    'a number': `${an} ${name} that is not a number`, text: `${an} ${name} that is not text` }[rule];
};
const captionsFrom = (stored, input) => {
  const problems = stored.calls.map((call) => call.checked.problems);
  const ran = stored.calls.map((call) => call.shipped.outcome === 'done');
  const where = (test) => problems.map((list, index) => index).filter((index) => test(problems[index]));
  const [valid] = where((list) => list.length === 0);
  const singles = where((list) => list.length === 1);
  const [several] = where((list) => list.length > 1);
  const wrong = where((list) => list.length > 0).filter((index) => ran[index]).map((index) => /^refunded (\S+) on /.exec(stored.calls[index].shipped.detail)[1]);
  const right = where((list) => list.length === 0).filter((index) => ran[index]).length;
  const rejected = where((list) => list.length > 0).length;
  const named = problems[several];
  const fewer = stored.practice.fourth.length;
  return [
    `${input.calls.length} tool calls, as the model wrote them. The tool is refund, and it takes ${listed(Object.keys(input.schema))}.`,
    `What shipped passed each call straight to the tool. ${right} was right. ${ran.filter((done) => !done).length} crashed. And ${wrong.length} ran that never should have: ${wrong.length === 1 ? 'a refund' : 'refunds'} of ${listed(wrong)}.`,
    `Now check each call against the schema before anything runs. Call ${valid + 1} has every argument, of the right type and in range. No problems, so it runs.`,
    `Calls ${listed(singles.map((index) => index + 1))} each have one problem, and each is named. ${singles.map((index) => `Call ${index + 1}: ${problems[index][0]}`).join('. ')}.`,
    `Call ${several + 1} has ${named.length} problems, and ${named.length === 2 ? 'both' : 'all'} are named at once: ${named.slice(0, -1).join('; ')}; and ${inWords(named[named.length - 1])}.`,
    `Checked first, ${input.calls.length - rejected} call runs and ${rejected} are rejected, with ${problems.flat().length} problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.`,
    `Practice variation: let the schema mark an argument as optional. With an optional note, call ${several + 1} is down to ${fewer} ${fewer === 1 ? 'problem' : 'problems'}, and call ${valid + 1} still has ${stored.practice.first.length === 0 ? 'none' : stored.practice.first.length}.`,
  ];
};
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  '5 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason.',
  'What shipped passed each call straight to the tool. 1 was right. 2 crashed. And 2 ran that never should have: refunds of -20.00 and 1.00.',
  'Now check each call against the schema before anything runs. Call 1 has every argument, of the right type and in range. No problems, so it runs.',
  'Calls 2, 3 and 5 each have one problem, and each is named. Call 2: amount must be a number, got str. Call 3: amount must be at least 0.01, got -20. Call 5: amount must be a number, got bool.',
  'Call 4 has 3 problems, and all are named at once: missing argument: ticket_id; unknown argument: note; and a reason that is not allowed.',
  'Checked first, 1 call runs and 4 are rejected, with 6 problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.',
  'Practice variation: let the schema mark an argument as optional. With an optional note, call 4 is down to 2 problems, and call 1 still has none.',
];
// Every text of each input's finished picture below the column heads and above the key, in the order it is drawn, as
// [text, x, y, color]: each call's name, its arguments with the few words under those that have a problem, what
// shipped did with it, and what the check did; then the lines at the bottom. The lesson's first.
const [I, R, G, A] = [TONE.ink, TONE.red, TONE.green, TONE.amber];
const RESTING = [[
  ['call 1', 28, 93, I], ["ticket_id 'T-1042'", 93, 93, I], ['amount 49.5', 228.4, 93, I], ["reason 'duplicate'", 319.7, 93, I], ['refunded 49.50', 598, 93, I], ['runs', 772, 93, G],
  ['call 2', 28, 147, I], ["ticket_id 'T-1043'", 93, 147, I], ["amount '50'", 228.4, 147, I], ['str, not a number', 223.4, 168, R], ["reason 'late'", 319.7, 147, I], ['crashed: ValueError', 598, 147, R], ['rejected: 1', 772, 147, R],
  ['call 3', 28, 201, I], ["ticket_id 'T-1044'", 93, 201, I], ['amount -20', 228.4, 201, I], ['under 0.01', 223.4, 222, R], ["reason 'damaged'", 313.4, 201, I], ['refunded -20.00', 598, 201, A], ['ran, and never should have', 598, 222, A], ['rejected: 1', 772, 201, R],
  ['call 4', 28, 255, I], ['ticket_id', 93, 255, R], ['missing', 88, 276, R], ['amount 30', 171.7, 255, I], ["reason 'changed my mind'", 250.4, 255, I], ['not allowed', 245.4, 276, R], ["note 'customer is upset'", 423.6, 255, I], ['unknown', 418.6, 276, R], ['crashed: TypeError', 598, 255, R], ['rejected: 3', 772, 255, R],
  ['call 5', 28, 309, I], ["ticket_id 'T-1046'", 93, 309, I], ['amount True', 228.4, 309, I], ['bool, not a number', 223.4, 330, R], ["reason 'late'", 319.7, 309, I], ['refunded 1.00', 598, 309, A], ['ran, and never should have', 598, 330, A], ['rejected: 1', 772, 309, R],
  ['what shipped: 1 right, 2 crashed, 2 ran that never should have', 28, 356, A], ['checked first: 1 runs, 4 rejected, 6 problems named for the model', 28, 374, G], ['practice: with an optional note, call 4 has 2 problems, not 3, and call 1 still has 0', 28, 392, A],
], [
  ['call 1', 28, 93, I], ["ticket_id 'T-2210'", 93, 93, I], ['amount 30', 228.4, 93, I], ["reason 'wrong size'", 307.1, 93, I], ['not allowed', 302.1, 114, R], ['refunded 30.00', 598, 93, A], ['ran, and never should have', 598, 114, A], ['rejected: 1', 772, 93, R],
  ['call 2', 28, 147, I], ["ticket_id 'T-2211'", 93, 147, I], ['amount 650', 228.4, 147, I], ['over 500', 223.4, 168, R], ["reason 'late'", 313.4, 147, I], ["note 'urgent'", 417.3, 147, I], ['unknown', 412.3, 168, R], ['crashed: TypeError', 598, 147, R], ['rejected: 2', 772, 147, R],
  ['call 3', 28, 201, I], ["ticket_id 'T-2212'", 93, 201, I], ['amount 64.25', 228.4, 201, I], ["reason 'damaged'", 326, 201, I], ['refunded 64.25', 598, 201, I], ['runs', 772, 201, G],
  ['call 4', 28, 255, I], ["ticket_id 'T-2213'", 93, 255, I], ['amount', 228.4, 255, R], ['missing', 223.4, 276, R], ["reason 'duplicate'", 288.2, 255, I], ['crashed: TypeError', 598, 255, R], ['rejected: 1', 772, 255, R],
  ['what shipped: 1 right, 2 crashed, 1 ran that never should have', 28, 302, A], ['checked first: 1 runs, 3 rejected, 4 problems named for the model', 28, 320, G], ['practice: with an optional note, call 2 has 1 problem, not 2, and call 3 still has 0', 28, 338, A],
], [
  ['call 1', 28, 93, I], ['ticket_id 3301', 93, 93, I], ['int, not text', 88, 114, R], ['amount 18', 203.2, 93, I], ["reason 'late'", 281.9, 93, I], ['refunded 18.00', 598, 93, A], ['ran, and never should have', 598, 114, A], ['rejected: 1', 772, 93, R],
  ['call 2', 28, 147, I], ["ticket_id 'T-3302'", 93, 147, I], ['amount 75', 228.4, 147, I], ["reason 'duplicate'", 307.1, 147, I], ['refunded 75.00', 598, 147, I], ['runs', 772, 147, G],
  ['call 3', 28, 201, I], ["ticket_id 'T-3303'", 93, 201, I], ['amount 1200', 228.4, 201, I], ['over 500', 223.4, 222, R], ["reason 'damaged'", 319.7, 201, I], ['refunded 1200.00', 598, 201, A], ['ran, and never should have', 598, 222, A], ['rejected: 1', 772, 201, R],
  ['call 4', 28, 255, I], ["ticket_id 'T-3304'", 93, 255, I], ['amount 40', 228.4, 255, I], ['reason None', 307.1, 255, I], ['NoneType, not text', 302.1, 276, R], ['refunded 40.00', 598, 255, A], ['ran, and never should have', 598, 276, A], ['rejected: 1', 772, 255, R],
  ['call 5', 28, 309, I], ['ticket_id 3305', 93, 309, I], ['int, not text', 88, 330, R], ['amount -5', 203.2, 309, I], ['under 0.01', 198.2, 330, R], ['reason', 281.9, 309, R], ['missing', 276.9, 330, R], ["note 'called twice'", 341.7, 309, I], ['unknown', 336.7, 330, R], ['crashed: TypeError', 598, 309, R], ['rejected: 4', 772, 309, R],
  ['what shipped: 1 right, 1 crashed, 3 ran that never should have', 28, 356, A], ['checked first: 1 runs, 4 rejected, 7 problems named for the model', 28, 374, G], ['practice: with an optional note, call 5 has 3 problems, not 4, and call 2 still has 0', 28, 392, A],
]];
const restingTexts = (run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.y > 80 && item.y < 420)
  .map((item) => { assert.equal(item.alpha, 1, `${run.label}: ${item.text} rests at full strength`); return [item.text, Math.round(item.x * 10) / 10, item.y, item.color]; });
// What the column of what shipped says of a call, from the trace of the Python solution: the error it crashed with,
// or the refund it issued.
const said = (shipped) => (shipped.outcome === 'crashed' ? `crashed: ${shipped.detail}` : shipped.detail.slice(0, shipped.detail.indexOf(' on ')));

test('the further inputs replay what the Python solution does, and their captions say what each set of calls gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.trace, run.stored, run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.stored, run.data), `${run.label}: the calls and Python's trace alone give the captions`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '4 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason.',
    'What shipped passed each call straight to the tool. 1 was right. 2 crashed. And 1 ran that never should have: a refund of 30.00.',
    'Now check each call against the schema before anything runs. Call 3 has every argument, of the right type and in range. No problems, so it runs.',
    "Calls 1 and 4 each have one problem, and each is named. Call 1: reason must be one of duplicate, damaged, late; got 'wrong size'. Call 4: missing argument: amount.",
    'Call 2 has 2 problems, and both are named at once: unknown argument: note; and an amount over 500.',
    'Checked first, 1 call runs and 3 are rejected, with 4 problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.',
    'Practice variation: let the schema mark an argument as optional. With an optional note, call 2 is down to 1 problem, and call 3 still has none.',
  ], [
    '5 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason.',
    'What shipped passed each call straight to the tool. 1 was right. 1 crashed. And 3 ran that never should have: refunds of 18.00, 1200.00 and 40.00.',
    'Now check each call against the schema before anything runs. Call 2 has every argument, of the right type and in range. No problems, so it runs.',
    'Calls 1, 3 and 4 each have one problem, and each is named. Call 1: ticket_id must be text, got int. Call 3: amount must be at most 500, got 1200. Call 4: reason must be text, got NoneType.',
    'Call 5 has 4 problems, and all are named at once: missing argument: reason; unknown argument: note; ticket_id must be text, got int; and an amount under 0.01.',
    'Checked first, 1 call runs and 4 are rejected, with 7 problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.',
    'Practice variation: let the schema mark an argument as optional. With an optional note, call 5 is down to 3 problems, and call 2 still has none.',
  ]]);
  // Python's own words for what shipped did: a ticket given as a number and a reason of None are written as Python
  // writes them, and the call without an amount or with a note crashes with a TypeError.
  assert.deepEqual(alternates.map((run) => run.stored.calls.map((call) => call.shipped.detail)), [
    ['refunded 30.00 on T-2210 (wrong size)', 'TypeError', 'refunded 64.25 on T-2212 (damaged)', 'TypeError'],
    ['refunded 18.00 on 3301 (late)', 'refunded 75.00 on T-3302 (duplicate)', 'refunded 1200.00 on T-3303 (damaged)', 'refunded 40.00 on T-3304 (None)', 'TypeError'],
  ]);
});

test("the further inputs leave the lesson's own captions and finished picture word for word the ones it published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(expected, data), PUBLISHED, "and its calls and Python's trace alone give them");
  assert.deepEqual(restingTexts(lessonRun), RESTING[0]);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const featuresOf = (run) => {
    const counts = run.trace.calls.map((call) => call.checked.problems.length);
    const several = counts.findIndex((count) => count > 1);
    const missing = run.trace.calls.flatMap((call, index) => call.checked.problems.filter((problem) => problem.startsWith('missing'))
      .map((problem) => [index + 1, problem.split(': ')[1], counts[index] === 1 ? 'single' : 'several']));
    return [counts.indexOf(0) + 1, counts.flatMap((count, index) => (count === 1 ? [index + 1] : [])), [several + 1, counts[several]], missing,
      run.trace.totals.ranWrongly, nameAndTag(run.trace.calls[several].checked.problems.at(-1))[1], run.trace.practice.fourth.length];
  };
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [1, [2, 3, 5], [4, 3], [[4, 'ticket_id', 'several']], 2, 'not allowed', 2]);
  assert.deepEqual(others, [
    [3, [1, 4], [2, 2], [[4, 'amount', 'single']], 1, 'over 500', 1],
    [2, [1, 3, 4], [5, 4], [[5, 'reason', 'several']], 3, 'under 0.01', 3],
  ]);
  // The call that runs, the calls with one problem, the call with several and how many it has, the missing argument
  // and the step that finds it, how many calls ran that never should have, the last problem of the call with several,
  // and what the practice leaves of it: each differs from the lesson's in each further input.
  others.forEach((features, which) => features.forEach((value, index) => assert.notDeepEqual(value, own[index], `input ${which + 2}, feature ${index}`)));
  // Input 2 has four calls, so its lines at the bottom stand a row higher; and the further inputs name problems with
  // words the lesson's calls never need: a number over the limit, and a ticket or a reason that is not text.
  assert.deepEqual([lessonRun, ...alternates].map((run) => run.trace.calls.length), [5, 4, 5]);
  const tagsOf = (run) => [...new Set(run.trace.calls.flatMap((call) => call.checked.problems.map((problem) => nameAndTag(problem)[1])))].sort();
  assert.deepEqual([lessonRun, ...alternates].map(tagsOf), [
    ['bool, not a number', 'missing', 'not allowed', 'str, not a number', 'under 0.01', 'unknown'],
    ['missing', 'not allowed', 'over 500', 'unknown'],
    ['NoneType, not text', 'int, not text', 'missing', 'over 500', 'under 0.01', 'unknown'],
  ]);
});

const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `these calls cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, ...changes) => { const out = structuredClone(input); for (const change of changes) change(out); return out; };
const callTo = (k, args) => (out) => { out.calls[k] = { ...args }; };
const setArg = (k, name, value) => (out) => { out.calls[k][name] = value; };
const dropArg = (k, name) => (out) => { delete out.calls[k][name]; };
const dropCall = (k) => (out) => { out.calls.splice(k, 1); };
const addCall = (args) => (out) => { out.calls.push({ ...args }); };
const schemaIs = (rules) => (out) => { out.schema = rules; };
const practiceIs = (practice) => (out) => { out.practice = practice; };
const [second, third] = alternates.map((run) => run.data);
// Calls 1, 3 and 4 of input 3, each with a reason the policy does not know as its one problem.
const singlesWithReasons = (a, b, c) => [callTo(0, { ticket_id: 'T-3301', amount: 18, reason: a }), callTo(2, { ticket_id: 'T-3303', amount: 120, reason: b }),
  callTo(3, { ticket_id: 'T-3304', amount: 40, reason: c })];
const several = { ticket_id: 'T-2211', amount: 650 };
const SCHEMA_WHY = "the schema is not the lesson's: the figure does not draw it, so the problems it names are clear only against the schema the lesson shows";
const ROWS = ' calls are drawn: the rows hold five, and four is the fewest that hold a call without problems, two with one and one with several';
const NAMES = ': the figure writes names of up to twelve small letters, digits and underscores';
const WRITE = ': Python and this port write alike only text of plain ASCII without a quote mark or a backslash, numbers in whole cents under a million, true, false and null';
// Made-up calls at the limits that still fit: the widest rows, a token with the least room to travel, and the
// longest caption.
const EDGES = [
  ['the widest rows', edit(second, setArg(3, 'ticket_id', `T-2213${'x'.repeat(28)}`), callTo(1, { ...several, ticket_id: `T-2211${'x'.repeat(16)}`, note: 'u', q: 1 }))],
  ['the shortest way for a token', edit(second, setArg(1, 'note', 'urgent VIP'))],
  ['the longest caption', edit(third, ...singlesWithReasons('abcde', 'fghij', 'klmn'))],
];

test('the further inputs: refuse() turns away calls the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  for (const run of [lessonRun, ...alternates]) fits(run.data, run.label);
  for (const [label, input] of EDGES) fits(input, label);
  // The lesson's schema and its optional note.
  throws(edit(second, schemaIs({ ...schema, amount: { type: 'number', min: 0.01, max: 600 } })), SCHEMA_WHY, 'another limit');
  throws(edit(second, schemaIs({ amount: schema.amount, ticket_id: schema.ticket_id, reason: schema.reason })), SCHEMA_WHY, 'another order');
  throws(edit(second, practiceIs({ name: 'memo', rule: { type: 'text', optional: true } })), 'the practice makes "memo" optional as {"type":"text","optional":true}: the captions and the practice line say an optional note');
  throws(edit(second, practiceIs({ name: 'note', rule: { type: 'text', optional: true, max: 5 } })), 'the practice makes "note" optional as {"type":"text","optional":true,"max":5}: the captions and the practice line say an optional note');
  // Four or five calls.
  throws(edit(third, addCall({ ticket_id: 'T-3306', amount: 12, reason: 'lost' })), `6${ROWS}`);
  throws(edit(second, dropCall(3)), `3${ROWS}`);
  // Names and values that Python and the port write alike.
  fits(edit(second, callTo(1, { ...several, note: 'u', a23456789012: 1 })), 'a name of twelve characters');
  throws(edit(second, callTo(1, { ...several, note: 'u', a234567890123: 1 })), `call 2 names an argument "a234567890123"${NAMES}`);
  throws(edit(second, callTo(1, { ...several, note: 'u', A23: 1 })), `call 2 names an argument "A23"${NAMES}`);
  throws(edit(second, callTo(1, { ...several, note: 'u', 'a-b': 1 })), `call 2 names an argument "a-b"${NAMES}`);
  throws(edit(second, setArg(0, 'reason', "wrong's size")), `call 1 gives reason the value "wrong's size"${WRITE}`);
  throws(edit(second, setArg(0, 'reason', 'wrong\\size')), `call 1 gives reason the value "wrong\\\\size"${WRITE}`);
  throws(edit(second, setArg(0, 'reason', 'wrong size\u00e9')), `call 1 gives reason the value "wrong size\u00e9"${WRITE}`);
  throws(edit(second, setArg(0, 'reason', 'wrong size\x7f')), `call 1 gives reason the value "wrong size\x7f"${WRITE}`);
  fits(edit(second, setArg(0, 'reason', 'wrong size~')), 'the last character of plain ASCII');
  fits(edit(third, setArg(2, 'amount', 999999.99)), 'the largest amount in whole cents under a million');
  throws(edit(third, setArg(2, 'amount', 1000000)), `call 3 gives amount the value 1000000${WRITE}`);
  throws(edit(third, setArg(2, 'amount', 1200.005)), `call 3 gives amount the value 1200.005${WRITE}`);
  throws(edit(second, setArg(2, 'amount', 64.255)), `call 3 gives amount the value 64.255${WRITE}`);
  throws(edit(third, setArg(3, 'reason', [1])), `call 4 gives reason the value [1]${WRITE}`);
  throws(edit(third, setArg(3, 'reason', { a: 1 })), `call 4 gives reason the value {"a":1}${WRITE}`);
  // One call without problems, two or more with one, and one with several.
  throws(edit(second, setArg(2, 'amount', '64.25')), '0 of the calls have no problems: the captions say one call has every argument and runs');
  throws(edit(second, setArg(0, 'reason', 'late')), '2 of the calls have no problems: the captions say one call has every argument and runs');
  throws(edit(second, setArg(3, 'note', 'again')), '1 of the calls have one problem: the captions say two or more each have one');
  throws(edit(second, dropArg(1, 'note')), '0 of the calls have more than one problem: the captions name the problems of one call at once');
  throws(edit(third, setArg(0, 'note', 'again')), '2 of the calls have more than one problem: the captions name the problems of one call at once');
  // A note that the practice leaves out, and a last problem about a value.
  throws(edit(second, callTo(1, { ...several, reason: 'late', memo: 'urgent' })), 'with an optional note call 2 has 2 problems, and without one 2: the practice says one fewer');
  throws(edit(second, setArg(1, 'note', 7)), 'with an optional note call 2 has 2 problems, and without one 2: the practice says one fewer', 'a note that is not text is still checked');
  throws(edit(second, dropArg(1, 'amount')), 'the last problem of call 2 is "unknown argument: note": the captions sum it up as the value of an argument that is wrong');
  // A call that what shipped ran although it has a problem.
  throws(edit(second, callTo(0, { ticket_id: 'T-2210', amount: '30', reason: 'damaged' })), 'what shipped ran no call that has a problem: the captions say it ran refunds it never should have');
  // Room in each row: for the boxes, for the token of what shipped, and for the words under the boxes.
  fits(edit(second, setArg(3, 'ticket_id', `T-2213${'x'.repeat(28)}`)), 'the boxes reach 585.0 px');
  throws(edit(second, setArg(3, 'ticket_id', `T-2213${'x'.repeat(29)}`)), 'the arguments of call 4 reach 591.3 px: the column of what shipped starts at 598');
  throws(edit(second, setArg(1, 'note', 'urgent, VIP')), 'the token of call 2 has 38.3 px to travel to what shipped: it needs 40 to be seen on its way');
  throws(edit(third, setArg(4, 'ticket_id', null)), 'under call 5 the words "NoneType, not text" end at 205.2 px and "under 0.01" begin at 198.2: they run together');
  fits(edit(second, callTo(1, { ...several, xyz: 1, note: 'urgent' })), 'words 7.9 px apart');
  throws(edit(second, callTo(1, { ...several, xy: 1, note: 'urgent' })), 'under call 2 the words "unknown" end at 413.8 px and "unknown" begin at 415.4: they run together');
  throws(edit(second, callTo(1, { ...several, ticket_id: `T-2211${'x'.repeat(17)}`, note: 'u', q: 1 })), 'under call 2 the words "unknown" reach 593.3 px: the column of what shipped starts at 598');
  // No caption faster than sixty characters a second: the step with one problem each lasts 4.4 seconds.
  assert.equal(buildTimeline(buildTrace(EDGES[2][1])).beats[3].caption.length, 264, '264 characters fit');
  throws(edit(third, ...singlesWithReasons('abcde', 'fghij', 'klmno')), 'the single caption is read at 60.2 characters a second: the figure allows sixty');
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("each further input: its timeline is the lesson's, every caption of the calls the limits allow reads at sixty characters a second or less, and every text stays on the canvas and apart from the others", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  const edges = EDGES.map(([label, input]) => runOf(input, label));
  let fastest = ['', '', 0];
  for (const run of [lessonRun, ...alternates, ...edges]) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= 60, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[2]) fastest = [run.label, beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual([fastest[0], fastest[1], Math.round(fastest[2])], ['the longest caption', 'single', 60], 'the longest caption the limits allow is read at sixty characters a second');
});

test('each further input: the model writes each call out, argument after argument, and each box grows with the text written into it', () => {
  for (const run of alternates) {
    const widths = run.trace.calls.map(() => new Set());
    const began = run.trace.calls.map(() => Infinity);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const now = sceneFor(run, t);
      const drawn = drawnFor(run, t);
      assert.ok(now.calls.every((call) => call.shipped.alpha === 0 && call.checked === 0 && call.swept === 0), `${run.label}: nothing has run yet, at ${t.toFixed(2)}`);
      assert.equal(drawn.strokes.filter((rect) => rect.y < 420 && (rect.color === COLOR.red || rect.color === COLOR.green)).length, 0, `${run.label}: no argument is outlined in green or red yet, at ${t.toFixed(2)}`);
      now.calls.forEach((call, index) => {
        const y = rowOf(index);
        const fills = drawn.rects.filter((rect) => rect.color === COLOR.cell && near(rect.y, y) && rect.h === CHIP_H);
        const boxes = boxesOf(call, 0).filter((box) => !box.missing);
        assert.ok(fills.length <= boxes.length, `${run.label}, call ${index + 1}: a box for each argument given`);
        fills.forEach((rect, place) => {
          const box = boxes[place];
          const written = drawn.texts.find((entry) => near(entry.x, box.x + 7) && near(entry.y, y + 15));
          assert.ok(near(rect.x, box.x) && written && box.text.startsWith(written.text), `${run.label}, call ${index + 1}: the box of ${box.chip.name} holds the start of its text, at ${t.toFixed(2)}`);
          assert.ok(rect.w >= written.text.length * CHAR + 14 - 1e-9 && rect.w <= Math.min(box.width, (written.text.length + 1) * CHAR + 14) + 1e-9, `${run.label}, call ${index + 1}: the box is as wide as what is written`);
          if (place < fills.length - 1) assert.ok(near(rect.w, box.width), `${run.label}, call ${index + 1}: an argument is finished before the next is begun`);
          widths[index].add(rect.w.toFixed(1));
        });
        if (fills.length) began[index] = Math.min(began[index], t);
      });
    }
    for (let index = 1; index < run.trace.calls.length; index += 1) assert.ok(began[index] > began[index - 1], `${run.label}: call ${index + 1} is written after call ${index}`);
    widths.forEach((seen, index) => assert.ok(seen.size >= 8, `${run.label}, call ${index + 1}: seen being written, at ${seen.size} widths`));
    // By the end of the step each call is written out in full, in Python's words: the arguments of the schema that it
    // gives, in the schema's order, then the ones the schema does not know, and nothing for an argument it lacks.
    const intro = beatIn(run, 'intro');
    const written = drawnFor(run, intro.start + intro.duration - 0.01);
    const known = Object.keys(run.data.schema);
    run.stored.calls.forEach((call, index) => {
      const reprOf = Object.fromEntries(call.args);
      const names = [...known.filter((name) => name in reprOf), ...Object.keys(reprOf).filter((name) => !known.includes(name))];
      const texts = written.texts.filter((entry) => near(entry.y, rowOf(index) + 15) && entry.x > CHIP_X && entry.x < SHIPPED_X).map((entry) => entry.text);
      assert.deepEqual(texts, names.map((name) => `${name} ${reprOf[name]}`), `${run.label}, call ${index + 1}`);
    });
  }
});

test('each further input: as shipped, each call is sent straight to the tool, a token travelling from its arguments to the column of what shipped, and the outcome is written where it lands', () => {
  for (const run of alternates) {
    const places = run.trace.calls.map(() => new Set());
    const left = run.trace.calls.map(() => Infinity);
    for (const t of momentsOf(run.timeline, 'shipped', 0.02)) {
      const now = sceneFor(run, t);
      const drawn = drawnFor(run, t);
      assert.ok(now.calls.every((call) => call.checked === 0 && call.swept === 0), `${run.label}: the check waits for its own steps`);
      now.calls.forEach((call, index) => {
        const y = rowOf(index);
        const token = tokensIn(drawn).filter((rect) => near(rect.y, y + 6));
        const outcome = drawn.texts.find((entry) => near(entry.x, SHIPPED_X) && near(entry.y, y + 15));
        if (token.length) {
          assert.equal(token.length, 1);
          assert.ok(token[0].x >= endOf(boxesOf(call, 0)) + 8 - 1e-9 && token[0].x <= SHIPPED_X - 4 - TOKEN + 1e-9, `${run.label}, call ${index + 1}: on its way from the call to the tool`);
          assert.equal(outcome, undefined, `${run.label}, call ${index + 1}: the outcome waits for the token, at ${t.toFixed(2)}`);
          places[index].add(token[0].x.toFixed(1));
          left[index] = Math.min(left[index], t);
        }
        if (outcome) assert.equal(outcome.text, said(run.stored.calls[index].shipped), `${run.label}, call ${index + 1}: what shipped did, in Python's words`);
      });
    }
    places.forEach((seen, index) => assert.ok(seen.size >= 8, `${run.label}, call ${index + 1}: the token is seen on its way, at ${seen.size} places`));
    for (let index = 1; index < run.trace.calls.length; index += 1) assert.ok(left[index] > left[index - 1], `${run.label}: one call after another`);
    // At the end of the step every outcome stands: in red a crash, in amber a refund issued on a call with a problem,
    // with the line that says it never should have run, and the refund of the call without problems in plain ink.
    const shipped = beatIn(run, 'shipped');
    const done = drawnFor(run, shipped.start + shipped.duration - 0.01);
    run.stored.calls.forEach((call, index) => {
      const y = rowOf(index);
      const wrong = call.shipped.outcome === 'done' && call.checked.problems.length > 0;
      const color = call.shipped.outcome === 'crashed' ? TONE.red : (wrong ? TONE.amber : TONE.ink);
      assert.equal(done.texts.filter((entry) => entry.text === said(call.shipped) && near(entry.x, SHIPPED_X) && near(entry.y, y + 15) && entry.color === color && entry.alpha === 1).length, 1, `${run.label}, call ${index + 1}`);
      assert.equal(done.texts.filter((entry) => entry.text === 'ran, and never should have' && near(entry.y, y + 36)).length, wrong ? 1 : 0, `${run.label}, call ${index + 1}: ran and never should have`);
    });
  }
});

test('each further input: the check sweeps along each call, outlining a box in green, or in red with a few words underneath, only once it has passed it', () => {
  for (const run of alternates) {
    const seen = run.trace.calls.map(() => []);
    const firstSwept = run.trace.calls.map(() => null);
    for (const kind of CHECKS) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const now = sceneFor(run, t);
        const drawn = drawnFor(run, t);
        assert.ok(run.trace.calls.reduce((sum, call, index) => sum + sweepLines(drawn, index).length, 0) <= 1, `${run.label}: one call is checked at a time`);
        now.calls.forEach((call, index) => {
          const y = rowOf(index);
          const boxes = boxesOf(call, call.room);
          const [start, stop] = sweepOf(boxes);
          const line = sweepLines(drawn, index);
          let reach = -Infinity;
          if (line.length) {
            reach = line[0].x + 1;
            assert.ok(reach >= start - 1e-9 && reach <= stop + 1e-9, `${run.label}, call ${index + 1}: the sweep keeps to the arguments`);
            if (seen[index].length) assert.ok(reach >= seen[index][seen[index].length - 1] - 1e-9, `${run.label}, call ${index + 1}: the sweep only goes on`);
            seen[index].push(reach);
            if (firstSwept[index] === null) firstSwept[index] = [kind, t];
          } else if (seen[index].length) reach = Infinity;            // the sweep has passed every box
          for (const box of boxes) {
            const right = box.x + box.width;
            if (Math.abs(reach - right) < 1e-6) continue;
            const passed = reach > right;
            // Before the room is made, the first box given stands where a missing one will: a missing box is the red one there.
            const outline = drawn.strokes.find((rect) => near(rect.x, box.x + 0.5) && near(rect.y, y + 0.5) && (!box.missing || rect.color === COLOR.red));
            const words = drawn.texts.find((entry) => entry.text === box.chip.tag && near(entry.x, box.x + 2) && entry.y > y + CHIP_H && entry.y < y + ROW_H);
            if (box.missing) assert.equal(Boolean(outline), passed, `${run.label}, call ${index + 1}: the missing ${box.chip.name} appears as the sweep passes its place, at ${t.toFixed(2)}`);
            if (outline) assert.equal(outline.color, passed ? (box.chip.tag ? COLOR.red : COLOR.green) : COLOR.line, `${run.label}, call ${index + 1}: ${box.chip.name} at ${t.toFixed(2)}`);
            if (words) assert.ok(passed && words.y > y + 36 - DROP - 1e-9 && words.y <= y + 36 + 1e-9, `${run.label}, call ${index + 1}: the words for ${box.chip.name} drop out under it once it is passed`);
            if (passed && box.chip.tag && call.checked === 1) assert.ok(words && near(words.y, y + 36) && words.alpha === 1, `${run.label}, call ${index + 1}: once the verdict is written, the words under ${box.chip.name} rest in place`);
          }
          const verdict = drawn.texts.find((entry) => near(entry.x, CHECKED_X) && near(entry.y, y + 15));
          if (verdict) assert.ok(reach === Infinity && verdict.text === (run.stored.calls[index].checked.status === 'done' ? 'runs' : `rejected: ${run.stored.calls[index].checked.problems.length}`), `${run.label}, call ${index + 1}: the verdict follows the sweep`);
        });
      }
    }
    seen.forEach((reaches, index) => assert.ok(new Set(reaches.map((x) => x.toFixed(1))).size >= 8, `${run.label}, call ${index + 1}: the sweep is seen on its way`));
    // Each call is swept in the step of its count of problems, and the calls of a step one after another.
    const stepOf = (call) => ['valid', 'single', 'several'][Math.min(call.checked.problems.length, 2)];
    assert.deepEqual(firstSwept.map((first) => first && first[0]), run.stored.calls.map(stepOf), `${run.label}: the step that sweeps each call`);
    firstSwept.forEach((first, index) => firstSwept.slice(index + 1).forEach((later) => later[0] === first[0] && assert.ok(later[1] > first[1] + 0.5, `${run.label}: the calls of the ${first[0]} step are swept one after another`)));
    const end = drawnFor(run, run.timeline.duration);
    assert.deepEqual(run.trace.calls.map((call, index) => end.strokes.filter((rect) => rect.color === COLOR.red && near(rect.y, rowOf(index) + 0.5)).length),
      run.stored.calls.map((call) => new Set(call.checked.problems.map((problem) => nameAndTag(problem)[0])).size), `${run.label}: a red box for every argument with a problem`);
  }
});

test('each further input: where an argument is missing, the boxes after its place first move apart to make room for it, before the check reaches its call', () => {
  const where = alternates.map((run) => {
    const index = run.trace.calls.findIndex((call) => call.checked.problems.some((problem) => problem.startsWith('missing')));
    return [index, run.trace.calls[index].checked.problems.length === 1 ? 'single' : 'several'];
  });
  assert.deepEqual(where, [[3, 'single'], [4, 'several']], 'the missing amount is found among the calls with one problem, the missing reason in the call with several');
  alternates.forEach((run, which) => {
    const [index, kind] = where[which];
    const call = finalOf(run).calls[index];
    const [before, after] = [boxesOf(call, 0), boxesOf(call, 1)].map((boxes) => boxes.filter((box) => !box.missing).map((box) => box.x));
    const gap = boxesOf(call, 1).filter((box) => box.missing).reduce((sum, box) => sum + box.width + 8, 0);
    const moved = after.map((x, place) => x - before[place]);
    assert.ok(gap > 40 && moved.every((shift) => near(shift, 0) || near(shift, gap)), `${run.label}: room for the box of the missing argument, and only the boxes after it move`);
    const first = moved.findIndex((shift) => shift > 40);
    assert.equal(first, [1, 2][which], `${run.label}: the box after the missing one`);
    const xs = [];
    for (const t of CHECKS.flatMap((name) => momentsOf(run.timeline, name, name === kind ? 0.02 : 0.1))) {
      const drawn = drawnFor(run, t);
      const fills = drawn.rects.filter((rect) => rect.color === COLOR.cell && near(rect.y, rowOf(index)) && rect.h === CHIP_H).map((rect) => rect.x);
      assert.equal(fills.length, before.length, `${run.label}: no box is filled for the missing argument`);
      fills.forEach((x, place) => assert.ok(x >= before[place] - 1e-9 && x <= after[place] + 1e-9, `${run.label}: the boxes move only toward their places, at ${t.toFixed(2)}`));
      if (xs.length) assert.ok(fills[first] >= xs[xs.length - 1] - 1e-9, `${run.label}: only to the right`);
      if (sweepLines(drawn, index).length) assert.ok(fills.every((x, place) => near(x, after[place])), `${run.label}: the room is made before the sweep starts`);
      if (t < beatIn(run, kind).start) assert.ok(near(fills[first], before[first]), `${run.label}: the boxes wait for the step that checks the call`);
      xs.push(fills[first]);
    }
    assert.ok(new Set(xs.map((x) => x.toFixed(1))).size >= 6, `${run.label}: the boxes are seen moving apart`);
    assert.ok(near(xs[xs.length - 1], after[first]), `${run.label}: and rest in their places`);
  });
});

test('each further input: checked first, only the call without problems travels on to the tool, and "runs" is written where it lands', () => {
  alternates.forEach((run, which) => {
    const index = run.stored.calls.findIndex((call) => call.checked.status === 'done');
    assert.equal(index, [2, 1][which], run.label);
    const places = new Set();
    for (const kind of CHECKS) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const drawn = drawnFor(run, t);
        for (const token of tokensIn(drawn)) {
          assert.ok(near(token.y, rowOf(index) + 19), `${run.label}: only the call that passes the check is sent on`);
          assert.equal(sweepLines(drawn, index).length, 0, `${run.label}: once its check is done`);
          assert.ok(token.x >= endOf(boxesOf(sceneFor(run, t).calls[index])) + 8 - 1e-9 && token.x <= CHECKED_X - 4 - TOKEN + 1e-9, `${run.label}: on its way to the tool`);
          assert.ok(!drawn.texts.some((entry) => entry.text === 'runs'), `${run.label}: "runs" waits for it`);
          places.add(token.x.toFixed(1));
        }
      }
    }
    assert.ok(places.size >= 8, `${run.label}: the call is seen on its way, at ${places.size} places`);
    const end = drawnFor(run, run.timeline.duration);
    assert.deepEqual(end.texts.filter((entry) => entry.text === 'runs').map((entry) => [entry.x, entry.y, entry.color]), [[CHECKED_X, rowOf(index) + 15, COLOR.green]], run.label);
  });
});

test('each further input: the lines at the bottom drop into place under its last call, each in its own step', () => {
  assert.deepEqual(alternates.map((run) => ROW_Y + run.trace.calls.length * ROW_H + 8), [302, 356]);
  for (const run of alternates) {
    const baseY = ROW_Y + run.trace.calls.length * ROW_H + 8;
    for (const [kind, start, y] of [['totals', 'what shipped:', baseY], ['totals', 'checked first:', baseY + 18], ['practice', 'practice:', baseY + 36]]) {
      const heights = [];
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const line = drawnFor(run, t).texts.find((entry) => entry.text.startsWith(start));
        if (line) { assert.ok(line.y <= y + 1e-9 && line.y >= y - DROP - 1e-9, `${run.label}: ${start} drops from just above its place`); heights.push(line.y); }
      }
      heights.forEach((height, index) => index === 0 || assert.ok(height >= heights[index - 1] - 1e-9, `${run.label}: ${start} only goes down`));
      assert.ok(new Set(heights.map((height) => height.toFixed(2))).size >= 5 && near(heights[heights.length - 1], y), `${run.label}: ${start} is seen dropping, and rests in its place`);
      const earlier = run.timeline.beats.filter((beat) => beat.start < beatIn(run, kind).start);
      for (const beat of earlier) assert.ok(!drawnFor(run, beat.start + beat.duration - 0.01).texts.some((entry) => entry.text.startsWith(start)), `${run.label}: ${start} waits for its step`);
    }
  }
});

test('each further input: the final scene holds every call with its two outcomes, the totals, and the practice line, each text in its place', () => {
  alternates.forEach((run, which) => {
    const end = finalOf(run);
    assert.equal(end.finished, true);
    assert.ok(end.calls.every((call) => call.shown && call.checked === 1 && call.shipped.alpha === 1), run.label);
    assert.deepEqual([end.totalsAlpha, end.practice], [1, 1]);
    assert.deepEqual(end.totals, [{ right: 1, crashed: 2, ranWrongly: 1, rejected: 3, problems: 4 }, { right: 1, crashed: 1, ranWrongly: 3, rejected: 4, problems: 7 }][which], run.label);
    assert.deepEqual([end.practiceTrace.first.length, end.practiceTrace.fourth.length], [[0, 1], [0, 3]][which], run.label);
    assert.deepEqual(restingTexts(run), RESTING[which + 1], run.label);
  });
});
