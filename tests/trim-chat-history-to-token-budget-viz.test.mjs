// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, countTokens, trimHistory, trimHistoryFromUserTurn, preview, W, H } from '../scenarios/trim-chat-history-to-token-budget/visuals/historyModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/trim-chat-history-to-token-budget/python/fixtures/conversation.json');
const expected = read('../scenarios/trim-chat-history-to-token-budget/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const steps = timeline.beats.filter((beat) => beat.kind === 'step');
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const states = (at) => at.rows.map((row) => row.state);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(countTokens(data.system.content), 13);
  assert.equal(countTokens('one  two\tthree\nfour'), 4);
  assert.equal(countTokens(''), 0);
  const { messages, used } = trimHistory(data.system, data.history, 85);
  assert.equal(used, 76);
  assert.deepEqual(messages, [data.system, ...data.history.slice(2)]);
  assert.equal(trimHistory(data.system, data.history, 22).messages.length, 2);
  assert.equal(trimHistory(data.system, data.history, 103).messages.length, 8);
  assert.throws(() => trimHistory(data.system, [], 85), /at least one message/);
  assert.throws(() => trimHistory(data.system, data.history, 21), /need 22 tokens, budget is 21/);
  const practice = trimHistoryFromUserTurn(data.system, data.history, 70);
  assert.equal(practice.used, 49);
  assert.deepEqual(practice.messages, [data.system, ...data.history.slice(4)]);
  assert.deepEqual(trimHistoryFromUserTurn(data.system, data.history, 85), trimHistory(data.system, data.history, 85), 'nothing changes when the kept turns begin with a user turn');
  assert.equal(data.history.length, 7, 'the input list is not reordered or shortened');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of steps) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per turn');
  assert.deepEqual(steps.map((beat) => [beat.index, beat.keep]), [[6, true], [5, true], [4, true], [3, true], [2, true], [1, false]]);
  assert.deepEqual(kinds.filter((kind) => kind !== 'step'), ['intro', 'system', 'gap', 'order', 'shipped', 'practice-intro', 'practice']);
});

