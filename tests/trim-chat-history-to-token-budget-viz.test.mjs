// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, countTokens, trimHistory, trimHistoryFromUserTurn, preview, W, H,
  COLOR, ROW_Y, ROW_H, LABEL_X, METER_X, METER_W, METER_Y0, METER_Y1, METER_TOP } from '../scenarios/trim-chat-history-to-token-budget/visuals/historyModel.js';
import { motionRecorder, near } from './helpers/lesson-motion.mjs';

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

// ------------------------------------------------------------------ further inputs
// After each rest the figure trims two further conversations, each traced by the Python solution in
// alternate-traces.json: a billing question at a budget of 72, where nothing that was dropped would still fit and what
// shipped spends more of the budget, then an export job at 54, where turn 2 would still fit and what shipped spends
// less. Each must replay its stored trace; its captions must state its own counts, sums, stop, gap, spend and practice;
// its rows, cursor, blocks, budget line and outlines must move as the lesson's do, at its own places; and every text
// must stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/trim-chat-history-to-token-budget/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/trim-chat-history-to-token-budget/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  drawScene(out.ctx, sceneFor(run, seconds));
  return out;
};
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const stepBeatsOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'step');
const statesOf = (at) => at.rows.map((row) => row.state);
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t <= beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const rising = (values, what) => values.forEach((value, k) => k === 0 || assert.ok(value >= values[k - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const meterAt = (tokens) => METER_Y1 - (Math.max(0, Math.min(METER_TOP, tokens)) / METER_TOP) * (METER_Y1 - METER_Y0);
const rowAt = (row) => ROW_Y + row * ROW_H;
const turnsOf = (indexes) => (indexes.length === 1 ? `turn ${indexes[0] + 1}` : `turns ${indexes[0] + 1} ${indexes.length === 2 ? 'and' : 'to'} ${indexes[indexes.length - 1] + 1}`);
// Where each block of a stack stands: the system message at the bottom, then the given turns upward in order.
const stackOf = (run, keys) => {
  const bottoms = new Map();
  let bottom = 0;
  for (const key of keys) { bottoms.set(key, bottom); bottom += key === 'system' ? run.trace.systemTokens : run.trace.costs[key]; }
  return bottoms;
};
// A conversation read again from its text alone, without the model: tokens as whitespace-separated words, the walk
// from the newest turn back, what shipped from the oldest, and the practice at its tighter budget.
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const readConversation = (input) => {
  const sys = words(input.system.content);
  const costs = input.history.map((message) => words(message.content));
  const n = costs.length;
  const walk = (budget) => {
    let used = sys;
    const kept = [];
    const sums = [];
    for (let index = n - 1; index >= 0; index -= 1) {
      const keep = used + costs[index] <= budget;
      sums.push({ index, before: used, total: used + costs[index], keep });
      if (!keep) break;
      kept.unshift(index);
      used += costs[index];
    }
    return { kept, used, sums };
  };
  const main = walk(input.budget);
  let shippedUsed = sys;
  const shippedKept = [];
  for (let index = 0; index < n && shippedUsed + costs[index] <= input.budget; index += 1) { shippedKept.push(index); shippedUsed += costs[index]; }
  const stop = main.sums[main.sums.length - 1].index;
  const fit = costs.map((cost, index) => index).filter((index) => index < main.kept[0] && costs[index] <= input.budget - main.used);
  const before = walk(input.practiceBudget);
  const after = [...before.kept];
  let afterUsed = before.used;
  while (after.length > 1 && input.history[after[0]].role === 'assistant') afterUsed -= costs[after.shift()];
  return { sys, costs, n, total: sys + costs.reduce((sum, cost) => sum + cost, 0), main, stop, fit, shippedKept, shippedUsed, before, after, afterUsed };
};
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["A system message and 7 turns, oldest at the top: 103 tokens in all, and a budget of 85. Something has to go.", "What shipped kept the first turns that fit, turns 1 to 5, and never sent turn 7: the question being asked."],
    ["The system message is always sent, so it is charged first: 13 of 85 tokens.", null],
    ["Turn 7 (user, 9 tokens): 13 + 9 = 22, at most 85. Keep it.", null],
    ["Turn 6 (assistant, 17 tokens): 22 + 17 = 39, at most 85. Keep it.", null],
    ["Turn 5 (user, 10 tokens): 39 + 10 = 49, at most 85. Keep it.", null],
    ["Turn 4 (assistant, 15 tokens): 49 + 15 = 64, at most 85. Keep it.", null],
    ["Turn 3 (user, 12 tokens): 64 + 12 = 76, at most 85. Keep it.", null],
    ["Turn 2 (assistant, 20 tokens): 76 + 20 = 96, over 85. Stop: break ends the walk here.", null],
    ["Turn 1 costs 7 tokens and 9 are left, so it would still fit. It stays out: taking it would skip turn 2 and leave a hole in the conversation.", null],
    ["kept.reverse() puts the 5 kept turns back in oldest-first order. Sent: the system message, then turns 3 to 7, 76 of 85 tokens.", null],
    ["What shipped walked from the top: turns 1 to 5, 77 tokens. Nearly the same spend, and turn 7, the question being asked, was not sent.", null],
    ["Practice variation: at a budget of 70 the walk keeps turns 4 to 7, 64 tokens, and the oldest of them is an assistant reply whose question was cut.", null],
    ["Drop it: pop turn 4 from the front and give back its 15 tokens. Sent: the system message, then turns 5 to 7, 49 tokens, beginning with a user turn.", null]],
  [
    ["A system message and 7 turns, oldest at the top: 96 tokens in all, and a budget of 72. Something has to go.", "What shipped kept the first turns that fit, turns 1 to 5, and never sent turn 7: the question being asked."],
    ["The system message is always sent, so it is charged first: 13 of 72 tokens.", null],
    ["Turn 7 (user, 8 tokens): 13 + 8 = 21, at most 72. Keep it.", null],
    ["Turn 6 (assistant, 16 tokens): 21 + 16 = 37, at most 72. Keep it.", null],
    ["Turn 5 (user, 5 tokens): 37 + 5 = 42, at most 72. Keep it.", null],
    ["Turn 4 (assistant, 17 tokens): 42 + 17 = 59, at most 72. Keep it.", null],
    ["Turn 3 (user, 8 tokens): 59 + 8 = 67, at most 72. Keep it.", null],
    ["Turn 2 (assistant, 23 tokens): 67 + 23 = 90, over 72. Stop: break ends the walk here.", null],
    ["Everything older than turn 2 stays out: the history sent is one unbroken run ending at the newest turn.", null],
    ["kept.reverse() puts the 5 kept turns back in oldest-first order. Sent: the system message, then turns 3 to 7, 67 of 72 tokens.", null],
    ["What shipped walked from the top: turns 1 to 5, 72 tokens. More of the budget spent, and turn 7, the question being asked, was not sent.", null],
    ["Practice variation: at a budget of 64 the walk keeps turns 4 to 7, 59 tokens, and the oldest of them is an assistant reply whose question was cut.", null],
    ["Drop it: pop turn 4 from the front and give back its 17 tokens. Sent: the system message, then turns 5 to 7, 42 tokens, beginning with a user turn.", null]],
  [
    ["A system message and 7 turns, oldest at the top: 88 tokens in all, and a budget of 54. Something has to go.", "What shipped kept the first turns that fit, turns 1 and 2, and never sent turn 7: the question being asked."],
    ["The system message is always sent, so it is charged first: 13 of 54 tokens.", null],
    ["Turn 7 (user, 7 tokens): 13 + 7 = 20, at most 54. Keep it.", null],
    ["Turn 6 (assistant, 11 tokens): 20 + 11 = 31, at most 54. Keep it.", null],
    ["Turn 5 (user, 9 tokens): 31 + 9 = 40, at most 54. Keep it.", null],
    ["Turn 4 (assistant, 6 tokens): 40 + 6 = 46, at most 54. Keep it.", null],
    ["Turn 3 (user, 22 tokens): 46 + 22 = 68, over 54. Stop: break ends the walk here.", null],
    ["Turn 2 costs 6 tokens and 8 are left, so it would still fit. It stays out: taking it would skip turn 3 and leave a hole in the conversation.", null],
    ["kept.reverse() puts the 4 kept turns back in oldest-first order. Sent: the system message, then turns 4 to 7, 46 of 54 tokens.", null],
    ["What shipped walked from the top: turns 1 and 2, 33 tokens. Less of the budget spent, and turn 7, the question being asked, was not sent.", null],
    ["Practice variation: at a budget of 39 the walk keeps turns 6 and 7, 31 tokens, and the oldest of them is an assistant reply whose question was cut.", null],
    ["Drop it: pop turn 6 from the front and give back its 11 tokens. Sent: the system message, then turn 7, 20 tokens, beginning with a user turn.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["A system message and 7 turns, oldest at the top: 103 tokens in all, and a budget of 85. Something has to go.", "What shipped kept the first turns that fit, turns 1 to 5, and never sent turn 7: the question being asked."],
    ["The system message is always sent, so it is charged first: 13 of 85 tokens.", null],
    ["Turn 7 (user, 9 tokens): 13 + 9 = 22, at most 85. Keep it.", null],
    ["Turn 6 (assistant, 17 tokens): 22 + 17 = 39, at most 85. Keep it.", null],
    ["Turn 5 (user, 10 tokens): 39 + 10 = 49, at most 85. Keep it.", null],
    ["Turn 4 (assistant, 15 tokens): 49 + 15 = 64, at most 85. Keep it.", null],
    ["Turn 3 (user, 12 tokens): 64 + 12 = 76, at most 85. Keep it.", null],
    ["Turn 2 (assistant, 20 tokens): 76 + 20 = 96, over 85. Stop: break ends the walk here.", null],
    ["Turn 1 costs 7 tokens and 9 are left, so it would still fit. It stays out: taking it would skip turn 2 and leave a hole in the conversation.", null],
    ["kept.reverse() puts the 5 kept turns back in oldest-first order. Sent: the system message, then turns 3 to 7, 76 of 85 tokens.", null],
    ["What shipped walked from the top: turns 1 to 5, 77 tokens. Nearly the same spend, and turn 7, the question being asked, was not sent.", null],
    ["Practice variation: at a budget of 70 the walk keeps turns 4 to 7, 64 tokens, and the oldest of them is an assistant reply whose question was cut.", null],
    ["Drop it: pop turn 4 from the front and give back its 15 tokens. Sent: the system message, then turns 5 to 7, 49 tokens, beginning with a user turn.", null]];

test('the further inputs replay what the Python solution does, and their captions state their own counts, sums, stop, gap, spend and practice', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions are word for word as published');
  for (const run of runs) {
    const r = readConversation(run.data);
    const budget = run.data.budget;
    const caption = (kind) => beatIn(run, kind).caption;
    assert.ok(r.total > budget, `${run.label}: something has to go`);
    assert.equal(caption('intro'), `A system message and ${r.n} turns, oldest at the top: ${r.total} tokens in all, and a budget of ${budget}. Something has to go.`);
    assert.equal(beatIn(run, 'intro').captionLate, `What shipped kept the first turns that fit, ${turnsOf(r.shippedKept)}, and never sent turn ${r.n}: the question being asked.`);
    assert.equal(run.data.history[r.n - 1].role, 'user', `${run.label}: the newest turn is a question`);
    assert.equal(caption('system'), `The system message is always sent, so it is charged first: ${r.sys} of ${budget} tokens.`);
    assert.equal(stepBeatsOf(run).length, r.main.sums.length, `${run.label}: one step per turn weighed`);
    stepBeatsOf(run).forEach((beat, k) => {
      const sum = r.main.sums[k];
      const head = `Turn ${sum.index + 1} (${run.data.history[sum.index].role}, ${r.costs[sum.index]} tokens): ${sum.before} + ${r.costs[sum.index]} = ${sum.total}`;
      assert.equal(beat.caption, sum.keep ? `${head}, at most ${budget}. Keep it.` : `${head}, over ${budget}. Stop: break ends the walk here.`);
    });
    const remaining = budget - r.main.used;
    assert.equal(caption('gap'), r.fit.length
      ? `Turn ${r.fit[0] + 1} costs ${r.costs[r.fit[0]]} tokens and ${remaining} are left, so it would still fit. It stays out: taking it would skip turn ${r.stop + 1} and leave a hole in the conversation.`
      : `Everything older than turn ${r.stop + 1} stays out: the history sent is one unbroken run ending at the newest turn.`);
    assert.equal(caption('order'), `kept.reverse() puts the ${r.main.kept.length} kept turns back in oldest-first order. Sent: the system message, then ${turnsOf(r.main.kept)}, ${r.main.used} of ${budget} tokens.`);
    const difference = r.shippedUsed - r.main.used;
    const spend = Math.abs(difference) <= 2 ? 'Nearly the same spend' : (difference > 0 ? 'More of the budget spent' : 'Less of the budget spent');
    assert.equal(caption('shipped'), `What shipped walked from the top: ${turnsOf(r.shippedKept)}, ${r.shippedUsed} tokens. ${spend}, and turn ${r.n}, the question being asked, was not sent.`);
    assert.equal(run.data.history[r.before.kept[0]].role, 'assistant', `${run.label}: at the practice budget an assistant reply comes first`);
    assert.equal(caption('practice-intro'), `Practice variation: at a budget of ${run.data.practiceBudget} the walk keeps ${turnsOf(r.before.kept)}, ${r.before.used} tokens, and the oldest of them is an assistant reply whose question was cut.`);
    const removed = r.before.kept.filter((index) => !r.after.includes(index));
    assert.equal(removed.length, 1, `${run.label}: one reply dropped`);
    assert.equal(caption('practice'), `Drop it: pop turn ${removed[0] + 1} from the front and give back its ${r.costs[removed[0]]} tokens. Sent: the system message, then ${turnsOf(r.after)}, ${r.afterUsed} tokens, beginning with a ${run.data.history[r.after[0]].role} turn.`);
  }
  // What the further conversations show that the lesson's own cannot: nothing dropped that would still fit, then a turn
  // other than the oldest that would; what shipped spending more of the budget than the trim, then less.
  assert.deepEqual(runs.map((run) => run.trace.wouldStillFit), [[0], [], [1]]);
  assert.deepEqual(runs.map((run) => /^What shipped walked from the top: [^.]+\. ([A-Z][a-z ]+), and turn/.exec(beatIn(run, 'shipped').caption)[1]),
    ['Nearly the same spend', 'More of the budget spent', 'Less of the budget spent']);
  assert.ok(beatIn(alternates[0], 'gap').caption.startsWith('Everything older than turn 2 stays out'));
});

test('each further input: the captions refuse what they cannot state truthfully, and the canvas what it has no room for', () => {
  const [billing, exportJob] = alternates;
  const broken = (run, change) => { const copy = structuredClone(run.trace); change(copy); return () => buildTimeline(copy); };
  assert.throws(broken(billing, (copy) => { copy.budget = copy.total; }), /fits its budget of 96: nothing has to go/);
  assert.throws(broken(billing, (copy) => { copy.roles[6] = 'assistant'; }), /the newest turn must be the question being asked/);
  assert.throws(broken(billing, (copy) => { copy.costs.push(4); copy.roles.push('user'); }), /8 turns; the canvas has rows for seven/);
  assert.throws(broken(exportJob, (copy) => { copy.costs[2] = 26; }), /turn 3 costs 26 tokens; a row's bar and count have room for 25/);
  assert.throws(broken(billing, (copy) => { copy.kept = [6]; }), /in the plural/);
  assert.throws(broken(exportJob, (copy) => { copy.shipped.kept = [0]; }), /in the plural/);
  assert.throws(broken(exportJob, (copy) => { copy.wouldStillFit = [0, 1]; }), /turns 1 and 2 would still fit; the gap caption names one/);
  assert.throws(broken(billing, (copy) => { copy.steps[copy.steps.length - 1].total = 105; }), /reaches 105 tokens, over the meter's top of 104/);
  assert.throws(broken(exportJob, (copy) => { copy.remaining = 4; }), /4 tokens left under the budget/);
  assert.throws(broken(billing, (copy) => { copy.practice.before.firstRole = 'user'; }), /drops exactly one assistant reply/);
  assert.throws(broken(exportJob, (copy) => { copy.practice.removed = [4, 5]; }), /drops exactly one assistant reply/);
  // Halfway down from 54, a practice budget of 37 puts the line at 45.5, under the 46 tokens still counted; at 38 it
  // sits exactly on them, which the meter allows.
  assert.throws(broken(exportJob, (copy) => { copy.practice.budget = 37; }), /halfway from 54 to 37, passes below the 46 tokens used/);
  assert.doesNotThrow(broken(exportJob, (copy) => { copy.practice.budget = 38; }));
  for (const run of [lessonRun, ...alternates]) assert.doesNotThrow(() => buildTimeline(structuredClone(run.trace)), `${run.label} as it is`);
});

test('each further input: its timeline is a reading pace, and each step weighs its turn only after the cursor arrives', () => {
  for (const run of alternates) {
    const line = run.timeline;
    assert.ok(line.duration >= 25 && line.duration <= 45, `${run.label}: duration ${line.duration}`);
    for (let index = 1; index < line.markers.length; index += 1) assert.ok(line.markers[index] > line.markers[index - 1]);
    for (const beat of line.beats) assert.ok(beat.duration >= 1, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    assert.deepEqual(line.beats.map((beat) => beat.kind).filter((kind) => kind !== 'step'), ['intro', 'system', 'gap', 'order', 'shipped', 'practice-intro', 'practice']);
    assert.deepEqual(stepBeatsOf(run).map((beat) => [beat.index, beat.keep]), run.stored.steps.map((step) => [step.index, step.keep]));
    stepBeatsOf(run).forEach((beat, order) => {
      const record = run.stored.steps[order];
      assert.ok(beat.duration >= 2 && beat.duration <= 3, `${run.label}: a steady beat per turn`);
      const early = sceneFor(run, beat.start + 0.1);
      assert.equal(early.rows[beat.index + 1].state, 'waiting', `${run.label}: turn ${beat.index + 1} is not judged before the cursor reaches it`);
      assert.equal(early.used, record.before);
      assert.ok(near(sceneFor(run, beat.start + 0.85).cursor.row, beat.index + 1), `${run.label}: the cursor has reached turn ${beat.index + 1}`);
      const end = sceneFor(run, beat.start + beat.duration - 0.01);
      assert.equal(end.rows[beat.index + 1].state, record.keep ? 'kept' : 'stop');
      assert.equal(end.used, record.keep ? record.total : record.before, `${run.label}: a turn that does not fit adds nothing`);
      if (!record.keep) {
        assert.deepEqual([end.overflow.key, end.overflow.tokens, end.overflow.bottom], [record.index, record.cost, record.before]);
        assert.ok(end.overflow.bottom + end.overflow.tokens > end.budget && end.overflow.bottom < end.budget, `${run.label}: the block that does not fit crosses the budget line`);
      }
    });
  }
});

test('each further input: the story after the walk follows its own trace: the gap, the reorder, what shipped and the practice', () => {
  for (const run of alternates) {
    const t = run.trace;
    const stopIndex = t.steps[t.steps.length - 1].index;
    const gapAt = beatIn(run, 'gap').start + 1;
    const gap = sceneFor(run, gapAt);
    assert.deepEqual(gap.wouldFit, t.wouldStillFit);
    assert.deepEqual(statesOf(gap), ['system', ...t.costs.map((_, index) => (t.kept.includes(index) ? 'kept' : (index === stopIndex ? 'stop' : (t.wouldStillFit.includes(index) ? 'waiting' : 'dropped'))))]);
    const drawnGap = drawnFor(run, gapAt);
    assert.deepEqual(drawnGap.strokes.filter((item) => item.color === COLOR.amber).map((item) => item.y), t.wouldStillFit.map((index) => rowAt(index + 1) + 1), `${run.label}: an amber outline around each turn that would still fit, and no other`);
    assert.deepEqual(drawnGap.texts.filter((item) => item.text === 'would fit, and is not taken').map((item) => item.y), t.wouldStillFit.map((index) => rowAt(index + 1) + 32));
    assert.deepEqual(drawnGap.texts.filter((item) => item.text === 'does not fit: stop').map((item) => item.y), [rowAt(stopIndex + 1) + 32]);
    const orderBeat = beatIn(run, 'order');
    assert.deepEqual(sceneFor(run, orderBeat.start + 0.05).blocks.map((block) => block.key), ['system', ...[...t.kept].reverse()], `${run.label}: during the walk the meter stacks turns in the order they were kept`);
    const sent = sceneFor(run, orderBeat.start + orderBeat.duration - 0.01);
    const sentStack = stackOf(run, ['system', ...t.kept]);
    assert.deepEqual(sent.blocks.map((block) => [block.key, block.bottom]), [...sentStack], `${run.label}: kept.reverse() restores oldest first`);
    assert.deepEqual(statesOf(sent), ['system', ...t.costs.map((_, index) => (t.kept.includes(index) ? 'kept' : 'dropped'))]);
    const shipped = sceneFor(run, beatIn(run, 'shipped').start + 1.5);
    assert.deepEqual([shipped.shipped.kept, shipped.shipped.used, shipped.shipped.alpha], [t.shipped.kept, t.shipped.used, 1]);
    const before = sceneFor(run, beatIn(run, 'practice-intro').start + 2.4);
    assert.deepEqual(statesOf(before), ['system', ...t.costs.map((_, index) => (t.practice.before.kept.includes(index) ? 'kept' : 'dropped'))]);
    assert.deepEqual([before.used, before.budget], [t.practice.before.used, t.practice.budget]);
    const end = sceneFor(run, run.timeline.duration);
    assert.deepEqual(statesOf(end), ['system', ...t.costs.map((_, index) => (t.practice.after.kept.includes(index) ? 'kept' : (t.practice.removed.includes(index) ? 'removed' : 'dropped')))]);
    assert.deepEqual([end.used, end.budget, end.finished], [t.practice.after.used, t.practice.budget, true]);
    assert.deepEqual(end.blocks.map((block) => [block.key, block.bottom]), [...stackOf(run, ['system', ...t.practice.after.kept])]);
    assert.ok(drawnFor(run, run.timeline.duration).texts.some((item) => item.text === 'reply without its question: dropped' && near(item.y, rowAt(t.practice.removed[0] + 1) + 32)), `${run.label}: the dropped reply is marked`);
  }
});

test('each further input: every sampled moment is consistent: a row per message, the meter never over the budget line, kept turns only accumulate during the walk', () => {
  for (const run of alternates) {
    const n = run.trace.costs.length;
    const orderStart = beatIn(run, 'order').start;
    let kept = 0;
    const calls = new Set();
    const bare = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : () => { calls.add(String(key)); return undefined; }),
      set: () => true,
    });
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.deepEqual(at.rows.map((row) => row.tokens), [run.trace.systemTokens, ...run.trace.costs]);
      for (const row of at.rows) assert.ok(['waiting', 'system', 'kept', 'stop', 'dropped', 'removed'].includes(row.state), row.state);
      assert.ok(at.used <= at.budget + 1e-9, `${run.label}: used ${at.used} over the budget ${at.budget} at ${t}`);
      assert.equal(at.used, at.blocks.filter((block) => block.alpha >= 0.5).reduce((sum, block) => sum + block.tokens, 0));
      for (const block of at.blocks) assert.ok(block.alpha > 0 && block.alpha <= 1 && block.bottom >= 0 && block.bottom + block.tokens <= METER_TOP, `${run.label}: block ${block.key} at ${t}`);
      if (at.cursor) assert.ok(at.cursor.row >= 0 && at.cursor.row <= n);
      if (t < orderStart) {
        const count = at.rows.filter((row) => row.state === 'kept').length;
        assert.ok(count >= kept, `${run.label}: a kept turn vanished at ${t}`);
        kept = count;
      }
      drawScene(bare, at);
    }
    for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), `${run.label}: ${needed}`);
  }
});

