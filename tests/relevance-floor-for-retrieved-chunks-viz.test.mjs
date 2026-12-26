// The lesson animation must replay the real selections: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, ranked, topK, topKShipped, topKClose, W, H } from '../scenarios/relevance-floor-for-retrieved-chunks/visuals/relevanceFloorModel.js';

const at = (relative) => new URL(`../scenarios/relevance-floor-for-retrieved-chunks/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('questions.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const [Q1, Q2, Q3, Q4] = data.questions.map((question) => question.scores);
const names = (hits) => hits.map(([chunk]) => chunk);
// The selection written another way: keep what reaches both bars, put that in order with two sorts, cut to k.
function reaching(scores, k, floor, ratio = 0) {
  const best = Math.max(0, ...Object.values(scores));
  const passing = Object.entries(scores).filter(([, score]) => score >= floor && score >= ratio * best);
  passing.sort((one, other) => (one[0] < other[0] ? -1 : 1));
  passing.sort((one, other) => other[1] - one[1]);
  return passing.slice(0, Math.max(k, 0));
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const filled = [];
  const outlined = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(key));
      if (key === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (key === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      if (key === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, calls, written, filled, outlined };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(ranked({ b: 0.5, a: 0.5, c: 0.9, d: 0.5 }), [['c', 0.9], ['a', 0.5], ['b', 0.5], ['d', 0.5]], 'equal scores in the order of their names');
  const cases = [Q1, Q2, Q3, Q4, { a: 0.5, b: 0.5, c: 0.4 }, { a: 1.0, b: 0.85, c: 0.72 }, {}];
  for (const scores of cases) {
    for (const k of [0, 1, 3, 10]) {
      assert.deepEqual(topKShipped(scores, k), reaching(scores, k, 0), 'what shipped is the first k of the ranking');
      for (const floor of [0, 0.2, 0.35, 0.5, 0.9]) {
        assert.deepEqual(topK(scores, k, floor), reaching(scores, k, floor), `k ${k}, floor ${floor}`);
        for (const ratio of [0, 0.5, 0.8, 1]) assert.deepEqual(topKClose(scores, k, floor, ratio), reaching(scores, k, floor, ratio), `k ${k}, floor ${floor}, ratio ${ratio}`);
      }
    }
  }
  assert.deepEqual([names(topK(Q1, 3, 0.35)), names(topK(Q2, 3, 0.35)), names(topK(Q3, 3, 0.35)), names(topK(Q4, 3, 0.35))], [['c1', 'c2'], [], ['c3', 'c4'], ['c5', 'c6', 'c1']]);
  assert.deepEqual([names(topK(Q3, 3, 0.36)), topK(Q4, -1, 0.35), names(topKClose({ a: 1.0, b: 0.85, c: 0.72 }, 3, 0.35, 0.8))], [['c3'], [], ['a', 'b']]);
  assert.equal(Object.keys(Q1).join(' '), 'c1 c2 c3 c4 c5 c6', 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'uncovered', 'floor', 'kept', 'none', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 questions, and for each the similarity of 6 chunks, the most similar first',
    'As shipped, the 3 most similar chunks go to the model, however similar they are',
    'q2 asks: Can I pay in bitcoin? No chunk is about that. The best one scores 0.31, and it is handed over all the same, with 2 more',
    'A floor of 0.35: a chunk below it is not context. 5 of the 12 chunks that were handed over are below it',
    'With the floor, q1 keeps 2 chunks and q3 keeps 2 chunks. In q3 one of them scores exactly 0.35, and that is enough',
    'q2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person',
    '12 chunks went to the model as shipped, and 7 go with the floor. q4 still gets 3',
    'a chunk also has to reach 0.8 of the best score. Then q1 keeps c1, q3 keeps c3 and q4 keeps c5 and c6']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['    as shipped:    c1 0.82  c2 0.58  c5 0.21', '    with a floor:  c1 0.82  c2 0.58', '    as shipped:    c4 0.31  c3 0.24  c5 0.19',
    '    with a floor:  no chunk: the question goes to a person', '    with a floor:  c3 0.77  c4 0.35', 'chunks handed to the model: 12 as shipped, 7 with a floor',
    'chunks below the floor that were handed over as shipped: 5', 'questions that go to a person: 0 as shipped, 1 with a floor']) assert.ok(output.includes(printed), printed);
  for (const printed of ['q1  with the floor: c1 0.82  c2 0.58             close to the best: c1 0.82', 'q2  with the floor: no chunk                     close to the best: no chunk',
    'q4  with the floor: c5 0.71  c6 0.68  c1 0.44    close to the best: c5 0.71  c6 0.68']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the chunks are judged in the order of the steps: shipped, below the floor, kept', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const bars = now.panels.flatMap((panel) => panel.bars);
    for (const panel of now.panels) {
      for (let rank = 1; rank < panel.bars.length; rank += 1) assert.ok(panel.bars[rank - 1].shown >= panel.bars[rank].shown, `the bars of a panel appear from the best one down ${where}`);
      for (const bar of panel.bars) {
        if (bar.pick > 0) assert.equal(bar.shown, 1, `a chunk is on show before it is marked ${where}`);
        if (bar.bad > 0 || bar.keep > 0) assert.equal(bar.pick === 1 || !panel.shipped.includes(bar.chunk), true, where);
        if (bar.far > 0) assert.equal(bar.keep, 1, `the practice variation cuts chunks that the floor kept ${where}`);
        assert.ok(!(bar.bad > 0 && bar.keep > 0), 'a chunk is never both below the floor and kept');
      }
      if (panel.keptLine > 0) assert.equal(panel.shippedLine, 1, where);
    }
    if (bars.some((bar) => bar.pick > 0)) assert.ok(bars.every((bar) => bar.shown === 1), `every chunk is on show before anything is picked ${where}`);
    if (bars.some((bar) => bar.keep > 0)) assert.ok(now.floorLine === 1 && now.belowLine === 1, `the floor is drawn before a chunk is kept ${where}`);
    if (now.belowLine > 0) assert.ok(bars.every((bar) => bar.pick === 1 || bar.pick === 0) && bars.filter((bar) => bar.value < 0.35 && bar.pick === 1).every((bar) => bar.bad === 1), `the chunks below the floor are red before they are counted ${where}`);
    if (now.totals > 0) assert.ok(now.panels.every((panel) => panel.keptLine === 1), `the totals wait for every question ${where}`);
    if (now.practiceLine > 0 || bars.some((bar) => bar.far > 0)) assert.equal(now.totals, 1, where);
  }
  // The question that no chunk is about has a step to itself, before the floor is drawn.
  const uncovered = scene(beatOf('uncovered').start + 2.5);
  assert.deepEqual([uncovered.panels[1].bars.filter((bar) => bar.bad === 1).length, uncovered.floorLine, uncovered.panels[0].bars.filter((bar) => bar.bad > 0).length], [3, 0, 0]);
});

test('the bars are as long as the scores, and the colors are the results of the functions', () => {
  const end = scene(timeline.duration);
  end.panels.forEach((panel, place) => {
    const scores = data.questions[place].scores;
    assert.deepEqual(panel.bars.map((bar) => [bar.chunk, bar.value]), ranked(scores));
    assert.deepEqual(panel.bars.filter((bar) => bar.pick === 1).map((bar) => bar.chunk), names(topKShipped(scores, 3)));
    assert.deepEqual(panel.bars.filter((bar) => bar.keep === 1).map((bar) => bar.chunk), names(topK(scores, 3, 0.35)));
    assert.deepEqual(panel.bars.filter((bar) => bar.bad === 1).map((bar) => bar.chunk), names(topKShipped(scores, 3)).filter((chunk) => scores[chunk] < 0.35));
    assert.deepEqual(panel.bars.filter((bar) => bar.keep === 1 && bar.far === 0).map((bar) => bar.chunk), names(topKClose(scores, 3, 0.35, 0.8)));
  });
  const { ctx, filled, outlined } = recorder();
  drawScene(ctx, end);
  const inPanels = (rect) => rect.y < 390;
  // 300 px for a score of 1: every bar of 13 px is drawn at that scale.
  const base = filled.filter((rect) => rect.color === '#2a3550' && inPanels(rect)).map((rect) => Math.round(rect.width / 3) / 100);
  assert.deepEqual(base, data.questions.flatMap((question) => ranked(question.scores).map(([, score]) => score)));
  assert.equal(filled.filter((rect) => rect.color === '#e2606c' && inPanels(rect)).length, 5, 'five chunks that shipped are below the floor');
  assert.equal(filled.filter((rect) => rect.color === '#62d98a' && inPanels(rect)).length, 7, 'seven chunks are kept with the floor');
  assert.equal(outlined.filter((rect) => rect.color === '#f0b94b' && inPanels(rect)).length, 12, 'twelve chunks shipped');
  assert.equal(filled.filter((rect) => rect.color === '#d98ec2' && inPanels(rect)).length, 3, 'the practice variation cuts three chunks that the floor kept');
});

test('the final scene holds the four questions, both results of each, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.k, end.floor, end.ratio, end.floorLine, end.belowLine, end.totals, end.practiceLine], [3, '0.35', '0.8', 1, 1, 1, 1]);
  assert.deepEqual([end.handed, end.below, end.toPerson], [{ shipped: 12, floor: 7 }, 5, ['q2']]);
  assert.deepEqual(end.panels.map((panel) => [panel.id, panel.shipped.join(' '), panel.kept.join(' '), panel.close.join(' ')]),
    [['q1', 'c1 c2 c5', 'c1 c2', 'c1'], ['q2', 'c4 c3 c5', '', ''], ['q3', 'c3 c4 c5', 'c3 c4', 'c3'], ['q4', 'c5 c6 c1', 'c5 c6 c1', 'c5 c6']]);
  assert.ok(end.panels.every((panel) => panel.titled === 1 && panel.shippedLine === 1 && panel.keptLine === 1 && panel.bars.every((bar) => bar.shown === 1)));
});

test('every sampled moment is consistent: four panels of six bars, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual(now.panels.map((panel) => panel.bars.length), [6, 6, 6, 6]);
    const values = [now.floorLine, now.belowLine, now.totals, now.practiceLine,
      ...now.panels.flatMap((panel) => [panel.titled, panel.shippedLine, panel.keptLine, ...panel.bars.flatMap((bar) => [bar.shown, bar.pick, bar.bad, bar.keep, bar.far])])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).panels.every((panel) => panel.bars.every((bar) => bar.shown === 0 && bar.pick === 0)));
});

test('drawScene writes both results of every question into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['q1  How do I reset my password?', 'q2  Can I pay in bitcoin?', 'q3  When will my refund arrive?', 'q4  How do I change my plan and keep my data?',
    'as shipped: c1 c2 c5', 'with a floor: c1 c2', 'as shipped: c4 c3 c5', 'with a floor: no chunk, and the question goes to a person', 'as shipped: c3 c4 c5', 'with a floor: c3 c4',
    'as shipped: c5 c6 c1', 'with a floor: c5 c6 c1', 'as shipped, 5 of the 12 chunks that went to the model are below the floor of 0.35',
    'with the floor, 7 chunks go to the model, and q2 goes to a person', 'practice: within 0.8 of the best score, q1 keeps c1, q3 keeps c3, q4 keeps c5 c6',
    'handed over as shipped', 'below the floor', 'kept with the floor', 'the floor, 0.35', 'far from the best (practice)']) assert.ok(texts.includes(text), text);
  // Every bar is labeled with its chunk and its score, as the Python file prints them.
  const labels = texts.filter((text) => /^c\d \d\.\d\d$/.test(text));
  assert.deepEqual(labels, data.questions.flatMap((question) => ranked(question.scores).map(([chunk, score]) => `${chunk} ${score.toFixed(2)}`)));
  assert.equal(labels.length, 24);
});