test('captions state the measured token counts, sums, and what shipped', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['A system message and 7 turns, oldest at the top: 103 tokens in all, and a budget of 85',
    'What shipped kept the first turns that fit, turns 1 to 5, and never sent turn 7',
    'charged first: 13 of 85 tokens',
    'Turn 7 (user, 9 tokens): 13 + 9 = 22, at most 85. Keep it.',
    'Turn 6 (assistant, 17 tokens): 22 + 17 = 39, at most 85. Keep it.',
    'Turn 3 (user, 12 tokens): 64 + 12 = 76, at most 85. Keep it.',
    'Turn 2 (assistant, 20 tokens): 76 + 20 = 96, over 85. Stop: break ends the walk here.',
    'Turn 1 costs 7 tokens and 9 are left, so it would still fit. It stays out: taking it would skip turn 2',
    'kept.reverse() puts the 5 kept turns back in oldest-first order. Sent: the system message, then turns 3 to 7, 76 of 85 tokens',
    'What shipped walked from the top: turns 1 to 5, 77 tokens',
    'at a budget of 70 the walk keeps turns 4 to 7, 64 tokens, and the oldest of them is an assistant reply whose question was cut',
    'pop turn 4 from the front and give back its 15 tokens. Sent: the system message, then turns 5 to 7, 49 tokens, beginning with a user turn']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('each step beat weighs its turn only after the cursor arrives, and the running total follows the trace', () => {
  steps.forEach((beat, order) => {
    const record = expected.steps[order];
    assert.equal(beat.index, record.index);
    const early = scene(beat.start + 0.1);
    assert.equal(early.rows[beat.index + 1].state, 'waiting', `turn ${beat.index + 1} is not judged before the cursor reaches it`);
    assert.equal(early.used, record.before);
    const arrived = scene(beat.start + 0.85);
    assert.ok(Math.abs(arrived.cursor.row - (beat.index + 1)) < 1e-9, 'the cursor has reached the turn');
    const end = scene(beat.start + beat.duration - 0.01);
    assert.equal(end.rows[beat.index + 1].state, record.keep ? 'kept' : 'stop');
    assert.equal(end.used, record.keep ? record.total : record.before, 'a turn that does not fit adds nothing');
    if (!record.keep) {
      assert.deepEqual(end.overflow && [end.overflow.key, end.overflow.tokens, end.overflow.bottom], [record.index, record.cost, record.before]);
      assert.ok(end.overflow.bottom + end.overflow.tokens > end.budget, 'the block that does not fit crosses the budget line');
    }
  });
});

test('the story after the walk: the gap, the reorder, what shipped, and the practice variation', () => {
  const gap = scene(timeline.beats[kinds.indexOf('gap')].start + 1);
  assert.deepEqual(gap.wouldFit, [0]);
  assert.deepEqual(states(gap), ['system', 'waiting', 'stop', 'kept', 'kept', 'kept', 'kept', 'kept']);
  const orderBeat = timeline.beats[kinds.indexOf('order')];
  const walked = scene(orderBeat.start + 0.05).blocks.map((block) => block.key);
  assert.deepEqual(walked, ['system', 6, 5, 4, 3, 2], 'during the walk the meter stacks turns in the order they were kept');
  const sent = scene(orderBeat.start + orderBeat.duration - 0.01);
  assert.deepEqual(sent.blocks.map((block) => block.key), ['system', 2, 3, 4, 5, 6], 'kept.reverse() restores oldest first');
  assert.deepEqual(sent.blocks.map((block) => block.bottom), [0, 13, 25, 40, 50, 67]);
  assert.deepEqual(states(sent), ['system', 'dropped', 'dropped', 'kept', 'kept', 'kept', 'kept', 'kept']);
  const shipped = scene(timeline.beats[kinds.indexOf('shipped')].start + 1.5);
  assert.deepEqual([shipped.shipped.kept, shipped.shipped.used, shipped.shipped.alpha], [[0, 1, 2, 3, 4], 77, 1]);
  const before = scene(timeline.beats[kinds.indexOf('practice-intro')].start + 2.4);
  assert.deepEqual(states(before), ['system', 'dropped', 'dropped', 'dropped', 'kept', 'kept', 'kept', 'kept']);
  assert.deepEqual([before.used, before.budget], [64, 70]);
  const end = scene(timeline.duration);
  assert.deepEqual(states(end), ['system', 'dropped', 'dropped', 'dropped', 'removed', 'kept', 'kept', 'kept']);
  assert.deepEqual([end.used, end.budget, end.finished], [49, 70, true]);
  assert.deepEqual(end.blocks.map((block) => [block.key, block.bottom]), [['system', 0], [4, 13], [5, 23], [6, 40]]);
});

test('every sampled moment is consistent: eight rows, the meter never over the budget line, kept turns only accumulate during the walk', () => {
  const orderStart = timeline.beats[kinds.indexOf('order')].start;
  let kept = 0;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 8);
    assert.deepEqual(at.rows.map((row) => row.tokens), [13, 7, 20, 12, 15, 10, 17, 9]);
    for (const row of at.rows) assert.ok(['waiting', 'system', 'kept', 'stop', 'dropped', 'removed'].includes(row.state), row.state);
    assert.ok(at.used <= at.budget + 1e-9, `used ${at.used} over the budget ${at.budget} at ${t}`);
    assert.equal(at.used, at.blocks.filter((block) => block.alpha >= 0.5).reduce((sum, block) => sum + block.tokens, 0));
    for (const block of at.blocks) assert.ok(block.alpha > 0 && block.alpha <= 1 && block.bottom >= 0 && block.bottom + block.tokens <= 104, `block ${block.key} at ${t}`);
    if (at.cursor) assert.ok(at.cursor.row >= 0 && at.cursor.row <= 7);
    if (t < orderStart) {
      const count = at.rows.filter((row) => row.state === 'kept').length;
      assert.ok(count >= kept, `a kept turn vanished at ${t}`);
      kept = count;
    }
    assert.equal(at.rows[7].state === 'kept' || at.beat === 'intro' || at.beat === 'system' || (at.beat === 'step' && at.beatIndex === 2), true, `the newest turn is kept from its step on (${t})`);
  }
});

test('previews cut at a word boundary and drawScene runs against a bare 2D context', () => {
  assert.equal(preview('short text'), 'short text');
  assert.equal(preview(data.history[6].content), 'Which of my jobs still use the old key?');
  const cut = preview(data.history[1].content);
  assert.ok(cut.endsWith('...') && cut.length <= 43 && data.history[1].content.startsWith(cut.slice(0, -3)));
  assert.ok(!cut.slice(0, -3).endsWith(' '));
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.5, 4, 6, 8.5, 11, 13.5, 16, 18.5, 20.5, 23, 25.5, 28.5, 31, timeline.duration]) drawScene(ctx, scene(t));
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), needed);
});