test('each further input: its rows fade in one after another as the intro opens', () => {
  for (const run of alternates) {
    const labels = ['system', ...run.trace.roles.map((role, index) => `${index + 1} ${role}`)];
    const firsts = labels.map((label, position) => {
      const alphas = [];
      let first = null;
      for (const t of momentsIn(beatIn(run, 'intro'))) {
        const item = drawnFor(run, t).texts.find((each) => each.text === label && near(each.x, LABEL_X) && near(each.y, rowAt(position) + 17));
        if (item) { alphas.push(item.alpha); first ??= t; }
      }
      rising(alphas, `${run.label}: row ${label}`);
      assert.ok(distinct(alphas) >= 5 && alphas[0] < 0.2 && near(alphas[alphas.length - 1], 1), `${run.label}: row ${label} is seen fading in`);
      return first;
    });
    rising(firsts, `${run.label}: the rows fade in from the top`);
    assert.equal(new Set(firsts).size, labels.length);
  }
});

test('each further input: the cursor slides from row to row, the newest turn first, and rests on each turn as it is weighed', () => {
  for (const run of alternates) {
    stepBeatsOf(run).forEach((beat, order) => {
      const from = order === 0 ? 0 : stepBeatsOf(run)[order - 1].index + 1;
      const to = beat.index + 1;
      const ys = momentsIn(beat).map((t) => {
        const cursor = drawnFor(run, t).paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && near(item.box[2], LABEL_X - 8));
        return (cursor.box[1] + cursor.box[3]) / 2;
      });
      rising(ys.map((y) => Math.sign(to - from) * y), `${run.label}: the cursor on its way to turn ${to}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], rowAt(from) + 14, 1e-6) && near(ys[ys.length - 1], rowAt(to) + 14, 1e-6), `${run.label}: the cursor is seen sliding from row ${from} to turn ${to}`);
    });
  }
});

test('each further input: each kept turn\'s block fades into the meter on top of the stack once the cursor lands, and the turn that does not fit fades in red across the budget line', () => {
  for (const run of alternates) {
    const t = run.trace;
    let top = t.systemTokens;
    stepBeatsOf(run).forEach((beat) => {
      const cost = t.costs[beat.index];
      const alphas = [];
      let first = null;
      for (const s of momentsIn(beat)) {
        const block = drawnFor(run, s).rects.find((item) => item.color === (beat.keep ? COLOR.green : COLOR.red) && near(item.x, METER_X + 1) && near(item.y, meterAt(top + cost) + 1, 1e-6) && near(item.h, meterAt(top) - meterAt(top + cost) - 2, 1e-6));
        if (block) { alphas.push(block.alpha); first ??= s - beat.start; }
      }
      rising(alphas, `${run.label}: turn ${beat.index + 1}'s block`);
      assert.ok(distinct(alphas) >= 5 && alphas[0] < 0.2 && near(alphas[alphas.length - 1], 1) && first >= 0.8 - 1e-6, `${run.label}: turn ${beat.index + 1}'s block is seen fading in once the cursor lands`);
      if (beat.keep) top += cost;
      else assert.ok(meterAt(top + cost) < meterAt(t.budget) && meterAt(top) > meterAt(t.budget), `${run.label}: turn ${beat.index + 1} crosses the budget line`);
    });
  }
});

test('each further input: kept.reverse() slides the blocks from the order they were kept into oldest-first order', () => {
  for (const run of alternates) {
    const t = run.trace;
    const beat = beatIn(run, 'order');
    const walkStack = stackOf(run, ['system', ...[...t.kept].reverse()]);
    const sentStack = stackOf(run, ['system', ...t.kept]);
    for (const key of ['system', ...t.kept]) {
      const bottoms = momentsIn(beat).map((s) => {
        const block = sceneFor(run, s).blocks.find((item) => item.key === key);
        assert.ok(drawnFor(run, s).rects.some((item) => item.color === (key === 'system' ? COLOR.blue : COLOR.green) && near(item.x, METER_X + 1) && near(item.y, meterAt(block.bottom + block.tokens) + 1, 1e-6)), `${run.label}: block ${key} is drawn where it stands`);
        return block.bottom;
      });
      const direction = Math.sign(sentStack.get(key) - walkStack.get(key));
      rising(bottoms.map((bottom) => direction * bottom), `${run.label}: block ${key}`);
      assert.ok(near(bottoms[0], walkStack.get(key)) && near(bottoms[bottoms.length - 1], sentStack.get(key), 1e-6), `${run.label}: block ${key} goes from where it was kept to where it is sent`);
      assert.ok(direction === 0 ? distinct(bottoms) === 1 : distinct(bottoms) >= 5, `${run.label}: block ${key} is seen sliding`);
    }
    assert.ok(t.kept.every((index) => walkStack.get(index) !== sentStack.get(index)), `${run.label}: every kept turn moves`);
  }
});

test('each further input: what shipped fades in as an amber outline around exactly the turns it sent, with what they cost', () => {
  for (const run of alternates) {
    const t = run.trace;
    const first = rowAt(t.shipped.kept[0] + 1);
    const last = rowAt(t.shipped.kept[t.shipped.kept.length - 1] + 1);
    const alphas = [];
    for (const s of momentsIn(beatIn(run, 'shipped'))) {
      const drawn = drawnFor(run, s);
      const outline = drawn.strokes.find((item) => item.color === COLOR.amber && near(item.y, first + 1) && near(item.h, last - first + ROW_H - 8));
      if (!outline) continue;
      alphas.push(outline.alpha);
      assert.ok(drawn.texts.some((item) => item.text === `what shipped sent these: ${t.shipped.used} tokens` && near(item.alpha, outline.alpha) && near(item.y, first - 4)), `${run.label}: its label fades in with it`);
    }
    rising(alphas, `${run.label}: the outline`);
    assert.ok(distinct(alphas) >= 5 && alphas[0] < 0.2 && near(alphas[alphas.length - 1], 1), `${run.label}: what shipped is seen fading in around turns ${t.shipped.kept[0] + 1} to ${t.shipped.kept[t.shipped.kept.length - 1] + 1}`);
  }
});

test('each further input: the practice slides the budget line down to its tighter budget, then the reply dropped from the front fades out as the turns above it settle', () => {
  for (const run of alternates) {
    const t = run.trace;
    const ys = momentsIn(beatIn(run, 'practice-intro')).map((s) => {
      const drawn = drawnFor(run, s);
      const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], METER_X - 12) && near(item.box[1], item.box[3]));
      const label = drawn.texts.find((item) => item.text.startsWith('budget ') && near(item.x, METER_X + METER_W + 16));
      assert.ok(near(label.y, line.box[1] + 4), `${run.label}: the budget's label rides with its line`);
      return line.box[1];
    });
    rising(ys, `${run.label}: the budget line`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], meterAt(t.budget), 1e-6) && near(ys[ys.length - 1], meterAt(t.practice.budget), 1e-6), `${run.label}: the budget line is seen sliding from ${t.budget} to ${t.practice.budget}`);
    const removed = t.practice.removed[0];
    const beforeStack = stackOf(run, ['system', ...t.practice.before.kept]);
    const afterStack = stackOf(run, ['system', ...t.practice.after.kept]);
    const fading = [];
    const settling = new Map(t.practice.after.kept.map((index) => [index, []]));
    for (const s of momentsIn(beatIn(run, 'practice'))) {
      const now = sceneFor(run, s);
      const gone = now.blocks.find((item) => item.key === removed);
      if (gone) {
        fading.push(gone.alpha);
        assert.ok(drawnFor(run, s).rects.some((item) => item.color === COLOR.green && near(item.alpha, gone.alpha) && near(item.y, meterAt(beforeStack.get(removed) + t.costs[removed]) + 1, 1e-6)), `${run.label}: turn ${removed + 1} fades where it stood`);
      }
      for (const index of t.practice.after.kept) settling.get(index).push(now.blocks.find((item) => item.key === index).bottom);
    }
    rising(fading.map((alpha) => -alpha), `${run.label}: turn ${removed + 1}'s block`);
    assert.ok(distinct(fading) >= 5 && near(fading[0], 1), `${run.label}: turn ${removed + 1}'s block is seen fading out`);
    for (const [index, bottoms] of settling) {
      rising(bottoms.map((bottom) => -bottom), `${run.label}: turn ${index + 1}'s block`);
      assert.ok(distinct(bottoms) >= 5 && near(bottoms[0], beforeStack.get(index)) && near(bottoms[bottoms.length - 1], afterStack.get(index), 1e-6)
        && near(beforeStack.get(index) - afterStack.get(index), t.costs[removed]), `${run.label}: turn ${index + 1}'s block is seen settling by ${t.costs[removed]} tokens`);
    }
  }
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// Each finding of a whole input by the site's rule, with the tenths of a second it is seen and whether a reader rests on
// it (the start of a step, the finished picture).
const findingsIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return seen;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on.
const lastingIn = (run) => [...findingsIn(run)].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet', () => {
  const own = findingsIn(lessonRun);
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control in motion: as kept.reverse() re-stacks the meter, a reversed stack's blocks all pass through its
  // middle at once, so the site's rule sees their labels cross on a frame; none lasts.
  assert.ok(own.size >= 5, `the block labels are seen crossing ${own.size} times`);
  assert.ok([...own.keys()].every((finding) => /^"turn \d: \d+" overlaps "turn \d: \d+"$/.test(finding)), 'every one of them a pair of block labels');
  assert.ok([...own.values()].every((entry) => entry.frames * 0.1 < 1.5 && !entry.resting), 'and every one brief');
  // And on a solid picture: a copy of the budget's label drawn 2 px to the right overlaps it by the site's rule, and one
  // drawn at the right edge leaves the canvas.
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(crowdedIn(finished), []);
  const label = finished.texts.find((item) => item.text.startsWith('budget '));
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: label.x + 2 }] }), [`"${label.text}" overlaps "${label.text}"`]);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: W - 5 }] }), [`"${label.text}" leaves the canvas`]);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
